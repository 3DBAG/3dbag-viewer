<template>
  <div class="app-menu">
    <Popover v-model:open="open">
      <PopoverTrigger class="app-menu-trigger">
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
      >
        <PopoverTitle class="sr-only">
          {{ t( 'nav.menu' ) }}
        </PopoverTitle>
        <div class="app-menu-release">
          <a
            v-if="menu.documentation"
            class="app-menu-version"
            :href="config.docsUrl + '/' + currentLocale + '/overview/release_notes/'"
          >{{ appState.versionNumber }}</a>
          <span
            v-else
            class="app-menu-version"
          >{{ appState.versionNumber }}</span>
          <span
            v-if="releaseType"
            class="app-menu-release-type"
          >{{ releaseType }}</span>
        </div>

        <nav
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
                :href="config.docsUrl + '/' + currentLocale"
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
                :href="currentLocale === 'en' ? config.feedbackUrlEn : config.feedbackUrlNl"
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

        <div class="app-menu-credits">
          <span class="app-menu-credits-brand">3DBAG</span>
          <span>by</span>
          <a :href="config.geoinfoUrl">
            <img
              src="@/assets/logo.svg"
              width="18"
              height="18"
              alt=""
            >
            <span>tudelft3d</span>
          </a>
          <span>&amp;</span>
          <a :href="config.threeDgiUrl">
            <img
              src="@/assets/logo-3dgi.svg"
              width="18"
              height="18"
              alt=""
            >
            <span>3DGI</span>
          </a>
        </div>
      </PopoverContent>
    </Popover>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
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

const appState = useAppState();
const route = useRoute();
const router = useRouter();
const { t, availableLocales } = useI18n();

const config = appConfig;
const open = ref( false );
const menu = computed( () => appState.menu );
const releaseType = computed( () => appState.versionData[ 'release-type' ] );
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

function onLocaleChange( nextLocale ) {

	if ( ! nextLocale || nextLocale === selectedLocale.value ) return;
	selectedLocale.value = nextLocale;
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
	display: flex;
	align-items: stretch;
	gap: 0;
	padding: 0.65rem 0.75rem;
	border-bottom: 1px solid var(--ui-border);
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
	padding: 0.5rem 0.55rem;
	color: var(--ui-foreground);
	font-size: 0.8125rem;
	font-weight: 500;
	text-decoration: none;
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

.app-menu-credits {
	display: flex;
	align-items: center;
	gap: 0.35rem;
	padding: 0.6rem 0.75rem;
	color: var(--ui-muted-foreground);
	font-size: 0.75rem;
	white-space: nowrap;
}

.app-menu-credits-brand {
	color: var(--ui-foreground);
	font-family: var(--font-display);
	font-weight: 700;
	letter-spacing: 0.04em;
}

.app-menu-credits a {
	display: inline-flex;
	align-items: center;
	gap: 0.25rem;
	color: var(--ui-foreground);
	font-family: var(--font-display);
	font-weight: 700;
	text-decoration: none;
}

.app-menu-credits a:hover {
	text-decoration: underline;
}
</style>
