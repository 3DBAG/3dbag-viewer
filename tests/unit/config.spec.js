import { loadRuntimeConfig, validateRuntimeConfig, resolveConfiguredUrl, resolveVersionManifest } from '@/config';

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

	it( 'accepts HTTPS origins with ports and preserves the exact edition', () => {
		expect( validateRuntimeConfig( config, config.webUrl ) ).toEqual( config );
		const production = { ...config, environment: 'production', webUrl: config.productionWebUrl };
		for ( const key of [ 'latestUrl', 'dataUrl', 'apiUrl', 'dashboardUrl', 'docsUrl', 'labsUrl' ] ) {
			production[ key ] = config[ key ].replace( '-staging', '' ).replace( '8445', '8444' );
		}
		expect( validateRuntimeConfig( production, production.webUrl ) ).toEqual( production );
		const mixed = { ...production, latestUrl: 'https://latest-staging.3dbag.nl' };
		expect( () => validateRuntimeConfig( mixed, production.webUrl ) ).toThrow();
	} );

	it( 'rejects missing fields and cross-origin configuration', () => {
		for ( const key of Object.keys( config ) ) {
			const incomplete = { ...config };
			delete incomplete[ key ];
			expect( () => validateRuntimeConfig( incomplete, config.webUrl ) ).toThrow();
		}
		expect( () => validateRuntimeConfig( config, config.productionWebUrl ) ).toThrow();
	} );

	it.each( [
		{ environment: 'dev' }, { environment: 'production' }, { edition: '' }, { edition: 'v1/../v2' },
		{ productionWebUrl: config.webUrl }, { dashboardUrl: 'http://dashboard.example' },
		{ latestUrl: 'https://latest.3dbag.nl' }, { dataUrl: 'https://data.3dbag.nl:8444' }, { dataUrl: 'https://data.example/path' },
		{ apiUrl: 'https://user@api.example' }, { docsUrl: 'https://docs.example?test' },
		{ labsUrl: 'https://labs.example#frag' }, { extra: 'unexpected' }
	] )( 'rejects an invalid field %j', patch => {
		expect( () => validateRuntimeConfig( { ...config, ...patch }, config.webUrl ) ).toThrow();
	} );

	it( 'requests fresh same-origin configuration and fails closed on a 404', async () => {
		const fetchConfig = vi.fn().mockResolvedValue( { ok: false, status: 404 } );
		vi.stubGlobal( 'fetch', fetchConfig );
		try {
			await expect( loadRuntimeConfig() ).rejects.toThrow();
			expect( fetchConfig ).toHaveBeenCalledWith( '/viewer-config.json', {
				cache: 'no-store', mode: 'same-origin', redirect: 'error'
			} );
		} finally {
			vi.unstubAllGlobals();
		}
	} );

	it( 'rewrites only complete origins, preserving the original suffix', () => {
		for ( const [ host, key ] of Object.entries( {
			'3dbag.nl': 'webUrl', 'latest.3dbag.nl': 'latestUrl', 'data.3dbag.nl': 'dataUrl',
			'api.3dbag.nl': 'apiUrl', 'docs.3dbag.nl': 'docsUrl', 'dashboard.3dbag.nl': 'dashboardUrl',
			'labs.3dbag.nl': 'labsUrl'
		} ) ) {
			for ( const suffix of [ '', '?url=https://3dbag.nl', '#info', '/a%2Fb/{TID_X}/{TID_Y}/{TID_Z}?a=%2B#here' ] ) {
				expect( resolveConfiguredUrl( 'https://' + host + suffix, config ) ).toBe( config[ key ] + suffix );
			}
		}
		for ( const url of [
			'https://archive.3dbag.nl/old.zip', 'https://api.pdok.nl/bag', 'https://tiles.openfreemap.org/styles/liberty',
			'https://3dbag.nl.example', 'https://data.3dbag.nl:8445/p', 'https://data.3dbag.nl@example',
			'https://example/?url=https://latest.3dbag.nl', 'Text https://3dbag.nl', '/relative'
		] ) {
			expect( resolveConfiguredUrl( url, config ) ).toBe( url );
		}
	} );
} );
