import { getSearchCamera } from '@/utils/searchCamera';

const desktop = { width: 1200, height: 800, fov: 37 };
const portrait = { width: 400, height: 800, fov: 37 };
const street = { rd_x: 125000, rd_y: 486000, bounds: [ 124975, 485990, 125050, 486010 ] };

it( 'fits an off-center extent in the available viewport with a 10 degree tilt', () => {

	const wide = getSearchCamera( street, desktop );
	const tall = getSearchCamera( street, portrait );

	expect( wide ).toMatchObject( { rdx: street.rd_x, rdy: street.rd_y, ox: 0 } );
	expect( Math.atan2( wide.oz, wide.oy ) ).toBeCloseTo( Math.PI / 18 );
	expect( tall.oy ).toBeCloseTo( wide.oy * 3 );
	expect( Math.hypot( tall.oy, tall.oz ) * Math.tan( 37 * Math.PI / 360 ) * 0.5 ).toBeGreaterThan( 50 );

} );

it( 'uses an oblique detail view for a point and reserves height for buildings', () => {

	const address = getSearchCamera( { rd_x: 125000, rd_y: 486000 }, desktop );
	const building = { ...street, pandId: '0344100000069167' };
	const low = getSearchCamera( building, desktop, 25 );
	const high = getSearchCamera( building, desktop, 80 );

	expect( address.oz ).toBeGreaterThan( 0 );
	expect( low.oz ).toBeGreaterThan( 0 );
	expect( high.oy ).toBeGreaterThan( low.oy );

} );
