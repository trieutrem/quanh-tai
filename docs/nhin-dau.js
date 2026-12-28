'use strict';
/*
  Chạy riêng một luồng: nhận từng hình nhỏ từ webcam, trả về góc quay của đầu. Hình xem xong là bỏ, không cất, không gửi đi đâu.
  Bộ nhận khuôn mặt là MediaPipe của Google (mat-*.*, giấy phép trong mat-giay-phep.txt). Thư viện này có gửi số lần dùng về Google mỗi phút, nên ở đây chặn mọi đường ra ngoài: chỉ cho đọc file của chính Quanh tai.
*/
const lay = self.fetch.bind(self); let chan = 0;
self.fetch = (u, o) => { const d = String(u?.url || u); return /^blob:/.test(d) || new URL(d, location.href).origin === location.origin ? lay(u, o) : (chan++, Promise.reject(new TypeError('chặn'))); };
const mo_ = self.XMLHttpRequest?.prototype.open; if (mo_) self.XMLHttpRequest.prototype.open = function (k, u, ...x) { const d = String(u); if (!/^blob:/.test(d) && new URL(d, location.href).origin !== location.origin) { chan++; throw new TypeError('chặn'); } return mo_.call(this, k, u, ...x); };

let bo = null, lucCu = 0;
async function nap() {
  const doc = async t => { const r = await lay(t); if (!r.ok) throw new Error(`${t} ${r.status}`); return r; };
  const [w, m] = await Promise.all([doc('mat-wasm.bin').then(r => r.arrayBuffer()), doc('mat-mau.bin').then(r => r.arrayBuffer())]), dau = new Uint8Array(w, 0, 2);
  const goc = dau[0] === 31 && dau[1] === 139 ? await new Response(new Blob([w]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : w;       // máy chủ nào tự giải nén rồi thì dùng luôn
  importScripts('mat-thu-vien.js'); const u = URL.createObjectURL(new Blob([goc], { type: 'application/wasm' }));
  try { bo = await Vision.FaceDetector.createFromOptions({ wasmLoaderPath: new URL('mat-wasm.js', location.href).href, wasmBinaryPath: u }, { baseOptions: { modelAssetBuffer: new Uint8Array(m), delegate: 'CPU' }, runningMode: 'VIDEO', minDetectionConfidence: .5 }); } finally { URL.revokeObjectURL(u); }
}
// Sáu điểm trên mặt: mắt phải, mắt trái, mũi, miệng, tai phải, tai trái. Đầu quay thì mũi lệch khỏi chính giữa hai tai, lệch bao nhiêu thì ra bấy nhiêu độ.
function tinh(ds, ti) {
  if (!ds.length) return null; const to = d => d.boundingBox?.width || 0, k = ds.reduce((a, b) => to(b) > to(a) ? b : a).keypoints; if (!k || k.length < 6) return null;       // nhiều người trong hình thì lấy mặt to nhất
  const [, , mui, , tp, tt] = k.map(p => [p.x * ti, p.y]), rx = tt[0] - tp[0], ry = tt[1] - tp[1], d = Math.hypot(rx, ry); if (d < .02 || rx <= 0) return null;
  const lech = ((mui[0] - (tt[0] + tp[0]) / 2) * rx + (mui[1] - (tt[1] + tp[1]) / 2) * ry) / (d * d);       // chiếu lên đường nối hai tai nên nghiêng đầu không làm sai
  return { ngang: -Math.asin(Math.max(-.95, Math.min(.95, lech * 1.05))) * 57.29578, rong: d };       // lớn hơn 0: quay sang phải
}
self.onmessage = async e => {
  const t = e.data;
  if (t.nap) { try { await nap(); postMessage({ san: true }); } catch (x) { postMessage({ hong: String(x?.message || x) }); } return; }
  if (t.dong) { try { bo?.close(); } catch { /* bỏ qua */ } bo = null; return close(); }
  if (!t.hinh) return; const t0 = performance.now(); let goc = null;
  try {
    if (bo) goc = tinh(bo.detectForVideo(t.hinh, lucCu = Math.max(lucCu + 1, Math.round(t.luc))).detections, t.hinh.width / t.hinh.height);
  } catch (x) { postMessage({ loi: String(x?.message || x) }); } finally { t.hinh.close?.(); }
  postMessage({ goc, mat: performance.now() - t0, chan });
};
