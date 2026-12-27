'use strict';
// ---- Bài mẫu, soạn bằng code để mở web là nghe được ngay ----
// Mỗi ô nhịp dựng riêng rồi cộng lại: dựng cả bài trong một lượt chậm gấp nhiều lần
// vì trình duyệt phải duyệt mọi nốt ở mọi thời điểm.
const MAU_SR = 44100, MAU_O = 60 / 84 * 4, MAU_SO = 16, MAU_DUOI = 3.2, DAI_MAU = Math.ceil((MAU_SO * MAU_O + MAU_DUOI) * MAU_SR) / MAU_SR;   // bài dài bao nhiêu thì biết trước, khỏi dựng mới biết
async function dungBaiMau() {
  const sr = MAU_SR, o = MAU_O, soO = MAU_SO, duoi = MAU_DUOI;
  const cacO = await Promise.all(Array.from({ length: soO }, (_, i) => dungO(i, sr, o + duoi)));
  const n = Math.ceil((soO * o + duoi) * sr), ch = [new Float32Array(n), new Float32Array(n)];
  cacO.forEach((buf, i) => {
    const dau = Math.round(i * o * sr), tat = .4 * sr;
    for (let k = 0; k < 2; k++) {
      const d = buf.getChannelData(k), ra = ch[k];
      for (let j = 0; j < d.length && dau + j < n; j++) ra[dau + j] += d[j] * Math.min(1, (d.length - j) / tat);
    }
  });
  return sangWav(ch, sr);
}

async function dungO(i, sr, dai) {
  const phach = 60 / 84, o = phach * 4;
  const ctx = new OfflineAudioContext(2, Math.ceil(dai * sr), sr);
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const ra = ctx.createGain(); ra.gain.value = 1.1; ra.connect(ctx.destination);

  // tiếng nhại nảy qua hai bên
  const nhai = ctx.createGain(); nhai.gain.value = .3;
  const d1 = ctx.createDelay(2), d2 = ctx.createDelay(2), hoi = ctx.createGain(), gop = ctx.createChannelMerger(2);
  d1.delayTime.value = phach * .75; d2.delayTime.value = phach * .75; hoi.gain.value = .38;
  nhai.connect(d1); d1.connect(d2); d2.connect(hoi).connect(d1);
  d1.connect(gop, 0, 0); d2.connect(gop, 0, 1); gop.connect(ra);

  const not = (t, m, { loai = 'triangle', to = .2, keo = .5, len = .004, lech = 0, gui = 0, loc = 0 }) => {
    const osc = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    osc.type = loai; osc.frequency.value = hz(m); p.pan.value = lech;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(to, t + len);
    g.gain.exponentialRampToValueAtTime(.0001, t + len + keo);
    let n = osc;
    if (loc) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = loc; n = osc.connect(f); }
    n.connect(g).connect(p).connect(ra);
    if (gui) { const s = ctx.createGain(); s.gain.value = gui; p.connect(s).connect(nhai); }
    osc.start(t); osc.stop(t + len + keo + .05);
  };

  const nhieu = ctx.createBuffer(1, sr, sr), nd = nhieu.getChannelData(0);
  let hat = 7 + i * 7919;
  const ngau = () => ((hat = (hat * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let j = 0; j < sr; j++) nd[j] = ngau() * 2 - 1;
  const xi = (t, to, keo, f, lech) => {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = nhieu; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = .8; p.pan.value = lech;
    g.gain.setValueAtTime(to, t); g.gain.exponentialRampToValueAtTime(.0001, t + keo);
    s.connect(b).connect(g).connect(p).connect(ra);
    s.start(t, ngau() * .5); s.stop(t + keo + .02);
  };
  const trong = t => {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.frequency.setValueAtTime(120, t); osc.frequency.exponentialRampToValueAtTime(46, t + .11);
    g.gain.setValueAtTime(.55, t); g.gain.exponentialRampToValueAtTime(.0001, t + .32);
    osc.connect(g).connect(ra); osc.start(t); osc.stop(t + .35);
  };

  const hopAm = [
    { b: 41, n: [57, 60, 64, 67] },   // F
    { b: 40, n: [55, 59, 62, 67] },   // Em
    { b: 38, n: [57, 60, 64, 65] },   // Dm
    { b: 36, n: [55, 59, 64, 67] },   // C
  ];
  const rai = [0, 2, 1, 3, 2, 1, 3, 2];
  const giai = [[76, 0, 1.5], [79, 1.5, 1], [81, 2.5, 1.5], [79, 4, 2], [76, 6.5, 1.5], [74, 8, 1.5], [77, 9.5, 1], [76, 10.5, 1.5], [72, 12, 3], [74, 15, 1]];

  const t0 = .02, h = hopAm[i % 4];
  for (const [j, m] of h.n.entries()) not(t0, m, { loai: 'sawtooth', to: .035, len: .5, keo: o * .95, lech: j % 2 ? .6 : -.6, loc: 900 + (i % 8) * 90 });
  for (let j = 0; j < 8; j++)
    not(t0 + j * phach / 2, h.n[rai[j]] + (j % 4 === 3 ? 24 : 12), { to: .17, keo: .55, lech: j % 2 ? .45 : -.45, gui: .7 });
  if (i >= 4) {
    for (const [b, l] of [[0, 1.4], [1.5, .45], [2.5, 1.3]]) not(t0 + b * phach, h.b, { loai: 'sine', to: .42, len: .01, keo: l * phach });
    for (const b of [0, 2]) trong(t0 + b * phach);
    for (const b of [1, 3]) xi(t0 + b * phach, .3, .16, 1900, .1);
    for (let j = 0; j < 8; j++) xi(t0 + j * phach / 2 + (j % 2 ? .02 : 0), j % 2 ? .16 : .09, .05, 9000, -.25);
  }
  if (i >= 8)
    for (const [m, b, l] of giai) {
      if (Math.floor(b / 4) !== i % 4) continue;
      const t = t0 + (b % 4) * phach;
      not(t, m, { loai: 'sine', to: .2, len: .015, keo: Math.min(l * phach + .4, 2.4), gui: .6 });
      not(t, m + 12, { loai: 'sine', to: .05, keo: .35, gui: .4 });
    }
  return ctx.startRendering();
}

// Ghi 44 byte đầu của file WAV 16 bit: n mẫu, k kênh
function dauWav(v, n, k, sr) {
  const chu = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  chu(0, 'RIFF'); v.setUint32(4, 36 + n * k * 2, true); chu(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, k, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * k * 2, true);
  v.setUint16(32, k * 2, true); v.setUint16(34, 16, true); chu(36, 'data'); v.setUint32(40, n * k * 2, true);
}
function sangWav(ch, sr) {
  const n = ch[0].length, k = ch.length, v = new DataView(new ArrayBuffer(44 + n * k * 2));
  dauWav(v, n, k, sr);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < k; c++, o += 2)
    v.setInt16(o, Math.max(-1, Math.min(1, ch[c][i])) * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
