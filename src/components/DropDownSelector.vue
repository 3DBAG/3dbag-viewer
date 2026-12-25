<template>
  <Select
    v-model="modelValue"
    :items="selectItems"
  >
    <SelectLabel class="sr-only">
      {{ title }}
    </SelectLabel>
    <SelectTrigger
      :class="{ 'toolbar-select-trigger': !dropup }"
      :title="activeOption ? `${ title }: ${ activeOption.name }` : title"
    >
      <AppIcon
        v-if="dropup"
        name="chevron-up"
        :size="16"
      />
      <template v-else>
        <AppIcon
          v-if="activeOption"
          :name="activeOption.icon"
          :size="iconSize ?? 15"
        />
        <SelectValue class="toolbar-select-value" />
        <AppIcon
          class="toolbar-select-chevron"
          name="chevron-down"
          :size="14"
        />
      </template>
    </SelectTrigger>
    <SelectContent
      class="toolbar-select-content"
      :side="dropup ? 'top' : 'bottom'"
      :align="dropup ? 'end' : 'start'"
      :side-offset="6"
    >
      <SelectItem
        v-for="item in selectItems"
        :key="item.value"
        :value="item.value"
        :label="item.label"
        class="toolbar-select-item"
      >
        <SelectItemIcon v-if="item.icon">
          <AppIcon
            :name="item.icon"
            :size="iconSize ?? 14"
          />
        </SelectItemIcon>
        <span class="toolbar-select-item-label">{{ item.label }}</span>
        <SelectItemIndicator class="toolbar-select-check">
          <AppIcon
            name="check"
            :size="14"
          />
        </SelectItemIndicator>
      </SelectItem>
    </SelectContent>
  </Select>
</template>

<script setup>
import { computed } from 'vue';
import {
	Select,
	SelectContent,
	SelectItem,
	SelectItemIcon,
	SelectItemIndicator,
	SelectLabel,
	SelectTrigger,
	SelectValue
} from '@ui-sdk/vue/select';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps( {
	dropup: Boolean,
	iconSize: { type: Number, default: null },
	title: { type: String, required: true },
	options: { type: Object, required: true }
} );

const modelValue = defineModel( { type: String, required: true } );

const selectItems = computed( () => Object.entries( props.options ).map( ( [ value, info ] ) => ( {
	value,
	label: info.name,
	icon: info.icon
} ) ) );

const activeOption = computed( () => props.options[ modelValue.value ] );
</script>

<style>
.toolbar-select-trigger {
	flex: none;
	min-width: 0;
	gap: 0.25rem;
	padding-inline: 0.55rem;
	border-color: var(--ui-input);
	background: var(--ui-background);
	color: var(--ui-foreground);
	box-shadow: var(--ui-shadow);
}

.toolbar-select-trigger:hover:not([data-disabled]) {
	background: var(--ui-muted);
	border-color: var(--ui-foreground);
}

.toolbar-select-trigger[data-open] {
	border-color: var(--ui-foreground);
	background: var(--ui-muted);
}

.toolbar-select-chevron {
	color: var(--ui-muted-foreground);
	transition: transform 140ms ease;
}

.toolbar-select-trigger[data-open] .toolbar-select-chevron {
	transform: rotate(180deg);
}

.toolbar-select-content {
	min-width: max(var(--anchor-width), 12rem);
	padding: 0.25rem;
}

.toolbar-select-item {
	gap: 0.5rem;
	padding-inline: 0.55rem;
}

.toolbar-select-item-label {
	flex: 1;
	white-space: nowrap;
}

.toolbar-select-check {
	margin-left: auto;
	color: var(--ui-foreground);
}

.toolbar-select-value {
	position: absolute;
	width: 1px;
	height: 1px;
	padding: 0;
	margin: -1px;
	overflow: hidden;
	clip: rect(0, 0, 0, 0);
	white-space: nowrap;
	border: 0;
}

@media screen and (min-width: 1024px) {
	.toolbar-select-trigger {
		gap: 0.4rem;
		padding-inline: 0.6rem 0.5rem;
	}

	.toolbar-select-value {
		position: static;
		width: auto;
		height: auto;
		margin: 0;
		overflow: visible;
		clip: auto;
		font-weight: 500;
	}
}
</style>
