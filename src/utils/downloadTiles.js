import { generic as FlatGeoBufGeneric, ol as FlatGeoBuf } from 'flatgeobuf';
import { getTileDownloadUrl, getTileFormats, isDefinedUrl } from '@/utils/manifest';

export function readDownloadTileIndex( url, bounds ) {

	return FlatGeoBuf.deserialize( url, bounds, header => {

		// The production index has polygon features and declares Unknown in its header.
		header.geometryType = FlatGeoBufGeneric.GeometryType.Polygon;

	} );

}

function getBuildingBounds( feature, transform ) {

	if ( ! feature?.vertices?.length || ! transform ) return null;
	const { scale, translate } = transform;
	const bounds = { minX: Infinity, minY: Infinity, maxX: - Infinity, maxY: - Infinity };
	for ( const [ x, y ] of feature.vertices ) {

		const rdX = x * scale[ 0 ] + translate[ 0 ];
		const rdY = y * scale[ 1 ] + translate[ 1 ];
		bounds.minX = Math.min( bounds.minX, rdX );
		bounds.minY = Math.min( bounds.minY, rdY );
		bounds.maxX = Math.max( bounds.maxX, rdX );
		bounds.maxY = Math.max( bounds.maxY, rdY );

	}
	return Object.values( bounds ).every( Number.isFinite ) ? bounds : null;

}

export async function findBuildingDownloadTile( version, buildingID, signal ) {

	const { OGCAPI: api, TILE_INDEX: index, CityJSON: cityJSON } = version;
	if ( typeof buildingID !== 'string' || ! buildingID || ! isDefinedUrl( api ) ||
		! isDefinedUrl( index ) || getTileFormats( version ).length === 0 ) return null;

	const response = await fetch( `${ api.replace( /\/+$/, '' ) }/collections/pand/items/${ encodeURIComponent( buildingID ) }`, { signal } );
	if ( ! response.ok ) return null;
	const { feature, metadata } = await response.json();
	const bounds = getBuildingBounds( feature, metadata?.transform );
	if ( ! bounds || signal.aborted ) return null;

	const tileIDs = [];
	for await ( const tile of readDownloadTileIndex( index, bounds ) ) {

		if ( signal.aborted ) return null;
		const tileID = tile.get( 'tile_id' );
		if ( typeof tileID === 'string' && tileID ) tileIDs.push( tileID.replaceAll( '/', '-' ) );

	}
	if ( tileIDs.length < 2 ) return tileIDs[ 0 ] ?? null;
	if ( ! isDefinedUrl( cityJSON ) ) return null;

	// A building can cross a tile boundary. Check which download contains the BAG ID.
	for ( const tileID of tileIDs ) {

		const tileResponse = await fetch( getTileDownloadUrl( cityJSON, tileID ), { signal } );
		if ( ! tileResponse.ok ) continue;
		const { CityObjects } = await tileResponse.json();
		if ( CityObjects && Object.prototype.hasOwnProperty.call( CityObjects, buildingID ) ) return tileID;

	}
	return null;

}
