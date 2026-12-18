import Proj4 from 'proj4';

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

	if ( ! camera ) return null;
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
