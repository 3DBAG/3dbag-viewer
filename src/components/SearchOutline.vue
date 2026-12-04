<template>
  <canvas
    v-show="visible"
    ref="canvas"
    class="search-outline"
    :class="{ 'is-fading': fading }"
    aria-hidden="true"
  />
</template>

<script>
export default {
	name: 'SearchOutline',
	data() {

		return { visible: false, fading: false };

	},
	beforeDestroy() {

		this.clear();

	},
	methods: {
		show( geometry, map ) {

			this.clear();
			if ( ! geometry || ! map ) return;
			this.rings = geometry.type === 'MultiPolygon' ? geometry.coordinates.flat() : geometry.coordinates;
			this.map = map;
			this.visible = true;
			map.on( 'render', this.draw );
			this.$nextTick( this.draw );
			this.holdTimer = setTimeout( () => {

				this.fading = true;
				this.fadeTimer = setTimeout( this.clear, 350 );

			}, 2500 );

		},
		clear() {

			clearTimeout( this.holdTimer );
			clearTimeout( this.fadeTimer );
			this.map?.off( 'render', this.draw );
			this.map = null;
			this.rings = null;
			this.visible = false;
			this.fading = false;

		},
		draw() {

			if ( ! this.map || ! this.rings ) return;
			const canvas = this.$refs.canvas;
			const ratio = window.devicePixelRatio || 1;
			const width = Math.round( canvas.clientWidth * ratio );
			const height = Math.round( canvas.clientHeight * ratio );
			if ( ! width || ! height ) return;
			if ( canvas.width !== width ) canvas.width = width;
			if ( canvas.height !== height ) canvas.height = height;
			const context = canvas.getContext( '2d' );
			if ( ! context ) return;
			context.setTransform( ratio, 0, 0, ratio, 0, 0 );
			context.clearRect( 0, 0, width / ratio, height / ratio );
			context.fillStyle = 'rgba(36, 126, 229, 0.2)';
			context.strokeStyle = '#247ee5';
			context.lineWidth = 3;
			context.lineJoin = 'round';
			context.beginPath();
			for ( const ring of this.rings ) {

				const start = this.map.project( ring[ 0 ] );
				context.moveTo( start.x, start.y );
				for ( let index = 1; index < ring.length; index ++ ) {

					const point = this.map.project( ring[ index ] );
					context.lineTo( point.x, point.y );

				}

				context.closePath();

			}

			context.fill( 'evenodd' );
			context.stroke();

		}
	}
};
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

@media (prefers-reduced-motion: reduce) {
  .search-outline.is-fading {
    transition: none;
  }
}
</style>
