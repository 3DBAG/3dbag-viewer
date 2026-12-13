<template>
  <canvas
    v-show="visible"
    ref="canvas"
    class="search-outline"
    :class="{ 'is-fading': fading }"
    aria-hidden="true"
  />
</template>

<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue';

const canvas = ref( null );
const visible = ref( false );
const fading = ref( false );

let mapInstance = null;
let rings = null;
let holdTimer = null;
let fadeTimer = null;

function draw() {

	if ( ! mapInstance || ! rings || ! canvas.value ) return;
	const el = canvas.value;
	const ratio = window.devicePixelRatio || 1;
	const width = Math.round( el.clientWidth * ratio );
	const height = Math.round( el.clientHeight * ratio );
	if ( ! width || ! height ) return;
	if ( el.width !== width ) el.width = width;
	if ( el.height !== height ) el.height = height;
	const context = el.getContext( '2d' );
	if ( ! context ) return;
	context.setTransform( ratio, 0, 0, ratio, 0, 0 );
	context.clearRect( 0, 0, width / ratio, height / ratio );
	context.fillStyle = 'rgba(29, 78, 216, 0.16)';
	context.strokeStyle = '#1d4ed8';
	context.lineWidth = 2.5;
	context.lineJoin = 'miter';
	context.beginPath();
	for ( const ring of rings ) {

		const start = mapInstance.project( ring[ 0 ] );
		context.moveTo( start.x, start.y );
		for ( let index = 1; index < ring.length; index ++ ) {

			const point = mapInstance.project( ring[ index ] );
			context.lineTo( point.x, point.y );

		}

		context.closePath();

	}

	context.fill( 'evenodd' );
	context.stroke();

}

function clear() {

	clearTimeout( holdTimer );
	clearTimeout( fadeTimer );
	mapInstance?.off( 'render', draw );
	mapInstance = null;
	rings = null;
	visible.value = false;
	fading.value = false;

}

function show( geometry, map ) {

	clear();
	if ( ! geometry || ! map ) return;
	rings = geometry.type === 'MultiPolygon' ? geometry.coordinates.flat() : geometry.coordinates;
	mapInstance = map;
	visible.value = true;
	map.on( 'render', draw );
	nextTick( draw );
	holdTimer = setTimeout( () => {

		fading.value = true;
		fadeTimer = setTimeout( clear, 350 );

	}, 2500 );

}

onBeforeUnmount( () => {

	clear();

} );

defineExpose( { show, clear } );
</script>

<style scoped>
.search-outline {
	position: absolute;
	inset: 0;
	z-index: 1;
	width: 100%;
	height: 100%;
	pointer-events: none;
	opacity: 1;
}

.search-outline.is-fading {
	opacity: 0;
	transition: opacity 350ms ease-out;
}
</style>
