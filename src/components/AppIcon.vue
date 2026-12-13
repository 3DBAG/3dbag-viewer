<template>
  <component
    :is="iconComponent"
    :size="size"
    :stroke-width="1.75"
    aria-hidden="true"
  />
</template>

<script setup>
import { computed } from 'vue';
import {
	AlertCircle,
	AlertTriangle,
	ArrowUpDown,
	BookOpen,
	Box,
	Building2,
	Check,
	ChevronDown,
	ChevronRight,
	ChevronUp,
	Compass,
	Copy,
	Download,
	ExternalLink,
	Eye,
	Globe,
	Grid3x3,
	HelpCircle,
	Languages,
	Layers,
	LayoutDashboard,
	Mail,
	Map as MapIcon,
	MapPin,
	Menu,
	MessageSquare,
	MousePointerClick,
	Palette,
	Route,
	Search,
	SlidersHorizontal,
	Table2,
	X
} from '@lucide/vue';

const ICONS = {
	'alert': AlertTriangle,
	'alert-circle-outline': AlertCircle,
	'angle-acute': Compass,
	'arrow-expand-vertical': ArrowUpDown,
	'book-open-variant': BookOpen,
	'check': Check,
	'chevron-down': ChevronDown,
	'chevron-right': ChevronRight,
	'chevron-up': ChevronUp,
	'city-variant-outline': Building2,
	'close': X,
	'content-copy': Copy,
	'cursor-default-click-outline': MousePointerClick,
	'download': Download,
	'eye-outline': Eye,
	'grid': Grid3x3,
	'help-circle': HelpCircle,
	'home': Box,
	'layers': Layers,
	'magnify': Search,
	'mailbox': Mail,
	'map': MapIcon,
	'map-marker': MapPin,
	'map-outline': MapIcon,
	'menu': Menu,
	'message-reply-text-outline': MessageSquare,
	'office-building': Building2,
	'open-in-new': ExternalLink,
	'palette': Palette,
	'palette-off': SlidersHorizontal,
	'road': Route,
	'table': Table2,
	'translate': Languages,
	'view-dashboard-outline': LayoutDashboard,
	'web': Globe
};

const props = defineProps( {
	name: {
		type: String,
		required: true
	},
	size: {
		type: Number,
		default: 15
	}
} );

const iconComponent = computed( () => ICONS[ props.name ] || Layers );
</script>
