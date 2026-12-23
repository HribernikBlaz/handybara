// Offline cache for the hosted site. Same-origin GETs: serve from cache, refresh it in the background.
// Bump VERSION when you deploy a breaking change to force old caches out.
const PREFIX = 'handybara-', VERSION = PREFIX + 'v1'; // other apps on the same address (github.io) share the cache storage
// Cached on the first visit. Fake-data languages other than English are cached when they are first used.
const FILES = [
  './', 'index.html', 'style.css', 'lib.js', 'tools.js', 'dev.js', 'testing.js', 'study.js', 'app.js', 'manifest.webmanifest', 'icon-192.png',
  'icon-512.png', 'vendor/cronstrue.min.js', 'vendor/diff.min.js', 'vendor/js-yaml.umd.min.js', 'vendor/katex.min.css', 'vendor/katex.min.js',
  'vendor/marked.umd.js', 'vendor/pdf-lib.min.js', 'vendor/qrcode.js', 'vendor/sql-formatter.min.js', 'vendor/xlsx.mini.min.js',
  'vendor/fonts/KaTeX_AMS-Regular.woff2', 'vendor/fonts/KaTeX_Caligraphic-Bold.woff2', 'vendor/fonts/KaTeX_Caligraphic-Regular.woff2',
  'vendor/fonts/KaTeX_Fraktur-Bold.woff2', 'vendor/fonts/KaTeX_Fraktur-Regular.woff2', 'vendor/fonts/KaTeX_Main-Bold.woff2',
  'vendor/fonts/KaTeX_Main-BoldItalic.woff2', 'vendor/fonts/KaTeX_Main-Italic.woff2', 'vendor/fonts/KaTeX_Main-Regular.woff2',
  'vendor/fonts/KaTeX_Math-BoldItalic.woff2', 'vendor/fonts/KaTeX_Math-Italic.woff2', 'vendor/fonts/KaTeX_SansSerif-Bold.woff2',
  'vendor/fonts/KaTeX_SansSerif-Italic.woff2', 'vendor/fonts/KaTeX_SansSerif-Regular.woff2', 'vendor/fonts/KaTeX_Script-Regular.woff2',
  'vendor/fonts/KaTeX_Size1-Regular.woff2', 'vendor/fonts/KaTeX_Size2-Regular.woff2', 'vendor/fonts/KaTeX_Size3-Regular.woff2',
  'vendor/fonts/KaTeX_Size4-Regular.woff2', 'vendor/fonts/KaTeX_Typewriter-Regular.woff2', 'vendor/faker/locale/en.js',
  'vendor/faker/base-BpJm8uRb.js', 'vendor/faker/en-Blck6vH3.js',
];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(e.request);
    const net = fetch(e.request).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
