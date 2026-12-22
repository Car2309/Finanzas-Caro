// Service Worker Ã¢â‚¬â€ Finanzas
// Guarda el "cascarÃƒÂ³n" de la app (HTML/CSS/JS/ÃƒÂ­conos) y lo entrega AL INSTANTE desde el celular,
// sin esperar a la red (con seÃƒÂ±al mala la app abrÃƒÂ­a lento). En segundo plano trae la versiÃƒÂ³n nueva
// para la prÃƒÂ³xima vez. Al cambiar CACHE_NAME en un despliegue, la app se recarga sola con la nueva.
// Los datos (POST /api) no pasan por aquÃƒÂ­: app.js guarda la ÃƒÂºltima copia y una cola de gastos.

const CACHE_NAME = 'finanzas-caro-v4';
const ASSETS = [
  './',
  './css/app.css',
  './js/app.js',
  './manifest.json',
  './icon-192.png',
  './apple-touch-icon.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './mascota.gif'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    // cache: 'reload' para no guardar una copia vieja del cachÃƒÂ© HTTP del navegador.
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Solo controlamos el cascarÃƒÂ³n de la app (GET, mismo origen).
  // Las llamadas a la API (POST /api) pasan de largo, siempre por red.
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // Copia guardada primero (abre al instante aunque no haya seÃƒÂ±al) y se actualiza en segundo plano.
  // ignoreSearch: './?nuevo=1' o '/icon-192.png?v=2' usan la misma copia.
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const guardada = await cache.match(event.request, { ignoreSearch: true });
      const red = fetch(event.request).then((r) => {
        if (r.ok) cache.put(event.request, r.clone());
        return r;
      });
      if (guardada) {
        event.waitUntil(red.catch(() => {}));
        return guardada;
      }
      return red.catch(() => cache.match('./'));
    })
  );
});

// ---------------------------------------------------------------- notificaciones push
// El Worker envÃƒÂ­a { title, body, tag, url, badge } cifrado; aquÃƒÂ­ se muestra.
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data && event.data.text() }; }
  const tareas = [
    self.registration.showNotification(d.title || 'Finanzas', {
      body: d.body || '',
      tag: d.tag || 'finanzas',
      icon: './icon-192.png',
      badge: './icon-192.png',
      data: { url: d.url || './' },
    }),
  ];
  // NÃƒÂºmero en el ÃƒÂ­cono (fijos pendientes cuyo dÃƒÂ­a ya llegÃƒÂ³).
  if (typeof d.badge === 'number' && self.navigator.setAppBadge) {
    tareas.push(d.badge > 0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge());
  }
  event.waitUntil(Promise.all(tareas).catch(() => {}));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const v of ventanas) {
      if ('focus' in v) { v.postMessage({ tipo: 'abrir', url }); return v.focus(); }
    }
    return self.clients.openWindow(url);
  })());
});
