/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: any };

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// Fallback de navegação offline: qualquer navegação serve o index.html em cache.
self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(async () => (await caches.match('index.html', { ignoreSearch: true })) ?? (await caches.match('./')) ?? Response.error()),
    );
  }
});

// Clique na notificação: foca/abre o app.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (all.length) return (all[0] as WindowClient).focus();
    return self.clients.openWindow('./');
  })());
});

// Preparado para Web Push futuro (exige servidor; não usado nesta versão).
self.addEventListener('push', (event) => {
  const data = event.data?.json?.() ?? { title: 'FitCoach', body: '' };
  event.waitUntil(self.registration.showNotification(data.title, { body: data.body, icon: './icons/icon-192.png' }));
});
