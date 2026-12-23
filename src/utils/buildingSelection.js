export function captureSelectedFeature( viewer ) {

	const object = viewer.selectedObject;
	if ( ! object ) return null;
	const material = Array.isArray( object.material ) ? object.material[ 0 ] : object.material;
	const highlightAttribute = material?.userData.highlightAttribute;
	const featureId = material?.userData.highlightedFeatureId?.value;
	if ( ! highlightAttribute || featureId == null || featureId < 0 ) return null;
	return {
		object,
		featureId,
		highlightAttribute,
		pickerData: viewer.pickerData ? { ...viewer.pickerData } : null
	};

}

export function tryRestoreCachedSelection( viewer, cached ) {

	if ( ! cached || ! viewer.buildingsVisible ) return false;
	const group = viewer.tiles?.group;
	let node = cached.object;
	while ( node && node.visible && node !== group ) node = node.parent;
	if ( ! group || node !== group || ! group.visible ) return false;

	viewer.highlightFeature( cached.object, cached );
	if ( viewer.selectedObject !== cached.object ) return false;
	viewer.selectionGeneration ++;
	if ( cached.pickerData ) {

		viewer.pickerData = { ...cached.pickerData };
		viewer.updatePickerPosition();

	}

	viewer.requestRender();
	return true;

}
