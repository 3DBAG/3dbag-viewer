<template>
  <div id="canvas">
    <SearchOutline ref="searchOutline" />
    <div
      v-if="tilesError"
      class="tiles-error"
      role="status"
    >
      <strong>{{ $t( 'viewer.threeDUnavailable' ) }}</strong>
      <span>{{ $t( 'viewer.threeDUnavailableDescription' ) }}</span>
    </div>
  </div>
</template>

<script>
import { MapTilesViewer } from 'vimoc/maplibre/3dtiles';
import { DEFAULT_LRU_CACHE, LRUCache } from '3d-tiles-renderer/core';
import { bgLayer } from '@geo-frontend/nlmaps-maplibre';
import { Vector3 } from 'three';
import mapPin from '@/assets/map-pin.svg';
import SearchOutline from '@/components/SearchOutline.vue';
import { appConfig } from '@/config';
import { TileBuildingHighlight } from '@/map/TileBuildingHighlight';
import { TileIndexDebugControl } from '@/map/TileIndexDebugControl';
import { firstSymbolOrModel, TILE_INDEX_SELECTED_FILL_LAYER_ID, TileIndexOverlay } from '@/map/TileIndexOverlay';
import { DEFAULT_BASEMAP } from '@/utils/manifest';
import { lngLatCameraToRd, rdCameraToLngLat } from '@/utils/globeCoordinates';
import { normalizePandId } from '@/utils/pdokSearch';
import { getSearchCamera } from '@/utils/searchCamera';

const toEngineLocations = locations => locations.map( rdCameraToLngLat ).filter( Boolean );

class PaddedMapTilesViewer extends MapTilesViewer {

	constructor( container, options ) {

		super( container, options );
		this.tileBuildingHighlight = new TileBuildingHighlight();

	}

	reinitTiles( initializeCamera ) {

		super.reinitTiles( initializeCamera );
		// Vimoc already gives mobile viewers a private 64 MiB retention target.
		if ( this.tiles.lruCache !== DEFAULT_LRU_CACHE ) return;
		const cache = new LRUCache();
		cache.unloadPriorityCallback = DEFAULT_LRU_CACHE.unloadPriorityCallback;
		cache.minBytesSize = 128 * 1024 * 1024;
		this.tiles.lruCache = cache;

	}

	updateBuildingVisibility() {

		const wasVisible = this.buildingsVisible;
		const visible = super.updateBuildingVisibility();
		// Vimoc stops updating the renderer below the building zoom threshold.
		if ( wasVisible && ! visible ) {

			this.tiles.lruCache.markAllUnused();
			this.tiles.lruCache.scheduleUnload();

		}
		return visible;

	}

	createFeatureMaterial( object ) {

		const material = super.createFeatureMaterial( object );
		this.tileBuildingHighlight.applyTo( material );
		return material;

	}

	updateModelFrame() {

		super.updateModelFrame();
		this.tileBuildingHighlight.updateTransform( this.localTransform );

	}

	disposeModels() {

		this.tileBuildingHighlight.setPolygon( null );
		super.disposeModels();

	}

	updateMarkerPosition() {

		super.updateMarkerPosition();
		const marker = this.markerScene?.getObjectByName( this.markerName );
		if ( ! marker ) return;
		const [ occluded, visible ] = marker.children;
		const occlude = this.map.getPitch() > 45;
		occluded.visible = occlude;
		visible.material.depthTest = occlude;

	}

	pickMarker() {

		const picked = super.pickMarker();
		if ( picked ) this.emit( 'marker-cleared' );
		return picked;

	}

	updateTilesetBoundaryLayer() {

		super.updateTilesetBoundaryLayer();
		if ( ! this.tilesetBoundary ) return;
		// The grid can already be present when a new LoD finishes loading.
		const beforeId = this.map.getLayer( TILE_INDEX_SELECTED_FILL_LAYER_ID )?.id ?? firstSymbolOrModel( this.map, this.layerId );
		this.map.moveLayer( this.maskLayerId, beforeId );
		this.map.moveLayer( this.boundaryLayerId, beforeId );

	}

	updateTilesetBoundary() {

		super.updateTilesetBoundary();
		const boundary = this.tilesetBoundary?.features.find( feature => feature.properties.kind === 'boundary' );
		if ( ! boundary ) return;
		const [[ west, south ], , [ east, north ]] = boundary.geometry.coordinates;
		// Leave room to zoom out and pan the dataset above the download sheet.
		const padLng = ( east - west ) / 2;
		const padLat = ( north - south ) / 2;
		this.map.setMaxBounds( [[ west - padLng, south - padLat ], [ east + padLng, north + padLat ]] );

	}

}

export default {
	name: 'ThreeViewer',
	components: { SearchOutline },
	props: {
		tileIndexUrl: { type: String, default: null },
		tileIndexEnabled: Boolean,
		selectedTileId: { type: String, default: null },
		tilesUrl: {
			type: String,
			default: appConfig.dataUrl + '/v20250903/cesium3dtiles/lod22/tileset.json'
		},
		basemapPreset: {
			type: String,
			default: DEFAULT_BASEMAP,
			validator: value => [ 'openfreemap', 'standaard', 'grijs', 'luchtfoto' ].includes( value )
		},
		colormap: {
			type: Object,
			default: null
		},
		locations: {
			type: Array,
			default: () => []
		},
		documentationEnabled: {
			type: Boolean,
			default: false
		}
	},
	data() {

		return { tilesError: null };

	},
	computed: {
		viewerAttribution() {

			const label = '© 3DBAG by tudelft3d and 3DGI';
			return this.documentationEnabled ?
				`<a href="${ appConfig.docsUrl }/${ this.$route.params.locale }/copyright">${ label }</a>` : label;

		}
	},
	watch: {
		tileIndexUrl() {

			this.setTileIndexMode( this.tileIndexOverlay.showTileIndex );

		},
		tileIndexEnabled( enabled ) {

			this.setTileIndexMode( enabled );

		},
		selectedTileId( id ) {

			if ( this.tileIndexEnabled ) this.tileIndexOverlay.setSelectedTile( id?.replaceAll( '-', '/' ) ?? null );

		},
		tilesUrl( value ) {

			this.viewer.setTilesUrl( value );

		},
		basemapPreset( value ) {

			this.viewer.setBasemapPreset( value );

		},
		colormap( value ) {

			this.viewer.setColormap( value );

		},
		locations( value ) {

			this.viewer.setLocations( toEngineLocations( value ) );

		},
		viewerAttribution( value ) {

			if ( this.viewer ) this.viewer.setAttribution( value );

		},
		$route( to, from ) {

			const cameraChanged = [ 'rdx', 'rdy', 'ox', 'oy', 'oz' ]
				.some( key => to.query[ key ] !== from.query[ key ] ) ||
				( to.query.placeMarker && to.query.placeMarker !== from.query.placeMarker );
			if ( cameraChanged && ! this.ignoreRouteCameraUpdate ) {

				const position = rdCameraToLngLat( to.query );
				if ( position ) this.viewer.setCameraPosition( position );

			}
			if ( to.params.locale !== from.params.locale ) this.viewer.setLocale( to.params.locale );

		}
	},
	beforeCreate() {

		this.viewer = null;
		this.tileIndexOverlay = null;
		this.tileIndexDebugControl = null;
		this.ignoreRouteCameraUpdate = false;

	},
	mounted() {

		this.viewer = new PaddedMapTilesViewer( this.$el, {
			tilesUrl: this.tilesUrl,
			constrainToTileset: false,
			minTilesZoom: 13,
			basemapPreset: this.basemapPreset,
			basemapStyles: {
				standaard: () => bgLayer( 'standaard' ),
				grijs: () => bgLayer( 'grijs' ),
				luchtfoto: () => bgLayer( 'luchtfoto' ),
				openfreemap: appConfig.mapStyleUrl
			},
			colormap: this.colormap,
			locations: toEngineLocations( this.locations ),
			attribution: this.viewerAttribution,
			locale: this.$route.params.locale,
			initialCamera: rdCameraToLngLat( this.$route.query ),
			initialMapView: { center: [ 5.3876389, 52.1561606 ], zoom: 7, pitch: 45 },
			markerUrl: mapPin,
			debugContainer: process.env.NODE_ENV === 'development' ? document.getElementById( 'debug-panel' ) : null,
			config: {
				mapStyleUrl: appConfig.mapStyleUrl,
				terrainTileJsonUrl: appConfig.terrainTileJsonUrl,
				terrainEncoding: appConfig.terrainEncoding
			}
		} );
		this.viewer.setMeshColor( '#f2efea' );
		this.tileIndexOverlay = new TileIndexOverlay( this.viewer.map, this.tileIndexUrl,
			value => this.$emit( 'tile-picked', value ), this.viewer.layerId, this.viewer.tileBuildingHighlight );
		if ( this.viewer.debugContainer ) {

			this.tileIndexDebugControl = new TileIndexDebugControl( this.viewer,
				enabled => this.setTileIndexMode( this.tileIndexEnabled || enabled ),
				colors => this.tileIndexOverlay.setColors( colors ) );

		}
		this.setTileIndexMode( this.tileIndexEnabled );
		this.viewer.on( 'tiles-error', error => this.tilesError = error );
		this.viewer.on( 'object-picked', value => {

			if ( this.tileIndexOverlay.showTileIndex ) return;
			const fromSearch = value?.source === 'programmatic';
			if ( fromSearch && this.restoringBuilding ) {

				this.$emit( 'object-picked', {
					...this.restoringBuilding,
					featureId: value.featureId,
					batchID: value.batchID
				} );
				return;

			}
			this.$emit( 'object-picked', fromSearch ? { ...value, source: 'search' } : value );

		} );
		this.viewer.on( 'cam-offset', value => this.$emit( 'cam-offset', value ) );
		this.viewer.on( 'marker-cleared', () => this.$emit( 'marker-cleared' ) );
		this.viewer.on( 'cam-rotation-z', value => this.$emit( 'cam-rotation-z', value ) );
		this.viewer.on( 'camera-change', this.updateRouteFromCamera );
		this.viewer.on( 'notice', notice => this.$emit( 'notice', notice ) );

	},
	beforeDestroy() {

		this.$refs.searchOutline?.clear();
		if ( this.tileIndexDebugControl ) this.tileIndexDebugControl.destroy();
		if ( this.tileIndexOverlay ) this.tileIndexOverlay.destroy();
		if ( this.viewer ) this.viewer.destroy();
		this.viewer = null;

	},
	methods: {
		clearSearchMarker() {

			if ( this.viewer.pendingCamera ) this.viewer.pendingCamera.placeMarker = false;
			this.viewer.removeMarker();
			this.$emit( 'marker-cleared' );

		},
		showSearchOutline( geometry ) {

			this.$refs.searchOutline.show( geometry, this.viewer.map );

		},
		getSearchCamera( location, modelRadius ) {

			return getSearchCamera( location, {
				width: this.$el.clientWidth,
				height: this.$el.clientHeight,
				fov: this.viewer?.map?.getVerticalFieldOfView() ?? 37
			}, modelRadius );

		},
		refitSelectedBuilding( location, initialCamera, featureId ) {

			const mesh = this.viewer.selectedObject;
			if ( ! mesh ) return;
			const material = Array.isArray( mesh.material ) ? mesh.material[ 0 ] : mesh.material;
			const featureIds = mesh.geometry.getAttribute( material.userData.highlightAttribute );
			const positions = mesh.geometry.getAttribute( 'position' );
			const origin = this.viewer.getViewPivot();
			if ( ! featureIds || ! positions || ! origin ) return;

			// Measure the picked feature in the renderer's metre-based world frame.
			const vertex = new Vector3();
			let radiusSquared = 0;
			for ( let index = 0; index < positions.count; index ++ ) {

				if ( featureIds.getX( index ) !== featureId ) continue;
				vertex.fromBufferAttribute( positions, index ).applyMatrix4( mesh.matrixWorld );
				radiusSquared = Math.max( radiusSquared, vertex.distanceToSquared( origin ) );

			}

			const camera = this.getSearchCamera( location, Math.sqrt( radiusSquared ) );
			if ( camera.oy > initialCamera.oy ) this.viewer.setCameraPosition( rdCameraToLngLat( camera ) );

		},
		selectBuildingById( pandId ) {

			return this.viewer.selectFeature( ( { attributes } ) => normalizePandId( attributes.identificatie ) === pandId );

		},
		async restoreBuildingSelection( building ) {

			const pandId = normalizePandId( building.attributes.identificatie );
			if ( ! pandId ) return;
			this.restoringBuilding = building;
			await this.selectBuildingById( pandId );
			if ( this.restoringBuilding === building ) this.restoringBuilding = null;

		},
		clearSelection() {

			if ( ! this.viewer ) return;
			this.viewer.clearSelection();
			this.viewer.requestRender();
			this.$emit( 'object-picked', undefined );

		},
		cancelBuildingSelection() {

			this.viewer?.cancelFeatureSelection();
			this.$refs.searchOutline?.clear();

		},
		setTileIndexMode( enabled ) {

			this.tileIndexOverlay.setTileIndexVisibility( enabled, this.tileIndexUrl );
			const tiles = this.tileIndexOverlay.showTileIndex;
			if ( tiles && this.tileIndexEnabled && this.selectedTileId ) {

				this.tileIndexOverlay.setSelectedTile( this.selectedTileId.replaceAll( '-', '/' ) );

			}
			this.viewer.setPickingEnabled( ! tiles );
			if ( tiles ) this.$emit( 'object-picked', undefined );
			if ( this.tileIndexDebugControl ) this.tileIndexDebugControl.setState( tiles, Boolean( this.tileIndexUrl ) );

		},
		pointCameraToNorth() {

			if ( this.viewer ) this.viewer.pointCameraToNorth();

		},
		updateRouteFromCamera( camera ) {

			const route = this.$router.currentRoute;
			const query = { ...route.query, ...lngLatCameraToRd( camera ) };
			delete query.placeMarker;
			this.ignoreRouteCameraUpdate = true;
			this.$router.push( { path: route.path, hash: route.hash, query } )
				.catch( () => {} )
				.finally( () => {

					this.$nextTick( () => this.ignoreRouteCameraUpdate = false );

				} );

		}
	}
};
</script>

<style scoped>
#canvas {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.tiles-error {
  position: absolute;
  z-index: 2;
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
  pointer-events: none;
}
</style>
