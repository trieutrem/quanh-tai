'use strict';
// Cất trang vào máy để mở được khi mất mạng. Có mạng thì luôn lấy bản mới nhất, quá 3 giây chưa xong thì dùng bản đã cất.
const KHO = 'quanh-tai';
const TEP = ['./', 'giao-dien.css', 'tai-nguoi.js', 'loi-am-thanh.js', 'du-phong.js', 'am-thanh.js', 'bai-mau.js', 'dung-san.js',
  'tieng-nen.js', 'bat-muoi.js', 'tap-hat.js', 'nghe-chung.js', 'nghe-youtube.js', 'ung-dung.js',
  'quanh-tai.webmanifest', 'bieu-tuong-180.png', 'bieu-tuong-192.png', 'bieu-tuong-512.png'];

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(KHO).then(k => k.addAll(TEP))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), phongChu = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || !(u.origin === location.origin || phongChu)) return;
  e.respondWith((async () => {
    const kho = await caches.open(KHO), cu = await kho.match(e.request, { ignoreSearch: !phongChu });
    if (cu && phongChu) return cu;
    const moi = fetch(e.request).then(r => { if (r.ok) kho.put(e.request, r.clone()); return r; });
    if (!cu) return moi;
    return Promise.race([moi.catch(() => cu), new Promise(ok => setTimeout(ok, 3000, cu))]);
  })());
});
