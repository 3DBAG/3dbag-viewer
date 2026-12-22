import { inject } from 'vue';
import manifest from '@manifest';
import { appConfig, resolveVersionManifest } from '@/config';
import { getBoundary, getGpkgDump, getServiceNotice, isDefinedUrl, normalizeMenu, normalizeSettings } from '@/utils/manifest';

export const APP_STATE_KEY = Symbol( 'appState' );

export function createAppState( rawManifest = manifest, config = appConfig ) {

	const configuredManifest = resolveVersionManifest( rawManifest, config );
	const { latest } = configuredManifest;
	const configuredVersions = configuredManifest.versions || {};
	const versionData = configuredVersions[ latest ] || {};
	const versionNumber = config.edition || latest;
	// Current service links follow the same role as the viewer. Keep disabled
	// services and custom manifest URLs intact.
	if ( config.apiUrl ) {

		const edition = ( config.edition || '' ).replace( /^v([0-9]{4})\.([0-9]{2})\.([0-9]{2})$/, 'v$1$2$3' );
		const base = config.apiUrl + '/' + ( /^v[0-9]{8}$/.test( edition ) ? edition : 'latest' );
		const published = config.apiUrl + '/' + latest?.replaceAll( '.', '' );
		for ( const service of [ 'WFS', 'WMS', 'OGCAPI' ] ) {

			const path = service === 'OGCAPI' ? 'features' : service.toLowerCase();
			const legacy = service === 'OGCAPI' ? config.apiUrl + '/' : config.dataUrl + '/api/BAG3D/' + path;
			if ( versionData[ service ] === legacy ||
				( config.edition && versionData[ service ] === published + '/' + path ) ) {

				versionData[ service ] = base + '/' + path;

			}

		}

	}

	// Only the documented compact identifier denotes the same published edition.
	const legacyEdition = latest === 'v2026.12.15' && versionNumber === 'v20261215';
	if ( versionNumber !== latest && ! legacyEdition ) {

		// Current aliases still work for a new edition, but its schema and files may differ.
		versionData.visible_attributes = [];
		delete versionData.colormaps;
		delete versionData[ 'release-type' ];
		if ( versionData.GPKG_DUMP ) versionData.GPKG_DUMP = { url: versionData.GPKG_DUMP.url };

	}

	const archivedVersions = Object.entries( configuredVersions )
		.filter( ( [ version, data ] ) => version !== latest && data.archive_public )
		.map( ( [ version, data ] ) => ( {
			version,
			metadata: isDefinedUrl( data.metadata ) ? data.metadata : null,
			gpkgDump: getGpkgDump( data ),
			tileIndex: isDefinedUrl( data.TILE_INDEX ) ? data.TILE_INDEX : null
		} ) )
		.filter( entry => entry.metadata || entry.gpkgDump || entry.tileIndex );

	return {
		menu: normalizeMenu( configuredManifest ),
		settings: normalizeSettings( configuredManifest ),
		serviceNotice: getServiceNotice( configuredManifest ),
		boundary: getBoundary( configuredManifest ),
		viewerLocations: Object.values( configuredManifest.locations || {} ),
		versionData,
		versionNumber,
		archivedVersions
	};

}

export function useAppState() {

	const state = inject( APP_STATE_KEY, null );
	if ( ! state ) return createAppState();
	return state;

}
