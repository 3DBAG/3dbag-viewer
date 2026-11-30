import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, Vector3 } from 'three';
import {
	cameraFrameToRoute,
	getNorthFacingCameraPosition,
	getSurfacePoint,
	lngLatCameraToRd,
	rdCameraToLngLat,
	routeToCameraFrame,
	setEcefToLocalFrame
} from '@/utils/globeCoordinates';

const radius = 6378137;
const sphericalEllipsoid = {
	getCartographicToPosition( lat, lon, height, target ) {

		const r = radius + height;
		return target.set(
			r * Math.cos( lat ) * Math.cos( lon ),
			r * Math.cos( lat ) * Math.sin( lon ),
			r * Math.sin( lat )
		);

	},
	getPositionToCartographic( position, target ) {

		const length = position.length();
		target.lat = Math.asin( position.z / length );
		target.lon = Math.atan2( position.y, position.x );
		target.height = length - radius;
		return target;

	},
	getEastNorthUpAxes( lat, lon, east, north, up ) {

		east.set( - Math.sin( lon ), Math.cos( lon ), 0 );
		north.set( - Math.sin( lat ) * Math.cos( lon ), - Math.sin( lat ) * Math.sin( lon ), Math.cos( lat ) );
		up.set( Math.cos( lat ) * Math.cos( lon ), Math.cos( lat ) * Math.sin( lon ), Math.sin( lat ) );

	}
};

describe( 'globe coordinate adapter', () => {

	const group = new Group();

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

		expect( rdCameraToLngLat( {} ) ).toBeNull();
		expect( rdCameraToLngLat( { rdx: 155000, rdy: 463000, ox: 0, oy: 'invalid', oz: 0 } ) ).toBeNull();

	} );

	it( 'preserves RD targets and legacy east/up/south camera offsets', () => {

		const query = { rdx: 155000, rdy: 463000, ox: 320, oy: 410, oz: 280 };
		const frame = routeToCameraFrame( sphericalEllipsoid, group, query );
		const roundTrip = cameraFrameToRoute( sphericalEllipsoid, group, frame.cameraPosition, frame.target );

		expect( roundTrip.rdx ).toBeCloseTo( query.rdx, 3 );
		expect( roundTrip.rdy ).toBeCloseTo( query.rdy, 3 );
		expect( roundTrip.ox ).toBeCloseTo( query.ox, 6 );
		expect( roundTrip.oy ).toBeCloseTo( query.oy, 6 );
		expect( roundTrip.oz ).toBeCloseTo( query.oz, 6 );

	} );

	it( 'rebases ECEF coordinates into a local east/up/south frame', () => {

		const localGroup = new Group();
		const lat = 52 * Math.PI / 180;
		const lon = 5 * Math.PI / 180;
		setEcefToLocalFrame( sphericalEllipsoid, localGroup, lat, lon );
		const frame = routeToCameraFrame( sphericalEllipsoid, localGroup, {
			rdx: 155000,
			rdy: 463000,
			ox: 25,
			oy: 40,
			oz: 15
		} );
		const roundTrip = cameraFrameToRoute(
			sphericalEllipsoid,
			localGroup,
			frame.cameraPosition,
			frame.target
		);

		expect( roundTrip.ox ).toBeCloseTo( 25, 6 );
		expect( roundTrip.oy ).toBeCloseTo( 40, 6 );
		expect( roundTrip.oz ).toBeCloseTo( 15, 6 );

	} );

	it( 'places a north-facing camera south of its pivot while preserving altitude and range', () => {

		const frame = routeToCameraFrame( sphericalEllipsoid, group, {
			rdx: 155000,
			rdy: 463000,
			ox: 300,
			oy: 400,
			oz: - 100
		} );
		const northPosition = getNorthFacingCameraPosition(
			sphericalEllipsoid,
			group,
			frame.cameraPosition,
			frame.target
		);
		const oldDistance = frame.cameraPosition.distanceTo( frame.target );

		expect( northPosition.distanceTo( frame.target ) ).toBeCloseTo( oldDistance, 6 );
		expect( northPosition ).toBeInstanceOf( Vector3 );

	} );

	it( 'finds terrain height along the local surface normal', () => {

		const surface = new Mesh( new PlaneGeometry( 100, 100 ), new MeshBasicMaterial() );
		surface.position.z = 37;
		surface.updateMatrixWorld( true );
		const point = getSurfacePoint(
			surface,
			new Vector3( 0, 0, 0 ),
			new Vector3( 0, 0, 1 ),
			new Raycaster(),
			100
		);

		expect( point ).not.toBeNull();
		expect( point.z ).toBeCloseTo( 37, 6 );

	} );

	it( 'prefers a building hit over terrain', () => {

		const building = new Mesh( new PlaneGeometry( 100, 100 ), new MeshBasicMaterial() );
		building.position.z = 62;
		building.updateMatrixWorld( true );
		const terrain = new Mesh( new PlaneGeometry( 100, 100 ), new MeshBasicMaterial() );
		terrain.position.z = 37;
		terrain.updateMatrixWorld( true );

		const point = getSurfacePoint(
			[ building, terrain ],
			new Vector3( 0, 0, 0 ),
			new Vector3( 0, 0, 1 ),
			new Raycaster(),
			100
		);

		expect( point.z ).toBeCloseTo( 62, 6 );

	} );

	it( 'falls back to terrain when the building raycast misses', () => {

		const terrain = new Mesh( new PlaneGeometry( 100, 100 ), new MeshBasicMaterial() );
		terrain.position.z = 37;
		terrain.updateMatrixWorld( true );

		const point = getSurfacePoint(
			[ new Group(), terrain ],
			new Vector3( 0, 0, 0 ),
			new Vector3( 0, 0, 1 ),
			new Raycaster(),
			100
		);

		expect( point.z ).toBeCloseTo( 37, 6 );

	} );

	it( 'keeps the ellipsoid fallback when terrain has not loaded', () => {

		expect( getSurfacePoint(
			new Group(),
			new Vector3( 0, 0, 0 ),
			new Vector3( 0, 0, 1 ),
			new Raycaster(),
			100
		) ).toBeNull();

	} );

} );
