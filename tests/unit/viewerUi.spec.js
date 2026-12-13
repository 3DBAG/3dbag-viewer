import { defineComponent, h } from 'vue';
import { createMemoryHistory } from 'vue-router';
import { render, screen, waitFor } from '@testing-library/vue';
import userEvent from '@testing-library/user-event';
import { createAgent, registerTools } from '@ui-sdk/vue/agent';
import { settle } from '@ui-sdk/core/testing';
import App from '@/App.vue';
import BuildingInformation from '@/components/BuildingInformation.vue';
import SearchBar from '@/components/SearchBar.vue';
import { APP_STATE_KEY, createAppState } from '@/appState';
import { createAppI18n } from '@/locale/i18n';
import { createAppRouter } from '@/router';

const threeViewerSpy = {
	pointCameraToNorth: vi.fn(),
	clearSearchMarker: vi.fn(),
	clearSelection: vi.fn(),
	cancelBuildingSelection: vi.fn(),
	getSearchCamera: vi.fn( () => ( { rdx: 85181, rdy: 446859, ox: 0, oy: 120, oz: 80 } ) ),
	showSearchOutline: vi.fn(),
	selectBuildingById: vi.fn( async () => 'selected' ),
	refitSelectedBuilding: vi.fn(),
	restoreBuildingSelection: vi.fn()
};

vi.mock( '@/components/ThreeViewer.vue', () => ( {
	default: defineComponent( {
		name: 'ThreeViewer',
		props: {
			tilesUrl: { type: String, default: null },
			tileIndexUrl: { type: String, default: null },
			tileIndexEnabled: { type: Boolean, default: false },
			selectedTileId: { type: String, default: null },
			basemapPreset: { type: String, default: '' },
			colormap: { type: Object, default: null },
			locations: { type: Array, default: () => [] },
			documentationEnabled: { type: Boolean, default: false }
		},
		emits: [ 'object-picked', 'tile-picked', 'marker-cleared', 'cam-rotation-z', 'cam-pitch', 'notice' ],
		setup( props, { expose } ) {

			expose( threeViewerSpy );
			return () => h( 'div', {
				'data-testid': 'three-viewer-stub',
				'data-basemap': props.basemapPreset,
				'data-tiles-url': props.tilesUrl,
				'data-tile-index-enabled': String( Boolean( props.tileIndexEnabled ) )
			} );

		}
	} )
} ) );

vi.mock( '@/utils/pdokSearch', async () => {

	const actual = await vi.importActual( '@/utils/pdokSearch' );
	return {
		...actual,
		searchPdok: vi.fn(),
		resolvePdokPlace: vi.fn()
	};

} );

import { resolvePdokPlace, searchPdok } from '@/utils/pdokSearch';

const testManifest = {
	menu: {
		documentation: true,
		dashboard: true,
		feedback: true
	},
	settings: {
		cjloupe: true,
		defaultBasemap: 'openfreemap'
	},
	serviceNotice: {
		title: { en: 'Notice', nl: 'Melding' },
		body: { en: 'Scheduled maintenance', nl: 'Gepland onderhoud' }
	},
	latest: 'v2025.09.03',
	locations: {},
	versions: {
		'v2025.09.03': {
			TILE_INDEX: 'https://data.3dbag.nl/v20250903/tile_index.fgb',
			CityJSON: 'https://data.3dbag.nl/v20250903/tiles/{TID_X}/{TID_Y}/{TID_Z}/tile.city.json',
			GPKG: 'https://data.3dbag.nl/v20250903/tiles/{TID_X}/{TID_Y}/{TID_Z}/tile.gpkg',
			WMS: 'https://data.3dbag.nl/api/BAG3D/wms',
			metadata: 'https://data.3dbag.nl/v20250903/metadata.json',
			Cesium3DTilesets: {
				lod22: 'https://data.3dbag.nl/v20250903/cesium3dtiles/lod22/tileset.json',
				lod13: 'https://data.3dbag.nl/v20250903/cesium3dtiles/lod13/tileset.json'
			}
		}
	}
};

// One bridge per test file as required by ui-sdk agent testing rules.
const agent = createAgent();

async function mountViewer( initialPath = '/en/viewer' ) {

	const i18n = createAppI18n( 'en' );
	const router = createAppRouter( { history: createMemoryHistory(), i18n } );
	await router.push( initialPath );
	await router.isReady();

	const view = render( App, {
		global: {
			plugins: [ router, i18n ],
			provide: {
				[ APP_STATE_KEY ]: createAppState( testManifest )
			}
		}
	} );

	await settle();
	return { ...view, router, i18n };

}

beforeEach( () => {

	vi.clearAllMocks();

} );

describe( 'Viewer UI and ui-sdk agent readiness', () => {

	it( 'exposes named controls in the agent snapshot and lets an agent drive viewer controls', async () => {

		const { router, i18n } = await mountViewer( '/en/viewer' );

		const components = agent
			.snapshot()
			.filter( entry => ! entry.offPage && entry.component !== 'more' );

		for ( const entry of components ) {

			expect( entry.label, `${ entry.component } ${ entry.ref } has no name` ).toBeTruthy();

		}

		const labels = components.map( entry => entry.label );
		for ( const label of [
			'Dismiss service notice',
			'3DBAG',
			'Baselayer',
			'LoD',
			'Downloads',
			'Search the map',
			'Point north'
		] ) {

			expect( labels, `${ label } is missing from the snapshot` ).toContain( label );

		}

		const actResult = await agent.act( {
			steps: [
				{ ref: 'Baselayer', action: 'setValue', args: [ 'Luchtfoto Actueel' ] },
				{ ref: 'LoD', action: 'setValue', args: [ 'LoD 1.3' ] },
				{ ref: 'Point north', action: 'press' },
				{ ref: 'Dismiss service notice', action: 'press' }
			]
		} );
		expect( actResult.ok, actResult.error?.message ).toBe( true );

		await waitFor( () => {

			expect( screen.getByTestId( 'three-viewer-stub' ).dataset.basemap ).toBe( 'luchtfoto' );
			expect( screen.getByTestId( 'three-viewer-stub' ).dataset.tilesUrl ).toContain( 'lod13' );

		} );
		expect( threeViewerSpy.pointCameraToNorth ).toHaveBeenCalledTimes( 1 );
		expect( screen.queryByText( 'Scheduled maintenance' ) ).toBeNull();

		const openDownloads = await agent.act( {
			steps: [
				{ ref: 'Downloads', action: 'toggle' }
			]
		} );
		expect( openDownloads.ok, openDownloads.error?.message ).toBe( true );

		await waitFor( () => {

			expect( screen.getByRole( 'dialog', { name: 'Download data' } ) ).toBeTruthy();
			expect( screen.getByTestId( 'three-viewer-stub' ).dataset.tileIndexEnabled ).toBe( 'true' );

		} );

		const openTabs = agent
			.snapshot()
			.filter( entry => ! entry.offPage && entry.component !== 'more' && entry.component !== 'closed' );
		for ( const entry of openTabs ) {

			expect( entry.label, `${ entry.component } ${ entry.ref } has no name` ).toBeTruthy();

		}

		const switchTab = await agent.act( {
			steps: [
				{ ref: 'Download sections', action: 'select', args: [ 'Webservices & other' ] }
			]
		} );
		expect( switchTab.ok, switchTab.error?.message ).toBe( true );

		await waitFor( () => {

			expect( screen.getByText( 'Webservices' ) ).toBeTruthy();
			expect( router.currentRoute.value.query.download ).toBe( 'other' );

		} );

		const closeDownloads = await agent.act( {
			steps: [
				{ ref: 'Download data', action: 'close' }
			]
		} );
		expect( closeDownloads.ok, closeDownloads.error?.message ).toBe( true );

		await waitFor( () => {

			expect( screen.queryByRole( 'dialog', { name: 'Download data' } ) ).toBeNull();

		} );

		const switchLocale = await agent.act( {
			steps: [
				{ ref: '3DBAG', action: 'open' },
				{ ref: 'Language', action: 'setValue', args: [ 'Nederlands' ] }
			]
		} );
		expect( switchLocale.ok, switchLocale.error?.message ).toBe( true );

		await waitFor( () => {

			expect( i18n.global.locale.value ).toBe( 'nl' );

		} );

	} );

	it( 'supports keyboard interaction on toolbar toggle and download dialog close', async () => {

		const user = userEvent.setup();
		await mountViewer( '/en/viewer?download=tiles&tid=10-500-200' );

		expect( screen.getByRole( 'dialog', { name: 'Download data' } ) ).toBeTruthy();
		expect( screen.getByText( '10-500-200' ) ).toBeTruthy();
		expect( screen.getByRole( 'link', { name: /^CityJSON/i } ) ).toBeTruthy();

		const closeButton = screen.getByRole( 'button', { name: 'Close downloads' } );
		await user.click( closeButton );

		await waitFor( () => {

			expect( screen.queryByRole( 'dialog', { name: 'Download data' } ) ).toBeNull();

		} );

		const downloadsToggle = screen.getByRole( 'button', { name: 'Downloads' } );
		downloadsToggle.focus();
		await user.keyboard( ' ' );

		await waitFor( () => {

			expect( screen.getByRole( 'dialog', { name: 'Download data' } ) ).toBeTruthy();

		} );

	} );

	it( 'registers WebMCP tools via registerTools', async () => {

		await mountViewer( '/en/viewer' );

		const tools = new Map();
		Object.assign( document, {
			modelContext: {
				registerTool: async tool => {

					tools.set( tool.name, tool );

				}
			}
		} );

		const unregister = registerTools( agent, { allow: () => true } );
		expect( tools.has( 'snapshot' ) ).toBe( true );
		expect( await tools.get( 'snapshot' ).execute( {} ) ).toBeInstanceOf( Array );
		unregister();
		delete document.modelContext;

	} );

} );

describe( 'BuildingInformation', () => {

	it( 'opens attributes popover, renders attributes, reports issues, and closes on Escape', async () => {

		const user = userEvent.setup();
		const i18n = createAppI18n( 'en' );
		const router = createAppRouter( { history: createMemoryHistory(), i18n } );
		await router.push( '/en/viewer' );
		await router.isReady();

		const onReport = vi.fn();
		render( BuildingInformation, {
			props: {
				building: {
					height: 12.34,
					heightReference: 'OBJECT_MIN_VERTEX',
					azimuthAngle: 45.6,
					attributes: {
						identificatie: 'NL.IMBAG.Pand.0503100000000001',
						bouwjaar: 1998
					}
				},
				onReportData: onReport
			},
			global: {
				plugins: [ router, i18n ]
			}
		} );

		expect( screen.getByText( '12.3' ) ).toBeTruthy();
		expect( screen.getByText( '45.6' ) ).toBeTruthy();

		const trigger = screen.getByRole( 'button', { name: 'Attributes' } );
		await user.click( trigger );

		expect( screen.getByText( 'NL.IMBAG.Pand.0503100000000001' ) ).toBeTruthy();
		expect( screen.getByText( '1998' ) ).toBeTruthy();

		await user.click( screen.getByRole( 'button', { name: 'Report a problem with this building' } ) );
		expect( onReport ).toHaveBeenCalledTimes( 1 );

		await user.keyboard( '{Escape}' );
		await waitFor( () => {

			expect( screen.queryByText( 'NL.IMBAG.Pand.0503100000000001' ) ).toBeNull();
			expect( document.activeElement ).toBe( trigger );

		} );

	} );

} );

describe( 'SearchBar', () => {

	it( 'searches PDOK asynchronously, selects a result on Enter, and recovers from errors', async () => {

		const user = userEvent.setup();
		const i18n = createAppI18n( 'en' );

		searchPdok.mockResolvedValueOnce( [
			{ id: 'adr-1', type: 'adres', label: 'Julianalaan 134, Delft' }
		] );
		resolvePdokPlace.mockResolvedValueOnce( {
			x: 85181,
			y: 446859,
			pandId: '0503100000000001',
			outline: null
		} );

		const onSelectPlace = vi.fn();
		const onClearPlace = vi.fn();

		render( SearchBar, {
			props: {
				selectedLabel: '',
				onSelectPlace,
				onClearPlace
			},
			global: {
				plugins: [ i18n ]
			}
		} );

		const input = screen.getByRole( 'combobox', { name: 'Search the map' } );
		await user.click( input );
		await user.type( input, 'Julianalaan' );

		await waitFor( () => {

			expect( searchPdok ).toHaveBeenCalledWith( 'Julianalaan', expect.any( AbortSignal ) );
			expect( screen.getByText( 'Julianalaan 134, Delft' ) ).toBeTruthy();

		} );

		await user.keyboard( '{Enter}' );

		await waitFor( () => {

			expect( resolvePdokPlace ).toHaveBeenCalled();
			expect( onSelectPlace ).toHaveBeenCalledWith( expect.objectContaining( {
				label: 'Julianalaan 134, Delft',
				pandId: '0503100000000001'
			} ) );

		} );

		searchPdok.mockRejectedValueOnce( new Error( 'network' ) );
		await user.clear( input );
		await user.type( input, 'Rotterdam' );

		await waitFor( () => {

			expect( screen.getByText( 'Search could not be completed.' ) ).toBeTruthy();
			expect( screen.getByRole( 'button', { name: 'Retry' } ) ).toBeTruthy();

		} );

	} );

} );
