<template>
  <Button
    class="compass-button"
    :aria-label="t( 'viewer.orientNorth' )"
    :title="t( 'viewer.orientNorth' )"
    @click="emit( 'orient-north' )"
  >
    <svg
      class="compass-needle"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
      :style="{ transform: `rotate(${ rotation }rad)` }"
    >
      <polygon
        points="12,2 15.5,12 12,10.5 8.5,12"
        fill="#dc2626"
      />
      <polygon
        points="12,22 15.5,12 12,13.5 8.5,12"
        fill="#64748b"
      />
      <circle
        cx="12"
        cy="12"
        r="1.4"
        fill="#0f172a"
      />
    </svg>
  </Button>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import { Button } from '@ui-sdk/vue/button';

defineProps( {
	rotation: { type: Number, required: true }
} );

const emit = defineEmits( [ 'orient-north' ] );
const { t } = useI18n();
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

.compass-needle {
	display: block;
	width: 1.15rem;
	height: 1.15rem;
}
</style>
