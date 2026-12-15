<template>
  <div class="toolbar-menu">
    <Popover v-model:open="open">
      <PopoverTrigger
        class="toolbar-menu-trigger"
        :class="triggerClass"
        :title="triggerTitle"
        @keydown="onTriggerKeyDown"
      >
        <slot
          name="trigger"
          :open="open"
        />
      </PopoverTrigger>
      <PopoverContent
        class="toolbar-menu-popup"
        :class="popupClass"
        side="bottom"
        align="start"
        :side-offset="6"
        :initial-focus="resolveInitialFocus"
        @keydown="onPopupKeyDown"
      >
        <PopoverTitle class="sr-only">
          {{ title }}
        </PopoverTitle>
        <div ref="bodyRef">
          <slot />
        </div>
      </PopoverContent>
    </Popover>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import {
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger
} from '@ui-sdk/vue/popover';

defineProps( {
	title: { type: String, required: true },
	triggerTitle: { type: String, default: undefined },
	triggerClass: { type: [ String, Array, Object ], default: null },
	popupClass: { type: [ String, Array, Object ], default: null }
} );

const open = defineModel( 'open', { type: Boolean, default: false } );
const bodyRef = ref( null );
let focusFirstOnOpen = false;

function resolveInitialFocus() {

	if ( ! focusFirstOnOpen ) return null;
	focusFirstOnOpen = false;
	return bodyRef.value?.querySelector( '.toolbar-menu-item' ) ?? null;

}

function onTriggerKeyDown( event ) {

	if ( event.key !== 'ArrowDown' || open.value ) return;
	event.preventDefault();
	focusFirstOnOpen = true;
	open.value = true;

}

function onPopupKeyDown( event ) {

	if ( ! [ 'ArrowDown', 'ArrowUp', 'Home', 'End' ].includes( event.key ) ) return;
	const items = [ ...( bodyRef.value?.querySelectorAll( '.toolbar-menu-item' ) || [] ) ];
	if ( ! items.length ) return;
	const index = items.indexOf( document.activeElement );
	if ( index === - 1 && document.activeElement !== event.currentTarget ) return;
	event.preventDefault();
	const nextIndex = event.key === 'Home' ? 0 :
		event.key === 'End' ? items.length - 1 :
			event.key === 'ArrowDown' ? ( index + 1 ) % items.length :
				( index <= 0 ? items.length - 1 : index - 1 );
	items[ nextIndex ].focus();

}
</script>

<style>
.toolbar-menu {
	position: relative;
	flex: none;
}

.toolbar-menu-trigger {
	border-color: var(--ui-foreground);
	background: var(--ui-foreground);
	color: var(--ui-background);
	box-shadow: var(--ui-shadow);
}

.toolbar-menu-trigger:hover:not([data-disabled]),
.toolbar-menu-trigger[data-open] {
	border-color: #1e293b;
	background: #1e293b;
	color: var(--ui-background);
}

.toolbar-menu-popup {
	padding: 0;
	gap: 0;
}

.toolbar-menu-list {
	margin: 0;
	padding: 0.35rem;
	list-style: none;
}

.toolbar-menu-item {
	display: flex;
	flex: 1;
	align-items: center;
	justify-content: flex-start;
	gap: 0.6rem;
	width: 100%;
	height: auto;
	padding: 0.5rem 0.55rem;
	border: 0;
	background: transparent;
	color: var(--ui-foreground);
	font-family: inherit;
	font-size: 0.8125rem;
	font-weight: 500;
	text-align: left;
	text-decoration: none;
	cursor: pointer;
	transition: background-color 110ms ease;
}

.toolbar-menu-item:hover:not([data-disabled]),
.toolbar-menu-item:focus-visible {
	background: var(--ui-muted);
}

.toolbar-menu-item.is-active {
	background: var(--ui-muted);
	font-weight: 600;
}
</style>
