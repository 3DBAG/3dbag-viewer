<template>
  <SegmentedControl
    class="language-switcher"
    :aria-label="t( 'nav.language' )"
    :value="selectedLocale"
    @value-change="onLocaleChange"
  >
    <SegmentedControlIndicator />
    <SegmentedControlItem
      value="nl"
      lang="nl"
      aria-label="NL (Nederlands)"
    >
      NL
    </SegmentedControlItem>
    <SegmentedControlItem
      value="en"
      lang="en"
      aria-label="EN (English)"
    >
      EN
    </SegmentedControlItem>
  </SegmentedControl>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import {
	SegmentedControl,
	SegmentedControlIndicator,
	SegmentedControlItem
} from '@ui-sdk/vue/segmented-control';
import { saveStoredLocale } from '@/locale/i18n';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const currentLocale = computed( () => String( route.params.locale || 'en' ) );
const selectedLocale = ref( currentLocale.value );

watch( currentLocale, value => {

	selectedLocale.value = value;

} );

function onLocaleChange( nextLocale ) {

	if ( ! nextLocale || nextLocale === selectedLocale.value ) return;
	selectedLocale.value = nextLocale;
	saveStoredLocale( nextLocale );
	router.push( {
		name: route.name,
		params: { ...route.params, locale: nextLocale },
		query: route.query,
		hash: route.hash
	} ).catch( () => {} );

}
</script>

<style>
.language-switcher {
	width: var(--language-switcher-width, 4.5rem);
	border-color: var(--ui-input);
	background: var(--ui-background);
}

.language-switcher [data-slot="segmented-control-item"] {
	height: 1.625rem;
	padding-inline: 0;
	font-size: 0.75rem;
	font-weight: 600;
}

.language-switcher [data-slot="segmented-control-item"][data-checked] {
	color: var(--ui-primary-foreground);
}

.language-switcher [data-slot="segmented-control-indicator"] {
	border-color: var(--ui-primary);
	background: var(--ui-primary);
}
</style>
