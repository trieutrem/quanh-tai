'use strict';
/*
  Đo một bài nhạc: nghe to cỡ nào (đơn vị LUFS, cách đo ITU-R BS.1770), mỗi phút mấy nhịp, ô nhịp đầu rơi vào giây nào.
  Nhờ vậy các bài phát to đều nhau, và tiếng bay được theo nhịp bài. Phần tính chạy trong Worker nên giao diện không khựng.
*/
function thoDoNhac() {
  const loc = (kieu, f, sr, Q, dB = 0) => {
    const w = 2 * Math.PI * f / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * Q), A = 10 ** (dB / 40); let b, a;
    if (kieu === 'thap') { b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; a = [1 + al, -2 * c, 1 - al]; }
    if (kieu === 'cao') { b = [(1 + c) / 2, -1 - c, (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]; }
    if (kieu === 'ke') { const r = 2 * Math.sqrt(A) * al; b = [A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r)]; a = [A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r]; }
    const [b0, b1, b2] = b.map(v => v / a[0]), a1 = a[1] / a[0], a2 = a[2] / a[0]; let x = 0, y = 0;
    return v => { const o = b0 * v + x; x = b1 * v - a1 * o + y; y = b2 * v - a2 * o; return o; };
  };
  function doTo(kenh, sr) {
    const o = Math.round(sr / 10), so = Math.floor(kenh[0].length / o), E = new Float64Array(so); let dinh = 0;
    for (const d of kenh) {
      const k = loc('ke', 1682, sr, .7071, 4), h = loc('cao', 38.1, sr, .5);
      for (let j = 0, i = 0; j < so; j++) { let e = 0; for (const het = i + o; i < het; i++) { const v = d[i], q = h(k(v)); e += q * q; if (v > dinh) dinh = v; else if (-v > dinh) dinh = -v; } E[j] += e / o; }
    }
    const P = []; for (let j = 0; j + 4 <= so; j++) P.push((E[j] + E[j + 1] + E[j + 2] + E[j + 3]) / 4);
    const L = e => -.691 + 10 * Math.log10(e + 1e-12), tb = p => p.reduce((a, v) => a + v, 0) / (p.length || 1), nghe = P.filter(e => L(e) > -70), nguong = L(tb(nghe)) - 10;   // bỏ các đoạn gần như im lặng
    return { to: L(tb(nghe.filter(e => L(e) > nguong))), dinh };
  }
  function doNhip(kenh, sr) {
    const o = Math.round(sr / 100), N = Math.floor(kenh[0].length / o), giua = Math.max(0, Math.floor((N - 18000) / 2)), n = Math.min(N, 18000); if (n < 1200) return { nhip: 0, dau: 0 };
    const tr = loc('thap', 140, sr, .7), ca = loc('cao', 3000, sr, .7), B = [0, 1, 2].map(() => new Float64Array(n)), [L, R] = [kenh[0], kenh[kenh.length - 1]];
    for (let j = 0, i = giua * o; j < n; j++) for (const het = i + o; i < het; i++) { const v = (L[i] + R[i]) / 2, t = tr(v), c = ca(v), g = v - t - c; B[0][j] += t * t; B[1][j] += g * g; B[2][j] += c * c; }
    // chỗ nào tiếng bỗng to lên là có nhạc cụ vừa gõ vào
    const go = B.map(b => { const tb = b.reduce((a, v) => a + v, 0) / n || 1e-9, f = new Float64Array(n); let cu = 0; for (let j = 0; j < n; j++) { const v = Math.log(1 + 20 * b[j] / tb); f[j] = Math.max(0, v - cu); cu = v; } return f; });
    const F = new Float64Array(n); for (let j = 0; j < n; j++) F[j] = go[0][j] * 1.2 + go[1][j] + go[2][j] * .8;
    let s = 0; const W = 50, G = new Float64Array(n); for (let j = 0; j < n + W; j++) { if (j < n) s += F[j]; if (j > 2 * W) s -= F[j - 2 * W - 1]; if (j >= W) G[j - W] = F[j - W] - s / (2 * W + 1); }
    const ac = l => { let e = 0; for (let j = 0; j + l < n; j++) e += G[j] * G[j + l]; return e / (n - l); }, nho = new Map(), A = l => { l = Math.round(l); if (!nho.has(l)) nho.set(l, ac(l)); return nho.get(l); }, gan = l => Math.max(A(l - 1), A(l), A(l + 1));
    const a0 = A(0); let T = 0, hon = 0;
    for (let l = 30; l <= 100; l++) { const d = (gan(l) + .6 * gan(2 * l) + .5 * gan(4 * l)) * Math.exp(-.5 * (Math.log2(6000 / l / 115) / .8) ** 2); if (d > hon) { hon = d; T = l; } }
    if (!T || gan(T) / a0 < .06) return { nhip: 0, dau: 0 };
    for (const k of [1, 2, 4, 8, 16, 32]) {                 // soi ở khoảng cách càng xa thì nhịp tính ra càng chính xác
      const g = k * T, r = k === 1 ? 2 : 3; if (g + r > n / 2) break; let m = Math.round(g);
      for (let l = Math.round(g) - r; l <= g + r; l++) if (A(l) > A(m)) m = l;
      const x = A(m - 1), y = A(m), z = A(m + 1), le = x - 2 * y + z; T = (m + (le < 0 ? Math.max(-.5, Math.min(.5, .5 * (x - z) / le)) : 0)) / k;
    }
    const tai = (f, t0, b) => { let e = 0; for (let t = t0; t < n - 2; t += b) { const i = Math.floor(t), u = t - i; e += f[i] * (1 - u) + f[i + 1] * u; } return e; };
    let p = 0, m = -1; for (let t = 0; t < T; t += .5) { const e = tai(G, t, T); if (e > m) { m = e; p = t; } }
    let o4 = 0; m = -1; for (let b = 0; b < 4; b++) { const e = tai(go[0], p + b * T, 4 * T) + .3 * tai(go[1], p + b * T, 4 * T); if (e > m) { m = e; o4 = b; } }
    return { nhip: 6000 / T, dau: ((giua + p + o4 * T) % (4 * T)) / 100 };
  }
  onmessage = ({ data: { kenh, sr, chiTo } }) => { const k = kenh.length > 1 ? kenh : [kenh[0], kenh[0]]; postMessage({ ...doTo(k, sr), ...chiTo ? { nhip: 0, dau: 0 } : doNhip(k, sr) }); };
}

const DoNhac = {
  MUC: -12,                                                // mọi bài được đưa về mức này
  chay(kenh, sr, chiTo) {
    return new Promise((ok, loi) => {
      const u = URL.createObjectURL(new Blob([`(${thoDoNhac})()`], { type: 'text/javascript' })), w = new Worker(u), xong = () => { w.terminate(); URL.revokeObjectURL(u); };
      w.onmessage = e => { xong(); ok(e.data); }; w.onerror = e => { xong(); loi(new Error(e.message || T('Không đo được'))); };
      w.postMessage({ kenh, sr, chiTo }, kenh.map(k => k.buffer));
    });
  },
  // Trả về { to, dinh, nhip, dau }. Bài quá dài thì nghe thử ba khúc.
  async do(blob, dai) {
    const gon = r => ({ to: Math.round(r.to * 10) / 10, dinh: Math.round(r.dinh * 1000) / 1000, nhip: Math.round(r.nhip * 100) / 100, dau: Math.round(r.dau * 1000) / 1000 });
    if (dai > 600) {
      if (!await NguonNhac.catDuoc(blob)) return null;
      const n = await NguonNhac.mo(blob, dai), k = [new Float32Array(96 * 48000), new Float32Array(96 * 48000)]; if (!n.cat) return null;
      for (const [i, c] of [.2, .5, .8].entries()) (await n.lay(Math.round(dai * c * 48000), 32 * 48000)).forEach((d, j) => k[j].set(d, i * 32 * 48000));
      return gon(await this.chay(k, 48000, true));
    }
    const a = await new OfflineAudioContext(2, 1, 16000).decodeAudioData(await blob.arrayBuffer());
    return gon(await this.chay(Array.from({ length: Math.min(2, a.numberOfChannels) }, (_, i) => a.getChannelData(i).slice()), 16000));
  },
  // Nhân bao nhiêu thì bài này to bằng các bài khác. Không kéo quá tay để đỉnh khỏi bị bộ chặn đè xuống.
  heSo(d) { return d && d.to > -60 ? Math.min(10 ** (Math.max(-9, Math.min(9, DoNhac.MUC - d.to)) / 20), Math.max(1, 1.4 / (d.dinh || 1))) : 1; },
};
