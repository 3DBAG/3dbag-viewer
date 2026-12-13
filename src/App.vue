<template>
  <div
    id="app"
    :class="{ 'has-page-menu': currentRouteName !== 'Viewer' }"
    :style="appStyle"
  >
    <header class="site-header">
      <div
        v-if="serviceNoticeVisible"
        ref="serviceNotice"
        class="service-notice"
        role="status"
        aria-live="polite"
      >
        <b-icon
          class="service-notice-icon"
          icon="alert"
          aria-hidden="true"
        />
        <span class="is-sr-only">{{ serviceNoticeTitle }}:</span>
        <span>{{ serviceNoticeBody }}</span>
        <button
          class="delete service-notice-close"
          type="button"
          :aria-label="$t('serviceNotice.dismiss')"
          @click="dismissServiceNotice"
        />
      </div>
    </header>
    <div
      v-if="currentRouteName !== 'Viewer'"
      class="page-menu"
    >
      <AppMenu />
    </div>
    <router-view />
  </div>
</template>

<script>

import AppMenu from '@/components/AppMenu.vue';
import { resolveLocalizedText } from '@/utils/attributeStyles';

export default {

	name: 'App',
	components: {
		AppMenu
	},

	data() {

		return {

			serviceNoticeVisible: Boolean( this.$root.$data.serviceNotice ),
			serviceNoticeHeight: 0,
			serviceNoticeObserver: null,

		};

	},

	computed: {
		serviceNotice() {

			return this.$root.$data.serviceNotice;

		},
		serviceNoticeTitle() {

			return resolveLocalizedText( this.serviceNotice.title, this.currentLocale, this.$t( 'serviceNotice.title' ) );

		},
		serviceNoticeBody() {

			const body = this.serviceNotice.body;
			const fallback = typeof body === 'string' ? body : Object.values( body )[ 0 ];
			return resolveLocalizedText( body, this.currentLocale, fallback );

		},
		appStyle() {

			return this.serviceNoticeHeight === null ? {} : {
				'--service-notice-height': `${ this.serviceNoticeHeight }px`
			};

		},
		currentLocale() {

			return this.$route.params.locale;

		},
		currentRouteName() {

			return this.$route.name;

		}
	},

	mounted() {

		this.$nextTick( () => {

			if ( ! this.serviceNoticeVisible ) return;

			this.updateServiceNoticeHeight();
			window.addEventListener( 'resize', this.updateServiceNoticeHeight );

			if ( typeof ResizeObserver !== 'undefined' ) {

				this.serviceNoticeObserver = new ResizeObserver( this.updateServiceNoticeHeight );
				this.serviceNoticeObserver.observe( this.$refs.serviceNotice );

			}

		} );

	},

	beforeDestroy() {

		window.removeEventListener( 'resize', this.updateServiceNoticeHeight );

		if ( this.serviceNoticeObserver ) this.serviceNoticeObserver.disconnect();

	},

	methods: {
		dismissServiceNotice() {

			this.serviceNoticeVisible = false;
			this.serviceNoticeHeight = 0;

			if ( this.serviceNoticeObserver ) {

				this.serviceNoticeObserver.disconnect();
				this.serviceNoticeObserver = null;

			}

		},
		updateServiceNoticeHeight() {

			if ( this.$refs.serviceNotice ) {

				this.serviceNoticeHeight = this.$refs.serviceNotice.offsetHeight;

			}

		},
	}

};
</script>

<style>
html, body {
  height: 100%;
  width: 100%;
  margin: 0px;
}

#app {

  --service-notice-height: 3rem;

  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  box-sizing: border-box;
  height: 100%;
  width: 100%;
  margin: 0;
  padding: var(--service-notice-height) 0 0 0;

}

#app.has-page-menu {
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
  gap: 0.35rem;
  width: 100%;
  min-height: 3rem;
  padding: 0.65rem 1rem;
  color: white;
  font-size: 0.875rem;
  line-height: 1.25rem;
  text-align: center;
  background-color: #da2a2a;
}

.service-notice-icon {
  flex: 0 0 auto;
}

.service-notice-close {
  flex: 0 0 auto;
  margin-left: 0.25rem;
}

.page-menu {
  position: fixed;
  z-index: 30;
  top: calc(var(--service-notice-height) + 0.5rem);
  left: 0.5rem;
}

@media screen and (max-width: 768px) {
  #app {
    --service-notice-height: 5.5rem;
  }

}
</style>
