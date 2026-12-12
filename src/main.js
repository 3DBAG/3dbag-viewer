import Vue from 'vue';
import App from './App.vue';
import router from './router';
import i18n from "./locale/i18n";
import '@mdi/font/css/materialdesignicons.css';
import Buefy from 'buefy';
import '@/styles/bulma.scss';

import manifest from '@manifest';
import { resolveVersionManifest } from '@/config';
import { getServiceNotice, normalizeMenu, normalizeSettings } from '@/utils/manifest';

const configuredManifest = resolveVersionManifest( manifest );
const configuredVersions = configuredManifest.versions || {};
const configuredVersionData = configuredVersions[ configuredManifest.latest ] || {};

Vue.use( Buefy );

Vue.config.productionTip = false;

new Vue( {
	data: {
		menu: normalizeMenu( configuredManifest ),
		settings: normalizeSettings( configuredManifest ),
		serviceNotice: getServiceNotice( configuredManifest ),
		viewerLocations: Object.values( configuredManifest.locations || {} ),
		version_data: configuredVersionData,
		version_number: configuredManifest.latest,
		versions_data_archived: Object.fromEntries(
			Object.entries( configuredVersions ).filter( ( [ , version ] ) => version.archive_public )
		)
	},
	render: h => h( App ),
	router,
	i18n
} ).$mount( '#app' );
