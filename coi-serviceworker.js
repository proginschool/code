/*! Cross-Origin Isolation Service Worker for static hosting (GitHub Pages) */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') {
      return;
    }

    const isSameOriginAsset =
      req.method === 'GET' &&
      req.mode !== 'navigate' &&
      new URL(req.url).origin === self.location.origin;

    const fetchPromise = isSameOriginAsset
      ? fetch(req.url, { cache: 'no-cache', credentials: req.credentials })
      : fetch(req);

    event.respondWith(
      fetchPromise
        .then((response) => {
          if (response.status === 0) {
            return response;
          }

          const newHeaders = new Headers(response.headers);
          newHeaders.set('Cross-Origin-Embedder-Policy', 'credentialless');
          newHeaders.set('Cross-Origin-Opener-Policy', 'same-origin');

          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers: newHeaders,
          });
        })
        .catch((err) => {
          console.error('[COI SW] Fetch failed:', err);
          throw err;
        })
    );
  });
} else {
  (() => {
    if (window.crossOriginIsolated) return;
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return;
    }

    const reloadedKey = 'prog_ide_coi_reloaded';

    navigator.serviceWorker
      .register('./coi-serviceworker.js')
      .then((registration) => {
        const triggerReload = () => {
          if (!window.crossOriginIsolated && !sessionStorage.getItem(reloadedKey)) {
            sessionStorage.setItem(reloadedKey, '1');
            window.location.reload();
          }
        };

        if (registration.active && !navigator.serviceWorker.controller) {
          triggerReload();
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'activated') {
              triggerReload();
            }
          });
        });
      })
      .catch((err) => {
        console.warn('[COI] Service worker registration skipped:', err);
      });
  })();
}
