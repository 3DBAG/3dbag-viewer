<template>
  <div
    id="app-shell"
    :class="{ 'has-page-menu': currentRouteName !== 'Viewer' }"
    :style="appStyle"
  >
    <header class="site-header">
      <div
        v-if="serviceNoticeVisible"
        ref="serviceNoticeEl"
        class="service-notice"
        role="status"
        aria-live="polite"
      >
        <AppIcon
          class="service-notice-icon"
          name="alert"
          :size="15"
        />
        <span class="sr-only">{{ serviceNoticeTitle }}:</span>
        <span>{{ serviceNoticeBody }}</span>
        <Button
          class="service-notice-close"
          :aria-label="t( 'serviceNotice.dismiss' )"
          @click="dismissServiceNotice"
        >
          <AppIcon
            name="close"
            :size="14"
          />
        </Button>
      </div>
    </header>
    <div
      v-if="currentRouteName !== 'Viewer'"
      class="page-menu"
    >
      <AppMenu />
    </div>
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
    <router-view />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { Button } from '@ui-sdk/vue/button';
import {
	SegmentedControl,
	SegmentedControlIndicator,
	SegmentedControlItem
} from '@ui-sdk/vue/segmented-control';
import AppIcon from '@/components/AppIcon.vue';
import AppMenu from '@/components/AppMenu.vue';
import { useAppState } from '@/appState';
import { saveStoredLocale } from '@/locale/i18n';
import { resolveLocalizedText } from '@/utils/attributeStyles';

const { serviceNotice } = useAppState();
const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const serviceNoticeVisible = ref( Boolean( serviceNotice ) );
const serviceNoticeHeight = ref( 0 );
const serviceNoticeEl = ref( null );
let serviceNoticeObserver = null;

const currentLocale = computed( () => String( route.params.locale || 'en' ) );
const currentRouteName = computed( () => route.name );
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

const serviceNoticeTitle = computed( () => resolveLocalizedText(
	serviceNotice?.title,
	currentLocale.value,
	t( 'serviceNotice.title' )
) );

const serviceNoticeBody = computed( () => {

	const body = serviceNotice?.body;
	if ( ! body ) return '';
	const fallback = typeof body === 'string' ? body : Object.values( body )[ 0 ];
	return resolveLocalizedText( body, currentLocale.value, fallback );

} );

const appStyle = computed( () => ( {
	'--service-notice-height': `${ serviceNoticeHeight.value }px`
} ) );

function updateServiceNoticeHeight() {

	if ( serviceNoticeEl.value ) serviceNoticeHeight.value = serviceNoticeEl.value.offsetHeight;

}

function dismissServiceNotice() {

	serviceNoticeVisible.value = false;
	serviceNoticeHeight.value = 0;
	serviceNoticeObserver?.disconnect();
	serviceNoticeObserver = null;

}

onMounted( () => {

	if ( ! serviceNoticeVisible.value ) return;
	updateServiceNoticeHeight();
	window.addEventListener( 'resize', updateServiceNoticeHeight );
	if ( typeof ResizeObserver !== 'undefined' && serviceNoticeEl.value ) {

		serviceNoticeObserver = new ResizeObserver( updateServiceNoticeHeight );
		serviceNoticeObserver.observe( serviceNoticeEl.value );

	}

} );

onBeforeUnmount( () => {

	window.removeEventListener( 'resize', updateServiceNoticeHeight );
	serviceNoticeObserver?.disconnect();

} );
</script>

<style>
#app,
#app-shell {
	height: 100%;
	width: 100%;
}

#app-shell {
	--service-notice-height: 0px;
	--language-switcher-width: 4.5rem;
	box-sizing: border-box;
	padding: var(--service-notice-height) 0 0 0;
}

#app-shell.has-page-menu {
	padding-top: calc(var(--service-notice-height) + 3.5rem);
}

.site-header {
	position: fixed;
	z-index: 30;
	top: 0;
	right: 0;
	left: 0;
}

.service-notice {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 0.5rem;
	width: 100%;
	min-height: 2.5rem;
	padding: 0.5rem 1rem;
	color: #ffffff;
	font-size: 0.8125rem;
	line-height: 1.35;
	text-align: center;
	background: var(--ui-destructive);
	border-bottom: 1px solid rgb(0 0 0 / 0.15);
}

.service-notice-icon {
	flex: 0 0 auto;
}

.service-notice-close {
	flex: 0 0 auto;
	width: 1.75rem;
	height: 1.75rem;
	margin-left: 0.25rem;
	padding: 0;
	color: #ffffff;
	background: transparent;
	border-color: rgb(255 255 255 / 0.45);
}

.service-notice-close:hover:not([data-disabled]) {
	background: rgb(255 255 255 / 0.16);
}

.page-menu {
	position: fixed;
	z-index: 30;
	top: calc(var(--service-notice-height) + 0.5rem);
	left: 0.5rem;
}

.language-switcher {
	position: fixed;
	z-index: 30;
	top: calc(var(--service-notice-height) + 0.5rem);
	right: 0.5rem;
	width: var(--language-switcher-width);
	border-color: var(--ui-input);
	background: var(--ui-background);
	box-shadow: var(--ui-shadow);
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
