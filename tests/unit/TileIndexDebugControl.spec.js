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
	const onColorsChange = jest.fn();
	const control = new TileIndexDebugControl( viewer, onChange, onColorsChange );
	control.setState( true, true );
	listeners.render();
	const inputs = {};
	const folder = {
		addInput: jest.fn( ( target, key ) => {

			const input = { refresh: jest.fn(), on: ( event, handler ) => {

				input.change = value => {

					target[ key ] = value;
					handler( value );

				};
				return input;

			} };
			inputs[ key ] = input;
			return input;

		} ),
		dispose: jest.fn()
	};
	viewer.pane = { addFolder: jest.fn( () => folder ) };
	listeners.render();
	expect( folder.addInput ).toHaveBeenCalledWith( { showTileIndex: true }, 'showTileIndex', { label: 'Tile index' } );
	expect( listeners.render ).toBeUndefined();
	expect( folder.hidden ).toBe( false );
	inputs.showTileIndex.change( false );
	expect( onChange ).toHaveBeenCalledWith( false );
	inputs.boundaryColor.change( '#0000ff' );
	inputs.highlightColor.change( '#ff0000' );
	expect( onColorsChange ).toHaveBeenLastCalledWith( { boundaryColor: '#0000ff', highlightColor: '#ff0000' } );
	control.setState( false, true );
	expect( control.state.showTileIndex ).toBe( false );
	expect( inputs.showTileIndex.refresh ).toHaveBeenCalledTimes( 1 );
	control.setState( false, false );
	expect( folder.hidden ).toBe( true );
	control.destroy();
	expect( folder.dispose ).toHaveBeenCalledTimes( 1 );

} );

it( 'removes its render listener when destroyed before the pane is ready', () => {

	const map = { on: jest.fn(), off: jest.fn() };
	const control = new TileIndexDebugControl( { map, pane: null }, jest.fn(), jest.fn() );
	control.destroy();
	expect( map.off ).toHaveBeenCalledWith( 'render', control.attach );

} );
