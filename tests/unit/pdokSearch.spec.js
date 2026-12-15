import {
	fetchPandAddresses,
	groupSearchResults,
	normalizePandId,
	resolvePdokPlace,
	searchPdok
} from '@/utils/pdokSearch';

const place = ( id, type, weergavenaam ) => ( { id, type, weergavenaam } );
const response = docs => ( { response: { docs, numFound: docs.length } } );
const bagFeature = {
	properties: { identificatie: '0344100000069167' },
	geometry: { type: 'Polygon', coordinates: [[[ 5.12, 52.09 ], [ 5.13, 52.1 ], [ 5.12, 52.09 ]]] }
};

function reply( data ) {

	return { ok: true, json: async () => data };

}

const originalFetch = global.fetch;

beforeEach( () => global.fetch = vi.fn() );
afterEach( () => global.fetch = originalFetch );

it( 'encodes input and groups suggestions by the first ranked result of each type', async () => {

	const input = " 's-Gravenhage & Den Haag ";
	fetch.mockResolvedValue( reply( response( [
		place( 'gem-a', 'gemeente', 'Gemeente Den Haag' ),
		place( 'wpl-a', 'woonplaats', "'s-Gravenhage" ),
		place( 'gem-b', 'gemeente', 'Gemeente Delft' ),
		place( 'wpl-a', 'woonplaats', "'s-Gravenhage" ),
		place( 'other', 'waterschap', 'Waterschap' )
	] ) ) );
	const groups = groupSearchResults( await searchPdok( input ) );
	const url = new URL( fetch.mock.calls[ 0 ][ 0 ] );

	expect( url.pathname ).toMatch( /\/suggest$/ );
	expect( url.searchParams.get( 'q' ) ).toBe( input.trim() );
	expect( url.searchParams.get( 'rows' ) ).toBe( '10' );
	expect( groups.map( group => [ group.type, group.options.map( option => option.id ) ] ) )
		.toEqual( [[ 'gemeente', [ 'gem-a', 'gem-b' ]], [ 'woonplaats', [ 'wpl-a' ]]] );

} );

it.each( [ '0344100000069167', ' NL.IMBAG.Pand.0344100000069167 ' ] )( 'looks up pand %s as a string and converts the bounds center to RD', async ( input ) => {

	fetch.mockResolvedValue( reply( { features: [ bagFeature ] } ) );
	const [ option ] = await searchPdok( input );
	const url = new URL( fetch.mock.calls[ 0 ][ 0 ] );
	const location = await resolvePdokPlace( option );

	expect( url.pathname ).toMatch( /\/collections\/pand\/items$/ );
	expect( url.searchParams.get( 'identificatie' ) ).toBe( '0344100000069167' );
	expect( option.type ).toBe( 'pand' );
	expect( location ).toMatchObject( { pandId: '0344100000069167' } );
	expect( location.bounds ).toHaveLength( 4 );
	expect( location.rd_x ).toBeGreaterThan( 135000 );
	expect( location.rd_x ).toBeLessThan( 140000 );
	expect( location.rd_y ).toBeGreaterThan( 455000 );
	expect( location.rd_y ).toBeLessThan( 460000 );
	expect( fetch ).toHaveBeenCalledTimes( 1 );

} );

it( 'returns no pand when BAG returns a different identifier', async () => {

	fetch.mockResolvedValue( reply( { features: [ bagFeature ] } ) );
	await expect( searchPdok( '0344100000069999' ) ).resolves.toEqual( [] );
	expect( normalizePandId( '0363200003761447' ) ).toBeNull();

} );

it.each( [
	[ '0363200003761447', 'nummeraanduiding_id' ],
	[ '0363010003761571', 'adresseerbaarobject_id' ]
] )( 'matches BAG address ID %s using the exact %s field', async ( input, field ) => {

	fetch.mockResolvedValueOnce( reply( { response: { docs: [ place( 'adr-a', 'adres', 'Dam 1' ) ], numFound: 2 } } ) )
		.mockResolvedValueOnce( reply( response( [ place( 'adr-b', 'adres', 'Dam 2' ) ] ) ) );
	const options = await searchPdok( input );
	const urls = fetch.mock.calls.map( ( [ url ] ) => new URL( url ) );

	expect( urls[ 0 ].pathname ).toMatch( /\/free$/ );
	expect( urls[ 0 ].searchParams.get( 'fq' ) ).toBe( field + ':' + input );
	expect( urls[ 1 ].searchParams.get( 'start' ) ).toBe( '1' );
	expect( options.map( option => option.id ) ).toEqual( [ 'adr-a', 'adr-b' ] );

} );

it( 'preserves polygon parts and holes for the outline', async () => {

	const geometry = 'MULTIPOLYGON(((125000 486000,125100 486000,125100 486100,125000 486000),' +
		'(125020 486020,125040 486020,125040 486040,125020 486020)),' +
		'((125200 486000,125300 486000,125300 486100,125200 486000)))';
	fetch.mockResolvedValue( reply( response( [ {
		id: 'gem-a', centroide_rd: 'POINT(125100 486100)', geometrie_rd: geometry
	} ] ) ) );
	const result = await resolvePdokPlace( { id: 'gem-a', type: 'gemeente' } );

	expect( result.bounds ).toEqual( [ 125000, 486000, 125300, 486100 ] );
	expect( result.outline.type ).toBe( 'MultiPolygon' );
	expect( result.outline.coordinates.map( polygon => polygon.length ) ).toEqual( [ 2, 1 ] );
	expect( result.outline.coordinates[ 0 ][ 0 ][ 0 ][ 0 ] ).toBeGreaterThan( 4 );
	expect( result.outline.coordinates[ 0 ][ 0 ][ 0 ][ 1 ] ).toBeGreaterThan( 52 );

} );

it( 'links an address result to its BAG pand ID and footprint', async () => {

	const objectId = '0363010003761571';
	const pandItemId = 'd901f28c-00ff-5eac-9815-f1d7147cb9cf';
	const pandFeature = {
		properties: { identificatie: '0363100012168052' },
		geometry: bagFeature.geometry
	};
	fetch.mockResolvedValueOnce( reply( response( [ {
		id: 'adr-a', centroide_rd: 'POINT(121394 487383)', adresseerbaarobject_id: objectId
	} ] ) ) );
	fetch.mockResolvedValueOnce( reply( { features: [ { properties: {
		identificatie: objectId,
		'pand.href': [ 'https://api.pdok.nl/kadaster/bag/ogc/v2/collections/pand/items/' + pandItemId ]
	} } ] } ) );
	fetch.mockResolvedValueOnce( reply( pandFeature ) );

	const location = await resolvePdokPlace( { id: 'adr-a', type: 'adres' } );
	expect( location ).toMatchObject( {
		rd_x: 121394,
		rd_y: 487383,
		pandId: '0363100012168052',
		outline: pandFeature.geometry
	} );
	expect( location.bounds ).toHaveLength( 4 );
	const [ , objectUrl, pandUrl ] = fetch.mock.calls.map( ( [ url ] ) => new URL( url ) );
	expect( objectUrl.searchParams.get( 'identificatie' ) ).toBe( objectId );
	expect( pandUrl.pathname ).toContain( '/collections/pand/items/' + pandItemId );

} );

it( 'combines footprints without picking one pand when an address links to multiple panden', async () => {

	const objectId = '0363010003761571';
	const firstItemId = 'd901f28c-00ff-5eac-9815-f1d7147cb9cf';
	const secondItemId = 'e901f28c-00ff-5eac-9815-f1d7147cb9cf';
	fetch.mockResolvedValueOnce( reply( response( [ {
		id: 'adr-a', centroide_rd: 'POINT(121394 487383)', adresseerbaarobject_id: objectId
	} ] ) ) );
	fetch.mockResolvedValueOnce( reply( { features: [ { properties: {
		identificatie: objectId,
		'pand.href': [
			'https://api.pdok.nl/kadaster/bag/ogc/v2/collections/pand/items/' + firstItemId,
			'https://api.pdok.nl/kadaster/bag/ogc/v2/collections/pand/items/' + secondItemId
		]
	} } ] } ) );
	fetch.mockResolvedValueOnce( reply( bagFeature ) );
	fetch.mockResolvedValueOnce( reply( { ...bagFeature, properties: { identificatie: '0363100012168052' } } ) );

	const location = await resolvePdokPlace( { id: 'adr-a', type: 'adres' } );
	expect( location.pandId ).toBeUndefined();
	expect( location.outline.type ).toBe( 'MultiPolygon' );
	expect( location.outline.coordinates ).toHaveLength( 2 );

} );

it( 'keeps the address marker when the BAG footprint service fails', async () => {

	fetch.mockResolvedValueOnce( reply( response( [ {
		id: 'adr-a', centroide_rd: 'POINT(121394 487383)', adresseerbaarobject_id: '0363010003761571'
	} ] ) ) ).mockResolvedValueOnce( { ok: false } );
	await expect( resolvePdokPlace( { id: 'adr-a', type: 'adres' } ) ).resolves.toEqual( { rd_x: 121394, rd_y: 487383 } );

} );

it( 'resolves a selected Locatieserver ID as RD and forwards the cancellation signal', async () => {

	const { signal } = new AbortController();
	fetch.mockResolvedValue( reply( response( [ { id: 'adr-a', centroide_rd: 'POINT(121394 487383)' } ] ) ) );
	await expect( resolvePdokPlace( { id: 'adr-a', type: 'adres' }, signal ) ).resolves.toEqual( { rd_x: 121394, rd_y: 487383 } );
	expect( new URL( fetch.mock.calls[ 0 ][ 0 ] ).searchParams.get( 'id' ) ).toBe( 'adr-a' );
	expect( fetch.mock.calls[ 0 ][ 1 ] ).toEqual( { signal } );

} );

it( 'rejects malformed coordinates and reports failed requests', async () => {

	fetch.mockResolvedValueOnce( reply( response( [ { id: 'adr-a', centroide_rd: 'POINT(NaN 487383)' } ] ) ) )
		.mockResolvedValueOnce( { ok: false } );
	await expect( resolvePdokPlace( { id: 'adr-a' } ) ).rejects.toThrow( 'Invalid PDOK location' );
	await expect( searchPdok( 'Dam' ) ).rejects.toThrow( 'PDOK request failed' );

} );

it( 'extracts bounds from PDOK line geometry without creating an outline', async () => {

	fetch.mockResolvedValue( reply( response( [ {
		id: 'place',
		centroide_rd: 'POINT(125568.19 486743.24)',
		geometrie_rd: 'MULTILINESTRING((125468 486719, 125573 486747),(125602 486783, 125610 486836))'
	} ] ) ) );
	await expect( resolvePdokPlace( { id: 'place' } ) ).resolves.toEqual( {
		rd_x: 125568.19,
		rd_y: 486743.24,
		bounds: [ 125468, 486719, 125610, 486836 ]
	} );

} );

it( 'fetches the primary address and unit count for a BAG pand', async () => {

	const vbo1 = '11111111-1111-1111-1111-111111111111';
	const vbo2 = '22222222-2222-2222-2222-222222222222';
	fetch
		.mockResolvedValueOnce( reply( {
			features: [ {
				properties: {
					identificatie: '0363100012168052',
					'verblijfsobject.href': [
						`https://api.pdok.nl/kadaster/bag/ogc/v2/collections/verblijfsobject/items/${ vbo1 }`,
						`https://api.pdok.nl/kadaster/bag/ogc/v2/collections/verblijfsobject/items/${ vbo2 }`
					]
				}
			} ]
		} ) )
		.mockResolvedValueOnce( reply( {
			properties: {
				openbare_ruimte_naam: 'Dam', huisnummer: 2, huisletter: 'A', toevoeging: '1',
				postcode: '1012JS', woonplaats_naam: 'Amsterdam'
			}
		} ) );

	await expect( fetchPandAddresses( 'NL.IMBAG.Pand.0363100012168052' ) ).resolves.toEqual( {
		total: 2,
		address: 'Dam 2A-1, 1012 JS Amsterdam'
	} );
	expect( fetch ).toHaveBeenCalledTimes( 2 );

} );
