<template>
  <section class="viewer-search">
    <Combobox
      :items="comboboxItems"
      :value="selectedValue"
      :query="query"
      :open="open"
      :filter="false"
      :status="comboboxStatus"
      :item-to-label="itemToLabel"
      auto-highlight
      @open-change="onOpenChange"
      @query-change="onQueryChange"
      @value-change="onValueChange"
    >
      <ComboboxLabel class="sr-only">
        {{ t( 'SearchBar.search' ) }}
      </ComboboxLabel>
      <div class="viewer-search-control">
        <span
          class="viewer-search-leading"
          aria-hidden="true"
        >
          <AppIcon
            name="magnify"
            :size="15"
          />
        </span>
        <ComboboxInput
          ref="inputRef"
          class="viewer-search-input"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="none"
          spellcheck="false"
          :placeholder="t( 'SearchBar.hint' )"
          :title="selectedLabel || undefined"
        />
        <ComboboxClear
          v-if="showClear"
          class="viewer-search-clear"
          :aria-label="t( selectedLabel ? 'SearchBar.clearPlace' : 'SearchBar.clear' )"
          @click="onClearClick"
        >
          <AppIcon
            name="close"
            :size="14"
          />
        </ComboboxClear>
      </div>

      <ComboboxContent
        class="viewer-search-panel"
        side="bottom"
        align="start"
        :side-offset="6"
      >
        <ComboboxList
          v-if="groups.length"
          class="viewer-search-results"
        >
          <ComboboxGroup
            v-for="group in groups"
            :key="group.type"
            class="viewer-search-section"
          >
            <ComboboxGroupLabel class="viewer-search-group">
              {{ t( 'SearchBar.groups.' + group.type ) }}
            </ComboboxGroupLabel>
            <ComboboxItem
              v-for="option in group.options"
              :key="option.id"
              :value="option.id"
              :label="option.label"
              :disabled="isWaiting"
              class="viewer-search-option"
            >
              <ComboboxItemIcon class="viewer-search-option-icon">
                <AppIcon
                  :name="groupIcon( option.type )"
                  :size="14"
                />
              </ComboboxItemIcon>
              <span class="viewer-search-option-label">{{ option.label }}</span>
              <span
                class="viewer-search-option-arrow"
                aria-hidden="true"
              >
                <AppIcon
                  name="chevron-right"
                  :size="14"
                />
              </span>
            </ComboboxItem>
          </ComboboxGroup>
        </ComboboxList>

        <div
          class="viewer-search-footer"
          :class="{ 'is-error': status === 'error' }"
        >
          <ComboboxStatus class="viewer-search-status">
            <AppIcon
              v-if="status === 'error'"
              name="alert-circle-outline"
              :size="14"
            />
            <span>{{ statusMessage }}</span>
          </ComboboxStatus>
          <Button
            v-if="status === 'error'"
            class="viewer-search-retry"
            @click="retry"
          >
            {{ t( 'SearchBar.retry' ) }}
          </Button>
        </div>
      </ComboboxContent>
    </Combobox>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { Button } from '@ui-sdk/vue/button';
import {
	Combobox,
	ComboboxClear,
	ComboboxContent,
	ComboboxGroup,
	ComboboxGroupLabel,
	ComboboxInput,
	ComboboxItem,
	ComboboxItemIcon,
	ComboboxLabel,
	ComboboxList,
	ComboboxStatus
} from '@ui-sdk/vue/combobox';
import AppIcon from '@/components/AppIcon.vue';
import { groupSearchResults, resolvePdokPlace, searchPdok } from '@/utils/pdokSearch';

const GROUP_ICONS = {
	adres: 'map-marker',
	weg: 'road',
	postcode: 'mailbox',
	woonplaats: 'city-variant-outline',
	gemeente: 'map-outline',
	pand: 'office-building'
};

const props = defineProps( {
	selectedLabel: { type: String, default: '' }
} );

const emit = defineEmits( [ 'search-start', 'select-place', 'clear-place' ] );

const { t } = useI18n();

const inputRef = ref( null );
const query = ref( props.selectedLabel );
const selectedValue = ref( props.selectedLabel ? '__selected__' : null );
const results = ref( [] );
const status = ref( '' );
const open = ref( false );

let searchTimer = null;
let activeRequest = null;
let failedOption = null;

const groups = computed( () => groupSearchResults( results.value ) );
const options = computed( () => groups.value.flatMap( group => group.options ) );
const isWaiting = computed( () => status.value === 'loading' || status.value === 'locating' );
const showClear = computed( () => Boolean( props.selectedLabel || ( query.value && ! isWaiting.value ) ) );

const comboboxItems = computed( () => options.value.map( option => ( {
	value: option.id,
	label: option.label
} ) ) );

const comboboxStatus = computed( () => {

	if ( status.value === 'loading' || status.value === 'locating' ) return 'loading';
	if ( status.value === 'error' ) return 'error';
	return 'idle';

} );

const statusMessage = computed( () => {

	if ( status.value === 'ready' ) return t( 'SearchBar.results', results.value.length );
	return status.value ? t( 'SearchBar.' + status.value ) : '';

} );

watch( () => props.selectedLabel, label => {

	if ( label ) {

		selectedValue.value = '__selected__';
		query.value = label;

	} else if ( selectedValue.value === '__selected__' ) {

		selectedValue.value = null;
		query.value = '';

	}

} );

function itemToLabel( value ) {

	const found = options.value.find( option => option.id === value );
	if ( found ) return found.label;
	if ( value === '__selected__' ) return props.selectedLabel;
	return String( value ?? '' );

}

function groupIcon( type ) {

	return GROUP_ICONS[ type ] || 'map-marker';

}

function cancelRequest() {

	clearTimeout( searchTimer );
	activeRequest?.abort();
	activeRequest = null;
	failedOption = null;

}

async function runRequest( action, onSuccess, pendingOption = null ) {

	cancelRequest();
	const request = new AbortController();
	activeRequest = request;
	status.value = pendingOption ? 'locating' : 'loading';
	try {

		const result = await action( request.signal );
		if ( ! request.signal.aborted ) onSuccess( result );

	} catch ( error ) {

		if ( request.signal.aborted ) return;
		if ( ! pendingOption ) results.value = [];
		failedOption = pendingOption;
		status.value = 'error';
		open.value = true;

	} finally {

		if ( activeRequest === request ) activeRequest = null;

	}

}

function performSearch( searchText ) {

	return runRequest( signal => searchPdok( searchText, signal ), items => {

		results.value = items;
		status.value = items.length ? 'ready' : 'empty';
		open.value = true;

	} );

}

function selectPlace( option ) {

	if ( isWaiting.value || ! option ) return;
	return runRequest( signal => resolvePdokPlace( option, signal ), result => {

		results.value = [];
		status.value = '';
		open.value = false;
		selectedValue.value = '__selected__';
		query.value = option.label;
		emit( 'select-place', { ...result, label: option.label } );

	}, option );

}

function onOpenChange( nextOpen, details ) {

	if ( nextOpen ) {

		open.value = Boolean( status.value || options.value.length );
		return;

	}

	open.value = false;
	if ( details.reason === 'escape-key' && status.value === 'locating' ) {

		cancelRequest();
		status.value = 'ready';

	}
	if ( props.selectedLabel && status.value !== 'locating' ) {

		cancelRequest();
		results.value = [];
		status.value = '';
		selectedValue.value = '__selected__';
		query.value = props.selectedLabel;

	}

}

function onQueryChange( nextQuery, details ) {

	if ( details.reason === 'item-press' ) return;

	if ( details.reason === 'clear-press' ) {

		clearAll();
		return;

	}

	if ( details.reason !== 'input-change' && details.source !== 'agent' ) {

		query.value = nextQuery;
		return;

	}

	query.value = nextQuery;
	cancelRequest();
	const canSearch = nextQuery.trim().length >= 2;
	if ( ! canSearch ) {

		results.value = [];
		status.value = '';
		open.value = false;
		return;

	}

	open.value = true;
	status.value = 'loading';
	emit( 'search-start' );
	searchTimer = setTimeout( () => performSearch( nextQuery ), 300 );

}

function onValueChange( nextValue, details ) {

	if ( nextValue === null ) {

		if ( details.reason === 'clear-press' ) clearAll();
		return;

	}

	const option = options.value.find( item => item.id === nextValue );
	if ( option ) {

		selectPlace( option );

	}

}

function clearAll() {

	cancelRequest();
	selectedValue.value = null;
	query.value = '';
	results.value = [];
	status.value = '';
	open.value = false;
	emit( 'clear-place' );

}

function onClearClick() {

	if ( props.selectedLabel ) clearAll();

}

function retry() {

	if ( failedOption ) {

		selectPlace( failedOption );

	} else {

		open.value = true;
		performSearch( query.value );

	}

}

onBeforeUnmount( () => {

	cancelRequest();

} );
</script>

<style>
.viewer-search {
	position: relative;
	width: 21rem;
	min-width: 0;
}

.viewer-search-control {
	position: relative;
	display: flex;
	align-items: center;
	box-shadow: var(--ui-shadow);
}

.viewer-search-leading {
	position: absolute;
	inset-inline-start: 0.65rem;
	display: inline-flex;
	align-items: center;
	color: var(--ui-muted-foreground);
	pointer-events: none;
}

.viewer-search-input {
	padding-inline-start: 2.15rem;
	padding-inline-end: 2.25rem;
	border-color: var(--ui-input);
	background: var(--ui-background);
	color: var(--ui-foreground);
	text-overflow: ellipsis;
}

.viewer-search-input:hover {
	border-color: var(--ui-foreground);
}

.viewer-search-input:focus-visible {
	border-color: var(--ui-foreground);
}

.viewer-search-clear {
	position: absolute;
	inset-inline-end: 0;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 2.25rem;
	height: 2.25rem;
	padding: 0;
	border: 0;
	background: transparent;
	color: var(--ui-muted-foreground);
	cursor: pointer;
}

.viewer-search-clear:hover {
	color: var(--ui-foreground);
	background: transparent;
}

.viewer-search-panel {
	width: var(--anchor-width);
	min-width: 20rem;
	padding: 0;
	overflow: hidden;
}

.viewer-search-results {
	max-height: min(20rem, 45vh);
	overflow-y: auto;
	overscroll-behavior: contain;
}

.viewer-search-group {
	position: sticky;
	top: 0;
	z-index: 1;
	padding: 0.35rem 0.75rem;
	background: var(--surface-subtle);
	border-bottom: 1px solid var(--ui-border);
	color: var(--ui-muted-foreground);
	font-size: 0.6875rem;
	font-weight: 600;
	letter-spacing: 0.06em;
	text-transform: uppercase;
}

.viewer-search-section + .viewer-search-section .viewer-search-group {
	border-top: 1px solid var(--ui-border);
}

.viewer-search-option {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	min-height: 2.5rem;
	padding: 0.45rem 0.75rem;
	scroll-margin-top: 1.85rem;
	color: var(--ui-foreground);
}

.viewer-search-option + .viewer-search-option {
	border-top: 1px solid var(--ui-muted);
}

.viewer-search-option-icon {
	width: 1.65rem;
	height: 1.65rem;
	background: var(--ui-muted);
	color: var(--ui-foreground);
}

.viewer-search-option-label {
	flex: 1;
	min-width: 0;
	font-size: 0.8125rem;
	line-height: 1.35;
	overflow-wrap: anywhere;
}

.viewer-search-option-arrow {
	flex-shrink: 0;
	color: var(--ui-foreground);
	opacity: 0;
	transition: opacity 100ms ease, transform 100ms ease;
}

.viewer-search-option[data-highlighted] {
	background: var(--ui-muted);
}

.viewer-search-option[data-highlighted] .viewer-search-option-icon {
	background: var(--ui-primary);
	color: var(--ui-primary-foreground);
}

.viewer-search-option[data-highlighted] .viewer-search-option-arrow {
	opacity: 1;
	transform: translateX(2px);
}

.viewer-search-footer {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	padding: 0.45rem 0.75rem;
	background: var(--surface-subtle);
	border-top: 1px solid var(--ui-border);
}

.viewer-search-status {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
	padding: 0;
	font-size: 0.75rem;
	color: var(--ui-muted-foreground);
}

.viewer-search-footer.is-error .viewer-search-status {
	color: var(--ui-destructive);
}

.viewer-search-retry {
	height: 1.75rem;
	padding-inline: 0.6rem;
	font-size: 0.75rem;
}

@media screen and (max-width: 480px) {
	.viewer-search {
		flex: 1 1 calc(100% - 2.75rem);
		width: auto;
	}
}
</style>
