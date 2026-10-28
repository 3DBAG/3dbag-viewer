const TILE_INDEX_SOURCE_ID = '3dbag-tile-index-source';
const TILE_INDEX_FILL_LAYER_ID = '3dbag-tile-index-fill';
const TILE_INDEX_SELECTED_FILL_LAYER_ID = '3dbag-tile-index-selected-fill';
const TILE_INDEX_SELECTED_LINE_LAYER_ID = '3dbag-tile-index-selected-line';
const TILE_INDEX_LAYER_ID = '3dbag-tile-index';
const RD_PROJECTION = '+proj=sterea +lat_0=52.15616055555555 +lon_0=5.38763888888889 +k=0.9999079 +x_0=155000 +y_0=463000 +ellps=bessel +towgs84=565.417,50.3319,465.552,-0.398957,0.343988,-1.8774,4.0725 +units=m +no_defs';
const EMPTY_TILE_INDEX = { type: 'FeatureCollection', features: [] };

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

export function containsTilePoint( geometry, point ) {

	const polygons = geometry.type === 'Polygon' ? [ geometry.coordinates ] :
		geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
	return polygons.some( rings => rings.length && pointInRing( point, rings[ 0 ] ) &&
		! rings.slice( 1 ).some( ring => pointInRing( point, ring ) === 1 ) );

}

function transformTileIndexGeometry( geometry, project ) {

	if ( geometry.type === 'Polygon' ) {

		return { type: 'Polygon', coordinates: geometry.coordinates.map( ring => ring.map( project ) ) };

	}
	if ( geometry.type === 'MultiPolygon' ) {

		return {
			type: 'MultiPolygon',
			coordinates: geometry.coordinates.map( polygon => polygon.map( ring => ring.map( project ) ) )
		};

	}
	return null;

}

export class TileIndexOverlay {

	constructor( map, url, onPicked ) {

		this.map = map;
		this.tileIndexUrl = url;
		this.onPicked = onPicked;
		this.showTileIndex = false;
		this.tileIndexData = EMPTY_TILE_INDEX;
		this.tileIndexQueryRect = null;
		this.tileIndexRequestId = 0;
		this.selectedTileId = null;
		this.styleReady = map.isStyleLoaded();
		this.onStyleLoading = () => this.styleReady = false;
		this.onStyleLoad = () => {

			this.styleReady = true;
			this.updateTileIndexOverlay();

		};
		this.onMoveEnd = () => this.loadTileIndex();
		this.onClick = event => this.pickTileAt( event.originalEvent.clientX, event.originalEvent.clientY );
		map.on( 'style.load', this.onStyleLoad );
		map.on( 'styledataloading', this.onStyleLoading );
		map.on( 'moveend', this.onMoveEnd );
		map.on( 'click', this.onClick );

	}
	setUrl( url ) {

		this.tileIndexUrl = url;
		this.clearTileSelection();
		this.tileIndexRequestId ++;
		this.tileIndexQueryRect = null;
		this.tileIndexData = EMPTY_TILE_INDEX;
		this.updateTileIndexOverlay();

	}
	destroy() {

		this.map.off( 'style.load', this.onStyleLoad );
		this.map.off( 'styledataloading', this.onStyleLoading );
		this.map.off( 'moveend', this.onMoveEnd );
		this.map.off( 'click', this.onClick );
		this.setTileIndexVisibility( false );
		this.map = null;

	}
	setTileIndexVisibility( visible ) {

		this.showTileIndex = visible;
		if ( ! visible ) {

			this.clearTileSelection();
			this.tileIndexRequestId ++;
			this.tileIndexQueryRect = null;
			this.tileIndexData = EMPTY_TILE_INDEX;

		}
		this.updateTileIndexOverlay();

	}
	updateTileIndexOverlay() {

		if ( ! this.map || ! this.styleReady || ! this.map.getStyle() ) return;
		if ( ! this.showTileIndex || ! this.tileIndexUrl ) {

			if ( this.map.getLayer( TILE_INDEX_LAYER_ID ) ) this.map.removeLayer( TILE_INDEX_LAYER_ID );
			if ( this.map.getLayer( TILE_INDEX_SELECTED_LINE_LAYER_ID ) ) this.map.removeLayer( TILE_INDEX_SELECTED_LINE_LAYER_ID );
			if ( this.map.getLayer( TILE_INDEX_SELECTED_FILL_LAYER_ID ) ) this.map.removeLayer( TILE_INDEX_SELECTED_FILL_LAYER_ID );
			if ( this.map.getLayer( TILE_INDEX_FILL_LAYER_ID ) ) this.map.removeLayer( TILE_INDEX_FILL_LAYER_ID );
			if ( this.map.getSource( TILE_INDEX_SOURCE_ID ) ) this.map.removeSource( TILE_INDEX_SOURCE_ID );
			return;

		}
		const source = this.map.getSource( TILE_INDEX_SOURCE_ID );
		if ( source ) {

			source.setData( this.tileIndexData );

		} else {

			this.map.addSource( TILE_INDEX_SOURCE_ID, { type: 'geojson', data: this.tileIndexData } );

		}
		if ( ! this.map.getLayer( TILE_INDEX_FILL_LAYER_ID ) ) {

			this.map.addLayer( {
				id: TILE_INDEX_FILL_LAYER_ID,
				type: 'fill',
				source: TILE_INDEX_SOURCE_ID,
				paint: { 'fill-color': '#ff00c8', 'fill-opacity': 0.01 }
			} );

		}
		const selectedFilter = [ '==', [ 'get', 'tile_id' ], this.selectedTileId || '' ];
		if ( ! this.map.getLayer( TILE_INDEX_SELECTED_FILL_LAYER_ID ) ) {

			this.map.addLayer( {
				id: TILE_INDEX_SELECTED_FILL_LAYER_ID,
				type: 'fill',
				source: TILE_INDEX_SOURCE_ID,
				filter: selectedFilter,
				paint: { 'fill-color': '#ffe600', 'fill-opacity': 0.22 }
			} );

		}
		if ( ! this.map.getLayer( TILE_INDEX_SELECTED_LINE_LAYER_ID ) ) {

			this.map.addLayer( {
				id: TILE_INDEX_SELECTED_LINE_LAYER_ID,
				type: 'line',
				source: TILE_INDEX_SOURCE_ID,
				filter: selectedFilter,
				paint: { 'line-color': '#ffe600', 'line-width': 5, 'line-opacity': 0.9 }
			} );

		}
		if ( ! this.map.getLayer( TILE_INDEX_LAYER_ID ) ) {

			this.map.addLayer( {
				id: TILE_INDEX_LAYER_ID,
				type: 'line',
				source: TILE_INDEX_SOURCE_ID,
				paint: {
					'line-color': '#ff00c8',
					'line-width': 2,
					'line-opacity': 0.9
				}
			} );

		}
		this.map.moveLayer( TILE_INDEX_FILL_LAYER_ID );
		this.map.moveLayer( TILE_INDEX_SELECTED_FILL_LAYER_ID );
		this.map.moveLayer( TILE_INDEX_SELECTED_LINE_LAYER_ID );
		this.map.moveLayer( TILE_INDEX_LAYER_ID );
		this.loadTileIndex();

	}
	async loadTileIndex() {

		if ( ! this.showTileIndex || ! this.tileIndexUrl || ! this.map || ! this.map.getSource( TILE_INDEX_SOURCE_ID ) ) return;
		const requestId = ++ this.tileIndexRequestId;
		const url = this.tileIndexUrl;
		try {

			const [ flatgeobuf, projectionModule ] = await Promise.all( [ import( 'flatgeobuf' ), import( 'proj4' ) ] );
			if ( requestId !== this.tileIndexRequestId ) return;
			const proj4 = projectionModule.default || projectionModule;
			const bounds = this.map.getBounds();
			const corners = [
				[ bounds.getWest(), bounds.getSouth() ],
				[ bounds.getWest(), bounds.getNorth() ],
				[ bounds.getEast(), bounds.getSouth() ],
				[ bounds.getEast(), bounds.getNorth() ]
			].map( point => proj4( 'EPSG:4326', RD_PROJECTION, point ) );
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
			const project = coordinate => proj4( RD_PROJECTION, 'EPSG:4326', coordinate );
			const tileIndex = flatgeobuf.geojson.deserialize( url, rect, header => {

				// The index declares Unknown at collection level; its features are polygons.
				header.geometryType = flatgeobuf.generic.GeometryType.Polygon;

			} );
			for await ( const feature of tileIndex ) {

				if ( requestId !== this.tileIndexRequestId ) return;
				const geometry = feature.geometry && transformTileIndexGeometry( feature.geometry, project );
				if ( geometry ) features.push( {
					type: 'Feature',
					properties: feature.properties || {},
					geometry
				} );

			}
			if ( requestId !== this.tileIndexRequestId || ! this.map ) return;
			if ( this.selectedTileId && ! features.some( feature => feature.properties.tile_id === this.selectedTileId ) ) {

				this.clearTileSelection();

			}
			this.tileIndexData = { type: 'FeatureCollection', features };
			this.tileIndexQueryRect = rect;
			const source = this.map.getSource( TILE_INDEX_SOURCE_ID );
			if ( source ) source.setData( this.tileIndexData );

		} catch ( error ) {

			if ( requestId === this.tileIndexRequestId ) console.warn( 'Failed to load the FlatGeoBuf tile index.', error );

		}

	}
	clearTileSelection() {

		if ( this.selectedTileId === null ) return;
		this.selectedTileId = null;
		this.updateSelectedTileFilter();
		this.onPicked( null );

	}
	updateSelectedTileFilter() {

		if ( ! this.map ) return;
		const filter = [ '==', [ 'get', 'tile_id' ], this.selectedTileId || '' ];
		for ( const layerId of [ TILE_INDEX_SELECTED_FILL_LAYER_ID, TILE_INDEX_SELECTED_LINE_LAYER_ID ] ) {

			if ( this.map.getLayer( layerId ) ) this.map.setFilter( layerId, filter );

		}

	}
	pickTileAt( clientX, clientY ) {

		if ( ! this.showTileIndex || ! this.map || ! this.map.getLayer( TILE_INDEX_FILL_LAYER_ID ) ) return false;
		const rect = this.map.getCanvas().getBoundingClientRect();
		const point = [ clientX - rect.left, clientY - rect.top ];
		const location = this.map.unproject( point );
		// Above-horizon rays can be clamped by unproject. Reject those by
		// checking that the resulting ground position projects back to the click.
		const projected = location && this.map.project( location );
		const onGround = location && Number.isFinite( location.lng ) && Number.isFinite( location.lat ) &&
			projected && Math.hypot( projected.x - point[ 0 ], projected.y - point[ 1 ] ) < 2;
		// Query the original polygons: rendered-feature queries can miss these
		// fills at steep camera pitches even though their data is loaded.
		const feature = onGround && this.tileIndexData.features.find( candidate =>
			containsTilePoint( candidate.geometry, [ location.lng, location.lat ] ) );
		if ( ! feature ) {

			this.clearTileSelection();
			return false;

		}
		const attributes = feature.properties || {};
		const tileId = attributes.tile_id;
		this.selectedTileId = tileId || null;
		this.updateSelectedTileFilter();
		this.onPicked( {
			tileID: typeof tileId === 'string' ? tileId.replaceAll( '/', '-' ) : null,
			attributes
		} );
		return true;

	}

}
