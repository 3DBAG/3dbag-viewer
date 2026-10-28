export class TileIndexDebugControl {

	constructor( viewer, onChange ) {

		this.viewer = viewer;
		this.state = { showTileIndex: false };
		this.available = false;
		this.folder = null;
		this.input = null;
		// vimoc creates its pane when the custom map layer is added.
		this.attach = () => {

			if ( ! viewer.pane || this.folder ) return;
			this.folder = viewer.pane.addFolder( { title: '3DBAG', expanded: true } );
			this.folder.hidden = ! this.available;
			this.input = this.folder.addInput( this.state, 'showTileIndex', { label: 'Tile index' } )
				.on( 'change', onChange );
			viewer.map.off( 'render', this.attach );

		};
		viewer.map.on( 'render', this.attach );
		this.attach();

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
