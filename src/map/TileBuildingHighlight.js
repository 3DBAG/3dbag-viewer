import { Color, DataTexture, FloatType, RGBAFormat, Vector3, Vector4 } from 'three';
import { DEFAULT_TILE_INDEX_COLORS, lngLatToMercator } from '@/map/TileIndexOccludedLayer';

const TILE_POSITION = /* glsl */ `
	#include <project_vertex>
	vec4 tileVertex = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		tileVertex = batchingMatrix * tileVertex;
	#endif
	#ifdef USE_INSTANCING
		tileVertex = instanceMatrix * tileVertex;
	#endif
	tileWorldXZ = ( modelMatrix * tileVertex ).xz;
`;

const TILE_MASK = /* glsl */ `
	varying vec2 tileWorldXZ;
	uniform int tileEdgeCount;
	uniform highp sampler2D tileEdges;
	uniform vec3 tileTransform;
	uniform vec4 tileBounds;
	uniform vec3 tileHighlightColor;

	bool insideSelectedTile() {
		if ( tileEdgeCount == 0 ) return false;
		vec2 point = tileTransform.xy + tileTransform.z * tileWorldXZ;
		if ( any( lessThan( point, tileBounds.xy ) ) || any( greaterThan( point, tileBounds.zw ) ) ) return false;

		// Even-odd fill, using edges from every ring so polygon holes stay clear.
		bool inside = false;
		for ( int i = 0; i < tileEdgeCount; i ++ ) {
			vec4 edge = texelFetch( tileEdges, ivec2( i, 0 ), 0 );
			if ( ( edge.y > point.y ) != ( edge.w > point.y ) ) {
				float crossing = edge.x + ( edge.z - edge.x ) * ( point.y - edge.y ) / ( edge.w - edge.y );
				if ( point.x < crossing ) inside = ! inside;
			}
		}
		return inside;
	}
`;

export class TileBuildingHighlight {

	constructor() {

		this.uniforms = {
			tileEdgeCount: { value: 0 },
			tileEdges: { value: null },
			tileTransform: { value: new Vector3() },
			tileBounds: { value: new Vector4() },
			tileHighlightColor: { value: new Color( DEFAULT_TILE_INDEX_COLORS.highlightColor ) }
		};
		this.rings = null;
		this.origin = null;

	}
	setColor( color ) {

		this.uniforms.tileHighlightColor.value.set( color );

	}
	setPolygon( rings = null ) {

		if ( rings === this.rings ) return;
		this.rings = rings;
		const { tileEdgeCount, tileEdges, tileBounds } = this.uniforms;
		tileEdges.value?.dispose();
		tileEdges.value = null;
		tileEdgeCount.value = 0;
		if ( ! rings ) return;

		this.origin = lngLatToMercator( rings[ 0 ][ 0 ], 0 );
		const { x, y } = this.origin;
		const edgeCount = rings.reduce( ( count, ring ) => count + ring.length - 1, 0 );
		const edges = new Float32Array( edgeCount * 4 );
		let offset = 0;
		let minX = Infinity, minY = Infinity, maxX = - Infinity, maxY = - Infinity;
		for ( const ring of rings ) {

			const points = ring.map( point => lngLatToMercator( point, 0 ) );
			for ( let i = 1; i < points.length; i ++ ) {

				const a = points[ i - 1 ];
				const b = points[ i ];
				const ax = a.x - x;
				const ay = a.y - y;
				edges[ offset ++ ] = ax;
				edges[ offset ++ ] = ay;
				edges[ offset ++ ] = b.x - x;
				edges[ offset ++ ] = b.y - y;
				minX = Math.min( minX, ax );
				minY = Math.min( minY, ay );
				maxX = Math.max( maxX, ax );
				maxY = Math.max( maxY, ay );

			}

		}
		tileBounds.value.set( minX, minY, maxX, maxY );
		tileEdges.value = new DataTexture( edges, edgeCount, 1, RGBAFormat, FloatType );
		tileEdges.value.needsUpdate = true;
		tileEdgeCount.value = edgeCount;

	}
	updateTransform( localTransform ) {

		if ( ! this.uniforms.tileEdgeCount.value ) return;
		// Subtract the tile origin before sending Mercator coordinates as floats.
		const matrix = localTransform.elements;
		this.uniforms.tileTransform.value.set( matrix[ 12 ] - this.origin.x, matrix[ 13 ] - this.origin.y, matrix[ 0 ] );

	}
	applyTo( material ) {

		const uniforms = this.uniforms;
		const compile = material.onBeforeCompile;
		const cacheKey = material.customProgramCacheKey();
		material.onBeforeCompile = function ( shader, renderer ) {

			compile.call( this, shader, renderer );
			Object.assign( shader.uniforms, uniforms );
			shader.vertexShader = 'varying vec2 tileWorldXZ;\n' +
				shader.vertexShader.replace( '#include <project_vertex>', TILE_POSITION );
			shader.fragmentShader = TILE_MASK + shader.fragmentShader.replace(
				'#include <colorspace_fragment>',
				`if ( insideSelectedTile() ) gl_FragColor.rgb = mix( gl_FragColor.rgb, tileHighlightColor, 0.22 );
				#include <colorspace_fragment>`
			);

		};
		material.customProgramCacheKey = () => cacheKey + '-tile-polygon';

	}

}
