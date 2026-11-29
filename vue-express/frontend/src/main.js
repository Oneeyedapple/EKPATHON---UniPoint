import './styles/tokens.css';
import './styles/base.css';
import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import { apply } from './composables/useA11ySettings';
import { loadConfig } from './composables/core';

apply();
loadConfig();

createApp(App).use(router).mount('#app');
