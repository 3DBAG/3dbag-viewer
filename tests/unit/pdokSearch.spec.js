import { groupSearchResults, normalizePandId, resolvePdokPlace, searchPdok } from '@/utils/pdokSearch';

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

beforeEach( () => global.fetch = jest.fn() );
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

it( 'resolves a selected Locatieserver ID as RD and forwards the cancellation signal', async () => {

	const { signal } = new AbortController();
	fetch.mockResolvedValue( reply( response( [ { id: 'adr-a', centroide_rd: 'POINT(121394 487383)' } ] ) ) );
	await expect( resolvePdokPlace( { id: 'adr-a' }, signal ) ).resolves.toEqual( { rd_x: 121394, rd_y: 487383 } );
	expect( new URL( fetch.mock.calls[ 0 ][ 0 ] ).searchParams.get( 'id' ) ).toBe( 'adr-a' );
	expect( fetch.mock.calls[ 0 ][ 1 ] ).toEqual( { signal } );

} );

it( 'rejects malformed coordinates and reports failed requests', async () => {

	fetch.mockResolvedValueOnce( reply( response( [ { id: 'adr-a', centroide_rd: 'POINT(NaN 487383)' } ] ) ) )
		.mockResolvedValueOnce( { ok: false } );
	await expect( resolvePdokPlace( { id: 'adr-a' } ) ).rejects.toThrow( 'Invalid PDOK location' );
	await expect( searchPdok( 'Dam' ) ).rejects.toThrow( 'PDOK request failed' );

} );
