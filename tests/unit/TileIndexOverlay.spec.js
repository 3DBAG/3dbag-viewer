import { TileIndexOverlay, containsTilePoint, findZoomForWholeTile } from '@/map/TileIndexOverlay';

let mockFeatures = [];
vi.mock( 'flatgeobuf', () => ( {
	geojson: { deserialize: async function* () {

		for ( const feature of mockFeatures ) yield await feature;

	} },
	generic: { GeometryType: { Polygon: 3 } }
} ) );
vi.mock( '@/utils/globeCoordinates', () => ( {
	lngLatToRd: ( lng, lat ) => [ lng, lat ],
	rdToLngLat: ( x, y ) => [ x, y ]
} ) );

function setup( ready = true, initialOrder = [], modelsLayerId = null ) {

	const sources = {};
	const order = [ ...initialOrder ];
	const layers = Object.fromEntries( order.map( id => [ id, { id } ] ) );
	const listeners = {};
	const insertLayer = ( id, beforeId ) => {

		const existing = order.indexOf( id );
		if ( existing !== - 1 ) order.splice( existing, 1 );
		const target = beforeId ? order.indexOf( beforeId ) : - 1;
		if ( target === - 1 ) order.push( id );
		else order.splice( target, 0, id );

	};
	const map = {
		on: ( name, callback ) => listeners[ name ] = callback,
		off: ( name, callback ) => { if ( listeners[ name ] === callback ) delete listeners[ name ]; },
		isStyleLoaded: () => ready,
		getLayersOrder: () => order,
		getSource: id => sources[ id ],
		addSource: ( id, source ) => sources[ id ] = { ...source, setData: vi.fn() },
		removeSource: id => delete sources[ id ],
		getLayer: id => layers[ id ],
		addLayer: ( layer, beforeId ) => {

			layers[ layer.id ] = layer;
			insertLayer( layer.id, beforeId );

		},
		removeLayer: id => {

			delete layers[ id ];
			const index = order.indexOf( id );
			if ( index !== - 1 ) order.splice( index, 1 );

		},
		moveLayer: ( id, beforeId ) => insertLayer( id, beforeId ),
		setPaintProperty: vi.fn(),
		setFeatureState: vi.fn(),
		removeFeatureState: vi.fn(),
		getTerrain: () => null,
		getContainer: () => ( { clientWidth: 1280, clientHeight: 820 } ),
		getCenter: () => ( { lng: 4.370, lat: 52.00625 } ),
		getZoom: () => 12,
		getMinZoom: () => 5,
		getBearing: () => 0,
		getPitch: () => 45,
		getVerticalFieldOfView: () => 37,
		easeTo: vi.fn( ( options, eventData ) => listeners.movestart?.( eventData ) ),
		project: vi.fn( () => ( { x: 20, y: 20 } ) ),
		getBounds: () => ( { getWest: () => 4, getEast: () => 5, getSouth: () => 51, getNorth: () => 52 } )
	};
	const picked = vi.fn();
	return {
		map, sources, layers, order, listeners, picked,
		overlay: new TileIndexOverlay( map, '/index.fgb', picked, modelsLayerId )
	};

}

beforeEach( () => { mockFeatures = [] } );

it( 'waits for style readiness, restores layers after style changes, and cleans up', () => {

	const { overlay, map, sources, layers, listeners } = setup( false );
	overlay.loadTileIndex = vi.fn();
	overlay.setTileIndexVisibility( true );
	expect( Object.keys( layers ) ).toHaveLength( 0 );
	listeners[ 'style.load' ]();
	expect( Object.keys( layers ) ).toHaveLength( 3 );
	for ( const id of Object.keys( layers ) ) map.removeLayer( id );
	for ( const id of Object.keys( sources ) ) delete sources[ id ];
	listeners[ 'style.load' ]();
	expect( Object.keys( layers ) ).toHaveLength( 3 );
	listeners.moveend();
	expect( overlay.loadTileIndex ).toHaveBeenCalledTimes( 3 );
	overlay.destroy();
	expect( Object.keys( listeners ) ).toHaveLength( 0 );
	expect( Object.keys( sources ) ).toHaveLength( 0 );
	expect( Object.keys( layers ) ).toHaveLength( 0 );

} );

it( 'keeps the grid with the draped basemap below road labels and the occluded lines above models', () => {

	const initial = [ 'basemap', 'road-labels', 'vimoc-tiles', 'place-labels' ];
	const { overlay, order, layers } = setup( true, initial, 'vimoc-tiles' );
	layers[ 'road-labels' ].type = 'symbol';
	overlay.loadTileIndex = vi.fn();
	overlay.setTileIndexVisibility( true );

	expect( order ).toEqual( [
		'basemap',
		'3dbag-tile-index-selected-fill',
		'3dbag-tile-index',
		'3dbag-tile-index-selected-line',
		'road-labels',
		'vimoc-tiles',
		'3dbag-tile-index-occluded',
		'place-labels'
	] );
	overlay.destroy();
	expect( order ).toEqual( initial );

} );

it( 'picks tiles from map clicks in tile mode and clears the highlight above the horizon', () => {

	const { overlay, map, listeners, picked, sources } = setup();
	overlay.loadTileIndex = vi.fn();
	overlay.buildingHighlight = { setPolygon: vi.fn() };
	overlay.tileIndexData = { features: [
		{ properties: { tile_id: '1/2/3' }, geometry: {
			type: 'Polygon', coordinates: [[[ 3, 50 ], [ 5, 50 ], [ 5, 52 ], [ 3, 52 ], [ 3, 50 ]]]
		} },
		{ properties: { tile_id: '1/2/4' }, geometry: {
			type: 'Polygon', coordinates: [[[ 5, 50 ], [ 7, 50 ], [ 7, 52 ], [ 5, 52 ], [ 5, 50 ]]]
		} }
	] };
	const source = '3dbag-tile-index-source';
	const event = { point: { x: 20, y: 20 }, lngLat: { lng: 4, lat: 51 } };
	listeners.click( event );
	expect( picked ).not.toHaveBeenCalled();
	overlay.setTileIndexVisibility( true );
	listeners.click( event );
	expect( picked ).toHaveBeenLastCalledWith( { tileID: '1-2-3', attributes: { tile_id: '1/2/3' } } );
	expect( overlay.buildingHighlight.setPolygon ).toHaveBeenLastCalledWith( overlay.tileIndexData.features[ 0 ].geometry.coordinates );
	expect( sources[ source ].promoteId ).toBe( 'tile_id' );
	expect( map.setFeatureState ).toHaveBeenLastCalledWith( { source, id: '1/2/3' }, { selected: true } );
	listeners.click( { ...event, lngLat: { lng: 6, lat: 51 } } );
	expect( map.removeFeatureState ).toHaveBeenLastCalledWith( { source, id: '1/2/3' }, 'selected' );
	expect( map.setFeatureState ).toHaveBeenLastCalledWith( { source, id: '1/2/4' }, { selected: true } );
	listeners.click( { ...event, point: { x: 20, y: 5 } } );
	expect( picked ).toHaveBeenLastCalledWith( null );
	expect( overlay.buildingHighlight.setPolygon ).toHaveBeenLastCalledWith( undefined );
	expect( map.removeFeatureState ).toHaveBeenLastCalledWith( { source, id: '1/2/4' }, 'selected' );

} );

it( 'updates the draped and occluded colors and retains them when the overlay is hidden', () => {

	const { overlay, map, layers } = setup();
	overlay.loadTileIndex = vi.fn();
	map.getTerrain = () => ( { source: 'dem' } );
	overlay.tileIndexData = { features: [ { properties: { tile_id: '1/2/3' } } ] };
	overlay.setTileIndexVisibility( true );
	const colors = { boundaryColor: '#0000ff', highlightColor: '#ff0000' };
	overlay.setColors( colors );
	expect( map.setPaintProperty.mock.calls ).toEqual( [
		[ '3dbag-tile-index-selected-fill', 'fill-color', colors.highlightColor ],
		[ '3dbag-tile-index', 'line-color', colors.boundaryColor ],
		[ '3dbag-tile-index-selected-line', 'line-color', colors.highlightColor ]
	] );
	expect( map.setFeatureState ).toHaveBeenCalledWith( { source: '3dbag-tile-index-source', id: '1/2/3' }, colors );
	expect( overlay.occludedLayer.regularColor.slice( 0, 3 ) ).toEqual( [ 0, 0, 1 ] );
	expect( overlay.occludedLayer.selectedColor.slice( 0, 3 ) ).toEqual( [ 1, 0, 0 ] );
	overlay.setTileIndexVisibility( false );
	overlay.setTileIndexVisibility( true );
	expect( layers[ '3dbag-tile-index' ].paint[ 'line-color' ] ).toBe( colors.boundaryColor );
	expect( layers[ '3dbag-tile-index-selected-fill' ].paint[ 'fill-color' ] ).toBe( colors.highlightColor );

} );

it( 'defers terrain sourcedata refreshes until the map is idle', () => {

	const { overlay, map, listeners } = setup();
	overlay.loadTileIndex = vi.fn();
	map.getTerrain = () => ( { source: 'dem' } );
	overlay.setTileIndexVisibility( true );
	const spy = vi.spyOn( overlay.occludedLayer, 'markDirty' );

	listeners.sourcedata( { sourceId: 'dem', sourceDataType: 'content' } );
	listeners.sourcedata( { sourceId: 'dem', sourceDataType: 'content' } );
	expect( spy ).not.toHaveBeenCalled();

	listeners.idle();
	expect( spy ).toHaveBeenCalledTimes( 1 );
	listeners.idle();
	expect( spy ).toHaveBeenCalledTimes( 1 );

} );

it( 'handles polygon holes and edges', () => {

	const outer = [[ 0, 0 ], [ 4, 0 ], [ 4, 4 ], [ 0, 4 ], [ 0, 0 ]];
	const hole = [[ 1, 1 ], [ 2, 1 ], [ 2, 2 ], [ 1, 2 ], [ 1, 1 ]];
	const rings = [ outer, hole ];
	expect( containsTilePoint( rings, [ 3, 3 ] ) ).toBe( true );
	expect( containsTilePoint( rings, [ 1.5, 1.5 ] ) ).toBe( false );
	expect( containsTilePoint( rings, [ 0, 2 ] ) ).toBe( true );
	expect( containsTilePoint( rings, [ 5, 5 ] ) ).toBe( false );

} );

it( 'splits shared edges at smaller tile corners and caches the loaded polygons', async () => {

	const { overlay, map } = setup();
	mockFeatures = [
		{ type: 'Feature', properties: { tile_id: 'big' }, geometry: {
			type: 'Polygon', coordinates: [[[ 4, 51 ], [ 6, 51 ], [ 6, 53 ], [ 4, 53 ], [ 4, 51 ]]]
		} },
		{ type: 'Feature', properties: { tile_id: 'small' }, geometry: {
			type: 'Polygon', coordinates: [[[ 6, 51.5 ], [ 7, 51.5 ], [ 7, 52.5 ], [ 6, 52.5 ], [ 6, 51.5 ]]]
		} }
	];
	overlay.showTileIndex = true;
	map.addSource( '3dbag-tile-index-source', {} );
	await overlay.loadTileIndex();
	expect( overlay.tileIndexData.features[ 0 ].geometry.coordinates[ 0 ] ).toEqual(
		[[ 4, 51 ], [ 6, 51 ], [ 6, 51.5 ], [ 6, 52.5 ], [ 6, 53 ], [ 4, 53 ], [ 4, 51 ]]
	);
	mockFeatures = [];
	await overlay.loadTileIndex();
	expect( overlay.tileIndexData.features ).toHaveLength( 2 );
	expect( overlay.tileIndexQueryRect ).not.toBeNull();

} );

it( 'ignores results still arriving after tile mode is disabled', async () => {

	const { overlay, map } = setup();
	let resolve;
	mockFeatures = [ new Promise( done => { resolve = done } ) ];
	overlay.showTileIndex = true;
	map.addSource( '3dbag-tile-index-source', {} );
	const loading = overlay.loadTileIndex();
	// Let the lazy imports and iterator start before changing modes.
	await new Promise( done => setTimeout( done, 0 ) );
	overlay.setTileIndexVisibility( false );
	resolve( { geometry: { type: 'Polygon', coordinates: [] } } );
	await loading;
	expect( overlay.tileIndexData.features ).toHaveLength( 0 );
	expect( overlay.tileIndexQueryRect ).toBeNull();

} );

it( 'computes a zoom-out level when no entire tile fits in the viewport and skips zooming when one fits', () => {

	const tile = {
		type: 'Feature',
		properties: { tile_id: '10/284/560' },
		geometry: {
			type: 'Polygon',
			coordinates: [[[ 4.368, 52.005 ], [ 4.372, 52.005 ], [ 4.372, 52.0075 ], [ 4.368, 52.0075 ], [ 4.368, 52.005 ]]]
		}
	};
	const baseView = {
		width: 1280,
		height: 820,
		center: { lng: 4.370, lat: 52.00625 },
		minZoom: 5,
		bearing: 35,
		pitch: 45,
		fov: 37
	};

	const zoomedInTarget = findZoomForWholeTile( [ tile ], { ...baseView, zoom: 18 } );
	expect( zoomedInTarget ).not.toBeNull();
	expect( zoomedInTarget ).toBeLessThan( 18 );
	expect( zoomedInTarget ).toBeGreaterThan( 13 );
	expect( findZoomForWholeTile( [ tile ], { ...baseView, zoom: zoomedInTarget } ) ).toBeNull();

	expect( findZoomForWholeTile( [ tile ], { ...baseView, zoom: 12 } ) ).toBeNull();

} );

it( 'zooms out once on entering tile download mode and restores the camera only if it did not move', async () => {

	const { overlay, map, listeners } = setup();
	const originalCenter = { lng: 4.370, lat: 52.00625 };
	map.getCenter = () => originalCenter;
	map.getZoom = () => 18;
	map.getBearing = () => 25;

	mockFeatures = [
		{
			type: 'Feature',
			properties: { tile_id: '10/284/560' },
			geometry: {
				type: 'Polygon',
				coordinates: [[[ 4.368, 52.005 ], [ 4.372, 52.005 ], [ 4.372, 52.0075 ], [ 4.368, 52.0075 ], [ 4.368, 52.005 ]]]
			}
		}
	];

	overlay.setTileIndexVisibility( true, 'https://example.test/tiles.fgb', { ensureWholeTileVisible: true } );
	await new Promise( done => setTimeout( done, 20 ) );
	expect( map.easeTo ).toHaveBeenCalledTimes( 1 );
	expect( map.easeTo.mock.calls[ 0 ][ 0 ].zoom ).toBeLessThan( 18 );
	expect( map.easeTo.mock.calls[ 0 ][ 0 ].duration ).toBe( 0 );

	map.easeTo.mockClear();
	overlay.tileIndexQueryRect = null;
	await overlay.loadTileIndex();
	expect( map.easeTo ).not.toHaveBeenCalled();

	overlay.restorePreZoomCamera();
	expect( map.easeTo ).toHaveBeenCalledWith(
		{ center: originalCenter, zoom: 18, bearing: 25, pitch: 45, duration: 0 },
		{ source: 'tile-index-auto-zoom' }
	);

	overlay.setTileIndexVisibility( false );
	map.easeTo.mockClear();
	overlay.animateTileZoom = true;
	overlay.setTileIndexVisibility( true, 'https://example.test/tiles.fgb', { ensureWholeTileVisible: true } );
	await new Promise( done => setTimeout( done, 20 ) );
	expect( map.easeTo ).toHaveBeenCalledTimes( 1 );
	expect( map.easeTo.mock.calls[ 0 ][ 0 ] ).toMatchObject( { duration: 600, essential: true } );

	listeners.movestart?.( {} );
	map.easeTo.mockClear();
	overlay.restorePreZoomCamera();
	expect( map.easeTo ).not.toHaveBeenCalled();

} );
