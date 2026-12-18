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
	const onChange = vi.fn();
	const onColorsChange = vi.fn();
	const control = new TileIndexDebugControl( viewer, onChange, onColorsChange );
	control.setState( true, true );
	listeners.render();
	const inputs = {};
	const folder = {
		addInput: vi.fn( ( target, key ) => {

			const input = { refresh: vi.fn(), on: ( event, handler ) => {

				input.change = value => {

					target[ key ] = value;
					handler( value );

				};
				return input;

			} };
			inputs[ key ] = input;
			return input;

		} ),
		dispose: vi.fn()
	};
	viewer.pane = { addFolder: vi.fn( () => folder ) };
	listeners.render();
	expect( folder.addInput ).toHaveBeenCalledWith( { showTileIndex: true }, 'showTileIndex', { label: 'Tile index' } );
	expect( listeners.render ).toBeUndefined();
	expect( folder.hidden ).toBe( false );
	inputs.showTileIndex.change( false );
	expect( onChange ).toHaveBeenCalledWith( false );
	inputs.boundaryColor.change( '#0000ff' );
	inputs.highlightColor.change( '#ff0000' );
	inputs.occludedOpacity.change( 0.5 );
	expect( onColorsChange ).toHaveBeenLastCalledWith( { boundaryColor: '#0000ff', highlightColor: '#ff0000', occludedOpacity: 0.5 } );
	control.setState( false, true );
	expect( control.state.showTileIndex ).toBe( false );
	expect( inputs.showTileIndex.refresh ).toHaveBeenCalledTimes( 1 );
	control.setState( false, false );
	expect( folder.hidden ).toBe( true );
	control.destroy();
	expect( folder.dispose ).toHaveBeenCalledTimes( 1 );

} );

it( 'removes its render listener when destroyed before the pane is ready', () => {

	const map = { on: vi.fn(), off: vi.fn() };
	const control = new TileIndexDebugControl( { map, pane: null }, vi.fn(), vi.fn() );
	control.destroy();
	expect( map.off ).toHaveBeenCalledWith( 'render', control.attach );

} );
