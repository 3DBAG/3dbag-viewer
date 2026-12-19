import { inject } from 'vue';
import manifest from '@manifest';
import { resolveVersionManifest } from '@/config';
import { getBoundary, getGpkgDump, getServiceNotice, isDefinedUrl, normalizeMenu, normalizeSettings } from '@/utils/manifest';

export const APP_STATE_KEY = Symbol( 'appState' );

export function createAppState( rawManifest = manifest ) {

	const configuredManifest = resolveVersionManifest( rawManifest );
	const { latest } = configuredManifest;
	const configuredVersions = configuredManifest.versions || {};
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
		versionData: configuredVersions[ latest ] || {},
		versionNumber: latest,
		archivedVersions
	};

}

export function useAppState() {

	const state = inject( APP_STATE_KEY, null );
	if ( ! state ) return createAppState();
	return state;

}
