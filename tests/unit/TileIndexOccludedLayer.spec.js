import {
	TileIndexOccludedLayer,
	buildOccludedLineGeometry,
	extractTileLineSegments
} from '@/map/TileIndexOccludedLayer';

const bounds = { getWest: () => 4, getEast: () => 8, getSouth: () => 52, getNorth: () => 54 };

function createMockGl() {

	return {
		VERTEX_SHADER: 0x8B31,
		FRAGMENT_SHADER: 0x8B30,
		COMPILE_STATUS: 0x8B81,
		LINK_STATUS: 0x8B82,
		ARRAY_BUFFER: 0x8892,
		STATIC_DRAW: 0x88E4,
		FLOAT: 0x1406,
		TRIANGLES: 0x0004,
		BLEND: 0x0BE2,
		ONE: 1,
		ONE_MINUS_SRC_ALPHA: 0x0303,
		DEPTH_TEST: 0x0B71,
		GREATER: 0x0204,
		CULL_FACE: 0x0B44,
		POLYGON_OFFSET_FILL: 0x8037,
		drawingBufferWidth: 800,
		drawingBufferHeight: 600,
		createShader: jest.fn( () => ( {} ) ),
		shaderSource: jest.fn(),
		compileShader: jest.fn(),
		getShaderParameter: jest.fn( () => true ),
		deleteShader: jest.fn(),
		createProgram: jest.fn( () => ( {} ) ),
		attachShader: jest.fn(),
		linkProgram: jest.fn(),
		getProgramParameter: jest.fn( () => true ),
		deleteProgram: jest.fn(),
		getAttribLocation: jest.fn( ( program, name ) => [ 'a_pos_a', 'a_pos_b', 'a_end', 'a_side' ].indexOf( name ) ),
		getUniformLocation: jest.fn( ( program, name ) => name ),
		createBuffer: jest.fn( () => ( {} ) ),
		deleteBuffer: jest.fn(),
		bindBuffer: jest.fn(),
		bufferData: jest.fn(),
		useProgram: jest.fn(),
		uniformMatrix4fv: jest.fn(),
		uniform2f: jest.fn(),
		uniform1f: jest.fn(),
		uniform4f: jest.fn(),
		enable: jest.fn(),
		disable: jest.fn(),
		blendFunc: jest.fn(),
		depthFunc: jest.fn(),
		depthMask: jest.fn(),
		polygonOffset: jest.fn(),
		enableVertexAttribArray: jest.fn(),
		disableVertexAttribArray: jest.fn(),
		vertexAttribPointer: jest.fn(),
		drawArrays: jest.fn()
	};

}

it( 'deduplicates shared borders and removes regular segments overlapping selected tile edges across quadtree levels', () => {

	const big = {
		properties: { tile_id: 'big' },
		geometry: { type: 'Polygon', coordinates: [[[ 4, 52 ], [ 6, 52 ], [ 6, 54 ], [ 4, 54 ], [ 4, 52 ]]] }
	};
	const small = {
		properties: { tile_id: 'small' },
		geometry: { type: 'Polygon', coordinates: [[[ 6, 52 ], [ 7, 52 ], [ 7, 53 ], [ 6, 53 ], [ 6, 52 ]]] }
	};

	const bigSelected = extractTileLineSegments( [ big, small ], 'big', bounds );
	expect( bigSelected.selected ).toHaveLength( 4 );
	expect( bigSelected.regular ).toHaveLength( 3 );

	const smallSelected = extractTileLineSegments( [ big, small ], 'small', bounds );
	expect( smallSelected.selected ).toHaveLength( 4 );
	expect( smallSelected.regular ).toHaveLength( 4 );
	expect( smallSelected.regular ).toContainEqual( [[ 6, 54 ], [ 6, 53 ]] );

} );

it( 'culls off-screen segments and subdivides the remaining segments on terrain', () => {

	const near = {
		properties: { tile_id: 'near' },
		geometry: { type: 'Polygon', coordinates: [[[ 4.35, 52.00 ], [ 4.355, 52.00 ], [ 4.355, 52.005 ], [ 4.35, 52.005 ], [ 4.35, 52.00 ]]] }
	};
	const far = {
		properties: { tile_id: 'far' },
		geometry: { type: 'Polygon', coordinates: [[[ 6.80, 53.20 ], [ 6.85, 53.20 ], [ 6.85, 53.25 ], [ 6.80, 53.25 ], [ 6.80, 53.20 ]]] }
	};

	const map = {
		getTerrain: () => ( { source: 'dem' } ),
		getZoom: () => 16,
		getBounds: () => ( { getWest: () => 4.34, getEast: () => 4.36, getSouth: () => 51.99, getNorth: () => 52.01 } ),
		queryTerrainElevation: () => 43
	};
	const highZoomTerrain = buildOccludedLineGeometry( [ near, far ], null, map );
	expect( highZoomTerrain ).toEqual( buildOccludedLineGeometry( [ near ], null, map ) );
	expect( highZoomTerrain.regularVertices.length ).toBeGreaterThan( 4 * 6 * 8 );
	expect( highZoomTerrain.regularVertices[ 2 ] ).toBeGreaterThan( 0 );

} );

it( 'renders only the occluded GREATER pass at building zoom with selected lines on top and cleans up', () => {

	const gl = createMockGl();
	let zoom = 10;
	const map = {
		getTerrain: () => null,
		getZoom: () => zoom,
		getBounds: () => bounds,
		getCanvas: () => ( { clientWidth: 400 } ),
		triggerRepaint: jest.fn()
	};
	const layer = new TileIndexOccludedLayer();
	layer.onAdd( map, gl );
	layer.setData( [
		{
			properties: { tile_id: '1/1/1' },
			geometry: { type: 'Polygon', coordinates: [[[ 4, 52 ], [ 5, 52 ], [ 5, 53 ], [ 4, 53 ], [ 4, 52 ]]] }
		},
		{
			properties: { tile_id: '1/2/1' },
			geometry: { type: 'Polygon', coordinates: [[[ 5, 52 ], [ 6, 52 ], [ 6, 53 ], [ 5, 53 ], [ 5, 52 ]]] }
		}
	], '1/1/1' );

	const identity = [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ];
	layer.render( gl, { defaultProjectionData: { mainMatrix: identity } } );
	expect( gl.drawArrays ).not.toHaveBeenCalled();

	zoom = 16;
	layer.render( gl, { defaultProjectionData: { mainMatrix: identity } } );
	expect( gl.polygonOffset ).toHaveBeenCalledWith( - 4, - 32 );
	expect( gl.disable ).toHaveBeenCalledWith( gl.POLYGON_OFFSET_FILL );
	expect( gl.depthFunc ).toHaveBeenCalledTimes( 1 );
	expect( gl.depthFunc ).toHaveBeenCalledWith( gl.GREATER );
	expect( gl.drawArrays ).toHaveBeenCalledTimes( 2 );
	expect( gl.drawArrays ).toHaveBeenNthCalledWith( 1, gl.TRIANGLES, 0, 3 * 6 );
	expect( gl.drawArrays ).toHaveBeenNthCalledWith( 2, gl.TRIANGLES, 0, 4 * 6 );

	layer.onRemove( map, gl );
	expect( gl.deleteBuffer ).toHaveBeenCalledTimes( 2 );
	expect( gl.deleteProgram ).toHaveBeenCalledTimes( 1 );

} );
