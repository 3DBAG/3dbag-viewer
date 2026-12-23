const env = {
	...( typeof process !== 'undefined' && process.env ? process.env : {} ),
	...( import.meta.env || {} )
};

function withoutTrailingSlash( value ) {

	return value.replace( /\/+$/, '' );

}

function envUrl( name, fallback ) {

	return withoutTrailingSlash( env[ name ] || fallback );

}

const serviceOrigins = {
	'https://3dbag.nl': 'webUrl',
	'https://docs.3dbag.nl': 'docsUrl',
	'https://api.3dbag.nl': 'apiUrl',
	'https://data.3dbag.nl': 'dataUrl',
	'https://latest.3dbag.nl': 'latestUrl',
	'https://dashboard.3dbag.nl': 'dashboardUrl',
	'https://labs.3dbag.nl': 'labsUrl'
};

export function isStagingOrigin( origin, stagingUrl ) {

	return Boolean( stagingUrl ) && origin === stagingUrl;

}

export const appConfig = {
	stagingUrl: envUrl( 'VUE_APP_STAGING_URL', '' ),
	webUrl: envUrl( 'VUE_APP_WEB_URL', 'https://3dbag.nl' ),
	docsUrl: envUrl( 'VUE_APP_DOCS_URL', 'https://docs.3dbag.nl' ),
	apiUrl: envUrl( 'VUE_APP_API_URL', 'https://api.3dbag.nl' ),
	dataUrl: envUrl( 'VUE_APP_DATA_URL', 'https://data.3dbag.nl' ),
	latestUrl: envUrl( 'VUE_APP_LATEST_URL', env.VUE_APP_DATA_URL ?
		withoutTrailingSlash( env.VUE_APP_DATA_URL ) + '/latest' : 'https://latest.3dbag.nl' ),
	mapStyleUrl: envUrl( 'VUE_APP_MAP_STYLE_URL', 'https://tiles.openfreemap.org/styles/liberty' ),
	terrainTileJsonUrl: envUrl( 'VUE_APP_TERRAIN_TILEJSON_URL', 'https://roofer-online.nl/mapterhorn-fork/tilejson.json' ),
	terrainEncoding: env[ 'VUE_APP_TERRAIN_ENCODING' ] || 'terrarium',
	dashboardUrl: envUrl( 'VUE_APP_DASHBOARD_URL', 'https://dashboard.3dbag.nl' ),
	statusUrl: envUrl( 'VUE_APP_STATUS_URL', 'https://status.3dbag.nl' ),
	labsUrl: envUrl( 'VUE_APP_LABS_URL', 'https://labs.3dbag.nl' ),
	innovationUrl: envUrl( 'VUE_APP_INNOVATION_URL', 'https://innovation.3dbag.nl' ),
	feedbackUrlEn: env[ 'VUE_APP_FEEDBACK_URL_EN' ] || 'https://forms.gle/NZg83heXM75pAmfVA',
	feedbackUrlNl: env[ 'VUE_APP_FEEDBACK_URL_NL' ] || 'https://forms.gle/N1FPRp3RG45EaBjUA',
	geoinfoUrl: env[ 'VUE_APP_GEOINFO_URL' ] || 'https://3d.bk.tudelft.nl',
	threeDgiUrl: env[ 'VUE_APP_3DGI_URL' ] || 'https://3dgi.xyz',
	pdokUrl: env[ 'VUE_APP_PDOK_URL' ] || 'https://www.pdok.nl',
	brtStyleUrl: env[ 'VUE_APP_PDOK_BRT_STYLE_URL' ] || 'https://api.pdok.nl/kadaster/brt-achtergrondkaart/ogc/v1/styles/standaard__webmercatorquad?f=mapbox',
	pdokLocatieserverUrl: envUrl( 'VUE_APP_PDOK_LOCATIESERVER_URL', 'https://api.pdok.nl/bzk/locatieserver/search/v3_1' ),
	pdokBagUrl: envUrl( 'VUE_APP_PDOK_BAG_URL', 'https://api.pdok.nl/kadaster/bag/ogc/v2' ),
	bagViewerUrl: envUrl( 'VUE_APP_BAG_VIEWER_URL', 'https://bagviewer.kadaster.nl/lvbag/bag-viewer' ),
	creativecommonsUrl: env[ 'VUE_APP_CREATIVE_COMMONS_URL' ] || 'http://creativecommons.org/licenses/by/4.0/?ref=chooser-v1',
	creativeCommonsIconUrl: env[ 'VUE_APP_CREATIVE_COMMONS_ICON_URL' ] || 'https://mirrors.creativecommons.org/presskit/icons',
};

export function validateRuntimeConfig( value, origin ) {

	const urls = [ 'productionWebUrl', ...Object.values( serviceOrigins ) ];
	if ( ! [ 'production', 'staging' ].includes( value?.environment ) ||
		typeof value.edition !== 'string' || ! /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test( value.edition ) ||
		Object.keys( value ).length !== urls.length + 2 ) {

		throw new Error( 'Invalid viewer configuration' );

	}

	const production = value.environment === 'production';
	for ( const key of urls ) {

		const url = new URL( value[ key ] );
		if ( url.protocol !== 'https:' || url.origin !== value[ key ] || url.hostname.endsWith( '.' ) ) {

			throw new Error( 'Invalid viewer service origin' );

		}

		if ( key === 'productionWebUrl' ) continue;
		// Reject public service origins from the opposite role, even on a different port.
		const publicOrigin = 'https://' + url.hostname;
		if ( ( ! production && serviceOrigins[ publicOrigin ] ) ||
			( production && /^(?:[a-z]+-)?staging\.3dbag\.nl$/.test( url.hostname ) ) ) {

			throw new Error( 'Viewer service does not match the release environment' );

		}

	}

	if ( value.webUrl !== origin || production !== ( value.webUrl === value.productionWebUrl ) ) {

		throw new Error( 'Viewer configuration does not match this site' );

	}

	return value;

}

export async function loadRuntimeConfig() {

	const response = await window.__viewerConfigRequest;
	if ( ! response?.ok ) throw new Error( 'Viewer configuration unavailable' );
	return validateRuntimeConfig( await response.json(), window.location.origin );

}

export function resolveConfiguredUrl( value, config = appConfig ) {

	if ( typeof value !== 'string' ) return value;
	// Keep the original suffix verbatim, including unescaped tile placeholders.
	return value.replace( /^https:\/\/[^/?#]+/i, origin => {

		const key = serviceOrigins[ origin.toLowerCase().replace( /:443$/, '' ) ];
		return config[ key ] || origin;

	} );

}

export function resolveVersionManifest( manifest, config = appConfig, currentFiles ) {

	if ( Array.isArray( manifest ) ) return manifest.map( value => resolveVersionManifest( value, config, currentFiles ) );
	if ( manifest && typeof manifest === 'object' ) {

		if ( config.edition && config.latestUrl && manifest.latest ) {

			currentFiles = 'https://data.3dbag.nl/' + manifest.latest.replaceAll( '.', '' ) + '/';

		}
		return Object.keys( manifest ).reduce( ( resolved, key ) => {

			resolved[ key ] = resolveVersionManifest( manifest[ key ], config, currentFiles );
			return resolved;

		}, {} );

	}

	if ( currentFiles && typeof manifest === 'string' && manifest.startsWith( currentFiles ) ) {

		return config.latestUrl + '/' + manifest.slice( currentFiles.length );

	}
	return resolveConfiguredUrl( manifest, config );

}
