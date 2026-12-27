import { createAppConfig, isStagingOrigin, resolveConfiguredUrl, resolveVersionManifest } from '@/config';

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

	it( 'rewrites only the service origin and preserves the suffix', () => {
		const config = { apiUrl: 'https://api-staging.example:8445' };
		const suffix = '/a%2Fb/{TID_X}?url=https://3dbag.nl';
		expect( resolveConfiguredUrl( 'https://api.3dbag.nl' + suffix, config ) ).toBe( config.apiUrl + suffix );
		expect( resolveConfiguredUrl( 'https://3dbag.nl.example', config ) ).toBe( 'https://3dbag.nl.example' );
	} );
} );

it( 'shows the preview only on the configured staging origin', () => {
	const staging = 'https://staging.bag-lab.local:8445';
	expect( isStagingOrigin( staging, staging ) ).toBe( true );
	expect( isStagingOrigin( 'https://bag-lab.local:8444', staging ) ).toBe( false );
	expect( isStagingOrigin( 'https://staging.bag-lab.local:8444', staging ) ).toBe( false );
	expect( isStagingOrigin( staging, '' ) ).toBe( false );
} );

it( 'selects staging service origins synchronously when served from the staging origin', () => {
	const slotEnv = {
		VUE_APP_WEB_URL: 'https://bag-lab.local:8444',
		VUE_APP_DOCS_URL: 'https://docs.bag-lab.local:8444',
		VUE_APP_API_URL: 'https://api.bag-lab.local:8444',
		VUE_APP_DATA_URL: 'https://data.bag-lab.local:8444',
		VUE_APP_DASHBOARD_URL: 'https://dashboard.bag-lab.local:8444',
		VUE_APP_LABS_URL: 'https://labs.bag-lab.local:8444',
		VUE_APP_STAGING_URL: 'https://staging.bag-lab.local:8445',
		VUE_APP_STAGING_DOCS_URL: 'https://docs-staging.bag-lab.local:8445',
		VUE_APP_STAGING_API_URL: 'https://api-staging.bag-lab.local:8445',
		VUE_APP_STAGING_DATA_URL: 'https://data-staging.bag-lab.local:8445',
		VUE_APP_STAGING_DASHBOARD_URL: 'https://dashboard-staging.bag-lab.local:8445',
		VUE_APP_STAGING_LABS_URL: 'https://labs-staging.bag-lab.local:8445',
	};

	const prod = createAppConfig( slotEnv, 'https://bag-lab.local:8444' );
	expect( prod.webUrl ).toBe( 'https://bag-lab.local:8444' );
	expect( prod.dataUrl ).toBe( 'https://data.bag-lab.local:8444' );
	expect( prod.apiUrl ).toBe( 'https://api.bag-lab.local:8444' );
	expect( prod.latestUrl ).toBe( 'https://data.bag-lab.local:8444/latest' );

	const stage = createAppConfig( slotEnv, 'https://staging.bag-lab.local:8445' );
	expect( stage.webUrl ).toBe( 'https://bag-lab.local:8444' );
	expect( stage.docsUrl ).toBe( 'https://docs-staging.bag-lab.local:8445' );
	expect( stage.apiUrl ).toBe( 'https://api-staging.bag-lab.local:8445' );
	expect( stage.dataUrl ).toBe( 'https://data-staging.bag-lab.local:8445' );
	expect( stage.latestUrl ).toBe( 'https://data-staging.bag-lab.local:8445/latest' );
	expect( stage.dashboardUrl ).toBe( 'https://dashboard-staging.bag-lab.local:8445' );
	expect( stage.labsUrl ).toBe( 'https://labs-staging.bag-lab.local:8445' );
} );
