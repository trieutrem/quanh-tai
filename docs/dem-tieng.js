'use strict';
/*
  Đệm cho tiếng lấy từ cửa sổ YouTube hay từ thẻ khác.
  Đường mặc định của trình duyệt chỉ trữ được vài chục mili giây. Máy yếu mà vừa mở thêm thẻ là tiếng tới trễ, chỗ thiếu thành tiếng rè.
  Ở đây một luồng riêng (không dính tới giao diện) nhận tiếng rồi chuyển thẳng cho bộ âm thanh, trong đó luôn trữ sẵn một đoạn.
  Lỡ cạn thì nhỏ dần rồi to dần chứ không đứt ngang, và lần sau trữ dày hơn. Hai đồng hồ chạy lệch nhau thì lâu lâu nối khéo một chỗ.
*/
function demTieng() {
  const CO = 1 << 17, MAT = CO - 1, NOI = 480, VAO = 384;     // 2,7 giây chỗ chứa, 10 ms để nối hai đoạn, 8 ms để to dần
  registerProcessor('quanh-tai-dem', class extends AudioWorkletProcessor {
    constructor({ processorOptions: { dich } }) {
      super();
      this.v = [new Float32Array(CO), new Float32Array(CO)];
      this.ghi = this.doc = 0; this.dich = this.tb = dich; this.toiDa = Math.max(dich * 2, sampleRate * .45);
      this.cho = true; this.vao = 0; this.cu = -1; this.conNoi = 0; this.goi = 0; this.hut = this.noi = 0; this.song = true;
      this.port.onmessage = ({ data }) => {
        if (data.thoi) { this.song = false; this.cong?.close(); return; }
        if (data.dich) { this.dich = this.tb = data.dich; return; }
        if (data.xa) { this.doc = this.ghi; this.cho = true; return; }          // bỏ phần tiếng cũ còn đọng
        this.cong = data.cong; this.cong.onmessage = e => this.nap(e.data);
      };
    }
    nap([trai, phai]) {
      const n = trai.length, [a, b] = this.v;
      for (let i = 0; i < n; i++) { const k = this.ghi + i & MAT; a[k] = trai[i]; b[k] = phai ? phai[i] : trai[i]; }
      this.ghi += n; this.cong.postMessage(0);              // báo đã nhận, để bên kia biết đường mà ngừng gửi lúc nhạc nghỉ
      if (this.ghi - this.doc > CO * .75) this.doc = this.ghi - this.dich;   // vừa nghỉ lâu xong: bỏ đoạn cũ
    }
    // Tìm quanh chỗ định nhảy tới một điểm có dạng sóng khớp với chỗ đang đọc, nối ở đó thì tai không nhận ra
    khop(toi) {
      const [a, b] = this.v; let hay = toi, diem = -Infinity;
      for (let d = -240; d <= 240; d += 4) {
        if (toi + d < this.ghi - CO || toi + d + NOI > this.ghi) continue;
        let s = 0, e = 1e-9;
        for (let i = 0; i < NOI; i += 4) { const x = a[toi + d + i & MAT] + b[toi + d + i & MAT]; s += x * (a[this.doc + i & MAT] + b[this.doc + i & MAT]); e += x * x; }
        if ((s /= Math.sqrt(e)) > diem) { diem = s; hay = toi + d; }
      }
      return hay;
    }
    process(_, [ra]) {
      const [a, b] = this.v, trai = ra[0], phai = ra[1], n = trai.length; let co = this.ghi - this.doc;
      if (this.cho) { if (co < this.dich) return this.song; this.cho = false; this.vao = 0; this.tb = co; this.conNoi = 0; }
      if (co < n) { this.cho = true; return this.song; }
      this.tb += (co - this.tb) * .0006;
      const lech = Math.round(this.tb - this.dich);
      if (!this.conNoi && Math.abs(lech) > 2400 && co > NOI * 2 && (lech > 0 ? co - lech > NOI * 2 : true)) {
        const moi = this.khop(this.doc + lech);
        if (moi >= 0 && moi > this.ghi - CO && moi + NOI <= this.ghi) { this.cu = this.doc; this.doc = moi; this.conNoi = NOI; this.tb = this.dich; this.noi++; co = this.ghi - this.doc; }
      }
      const can = co < n * 2;                                // khối sau sẽ không còn gì để phát
      for (let i = 0; i < n; i++) {
        const k = this.doc + i & MAT; let x = a[k], y = b[k];
        if (this.conNoi) { const t = 1 - this.conNoi-- / NOI, o = this.cu++ & MAT; x = x * t + a[o] * (1 - t); y = y * t + b[o] * (1 - t); }
        let g = this.vao < VAO ? this.vao++ / VAO : 1; if (can) g *= 1 - (i + 1) / n;
        trai[i] = x * g; phai[i] = y * g;
      }
      this.doc += n;
      if (can) { this.cho = true; this.hut++; this.dich = Math.min(this.toiDa, Math.round(this.dich * 1.4)); }
      if (++this.goi % 375 === 0) this.port.postMessage({ hut: this.hut, noi: this.noi, co: Math.round(this.tb), dich: this.dich });
      return this.song;
    }
  });
}
if (typeof registerProcessor === 'function') demTieng();
else {
  // Luồng nhận tiếng. Quá 1,5 giây mà bộ âm thanh chưa nhận (đang nghỉ) thì bỏ bớt, không để dồn đống trong bộ nhớ.
  const luongNhan = () => {
    onmessage = async ({ data: { doc, cong } }) => {
      const r = doc.getReader(); let cho = 0; cong.onmessage = () => { cho = Math.max(0, cho - 1); };
      for (;;) {
        const { done, value: d } = await r.read(); if (done) break;
        const n = d.numberOfFrames;
        if (cho * n < d.sampleRate * 1.5) {
          const k = Array.from({ length: Math.min(2, d.numberOfChannels) }, (_, i) => { const x = new Float32Array(n); d.copyTo(x, { planeIndex: i, format: 'f32-planar' }); return x; });
          cong.postMessage(k, k.map(x => x.buffer)); cho++;
        }
        d.close();
      }
    };
  };
  // Trả về một nút âm thanh. Trình duyệt không cho đọc thẳng luồng tiếng thì dùng đường thường.
  window.nguonTieng = async (ctx, tieng, giay = .13) => {
    const thuong = () => Object.assign(ctx.createMediaStreamSource(new MediaStream([tieng])), { thoi() { } }), sr = tieng.getSettings().sampleRate;
    if (!window.MediaStreamTrackProcessor || sr && sr !== ctx.sampleRate) return thuong();
    let tho, ban;
    try {
      if (!ctx.coDem) { await napVao(ctx, demTieng, 'dem-tieng.js'); ctx.coDem = true; }
      const u = URL.createObjectURL(new Blob([`(${luongNhan})()`], { type: 'text/javascript' })); tho = new Worker(u); setTimeout(() => URL.revokeObjectURL(u), 5000);
      ban = tieng.clone(); const doc = new MediaStreamTrackProcessor({ track: ban, maxBufferSize: 64 }).readable, k = new MessageChannel();
      const nut = new AudioWorkletNode(ctx, 'quanh-tai-dem', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { dich: Math.round(giay * ctx.sampleRate) } });
      nut.port.postMessage({ cong: k.port1 }, [k.port1]); tho.postMessage({ doc, cong: k.port2 }, [doc, k.port2]);
      nut.port.onmessage = e => { nut.tin = e.data; };
      nut.datDem = s => nut.port.postMessage({ dich: Math.round(s * ctx.sampleRate) });
      nut.thoi = () => { nut.port.postMessage({ thoi: true }); ban.stop(); tho.terminate(); };
      return nut;
    } catch (e) { console.warn('Dùng đường lấy tiếng thường:', e); tho?.terminate(); ban?.stop(); return thuong(); }
  };
}
