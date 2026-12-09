import { createApp } from 'vue';
import { createPinia } from 'pinia';
import router from './router';
import App from './App.vue';
import { useDataStore } from './stores/data';
import { registerServiceWorker } from './pwa';
import { say } from './composables/status';
import './css/app.css';

async function start() {
  const app = createApp(App);
  app.use(createPinia());
  app.use(router);

  // Load saved data from IndexedDB before the first page renders.
  const store = useDataStore();
  await store.init();
  // Nothing to work on yet: start on Competitions, where the first step is.
  if (store.competitions.length === 0 && ['', '#/', '#/entries'].includes(window.location.hash)) {
    await router.replace('/competitions');
  }
  app.mount('#app');

  // Offline support. Data lives in IndexedDB, so reloading for an update loses nothing.
  registerServiceWorker((applyUpdate) => {
    say('A new version of Brew Comp Scheduler is ready.', 'info', 0, { label: 'Reload', run: applyUpdate });
  });
}

start();
