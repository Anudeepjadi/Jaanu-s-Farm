// Minimal service worker so Jaanu's Farm can be installed as a standalone PWA
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Always let APK downloads and API routes bypass SW caching
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/download') || url.pathname.startsWith('/api/')) {
    return;
  }
  event.respondWith(fetch(event.request));
});
