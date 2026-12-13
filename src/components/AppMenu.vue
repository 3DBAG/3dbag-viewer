<template>
  <div
    class="app-menu"
    @keydown.esc="close( true )"
  >
    <button
      ref="trigger"
      type="button"
      class="button app-menu-trigger"
      :class="{ 'is-open': open }"
      aria-haspopup="true"
      :aria-expanded="String( open )"
      aria-controls="app-menu-popup"
      :aria-label="$t( 'nav.menu' )"
      @click="open = !open"
    >
      <b-icon :icon="open ? 'close' : 'menu'" />
      <span class="app-menu-brand">3DBAG</span>
    </button>
    <transition name="app-menu-popup">
      <nav
        v-if="open"
        id="app-menu-popup"
        class="app-menu-popup"
        :aria-label="$t( 'nav.menu' )"
      >
        <div class="app-menu-release">
          <span class="app-menu-release-label">3DBAG</span>
          <a
            v-if="menu.documentation"
            class="app-menu-version"
            :href="config.docsUrl + '/' + currentLocale + '/overview/release_notes/'"
          >{{ $root.$data.version_number }}</a>
          <span
            v-else
            class="app-menu-version"
          >{{ $root.$data.version_number }}</span>
          <span
            v-if="releaseType"
            class="app-menu-release-type"
          >{{ releaseType }}</span>
        </div>

        <ul class="app-menu-links">
          <li v-if="currentRouteName !== 'Viewer'">
            <router-link
              :to="{ name: 'Viewer', params: { locale: currentLocale } }"
              class="app-menu-link"
              @click.native="close()"
            >
              <b-icon icon="map-outline" />
              <span>{{ $t( 'nav.3dmap' ) }}</span>
            </router-link>
          </li>
          <li v-if="menu.dashboard">
            <router-link
              :to="{ name: 'Dashboard', params: { locale: currentLocale } }"
              class="app-menu-link"
              :class="{ 'is-active': currentRouteName === 'Dashboard' }"
              @click.native="close()"
            >
              <b-icon icon="view-dashboard-outline" />
              <span>{{ $t( 'nav.dashboard' ) }}</span>
            </router-link>
          </li>
          <li v-if="menu.documentation">
            <a
              :href="config.docsUrl + '/' + currentLocale"
              class="app-menu-link"
            >
              <b-icon icon="book-open-variant" />
              <span>{{ $t( 'nav.docs' ) }}</span>
              <b-icon
                class="app-menu-link-external"
                size="is-small"
                icon="open-in-new"
              />
            </a>
          </li>
          <li v-if="menu.feedback">
            <a
              :href="currentLocale === 'en' ? config.feedbackUrlEn : config.feedbackUrlNl"
              class="app-menu-link"
            >
              <b-icon icon="message-reply-text-outline" />
              <span>{{ $t( 'nav.feedback' ) }}</span>
              <b-icon
                class="app-menu-link-external"
                size="is-small"
                icon="open-in-new"
              />
            </a>
          </li>
        </ul>

        <div
          class="app-menu-locales"
          role="group"
          :aria-label="$t( 'nav.language' )"
        >
          <b-icon
            class="app-menu-locales-icon"
            icon="translate"
          />
          <router-link
            v-for="locale in $i18n.availableLocales"
            :key="locale"
            :to="{ name: $route.name, params: { locale }, query: $route.query, hash: $route.hash }"
            class="app-menu-locale"
            :class="{ 'is-active': locale === currentLocale }"
            :lang="locale"
          >
            {{ $t( 'localeName', locale ) }}
          </router-link>
        </div>

        <div class="app-menu-credits">
          <span>by</span>
          <a :href="config.geoinfoUrl">
            <img
              src="@/assets/logo.svg"
              width="20"
              height="20"
              alt=""
            >
            <span>tudelft3d</span>
          </a>
          <span>+</span>
          <a :href="config.threeDgiUrl">
            <img
              src="@/assets/logo-3dgi.svg"
              width="20"
              height="20"
              alt=""
            >
            <span>3DGI</span>
          </a>
        </div>
      </nav>
    </transition>
  </div>
</template>

<script>
import { appConfig } from '@/config';

export default {

	name: 'AppMenu',

	data() {

		return {
			config: appConfig,
			open: false
		};

	},

	computed: {
		menu() {

			return this.$root.$data.menu;

		},
		releaseType() {

			return this.$root.$data.version_data[ 'release-type' ];

		},
		currentLocale() {

			return this.$route.params.locale;

		},
		currentRouteName() {

			return this.$route.name;

		}
	},

	watch: {
		open( open ) {

			if ( open ) document.addEventListener( 'pointerdown', this.onDocumentPointerDown, true );
			else document.removeEventListener( 'pointerdown', this.onDocumentPointerDown, true );

		},
		'$route.name'() {

			this.close();

		}
	},

	beforeDestroy() {

		document.removeEventListener( 'pointerdown', this.onDocumentPointerDown, true );

	},

	methods: {
		close( restoreFocus = false ) {

			if ( ! this.open ) return;
			this.open = false;
			if ( restoreFocus ) this.$refs.trigger.focus();

		},
		onDocumentPointerDown( event ) {

			if ( ! this.$el.contains( event.target ) ) this.close();

		}
	}
};
</script>

<style>
.app-menu {
  position: relative;
  flex: none;
}

.app-menu-trigger.button {
  gap: 0.15rem;
  padding-inline: 0.6rem 0.85rem;
}

.app-menu-trigger.is-open {
  background: #f3f6f9;
  border-color: #c9d2dc;
}

.app-menu-brand {
  color: #000;
  font-family: 'Barlow', sans-serif;
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.app-menu-popup {
  position: absolute;
  z-index: 40;
  top: calc(100% + 0.4rem);
  left: 0;
  width: 16.5rem;
  padding: 0.5rem;
  background: white;
  border-radius: 0.75rem;
  box-shadow: 0 2px 6px rgb(23 39 55 / 10%), 0 12px 32px rgb(23 39 55 / 18%);
}

.app-menu-release {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.6rem 0.6rem;
  border-bottom: 1px solid #edf1f5;
  font-size: 0.75rem;
}

.app-menu-release-label {
  color: #7a8a99;
  font-weight: 600;
}

.app-menu-version {
  padding: 0.05rem 0.45rem;
  color: #34495e;
  background: #eef2f6;
  border-radius: 999px;
}

a.app-menu-version:hover {
  color: #172737;
  background: #e1e7ee;
}

.app-menu-release-type {
  padding: 0.05rem 0.45rem;
  color: white;
  font-weight: 600;
  background: #da2a2a;
  border-radius: 999px;
}

.app-menu-links {
  margin: 0;
  padding: 0.4rem 0;
  list-style: none;
  border-bottom: 1px solid #edf1f5;
}

.app-menu-link {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.45rem 0.6rem;
  color: #2c3e50;
  font-size: 0.92rem;
  border-radius: 0.5rem;
}

.app-menu-link .icon {
  color: #7a8a99;
}

.app-menu-link:hover,
.app-menu-link:focus-visible {
  color: #172737;
  background: #f1f4f7;
}

.app-menu-link.is-active {
  color: #172737;
  font-weight: 600;
  background: #eef2f6;
}

.app-menu-link.is-active .icon {
  color: #2c3e50;
}

.app-menu-link-external {
  margin-left: auto;
  opacity: 0.6;
}

.app-menu-locales {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.5rem 0.6rem;
  border-bottom: 1px solid #edf1f5;
}

.app-menu-locales-icon {
  margin-right: 0.35rem;
  color: #7a8a99;
}

.app-menu-locale {
  padding: 0.15rem 0.6rem;
  color: #5b6b7b;
  font-size: 0.85rem;
  border-radius: 999px;
}

.app-menu-locale:hover {
  color: #172737;
  background: #f1f4f7;
}

.app-menu-locale.is-active {
  color: white;
  background: #2c3e50;
}

.app-menu-credits {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.55rem 0.6rem 0.3rem;
  color: #a3b0bd;
  font-size: 0.78rem;
}

.app-menu-credits a {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: #34495e;
  font-family: 'Barlow', sans-serif;
  font-weight: 700;
}

.app-menu-credits a:hover {
  color: #172737;
}

.app-menu-popup-enter-active,
.app-menu-popup-leave-active {
  transition: opacity 140ms ease, transform 140ms ease;
}

.app-menu-popup-enter,
.app-menu-popup-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (prefers-reduced-motion: reduce) {
  .app-menu-popup-enter-active,
  .app-menu-popup-leave-active {
    transition: none;
  }
}
</style>
