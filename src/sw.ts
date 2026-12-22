/// <reference lib="webworker" />
import { setCacheNameDetails } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: (string | { url: string; revision: string | null })[] };

const CACHE_PREFIX = 'ilp-pro';
setCacheNameDetails({ prefix: CACHE_PREFIX });

// App shell only. No runtime caching: authenticated API responses are never stored in a shared cache.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

// A waiting worker is activated only on explicit user request (see UpdatePrompt), so an active
// workout is never interrupted by an update.
self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});

// Remove caches left by earlier apps on the same origin (e.g. the previous Iron Log PWA).
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(CACHE_PREFIX)).map((k) => caches.delete(k)))),
  );
});

// Opt-in reminders (ILP-10-04): a click focuses an open window or opens the linked page. No sound.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = (event.notification.data as { link?: string } | null)?.link ?? '/';
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = all[0] as WindowClient | undefined;
    if (win) { await win.focus(); await win.navigate(link).catch(() => undefined); return; }
    await self.clients.openWindow(link);
  })());
});
