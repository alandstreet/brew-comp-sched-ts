import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { Quasar, Notify, Dialog } from 'quasar';
import router from './router';
import App from './App.vue';
import { useDataStore } from './stores/data';

import '@quasar/extras/roboto-font/roboto-font.css';
import '@quasar/extras/material-icons/material-icons.css';
import 'quasar/src/css/index.sass';
import './css/app.scss';

async function start() {
  const app = createApp(App);
  app.use(createPinia());
  app.use(router);
  app.use(Quasar, { plugins: { Notify, Dialog } });

  // Load saved data from IndexedDB before the first page renders.
  await useDataStore().init();
  app.mount('#app');
}

start();
