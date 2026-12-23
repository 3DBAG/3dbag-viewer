import { BufferGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { captureSelectedFeature, tryRestoreCachedSelection } from '@/utils/buildingSelection';

function createMockViewer( featureId ) {

	const material = new MeshBasicMaterial();
	material.userData = {
		highlightAttribute: '_feature_id_0',
		highlightedFeatureId: { value: featureId }
	};
	const mesh = new Mesh( new BufferGeometry(), material );
	const group = new Group();
	const tileRoot = new Group();
	tileRoot.add( mesh );
	group.add( tileRoot );
	const viewer = {
		buildingsVisible: true,
		selectedObject: mesh,
		selectionGeneration: 0,
		pickerData: { lat: 0.9, lon: 0.08, height: 12, east: 0, north: 0, up: 1 },
		tiles: { group },
		highlightFeature: vi.fn( ( object, { featureId: id } ) => {

			object.material.userData.highlightedFeatureId.value = id;
			viewer.selectedObject = object;

		} ),
		updatePickerPosition: vi.fn(),
		requestRender: vi.fn()
	};
	return { viewer, mesh, material, tileRoot };

}

describe( 'buildingSelection', () => {

	it( 'captures and directly restores a live mesh selection with pickerData', () => {

		const { viewer, mesh, material } = createMockViewer( 7 );
		const cached = captureSelectedFeature( viewer );

		material.userData.highlightedFeatureId.value = - 1;
		viewer.selectedObject = null;
		viewer.pickerData = null;

		expect( tryRestoreCachedSelection( viewer, cached ) ).toBe( true );
		expect( material.userData.highlightedFeatureId.value ).toBe( 7 );
		expect( viewer.selectedObject ).toBe( mesh );
		expect( viewer.pickerData ).toEqual( cached.pickerData );
		expect( viewer.updatePickerPosition ).toHaveBeenCalledTimes( 1 );
		expect( viewer.requestRender ).toHaveBeenCalledTimes( 1 );

	} );

	it( 'returns false when the cached mesh is hidden, detached, or buildings are hidden', () => {

		const { viewer, mesh, tileRoot } = createMockViewer( 3 );
		const cached = captureSelectedFeature( viewer );
		viewer.selectedObject = null;

		tileRoot.visible = false;
		expect( tryRestoreCachedSelection( viewer, cached ) ).toBe( false );
		tileRoot.visible = true;

		viewer.buildingsVisible = false;
		expect( tryRestoreCachedSelection( viewer, cached ) ).toBe( false );
		viewer.buildingsVisible = true;

		tileRoot.remove( mesh );
		expect( tryRestoreCachedSelection( viewer, cached ) ).toBe( false );

	} );

} );
