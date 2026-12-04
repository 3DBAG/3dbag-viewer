import { appConfig } from '@/config';
import { lngLatToRd } from '@/utils/globeCoordinates';

const PLACE_TYPES = [ 'adres', 'weg', 'postcode', 'woonplaats', 'gemeente' ];
const RESULT_FIELDS = 'id,type,weergavenaam';

export function normalizePandId( value ) {

	const match = typeof value === 'string' && /^(?:NL\.IMBAG\.Pand\.)?(\d{4}10\d{10})$/i.exec( value.trim() );
	return match ? match[ 1 ] : null;

}

export function groupSearchResults( results ) {

	const groups = new Map();
	for ( const result of results ) {

		if ( ! groups.has( result.type ) ) groups.set( result.type, { type: result.type, options: [] } );
		groups.get( result.type ).options.push( result );

	}

	return Array.from( groups.values() );

}

async function getJson( endpoint, params, signal ) {

	const url = new URL( endpoint );
	for ( const [ key, value ] of Object.entries( params ) ) url.searchParams.set( key, value );
	const response = await fetch( url.toString(), { signal } );
	if ( ! response.ok ) throw new Error( 'PDOK request failed' );
	return response.json();

}

async function getPlaces( path, params, signal ) {

	const { response } = await getJson( appConfig.pdokLocatieserverUrl + '/' + path, params, signal );
	if ( ! Array.isArray( response?.docs ) ) throw new Error( 'Invalid Locatieserver response' );
	return response;

}

function toOptions( docs ) {

	const byId = new Map();
	for ( const { id, type, weergavenaam } of docs ) {

		if ( ! id || ! weergavenaam || ! PLACE_TYPES.includes( type ) || byId.has( id ) ) continue;
		byId.set( id, { id, type, label: weergavenaam } );

	}

	return Array.from( byId.values() );

}

function getFootprintLocation( geometry ) {

	let positions;
	if ( geometry?.type === 'Polygon' ) positions = geometry.coordinates[ 0 ];
	if ( geometry?.type === 'MultiPolygon' ) positions = geometry.coordinates.flatMap( polygon => polygon[ 0 ] );
	if ( ! positions?.length ) throw new Error( 'Missing BAG footprint' );
	let west = Infinity, east = - Infinity, south = Infinity, north = - Infinity;
	for ( const [ lng, lat ] of positions ) {

		if ( ! Number.isFinite( lng ) || ! Number.isFinite( lat ) || Math.abs( lng ) > 180 || Math.abs( lat ) > 90 ) {

			throw new Error( 'Invalid BAG footprint' );

		}

		west = Math.min( lng, west );
		east = Math.max( lng, east );
		south = Math.min( lat, south );
		north = Math.max( lat, north );

	}

	const [ rd_x, rd_y ] = lngLatToRd( ( west + east ) / 2, ( south + north ) / 2 );
	if ( ! Number.isFinite( rd_x ) || ! Number.isFinite( rd_y ) ) throw new Error( 'Invalid BAG location' );
	return { rd_x, rd_y };

}

export async function searchPdok( input, signal ) {

	const query = input.trim();
	if ( query.length < 2 ) return [];
	const pandId = normalizePandId( query );
	if ( pandId ) {

		const { features } = await getJson( appConfig.pdokBagUrl + '/collections/pand/items', {
			identificatie: pandId, f: 'json'
		}, signal );
		if ( ! Array.isArray( features ) ) throw new Error( 'Invalid BAG response' );
		const match = features.find( feature => feature.properties?.identificatie === pandId );
		if ( ! match ) return [];
		const label = 'NL.IMBAG.Pand.' + pandId;
		return [ { id: label, label, type: 'pand', location: { ...getFootprintLocation( match.geometry ), pandId } } ];

	}

	if ( /^NL\.IMBAG\.Pand\./i.test( query ) ) return [];
	const addressId = /^\d{4}(20|0[123])\d{10}$/.exec( query );
	if ( addressId ) {

		const field = addressId[ 1 ] === '20' ? 'nummeraanduiding_id' : 'adresseerbaarobject_id';
		const docs = [];
		let total;
		do {

			const page = await getPlaces( 'free', {
				q: '*:*', fq: field + ':' + query, start: docs.length, rows: 100, fl: RESULT_FIELDS
			}, signal );
			docs.push( ...page.docs );
			total = page.docs.length ? page.numFound : docs.length;

		} while ( docs.length < total && ! signal?.aborted );

		return toOptions( docs );

	}

	const { docs } = await getPlaces( 'suggest', {
		q: query, fq: 'type:(' + PLACE_TYPES.join( ' OR ' ) + ')', rows: 10, fl: RESULT_FIELDS
	}, signal );
	return toOptions( docs );

}

export async function resolvePdokPlace( option, signal ) {

	if ( option.location ) return option.location;
	const { docs } = await getPlaces( 'lookup', { id: option.id, fl: 'id,centroide_rd' }, signal );
	const point = docs.find( doc => doc.id === option.id )?.centroide_rd;
	const coords = typeof point === 'string' && /^POINT\s*\(\s*([^\s()]+)\s+([^\s()]+)\s*\)$/i.exec( point );
	if ( ! coords ) throw new Error( 'Missing PDOK location' );
	const rd_x = Number( coords[ 1 ] );
	const rd_y = Number( coords[ 2 ] );
	if ( ! Number.isFinite( rd_x ) || ! Number.isFinite( rd_y ) ) throw new Error( 'Invalid PDOK location' );
	return { rd_x, rd_y };

}
