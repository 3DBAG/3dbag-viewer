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
      width="min(500px, calc(100% - 2rem))"
      :can-cancel="['outside']"
      trap-focus
      @after-enter="focusInput"
      @after-leave="restoreFocus"
    >
      <section
        class="viewer-search message is-primary"
        @keydown.esc.stop.prevent="escapeSearch"
      >
        <header class="message-header">
          <label
            id="viewer-search-label"
            for="viewer-search-input"
          >{{ $t('SearchBar.search') }}</label>
          <button
            type="button"
            class="delete"
            :aria-label="$t('SearchBar.close')"
            @click="isModalActive = false"
          />
        </header>
        <div class="message-body">
          <div
            class="control has-icons-right viewer-search-field"
            :class="{ 'is-loading': isWaiting }"
          >
            <input
              id="viewer-search-input"
              ref="input"
              class="input"
              role="combobox"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="none"
              spellcheck="false"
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
          </div>
          <p
            id="viewer-search-hint"
            class="help"
          >
            {{ $t('SearchBar.hint') }}
          </p>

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
                {{ option.label }}
              </div>
            </div>
          </div>

          <p
            class="help"
            role="status"
          >
            {{ statusMessage }}
          </p>
          <button
            v-if="status === 'error'"
            type="button"
            class="button is-small"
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
  padding: clamp(2rem, 10vh, 7rem) 0;
}

.viewer-search-modal ::v-deep .viewer-search-content {
  display: flex;
  flex-direction: column;
  max-height: 100%;
}

.viewer-search {
  text-align: left;
}

.viewer-search,
.viewer-search .message-body {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.viewer-search .message-header,
.viewer-search-field,
.viewer-search .help,
.viewer-search .button {
  flex-shrink: 0;
}

.viewer-search .button {
  align-self: flex-start;
}

.viewer-search-field.is-loading::after {
  pointer-events: none;
}

.viewer-search-results {
  margin-top: 0.75rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid #dbdbdb;
  border-radius: 0.25rem;
}

.viewer-search-group {
  padding: 0.3rem 0.75rem;
  background: #f5f5f5;
  font-size: 0.875rem;
  font-weight: 600;
}

.viewer-search-option {
  display: flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0.45rem 0.75rem;
  overflow-wrap: anywhere;
  cursor: pointer;
}

.viewer-search-option[aria-disabled="true"] {
  cursor: default;
}

.viewer-search-option:not([aria-disabled="true"]):hover,
.viewer-search-option[aria-selected="true"] {
  background: #e8f3fc;
  color: #142b48;
}
</style>
