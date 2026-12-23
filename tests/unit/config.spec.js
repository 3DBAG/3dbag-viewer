import { isStagingOrigin, loadRuntimeConfig, validateRuntimeConfig, resolveConfiguredUrl, resolveVersionManifest } from '@/config';

describe( 'viewer URL configuration', () => {
	it( 'rewrites application service origins', () => {
		const config = {
			dataUrl: 'http://data.example.test:9080',
			apiUrl: 'http://api.example.test:9080',
			docsUrl: 'http://docs.example.test:9080',
			webUrl: 'http://web.example.test:9080',
		};

		expect( resolveConfiguredUrl( 'https://data.3dbag.nl/v20250903/metadata.json', config ) )
			.toBe( 'http://data.example.test:9080/v20250903/metadata.json' );
	} );

	it( 'preserves release paths and tile placeholders while resolving origins', () => {
		const manifest = {
			metadata: 'https://data.3dbag.nl/v20250903/metadata.json',
			CityJSON: 'https://data.3dbag.nl/v20250903/tiles/{TID_X}/{TID_Y}/{TID_Z}/tile.city.json',
			OGCAPI: 'https://api.3dbag.nl/',
		};
		const resolved = resolveVersionManifest( manifest, {
			dataUrl: 'http://data.example.test:9080',
			apiUrl: 'http://api.example.test:9080',
			docsUrl: 'http://docs.example.test:9080',
			webUrl: 'http://web.example.test:9080',
		} );

		expect( resolved.metadata ).toBe( 'http://data.example.test:9080/v20250903/metadata.json' );
		expect( resolved.CityJSON ).toContain( '{TID_X}/{TID_Y}/{TID_Z}' );
		expect( resolved.OGCAPI ).toBe( 'http://api.example.test:9080/' );
	} );

	it( 'recursively resolves nested arrays and objects', () => {
		const manifest = {
			versions: [
				{ WFS: 'https://data.3dbag.nl/api/BAG3D/wfs' },
			],
		};

		expect( resolveVersionManifest( manifest ) ).toEqual( manifest );
	} );
} );

it( 'shows the preview only on the configured staging origin', () => {
	const staging = 'https://staging.bag-lab.local:8445';
	expect( isStagingOrigin( staging, staging ) ).toBe( true );
	expect( isStagingOrigin( 'https://bag-lab.local:8444', staging ) ).toBe( false );
	expect( isStagingOrigin( 'https://staging.bag-lab.local:8444', staging ) ).toBe( false );
	expect( isStagingOrigin( staging, '' ) ).toBe( false );
} );

describe( 'hosted viewer configuration', () => {

	const config = {
		environment: 'staging',
		edition: 'v2026.12.15-rc_1',
		webUrl: 'https://staging.bag-lab.local:8445',
		productionWebUrl: 'https://bag-lab.local:8444',
		latestUrl: 'https://latest-staging.bag-lab.local:8445',
		dataUrl: 'https://data-staging.bag-lab.local:8445',
		apiUrl: 'https://api-staging.bag-lab.local:8445',
		dashboardUrl: 'https://dashboard-staging.bag-lab.local:8445',
		docsUrl: 'https://docs-staging.bag-lab.local:8445',
		labsUrl: 'https://labs-staging.bag-lab.local:8445'
	};

	afterEach( () => vi.unstubAllGlobals() );

	it( 'uses the early response and checks the current origin', async () => {
		const fetchConfig = vi.fn();
		vi.stubGlobal( 'fetch', fetchConfig );
		vi.stubGlobal( '__viewerConfigRequest', Promise.resolve( { ok: true, json: async () => config } ) );
		await expect( loadRuntimeConfig() ).rejects.toThrow( 'Viewer configuration does not match this site' );
		expect( fetchConfig ).not.toHaveBeenCalled();
	} );

	it.each( [ null, { ok: false } ] )( 'reports an unavailable configuration %j', async response => {
		vi.stubGlobal( '__viewerConfigRequest', Promise.resolve( response ) );
		await expect( loadRuntimeConfig() ).rejects.toThrow( 'Viewer configuration unavailable' );
	} );

	it( 'accepts HTTPS origins with ports and preserves the exact edition', () => {
		expect( validateRuntimeConfig( config, config.webUrl ) ).toEqual( config );
	} );

	it.each( [
		{ environment: 'production' }, { edition: 'v1/../v2' }, { extra: 'unexpected' },
		{ apiUrl: 'http://api.example' }, { docsUrl: 'https://docs.example/path' },
		{ dataUrl: 'https://data.3dbag.nl:8444' }, { latestUrl: undefined }
	] )( 'rejects invalid or mixed configuration %j', patch => {
		expect( () => validateRuntimeConfig( { ...config, ...patch }, config.webUrl ) ).toThrow();
	} );

	it( 'rewrites only the service origin and preserves the suffix', () => {
		const suffix = '/a%2Fb/{TID_X}?url=https://3dbag.nl';
		expect( resolveConfiguredUrl( 'https://api.3dbag.nl' + suffix, config ) ).toBe( config.apiUrl + suffix );
		expect( resolveConfiguredUrl( 'https://3dbag.nl.example', config ) ).toBe( 'https://3dbag.nl.example' );
	} );
} );
