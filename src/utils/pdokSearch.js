import { appConfig } from '@/config';
import { lngLatToRd, rdToLngLat } from '@/utils/globeCoordinates';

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

function getBounds( positions ) {

	let west = Infinity, east = - Infinity, south = Infinity, north = - Infinity;
	for ( const [ x, y ] of positions ) {

		if ( ! Number.isFinite( x ) || ! Number.isFinite( y ) ) return null;
		west = Math.min( x, west );
		east = Math.max( x, east );
		south = Math.min( y, south );
		north = Math.max( y, north );

	}

	return [ west, south, east, north ].every( Number.isFinite ) ? [ west, south, east, north ] : null;

}

function getWktBounds( geometry ) {

	const match = typeof geometry === 'string' &&
		/^(?:MULTI)?(?:LINESTRING|POLYGON)\s*\(([\dEe+.,()\s-]+)\)$/i.exec( geometry.trim() );
	if ( ! match ) return null;
	return getBounds( match[ 1 ].replace( /[()]/g, '' ).split( ',' )
		.map( point => point.trim().split( /\s+/ ).map( Number ) ) );

}

function getWktPolygon( geometry ) {

	const match = typeof geometry === 'string' && /^(MULTIPOLYGON|POLYGON)\s*(\([\dEe+.,()\s-]+\))$/i.exec( geometry.trim() );
	if ( ! match ) return null;
	const type = match[ 1 ].toUpperCase() === 'POLYGON' ? 'Polygon' : 'MultiPolygon';
	const body = match[ 2 ].replace( /\s*([(),])\s*/g, '$1' );
	const parts = type === 'Polygon' ? [ body ] : body.slice( 1, - 1 ).split( ')),((' );
	const coordinates = parts.map( part => part.replace( /^\(+|\)+$/g, '' ).split( '),(' )
		.map( ring => ring.split( ',' ).map( point => rdToLngLat( ...point.split( /\s+/ ).map( Number ) ) ) ) );
	return { type, coordinates: type === 'Polygon' ? coordinates[ 0 ] : coordinates };

}

function getFootprintLocation( geometry ) {

	const positions = geometry?.type === 'Polygon' ? geometry.coordinates[ 0 ] :
		geometry?.type === 'MultiPolygon' ? geometry.coordinates.flatMap( polygon => polygon[ 0 ] ) : null;
	const bounds = positions && getBounds( positions.map( ( [ lng, lat ] ) => lngLatToRd( lng, lat ) ) );
	if ( ! bounds ) throw new Error( 'Invalid BAG footprint' );
	const [ west, south, east, north ] = bounds;
	return { rd_x: ( west + east ) / 2, rd_y: ( south + north ) / 2, bounds };

}

async function getAddressBuilding( objectId, signal ) {

	if ( typeof objectId !== 'string' || ! /^\d{4}01\d{10}$/.test( objectId ) ) return {};
	const pandUrl = appConfig.pdokBagUrl + '/collections/pand/items';
	try {

		const { features } = await getJson( appConfig.pdokBagUrl + '/collections/verblijfsobject/items', {
			identificatie: objectId, f: 'json'
		}, signal );
		const object = features?.find( feature => feature.properties?.identificatie === objectId );
		const links = object?.properties?.[ 'pand.href' ];
		if ( ! Array.isArray( links ) ) return {};
		// Use the linked item ID with the configured BAG service.
		const ids = new Set( links.map( link =>
			typeof link === 'string' && /\/collections\/pand\/items\/([\da-f-]{36})(?:[?#].*)?$/i.exec( link )?.[ 1 ]
		).filter( Boolean ) );
		const buildings = await Promise.allSettled( Array.from( ids, id => getJson( pandUrl + '/' + id, { f: 'json' }, signal ) ) );
		const pandIds = buildings.map( result => normalizePandId( result.value?.properties?.identificatie ) ).filter( Boolean );
		const pandId = ids.size === 1 && pandIds.length === 1 ? pandIds[ 0 ] : null;
		const polygons = buildings.flatMap( result => {

			const geometry = result.value?.geometry;
			if ( geometry?.type === 'Polygon' ) return [ geometry.coordinates ];
			if ( geometry?.type === 'MultiPolygon' ) return geometry.coordinates;
			return [];

		} );
		const outline = polygons.length === 1 ?
			{ type: 'Polygon', coordinates: polygons[ 0 ] } :
			polygons.length > 1 ? { type: 'MultiPolygon', coordinates: polygons } : null;
		const bounds = outline && getFootprintLocation( outline ).bounds;
		return {
			...( pandId && { pandId } ),
			...( outline && { outline } ),
			...( bounds && { bounds } )
		};

	} catch ( error ) {

		if ( signal?.aborted ) throw error;
		// If the linked building is unavailable, the address can still place a marker.
		return {};

	}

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
		return [ {
			id: label, label, type: 'pand',
			location: { ...getFootprintLocation( match.geometry ), pandId, outline: match.geometry }
		} ];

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
	const { docs } = await getPlaces( 'lookup', {
		id: option.id, fl: 'id,centroide_rd,boundingbox_rd,geometrie_rd,adresseerbaarobject_id'
	}, signal );
	const place = docs.find( doc => doc.id === option.id );
	const bounds = getWktBounds( place?.boundingbox_rd ) || getWktBounds( place?.geometrie_rd );
	const outline = option.type === 'adres' ? null : getWktPolygon( place?.geometrie_rd );
	const details = { ...( bounds && { bounds } ), ...( outline && { outline } ) };
	const point = place?.centroide_rd;
	const coords = typeof point === 'string' && /^POINT\s*\(\s*([^\s()]+)\s+([^\s()]+)\s*\)$/i.exec( point );
	if ( ! coords && bounds ) {

		const [ west, south, east, north ] = bounds;
		return { rd_x: ( west + east ) / 2, rd_y: ( south + north ) / 2, ...details };

	}
	if ( ! coords ) throw new Error( 'Missing PDOK location' );
	const rd_x = Number( coords[ 1 ] );
	const rd_y = Number( coords[ 2 ] );
	if ( ! Number.isFinite( rd_x ) || ! Number.isFinite( rd_y ) ) throw new Error( 'Invalid PDOK location' );
	const building = option.type === 'adres' ? await getAddressBuilding( place.adresseerbaarobject_id, signal ) : {};
	return { rd_x, rd_y, ...details, ...building };

}

export async function fetchPandAddresses( pandId, signal ) {

	const normalized = normalizePandId( pandId );
	if ( ! normalized ) return { total: 0, address: '' };
	const { features } = await getJson( appConfig.pdokBagUrl + '/collections/pand/items', {
		identificatie: normalized, f: 'json'
	}, signal );
	const match = features?.find( feature => feature.properties?.identificatie === normalized );
	const links = Array.isArray( match?.properties?.[ 'verblijfsobject.href' ] ) ? match.properties[ 'verblijfsobject.href' ] : [];
	const vboIds = Array.from( new Set( links.map( link =>
		typeof link === 'string' && /\/collections\/verblijfsobject\/items\/([\da-f-]{36})(?:[?#].*)?$/i.exec( link )?.[ 1 ]
	).filter( Boolean ) ) );
	if ( ! vboIds.length ) return { total: 0, address: '' };
	const { properties: p } = await getJson( appConfig.pdokBagUrl + '/collections/verblijfsobject/items/' + vboIds[ 0 ], { f: 'json' }, signal );
	if ( ! p?.openbare_ruimte_naam || p.huisnummer == null ) return { total: vboIds.length, address: '' };
	const house = `${ p.huisnummer }${ p.huisletter || '' }${ p.toevoeging ? '-' + p.toevoeging : '' }`;
	const postcode = typeof p.postcode === 'string' ? p.postcode.replace( /^(\d{4})([A-Z]{2})$/i, '$1 $2' ) : '';
	const locality = [ postcode, p.woonplaats_naam ].filter( Boolean ).join( ' ' );
	return {
		total: vboIds.length,
		address: locality ? `${ p.openbare_ruimte_naam } ${ house }, ${ locality }` : `${ p.openbare_ruimte_naam } ${ house }`
	};

}
