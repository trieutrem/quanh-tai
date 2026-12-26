'use strict';
/*
  Bộ âm thanh dự phòng, chỉ dùng khi trình duyệt không chạy được AudioWorklet.
  Dựng hoàn toàn từ các khối có sẵn của Web Audio, HRTF là của trình duyệt.
  Bộ chính nằm ở am-thanh.js và loi-am-thanh.js.
*/
class MayDuPhong {
  constructor(ctx) {
    this.ctx = ctx;
    this.kieu = 'tron';
    this.giay = 10;
    this.chieu = 1;
    this.dung = false;
    this.tay = null;      // vị trí người nghe tự đặt, null khi đang tự bay
    this.lechGoc = 0;
    this.cuoi = { x: 0, y: 0, z: -1 };

    const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
    // Q của lowpass, highpass trong Web Audio tính bằng dB: -3.01 dB là Butterworth,
    // hai tầng nối nhau thành Linkwitz-Riley, cộng lại phẳng ở điểm cắt
    const loc = (type, f, dB = 0, q = -3.0103) => {
      const n = ctx.createBiquadFilter();
      n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = dB;
      return n;
    };
    const noi = (...ns) => ns.reduce((a, b) => (a.connect(b), b));

    // Ngõ vào luôn là stereo
    this.input = g(1);
    this.input.channelCount = 2;
    this.input.channelCountMode = 'explicit';

    this.tong = g(1);
    this.kho = g(0);                 // nhạc gốc, dùng khi tắt 8D
    this.uot = g(1);                 // nhạc đã xử lý
    this.input.connect(this.kho).connect(this.tong);
    this.uot.connect(this.tong);

    // Bass ở giữa. Tai không định vị được tiếng trầm, xoay bass chỉ làm mỏng tiếng.
    this.bass = g(1);
    const treBass = ctx.createDelay(.05);
    treBass.delayTime.value = 256 / ctx.sampleRate + .001;   // HRTF trễ chừng này, bass phải chờ theo
    noi(this.input, loc('lowpass', 170), loc('lowpass', 170), treBass, this.bass, this.uot);

    const cao = noi(this.input, loc('highpass', 170), loc('highpass', 170));

    // ---- Chuyển động ----
    const song = (re, im) => ctx.createPeriodicWave(Float32Array.from(re), Float32Array.from(im), { disableNormalization: true });
    const osc = wave => { const o = ctx.createOscillator(); o.setPeriodicWave(wave); o.frequency.value = 0; return o; };
    const nen = {
      s1: osc(song([0, 0], [0, 1])),
      c1: osc(song([0, 1], [0, 0])),
      s2: osc(song([0, 0, 0], [0, 0, 1])),
      c2: osc(song([0, 0, 1], [0, 0, 0])),
      slow: osc(song([0, 0], [0, 1])),
      k: ctx.createConstantSource(),
    };
    this.nen = nen;
    this.heSo = {};
    const truc = {};
    for (const [t, ds] of [['x', ['s1']], ['y', ['k', 'c2', 'slow']], ['z', ['c1', 's2', 'k']]]) {
      truc[t] = g(1);
      this.heSo[t] = {};
      for (const n of ds) {
        this.heSo[t][n] = g(0);
        nen[n].connect(this.heSo[t][n]).connect(truc[t]);
      }
    }

    // Xoay cả đường bay một góc, để thả tay ở đâu thì bay tiếp từ đó
    const xoay = (vx, vz) => {
      const o = { xx: g(1), zx: g(0), zz: g(1), xz: g(0), x: g(1), z: g(1) };
      vx.connect(o.xx).connect(o.x); vz.connect(o.zx).connect(o.x);
      vz.connect(o.zz).connect(o.z); vx.connect(o.xz).connect(o.z);
      return o;
    };
    this.xoayDuong = xoay(truc.x, truc.z);

    // Trộn giữa tự bay và vị trí kéo tay
    this.tu = { x: g(1), y: g(1), z: g(1) };
    this.tayNguon = { x: ctx.createConstantSource(), y: ctx.createConstantSource(), z: ctx.createConstantSource() };
    const vt = { x: g(1), y: g(1), z: g(1) };
    this.xoayDuong.x.connect(this.tu.x).connect(vt.x);
    truc.y.connect(this.tu.y).connect(vt.y);
    this.xoayDuong.z.connect(this.tu.z).connect(vt.z);
    for (const t of ['x', 'y', 'z']) {
      this.tayNguon[t].offset.value = 0;
      this.tayNguon[t].connect(vt[t]);
      this.tayNguon[t].start();
    }

    // ---- Ba loa ảo ----
    // Tiếng hát thường nằm giữa bản thu. Nếu cả loa trái lẫn loa phải cùng phát nó thì hai tai nghe
    // bị triệt tiêu quanh 1 kHz, nên phần giữa có loa riêng, hai loa bên chỉ phát phần chênh lệch.
    // HRTF trung bình quanh đầu bị ù ở 200 Hz và hụt tiếng cao, bù lại cho đúng màu bản gốc
    const tach = ctx.createChannelSplitter(2);
    noi(cao, loc('peaking', 210, -4, .6), loc('highshelf', 1100, 3), loc('highshelf', 7000, 3), tach);
    const phan = [[.5, -.5], [-.5, .5], [.5, .5]].map(he => {      // trái, phải, giữa
      const n = g(1);
      he.forEach((v, k) => { const t = g(v); tach.connect(t, k); t.connect(n); });
      return n;
    });
    this.loa = phan.map(vao => {
      const r = xoay(vt.x, vt.z);
      const sau = loc('highshelf', 4200);       // vành tai che bớt tiếng cao đến từ phía sau
      sau.gain.automationRate = 'k-rate';
      sau.gain.value = -1;
      r.z.connect(g(-3)).connect(sau.gain);

      const p = ctx.createPanner();
      p.panningModel = 'HRTF';
      p.rolloffFactor = 0;                      // khoảng cách cố định, âm lượng không nhấp nhô
      for (const t of ['positionX', 'positionY', 'positionZ']) { p[t].automationRate = 'k-rate'; p[t].value = 0; }
      r.x.connect(p.positionX);
      vt.y.connect(p.positionY);
      r.z.connect(p.positionZ);

      const lech = ctx.createStereoPanner();    // đẩy thêm chênh lệch trái phải cho rõ hướng
      r.x.connect(g(.75)).connect(lech.pan);

      noi(vao, sau, p, lech, g(MayDuPhong.BU_HRTF), this.uot);
      return r;
    });

    // ---- Phòng vang ----
    this.vang = g(0);
    this.phongVang = ctx.createConvolver();
    this.phongVang.normalize = false;       // taoPhong đã tự chuẩn hóa, ba phòng to bằng nhau
    noi(cao, this.vang, this.phongVang, this.uot);

    // ---- Ngõ ra ----
    this.volume = g(1);
    const chan = ctx.createDynamicsCompressor();  // chặn đỉnh để khỏi vỡ tiếng
    chan.threshold.value = -4; chan.knee.value = 3; chan.ratio.value = 20;
    chan.attack.value = .002; chan.release.value = .12;
    this.ghi = this.tong; noi(this.tong, this.volume, chan, g(.8), ctx.destination);

    // ---- Đầu đo cho phần hình ----
    const do_ = (n, size) => { const a = ctx.createAnalyser(); a.fftSize = size; n.connect(a); return a; };
    this.doVT = { x: do_(vt.x, 32), y: do_(vt.y, 32), z: do_(vt.z, 32), s: do_(nen.s1, 32), c: do_(nen.c1, 32) };
    const tachRa = ctx.createChannelSplitter(2);
    this.tong.connect(tachRa);
    this.doMuc = [0, 1].map(k => { const a = ctx.createAnalyser(); a.fftSize = 1024; tachRa.connect(a, k); return a; });
    this.demNho = new Float32Array(32);
    this.demTo = new Float32Array(1024);

    this.datKieu(this.kieu, true);
    this.datRong(60, true);
    this.datPhong('sankhau', true);
    this.datVang(.3, true);
    this.capNhatTocDo(true);
    for (const n of Object.values(nen)) n.start();
  }

  dat(param, v, ngay, tc = .04) {
    const t = this.ctx.currentTime;
    if (ngay) { param.value = v; return; }
    param.cancelScheduledValues(t);
    param.setTargetAtTime(v, t, tc);
  }

  capNhatTocDo(ngay) {
    const f = this.dung ? 0 : this.chieu / this.giay;
    for (const n of ['s1', 'c1', 's2', 'c2']) this.dat(this.nen[n].frequency, f, ngay, .12);
    this.dat(this.nen.slow.frequency, f / 4, ngay, .12);
  }

  datGiay(s) { this.giay = s; this.capNhatTocDo(); }
  datChieu(c) { this.chieu = c; this.capNhatTocDo(); }

  datKieu(kieu, ngay) {
    this.kieu = kieu;
    for (const t of ['x', 'y', 'z'])
      for (const n in this.heSo[t]) this.dat(this.heSo[t][n].gain, KIEU_BAY[kieu][t][n] || 0, ngay, .25);
    if (!KIEU_BAY[kieu].turn) this.datLechGoc(0, ngay, .25);
  }

  datGoc(o, a, ngay, tc) {
    this.dat(o.xx.gain, Math.cos(a), ngay, tc);
    this.dat(o.zx.gain, -Math.sin(a), ngay, tc);
    this.dat(o.zz.gain, Math.cos(a), ngay, tc);
    this.dat(o.xz.gain, Math.sin(a), ngay, tc);
  }
  datLechGoc(a, ngay, tc) { this.lechGoc = a; this.datGoc(this.xoayDuong, a, ngay, tc); }

  datRong(do_, ngay) {
    this.rong = do_;
    const a = do_ * Math.PI / 360;
    this.datGoc(this.loa[0], -a, ngay);
    this.datGoc(this.loa[1], a, ngay);
  }

  datVang(v, ngay) { this.mucVang = v; this.dat(this.vang.gain, v * MayDuPhong.BU_VANG, ngay); }
  datBass(dB, ngay) { this.dat(this.bass.gain, 10 ** (dB / 20), ngay); }
  datVolume(v, ngay) { this.dat(this.volume.gain, v * v, ngay, .02); }   // bình phương cho hợp tai nghe

  datBat(bat, ngay) {
    this.dat(this.uot.gain, bat ? 1 : 0, ngay);
    this.dat(this.kho.gain, bat ? 0 : 1, ngay);
  }

  datPhong(ten, ngay) {
    this.phong = ten;
    const doi = () => { this.phongVang.buffer = taoPhong(this.ctx, PHONG[ten]); };
    if (ngay) return doi();
    this.dat(this.vang.gain, 0, false, .02);
    clearTimeout(this.henPhong);
    this.henPhong = setTimeout(() => { doi(); this.datVang(this.mucVang); }, 120);
  }

  // Người nghe đặt tiếng ở một chỗ
  datTay(x, z) {
    this.tay = { x, y: 0, z };
    this.cuoi = this.tay;
    for (const t of ['x', 'y', 'z']) {
      this.dat(this.tu[t].gain, 0, false, .03);
      this.dat(this.tayNguon[t].offset, this.tay[t], false, .03);
    }
  }

  // Bay tiếp từ chỗ vừa thả
  thaTay() {
    if (!this.tay) return;
    if (KIEU_BAY[this.kieu].turn) {
      const goc = Math.atan2(this.docMot(this.doVT.s), this.docMot(this.doVT.c));
      this.datLechGoc(Math.atan2(this.tay.x, -this.tay.z) - goc, false, .001);
    }
    this.tay = null;
    for (const t of ['x', 'y', 'z']) {
      this.dat(this.tu[t].gain, 1, false, .15);
      this.dat(this.tayNguon[t].offset, 0, false, .15);
    }
  }

  datDung(d) {
    this.dung = d;
    this.capNhatTocDo();
    if (!d) this.thaTay();
  }

  docMot(a) { a.getFloatTimeDomainData(this.demNho); return this.demNho[31]; }

  datEq() { /* bản dự phòng không chỉnh từng dải */ }
  datTai() { /* chỉ có một kiểu tai */ }
  datLop() { /* bản dự phòng chỉ bay cả bài */ }

  viTri() {
    if (this.tay) return [this.tay];
    if (this.ctx.state === 'running') {
      const p = { x: this.docMot(this.doVT.x), y: this.docMot(this.doVT.y), z: this.docMot(this.doVT.z) };
      if (p.x || p.z) this.cuoi = p;
    }
    return [this.cuoi];
  }

  // Độ lớn tai trái, tai phải, phần giữa, phần nền: 0..1
  muc() {
    if (this.ctx.state !== 'running') return [0, 0, 0, 0];
    const kq = this.doMuc.map(a => {
      a.getFloatTimeDomainData(this.demTo);
      let s = 0;
      for (const v of this.demTo) s += v * v;
      const dB = 10 * Math.log10(s / this.demTo.length + 1e-9);
      return Math.min(1, Math.max(0, (dB + 46) / 38));
    });
    return [...kq, Math.max(...kq), Math.max(...kq)];
  }
}
// Hệ số cân cho bật và tắt 8D nghe to bằng nhau, đo bằng OfflineAudioContext
MayDuPhong.BU_HRTF = 1;
MayDuPhong.BU_VANG = 1;

// Đáp ứng vang tự tạo: vài tiếng dội đầu, rồi đuôi nhiễu tắt dần, càng về sau càng tối
function taoPhong(ctx, { dai, tre, toi }) {
  const sr = ctx.sampleRate, n = Math.ceil((dai + tre) * sr), buf = ctx.createBuffer(2, n, sr);
  let hat = 20250;
  const ngau = () => ((hat = (hat * 1664525 + 1013904223) >>> 0) / 2147483648) - 1;
  for (let k = 0; k < 2; k++) {
    const d = buf.getChannelData(k), dau = Math.floor(tre * sr);
    let y = 0;
    for (let i = dau; i < n; i++) {
      const t = (i - dau) / sr, a = 1 - Math.exp(-2 * Math.PI * toi * Math.exp(-1.6 * t / dai) / sr);
      y += a * (ngau() - y);
      d[i] = y * Math.exp(-6.9 * t / dai) * Math.min(1, t / .004);
    }
    for (let j = 0; j < 7; j++) {
      const t = tre * (.4 + j * .55) + (ngau() + 1) * .004;
      const i = Math.floor(t * sr);
      if (i < n) d[i] += ngau() * .9 / (1 + j * .5);
    }
    const nangLuong = Math.sqrt(d.reduce((s, v) => s + v * v, 0));
    for (let i = 0; i < n; i++) d[i] /= nangLuong;
  }
  return buf;
}
