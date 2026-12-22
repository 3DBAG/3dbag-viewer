import { defineComponent, h, nextTick } from 'vue';
import { createMemoryHistory } from 'vue-router';
import { render, screen, waitFor, within } from '@testing-library/vue';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/vue/agent';
import { settle } from '@ui-sdk/core/testing';
import App from '@/App.vue';
import AppMenu from '@/components/AppMenu.vue';
import BuildingInformation from '@/components/BuildingInformation.vue';
import SearchBar from '@/components/SearchBar.vue';
import { APP_STATE_KEY, createAppState } from '@/appState';
import { appConfig } from '@/config';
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
	restoreBuildingSelection: vi.fn(),
	zoomOutToWholeTile: vi.fn(),
	focusSelectedTile: vi.fn()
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
		emits: [ 'object-picked', 'tile-picked', 'tile-view-actions', 'marker-cleared', 'cam-rotation-z', 'cam-pitch', 'notice' ],
		setup( props, { emit, expose } ) {

			threeViewerSpy.emitNotice = notice => emit( 'notice', notice );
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
		resolvePdokPlace: vi.fn(),
		fetchPandAddresses: vi.fn( async () => ( { total: 0, address: '' } ) )
	};

} );

import { fetchPandAddresses, resolvePdokPlace, searchPdok } from '@/utils/pdokSearch';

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
			OGCAPI: 'https://api.3dbag.nl/',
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

async function mountViewer( initialPath = '/en/viewer', customManifest = testManifest ) {

	const i18n = createAppI18n( 'en' );
	const router = createAppRouter( { history: createMemoryHistory(), i18n } );
	await router.push( initialPath );
	await router.isReady();

	const view = render( App, {
		global: {
			plugins: [ router, i18n ],
			provide: {
				[ APP_STATE_KEY ]: createAppState( customManifest )
			}
		}
	} );

	await settle();
	return { ...view, router, i18n };

}

beforeEach( () => {

	vi.clearAllMocks();
	localStorage.clear();

} );

describe( 'Viewer UI and ui-sdk agent readiness', () => {

	it( 'skips brief building loads and shows a notice when loading continues', async () => {

		await mountViewer();
		const loading = { visible: true, key: 'viewer.loadingBuildings' };
		const message = 'Loading 3D buildings…';

		vi.useFakeTimers();
		try {

			threeViewerSpy.emitNotice( loading );
			await vi.advanceTimersByTimeAsync( 100 );
			expect( screen.queryByText( message ) ).toBeNull();
			threeViewerSpy.emitNotice( { visible: true, key: 'viewer.zoomInForBuildings' } );
			await vi.advanceTimersByTimeAsync( 250 );
			expect( screen.getByText( 'Zoom in to make the 3D buildings visible.' ) ).toBeTruthy();

			threeViewerSpy.emitNotice( loading );
			await vi.advanceTimersByTimeAsync( 150 );
			threeViewerSpy.emitNotice( loading );
			await vi.advanceTimersByTimeAsync( 100 );
			expect( screen.getByText( message ) ).toBeTruthy();

			threeViewerSpy.emitNotice( { visible: false } );
			await nextTick();
			expect( screen.queryByText( message ) ).toBeNull();

		} finally {

			vi.useRealTimers();

		}

	} );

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
			'Language',
			'Baselayer',
			'LoD',
			'Get data',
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
				{ ref: 'Get data', action: 'open' },
				{ ref: 'Tiles', action: 'press' }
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
				{ ref: 'Download sections', action: 'select', args: [ 'Webservices' ] }
			]
		} );
		expect( switchTab.ok, switchTab.error?.message ).toBe( true );

		await waitFor( () => {

			expect( screen.getByRole( 'heading', { name: 'Webservices' } ) ).toBeTruthy();
			expect( router.currentRoute.value.query.download ).toBe( 'webservices' );

		} );

		expect( screen.getByRole( 'heading', { name: '3D Features API' } ) ).toBeTruthy();
		expect( screen.getByRole( 'link', { name: 'Open URL in new tab 3D Features API' } ).href ).toBe( 'https://api.3dbag.nl/latest/features' );
		expect( screen.getByText( /for visualisation at different levels of detail/ ) ).toBeTruthy();

		const downloads = within( screen.getByRole( 'dialog', { name: 'Download data' } ) );
		expect( downloads.getByLabelText( 'NL (Nederlands)' ) ).toBeTruthy();
		const switchLocale = await agent.act( {
			steps: [
				{ ref: 'Language', action: 'setValue', args: [ 'NL' ] }
			]
		} );
		expect( switchLocale.ok, switchLocale.error?.message ).toBe( true );

		await waitFor( () => {

			expect( i18n.global.locale.value ).toBe( 'nl' );
			expect( localStorage.getItem( '3dbag-locale' ) ).toBe( 'nl' );
			expect( router.currentRoute.value.query ).toMatchObject( { basemap: 'luchtfoto', lod: 'lod13', download: 'webservices' } );

		} );

		const closeDownloads = await agent.act( {
			steps: [
				{ ref: 'Gegevens downloaden', action: 'close' }
			]
		} );
		expect( closeDownloads.ok, closeDownloads.error?.message ).toBe( true );

		await waitFor( () => {

			expect( screen.queryByRole( 'dialog', { name: 'Gegevens downloaden' } ) ).toBeNull();

		} );

	} );

	it( 'keeps the chosen mobile download format when switching tiles', async ( { onTestFinished } ) => {

		vi.stubGlobal( 'matchMedia', () => ( { matches: true, addEventListener() {}, removeEventListener() {} } ) );
		onTestFinished( () => vi.unstubAllGlobals() );
		const user = userEvent.setup();
		const { router } = await mountViewer( '/en/viewer?download=tiles&tid=10-500-200' );
		await user.click( screen.getByRole( 'combobox', { name: 'Format' } ) );
		await user.click( await screen.findByRole( 'option', { name: 'GPKG' } ) );
		await router.push( '/en/viewer?download=tiles&tid=10-501-201' );

		const link = screen.getByRole( 'link', { name: /^GPKG/ } );
		expect( link.href ).toContain( '/tiles/10/501/201/tile.gpkg' );
		await user.click( screen.getByRole( 'button', { name: 'Copy URL GPKG' } ) );
		expect( await navigator.clipboard.readText() ).toBe( link.href );

	} );

	it( 'supports Zoom to tile and keyboard navigation in the download dialog', async () => {

		const user = userEvent.setup();
		await mountViewer( '/en/viewer?download=tiles&tid=10-500-200' );
		expect( screen.getByRole( 'dialog', { name: 'Download data' } ) ).toBeTruthy();
		expect( screen.getByText( '10-500-200' ) ).toBeTruthy();
		expect( screen.getByRole( 'link', { name: /^CityJSON/i } ) ).toBeTruthy();
		await user.click( screen.getByRole( 'button', { name: 'Copy URL CityJSON' } ) );
		expect( await navigator.clipboard.readText() ).toBe( 'https://data.3dbag.nl/v20250903/tiles/10/500/200/tile.city.json' );

		const result = await agent.act( { steps: [ { ref: 'Zoom to tile', action: 'press' } ] } );
		expect( result.ok, result.error?.message ).toBe( true );
		expect( threeViewerSpy.focusSelectedTile ).toHaveBeenCalledTimes( 1 );

		const closeButton = screen.getByRole( 'button', { name: 'Close downloads' } );
		await user.click( closeButton );

		await waitFor( () => {

			expect( screen.queryByRole( 'dialog', { name: 'Download data' } ) ).toBeNull();

		} );

		const downloadsTrigger = screen.getByRole( 'button', { name: 'Get data' } );
		downloadsTrigger.focus();
		await user.keyboard( '{ArrowDown}' );
		const tilesOption = await screen.findByRole( 'button', { name: 'Tiles' } );
		await waitFor( () => expect( document.activeElement ).toBe( tilesOption ) );
		await user.keyboard( '{Enter}' );

		await waitFor( () => {

			expect( screen.getByRole( 'dialog', { name: 'Download data' } ) ).toBeTruthy();

		} );

		await user.click( screen.getByRole( 'button', { name: 'Get data' } ) );
		await user.click( await screen.findByRole( 'button', { name: 'Exit data mode' } ) );
		await waitFor( () => {

			expect( screen.queryByRole( 'dialog', { name: 'Download data' } ) ).toBeNull();

		} );

	} );

	it( 'tracks short download sections in both directions on tall screens', async () => {

		await mountViewer( '/en/viewer?download=webservices', {
			...testManifest,
			versions: {
				...testManifest.versions,
				'v2024.12.16': { archive_public: true, metadata: 'https://archive.3dbag.nl/metadata.json' }
			}
		} );
		const panel = screen.getByRole( 'tabpanel' );
		Object.defineProperties( panel, {
			clientHeight: { value: 1000 },
			scrollHeight: { value: 1400 }
		} );
		for ( const [ id, offset ] of Object.entries( { webservices: 0, other: 550, archive: 910, terms: 1200 } ) ) {

			const section = panel.querySelector( '#download-section-' + id );
			section.getBoundingClientRect = () => ( { top: offset - panel.scrollTop } );

		}

		for ( const [ top, name ] of [
			[ 0, 'Webservices' ], [ 200, 'Full dataset' ], [ 330, 'Previous releases' ],
			[ 400, 'Terms of use' ], [ 330, 'Previous releases' ], [ 200, 'Full dataset' ], [ 0, 'Webservices' ]
		] ) {

			panel.scrollTop = top;
			panel.dispatchEvent( new Event( 'scroll' ) );
			await nextTick();
			expect( screen.getByRole( 'tab', { name, selected: true } ) ).toBeTruthy();

		}

	} );

	it( 'opens the archive from Get data and from the legacy previous releases link', async () => {

		const url = 'https://archive.3dbag.nl/v20250903/3dbag_nl.gpkg.zip';
		const { router } = await mountViewer( '/en/viewer', {
			latest: 'current',
			versions: {
				current: {},
				empty: { archive_public: true },
				'v2025.09.03': { archive_public: true, GPKG_DUMP: { url } }
			}
		} );

		const result = await agent.act( {
			steps: [
				{ ref: 'Get data', action: 'open' },
				{ ref: 'Previous releases', action: 'press' }
			]
		} );
		expect( result.ok, result.error?.message ).toBe( true );
		expect( router.currentRoute.value.query.download ).toBe( 'archive' );
		expect( screen.getByRole( 'tab', { name: 'Previous releases', selected: true } ) ).toBeTruthy();
		expect( screen.queryByRole( 'tab', { name: 'Full dataset' } ) ).toBeNull();
		expect( screen.getByRole( 'link', { name: 'GPKG' } ).getAttribute( 'href' ) ).toBe( url );
		expect( screen.getAllByRole( 'columnheader' ).map( cell => cell.textContent.trim() ) ).toEqual( [ 'Version', 'National GPKG' ] );
		expect( screen.getAllByRole( 'row' ) ).toHaveLength( 2 );

		const scrollTo = vi.spyOn( window, 'scrollTo' ).mockImplementation( () => {} );
		await router.push( '/en/download#downloads-versions-dump' );
		await settle();
		scrollTo.mockRestore();
		expect( router.currentRoute.value.query.download ).toBe( 'archive' );

	} );

	it( 'hides unavailable download tabs and tile picking when the manifest has no tile index', async () => {

		const user = userEvent.setup();
		const manifestWithoutTileIndex = {
			menu: {
				documentation: false,
				dashboard: false,
				feedback: false
			},
			latest: 'minimal',
			versions: {
				minimal: {
					Cesium3DTilesets: {
						lod22: 'https://data.3dbag.nl/minimal/tileset.json'
					}
				}
			}
		};

		const view = await mountViewer( '/en/viewer', manifestWithoutTileIndex );
		await user.click( screen.getByRole( 'button', { name: 'Get data' } ) );

		expect( await screen.findByRole( 'button', { name: 'Webservices' } ) ).toBeTruthy();
		expect( screen.getByRole( 'button', { name: 'Terms of use' } ) ).toBeTruthy();
		expect( screen.queryByRole( 'button', { name: 'Tiles' } ) ).toBeNull();
		expect( screen.queryByRole( 'button', { name: 'Full dataset' } ) ).toBeNull();

		view.unmount();

		await mountViewer( '/en/viewer?download=tiles&tid=10-500-200', manifestWithoutTileIndex );
		expect( screen.getByRole( 'dialog', { name: 'Download data' } ) ).toBeTruthy();
		expect( screen.getByTestId( 'three-viewer-stub' ).dataset.tileIndexEnabled ).toBe( 'false' );
		expect( screen.getByRole( 'heading', { name: 'Webservices' } ) ).toBeTruthy();
		expect( screen.queryByRole( 'tab', { name: 'Tiles' } ) ).toBeNull();
		expect( screen.queryByRole( 'tab', { name: 'Full dataset' } ) ).toBeNull();

	} );

} );

describe( 'AppMenu', () => {

	it( 'opens the dashboard in the current locale using the configured Dash endpoint', async () => {

		const user = userEvent.setup();
		const { router } = await mountViewer( '/nl/viewer' );

		await user.click( screen.getByRole( 'button', { name: '3DBAG' } ) );
		await user.click( await screen.findByRole( 'link', { name: 'Dashboard' } ) );

		const frame = await screen.findByTitle( '3DBAG Dashboard' );
		expect( router.currentRoute.value.path ).toBe( '/nl/dashboard' );
		expect( frame.src ).toBe( appConfig.dashboardUrl + '/dashboard/' );

	} );

	it( 'navigates the menu by keyboard and opens the localized About dialog', async () => {

		const user = userEvent.setup();
		const i18n = createAppI18n( 'en' );
		const router = createAppRouter( { history: createMemoryHistory(), i18n } );
		await router.push( '/en/viewer' );
		await router.isReady();

		render( AppMenu, {
			global: {
				plugins: [ router, i18n ],
				provide: {
					[ APP_STATE_KEY ]: createAppState( testManifest )
				}
			}
		} );

		const trigger = screen.getByRole( 'button', { name: '3DBAG' } );
		trigger.focus();
		await user.keyboard( '{ArrowDown}' );

		const docs = await screen.findByRole( 'link', { name: 'Documentation' } );
		const notes = screen.getByRole( 'link', { name: 'Dataset v2025.09.03 What’s new?' } );
		expect( notes.href ).toBe( appConfig.docsUrl + '/en/overview/release_notes/#20250903' );
		await waitFor( () => expect( document.activeElement ).toBe( docs ) );

		await user.keyboard( '{ArrowDown}' );
		expect( document.activeElement ).toBe( screen.getByRole( 'link', { name: 'Give feedback' } ) );

		await user.keyboard( '{ArrowDown}' );
		expect( document.activeElement ).toBe( screen.getByRole( 'link', { name: 'Dashboard' } ) );

		await user.keyboard( '{End}' );
		expect( document.activeElement ).toBe( notes );

		await user.keyboard( '{ArrowDown}' );
		expect( document.activeElement ).toBe( docs );

		await user.keyboard( '{ArrowUp}' );
		expect( document.activeElement ).toBe( notes );

		await user.keyboard( '{Home}' );
		expect( document.activeElement ).toBe( docs );

		await user.keyboard( '{Escape}' );
		await waitFor( () => expect( document.activeElement ).toBe( trigger ) );

		await user.keyboard( '{ArrowDown}{End}{ArrowUp>4/}{Enter}' );
		const dialog = within( await screen.findByRole( 'dialog', { name: 'About 3DBAG' } ) );
		expect( dialog.getByRole( 'link', { name: 'CC BY 4.0' } ).closest( 'p' ).previousElementSibling ).toBeNull();
		const credits = dialog.getByRole( 'link', { name: 'tudelft3d' } ).closest( 'p' );
		expect( credits.querySelectorAll( 'a img' ) ).toHaveLength( 2 );
		expect( credits.parentElement.lastElementChild ).toBe( credits );
		expect( dialog.getByRole( 'link', { name: 'open-source software' } ).getAttribute( 'href' ) ).toBe( 'https://github.com/3DBAG' );
		expect( dialog.getByRole( 'link', { name: '3DBAG Innovation Platform' } ).getAttribute( 'href' ) ).toBe( appConfig.innovationUrl + '/en/about/' );
		for ( const [ name, url ] of Object.entries( {
			BAG: 'https://www.kadaster.nl/zakelijk/registraties/basisregistraties/bag',
			AHN: 'https://www.ahn.nl/',
			ERC: 'https://erc.europa.eu/',
			NWO: 'https://www.nwo.nl/',
			AMS: 'https://www.ams-institute.org/',
			Kadaster: 'https://www.kadaster.nl/'
		} ) ) {

			expect( dialog.getByRole( 'link', { name } ).getAttribute( 'href' ) ).toBe( url );

		}

		await router.push( '/nl/viewer' );
		const dutchDialog = within( await screen.findByRole( 'dialog', { name: 'Over 3DBAG' } ) );
		expect( dutchDialog.getByRole( 'link', { name: '3DBAG Innovatie Platform' } ).getAttribute( 'href' ) ).toBe( appConfig.innovationUrl + '/about/' );

	} );

} );

describe( 'BuildingInformation', () => {

	it( 'opens attributes popover by default, renders attributes, reports issues, and closes on Escape', async () => {

		const user = userEvent.setup();
		const i18n = createAppI18n( 'en' );
		const router = createAppRouter( { history: createMemoryHistory(), i18n } );
		await router.push( '/en/viewer' );
		await router.isReady();

		fetchPandAddresses.mockResolvedValueOnce( {
			total: 3,
			address: 'Julianalaan 134, 2628 BL Delft'
		} );

		const onReport = vi.fn();
		const onUpdateOpen = vi.fn();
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
				onReportData: onReport,
				'onUpdate:open': onUpdateOpen
			},
			global: {
				plugins: [ router, i18n ]
			}
		} );

		expect( screen.getByText( '12.3' ) ).toBeTruthy();
		expect( screen.getByText( '45.6' ) ).toBeTruthy();

		const trigger = screen.getByRole( 'button', { name: 'Attributes' } );
		expect( screen.getByText( '0503100000000001' ) ).toBeTruthy();
		expect( screen.getByRole( 'link', { name: 'Open in BAG Viewer' } ).getAttribute( 'href' ) )
			.toBe( 'https://bagviewer.kadaster.nl/lvbag/bag-viewer/?objectId=0503100000000001' );
		expect( await screen.findByText( 'Julianalaan 134, 2628 BL Delft' ) ).toBeTruthy();
		expect( screen.getByText( '(+2)' ) ).toBeTruthy();
		expect( screen.getByText( '1998' ) ).toBeTruthy();

		await user.click( screen.getByRole( 'button', { name: 'Report a problem with this building' } ) );
		expect( onReport ).toHaveBeenCalledTimes( 1 );

		await user.keyboard( '{Escape}' );
		await waitFor( () => {

			expect( screen.queryByText( '0503100000000001' ) ).toBeNull();
			expect( document.activeElement ).toBe( trigger );

		} );
		expect( onUpdateOpen ).toHaveBeenLastCalledWith( false );

		await user.click( trigger );
		expect( screen.getByText( '0503100000000001' ) ).toBeTruthy();
		expect( onUpdateOpen ).toHaveBeenLastCalledWith( true );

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

describe( 'release labels', () => {

	it( 'keeps the preview label after dismissing maintenance and warns on downloads in both languages', async () => {
		const originalTitle = document.title;
		const icon = document.createElement( 'link' );
		icon.rel = 'icon';
		document.head.append( icon );
		Object.assign( appConfig, {
			environment: 'staging', edition: 'v2.0', productionWebUrl: 'https://published.example'
		} );
		try {
			const { router } = await mountViewer();
			await userEvent.setup().click( screen.getByRole( 'button', { name: 'Dismiss service notice' } ) );
			expect( screen.queryByText( 'Scheduled maintenance' ) ).toBeNull();
			expect( screen.getByText( 'Preview release · v2.0' ) ).toBeTruthy();
			expect( screen.getByRole( 'link', { name: 'Open the published edition' } ).href ).toBe( 'https://published.example/' );
			expect( document.title ).toBe( '[STAGING] 3DBAG Viewer' );
			expect( icon.getAttribute( 'href' ) ).toBe( '/favicon-staging.svg' );

			await router.push( '/en/viewer?download=webservices' );
			expect( await screen.findByText( /Files and services can change/ ) ).toBeTruthy();
			await router.push( '/nl/viewer?download=webservices' );
			expect( await screen.findByText( /Bestanden en diensten kunnen/ ) ).toBeTruthy();
			expect( screen.getByText( 'Voorlopige versie · v2.0' ) ).toBeTruthy();
		} finally {
			document.title = originalTitle;
			icon.remove();
			delete appConfig.environment;
			delete appConfig.edition;
			delete appConfig.productionWebUrl;
		}
	} );

	it( 'leaves ordinary downloads unlabelled', async () => {
		await mountViewer( '/en/viewer?download=webservices' );
		expect( screen.queryByText( /Preview release|Files and services can change/ ) ).toBeNull();
		expect( document.title ).not.toContain( '[STAGING]' );
	} );
} );
