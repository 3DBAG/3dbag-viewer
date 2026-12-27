const env = {
	...( typeof process !== 'undefined' && process.env ? process.env : {} ),
	...( import.meta.env || {} )
};

function withoutTrailingSlash( value ) {

	return value.replace( /\/+$/, '' );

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

export function createAppConfig( sourceEnv = env, origin = typeof window !== 'undefined' ? window.location.origin : '' ) {

	const stagingUrl = withoutTrailingSlash( sourceEnv.VUE_APP_STAGING_URL || '' );
	const staging = isStagingOrigin( origin, stagingUrl );
	const envUrl = ( name, fallback ) => withoutTrailingSlash( sourceEnv[ name ] || fallback );
	const serviceUrl = ( site, fallback ) => envUrl(
		staging && sourceEnv[ `VUE_APP_STAGING_${ site }_URL` ] ? `VUE_APP_STAGING_${ site }_URL` : `VUE_APP_${ site }_URL`,
		fallback
	);
	const dataUrl = serviceUrl( 'DATA', 'https://data.3dbag.nl' );
	const latestFallback = dataUrl !== 'https://data.3dbag.nl' ? dataUrl + '/latest' : 'https://latest.3dbag.nl';

	return {
		stagingUrl,
		webUrl: envUrl( 'VUE_APP_WEB_URL', 'https://3dbag.nl' ),
		docsUrl: serviceUrl( 'DOCS', 'https://docs.3dbag.nl' ),
		apiUrl: serviceUrl( 'API', 'https://api.3dbag.nl' ),
		dataUrl,
		latestUrl: serviceUrl( 'LATEST', latestFallback ),
		mapStyleUrl: envUrl( 'VUE_APP_MAP_STYLE_URL', 'https://tiles.openfreemap.org/styles/liberty' ),
		terrainTileJsonUrl: envUrl( 'VUE_APP_TERRAIN_TILEJSON_URL', 'https://roofer-online.nl/mapterhorn-fork/tilejson.json' ),
		terrainEncoding: sourceEnv.VUE_APP_TERRAIN_ENCODING || 'terrarium',
		dashboardUrl: serviceUrl( 'DASHBOARD', 'https://dashboard.3dbag.nl' ),
		statusUrl: envUrl( 'VUE_APP_STATUS_URL', 'https://status.3dbag.nl' ),
		labsUrl: serviceUrl( 'LABS', 'https://labs.3dbag.nl' ),
		innovationUrl: envUrl( 'VUE_APP_INNOVATION_URL', 'https://innovation.3dbag.nl' ),
		feedbackUrlEn: sourceEnv.VUE_APP_FEEDBACK_URL_EN || 'https://forms.gle/NZg83heXM75pAmfVA',
		feedbackUrlNl: sourceEnv.VUE_APP_FEEDBACK_URL_NL || 'https://forms.gle/N1FPRp3RG45EaBjUA',
		geoinfoUrl: sourceEnv.VUE_APP_GEOINFO_URL || 'https://3d.bk.tudelft.nl',
		threeDgiUrl: sourceEnv.VUE_APP_3DGI_URL || 'https://3dgi.xyz',
		pdokUrl: sourceEnv.VUE_APP_PDOK_URL || 'https://www.pdok.nl',
		brtStyleUrl: sourceEnv.VUE_APP_PDOK_BRT_STYLE_URL || 'https://api.pdok.nl/kadaster/brt-achtergrondkaart/ogc/v1/styles/standaard__webmercatorquad?f=mapbox',
		pdokLocatieserverUrl: envUrl( 'VUE_APP_PDOK_LOCATIESERVER_URL', 'https://api.pdok.nl/bzk/locatieserver/search/v3_1' ),
		pdokBagUrl: envUrl( 'VUE_APP_PDOK_BAG_URL', 'https://api.pdok.nl/kadaster/bag/ogc/v2' ),
		bagViewerUrl: envUrl( 'VUE_APP_BAG_VIEWER_URL', 'https://bagviewer.kadaster.nl/lvbag/bag-viewer' ),
		creativecommonsUrl: sourceEnv.VUE_APP_CREATIVE_COMMONS_URL || 'http://creativecommons.org/licenses/by/4.0/?ref=chooser-v1',
		creativeCommonsIconUrl: sourceEnv.VUE_APP_CREATIVE_COMMONS_ICON_URL || 'https://mirrors.creativecommons.org/presskit/icons',
	};

}

export const appConfig = createAppConfig();

export function resolveConfiguredUrl( value, config = appConfig ) {

	if ( typeof value !== 'string' ) return value;
	// Keep the original suffix verbatim, including unescaped tile placeholders.
	return value.replace( /^https:\/\/[^/?#]+/i, origin => {

		const key = serviceOrigins[ origin.toLowerCase().replace( /:443$/, '' ) ];
		return config[ key ] || origin;

	} );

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
