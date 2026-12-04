// Leave space between the object and the edge of the viewport.
const FRAME_FRACTION = 0.72;
const DETAIL_PITCH = Math.PI / 6;

export function getSearchCamera( { rd_x, rd_y, bounds, pandId }, { width, height, fov }, modelRadius = 0 ) {

	const aspect = width > 0 && height > 0 ? width / height : 1;
	const vertical = Math.tan( fov * Math.PI / 360 ) * FRAME_FRACTION;
	const horizontal = vertical * aspect;
	const [ minX, minY, maxX, maxY ] = bounds || [ rd_x, rd_y, rd_x, rd_y ];
	// Fit around the geocoded point to keep the marker at the actual location.
	const eastWest = Math.max( rd_x - minX, maxX - rd_x );
	const northSouth = Math.max( rd_y - minY, maxY - rd_y );

	if ( bounds && ! pandId ) {

		return { rdx: rd_x, rdy: rd_y, ox: 0, oy: Math.max( 45, eastWest / horizontal, northSouth / vertical ), oz: 0 };

	}

	// For a 3D view, fit a sphere around the footprint and height allowance.
	const radius = pandId ? Math.max( 32, Math.hypot( eastWest, northSouth, 25 ), modelRadius ) : 75;
	const distance = radius / Math.sin( Math.atan( Math.min( vertical, horizontal ) ) );
	return { rdx: rd_x, rdy: rd_y, ox: 0, oy: distance * Math.cos( DETAIL_PITCH ), oz: distance * Math.sin( DETAIL_PITCH ) };

}
