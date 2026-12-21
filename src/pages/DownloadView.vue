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
        <div
          v-if="appConfig.environment === 'staging'"
          class="preview-notice"
        >
          <span>{{ t( 'preview.warning' ) }}</span>
          <a :href="appConfig.productionWebUrl">{{ t( 'preview.published' ) }}</a>
        </div>
        <Tabs
          class="download-tabs"
          :value="activeTab"
          @value-change="onTabChange"
        >
          <div
            ref="tabsBar"
            class="download-tabs-bar"
          >
            <TabsList
              class="download-tabs-list"
              :aria-label="t( 'download.sections' )"
            >
              <TabsTab
                v-for="item in tabs"
                :key="item.value"
                :value="item.value"
                class="download-tab"
                @click="highlightSection( item.value )"
              >
                <TabsTabIcon>
                  <AppIcon
                    :name="item.icon"
                    :size="14"
                  />
                </TabsTabIcon>
                <span
                  class="download-tab-label"
                  :data-label="t( item.labelKey )"
                >{{ t( item.labelKey ) }}</span>
              </TabsTab>
              <TabsIndicator class="download-tabs-indicator" />
            </TabsList>
            <div
              v-if="isExpanded"
              ref="languageTarget"
              class="download-language"
            />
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
            v-if="hasTab( 'tiles' )"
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
                <p
                  class="download-prompt-main"
                  role="status"
                >
                  <AppIcon
                    :name="tileIndexLoading ? 'loader' : 'cursor-default-click-outline'"
                    :class="{ 'tile-index-loading': tileIndexLoading }"
                    :size="15"
                  />
                  <span>{{ t( tileIndexLoading ? 'download.loadingTileIndex' : 'download.selectedtilefalse' ) }}</span>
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
                  ref="tileSummary"
                  class="tile-summary"
                  aria-live="polite"
                >
                  <span class="tile-summary-label">{{ t( 'download.tileId' ) }}</span>
                  <strong
                    class="tile-summary-id"
                    :style="{ '--tile-id-chars': selectedTile.length }"
                  >{{ selectedTile }}</strong>
                  <span class="tile-summary-version">{{ versionNumber }}</span>
                  <Button
                    class="copy-pill tile-focus-action"
                    @click="focusTile( tileSummary.closest( '.download-dialog' ).getBoundingClientRect().height )"
                  >
                    <AppIcon
                      name="scan"
                      :size="14"
                    />
                    {{ t( 'download.zoomToTile' ) }}
                  </Button>
                </div>
                <div class="tile-download-controls">
                  <ul class="tile-download-list">
                    <li
                      v-for="file in tileFiles"
                      :key="compactTiles ? selectedTile : file.url"
                      class="tile-download-item"
                    >
                      <DownloadButton
                        :url="file.url"
                        :file-name="getUrlFileName( file.url )"
                        :label="file.format"
                        :detail="getFileExtension( file.url )"
                        :copy-label="compactTiles ? null : t( 'download.copyUrl' ) + ' ' + file.format"
                        :stack-actions="!compactTiles"
                      >
                        <template
                          v-if="showFormatPicker || getCJLoupeUrl( file )"
                          #actions
                        >
                          <a
                            v-if="getCJLoupeUrl( file )"
                            :href="getCJLoupeUrl( file )"
                            target="_blank"
                            rel="noopener noreferrer"
                            :title="t( 'download.openCJLoupe' )"
                            :aria-label="t( 'download.openCJLoupe' )"
                          >
                            <AppIcon
                              name="eye-outline"
                              :size="menu.documentation ? 12 : 14"
                            />
                          </a>
                          <DropDownSelector
                            v-if="showFormatPicker"
                            v-model="selectedFormat"
                            :options="formatOptions"
                            :title="t( 'download.format' )"
                            dropup
                          />
                        </template>
                      </DownloadButton>
                      <div
                        :key="file.url"
                        class="tile-copy-actions"
                      >
                        <CopyButton
                          v-if="compactTiles"
                          class="copy-pill"
                          :value="file.url"
                          label="URL"
                          :title="t( 'download.copyUrl' )"
                          :aria-label="t( 'download.copyUrl' ) + ' ' + file.format"
                        />
                        <a
                          v-if="menu.documentation"
                          class="copy-pill"
                          :href="appConfig.docsUrl + '/' + currentLocale + '/delivery/' + file.format.toLowerCase()"
                          target="_blank"
                          rel="noopener noreferrer"
                          :title="t( 'download.formatDocs', { format: file.format } )"
                          :aria-label="t( 'download.formatDocs', { format: file.format } )"
                        >
                          <AppIcon
                            name="book-open-variant"
                            :size="13"
                          />
                          Docs
                        </a>
                        <CopyButton
                          v-if="!compactTiles && file.sha256"
                          class="copy-pill"
                          :value="file.sha256"
                          label="SHA-256"
                          :title="file.sha256"
                          :aria-label="t( 'download.copySha' ) + ' ' + file.format"
                        />
                      </div>
                    </li>
                  </ul>
                </div>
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
            v-if="isExpanded"
            :value="activeTab"
            class="download-panel download-panel-flush"
            @scroll.passive="onPanelScroll"
            @scrollend="scrollingToSection = false"
          >
            <div ref="allContentRef">
              <div
                v-if="hasTab( 'webservices' )"
                id="download-section-webservices"
                class="download-section"
              >
                <div class="download-section-head">
                  <div class="download-section-title">
                    <AppIcon
                      name="web"
                      :size="16"
                    />
                    <h3 id="webservices">
                      {{ t( 'download.webservices' ) }}
                    </h3>
                    <code class="dataset-version">{{ versionNumber }}</code>
                  </div>
                  <p class="download-section-desc">
                    {{ webServiceGroups.length ? t( 'download.webservicespar' ) : t( 'download.webservicesUnavailable' ) }}
                  </p>
                </div>

                <ul
                  v-if="webServiceGroups.length"
                  class="service-list"
                >
                  <li
                    v-for="group in webServiceGroups"
                    :key="group.key"
                    class="download-card"
                  >
                    <div class="download-card-head">
                      <h3>{{ group.label }}</h3>
                      <p class="download-section-desc">
                        {{ t( 'download.services.' + group.key ) }}
                        <a
                          v-if="menu.documentation"
                          class="download-docs"
                          :href="appConfig.docsUrl + '/' + currentLocale + group.docsPath"
                          target="_blank"
                          rel="noopener noreferrer"
                          :aria-label="t( 'download.viewDocs' ) + ' ' + group.label"
                        >{{ t( 'download.viewDocs' ) }} <span aria-hidden="true">↗</span></a>
                      </p>
                    </div>
                    <div class="service-urls">
                      <div
                        v-for="entry in group.entries"
                        :key="entry.key"
                        class="url-field"
                      >
                        <span
                          v-if="entry.tag"
                          class="url-field-tag"
                        >{{ entry.tag }}</span>
                        <code
                          class="url-field-value"
                          :title="entry.href"
                        >{{ entry.href }}</code>
                        <CopyButton
                          class="url-field-btn"
                          :value="entry.href"
                          :label="t( 'download.copy' )"
                          :aria-label="t( 'download.copyUrl' ) + ' ' + entry.ariaLabel"
                        />
                        <a
                          class="url-field-open"
                          :href="entry.href"
                          target="_blank"
                          rel="noopener noreferrer"
                          :title="t( 'download.openUrl' )"
                          :aria-label="t( 'download.openUrl' ) + ' ' + entry.ariaLabel"
                        >
                          <AppIcon
                            name="open-in-new"
                            :size="13"
                          />
                        </a>
                      </div>
                    </div>
                  </li>
                </ul>
              </div>

              <div
                v-if="hasTab( 'other' )"
                id="download-section-other"
                class="download-section"
              >
                <div class="download-section-head">
                  <div class="download-section-title">
                    <AppIcon
                      name="files"
                      :size="16"
                    />
                    <h3>{{ t( 'download.other' ) }}</h3>
                    <code class="dataset-version">{{ versionNumber }}</code>
                  </div>
                  <p class="download-section-desc">
                    {{ t( 'download.otherpar' ) }}
                  </p>
                </div>
                <section
                  v-for="card in datasetCards"
                  :key="card.key"
                  class="download-card"
                >
                  <div class="download-card-head">
                    <h3 :id="card.id">
                      {{ card.title }}
                    </h3>
                    <p class="download-section-desc">
                      {{ card.description }}
                      <a
                        v-if="menu.documentation && card.docsPath"
                        class="download-docs"
                        :href="appConfig.docsUrl + '/' + currentLocale + card.docsPath"
                        target="_blank"
                        rel="noopener noreferrer"
                        :aria-label="t( 'download.viewDocs' ) + ' ' + card.title"
                      >{{ t( 'download.viewDocs' ) }} <span aria-hidden="true">↗</span></a>
                    </p>
                  </div>
                  <div class="download-card-actions">
                    <DownloadButton
                      :url="card.url"
                      :file-name="getUrlFileName( card.url )"
                      :label="card.filesize ? t( 'download.downloadWithSize', { size: card.filesize } ) : t( 'download.downloadFile' )"
                      :detail="getUrlFileName( card.url )"
                      :copy-label="t( 'download.copyUrl' ) + ' ' + card.title"
                    />
                    <CopyButton
                      v-if="card.sha256"
                      class="copy-pill"
                      :value="card.sha256"
                      :title="card.sha256"
                      :aria-label="t( 'download.copySha' ) + ' ' + card.format"
                      label="SHA-256"
                    />
                  </div>
                </section>
              </div>

              <div
                v-if="hasTab( 'archive' )"
                id="download-section-archive"
                class="download-section"
              >
                <div class="download-section-head">
                  <div class="download-section-title">
                    <AppIcon
                      name="archive"
                      :size="16"
                    />
                    <h3 id="downloads-versions-dump">
                      {{ t( 'download.archived_title' ) }}
                    </h3>
                  </div>
                </div>
                <div class="download-card">
                  <div class="data-table-wrap">
                    <table class="data-table archived-table">
                      <thead>
                        <tr>
                          <th>{{ t( 'download.version' ) }}</th>
                          <th
                            v-for="col in archivedColumns"
                            :key="col.key"
                          >
                            {{ col.heading }}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr
                          v-for="entry in archivedVersions"
                          :key="entry.version"
                        >
                          <td><code>{{ entry.version }}</code></td>
                          <td
                            v-for="col in archivedColumns"
                            :key="col.key"
                          >
                            <div
                              v-if="col.url( entry )"
                              class="table-actions"
                            >
                              <DownloadButton
                                :url="col.url( entry )"
                                :file-name="getUrlFileName( col.url( entry ) )"
                                :label="col.buttonLabel"
                                :copy-label="t( 'download.copyUrl' ) + ' ' + entry.version + ' ' + col.buttonLabel"
                              />
                              <CopyButton
                                v-if="col.key === 'gpkg' && entry.gpkgDump.sha256"
                                class="copy-pill"
                                :value="entry.gpkgDump.sha256"
                                :title="entry.gpkgDump.sha256"
                                :aria-label="t( 'download.copySha' ) + ' ' + entry.version + ' ' + col.buttonLabel"
                                label="SHA-256"
                              />
                            </div>
                            <span v-else>—</span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div
                id="download-section-terms"
                class="download-section"
              >
                <div class="download-section-head">
                  <div class="download-section-title">
                    <AppIcon
                      name="scale"
                      :size="16"
                    />
                    <h3>{{ t( 'download.terms' ) }}</h3>
                  </div>
                </div>
                <div class="download-card terms-card">
                  <i18n-t
                    keypath="download.termsAttribution"
                    tag="p"
                    class="terms-text"
                    xmlns:cc="http://creativecommons.org/ns#"
                    xmlns:dct="http://purl.org/dc/terms/"
                  >
                    <template #product>
                      <a
                        property="dct:title"
                        rel="cc:attributionURL"
                        :href="appConfig.webUrl"
                      >3DBAG</a>
                    </template>
                    <template #group>
                      <a
                        rel="cc:attributionURL dct:creator"
                        property="cc:attributionName"
                        :href="appConfig.geoinfoUrl"
                      >{{ t( 'download.termsResearchGroup' ) }}</a>
                    </template>
                    <template #threeDgi>
                      <a
                        rel="cc:attributionURL dct:creator"
                        property="cc:attributionName"
                        :href="appConfig.threeDgiUrl"
                      >3DGI</a>
                    </template>
                    <template #license>
                      <a
                        class="cc-link"
                        :href="appConfig.creativecommonsUrl"
                        target="_blank"
                        rel="license noopener noreferrer"
                      >CC BY 4.0<img
                        class="cc-icon"
                        alt=""
                        :src="appConfig.creativeCommonsIconUrl + '/cc.svg?ref=chooser-v1'"
                      ><img
                        class="cc-icon"
                        alt=""
                        :src="appConfig.creativeCommonsIconUrl + '/by.svg?ref=chooser-v1'"
                      ></a>
                    </template>
                  </i18n-t>
                  <i18n-t
                    v-if="menu.documentation"
                    keypath="download.termsReadMore"
                    tag="p"
                    class="terms-text"
                  >
                    <template #link>
                      <a
                        :href="appConfig.docsUrl + '/' + currentLocale + '/copyright'"
                        target="_blank"
                        rel="noopener noreferrer"
                      >{{ t( 'download.termsReadMoreLink' ) }}</a>
                    </template>
                  </i18n-t>
                </div>
              </div>
            </div>
          </TabsPanel>
        </Tabs>
      </div>
    </DialogContent>
  </Dialog>
</template>

<script>
export const DOWNLOAD_TABS = [
	{ value: 'tiles', icon: 'grid', labelKey: 'download.tiles' },
	{ value: 'webservices', icon: 'web', labelKey: 'download.webservices' },
	{ value: 'other', icon: 'files', labelKey: 'download.other' },
	{ value: 'archive', icon: 'archive', labelKey: 'download.archived_title' },
	{ value: 'terms', icon: 'scale', labelKey: 'download.terms' }
];
</script>

<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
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
import CopyButton from '@/components/CopyButton.vue';
import DropDownSelector from '@/components/DropDownSelector.vue';
import DownloadButton from '@/components/DownloadButton.vue';
import { useAppState } from '@/appState';
import { appConfig } from '@/config';
import {
	getAuxiliaryFiles,
	getGpkgDump,
	getWebServiceRows
} from '@/utils/manifest';

const props = defineProps( {
	open: { type: Boolean, default: true },
	tabs: { type: Array, default: () => DOWNLOAD_TABS },
	tab: { type: String, required: true },
	tileIndexUrl: { type: String, default: null },
	tileFormats: { type: Array, required: true },
	selectedTile: { type: String, default: null },
	tileAttributes: { type: Object, default: null },
	canPickTile: Boolean,
	tileIndexLoading: Boolean,
	canZoomOut: Boolean,
	focusTile: { type: Function, required: true }
} );

const emit = defineEmits( [ 'tab-change', 'zoom-out', 'close' ] );

const { menu, settings, versionData, versionNumber, archivedVersions } = useAppState();
const route = useRoute();
const { t } = useI18n();
const currentLocale = computed( () => String( route.params.locale || 'en' ) );

const hasTab = value => props.tabs.some( tab => tab.value === value );
const scrollSections = computed( () => props.tabs.filter( tab => tab.value !== 'tiles' ).map( tab => tab.value ) );
const activeTab = ref( props.tab );
const tabsBar = ref( null );
const allContentRef = ref( null );
const tileSummary = ref( null );
const scrollingToSection = ref( false );

function scrollToSection( tab, smooth = false ) {

	scrollingToSection.value = false;
	if ( tab === 'tiles' ) return;
	nextTick( () => {

		if ( activeTab.value !== tab ) return;
		const container = allContentRef.value?.parentElement;
		const target = allContentRef.value?.querySelector( `#download-section-${ tab }` );
		if ( ! container || ! target || ! container.scrollTo ) return;
		const top = target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
		const destination = Math.max( 0, Math.min( top, container.scrollHeight - container.clientHeight ) );
		scrollingToSection.value = Math.abs( destination - container.scrollTop ) >= 1;
		const behavior = smooth && 'onscrollend' in container ? 'smooth' : 'instant';
		container.scrollTo( { top: destination, behavior } );

	} );

}

function onPanelScroll( event ) {

	const container = event.currentTarget;
	if ( scrollingToSection.value ) {

		if ( ! ( 'onscrollend' in container ) ) scrollingToSection.value = false;
		return;

	}

	const { scrollTop, clientHeight, scrollHeight } = container;
	const range = scrollHeight - clientHeight;
	if ( range <= 0 ) return;

	// Move the reading line towards each edge so short sections remain reachable.
	const progress = Math.max( 0, Math.min( 1, scrollTop / range ) );
	const fraction = Math.max( 2 * progress - 1, Math.min( 0.4, 2 * progress ) );
	const line = container.getBoundingClientRect().top + clientHeight * fraction;
	let current = scrollSections.value[ 0 ];
	for ( const section of scrollSections.value ) {

		const el = allContentRef.value.querySelector( `#download-section-${ section }` );
		if ( el && el.getBoundingClientRect().top <= line ) current = section;

	}
	activeTab.value = current;

}

watch( () => props.tab, ( value, prev ) => {

	if ( value === activeTab.value ) return;
	activeTab.value = value;
	scrollToSection( value, prev !== 'tiles' );

} );

watch( [ activeTab, tabsBar ], () => {

	tabsBar.value?.querySelector( '.download-tab[data-selected]' )
		?.scrollIntoView?.( { block: 'nearest', inline: 'nearest' } );

}, { flush: 'post' } );

onMounted( () => {

	scrollToSection( activeTab.value );

} );

const isExpanded = computed( () => activeTab.value !== 'tiles' );

const languageTarget = inject( 'languageTarget' );

const formatOptions = Object.fromEntries( props.tileFormats.map( ( { key } ) => [ key, { name: key } ] ) );
// Reserve 13rem for the tile summary, padding and borders, then 10rem per format.
const mobile = window.matchMedia?.( `(width < ${ 13 + 10 * props.tileFormats.length }rem)` );
const compactTiles = ref( mobile?.matches );
const updateLayout = event => compactTiles.value = event.matches;
mobile?.addEventListener( 'change', updateLayout );
onBeforeUnmount( () => mobile?.removeEventListener( 'change', updateLayout ) );
const selectedFormat = ref( props.tileFormats[ 0 ]?.key );
const showFormatPicker = computed( () => compactTiles.value && props.tileFormats.length > 1 );

const tileFiles = computed( () => {

	if ( ! props.tileIndexUrl || ! props.selectedTile ) return [];
	const [ x, y, z ] = props.selectedTile.split( '-' );
	const formats = showFormatPicker.value ? props.tileFormats.filter( format => format.key === selectedFormat.value ) : props.tileFormats;
	return formats.map( ( { key, hashProperty } ) => ( {
		format: key,
		url: versionData[ key ].replaceAll( '{TID_X}', x ).replaceAll( '{TID_Y}', y ).replaceAll( '{TID_Z}', z ),
		sha256: props.tileAttributes?.[ hashProperty ]
	} ) );

} );

const gpkgDump = getGpkgDump( versionData );
const auxiliaryFiles = getAuxiliaryFiles( versionData );
const webServiceGroups = [];
const tilesetEntries = [];
for ( const row of getWebServiceRows( versionData ) ) {

	if ( row.key.startsWith( '3dtiles-' ) ) {

		tilesetEntries.push( { key: row.key, tag: row.label.replace( /^3D Tiles \((.+)\)$/, '$1' ), href: row.href, ariaLabel: row.label } );

	} else {

		webServiceGroups.push( { ...row, entries: [ { key: row.key, href: row.href, ariaLabel: row.label } ] } );

	}

}
if ( tilesetEntries.length ) {

	webServiceGroups.push( { key: '3dtiles', label: '3D Tiles', docsPath: '/delivery/webservices#3d-tiles', entries: tilesetEntries } );

}

const datasetCards = computed( () => [
	gpkgDump && {
		key: 'gpkg-dump',
		id: 'downloads-gpkg-dump',
		title: t( 'download.gpkg_dump_title' ),
		description: t( 'download.gpgkdumppar' ),
		format: 'GPKG',
		filesize: gpkgDump.filesize?.match( /^[\d.,]+\s*[KMGT]?B/i )?.[ 0 ].replace( /\s/g, '' ),
		url: gpkgDump.url,
		sha256: gpkgDump.sha256,
		docsPath: '/delivery/gpkg'
	},
	props.tileIndexUrl && {
		key: 'tile-index',
		title: t( 'download.tile_index' ),
		description: t( 'download.tile_index_par' ),
		url: props.tileIndexUrl,
		docsPath: '/delivery/fgb'
	},
	...auxiliaryFiles.map( file => ( {
		key: file.key,
		id: file.key,
		title: file.key === 'metadata' ? 'Metadata' : t( 'download.missingBuildings' ),
		description: t( file.descriptionKey ),
		url: file.url
	} ) )
].filter( Boolean ) );

const archivedColumns = computed( () => [
	{ key: 'metadata', heading: 'Metadata', buttonLabel: 'JSON', url: entry => entry.metadata },
	{ key: 'gpkg', heading: t( 'download.gpkg_dump_title' ), buttonLabel: 'GPKG', url: entry => entry.gpkgDump?.url },
	{ key: 'tileIndex', heading: t( 'download.tile_index' ), buttonLabel: 'FlatGeobuf', url: entry => entry.tileIndex }
].filter( col => archivedVersions.some( entry => col.url( entry ) ) ) );

function onOpenChange( nextOpen ) {

	if ( ! nextOpen ) emit( 'close' );

}

async function highlightSection( tab ) {

	if ( tab === 'tiles' ) return;
	await nextTick();
	const heading = allContentRef.value?.querySelector( `#download-section-${ tab } .download-section-head` );
	if ( ! heading || window.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches ) return;
	heading.animate?.( [
		{ backgroundColor: '#bfdbfe' },
		{ backgroundColor: '#bfdbfe', offset: 0.35 }
	], { duration: 1000, easing: 'ease-in-out' } );

}

function onTabChange( nextTab ) {

	if ( ! nextTab || nextTab === activeTab.value ) return;
	const wasExpanded = isExpanded.value;
	activeTab.value = nextTab;
	scrollToSection( nextTab, wasExpanded );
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
	return name.match( /-(?:obj|ifc)\.zip$|\..+$/i )?.[ 0 ] || '';

}

function getCJLoupeUrl( file ) {

	if ( ! settings.cjloupe || ! [ 'CityJSON', 'CityJSONL' ].includes( file.format ) ) return null;
	return `https://3dgi.github.io/CJLoupe/?cj=${ encodeURIComponent( file.url ) }`;

}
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
	width: min(58rem, calc(100vw - 1rem));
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
	max-height: calc(100dvh - var(--service-notice-height, 0px) - 3.5rem);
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

.download-tab-label {
	display: inline-flex;
	flex-direction: column;
	align-items: center;
}

.download-tab-label::after {
	content: attr(data-label);
	font-weight: 600;
	height: 0;
	visibility: hidden;
	overflow: hidden;
}

.download-tabs-indicator {
	position: absolute;
	bottom: 0;
	left: var(--active-tab-left);
	width: var(--active-tab-width);
	height: 2px;
	background: var(--ui-input);
	transition: left 160ms ease, width 160ms ease;
}

.download-tabs-indicator:not([data-visible]) {
	display: none;
}

.download-tabs-indicator[data-activation-direction="none"] {
	transition: none;
}

.download-language {
	align-self: center;
	margin-inline: auto 0.6rem;
	padding-inline-start: 0.5rem;
}

.download-close {
	flex: none;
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

.download-close:focus-visible,
.download-tab:focus-visible {
	outline-offset: -3px;
}

.download-panel {
	min-height: 0;
	overflow: auto;
	overscroll-behavior: contain;
}

.download-panel:not([hidden]) {
	padding: 1rem 1.1rem;
}

.download-panel-flush:not([hidden]) {
	padding: 0;
}

.tile-downloads {
	display: flex;
	align-items: center;
	min-height: 4.75rem;
}

.download-prompt {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.45rem;
	width: 100%;
	margin: 0;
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

.tile-index-loading {
	animation: tile-index-spin 0.8s linear infinite;
}

@keyframes tile-index-spin {
	to { transform: rotate(360deg); }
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
	align-items: center;
	gap: 1.1rem;
	width: 100%;
	min-height: inherit;
}

.tile-summary {
	--tile-summary-width: 7.5rem;
	display: flex;
	flex: none;
	flex-direction: column;
	align-self: flex-start;
	width: var(--tile-summary-width);
	line-height: 1.3;
}

.tile-summary-label {
	text-transform: uppercase;
}

.tile-summary-label,
.tile-summary-version {
	color: var(--ui-muted-foreground);
	font-size: 0.72rem;
	letter-spacing: 0.03em;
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

.tile-summary-version {
	font-family: var(--ui-font-mono);
}

.tile-summary .tile-focus-action {
	margin-top: 0.35rem;
	justify-content: center;
	padding: 0 0.25rem;
	font-size: 0.72rem;
}

.tile-download-controls {
	flex: 1;
	min-width: 0;
	padding-left: 1.1rem;
	border-left: 1px solid var(--ui-border);
}

.tile-download-list {
	display: flex;
	gap: 0.55rem;
	margin: 0;
	padding: 0;
	list-style: none;
}

.tile-download-item {
	display: flex;
	flex: 1;
	min-width: 0;
	flex-direction: column;
	align-items: stretch;
	gap: 0.3rem;
}

.tile-download-item .download-button {
	height: 2.85rem;
}

.tile-download-item .download-button-link {
	min-width: 0;
	justify-content: center;
}

.tile-copy-actions {
	display: flex;
	align-items: center;
	gap: 0.3rem;
	font-size: 0.68rem;
	color: var(--ui-muted-foreground);
}

.tile-copy-actions .copy-pill {
	flex: 1;
	justify-content: center;
	padding: 0 0.3rem;
	font-size: 0.7rem;
	text-decoration: none;
}

@media screen and (max-width: 768px) {
	.download-panel:has(.tile-download) {
		padding: 0.5rem;
	}

	.tile-download {
		gap: 0.5rem;
	}

	.tile-summary {
		align-self: center;
	}

	.tile-download-controls {
		padding-left: 0.5rem;
	}

	.tile-download-item .download-button-link {
		padding-inline: 0.35rem;
		gap: 0.3rem;
	}
}

.copy-pill.is-copied,
.url-field-btn.is-copied {
	color: var(--success);
	border-color: var(--success);
}

.download-section {
	display: flex;
	flex-direction: column;
	gap: 0;
}

.download-section + .download-section {
	border-top: 1px solid var(--ui-border);
}

.download-section-head,
.download-card-head {
	display: flex;
	flex-direction: column;
	gap: 0.45rem;
}

.download-section-head {
	padding: 1.35rem 1.5rem 1.15rem;
	border-bottom: 1px solid var(--ui-border);
	background: var(--ui-muted);
}

.download-section-head:last-child {
	border-bottom: 0;
}

.download-section-title {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.5rem;
	color: var(--ui-foreground);
}

.download-section-head h3 {
	margin: 0;
	font-size: 0.95rem;
	font-weight: 700;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	color: var(--ui-foreground);
}

.download-card-head h3 {
	margin: 0;
	font-size: 0.875rem;
	font-weight: 600;
	color: var(--ui-foreground);
}

.download-section-desc {
	margin: 0;
	color: var(--ui-muted-foreground);
	font-size: 0.82rem;
	line-height: 1.55;
}

.service-list {
	display: flex;
	flex-direction: column;
	margin: 0;
	padding: 0;
	list-style: none;
}

.download-card {
	display: flex;
	flex-direction: column;
	gap: 0.9rem;
	padding: 1.35rem 1.5rem;
	border-bottom: 1px solid var(--ui-border);
	background: var(--ui-background);
}

.download-card:last-child {
	border-bottom: 0;
}

.service-urls {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
}

.url-field {
	display: flex;
	align-items: stretch;
	min-width: 0;
	border: 1px solid var(--ui-border);
	background: var(--ui-background);
}

.url-field-tag {
	display: inline-flex;
	flex: none;
	align-items: center;
	min-width: 4.25rem;
	padding: 0 0.6rem;
	border-right: 1px solid var(--ui-border);
	background: var(--surface-subtle);
	color: var(--ui-foreground);
	font-size: 0.75rem;
	font-weight: 600;
	white-space: nowrap;
}

.url-field-value {
	flex: 1;
	min-width: 0;
	padding: 0.48rem 0.75rem;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	color: var(--ui-foreground);
	font-family: var(--ui-font-mono);
	font-size: 0.76rem;
	line-height: 1.5;
	-webkit-user-select: all;
	user-select: all;
}

.url-field-btn {
	flex: none;
	gap: 0.3rem;
	height: auto;
	padding: 0 0.8rem;
	border: 0;
	border-left: 1px solid var(--ui-border);
	background: var(--surface-subtle);
	color: var(--ui-foreground);
	font-size: 0.75rem;
	font-weight: 500;
}

.url-field-btn:hover:not([data-disabled]) {
	background: var(--ui-muted);
}

.url-field-open {
	display: inline-flex;
	flex: none;
	align-items: center;
	justify-content: center;
	width: 2.2rem;
	border-left: 1px solid var(--ui-border);
	background: var(--surface-subtle);
	color: var(--ui-muted-foreground);
	text-decoration: none;
	transition: background-color 120ms ease, color 120ms ease;
}

.url-field-open:hover {
	background: var(--ui-muted);
	color: var(--ui-foreground);
}

.dataset-version {
	margin-inline-start: auto;
	font-family: var(--ui-font-mono);
	color: var(--ui-muted-foreground);
	font-size: 0.75rem;
}

.download-docs {
	white-space: nowrap;
	color: inherit;
	text-decoration: underline;
	text-underline-offset: 0.15em;
}

.download-card-actions,
.table-actions {
	display: flex;
	align-items: center;
	gap: 0.65rem;
}

.download-card-actions {
	flex-wrap: wrap;
}

.copy-pill {
	display: inline-flex;
	align-items: center;
	gap: 0.35rem;
	height: 1.85rem;
	padding: 0 0.55rem;
	border: 1px solid var(--ui-border);
	background: var(--surface-subtle);
	color: var(--ui-foreground);
	font-size: 0.75rem;
	font-weight: 500;
	white-space: nowrap;
}

.copy-pill:hover:not([data-disabled]) {
	background: var(--ui-muted);
	border-color: var(--ui-input);
}

.archived-table td {
	vertical-align: middle;
}

.archived-table .download-button {
	--highlight: var(--surface-subtle);
	--highlight-hover: var(--ui-muted);
	border-color: var(--ui-input);
}

.archived-table {
	white-space: nowrap;
}

.terms-card {
	gap: 0.75rem;
}

.terms-text {
	margin: 0;
	font-size: 0.85rem;
	line-height: 1.55;
	color: var(--ui-foreground);
}

.terms-text a {
	color: var(--accent);
	text-decoration: none;
}

.terms-text a:hover {
	text-decoration: underline;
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
