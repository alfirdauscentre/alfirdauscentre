// Service worker: cangkerang aplikasi boleh dibuka tanpa talian.
// Data Supabase TIDAK pernah disimpan dalam cache (data pelajar sensitif).
// Tukar nombor ini setiap kali fail cangkerang berubah supaya cache lama dibuang.
const VERSION = 'alfirdaus-v47';
const SHELL = [
  './',
  'index.html',
  'pusat/',
  'ibubapa/',
  'manifest-pusat.webmanifest',
  'manifest-ibubapa.webmanifest',
  'css/app.css',
  'js/config.js',
  'js/app.js',
  'manifest.webmanifest',
  'icons/logo.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'images/hero.jpg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('supabase.co')) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req.url.split('?')[0], copy));
          return res;
        })
        .catch(() => caches.match(req.url.split('?')[0]).then((hit) => hit || caches.match('./')))
    );
    return;
  }

  // Fail aplikasi sendiri: rangkaian dahulu supaya kemas kini terus kelihatan,
  // cache hanya digunakan bila tiada talian.
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }))
    );
    return;
  }

  // Fon dan pustaka CDN (versi tetap): cache dahulu.
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === 'opaque') {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
