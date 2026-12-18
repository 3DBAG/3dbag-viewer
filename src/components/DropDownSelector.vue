<template>
  <div class="toolbar-select">
    <Select
      :items="selectItems"
      :value="modelValue"
      @value-change="onValueChange"
    >
      <SelectLabel class="sr-only">
        {{ title }}
      </SelectLabel>
      <SelectTrigger
        class="toolbar-select-trigger"
        :title="activeOption ? `${ title }: ${ activeOption.name }` : title"
      >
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
      </SelectTrigger>
      <SelectContent
        class="toolbar-select-content"
        side="bottom"
        align="start"
        :side-offset="6"
      >
        <SelectItem
          v-for="item in selectItems"
          :key="item.value"
          :value="item.value"
          :label="item.label"
          class="toolbar-select-item"
        >
          <SelectItemIcon>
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
  </div>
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
	iconSize: { type: Number, default: null },
	title: { type: String, required: true },
	modelValue: { type: String, required: true },
	options: { type: Object, required: true }
} );

const emit = defineEmits( [ 'update:modelValue' ] );

const selectItems = computed( () => Object.entries( props.options ).map( ( [ value, info ] ) => ( {
	value,
	label: info.name,
	icon: info.icon
} ) ) );

const activeOption = computed( () => props.options[ props.modelValue ] || null );

function onValueChange( nextValue ) {

	if ( nextValue !== null && nextValue !== props.modelValue ) {

		emit( 'update:modelValue', nextValue );

	}

}
</script>

<style>
.toolbar-select {
	flex: none;
}

.toolbar-select-trigger {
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
