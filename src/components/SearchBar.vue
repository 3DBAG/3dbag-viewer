<template>
  <section
    class="viewer-search"
    @focusout="onFocusOut"
    @keydown.esc="escapeSearch"
  >
    <label
      id="viewer-search-label"
      class="is-sr-only"
      for="viewer-search-input"
    >{{ $t('SearchBar.search') }}</label>
    <p
      id="viewer-search-hint"
      class="is-sr-only"
    >
      {{ $t('SearchBar.hint') }}
    </p>
    <div
      class="control has-icons-left viewer-search-field"
      :class="{ 'has-icons-right': showClear, 'is-loading': isWaiting && !showClear }"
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
        :title="!editing && selectedLabel ? selectedLabel : undefined"
        aria-autocomplete="list"
        aria-describedby="viewer-search-hint"
        aria-controls="viewer-search-results"
        :aria-expanded="String(expanded)"
        :aria-activedescendant="activeId"
        :value="editing ? query : selectedLabel"
        @focus="openResults"
        @click="openResults"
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
        v-if="showClear"
        type="button"
        class="viewer-search-clear"
        :aria-label="$t(selectedLabel ? 'SearchBar.clearPlace' : 'SearchBar.clear')"
        @mousedown.prevent
        @click="clearSearch"
      >
        <span
          class="mdi mdi-18px mdi-close-circle"
          aria-hidden="true"
        />
      </button>
    </div>
    <div
      v-show="showResults"
      class="viewer-search-panel"
    >
      <div
        v-show="expanded"
        id="viewer-search-results"
        class="viewer-search-results"
        role="listbox"
        tabindex="-1"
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
        :class="{ 'is-error': status === 'error' }"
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
    </div>
  </section>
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
	props: {
		selectedLabel: { type: String, default: '' }
	},
	data() {

		return {
			query: '',
			editing: false,
			results: [],
			status: '',
			activeIndex: - 1,
			showResults: false
		};

	},
	computed: {
		showClear() {

			return Boolean( this.selectedLabel || ( this.query && ! this.isWaiting ) );

		},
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
		selectedLabel( label ) {

			if ( ! label || this.editing ) return;
			this.$nextTick( () => {

				const input = this.$refs.input;
				if ( input === document.activeElement ) input.select();

			} );

		}
	},
	mounted() {

		document.addEventListener( 'pointerdown', this.onPointerDown, true );

	},
	beforeDestroy() {

		document.removeEventListener( 'pointerdown', this.onPointerDown, true );
		this.cancelRequest();

	},
	methods: {
		focusInput() {

			this.$refs.input?.focus();

		},
		onPointerDown( event ) {

			if ( ! this.$el.contains( event.target ) ) this.dismissResults();

		},
		onFocusOut( event ) {

			if ( this.$el.contains( event.relatedTarget ) ) return;
			if ( this.selectedLabel && this.status !== 'locating' ) this.clearQuery();
			else this.dismissResults();

		},
		openResults() {

			this.editing = true;
			this.showResults = Boolean( this.status );

		},
		dismissResults() {

			this.showResults = false;
			this.activeIndex = - 1;

		},
		optionId( option ) {

			return 'viewer-search-option-' + option.id;

		},
		groupIcon( type ) {

			return GROUP_ICONS[ type ] || 'map-marker';

		},
		clearSearch() {

			this.clearQuery();
			this.$emit( 'clear-place' );
			this.focusInput();

		},
		clearQuery() {

			this.cancelRequest();
			this.query = '';
			this.editing = false;
			this.results = [];
			this.status = '';
			this.dismissResults();

		},
		cancelRequest() {

			clearTimeout( this.searchTimer );
			this.request?.abort();
			this.request = null;
			this.failedOption = null;

		},
		onInput( event ) {

			if ( event.isComposing || ( this.editing && event.target.value === this.query ) ) return;
			this.editing = true;
			this.query = event.target.value;
			this.cancelRequest();
			this.activeIndex = - 1;
			const canSearch = this.query.trim().length >= 2;
			if ( ! canSearch || ! this.expanded ) this.results = [];
			this.showResults = canSearch;
			this.status = canSearch ? 'loading' : '';
			if ( canSearch ) {

				this.$emit( 'search-start' );
				this.searchTimer = setTimeout( this.search, 300 );

			}

		},
		async runRequest( action, onSuccess, failedOption = null ) {

			this.cancelRequest();
			const request = new AbortController();
			this.request = request;
			this.status = failedOption ? 'locating' : 'loading';
			try {

				const result = await action( request.signal );
				if ( ! request.signal.aborted ) onSuccess( result );

			} catch ( error ) {

				if ( request.signal.aborted ) return;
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

				this.clearQuery();
				this.$emit( 'select-place', { ...result, label: option.label } );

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
		escapeSearch( event ) {

			if ( event.isComposing || ! this.showResults ) return;
			event.preventDefault();
			event.stopPropagation();
			if ( this.$refs.input !== document.activeElement ) this.focusInput();
			this.dismissResults();
			if ( this.status === 'locating' ) {

				this.cancelRequest();
				this.status = 'ready';

			}

		}
	}
};
</script>

<style scoped>
.viewer-search {
  position: relative;
  width: 22rem;
  min-width: 0;
}

.viewer-search-panel {
  position: absolute;
  z-index: 5;
  top: calc(100% + 0.25rem);
  inset-inline: 0;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid #d6dde6;
  border-radius: 0.5rem;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.18);
}

.viewer-search-field.is-loading::after {
  right: 0.75rem;
  pointer-events: none;
}

.viewer-search-input {
  border-color: #d6dde6;
  color: #1e293b;
  box-shadow: none;
  text-overflow: ellipsis;
  transition: background-color 120ms ease, border-color 120ms ease, box-shadow 120ms ease;
}

.viewer-search-input::placeholder {
  color: #64748b;
  font-size: 0.875em;
}

.viewer-search-input:focus {
  background: #ffffff;
  border-color: #2d5fc1;
  box-shadow: 0 0 0 3px rgba(45, 95, 193, 0.16);
}

.viewer-search-field.has-icons-left .viewer-search-leading {
  color: #64748b;
}

.viewer-search-clear {
  position: absolute;
  inset-block: 0;
  inset-inline-end: 0;
  display: grid;
  place-items: center;
  width: 2.5rem;
  border: 0;
  padding: 0;
  background: transparent;
  color: #94a3b8;
  line-height: 1;
  cursor: pointer;
}

.viewer-search-clear:hover {
  color: #475569;
}

.viewer-search-results {
  max-height: min(20rem, 45vh);
  overflow-y: auto;
  overscroll-behavior: contain;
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
  scroll-margin-top: 2rem;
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
  padding: 0.55rem 1rem;
  background: #f8fafc;
  border-top: 1px solid #eef2f6;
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

@media screen and (max-width: 480px) {
  .viewer-search {
    flex: 1 1 calc(100% - 3.25rem);
  }
}
</style>
