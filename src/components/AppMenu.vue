<template>
  <div class="app-menu">
    <Popover v-model:open="open">
      <PopoverTrigger
        class="app-menu-trigger"
        @keydown="onTriggerKeyDown"
      >
        <AppIcon
          :name="open ? 'close' : 'menu'"
          :size="15"
        />
        <span class="app-menu-brand">3DBAG</span>
      </PopoverTrigger>
      <PopoverContent
        class="app-menu-popup"
        side="bottom"
        align="start"
        :side-offset="6"
        :initial-focus="resolveInitialFocus"
        @keydown="onPopupKeyDown"
      >
        <PopoverTitle class="sr-only">
          {{ t( 'nav.menu' ) }}
        </PopoverTitle>

        <nav
          ref="navRef"
          class="app-menu-nav"
          :aria-label="t( 'nav.menu' )"
        >
          <ul class="app-menu-links">
            <li v-if="currentRouteName !== 'Viewer'">
              <RouterLink
                :to="{ name: 'Viewer', params: { locale: currentLocale } }"
                class="app-menu-link"
                @click="open = false"
              >
                <AppIcon
                  name="map-outline"
                  :size="15"
                />
                <span>{{ t( 'nav.3dmap' ) }}</span>
              </RouterLink>
            </li>
            <li v-if="hasWebservices">
              <RouterLink
                :to="{
                  name: 'Viewer',
                  params: { locale: currentLocale },
                  query: { ...( currentRouteName === 'Viewer' ? route.query : {} ), download: 'webservices' }
                }"
                active-class=""
                class="app-menu-link"
                :class="{ 'is-active': currentRouteName === 'Viewer' && route.query.download === 'webservices' }"
                @click="open = false"
              >
                <AppIcon
                  name="web"
                  :size="15"
                />
                <span>{{ t( 'download.webservices' ) }}</span>
              </RouterLink>
            </li>
            <li v-if="menu.dashboard">
              <RouterLink
                :to="{ name: 'Dashboard', params: { locale: currentLocale } }"
                class="app-menu-link"
                :class="{ 'is-active': currentRouteName === 'Dashboard' }"
                @click="open = false"
              >
                <AppIcon
                  name="view-dashboard-outline"
                  :size="15"
                />
                <span>{{ t( 'nav.dashboard' ) }}</span>
              </RouterLink>
            </li>
            <li v-if="menu.documentation">
              <a
                :href="appConfig.docsUrl + '/' + currentLocale"
                class="app-menu-link"
              >
                <AppIcon
                  name="book-open-variant"
                  :size="15"
                />
                <span>{{ t( 'nav.docs' ) }}</span>
                <AppIcon
                  class="app-menu-link-external"
                  name="open-in-new"
                  :size="13"
                />
              </a>
            </li>
            <li v-if="menu.feedback">
              <a
                :href="currentLocale === 'en' ? appConfig.feedbackUrlEn : appConfig.feedbackUrlNl"
                class="app-menu-link"
              >
                <AppIcon
                  name="message-reply-text-outline"
                  :size="15"
                />
                <span>{{ t( 'nav.feedback' ) }}</span>
                <AppIcon
                  class="app-menu-link-external"
                  name="open-in-new"
                  :size="13"
                />
              </a>
            </li>
            <li>
              <a
                :href="appConfig.labsUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="app-menu-link"
              >
                <AppIcon
                  name="flask"
                  :size="15"
                />
                <span>{{ t( 'nav.labs' ) }}</span>
                <AppIcon
                  class="app-menu-link-external"
                  name="open-in-new"
                  :size="13"
                />
              </a>
            </li>
            <li>
              <a
                :href="appConfig.innovationUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="app-menu-link"
              >
                <AppIcon
                  name="lightbulb"
                  :size="15"
                />
                <span>{{ t( 'nav.innovation' ) }}</span>
                <AppIcon
                  class="app-menu-link-external"
                  name="open-in-new"
                  :size="13"
                />
              </a>
            </li>
            <li>
              <button
                type="button"
                class="app-menu-link"
                @click="open = false; aboutOpen = true"
              >
                <AppIcon
                  name="info"
                  :size="15"
                />
                <span>{{ t( 'nav.about' ) }}</span>
              </button>
            </li>
          </ul>
        </nav>

        <div class="app-menu-locales">
          <AppIcon
            class="app-menu-locales-icon"
            name="translate"
            :size="15"
          />
          <SegmentedControl
            class="app-menu-locale-control"
            :aria-label="t( 'nav.language' )"
            :value="selectedLocale"
            @value-change="onLocaleChange"
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem
              v-for="loc in availableLocales"
              :key="loc"
              :value="loc"
              :lang="loc"
            >
              {{ t( 'localeName', {}, { locale: loc } ) }}
            </SegmentedControlItem>
          </SegmentedControl>
        </div>

        <div class="app-menu-footer">
          <span class="app-menu-footer-brand">3DBAG</span>
          <span class="app-menu-release">
            <a
              v-if="menu.documentation"
              class="app-menu-version"
              :href="appConfig.docsUrl + '/' + currentLocale + '/overview/release_notes/'"
            >{{ versionNumber }}</a>
            <span
              v-else
              class="app-menu-version"
            >{{ versionNumber }}</span>
            <span
              v-if="releaseType"
              class="app-menu-release-type"
            >{{ releaseType }}</span>
          </span>
        </div>
      </PopoverContent>
    </Popover>

    <Dialog
      v-if="aboutOpen"
      :open="true"
      modal
      @open-change="aboutOpen = $event"
    >
      <DialogBackdrop class="about-backdrop" />
      <DialogContent class="about-dialog">
        <div class="about-dialog-header">
          <DialogTitle class="about-dialog-title">
            {{ t( 'nav.about' ) }}
          </DialogTitle>
          <DialogClose
            class="about-dialog-close"
            :aria-label="t( 'about.close' )"
          >
            <AppIcon
              name="close"
              :size="15"
            />
          </DialogClose>
        </div>
        <div class="about-dialog-body">
          <p class="about-dialog-description">
            {{ t( 'about.description' ) }}
          </p>
          <div class="about-dialog-credits">
            <span class="about-dialog-credits-brand">3DBAG</span>
            <span>by</span>
            <a
              :href="appConfig.geoinfoUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              <img
                src="@/assets/logo.svg"
                width="18"
                height="18"
                alt=""
              >
              <span>tudelft3d</span>
            </a>
            <span>&amp;</span>
            <a
              :href="appConfig.threeDgiUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              <img
                src="@/assets/logo-3dgi.svg"
                width="18"
                height="18"
                alt=""
              >
              <span>3DGI</span>
            </a>
          </div>
          <p class="about-dialog-meta">
            {{ t( 'about.license' ) }}
            <a
              :href="appConfig.creativecommonsUrl"
              target="_blank"
              rel="license noopener noreferrer"
            >CC BY 4.0</a>
          </p>
        </div>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import {
	Dialog,
	DialogBackdrop,
	DialogClose,
	DialogContent,
	DialogTitle
} from '@ui-sdk/vue/dialog';
import {
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger
} from '@ui-sdk/vue/popover';
import {
	SegmentedControl,
	SegmentedControlIndicator,
	SegmentedControlItem
} from '@ui-sdk/vue/segmented-control';
import AppIcon from '@/components/AppIcon.vue';
import { useAppState } from '@/appState';
import { appConfig } from '@/config';
import { saveStoredLocale } from '@/locale/i18n';
import { getWebServiceRows } from '@/utils/manifest';

const { menu, versionData, versionNumber } = useAppState();
const route = useRoute();
const router = useRouter();
const { t, availableLocales } = useI18n();

const open = ref( false );
const aboutOpen = ref( false );
const navRef = ref( null );
let focusFirstOnOpen = false;
const releaseType = versionData[ 'release-type' ];
const hasWebservices = getWebServiceRows( versionData ).length > 0;
const currentLocale = computed( () => String( route.params.locale || 'en' ) );
const currentRouteName = computed( () => route.name );

// Keep a synchronous mirror so SegmentedControl updates immediately before async router navigation finishes.
const selectedLocale = ref( currentLocale.value );

watch( currentLocale, value => {

	selectedLocale.value = value;

} );

watch( () => route.name, () => {

	open.value = false;

} );

function resolveInitialFocus() {

	if ( ! focusFirstOnOpen ) return null;
	focusFirstOnOpen = false;
	return navRef.value?.querySelector( '.app-menu-link' ) ?? null;

}

function onTriggerKeyDown( event ) {

	if ( event.key !== 'ArrowDown' || open.value ) return;
	event.preventDefault();
	focusFirstOnOpen = true;
	open.value = true;

}

function onPopupKeyDown( event ) {

	if ( ! [ 'ArrowDown', 'ArrowUp', 'Home', 'End' ].includes( event.key ) ) return;
	const items = [ ...( navRef.value?.querySelectorAll( '.app-menu-link' ) || [] ) ];
	if ( ! items.length ) return;
	const index = items.indexOf( document.activeElement );
	if ( index === - 1 && document.activeElement !== event.currentTarget ) return;
	event.preventDefault();
	const nextIndex = event.key === 'Home' ? 0 :
		event.key === 'End' ? items.length - 1 :
			event.key === 'ArrowDown' ? ( index + 1 ) % items.length :
				( index <= 0 ? items.length - 1 : index - 1 );
	items[ nextIndex ].focus();

}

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
.app-menu {
	position: relative;
	flex: none;
}

.app-menu-trigger {
	gap: 0.45rem;
	padding-inline: 0.65rem 0.8rem;
	border-color: var(--ui-foreground);
	background: var(--ui-background);
	color: var(--ui-foreground);
	box-shadow: var(--ui-shadow);
}

.app-menu-trigger[data-open] {
	background: var(--ui-foreground);
	color: var(--ui-background);
}

.app-menu-trigger[data-open] .app-menu-brand {
	color: var(--ui-background);
}

.app-menu-brand {
	color: var(--ui-foreground);
	font-family: var(--font-display);
	font-size: 0.95rem;
	font-weight: 700;
	letter-spacing: 0.04em;
}

.app-menu-popup {
	width: 18rem;
	max-width: calc(100vw - 1rem);
	padding: 0;
	gap: 0;
}

.app-menu-release {
	display: inline-flex;
	align-items: stretch;
	gap: 0;
	font-size: 0.75rem;
}

.app-menu-version {
	display: inline-flex;
	align-items: center;
	padding: 0.1rem 0.45rem;
	color: var(--ui-foreground);
	background: var(--ui-muted);
	border: 1px solid var(--ui-border);
	font-family: var(--ui-font-mono);
	font-size: 0.7rem;
	text-decoration: none;
}

a.app-menu-version:hover {
	border-color: var(--ui-foreground);
}

.app-menu-release-type {
	display: inline-flex;
	align-items: center;
	padding: 0.1rem 0.45rem;
	color: #ffffff;
	font-size: 0.68rem;
	font-weight: 600;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	background: var(--ui-destructive);
	border: 1px solid var(--ui-destructive);
}

.app-menu-links {
	margin: 0;
	padding: 0.35rem;
	list-style: none;
	border-bottom: 1px solid var(--ui-border);
}

.app-menu-link {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	width: 100%;
	padding: 0.5rem 0.55rem;
	border: 0;
	background: transparent;
	color: var(--ui-foreground);
	font-family: inherit;
	font-size: 0.8125rem;
	font-weight: 500;
	text-align: left;
	text-decoration: none;
	cursor: pointer;
	transition: background-color 110ms ease;
}

.app-menu-link:hover,
.app-menu-link:focus-visible {
	background: var(--ui-muted);
}

.app-menu-link.is-active {
	background: var(--ui-muted);
	font-weight: 600;
}

.app-menu-link-external {
	margin-left: auto;
	color: var(--ui-muted-foreground);
}

.app-menu-locales {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.6rem 0.75rem;
	border-bottom: 1px solid var(--ui-border);
}

.app-menu-locales-icon {
	flex: none;
	color: var(--ui-muted-foreground);
}

.app-menu-locale-control {
	flex: 1;
	background: var(--ui-muted);
	border: 1px solid var(--ui-border);
	padding: 2px;
}

.app-menu-locale-control [data-slot="segmented-control-item"] {
	flex: 1;
	height: 1.625rem;
	font-size: 0.75rem;
	font-weight: 500;
	color: var(--ui-muted-foreground);
}

.app-menu-locale-control [data-slot="segmented-control-item"][data-checked] {
	color: var(--ui-primary-foreground);
}

.app-menu-locale-control [data-slot="segmented-control-indicator"] {
	background: var(--ui-primary);
}

.app-menu-footer {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.6rem 0.75rem;
	font-size: 0.75rem;
	white-space: nowrap;
}

.app-menu-footer-brand,
.about-dialog-credits-brand {
	color: var(--ui-foreground);
	font-family: var(--font-display);
	font-weight: 700;
	letter-spacing: 0.04em;
}

.about-backdrop {
	background: var(--ui-overlay);
	transition: opacity 180ms ease;
}

.about-backdrop:is([data-starting-style], [data-ending-style]) {
	opacity: 0;
}

.about-dialog {
	width: min(26rem, calc(100vw - 2rem));
	padding: 0;
	gap: 0;
	border: 1px solid var(--ui-foreground);
	background: var(--ui-background);
	box-shadow: var(--ui-shadow);
}

.about-dialog-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding-left: 1rem;
	border-bottom: 1px solid var(--ui-border);
	background: var(--surface-subtle);
}

.about-dialog-title {
	margin: 0;
	font-size: 0.875rem;
	font-weight: 600;
	color: var(--ui-foreground);
}

.about-dialog-close {
	width: 2.5rem;
	height: 2.5rem;
	padding: 0;
	border: 0;
	border-left: 1px solid var(--ui-border);
	background: transparent;
	color: var(--ui-foreground);
}

.about-dialog-close:hover:not([data-disabled]) {
	background: var(--ui-muted);
}

.about-dialog-body {
	display: flex;
	flex-direction: column;
	gap: 0.9rem;
	padding: 1rem;
	font-size: 0.85rem;
	color: var(--ui-foreground);
}

.about-dialog-description,
.about-dialog-meta {
	margin: 0;
	color: var(--ui-muted-foreground);
	line-height: 1.5;
}

.about-dialog-meta {
	font-size: 0.75rem;
}

.about-dialog-meta a {
	color: var(--accent);
	text-decoration: none;
}

.about-dialog-meta a:hover {
	text-decoration: underline;
}

.about-dialog-credits {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.4rem;
	padding: 0.65rem 0.75rem;
	border: 1px solid var(--ui-border);
	background: var(--surface-subtle);
	color: var(--ui-muted-foreground);
	font-size: 0.8rem;
}

.about-dialog-credits a {
	display: inline-flex;
	align-items: center;
	gap: 0.25rem;
	color: var(--ui-foreground);
	font-family: var(--font-display);
	font-weight: 700;
	text-decoration: none;
}

.about-dialog-credits a:hover {
	text-decoration: underline;
}
</style>
