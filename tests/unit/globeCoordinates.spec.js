import { lngLatCameraToRd, rdCameraToLngLat } from '@/utils/globeCoordinates';

describe( 'globe coordinate adapter', () => {

	it( 'converts an RD camera from a link or manifest to geographic degrees', () => {

		const position = rdCameraToLngLat( {
			rdx: '155000', rdy: '463000', ox: '320', oy: '410', oz: '-280', name: 'Amersfoort', placeMarker: 'true'
		} );

		expect( position.lng ).toBeCloseTo( 5.3872, 4 );
		expect( position.lat ).toBeCloseTo( 52.1552, 4 );
		expect( position ).toMatchObject( { ox: 320, oy: 410, oz: - 280, name: 'Amersfoort', placeMarker: true } );
		expect( position ).not.toHaveProperty( 'rdx' );
		const query = lngLatCameraToRd( position );
		expect( query.rdx ).toBeCloseTo( 155000, 3 );
		expect( query.rdy ).toBeCloseTo( 463000, 3 );
		expect( query ).toMatchObject( { ox: 320, oy: 410, oz: - 280 } );
		expect( query ).not.toHaveProperty( 'lng' );

	} );

	it( 'ignores incomplete or invalid RD cameras', () => {

		expect( rdCameraToLngLat( null ) ).toBeNull();
		expect( rdCameraToLngLat( {} ) ).toBeNull();
		expect( rdCameraToLngLat( { rdx: 155000, rdy: 463000, ox: 0, oy: 'invalid', oz: 0 } ) ).toBeNull();

	} );

} );
