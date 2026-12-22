import { createAppState } from '@/appState';
import underpasses from '@/assets/manifest-underpasses.json';
import defaultManifest from '@manifest';
import {
	getActiveColormap,
	getAuxiliaryFiles,
	getBoundary,
	getColormapConfig,
	getGpkgDump,
	getLodOptions,
	getServiceNotice,
	getTileFormats,
	getTilesetSources,
	getVisibleAttributes,
	getWebServiceRows,
	isDefinedUrl,
	normalizeMenu,
	normalizeSettings
} from '@/utils/manifest';

describe( 'manifest configuration', () => {
	it( 'uses backwards-compatible menu defaults and accepts explicit flags', () => {

		expect( normalizeMenu() ).toEqual( {
			documentation: true,
			dashboard: false,
			feedback: true,
		} );
		expect( normalizeMenu( {
			menu: {
				documentation: false,
				dashboard: true,
				feedback: false,
			},
		} ) ).toEqual( {
			documentation: false,
			dashboard: true,
			feedback: false,
		} );

	} );

	it( 'defaults optional root settings off and accepts explicit feature flags', () => {

		expect( normalizeSettings() ).toEqual( { cjloupe: false, defaultBasemap: 'openfreemap' } );
		expect( normalizeSettings( { settings: { cjloupe: true } } ) ).toEqual( { cjloupe: true, defaultBasemap: 'openfreemap' } );
		expect( normalizeSettings( { settings: { cjloupe: 'true' } } ) ).toEqual( { cjloupe: false, defaultBasemap: 'openfreemap' } );

	} );

	it( 'shows a service notice only when its manifest body is configured', () => {

		expect( getServiceNotice() ).toBeNull();
		expect( getServiceNotice( { serviceNotice: { title: 'Maintenance' } } ) ).toBeNull();
		expect( getServiceNotice( { serviceNotice: { body: '   ' } } ) ).toBeNull();
		expect( getServiceNotice( {
			serviceNotice: {
				title: { en: ' Maintenance ', nl: ' Onderhoud ' },
				body: { en: ' Back soon ', nl: ' Zo terug ' },
				releaseNotesUrl: {
					en: ' https://docs.3dbag.nl/en/overview/release_notes/#20261215 ',
					nl: ' https://docs.3dbag.nl/nl/overview/release_notes/#20261215 '
				}
			}
		} ) ).toEqual( {
			title: { en: 'Maintenance', nl: 'Onderhoud' },
			body: { en: 'Back soon', nl: 'Zo terug' },
			releaseNotesUrl: {
				en: 'https://docs.3dbag.nl/en/overview/release_notes/#20261215',
				nl: 'https://docs.3dbag.nl/nl/overview/release_notes/#20261215'
			}
		} );
		expect( getServiceNotice( { serviceNotice: { body: 'Maintenance in progress' } } ) ).toEqual( {
			title: null,
			body: 'Maintenance in progress'
		} );

	} );

	it( 'accepts supported default basemaps and falls back for invalid configuration', () => {

		for ( const defaultBasemap of [ 'openfreemap', 'luchtfoto' ] ) {

			expect( normalizeSettings( { settings: { defaultBasemap } } ).defaultBasemap ).toBe( defaultBasemap );

		}
		for ( const defaultBasemap of [ undefined, null, '', 'unknown', true, {} ] ) {

			expect( normalizeSettings( { settings: { defaultBasemap } } ).defaultBasemap ).toBe( 'openfreemap' );

		}
		expect( normalizeSettings( { settings: null } ).defaultBasemap ).toBe( 'openfreemap' );

	} );

	it( 'supports a minimal experimental-only manifest', () => {

		const manifest = {
			menu: {
				documentation: false,
				dashboard: false,
				feedback: false,
			},
			latest: 'experiment',
			versions: {
				experiment: {
					Cesium3DTilesets: {
						lod22: 'https://example.test/experiment/tileset.json',
					},
				},
			},
		};
		const version = manifest.versions[ manifest.latest ];

		expect( normalizeMenu( manifest ) ).toEqual( {
			documentation: false,
			dashboard: false,
			feedback: false,
		} );
		expect( getWebServiceRows( version ).map( row => row.key ) ).toEqual( [ '3dtiles-lod22' ] );
		expect( getTileFormats( version ) ).toEqual( [] );

	} );

	it( 'normalizes a per-version visible attribute allowlist', () => {

		expect( getVisibleAttributes() ).toBeNull();
		expect( getVisibleAttributes( { visible_attributes: null } ) ).toBeNull();
		expect( getVisibleAttributes( {
			visible_attributes: [ ' identificatie ', 'status', 'status', '', null ]
		} ) ).toEqual( [ 'identificatie', 'status' ] );
		expect( getVisibleAttributes( { visible_attributes: [] } ) ).toEqual( [] );

	} );

	it( 'ignores invalid menu values instead of disabling features accidentally', () => {

		expect( normalizeMenu( {
			menu: {
				documentation: 'false',
				dashboard: null,
			},
		} ) ).toEqual( {
			documentation: true,
			dashboard: false,
			feedback: true,
		} );
		expect( normalizeMenu( { menu: null } ) ).toEqual( {
			documentation: true,
			dashboard: false,
			feedback: true,
		} );

	} );

	it( 'prefers Cesium tilesets and filters missing LoDs', () => {

		const version = {
			Cesium3DTilesets: {
				lod22: 'https://example.test/cesium/tileset.json',
				lod13: '',
			},
			'3DTilesets': {
				lod12: 'https://example.test/legacy/tileset.json',
			},
		};

		expect( getTilesetSources( version ) ).toEqual( {
			lod22: 'https://example.test/cesium/tileset.json',
		} );
		expect( getLodOptions( version ) ).toEqual( {
			lod22: { name: 'LoD 2.2', icon: 'lod22' },
		} );

	} );

	it( 'orders available legacy tilesets by LoD preference', () => {

		const version = {
			'3DTilesets': {
				lod12: 'https://example.test/lod12/tileset.json',
				lod13: 'https://example.test/lod13/tileset.json',
				custom: 'https://example.test/custom/tileset.json',
			},
		};

		expect( getTilesetSources( version ) ).toEqual( version[ '3DTilesets' ] );
		expect( Object.keys( getLodOptions( version ) ) ).toEqual( [ 'lod13', 'lod12' ] );

	} );

	it( 'derives only defined per-tile formats from a partial version', () => {

		const formats = getTileFormats( {
			CityJSON: 'https://example.test/{TID_X}.json',
			CityJSONL: 'https://example.test/{TID_X}.jsonl',
			OBJ: '   ',
			IFC: null,
		} );

		expect( formats ).toEqual( [
			{ key: 'CityJSON', hashProperty: 'cj_sha256' },
			{ key: 'CityJSONL', hashProperty: 'cjseq_sha256' },
		] );
		expect( isDefinedUrl( 'https://example.test/data' ) ).toBe( true );
		expect( isDefinedUrl( undefined ) ).toBe( false );

	} );

	it( 'handles a version without any supported sources', () => {

		expect( getTilesetSources( {} ) ).toEqual( {} );
		expect( getLodOptions( {} ) ).toEqual( {} );
		expect( getTileFormats( {} ) ).toEqual( [] );
		expect( getWebServiceRows( {} ) ).toEqual( [] );
		expect( getAuxiliaryFiles( {} ) ).toEqual( [] );
		expect( getGpkgDump( {} ) ).toBeNull();

	} );

	it( 'derives only web services and auxiliary files that are defined', () => {

		const version = {
			WMS: 'https://example.test/wms?service=WMS',
			WFS: '',
			metadata: 'https://example.test/metadata.json',
			missing_buildings: 'https://example.test/missing.txt',
			GPKG_DUMP: {
				url: 'https://example.test/all.gpkg.zip',
			},
			Cesium3DTilesets: {
				lod22: 'https://example.test/tileset.json',
			},
		};

		expect( getWebServiceRows( version ).map( row => row.key ) ).toEqual( [ 'WMS', '3dtiles-lod22' ] );
		expect( getWebServiceRows( version )[ 0 ].href ).toBe( 'https://example.test/wms?service=WMS&request=getcapabilities' );
		expect( getAuxiliaryFiles( version ).map( file => file.key ) ).toEqual( [ 'metadata', 'missing_buildings' ] );
		expect( getGpkgDump( version ) ).toEqual( version.GPKG_DUMP );

	} );

	it( 'normalizes multiple named colormaps and ignores invalid maps and values', () => {

		expect( getColormapConfig() ).toBeNull();
		expect( getColormapConfig( {
			colormaps: {
				toolbar: true,
				default: 'underpasses',
				maps: {
					source: {
						attribute: 'b3_pw_bron',
						name: 'Point cloud source',
						title: { en: 'Point cloud source', nl: 'Puntwolkbron' },
						other: '#ccc',
						values: {
							ahn3: '#0072B2',
							ahn4: { color: '#E69F00', label: 'AHN4' },
							bad: 'blue'
						}
					},
					underpasses: {
						attribute: 'add_underpass_success',
						name: { en: 'Underpasses', nl: 'Onderdoorgangen' },
						other: { color: '#ccc', label: { en: 'Missing', nl: 'Ontbreekt' } },
						values: [
							{ value: 1, color: '#009E73', label: 'yes' },
							{ value: 0, color: '#0072B2', label: 'no' }
						]
					},
					invalid: { attribute: 'missing-values' }
				}
			}
		} ) ).toEqual( {
			toolbar: true,
			default: 'underpasses',
			maps: {
				source: {
					attribute: 'b3_pw_bron',
					name: 'Point cloud source',
					title: { en: 'Point cloud source', nl: 'Puntwolkbron' },
					icon: 'palette',
					other: '#cccccc',
					otherLabel: 'other',
					values: [
						{ value: 'ahn3', color: '#0072B2', label: 'ahn3' },
						{ value: 'ahn4', color: '#E69F00', label: 'AHN4' }
					]
				},
				underpasses: {
					attribute: 'add_underpass_success',
					name: { en: 'Underpasses', nl: 'Onderdoorgangen' },
					title: 'add_underpass_success',
					icon: 'palette',
					other: '#cccccc',
					otherLabel: { en: 'Missing', nl: 'Ontbreekt' },
					values: [
						{ value: 1, color: '#009E73', label: 'yes' },
						{ value: 0, color: '#0072B2', label: 'no' }
					]
				}
			}
		} );

	} );

	it( 'defaults to an always-on first colormap when toolbar settings are absent or invalid', () => {

		const config = getColormapConfig( {
			colormaps: {
				default: 'unknown',
				maps: {
					first: {
						attribute: 'height',
						values: { tall: '#0072B2' }
					}
				}
			}
		} );

		expect( config.toolbar ).toBe( false );
		expect( config.default ).toBe( 'first' );
		expect( Object.keys( config.maps ) ).toEqual( [ 'first' ] );
		expect( getActiveColormap( config, '__none__' ) ).toBe( config.maps.first );
		expect( getActiveColormap( { ...config, toolbar: true }, '__none__' ) ).toBeNull();

	} );

	it( 'returns optional root boundary GeoJSON polygons and falls back cleanly', () => {

		const ring = [[ 4.8, 52.3 ], [ 5.0, 52.3 ], [ 5.0, 52.4 ], [ 4.8, 52.4 ], [ 4.8, 52.3 ]];
		const multi = { type: 'MultiPolygon', coordinates: [[ ring ]] };

		expect( getBoundary() ).toBeNull();
		expect( getBoundary( { boundary: { type: 'Point', coordinates: [ 5, 52 ] } } ) ).toBeNull();
		expect( getBoundary( { boundary: { type: 'Polygon', coordinates: [ ring ] } } ) ).toEqual( {
			type: 'Polygon',
			coordinates: [ ring ],
		} );
		expect( getBoundary( { boundary: multi } ) ).toEqual( multi );

		const bundled = getBoundary( defaultManifest );
		expect( bundled?.type ).toBe( 'Polygon' );
		expect( bundled.coordinates[ 0 ].length ).toBeGreaterThan( 50 );

	} );
} );

describe( 'runtime release selection', () => {

	const latestUrl = 'https://latest-staging.example';
	const manifest = {
		latest: 'v2026.12.15',
		versions: {
			'v2026.12.15': {
				visible_attributes: [ 'status' ],
				colormaps: { maps: {} },
				'release-type': 'beta',
				GPKG_DUMP: { url: 'https://latest.3dbag.nl/dump.zip', filesize: '29 GB', sha256: 'abc' }
			}
		}
	};

	it.each( [ 'v2026.12.15', 'v20261215' ] )( 'retains details for %s', edition => {
		const state = createAppState( manifest, { latestUrl, edition } );
		expect( state.versionNumber ).toBe( edition );
		expect( state.versionData.visible_attributes ).toEqual( [ 'status' ] );
		expect( state.versionData.GPKG_DUMP ).toEqual( { url: latestUrl + '/dump.zip', filesize: '29 GB', sha256: 'abc' } );
	} );

	it( 'omits stale details without changing the configured manifest or current aliases', () => {
		const edition = 'v2026-12-15';
		const state = createAppState( manifest, { latestUrl, edition } );
		expect( state.versionNumber ).toBe( edition );
		expect( state.versionData ).toEqual( {
			visible_attributes: [], GPKG_DUMP: { url: latestUrl + '/dump.zip' }
		} );
		expect( manifest.versions[ manifest.latest ].GPKG_DUMP.sha256 ).toBe( 'abc' );
	} );

	it.each( [[ 'v2026.12.15', 'v20261215' ], [ 'v20261215', 'v20261215' ], [ 'candidate', 'latest' ]] )(
		'uses the API origin for the current services of %s', ( edition, prefix ) => {

			const apiUrl = 'https://api-staging.example:8445';
			const state = createAppState( defaultManifest, { apiUrl, dataUrl: 'https://data-staging.example:8445', edition } );
			expect( state.versionData.WFS ).toBe( apiUrl + '/' + prefix + '/wfs' );
			expect( state.versionData.WMS ).toBe( apiUrl + '/' + prefix + '/wms' );
			expect( state.versionData.OGCAPI ).toBe( apiUrl + '/' + prefix + '/features' );

		}
	);

	it( 'uses latest for current files and keeps the archive public', () => {
		const state = createAppState( defaultManifest, { latestUrl, edition: 'candidate' } );
		expect( state.versionData.metadata ).toBe( latestUrl + '/metadata.json' );
		expect( state.versionData.TILE_INDEX ).toBe( latestUrl + '/tile_index.fgb' );
		for ( const lod of [ 'lod12', 'lod13', 'lod22' ] ) {
			expect( state.versionData.Cesium3DTilesets[ lod ] ).toBe( latestUrl + '/cesium3dtiles/' + lod + '/tileset.json' );
		}
		expect( state.archivedVersions[ 0 ].metadata ).toMatch( /^https:\/\/archive\.3dbag\.nl\// );
	} );

	it( 'keeps the custom Underpasses manifest on its feature Labs host', () => {
		const labsUrl = 'https://labs-feature.example';
		const state = createAppState( underpasses, { labsUrl } );
		expect( state.versionNumber ).toBe( 'underpasses-25.08.2026' );
		expect( state.versionData.Cesium3DTilesets.lod22 ).toBe( labsUrl + '/data/underpasses/25.08.2026/3dtiles/tileset.json' );
		expect( state.versionData.colormaps.default ).toBe( 'underpasses' );
	} );
} );
