import { DEFAULT_TILE_INDEX_COLORS } from '@/map/TileIndexOccludedLayer';

export class TileIndexDebugControl {

	constructor( viewer, onChange, onColorsChange ) {

		this.viewer = viewer;
		this.state = { showTileIndex: false };
		this.colors = { ...DEFAULT_TILE_INDEX_COLORS };
		this.available = false;
		this.folder = null;
		this.input = null;
		this.colorInputs = [];
		// vimoc creates its pane when the custom map layer is added.
		this.attach = () => {

			if ( ! viewer.pane || this.folder ) return;
			this.folder = viewer.pane.addFolder( { title: '3DBAG', expanded: true } );
			this.folder.hidden = ! this.available;
			this.input = this.folder.addInput( this.state, 'showTileIndex', { label: 'Tile index' } )
				.on( 'change', onChange );
			const updateColors = () => onColorsChange( this.colors );
			this.colorInputs = [
				this.folder.addInput( this.colors, 'boundaryColor', { label: 'Tile boundary' } ).on( 'change', updateColors ),
				this.folder.addInput( this.colors, 'highlightColor', { label: 'Tile highlight' } ).on( 'change', updateColors ),
				this.folder.addInput( this.colors, 'occludedOpacity', { label: 'Occluded opacity', min: 0, max: 1, step: 0.01 } ).on( 'change', updateColors )
			];
			viewer.map.off( 'render', this.attach );

		};
		viewer.map.on( 'render', this.attach );
		this.attach();

	}
	setColors( colors ) {

		Object.assign( this.colors, colors );
		this.colorInputs.forEach( input => input.refresh() );

	}
	setState( enabled, available ) {

		this.state.showTileIndex = enabled;
		this.available = available;
		if ( this.folder ) this.folder.hidden = ! available;
		if ( this.input ) this.input.refresh();

	}
	destroy() {

		this.viewer.map.off( 'render', this.attach );
		if ( this.folder ) this.folder.dispose();

	}

}
