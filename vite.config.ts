import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { offline } from './build/offline';

export default defineConfig({
  // Relative base so the build works from any sub-path, e.g. https://<user>.github.io/BrewCompSchedTs/
  base: './',
  plugins: [
    vue(),
    // Installable app + service worker so it works without internet (production builds only).
    offline({
      name: 'Brew Comp Scheduler',
      shortName: 'Comp Scheduler',
      description: 'Schedule judges and beers onto tables for homebrew competitions.',
      themeColor: '#1976D2',
      backgroundColor: '#ffffff',
    }),
  ],
  resolve: {
    alias: {
      src: fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  worker: {
    format: 'es',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 9000,
  },
});
