<template>
  <div
    id="viewer"
    :style="viewerStyle"
  >
    <section id="map-options">
      <AppMenu />
      <template v-if="tilesUrl">
        <DropDownSelector
          v-model="basemapPreset"
          :options="basemaps"
          :title="$t('viewer.baselayer2')"
        />
        <DropDownSelector
          v-if="availableLodCount > 1"
          v-model="tileset"
          title="LoD"
          :options="lods"
        />
        <DropDownSelector
          v-if="showColormapSelector"
          v-model="selectedColormap"
          :title="$t( 'viewer.colormap' )"
          :options="colormapSelectorOptions"
        />
      </template>
      <div class="control">
        <button
          type="button"
          class="button is-primary download-toggle"
          :class="{ 'is-active': downloadTab }"
          :aria-pressed="String( Boolean( downloadTab ) )"
          :title="$t( 'nav.download' )"
          @click="updateDownloadQuery( downloadTab ? null : 'tiles', selectedDownloadTile )"
        >
          <b-icon icon="download" />
          <span class="is-hidden-mobile">{{ $t( 'nav.download' ) }}</span>
        </button>
      </div>
      <template v-if="tilesUrl">
        <search-bar
          :selected-label="searchPlaceLabel"
          @search-start="cancelBuildingSearch"
          @select-place="moveToPlace"
          @clear-place="$refs.threeviewer.clearSearchMarker()"
        />
        <Compass
          :rotation="camRotationZ"
          @orient-north="$refs.threeviewer.pointCameraToNorth()"
        />
      </template>
    </section>
    <transition name="fade">
      <div
        v-if="showLocationBox"
        id="locationbox"
        class="box"
        role="status"
        @click="toggleLocationBox"
      >
        {{ locationBoxText }}
      </div>
    </transition>
    <BuildingInformation
      v-if="pickedBuilding"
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
      :documentation-enabled="menu.documentation"
      @object-picked="objectPicked"
      @tile-picked="tilePicked"
      @marker-cleared="clearSearchPlace"
      @cam-rotation-z="camRotationZ = $event"
      @notice="onViewerNotice"
    />
    <div
      v-else
      class="viewer-data-unavailable"
      role="status"
    >
      <strong>{{ $t( 'viewer.threeDUnavailable' ) }}</strong>
      <span>{{ $t( 'viewer.threeDUnavailableDescription' ) }}</span>
    </div>
    <div
      v-if="tilesUrl && colormap"
      id="attribute-legend"
      class="box"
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
        <span>{{ entry.value === 'other' && entry.label === 'other' ? $t( 'viewer.colormapOther' ) : entry.label }}</span>
      </div>
    </div>
    <div id="debug-panel" />
    <transition name="download-backdrop">
      <div
        v-if="downloadTab === 'other'"
        class="download-backdrop"
        @click="updateDownloadQuery( null )"
      />
    </transition>
    <transition name="download-sheet">
      <DownloadView
        v-if="downloadTab"
        :tab="downloadTab"
        :tile-index-url="tileIndexUrl"
        :tile-formats="tileFormats"
        :selected-tile="selectedDownloadTile"
        :tile-attributes="pickedTile && pickedTile.tileID === selectedDownloadTile ? pickedTile.attributes : null"
        :can-pick-tile="tileDownloadPicking"
        @tab-change="updateDownloadQuery( $event, selectedDownloadTile )"
        @close="updateDownloadQuery( null )"
      />
    </transition>
  </div>
</template>

<script>
import AppMenu from '@/components/AppMenu.vue';
import BuildingInformation from '@/components/BuildingInformation.vue';
import DropDownSelector from '@/components/DropDownSelector.vue';
import SearchBar from '@/components/SearchBar.vue';
import ThreeViewer from '@/components/ThreeViewer.vue';
import Compass from '@/components/Compass.vue';
import DownloadView from '@/pages/DownloadView.vue';
import { appConfig } from '@/config';
import { getViewerSelection, getViewerQuery } from '@/utils/viewerRoute';
import {
	getAttributeLegend,
	resolveColormapTitle,
	resolveLocalizedText
} from '@/utils/attributeStyles';
import {
	getActiveColormap,
	getColormapConfig,
	getLodOptions,
	getTileFormats,
	getTilesetSources,
	getVisibleAttributes,
	isDefinedUrl
} from '@/utils/manifest';

const NO_COLORMAP = '__none__';

export default {

	name: 'Viewer',

	components: {
		AppMenu,
		BuildingInformation,
		DropDownSelector,
		DownloadView,
		SearchBar,
		ThreeViewer,
		Compass
	},

	data() {

		const versionData = this.$root.$data.version_data;
		const colormapConfig = getColormapConfig( versionData );

		return {

			menu: this.$root.$data.menu,
			BAG3DVersionData: versionData,
			tileFormats: getTileFormats( versionData ),

			camRotationZ: 0,

			basemaps: {
				standaard: {
					name: "BRT Achtergrondkaart",
					icon: "map"
				},
				grijs: {
					name: "BRT Achtergrondkaart (Grijs)",
					icon: "map"
				},
				luchtfoto: {
					name: "Luchtfoto Actueel",
					icon: "map"
				},
				openfreemap: {
					name: "OpenFreeMap",
					icon: "map"
				}
			},

			viewerNoticeText: "",

			lods: getLodOptions( versionData ),
			locations: this.$root.$data.viewerLocations,
			visibleAttributes: getVisibleAttributes( versionData ),

			pickedBuilding: null,
			pickedTile: null,

			buildingSearchStatus: '',
			searchPlaceLabel: '',
			colormapConfig,
			selectedColormap: colormapConfig ? colormapConfig.default : null,
			attributionClearance: null
		};

	},
	computed: {
		downloadTab() {

			const tab = this.$route.query.download;
			// 'webservices' is a legacy tab that is now part of 'other'.
			if ( tab === 'webservices' ) return 'other';
			return [ 'tiles', 'other' ].includes( tab ) ? tab : null;

		},
		tileIndexUrl() {

			const url = this.BAG3DVersionData.TILE_INDEX;
			return isDefinedUrl( url ) ? url : null;

		},
		tileDownloadPicking() {

			return this.downloadTab === 'tiles' && Boolean(
				this.tilesUrl && this.tileIndexUrl && this.tileFormats.length
			);

		},
		selectedDownloadTile() {

			const tid = this.$route.query.tid;
			return this.downloadTab && typeof tid === 'string' && /^\d+-\d+-\d+$/.test( tid ) ? tid : null;

		},
		viewerSelection() {

			return getViewerSelection( this.$route.query, this.basemaps, this.lods,
				this.$root.$data.settings.defaultBasemap );

		},
		locationBoxText() {

			if ( this.buildingSearchStatus ) return this.$t( 'SearchBar.' + this.buildingSearchStatus );
			return this.viewerNoticeText;

		},
		showLocationBox() {

			return Boolean( this.locationBoxText );

		},
		basemapPreset: {
			get() {

				return this.viewerSelection.basemap;

			},
			set( basemap ) {

				this.updateViewerQuery( { basemap } );

			}
		},
		tileset: {
			get() {

				return this.viewerSelection.lod;

			},
			set( lod ) {

				this.updateViewerQuery( { lod } );

			}
		},
		viewerStyle() {

			return this.attributionClearance === null ? {} : {
				'--attribution-clearance': `${ this.attributionClearance }px`
			};

		},
		availableLodCount() {

			return Object.keys( this.lods ).length;

		},

		showColormapSelector() {

			return Boolean( this.colormapConfig && this.colormapConfig.toolbar );

		},

		colormapSelectorOptions() {

			if ( ! this.colormapConfig ) return {};
			const options = {
				[ NO_COLORMAP ]: {
					name: this.$t( 'viewer.colormapNone' ),
					icon: 'palette-off'
				}
			};
			return Object.keys( this.colormapConfig.maps ).reduce( ( result, id ) => {

				const colormap = this.colormapConfig.maps[ id ];
				result[ id ] = {
					name: resolveLocalizedText( colormap.name, this.$i18n.locale, id ),
					icon: colormap.icon
				};
				return result;

			}, options );

		},

		colormap() {

			return getActiveColormap( this.colormapConfig, this.selectedColormap );

		},

		colormapTitle() {

			return resolveColormapTitle( this.colormap, this.$i18n.locale );

		},

		colormapLegend() {

			return getAttributeLegend( this.colormap, this.$i18n.locale );

		},

		tilesUrl: function () {

			return getTilesetSources( this.BAG3DVersionData )[ this.tileset ] || null;

		},

		reportDataIssueUrl: function () {

			return `https://docs.google.com/forms/d/e/
				1FAIpQLScIVBEWkpOraOIpOb1SOwRvpSnlQxLFDDYsqK4MrZgOqvNjWw/viewform?
				entry.401142300=${ this.tilesUrl }&
				entry.1880096492=${ escape( appConfig.webUrl + "/#" + this.$route.fullPath ) }`;

		}

	},

	watch: {

		async downloadTab( tab, previousTab ) {

			if ( tab && ! previousTab ) {

				this.buildingBeforeDownloads = this.pickedBuilding;
				return;

			}
			if ( tab || ! this.buildingBeforeDownloads ) return;
			const building = this.buildingBeforeDownloads;
			this.buildingBeforeDownloads = null;
			await this.$nextTick();
			if ( ! this.downloadTab && this.pickedBuilding !== building ) {

				this.$refs.threeviewer?.restoreBuildingSelection( building );

			}

		},
		tilesUrl() {

			this.cancelBuildingSearch();

		},
		$route( to ) {

			if ( to.name === 'Viewer' ) this.updateViewerQuery( {}, true );

		}

	},
	mounted() {

		this.updateViewerQuery( {}, true );
		this.initAttributionClearanceObserver();

	},
	beforeDestroy() {

		if ( this.attributionResizeObserver ) this.attributionResizeObserver.disconnect();
		if ( this.attributionMutationObserver ) this.attributionMutationObserver.disconnect();

	},
	methods: {
		updateDownloadQuery( tab, tid ) {

			const query = { ...this.$route.query };
			if ( tab ) {

				query.download = tab;
				if ( tid ) query.tid = tid;
				else delete query.tid;

			} else {

				delete query.download;

			}
			this.$router.replace( { query } ).catch( () => {} );

		},
		updateViewerQuery( changes = {}, replace = false ) {

			const route = this.$router.currentRoute;
			const query = getViewerQuery( route.query, { ...this.viewerSelection, ...changes } );
			if ( query.basemap === route.query.basemap && query.lod === route.query.lod ) return;
			this.$router[ replace ? 'replace' : 'push' ]( { path: route.path, hash: route.hash, query } ).catch( () => {} );

		},
		initAttributionClearanceObserver() {

			if ( ! window.ResizeObserver ) return;
			this.attributionElement = null;
			this.attributionResizeObserver = new window.ResizeObserver( this.updateAttributionClearance );
			this.observeAttributionControl();
			if ( window.MutationObserver ) {

				this.attributionMutationObserver = new window.MutationObserver( this.observeAttributionControl );
				this.attributionMutationObserver.observe( this.$el, { childList: true, subtree: true } );

			}

		},
		observeAttributionControl() {

			const attributionElement = this.$el.querySelector( '.maplibregl-ctrl-attrib' );
			if ( attributionElement === this.attributionElement ) return;
			this.attributionResizeObserver.disconnect();
			this.attributionElement = attributionElement;
			if ( attributionElement ) {

				this.attributionResizeObserver.observe( attributionElement );
				this.updateAttributionClearance();

			}

		},
		updateAttributionClearance() {

			if ( ! this.attributionElement ) return;
			const viewerBounds = this.$el.getBoundingClientRect();
			const attributionBounds = this.attributionElement.getBoundingClientRect();
			if ( attributionBounds.height === 0 ) return;
			this.attributionClearance = Math.ceil( viewerBounds.bottom - attributionBounds.top + 8 );

		},

		onViewerNotice( notice ) {

			if ( ! notice.visible ) {

				this.viewerNoticeText = '';
				return;

			}
			if ( notice.text ) this.viewerNoticeText = notice.text;
			if ( notice.key ) this.viewerNoticeText = this.$t( notice.key );

		},

		cancelBuildingSearch() {

			this.buildingSearch = null;
			this.buildingSearchStatus = '';
			this.$refs.threeviewer?.cancelBuildingSelection();

		},
		clearSearchPlace() {

			this.searchPlaceLabel = '';
			this.cancelBuildingSearch();
			const { path, hash, query: { placeMarker, ...query } } = this.$route;
			if ( placeMarker ) this.$router.replace( { path, hash, query } ).catch( () => {} );

		},

		async moveToPlace( location ) {

			this.cancelBuildingSearch();
			const viewer = this.$refs.threeviewer;
			if ( ! viewer ) return;
			viewer.clearSelection();
			const { pandId, outline } = location;
			const search = {};
			this.buildingSearch = search;
			const camera = viewer.getSearchCamera( location );
			try {

				await this.$router.push( {
					path: this.$route.path,
					hash: this.$route.hash,
					query: getViewerQuery( {
						...this.$route.query,
						...camera,
						placeMarker: true
					}, this.viewerSelection )
				} );

			} catch ( error ) {

				if ( error.name !== 'NavigationDuplicated' ) return;

			}

			await this.$nextTick();
			if ( this.$refs.threeviewer !== viewer || this.buildingSearch !== search ) return;
			this.searchPlaceLabel = location.label;
			if ( outline ) viewer.showSearchOutline( outline );
			if ( ! pandId || this.tileDownloadPicking ) {

				this.buildingSearch = null;
				return;

			}

			this.buildingSearchStatus = 'selectingBuilding';
			const status = await viewer.selectBuildingById( pandId );
			if ( this.buildingSearch !== search ) return;
			this.buildingSearch = null;
			this.buildingSearchStatus = status === 'unavailable' ? 'buildingUnavailable' : '';
			if ( status === 'selected' && this.pickedBuilding ) {

				viewer.refitSelectedBuilding( location, camera, this.pickedBuilding.featureId );

			}

		},

		objectPicked( building ) {

			this.pickedBuilding = building ?? null;
			if ( building && building.source !== 'search' ) this.cancelBuildingSearch();

		},
		tilePicked( tile ) {

			if ( this.downloadTab !== 'tiles' ) return;
			this.pickedTile = tile;
			this.updateDownloadQuery( 'tiles', tile?.tileID );

		},

		getReportDataIssuePathWithId: function ( identificatie ) {

			window.open( this.reportDataIssueUrl + `&entry.547110854=${ identificatie }`, '_blank' );

		},

		toggleLocationBox: function () {

			this.viewerNoticeText = '';
			this.buildingSearchStatus = '';

		}

	}

};
</script>

<style>
#building-info {
	position: absolute;
	z-index: 3;
	left: 0.5rem;
	bottom: var(--attribution-clearance, 3rem);
	margin: 0;
}

.download-backdrop {
	position: absolute;
	z-index: 7;
	inset: 0;
	background: rgb(15 25 35 / 55%);
}

.download-backdrop-enter-active,
.download-backdrop-leave-active {
	transition: opacity 220ms ease;
}

.download-backdrop-enter,
.download-backdrop-leave-to {
	opacity: 0;
}

#map-options {
	position: absolute;
	z-index: 4;
	top: 0.5rem;
	left: 0.5rem;
	display: flex;
	align-items: flex-start;
	gap: 0.25rem;
	max-width: calc(100% - 1rem);
}

#map-options .download-toggle.is-active {
	background-color: #4f7de6;
}

#map-options .download-toggle.is-active:hover {
	background-color: #3f6fdc;
}

#viewer {

	position: relative;
	width: 100%;
	height: 100%;
	overflow: hidden;
	overscroll-behavior: none;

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
	background: rgba(255, 255, 255, 0.9);
	border-radius: 0.25rem;
	transform: translate(-50%, -50%);
}
#locationbox {
	z-index: 2;
	text-align: center;
	bottom: 2rem;
	padding: 0.5rem 0.75rem;
	background: rgba(255,255,255,0.8);
	border: 0;
	transition: opacity 0.3s;
	position: absolute;
	left: 0;
	right: 0;
	margin-left: auto;
	margin-right: auto;
	width: fit-content;
	max-width: calc(100% - 1rem);
}
#attribute-legend {
	position: absolute;
	z-index: 2;
	right: 0.5rem;
	bottom: var(--attribution-clearance, 3rem);
	min-width: 10rem;
	padding: 0.65rem 0.85rem;
	margin: 0;
}
#attribute-legend h4 {
	margin: 0 0 0.35rem 0;
	color: #333;
	font-size: 0.75rem;
	font-weight: 600;
}
.legend-row {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	margin-bottom: 0.15rem;
	color: #333;
	font-size: 0.75rem;
	line-height: 1.4;
}
.legend-swatch {
	flex: 0 0 auto;
	width: 0.9rem;
	height: 0.75rem;
	border: 1px solid rgba(0, 0, 0, 0.15);
	border-radius: 2px;
}

@media screen and (max-width: 768px) {
	#map-options {
		flex-wrap: wrap;
	}

	#building-info {
		right: 0.5rem;
		max-width: calc(100vw - 1rem);
	}

	#attribute-legend {
		bottom: calc(var(--attribution-clearance, 3rem) + 3.25rem);
		max-width: calc(100vw - 1rem);
	}
}

@media screen and (max-width: 480px) {
	#map-options {
		width: calc(100% - 1rem);
		flex-wrap: wrap;
	}
}
</style>
