'use strict';
/*
  Lõi âm thanh 8D, chạy trong AudioWorklet (luồng âm thanh riêng, tab bị ẩn vẫn chạy đều).

  1. Tách bản nhạc thành ba phần theo thời gian thực: phần giữa (thường là giọng hát), phần trái, phần phải.
     Mỗi tần số được so hai kênh: giống nhau thì về giữa, khác nhau thì ở lại hai bên.
     Cộng ba phần lại ra đúng bản gốc, không mất gì.
  2. Bass dưới 130 Hz đứng yên giữa đầu.
  3. Mỗi phần bay quanh đầu qua bộ lọc tai người KU100 (tai-nguoi.js), kèm độ trễ giữa hai tai.
  4. Tiếng dội từ tường, trần, sàn tính theo hình học phòng, đổi theo vị trí của tiếng.
     Đây là thứ làm tai thấy tiếng nằm ngoài đầu.
  Đuôi vang làm bằng ConvolverNode ở am-thanh.js, chặn đỉnh ở bộ xử lý thứ hai cuối file này.

  Hàm này được đổi thành chuỗi rồi nạp vào worklet, nên không dùng biến nào bên ngoài.
*/
function loiAmThanh() {
  const KHOI = 128, HAI_PI = 2 * Math.PI;

  // FFT cơ số 4 (thêm một tầng cơ số 2 nếu cần). Biến đổi tại chỗ.
  // Muốn nghịch đảo thì đổi chỗ re và im khi gọi, rồi chia cho n.
  class FFT {
    constructor(n) {
      this.n = n; this.le = Math.log2(n) % 2 === 1;
      this.cap = [];                                       // các cặp chỉ số phải đổi chỗ
      for (let i = 0, b = Math.log2(n); i < n; i++) { let r = 0; for (let j = 0; j < b; j++) r |= ((i >> j) & 1) << (b - 1 - j); if (r > i) this.cap.push(i, r); }
      this.cap = Uint16Array.from(this.cap);
      this.tang = [];
      for (let m = this.le ? 2 : 1; m < n; m *= 4) {
        const w = new Float64Array(6 * m);
        for (let j = 0; j < m; j++) for (let k = 0; k < 3; k++) { const a = HAI_PI * j * [2, 1, 3][k] / (4 * m); w[6 * j + 2 * k] = Math.cos(a); w[6 * j + 2 * k + 1] = Math.sin(a); }
        this.tang.push(w);
      }
    }
    chay(re, im) {
      const n = this.n, cap = this.cap;
      for (let i = 0; i < cap.length; i += 2) {
        const a = cap[i], b = cap[i + 1]; let t = re[a]; re[a] = re[b]; re[b] = t; t = im[a]; im[a] = im[b]; im[b] = t;
      }
      if (this.le) for (let i = 0; i < n; i += 2) { const a = re[i + 1], b = im[i + 1]; re[i + 1] = re[i] - a; im[i + 1] = im[i] - b; re[i] += a; im[i] += b; }
      for (let q = 0; q < this.tang.length; q++) this.lop4(re, im, n, this.tang[q], this.tang[q].length / 6);
    }
    lop4(re, im, n, w, m) {
      for (let j = 0; j < m; j++) {
        const p = 6 * j, c2 = w[p], s2 = w[p + 1], c1 = w[p + 2], s1 = w[p + 3], c3 = w[p + 4], s3 = w[p + 5];
        for (let a = j; a < n; a += 4 * m) {
          const b = a + m, c = b + m, d = c + m;
          const br = re[b] * c2 + im[b] * s2, bi = im[b] * c2 - re[b] * s2, cr = re[c] * c1 + im[c] * s1, ci = im[c] * c1 - re[c] * s1;
          const dr = re[d] * c3 + im[d] * s3, di = im[d] * c3 - re[d] * s3, ar = re[a], ai = im[a];
          const er = ar + br, ei = ai + bi, fr = ar - br, fi = ai - bi, gr = cr + dr, gi = ci + di, hr = cr - dr, hi = ci - di;
          re[a] = er + gr; im[a] = ei + gi; re[c] = er - gr; im[c] = ei - gi;
          re[b] = fr + hi; im[b] = fi - hr; re[d] = fr - hi; im[d] = fi + hr;
        }
      }
    }
  }

  // ---- Bảng bộ lọc tai ----
  const NF = 256, NB = NF / 2 + 1;
  class BoTai {
    constructor({ so, tre, mau, goc, ngang, co }) {
      this.goc = goc; this.nAz = ngang.so; this.bAz = ngang.buoc;
      this.tre = tre;
      const fft = new FFT(NF), n = goc.so * ngang.so, re = new Float64Array(NF), im = new Float64Array(NF);
      this.re = new Float32Array(n * NB); this.im = new Float32Array(n * NB);
      for (let i = 0; i < n; i++) {
        re.fill(0); im.fill(0);
        for (let j = 0; j < mau; j++) re[j] = so[i * mau + j];
        fft.chay(re, im);
        for (let k = 0; k < NB; k++) { this.re[i * NB + k] = re[k]; this.im[i * NB + k] = im[k]; }
      }
      this.re0 = this.re; this.im0 = this.im; this.vanh = 1; this.dauTo = 1; this.moi = null;
      if (co) this.doi(co, true);
    }
    // Kiểu tai. vanh: vành tai to thì các chỗ lõm trong phổ nằm thấp hơn, nên kéo giãn phổ. dau: đầu to thì tiếng tới hai tai lệch nhau lâu hơn.
    doi({ vanh = 1, dau = 1 }, ngay) {
      this.dauTo = dau;
      if (vanh === this.vanh) return;
      this.vanh = vanh; const m = () => new Float32Array(this.re0.length); this.moi = { i: 0, re: m(), im: m() };
      while (ngay && this.moi) this.lam();
    }
    lam() {                                                // mỗi khối tính 24 hướng thôi, để không hụt tiếng
      const M = this.moi; if (!M) return;
      const { re0, im0, vanh } = this, n = re0.length / NB;
      for (let c = 0; c < 24 && M.i < n; c++, M.i++) for (let k = 0, o = M.i * NB; k < NB; k++) {
        const x = Math.min(NB - 1.001, k * vanh), a = Math.floor(x), f = x - a;
        M.re[o + k] = re0[o + a] + (re0[o + a + 1] - re0[o + a]) * f; M.im[o + k] = k === NB - 1 ? 0 : im0[o + a] + (im0[o + a + 1] - im0[o + a]) * f;
      }
      if (M.i === n) { this.re = M.re; this.im = M.im; this.moi = null; }
    }
    // Nội suy bốn hướng đo gần nhất. ra: {lr, li, rr, ri, tl, tr}
    lay(az, el, ra) {
      const { nAz } = this;
      let e = (el - this.goc.tu) / this.goc.buoc;
      e = Math.min(this.goc.so - 1.001, Math.max(0, e));
      let a = az / this.bAz; a -= Math.floor(a / nAz) * nAz;
      const e0 = Math.floor(e), fe = e - e0, a0 = Math.floor(a) % nAz, fa = a - Math.floor(a), a1 = (a0 + 1) % nAz;
      const w0 = (1 - fe) * (1 - fa), w1 = (1 - fe) * fa, w2 = fe * (1 - fa), w3 = fe * fa;
      const R = this.re, I = this.im, h0 = e0 * nAz, h1 = h0 + nAz;
      const guong = x => (nAz - x) % nAz;
      const doc = (x0, x1, or, oi) => {
        const p0 = (h0 + x0) * NB, p1 = (h0 + x1) * NB, p2 = (h1 + x0) * NB, p3 = (h1 + x1) * NB;
        for (let k = 0; k < NB; k++) {
          or[k] = w0 * R[p0 + k] + w1 * R[p1 + k] + w2 * R[p2 + k] + w3 * R[p3 + k];
          oi[k] = w0 * I[p0 + k] + w1 * I[p1 + k] + w2 * I[p2 + k] + w3 * I[p3 + k];
        }
      };
      doc(a0, a1, ra.lr, ra.li);
      doc(guong(a0), guong(a1), ra.rr, ra.ri);
      const T = this.tre, d = (w0 * T[h0 + a0] + w1 * T[h0 + a1] + w2 * T[h1 + a0] + w3 * T[h1 + a1]) * this.dauTo;
      ra.tl = d / 2; ra.tr = -d / 2;
    }
  }
  const bangLoc = () => ({ lr: new Float32Array(NB), li: new Float32Array(NB), rr: new Float32Array(NB), ri: new Float32Array(NB), tl: 0, tr: 0 });

  // ---- Đọc dây trễ ở vị trí lẻ bằng sinc 16 điểm, giữ trọn tiếng cao ----
  const PHA = 256, SINC = new Float32Array((PHA + 1) * 16);
  for (let p = 0; p <= PHA; p++) {
    let tong = 0;
    for (let j = 0; j < 16; j++) {
      const t = j - 7 - p / PHA, x = Math.PI * t * .96, c = t / 8.5;
      const v = (Math.abs(x) < 1e-9 ? 1 : Math.sin(x) / x) * (Math.abs(c) < 1 ? .42 + .5 * Math.cos(Math.PI * c) + .08 * Math.cos(HAI_PI * c) : 0);
      SINC[p * 16 + j] = v; tong += v;
    }
    for (let j = 0; j < 16; j++) SINC[p * 16 + j] /= tong;
  }

  const VONG = 16384, MAT = VONG - 1, TRE_NEN = 48;       // trễ nền để sinc và hai tai luôn đọc được dữ liệu đã có

  // Một tiếng chính bay quanh đầu, lọc bằng bảng tai thật
  class Tieng {
    constructor() {
      this.cu = bangLoc(); this.moi = bangLoc();
      this.zr = new Float64Array(NF); this.zi = new Float64Array(NF);   // tai trái ở re, tai phải ở im
      this.x = new Float64Array(KHOI + 96);
      this.dau = true;
    }
    huong(tai, az, el, to, lechTai) {
      const t = this.cu; this.cu = this.moi; this.moi = t;
      tai.lay(az, el, t);
      const s = Math.sin(az * Math.PI / 180) * Math.cos(el * Math.PI / 180), gl = to * (1 - lechTai * s), gr = to * (1 + lechTai * s);
      for (let k = 0; k < NB; k++) { t.lr[k] *= gl; t.li[k] *= gl; t.rr[k] *= gr; t.ri[k] *= gr; }
      if (this.dau) {
        this.dau = false;
        for (const k of ['lr', 'li', 'rr', 'ri']) this.cu[k].set(t[k]);
        this.cu.tl = t.tl; this.cu.tr = t.tr;
      }
    }
    // Lấy 128 mẫu mới từ dây trễ cho từng tai
    nap(vong, w) {
      const { zr, zi, x } = this, goc = w - 80;            // chép ra mảng thẳng, đọc nhanh hơn vòng tròn
      for (let i = 0; i < x.length; i++) x[i] = vong[(goc + i) & MAT];
      zr.copyWithin(0, KHOI); zi.copyWithin(0, KHOI);
      this.doc(x, zr, 80 - TRE_NEN - this.cu.tl, 80 - TRE_NEN - this.moi.tl);
      this.doc(x, zi, 80 - TRE_NEN - this.cu.tr, 80 - TRE_NEN - this.moi.tr);
    }
    doc(x, z, p0, p1) {
      const dp = 1 + (p1 - p0) / KHOI;
      for (let n = 0, p = p0; n < KHOI; n++, p += dp) {
        const i = p | 0, f = (p - i) * PHA, q = f | 0, v = f - q, u = 1 - v, a = q * 16, k = i - 7;
        z[KHOI + n] =
          (u * SINC[a] + v * SINC[a + 16]) * x[k] + (u * SINC[a + 1] + v * SINC[a + 17]) * x[k + 1]
          + (u * SINC[a + 2] + v * SINC[a + 18]) * x[k + 2] + (u * SINC[a + 3] + v * SINC[a + 19]) * x[k + 3]
          + (u * SINC[a + 4] + v * SINC[a + 20]) * x[k + 4] + (u * SINC[a + 5] + v * SINC[a + 21]) * x[k + 5]
          + (u * SINC[a + 6] + v * SINC[a + 22]) * x[k + 6] + (u * SINC[a + 7] + v * SINC[a + 23]) * x[k + 7]
          + (u * SINC[a + 8] + v * SINC[a + 24]) * x[k + 8] + (u * SINC[a + 9] + v * SINC[a + 25]) * x[k + 9]
          + (u * SINC[a + 10] + v * SINC[a + 26]) * x[k + 10] + (u * SINC[a + 11] + v * SINC[a + 27]) * x[k + 11]
          + (u * SINC[a + 12] + v * SINC[a + 28]) * x[k + 12] + (u * SINC[a + 13] + v * SINC[a + 29]) * x[k + 13]
          + (u * SINC[a + 14] + v * SINC[a + 30]) * x[k + 14] + (u * SINC[a + 15] + v * SINC[a + 31]) * x[k + 15];
      }
    }
  }

  // Một tiếng dội. Tai không cần nghe kỹ hướng của tiếng dội, nên dùng mô hình đầu tròn (Brown, Duda 1998):
  // trễ giữa hai tai, và tai khuất sau đầu thì mất tiếng cao. Nhẹ hơn bảng tai thật chừng mười lần.
  const K_DAU = sampleRate / (343 / .0875), A1_DAU = (1 - K_DAU) / (1 + K_DAU);
  class TiengDoi {
    constructor() { this.xa = 0; this.to = 0; this.dich = 0; this.nhay = false; this.tai = [0, 1].map(() => ({ t: 0, b0: 1, b1: 0, s: 0, x: 0, y: 0 })); this.dau = true; this.lp = .5; }
    // ngang: -1 là hẳn bên trái, 1 là hẳn bên phải
    nap(vong, w, ra, xa, to, ngang) {
      // Đường dội đổi đột ngột (đổi phòng, kéo tay nhanh): tắt dần, chờ đứng yên, nhảy sang chỗ mới rồi mở dần
      const chay = Math.abs(xa - this.dich) > 6, buoc = to / 8; this.dich = xa;
      if (this.dau) this.xa = xa;
      else {
        if (Math.abs(xa - this.xa) > 24) this.nhay = true;
        if (this.nhay) {
          if (this.to > 1e-6) { to = Math.max(0, this.to - buoc); xa = this.xa; }
          else if (chay) { to = 0; xa = this.xa; }
          else { this.nhay = false; this.xa = xa; for (const T of this.tai) T.t += 1e9; }
        }
        if (to > this.to + buoc) to = this.to + buoc;
      }
      const g0 = this.to, dg = (to - g0) / KHOI, itd = .0875 / 343 * sampleRate * (Math.asin(ngang) + ngang) / 2, lp = this.lp;
      for (let k = 0; k < 2; k++) {
        const T = this.tai[k], d = ra[k], ben = k ? ngang : -ngang;
        const al = 1.05 + .95 * Math.cos(Math.acos(ben) * 1.2), nb0 = (1 + al * K_DAU) / (1 + K_DAU), nb1 = (1 - al * K_DAU) / (1 + K_DAU);
        const t1 = xa - (k ? itd : -itd) + TRE_NEN;
        if (this.dau || T.t > 1e8) { T.t = t1; T.b0 = nb0; T.b1 = nb1; }
        const dt = (t1 - T.t) / KHOI, d0 = (nb0 - T.b0) / KHOI, d1 = (nb1 - T.b1) / KHOI;
        let { t, b0, b1, s, x, y } = T, g = g0;
        for (let n = 0; n < KHOI; n++) {
          t += dt; g += dg; b0 += d0; b1 += d1;
          const p = w + n - t, i = Math.floor(p), f = p - i;
          const A = vong[(i - 1) & MAT], B = vong[i & MAT], C = vong[(i + 1) & MAT], D = vong[(i + 2) & MAT];
          s += lp * (B + .5 * f * (C - A + f * (2 * A - 5 * B + 4 * C - D + f * (3 * (B - C) + D - A))) - s);   // tường hút bớt tiếng cao
          y = b0 * s + b1 * x - A1_DAU * y; x = s;
          d[n] += y * g;
        }
        if (Math.abs(s) + Math.abs(y) < 1e-15) s = x = y = 0;
        T.t = t1; T.b0 = nb0; T.b1 = nb1; T.s = s; T.x = x; T.y = y;
      }
      this.xa = xa; this.to = to; this.dau = false;
    }
  }

  // Cộng phổ nhiều tiếng rồi biến đổi ngược một lần cho cả hai tai
  class GopTai {
    constructor() {
      this.fft = new FFT(NF);
      const m = () => new Float64Array(NF);
      this.tr = m(); this.ti = m();
      this.ar = m(); this.ai = m(); this.br = m(); this.bi = m();
    }
    xoa() { this.ar.fill(0); this.ai.fill(0); this.br.fill(0); this.bi.fill(0); }
    them(t) {
      const { tr, ti, fft } = this;
      tr.set(t.zr); ti.set(t.zi);
      fft.chay(tr, ti);
      if (t.yen) return this.nhan(t.moi, this.ar, this.ai, this.br, this.bi);
      this.nhan(t.cu, this.ar, this.ai);
      this.nhan(t.moi, this.br, this.bi);
    }
    // Phổ hai tai nằm chung trong một phép FFT phức, tách ra, nhân bộ lọc, rồi gộp lại
    nhan(h, or, oi, pr, pi) {
      const { tr, ti } = this;
      for (let k = 0; k < NB; k++) {
        const j = (NF - k) & (NF - 1);
        const lr = .5 * (tr[k] + tr[j]), li = .5 * (ti[k] - ti[j]), rr = .5 * (ti[k] + ti[j]), ri = .5 * (tr[j] - tr[k]);
        const Lr = lr * h.lr[k] - li * h.li[k], Li = lr * h.li[k] + li * h.lr[k];
        const Rr = rr * h.rr[k] - ri * h.ri[k], Ri = rr * h.ri[k] + ri * h.rr[k];
        or[k] += Lr - Ri; oi[k] += Li + Rr;
        if (j !== k) { or[j] += Lr + Ri; oi[j] += Rr - Li; }
        if (!pr) continue;
        pr[k] += Lr - Ri; pi[k] += Li + Rr;
        if (j !== k) { pr[j] += Lr + Ri; pi[j] += Rr - Li; }
      }
    }
    ra(L, R) {
      this.fft.chay(this.ai, this.ar); this.fft.chay(this.bi, this.br);
      for (let n = 0; n < KHOI; n++) {
        const w = (n + 1) / KHOI, i = KHOI + n;
        L[n] = (this.ar[i] + (this.br[i] - this.ar[i]) * w) / NF;
        R[n] = (this.ai[i] + (this.bi[i] - this.ai[i]) * w) / NF;
      }
    }
  }

  // ---- Tách phần giữa khỏi hai bên ----
  const N = 2048, HOP = 512, TRE = N + HOP;               // TRE: từ lúc vào tới lúc ra, chia hết cho 128
  class TachGiua {
    constructor() {
      this.fft = new FFT(N);
      const m = n => new Float64Array(n);
      this.cua = m(N); for (let i = 0; i < N; i++) this.cua[i] = Math.sqrt(.5 - .5 * Math.cos(HAI_PI * i / N));
      this.vaoL = new Float32Array(N); this.vaoR = new Float32Array(N); this.ra = m(N);
      this.re = m(N); this.im = m(N); this.pt = m(N / 2 + 1); this.ph = m(N / 2 + 1); this.a = m(N / 2 + 1);
      this.dem = 0;
    }
    // Nhận 128 mẫu, trả 128 mẫu phần giữa, trễ đúng TRE mẫu so với đầu vào.
    // Mỗi khung chia làm ba chặng, chạy ở ba khối liền nhau để không khối nào bị dồn việc mà hụt tiếng.
    chay(L, R, C) {
      const { vaoL, vaoR, ra } = this, d = this.dem;
      for (let i = 0; i < KHOI; i++) { C[i] = ra[d + i]; vaoL[N - HOP + d + i] = L[i]; vaoR[N - HOP + d + i] = R[i]; }
      if (d === 0) this.phanTich(); else if (d === KHOI) this.chonGiua(); else if (d === 2 * KHOI) this.fft.chay(this.im, this.re);
      this.dem += KHOI;
      if (this.dem < HOP) return;
      this.dem = 0;
      this.chong();
      const { re, im, cua } = this;                        // giữ lại khung vừa đủ, khối sau mới biến đổi
      for (let i = 0; i < N; i++) { re[i] = vaoL[i] * cua[i]; im[i] = vaoR[i] * cua[i]; }
      vaoL.copyWithin(0, HOP); vaoR.copyWithin(0, HOP);
    }
    phanTich() { this.fft.chay(this.re, this.im); }
    chonGiua() {
      const { re, im, pt, ph, a } = this, H = N / 2;
      for (let k = 0; k <= H; k++) {
        const j = (N - k) & (N - 1);
        const lr = .5 * (re[k] + re[j]), li = .5 * (im[k] - im[j]), rr = .5 * (im[k] + im[j]), ri = .5 * (re[j] - re[k]);
        const s = (lr + rr) ** 2 + (li + ri) ** 2, h = (lr - rr) ** 2 + (li - ri) ** 2;
        pt[k] += .45 * (s - pt[k]); ph[k] += .45 * (h - ph[k]);
      }
      // hiệu càng nhỏ so với tổng thì tần số đó càng nằm giữa
      for (let k = 0; k <= H; k++) {
        const x = Math.max(0, k - 1), y = Math.min(H, k + 1);
        const v = 1 - Math.sqrt((ph[x] + 2 * ph[k] + ph[y]) / (pt[x] + 2 * pt[k] + pt[y] + 1e-12));
        a[k] = v > 0 ? .5 * v : 0;
      }
      for (let k = 0; k <= H; k++) {
        const j = (N - k) & (N - 1);
        const cr = a[k] * .5 * (re[k] + re[j] + im[k] + im[j]), ci = a[k] * .5 * (im[k] - im[j] + re[j] - re[k]);
        re[k] = cr; im[k] = ci;
        if (j !== k) { re[j] = cr; im[j] = -ci; }
      }
    }
    chong() {
      const { ra, re, cua } = this;
      ra.copyWithin(0, HOP); ra.fill(0, N - HOP);
      for (let i = 0; i < N; i++) ra[i] += re[i] * cua[i] / (2 * N);
    }
  }

  class DayTre {
    constructor(n) { this.b = new Float32Array(n); this.i = 0; }
    chay(vao, ra) {                                        // n chia hết cho 128
      const { b, i } = this;                               // vao và ra được phép là cùng một mảng
      for (let n = 0; n < KHOI; n++) { const v = vao[n]; ra[n] = b[i + n]; b[i + n] = v; }
      this.i = (i + KHOI) % b.length;
    }
  }

  class Biquad {
    constructor(kieu, f) {
      const w = HAI_PI * f / sampleRate, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al;
      this.b0 = (kieu === 'thap' ? 1 - c : 1 + c) / 2 / a0; this.b1 = (kieu === 'thap' ? 1 - c : -1 - c) / a0;
      this.b2 = this.b0; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0; this.x = 0; this.y = 0;
    }
    chay(d) {
      let { x, y } = this; const { b0, b1, b2, a1, a2 } = this;
      for (let i = 0; i < KHOI; i++) { const v = d[i], o = b0 * v + x; x = b1 * v - a1 * o + y; y = b2 * v - a2 * o; d[i] = o; }
      this.x = Math.abs(x) < 1e-20 ? 0 : x; this.y = Math.abs(y) < 1e-20 ? 0 : y;
    }
  }

  // Chỉnh âm năm dải: hai đầu là kệ, ba dải giữa là đỉnh
  const DAI = [['ke', 90], ['dinh', 250], ['dinh', 1000], ['dinh', 3800], ['kecao', 10000]];
  class Dai extends Biquad {
    constructor([kieu, f]) { super('thap', f); this.kieu = kieu; this.w = HAI_PI * f / sampleRate; this.dat(0); }
    dat(dB) {
      const A = 10 ** (dB / 40), c = Math.cos(this.w), s = Math.sin(this.w); let b0, b1, b2, a0, a1, a2;
      if (this.kieu === 'dinh') { const al = s / 1.8; b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
      else {
        const d = this.kieu === 'ke' ? 1 : -1, r = Math.sqrt(2 * A) * s, p = A + 1, m = (A - 1) * d;
        b0 = A * (p - m * c + r); b1 = 2 * A * d * ((A - 1) - p * c * d); b2 = A * (p - m * c - r); a0 = p + m * c + r; a1 = -2 * d * ((A - 1) + p * c * d); a2 = p + m * c - r;
      }
      this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    }
  }
  class ChinhAm {
    constructor(eq) { this.o = [0, 1].map(() => DAI.map(d => new Dai(d))); this.nay = DAI.map(() => 0); this.dich = this.nay; this.g = 1; this.chay_ = false; this.dat(eq, true); }
    dat(eq, ngay) { this.dich = eq || DAI.map(() => 0); if (ngay) { this.nay = [...this.dich]; this.tinh(); this.g = this.gMoi; } this.chay_ ||= this.dich.some(v => v); }
    tinh() { this.nay.forEach((v, i) => { this.o[0][i].dat(v); this.o[1][i].dat(v); }); this.gMoi = 10 ** (-.5 * Math.max(0, ...this.nay) / 20); }   // tăng dải nào thì hạ bớt cả bài cho khỏi đụng trần
    chay(L, R) {
      if (!this.chay_) return;
      let xa = 0; this.nay.forEach((v, i) => { const d = this.dich[i] - v; if (Math.abs(d) > .01) { this.nay[i] += d * .08; xa = 1; } else this.nay[i] = this.dich[i]; });
      if (xa) this.tinh(); else if (this.vuaXa) this.tinh();
      this.vuaXa = xa;
      [L, R].forEach((d, k) => { for (let n = 0; n < KHOI; n++) d[n] *= this.g + (this.gMoi - this.g) * (n + 1) / KHOI; for (const o of this.o[k]) o.chay(d); });
      this.g = this.gMoi; if (!xa && !this.nay.some(v => v)) this.chay_ = false;
    }
  }

  // Tiếng dội bậc một: soi gương vị trí của tiếng qua bốn bức tường, trần và sàn
  const TUONG = [[0, 0], [0, 1], [2, 0], [2, 1], [1, 1], [1, 0]];     // [trục, tường phía âm hay phía dương]
  const DO = 180 / Math.PI;

  class May extends AudioWorkletProcessor {
    constructor(o) {
      super();
      const t = o.processorOptions;
      this.tai = new BoTai(t.tai);
      this.duong = t.duong;                                // các kiểu bay
      this.bo = t.bo;                                      // hệ số cân độ to
      this.batDau(t);
      this.nhip = t.dungSan ? 6 : 12; this.nhe = !!t.nhe;   // báo vị trí mỗi 6 khối (dung-san.js cần đúng vậy) hay 12 khối, tức 31 lần mỗi giây
      if (!t.dungSan) { this.chayNong(); this.batDau(t); }
      this.port.onmessage = e => this.nhan(e.data);
    }

    // Vài giây đầu trình duyệt còn đang dịch mã nên chạy chậm, dễ hụt tiếng đúng lúc bài vừa vào.
    // Vì vậy chạy trước một đoạn nhiễu lúc chưa ai nghe, rồi đặt lại mọi thứ như mới.
    chayNong() {
      const m = () => [new Float32Array(KHOI), new Float32Array(KHOI)], vao = m(), ra = [m(), m()];
      this.im = true;
      for (let i = 0; i < 700; i++) {
        for (let n = 0; n < KHOI; n++) { vao[0][n] = Math.random() * .2 - .1; vao[1][n] = Math.random() * .2 - .1; }
        this.process([i % 50 ? vao : []], ra);
      }
      this.im = false;
    }

    batDau(t) {
      this.tach = new TachGiua(); this.gop = new GopTai();
      this.ba = [new Tieng(), new Tieng(), new Tieng()];      // giữa, trái, phải
      this.doiG = TUONG.map(() => new TiengDoi()); this.doiN = TUONG.slice(0, 4).map(() => new TiengDoi());
      this.q = [0, 0, 0]; this.hai = null;
      this.vong = Array.from({ length: 4 }, () => new Float32Array(VONG));   // giữa, trái, phải, trái + phải
      this.w = VONG;
      this.loc = ['thap', 'cao'].map(k => [0, 1].map(() => [new Biquad(k, 130), new Biquad(k, 130)]));
      this.treBass = [0, 1].map(() => new DayTre(TRE)); this.treL = [0, 1].map(() => new DayTre(TRE)); this.treKho = [0, 1].map(() => new DayTre(TRE));
      this.treNen = Array.from({ length: 4 }, () => new Float32Array(KHOI + TRE_NEN));
      const m = () => new Float32Array(KHOI);
      Object.assign(this, { bL: m(), bR: m(), hL: m(), hR: m(), dL: m(), dR: m(), C: m(), oL: m(), oR: m(), kL: m(), kR: m() });

      this.pha = t.pha || 0; this.tocDo = 0; this.kieu = 'tron'; this.kieuCu = 'tron'; this.doiKieu = 1;
      this.coTay = !!t.tay; this.wTay = this.coTay ? 1 : 0; this.tay = t.tay || { x: 0, y: 0, z: -1 }; this.lechGoc = t.lechGoc || 0;
      this.cd = { giay: 10, chieu: 1, dung: false, rong: 60, vang: .3, bass: 1, bat: true, lop: 'cung', phong: null, giong: 1, phach: 0, bung: false, cao: null, ...t.cd };
      this.kieu = this.kieuCu = t.cd.kieu || 'tron';
      this.tocDo = this.cd.dung ? 0 : this.cd.chieu / this.cd.giay;
      this.tai.doi(t.cd.tai || {}, true); this.eq = new ChinhAm(t.cd.eq); this.buPha = 0;
      this.mBat = this.cd.bat ? 1 : 0; this.mBass = this.cd.bass; this.mVang = this.cd.vang; this.mRong = this.cd.rong; this.mGui = this.cd.phong.gui; this.mGiong = this.cd.giong;
      this.pG = null; this.pN = null; this.dem = 0; this.do = [0, 0, 0, 0]; this.mPhach = this.mBung = 0; this.luc = t.luc || 0; this.w0 = this.w; this.dau = this.mDau = 0;
    }

    nhan(m) {
      if (m.kieu && m.kieu !== this.kieu) {
        this.kieuCu = this.kieu; this.kieu = m.kieu; this.doiKieu = 0;
      }
      if (m.tay) { this.tay = m.tay; this.coTay = true; }
      if (m.tha && this.coTay) {
        // bay tiếp từ chỗ vừa thả, và bỏ qua đoạn chuyển vì đã đứng đúng chỗ
        if (this.duong[this.kieu].turn) { this.lechGoc = Math.atan2(this.tay.x, -this.tay.z) - this.goc; this.doiKieu = 1; }
        this.coTay = false;
      }
      if (m.dau !== undefined) this.dau = Math.max(-1.6, Math.min(1.6, +m.dau || 0));      // đầu người nghe đang quay bao nhiêu, dương là sang phải (theo-dau.js)
      if (m.nhe !== undefined) this.nhe = m.nhe;
      if (m.pha !== undefined) { this.pha = m.pha; this.lechGoc = m.lech; this.buPha = 0; }
      if (m.theo !== undefined) { const d = m.theo - this.pha; this.buPha = d - Math.round(d); }   // bay theo nhịp: lướt dần tới đúng góc
      if (m.duong) Object.assign(this.duong, m.duong);       // đường bay người dùng tự vẽ
      if (m.tai) this.tai.doi(m.tai);
      if (m.eq) this.eq.dat(m.eq);
      for (const k in m) if (k in this.cd) this.cd[k] = m[k];
    }

    diem(kieu, goc) {
      const D = this.duong[kieu];
      if (D.bang) {                                          // đường tự vẽ: các điểm cách đều, nối vòng
        const { x, z } = D.bang, n = x.length, u = goc / HAI_PI, i = (u - Math.floor(u)) * n, a = Math.floor(i) % n, b = (a + 1) % n, f = i - Math.floor(i);
        return { x: x[a] + (x[b] - x[a]) * f, y: 0, z: z[a] + (z[b] - z[a]) * f };
      }
      const b = { s1: Math.sin(goc), c1: Math.cos(goc), s2: Math.sin(2 * goc), c2: Math.cos(2 * goc), slow: Math.sin(goc / 4), k: 1 };
      const t = o => { let s = 0; for (const n in o) s += o[n] * b[n]; return s; };
      const x = t(D.x), z = t(D.z), y = t(D.y);
      if (!D.turn) return { x, y, z };
      const c = Math.cos(this.lechGoc), s = Math.sin(this.lechGoc);
      return { x: x * c - z * s, y, z: z * c + x * s };
    }

    chuyenDong() {
      const cd = this.cd, dt = KHOI / sampleRate, muot = tau => 1 - Math.exp(-dt / tau);
      this.tocDo += ((cd.dung ? 0 : cd.chieu / cd.giay) - this.tocDo) * muot(.12);
      this.pha += this.tocDo * dt;
      if (this.buPha) { const b = Math.abs(this.buPha) < 1e-5 ? this.buPha : this.buPha * muot(.4); this.pha += b; this.buPha -= b; }
      if (Math.abs(this.pha) > 4000) this.pha %= 4;
      // phach: một vòng bay có mấy phách. Tiếng lướt nhanh ngay lúc phách gõ rồi chậm lại chờ phách sau.
      if (cd.phach) this.soPhach = cd.phach; this.mPhach += ((cd.phach ? .75 : 0) - this.mPhach) * muot(.5);
      const goc = this.goc = this.pha * HAI_PI + (this.mPhach > 1e-3 ? this.mPhach / this.soPhach * Math.sin(this.pha * HAI_PI * this.soPhach) : 0);
      // Cao trào: bung ra xa hơn, vòng lên cao, hai bên nhạc nền tách rộng và vang hơn. Dựng ra file thì đọc sẵn từ cao.
      const t0 = this.luc + (this.w - this.w0) / sampleRate, bung = cd.cao ? cd.cao.some(([a, b]) => t0 >= a - .5 && t0 < b - .2) : cd.bung; this.mBung += ((bung ? 1 : 0) - this.mBung) * muot(bung ? .7 : 1.4);
      let p = this.diem(this.kieu, goc);
      if (this.doiKieu < 1) {
        this.doiKieu = Math.min(1, this.doiKieu + dt / .7);
        const w = .5 - .5 * Math.cos(Math.PI * this.doiKieu), q = this.diem(this.kieuCu, goc);
        p = { x: q.x + (p.x - q.x) * w, y: q.y + (p.y - q.y) * w, z: q.z + (p.z - q.z) * w };
      }
      if (this.mBung > 1e-3) { const k = 1 + .22 * this.mBung; p = { x: p.x * k, y: p.y * k + .55 * this.mBung * Math.sin(goc / 2) ** 2, z: p.z * k }; }
      this.wTay += ((this.coTay ? 1 : 0) - this.wTay) * muot(this.coTay ? .03 : .12);
      const w = this.wTay, t = this.tay;
      if (w > 1e-4) p = { x: p.x + (t.x - p.x) * w, y: p.y + (t.y - p.y) * w, z: p.z + (t.z - p.z) * w };

      const truoc = { x: 0, y: 0, z: -1 };
      const g = cd.lop === 'nhac' ? truoc : p, n = cd.lop === 'hat' ? truoc : cd.lop === 'nguoc' ? { x: -p.x, y: p.y, z: p.z } : p;
      const theo = (cu, d) => { if (!cu) return { ...d }; const k = muot(.012); cu.x += (d.x - cu.x) * k; cu.y += (d.y - cu.y) * k; cu.z += (d.z - cu.z) * k; return cu; };
      this.pG = theo(this.pG, g); this.pN = theo(this.pN, n);
      this.mDau += (this.dau - this.mDau) * muot(.045);
      const m = muot(.05);
      this.mRong += (Math.min(200, (cd.lop === 'hat' ? Math.max(100, cd.rong) : cd.rong) + 55 * this.mBung) - this.mRong) * m;
      this.mVang += (cd.vang * (1 + .4 * this.mBung) - this.mVang) * m; this.mGui += (cd.phong.gui - this.mGui) * m;
    }

    datHuong() {
      const { tai, pG, pN, ba, bo } = this, nua = this.mRong / 2, dau = this.mDau * DO;
      const az = p => Math.atan2(p.x, -p.z) * DO - dau, el = p => Math.atan2(p.y, Math.hypot(p.x, p.z)) * DO;
      const aN = az(pN), eN = el(pN);
      ba[0].huong(tai, az(pG), el(pG), bo.thang, bo.lechTai);
      ba[1].huong(tai, aN - nua, eN, bo.thang, bo.lechTai);
      ba[2].huong(tai, aN + nua, eN, bo.thang, bo.lechTai);
    }

    // Tiếng dội bậc một của một vị trí, cộng thẳng vào hai tai
    doi(ds, p, vong) {
      const P = this.cd.phong, to = this.bo.doi * Math.sqrt(this.mVang) * P.phan * P.cach, q = this.q, r = P.cach / (Math.hypot(p.x, p.y, p.z) || 1), cD = Math.cos(this.mDau), sD = Math.sin(this.mDau);
      const n = this.nhe ? 2 : ds.length;                   // máy yếu: chỉ giữ hai tiếng dội bên trái, bên phải
      for (let i = 0; i < ds.length; i++) {
        if (i >= n && !ds[i].to) { ds[i].dau = true; continue; }
        const c = TUONG[i][0], v = TUONG[i][1];
        q[0] = p.x * r; q[1] = p.y * r; q[2] = p.z * r;
        q[c] = 2 * (c === 0 ? P.x : c === 1 ? P.y : P.z)[v] - q[c];
        const d = Math.hypot(q[0], q[1], q[2]);
        ds[i].lp = P.hut;
        ds[i].nap(vong, this.w, this.hai, (d - P.cach) / 343 * sampleRate, i < n ? to / d : 0, (q[0] * cD + q[2] * sD) / d);
      }
    }

    process(vao, ra) {
      const I = vao[0], O = ra[0], V = ra[1], v0 = I[0], v1 = I[1] || I[0];
      const { bL, bR, hL, hR, dL, dR, C, oL, oR, kL, kR, vong } = this;
      if (v0) { hL.set(v0); hR.set(v1); } else { hL.fill(0); hR.fill(0); }
      this.tai.lam(); this.eq.chay(hL, hR);
      bL.set(hL); bR.set(hR);
      this.treKho[0].chay(hL, kL); this.treKho[1].chay(hR, kR);
      for (const [d, f] of [[bL, this.loc[0][0]], [bR, this.loc[0][1]], [hL, this.loc[1][0]], [hR, this.loc[1][1]]]) for (const q of f) q.chay(d);

      this.tach.chay(hL, hR, C);
      this.treL[0].chay(hL, dL); this.treL[1].chay(hR, dR);
      this.treBass[0].chay(bL, bL); this.treBass[1].chay(bR, bR);

      const w = this.w, wm = w & MAT;
      let mG = 0, mN = 0;
      const h0 = this.mGiong, h1 = this.mGiong = Math.abs(this.cd.giong - h0) < 1e-4 ? this.cd.giong : h0 + (this.cd.giong - h0) * .06;   // giọng hát còn lại bao nhiêu (tap-hat.js)
      if (h0 < 1 || h1 < 1) {                                // bản gốc phải đi qua cùng bộ chia bass thì mới trừ khớp phần giọng
        const u = Math.min(1, (1 - h1) * 8);
        for (let n = 0; n < KHOI; n++) { kL[n] += (bL[n] + dL[n] - kL[n]) * u; kR[n] += (bR[n] + dR[n] - kR[n]) * u; }
      }
      for (let n = 0; n < KHOI; n++) {
        const c0 = C[n], l = dL[n] - c0, r = dR[n] - c0, c = c0 * (h0 + (h1 - h0) * (n + 1) / KHOI), bot = c0 - c;
        kL[n] -= bot; kR[n] -= bot; dL[n] -= bot; dR[n] -= bot;                     // bớt cả ở bản gốc và phần gửi đi vang
        vong[0][wm + n] = c; vong[1][wm + n] = l; vong[2][wm + n] = r; vong[3][wm + n] = .7 * (l + r);
        mG += c * c; mN += l * l + r * r;
      }
      this.chuyenDong();
      this.datHuong();

      const g = this.gop; g.xoa();
      for (let i = 0; i < 3; i++) { this.ba[i].nap(vong[i], w); g.them(this.ba[i]); }
      g.ra(oL, oR);
      this.hai ??= [oL, oR];
      if (this.mVang > 1e-4) { this.doi(this.doiG, this.pG, vong[0]); this.doi(this.doiN, this.pN, vong[3]); }
      this.w += KHOI;

      // bass, bản gốc và phần gửi đi vang phải chờ thêm TRE_NEN mẫu cho khớp với tiếng đã qua tai
      const T = this.treNen, cho = (d, i) => { const b = T[i]; b.copyWithin(0, KHOI); b.set(d, TRE_NEN); d.set(b.subarray(0, KHOI)); };
      cho(bL, 0); cho(bR, 1); cho(kL, 2); cho(kR, 3);

      const L = O[0], R = O[1], B = this.bo, m = 1 - Math.exp(-KHOI / sampleRate / .03);
      const b0 = this.mBat, x0 = this.mBass, b1 = b0 + ((this.cd.bat ? 1 : 0) - b0) * m, x1 = x0 + (this.cd.bass - x0) * m;
      this.mBat = b1; this.mBass = x1;
      const gui = this.mVang * this.mGui * B.vang;
      let mL = 0, mR = 0;
      for (let n = 0; n < KHOI; n++) {
        const u = (n + 1) / KHOI, bat = b0 + (b1 - b0) * u, bs = (x0 + (x1 - x0) * u) * B.bass;
        const l = kL[n] + (oL[n] + bL[n] * bs - kL[n]) * bat, r = kR[n] + (oR[n] + bR[n] * bs - kR[n]) * bat;
        L[n] = l; R[n] = r; mL += l * l; mR += r * r;
        V[0][n] = dL[n] * gui * bat; V[1][n] = dR[n] * gui * bat;
      }

      const D = this.do; D[0] += mL; D[1] += mR; D[2] += mG; D[3] += mN;
      if (++this.dem >= this.nhip) {
        const k = 1 / (this.dem * KHOI);
        if (!this.im) this.port.postMessage({ g: [this.pG.x, this.pG.y, this.pG.z], n: [this.pN.x, this.pN.y, this.pN.z], m: D.map(x => x * k), pha: this.pha, lech: this.lechGoc });
        D.fill(0); this.dem = 0;
      }
      return true;
    }
  }
  registerProcessor('quanh-tai', May);

  // ---- Chặn đỉnh nhìn trước 3 ms: hạ âm lượng trước khi đỉnh tới nên không vỡ tiếng ----
  class Chan extends AudioWorkletProcessor {
    constructor() {
      super();
      const n = this.n = 144;
      this.x = [new Float32Array(n), new Float32Array(n)]; this.can = new Float32Array(n).fill(1); this.tb = new Float32Array(n).fill(1);
      this.i = 0; this.tong = n; this.g = 1; this.nho = 1; this.nhoI = 0;
    }
    process(vao, ra) {
      const [a, b] = vao[0], [L, R] = ra[0], { n, x, can, tb } = this, TRAN = .891, nha = 1 - Math.exp(-1 / (.09 * sampleRate));
      for (let t = 0; t < KHOI; t++) {
        const l = a ? a[t] : 0, r = a ? (b || a)[t] : 0, d = Math.max(Math.abs(l), Math.abs(r)), i = this.i;
        const c = d > TRAN ? TRAN / d : 1;
        can[i] = c;
        // số nhỏ nhất trong cửa sổ, chỉ quét lại khi số nhỏ nhất cũ vừa trôi ra
        if (c <= this.nho) { this.nho = c; this.nhoI = i; }
        else if (this.nhoI === i) { let m = 2; for (let j = 0; j < n; j++) if (can[j] < m) { m = can[j]; this.nhoI = j; } this.nho = m; }
        this.g = this.nho < this.g ? this.nho : this.g + (this.nho - this.g) * nha;
        this.tong += this.g - tb[i]; tb[i] = this.g;
        const k = this.tong / n;
        x[0][i] = l; x[1][i] = r;
        const j = this.i = i + 1 === n ? 0 : i + 1;
        L[t] = x[0][j] * k; R[t] = x[1][j] * k;
      }
      let s = 0; for (let j = 0; j < n; j++) s += tb[j]; this.tong = s;   // tính lại để sai số không tích lũy
      return true;
    }
  }
  registerProcessor('quanh-tai-chan', Chan);

  // ---- Vài tiếng đứng tự do quanh đầu: tiếng nền, con muỗi ----
  // Mỗi đầu vào là một tiếng, vị trí tính bằng mét. Đầu vào hai kênh thì hai kênh đứng cách nhau rong độ, nghe rộng ra.
  class Cham extends AudioWorkletProcessor {
    constructor(o) {
      super();
      const t = o.processorOptions, m = () => new Float32Array(KHOI);
      this.tai = new BoTai(t.tai); this.bo = t.bo; this.phong = t.phong; this.gop = new GopTai();
      this.hai = [m(), m()]; this.q = [0, 0, 0]; this.w = VONG; this.dem = 0;
      this.ng = Array.from({ length: t.so }, () => ({
        vong: [0, 1, 2].map(() => new Float32Array(VONG)), ba: [new Tieng(), new Tieng()], doi: TUONG.slice(0, 4).map(() => new TiengDoi()),
        p: { x: 0, y: 0, z: -1 }, d: { x: 0, y: 0, z: -1 }, to: 1, dTo: 1, rong: 0, rongCu: 0, yen: 0, im: 1e9, m: 0 }));
      // dựng ra file thì tin nhắn không tới kịp, nên chỗ đứng ban đầu được đưa vào ngay lúc tạo
      (t.dau || []).forEach((e, i) => { const n = this.ng[i]; n.p = { ...e.p }; n.d = { ...e.p }; n.to = n.dTo = e.to; n.rong = n.rongCu = e.rong; });
      this.mL = this.mR = 0;
      this.port.onmessage = ({ data: e }) => {
        if (e.tai) return this.tai.doi(e.tai);
        const n = this.ng[e.i];
        if (e.p) n.d = e.p; if (e.to !== undefined) n.dTo = e.to; if (e.rong !== undefined) n.rong = e.rong;
        if (e.nhay || n.im > 64) { n.p = { ...n.d }; n.to = n.dTo; }                 // đang im thì sang chỗ mới luôn, khỏi trượt
      };
    }
    process(vao, ra) {
      const { gop, hai, tai, bo, q, phong: P } = this, w = this.w, wm = w & MAT, k = 1 - Math.exp(-KHOI / sampleRate / .03), chay = [];
      gop.xoa(); tai.lam();
      for (let i = 0; i < this.ng.length; i++) {
        const n = this.ng[i], I = vao[i] || [], a = I[0], b = I[1] || a, [A, B, G] = n.vong;
        if (a) { if (n.im > 64) for (const v of n.vong) v.fill(0); n.im = 0; } else if (++n.im > 64) { n.m = 0; continue; }
        chay.push(n);
        for (let t = 0; t < KHOI; t++) {
          const x = a ? a[t] : 0, y = a ? b[t] : 0; A[wm + t] = x; B[wm + t] = y; G[wm + t] = n.rong ? .7 * (x + y) : x; n.m += x * x;
        }
        const p = n.p, e = n.d, xa = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) + Math.abs(e.z - p.z) + Math.abs(n.dTo - n.to) + Math.abs(n.rong - n.rongCu);
        n.yen = xa === 0 ? n.yen + 1 : 0; n.rongCu = n.rong;
        if (xa < 1e-3) { p.x = e.x; p.y = e.y; p.z = e.z; n.to = n.dTo; }
        else { p.x += (e.x - p.x) * k; p.y += (e.y - p.y) * k; p.z += (e.z - p.z) * k; n.to += (n.dTo - n.to) * k; }
        const d = n.xa = Math.max(.25, Math.hypot(p.x, p.y, p.z)), az = Math.atan2(p.x, -p.z) * DO, el = Math.atan2(p.y, Math.hypot(p.x, p.z)) * DO;
        for (let j = 0; j < (n.rong ? 2 : 1); j++) {
          const T = n.ba[j];
          if (!(T.yen = n.yen > 2)) T.huong(tai, az + (j - .5) * n.rong, el, bo.thang * n.to / d, bo.lechTai);
          T.nap(n.vong[j], w); gop.them(T);
        }
      }
      if (chay.length) gop.ra(hai[0], hai[1]); else { hai[0].fill(0); hai[1].fill(0); }
      for (const n of chay) for (let i = 0; i < 4; i++) {
        const [c, v] = TUONG[i]; q[0] = n.p.x; q[1] = n.p.y; q[2] = n.p.z;
        q[c] = 2 * (c === 0 ? P.x : P.z)[v] - q[c];
        const d = Math.hypot(q[0], q[1], q[2]);
        n.doi[i].lp = P.hut; n.doi[i].nap(n.vong[2], w, hai, (d - n.xa) / 343 * sampleRate, n.to * P.phan * .8 / d, q[0] / d);
      }
      this.w += KHOI;
      const [L, R] = ra[0];
      for (let t = 0; t < KHOI; t++) { L[t] = hai[0][t]; R[t] = hai[1][t]; this.mL += L[t] * L[t]; this.mR += R[t] * R[t]; }
      if (++this.dem === 6) {
        const c = 1 / (6 * KHOI);
        this.port.postMessage([this.mL * c, this.mR * c, ...this.ng.map(n => n.m * c)]);
        this.mL = this.mR = this.dem = 0; for (const n of this.ng) n.m = 0;
      }
      return true;
    }
  }
  registerProcessor('quanh-tai-cham', Cham);

  // ---- Nâng, hạ tông mà không đổi tốc độ ----
  // Kéo dài bản nhạc p lần rồi đọc nhanh lại p lần. Kéo dài bằng cách ghép khung 4096 mẫu, xoay pha từng khung cho khớp khung trước.
  // Mọi tần số quanh một đỉnh phổ xoay cùng một góc, và hai tai xoay như nhau, nên tiếng không bị nhòe và chỗ đứng của từng nhạc cụ giữ nguyên.
  const NT = 4096, HT = 1024, VT = 32768, TRE_TONG = 5888;
  const cuaT = new Float64Array(NT); for (let i = 0; i < NT; i++) cuaT[i] = .5 - .5 * Math.cos(HAI_PI * i / NT);
  class Keo {
    constructor(vao, w, p) {
      const m = () => new Float64Array(NT), b = w - TRE_TONG, lui = Math.ceil(3072 / p) + HT;
      this.vao = vao; this.p = p; this.fft = new FFT(NT);
      this.a = b - lui; this.s = 0; this.r = lui * p;        // a: chỗ đọc trong bài, s: chỗ ghi trong bản kéo dài, r: chỗ đang phát của bản kéo dài
      this.xr = m(); this.xi = m(); this.ur = m(); this.ui = m(); this.yr = m(); this.yi = m(); this.tr = m(); this.ti = m();
      this.po = new Float64Array(NT / 2 + 1); this.ra = [new Float32Array(16384), new Float32Array(16384)]; this.dau = true;
    }
    nap(a, re, im) {
      const [L, R] = this.vao; a = Math.round(a);
      for (let i = 0; i < NT; i++) { const j = (a + i) & (VT - 1), c = cuaT[i]; re[i] = L[j] * c; im[i] = R[j] * c; }
      this.fft.chay(re, im);
    }
    khung() {
      const { xr, xi, ur, ui, yr, yi, tr, ti, po, ra } = this, H = NT / 2, M = NT - 1, cao = Math.min(H, Math.floor(H / this.p) - 8);
      this.nap(this.a, xr, xi); this.nap(Math.round(this.a) - HT, ur, ui);
      const luy = (re, im, k) => { const j = (NT - k) & M; return re[k] * re[k] + im[k] * im[k] + re[j] * re[j] + im[j] * im[j]; };
      for (let k = 0; k <= H; k++) po[k] = luy(xr, xi, k);
      const xoay = (tu, den, dinh) => {
        let c = 1, s = 0;
        if (!this.dau && dinh >= 0 && po[dinh] < 6 * luy(ur, ui, dinh)) {            // tiếng vừa gõ vào thì giữ nguyên pha cho sắc
          const k = dinh, j = (NT - k) & M;
          const x = yr[k] * ur[k] + yi[k] * ui[k] + yr[j] * ur[j] + yi[j] * ui[j], y = yi[k] * ur[k] - yr[k] * ui[k] - yi[j] * ur[j] + yr[j] * ui[j], l = Math.hypot(x, y);
          if (l > 1e-12) { c = x / l; s = y / l; }
        }
        for (let k = tu; k < den; k++) {
          const j = (NT - k) & M;
          tr[k] = xr[k] * c - xi[k] * s; ti[k] = xr[k] * s + xi[k] * c;
          if (j !== k) { tr[j] = xr[j] * c + xi[j] * s; ti[j] = xi[j] * c - xr[j] * s; }
        }
      };
      let dinh = -1, tu = 0;
      for (let k = 2; k <= H - 2; k++) {
        const v = po[k]; if (!(v > po[k - 1] && v >= po[k + 1] && v > po[k - 2] && v >= po[k + 2])) continue;
        let d = tu;                                          // ranh giới hai vùng là chỗ trũng nhất giữa hai đỉnh
        if (dinh >= 0) { d = dinh; for (let i = dinh + 1; i < k; i++) if (po[i] < po[d]) d = i; xoay(tu, d, dinh); tu = d; }
        dinh = k;
      }
      xoay(tu, H + 1, dinh);
      for (let k = cao; k <= H; k++) { const j = (NT - k) & M; tr[k] = ti[k] = tr[j] = ti[j] = 0; }   // nâng tông thì bỏ phần sẽ vượt quá tiếng cao nhất
      yr.set(tr); yi.set(ti); this.dau = false;
      this.fft.chay(ti, tr);
      for (let i = 0; i < NT; i++) {
        const j = (this.s + i) & 16383, c = cuaT[i] / (1.5 * NT);
        if (i >= NT - HT) ra[0][j] = ra[1][j] = 0;
        ra[0][j] += tr[i] * c; ra[1][j] += ti[i] * c;
      }
      this.a += HT / this.p; this.s += HT;
    }
    lay(L, R) {
      while (this.r + KHOI * this.p + 10 >= this.s) this.khung();
      const [A, B] = this.ra;
      for (let n = 0; n < KHOI; n++, this.r += this.p) {
        const i = Math.floor(this.r), f = (this.r - i) * PHA, q = f | 0, v = f - q, u = 1 - v, o = q * 16; let l = 0, r = 0;
        for (let j = 0; j < 16; j++) { const c = u * SINC[o + j] + v * SINC[o + 16 + j], k = (i - 7 + j) & 16383; l += c * A[k]; r += c * B[k]; }
        L[n] = l; R[n] = r;
      }
    }
  }
  class Tong extends AudioWorkletProcessor {
    constructor() {
      super();
      this.vao = [new Float32Array(VT), new Float32Array(VT)]; this.w = VT; this.keo = this.cu = null; this.doi = 8;
      this.tam = [new Float32Array(KHOI), new Float32Array(KHOI)];
      this.port.onmessage = e => { this.moi = e.data; };
    }
    lay(k, L, R) {
      if (k) return k.lay(L, R);
      const [A, B] = this.vao, o = this.w - TRE_TONG - KHOI;  // tông gốc: chỉ trễ cho bằng lúc đổi tông
      for (let n = 0; n < KHOI; n++) { L[n] = A[(o + n) & (VT - 1)]; R[n] = B[(o + n) & (VT - 1)]; }
    }
    process(vao, ra) {
      const [a, b] = vao[0], [L, R] = ra[0], [A, B] = this.vao, o = this.w & (VT - 1), [tL, tR] = this.tam;
      if (a) { A.set(a, o); B.set(b || a, o); } else { A.fill(0, o, o + KHOI); B.fill(0, o, o + KHOI); }
      this.w += KHOI;
      if (this.moi !== undefined && this.doi === 8) {
        this.cu = this.keo; this.keo = this.moi ? new Keo(this.vao, this.w - KHOI, 2 ** (this.moi / 12)) : null; this.moi = undefined; this.doi = 0;
      }
      this.lay(this.keo, L, R);
      if (this.doi < 8) {                                    // chuyển êm từ tông cũ sang tông mới trong 20 ms
        this.lay(this.cu, tL, tR);
        for (let n = 0; n < KHOI; n++) { const u = (this.doi + (n + 1) / KHOI) / 8; L[n] = tL[n] + (L[n] - tL[n]) * u; R[n] = tR[n] + (R[n] - tR[n]) * u; }
        if (++this.doi === 8) this.cu = null;
      }
      return true;
    }
  }
  registerProcessor('quanh-tai-tong', Tong);

  // ---- Thu tiếng từ micro (thu-giong.js), mỗi khúc 2048 mẫu kèm giờ bắt đầu. Karaoke thu ba kênh: nhạc trái, nhạc phải, micro ----
  class Thu extends AudioWorkletProcessor {
    constructor(o) { super(); this.k = o?.processorOptions?.kenh || 1; this.moi(); this.chay = true; this.port.onmessage = () => { this.chay = false; }; }
    moi() { this.d = Array.from({ length: this.k }, () => new Float32Array(2048)); this.n = 0; }
    process([a]) {
      if (!this.n) this.t = currentTime;
      for (let c = 0; c < this.k; c++) if (a[c]) this.d[c].set(a[c], this.n);
      this.n += KHOI; if (this.n === 2048) { this.port.postMessage({ t: this.t, d: this.k > 1 ? this.d : this.d[0] }); this.moi(); }
      return this.chay;
    }
  }
  registerProcessor('quanh-tai-thu', Thu);
  return { FFT };                                          // cho dung-san.js
}
if (typeof registerProcessor === 'function') loiAmThanh();
