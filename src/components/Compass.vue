<template>
  <div class="control">
    <button
      class="button px-2"
      type="button"
      @click="$emit('orient-north')"
    >
      <img
        src="@/assets/compass.svg"
        :alt="$t('viewer.orientNorth')"
        :style="{ transform: 'rotate(' + rotation + 'rad)' }"
        width="24"
        height="24"
      >
    </button>
  </div>
</template>

<script>
export default {
	name: 'Compass',
	props: {
		rotation: { type: Number, required: true }
	}
};
</script>
