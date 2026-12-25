'use strict';
// Cất trang vào máy để mở được khi mất mạng. Có mạng thì luôn lấy bản mới nhất, quá 3 giây chưa xong thì dùng bản đã cất.
const KHO = 'quanh-tai';
const TEP = ['./', 'giao-dien.css', 'quanh-tai.webmanifest', 'bieu-tuong-180.png', 'bieu-tuong-192.png', 'bieu-tuong-512.png'];

// Trang gọi tới script nào thì cất đúng những script đó
const cat = async () => {
  const kho = await caches.open(KHO), trang = await (await fetch('./', { cache: 'no-cache' })).text();
  await kho.addAll([...TEP, ...Array.from(trang.matchAll(/<script src="([\w-]+\.js)"/g), m => m[1])]);
};
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(cat()); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), phongChu = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || !(u.origin === location.origin || phongChu)) return;
  e.respondWith((async () => {
    const kho = await caches.open(KHO), cu = await kho.match(e.request, { ignoreSearch: !phongChu });
    if (cu && phongChu) return cu;
    const moi = (phongChu ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' })).then(r => { if (r.ok) kho.put(e.request, r.clone()); return r; });
    if (!cu) return moi;
    return Promise.race([moi.catch(() => cu), new Promise(ok => setTimeout(ok, 3000, cu))]);
  })());
});
