<template>
  <div
    id="viewer"
    ref="viewerRef"
    :style="viewerStyle"
  >
    <section
      id="map-options"
      aria-label="Map controls"
    >
      <AppMenu />
      <DownloadMenu
        v-if="availableDownloadTabs.length"
        :tabs="availableDownloadTabs"
        :active-tab="downloadTab"
        @select="updateDownloadQuery( $event, selectedDownloadTile )"
        @close="updateDownloadQuery( null )"
      />
      <template v-if="tilesUrl">
        <SearchBar
          :selected-label="searchPlaceLabel"
          @search-start="cancelBuildingSearch"
          @select-place="moveToPlace"
          @clear-place="threeviewer?.clearSearchMarker()"
        />
        <DropDownSelector
          v-if="availableLodCount > 1"
          v-model="tileset"
          title="LoD"
          :icon-size="16"
          :options="lods"
        />
        <DropDownSelector
          v-model="basemapPreset"
          :options="basemaps"
          :title="t( 'viewer.baselayer2' )"
        />
        <DropDownSelector
          v-if="showColormapSelector"
          v-model="selectedColormap"
          :title="t( 'viewer.colormap' )"
          :options="colormapSelectorOptions"
        />
        <Compass
          :rotation="camRotationZ"
          :pitch="camPitch"
          @orient-north="threeviewer?.pointCameraToNorth()"
        />
      </template>
    </section>

    <transition name="fade">
      <div
        v-if="locationBoxText"
        id="locationbox"
        class="viewer-notice"
        :class="{ 'viewer-notice-loading': !buildingSearchStatus && viewerNotice?.key === LOADING_BUILDINGS_NOTICE }"
        role="status"
      >
        <span>{{ locationBoxText }}</span>
        <Button
          class="viewer-notice-close"
          aria-label="Dismiss notice"
          @click="toggleLocationBox"
        >
          <AppIcon
            name="close"
            :size="13"
          />
        </Button>
      </div>
    </transition>

    <BuildingInformation
      v-if="pickedBuilding"
      v-model:open="attributesOpen"
      :building="pickedBuilding"
      :visible-attributes="visibleAttributes"
      :documentation-enabled="menu.documentation"
      :feedback-enabled="menu.feedback"
      @report-data="getReportDataIssuePathWithId( pickedBuilding.attributes.identificatie )"
    />

    <ThreeViewer
      v-if="tilesUrl"
      ref="threeviewer"
      :tiles-url="tilesUrl"
      :tile-index-url="tileIndexUrl"
      :tile-index-enabled="tileDownloadPicking"
      :selected-tile-id="selectedDownloadTile"
      :basemap-preset="basemapPreset"
      :colormap="colormap"
      :locations="locations"
      :boundary="boundary"
      :documentation-enabled="menu.documentation"
      @object-picked="objectPicked"
      @tile-picked="tilePicked"
      @tile-view-actions="tileViewActions = $event"
      @marker-cleared="clearSearchPlace"
      @cam-rotation-z="camRotationZ = $event"
      @cam-pitch="camPitch = $event"
      @notice="onViewerNotice"
    />
    <div
      v-else
      class="viewer-data-unavailable"
      role="status"
    >
      <strong>{{ t( 'viewer.threeDUnavailable' ) }}</strong>
      <span>{{ t( 'viewer.threeDUnavailableDescription' ) }}</span>
    </div>

    <div
      v-if="tilesUrl && colormap"
      id="attribute-legend"
      class="attribute-legend"
    >
      <h4>{{ colormapTitle }}</h4>
      <div
        v-for="entry in colormapLegend"
        :key="entry.value"
        class="legend-row"
      >
        <span
          class="legend-swatch"
          :style="{ backgroundColor: entry.color }"
        />
        <span>{{ entry.value === 'other' && entry.label === 'other' ? t( 'viewer.colormapOther' ) : entry.label }}</span>
      </div>
    </div>

    <div id="debug-panel" />

    <DownloadView
      v-if="downloadTab"
      :open="true"
      :tabs="availableDownloadTabs"
      :tab="downloadTab"
      :tile-index-url="tileIndexUrl"
      :tile-formats="tileFormats"
      :selected-tile="selectedDownloadTile"
      :tile-attributes="pickedTile && pickedTile.tileID === selectedDownloadTile ? pickedTile.attributes : null"
      :can-pick-tile="tileDownloadPicking"
      :can-zoom-out="tileViewActions.canZoomOut"
      :focus-tile="dialogHeight => threeviewer?.focusSelectedTile( dialogHeight )"
      @tab-change="updateDownloadQuery( $event, selectedDownloadTile )"
      @zoom-out="threeviewer?.zoomOutToWholeTile()"
      @close="updateDownloadQuery( null )"
    />
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { Button } from '@ui-sdk/vue/button';
import AppIcon from '@/components/AppIcon.vue';
import AppMenu from '@/components/AppMenu.vue';
import BuildingInformation from '@/components/BuildingInformation.vue';
import Compass from '@/components/Compass.vue';
import DownloadMenu from '@/components/DownloadMenu.vue';
import DropDownSelector from '@/components/DropDownSelector.vue';
import SearchBar from '@/components/SearchBar.vue';
import ThreeViewer from '@/components/ThreeViewer.vue';
import DownloadView, { DOWNLOAD_TABS } from '@/pages/DownloadView.vue';
import { useAppState } from '@/appState';
import { appConfig } from '@/config';
import { getViewerQuery, getViewerSelection } from '@/utils/viewerRoute';
import {
	getAttributeLegend,
	resolveColormapTitle,
	resolveLocalizedText
} from '@/utils/attributeStyles';
import {
	getActiveColormap,
	getAuxiliaryFiles,
	getColormapConfig,
	getGpkgDump,
	getLodOptions,
	getTileFormats,
	getTilesetSources,
	getVisibleAttributes,
	getWebServiceRows,
	isDefinedUrl
} from '@/utils/manifest';

const NO_COLORMAP = '__none__';
const LOADING_BUILDINGS_NOTICE = 'viewer.loadingBuildings';
const LOADING_NOTICE_DELAY_MS = 250;

const appState = useAppState();
const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();

const viewerRef = ref( null );
const threeviewer = ref( null );

const versionData = appState.versionData;
const menu = appState.menu;
const tileFormats = getTileFormats( versionData );
const lods = getLodOptions( versionData );
const locations = appState.viewerLocations;
const boundary = appState.boundary;
const visibleAttributes = getVisibleAttributes( versionData );
const colormapConfig = getColormapConfig( versionData );

const basemaps = {
	openfreemap: {
		name: 'OpenFreeMap',
		icon: 'map'
	},
	luchtfoto: {
		name: 'Luchtfoto Actueel',
		icon: 'camera'
	}
};

const ATTRIBUTES_OPEN_STORAGE_KEY = '3dbag-attributes-open';

const camRotationZ = ref( 0 );
const camPitch = ref( 0 );
const viewerNotice = ref( null );
const loadingBuildings = ref( false );
const pickedBuilding = ref( null );
const attributesOpen = ref( true );
try {

	attributesOpen.value = localStorage.getItem( ATTRIBUTES_OPEN_STORAGE_KEY ) !== 'false';

} catch {}
const pickedTile = ref( null );
const tileViewActions = ref( { canZoomOut: false } );
const buildingSearchStatus = ref( '' );
const searchPlaceLabel = ref( '' );
const selectedColormap = ref( colormapConfig ? colormapConfig.default : null );
const attributionClearance = ref( null );

let buildingSearch = null;
let buildingBeforeDownloads = null;
let attributionElement = null;
let attributionResizeObserver = null;
let attributionMutationObserver = null;

const viewerSelection = computed( () => getViewerSelection(
	route.query,
	basemaps,
	lods,
	appState.settings.defaultBasemap
) );

// Keep synchronous mirrors so controlled ui-sdk controls update before async router navigations settle.
const localBasemap = ref( viewerSelection.value.basemap );
const localLod = ref( viewerSelection.value.lod );

watch( attributesOpen, value => {

	try {

		localStorage.setItem( ATTRIBUTES_OPEN_STORAGE_KEY, String( value ) );

	} catch {}

} );

watch( viewerSelection, selection => {

	localBasemap.value = selection.basemap;
	localLod.value = selection.lod;

} );

const basemapPreset = computed( {
	get: () => localBasemap.value,
	set( basemap ) {

		localBasemap.value = basemap;
		updateViewerQuery( { basemap } );

	}
} );

const tileset = computed( {
	get: () => localLod.value,
	set( lod ) {

		localLod.value = lod;
		updateViewerQuery( { lod } );

	}
} );

const hasWebservices = getWebServiceRows( versionData ).length > 0;
const hasWholeDatasetFiles = Boolean( getGpkgDump( versionData ) || getAuxiliaryFiles( versionData ).length );

const availableDownloadTabs = computed( () => {

	const enabled = {
		tiles: Boolean( tilesUrl.value && tileIndexUrl.value && tileFormats.length ),
		webservices: hasWebservices,
		other: hasWholeDatasetFiles || Boolean( tileIndexUrl.value ),
		archive: appState.archivedVersions.length > 0,
		terms: true
	};
	return enabled.tiles || enabled.webservices || enabled.other || enabled.archive ?
		DOWNLOAD_TABS.filter( tab => enabled[ tab.value ] ) : [];

} );

const downloadTab = computed( () => {

	const tab = route.query.download;
	if ( ! DOWNLOAD_TABS.some( item => item.value === tab ) ) return null;
	return availableDownloadTabs.value.find( item => item.value === tab )?.value ??
		availableDownloadTabs.value[ 0 ]?.value ?? null;

} );

const tileIndexUrl = computed( () => {

	const url = versionData.TILE_INDEX;
	return isDefinedUrl( url ) ? url : null;

} );

const tileDownloadPicking = computed( () => downloadTab.value === 'tiles' );

const selectedDownloadTile = computed( () => {

	const tid = route.query.tid;
	return downloadTab.value && typeof tid === 'string' && /^\d+-\d+-\d+$/.test( tid ) ? tid : null;

} );

const locationBoxText = computed( () => {

	if ( buildingSearchStatus.value ) return t( 'SearchBar.' + buildingSearchStatus.value );
	const notice = viewerNotice.value;
	return notice?.key ? t( notice.key ) : notice?.text;

} );

const viewerStyle = computed( () => (
	attributionClearance.value === null ? {} : { '--attribution-clearance': `${ attributionClearance.value }px` }
) );

const availableLodCount = computed( () => Object.keys( lods ).length );
const showColormapSelector = computed( () => Boolean( colormapConfig && colormapConfig.toolbar ) );

const colormapSelectorOptions = computed( () => {

	if ( ! colormapConfig ) return {};
	const options = {
		[ NO_COLORMAP ]: {
			name: t( 'viewer.colormapNone' ),
			icon: 'palette-off'
		}
	};
	return Object.keys( colormapConfig.maps ).reduce( ( result, id ) => {

		const entry = colormapConfig.maps[ id ];
		result[ id ] = {
			name: resolveLocalizedText( entry.name, locale.value, id ),
			icon: entry.icon
		};
		return result;

	}, options );

} );

const colormap = computed( () => getActiveColormap( colormapConfig, selectedColormap.value ) );
const colormapTitle = computed( () => resolveColormapTitle( colormap.value, locale.value ) );
const colormapLegend = computed( () => getAttributeLegend( colormap.value, locale.value ) );

const tilesUrl = computed( () => getTilesetSources( versionData )[ tileset.value ] || null );

const reportDataIssueUrl = computed( () => (
	`https://docs.google.com/forms/d/e/1FAIpQLScIVBEWkpOraOIpOb1SOwRvpSnlQxLFDDYsqK4MrZgOqvNjWw/viewform?entry.401142300=${ tilesUrl.value }&entry.1880096492=${ encodeURIComponent( appConfig.webUrl + '/#' + route.fullPath ) }`
) );

function updateDownloadQuery( tab, tid ) {

	const query = { ...route.query };
	if ( tab ) {

		query.download = tab;
		if ( tid ) query.tid = tid;
		else delete query.tid;

	} else {

		delete query.download;

	}
	router.replace( { query } ).catch( () => {} );

}

function updateViewerQuery( changes = {}, replace = false ) {

	const current = router.currentRoute.value;
	const query = getViewerQuery( current.query, { ...viewerSelection.value, ...changes } );
	if ( query.basemap === current.query.basemap && query.lod === current.query.lod ) return;
	router[ replace ? 'replace' : 'push' ]( { path: current.path, hash: current.hash, query } ).catch( () => {} );

}

function updateAttributionClearance() {

	if ( ! attributionElement || ! viewerRef.value ) return;
	const viewerBounds = viewerRef.value.getBoundingClientRect();
	const attributionBounds = attributionElement.getBoundingClientRect();
	if ( attributionBounds.height === 0 ) return;
	attributionClearance.value = Math.ceil( viewerBounds.bottom - attributionBounds.top + 8 );

}

function observeAttributionControl() {

	if ( ! viewerRef.value ) return;
	const element = viewerRef.value.querySelector( '.maplibregl-ctrl-attrib' );
	if ( element === attributionElement ) return;
	attributionResizeObserver?.disconnect();
	attributionElement = element;
	if ( element ) {

		attributionResizeObserver?.observe( element );
		updateAttributionClearance();

	}

}

function initAttributionClearanceObserver() {

	if ( typeof window === 'undefined' || ! window.ResizeObserver || ! viewerRef.value ) return;
	attributionElement = null;
	attributionResizeObserver = new window.ResizeObserver( updateAttributionClearance );
	observeAttributionControl();
	if ( window.MutationObserver ) {

		attributionMutationObserver = new window.MutationObserver( observeAttributionControl );
		attributionMutationObserver.observe( viewerRef.value, { childList: true, subtree: true } );

	}

}

function onViewerNotice( notice ) {

	loadingBuildings.value = notice.visible && notice.key === LOADING_BUILDINGS_NOTICE;
	if ( ! loadingBuildings.value ) viewerNotice.value = notice.visible ? notice : null;

}

function cancelBuildingSearch() {

	buildingSearch = null;
	buildingSearchStatus.value = '';
	threeviewer.value?.cancelBuildingSelection();

}

function clearSearchPlace() {

	searchPlaceLabel.value = '';
	cancelBuildingSearch();
	const { path, hash, query: { placeMarker, ...query } } = route;
	if ( placeMarker ) router.replace( { path, hash, query } ).catch( () => {} );

}

async function moveToPlace( location ) {

	cancelBuildingSearch();
	const viewer = threeviewer.value;
	if ( ! viewer ) return;
	viewer.clearSelection();
	const { pandId, outline } = location;
	const search = {};
	buildingSearch = search;
	const camera = viewer.getSearchCamera( location );
	try {

		await router.push( {
			path: route.path,
			hash: route.hash,
			query: getViewerQuery( {
				...route.query,
				...camera,
				placeMarker: true
			}, viewerSelection.value )
		} );

	} catch {

		return;

	}

	await nextTick();
	if ( threeviewer.value !== viewer || buildingSearch !== search ) return;
	searchPlaceLabel.value = location.label;
	if ( outline ) viewer.showSearchOutline( outline );
	if ( ! pandId || tileDownloadPicking.value ) {

		buildingSearch = null;
		return;

	}

	buildingSearchStatus.value = 'selectingBuilding';
	const status = await viewer.selectBuildingById( pandId );
	if ( buildingSearch !== search ) return;
	buildingSearch = null;
	buildingSearchStatus.value = status === 'unavailable' ? 'buildingUnavailable' : '';
	if ( status === 'selected' && pickedBuilding.value ) {

		viewer.refitSelectedBuilding( location, camera, pickedBuilding.value.featureId );

	}

}

function objectPicked( building ) {

	pickedBuilding.value = building ?? null;
	if ( building && building.source !== 'search' ) cancelBuildingSearch();

}

function tilePicked( tile ) {

	if ( downloadTab.value !== 'tiles' ) return;
	pickedTile.value = tile;
	updateDownloadQuery( 'tiles', tile?.tileID );

}

function getReportDataIssuePathWithId( identificatie ) {

	window.open( reportDataIssueUrl.value + `&entry.547110854=${ identificatie }`, '_blank' );

}

function toggleLocationBox() {

	viewerNotice.value = null;
	buildingSearchStatus.value = '';

}

watch( loadingBuildings, ( loading, _, onCleanup ) => {

	if ( ! loading ) return;

	viewerNotice.value = null;
	const timer = setTimeout( () => {

		viewerNotice.value = { key: LOADING_BUILDINGS_NOTICE };

	}, LOADING_NOTICE_DELAY_MS );
	onCleanup( () => clearTimeout( timer ) );

}, { flush: 'sync' } );

watch( downloadTab, async ( tab, previousTab ) => {

	if ( tab && ! previousTab ) {

		buildingBeforeDownloads = pickedBuilding.value;
		return;

	}
	if ( tab ) return;
	if ( ! buildingBeforeDownloads ) return;
	const building = buildingBeforeDownloads;
	buildingBeforeDownloads = null;
	await nextTick();
	if ( ! downloadTab.value && pickedBuilding.value !== building ) {

		threeviewer.value?.restoreBuildingSelection( building );

	}

} );

watch( tilesUrl, () => {

	cancelBuildingSearch();

} );

watch( () => route.fullPath, () => {

	if ( route.name === 'Viewer' ) updateViewerQuery( {}, true );

} );

onMounted( () => {

	updateViewerQuery( {}, true );
	initAttributionClearanceObserver();

} );

onBeforeUnmount( () => {

	attributionResizeObserver?.disconnect();
	attributionMutationObserver?.disconnect();

} );
</script>

<style>
#viewer {
	position: relative;
	width: 100%;
	height: 100%;
	overflow: hidden;
	overscroll-behavior: none;
}

#map-options {
	position: absolute;
	z-index: 4;
	top: 0.5rem;
	left: 0.5rem;
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	gap: 0.25rem;
	max-width: calc(100% - var(--language-switcher-width) - 1.5rem);
}

#building-info {
	position: absolute;
	z-index: 3;
	left: 0.5rem;
	bottom: 0.5rem;
	margin: 0;
}

.viewer-data-unavailable {
	position: absolute;
	top: 50%;
	left: 50%;
	display: flex;
	flex-direction: column;
	gap: 0.25rem;
	max-width: 28rem;
	padding: 1rem 1.25rem;
	text-align: center;
	background: var(--ui-background);
	border: 1px solid var(--ui-input);
	box-shadow: var(--ui-shadow);
	transform: translate(-50%, -50%);
}

.viewer-notice {
	position: absolute;
	z-index: 3;
	left: 0;
	right: 0;
	bottom: calc((var(--attribution-clearance, 1.75rem) - 0.5rem) * 3);
	display: inline-flex;
	align-items: center;
	gap: 0.5rem;
	margin-inline: auto;
	width: fit-content;
	max-width: calc(100% - 1rem);
	padding: 0.45rem 0.5rem 0.45rem 0.75rem;
	background: var(--ui-background);
	color: var(--ui-foreground);
	border: 1px solid var(--ui-foreground);
	box-shadow: var(--ui-shadow);
	font-size: 0.8125rem;
}

.viewer-notice-close {
	width: 1.5rem;
	height: 1.5rem;
	padding: 0;
	border-color: transparent;
	background: transparent;
}

.attribute-legend {
	position: absolute;
	z-index: 2;
	right: 0.5rem;
	bottom: var(--attribution-clearance, 3rem);
	min-width: 10.5rem;
	padding: 0.65rem 0.8rem;
	background: var(--ui-background);
	border: 1px solid var(--ui-input);
	box-shadow: var(--ui-shadow);
}

.attribute-legend h4 {
	margin: 0 0 0.4rem;
	color: var(--ui-muted-foreground);
	font-size: 0.7rem;
	font-weight: 600;
	letter-spacing: 0.05em;
	text-transform: uppercase;
}

.legend-row {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	margin-bottom: 0.2rem;
	color: var(--ui-foreground);
	font-size: 0.75rem;
	line-height: 1.35;
}

.legend-row:last-child {
	margin-bottom: 0;
}

.legend-swatch {
	flex: 0 0 auto;
	width: 0.85rem;
	height: 0.7rem;
	border: 1px solid rgb(15 23 42 / 0.25);
}

.fade-enter-active,
.fade-leave-active {
	transition: opacity 160ms ease;
}

.viewer-notice-loading.fade-enter-active {
	transition-duration: 1s;
}

.fade-enter-from,
.fade-leave-to {
	opacity: 0;
}

@media screen and (max-width: 768px) {
	.viewer-notice:not(:has(~ #building-info)) {
		bottom: 0.5rem;
	}

	#building-info {
		right: 0.5rem;
		max-width: calc(100vw - 1rem);
	}

	.attribute-legend {
		bottom: calc(var(--attribution-clearance, 3rem) + 3.25rem);
		max-width: calc(100vw - 1rem);
	}
}

@media screen and (max-width: 480px) {
	#map-options .download-menu-chevron,
	#map-options .toolbar-select-chevron {
		display: none;
	}
}

@media screen and (max-width: 360px) {
	#map-options .app-menu-brand {
		display: none;
	}
}

</style>
