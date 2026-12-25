'use strict';
/*
  Dựng sẵn cả bài thành bản 8D, rồi phát như một file nhạc bình thường.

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

const TRE_DUNG_SAN = 2560 + 48 + 143, DUOI_IM = 2;

class DungSan {
  // Trả về { blob, vet, dai }. Cuối file có thêm DUOI_IM giây im lặng, để lúc chuyển sang phát file thì mở loa bằng đoạn đó. dai là độ dài thật.
  // tu là { pha, lech, tay }: góc bay lúc bài ở giây 0 và chỗ đang giữ bằng tay. tien(0..1) được gọi trong lúc dựng.
  async dung(blob, cd, tu = {}, tien) {
    this.huy();
    const lan = this.lan = {}, kiem = () => { if (lan !== this.lan) throw new DOMException('Có việc mới hơn', 'AbortError'); };
    const du = await blob.arrayBuffer(); kiem();
    const bai = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(du); kiem();
    const vang = await taoVang(48000, PHONG[cd.phong]); kiem();

    // Hai Worker mỗi cái một nửa. Nửa sau chạy đà 6 giây trước đó để tiếng vang và mọi bộ lọc vào đúng trạng thái, nên chỗ nối không nghe ra.
    const LUOI = 12288, DA = 24 * LUOI, n = bai.length, v = cd.dung ? 0 : cd.chieu / cd.giay / 48000;
    const giua = n > 4 * DA && (navigator.hardwareConcurrency || 2) > 1 ? Math.round((n + DA) / 2 / LUOI) * LUOI : n;
    const phan = [[0, giua], [giua, n]].filter(([a, b]) => b > a);
    const kenh = [0, bai.numberOfChannels > 1 ? 1 : 0], tai = docTai(), xong = phan.map(() => 0);
    const ma = `var sampleRate=48000,LOP={};class AudioWorkletProcessor{constructor(){this.port={postMessage(){}}}}function registerProcessor(n,c){LOP[n]=c}(${thoDungSan})((${loiAmThanh})(),LOP)`;
    const u = URL.createObjectURL(new Blob([ma], { type: 'text/javascript' })), tho = phan.map(() => new Worker(u));
    try {
      const kq = await new Promise((ok, loi) => {
        this.bo = () => loi(new DOMException('Có việc mới hơn', 'AbortError'));
        Promise.all(tho.map((w, i) => new Promise(ra => {
          const [a, b] = phan[i], bo = Math.min(a, DA), dau = a - bo, [L, R] = kenh.map(k => bai.getChannelData(k).slice(dau, b + 8192));
          w.onerror = e => loi(new Error(e.message || 'Không dựng được'));
          w.onmessage = ({ data: m }) => { if (m.tien) { xong[i] = m.tien; tien?.(Math.min(...xong)); } else ra(m); };
          w.postMessage({ L, R, bo, lay: b - a, vang: [vang.getChannelData(0), vang.getChannelData(1)],
            tuyChon: { tai, duong: KIEU_BAY, bo: CAN_BANG, pha: (tu.pha || 0) + v * dau, lechGoc: tu.lech || 0, tay: tu.tay, cd: { ...May8D.doiCaiDat(cd), kieu: cd.kieu, bat: true } } }, [L.buffer, R.buffer]);
        }))).then(ok);
      });
      const dau = new DataView(new ArrayBuffer(44)), vet = kq[1] ? new Float32Array(giua / 1536 * 10 + kq[1].vet.length) : kq[0].vet;
      dauWav(dau, n + DUOI_IM * 48000, 2, 48000);
      if (kq[1]) { vet.set(kq[0].vet.subarray(0, giua / 1536 * 10)); vet.set(kq[1].vet, giua / 1536 * 10); }
      return { blob: new Blob([dau, ...kq.map(k => k.so), new Int16Array(DUOI_IM * 96000)], { type: 'audio/wav' }), vet, dai: n / 48000 };
    } finally { tho.forEach(w => w.terminate()); URL.revokeObjectURL(u); }
  }
  huy() { this.lan = null; this.bo?.(); this.bo = null; }

  // Lúc t giây thì tiếng ở đâu, to cỡ nào
  static luc(vet, t) {
    const i = Math.min(vet.length / 10 - 1, Math.max(0, Math.floor((t * 48000 + TRE_DUNG_SAN) / 1536))) * 10;
    return { g: [...vet.subarray(i, i + 3)], n: [...vet.subarray(i + 3, i + 6)], m: [...vet.subarray(i + 6, i + 10)] };
  }
}
