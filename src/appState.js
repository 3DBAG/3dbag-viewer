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
