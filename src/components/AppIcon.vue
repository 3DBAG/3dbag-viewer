<template>
  <component
    :is="iconComponent"
    :style="{ width: size + 'px', height: size + 'px' }"
    :size="size"
    :stroke-width="1.75"
    aria-hidden="true"
  />
</template>

<script setup>
import { computed } from 'vue';
import {
	Activity,
	AlertCircle,
	AlertTriangle,
	Archive,
	BookOpen,
	createLucideIcon,
	Building2,
	Camera,
	Check,
	ChevronDown,
	ChevronRight,
	ChevronUp,
	Copy,
	Download,
	ExternalLink,
	Eye,
	Files,
	FlaskConical,
	GlobeCode,
	HelpCircle,
	Info,
	Languages,
	Layers,
	LayoutDashboard,
	LayoutGrid,
	Lightbulb,
	LoaderCircle,
	Mail,
	Map as MapIcon,
	MapPin,
	Menu,
	MessageSquare,
	MousePointerClick,
	Palette,
	Route,
	Scale,
	Scan,
	Search,
	SlidersHorizontal,
	Table2,
	TreePine,
	X
} from '@lucide/vue';

// Isometric grid centered at x = 12. A 10-unit edge projects to (±5√3, 5) or (0, 10).
const Lod12Icon = createLucideIcon( 'lod12', [
	[ 'path', { d: 'M12 2 20.660254 7V17L12 22 3.339746 17V7Z' } ],
	[ 'path', { d: 'M3.339746 7 12 12 20.660254 7M12 12V22' } ]
] );

const Lod13Icon = createLucideIcon( 'lod13', [
	[ 'path', { d: 'M12 2 16.330127 4.5V9.5L20.660254 12V17L12 22 3.339746 17V7Z' } ],
	[ 'path', { d: 'M3.339746 7 7.669873 9.5V14.5L12 17 20.660254 12M12 17V22' } ],
	[ 'path', { d: 'M7.669873 9.5 16.330127 4.5M7.669873 14.5 16.330127 9.5' } ]
] );

const Lod22Icon = createLucideIcon( 'lod22', [
	[ 'path', { d: 'M3.339746 17V12L7.669873 7 16.330127 2 20.660254 12V17L12 22Z' } ],
	[ 'path', { d: 'M7.669873 7 12 17 20.660254 12M12 17V22' } ]
] );

const HeightIcon = createLucideIcon( 'height', [
	[ 'path', { d: 'M5 3h14M5 21h14' } ],
	[ 'path', { d: 'M12 6.5v11' } ],
	[ 'path', { d: 'm9 9.5 3-3 3 3' } ],
	[ 'path', { d: 'm9 14.5 3 3 3-3' } ]
] );

const SlopeIcon = createLucideIcon( 'slope', [
	[ 'path', { d: 'M19 6 4 19h16' } ],
	[ 'path', { d: 'M10.8 13.1A9 9 0 0 1 13 19' } ]
] );

const ICONS = {
	'activity': Activity,
	'alert': AlertTriangle,
	'alert-circle-outline': AlertCircle,
	'archive': Archive,
	'book-open-variant': BookOpen,
	'camera': Camera,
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
	'files': Files,
	'flask': FlaskConical,
	'grid': LayoutGrid,
	'height': HeightIcon,
	'help-circle': HelpCircle,
	'info': Info,
	'layers': Layers,
	'lightbulb': Lightbulb,
	'loader': LoaderCircle,
	'lod12': Lod12Icon,
	'lod13': Lod13Icon,
	'lod22': Lod22Icon,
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
	'scale': Scale,
	'scan': Scan,
	'slope': SlopeIcon,
	'table': Table2,
	'tree-pine': TreePine,
	'translate': Languages,
	'view-dashboard-outline': LayoutDashboard,
	'web': GlobeCode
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
