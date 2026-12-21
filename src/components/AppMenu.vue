<template>
  <ToolbarMenu
    v-model:open="open"
    :title="t( 'nav.menu' )"
    trigger-class="app-menu-trigger"
    popup-class="app-menu-popup"
  >
    <template #trigger="{ open: isOpen }">
      <AppIcon
        :name="isOpen ? 'close' : 'menu'"
        :size="15"
      />
      <span class="app-menu-brand">3DBAG</span>
    </template>

    <nav :aria-label="t( 'nav.menu' )">
      <ul class="toolbar-menu-list">
        <li v-if="currentRouteName !== 'Viewer'">
          <RouterLink
            :to="{ name: 'Viewer', params: { locale: currentLocale } }"
            class="toolbar-menu-item"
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
            class="toolbar-menu-item"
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
            class="toolbar-menu-item"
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
            class="toolbar-menu-item"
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
          <button
            type="button"
            class="toolbar-menu-item"
            @click="open = false; aboutOpen = true"
          >
            <AppIcon
              name="info"
              :size="15"
            />
            <span>{{ t( 'nav.about' ) }}</span>
          </button>
        </li>
        <li class="app-menu-initiatives">
          <a
            :href="appConfig.labsUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="toolbar-menu-item"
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
            class="toolbar-menu-item"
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
      </ul>
    </nav>

    <a
      class="app-menu-footer"
      :class="{ 'toolbar-menu-item': menu.documentation }"
      :href="menu.documentation ? appConfig.docsUrl + '/' + currentLocale + '/overview/release_notes/#' + releaseAnchor : undefined"
    >
      <span class="app-menu-release">
        {{ t( 'nav.dataset' ) }}
        <span class="app-menu-version">{{ versionNumber }}</span>
        <span
          v-if="releaseType"
          class="app-menu-release-type"
        >{{ releaseType }}</span>
      </span>
      <span
        v-if="menu.documentation"
        class="app-menu-notes"
      >
        {{ t( 'nav.releaseNotes' ) }}
        <AppIcon
          name="open-in-new"
          :size="12"
        />
      </span>
    </a>
  </ToolbarMenu>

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
        <i18n-t
          keypath="about.description"
          tag="p"
        >
          <template #bag>
            <a
              href="https://www.kadaster.nl/zakelijk/registraties/basisregistraties/bag"
              target="_blank"
              rel="noopener noreferrer"
            >BAG</a>
          </template>
          <template #ahn>
            <a
              href="https://www.ahn.nl/"
              target="_blank"
              rel="noopener noreferrer"
            >AHN</a>
          </template>
          <template #license>
            <a
              :href="appConfig.creativecommonsUrl"
              target="_blank"
              rel="license noopener noreferrer"
            >CC BY 4.0</a>
          </template>
        </i18n-t>
        <i18n-t
          keypath="about.software"
          tag="p"
        >
          <template #source>
            <a
              href="https://github.com/3DBAG"
              target="_blank"
              rel="noopener noreferrer"
            >{{ t( 'about.openSourceSoftware' ) }}</a>
          </template>
        </i18n-t>
        <i18n-t
          keypath="about.funding"
          tag="p"
        >
          <template
            v-for="(url, name) in funderUrls"
            :key="name"
            #[name]
          >
            <a
              :href="url"
              target="_blank"
              rel="noopener noreferrer"
            >{{ name }}</a>
          </template>
          <template #platform>
            <a
              :href="appConfig.innovationUrl + ( currentLocale === 'nl' ? '/about/' : '/en/about/' )"
              target="_blank"
              rel="noopener noreferrer"
            >{{ t( 'nav.innovation' ) }}</a>
          </template>
        </i18n-t>
        <div class="about-dialog-credits">
          <span class="app-menu-brand about-dialog-brand">
            <img
              src="@/assets/3dbag-icon.svg"
              width="20"
              height="24"
              alt=""
            >
            3DBAG
          </span>
          <i18n-t
            keypath="about.developers"
            tag="p"
            class="about-dialog-developers"
          >
            <template #tudelft3d>
              <a
                :href="appConfig.geoinfoUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                <img
                  src="@/assets/logo.svg"
                  width="14"
                  height="14"
                  alt=""
                >
                <span>tudelft3d</span>
              </a>
            </template>
            <template #threeDgi>
              <a
                :href="appConfig.threeDgiUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                <img
                  src="@/assets/logo-3dgi.svg"
                  width="14"
                  height="14"
                  alt=""
                >
                <span>3DGI</span>
              </a>
            </template>
          </i18n-t>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import {
	Dialog,
	DialogBackdrop,
	DialogClose,
	DialogContent,
	DialogTitle
} from '@ui-sdk/vue/dialog';
import AppIcon from '@/components/AppIcon.vue';
import ToolbarMenu from '@/components/ToolbarMenu.vue';
import { useAppState } from '@/appState';
import { appConfig } from '@/config';

const funderUrls = {
	ERC: 'https://erc.europa.eu/',
	NWO: 'https://www.nwo.nl/',
	AMS: 'https://www.ams-institute.org/',
	Kadaster: 'https://www.kadaster.nl/'
};

const { menu, versionData, versionNumber } = useAppState();
const releaseAnchor = versionNumber.replace( /\D/g, '' );
const route = useRoute();
const { t } = useI18n();

const open = ref( false );
const aboutOpen = ref( false );
const releaseType = versionData[ 'release-type' ];
const currentLocale = computed( () => String( route.params.locale || 'en' ) );
const currentRouteName = computed( () => route.name );

watch( () => route.name, () => {

	open.value = false;

} );

</script>

<style>
.app-menu-trigger {
	gap: 0.45rem;
	padding-inline: 0.65rem 0.8rem;
}

.app-menu-brand {
	color: inherit;
	font-family: var(--font-display);
	font-size: 0.95rem;
	font-weight: 700;
	letter-spacing: 0.04em;
}

.app-menu-popup {
	width: 18rem;
	max-width: calc(100vw - 1rem);
}

.app-menu-initiatives {
	margin-top: 0.3rem;
	padding-top: 0.3rem;
	border-top: 1px solid var(--ui-border);
}

.app-menu-link-external {
	margin-left: auto;
	color: var(--ui-muted-foreground);
	opacity: 0.8;
}

.app-menu-popup .app-menu-footer {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 0.35rem;
	padding: 0.65rem 0.9rem;
	border-top: 1px solid var(--ui-border);
	background: var(--ui-muted);
	color: var(--ui-muted-foreground);
	font-size: 0.75rem;
}

.app-menu-footer[href]:is(:hover, :focus-visible) {
	background: var(--ui-border);
}

.app-menu-release,
.app-menu-notes {
	display: flex;
	align-items: center;
	gap: 0.4rem;
}

.app-menu-version {
	font-family: var(--ui-font-mono);
}

.app-menu-release-type {
	padding: 0.05rem 0.35rem;
	color: #854d0e;
	background: #fefce8;
	border: 1px solid #eab308;
	font-size: 0.68rem;
	font-weight: 600;
	text-transform: capitalize;
}

.app-menu-notes {
	color: var(--accent);
	text-decoration: underline;
	text-underline-offset: 0.15em;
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
	color: var(--ui-muted-foreground);
	font-size: 0.85rem;
	line-height: 1.5;
}

.about-dialog-body p {
	margin: 0;
}

.about-dialog-body a {
	color: var(--accent);
}

.about-dialog-credits {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	padding-top: 0.85rem;
	border-top: 1px solid var(--ui-border);
}

.about-dialog-brand {
	display: flex;
	align-items: center;
	gap: 0.45rem;
	color: var(--ui-foreground);
	font-size: 1.2rem;
}

.about-dialog-developers {
	font-size: 0.75rem;
}

.about-dialog-developers a {
	color: inherit;
	text-underline-offset: 0.15em;
	white-space: nowrap;
}

.about-dialog-developers img {
	margin-inline-end: 0.25rem;
	vertical-align: middle;
}
</style>
