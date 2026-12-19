/*! Cross-Origin Isolation & Stdin Relay Service Worker for static hosting (GitHub Pages) */
if (typeof window === 'undefined') {
  const pendingStdinResolvers = new Map();
  const earlyStdinReplies = new Map();
  const consumedStdinIds = new Set();

  function deliverStdinReply(id, payload) {
    if (!id || consumedStdinIds.has(id)) return;
    const resolver = pendingStdinResolvers.get(id);
    if (resolver) {
      pendingStdinResolvers.delete(id);
      consumedStdinIds.add(id);
      setTimeout(() => consumedStdinIds.delete(id), 30000);
      resolver(payload);
    } else {
      earlyStdinReplies.set(id, payload);
      setTimeout(() => earlyStdinReplies.delete(id), 30000);
    }
  }

  function cancelAllPendingStdin() {
    for (const [id, resolver] of pendingStdinResolvers.entries()) {
      consumedStdinIds.add(id);
      setTimeout(() => consumedStdinIds.delete(id), 30000);
      resolver({ eof: true, value: '' });
      pendingStdinResolvers.delete(id);
    }
    earlyStdinReplies.clear();
  }

  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener('message', (event) => {
    const msg = event.data || {};
    if (msg.type === 'stdin_reply' && msg.id) {
      deliverStdinReply(String(msg.id), {
        eof: !!msg.eof,
        value: msg.value != null ? String(msg.value) : '',
      });
    } else if (msg.type === 'stdin_cancel_all') {
      cancelAllPendingStdin();
    }
  });

  self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') {
      return;
    }

    const url = new URL(req.url);

    // 1. Let Android WebView's native shouldInterceptRequest bridge handle __ide_native_stdin__ directly
    if (url.pathname.endsWith('/__ide_native_stdin__')) {
      return;
    }

    // 2. Service Worker Stdin Relay for browsers/WebViews without SharedArrayBuffer
    if (url.pathname.endsWith('/__ide_sw_stdin__')) {
      if (url.searchParams.get('ping') === '1') {
        event.respondWith(
          new Response('ok', {
            status: 200,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8',
              'Cache-Control': 'no-store',
            },
          })
        );
        return;
      }

      const id = url.searchParams.get('id') || '';
      event.respondWith(
        new Promise((resolve) => {
          const finish = (payload) => {
            resolve(
              new Response(JSON.stringify(payload), {
                status: 200,
                headers: {
                  'Content-Type': 'application/json; charset=utf-8',
                  'Cache-Control': 'no-store',
                },
              })
            );
          };

          if (earlyStdinReplies.has(id)) {
            const early = earlyStdinReplies.get(id);
            earlyStdinReplies.delete(id);
            consumedStdinIds.add(id);
            setTimeout(() => consumedStdinIds.delete(id), 30000);
            finish(early);
            return;
          }

          pendingStdinResolvers.set(id, finish);
        })
      );
      return;
    }

    // 3. Fallback POST endpoint for delivering stdin replies into the Service Worker
    if (url.pathname.endsWith('/__ide_sw_stdin_reply__') && req.method === 'POST') {
      event.respondWith(
        req
          .json()
          .then((data) => {
            if (data && data.cancelAll) {
              cancelAllPendingStdin();
            } else if (data && data.id) {
              deliverStdinReply(String(data.id), {
                eof: !!data.eof,
                value: data.value != null ? String(data.value) : '',
              });
            }
            return new Response('ok', {
              status: 200,
              headers: { 'Cache-Control': 'no-store' },
            });
          })
          .catch(() => new Response('err', { status: 400 }))
      );
      return;
    }

    const isSameOriginAsset =
      req.method === 'GET' &&
      req.mode !== 'navigate' &&
      url.origin === self.location.origin;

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
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return;
    }

    const reloadedKey = 'prog_ide_coi_reloaded';

    navigator.serviceWorker
      .register('./coi-serviceworker.js')
      .then((registration) => {
        const triggerReload = () => {
          if (!navigator.serviceWorker.controller && !sessionStorage.getItem(reloadedKey)) {
            sessionStorage.setItem(reloadedKey, '1');
            window.location.reload();
          } else if (!window.crossOriginIsolated && !sessionStorage.getItem(reloadedKey)) {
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
