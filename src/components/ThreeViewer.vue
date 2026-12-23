<template>
  <div
    id="canvas"
    ref="containerRef"
  >
    <SearchOutline ref="searchOutline" />
    <div
      v-if="tilesError"
      class="tiles-error"
      role="status"
    >
      <strong>{{ t( 'viewer.threeDUnavailable' ) }}</strong>
      <span>{{ t( 'viewer.threeDUnavailableDescription' ) }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { MapTilesViewer } from 'vimoc/maplibre/3dtiles';
import { setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { DEFAULT_LRU_CACHE, LRUCache } from '3d-tiles-renderer/core';

setWorkerUrl( maplibreWorkerUrl );
import { bgLayer } from '@geo-frontend/nlmaps-maplibre';
import { Vector3 } from 'three';
import mapPin from '@/assets/map-pin.svg';
import SearchOutline from '@/components/SearchOutline.vue';
import { appConfig } from '@/config';
import { TileBuildingHighlight } from '@/map/TileBuildingHighlight';
import { TileIndexDebugControl } from '@/map/TileIndexDebugControl';
import { DEFAULT_TILE_INDEX_COLORS, TILE_INDEX_OCCLUDED_LAYER_ID } from '@/map/TileIndexOccludedLayer';
import { TILE_INDEX_SELECTED_FILL_LAYER_ID, TileIndexOverlay } from '@/map/TileIndexOverlay';
import {
	captureSelectedFeature,
	tryRestoreCachedSelection
} from '@/utils/buildingSelection';
import { DEFAULT_BASEMAP } from '@/utils/manifest';
import { lngLatCameraToRd, rdCameraToLngLat } from '@/utils/globeCoordinates';
import { normalizePandId } from '@/utils/pdokSearch';
import { getSearchCamera as computeSearchCamera } from '@/utils/searchCamera';

const toEngineLocations = locations => locations.map( rdCameraToLngLat ).filter( Boolean );
const tileIndexColorsForBasemap = basemap => ( {
	...DEFAULT_TILE_INDEX_COLORS,
	boundaryColor: basemap === 'luchtfoto' ? '#d8d8d8' : DEFAULT_TILE_INDEX_COLORS.boundaryColor
} );

let brtLabelsPromise = null;

function styleBrtLabelLayer( layer ) {

	const paint = layer.paint || {};
	const textColor = paint[ 'text-color' ];
	const haloColor = paint[ 'text-halo-color' ];
	const haloWidth = paint[ 'text-halo-width' ];
	return {
		...layer,
		...( Array.isArray( textColor ) && textColor.at( - 1 ) === 'transparent' && {
			filter: [ '!=', textColor, 'transparent' ]
		} ),
		paint: {
			...paint,
			'text-halo-color': Array.isArray( haloColor ) && haloColor.at( - 1 ) === 'transparent' ?
				[ ...haloColor.slice( 0, - 1 ).map( value => value === '#FF7F7F' ? '#dc2626' : value ), '#ffffff' ] :
				'#ffffff',
			'text-halo-width': Array.isArray( haloWidth ) && haloWidth.at( - 1 ) === 0 ?
				[ ...haloWidth.slice( 0, - 1 ), 2 ] : 2,
			'text-halo-blur': 0.3
		}
	};

}

class PaddedMapTilesViewer extends MapTilesViewer {

	constructor( container, options ) {

		super( container, options );
		this.tileBuildingHighlight = new TileBuildingHighlight();
		this.hoverFrame = 0;
		this.hoverPoint = null;
		this.onPointerLeave = () => this.clearHover();
		this.map.getCanvas().addEventListener( 'pointerleave', this.onPointerLeave, false );

	}

	clearHover() {

		window.cancelAnimationFrame( this.hoverFrame );
		this.hoverFrame = 0;
		this.map?.getCanvasContainer().classList.remove( 'is-hovering-building' );

	}

	onPointerMove( event ) {

		super.onPointerMove( event );
		if ( event.buttons !== 0 ) return;
		if ( event.pointerType === 'touch' || ! this.canPick() ) {

			this.clearHover();
			return;

		}
		this.hoverPoint = [ event.clientX, event.clientY ];
		if ( this.hoverFrame ) return;
		this.hoverFrame = window.requestAnimationFrame( () => {

			this.hoverFrame = 0;
			const raycaster = this.getPointerRay( ...this.hoverPoint );
			const hovering = Boolean( raycaster?.intersectObject( this.tiles.group, true )
				.some( result => result.face && result.object.userData.meshFeatures ) );
			this.map.getCanvasContainer().classList.toggle( 'is-hovering-building', hovering );

		} );

	}

	onMapMove() {

		super.onMapMove();
		this.clearHover();

	}

	setPickingEnabled( enabled ) {

		super.setPickingEnabled( enabled );
		if ( ! enabled ) this.clearHover();

	}

	disposeScene() {

		this.clearHover();
		this.map?.getCanvas().removeEventListener( 'pointerleave', this.onPointerLeave, false );
		super.disposeScene();

	}

	reinitBasemap() {

		// Custom layers are omitted from MapLibre style diffs and would stay stranded before water/roads.
		if ( this.map?.getLayer( TILE_INDEX_OCCLUDED_LAYER_ID ) ) this.map.removeLayer( TILE_INDEX_OCCLUDED_LAYER_ID );
		super.reinitBasemap();

	}

	onStyleLoad() {

		super.onStyleLoad();
		if ( this.basemapPreset === 'luchtfoto' ) this.addLuchtfotoLabels();

	}

	async addLuchtfotoLabels() {

		const generation = this.basemapGeneration;
		try {

			brtLabelsPromise ??= fetch( appConfig.brtStyleUrl )
				.then( res => res.json() )
				.then( ( { glyphs, sources, layers } ) => ( {
					glyphs,
					sources,
					layers: layers
						.filter( layer => layer.type === 'symbol' && layer.id !== 'waterdeelvlak_label' )
						.map( styleBrtLabelLayer )
				} ) )
				.catch( error => {

					brtLabelsPromise = null;
					throw error;

				} );
			const { glyphs, sources, layers } = await brtLabelsPromise;
			if ( this.destroying || this.basemapPreset !== 'luchtfoto' || generation !== this.basemapGeneration ) return;
			this.map.setGlyphs( glyphs );
			for ( const [ id, source ] of Object.entries( sources ) ) this.map.addSource( id, source );
			for ( const layer of layers ) this.map.addLayer( layer );
			this.updateSymbolFilters();

		} catch ( error ) {

			console.warn( 'Failed to load BRT luchtfoto labels.', error );

		}

	}

	reinitTiles( initializeCamera ) {

		super.reinitTiles( initializeCamera );
		if ( this.tiles.lruCache !== DEFAULT_LRU_CACHE ) return;
		const cache = new LRUCache();
		cache.unloadPriorityCallback = DEFAULT_LRU_CACHE.unloadPriorityCallback;
		cache.minBytesSize = 128 * 1024 * 1024;
		this.tiles.lruCache = cache;

	}

	updateBuildingVisibility() {

		const wasVisible = this.buildingsVisible;
		const visible = super.updateBuildingVisibility();
		if ( wasVisible && ! visible ) {

			this.clearHover();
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
		const beforeId = this.map.getLayer( TILE_INDEX_SELECTED_FILL_LAYER_ID )?.id;
		if ( ! beforeId || ! this.tilesetBoundary ) return;
		this.map.moveLayer( this.maskLayerId, beforeId );
		this.map.moveLayer( this.boundaryLayerId, beforeId );

	}

	updateTilesetBoundary() {

		super.updateTilesetBoundary();
		if ( ! this.tilesetBounds ) return;
		const { west, south, east, north } = this.tilesetBounds;
		const padLng = ( east - west ) / 2;
		const padLat = ( north - south ) / 2;
		this.map.setMaxBounds( [[ west - padLng, south - padLat ], [ east + padLng, north + padLat ]] );

	}

}

const props = defineProps( {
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
		validator: value => [ 'openfreemap', 'luchtfoto' ].includes( value )
	},
	colormap: {
		type: Object,
		default: null
	},
	locations: {
		type: Array,
		default: () => []
	},
	boundary: {
		type: Object,
		default: null
	},
	documentationEnabled: {
		type: Boolean,
		default: false
	}
} );

const emit = defineEmits( [
	'tile-picked',
	'tile-view-actions',
	'object-picked',
	'cam-offset',
	'marker-cleared',
	'cam-rotation-z',
	'cam-pitch',
	'notice'
] );

const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const containerRef = ref( null );
const searchOutline = ref( null );
const tilesError = ref( null );

let viewer = null;
let tileIndexOverlay = null;
let tileIndexDebugControl = null;
let ignoreRouteCameraUpdate = false;
let cachedSelection = null;
let restoringBuilding = null;
let restoreGeneration = 0;

function cancelPendingRestore( clearCache = true ) {

	restoreGeneration ++;
	restoringBuilding = null;
	if ( clearCache ) cachedSelection = null;

}

const viewerAttribution = computed( () => {

	const label = '© 3DBAG by tudelft3d and 3DGI';
	return props.documentationEnabled ?
		`<a href="${ appConfig.docsUrl }/${ route.params.locale }/copyright">${ label }</a>` : label;

} );

function setTileIndexMode( enabled ) {

	if ( ! tileIndexOverlay || ! viewer ) return;
	tileIndexOverlay.setTileIndexVisibility( enabled, props.tileIndexUrl );
	const tiles = tileIndexOverlay.showTileIndex;
	if ( tiles ) {

		cancelPendingRestore( false );
		if ( viewer.selectedObject ) cachedSelection = captureSelectedFeature( viewer );

	}
	if ( tiles && props.tileIndexEnabled && props.selectedTileId ) {

		tileIndexOverlay.setSelectedTile( props.selectedTileId.replaceAll( '-', '/' ) );

	}
	viewer.setPickingEnabled( ! tiles );
	if ( tiles ) emit( 'object-picked', undefined );
	if ( tileIndexDebugControl ) tileIndexDebugControl.setState( tiles, Boolean( props.tileIndexUrl ) );

}

function updateRouteFromCamera( camera ) {

	const current = router.currentRoute.value;
	const query = { ...current.query, ...lngLatCameraToRd( camera ) };
	delete query.placeMarker;
	ignoreRouteCameraUpdate = true;
	router.push( { path: current.path, hash: current.hash, query } )
		.catch( () => {} )
		.finally( () => {

			nextTick( () => ignoreRouteCameraUpdate = false );

		} );

}

watch( () => props.tileIndexUrl, () => {

	if ( tileIndexOverlay ) setTileIndexMode( tileIndexOverlay.showTileIndex );

} );

watch( () => props.tileIndexEnabled, enabled => {

	setTileIndexMode( enabled );

} );

watch( () => props.selectedTileId, id => {

	if ( props.tileIndexEnabled && tileIndexOverlay ) {

		tileIndexOverlay.setSelectedTile( id?.replaceAll( '-', '/' ) ?? null );

	}

} );

watch( () => props.tilesUrl, value => {

	cancelPendingRestore();
	viewer?.setTilesUrl( value );

} );

watch( () => props.basemapPreset, value => {

	const colors = tileIndexColorsForBasemap( value );
	tileIndexOverlay?.setColors( colors );
	tileIndexDebugControl?.setColors( colors );
	viewer?.setBasemapPreset( value );

} );

watch( () => props.colormap, value => {

	viewer?.setColormap( value );

} );

watch( () => props.locations, value => {

	viewer?.setLocations( toEngineLocations( value ) );

} );

watch( viewerAttribution, value => {

	viewer?.setAttribution( value );

} );

watch( () => ( { query: { ...route.query }, locale: route.params.locale } ), ( to, from ) => {

	if ( ! viewer ) return;
	const cameraChanged = [ 'rdx', 'rdy', 'ox', 'oy', 'oz' ]
		.some( key => to.query[ key ] !== from?.query?.[ key ] ) ||
		( to.query.placeMarker && to.query.placeMarker !== from?.query?.placeMarker );
	if ( cameraChanged && ! ignoreRouteCameraUpdate ) {

		const position = rdCameraToLngLat( to.query );
		if ( position ) viewer.setCameraPosition( position );

	}
	if ( to.locale !== from?.locale ) viewer.setLocale( String( to.locale || 'en' ) );

} );

onMounted( () => {

	viewer = new PaddedMapTilesViewer( containerRef.value, {
		tilesUrl: props.tilesUrl,
		constrainToTileset: false,
		minTilesZoom: 13,
		basemapPreset: props.basemapPreset,
		basemapStyles: {
			luchtfoto: () => bgLayer( 'luchtfoto' ),
			openfreemap: appConfig.mapStyleUrl
		},
		colormap: props.colormap,
		locations: toEngineLocations( props.locations ),
		boundary: props.boundary,
		attribution: viewerAttribution.value,
		locale: String( route.params.locale || 'en' ),
		initialCamera: rdCameraToLngLat( route.query ),
		initialMapView: { center: [ 5.3876389, 52.1561606 ], zoom: 7, pitch: 45 },
		markerUrl: mapPin,
		debugContainer: import.meta.env.DEV ? document.getElementById( 'debug-panel' ) : null,
		config: {
			mapStyleUrl: appConfig.mapStyleUrl,
			terrainTileJsonUrl: appConfig.terrainTileJsonUrl,
			terrainEncoding: appConfig.terrainEncoding
		}
	} );
	viewer.setMeshColor( '#f2efea' );
	tileIndexOverlay = new TileIndexOverlay(
		viewer.map,
		props.tileIndexUrl,
		value => emit( 'tile-picked', value ),
		viewer.layerId,
		viewer.tileBuildingHighlight,
		actions => emit( 'tile-view-actions', actions )
	);
	if ( viewer.debugContainer ) {

		tileIndexDebugControl = new TileIndexDebugControl(
			viewer,
			enabled => setTileIndexMode( props.tileIndexEnabled || enabled ),
			colors => tileIndexOverlay.setColors( colors )
		);

	}
	const initialTileColors = tileIndexColorsForBasemap( props.basemapPreset );
	tileIndexOverlay.setColors( initialTileColors );
	tileIndexDebugControl?.setColors( initialTileColors );
	setTileIndexMode( props.tileIndexEnabled );
	viewer.on( 'tiles-error', error => tilesError.value = error );
	viewer.on( 'object-picked', value => {

		if ( tileIndexOverlay.showTileIndex ) return;
		const fromSearch = value?.source === 'programmatic';
		if ( fromSearch && restoringBuilding ) {

			emit( 'object-picked', {
				...restoringBuilding,
				featureId: value.featureId,
				batchID: value.batchID
			} );
			return;

		}
		if ( ! restoringBuilding || value ) cancelPendingRestore();
		emit( 'object-picked', fromSearch ? { ...value, source: 'search' } : value );

	} );
	viewer.on( 'cam-offset', value => emit( 'cam-offset', value ) );
	viewer.on( 'marker-cleared', () => emit( 'marker-cleared' ) );
	viewer.on( 'cam-rotation-z', value => {

		emit( 'cam-rotation-z', value );
		emit( 'cam-pitch', viewer?.map?.getPitch() ?? 0 );

	} );
	emit( 'cam-pitch', viewer.map.getPitch() );
	viewer.on( 'camera-change', updateRouteFromCamera );
	viewer.on( 'notice', notice => emit( 'notice', notice ) );

} );

onBeforeUnmount( () => {

	cancelPendingRestore();
	searchOutline.value?.clear();
	if ( tileIndexDebugControl ) tileIndexDebugControl.destroy();
	if ( tileIndexOverlay ) tileIndexOverlay.destroy();
	if ( viewer ) viewer.destroy();
	viewer = null;

} );

function clearSearchMarker() {

	if ( ! viewer ) return;
	if ( viewer.pendingCamera ) viewer.pendingCamera.placeMarker = false;
	viewer.removeMarker();
	emit( 'marker-cleared' );

}

function showSearchOutline( geometry ) {

	if ( viewer ) searchOutline.value?.show( geometry, viewer.map );

}

function getSearchCamera( location, modelRadius ) {

	return computeSearchCamera( location, {
		width: containerRef.value?.clientWidth || 0,
		height: containerRef.value?.clientHeight || 0,
		fov: viewer?.map?.getVerticalFieldOfView() ?? 37
	}, modelRadius );

}

function refitSelectedBuilding( location, initialCamera, featureId ) {

	const mesh = viewer?.selectedObject;
	if ( ! mesh ) return;
	const material = Array.isArray( mesh.material ) ? mesh.material[ 0 ] : mesh.material;
	const featureIds = mesh.geometry.getAttribute( material.userData.highlightAttribute );
	const positions = mesh.geometry.getAttribute( 'position' );
	const origin = viewer.getViewPivot();
	if ( ! featureIds || ! positions || ! origin ) return;

	const vertex = new Vector3();
	let radiusSquared = 0;
	for ( let index = 0; index < positions.count; index ++ ) {

		if ( featureIds.getX( index ) !== featureId ) continue;
		vertex.fromBufferAttribute( positions, index ).applyMatrix4( mesh.matrixWorld );
		radiusSquared = Math.max( radiusSquared, vertex.distanceToSquared( origin ) );

	}

	const camera = getSearchCamera( location, Math.sqrt( radiusSquared ) );
	if ( camera.oy > initialCamera.oy ) viewer.setCameraPosition( rdCameraToLngLat( camera ) );

}

function selectBuildingById( pandId ) {

	return viewer?.selectFeature( ( { attributes } ) => normalizePandId( attributes.identificatie ) === pandId );

}

async function restoreBuildingSelection( building ) {

	const pandId = normalizePandId( building.attributes.identificatie );
	if ( ! pandId || ! viewer ) return;
	const cached = cachedSelection;
	cachedSelection = null;
	if ( tryRestoreCachedSelection( viewer, cached ) ) {

		emit( 'object-picked', {
			...building,
			featureId: cached.featureId,
			batchID: cached.featureId
		} );
		return;

	}

	const restoreToken = ++ restoreGeneration;
	await new Promise( resolve => window.requestAnimationFrame( () => setTimeout( resolve, 0 ) ) );
	if ( restoreToken !== restoreGeneration || ! viewer || tileIndexOverlay?.showTileIndex ) return;
	restoringBuilding = building;
	await selectBuildingById( pandId );
	if ( restoringBuilding === building ) restoringBuilding = null;

}

function clearSelection() {

	cancelPendingRestore();
	if ( ! viewer ) return;
	viewer.clearSelection();
	viewer.requestRender();
	emit( 'object-picked', undefined );

}

function cancelBuildingSelection() {

	cancelPendingRestore();
	viewer?.cancelFeatureSelection();
	searchOutline.value?.clear();

}

function pointCameraToNorth() {

	viewer?.pointCameraToNorth();

}

defineExpose( {
	clearSearchMarker,
	showSearchOutline,
	getSearchCamera,
	refitSelectedBuilding,
	selectBuildingById,
	restoreBuildingSelection,
	clearSelection,
	cancelBuildingSelection,
	pointCameraToNorth,
	zoomOutToWholeTile: () => tileIndexOverlay?.zoomOutToWholeTile(),
	focusSelectedTile: dialogHeight => tileIndexOverlay?.focusSelectedTile( dialogHeight )
} );
</script>

<style scoped>
#canvas {
	position: relative;
	width: 100%;
	height: 100%;
	overflow: hidden;
}

#canvas :deep(.maplibregl-canvas-container.maplibregl-interactive:is(.is-hovering-building, .is-hovering-tile)) {
	cursor: pointer;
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
	background: var(--ui-background);
	border: 1px solid var(--ui-input);
	box-shadow: var(--ui-shadow);
	transform: translate(-50%, -50%);
	pointer-events: none;
}
</style>
