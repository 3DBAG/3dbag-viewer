import { TileIndexDebugControl } from '@/map/TileIndexDebugControl';

it( 'attaches after the renderer pane appears and synchronizes picking mode', () => {

	const listeners = {};
	const viewer = {
		pane: null,
		map: {
			on: ( event, handler ) => listeners[ event ] = handler,
			off: ( event, handler ) => { if ( listeners[ event ] === handler ) delete listeners[ event ]; }
		}
	};
	const onChange = jest.fn();
	const control = new TileIndexDebugControl( viewer, onChange );
	control.setState( true, true );
	listeners.render();
	let change;
	const input = { refresh: jest.fn(), on: ( event, handler ) => { change = handler; return input; } };
	const folder = { addInput: jest.fn( () => input ), dispose: jest.fn() };
	viewer.pane = { addFolder: jest.fn( () => folder ) };
	listeners.render();
	expect( folder.addInput ).toHaveBeenCalledWith( { showTileIndex: true }, 'showTileIndex', { label: 'Tile index' } );
	expect( listeners.render ).toBeUndefined();
	expect( folder.hidden ).toBe( false );
	change( false );
	expect( onChange ).toHaveBeenCalledWith( false );
	control.setState( false, true );
	expect( control.state.showTileIndex ).toBe( false );
	expect( input.refresh ).toHaveBeenCalledTimes( 1 );
	control.setState( false, false );
	expect( folder.hidden ).toBe( true );
	control.destroy();
	expect( folder.dispose ).toHaveBeenCalledTimes( 1 );

} );

it( 'removes its render listener when destroyed before the pane is ready', () => {

	const map = { on: jest.fn(), off: jest.fn() };
	const control = new TileIndexDebugControl( { map, pane: null }, jest.fn() );
	control.destroy();
	expect( map.off ).toHaveBeenCalledWith( 'render', control.attach );

} );
