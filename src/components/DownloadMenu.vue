<template>
  <ToolbarMenu
    v-model:open="open"
    class="download-menu"
    :title="t( 'download.sections' )"
    :trigger-title="t( 'nav.download' )"
    :trigger-class="[ 'download-menu-trigger', { 'is-active': Boolean( activeTab ) } ]"
    popup-class="download-menu-popup"
  >
    <template #trigger>
      <AppIcon
        name="download"
        :size="15"
      />
      <span class="download-menu-label">{{ t( 'nav.download' ) }}</span>
      <AppIcon
        class="download-menu-chevron"
        name="chevron-down"
        :size="14"
      />
    </template>

    <ul class="toolbar-menu-list">
      <li
        v-for="item in DOWNLOAD_TABS"
        :key="item.value"
        class="download-menu-row"
      >
        <Button
          class="toolbar-menu-item"
          :class="{ 'is-active': activeTab === item.value }"
          @click="open = false; emit( 'select', item.value )"
        >
          <AppIcon
            :name="item.icon"
            :size="15"
          />
          <span>{{ t( item.labelKey ) }}</span>
        </Button>
        <Button
          v-if="item.value === 'tiles' && showTilesClose"
          class="download-menu-item-close"
          :title="t( 'download.exit' )"
          :aria-label="t( 'download.exit' )"
          @click="open = false; emit( 'close' )"
        >
          <AppIcon
            name="close"
            :size="14"
          />
        </Button>
      </li>
    </ul>
  </ToolbarMenu>
</template>

<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { Button } from '@ui-sdk/vue/button';
import AppIcon from '@/components/AppIcon.vue';
import ToolbarMenu from '@/components/ToolbarMenu.vue';
import { DOWNLOAD_TABS } from '@/pages/DownloadView.vue';

const props = defineProps( {
	activeTab: { type: String, default: null }
} );

const emit = defineEmits( [ 'select', 'close' ] );

const { t } = useI18n();
const open = ref( false );
const showTilesClose = ref( false );

// Snapshot on open so the close button does not flash in during the menu's closing transition.
watch( open, isOpen => {

	if ( isOpen ) showTilesClose.value = props.activeTab === 'tiles';

} );
</script>

<style>
.download-menu {
	margin-right: 0.35rem;
}

.download-menu-trigger {
	gap: 0.4rem;
	padding-inline: 0.7rem 0.55rem;
	font-weight: 600;
}

.download-menu-trigger.is-active {
	border-color: var(--accent);
	background: var(--accent);
	color: #ffffff;
}

.download-menu-trigger.is-active:hover:not([data-disabled]),
.download-menu-trigger.is-active[data-open] {
	border-color: var(--accent-hover);
	background: var(--accent-hover);
	color: #ffffff;
}

.download-menu-chevron {
	opacity: 0.8;
}

.download-menu-trigger[data-open] .download-menu-chevron {
	transform: rotate(180deg);
}

.download-menu-popup {
	min-width: 12.5rem;
}

.download-menu-row {
	display: flex;
	align-items: stretch;
}

.download-menu-item-close {
	flex: none;
	width: 2.15rem;
	height: auto;
	padding: 0;
	border: 0;
	background: var(--ui-destructive);
	color: #ffffff;
}

.download-menu-item-close:hover:not([data-disabled]) {
	background: #991b1b;
	color: #ffffff;
}

@media screen and (max-width: 768px) {
	.download-menu-label {
		display: none;
	}
}
</style>
