import { inject } from 'vue';
import manifest from '@manifest';
import { resolveVersionManifest } from '@/config';
import { getBoundary, getServiceNotice, normalizeMenu, normalizeSettings } from '@/utils/manifest';

export const APP_STATE_KEY = Symbol( 'appState' );

export function createAppState( rawManifest = manifest ) {

	const configuredManifest = resolveVersionManifest( rawManifest );
	const configuredVersions = configuredManifest.versions || {};
	const configuredVersionData = configuredVersions[ configuredManifest.latest ] || {};

	return {
		menu: normalizeMenu( configuredManifest ),
		settings: normalizeSettings( configuredManifest ),
		serviceNotice: getServiceNotice( configuredManifest ),
		boundary: getBoundary( configuredManifest ),
		viewerLocations: Object.values( configuredManifest.locations || {} ),
		versionData: configuredVersionData,
		versionNumber: configuredManifest.latest,
		versionsDataArchived: Object.fromEntries(
			Object.entries( configuredVersions ).filter( ( [ , version ] ) => version.archive_public )
		)
	};

}

export function useAppState() {

	const state = inject( APP_STATE_KEY, null );
	if ( ! state ) return createAppState();
	return state;

}
