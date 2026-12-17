import { LngLatBounds } from 'maplibre-gl';
import { DEFAULT_TILE_INDEX_COLORS, TILE_INDEX_OCCLUDED_LAYER_ID, TileIndexOccludedLayer } from '@/map/TileIndexOccludedLayer';
import { lngLatToRd, rdToLngLat } from '@/utils/globeCoordinates';

const TILE_INDEX_SOURCE_ID = '3dbag-tile-index-source';
export const TILE_INDEX_SELECTED_FILL_LAYER_ID = '3dbag-tile-index-selected-fill';
const TILE_INDEX_LAYER_ID = '3dbag-tile-index';
const TILE_INDEX_SELECTED_LINE_LAYER_ID = '3dbag-tile-index-selected-line';
const EMPTY_TILE_INDEX = { type: 'FeatureCollection', features: [] };
const TILE_HOVER_FILL_COLOR = '#ffda41';
const IS_SELECTED = [ 'boolean', [ 'feature-state', 'selected' ], false ];
const IS_HOVERED = [ 'boolean', [ 'feature-state', 'hovered' ], false ];
const fillColorFor = highlightColor => [ 'case', IS_SELECTED, highlightColor, TILE_HOVER_FILL_COLOR ];

async function readTileIndex( source, rect ) {

	const { geojson, generic } = await import( 'flatgeobuf' );
	return geojson.deserialize( source, rect, header => {

		// The index declares Unknown at collection level; its features are polygons.
		header.geometryType = generic.GeometryType.Polygon;

	} );

}

// MapLibre drapes these style layers directly onto the terrain mesh.
const DRAPED_LAYERS = [
	{
		id: TILE_INDEX_SELECTED_FILL_LAYER_ID,
		type: 'fill',
		paint: {
			'fill-color': fillColorFor( DEFAULT_TILE_INDEX_COLORS.highlightColor ),
			'fill-color-transition': { duration: 0 },
			'fill-opacity': [ 'case', IS_SELECTED, 0.22, IS_HOVERED, 0.22, 0 ],
			'fill-opacity-transition': { duration: 0 }
		}
	},
	{
		id: TILE_INDEX_LAYER_ID,
		type: 'line',
		paint: {
			'line-color': DEFAULT_TILE_INDEX_COLORS.boundaryColor,
			'line-color-transition': { duration: 0 },
			'line-width': 2,
			'line-opacity': 0.9
		}
	},
	{
		id: TILE_INDEX_SELECTED_LINE_LAYER_ID,
		type: 'line',
		paint: {
			'line-color': DEFAULT_TILE_INDEX_COLORS.highlightColor,
			'line-color-transition': { duration: 0 },
			'line-width': 5,
			'line-opacity': [ 'case', IS_SELECTED, 1, 0 ]
		}
	}
];

// A non-draped layer between draped layers forces MapLibre to allocate a second texture per terrain tile.
function firstSymbolOrModel( map, modelsLayerId ) {

	return map.getLayersOrder().find( id => {

		const type = map.getLayer( id ).type;
		return id === modelsLayerId || type === 'symbol' || type === 'custom';

	} );

}

function projectTilePolygons( features ) {

	// Split long quadtree edges at adjacent tile corners before projection so
	// both sides of each shared edge use the same segments in MapLibre.
	const ysByX = new Map();
	const xsByY = new Map();
	for ( const { geometry } of features ) {

		for ( const ring of geometry.coordinates ) {

			for ( const [ x, y ] of ring ) {

				if ( ! ysByX.has( x ) ) ysByX.set( x, new Set() );
				if ( ! xsByY.has( y ) ) xsByY.set( y, new Set() );
				ysByX.get( x ).add( y );
				xsByY.get( y ).add( x );

			}

		}

	}
	for ( const { geometry } of features ) {

		geometry.coordinates = geometry.coordinates.map( ring => ring.flatMap( ( [ x, y ], index ) => {

			const vertex = rdToLngLat( x, y );
			if ( index === ring.length - 1 ) return [ vertex ];
			const [ nextX, nextY ] = ring[ index + 1 ];
			const vertical = x === nextX;
			if ( ! vertical && y !== nextY ) return [ vertex ];
			const [ start, end ] = vertical ? [ y, nextY ] : [ x, nextX ];
			const ordinates = vertical ? ysByX.get( x ) : xsByY.get( y );
			const between = [ ...ordinates ].filter( value => value > Math.min( start, end ) && value < Math.max( start, end ) );
			between.sort( start < end ? ( a, b ) => a - b : ( a, b ) => b - a );
			return [ vertex, ...between.map( value => vertical ? rdToLngLat( x, value ) : rdToLngLat( value, y ) ) ];

		} ) );

	}

}

function pointInRing( point, ring ) {

	let inside = false;
	for ( let i = 0, j = ring.length - 1; i < ring.length; j = i ++ ) {

		const a = ring[ i ];
		const b = ring[ j ];
		const cross = ( point[ 0 ] - a[ 0 ] ) * ( b[ 1 ] - a[ 1 ] ) - ( point[ 1 ] - a[ 1 ] ) * ( b[ 0 ] - a[ 0 ] );
		if ( Math.abs( cross ) < 1e-12 &&
			point[ 0 ] >= Math.min( a[ 0 ], b[ 0 ] ) && point[ 0 ] <= Math.max( a[ 0 ], b[ 0 ] ) &&
			point[ 1 ] >= Math.min( a[ 1 ], b[ 1 ] ) && point[ 1 ] <= Math.max( a[ 1 ], b[ 1 ] ) ) return 2;
		if ( ( a[ 1 ] > point[ 1 ] ) !== ( b[ 1 ] > point[ 1 ] ) &&
			point[ 0 ] < ( b[ 0 ] - a[ 0 ] ) * ( point[ 1 ] - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) inside = ! inside;

	}
	return inside ? 1 : 0;

}

export function containsTilePoint( [ outer, ...holes ], point ) {

	return pointInRing( point, outer ) !== 0 && ! holes.some( ring => pointInRing( point, ring ) === 1 );

}

function lngLatToMercator( lng, lat ) {

	const clampedLat = Math.max( - 85.051129, Math.min( 85.051129, lat ) );
	const rad = clampedLat * Math.PI / 180;
	return [
		( lng + 180 ) / 360,
		( 1 - Math.log( Math.tan( rad ) + 1 / Math.cos( rad ) ) / Math.PI ) / 2
	];

}

function findZoomForWholeTile( tile, { width, height, center, zoom, minZoom, bearing, pitch, fov } ) {

	const [ centerX, centerY ] = lngLatToMercator( center.lng, center.lat );
	const bearingRad = bearing * Math.PI / 180;
	const pitchRad = pitch * Math.PI / 180;
	const cosBearing = Math.cos( bearingRad );
	const sinBearing = Math.sin( bearingRad );
	const cosPitch = Math.cos( pitchRad );
	const sinPitch = Math.sin( pitchRad );
	const halfW = width / 2;
	const halfH = height / 2;
	const padX = Math.min( 24, width * 0.1 );
	const minY = Math.min( 56, height * 0.15 );
	const maxY = height - Math.min( 120, height * 0.25 );
	const cameraDistance = halfH / Math.tan( fov * Math.PI / 360 );
	const offsets = tile.geometry.coordinates[ 0 ].map( ( [ lng, lat ] ) => {

		const [ mx, my ] = lngLatToMercator( lng, lat );
		const dx = mx - centerX;
		const dy = my - centerY;
		return [ dx * cosBearing + dy * sinBearing, - dx * sinBearing + dy * cosBearing ];

	} );

	const fitsAtZoom = candidateZoom => {

		const scale = 512 * 2 ** candidateZoom;
		return offsets.every( ( [ rx, ry ] ) => {

			const py = ry * scale;
			const depth = cameraDistance - py * sinPitch;
			if ( depth <= 1 ) return false;
			const factor = cameraDistance / depth;
			const x = halfW + rx * scale * factor;
			const y = halfH + py * cosPitch * factor;
			return x >= padX && x <= width - padX && y >= minY && y <= maxY;

		} );

	};
	if ( fitsAtZoom( zoom ) || ! fitsAtZoom( minZoom ) ) return null;

	let lo = minZoom;
	let hi = zoom;
	for ( let step = 0; step < 18; step ++ ) {

		const mid = ( lo + hi ) / 2;
		if ( fitsAtZoom( mid ) ) lo = mid;
		else hi = mid;

	}
	return lo;

}

export class TileIndexOverlay {

	constructor( map, url, onPicked, modelsLayerId = null, buildingHighlight = null, onViewActionsChange = () => {} ) {

		this.map = map;
		this.tileIndexUrl = url;
		this.onPicked = onPicked;
		this.onViewActionsChange = onViewActionsChange;
		this.modelsLayerId = modelsLayerId;
		this.buildingHighlight = buildingHighlight;
		this.occludedLayer = new TileIndexOccludedLayer();
		this.drapedLayers = DRAPED_LAYERS.map( layer => ( { ...layer, paint: { ...layer.paint } } ) );
		this.showTileIndex = false;
		this.tileIndexData = EMPTY_TILE_INDEX;
		this.tileIndexQueryRect = null;
		this.tileIndexRequestId = 0;
		this.selectedTileId = null;
		this.selectedTile = null;
		this.selectedTileLookup = null;
		this.hoveredTileId = null;
		this.tileZoomOutTarget = null;
		this.canFocusTile = false;
		this.terrainDataPending = false;
		this.styleReady = map.isStyleLoaded();
		this.onStyleLoading = () => this.styleReady = false;
		this.onStyleLoad = () => {

			this.styleReady = true;
			this.updateTileIndexOverlay();

		};
		this.onMoveEnd = () => {

			this.terrainDataPending = false;
			this.loadTileIndex();
			if ( this.showTileIndex ) this.occludedLayer.markDirty();

		};
		this.onClick = event => this.pickTileAt( event );
		this.clearHover = () => this.setHoveredTile( null );
		this.onMouseMove = event => {

			if ( ! event.originalEvent?.buttons ) this.setHoveredTile( this.findTileAt( event )?.properties.tile_id ?? null );

		};
		this.onTerrainChange = () => {

			this.terrainDataPending = false;
			if ( this.showTileIndex ) this.occludedLayer.markDirty();
			this.updateViewActions();

		};
		this.onSourceData = event => {

			if ( this.showTileIndex && event.sourceDataType !== 'metadata' &&
				event.sourceId === this.map.getTerrain()?.source ) this.terrainDataPending = true;

		};
		this.onIdle = () => {

			if ( ! this.terrainDataPending ) return;
			this.terrainDataPending = false;
			this.occludedLayer.markDirty();
			this.updateViewActions();

		};
		map.on( 'style.load', this.onStyleLoad );
		map.on( 'styledataloading', this.onStyleLoading );
		map.on( 'move', this.clearHover );
		map.on( 'moveend', this.onMoveEnd );
		map.on( 'click', this.onClick );
		map.on( 'mousemove', this.onMouseMove );
		map.on( 'mouseout', this.clearHover );
		map.on( 'terrain', this.onTerrainChange );
		map.on( 'sourcedata', this.onSourceData );
		map.on( 'idle', this.onIdle );

	}
	destroy() {

		this.map.off( 'style.load', this.onStyleLoad );
		this.map.off( 'styledataloading', this.onStyleLoading );
		this.map.off( 'move', this.clearHover );
		this.map.off( 'moveend', this.onMoveEnd );
		this.map.off( 'click', this.onClick );
		this.map.off( 'mousemove', this.onMouseMove );
		this.map.off( 'mouseout', this.clearHover );
		this.map.off( 'terrain', this.onTerrainChange );
		this.map.off( 'sourcedata', this.onSourceData );
		this.map.off( 'idle', this.onIdle );
		this.setTileIndexVisibility( false );

	}
	setColors( { boundaryColor, highlightColor, occludedOpacity } ) {

		this.occludedLayer.setColors( { boundaryColor, highlightColor, occludedOpacity } );
		this.buildingHighlight?.setColor( highlightColor );
		for ( const layer of this.drapedLayers ) {

			const property = layer.type + '-color';
			const color = layer.id === TILE_INDEX_LAYER_ID ? boundaryColor :
				layer.id === TILE_INDEX_SELECTED_FILL_LAYER_ID ? fillColorFor( highlightColor ) :
					highlightColor;
			layer.paint[ property ] = color;
			if ( this.styleReady && this.map.getLayer( layer.id ) ) this.map.setPaintProperty( layer.id, property, color );

		}
		// Paint edits alone do not invalidate cached terrain textures in MapLibre.
		const feature = this.tileIndexData.features[ 0 ];
		if ( this.styleReady && feature && this.map.getTerrain() && this.map.getLayer( TILE_INDEX_LAYER_ID ) ) {

			this.map.setFeatureState( { source: TILE_INDEX_SOURCE_ID, id: feature.properties.tile_id }, { boundaryColor, highlightColor } );

		}

	}
	setTileState( prevId, nextId, key ) {

		if ( ! this.map.getSource( TILE_INDEX_SOURCE_ID ) ) return;
		// Feature state invalidates MapLibre's cached terrain textures.
		if ( prevId !== null ) this.map.removeFeatureState( { source: TILE_INDEX_SOURCE_ID, id: prevId }, key );
		if ( nextId !== null ) this.map.setFeatureState( { source: TILE_INDEX_SOURCE_ID, id: nextId }, { [ key ]: true } );

	}
	setHoveredTile( tileId ) {

		if ( this.hoveredTileId === tileId ) return;
		this.setTileState( this.hoveredTileId, tileId, 'hovered' );
		this.hoveredTileId = tileId;
		this.map.getCanvasContainer().classList.toggle( 'is-hovering-tile', tileId !== null );

	}
	setSelectedTile( tileId ) {

		if ( this.selectedTileId === tileId ) return;
		this.setTileState( this.selectedTileId, tileId, 'selected' );
		this.selectedTileId = tileId;
		this.selectedTile = null;
		this.selectedTileLookup?.abort();
		this.occludedLayer.setData( this.tileIndexData.features, tileId );
		this.updateSelectedTile();

	}
	updateSelectedTile() {

		if ( this.selectedTileId ) {

			this.selectedTile = this.tileIndexData.features.find( feature =>
				feature.properties.tile_id === this.selectedTileId ) ?? this.selectedTile;

		}
		this.buildingHighlight?.setPolygon( this.selectedTile?.geometry.coordinates );
		this.updateViewActions();

	}
	setTileIndexVisibility( visible, url = this.tileIndexUrl ) {

		this.showTileIndex = Boolean( visible && url );
		if ( ! this.showTileIndex || url !== this.tileIndexUrl ) {

			this.terrainDataPending = false;
			this.setHoveredTile( null );
			this.clearTileSelection();
			this.tileIndexRequestId ++;
			this.tileIndexQueryRect = null;
			this.tileIndexData = EMPTY_TILE_INDEX;
			this.updateViewActions();

		}
		this.tileIndexUrl = url;
		this.updateTileIndexOverlay();

	}
	updateViewActions() {

		let target = null;
		let canFocusTile = false;
		const { clientWidth: width, clientHeight: height } = this.map.getContainer();
		if ( this.showTileIndex && width && height ) {

			const tile = this.findTileAt( { point: { x: width / 2, y: height / 2 } } );
			if ( tile ) target = findZoomForWholeTile( tile, {
				width,
				height,
				center: this.map.getCenter(),
				zoom: this.map.getZoom(),
				minZoom: this.map.getMinZoom(),
				bearing: this.map.getBearing(),
				pitch: this.map.getPitch(),
				fov: this.map.getVerticalFieldOfView()
			} );
			if ( this.selectedTileId ) {

				canFocusTile = this.selectedTile ? this.selectedTile.geometry.coordinates[ 0 ].some( coordinate => {

					const { x, y } = this.map.project( coordinate );
					return x < 0 || x > width || y < 0 || y > height;

				} ) : this.tileIndexQueryRect !== null;

			}

		}
		const canZoomOut = target !== null;
		const changed = canZoomOut !== ( this.tileZoomOutTarget !== null ) || canFocusTile !== this.canFocusTile;
		this.tileZoomOutTarget = target;
		this.canFocusTile = canFocusTile;
		if ( changed ) this.onViewActionsChange( { canZoomOut, canFocusTile } );

	}
	zoomOutToWholeTile() {

		this.updateViewActions();
		if ( this.tileZoomOutTarget === null ) return;
		const prefersReducedMotion = window.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches;
		// Vimoc constructs MapLibre with reduceMotion: true; mark this transition essential unless the OS requests reduced motion.
		this.map.easeTo( { zoom: this.tileZoomOutTarget, duration: 600, essential: ! prefersReducedMotion } );

	}
	async focusSelectedTile( dialogHeight ) {

		if ( ! this.showTileIndex || ! this.selectedTileId ) return;
		if ( ! this.selectedTile ) {

			const tileId = this.selectedTileId;
			this.selectedTileLookup?.abort();
			const lookup = new AbortController();
			this.selectedTileLookup = lookup;
			try {

				const response = await fetch( this.tileIndexUrl, { signal: lookup.signal } );
				if ( ! response.ok ) throw new Error( 'Tile index request failed.' );
				for await ( const feature of await readTileIndex( response.body ) ) {

					if ( lookup.signal.aborted ) return;
					if ( feature.properties.tile_id !== tileId ) continue;
					projectTilePolygons( [ feature ] );
					this.selectedTile = feature;
					break;

				}
				if ( lookup.signal.aborted || ! this.selectedTile ) return;

			} catch ( error ) {

				if ( ! lookup.signal.aborted ) console.warn( 'Failed to locate the selected tile.', error );
				return;

			} finally {

				lookup.abort();
				if ( this.selectedTileLookup === lookup ) this.selectedTileLookup = null;

			}

		}
		const bounds = new LngLatBounds();
		for ( const coordinate of this.selectedTile.geometry.coordinates[ 0 ] ) bounds.extend( coordinate );
		const prefersReducedMotion = window.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches;
		this.map.fitBounds( bounds, {
			padding: { top: 24, right: 24, bottom: dialogHeight + 24, left: 24 },
			bearing: this.map.getBearing(),
			pitch: 0,
			linear: true,
			duration: 600,
			essential: ! prefersReducedMotion
		} );

	}
	updateTileIndexOverlay() {

		if ( ! this.styleReady ) return;
		if ( ! this.showTileIndex ) {

			for ( const id of [
				TILE_INDEX_OCCLUDED_LAYER_ID,
				...this.drapedLayers.map( layer => layer.id )
			] ) {

				if ( this.map.getLayer( id ) ) this.map.removeLayer( id );

			}
			if ( this.map.getSource( TILE_INDEX_SOURCE_ID ) ) this.map.removeSource( TILE_INDEX_SOURCE_ID );
			this.occludedLayer.setData( this.tileIndexData.features, this.selectedTileId );
			return;

		}
		const source = this.map.getSource( TILE_INDEX_SOURCE_ID );
		if ( source ) {

			source.setData( this.tileIndexData );

		} else {

			this.map.addSource( TILE_INDEX_SOURCE_ID, {
				type: 'geojson',
				data: this.tileIndexData,
				promoteId: 'tile_id',
				tolerance: 0
			} );
			if ( this.selectedTileId !== null ) {

				this.map.setFeatureState( { source: TILE_INDEX_SOURCE_ID, id: this.selectedTileId }, { selected: true } );

			}

		}
		const order = this.map.getLayersOrder();
		const modelsIndex = order.indexOf( this.modelsLayerId );
		const afterModelsId = order[ modelsIndex + 1 ];
		if ( modelsIndex !== - 1 && afterModelsId !== TILE_INDEX_OCCLUDED_LAYER_ID ) {

			if ( this.map.getLayer( TILE_INDEX_OCCLUDED_LAYER_ID ) ) this.map.moveLayer( TILE_INDEX_OCCLUDED_LAYER_ID, afterModelsId );
			else this.map.addLayer( this.occludedLayer, afterModelsId );

		}

		const beforeId = firstSymbolOrModel( this.map, this.modelsLayerId );
		for ( const layer of this.drapedLayers ) {

			if ( this.map.getLayer( layer.id ) ) this.map.moveLayer( layer.id, beforeId );
			else this.map.addLayer( { ...layer, source: TILE_INDEX_SOURCE_ID }, beforeId );

		}
		this.occludedLayer.setData( this.tileIndexData.features, this.selectedTileId );
		this.loadTileIndex();

	}
	async loadTileIndex() {

		const source = this.map.getSource( TILE_INDEX_SOURCE_ID );
		if ( ! this.showTileIndex || ! source ) return;
		const requestId = ++ this.tileIndexRequestId;
		try {

			this.updateViewActions();
			const bounds = this.map.getBounds();
			const corners = [
				[ bounds.getWest(), bounds.getSouth() ],
				[ bounds.getWest(), bounds.getNorth() ],
				[ bounds.getEast(), bounds.getSouth() ],
				[ bounds.getEast(), bounds.getNorth() ]
			].map( ( [ lng, lat ] ) => lngLatToRd( lng, lat ) );
			const xs = corners.map( point => point[ 0 ] );
			const ys = corners.map( point => point[ 1 ] );
			const viewport = {
				minX: Math.min( ...xs ), minY: Math.min( ...ys ),
				maxX: Math.max( ...xs ), maxY: Math.max( ...ys )
			};
			if ( Object.values( viewport ).some( value => ! Number.isFinite( value ) ) ) return;
			const cached = this.tileIndexQueryRect;
			if ( cached && viewport.minX >= cached.minX && viewport.minY >= cached.minY &&
				viewport.maxX <= cached.maxX && viewport.maxY <= cached.maxY ) return;
			const paddingX = Math.max( 250, ( viewport.maxX - viewport.minX ) / 2 );
			const paddingY = Math.max( 250, ( viewport.maxY - viewport.minY ) / 2 );
			const rect = {
				minX: viewport.minX - paddingX, minY: viewport.minY - paddingY,
				maxX: viewport.maxX + paddingX, maxY: viewport.maxY + paddingY
			};
			const features = [];
			const tileIndex = await readTileIndex( this.tileIndexUrl, rect );
			if ( requestId !== this.tileIndexRequestId ) return;
			for await ( const feature of tileIndex ) {

				if ( requestId !== this.tileIndexRequestId ) return;
				features.push( feature );

			}
			if ( requestId !== this.tileIndexRequestId || this.map.getSource( TILE_INDEX_SOURCE_ID ) !== source ) return;
			projectTilePolygons( features );
			this.tileIndexData = { type: 'FeatureCollection', features };
			this.tileIndexQueryRect = rect;
			source.setData( this.tileIndexData );
			this.occludedLayer.setData( features, this.selectedTileId );
			this.updateSelectedTile();

		} catch ( error ) {

			if ( requestId === this.tileIndexRequestId ) console.warn( 'Failed to load the FlatGeoBuf tile index.', error );

		}

	}
	clearTileSelection() {

		if ( this.selectedTileId === null ) return;
		this.setSelectedTile( null );
		this.onPicked( null );

	}
	findTileAt( { point, lngLat } ) {

		if ( ! this.showTileIndex || ! this.tileIndexData.features.length ) return null;
		lngLat ??= this.map.unproject( [ point.x, point.y ] );
		if ( ! lngLat ) return null;
		// Above-horizon rays can be clamped by unproject. Reject those by
		// checking that the resulting ground position projects back to the click.
		const projected = this.map.project( lngLat );
		if ( Math.hypot( projected.x - point.x, projected.y - point.y ) >= 2 ) return null;
		// Query the original polygons: rendered-feature queries can miss these
		// fills at steep camera pitches even though their data is loaded.
		return this.tileIndexData.features.find( candidate =>
			containsTilePoint( candidate.geometry.coordinates, [ lngLat.lng, lngLat.lat ] ) ) ?? null;

	}
	pickTileAt( event ) {

		if ( ! this.showTileIndex || ! this.tileIndexData.features.length ) return;
		const feature = this.findTileAt( event );
		if ( ! feature ) {

			this.clearTileSelection();
			return;

		}
		const attributes = feature.properties;
		this.setSelectedTile( attributes.tile_id );
		this.onPicked( {
			tileID: this.selectedTileId.replaceAll( '/', '-' ),
			attributes
		} );

	}

}
