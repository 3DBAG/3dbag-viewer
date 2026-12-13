<template>
  <Button
    class="compass-button"
    :aria-label="t( 'viewer.orientNorth' )"
    :title="t( 'viewer.orientNorth' )"
    @click="emit( 'orient-north' )"
  >
    <img
      class="compass-needle"
      src="@/assets/compass.svg"
      alt=""
      aria-hidden="true"
      width="28"
      height="28"
      :style="needleStyle"
    >
  </Button>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Button } from '@ui-sdk/vue/button';

const props = defineProps( {
	rotation: { type: Number, required: true },
	pitch: { type: Number, default: 0 }
} );

const emit = defineEmits( [ 'orient-north' ] );
const { t } = useI18n();

const needleStyle = computed( () => {

	const tilt = Math.min( Math.max( props.pitch, 0 ), 68 );
	return {
		transform: `perspective(64px) rotateX(${ tilt }deg) rotateZ(${ props.rotation }rad)`
	};

} );
</script>

<style>
.compass-button {
	width: 2.25rem;
	height: 2.25rem;
	padding: 0;
	border-color: var(--ui-input);
	background: var(--ui-background);
	box-shadow: var(--ui-shadow);
}

.compass-button:hover:not([data-disabled]) {
	border-color: var(--ui-foreground);
	background: var(--ui-muted);
}

.compass-button > .compass-needle {
	display: block;
	width: 1.75rem;
	height: 1.75rem;
}
</style>
