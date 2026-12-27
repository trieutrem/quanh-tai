'use strict';
/*
  Ghép nối bộ âm thanh 8D: nạp lõi vào AudioWorklet, thêm đuôi vang và bộ chặn đỉnh.
  Trục tọa độ nhìn từ trên xuống: x dương là bên phải, z âm là phía trước mặt, y dương là phía trên đầu.
*/

// Mỗi kiểu bay là một tổ hợp của sin, cos góc quay. turn = true: thả tay ở đâu thì bay tiếp từ đó.
const KIEU_BAY = {
  tron: { ten: T('Vòng tròn'), x: { s1: 1 }, y: {}, z: { c1: -1 }, turn: true },
  tam: { ten: T('Số 8'), x: { s1: 1 }, y: { k: .35, c2: .35 }, z: { s2: .85 }, turn: false },
  lac: { ten: T('Đung đưa'), x: { s1: 1 }, y: {}, z: { k: -.35 }, turn: false },
  xoan: { ten: T('Xoắn ốc'), x: { s1: 1 }, y: { slow: .85 }, z: { c1: -1 }, turn: true },
};

// Tai mỗi người mỗi khác, nên có vài cỡ để thử: vanh là vành tai to hơn đầu giả bao nhiêu, dau là đầu to hơn bao nhiêu
const KIEU_TAI = {
  nho: { ten: T('Nhỏ'), vanh: .87, dau: .94 },
  vua: { ten: T('Vừa'), vanh: 1, dau: 1 },
  to: { ten: T('Lớn'), vanh: 1.13, dau: 1.06 },
  ratto: { ten: T('Rất lớn'), vanh: 1.26, dau: 1.12 },
};

// Loại tai nghe: mỗi loại hay dư hoặc thiếu ở những dải khác nhau, bù lại một chút (dB, năm dải như Chỉnh thêm). Đây là mức chung cho cả loại, không phải số đo của từng mẫu máy.
const TAI_NGHE = {
  '': { ten: T('Chưa chọn'), eq: [0, 0, 0, 0, 0] },
  nhet: { ten: T('Nhét sâu trong tai, có nút cao su'), eq: [-2, -1, .5, -1.5, -1] },
  ho: { ten: T('Nhét hờ ngoài lỗ tai'), eq: [6, 2, 0, -1.5, 0] },
  kin: { ten: T('Chụp kín cả tai'), eq: [-1, -2, 0, 1, 1] },
  mo: { ten: T('Chụp nhẹ, đệm mút'), eq: [3, 0, 0, 0, 1] },
};
const eqGop = cd => cd.eq.map((v, i) => v + (TAI_NGHE[cd.taiNghe]?.eq[i] || 0));

const LOP = {
  cung: { ten: T('Cả bài') },
  hat: { ten: T('Giọng hát') },
  nhac: { ten: T('Nhạc nền') },
  nguoc: { ten: T('Ngược nhau') },
};

/*
  x, y, z: hai bức tường mỗi chiều, tính bằng mét từ chỗ người nghe. cach: tiếng bay cách đầu bao xa.
  phan: tường dội lại bao nhiêu. hut: càng nhỏ tường càng nuốt tiếng cao. rt: đuôi vang dài mấy giây.
  dai, tre, toi: dùng cho bộ dự phòng.
*/
const PHONG = {
  phong: { ten: T('Phòng nhỏ'), x: [-2.1, 2.6], y: [-1.2, 1.5], z: [-2.9, 2.3], cach: 1.3, phan: .72, hut: .5, rt: .45, gui: .75, muon: .012, dai: .55, tre: .006, toi: 5200 },
  sankhau: { ten: T('Sân khấu'), x: [-5, 6.2], y: [-1.4, 4.4], z: [-7, 5.4], cach: 2.6, phan: .8, hut: .55, rt: 1.35, gui: 1, muon: .024, dai: 1.5, tre: .018, toi: 6500 },
  nhahat: { ten: T('Nhà hát'), x: [-9, 11], y: [-1.6, 8.5], z: [-13, 10], cach: 4.2, phan: .85, hut: .45, rt: 2.5, gui: 1, muon: .034, dai: 3, tre: .03, toi: 4600 },
};

function diemTrenDuongBay(kieu, goc) {
  const B = KIEU_BAY[kieu].bang;
  if (B) { const n = B.x.length, i = (goc / (2 * Math.PI) % 1 + 1) % 1 * n, a = Math.floor(i) % n, b = (a + 1) % n, f = i % 1; return { x: B.x[a] + (B.x[b] - B.x[a]) * f, y: 0, z: B.z[a] + (B.z[b] - B.z[a]) * f }; }
  const nen = { s1: Math.sin(goc), c1: Math.cos(goc), s2: Math.sin(2 * goc), c2: Math.cos(2 * goc), slow: Math.sin(goc / 4), k: 1 };
  const k = KIEU_BAY[kieu], tong = truc => Object.entries(k[truc]).reduce((a, [n, v]) => a + v * nen[n], 0);
  return { x: tong('x'), y: tong('y'), z: tong('z') };
}

// Hệ số cân, chỉnh bằng số đo để bật và tắt 8D nghe to như nhau
const CAN_BANG = { thang: .7, lechTai: .2, doi: 1.25, vang: .7, bass: .9 };

// tai-nguoi.js nặng nhất trang nên tải song song, trang bấm được trước. Ai cần tới tiếng thì chờ ở đây; tải hỏng thì xin lại một lần.
const coTai = () => typeof TAI_NGUOI !== 'undefined';
async function choTai() {
  const xong = s => new Promise(ok => { s.addEventListener('load', ok, { once: true }); s.addEventListener('error', ok, { once: true }); });
  if (!coTai() && document.readyState !== 'complete') await Promise.race([xong(document.querySelector('script[src="tai-nguoi.js"]')), new Promise(ok => addEventListener('load', ok, { once: true }))]);
  if (!coTai()) { const s = document.createElement('script'); s.src = 'tai-nguoi.js'; const x = xong(s); document.head.append(s); await x; }
  if (!coTai()) throw new Error(T('Chưa tải được bộ lọc tai người. Xem lại mạng rồi thử lại.'));
}
let taiDaDoc;
function docTai() {
  if (taiDaDoc) return taiDaDoc;
  const T = TAI_NGUOI, b = atob(T.duLieu), u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  const v = new Int16Array(u.buffer), n = T.goc.so * T.ngang.so;
  return taiDaDoc = {
    mau: T.mau, goc: T.goc, ngang: T.ngang,
    so: Float32Array.from(v.subarray(0, n * T.mau), x => x / T.chia),
    tre: Float32Array.from(v.subarray(n * T.mau, n * T.mau + n), x => x / 256),
  };
}

// Nạp một hàm vào luồng âm thanh. ten: file chứa đúng hàm đó, gọi thẳng được thì khỏi gói lại.
async function napVao(ctx, ham, ten) {
  await choTai();
  // Mở bằng cách bấm đúp (file://) thì Chrome không cho nạp thẳng file, cũng không cho blob:, chỉ nhận data:
  // Có nơi nhúng trang thì ngược lại, cấm data: mà nhận blob:. Thử lần lượt.
  const ma = `(${ham})()`, kieu = 'text/javascript;charset=utf-8';
  const cach = [() => ten, () => `data:${kieu},${encodeURIComponent(ma)}`, () => URL.createObjectURL(new Blob([ma], { type: kieu }))];
  if (location.protocol === 'file:') cach.shift();
  let loi;
  for (const c of cach) try { return await ctx.audioWorklet.addModule(c()); } catch (e) { loi = e; }
  throw loi;
}

class May8D {
  static async tao(ctx, cd) {
    const [vang] = await Promise.all([taoVang(ctx.sampleRate, PHONG[cd.phong]), napVao(ctx, loiAmThanh, 'loi-am-thanh.js')]);
    return new May8D(ctx, cd, vang);
  }

  constructor(ctx, cd, vang) {
    this.ctx = ctx;
    this.lop = cd.lop; this.tay = null; this.volume = ctx.createGain(); this.ghi = ctx.createGain(); this.ghi.connect(this.volume);      // ghi: tiếng trước nút âm lượng, để thu bài vừa hát
    this.tin = { g: [0, 0, -1], n: [0, 0, -1], m: [0, 0, 0, 0] };
    this.loi = new AudioWorkletNode(ctx, 'quanh-tai', {
      numberOfInputs: 1, numberOfOutputs: 2, outputChannelCount: [2, 2], channelCount: 2, channelCountMode: 'explicit',
      processorOptions: { tai: docTai(), duong: KIEU_BAY, bo: CAN_BANG, cd: { ...May8D.doiCaiDat(cd), kieu: cd.kieu } },
    });
    this.loi.port.onmessage = e => { this.tin = e.data; };
    this.input = this.loi;
    this.dau = [0, 1].map(() => { const c = ctx.createConvolver(), g = ctx.createGain(); c.normalize = false; this.loi.connect(c, 1); c.connect(g).connect(this.ghi); return { c, g }; });
    this.dau[0].c.buffer = vang; this.dau[1].g.gain.value = 0; this.dangDung = 0;
    const chan = new AudioWorkletNode(ctx, 'quanh-tai-chan', { outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
    this.volume.gain.value = cd.volume ** 2;
    this.chan = chan; this.loa = ctx.createGain();
    this.loi.connect(this.ghi, 0); this.volume.connect(chan).connect(this.loa).connect(ctx.destination);
  }

  // Từ cài đặt của giao diện sang tham số của lõi
  static doiCaiDat(cd) {
    return { giay: cd.giay, chieu: cd.chieu, rong: cd.rong, vang: cd.vang / 100, bass: 10 ** (cd.bass / 20), bat: cd.bat, lop: cd.lop, dung: !!cd.dung, phong: PHONG[cd.phong], giong: cd.giong ?? 1, eq: eqGop(cd), tai: KIEU_TAI[cd.tai], phach: cd.phach || 0, cao: cd.caoDs || null };
  }
  gui(m) { this.loi.port.postMessage(m); }

  // Gửi tiếng 8D sang máy khác (nghe-youtube.js). Loa máy này tắt riêng được, bên kia vẫn nghe.
  layLuong() { if (!this.ra) { this.ra = this.ctx.createMediaStreamDestination(); this.chan.connect(this.ra); } return this.ra.stream.getAudioTracks()[0]; }
  datLoa(co) { this.loa.gain.setTargetAtTime(co ? 1 : 0, this.ctx.currentTime, .02); }

  datKieu(kieu) { this.gui({ duong: KIEU_BAY[kieu].bang && { [kieu]: KIEU_BAY[kieu] }, kieu }); }
  datEq(eq) { this.gui({ eq }); }
  datTai(tai) { this.gui({ tai: KIEU_TAI[tai] }); }
  datLop(lop) { this.lop = lop; this.gui({ lop }); }
  datGiay(giay) { this.gui({ giay }); }
  datChieu(chieu) { this.gui({ chieu }); }
  datRong(rong) { this.gui({ rong }); }
  datVang(vang) { this.gui({ vang }); }
  datBass(dB) { this.gui({ bass: 10 ** (dB / 20) }); }
  datBat(bat) { this.gui({ bat }); }
  datGiong(giong) { this.gui({ giong }); }                 // 1 là đủ giọng hát, 0 là bỏ giọng
  datVolume(v) { this.volume.gain.setTargetAtTime(v * v, this.ctx.currentTime, .02); }
  datDung(dung) { this.gui({ dung }); if (!dung) this.thaTay(); }
  datTay(x, z) { this.tay = { x, y: 0, z }; this.gui({ tay: this.tay }); }
  thaTay() {
    if (!this.tay) return;
    this.tin.g = this.tin.n = [this.tay.x, 0, this.tay.z];
    this.tay = null; this.gui({ tha: true });
  }

  async datPhong(ten) {
    const lan = this.lanPhong = (this.lanPhong || 0) + 1;
    const buf = await taoVang(this.ctx.sampleRate, PHONG[ten]);
    if (lan !== this.lanPhong) return;
    this.gui({ phong: PHONG[ten] });
    const cu = this.dau[this.dangDung], moi = this.dau[this.dangDung ^= 1], t = this.ctx.currentTime;
    moi.c.buffer = buf;                                    // hai đuôi vang luân phiên nên đổi phòng không bị khựng
    moi.g.gain.setTargetAtTime(1, t, .06); cu.g.gain.setTargetAtTime(0, t, .06);
  }

  // Vị trí đang nghe: phần giữa, và phần nền nếu nó bay riêng
  viTri() {
    const d = a => ({ x: a[0], y: a[1], z: a[2] }), { g, n } = this.tin, t = this.tay;
    if (!t) return this.lop === 'cung' ? [d(g)] : [d(g), d(n)];
    const truoc = { x: 0, y: 0, z: -1 };
    return { cung: [t], hat: [t, truoc], nhac: [truoc, t], nguoc: [t, { ...t, x: -t.x }] }[this.lop];
  }

  // Độ lớn tai trái, tai phải, phần giữa, phần nền: 0..1
  muc() {
    if (this.ctx.state !== 'running' && !this.tuFile) return [0, 0, 0, 0];     // tuFile: đang phát bản dựng sẵn (dung-san.js)
    return this.tin.m.map(m => Math.min(1, Math.max(0, (10 * Math.log10(m + 1e-9) + 46) / 38)));
  }
}

async function taoMay(ctx, cd) {
  try { return await May8D.tao(ctx, cd); }
  catch (e) {
    console.warn('Dùng bộ âm thanh dự phòng:', e);
    const m = new MayDuPhong(ctx);
    m.datKieu(cd.kieu, true); m.datGiay(cd.giay); m.datChieu(cd.chieu); m.datRong(cd.rong, true);
    m.datVang(cd.vang / 100, true); m.datBass(cd.bass, true); m.datVolume(cd.volume, true); m.datBat(cd.bat, true);
    if (cd.phong !== 'sankhau') m.datPhong(cd.phong, true);
    return m;
  }
}

/*
  Đuôi vang: nhiễu chia theo quãng tám, tiếng cao tắt nhanh hơn tiếng trầm như phòng thật.
  Tương quan hai tai đặt theo trường âm khuếch tán: trầm thì hai tai nghe gần giống nhau, từ 1 kHz trở lên thì độc lập.
*/
const khoVang = new Map();
function taoVang(sr, P) {
  if (!khoVang.has(P)) khoVang.set(P, dungVang(sr, P));
  return khoVang.get(P);
}
async function dungVang(sr, P) {
  const DAI = [[177, 1.1, .92], [354, 1.05, .72], [707, 1, .25], [1414, 1, -.08], [2828, .9, 0], [5657, .68, 0], [11314, .42, 0]];
  const o = new OfflineAudioContext(2, Math.ceil((P.muon + P.rt * 1.15) * sr), sr), n = 4 * sr;
  const nhieu = o.createBuffer(1, n, sr), d = nhieu.getChannelData(0);
  let hat = 20250;
  for (let i = 0; i < n; i++) d[i] = ((hat = (hat * 1664525 + 1013904223) >>> 0) / 2147483648) - 1;
  const gop = o.createChannelMerger(2); gop.connect(o.destination);
  DAI.forEach(([f, dai, tq], b) => {
    const T = P.rt * dai;
    [0, 1].forEach(k => {
      const s = o.createBufferSource(), l = o.createBiquadFilter(), g = o.createGain();
      s.buffer = nhieu; s.loop = true; l.type = 'bandpass'; l.frequency.value = f; l.Q.value = 1.41;
      g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, P.muon);
      g.gain.linearRampToValueAtTime(1, P.muon + .012);
      g.gain.exponentialRampToValueAtTime(.001, P.muon + T);
      s.connect(l).connect(g);
      if (k === 0) { g.connect(gop, 0, 0); const c = o.createGain(); c.gain.value = tq; g.connect(c).connect(gop, 0, 1); }
      else { const c = o.createGain(); c.gain.value = Math.sqrt(1 - tq * tq); g.connect(c).connect(gop, 0, 1); }
      s.start(0, .37 * b + 1.7 * k);
    });
  });
  const buf = await o.startRendering();
  for (let k = 0; k < 2; k++) {
    const x = buf.getChannelData(k), e = Math.sqrt(x.reduce((s, v) => s + v * v, 0));
    for (let i = 0; i < x.length; i++) x[i] /= e;
  }
  return buf;
}
