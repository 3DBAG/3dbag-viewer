<template>
  <div class="control">
    <b-button
      ref="trigger"
      icon-left="magnify"
      class="is-primary"
      :aria-label="$t('SearchBar.search')"
      @click="isModalActive = true"
    >
      <span class="is-hidden-mobile">{{ $t('SearchBar.search') }}</span>
    </b-button>

    <b-modal
      v-model="isModalActive"
      aria-role="dialog"
      aria-modal
      aria-labelledby="viewer-search-label"
      custom-class="viewer-search-modal"
      custom-content-class="viewer-search-content"
      width="min(520px, calc(100% - 1.5rem))"
      :can-cancel="['outside']"
      trap-focus
      @after-enter="focusInput"
      @after-leave="restoreFocus"
    >
      <section
        class="viewer-search"
        @keydown.esc.stop.prevent="escapeSearch"
      >
        <header class="viewer-search-header">
          <label
            id="viewer-search-label"
            class="viewer-search-title"
            for="viewer-search-input"
          >{{ $t('SearchBar.search') }}</label>
          <button
            type="button"
            class="delete"
            :aria-label="$t('SearchBar.close')"
            @click="isModalActive = false"
          />
        </header>
        <div class="viewer-search-bar">
          <div
            class="control has-icons-left has-icons-right viewer-search-field"
            :class="{ 'is-loading': isWaiting }"
          >
            <input
              id="viewer-search-input"
              ref="input"
              class="input viewer-search-input"
              role="combobox"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="none"
              spellcheck="false"
              :placeholder="$t('SearchBar.hint')"
              aria-autocomplete="list"
              aria-describedby="viewer-search-hint"
              aria-controls="viewer-search-results"
              :aria-expanded="String(expanded)"
              :aria-activedescendant="activeId"
              :value="query"
              @input="onInput"
              @compositionend="onInput"
              @keydown.down="moveActive($event, 1)"
              @keydown.up="moveActive($event, -1)"
              @keydown.enter="confirmActive"
            >
            <span class="icon is-left viewer-search-leading">
              <b-icon
                icon="magnify"
                size="is-small"
                aria-hidden="true"
              />
            </span>
            <button
              v-if="query && ! isWaiting"
              type="button"
              class="icon is-right viewer-search-clear"
              :aria-label="$t('SearchBar.clear')"
              @mousedown.prevent
              @click="clearQuery"
            >
              <b-icon
                icon="close-circle"
                size="is-small"
                aria-hidden="true"
              />
            </button>
          </div>
          <p
            id="viewer-search-hint"
            class="viewer-search-hint"
            :class="{ 'is-sr-only': expanded }"
          >
            {{ $t('SearchBar.hint') }}
          </p>
        </div>

        <div
          v-show="expanded"
          id="viewer-search-results"
          class="viewer-search-results"
          role="listbox"
          :aria-busy="String(isWaiting)"
          aria-labelledby="viewer-search-label"
        >
          <div
            v-for="group in groups"
            :key="group.type"
            class="viewer-search-section"
            role="group"
            :aria-labelledby="'viewer-search-group-' + group.type"
          >
            <div
              :id="'viewer-search-group-' + group.type"
              class="viewer-search-group"
            >
              {{ $t('SearchBar.groups.' + group.type) }}
            </div>
            <div
              v-for="option in group.options"
              :id="optionId(option)"
              :key="option.id"
              class="viewer-search-option"
              role="option"
              :aria-disabled="isWaiting ? 'true' : undefined"
              :aria-selected="String(activeOption === option)"
              @mousedown.prevent
              @click="selectPlace(option)"
            >
              <span
                class="viewer-search-option-icon"
                aria-hidden="true"
              >
                <b-icon
                  :icon="groupIcon(option.type)"
                  size="is-small"
                />
              </span>
              <span class="viewer-search-option-label">{{ option.label }}</span>
              <span
                class="viewer-search-option-arrow"
                aria-hidden="true"
              >
                <b-icon
                  icon="chevron-right"
                  size="is-small"
                />
              </span>
            </div>
          </div>
        </div>

        <div
          class="viewer-search-footer"
          :class="{
            'is-empty': ! statusMessage && status !== 'error',
            'is-error': status === 'error'
          }"
        >
          <p
            class="viewer-search-status"
            role="status"
          >
            <b-icon
              v-if="status === 'error'"
              icon="alert-circle-outline"
              size="is-small"
              aria-hidden="true"
            />
            <span>{{ statusMessage }}</span>
          </p>
          <button
            v-if="status === 'error'"
            type="button"
            class="button is-small is-primary is-outlined"
            @click="retry"
          >
            {{ $t('SearchBar.retry') }}
          </button>
        </div>
      </section>
    </b-modal>
  </div>
</template>

<script>
import { groupSearchResults, resolvePdokPlace, searchPdok } from '@/utils/pdokSearch';

const GROUP_ICONS = {
	adres: 'map-marker',
	weg: 'road',
	postcode: 'mailbox',
	woonplaats: 'city-variant-outline',
	gemeente: 'map-outline',
	pand: 'office-building'
};

export default {
	name: 'SearchBar',
	data() {

		return {
			query: '',
			results: [],
			status: '',
			activeIndex: - 1,
			showResults: false,
			isModalActive: false
		};

	},
	computed: {
		groups() {

			return groupSearchResults( this.results );

		},
		options() {

			return this.groups.flatMap( group => group.options );

		},
		expanded() {

			return this.showResults && this.options.length > 0;

		},
		isWaiting() {

			return this.status === 'loading' || this.status === 'locating';

		},
		activeOption() {

			return this.expanded ? this.options[ this.activeIndex ] : undefined;

		},
		activeId() {

			return this.activeOption ? this.optionId( this.activeOption ) : undefined;

		},
		statusMessage() {

			if ( this.status === 'ready' ) return this.$tc( 'SearchBar.results', this.results.length );
			return this.status ? this.$t( 'SearchBar.' + this.status ) : '';

		}
	},
	watch: {
		isModalActive( open ) {

			if ( open ) {

				this.$emit( 'search-open' );
				return;

			}

			this.cancelRequest();
			this.query = '';
			this.results = [];
			this.showResults = false;
			this.activeIndex = - 1;
			this.status = '';

		}
	},
	beforeDestroy() {

		this.cancelRequest();

	},
	methods: {
		focusInput() {

			this.$refs.input?.focus();

		},
		restoreFocus() {

			this.$refs.trigger?.$el.focus();

		},
		optionId( option ) {

			return 'viewer-search-option-' + option.id;

		},
		groupIcon( type ) {

			return GROUP_ICONS[ type ] || 'map-marker';

		},
		clearQuery() {

			this.cancelRequest();
			this.query = '';
			this.results = [];
			this.showResults = false;
			this.activeIndex = - 1;
			this.status = '';
			this.focusInput();

		},
		cancelRequest() {

			clearTimeout( this.searchTimer );
			this.request?.abort();
			this.request = null;
			this.failedOption = null;

		},
		onInput( event ) {

			if ( event.isComposing || event.target.value === this.query ) return;
			this.query = event.target.value;
			this.cancelRequest();
			this.activeIndex = - 1;
			const canSearch = this.query.trim().length >= 2;
			if ( ! canSearch || ! this.expanded ) this.results = [];
			this.showResults = canSearch;
			this.status = canSearch ? 'loading' : '';
			if ( canSearch ) this.searchTimer = setTimeout( this.search, 300 );

		},
		async runRequest( action, onSuccess, failedOption = null ) {

			this.cancelRequest();
			const request = new AbortController();
			this.request = request;
			this.status = failedOption ? 'locating' : 'loading';
			try {

				const result = await action( request.signal );
				if ( ! request.signal.aborted && this.isModalActive ) onSuccess( result );

			} catch ( error ) {

				if ( request.signal.aborted || ! this.isModalActive ) return;
				if ( ! failedOption ) this.results = [];
				this.failedOption = failedOption;
				this.status = 'error';

			} finally {

				if ( this.request === request ) this.request = null;

			}

		},
		search() {

			const query = this.query;
			return this.runRequest( signal => searchPdok( query, signal ), results => {

				this.results = results;
				this.status = results.length ? 'ready' : 'empty';

			} );

		},
		selectPlace( option ) {

			if ( this.isWaiting || ! this.options.includes( option ) ) return;
			return this.runRequest( signal => resolvePdokPlace( option, signal ), result => {

				this.$emit( 'select-place', result );
				this.isModalActive = false;

			}, option );

		},
		retry() {

			this.focusInput();
			if ( this.failedOption ) {

				this.selectPlace( this.failedOption );

			} else {

				this.showResults = true;
				this.search();

			}

		},
		moveActive( event, direction ) {

			if ( event.isComposing || this.isWaiting || ! this.options.length ) return;
			event.preventDefault();
			this.showResults = true;
			const last = this.options.length - 1;
			this.activeIndex = this.activeIndex < 0 && direction < 0 ? last :
				Math.max( 0, Math.min( last, this.activeIndex + direction ) );
			this.$nextTick( () => document.getElementById( this.activeId )?.scrollIntoView( { block: 'nearest' } ) );

		},
		confirmActive( event ) {

			if ( event.isComposing || this.isWaiting || ! this.expanded ) return;
			const option = this.activeOption || ( this.options.length === 1 ? this.options[ 0 ] : null );
			if ( ! option ) return;
			event.preventDefault();
			this.selectPlace( option );

		},
		escapeSearch() {

			if ( this.expanded ) {

				this.showResults = false;
				this.activeIndex = - 1;
				if ( this.status === 'locating' ) {

					this.cancelRequest();
					this.status = 'ready';

				}

			} else {

				this.isModalActive = false;

			}

		}
	}
};
</script>

<style scoped>
.viewer-search-modal {
  justify-content: flex-start;
  padding: clamp(1.5rem, 9vh, 6rem) 0;
}

.viewer-search-modal ::v-deep .viewer-search-content {
  display: flex;
  flex-direction: column;
  max-height: 100%;
  overflow: visible;
}

.viewer-search {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  text-align: left;
  background: #ffffff;
  border-radius: 0.75rem;
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28), 0 0 0 1px rgba(15, 23, 42, 0.08);
}

.viewer-search-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  padding: 0.8rem 1rem 0.75rem;
  background: #2c3e50;
  color: #ffffff;
}

.viewer-search-title {
  font-size: 0.95rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: inherit;
}

.viewer-search-bar {
  flex-shrink: 0;
  padding: 0.9rem 1rem 0.75rem;
  background: #ffffff;
}

.viewer-search-field.is-loading::after {
  right: 0.75rem;
  pointer-events: none;
}

.viewer-search-input {
  height: 2.75rem;
  border-color: #d6dde6;
  border-radius: 0.5rem;
  background: #f8fafc;
  color: #1e293b;
  font-size: 0.95rem;
  box-shadow: none;
  transition: background-color 120ms ease, border-color 120ms ease, box-shadow 120ms ease;
}

.viewer-search-input::placeholder {
  color: #94a3b8;
}

.viewer-search-input:focus {
  background: #ffffff;
  border-color: #2d5fc1;
  box-shadow: 0 0 0 3px rgba(45, 95, 193, 0.16);
}

.viewer-search-field.has-icons-left .viewer-search-leading {
  height: 2.75rem;
  color: #64748b;
}

.viewer-search-field.has-icons-right .viewer-search-clear {
  height: 2.75rem;
  border: 0;
  background: transparent;
  color: #94a3b8;
  pointer-events: auto;
  cursor: pointer;
}

.viewer-search-field.has-icons-right .viewer-search-clear:hover {
  color: #475569;
}

.viewer-search-hint {
  margin-top: 0.45rem;
  font-size: 0.78rem;
  color: #64748b;
}

.viewer-search-results {
  overflow-y: auto;
  overscroll-behavior: contain;
  border-top: 1px solid #e2e8f0;
  background: #ffffff;
}

.viewer-search-group {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 0.4rem 1rem;
  background: #f8fafc;
  border-bottom: 1px solid #eef2f6;
  color: #64748b;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.viewer-search-section + .viewer-search-section .viewer-search-group {
  border-top: 1px solid #e2e8f0;
}

.viewer-search-option {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 2.85rem;
  padding: 0.5rem 1rem;
  color: #1e293b;
  cursor: pointer;
  transition: background-color 110ms ease, color 110ms ease;
}

.viewer-search-option + .viewer-search-option {
  border-top: 1px solid #f1f5f9;
}

.viewer-search-option-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 1.85rem;
  height: 1.85rem;
  border-radius: 0.45rem;
  background: #f1f5f9;
  color: #2c3e50;
  transition: background-color 110ms ease, color 110ms ease;
}

.viewer-search-option-label {
  flex: 1;
  min-width: 0;
  font-size: 0.92rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.viewer-search-option-arrow {
  flex-shrink: 0;
  color: #2d5fc1;
  opacity: 0;
  transition: opacity 110ms ease, transform 110ms ease;
}

.viewer-search-option[aria-disabled="true"] {
  cursor: default;
  opacity: 0.65;
}

.viewer-search-option:not([aria-disabled="true"]):hover,
.viewer-search-option[aria-selected="true"] {
  background: #eef4fc;
  color: #1c3d7a;
}

.viewer-search-option:not([aria-disabled="true"]):hover .viewer-search-option-icon,
.viewer-search-option[aria-selected="true"] .viewer-search-option-icon {
  background: #2d5fc1;
  color: #ffffff;
}

.viewer-search-option:not([aria-disabled="true"]):hover .viewer-search-option-arrow,
.viewer-search-option[aria-selected="true"] .viewer-search-option-arrow {
  opacity: 1;
  transform: translateX(2px);
}

.viewer-search-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-shrink: 0;
  padding: 0.55rem 1rem;
  background: #f8fafc;
  border-top: 1px solid #eef2f6;
}

.viewer-search-footer.is-empty {
  height: 0;
  padding: 0;
  border-top: 0;
  overflow: hidden;
}

.viewer-search-status {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
  color: #64748b;
}

.viewer-search-footer.is-error .viewer-search-status {
  color: #da2a2a;
}
</style>
