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
                  ref="tileSummary"
                  class="tile-summary"
                  aria-live="polite"
                >
                  <span class="tile-summary-label">{{ t( 'tilenumber' ) }}</span>
                  <strong
                    class="tile-summary-id"
                    :style="{ '--tile-id-chars': selectedTile.length }"
                  >{{ selectedTile }}</strong>
                  <span class="tile-summary-version">{{ versionNumber }}</span>
                  <Button
                    v-if="canFocusTile"
                    class="download-prompt-action tile-focus-action"
                    @click="focusTile( tileSummary.closest( '.download-dialog' ).getBoundingClientRect().height )"
                  >
                    {{ t( 'download.showTileOnMap' ) }}
                  </Button>
                </div>
                <div class="tile-download-controls">
                  <ul class="tile-download-list">
                    <li
                      v-for="file in tileFiles"
                      :key="file.format"
                      class="tile-download-item"
                    >
                      <DownloadButton
                        :url="file.url"
                        :file-name="getUrlFileName( file.url )"
                        :label="file.format"
                        :detail="getFileExtension( file.url )"
                        stack-actions
                      >
                        <template
                          v-if="getCJLoupeUrl( file ) || menu.documentation"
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
                          <a
                            v-if="menu.documentation"
                            :href="appConfig.docsUrl + '/' + currentLocale + '/delivery/' + file.format.toLowerCase()"
                            target="_blank"
                            rel="noopener noreferrer"
                            :title="t( 'download.documentation' ) + ' ' + file.format"
                            :aria-label="t( 'download.documentation' ) + ' ' + file.format"
                          >
                            <AppIcon
                              name="book-open-variant"
                              :size="getCJLoupeUrl( file ) ? 12 : 14"
                            />
                          </a>
                        </template>
                      </DownloadButton>
                      <CopyButton
                        v-if="file.sha256"
                        class="dl-hash"
                        :value="file.sha256"
                        :icon-size="12"
                        :title="file.sha256"
                        :aria-label="t( 'download.copySha' ) + ' ' + file.format"
                      >
                        <template #default="{ copied }">
                          <span class="dl-hash-label">SHA-256</span>
                          <code>{{ copied ? t( 'download.copied' ) : shortHash( file.sha256 ) }}</code>
                        </template>
                      </CopyButton>
                      <span
                        v-else
                        class="dl-hash is-unavailable"
                      >
                        <span class="dl-hash-label">SHA-256</span>
                        <span>{{ t( 'download.sha256inwfs' ) }}</span>
                      </span>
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
                    class="service-item"
                  >
                    <div class="service-item-head">
                      <span class="service-item-label">{{ group.label }}</span>
                      <a
                        v-if="menu.documentation"
                        class="doc-icon-link"
                        :href="appConfig.docsUrl + '/' + currentLocale + group.docsPath"
                        target="_blank"
                        rel="noopener noreferrer"
                        :title="t( 'download.documentation' ) + ' ' + group.label"
                        :aria-label="t( 'download.documentation' ) + ' ' + group.label"
                      >
                        <AppIcon
                          name="book-open-variant"
                          :size="14"
                        />
                      </a>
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
                    <div class="download-card-title-row">
                      <h3 :id="card.id">
                        {{ card.title }}
                      </h3>
                      <span
                        v-for="pill in card.pills"
                        :key="pill"
                        class="meta-pill"
                      >{{ pill }}</span>
                      <span class="meta-pill meta-pill-mono">{{ versionNumber }}</span>
                    </div>
                    <p class="download-section-desc">
                      {{ card.description }}
                    </p>
                  </div>
                  <div class="download-card-actions">
                    <DownloadButton
                      :url="card.url"
                      :file-name="getUrlFileName( card.url )"
                      :label="t( 'download.downloadFile' )"
                      :detail="getUrlFileName( card.url )"
                      :copy-label="t( 'download.copyUrl' ) + ' ' + card.title"
                    >
                      <template
                        v-if="menu.documentation"
                        #actions
                      >
                        <a
                          :href="appConfig.docsUrl + '/' + currentLocale + card.docsPath"
                          target="_blank"
                          rel="noopener noreferrer"
                          :title="t( 'download.documentation' ) + ' ' + card.format"
                          :aria-label="t( 'download.documentation' ) + ' ' + card.format"
                        >
                          <AppIcon
                            name="book-open-variant"
                            :size="14"
                          />
                        </a>
                      </template>
                    </DownloadButton>
                    <CopyButton
                      v-if="card.sha256"
                      class="copy-pill"
                      :value="card.sha256"
                      :title="card.sha256"
                      :aria-label="t( 'download.copySha' ) + ' ' + card.format"
                    >
                      <template #default="{ copied }">
                        <span class="dl-hash-label">SHA-256</span>
                        <code>{{ copied ? t( 'download.copied' ) : shortHash( card.sha256 ) }}</code>
                      </template>
                    </CopyButton>
                  </div>
                </section>

                <section
                  v-if="auxiliaryFiles.length"
                  class="download-card"
                >
                  <div class="download-card-head">
                    <div class="download-card-title-row">
                      <h3 id="metadata">
                        Metadata
                      </h3>
                      <span class="meta-pill meta-pill-mono">{{ versionNumber }}</span>
                    </div>
                    <p class="download-section-desc">
                      {{ t( 'download.metadatapar' ) }}
                    </p>
                  </div>
                  <ul class="aux-file-list">
                    <li
                      v-for="file in auxiliaryFiles"
                      :key="file.key"
                      class="aux-file-item"
                    >
                      <div class="download-card-head">
                        <div class="aux-file-head">
                          <strong class="aux-file-name">{{ getUrlFileName( file.url ) }}</strong>
                          <span class="meta-pill">{{ file.format }}</span>
                        </div>
                        <p class="download-section-desc">
                          {{ t( file.descriptionKey ) }}
                        </p>
                      </div>
                      <DownloadButton
                        :url="file.url"
                        :file-name="getUrlFileName( file.url )"
                        :label="t( 'download.downloadFile' )"
                        :detail="getUrlFileName( file.url )"
                        :copy-label="t( 'download.copyUrl' ) + ' ' + getUrlFileName( file.url )"
                      />
                    </li>
                  </ul>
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
                                class="copy-pill copy-pill-sm"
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
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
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
	canZoomOut: Boolean,
	canFocusTile: Boolean,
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
let scrollSpyLock = null;

function scrollToSection( tab, smooth = false ) {

	if ( tab === 'tiles' ) return;
	clearTimeout( scrollSpyLock );
	scrollSpyLock = setTimeout( () => scrollSpyLock = null, smooth ? 500 : 100 );
	nextTick( () => {

		const container = allContentRef.value?.parentElement;
		const target = allContentRef.value?.querySelector( `#download-section-${ tab }` );
		if ( ! container || ! target ) return;
		const top = target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
		container.scrollTo?.( { top, behavior: smooth ? 'smooth' : 'auto' } );

	} );

}

function onPanelScroll( event ) {

	if ( scrollSpyLock ) return;
	const container = event.currentTarget;
	const atBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - 16;
	let current = scrollSections.value[ 0 ];
	if ( atBottom ) {

		current = scrollSections.value[ scrollSections.value.length - 1 ];

	} else {

		const containerTop = container.getBoundingClientRect().top;
		for ( const section of scrollSections.value ) {

			const el = allContentRef.value.querySelector( `#download-section-${ section }` );
			if ( el && el.getBoundingClientRect().top - containerTop <= 80 ) current = section;

		}

	}
	if ( current !== activeTab.value ) activeTab.value = current;

}

watch( () => props.tab, ( value, prev ) => {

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

onBeforeUnmount( () => clearTimeout( scrollSpyLock ) );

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
		pills: [ 'GPKG', ...( gpkgDump.filesize ? [ gpkgDump.filesize ] : [] ) ],
		url: gpkgDump.url,
		sha256: gpkgDump.sha256,
		docsPath: '/delivery/gpkg'
	},
	props.tileIndexUrl && {
		key: 'tile-index',
		title: t( 'download.tile_index' ),
		description: t( 'download.tile_index_par' ),
		format: 'FlatGeoBuf',
		pills: [ 'FlatGeoBuf' ],
		url: props.tileIndexUrl,
		docsPath: '/delivery/fgb'
	}
].filter( Boolean ) );

const archivedColumns = computed( () => [
	{ key: 'metadata', heading: 'Metadata', buttonLabel: 'JSON', url: entry => entry.metadata },
	{ key: 'gpkg', heading: t( 'download.gpkg_dump' ), buttonLabel: 'GPKG', url: entry => entry.gpkgDump?.url },
	{ key: 'tileIndex', heading: t( 'download.tile_index' ), buttonLabel: 'FlatGeoBuf', url: entry => entry.tileIndex }
].filter( col => archivedVersions.some( entry => col.url( entry ) ) ) );

function onOpenChange( nextOpen ) {

	if ( ! nextOpen ) emit( 'close' );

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
	const index = name.indexOf( '.' );
	return index > 0 ? name.slice( index ) : '';

}

function shortHash( hash ) {

	return hash.length > 16 ? `${ hash.slice( 0, 6 ) }…${ hash.slice( - 4 ) }` : hash;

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
	--tile-summary-width: 6.25rem;
	display: flex;
	flex: none;
	flex-direction: column;
	align-self: flex-start;
	width: var(--tile-summary-width);
	line-height: 1.3;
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

.tile-focus-action {
	align-self: flex-start;
	margin: 0.1rem 0 0;
	font-size: 0.75rem;
}

.tile-download-controls {
	flex: 1;
	min-width: 0;
	padding-left: 1.1rem;
	border-left: 1px solid var(--ui-border);
}

.tile-download-list {
	display: flex;
	gap: 0.9rem;
	margin: -2px 0;
	padding: 2px 0;
	overflow-x: auto;
	overscroll-behavior-x: contain;
	list-style: none;
}

.tile-download-item {
	display: flex;
	flex: none;
	flex-direction: column;
	align-items: stretch;
	gap: 0.3rem;
}

.tile-download-item .download-button {
	height: 2.85rem;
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

.dl-hash.is-copied,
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

.service-list,
.aux-file-list {
	display: flex;
	flex-direction: column;
	margin: 0;
	padding: 0;
	list-style: none;
}

.aux-file-list {
	gap: 0.9rem;
}

.service-item,
.download-card {
	display: flex;
	flex-direction: column;
	gap: 0.9rem;
	padding: 1.35rem 1.5rem;
	border-bottom: 1px solid var(--ui-border);
	background: var(--ui-background);
}

.service-item:last-child,
.download-card:last-child {
	border-bottom: 0;
}

.service-item {
	gap: 0.55rem;
	padding: 1.05rem 1.5rem;
}

.service-item-head,
.download-card-title-row,
.aux-file-head {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.4rem;
}

.service-item-label {
	font-size: 0.8125rem;
	font-weight: 600;
	color: var(--ui-foreground);
}

.doc-icon-link {
	display: inline-flex;
	align-items: center;
	color: var(--ui-muted-foreground);
	text-decoration: none;
}

.doc-icon-link:hover {
	color: var(--ui-foreground);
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

.meta-pill {
	display: inline-flex;
	align-items: center;
	padding: 0.08rem 0.4rem;
	border: 1px solid var(--ui-border);
	background: var(--surface-subtle);
	color: var(--ui-muted-foreground);
	font-size: 0.7rem;
	font-weight: 600;
	letter-spacing: 0.02em;
}

.meta-pill-mono {
	font-family: var(--ui-font-mono);
	font-weight: 500;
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
	height: 2.25rem;
	padding: 0 0.7rem;
	border: 1px solid var(--ui-border);
	background: var(--surface-subtle);
	color: var(--ui-foreground);
	font-size: 0.75rem;
	font-weight: 500;
	white-space: nowrap;
}

.copy-pill-sm {
	height: 1.85rem;
	padding: 0 0.55rem;
}

.copy-pill:hover:not([data-disabled]) {
	background: var(--ui-muted);
	border-color: var(--ui-input);
}

.copy-pill code {
	padding: 0;
	border: 0;
	background: transparent;
	color: inherit;
	font-family: var(--ui-font-mono);
	font-size: 0.72rem;
}

.aux-file-item {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 0.9rem;
	padding-top: 0.9rem;
	border-top: 1px solid var(--ui-border);
}

.aux-file-name {
	font-family: var(--ui-font-mono);
	font-size: 0.8rem;
	color: var(--ui-foreground);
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
