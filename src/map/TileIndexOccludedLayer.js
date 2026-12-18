export const TILE_INDEX_OCCLUDED_LAYER_ID = '3dbag-tile-index-occluded';
export const DEFAULT_TILE_INDEX_COLORS = { boundaryColor: '#5064a5', highlightColor: '#ffce00', occludedOpacity: 0.3 };

const EARTH_CIRCUMFERENCE = 2 * Math.PI * 6371008.8;
const BASE_TERRAIN_SUBDIVIDE_DEGREES = 0.0002;
const MAX_EDGE_SUBDIVISIONS = 64;
const BUILDINGS_MIN_ZOOM = 13;
const FLOATS_PER_VERTEX = 8;
const VERTICES_PER_SEGMENT = 6;
const QUAD_CORNERS = [[ 0, - 1 ], [ 0, 1 ], [ 1, 1 ], [ 0, - 1 ], [ 1, 1 ], [ 1, - 1 ]];

const REGULAR_LINE_WIDTH = 2;
const SELECTED_LINE_WIDTH = 5;

const VERTEX_SHADER_SOURCE = `
precision highp float;

attribute vec3 a_pos_a;
attribute vec3 a_pos_b;
attribute float a_end;
attribute float a_side;

uniform mat4 u_matrix;
uniform vec2 u_viewport;
uniform mediump float u_half_width;

varying mediump float v_edge;

void main() {
	vec4 clipA = u_matrix * vec4( a_pos_a, 1.0 );
	vec4 clipB = u_matrix * vec4( a_pos_b, 1.0 );

	float dA = clipA.z + clipA.w;
	float dB = clipB.z + clipB.w;
	if ( dA < 0.0 && dB < 0.0 ) {
		gl_Position = vec4( 0.0, 0.0, 0.0, 1.0 );
		v_edge = 0.0;
		return;
	}
	if ( dA < 0.0 ) clipA = mix( clipA, clipB, dA / ( dA - dB ) );
	else if ( dB < 0.0 ) clipB = mix( clipB, clipA, dB / ( dB - dA ) );

	vec2 dirPx = ( clipB.xy / clipB.w - clipA.xy / clipA.w ) * 0.5 * u_viewport;
	float len = length( dirPx );
	vec2 normalPx = len > 1e-4 ? vec2( -dirPx.y, dirPx.x ) / len : vec2( 0.0 );

	float featherHalfWidth = u_half_width + 0.5;
	vec4 clip = mix( clipA, clipB, a_end );
	vec2 offsetNdc = normalPx * ( a_side * featherHalfWidth ) * 2.0 / u_viewport;
	gl_Position = vec4( clip.xy + offsetNdc * clip.w, clip.z, clip.w );
	v_edge = a_side * featherHalfWidth;
}
`;

const FRAGMENT_SHADER_SOURCE = `
precision mediump float;

uniform vec4 u_color;
uniform mediump float u_half_width;

varying mediump float v_edge;

void main() {
	float coverage = 1.0 - smoothstep( max( u_half_width - 0.5, 0.0 ), u_half_width + 0.5, abs( v_edge ) );
	float a = u_color.a * coverage;
	if ( a <= 0.001 ) discard;
	gl_FragColor = vec4( u_color.rgb * a, a );
}
`;

export function lngLatToMercator( [ lng, lat ], altitude ) {

	return {
		x: ( 180 + lng ) / 360,
		y: ( 180 - 180 / Math.PI * Math.log( Math.tan( Math.PI / 4 + lat * Math.PI / 360 ) ) ) / 360,
		z: altitude / ( EARTH_CIRCUMFERENCE * Math.cos( lat * Math.PI / 180 ) )
	};

}

function segmentKey( a, b ) {

	const ax = Math.round( a[ 0 ] * 1e7 );
	const ay = Math.round( a[ 1 ] * 1e7 );
	const bx = Math.round( b[ 0 ] * 1e7 );
	const by = Math.round( b[ 1 ] * 1e7 );
	return ax < bx || ( ax === bx && ay < by ) ?
		`${ ax },${ ay }|${ bx },${ by }` : `${ bx },${ by }|${ ax },${ ay }`;

}

function subtractSegment( [ a, b ], [ s0, s1 ] ) {

	const dx = s1[ 0 ] - s0[ 0 ];
	const dy = s1[ 1 ] - s0[ 1 ];
	const lenSq = dx * dx + dy * dy;
	if ( lenSq < 1e-18 ) return [[ a, b ]];
	const tolSq = 1e-14 * lenSq;
	const crossA = ( a[ 0 ] - s0[ 0 ] ) * dy - ( a[ 1 ] - s0[ 1 ] ) * dx;
	const crossB = ( b[ 0 ] - s0[ 0 ] ) * dy - ( b[ 1 ] - s0[ 1 ] ) * dx;
	if ( crossA * crossA > tolSq || crossB * crossB > tolSq ) return [[ a, b ]];
	const tA = ( ( a[ 0 ] - s0[ 0 ] ) * dx + ( a[ 1 ] - s0[ 1 ] ) * dy ) / lenSq;
	const tB = ( ( b[ 0 ] - s0[ 0 ] ) * dx + ( b[ 1 ] - s0[ 1 ] ) * dy ) / lenSq;
	const lo = Math.min( tA, tB );
	const hi = Math.max( tA, tB );
	if ( hi <= 1e-6 || lo >= 1 - 1e-6 ) return [[ a, b ]];
	const remainder = [];
	if ( lo < - 1e-6 ) remainder.push( [[ s0[ 0 ] + dx * lo, s0[ 1 ] + dy * lo ], s0 ] );
	if ( hi > 1 + 1e-6 ) remainder.push( [ s1, [ s0[ 0 ] + dx * hi, s0[ 1 ] + dy * hi ]] );
	return remainder;

}

export function extractTileLineSegments( features, selectedTileId, bounds ) {

	const west = bounds.getWest();
	const east = bounds.getEast();
	const south = bounds.getSouth();
	const north = bounds.getNorth();
	const padX = ( east - west ) * 0.25;
	const padY = ( north - south ) * 0.25;
	const selectedEdges = new Map();
	const regularEdges = new Map();

	for ( const feature of features ) {

		const edges = feature.properties.tile_id === selectedTileId ? selectedEdges : regularEdges;
		for ( const ring of feature.geometry.coordinates ) {

			for ( let i = 1; i < ring.length; i ++ ) {

				const a = ring[ i - 1 ];
				const b = ring[ i ];
				if ( Math.max( a[ 0 ], b[ 0 ] ) < west - padX || Math.min( a[ 0 ], b[ 0 ] ) > east + padX ||
					Math.max( a[ 1 ], b[ 1 ] ) < south - padY || Math.min( a[ 1 ], b[ 1 ] ) > north + padY ) continue;
				const key = segmentKey( a, b );
				if ( ! edges.has( key ) ) edges.set( key, [ a, b ] );

			}

		}

	}

	const selected = [ ...selectedEdges.values() ];
	const regular = [];
	for ( const [ key, segment ] of regularEdges ) {

		if ( selectedEdges.has( key ) ) continue;
		let pieces = [ segment ];
		for ( const edge of selected ) {

			pieces = pieces.flatMap( piece => subtractSegment( piece, edge ) );
			if ( ! pieces.length ) break;

		}
		regular.push( ...pieces );

	}

	return { regular, selected };

}

function expandSegments( segments, sampleElevation, stepDegrees ) {

	const subdivided = [];
	for ( const [ a, b ] of segments ) {

		const steps = stepDegrees > 0 ?
			Math.min( MAX_EDGE_SUBDIVISIONS, Math.max( 1, Math.ceil( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) / stepDegrees ) ) ) : 1;
		let prevElev = sampleElevation( a, 0 );
		let prev = lngLatToMercator( a, prevElev );
		for ( let step = 1; step <= steps; step ++ ) {

			const t = step / steps;
			const point = step === steps ? b : [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ];
			const nextElev = sampleElevation( point, prevElev );
			const next = lngLatToMercator( point, nextElev );
			subdivided.push( [ prev, next ] );
			prev = next;
			prevElev = nextElev;

		}

	}
	return subdivided;

}

export function buildOccludedLineGeometry( features, selectedTileId, map ) {

	const { regular, selected } = extractTileLineSegments( features, selectedTileId, map.getBounds() );
	if ( ! regular.length && ! selected.length ) {

		return { origin: [ 0, 0, 0 ], regularVertices: new Float32Array( 0 ), selectedVertices: new Float32Array( 0 ) };

	}

	const hasTerrain = Boolean( map.getTerrain() );
	// Visible lines are draped by MapLibre. Only the behind-building pass
	// samples heights so it can compare line depth with the main framebuffer.
	const stepDegrees = hasTerrain ? BASE_TERRAIN_SUBDIVIDE_DEGREES * Math.pow( 2, Math.max( 0, 15 - map.getZoom() ) ) : 0;
	const sampleElevation = hasTerrain ? ( point, fallback ) => {

		const elevation = map.queryTerrainElevation( point );
		return Number.isFinite( elevation ) ? elevation : fallback;

	} : () => 0;

	const regularExpanded = expandSegments( regular, sampleElevation, stepDegrees );
	const selectedExpanded = expandSegments( selected, sampleElevation, stepDegrees );
	const { x, y } = ( regularExpanded[ 0 ] || selectedExpanded[ 0 ] )[ 0 ];
	const origin = [ x, y, 0 ];

	const pack = expanded => {

		const data = new Float32Array( expanded.length * VERTICES_PER_SEGMENT * FLOATS_PER_VERTEX );
		let offset = 0;
		for ( const [ a, b ] of expanded ) {

			const ax = a.x - x;
			const ay = a.y - y;
			const bx = b.x - x;
			const by = b.y - y;
			for ( const [ end, side ] of QUAD_CORNERS ) {

				data[ offset ++ ] = ax;
				data[ offset ++ ] = ay;
				data[ offset ++ ] = a.z;
				data[ offset ++ ] = bx;
				data[ offset ++ ] = by;
				data[ offset ++ ] = b.z;
				data[ offset ++ ] = end;
				data[ offset ++ ] = side;

			}

		}
		return data;

	};

	return {
		origin,
		regularVertices: pack( regularExpanded ),
		selectedVertices: pack( selectedExpanded )
	};

}

function compileShader( gl, type, source ) {

	const shader = gl.createShader( type );
	gl.shaderSource( shader, source );
	gl.compileShader( shader );
	if ( ! gl.getShaderParameter( shader, gl.COMPILE_STATUS ) ) {

		const info = gl.getShaderInfoLog( shader );
		gl.deleteShader( shader );
		throw new Error( `TileIndexOccludedLayer shader error: ${ info }` );

	}
	return shader;

}

function translateMatrix64( mainMatrix, [ ox, oy, oz ] ) {

	const out = new Float32Array( 16 );
	for ( let i = 0; i < 12; i ++ ) out[ i ] = mainMatrix[ i ];
	for ( let row = 0; row < 4; row ++ ) {

		out[ 12 + row ] =
			mainMatrix[ row ] * ox +
			mainMatrix[ 4 + row ] * oy +
			mainMatrix[ 8 + row ] * oz +
			mainMatrix[ 12 + row ];

	}
	return out;

}

function occludedColor( hex, opacity ) {

	const rgb = Number.parseInt( hex.slice( 1 ), 16 );
	return [ ( rgb >> 16 ) / 255, ( ( rgb >> 8 ) & 255 ) / 255, ( rgb & 255 ) / 255, opacity ];

}

export class TileIndexOccludedLayer {

	constructor() {

		this.id = TILE_INDEX_OCCLUDED_LAYER_ID;
		this.type = 'custom';
		this.renderingMode = '3d';
		this.map = null;
		this.program = null;
		this.locations = null;
		this.regularBuffer = null;
		this.selectedBuffer = null;
		this.regularVertexCount = 0;
		this.selectedVertexCount = 0;
		this.origin = [ 0, 0, 0 ];
		this.features = [];
		this.selectedTileId = null;
		this.dirty = true;
		this.setColors( DEFAULT_TILE_INDEX_COLORS );

	}
	setColors( { boundaryColor, highlightColor, occludedOpacity = DEFAULT_TILE_INDEX_COLORS.occludedOpacity } ) {

		this.regularColor = occludedColor( boundaryColor, occludedOpacity );
		this.selectedColor = occludedColor( highlightColor, occludedOpacity );
		if ( this.map ) this.map.triggerRepaint();

	}
	setData( features, selectedTileId ) {

		this.features = features;
		this.selectedTileId = selectedTileId;
		this.markDirty();

	}
	markDirty() {

		this.dirty = true;
		if ( this.map ) this.map.triggerRepaint();

	}
	onAdd( map, gl ) {

		this.map = map;
		const vertexShader = compileShader( gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE );
		const fragmentShader = compileShader( gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE );
		const program = gl.createProgram();
		gl.attachShader( program, vertexShader );
		gl.attachShader( program, fragmentShader );
		gl.linkProgram( program );
		gl.deleteShader( vertexShader );
		gl.deleteShader( fragmentShader );
		if ( ! gl.getProgramParameter( program, gl.LINK_STATUS ) ) {

			const info = gl.getProgramInfoLog( program );
			gl.deleteProgram( program );
			throw new Error( `TileIndexOccludedLayer link error: ${ info }` );

		}
		this.program = program;
		this.locations = {
			aPosA: gl.getAttribLocation( program, 'a_pos_a' ),
			aPosB: gl.getAttribLocation( program, 'a_pos_b' ),
			aEnd: gl.getAttribLocation( program, 'a_end' ),
			aSide: gl.getAttribLocation( program, 'a_side' ),
			uMatrix: gl.getUniformLocation( program, 'u_matrix' ),
			uViewport: gl.getUniformLocation( program, 'u_viewport' ),
			uHalfWidth: gl.getUniformLocation( program, 'u_half_width' ),
			uColor: gl.getUniformLocation( program, 'u_color' )
		};
		this.regularBuffer = gl.createBuffer();
		this.selectedBuffer = gl.createBuffer();
		this.dirty = true;

	}
	uploadGeometry( gl ) {

		const { origin, regularVertices, selectedVertices } = buildOccludedLineGeometry(
			this.features, this.selectedTileId, this.map
		);
		this.origin = origin;
		this.regularVertexCount = regularVertices.length / FLOATS_PER_VERTEX;
		this.selectedVertexCount = selectedVertices.length / FLOATS_PER_VERTEX;
		gl.bindBuffer( gl.ARRAY_BUFFER, this.regularBuffer );
		gl.bufferData( gl.ARRAY_BUFFER, regularVertices, gl.STATIC_DRAW );
		gl.bindBuffer( gl.ARRAY_BUFFER, this.selectedBuffer );
		gl.bufferData( gl.ARRAY_BUFFER, selectedVertices, gl.STATIC_DRAW );
		this.dirty = false;

	}
	drawBuffer( gl, buffer, vertexCount, color, lineWidthCss, pixelRatio ) {

		if ( ! vertexCount ) return;
		const { aPosA, aPosB, aEnd, aSide, uHalfWidth, uColor } = this.locations;
		const stride = FLOATS_PER_VERTEX * Float32Array.BYTES_PER_ELEMENT;
		gl.bindBuffer( gl.ARRAY_BUFFER, buffer );
		gl.enableVertexAttribArray( aPosA );
		gl.vertexAttribPointer( aPosA, 3, gl.FLOAT, false, stride, 0 );
		gl.enableVertexAttribArray( aPosB );
		gl.vertexAttribPointer( aPosB, 3, gl.FLOAT, false, stride, 3 * Float32Array.BYTES_PER_ELEMENT );
		gl.enableVertexAttribArray( aEnd );
		gl.vertexAttribPointer( aEnd, 1, gl.FLOAT, false, stride, 6 * Float32Array.BYTES_PER_ELEMENT );
		gl.enableVertexAttribArray( aSide );
		gl.vertexAttribPointer( aSide, 1, gl.FLOAT, false, stride, 7 * Float32Array.BYTES_PER_ELEMENT );
		gl.uniform1f( uHalfWidth, lineWidthCss * 0.5 * pixelRatio );
		gl.uniform4f( uColor, color[ 0 ], color[ 1 ], color[ 2 ], color[ 3 ] );
		gl.drawArrays( gl.TRIANGLES, 0, vertexCount );
		gl.disableVertexAttribArray( aPosA );
		gl.disableVertexAttribArray( aPosB );
		gl.disableVertexAttribArray( aEnd );
		gl.disableVertexAttribArray( aSide );

	}
	render( gl, args ) {

		if ( this.map.getZoom() < BUILDINGS_MIN_ZOOM ) return;
		if ( this.regularColor[ 3 ] <= 0 && this.selectedColor[ 3 ] <= 0 ) return;
		if ( this.dirty ) this.uploadGeometry( gl );
		if ( ! this.regularVertexCount && ! this.selectedVertexCount ) return;

		const width = gl.drawingBufferWidth;
		const height = gl.drawingBufferHeight;
		if ( ! width || ! height ) return;
		const cssWidth = this.map.getCanvas().clientWidth || width;
		const pixelRatio = width / cssWidth;

		gl.useProgram( this.program );
		gl.uniformMatrix4fv(
			this.locations.uMatrix,
			false,
			translateMatrix64( args.defaultProjectionData.mainMatrix, this.origin )
		);
		gl.uniform2f( this.locations.uViewport, width, height );

		gl.enable( gl.BLEND );
		gl.blendFunc( gl.ONE, gl.ONE_MINUS_SRC_ALPHA );
		gl.enable( gl.DEPTH_TEST );
		gl.depthFunc( gl.GREATER );
		gl.depthMask( false );
		gl.disable( gl.CULL_FACE );
		gl.enable( gl.POLYGON_OFFSET_FILL );
		gl.polygonOffset( - 4, - 32 );

		this.drawBuffer( gl, this.regularBuffer, this.regularVertexCount, this.regularColor, REGULAR_LINE_WIDTH, pixelRatio );
		this.drawBuffer( gl, this.selectedBuffer, this.selectedVertexCount, this.selectedColor, SELECTED_LINE_WIDTH, pixelRatio );

		gl.disable( gl.POLYGON_OFFSET_FILL );

	}
	onRemove( map, gl ) {

		gl.deleteBuffer( this.regularBuffer );
		gl.deleteBuffer( this.selectedBuffer );
		gl.deleteProgram( this.program );
		this.regularBuffer = null;
		this.selectedBuffer = null;
		this.program = null;
		this.locations = null;
		this.regularVertexCount = 0;
		this.selectedVertexCount = 0;
		this.map = null;

	}

}
