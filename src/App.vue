<template>
  <div
    id="app-shell"
    :class="{ 'has-page-menu': currentRouteName !== 'Viewer' }"
    :style="appStyle"
  >
    <header
      ref="headerEl"
      class="site-header"
    >
      <details
        v-if="staging"
        class="staging-banner"
        open
      >
        <summary>{{ t( 'preview.label' ) }} · {{ versionNumber }}</summary>
        <a :href="appConfig.productionWebUrl || appConfig.webUrl">{{ t( 'preview.published' ) }}</a>
      </details>
      <div
        v-if="serviceNoticeVisible"
        class="service-notice"
        :class="{ 'is-release': serviceNoticeReleaseNotesUrl }"
        role="status"
        aria-live="polite"
      >
        <AppIcon
          class="service-notice-icon"
          :name="serviceNoticeReleaseNotesUrl ? 'tree-pine' : 'alert'"
          :size="15"
        />
        <span class="sr-only">{{ serviceNoticeTitle }}:</span>
        <span>
          {{ serviceNoticeBody }}
          <a
            v-if="serviceNoticeReleaseNotesUrl"
            :href="serviceNoticeReleaseNotesUrl"
            target="_blank"
            rel="noopener noreferrer"
          >{{ t( 'nav.releaseNotes' ) }}</a>
        </span>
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
    <Teleport
      :to="languageTarget || 'body'"
      :disabled="!languageTarget"
    >
      <LanguageSwitcher />
    </Teleport>
    <router-view />
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { Button } from '@ui-sdk/vue/button';
import LanguageSwitcher from '@/components/LanguageSwitcher.vue';
import AppIcon from '@/components/AppIcon.vue';
import AppMenu from '@/components/AppMenu.vue';
import { appConfig, isStagingOrigin } from '@/config';
import { useAppState } from '@/appState';
import { resolveLocalizedText } from '@/utils/attributeStyles';

const { serviceNotice, versionNumber } = useAppState();
const route = useRoute();
const { t } = useI18n();

const staging = appConfig.environment ? appConfig.environment === 'staging' :
	isStagingOrigin( window.location.origin, appConfig.stagingUrl );
const serviceNoticeVisible = ref( Boolean( serviceNotice ) );
const headerHeight = ref( 0 );
const headerEl = ref( null );
let headerObserver = null;

const currentLocale = computed( () => String( route.params.locale || 'en' ) );
const currentRouteName = computed( () => route.name );
const languageTarget = shallowRef( null );
provide( 'languageTarget', languageTarget );

const serviceNoticeTitle = computed( () => resolveLocalizedText(
	serviceNotice?.title,
	currentLocale.value,
	t( 'serviceNotice.title' )
) );

const resolveNoticeText = value => {

	if ( ! value ) return '';
	const fallback = typeof value === 'string' ? value : Object.values( value )[ 0 ];
	return resolveLocalizedText( value, currentLocale.value, fallback );

};

const serviceNoticeBody = computed( () => resolveNoticeText( serviceNotice?.body ) );
const serviceNoticeReleaseNotesUrl = computed( () => resolveNoticeText( serviceNotice?.releaseNotesUrl ) );

const appStyle = computed( () => ( {
	'--service-notice-height': `${ headerHeight.value }px`
} ) );

function updateHeaderHeight() {

	if ( headerEl.value ) headerHeight.value = headerEl.value.offsetHeight;

}

function dismissServiceNotice() {

	serviceNoticeVisible.value = false;
	nextTick( updateHeaderHeight );

}

onMounted( () => {

	if ( staging ) {

		document.title = '[STAGING] 3DBAG Viewer';
		for ( const link of document.querySelectorAll( 'link[rel="icon"]' ) ) {

			link.type = 'image/svg+xml';
			link.href = '/favicon-staging.svg';

		}

	}
	if ( ! staging && ! serviceNoticeVisible.value ) return;
	updateHeaderHeight();
	window.addEventListener( 'resize', updateHeaderHeight );
	if ( typeof ResizeObserver !== 'undefined' && headerEl.value ) {

		headerObserver = new ResizeObserver( updateHeaderHeight );
		headerObserver.observe( headerEl.value );

	}

} );

onBeforeUnmount( () => {

	window.removeEventListener( 'resize', updateHeaderHeight );
	headerObserver?.disconnect();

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

.staging-banner {
	padding: 0.25rem;
	background: #ffce55;
	color: #231900;
	text-align: center;
	font-size: 0.875rem;
}

.staging-banner summary {
	cursor: pointer;
}

.preview-notice {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 0.25rem 1rem;
	padding: 0.5rem;
	font-size: 0.875rem;
	overflow-wrap: anywhere;
	background: var(--highlight);
	color: var(--ui-foreground);
}

.staging-banner a,
.service-notice a,
.preview-notice a {
	color: inherit;
	text-decoration: underline;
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

.service-notice.is-release {
	background: var(--accent);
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

#app-shell > .language-switcher {
	position: fixed;
	z-index: 30;
	top: calc(var(--service-notice-height) + 0.5rem);
	right: 0.5rem;
	box-shadow: var(--ui-shadow);
}
</style>
