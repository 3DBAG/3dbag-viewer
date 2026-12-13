import '@/styles/main.css';
import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import i18n from './locale/i18n';
import { APP_STATE_KEY, createAppState } from './appState';
import { initViewerAgent } from './agent';

initViewerAgent();

const app = createApp( App );
app.provide( APP_STATE_KEY, createAppState() );
app.use( router );
app.use( i18n );
app.mount( '#app' );
