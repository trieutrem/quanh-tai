'use strict';
/*
  Giọng hát: nâng cho vừa tai, thêm hiệu ứng (vang hội trường, robot, trầm, cao), và ghi lại bài vừa hát.
  Hiệu ứng tính thẳng trên từng khúc 2048 mẫu trước khi gửi đi (tieng-phong.js) nên cả phòng nghe giống nhau. Chấm điểm thì vẫn dùng tiếng micro gốc.
  Bản ghi nằm trong bộ nhớ của máy này tới lúc hát bài khác hoặc đóng trang, chỉ thành file khi người hát bấm lưu.
*/
const HIEU_GIONG = { khong: T('Giọng thật'), vang: T('Vang hội trường'), robot: T('Giọng robot'), tram: T('Trầm xuống'), cao: T('Cao lên') };

function loGiong() {
  let dinh = .1, gNay = 1.5, kieuCu = '', robot = 0;
  // Vang: tám đường trễ có hồi tiếp rồi hai bộ rải đều, kiểu phòng lớn
  const LUOC = [1687, 1601, 2053, 2251, 1777, 1933, 2371, 1543].map(n => ({ d: new Float32Array(n), i: 0, m: 0 })), RAI = [605, 480, 241].map(n => ({ d: new Float32Array(n), i: 0 }));
  const xoaVang = () => { for (const l of LUOC) { l.d.fill(0); l.m = 0; } for (const r of RAI) r.d.fill(0); };
  function vang(v, uot, dai) {
    for (let n = 0; n < v.length; n++) {
      const x = v[n] * .12; let s = 0; for (const l of LUOC) { const y = l.d[l.i]; l.m += (y - l.m) * .62; l.d[l.i] = x + l.m * dai; if (++l.i === l.d.length) l.i = 0; s += y; }
      for (const r of RAI) { const y = r.d[r.i]; r.d[r.i] = s + y * .5; s = y - s * .5; if (++r.i === r.d.length) r.i = 0; } v[n] = v[n] * (1 - uot * .25) + s * uot;
    }
  }
  // Đổi cao độ: hai đầu đọc chạy nhanh hơn hoặc chậm hơn đầu ghi, đầu này sắp hết đường thì nhường dần cho đầu kia
  const VONG = 4096, CUA = 1500, vong = new Float32Array(VONG); let ghi = 0, pha = 0;
  function doiCao(v, ti) {
    for (let n = 0; n < v.length; n++) {
      vong[ghi] = v[n]; pha = (pha + (1 - ti) / CUA + 1) % 1; let s = 0;
      for (const p of [pha, (pha + .5) % 1]) { const x = ghi - p * CUA - 1 + VONG, a = Math.floor(x), u = x - a, w = Math.sin(Math.PI * p); s += (vong[a % VONG] * (1 - u) + vong[(a + 1) % VONG] * u) * w * w; }
      v[n] = s; ghi = (ghi + 1) % VONG;
    }
  }
  const LUOI = 384, luoi = new Float32Array(LUOI); let iLuoi = 0;
  function lamRobot(v) { for (let n = 0; n < v.length; n++) { robot = (robot + 72 / 48000) % 1; const y = luoi[iLuoi], x = v[n] * (.35 + .9 * Math.abs(1 - 2 * robot)) * Math.sign(Math.sin(robot * Math.PI * 2) + .35); luoi[iLuoi] = x + y * .62; if (++iLuoi === LUOI) iLuoi = 0; v[n] = (x + y) * .62; } }
  // Trả về khúc đã xử lý, độ to 0..1, và khúc ấy ra trễ bao nhiêu giây so với lúc vào micro
  return function (d, kieu) {
    let e = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > e) e = a; } dinh = Math.max(e, dinh * .996); const g = Math.min(5, .55 / Math.max(.09, dinh)), cu = gNay; gNay += (g - gNay) * (g < gNay ? .5 : .05);
    const v = new Float32Array(d.length); for (let i = 0; i < v.length; i++) v[i] = d[i] * (cu + (gNay - cu) * i / v.length); if (kieu !== kieuCu) { kieuCu = kieu; xoaVang(); vong.fill(0); luoi.fill(0); }
    if (kieu === 'vang') vang(v, .85, .84); else if (kieu === 'robot') { lamRobot(v); vang(v, .16, .6); } else if (kieu === 'tram') doiCao(v, .76); else if (kieu === 'cao') doiCao(v, 1.36);
    for (let i = 0; i < v.length; i++) v[i] = Math.max(-1, Math.min(1, v[i])); return { v, to: Math.min(1, e * gNay * 1.6), tre: kieu === 'tram' || kieu === 'cao' ? CUA / 2 / 48000 : 0 };
  };
}

/*
  Ghi lại: nhạc sau bộ 8D, giọng mình và giọng người song ca được cộng vào một vòng đệm chừng năm giây theo đồng hồ của bộ âm thanh.
  Khúc nào đã cũ hơn 2,6 giây thì chắc chắn đủ mọi giọng, đem nén ngay, nên hát bao lâu cũng không đầy bộ nhớ.
*/
function moBanGhi() {
  const K = 2048, SO = 128, vong = new Float32Array(SO * K * 2), chay = new Uint8Array(SO); let goc = null, cuoi = -1, xa = 0, nen = null, asc = null, hong = false, mau = 0, khoa = false, thoi = false, coGiong = 0; const co = [], du = [], pcm = [], hang = [];
  const sanSang = XuatFile.nenDuoc().then(d => {
    if (thoi || !d) return; nen = new AudioEncoder({ output: (k, m) => { const b = new Uint8Array(k.byteLength); k.copyTo(b); co.push(b.length); du.push(b); const s = m?.decoderConfig?.description; if (s) asc = new Uint8Array(ArrayBuffer.isView(s) ? s.buffer.slice(s.byteOffset, s.byteOffset + s.byteLength) : s.slice(0)); }, error: e => { console.warn('Ghi bài hát:', e); hong = true; } }); nen.configure(AAC);
  }).finally(() => { khoa = true; for (const x of hang.splice(0)) dua(x); });
  function dua(s) { if (thoi) return; if (!khoa) { hang.push(s); return; } if (nen) { if (hong || nen.state === 'closed') return; const k = new AudioData({ format: 's16', sampleRate: 48000, numberOfFrames: K, numberOfChannels: 2, timestamp: Math.round(mau / .048), data: s }); nen.encode(k); k.close(); } else pcm.push(s); mau += K; }
  function xuatKhuc(k) { const o = k % SO, a = o * K * 2, s = new Int16Array(K * 2); if (chay[o]) { for (let i = 0; i < K * 2; i++) { let x = vong[a + i]; if (x > .8 || x < -.8) x = Math.sign(x) * (.8 + .2 * Math.tanh((Math.abs(x) - .8) * 3)); s[i] = x * 32767; } dua(s); } vong.fill(0, a, a + K * 2); chay[o] = 0; }
  function cong(n, v, g, haiKenh) { for (let i = 0; i < v.length; i++) { const x = n + i, k = Math.floor(x / K); if (k < xa || k >= xa + SO) continue; const o = ((x % (SO * K)) + SO * K) % (SO * K) * 2, y = v[i] * g; vong[o] += y; vong[o + 1] += haiKenh ? haiKenh[i] * g : y; } }
  return {
    // t: giây trên đồng hồ bộ âm thanh lúc khúc nhạc này ra loa
    nhac(t, L, R, dang) { if (thoi) return; const n = Math.round(t * 48000); if (goc === null) goc = n; const k = Math.round((n - goc) / K); if (k <= cuoi) return; while (k >= xa + SO) xuatKhuc(xa++); cuoi = k; cong(k * K, L, .82, R); chay[k % SO] = dang ? 1 : 0; while (xa < k - 60) xuatKhuc(xa++); },
    giong(t, v) { if (thoi || goc === null) return; cong(Math.round(t * 48000) - goc, v, .95); coGiong++; },
    get giay() { return mau / 48000 + (hang.length ? hang.length * K / 48000 : 0); }, get coGiong() { return coGiong > 60; },
    async xong({ ten, caSi, anh }) { while (xa <= cuoi) xuatKhuc(xa++); await sanSang; if (nen) { await nen.flush(); nen.close(); if (hong || !co.length) return null; return { kieu: 'm4a', blob: dongM4a({ asc: asc || Uint8Array.of(0x11, 0x90), co, du, ten, caSi, anh: anh && new Uint8Array(await anh.arrayBuffer().catch(() => new ArrayBuffer(0))) }) }; } if (!pcm.length) return null; const h = new DataView(new ArrayBuffer(44)); dauWav(h, mau, 2, 48000); return { kieu: 'wav', blob: new Blob([h, ...pcm], { type: 'audio/wav' }) }; },
    bo() { thoi = true; if (nen && nen.state !== 'closed') nen.close(); hang.length = pcm.length = du.length = 0; },
  };
}
