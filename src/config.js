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

export function isStagingOrigin( origin, stagingUrl ) {

	return Boolean( stagingUrl ) && origin === stagingUrl;

}

export const appConfig = {
	stagingUrl: envUrl( 'VUE_APP_STAGING_URL', '' ),
	webUrl: envUrl( 'VUE_APP_WEB_URL', 'https://3dbag.nl' ),
	docsUrl: envUrl( 'VUE_APP_DOCS_URL', 'https://docs.3dbag.nl' ),
	apiUrl: envUrl( 'VUE_APP_API_URL', 'https://api.3dbag.nl' ),
	dataUrl: envUrl( 'VUE_APP_DATA_URL', 'https://data.3dbag.nl' ),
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

export function resolveConfiguredUrl( value, config = appConfig ) {

	if ( typeof value !== 'string' ) return value;
	const productionOrigins = [
		[ 'https://data.3dbag.nl', config.dataUrl ],
		[ 'https://api.3dbag.nl', config.apiUrl ],
		[ 'https://docs.3dbag.nl', config.docsUrl ],
		[ 'https://3dbag.nl', config.webUrl ],
	];

	return productionOrigins.reduce( ( resolved, [ origin, configuredOrigin ] ) => {

		return resolved.split( origin ).join( configuredOrigin );

	}, value );

}

export function resolveVersionManifest( manifest, config = appConfig ) {

	if ( Array.isArray( manifest ) ) return manifest.map( value => resolveVersionManifest( value, config ) );
	if ( manifest && typeof manifest === 'object' ) {

		return Object.keys( manifest ).reduce( ( resolved, key ) => {

			resolved[ key ] = resolveVersionManifest( manifest[ key ], config );
			return resolved;

		}, {} );

	}

	return resolveConfiguredUrl( manifest, config );

}
