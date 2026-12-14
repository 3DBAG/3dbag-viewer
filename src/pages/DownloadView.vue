<template>
  <Dialog
    :open="open"
    :modal="isExpanded"
    :close-on-outside-press="isExpanded"
    @open-change="onOpenChange"
  >
    <DialogBackdrop
      v-if="isExpanded"
      class="download-backdrop"
    />
    <DialogContent
      class="download-dialog"
      :class="{ 'is-expanded': isExpanded }"
      initial-focus="[data-slot='dialog-close']"
    >
      <div class="download-dialog-header">
        <DialogTitle class="sr-only">
          {{ t( 'download.dialogTitle' ) }}
        </DialogTitle>
        <Tabs
          class="download-tabs"
          :value="activeTab"
          @value-change="onTabChange"
        >
          <div class="download-tabs-bar">
            <TabsList
              class="download-tabs-list"
              :aria-label="t( 'download.sections' )"
            >
              <TabsTab
                v-for="item in DOWNLOAD_TABS"
                :key="item.value"
                :value="item.value"
                class="download-tab"
              >
                <TabsTabIcon>
                  <AppIcon
                    :name="item.icon"
                    :size="14"
                  />
                </TabsTabIcon>
                <span>{{ t( item.labelKey ) }}</span>
              </TabsTab>
              <TabsIndicator class="download-tabs-indicator" />
            </TabsList>
            <DialogClose
              class="download-close"
              :aria-label="t( 'download.close' )"
            >
              <AppIcon
                name="close"
                :size="15"
              />
            </DialogClose>
          </div>

          <TabsPanel
            value="tiles"
            class="download-panel"
          >
            <div
              id="tile-downloads"
              class="tile-downloads"
            >
              <div
                v-if="canPickTile && !tileFiles.length"
                class="download-prompt"
              >
                <p class="download-prompt-main">
                  <AppIcon
                    name="cursor-default-click-outline"
                    :size="15"
                  />
                  <span>{{ t( 'download.selectedtilefalse' ) }}</span>
                </p>
                <p
                  v-if="canZoomOut"
                  class="download-prompt-tip"
                >
                  <strong>{{ t( 'download.zoomOutTipLabel' ) }}:</strong>
                  <i18n-t
                    keypath="download.zoomOutTip"
                    tag="span"
                  >
                    <template #action>
                      <Button
                        class="download-prompt-action"
                        @click="emit( 'zoom-out' )"
                      >
                        {{ t( 'download.zoomOutAction' ) }}
                      </Button>
                    </template>
                  </i18n-t>
                </p>
              </div>

              <div
                v-if="tileFiles.length"
                class="tile-download"
              >
                <div
                  class="tile-summary"
                  aria-live="polite"
                >
                  <span class="tile-summary-label">{{ t( 'tilenumber' ) }}</span>
                  <strong
                    class="tile-summary-id"
                    :style="{ '--tile-id-chars': selectedTile.length }"
                  >{{ selectedTile }}</strong>
                  <span class="tile-summary-version">{{ versionNumber }}</span>
                </div>
                <ul class="tile-download-list">
                  <li
                    v-for="file in tileFiles"
                    :key="file.format"
                    class="tile-download-item"
                  >
                    <div class="dl-group">
                      <a
                        :href="file.url"
                        class="dl-button"
                        :title="getUrlFileName( file.url )"
                        download
                      >
                        <AppIcon
                          class="dl-button-icon"
                          name="download"
                          :size="15"
                        />
                        <span class="dl-button-text">
                          <span class="dl-button-format">{{ file.format }}</span>
                          <span class="dl-button-ext">{{ getFileExtension( file.url ) }}</span>
                        </span>
                      </a>
                      <a
                        v-if="getCJLoupeUrl( file )"
                        :href="getCJLoupeUrl( file )"
                        class="dl-addon"
                        target="_blank"
                        rel="noopener noreferrer"
                        :title="t( 'download.openCJLoupe' )"
                        :aria-label="t( 'download.openCJLoupe' )"
                      >
                        <AppIcon
                          name="eye-outline"
                          :size="14"
                        />
                      </a>
                      <a
                        v-if="menu.documentation"
                        :href="config.docsUrl + '/' + currentLocale + '/delivery/' + file.format.toLowerCase()"
                        class="dl-addon"
                        target="_blank"
                        rel="noopener noreferrer"
                        :title="t( 'download.documentation' ) + ' ' + file.format"
                        :aria-label="t( 'download.documentation' ) + ' ' + file.format"
                      >
                        <AppIcon
                          name="book-open-variant"
                          :size="14"
                        />
                      </a>
                    </div>
                    <Button
                      v-if="file.sha256"
                      class="dl-hash"
                      :class="{ 'is-copied': copiedHash === file.sha256 }"
                      :title="file.sha256"
                      :aria-label="t( 'download.copySha' ) + ' ' + file.format"
                      @click="copyHash( file.sha256 )"
                    >
                      <span class="dl-hash-label">SHA-256</span>
                      <code>{{ copiedHash === file.sha256 ? t( 'download.copied' ) : shortHash( file.sha256 ) }}</code>
                      <AppIcon
                        :name="copiedHash === file.sha256 ? 'check' : 'content-copy'"
                        :size="12"
                      />
                    </Button>
                    <span
                      v-else
                      class="dl-hash is-unavailable"
                    >
                      <span class="dl-hash-label">SHA-256</span>
                      <span>{{ t( 'download.sha256inwfs' ) }}</span>
                    </span>
                  </li>
                </ul>
                <span
                  class="sr-only"
                  aria-live="polite"
                >{{ copiedHash ? t( 'download.copied' ) : '' }}</span>
              </div>

              <p
                v-else-if="!canPickTile"
                class="download-prompt"
              >
                {{ t( 'download.tilesUnavailable' ) }}
              </p>
            </div>
          </TabsPanel>

          <TabsPanel
            value="webservices"
            class="download-panel"
          >
            <div class="prose download-prose">
              <h3 id="webservices">
                {{ t( 'download.webservices' ) }}
              </h3>
              <p v-if="!webServiceRows.length">
                {{ t( 'download.webservicesUnavailable' ) }}
              </p>
              <p v-if="webServiceRows.length">
                {{ t( 'download.webservicespar' ) }}
              </p>

              <div
                v-if="webServiceRows.length"
                class="data-table-wrap"
              >
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>URL</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="source in webServiceRows"
                      :key="source.key"
                    >
                      <td>
                        <span class="cell-with-help">
                          <span>{{ source.label }}</span>
                          <a
                            v-if="menu.documentation"
                            :href="config.docsUrl + '/' + currentLocale + source.docsPath"
                            target="_blank"
                            rel="noopener noreferrer"
                            :aria-label="t( 'download.documentation' ) + ' ' + source.label"
                          >
                            <AppIcon
                              name="help-circle"
                              :size="14"
                            />
                          </a>
                        </span>
                      </td>
                      <td>
                        <a :href="source.href">{{ source.href }}</a>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </TabsPanel>

          <TabsPanel
            value="other"
            class="download-panel"
          >
            <div class="prose download-prose">
              <template v-if="tileIndexUrl">
                <h3>{{ t( 'download.tile_index' ) }}</h3>
                <p>{{ t( 'download.tile_index_par' ) }}</p>
                <div class="data-table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>{{ t( 'download.file' ) }}</th>
                        <th>{{ t( 'download.format' ) }}</th>
                        <th>{{ t( 'download.version' ) }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <a
                            :href="tileIndexUrl"
                            download
                          >{{ tileIndexUrl }}</a>
                        </td>
                        <td>
                          <span class="cell-with-help">
                            <span>FlatGeoBuf</span>
                            <a
                              v-if="menu.documentation"
                              :href="config.docsUrl + '/' + currentLocale + '/delivery/fgb'"
                              target="_blank"
                              rel="noopener noreferrer"
                              :aria-label="t( 'download.documentation' ) + ' FlatGeoBuf'"
                            >
                              <AppIcon
                                name="help-circle"
                                :size="14"
                              />
                            </a>
                          </span>
                        </td>
                        <td><code>{{ versionNumber }}</code></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </template>

              <hr v-if="tileIndexUrl && gpkgDump">

              <template v-if="gpkgDump">
                <h3 id="downloads-gpkg-dump">
                  GPKG data dump
                </h3>
                <p>{{ t( 'download.gpgkdumppar' ) }}</p>
                <div class="data-table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>{{ t( 'download.file' ) }}</th>
                        <th>SHA-256</th>
                        <th>{{ t( 'download.format' ) }}</th>
                        <th>{{ t( 'download.size' ) }}</th>
                        <th>{{ t( 'download.version' ) }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <a
                            :href="gpkgDump.url"
                            download
                          >{{ getUrlFileName( gpkgDump.url ) }}</a>
                        </td>
                        <td>
                          <code>{{ gpkgDump.sha256 || '—' }}</code>
                        </td>
                        <td>
                          <span class="cell-with-help">
                            <span>GPKG</span>
                            <a
                              v-if="menu.documentation"
                              :href="config.docsUrl + '/' + currentLocale + '/delivery/gpkg'"
                              target="_blank"
                              rel="noopener noreferrer"
                              :aria-label="t( 'download.documentation' ) + ' GPKG'"
                            >
                              <AppIcon
                                name="help-circle"
                                :size="14"
                              />
                            </a>
                          </span>
                        </td>
                        <td>{{ gpkgDump.filesize || '—' }}</td>
                        <td><code>{{ versionNumber }}</code></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </template>

              <template v-if="auxiliaryFiles.length">
                <h3 id="metadata">
                  Metadata
                </h3>
                <p>{{ t( 'download.metadatapar' ) }}</p>
                <div class="data-table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>{{ t( 'download.format' ) }}</th>
                        <th>{{ t( 'download.file' ) }}</th>
                        <th>{{ t( 'download.description' ) }}</th>
                        <th>{{ t( 'download.version' ) }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        v-for="file in auxiliaryFiles"
                        :key="file.key"
                      >
                        <td><code>{{ file.format }}</code></td>
                        <td>
                          <a
                            :href="file.url"
                            download
                          >{{ getUrlFileName( file.url ) }}</a>
                        </td>
                        <td>{{ t( file.descriptionKey ) }}</td>
                        <td><code>{{ versionNumber }}</code></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </template>

              <Button
                v-if="metadataUrl"
                class="metadata-preview-button"
                :aria-expanded="String( showMetadataJSON )"
                @click="toggleMetadataPreview"
              >
                <AppIcon
                  name="magnify"
                  :size="14"
                />
                <span>{{ t( 'download.previewMetadata' ) }}</span>
              </Button>
              <div
                v-if="showMetadataJSON && metadataJSON"
                class="metadata-preview"
              >
                <VueJsonPretty
                  :data="metadataJSON"
                  :show-length="true"
                />
              </div>

              <template v-if="archivedVersions.length">
                <h3 id="downloads-versions-dump">
                  {{ t( 'download.archived_title' ) }}
                </h3>
                <div class="data-table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>{{ t( 'download.version' ) }}</th>
                        <th v-if="hasArchivedMetadata">
                          Metadata
                        </th>
                        <th v-if="hasArchivedGpkgDump">
                          {{ t( 'download.gpkg_dump' ) }}
                        </th>
                        <th v-if="hasArchivedTileIndex">
                          {{ t( 'download.tile_index' ) }}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        v-for="entry in archivedVersions"
                        :key="entry.version"
                      >
                        <td><code>{{ entry.version }}</code></td>
                        <td v-if="hasArchivedMetadata">
                          <a
                            v-if="entry.metadata"
                            :href="entry.metadata"
                            download
                          >{{ getUrlFileName( entry.metadata ) }}</a>
                          <span v-else>—</span>
                        </td>
                        <td v-if="hasArchivedGpkgDump">
                          <a
                            v-if="entry.gpkgDump"
                            :href="entry.gpkgDump.url"
                            download
                          >{{ getUrlFileName( entry.gpkgDump.url ) }}</a>
                          <template v-if="entry.gpkgDump">
                            (<a :href="entry.gpkgDump.url + '.sha256.txt'">SHA-256</a>)
                          </template>
                          <span v-else>—</span>
                        </td>
                        <td v-if="hasArchivedTileIndex">
                          <a
                            v-if="entry.tileIndex"
                            :href="entry.tileIndex"
                            download
                          >{{ entry.tileIndex }}</a>
                          <span v-else>—</span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </template>
            </div>
          </TabsPanel>

          <TabsPanel
            value="terms"
            class="download-panel"
          >
            <div class="prose download-prose">
              <h3>{{ t( 'download.terms' ) }}</h3>
              <i18n-t
                keypath="download.termsAttribution"
                tag="p"
                xmlns:cc="http://creativecommons.org/ns#"
                xmlns:dct="http://purl.org/dc/terms/"
              >
                <template #product>
                  <a
                    property="dct:title"
                    rel="cc:attributionURL"
                    :href="config.webUrl"
                  >3DBAG</a>
                </template>
                <template #group>
                  <a
                    rel="cc:attributionURL dct:creator"
                    property="cc:attributionName"
                    :href="config.geoinfoUrl"
                  >{{ t( 'download.termsResearchGroup' ) }}</a>
                </template>
                <template #threeDgi>
                  <a
                    rel="cc:attributionURL dct:creator"
                    property="cc:attributionName"
                    :href="config.threeDgiUrl"
                  >3DGI</a>
                </template>
                <template #license>
                  <a
                    class="cc-link"
                    :href="config.creativecommonsUrl"
                    target="_blank"
                    rel="license noopener noreferrer"
                  >CC BY 4.0<img
                    class="cc-icon"
                    alt=""
                    :src="config.creativeCommonsIconUrl + '/cc.svg?ref=chooser-v1'"
                  ><img
                    class="cc-icon"
                    alt=""
                    :src="config.creativeCommonsIconUrl + '/by.svg?ref=chooser-v1'"
                  ></a>
                </template>
              </i18n-t>
              <i18n-t
                v-if="menu.documentation"
                keypath="download.termsReadMore"
                tag="p"
              >
                <template #link>
                  <a
                    :href="config.docsUrl + '/' + currentLocale + '/copyright'"
                    target="_blank"
                    rel="noopener noreferrer"
                  >{{ t( 'download.termsReadMoreLink' ) }}</a>
                </template>
              </i18n-t>
            </div>
          </TabsPanel>
        </Tabs>
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import VueJsonPretty from 'vue-json-pretty';
import 'vue-json-pretty/lib/styles.css';
import { Button } from '@ui-sdk/vue/button';
import {
	Dialog,
	DialogBackdrop,
	DialogClose,
	DialogContent,
	DialogTitle
} from '@ui-sdk/vue/dialog';
import {
	Tabs,
	TabsIndicator,
	TabsList,
	TabsPanel,
	TabsTab,
	TabsTabIcon
} from '@ui-sdk/vue/tabs';
import AppIcon from '@/components/AppIcon.vue';
import { useAppState } from '@/appState';
import { appConfig } from '@/config';
import {
	getArchivedVersions,
	getAuxiliaryFiles,
	getGpkgDump,
	getWebServiceRows,
	isDefinedUrl
} from '@/utils/manifest';

const DOWNLOAD_TABS = [
	{ value: 'tiles', icon: 'grid', labelKey: 'download.tiles' },
	{ value: 'webservices', icon: 'web', labelKey: 'download.webservices' },
	{ value: 'other', icon: 'files', labelKey: 'download.other' },
	{ value: 'terms', icon: 'scale', labelKey: 'download.terms' }
];

const props = defineProps( {
	open: { type: Boolean, default: true },
	tab: { type: String, required: true },
	tileIndexUrl: { type: String, default: null },
	tileFormats: { type: Array, required: true },
	selectedTile: { type: String, default: null },
	tileAttributes: { type: Object, default: null },
	canPickTile: Boolean,
	canZoomOut: Boolean
} );

const emit = defineEmits( [ 'tab-change', 'zoom-out', 'close' ] );

const { menu, settings, versionData, versionNumber, versionsDataArchived } = useAppState();
const route = useRoute();
const { t } = useI18n();
const config = appConfig;
const currentLocale = computed( () => String( route.params.locale || 'en' ) );

const activeTab = ref( props.tab );
const showMetadataJSON = ref( false );
const metadataJSON = ref( null );
const copiedHash = ref( null );
let copiedTimeout = null;

watch( () => props.tab, value => {

	activeTab.value = value;

} );

const isExpanded = computed( () => activeTab.value !== 'tiles' );

const tileFiles = computed( () => {

	if ( ! props.tileIndexUrl || ! props.selectedTile ) return [];
	const [ x, y, z ] = props.selectedTile.split( '-' );
	return props.tileFormats.map( ( { key, hashProperty } ) => ( {
		format: key,
		url: versionData[ key ].replaceAll( '{TID_X}', x ).replaceAll( '{TID_Y}', y ).replaceAll( '{TID_Z}', z ),
		sha256: props.tileAttributes?.[ hashProperty ]
	} ) );

} );

const gpkgDump = getGpkgDump( versionData );
const metadataUrl = isDefinedUrl( versionData.metadata ) ? versionData.metadata : null;
const auxiliaryFiles = getAuxiliaryFiles( versionData );
const webServiceRows = getWebServiceRows( versionData );
const archivedVersions = getArchivedVersions( versionsDataArchived );
const hasArchivedMetadata = archivedVersions.some( entry => entry.metadata );
const hasArchivedGpkgDump = archivedVersions.some( entry => entry.gpkgDump );
const hasArchivedTileIndex = archivedVersions.some( entry => entry.tileIndex );

function onOpenChange( nextOpen ) {

	if ( ! nextOpen ) emit( 'close' );

}

function onTabChange( nextTab ) {

	if ( ! nextTab || nextTab === activeTab.value ) return;
	activeTab.value = nextTab;
	emit( 'tab-change', nextTab );

}

function getUrlFileName( url ) {

	try {

		return decodeURIComponent( new URL( url, window.location.href ).pathname.split( '/' ).pop() );

	} catch {

		return url.split( /[?#]/ )[ 0 ].split( '/' ).pop();

	}

}

function getFileExtension( url ) {

	const name = getUrlFileName( url );
	const index = name.indexOf( '.' );
	return index > 0 ? name.slice( index ) : '';

}

function shortHash( hash ) {

	return hash.length > 16 ? `${ hash.slice( 0, 6 ) }…${ hash.slice( - 4 ) }` : hash;

}

async function copyHash( hash ) {

	try {

		if ( navigator.clipboard && window.isSecureContext ) {

			await navigator.clipboard.writeText( hash );

		} else {

			const textarea = document.createElement( 'textarea' );
			textarea.value = hash;
			textarea.setAttribute( 'readonly', '' );
			textarea.style.position = 'fixed';
			textarea.style.opacity = '0';
			document.body.appendChild( textarea );
			textarea.select();
			document.execCommand( 'copy' );
			document.body.removeChild( textarea );

		}

	} catch ( error ) {

		console.error( error );
		return;

	}
	copiedHash.value = hash;
	clearTimeout( copiedTimeout );
	copiedTimeout = setTimeout( () => {

		copiedHash.value = null;

	}, 1500 );

}

function getCJLoupeUrl( file ) {

	if ( ! settings.cjloupe || ! [ 'CityJSON', 'CityJSONL' ].includes( file.format ) ) return null;
	return `https://3dgi.github.io/CJLoupe/?cj=${ encodeURIComponent( file.url ) }`;

}

async function toggleMetadataPreview() {

	showMetadataJSON.value = ! showMetadataJSON.value;
	if ( ! showMetadataJSON.value || metadataJSON.value ) return;
	try {

		const response = await fetch( metadataUrl );
		metadataJSON.value = await response.json();

	} catch ( error ) {

		showMetadataJSON.value = false;
		console.error( error );

	}

}

onBeforeUnmount( () => {

	clearTimeout( copiedTimeout );

} );
</script>

<style>
.download-backdrop {
	background: var(--ui-overlay);
	transition: opacity 180ms ease;
}

.download-backdrop:is([data-starting-style], [data-ending-style]) {
	opacity: 0;
}

.download-dialog {
	position: fixed;
	inset: auto 0 0 0;
	margin: 0 auto;
	padding: 0;
	gap: 0;
	width: fit-content;
	min-width: min(24rem, calc(100vw - 1rem));
	max-width: min(68rem, calc(100vw - 1rem));
	max-height: min(55dvh, 32rem);
	border: 1px solid var(--ui-foreground);
	border-bottom: 0;
	border-radius: 0;
	overflow: hidden;
	background: var(--ui-background);
	box-shadow: var(--ui-shadow);
	transition: opacity 180ms ease, transform 180ms ease;
}

.download-dialog.is-expanded {
	width: min(68rem, calc(100vw - 1rem));
	max-height: calc(100dvh - 3.5rem);
}

.download-dialog:is([data-starting-style], [data-ending-style]) {
	opacity: 0;
	transform: translateY(12px);
}

.download-dialog-header {
	display: flex;
	flex-direction: column;
	min-height: 0;
	flex: 1;
}

.download-tabs {
	display: flex;
	flex-direction: column;
	flex: 1;
	min-height: 0;
}

.download-tabs-bar {
	display: flex;
	align-items: stretch;
	justify-content: space-between;
	flex: none;
	border-bottom: 1px solid var(--ui-border);
	background: var(--surface-subtle);
}

.download-tabs-list {
	position: relative;
	display: flex;
	align-items: stretch;
	min-width: 0;
	overflow-x: auto;
	border-bottom: 0;
	padding-inline: 0.5rem;
}

.download-tab {
	flex: none;
	height: 2.5rem;
	padding-inline: 0.85rem;
	margin-bottom: 0;
	border-bottom: 0;
	font-size: 0.8125rem;
	font-weight: 500;
	color: var(--ui-muted-foreground);
	white-space: nowrap;
}

.download-tab[data-selected] {
	color: var(--ui-foreground);
	font-weight: 600;
}

.download-tabs-indicator {
	position: absolute;
	bottom: 0;
	left: var(--active-tab-left);
	width: var(--active-tab-width);
	height: 2px;
	background: var(--ui-foreground);
	transition: left 160ms ease, width 160ms ease;
}

.download-tabs-indicator:not([data-visible]) {
	display: none;
}

.download-tabs-indicator[data-activation-direction="none"] {
	transition: none;
}

.download-close {
	width: 2.5rem;
	height: 2.5rem;
	padding: 0;
	border: 0;
	border-left: 1px solid var(--ui-border);
	background: transparent;
	color: var(--ui-foreground);
}

.download-close:hover:not([data-disabled]) {
	background: var(--ui-muted);
}

.download-panel {
	min-height: 0;
	overflow: auto;
	overscroll-behavior: contain;
}

.download-panel:not([hidden]) {
	padding: 0.9rem 1.1rem 1.1rem;
}

.download-prose {
	font-size: 0.85rem;
}

.download-prompt {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.45rem;
	padding: 0.5rem 0;
	color: var(--ui-muted-foreground);
	font-size: 0.85rem;
	text-align: center;
}

.download-prompt-main,
.download-prompt-tip {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: 0.4rem;
	margin: 0;
}

.download-prompt-tip {
	font-size: 0.8rem;
}

.download-prompt-tip strong {
	color: var(--ui-foreground);
}

.download-prompt-action {
	display: inline-flex;
	align-items: center;
	height: auto;
	margin-inline: 0.15rem;
	padding: 0.08rem 0.45rem;
	font-size: inherit;
	font-weight: 600;
	line-height: 1.35;
	color: var(--ui-foreground);
	background: var(--ui-background);
	border: 1px solid var(--ui-input);
	vertical-align: baseline;
}

.download-prompt-action:hover:not([data-disabled]) {
	background: var(--ui-muted);
	border-color: var(--ui-foreground);
}

.tile-download {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.85rem 1.1rem;
}

.tile-summary {
	--tile-summary-width: 6.25rem;
	display: flex;
	flex: none;
	flex-direction: column;
	width: calc(var(--tile-summary-width) + 1.1rem + 1px);
	padding-right: 1.1rem;
	line-height: 1.3;
	border-right: 1px solid var(--ui-border);
}

.tile-summary-label,
.tile-summary-version {
	color: var(--ui-muted-foreground);
	font-size: 0.72rem;
	letter-spacing: 0.03em;
	text-transform: uppercase;
	white-space: nowrap;
}

.tile-summary-id {
	color: var(--ui-foreground);
	font-family: var(--ui-font-mono);
	font-size: min(1.2rem, calc(var(--tile-summary-width) / (var(--tile-id-chars) * 0.6)));
	font-weight: 600;
	line-height: 1.45rem;
	white-space: nowrap;
	font-variant-numeric: tabular-nums;
}

.tile-download-list {
	display: flex;
	flex-wrap: wrap;
	justify-content: flex-start;
	gap: 0.75rem 0.9rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

.tile-download-item {
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: 0.3rem;
}

.dl-group {
	display: inline-flex;
	align-items: stretch;
	border: 1px solid var(--highlight);
}

.dl-button,
.dl-addon {
	display: inline-flex;
	align-items: center;
	color: var(--ui-foreground);
	background: var(--highlight);
	text-decoration: none;
	transition: background-color 120ms ease;
}

.dl-button {
	gap: 0.55rem;
	min-width: 8.75rem;
	padding: 0.45rem 0.9rem 0.45rem 0.7rem;
}

.dl-addon {
	justify-content: center;
	width: 2.1rem;
	color: rgb(15 23 42 / 0.78);
	border-left: 1px solid rgb(15 23 42 / 0.16);
}

.dl-button:hover,
.dl-addon:hover {
	color: var(--ui-foreground);
	background: var(--highlight-hover);
}

.dl-button:focus-visible,
.dl-addon:focus-visible {
	outline: 2px solid var(--ui-ring);
	outline-offset: 1px;
}

.dl-button-icon {
	flex: none;
}

.dl-button-text {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	line-height: 1.15;
}

.dl-button-format {
	font-size: 0.85rem;
	font-weight: 600;
}

.dl-button-ext {
	color: rgb(15 23 42 / 0.72);
	font-family: var(--ui-font-mono);
	font-size: 0.68rem;
}

.dl-hash {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 0.3rem;
	height: 1.6rem;
	padding: 0 0.45rem;
	color: var(--ui-muted-foreground);
	font-size: 0.7rem;
	line-height: 1.3;
	white-space: nowrap;
	background: transparent;
	border: 1px solid var(--ui-border);
}

.dl-hash:hover:not([data-disabled]) {
	color: var(--ui-foreground);
	background: var(--ui-muted);
	border-color: var(--ui-input);
}

.dl-hash.is-unavailable {
	cursor: default;
	border-style: dashed;
}

.dl-hash-label {
	font-size: 0.625rem;
	font-weight: 600;
	letter-spacing: 0.04em;
}

.dl-hash code {
	padding: 0;
	border: 0;
	background: transparent;
	color: inherit;
	font-family: var(--ui-font-mono);
	font-size: inherit;
}

.dl-hash.is-copied {
	color: var(--success);
	border-color: var(--success);
}

.cell-with-help {
	display: inline-flex;
	align-items: center;
	gap: 0.35rem;
}

.metadata-preview-button {
	margin-top: 0.25rem;
}

.metadata-preview {
	margin-top: 0.75rem;
	padding: 0.75rem;
	border: 1px solid var(--ui-border);
	background: var(--surface-subtle);
	overflow-x: auto;
}

.cc-link {
	display: inline-flex;
	align-items: center;
	gap: 0.2rem;
}

.cc-icon {
	height: 1.1rem;
	vertical-align: text-bottom;
}
</style>
