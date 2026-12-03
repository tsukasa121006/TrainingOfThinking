// オフラインでも起動できるよう、アプリのファイルをキャッシュする
// ファイルを更新したら CACHE の番号を上げてください（v1 → v2）
const CACHE = 'thinking-training-v8';
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'db.js', 'stations.js',
  'common.js', 'train.js', 'reflection.js',
  'manifest.json', 'icons/favicon-32.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-192.png', 'icons/maskable-512.png', 'fonts/orbitron-700.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
