import { TileIndexOverlay, containsTilePoint } from '@/map/TileIndexOverlay';

let mockFeatures = [];
jest.mock( 'flatgeobuf', () => ( {
	geojson: { deserialize: async function* () {

		for ( const feature of mockFeatures ) yield await feature;

	} },
	generic: { GeometryType: { Polygon: 3 } }
} ) );
jest.mock( 'proj4', () => ( { __esModule: true, default: ( from, to, point ) => point } ) );

function setup( ready = true ) {

	const sources = {};
	const layers = {};
	const listeners = {};
	const canvas = { getBoundingClientRect: () => ( { left: 10, top: 20 } ) };
	const map = {
		on: ( name, callback ) => listeners[ name ] = callback,
		off: ( name, callback ) => { if ( listeners[ name ] === callback ) delete listeners[ name ]; },
		isStyleLoaded: () => ready,
		getStyle: () => ( {} ),
		getSource: id => sources[ id ],
		addSource: ( id, source ) => sources[ id ] = { ...source, setData: jest.fn() },
		removeSource: id => delete sources[ id ],
		getLayer: id => layers[ id ],
		addLayer: layer => layers[ layer.id ] = layer,
		removeLayer: id => delete layers[ id ],
		moveLayer: jest.fn(),
		setFilter: jest.fn(),
		getZoom: () => 12,
		getCanvas: () => canvas,
		unproject: jest.fn( () => ( { lng: 4, lat: 51 } ) ),
		project: jest.fn( () => ( { x: 20, y: 20 } ) ),
		getBounds: () => ( { getWest: () => 4, getEast: () => 5, getSouth: () => 51, getNorth: () => 52 } ),
		queryRenderedFeatures: jest.fn( () => [] )
	};
	const picked = jest.fn();
	return { map, sources, layers, listeners, picked, overlay: new TileIndexOverlay( map, '/index.fgb', picked ) };

}

beforeEach( () => { mockFeatures = [] } );

it( 'waits for style readiness, restores layers after style changes, and cleans up', () => {

	const { overlay, sources, layers, listeners } = setup( false );
	overlay.loadTileIndex = jest.fn();
	overlay.setTileIndexVisibility( true );
	expect( Object.keys( layers ) ).toHaveLength( 0 );
	listeners[ 'style.load' ]();
	expect( Object.keys( layers ) ).toHaveLength( 4 );
	for ( const id of Object.keys( layers ) ) delete layers[ id ];
	for ( const id of Object.keys( sources ) ) delete sources[ id ];
	listeners[ 'style.load' ]();
	expect( Object.keys( layers ) ).toHaveLength( 4 );
	listeners.moveend();
	expect( overlay.loadTileIndex ).toHaveBeenCalledTimes( 3 );
	overlay.destroy();
	expect( Object.keys( listeners ) ).toHaveLength( 0 );
	expect( Object.keys( sources ) ).toHaveLength( 0 );
	expect( Object.keys( layers ) ).toHaveLength( 0 );

} );

it( 'picks tiles only in tile mode and clears the highlight on a miss', () => {

	const { overlay, map, picked } = setup();
	overlay.loadTileIndex = jest.fn();
	overlay.tileIndexData = { features: [ { properties: { tile_id: '1/2/3' }, geometry: {
		type: 'Polygon', coordinates: [[[ 3, 50 ], [ 5, 50 ], [ 5, 52 ], [ 3, 52 ], [ 3, 50 ]]]
	} } ] };
	expect( overlay.pickTileAt( 30, 40 ) ).toBe( false );
	overlay.setTileIndexVisibility( true );
	expect( overlay.pickTileAt( 30, 40 ) ).toBe( true );
	expect( map.unproject ).toHaveBeenCalledWith( [ 20, 20 ] );
	expect( map.queryRenderedFeatures ).not.toHaveBeenCalled();
	expect( picked ).toHaveBeenLastCalledWith( { tileID: '1-2-3', attributes: { tile_id: '1/2/3' } } );
	map.unproject.mockReturnValue( { lng: 10, lat: 60 } );
	overlay.pickTileAt( 30, 40 );
	expect( picked ).toHaveBeenLastCalledWith( null );
	overlay.setTileIndexVisibility( false );
	expect( overlay.pickTileAt( 30, 40 ) ).toBe( false );

} );

it( 'handles polygon holes, edges and multipolygons', () => {

	const outer = [[ 0, 0 ], [ 4, 0 ], [ 4, 4 ], [ 0, 4 ], [ 0, 0 ]];
	const hole = [[ 1, 1 ], [ 2, 1 ], [ 2, 2 ], [ 1, 2 ], [ 1, 1 ]];
	const geometry = { type: 'MultiPolygon', coordinates: [[ outer, hole ]] };
	expect( containsTilePoint( geometry, [ 3, 3 ] ) ).toBe( true );
	expect( containsTilePoint( geometry, [ 1.5, 1.5 ] ) ).toBe( false );
	expect( containsTilePoint( geometry, [ 0, 2 ] ) ).toBe( true );
	expect( containsTilePoint( geometry, [ 5, 5 ] ) ).toBe( false );

} );

it( 'loads polygon features below zoom 11 and keeps them when zooming out', async () => {

	const { overlay, map } = setup();
	map.getZoom = () => 10;
	mockFeatures = [ { properties: { tile_id: '1/2/3' }, geometry: { type: 'Polygon', coordinates: [[[ 4, 51 ], [ 5, 52 ], [ 4, 51 ]]] } } ];
	overlay.showTileIndex = true;
	map.addSource( '3dbag-tile-index-source', {} );
	await overlay.loadTileIndex();
	expect( overlay.tileIndexData.features ).toEqual( mockFeatures.map( feature => ( { type: 'Feature', ...feature } ) ) );
	map.getZoom = () => 8;
	await overlay.loadTileIndex();
	expect( overlay.tileIndexData.features ).toHaveLength( 1 );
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
