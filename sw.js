// Guarda la app entera en el iPad para que abra sin internet.
// Al cambiar cualquier archivo, sube este número.
const VERSION = 'apuntes-17';
importScripts('avisos.js?' + VERSION);
const F = 'FoxitDingbats.pfb FoxitFixed.pfb FoxitFixedBold.pfb FoxitFixedBoldItalic.pfb FoxitFixedItalic.pfb FoxitSerif.pfb FoxitSerifBold.pfb FoxitSerifBoldItalic.pfb FoxitSerifItalic.pfb FoxitSymbol.pfb LiberationSans-Bold.ttf LiberationSans-BoldItalic.ttf LiberationSans-Italic.ttf LiberationSans-Regular.ttf';
const FILES = ['./', 'style.css', 'app.js', 'db.js', 'draw.js', 'files.js', 'scan.js', 'info.js', 'carteles.js', 'guinos.js', 'avisos.js', ...AVISOS, 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', ...'clasico noche papel menta rosa lapiz cuadros letra'.split(' ').map(i => `iconos/${i}.png`),
  'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs', 'vendor/pdf-lib.min.js', ...F.split(' ').map(f => 'vendor/standard_fonts/' + f)];
addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('apuntes-') && k !== VERSION).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const hit = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok && u.pathname.includes('/vendor/')) await c.put(e.request, r.clone());
    return r;
  })());
});
