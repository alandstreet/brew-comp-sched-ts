import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/entries' },
  { path: '/entries', component: () => import('src/pages/EntriesPage.vue') },
  { path: '/beers', redirect: '/entries' },
  { path: '/schedule', component: () => import('src/pages/SchedulePage.vue') },
  { path: '/people', component: () => import('src/pages/PeoplePage.vue') },
  { path: '/competitions', component: () => import('src/pages/CompetitionsPage.vue') },
  { path: '/:catchAll(.*)*', redirect: '/entries' },
];

// Hash history: GitHub Pages has no server-side rewrites, so /#/entries style URLs are needed.
export default createRouter({
  history: createWebHashHistory(),
  routes,
});
