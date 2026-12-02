// Service worker của Góc học tập: lưu các trang đã mở để xem lại khi mất mạng.
// - Trang HTML: lấy bản mới trên mạng trước (chờ tối đa 4 giây), mất mạng thì dùng bản đã lưu.
// - Hình/âm thanh mã hoá (.enc), icon: dùng bản đã lưu cho nhanh, đồng thời tải bản mới ở nền.
const CACHE = 'goc-hoc-tap-v1';
const ROOT = '/goc-hoc-tap/';
const PRECACHE = [ROOT, ROOT + 'davinci/', ROOT + 'thiet-ke/', ROOT + 'on-nhanh/', ROOT + 'manifest.webmanifest', ROOT + 'icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(PRECACHE.map(u => c.add(u).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('goc-hoc-tap-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const isPage = (req, url) => req.mode === 'navigate' || url.pathname.endsWith('/') || /\.(html|webmanifest|js)$/.test(url.pathname);

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 4000))]);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    return (await cache.match(req, {ignoreSearch: true})) || (await cache.match(ROOT)) || Response.error();
  }
}
async function staleWhileRevalidate(e) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(e.request, {ignoreSearch: true});
  const fresh = fetch(e.request).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => null);
  if (hit) { e.waitUntil(fresh); return hit; }
  return (await fresh) || Response.error();
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(ROOT)) return;
  if (url.pathname === ROOT + 'sw.js') return;
  e.respondWith(isPage(e.request, url) ? networkFirst(e.request) : staleWhileRevalidate(e));
});
