'use strict';
/*
  Tiếng người trong phòng nghe chung: nói chuyện và hát karaoke.
  Tiếng được nén rồi gửi theo từng khúc 43 ms trên kênh "hat" của đường nối sẵn có (nghe-chung.js), không qua cuộc gọi của trình duyệt. Nhờ vậy điện thoại không bị chuyển sang tiếng cuộc gọi, nhạc vẫn đủ hai kênh, và câu hát rơi đúng chỗ của bài trên mọi máy.
  Nói: tới đâu phát tới đó, trễ chừng 0,2 giây, mỗi người ở một phía quanh đầu. Im lặng thì không gửi gì.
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
  const { cd, bao, laIOS } = qt, KHUC = 2048 / 48000, GOC = [-38, 38, -72, 72, -18, 18, -105, 105, 0]; let ra = null, vang = null, mic = null, dangXin = false, hat = null, nho = 0, henNho = 0, ruc = 0; let nghiCa = null; const nguoi = new Map(), mocN = [];
  const phien = k => { if (laIOS && navigator.audioSession) navigator.audioSession.type = k; }, giua = ds => [...ds].sort((a, b) => a - b)[ds.length >> 1], coCo = () => cd.volume ** 1.2 * 1.25;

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
  function cua(so) {
    let n = nguoi.get(so); if (n) return n; dungRa(); const { ctx } = qt, to = ctx.createGain(); n = { to, stt: null, ke: 0, du: .13, goc: 0, m: {}, muc: 0, luc: 0, tre: 0, dem: 0 }; to.gain.value = coCo();
    if (qt.mucNhe() === 2) { n.phia = ctx.createStereoPanner(); n.phia.pan.value = Math.sin(GOC[so % 9] * Math.PI / 180) * .7; } else { const g = GOC[so % 9] * Math.PI / 180; n.phia = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'linear', rolloffFactor: 0, positionX: Math.sin(g), positionY: 0, positionZ: -Math.cos(g) }); }
    to.connect(n.phia).connect(ra); n.thang = ctx.createGain(); n.thang.gain.value = coCo() * 1.1; n.thang.connect(ra); if (vang) n.thang.connect(vang); nguoi.set(so, n); return n;
  }
  const ghiMuc = (n, to, sau) => { const lam = () => { n.muc = to; n.luc = performance.now(); }; sau > .03 ? setTimeout(lam, sau * 1000) : lam(); };
  function nhan(buf) {
    const g = TiengPhong.doc(buf); if (!g) return; const { ctx } = qt;
    if (!ctx || ctx.state !== 'running') { if (performance.now() - ruc > 1500) { ruc = performance.now(); qt.banRon.add('phong'); qt.moMay()?.catch?.(() => {}); } if (!ctx) return; }
    qt.banRon.add('phong'); clearTimeout(henNho); henNho = setTimeout(() => { if (!mic && !hat) { qt.banRon.delete('phong'); if (!chay()) qt.choNghi(); } }, 2500);
    const n = cua(g.so), nay = ctx.currentTime, lien = n.stt !== null && (g.stt - n.stt & 65535); if (lien === 0) return; if (n.stt !== null && lien > 60000) return void chen(n, g, 65536 - lien, nay); const v = TiengPhong.moRa(g, lien === 1 ? n.m : n.m = {});
    let luc; if (g.loai === 1) {
      luc = lien && lien < 12 ? n.ke + (lien - 1) * KHUC : 0; if (luc && luc < nay + .015) n.du = Math.min(.42, n.du + .06); else n.du = Math.max(.13, n.du - .00025);      // mạng chập chờn thì để dành nhiều tiếng hơn, êm lại thì bớt dần
      if (luc < nay + .015 || luc > nay + .8) { luc = n.goc = nay + n.du; n.moi = true; } giam();
    } else {
      const m = moc(); if (m === null || !Number.isFinite(g.giay)) return; const y = g.giay + m; luc = lien === 1 && n.ke && Math.abs(n.ke - y) < (g.to < .02 ? .006 : .05) ? n.ke : y; if (luc !== n.ke) n.moi = true;
      if (K.dangHat()) { n.stt = g.stt; n.ke = luc + KHUC; n.moi = false; ghiMuc(n, g.to, 0); nghiCa?.(luc, v); return; }      // mình cũng đang hát: tiếng bạn hát cùng tới trễ nên không phát ra, chỉ đưa vào bản thu
      n.dem++; if (luc < nay + .01) { n.tre = Math.max(n.tre, nay - luc); n.muon = (n.muon || 0) + 1; } if (n.dem >= 40) { if (n.muon > 12) K.treHat?.(n.tre); n.dem = n.muon = n.tre = 0; } if (luc < nay + .005) { n.stt = g.stt; n.ke = 0; return; }
    }
    if (n.moi) { n.moi = false; for (let i = 0; i < 160; i++) v[i] *= i / 160; }
    luc = Math.round(luc * 48000) / 48000; const b = ctx.createBuffer(1, 2048, 48000); b.copyToChannel(v, 0); const s = new AudioBufferSourceNode(ctx, { buffer: b }); s.connect(g.loai === 1 ? n.to : n.thang); s.start(luc); n.ke = luc + KHUC; n.stt = g.stt; n.loai = g.loai; ghiMuc(n, g.to, luc - nay); K.khiNoi?.(g.so);
  }
  // Khúc đi đường vòng nên tới sau khúc kế nó: chỗ của nó chưa phát tới thì vẫn chen vào được
  function chen(n, g, d, nay) {
    if (g.loai === 2 && K.dangHat()) { const m = moc(); if (m !== null && Number.isFinite(g.giay)) nghiCa?.(g.giay + m, TiengPhong.moRa(g, {})); return; }
    let luc = 0; if (g.loai === 2) { const m = moc(); if (m !== null && Number.isFinite(g.giay)) luc = g.giay + m; } else if (d < 12 && n.ke) { luc = n.ke - (d + 1) * KHUC; if (luc < n.goc + .001) return; }
    if (luc < nay + .008 || luc > nay + 4) return; const b = qt.ctx.createBuffer(1, 2048, 48000); b.copyToChannel(TiengPhong.moRa(g, {}), 0); const s = new AudioBufferSourceNode(qt.ctx, { buffer: b }); s.connect(g.loai === 1 ? n.to : n.thang); s.start(Math.round(luc * 48000) / 48000);
  }
  // Có người nói thì nhạc nhỏ lại một chút, nói xong thì to lại
  function giam() { const v = cd.volume; if (!nho && !qt.banRon.has('tat')) { qt.may?.volume?.gain.setTargetAtTime((v * .62) ** 2, qt.ctx.currentTime, .08); if (qt.xaDang?.thang) qt.yt().datVolume(v * .62); } clearTimeout(nho); nho = setTimeout(() => { nho = 0; if (!qt.banRon.has('tat')) { qt.may?.volume?.gain.setTargetAtTime(v === cd.volume ? v * v : cd.volume ** 2, qt.ctx.currentTime, .3); if (qt.xaDang?.thang) qt.yt().datVolume(cd.volume); } }, 1400); }
  qt.$('volume').addEventListener('input', () => { for (const n of nguoi.values()) { n.to.gain.value = coCo(); n.thang.gain.value = coCo() * 1.1; } });

  // ---- Nói ----
  // Tự nhận ra lúc nào đang nói: to hơn hẳn tiếng ồn trong phòng. Gửi kèm hai khúc ngay trước đó để không mất chữ đầu.
  async function batMic() {
    if (mic || dangXin) return !!mic; if (!navigator.mediaDevices?.getUserMedia) { bao(T('Trình duyệt này không cho dùng micro.')); return false; } dangXin = true; let luong; phien('play-and-record');
    try { luong = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); qt.banRon.add('phong'); await qt.moMay(); }
    catch (e) { phien('playback'); bao(e.name === 'NotFoundError' ? T('Không thấy micro nào. Cắm micro hoặc tai nghe có micro rồi thử lại.') : T('Chưa được phép dùng micro. Cho phép trong cài đặt của máy rồi thử lại.')); return false; }
    finally { dangXin = false; }
    const { ctx } = qt, tat = () => luong.getTracks().forEach(t => t.stop()); if (!K.con()) { tat(); phien('playback'); return false; } const vao = ctx.createMediaStreamSource(luong), cam = new GainNode(ctx, { gain: 0 }); let nut; try { nut = new AudioWorkletNode(ctx, 'quanh-tai-thu', { channelCount: 1, channelCountMode: 'explicit' }); } catch { tat(); phien('playback'); bao(T('Trình duyệt này không thu âm được. Thử trong ứng dụng Quanh tai hoặc Chrome.')); return false; }
    vao.connect(nut).connect(cam).connect(ctx.destination); const s = {}, m = mic = { muc: 0, stt: Math.random() * 60000 | 0, bo() { nut.port.onmessage = null; nut.port.postMessage('thoi'); for (const n of [vao, nut, cam]) n.disconnect(); tat(); phien('playback'); } }; let on = .004, con = 0; const cho = [];
    nut.port.onmessage = ({ data: { d } }) => {
      let e = 0; for (let i = 0; i < 2048; i += 2) e += d[i] * d[i]; const r = Math.sqrt(e / 1024); on += (r - on) * (r < on ? .2 : .004); const noi = r > Math.max(.006, on * 2.6); if (noi) con = 14; else if (con) con--; m.stt++; const to = Math.min(1, r * 6);
      m.muc = con ? to : 0; m.luc = performance.now(); if (con) { while (cho.length) K.gui(cho.shift()); K.gui(TiengPhong.nen(d, s, 1, m.stt, NaN, to)); } else { cho.push(TiengPhong.nen(d, s, 1, m.stt, NaN, to)); if (cho.length > 2) cho.shift(); }
    };
    luong.getTracks()[0].onended = () => { if (mic === m) { tatMic(); bao(T('Micro vừa bị ngắt.')); } }; K.khiMic(true); return true;
  }
  function tatMic() { if (!mic) return; const m = mic; mic = null; m.bo(); K.khiMic(false); qt.banRon.delete('phong'); if (!chay()) qt.choNghi(); }

  // ---- Hát: karaoke.js đưa tiếng micro sang đây ----
  // v, to, tre: khúc đã nâng tiếng và thêm hiệu ứng, xem giong-hat.js
  function khucHat(t, { v, to, tre }) {
    if (!hat) return; const m = moc(); hat.muc = to; hat.luc = performance.now(); hat.stt++; if (m === null) return; const { ctx } = qt; K.gui(TiengPhong.nen(v, hat.s, 2, hat.stt, t - .03 - tre - (m + (ctx.outputLatency || ctx.baseLatency || 0)), hat.muc));
  }
  const tuoi = (o, ms = 220) => o && performance.now() - o.luc < ms ? o.muc : 0;
  return {
    nhan, batMic, tatMic, khucHat, canMoc, thuHat(f) { nghiCa = f; }, get mic() { return !!mic; }, get dangXin() { return dangXin; },
    batHat(co) { hat = co ? { s: {}, stt: Math.random() * 60000 | 0, muc: 0, luc: 0 } : null; }, muc: so => tuoi(nguoi.get(so)), mucToi: () => hat ? tuoi(hat) : tuoi(mic),
    boNguoi(so) { const n = nguoi.get(so); if (n) { nguoi.delete(so); n.to.disconnect(); n.thang.disconnect(); n.phia.disconnect(); } }, dong() { tatMic(); hat = null; canMoc(false); for (const so of [...nguoi.keys()]) this.boNguoi(so); }, thu: { moc, treTrong, nguoi, get ra() { return ra; } },
  };
}
