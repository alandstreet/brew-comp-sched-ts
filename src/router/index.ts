import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('src/layouts/MainLayout.vue'),
    children: [
      { path: '', redirect: '/competitions' },
      { path: 'competitions', component: () => import('src/pages/CompetitionsPage.vue') },
      { path: 'people', component: () => import('src/pages/PeoplePage.vue') },
      { path: 'beers', component: () => import('src/pages/BeersPage.vue') },
      { path: 'schedule', component: () => import('src/pages/SchedulePage.vue') },
    ],
  },
  {
    path: '/:catchAll(.*)*',
    component: () => import('src/pages/ErrorNotFound.vue'),
  },
];

// Hash history: GitHub Pages has no server-side rewrites, so /#/beers style URLs are needed.
export default createRouter({
  history: createWebHashHistory(),
  routes,
});
