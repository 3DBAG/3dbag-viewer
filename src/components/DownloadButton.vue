<template>
  <div
    class="download-button"
    :class="{ 'is-compact': detail === null, 'has-stacked-actions': stackActions }"
  >
    <a
      class="download-button-link"
      :href="url"
      :title="fileName"
      download
    >
      <AppIcon
        name="download"
        :size="detail === null ? 13 : 15"
      />
      <span class="download-button-label">
        <span>{{ label }}</span>
        <span
          v-if="detail"
          class="download-button-detail"
        >{{ detail }}</span>
      </span>
    </a>
    <div
      v-if="$slots.actions || copyLabel"
      class="download-button-actions"
    >
      <slot name="actions" />
      <CopyButton
        v-if="copyLabel"
        :value="url"
        :icon-size="12"
        :aria-label="copyLabel"
        :title="t( 'download.copyUrl' )"
      />
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import AppIcon from '@/components/AppIcon.vue';
import CopyButton from '@/components/CopyButton.vue';

defineProps( {
	url: { type: String, required: true },
	fileName: { type: String, required: true },
	label: { type: String, required: true },
	detail: { type: String, default: null },
	copyLabel: { type: String, default: null },
	stackActions: Boolean
} );

const { t } = useI18n();
</script>

<style>
.download-button {
	display: inline-flex;
	border: 1px solid var(--highlight);
	white-space: nowrap;
}

.download-button.is-compact {
	height: 1.85rem;
}

.download-button-link,
.download-button-actions > :is(a, button) {
	display: inline-flex;
	align-items: center;
	color: var(--ui-foreground);
	background: var(--highlight);
	text-decoration: none;
	transition: background-color 120ms ease;
}

.download-button-link {
	flex: 1;
	gap: 0.55rem;
	padding: 0.4rem 0.8rem 0.4rem 0.65rem;
	font-size: 0.85rem;
	font-weight: 600;
}

.is-compact .download-button-link {
	gap: 0.35rem;
	padding: 0 0.6rem;
	font-size: 0.75rem;
}

.has-stacked-actions .download-button-link {
	min-width: 8.75rem;
}

.download-button-label {
	display: flex;
	flex-direction: column;
	line-height: 1.15;
}

.download-button-detail {
	color: rgb(15 23 42 / 0.72);
	font-family: var(--ui-font-mono);
	font-size: 0.68rem;
	font-weight: 400;
}

.download-button-actions {
	display: flex;
	gap: 1px;
	padding-inline-start: 1px;
	background: color-mix(in srgb, var(--highlight), var(--ui-foreground) 16%);
}

.download-button-actions > :is(a, button) {
	justify-content: center;
	width: 2.1rem;
	min-width: 0;
	height: auto;
	padding: 0;
	border: 0;
}

.has-stacked-actions .download-button-actions {
	flex-direction: column;
}

.has-stacked-actions .download-button-actions > * {
	flex: 1;
}

.download-button-link:hover,
.download-button-actions > :is(a, button):hover {
	background: var(--highlight-hover);
}

.download-button-link:focus-visible,
.download-button-actions > :focus-visible {
	position: relative;
	z-index: 1;
	outline: 2px solid var(--ui-ring);
	outline-offset: -2px;
}
</style>
