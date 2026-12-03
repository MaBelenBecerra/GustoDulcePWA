










const VERSION = 'gustodulce-v3';
/** Si la red no responde en este tiempo, se abre la copia guardada (la app no se queda esperando). */
const ESPERA_RED_MS = 2500;
const PRECARGA = ['/', '/manifest.webmanifest', '/iconos/icono-192.png', '/iconos/icono-512.png'];

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECARGA)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    const red = fetch(request).then((r) => {
      if (r.ok) {
        const copia = r.clone();
        caches.open(VERSION).then((c) => c.put('/', copia));
      }
      return r;
    });
    const tiempo = new Promise((resolver) => setTimeout(resolver, ESPERA_RED_MS)).then(() => caches.match('/'));
    evento.respondWith(
      Promise.race([red.catch(() => caches.match('/')), tiempo.then((guardada) => guardada || red)]).then(
        (r) => r || red,
      ),
    );
    return;
  }

  evento.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const guardada = await cache.match(request);
      const red = fetch(request)
        .then((r) => {
          if (r.ok) cache.put(request, r.clone());
          return r;
        })
        .catch(() => guardada);
      return guardada ?? red;
    }),
  );
});
