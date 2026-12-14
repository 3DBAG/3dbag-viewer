<template>
  <Button
    :class="{ 'is-copied': copied }"
    @click="copy"
  >
    <AppIcon
      :name="copied ? 'check' : 'content-copy'"
      :size="iconSize"
    />
    <slot :copied="copied">
      <span v-if="label">{{ copied ? t( 'download.copied' ) : label }}</span>
    </slot>
  </Button>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Button } from '@ui-sdk/vue/button';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps( {
	value: { type: String, required: true },
	label: { type: String, default: '' },
	iconSize: { type: Number, default: 13 }
} );

const { t } = useI18n();
const copied = ref( false );
let timeout = null;

async function copy() {

	try {

		await navigator.clipboard.writeText( props.value );

	} catch {

		const textarea = document.createElement( 'textarea' );
		textarea.value = props.value;
		textarea.style.cssText = 'position:fixed;opacity:0';
		document.body.appendChild( textarea );
		textarea.select();
		document.execCommand( 'copy' );
		document.body.removeChild( textarea );

	}
	copied.value = true;
	clearTimeout( timeout );
	timeout = setTimeout( () => copied.value = false, 1500 );

}

onBeforeUnmount( () => clearTimeout( timeout ) );
</script>
