<template>
  <div
    id="building-info"
    class="building-info"
  >
    <Popover
      v-model:open="open"
      @open-change="onOpenChange"
    >
      <PopoverTrigger class="building-info-trigger">
        <AppIcon
          name="table"
          :size="15"
        />
        <span class="building-info-trigger-label">{{ t( 'attributes' ) }}</span>
        <AppIcon
          :name="open ? 'chevron-down' : 'chevron-up'"
          :size="14"
        />
      </PopoverTrigger>
      <PopoverContent
        class="building-info-popover"
        side="top"
        align="start"
        :side-offset="6"
      >
        <PopoverTitle class="sr-only">
          {{ t( 'attributes' ) }}
        </PopoverTitle>

        <div class="building-info-header">
          <div class="building-info-id-bar">
            <template v-if="bagPandId">
              <CopyButton
                class="building-info-action-btn"
                :value="bagFullId"
                :icon-size="12"
                :title="t( 'BuildingInfo.copyBagId' )"
                :aria-label="t( 'BuildingInfo.copyBagId' )"
              />
              <code class="building-info-id"><span class="building-info-id-prefix">{{ bagFullId.slice( 0, - bagPandId.length ) }}</span><span>{{ bagPandId }}</span></code>
              <a
                class="building-info-bag-link"
                :href="appConfig.bagViewerUrl + '/?objectId=' + bagPandId"
                target="_blank"
                rel="noopener noreferrer"
                :title="t( 'BuildingInfo.openBagViewer' )"
                :aria-label="t( 'BuildingInfo.openBagViewer' )"
              >
                <span>BAG</span>
                <AppIcon
                  name="open-in-new"
                  :size="11"
                />
              </a>
            </template>
            <span
              v-else
              class="building-info-fallback-title"
            >{{ t( 'attributes' ) }}</span>
          </div>
          <PopoverClose
            class="building-info-close"
            :aria-label="t( 'BuildingInfo.close' )"
          >
            <AppIcon
              name="close"
              :size="14"
            />
          </PopoverClose>
        </div>

        <div
          v-if="bagPandId"
          class="building-info-address-row"
        >
          <AppIcon
            class="building-info-address-icon"
            name="map-marker"
            :size="14"
          />
          <span
            class="building-info-address"
            :class="{ 'is-muted': ! addressInfo.address, 'is-pending': addressPending && addressInfo.address }"
            :title="addressInfo.address || undefined"
          >{{ addressInfo.address || ( addressPending ? ( showLoadingText ? t( 'BuildingInfo.loadingAddress' ) : '' ) : t( 'BuildingInfo.noAddress' ) ) }}</span>
          <span
            v-if="! addressPending && addressInfo.total > 1"
            class="building-info-more-count"
          >(+{{ addressInfo.total - 1 }})</span>
        </div>

        <div class="building-info-table-wrap">
          <table class="data-table building-info-table">
            <thead>
              <tr>
                <th>{{ t( 'attribute' ) }}</th>
                <th>{{ t( 'value' ) }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="name in attrNames"
                :key="name"
              >
                <td>
                  <a
                    v-if="documentationEnabled"
                    target="_blank"
                    rel="noopener noreferrer"
                    :href="appConfig.docsUrl + '/' + currentLocale + '/schema/attributes/#' + name"
                  >{{ name }}</a>
                  <span v-else>{{ name }}</span>
                </td>
                <td>
                  <code>{{ building.attributes[ name ] }}</code>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="building-info-footer">
          <p
            v-if="documentationEnabled"
            class="building-info-doc-note"
          >
            {{ t( 'BuildingInfo.attr1' ) }}
            <a
              target="_blank"
              rel="noopener noreferrer"
              :href="appConfig.docsUrl + '/' + currentLocale + '/schema/attributes/'"
            >{{ t( 'documentation' ) }}</a>.
          </p>
          <Button
            v-if="feedbackEnabled"
            class="building-info-report"
            data-variant="destructive"
            @click="emit( 'report-data' )"
          >
            <AppIcon
              name="alert-circle-outline"
              :size="14"
            />
            <span>{{ t( 'viewer.issue' ) }}</span>
          </Button>
        </div>
      </PopoverContent>
    </Popover>

    <div
      v-if="heightFormatted !== null"
      class="building-metric"
      :title="heightTitle"
    >
      <AppIcon
        name="height"
        :size="14"
      />
      <span class="building-metric-label">{{ t( 'BuildingInfo.height' ) }}</span>
      <span class="building-metric-value is-height"><strong>{{ heightFormatted }}</strong> m</span>
      <span
        v-if="building.heightReference !== 'OBJECT_MIN_VERTEX'"
        class="building-metric-detail"
      >({{ t( 'BuildingInfo.ellipsoid' ) }})</span>
    </div>

    <div
      v-if="azimuthFormatted !== null"
      class="building-metric"
      :title="t( 'BuildingInfo.surfaceSlope' )"
    >
      <AppIcon
        name="slope"
        :size="14"
      />
      <span class="building-metric-label">{{ t( 'BuildingInfo.slope' ) }}</span>
      <span class="building-metric-value is-slope"><strong>{{ azimuthFormatted }}</strong>°</span>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { Button } from '@ui-sdk/vue/button';
import {
	Popover,
	PopoverClose,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger
} from '@ui-sdk/vue/popover';
import AppIcon from '@/components/AppIcon.vue';
import CopyButton from '@/components/CopyButton.vue';
import { appConfig } from '@/config';
import { fetchPandAddresses, normalizePandId } from '@/utils/pdokSearch';

const pandAddressCache = new Map();

const props = defineProps( {
	documentationEnabled: {
		type: Boolean,
		default: true
	},
	feedbackEnabled: {
		type: Boolean,
		default: true
	},
	visibleAttributes: {
		type: Array,
		default: null
	},
	building: { type: Object, required: true }
} );

const emit = defineEmits( [ 'report-data' ] );

const route = useRoute();
const { t } = useI18n();
const open = defineModel( 'open', { type: Boolean, default: true } );
const currentLocale = computed( () => String( route.params.locale || 'en' ) );

const bagPandId = computed( () => normalizePandId( props.building.attributes?.identificatie ) );
const bagFullId = computed( () => String( props.building.attributes?.identificatie || '' ).trim() );

const EMPTY_ADDRESS = { total: 0, address: '' };
const addressPending = ref( false );
const showLoadingText = ref( false );
const addressInfo = ref( EMPTY_ADDRESS );

watch( bagPandId, async ( pandId, _, onCleanup ) => {

	if ( ! pandId ) {

		addressPending.value = false;
		showLoadingText.value = false;
		addressInfo.value = EMPTY_ADDRESS;
		return;

	}

	const cached = pandAddressCache.get( pandId );
	if ( cached ) {

		addressPending.value = false;
		showLoadingText.value = false;
		addressInfo.value = cached;
		return;

	}

	const controller = new AbortController();
	addressPending.value = true;
	showLoadingText.value = false;
	// Delay showing the loading text so fast PDOK lookups transition directly without flickering.
	const timer = setTimeout( () => {

		addressInfo.value = EMPTY_ADDRESS;
		showLoadingText.value = true;

	}, 250 );
	onCleanup( () => {

		clearTimeout( timer );
		controller.abort();

	} );

	try {

		const result = await fetchPandAddresses( pandId, controller.signal );
		if ( controller.signal.aborted ) return;
		pandAddressCache.set( pandId, result );
		addressInfo.value = result;

	} catch {

		if ( ! controller.signal.aborted ) addressInfo.value = EMPTY_ADDRESS;

	} finally {

		clearTimeout( timer );
		if ( ! controller.signal.aborted ) {

			addressPending.value = false;
			showLoadingText.value = false;

		}

	}

}, { immediate: true } );

const attrNames = computed( () => {

	const { attributes } = props.building;
	const keys = props.visibleAttributes === null ?
		Object.keys( attributes ) :
		props.visibleAttributes.filter( name => Object.prototype.hasOwnProperty.call( attributes, name ) );
	return bagPandId.value ? keys.filter( name => name !== 'identificatie' ) : keys;

} );

const heightFormatted = computed( () => {

	const { height } = props.building;
	return Number.isFinite( height ) ? height.toFixed( 1 ) : null;

} );

const azimuthFormatted = computed( () => {

	return props.building.azimuthAngle !== undefined ? props.building.azimuthAngle.toFixed( 1 ) : null;

} );

const heightTitle = computed( () => (
	props.building.heightReference === 'OBJECT_MIN_VERTEX' ?
		t( 'BuildingInfo.objectHeight' ) :
		t( 'BuildingInfo.ellipsoidalHeight' )
) );

function onOpenChange( nextOpen, details ) {

	if ( ! nextOpen && [ 'outside-press', 'focus-out', 'window-blur' ].includes( details.reason ) ) {

		details.cancel();

	}

}
</script>

<style>
.building-info {
	display: inline-flex;
	align-items: stretch;
	box-shadow: var(--ui-shadow);
}

.building-info-trigger {
	border-color: var(--highlight);
	background: var(--highlight);
	color: var(--ui-foreground);
	font-weight: 600;
	padding-inline: 0.7rem;
}

.building-info-trigger:hover:not([data-disabled]) {
	background: var(--highlight-hover);
	border-color: var(--highlight-hover);
}

.building-metric {
	display: inline-flex;
	align-items: center;
	gap: 0.3rem;
	height: 2.25rem;
	padding-inline: 0.65rem;
	background: var(--ui-background);
	color: var(--ui-foreground);
	border: 1px solid var(--highlight);
	border-left: 0;
	font-size: 0.8125rem;
	font-variant-numeric: tabular-nums;
	white-space: nowrap;
}

.building-metric-label {
	color: var(--ui-muted-foreground);
}

.building-metric-value {
	display: inline-block;
	text-align: right;
}

.building-metric-value.is-height {
	min-width: 6.2ch;
}

.building-metric-value.is-slope {
	min-width: 4.4ch;
}

.building-metric-detail {
	color: var(--ui-muted-foreground);
	font-size: 0.75rem;
}

.building-info-popover {
	width: min(26rem, calc(100vw - 1rem));
	max-width: calc(100vw - 1rem);
	padding: 0;
	gap: 0;
	overflow: hidden;
}

.building-info-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	border-bottom: 1px solid rgb(15 23 42 / 0.16);
	background: var(--highlight);
	color: var(--ui-foreground);
}

.building-info-id-bar {
	display: flex;
	flex: 1;
	align-items: center;
	gap: 0.4rem;
	min-width: 0;
	padding: 0 0.6rem;
}

.building-info-id {
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	padding: 0;
	border: 0;
	background: transparent;
	color: var(--ui-foreground);
	font-family: var(--ui-font-mono);
	font-size: 0.74rem;
	white-space: nowrap;
}

.building-info-id-prefix {
	color: rgb(15 23 42 / 0.62);
}

.building-info-action-btn {
	flex: none;
	width: 1.45rem;
	height: 1.45rem;
	padding: 0;
	border: 1px solid rgb(15 23 42 / 0.2);
	background: rgb(255 255 255 / 0.35);
	color: var(--ui-foreground);
}

.building-info-action-btn:hover:not([data-disabled]) {
	background: rgb(255 255 255 / 0.6);
	border-color: rgb(15 23 42 / 0.35);
	color: var(--ui-foreground);
}

.building-info-action-btn.is-copied {
	color: var(--success);
	border-color: var(--success);
	background: rgb(255 255 255 / 0.75);
}

.building-info-bag-link {
	display: inline-flex;
	flex: none;
	align-items: center;
	gap: 0.2rem;
	height: 1.45rem;
	padding: 0 0.4rem;
	border: 1px solid rgb(15 23 42 / 0.2);
	background: rgb(255 255 255 / 0.35);
	color: var(--ui-foreground);
	font-size: 0.68rem;
	font-weight: 600;
	letter-spacing: 0.02em;
	text-decoration: none;
	white-space: nowrap;
}

.building-info-bag-link:hover {
	background: rgb(255 255 255 / 0.6);
	border-color: rgb(15 23 42 / 0.35);
}

.building-info-fallback-title {
	color: var(--ui-foreground);
	font-size: 0.84rem;
	font-weight: 600;
}

.building-info-close {
	flex: none;
	width: 2.35rem;
	height: 2.35rem;
	padding: 0;
	border: 0;
	border-left: 1px solid rgb(15 23 42 / 0.16);
	background: transparent;
	color: var(--ui-foreground);
}

.building-info-close:hover:not([data-disabled]) {
	background: var(--highlight-hover);
}

.building-info-close:focus-visible {
	outline-offset: -3px;
}

.building-info-address-row {
	display: flex;
	align-items: center;
	gap: 0.4rem;
	height: 2.2rem;
	padding: 0 0.7rem;
	border-bottom: 1px solid var(--ui-border);
	background: var(--ui-background);
}

.building-info-address-icon {
	flex: none;
	color: var(--ui-muted-foreground);
}

.building-info-address {
	flex: 0 1 auto;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	color: var(--ui-foreground);
	font-size: 0.84rem;
	transition: opacity 120ms ease;
}

.building-info-address.is-muted {
	color: var(--ui-muted-foreground);
}

.building-info-address.is-pending {
	opacity: 0.45;
}

.building-info-more-count {
	flex: none;
	color: var(--ui-muted-foreground);
	font-size: 0.84rem;
}

.building-info-table-wrap {
	flex: 1 1 auto;
	min-height: 0;
	max-height: 20rem;
	overflow: auto;
	overscroll-behavior: contain;
}

/* Separate borders keep the sticky header bottom rule visible while rows scroll underneath. */
.building-info-table {
	table-layout: fixed;
	border-collapse: separate;
	border-spacing: 0;
}

.building-info-table thead th {
	position: sticky;
	top: 0;
	z-index: 1;
	vertical-align: middle;
	background: var(--surface-subtle);
	border-bottom: 1px solid var(--ui-border);
}

.building-info-table th:first-child {
	width: 12.5rem;
}

.building-info-table td {
	overflow-wrap: anywhere;
}

.building-info-table td:first-child a {
	color: var(--accent);
	text-decoration: none;
}

.building-info-table td:first-child a:hover {
	text-decoration: underline;
}

.building-info-table code {
	padding: 0;
	background: transparent;
	border: 0;
	font-family: var(--ui-font-mono);
	font-size: 0.78rem;
	color: var(--ui-foreground);
	overflow-wrap: anywhere;
}

.building-info-footer {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
	padding: 0.65rem 0.75rem;
	border-top: 1px solid var(--ui-border);
	background: var(--surface-subtle);
}

.building-info-doc-note {
	margin: 0;
	font-size: 0.75rem;
	color: var(--ui-muted-foreground);
}

.building-info-doc-note a {
	color: var(--accent);
}

.building-info-report {
	align-self: flex-start;
	height: 1.9rem;
	padding-inline: 0.65rem;
	font-size: 0.75rem;
}

@media screen and (max-width: 768px) {
	.building-info-trigger-label,
	.building-metric-label,
	.building-metric-detail {
		display: none;
	}

	.building-info-table th:first-child {
		width: 44%;
	}
}
</style>
