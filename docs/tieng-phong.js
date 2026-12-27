'use strict';
/*
  Tiếng người trong phòng nghe chung: nói chuyện và hát karaoke.
  Nói: đi thẳng từ máy người nói tới từng máy (noi-nhanh.js), phát ra ở loa riêng cho đỡ trễ, mỗi người ở một phía quanh đầu. Chưa nối thẳng được thì tạm gửi từng khúc như tiếng hát.
  Lên sân khấu thì tiếng đi cả hai đường: khán giả nghe bản khớp với nhạc, bạn song ca nghe bản đi thẳng, nhạc chưa chạy thì ai cũng nghe bản đi thẳng.
  Tiếng hát được nén rồi gửi theo từng khúc 43 ms trên kênh "hat" của đường nối sẵn có (nghe-chung.js), nhờ vậy câu hát rơi đúng chỗ của bài trên mọi máy.
  Hát: mỗi khúc ghi kèm giây của bài lúc người hát cất tiếng. Máy nghe chờ nhạc của mình chạy tới đúng giây đó mới phát khúc ấy ra.

  Một khúc: loại (1 nói, 2 hát), số của người, số thứ tự, giây của bài, trạng thái bộ nén, độ to, rồi 1024 mẫu nén 4 bit ở 24 kHz.
*/
const TiengPhong = (() => {
  const BUOC = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], DOI = [-1, -1, -1, -1, 2, 4, 6, 8];
  const DAU = 12, N = 1024, CO = DAU + N / 2, LOC = [-.0123, 0, .0286, 0, -.0817, 0, .3106, .5096, .3106, 0, -.0817, 0, .0286, 0, -.0123];
  const kep = (v, a, b) => v < a ? a : v > b ? b : v;
  function buoc(s, m) { const b = BUOC[s.i]; let d = b >> 3; if (m & 4) d += b; if (m & 2) d += b >> 1; if (m & 1) d += b >> 2; s.p = kep(s.p + (m & 8 ? -d : d), -32768, 32767); s.i = kep(s.i + DOI[m & 7], 0, 88); }
  // v: 2048 mẫu ở 48 kHz. s: { p, i, duoi } nhớ từ khúc trước
  function nen(v, s, loai, stt, giay, to) {
    const a = s.vao ??= new Float32Array(2048 + 14); a.set(s.duoi ??= new Float32Array(14)); a.set(v, 14); s.duoi.set(v.subarray(2034));
    const o = new Uint8Array(CO), d = new DataView(o.buffer); s.p ??= 0; s.i ??= 0; d.setUint8(0, loai); d.setUint16(2, stt & 65535, true); d.setFloat32(4, giay, true); d.setInt16(8, s.p, true); d.setUint8(10, s.i); d.setUint8(11, kep(Math.round(to * 255), 0, 255));
    for (let n = 0; n < N; n++) {
      let x = 0; const k = n * 2; for (let j = 0; j < 15; j++) if (LOC[j]) x += a[k + j] * LOC[j]; x = kep(x * 32767, -32768, 32767);
      const b = BUOC[s.i]; let e = x - s.p, m = 0; if (e < 0) { m = 8; e = -e; } if (e >= b) { m |= 4; e -= b; } if (e >= b >> 1) { m |= 2; e -= b >> 1; } if (e >= b >> 2) m |= 1; buoc(s, m); o[DAU + (n >> 1)] |= n & 1 ? m << 4 : m;
    } return o.buffer;
  }
  function doc(buf) {
    if (!(buf instanceof ArrayBuffer) || buf.byteLength !== CO) return null; const d = new DataView(buf), loai = d.getUint8(0); if (loai !== 1 && loai !== 2) return null; return { loai, so: d.getUint8(1), stt: d.getUint16(2, true), giay: d.getFloat32(4, true), to: d.getUint8(11) / 255, p: d.getInt16(8, true), i: kep(d.getUint8(10), 0, 88), o: new Uint8Array(buf, DAU) };
  }
  // Trả về 2048 mẫu ở 48 kHz. m: { cuoi } ba mẫu cuối của khúc trước, để chỗ nối không gợn
  function moRa(g, m) {
    const s = { p: g.p, i: g.i }, x = new Float32Array(N + 3), ra = new Float32Array(2048); if (m.cuoi) x.set(m.cuoi); for (let n = 0; n < N; n++) { buoc(s, g.o[n >> 1] >> (n & 1 ? 4 : 0) & 15); x[n + 3] = s.p / 32768; }
    for (let n = 0; n < N; n++) { ra[n * 2] = x[n + 1]; ra[n * 2 + 1] = (x[n + 1] + x[n + 2]) * .5625 - (x[n] + x[n + 3]) * .0625; } m.cuoi = x.slice(N); return ra;
  }
  return { nen, doc, moRa, CO, datSo(buf, so) { new Uint8Array(buf)[1] = so; } };
})();

// K: gui(khúc) gửi đi, khiMic(co) lúc bật hay tắt micro, treHat(giây) khi tiếng hát tới muộn quá không kịp phát
function choTiengPhong(qt, K) {
  const { cd, bao, laIOS } = qt, KHUC = 2048 / 48000, GOC = [-38, 38, -72, 72, -18, 18, -105, 105, 0]; let ra = null, vang = null, mic = null, dangXin = false, hat = null, nho = 0, henNho = 0, ruc = 0; let nghiCa = null, loa = null, henLoa = 0; const nguoi = new Map(), noi = new Map(), mocN = [], to = new Map();      // to: chỉnh to nhỏ riêng từng người, 1 là bình thường
  const phien = k => { if (laIOS && navigator.audioSession) navigator.audioSession.type = k; }, giua = ds => [...ds].sort((a, b) => a - b)[ds.length >> 1], coCo = so => cd.volume ** 1.2 * 1.25 * (to.get(so) ?? 1);

  // ---- Giây của bài đang ra tới loa trên máy này, tính theo đồng hồ của bộ âm thanh ----
  const treTrong = () => { const x = qt.xaDang; if (x?.thang) return 0; return (qt.may instanceof MayDuPhong ? 0 : TRE_DUNG_SAN / 48000) + (qt.au === qt.truc || qt.tab ? qt.treChen : 0) + (qt.tab ? (qt.mucNhe() === 2 ? .26 : .13) + .04 : 0); };
  const chay = () => { const x = qt.xaDang; return x ? !!x.chay && !x.dangMo : qt.tab ? !!qt.webTin?.chay : !qt.au.paused; };
  function doMoc() {
    if (!qt.ctx || qt.ctx.state !== 'running' || !chay()) { mocN.length = 0; return; } const m = qt.ctx.currentTime - (qt.lucBai() - treTrong()), xa = qt.tab || qt.xaDang ? 1.2 : .25;
    if (mocN.length && Math.abs(m - giua(mocN)) > xa) mocN.length = 0; mocN.push(m); if (mocN.length > (qt.tab ? 45 : 15)) mocN.shift();
  }
  const moc = () => mocN.length > 2 ? giua(mocN) : null;
  let henMoc = 0; const canMoc = co => { if (co && !henMoc) { mocN.length = 0; henMoc = setInterval(doMoc, 100); doMoc(); } else if (!co) { clearInterval(henMoc); henMoc = 0; } };

  // ---- Nghe ----
  function dungRa() {
    if (ra) return; const { ctx } = qt; ra = ctx.createDynamicsCompressor(); ra.threshold.value = -14; ra.ratio.value = 6; ra.connect(ctx.destination);
    if (qt.mucNhe() === 2) return; const n = 48000 * 1.4 | 0, b = ctx.createBuffer(2, n, 48000); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * (.5 - .35 * i / n); d[i] = l * Math.exp(-i / 48000 * 4.6) * (i < 700 ? i / 700 : 1); } }
    vang = ctx.createGain(); vang.gain.value = .2; const cv = ctx.createConvolver(); cv.buffer = b; vang.connect(cv).connect(ra);
  }
  // Người hát: phát trong bộ âm thanh của nhạc, vì phải khớp giờ với nhạc
  function cua(so) {
    let n = nguoi.get(so); if (n) return n; dungRa(); const { ctx } = qt; n = { stt: null, ke: 0, m: {}, muc: 0, luc: 0, tre: 0, dem: 0 };
    n.thang = ctx.createGain(); n.thang.gain.value = coCo(so) * 1.1; n.thang.connect(ra); if (vang) n.thang.connect(vang); nguoi.set(so, n); return n;
  }
  // Người nói: có loa riêng, đệm mỏng, không phải đợi phần đệm dày của nhạc. Phải dựng trong một cú bấm (tạo phòng, vào phòng, bật micro) thì trình duyệt mới cho kêu.
  function dungLoa() {
    if (loa) return loa; let c; try { c = new AudioContext({ latencyHint: ['interactive', .02, .04][qt.mucNhe()] ?? 'interactive', sampleRate: 48000 }); } catch { return null; }
    const x = loa = { c, ra: c.createDynamicsCompressor(), co: false }; x.ra.threshold.value = -14; x.ra.ratio.value = 6; x.ra.connect(c.destination); x.san = napVao(c, congTieng, 'noi-nhanh.js').then(() => { x.co = true; }, () => {}); c.onstatechange = () => { if (loa === x && c.state !== 'running' && c.state !== 'closed' && !henLoa && K.nguoi().some(n => n.mic || K.dangLen(n.i))) setTimeout(() => { if (loa === x && !henLoa) c.resume().catch(() => {}); }, 300); }; return x;
  }
  // Rút tai nghe hay loa trục trặc thì trình duyệt tự dừng loa này, đang có người nói thì nối lại
  const thucLoa = () => { const x = dungLoa(); clearTimeout(henLoa); henLoa = 0; if (x && x.c.state !== 'running') x.c.resume().catch(() => {}); return x; };
  function cuaNoi(so) {
    let n = noi.get(so); if (n) return n; const x = dungLoa(); if (!x) return null; const { c } = x, g = GOC[so % 9] * Math.PI / 180; n = { to: c.createGain(), khuc: c.createGain(), stt: null, ke: 0, du: .1, goc: 0, m: {}, muc: 0, luc: 0 }; n.to.gain.value = 0;
    if (qt.mucNhe() === 2) { n.phia = c.createStereoPanner(); n.phia.pan.value = Math.sin(g) * .7; } else n.phia = new PannerNode(c, { panningModel: 'HRTF', distanceModel: 'linear', rolloffFactor: 0, positionX: Math.sin(g), positionY: 0, positionZ: -Math.cos(g) });
    n.khuc.connect(n.to).connect(n.phia).connect(x.ra); noi.set(so, n); toNoi(so); return n;
  }
  // Đường nói nhanh: tiếng đi thẳng từ máy người nói, xem noi-nhanh.js
  const NN = noiNhanh({
    toi: K.toi, nguoi: K.nguoi, gui: K.guiNoi, het(i) { const n = noi.get(i); if (n) thaoLuong(n); },
    async tieng(i, luong) {
      const x = thucLoa(), n = cuaNoi(i); if (!n) return; thaoLuong(n); const h = n.the = new Audio(); h.muted = true; h.srcObject = luong; h.play().catch(() => {});      // Chrome chỉ cho tiếng chạy vào bộ âm thanh khi có một thẻ audio đang giữ luồng
      const v = n.vao = x.c.createMediaStreamSource(luong); await x.san; if (n.vao !== v) return; if (!x.co) return void v.connect(n.to);
      const k = n.cong = new AudioWorkletNode(x.c, 'cong-tieng', { channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1] }); v.connect(k).connect(n.to); k.port.onmessage = ({ data: m }) => { if (n.cong !== k || !m) return; if (n.ke > x.c.currentTime) { n.khuc.gain.setTargetAtTime(0, x.c.currentTime, .01); n.ke = 0; n.im = true; } n.muc = Math.min(1, m * 5); n.luc = performance.now(); if (n.muc > .05 && !K.dangLen(i)) giam(); };
    },
  });
  function thaoLuong(n) { n.vao?.disconnect(); if (n.cong) { n.cong.port.onmessage = null; n.cong.disconnect(); } if (n.the) { n.the.pause(); n.the.srcObject = null; } n.vao = n.cong = n.the = null; }
  // Không ai mở micro thì cho loa nói nghỉ, đỡ tốn máy
  function soat() {
    const ds = K.nguoi(); for (const i of noi.keys()) toNoi(i); NN.soat();
    if (hat || ds.some(n => (n.mic || K.dangLen(n.i)) && !(n.toi && !mic))) thucLoa(); else if (loa && !henLoa) henLoa = setTimeout(() => { henLoa = 0; loa?.c.suspend().catch(() => {}); }, 8000);
  }
  const ghiMuc = (n, to, sau) => { const lam = () => { n.muc = to; n.luc = performance.now(); }; sau > .03 ? setTimeout(lam, sau * 1000) : lam(); };
  function nhan(buf) {
    const g = TiengPhong.doc(buf); if (!g) return; if (g.loai === 1) return nhanNoi(g); const { ctx } = qt;
    const im = !ctx || ctx.state !== 'running'; if (im && performance.now() - ruc > 1500) { ruc = performance.now(); qt.banRon.add('phong'); qt.moMay()?.catch?.(() => {}); } if (!ctx) return nhanNoi(g);
    qt.banRon.add('phong'); clearTimeout(henNho); henNho = setTimeout(() => { if (!hat) { qt.banRon.delete('phong'); if (!chay()) qt.choNghi(); } }, 2500);
    const n = cua(g.so), nay = ctx.currentTime, lien = n.stt !== null && (g.stt - n.stt & 65535); if (lien === 0) return; if (n.stt !== null && lien > 60000) return void chen(n, g, 65536 - lien, nay); n.stt = g.stt;
    const m = im ? null : moc(), y = m !== null && Number.isFinite(g.giay) ? g.giay + m : null;
    let luc = y === null ? 0 : lien === 1 && n.ke && Math.abs(n.ke - y) < (g.to < .02 ? .006 : .05) ? n.ke : y;
    // Mình cũng đang hát: nghe bạn hát cùng ngay lúc tiếng tới, còn bản thu thì đặt vào đúng giây của bài
    // Tiếng tới kịp thì đợi nhạc chạy tới đúng giây ấy mới phát. Nhạc máy này chưa chạy, hoặc tiếng cứ tới muộn, thì nghe thẳng chứ không để im.
    if (K.dangHat()) { if (y === null) n.ke = 0; else { nghiCa?.(luc, TiengPhong.moRa(g, lien === 1 ? n.m : n.m = {})); n.ke = luc + KHUC; } return nhanNoi(g); }
    const kip = y !== null && luc >= nay + .01; n.dat = (n.dat || 0) + ((kip ? 1 : 0) - (n.dat || 0)) * .1; if (n.dat > .75) n.khop = true; else if (n.dat < .4) n.khop = false;
    if (y !== null) { n.dem++; if (!kip) { n.tre = Math.max(n.tre, nay - luc); n.muon = (n.muon || 0) + 1; } if (n.dem >= 40) { if (n.muon > 12) K.treHat?.(n.tre); n.dem = n.muon = n.tre = 0; } }
    if (!n.khop) { n.ke = 0; return nhanNoi(g); } if (!kip) { n.ke = 0; return; }
    const v = TiengPhong.moRa(g, lien === 1 ? n.m : n.m = {}); if (luc !== n.ke) for (let i = 0; i < 160; i++) v[i] *= i / 160;
    luc = Math.round(luc * 48000) / 48000; const b = ctx.createBuffer(1, 2048, 48000); b.copyToChannel(v, 0); const s = new AudioBufferSourceNode(ctx, { buffer: b }); s.connect(n.thang); s.start(luc); n.ke = luc + KHUC; ghiMuc(n, g.to, luc - nay);
    n.den = performance.now() + (luc - nay) * 1000 + 350; toNoi(g.so);
  }
  // Tiếng hát đã khớp với nhạc thì tắt tiếng đi thẳng của người đó, kẻo nghe hai lần. Hết hát, hoặc nhạc dừng để nói chuyện, thì tự mở lại.
  function toNoi(so) {
    const k = noi.get(so); if (!k) return; const n = nguoi.get(so), con = (n?.den || 0) - performance.now(), v = K.cam(so) || con > 0 ? 0 : coCo(so); if (k.dich !== v) { k.dich = v; const t = k.to.context.currentTime; k.to.gain.cancelScheduledValues(t); k.to.gain.setTargetAtTime(v, t, .02); }
    if (con > 0 && !n.hen) n.hen = setTimeout(() => { n.hen = 0; toNoi(so); }, con + 5);
  }
  // Tiếng nói gửi từng khúc: chỉ còn dùng lúc đường nhanh chưa nối xong hoặc bên kia là bản cũ
  function nhanNoi(g) {
    if (K.cam(g.so) || NN.dangToi(g.so)) return; const x = thucLoa(), n = x && cuaNoi(g.so); if (!n || x.c.state !== 'running') return; const nay = x.c.currentTime, lien = n.stt !== null && (g.stt - n.stt & 65535); if (lien === 0) return;
    if (n.im) { n.im = false; n.khuc.gain.cancelScheduledValues(0); n.khuc.gain.value = 1; }      // đường nhanh vừa đứt, quay lại gửi từng khúc
    const phat = (v, luc) => { const b = x.c.createBuffer(1, 2048, 48000), s = new AudioBufferSourceNode(x.c, { buffer: b }); b.copyToChannel(v, 0); s.connect(n.khuc); s.start(Math.round(luc * 48000) / 48000); };
    if (n.stt !== null && lien > 60000) { const d = 65536 - lien, luc = d < 12 && n.ke ? n.ke - (d + 1) * KHUC : 0; if (luc >= n.goc + .001 && luc > nay + .008) phat(TiengPhong.moRa(g, {}), luc); return; }      // đi đường vòng nên tới sau khúc kế nó, chỗ của nó chưa phát thì chen vào
    const v = TiengPhong.moRa(g, lien === 1 ? n.m : n.m = {}); let luc = lien && lien < 12 ? n.ke + (lien - 1) * KHUC : 0;
    if (luc && luc < nay + .012) n.du = Math.min(.4, n.du + .05); else n.du = Math.max(.1, n.du - .0008);      // mạng chập chờn thì để dành nhiều tiếng hơn, êm lại thì bớt dần
    // Bắt đầu một câu thì hai khúc trước đó tới cùng lúc, chúng chính là phần để dành nên không phải chờ thêm
    if (luc < nay + .012 || luc > nay + .8) { luc = n.goc = nay + (lien && lien < 12 ? n.du : Math.max(.02, n.du - 2 * KHUC)); for (let i = 0; i < 160; i++) v[i] *= i / 160; }
    phat(v, luc); n.ke = luc + KHUC; n.stt = g.stt; ghiMuc(n, g.to, luc - nay); if (!K.dangLen(g.so)) giam();
  }

  // Khúc đi đường vòng nên tới sau khúc kế nó: chỗ của nó chưa phát tới thì vẫn chen vào được
  function chen(n, g, d, nay) {
    if (g.loai === 2 && K.dangHat()) { const m = moc(); if (m !== null && Number.isFinite(g.giay)) nghiCa?.(g.giay + m, TiengPhong.moRa(g, {})); return; }
    let luc = 0; { const m = moc(); if (m !== null && Number.isFinite(g.giay)) luc = g.giay + m; }
    if (luc < nay + .008 || luc > nay + 4) return; const b = qt.ctx.createBuffer(1, 2048, 48000); b.copyToChannel(TiengPhong.moRa(g, {}), 0); const s = new AudioBufferSourceNode(qt.ctx, { buffer: b }); s.connect(n.thang); s.start(Math.round(luc * 48000) / 48000);
  }
  // Có người nói thì nhạc nhỏ lại một chút, nói xong thì to lại
  function giam() { const v = cd.volume; if (!nho && !qt.banRon.has('tat')) { qt.may?.volume?.gain.setTargetAtTime((v * .62) ** 2, qt.ctx.currentTime, .08); if (qt.xaDang?.thang) qt.yt().datVolume(v * .62); } clearTimeout(nho); nho = setTimeout(() => { nho = 0; if (!qt.banRon.has('tat')) { qt.may?.volume?.gain.setTargetAtTime(v === cd.volume ? v * v : cd.volume ** 2, qt.ctx.currentTime, .3); if (qt.xaDang?.thang) qt.yt().datVolume(cd.volume); } }, 1400); }
  qt.$('volume').addEventListener('input', () => { for (const [so, n] of nguoi) n.thang.gain.value = coCo(so) * 1.1; for (const i of noi.keys()) toNoi(i); });

  // ---- Nói ----
  // Tự nhận ra lúc nào đang nói: to hơn hẳn tiếng ồn trong phòng. Gửi kèm hai khúc ngay trước đó để không mất chữ đầu.
  async function batMic() {
    if (mic || dangXin) return !!mic; if (!navigator.mediaDevices?.getUserMedia) { bao(T('Trình duyệt này không cho dùng micro.')); return false; } const loaNay = thucLoa(); if (!loaNay) return false; dangXin = true; let luong; phien('play-and-record');
    try { luong = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1, latency: 0 } }); await loaNay.san; }
    catch (e) { phien('playback'); bao(e.name === 'NotFoundError' ? T('Không thấy micro nào. Cắm micro hoặc tai nghe có micro rồi thử lại.') : T('Chưa được phép dùng micro. Cho phép trong cài đặt của máy rồi thử lại.')); return false; }
    finally { dangXin = false; }
    const ctx = loaNay.c, tat = () => luong.getTracks().forEach(t => t.stop()); if (!K.con()) { tat(); phien('playback'); return false; } const vao = ctx.createMediaStreamSource(luong), cam = new GainNode(ctx, { gain: 0 }); let nut; try { nut = new AudioWorkletNode(ctx, 'thu-noi', { channelCount: 1, channelCountMode: 'explicit' }); } catch { tat(); phien('playback'); bao(T('Trình duyệt này không thu âm được. Thử trong ứng dụng Quanh tai hoặc Chrome.')); return false; }
    vao.connect(nut).connect(cam).connect(ctx.destination); const s = {}, m = mic = { duong: luong.getAudioTracks()[0], muc: 0, stt: Math.random() * 60000 | 0, bo() { nut.port.onmessage = null; nut.port.postMessage('thoi'); for (const n of [vao, nut, cam]) n.disconnect(); tat(); phien('playback'); } }; let on = .004, con = 0; const cho = [];
    nut.port.onmessage = ({ data: d }) => {
      let e = 0; for (let i = 0; i < 2048; i += 2) e += d[i] * d[i]; const r = Math.sqrt(e / 1024); on += (r - on) * (r < on ? .2 : .004); const noi = r > Math.max(.006, on * 2.6); if (noi) con = 14; else if (con) con--; m.stt++; const to = Math.min(1, r * 6);
      m.muc = con ? to : 0; m.luc = performance.now(); if (NN.phuHet()) { cho.length = 0; return; } if (con) { while (cho.length) K.gui(cho.shift()); K.gui(TiengPhong.nen(d, s, 1, m.stt, NaN, to)); } else { cho.push(TiengPhong.nen(d, s, 1, m.stt, NaN, to)); if (cho.length > 2) cho.shift(); }
    };
    luong.getTracks()[0].onended = () => { if (mic === m) { tatMic(); bao(T('Micro vừa bị ngắt.')); } }; giuNoi = false; datTieng(); NN.datMic(m.duong); K.khiMic(true); soat(); return true;
  }
  function tatMic() { if (!mic) return; const m = mic; mic = null; NN.datMic(null); m.bo(); K.khiMic(false); soat(); }

  // ---- Hát: karaoke.js đưa tiếng micro sang đây ----
  // v, to, tre: khúc đã nâng tiếng và thêm hiệu ứng, xem giong-hat.js
  function khucHat(t, { v, to, tre }) {
    if (!hat) return; const m = moc(); hat.muc = to; hat.luc = performance.now(); hat.stt++; if (m === null) { if (!NN.phuHet() && hat.muc > .06) K.gui(TiengPhong.nen(v, hat.s, 1, hat.stt, NaN, hat.muc)); return; } const { ctx } = qt; K.gui(TiengPhong.nen(v, hat.s, 2, hat.stt, t - .03 - tre - (m + (ctx.outputLatency || ctx.baseLatency || 0)), hat.muc));
  }
  // ---- Giữ phím để nói ----
  // Micro vẫn mở nhưng tắt tiếng, giữ phím thì mới có tiếng đi. Nhả phím thì đợi thêm một chút cho khỏi cụt chữ cuối.
  let giuNoi = false, henNha = 0; const datTieng = () => { const t = mic?.duong; if (t) t.enabled = !cd.giuNoi || giuNoi; };
  function giu(co) { clearTimeout(henNha); if (co) { giuNoi = true; datTieng(); K.doiGiu(); } else henNha = setTimeout(() => { giuNoi = false; datTieng(); K.doiGiu(); }, 180); }
  const tuoi = (o, ms = 220) => o && performance.now() - o.luc < ms ? o.muc : 0;
  return {
    nhan, batMic, tatMic, soat, chuanBi: () => { thucLoa(); }, nhanDuong: NN.nhan, phu: NN.phu, lamLai: NN.lamLai, tre: NN.tre, giu, datTieng, get dangGiu() { return giuNoi; }, toCua: so => to.get(so) ?? 1, datTo(so, v) { to.set(so, v); const n = nguoi.get(so); if (n) n.thang.gain.value = coCo(so) * 1.1; toNoi(so); }, khucHat, canMoc, thuHat(f) { nghiCa = f; }, get mic() { return !!mic; }, get dangXin() { return dangXin; },
    // Lúc hát thì tiếng micro cũng đi đường nhanh: bạn song ca nghe nhau liền, và lúc nhạc chưa chạy cả phòng vẫn nghe mình nói
    batHat(co, duong) { hat = co ? { s: {}, stt: Math.random() * 60000 | 0, muc: 0, luc: 0 } : null; NN.datMic(hat && duong || null); soat(); }, muc: so => Math.max(tuoi(nguoi.get(so)), tuoi(noi.get(so))), mucToi: () => hat ? tuoi(hat) : tuoi(mic),
    boNguoi(so) { const n = nguoi.get(so), k = noi.get(so); if (n) { nguoi.delete(so); n.thang.disconnect(); } if (k) { noi.delete(so); thaoLuong(k); k.to.disconnect(); k.phia.disconnect(); } }, dong() { tatMic(); to.clear(); hat = null; canMoc(false); NN.dong(); for (const so of [...nguoi.keys(), ...noi.keys()]) this.boNguoi(so); clearTimeout(henLoa); henLoa = 0; loa?.c.close().catch(() => {}); loa = null; }, thu: { moc, treTrong, nguoi, noi, get ra() { return ra; }, get raNoi() { return loa?.ra; }, nhanh: NN.thu, NN },
  };
}
