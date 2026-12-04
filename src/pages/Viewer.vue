<template>
  <div
    id="viewer"
    :style="viewerStyle"
  >
    <section
      v-if="tilesUrl"
      id="map-options"
      class="field has-addons"
    >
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
      <search-bar
        @search-open="cancelBuildingSearch"
        @select-place="moveToPlace"
      />
      <Compass
        ref="compass"
        :rotation="camRotationZ"
        @orient-north="orientNorth"
      />
    </section>
    <transition name="fade">
      <div
        v-if="showLocationBox"
        id="locationbox"
        class="box"
        @click="toggleLocationBox"
      >
        {{ locationBoxText }}
      </div>
    </transition>
    <BuildingInformation
      :building="pickedBuilding"
      :show="showBuildingInfo"
      :visible-attributes="visibleAttributes"
      :documentation-enabled="menu.documentation"
      :feedback-enabled="menu.feedback"
      @close-info="showBuildingInfo = false"
      @report-data="getReportDataIssuePathWithId( pickedBuilding.attributes.identificatie )"
    />
    <div
      v-if="buildingSearchStatus"
      class="building-search-status"
      role="status"
    >
      {{ $t('SearchBar.' + buildingSearchStatus) }}
    </div>
    <ThreeViewer
      v-if="tilesUrl"
      ref="threeviewer"
      :tiles-url="tilesUrl"
      :basemap-preset="basemapPreset"
      :colormap="colormap"
      :locations="locations"
      :documentation-enabled="menu.documentation"
      @object-picked="objectPicked"
      @cam-offset="onCamOffset"
      @cam-rotation-z="onCamRotationZ"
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
  </div>
</template>

<script>
import BuildingInformation from '@/components/BuildingInformation.vue';
import DropDownSelector from '@/components/DropDownSelector.vue';
import SearchBar from '@/components/SearchBar.vue';
import ThreeViewer from '@/components/ThreeViewer.vue';
import Compass from '@/components/Compass.vue';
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
	getDefaultLod,
	getLodOptions,
	getTilesetSources,
	getVisibleAttributes
} from '@/utils/manifest';

const NO_COLORMAP = '__none__';

export default {

	name: 'Viewer',

	components: {
		BuildingInformation,
		DropDownSelector,
		SearchBar,
		ThreeViewer,
		Compass
	},

	data() {

		const versionData = this.$root.$data[ 'version_data' ] || {};
		const colormapConfig = getColormapConfig( versionData );

		return {

			config: appConfig,
			menu: this.$root.$data.menu,
			BAG3DVersionData: versionData,

			camOffset: {
				x: 400,
				y: 400,
				z: 400
			},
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

			showLocationBox: false,
			locationBoxText: "",

			lods: getLodOptions( versionData ),
			locations: this.$root.$data.viewerLocations,
			visibleAttributes: getVisibleAttributes( versionData ),

			pickedBuilding: {

				featureId: null,
				attributes: []

			},

			showBuildingInfo: false,
			buildingSearchStatus: '',
			colormapConfig,
			selectedColormap: colormapConfig ? colormapConfig.default : null,
			attributionClearance: null,



		};

	},
	computed: {
		viewerSelection() {

			return getViewerSelection( this.$route.query, this.basemaps, this.lods,
				this.$root.$data.settings.defaultBasemap, getDefaultLod( this.BAG3DVersionData ) );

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

		filteredDataArray() {

			return this.data.filter( ( option ) => {

				return option
					.toString()
					.toLowerCase()
					.indexOf( this.name.toLowerCase() ) >= 0;

			} );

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

		onCamOffset: function ( event ) {

			this.camOffset = event;

		},

		onCamRotationZ: function ( value ) {

			this.$refs.compass.setRotation( value );

		},

		orientNorth: function ( value ) {

			this.$refs.threeviewer.pointCameraToNorth();

		},

		onViewerNotice( notice ) {

			this.showLocationBox = notice.visible;
			if ( notice.text ) this.locationBoxText = notice.text;
			if ( notice.key ) this.locationBoxText = this.$t( notice.key );

		},

		cancelBuildingSearch() {

			this.buildingSearch = null;
			this.buildingSearchStatus = '';
			this.$refs.threeviewer?.cancelBuildingSelection();

		},

		async moveToPlace( { rd_x, rd_y, pandId } ) {

			this.cancelBuildingSearch();
			const search = {};
			this.buildingSearch = search;
			const { x, y, z } = this.camOffset;
			// At regional zoom levels the renderer suppresses building tiles.
			const scale = pandId ? Math.min( 1, 700 / Math.hypot( x, y, z ) ) : 1;
			try {

				await this.$router.push( {
					path: this.$route.path,
					query: getViewerQuery( {
						rdx: rd_x,
						rdy: rd_y,
						ox: x * scale,
						oy: y * scale,
						oz: z * scale,
						placeMarker: true
					}, this.viewerSelection )
				} );

			} catch ( error ) {

				if ( error.name !== 'NavigationDuplicated' ) return;

			}

			if ( ! pandId || this.buildingSearch !== search ) return;
			await this.$nextTick();
			const viewer = this.$refs.threeviewer;
			if ( ! viewer || this.buildingSearch !== search ) return;
			this.buildingSearchStatus = 'selectingBuilding';
			const status = await viewer.selectBuildingById( pandId );
			if ( this.buildingSearch !== search ) return;
			this.buildingSearch = null;
			this.buildingSearchStatus = status === 'unavailable' ? 'buildingUnavailable' : '';

		},

		objectPicked: function ( event ) {

			if ( event ) {

				this.pickedBuilding = event;
				this.showBuildingInfo = true;
				if ( event.source !== 'search' ) this.cancelBuildingSearch();

			} else {

				this.showBuildingInfo = false;

			}

		},

		getReportDataIssuePathWithId: function ( identificatie ) {

			window.open( this.reportDataIssueUrl + `&entry.547110854=${ identificatie }`, '_blank' );

		},

		toggleLocationBox: function () {

			this.showLocationBox = ! this.showLocationBox;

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
.table-value {
	overflow-x: auto;
}
#building-info .message-body {
	overflow: auto;
	max-height: 1%;
}

#map-options {
	position: absolute;
	z-index: 3;
	margin: 0px;
	top: 0.5rem;
	margin: 0 0.5rem;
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
.building-search-status {
	position: absolute;
	top: 3.5rem;
	left: 0.5rem;
	z-index: 2;
	max-width: calc(100% - 1rem);
	padding: 0.5rem 0.75rem;
	border-radius: 0.25rem;
	background: rgba(255,255,255,0.95);
}
#locationbox {
	z-index: 2;
	text-align: center;
	position: relative;
	bottom: 2rem;
	padding: 0.5rem;
	background: rgba(255,255,255,0.8);
	border: 0;
	transition: opacity 0.3s;
	position: absolute;
	left: 0;
	right: 0;
	margin-left: auto;
	margin-right: auto;
	width: fit-content;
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
	#building-info {
		right: 0.5rem;
		max-width: calc(100vw - 1rem);
	}

	#attribute-legend {
		bottom: calc(var(--attribution-clearance, 3rem) + 3.25rem);
		max-width: calc(100vw - 1rem);
	}
}
</style>
