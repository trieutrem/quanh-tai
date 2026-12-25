'use strict';
/*
  Tiếng nền để ngủ, học bài: mỗi âm là một chấm quanh đầu, chạy chung được với nhạc.
  Bốn âm đều soạn bằng mã, mỗi âm là một vòng lặp vài chục giây, dựng một lần lúc bật.
*/
const TIENG_NEN = {
  mua: { ten: 'Mưa', dung: dungMua, rong: 80, x: -.62, z: -.66 },
  quan: { ten: 'Quán cà phê', dung: dungQuan, rong: 90, x: .78, z: -.4 },
  quat: { ten: 'Quạt máy', dung: dungQuat, rong: 0, x: -.74, z: .5 },
  ve: { ten: 'Ve kêu', dung: dungVe, rong: 50, x: .56, z: .7 },
};

// ================= Soạn tiếng =================
const SR_NEN = 48000;
const taoNgau = hat => () => (hat = (hat * 1664525 + 1013904223) >>> 0) / 4294967296;
const nhieuTrang = (n, hat) => { const r = taoNgau(hat), d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = r() * 2 - 1; return d; };
// Nối đuôi vào đầu cho vòng lặp không lộ chỗ nối, rồi chỉnh về cùng độ to
function khepVong(kenh, n, to) {
  let e = 0;
  const ra = kenh.map(d => {
    const o = d.slice(0, n), c = d.length - n;
    for (let i = 0; i < c; i++) { const a = i / c * Math.PI / 2; o[i] = d[i] * Math.sin(a) + d[n + i] * Math.cos(a); }
    for (let i = 0; i < n; i += 7) e += o[i] * o[i];
    return o;
  });
  const k = to / Math.sqrt(e * 7 / n / kenh.length);
  for (const d of ra) for (let i = 0; i < n; i++) d[i] *= k;
  return ra;
}
// Chạy các kênh qua một chuỗi bộ lọc của trình duyệt, nhanh hơn tự viết
async function quaLoc(kenh, lam, sr = SR_NEN) {
  const n = kenh[0].length, o = new OfflineAudioContext(kenh.length, Math.round(n * SR_NEN / sr), SR_NEN), b = o.createBuffer(kenh.length, n, sr), s = o.createBufferSource();
  kenh.forEach((d, i) => b.copyToChannel(d, i));
  s.buffer = b; lam(o, s, o.destination); s.start();
  const ra = await o.startRendering();
  return kenh.map((_, i) => ra.getChannelData(i));
}
const locNoi = (o, vao, ...ds) => ds.reduce((a, [type, f, Q = .7, gain = 0]) => { const l = o.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = Q; l.gain.value = gain; a.connect(l); return l; }, vao);
const khuech = (o, vao, to) => { const g = o.createGain(); g.gain.value = to; vao.connect(g); return g; };

const nhuong = () => new Promise(f => setTimeout(f));     // nhường cho giao diện một nhịp, khỏi đứng hình lúc đang soạn

async function dungMua() {
  const n = 26 * SR_NEN, N = n + SR_NEN, ng = taoNgau(77);
  const kenh = await quaLoc([nhieuTrang(N, 11), nhieuTrang(N, 12)], (o, s, ra) => {
    khuech(o, locNoi(o, s, ['highpass', 420, .5], ['peaking', 1500, .5, 5], ['lowpass', 5200, .5]), .5).connect(ra);
    khuech(o, locNoi(o, s, ['lowpass', 520, .5], ['highpass', 60, .5]), .75).connect(ra);     // tiếng rào rào trầm ở xa
  });
  // cơn mưa lúc nặng hạt lúc nhẹ hạt
  for (const [k, d] of kenh.entries()) for (let i = 0; i < N; i++) d[i] *= .165 * (1 + .16 * Math.sin(i / SR_NEN * .9 + k * .5) + .1 * Math.sin(i / SR_NEN * 2.3 + k));
  const giot = (luc, f, tat, to, len) => {
    const l = Math.min(N - luc, Math.ceil(tat * 7 * SR_NEN)), ben = ng(), a = to * Math.sqrt(ben), b = to * Math.sqrt(1 - ben), tre = Math.floor(ng() * 14);
    for (let i = 0, p = 0; i < l; i++) {
      const t = i / SR_NEN; p += 2 * Math.PI * f * (1 + len * t / tat) / SR_NEN;
      const v = Math.sin(p) * Math.exp(-t / tat) * Math.min(1, i / 12);
      kenh[0][luc + i] += v * a; if (luc + i + tre < N) kenh[1][luc + i + tre] += v * b;
    }
  };
  for (let i = 0; i < 130 * 27; i++) giot(Math.floor(ng() * (N - 100)), 2200 + 6500 * ng(), .0008 + .0022 * ng(), .035 * Math.min(2.6, ng() ** -.45), 0);   // hạt nhỏ lộp độp
  for (let i = 0; i < 7 * 27; i++) giot(Math.floor(ng() * (N - 100)), 480 + 1100 * ng(), .006 + .012 * ng(), .06 + .1 * ng() ** 3, .12);        // giọt to rơi xuống vũng nước
  return khepVong(kenh, n, .075);
}

async function dungQuan() {
  // Tiếng nói rì rầm: mười mấy người, mỗi người là một dây thanh qua ba bộ cộng hưởng của khoang miệng, nói câu ngắn rồi nghỉ
  const sr = 16000, giay = 34, n = giay * sr, kenh = [new Float32Array(n), new Float32Array(n)], ng = taoNgau(2024), giua = (a, b) => a + (b - a) * ng();
  const AM = [[760, 1250, 2550], [520, 1850, 2550], [310, 2250, 2950], [480, 880, 2500], [340, 780, 2350], [540, 1250, 2450], [650, 1700, 2500]];
  for (let nguoi = 0; nguoi < 15; nguoi++) {
    await nhuong();
    const nu = nguoi % 2, cao = nu ? giua(185, 240) : giua(100, 140), to = giua(.35, 1), ben = giua(.1, .9), gL = to * Math.sqrt(ben), gR = to * Math.sqrt(1 - ben), he = nu ? 1.14 : 1;
    const xa = 1 - Math.exp(-2 * Math.PI * giua(1600, 5000) / sr), y1 = [0, 0, 0], y2 = [0, 0, 0], F = [500, 1500, 2500];
    let i = Math.floor(giua(-2, 2) * sr), pha = 0, m = 0, lp = 0, ho = 0, duc = 0;
    while (i < n) {
      const tieng = Math.floor(giua(4, 15));
      for (let k = 0; k < tieng && i < n; k++) {
        const l = Math.floor(giua(.13, .26) * sr), am = AM[Math.floor(ng() * AM.length)], tu = cao * (1.1 - .22 * k / tieng) * giua(.9, 1.12), den = tu * giua(.78, 1.3), xat = ng() < .5 ? Math.floor(giua(.02, .06) * sr) : 0, manh = giua(.6, 1);
        for (let j = 0; j < l; j++, i++) {
          const u = j / l, bao = Math.sin(Math.PI * Math.min(1, u * 1.15 + .02)) ** .6 * manh;
          pha += (tu + (den - tu) * u * u) / sr; if (pha >= 1) pha -= 1;
          m += .8 * ((pha < .4 ? .5 - .5 * Math.cos(Math.PI * pha / .4) : pha < .56 ? Math.cos(Math.PI / 2 * (pha - .4) / .16) : 0) - m);   // luồng hơi qua dây thanh: mở từ từ, khép đột ngột
          const hoi = ng() * 2 - 1, nguon = (m - ho) * 4 + hoi * .012; ho = m;
          let v = 0;
          for (let q = 0; q < 3; q++) {
            F[q] += (am[q] * he - F[q]) * .004;
            const R = 1 - Math.PI * (60 + q * 45) / sr, y = nguon + 2 * R * Math.cos(2 * Math.PI * F[q] / sr) * y1[q] - R * R * y2[q];
            y2[q] = y1[q]; y1[q] = y; v += y * [.05, .075, .06][q];
          }
          if (j < xat) v += (hoi - lp) * .16;
          lp = hoi;
          duc += xa * (v * bao - duc);                                                // người ngồi xa nghe đục hơn
          if (i >= 0 && i < n) { kenh[0][i] += duc * gL; kenh[1][i] += duc * gR; }
        }
      }
      i += Math.floor(giua(.4, 3.4) * sr);
    }
  }
  const N = giay * SR_NEN, vang = nhieuTrang(SR_NEN * .9, 5), vang2 = nhieuTrang(SR_NEN * .9, 6), nen = nhieuTrang(N, 9);
  for (const d of [vang, vang2]) for (let i = 0; i < d.length; i++) d[i] *= Math.exp(-i / SR_NEN / .16) * .03;
  // chén, thìa chạm nhau
  const chen = [new Float32Array(N), new Float32Array(N)];
  for (let i = 0; i < 17; i++) {
    const luc = Math.floor(ng() * (N - SR_NEN)), f = giua(1900, 3600), to = giua(.02, .075), ben = ng();
    for (let lan = 0, o = luc; lan < 1 + Math.floor(ng() * 3); lan++, o += Math.floor(giua(.07, .2) * SR_NEN))
      for (const [k, a, tat] of [[1, 1, .11], [2.32, .6, .07], [4.1, .35, .04], [5.6, .2, .025]]) for (let j = 0, l = Math.min(N - o, tat * 6 * SR_NEN); j < l; j++) {
        const v = to * a * Math.sin(2 * Math.PI * f * k * j / SR_NEN) * Math.exp(-j / SR_NEN / tat) / (lan + 1); chen[0][o + j] += v * Math.sqrt(ben); chen[1][o + j] += v * Math.sqrt(1 - ben);
      }
  }
  const ra = await quaLoc(kenh, (o, s, dich) => {
    const nem = (du, sr) => { const b = o.createBuffer(du.length, du[0].length, sr), x = o.createBufferSource(); du.forEach((d, i) => b.copyToChannel(d, i)); x.buffer = b; x.start(); return x; };
    const c = o.createConvolver(), ir = o.createBuffer(2, vang.length, SR_NEN); ir.copyToChannel(vang, 0); ir.copyToChannel(vang2, 1); c.normalize = false; c.buffer = ir;
    const gop = locNoi(o, s, ['highpass', 170], ['highshelf', 1300, .7, 11], ['lowpass', 5500, .5]), c2 = nem(chen, SR_NEN);
    khuech(o, gop, .55).connect(dich); khuech(o, c2, .5).connect(dich); gop.connect(c); c2.connect(c); c.connect(dich);
    khuech(o, locNoi(o, nem([nen, nen], SR_NEN), ['lowpass', 420, .5]), .012).connect(dich);
  }, sr);
  return khepVong(ra, N - SR_NEN, .06);
}

async function dungQuat() {
  const n = 20 * SR_NEN, N = n + SR_NEN / 2;
  const [d] = await quaLoc([nhieuTrang(N, 31)], (o, s, ra) => {
    khuech(o, locNoi(o, s, ['lowpass', 620, .5], ['highpass', 45, .6]), 1).connect(ra);
    khuech(o, locNoi(o, s, ['bandpass', 1100, .8]), .36).connect(ra);
    khuech(o, locNoi(o, s, ['highpass', 3000, .5], ['lowpass', 7000, .5]), .035).connect(ra);
  });
  // cánh quạt chém gió 60 lần một giây, trục hơi lệch nên cứ mỗi vòng quay lại nặng nhẹ một chút
  const [o] = khepVong([d], n, .07);
  for (let i = 0; i < n; i++) {
    const t = i / SR_NEN * 2 * Math.PI;
    o[i] = o[i] * (1 + .2 * Math.sin(60 * t) + .1 * Math.sin(20 * t) + .05 * Math.sin(.15 * t)) + .016 * Math.sin(60 * t) + .009 * Math.sin(120 * t + 1) + .007 * Math.sin(100 * t) + .004 * Math.sin(200 * t + 2);
  }
  return [o];
}

async function dungVe() {
  const n = 28 * SR_NEN, N = n + 2 * SR_NEN, kenh = [new Float32Array(N), new Float32Array(N)], ng = taoNgau(909), giua = (a, b) => a + (b - a) * ng();
  for (let con = 0; con < 8; con++) {
    await nhuong();
    const f = giua(4300, 6400), nhip = giua(165, 235), R = 1 - Math.PI * f / 16 / SR_NEN, c = 2 * R * Math.cos(2 * Math.PI * f / SR_NEN), R2 = R * R, to = giua(.4, 1), ben = giua(.1, .9), gL = to * Math.sqrt(ben), gR = to * Math.sqrt(1 - ben);
    const rung = giua(6, 9.5), sau = con % 2 ? .65 : .15;
    let y1 = 0, y2 = 0, pha = 0, muc = con < 3 ? 1 : 0, dich = muc, het = giua(1, 6) * SR_NEN;
    for (let i = 0; i < N; i++) {
      if (i > het) { dich = dich ? 0 : 1; het = i + (dich ? giua(4, 9) : giua(1.5, 4)) * SR_NEN; }       // kêu một hồi rồi nghỉ lấy hơi
      muc += (dich - muc) * (dich ? 3e-5 : 5e-5);
      pha += nhip / SR_NEN; let x = 0;
      if (pha >= 1) { pha -= 1 + (ng() - .5) * .06; x = 1; }
      const y = x + c * y1 - R2 * y2; y2 = y1; y1 = y;
      const v = y * muc * (1 - sau * (.5 + .5 * Math.sin(2 * Math.PI * rung * i / SR_NEN + con)));
      kenh[0][i] += v * gL; kenh[1][i] += v * gR;
    }
  }
  return khepVong(kenh, n, .032);
}

// ================= Đặt vài tiếng quanh đầu =================
// Bộ xử lý quanh-tai-cham trong loi-am-thanh.js. Trình duyệt không chạy được thì dùng PannerNode có sẵn.
class BoCham {
  constructor(ctx, so, phong, ra, dau) {
    this.muc = Array(so + 2).fill(0);
    try {
      this.nut = new AudioWorkletNode(ctx, 'quanh-tai-cham', { numberOfInputs: so, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { tai: docTai(), bo: CAN_BANG, phong, so, dau } });
      this.nut.port.onmessage = e => { this.muc = e.data; };
      this.nut.connect(ra);
    } catch {
      this.du = Array.from({ length: so }, () => { const g = ctx.createGain(), p = new PannerNode(ctx, { panningModel: 'HRTF', refDistance: 1, rolloffFactor: 1, positionZ: -1 }); g.connect(p).connect(ra); return { g, p }; });
    }
  }
  noi(i, nguon) { this.nut ? nguon.connect(this.nut, 0, i) : nguon.connect(this.du[i].g); }
  // p tính bằng mét, x là bên phải, z âm là phía trước
  dat(i, { p, to, rong, nhay }) {
    if (this.nut) return this.nut.port.postMessage({ i, p, to, rong, nhay });
    const d = this.du[i];
    if (p) { d.p.positionX.value = p.x; d.p.positionY.value = p.y; d.p.positionZ.value = p.z; }
    if (to !== undefined) d.g.gain.value = to;
  }
}
const mucRaThang = m => Math.min(1, Math.max(0, (10 * Math.log10(m + 1e-9) + 46) / 38));

// ================= Chế độ Tiếng nền =================
function cheTiengNen(qt) {
  const { $, toDay, cd, banRon } = qt, KHOA = Object.keys(TIENG_NEN), tt = {};
  let bo = null, tam = null, ra = null;                    // ra: nút âm lượng chung của các tiếng nền
  try { Object.assign(tt, JSON.parse(localStorage.getItem('quanhtai.nen') || '{}')); } catch { /* bỏ qua */ }
  for (const k of Object.keys(tt)) if (!TIENG_NEN[k]) delete tt[k];
  for (const k of KHOA) { const { x, z } = TIENG_NEN[k], c = tt[k] || {}, so = (v, m) => Number.isFinite(v) ? v : m; tt[k] = { x: so(c.x, x), z: so(c.z, z), to: so(c.to, .7), bat: false }; }
  const luu = () => { try { localStorage.setItem('quanhtai.nen', JSON.stringify(Object.fromEntries(KHOA.map(k => [k, { x: tt[k].x, z: tt[k].z, to: tt[k].to }])))); } catch { /* bỏ qua */ } };
  const dangBat = () => KHOA.filter(k => tt[k].bat);
  // chấm sát đầu là 0,5 m, ngoài vành là 2,3 m
  const met = ({ x, z }) => { const r = Math.hypot(x, z) || 1, m = .5 + (Math.min(1, r) - .25) / .75 * 1.8; return { x: x / r * m, y: 0, z: z / r * m }; };
  const thamSo = k => ({ p: met(tt[k]), to: 1.5 * tt[k].to ** 1.6, rong: TIENG_NEN[k].rong });

  async function dungBo() {
    await qt.moMay();
    if (bo) return;
    ra = qt.ctx.createGain(); ra.connect(qt.may.volume);
    bo = new BoCham(qt.ctx, KHOA.length, PHONG.phong, ra);
  }
  function chay(k) {
    if (tt[k].nguon) return;
    const { ctx } = qt, t = tt[k], s = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBuffer(t.mau.length, t.mau[0].length, SR_NEN);
    t.mau.forEach((d, i) => b.copyToChannel(d, i));
    s.buffer = b; s.loop = true; g.gain.setValueAtTime(0, ctx.currentTime); g.gain.setTargetAtTime(1, ctx.currentTime + .02, .35);
    s.connect(g); bo.dat(KHOA.indexOf(k), { ...thamSo(k), nhay: true }); bo.noi(KHOA.indexOf(k), g); s.start(0, Math.random() * b.duration);
    t.nguon = { s, g };
  }
  function ngung(k, tau = .25) {
    const n = tt[k].nguon; if (!n) return; tt[k].nguon = null;
    const t = qt.ctx.currentTime; n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, tau);
    n.s.stop(t + tau * 6); n.s.onended = () => n.g.disconnect();
  }
  async function bat(k, co) {
    const t = tt[k]; if (t.bat === co) return;
    t.bat = co; veBang();
    if (co) {
      await dungBo();
      if (!t.mau) { t.cho = true; veBang(); await new Promise(f => setTimeout(f, 30)); t.mau = await (t.hua ??= TIENG_NEN[k].dung()); t.cho = false; }
      if (t.bat && !t.nguon) { banRon.add('nen'); veTrucTiep(); chay(k); }
    } else ngung(k);
    if (!dangBat().length) { banRon.delete('nen'); datHen(0); qt.choNghi(); }
    qt.veThanh(); veBang(); doi();
  }
  const tatHet = () => Promise.all(dangBat().map(k => bat(k, false)));

  // ---- iPhone: khóa máy thì bộ trực tiếp bị tắt, nên dựng sẵn 90 giây thành file rồi phát lặp ----
  const the = qt.laIOS ? new Audio() : null; let henFile, lanFile = 0;
  if (the) { the.loop = true; qt.theKhoa.push(the); }
  const veTrucTiep = () => {
    if (!the || the.paused || !ra) return;
    for (const k of dangBat()) if (!tt[k].nguon && tt[k].mau) chay(k);
    ra.gain.setTargetAtTime(1, qt.ctx.currentTime, .1); setTimeout(() => the.pause(), 350);
  };
  function doi() {
    if (!the) return;
    const lan = ++lanFile; clearTimeout(henFile);
    if (!dangBat().length) { the.pause(); $('nenKhoa').textContent = ''; return; }
    if (!the.paused) { banRon.add('nen'); qt.moMay(); veTrucTiep(); }
    henFile = setTimeout(async () => {
      $('nenKhoa').textContent = 'Đang chuẩn bị để nghe khi khóa máy.';
      try {
        const DAI = 90, CHONG = 2, o = new OfflineAudioContext(2, (DAI + CHONG) * SR_NEN, SR_NEN); await napLoi(o);
        const b2 = new BoCham(o, KHOA.length, PHONG.phong, o.destination, KHOA.map(thamSo));
        dangBat().forEach(k => { const s = o.createBufferSource(), b = o.createBuffer(tt[k].mau.length, tt[k].mau[0].length, SR_NEN), i = KHOA.indexOf(k); tt[k].mau.forEach((d, j) => b.copyToChannel(d, j)); s.buffer = b; s.loop = true; if (b2.du) b2.dat(i, thamSo(k)); b2.noi(i, s); s.start(); });
        const buf = await o.startRendering(), kenh = [0, 1].map(i => buf.getChannelData(i)); if (lan !== lanFile) return;
        const n = DAI * SR_NEN, c = CHONG * SR_NEN; for (const d of kenh) for (let i = 0; i < c; i++) { const a = i / c * Math.PI / 2; d[i] = d[i] * Math.sin(a) + d[n + i] * Math.cos(a); }
        const dinh = kenh.reduce((m, d) => { for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); return m; }, 0); if (dinh > .97) for (const d of kenh) for (let i = 0; i < n; i++) d[i] *= .97 / dinh;
        if (tam) URL.revokeObjectURL(tam); the.src = tam = URL.createObjectURL(sangWav(kenh.map(d => d.subarray(0, n)), SR_NEN));
        await the.play(); if (lan !== lanFile) return;
        ra.gain.setTargetAtTime(0, qt.ctx.currentTime, .15);
        setTimeout(() => { if (lan !== lanFile) return; for (const k of dangBat()) ngung(k, .01); banRon.delete('nen'); qt.choNghi(); }, 900);
        $('nenKhoa').textContent = 'Khóa máy vẫn nghe tiếp.';
      } catch { if (lan === lanFile) $('nenKhoa').textContent = 'Máy không dựng được bản nghe khi khóa máy, bạn để sáng màn hình nhé.'; }
    }, 1500);
  }

  // ---- Hẹn tắt ----
  let hetLuc = 0, henTat;
  function datHen(phut) {
    clearInterval(henTat); hetLuc = phut ? Date.now() + phut * 60e3 : 0;
    $(`hen-${phut}`).checked = true; veHen();
    if (phut) henTat = setInterval(() => {
      const con = hetLuc - Date.now(); veHen();
      if (con > 0) return;
      clearInterval(henTat);
      for (const k of dangBat()) ngung(k, 2.5);            // nhỏ dần trong khoảng mười giây
      qt.nhoDan(10); tatHet();
    }, 1000);
  }
  const veHen = () => { const con = Math.max(0, hetLuc - Date.now()); $('henCon').textContent = hetLuc ? `Còn ${con > 60e3 ? `${Math.ceil(con / 60e3)} phút` : `${Math.ceil(con / 1000)} giây`} là tắt cả nhạc lẫn tiếng nền.` : ''; };

  // ---- Bảng bên phải ----
  $('nenDs').innerHTML = KHOA.map(k => `<li><button class="cong-tac" role="switch" id="nen-${k}" aria-checked="false"><span class="ray"></span>${TIENG_NEN[k].ten}</button><input type="range" min="0" max="1" step=".01" id="nenTo-${k}" aria-label="Độ to của ${TIENG_NEN[k].ten}"></li>`).join('');
  $('hen').innerHTML = [[0, 'Không'], [15, '15 phút'], [30, '30 phút'], [60, '1 tiếng']].map(([v, c]) => `<label><input type="radio" name="hen" id="hen-${v}" value="${v}"${v ? '' : ' checked'}><span>${c}</span></label>`).join('');
  $('hen').onchange = e => datHen(+e.target.value);
  for (const k of KHOA) {
    $(`nen-${k}`).onclick = () => bat(k, !tt[k].bat);
    $(`nenTo-${k}`).value = tt[k].to; toDay($(`nenTo-${k}`));
    $(`nenTo-${k}`).oninput = e => { tt[k].to = +e.target.value; toDay(e.target); bo?.dat(KHOA.indexOf(k), thamSo(k)); luu(); doi(); };
  }
  function veBang() {
    for (const k of KHOA) {
      const t = tt[k];
      $(`nen-${k}`).setAttribute('aria-checked', t.bat); $(`nen-${k}`).lastChild.textContent = TIENG_NEN[k].ten + (t.cho ? ', đang dựng' : '');
      t.nut?.setAttribute('aria-pressed', t.bat);
    }
  }

  // ---- Các chấm trên hình: chạm để bật tắt, kéo để đổi chỗ ----
  for (const k of KHOA) {
    const t = tt[k], b = t.nut = document.createElement('button');
    b.className = 'cham-nen'; b.setAttribute('data-cho', 'nen'); b.setAttribute('aria-pressed', 'false'); b.hidden = true;
    const dua = (x, z) => { const d = Math.hypot(x, z) || 1, m = d > 1 ? 1 / d : d < .42 ? .42 / d : 1; t.x = x * m; t.z = z * m; bo?.dat(KHOA.indexOf(k), thamSo(k)); };
    let tu = null, keo = false;
    b.onpointerdown = e => { if (e.button) return; tu = [e.clientX, e.clientY]; keo = false; b.setPointerCapture(e.pointerId); };
    b.onpointermove = e => {
      if (!tu) return;
      if (!keo && Math.hypot(e.clientX - tu[0], e.clientY - tu[1]) < 6) return;
      keo = true; const { cx, cy, P } = qt.khung(), r = qt.hinh.getBoundingClientRect();
      dua((e.clientX - r.left - cx) / P, (e.clientY - r.top - cy) / P);
    };
    b.onpointerup = b.onpointercancel = () => { tu = null; if (keo) { luu(); doi(); } };
    b.onclick = e => { if (keo && e.detail) { keo = false; return; } bat(k, !t.bat); };
    b.onkeydown = e => {
      const q = { ArrowLeft: -10, ArrowRight: 10 }[e.key], l = { ArrowUp: 1.12, ArrowDown: 1 / 1.12 }[e.key]; if (!q && !l) return;
      e.preventDefault(); const a = Math.atan2(t.x, -t.z) + (q || 0) * Math.PI / 180, d = Math.hypot(t.x, t.z) * (l || 1);
      dua(Math.sin(a) * d, -Math.cos(a) * d); luu(); doi();
    };
    qt.hinh.append(b);
  }

  const m = KHOA.map(() => 0);
  return {
    ten: 'Tiếng nền', tatHet, dangBat: () => dangBat().map(k => TIENG_NEN[k].ten),
    im: co => ra?.gain.setTargetAtTime(co ? 0 : 1, qt.ctx.currentTime, .15),
    muc: () => bo && banRon.has('nen') ? [mucRaThang(bo.muc[0]), mucRaThang(bo.muc[1])] : [0, 0],
    ve(t, { g, cx, cy, P }) {
      g.lineWidth = 1.5; g.strokeStyle = '#8b5784'; g.beginPath(); g.arc(cx, cy, P, 0, 7); g.stroke();
      qt.veDau(P * .3); qt.veHuong();
      KHOA.forEach((k, i) => {
        const n = tt[k], X = cx + n.x * P, Y = cy + n.z * P, to = n.bat && n.nguon ? mucRaThang(bo.muc[i + 2] * 1.5) : 0, r0 = P * .055 + 8;
        m[i] += (to - m[i]) * .2;
        const r = r0 * (.8 + n.to * .5) * (1 + (qt.itChuyenDong.matches ? 0 : m[i]) * .22);
        n.nut.style.transform = `translate(${X}px, ${Y}px)`;
        n.nut.setAttribute('aria-label', `${TIENG_NEN[k].ten}, ${qt.huong({ x: n.x, z: n.z })}`);
        if (n.bat) { qt.elip(X, Y, r + 5, r + 5, '#43163f'); qt.elip(X, Y, r, r, qt.mauBen(n.x)); qt.elip(X, Y, r * .36, r * .36, '#310f2e'); }
        else { g.beginPath(); g.arc(X, Y, r, 0, 7); g.fillStyle = '#43163f'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#a0709a'; g.stroke(); }
        g.font = '600 15px Signika, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#43163f'; g.strokeText(TIENG_NEN[k].ten, X, Y + r + 16);
        g.fillStyle = n.bat ? '#fbeaf0' : '#d5aecb'; g.fillText(TIENG_NEN[k].ten, X, Y + r + 16);
      });
    },
  };
}
