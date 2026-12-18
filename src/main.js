import '@/styles/main.css';
import { createApp } from 'vue';
import { createAgent, registerTools } from '@ui-sdk/vue/agent';
import App from './App.vue';
import router from './router';
import i18n from './locale/i18n';
import { APP_STATE_KEY, createAppState } from './appState';

const agent = createAgent();
registerTools( agent, { allow: step => ! step.confirm } );

const app = createApp( App );
app.provide( APP_STATE_KEY, createAppState() );
app.use( router );
app.use( i18n );
app.mount( '#app' );
