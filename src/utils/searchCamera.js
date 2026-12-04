// Leave space between the object and the edge of the viewport.
const FRAME_FRACTION = 0.72;
const OVERVIEW_PITCH = Math.PI / 18;
const DETAIL_PITCH = Math.PI / 6;

export function getSearchCamera( { rd_x, rd_y, bounds, pandId }, { width, height, fov }, modelRadius = 0 ) {

	const aspect = width > 0 && height > 0 ? width / height : 1;
	const vertical = Math.tan( fov * Math.PI / 360 ) * FRAME_FRACTION;
	const horizontal = vertical * aspect;
	const [ minX, minY, maxX, maxY ] = bounds || [ rd_x, rd_y, rd_x, rd_y ];
	// Fit around the geocoded point to keep the marker at the actual location.
	const eastWest = Math.max( rd_x - minX, maxX - rd_x );
	const northSouth = Math.max( rd_y - minY, maxY - rd_y );
	const isOverview = Boolean( bounds && ! pandId );
	const pitch = isOverview ? OVERVIEW_PITCH : DETAIL_PITCH;
	// For a 3D view, fit a sphere around the footprint and height allowance.
	const radius = pandId ? Math.max( 32, Math.hypot( eastWest, northSouth, 25 ), modelRadius ) : 75;
	const distance = isOverview ?
		Math.max( 45, eastWest / horizontal, northSouth / vertical ) :
		radius / Math.sin( Math.atan( Math.min( vertical, horizontal ) ) );
	return { rdx: rd_x, rdy: rd_y, ox: 0, oy: distance * Math.cos( pitch ), oz: distance * Math.sin( pitch ) };

}
