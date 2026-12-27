'use strict';
/*
  Dựng sẵn cả bài thành bản 8D, rồi phát hoặc lưu như một file nhạc bình thường (xuat-file.js).

  Dùng cho iPhone: khóa màn hình là iOS tắt bộ xử lý âm thanh của trang web, nhưng file nhạc phát bằng thẻ audio
  thì được chạy tiếp và có nút điều khiển ở màn hình khóa. Việc dựng chạy trong Worker nên giao diện không bị đứng.
  Dùng đúng lõi loi-am-thanh.js, nên nghe giống hệt bản xử lý trực tiếp.
*/

// Chạy trong Worker. FFT và hai bộ xử lý lấy từ loiAmThanh.
function thoDungSan({ FFT }, LOP) {
  // Nhân chập đuôi vang cả hai kênh, chia đuôi thành khúc 4096 mẫu
  class DuoiVang {
    constructor(irL, irR) {
      const B = this.B = 4096, N = 2 * B; this.fft = new FFT(N); this.so = Math.ceil(irL.length / B); this.i = 0;
      const m = () => new Float32Array(this.so * (B + 1));
      this.H = [m(), m(), m(), m()]; this.X = [m(), m(), m(), m()];   // [trái thực, trái ảo, phải thực, phải ảo]
      this.re = new Float64Array(N); this.im = new Float64Array(N); this.tL = new Float32Array(N); this.tR = new Float32Array(N);
      this.y = [0, 1, 2, 3].map(() => new Float64Array(B + 1));
      for (let p = 0; p < this.so; p++) {
        this.re.fill(0); this.im.fill(0);
        this.re.set(irL.subarray(p * B, p * B + B)); this.im.set(irR.subarray(p * B, p * B + B));
        this.fft.chay(this.re, this.im); this.tach(this.H, p);
      }
    }
    tach(ra, p) {
      const { re, im, B } = this, N = 2 * B, o = p * (B + 1);
      for (let k = 0; k <= B; k++) {
        const j = (N - k) & (N - 1);
        ra[0][o + k] = .5 * (re[k] + re[j]); ra[1][o + k] = .5 * (im[k] - im[j]);
        ra[2][o + k] = .5 * (im[k] + im[j]); ra[3][o + k] = .5 * (re[j] - re[k]);
      }
    }
    // Nhận B mẫu, cộng đuôi vang của chúng vào L, R
    chay(vL, vR, L, R) {
      const { B, tL, tR, re, im, so, y } = this, N = 2 * B;
      tL.copyWithin(0, B); tR.copyWithin(0, B); tL.set(vL, B); tR.set(vR, B);
      re.set(tL); im.set(tR); this.fft.chay(re, im); this.tach(this.X, this.i);
      for (const m of y) m.fill(0);
      for (let p = 0; p < so; p++) {
        const a = p * (B + 1), b = ((this.i - p + so) % so) * (B + 1);
        for (let e = 0; e < 4; e += 2) {
          const Hr = this.H[e], Hi = this.H[e + 1], Xr = this.X[e], Xi = this.X[e + 1], yr = y[e], yi = y[e + 1];
          for (let k = 0; k <= B; k++) { const h = Hr[a + k], g = Hi[a + k], x = Xr[b + k], z = Xi[b + k]; yr[k] += h * x - g * z; yi[k] += h * z + g * x; }
        }
      }
      for (let k = 0; k <= B; k++) {
        const j = (N - k) & (N - 1);
        re[k] = y[0][k] - y[3][k]; im[k] = y[1][k] + y[2][k];
        if (j !== k) { re[j] = y[0][k] + y[3][k]; im[j] = y[2][k] - y[1][k]; }
      }
      this.fft.chay(im, re);
      for (let n = 0; n < B; n++) { L[n] += re[B + n] / N; R[n] += im[B + n] / N; }
      this.i = (this.i + 1) % so;
    }
  }

  // L, R là khúc nhạc đưa vào, trong đó bo mẫu đầu chỉ để chạy đà, lay mẫu sau đó mới là phần cần lấy
  onmessage = e => {
    const { L, R, bo, lay, tuyChon, vang } = e.data, K = 128, B = 4096, n = L.length, TRE = 2560 + 48 + 143, het = bo + lay;
    const may = new LOP['quanh-tai']({ processorOptions: { ...tuyChon, dungSan: true } }), chan = new LOP['quanh-tai-chan'](), duoi = new DuoiVang(vang[0], vang[1]);
    const so = new Int16Array(lay * 2), vet = new Float32Array(Math.ceil((het + TRE + B) / 1536 + 2) * 10); let nv = 0, le = 0;
    may.port.postMessage = m => { if (le ^= 1) { vet.set(m.g, nv); vet.set(m.n, nv + 3); vet.set(m.m, nv + 6); nv += 10; } };
    const m = k => [new Float32Array(k), new Float32Array(k)], vao = m(K), ra = [m(K), m(K)], gop = m(B), gui = m(B), cuoi = m(K), khuc = [null, null];
    let bao = 0;
    for (let d = 0; d < het + TRE; d += B) {
      for (let i = 0; i < B; i += K) {
        const p = d + i;
        for (let k = 0; k < 2; k++) { const x = k ? R : L; vao[k].fill(0); if (p < n) vao[k].set(x.subarray(p, Math.min(n, p + K))); }
        may.process([vao], ra);
        for (let k = 0; k < 2; k++) { gop[k].set(ra[0][k], i); gui[k].set(ra[1][k], i); }
      }
      duoi.chay(gui[0], gui[1], gop[0], gop[1]);
      for (let i = 0; i < B; i += K) {
        khuc[0] = gop[0].subarray(i, i + K); khuc[1] = gop[1].subarray(i, i + K);
        chan.process([khuc], [cuoi]);
        for (let j = 0; j < K; j++) {
          const o = d + i + j - TRE - bo; if (o < 0 || o >= lay) continue;                       // cắt đoạn trễ để khớp bản gốc
          for (let k = 0; k < 2; k++) so[2 * o + k] = Math.max(-32768, Math.min(32767, Math.round(cuoi[k][j] * 32767 + Math.random() - Math.random())));   // nhiễu rất nhỏ để đoạn khẽ không bị rè
        }
      }
      if (d / het > bao + .02) { bao = d / het; postMessage({ tien: bao }); }
    }
    postMessage({ so, vet: vet.slice(bo / 1536 * 10, nv) }, [so.buffer]);
  };
}

const TRE_DUNG_SAN = 2560 + 48 + 143, DUOI_IM = 2, LUOI = 12288;   // chỗ cắt bài phải nằm trên lưới LUOI mẫu

// Giải mã từng đoạn. Bài dài mà giải mã cả một lượt thì tốn hàng trăm MB, nên MP3 và WAV được cắt ra đúng khúc cần dùng.
const moLoiTho = () => `var sampleRate=48000,LOP={};class AudioWorkletProcessor{constructor(){this.port={postMessage(){}}}}function registerProcessor(n,c){LOP[n]=c}`;
// Chạy trong Worker: nâng hạ tông cả bài một lượt, dùng khi lưu bản tập hát
function thoDoiTong() {
  onmessage = ({ data: { L, R, tong } }) => {
    const t = new LOP['quanh-tai-tong'](), K = 128, TRE = 5888, n = L.length, ra = [new Float32Array(K), new Float32Array(K)], vao = [new Float32Array(K), new Float32Array(K)], A = new Float32Array(n), B = new Float32Array(n); t.port.onmessage({ data: tong });
    for (let i = 0; i < n + TRE; i += K) {
      vao[0].fill(0); vao[1].fill(0); if (i < n) { vao[0].set(L.subarray(i, i + K)); vao[1].set(R.subarray(i, i + K)); } t.process([vao], [ra]);
      const o = i - TRE; if (o + K <= 0) continue; const b = Math.max(0, -o), d = Math.min(K, n - o); if (d > b) { A.set(ra[0].subarray(b, d), o + b); B.set(ra[1].subarray(b, d), o + b); }
    }
    postMessage([A, B], [A.buffer, B.buffer]);
  };
}
class NguonNhac {
  static async mo(blob, dai = 0) {
    const n = new NguonNhac(); n.blob = blob;
    if (dai > 600) await n.docMp3().catch(() => {}) || await n.docWav().catch(() => {});
    if (!n.cat) { await n.giaiCa(); }
    return n;
  }
  async doiTong(tong) {
    if (!this.ca) await this.giaiCa(); const [L, R] = [0, Math.min(1, this.ca.numberOfChannels - 1)].map(i => this.ca.getChannelData(i).slice()), u = URL.createObjectURL(new Blob([`${moLoiTho()}(${loiAmThanh})();(${thoDoiTong})()`], { type: 'text/javascript' })), w = new Worker(u);
    try { const k = await new Promise((ok, loi) => { w.onmessage = e => ok(e.data); w.onerror = e => loi(new Error(e.message)); w.postMessage({ L, R, tong }, [L.buffer, R.buffer]); }); this.ca = { length: k[0].length, numberOfChannels: 2, getChannelData: i => k[i] }; } finally { w.terminate(); URL.revokeObjectURL(u); }
  }
  static giai(du) { return new OfflineAudioContext(2, 1, 48000).decodeAudioData(du); }
  static async catDuoc(blob) { const n = new NguonNhac(); n.blob = blob; return !!(await n.docMp3(true).catch(() => {}) || await n.docWav().catch(() => {})); }
  async giaiCa() { this.ca = await NguonNhac.giai(await this.blob.arrayBuffer()); this.dai = this.ca.length / 48000; }

  // MP3 là một dãy khung độc lập. Ghi lại khung nào bắt đầu ở byte nào, cần đoạn nào thì cắt đúng các khung đó.
  async docMp3(xem) {
    const d = new Uint8Array(await (xem ? this.blob.slice(0, 1 << 20) : this.blob).arrayBuffer()); let i = 0;
    if (d[0] === 73 && d[1] === 68 && d[2] === 51) i = 10 + (d[6] << 21 | d[7] << 14 | d[8] << 7 | d[9]);
    if (xem && i > d.length - 4096) return /\.mp3$/i.test(this.blob.name || '') || this.blob.type === 'audio/mpeg';
    const khung = p => {
      if (d[p] !== 255 || (d[p + 1] & 0xe6) !== 0xe2) return null;                  // chỉ nhận Layer III
      const v = d[p + 1] >> 3 & 3, b = d[p + 2] >> 4, s = d[p + 2] >> 2 & 3; if (v === 1 || !b || b === 15 || s === 3) return null;
      const sr = [44100, 48000, 32000][s] / (v === 3 ? 1 : v === 2 ? 2 : 4), kb = (v === 3 ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160])[b], mau = v === 3 ? 1152 : 576;
      return { sr, mau, dai: Math.floor(mau / 8 * kb * 1000 / sr) + (d[p + 2] >> 1 & 1), v };
    };
    while (i < d.length - 4) { const k = khung(i); if (k && khung(i + k.dai)) break; i++; if (i > 2e6) return false; }
    const dau = khung(i); if (!dau) return false; if (xem) return true;
    const cho = []; this.sr = dau.sr; this.mau = dau.mau;
    if (/Xing|Info|VBRI/.test(String.fromCharCode(...d.subarray(i, i + 60)))) i += dau.dai;   // khung đầu chỉ ghi thông tin, không có tiếng
    while (i < d.length - 4) { const k = khung(i); if (!k || k.sr !== dau.sr) { i++; continue; } if (i + k.dai > d.length) break; cho.push(i); i += k.dai; }
    cho.push(i); this.cho = Uint32Array.from(cho); this.dai = (cho.length - 1) * dau.mau / dau.sr;
    const F = dau.mau * 48000 / dau.sr; let L = 1; while (Math.abs(F * L - Math.round(F * L)) > 1e-6 && L < 400) L++;   // cứ L khung thì tròn số mẫu 48 kHz. Bắt đầu cắt ở đó thì các khúc khớp nhau từng mẫu
    return this.cat = async (a, b) => {
      const { sr, mau, cho } = this, n = cho.length - 1, f0 = Math.floor(Math.max(0, a * sr / mau - 12) / L) * L, f1 = Math.min(n, Math.ceil(b * sr / mau) + 2);
      if (f1 <= f0) return null;
      const buf = await NguonNhac.giai(await this.blob.slice(cho[f0], cho[f1]).arrayBuffer());
      return { buf, tu: Math.round(f0 * F + Math.round((f1 * F - buf.length - f0 * F) / F) * F) };   // đầu khúc bộ giải mã có khi bỏ mất vài khung, nên đếm ngược từ cuối
    };
  }
  async docWav() {
    const d = new DataView(await this.blob.slice(0, 65536).arrayBuffer()), chu = o => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
    if (chu(0) !== 'RIFF' || chu(8) !== 'WAVE') return false;
    let fmt = null; for (let i = 12; i < d.byteLength - 8;) {
      const s = d.getUint32(i + 4, true);
      if (chu(i) === 'fmt ') fmt = { sr: d.getUint32(i + 12, true), khoi: d.getUint16(i + 20, true), du: new Uint8Array(d.buffer.slice(i, i + 8 + s)) };
      if (chu(i) === 'data' && fmt) {
        const dau = i + 8, het = Math.min(this.blob.size, dau + s); this.dai = (het - dau) / fmt.khoi / fmt.sr;
        return this.cat = async (a, b) => {
          const o = Math.max(0, Math.floor(a * fmt.sr)), p = Math.min(Math.floor((het - dau) / fmt.khoi), Math.ceil(b * fmt.sr)); if (p <= o) return null;
          const n = (p - o) * fmt.khoi, h = new DataView(new ArrayBuffer(12)), k = new DataView(new ArrayBuffer(8));
          [82, 73, 70, 70].forEach((c, j) => h.setUint8(j, c)); h.setUint32(4, 4 + fmt.du.length + 8 + n, true); [87, 65, 86, 69].forEach((c, j) => h.setUint8(8 + j, c));
          [100, 97, 116, 97].forEach((c, j) => k.setUint8(j, c)); k.setUint32(4, n, true);
          return { buf: await NguonNhac.giai(await new Blob([h, fmt.du, k, this.blob.slice(dau + o * fmt.khoi, dau + p * fmt.khoi)]).arrayBuffer()), tu: Math.round(o / fmt.sr * 48000) };
        };
      }
      i += 8 + s + (s & 1);
    }
    return false;
  }
  // Hai kênh, từ mẫu thứ tu, lấy n mẫu ở 48 kHz. Chỗ nào ngoài bài thì để im lặng.
  async lay(tu, n) {
    const k = this.ca ? { buf: this.ca, tu: 0 } : await this.cat(tu / 48000, (tu + n) / 48000), ra = [new Float32Array(n), new Float32Array(n)]; if (!k) return ra;
    const a = Math.max(tu, k.tu), b = Math.min(tu + n, k.tu + k.buf.length);
    if (b > a) ra.forEach((r, i) => r.set(k.buf.getChannelData(Math.min(i, k.buf.numberOfChannels - 1)).subarray(a - k.tu, b - k.tu), a - tu));
    return ra;
  }
}

class DungSan {
  constructor(soTho = 2) { this.soTho = soTho; }
  // Trả về { blob, vet, dai }. Cuối file có thêm DUOI_IM giây im lặng, để lúc chuyển sang phát file thì mở loa bằng đoạn đó. dai là độ dài thật.
  // tu là { pha, lech, tay }: góc bay lúc bài ở giây 0 và chỗ đang giữ bằng tay. tien(0..1) được gọi trong lúc dựng.
  // Chỉ cần một đoạn thì thêm dau, den tính bằng giây, dau nằm trên lưới. khuech: nhân to nhỏ trước khi vào bộ 8D.
  async dung(blob, cd, tu = {}, tien) {
    const { so, vet, n } = await this.pcm(NguonNhac.mo(blob, tu.den ? 1e9 : 0), cd, tu, tien), dau = new DataView(new ArrayBuffer(44));
    dauWav(dau, n + DUOI_IM * 48000, 2, 48000);
    return { blob: new Blob([dau, ...so, new Int16Array(DUOI_IM * 96000)], { type: 'audio/wav' }), vet, dai: n / 48000 };
  }
  // Trả về { so, vet, n }: so là các khúc mẫu 16 bit xen kẽ hai kênh, nối lại là đủ n mẫu
  async pcm(choNguon, cd, tu = {}, tien) {
    this.huy();
    const lan = this.lan = {}, kiem = () => { if (lan !== this.lan) throw new DOMException(T('Có việc mới hơn'), 'AbortError'); };
    const nguon = await choNguon; kiem();
    const vang = await taoVang(48000, PHONG[cd.phong]); kiem();
    const D0 = Math.round((tu.dau || 0) * 48000 / LUOI) * LUOI, da0 = Math.min(D0, 24 * LUOI), n = Math.round((tu.den ?? nguon.dai) * 48000) - D0;
    const bai = await nguon.lay(D0 - da0, da0 + n + 8192); kiem();
    if (tu.khuech && tu.khuech !== 1) for (const d of bai) for (let i = 0; i < d.length; i++) d[i] *= tu.khuech;

    // Chia đều cho các Worker. Phần sau chạy đà 6 giây trước đó để tiếng vang và mọi bộ lọc vào đúng trạng thái, nên chỗ nối không nghe ra.
    const DA = 24 * LUOI, v = cd.dung ? 0 : cd.chieu / cd.giay / 48000;
    const so = Math.max(1, Math.min(this.soTho, navigator.hardwareConcurrency || 2, Math.floor(n / (2 * DA)))), viec = (n + (so - 1) * DA) / so;
    const moc = Array.from({ length: so + 1 }, (_, i) => i === so ? n : i ? Math.round((viec * i - (i - 1) * DA) / LUOI) * LUOI : 0), phan = moc.slice(1).map((b, i) => [moc[i], b]);
    await choTai(); const tai = docTai(), xong = phan.map(() => 0);
    const ma = `${moLoiTho()}(${thoDungSan})((${loiAmThanh})(),LOP)`;
    const u = URL.createObjectURL(new Blob([ma], { type: 'text/javascript' })), tho = phan.map(() => new Worker(u));
    try {
      const kq = await new Promise((ok, loi) => {
        this.bo = () => loi(new DOMException(T('Có việc mới hơn'), 'AbortError'));
        Promise.all(tho.map((w, i) => new Promise(ra => {
          const [a, b] = phan[i], bo = Math.min(a + da0, DA), dau = D0 + a - bo, [L, R] = bai.map(d => d.slice(da0 + a - bo, da0 + b + 8192));
          w.onerror = e => loi(new Error(e.message || T('Không dựng được')));
          w.onmessage = ({ data: m }) => { if (m.tien) { xong[i] = m.tien; tien?.(Math.min(...xong)); } else ra(m); };
          w.postMessage({ L, R, bo, lay: b - a, vang: [vang.getChannelData(0), vang.getChannelData(1)],
            tuyChon: { tai, duong: KIEU_BAY, bo: CAN_BANG, luc: dau / 48000, pha: (tu.pha || 0) + v * dau, lechGoc: tu.lech || 0, tay: tu.tay, cd: { ...May8D.doiCaiDat(cd), kieu: cd.kieu } } }, [L.buffer, R.buffer]);
        }))).then(ok);
      });
      const vet = new Float32Array(moc[so - 1] / 1536 * 10 + kq[so - 1].vet.length);
      kq.forEach((k, i) => vet.set(i < so - 1 ? k.vet.subarray(0, (moc[i + 1] - moc[i]) / 1536 * 10) : k.vet, moc[i] / 1536 * 10));
      return { so: kq.map(k => k.so), vet, n };
    } finally { tho.forEach(w => w.terminate()); URL.revokeObjectURL(u); }
  }
  huy() { this.lan = null; this.bo?.(); this.bo = null; }

  // Lúc t giây thì tiếng ở đâu, to cỡ nào
  static luc(vet, t) {
    const i = Math.min(vet.length / 10 - 1, Math.max(0, Math.floor((t * 48000 + TRE_DUNG_SAN) / 1536))) * 10;
    return { g: [...vet.subarray(i, i + 3)], n: [...vet.subarray(i + 3, i + 6)], m: [...vet.subarray(i + 6, i + 10)] };
  }
}
