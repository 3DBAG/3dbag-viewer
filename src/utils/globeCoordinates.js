import Proj4 from 'proj4';
import { MathUtils, Matrix4, Vector3 } from 'three';

const RD_CRS = 'EPSG:28992';
const WGS84_CRS = 'EPSG:4326';

Proj4.defs( [
	[
		RD_CRS,
		'+proj=sterea +lat_0=52.15616055555555 +lon_0=5.38763888888889 +k=0.9999079 +x_0=155000 +y_0=463000 +ellps=bessel +towgs84=565.417,50.3319,465.552,-0.398957,0.343988,-1.8774,4.0725 +units=m +no_defs'
	],
	[
		WGS84_CRS,
		'+title=WGS 84 (long/lat) +proj=longlat +ellps=WGS84 +datum=WGS84 +units=degrees'
	]
] );

const rdProjection = Proj4( RD_CRS, WGS84_CRS );

export function rdCameraToLngLat( camera ) {

	const { rdx, rdy, ox, oy, oz } = camera;
	const [ x, y, east, up, south ] = [ rdx, rdy, ox, oy, oz ].map( Number.parseFloat );
	if ( ! [ x, y, east, up, south ].every( Number.isFinite ) ) return null;

	const [ lng, lat ] = rdProjection.forward( [ x, y ] );
	if ( ! Number.isFinite( lng ) || ! Number.isFinite( lat ) ) return null;
	const position = { lng, lat, ox: east, oy: up, oz: south };
	if ( typeof camera.name === 'string' ) position.name = camera.name;
	if ( camera.placeMarker === true || camera.placeMarker === 'true' ) position.placeMarker = true;
	return position;

}

export function lngLatCameraToRd( { lng, lat, ox, oy, oz } ) {

	const [ rdx, rdy ] = lngLatToRd( lng, lat );
	return { rdx, rdy, ox, oy, oz };

}

export function lngLatToRd( lng, lat ) {

	return rdProjection.inverse( [ lng, lat ] );

}

export function rdToLngLat( x, y ) {

	return rdProjection.forward( [ x, y ] );

}

export function rdToCartographic( x, y ) {

	const [ lon, lat ] = rdToLngLat( x, y );
	return {
		lat: MathUtils.degToRad( lat ),
		lon: MathUtils.degToRad( lon )
	};

}

export function cartographicToRd( lat, lon ) {

	return rdProjection.inverse( [ MathUtils.radToDeg( lon ), MathUtils.radToDeg( lat ) ] );

}

export function getWorldFrame( ellipsoid, ellipsoidGroup, lat, lon, height = 0 ) {

	ellipsoidGroup.updateWorldMatrix( true, false );
	const position = ellipsoid.getCartographicToPosition( lat, lon, height, new Vector3() )
		.applyMatrix4( ellipsoidGroup.matrixWorld );
	const east = new Vector3();
	const north = new Vector3();
	const up = new Vector3();
	ellipsoid.getEastNorthUpAxes( lat, lon, east, north, up );
	east.transformDirection( ellipsoidGroup.matrixWorld );
	north.transformDirection( ellipsoidGroup.matrixWorld );
	up.transformDirection( ellipsoidGroup.matrixWorld );

	return { position, east, north, up };

}

export function setEcefToLocalFrame( ellipsoid, ellipsoidGroup, lat, lon, height = 0 ) {

	const origin = ellipsoid.getCartographicToPosition( lat, lon, height, new Vector3() );
	const sinLon = Math.sin( lon );
	const cosLon = Math.cos( lon );
	const sinLat = Math.sin( lat );
	const cosLat = Math.cos( lat );
	const rotation = new Matrix4().set(
		- sinLon, cosLon, 0, 0,
		cosLat * cosLon, cosLat * sinLon, sinLat, 0,
		sinLat * cosLon, sinLat * sinLon, - cosLat, 0,
		0, 0, 0, 1
	);
	const translation = new Matrix4().makeTranslation( - origin.x, - origin.y, - origin.z );
	ellipsoidGroup.matrix.copy( rotation.multiply( translation ) );
	ellipsoidGroup.matrixAutoUpdate = false;
	ellipsoidGroup.updateMatrixWorld( true );
	return ellipsoidGroup.matrix;

}

export function getSurfacePoint( surfaceOrSurfaces, position, up, raycaster, rayHeight = 10000 ) {

	if ( ! surfaceOrSurfaces || ! raycaster ) return null;
	const direction = raycaster.ray.direction.copy( up ).normalize();
	raycaster.ray.origin.copy( position ).addScaledVector( direction, rayHeight );
	direction.multiplyScalar( - 1 );
	raycaster.near = 0;
	raycaster.far = rayHeight * 2;
	raycaster.firstHitOnly = true;

	const surfaces = Array.isArray( surfaceOrSurfaces ) ? surfaceOrSurfaces : [ surfaceOrSurfaces ];
	for ( const item of surfaces ) {

		if ( ! item ) continue;
		const intersection = raycaster.intersectObject( item, true )[ 0 ];
		if ( intersection ) return intersection.point.clone();

	}
	return null;

}

export function worldToCartographic( ellipsoid, ellipsoidGroup, worldPosition ) {

	ellipsoidGroup.updateWorldMatrix( true, false );
	const localPosition = ellipsoidGroup.worldToLocal( worldPosition.clone() );
	return ellipsoid.getPositionToCartographic( localPosition, {} );

}

export function routeToCameraFrame( ellipsoid, ellipsoidGroup, query ) {

	const rdx = Number.parseFloat( query.rdx );
	const rdy = Number.parseFloat( query.rdy );
	const ox = Number.parseFloat( query.ox );
	const oy = Number.parseFloat( query.oy );
	const oz = Number.parseFloat( query.oz );
	if ( [ rdx, rdy, ox, oy, oz ].some( value => ! Number.isFinite( value ) ) ) return null;

	const { lat, lon } = rdToCartographic( rdx, rdy );
	const frame = getWorldFrame( ellipsoid, ellipsoidGroup, lat, lon );
	const cameraPosition = frame.position.clone()
		.addScaledVector( frame.east, ox )
		.addScaledVector( frame.up, oy )
		.addScaledVector( frame.north, - oz );

	return {
		target: frame.position,
		cameraPosition,
		up: frame.up,
		lat,
		lon
	};

}

export function cameraFrameToRoute( ellipsoid, ellipsoidGroup, cameraPosition, target ) {

	const { lat, lon } = worldToCartographic( ellipsoid, ellipsoidGroup, target );
	const [ rdx, rdy ] = cartographicToRd( lat, lon );
	const frame = getWorldFrame( ellipsoid, ellipsoidGroup, lat, lon );
	const offset = cameraPosition.clone().sub( target );

	return {
		rdx,
		rdy,
		ox: offset.dot( frame.east ),
		oy: offset.dot( frame.up ),
		oz: - offset.dot( frame.north )
	};

}

export function getCompassRotation( ellipsoid, ellipsoidGroup, camera, target ) {

	const { lat, lon } = worldToCartographic( ellipsoid, ellipsoidGroup, target );
	const { east, north, up } = getWorldFrame( ellipsoid, ellipsoidGroup, lat, lon );
	const direction = camera.getWorldDirection( new Vector3() );
	direction.addScaledVector( up, - direction.dot( up ) );
	if ( direction.lengthSq() === 0 ) return 0;
	direction.normalize();
	return - Math.atan2( direction.dot( east ), direction.dot( north ) );

}

export function getNorthFacingCameraPosition( ellipsoid, ellipsoidGroup, cameraPosition, target ) {

	const { lat, lon } = worldToCartographic( ellipsoid, ellipsoidGroup, target );
	const { north, up } = getWorldFrame( ellipsoid, ellipsoidGroup, lat, lon );
	const offset = cameraPosition.clone().sub( target );
	const verticalDistance = offset.dot( up );
	const horizontal = offset.clone().addScaledVector( up, - verticalDistance );
	const horizontalDistance = horizontal.length();

	return target.clone()
		.addScaledVector( north, - horizontalDistance )
		.addScaledVector( up, verticalDistance );

}
