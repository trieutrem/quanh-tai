'use strict';
/*
  Nghe chung: chủ phòng phát bài nào, mọi người nghe đúng giây đó của bài.
  File nhạc đi thẳng từ máy chủ phòng sang máy bạn bè (WebRTC, có mã hóa). Máy chủ PeerJS chỉ giúp hai bên tìm thấy nhau lúc đầu.
  Mỗi máy đo xem đồng hồ của mình lệch chủ phòng bao nhiêu, rồi chỉnh bài nhanh chậm một chút cho khớp.
*/
const TRANG_WEB = 'https://trieutrem.github.io/quanh-tai/';

// Mã 10 ký tự: KT, rồi 8 chữ và số ngẫu nhiên. Bỏ I, L, O, 0, 1 vì đọc cho nhau nghe hay nhầm.
const MA = {
  CHU: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  moi() { for (;;) { const s = Array.from(crypto.getRandomValues(new Uint32Array(8)), v => MA.CHU[v % 31]).join(''); if (/\d/.test(s) && /[A-Z]/.test(s)) return `KT-${s}`; } },
  // Tìm mã trong thứ người dùng gõ hoặc dán vào: mã trần, link, hay cả câu nhắn có mã
  doc(s) {
    const m = /(?:^|[^a-z0-9])KT-([a-z0-9]{8})(?![a-z0-9])/i.exec(s) || /^\s*KT([a-z0-9]{8})\s*$/i.exec(s);
    return m ? `KT-${m[1].toUpperCase()}` : (/phong=([a-z0-9]{10})\s*$/.exec(s) || [])[1] || '';   // dòng sau: link của bản 2.3.0
  },
  // Ô nhập: chữ KT- in sẵn bên ngoài, người dùng chỉ gõ 8 ký tự sau
  o(o, nut) {
    o.oninput = () => { const v = o.value, m = MA.doc(v); o.value = m.startsWith('KT-') ? m.slice(3) : /phong=/.test(v) ? v : v.replace(/^\s*KT\s*-/i, '').replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 8); };
    o.onkeydown = e => { if (e.key === 'Enter') nut.click(); };
    return () => MA.doc(/phong=/.test(o.value) ? o.value : `KT-${o.value}`);
  },
};
async function chepChu(chu) {
  try { await navigator.clipboard.writeText(chu); return true; } catch { /* trang không được phép thì thử cách cũ */ }
  const o = document.createElement('textarea'); o.value = chu; o.style.cssText = 'position:fixed;opacity:0'; document.body.append(o); o.select();
  const duoc = document.execCommand('copy'); o.remove(); return duoc;
}

// Người chuyển lời lúc hai máy chưa nối được với nhau
class TongDai {
  constructor(id, khiTin, the) { this.id = id; this.khiTin = khiTin; this.the = the || Math.random().toString(36).slice(2); this.dongRoi = false; }
  mo() {
    return new Promise((ok, loi) => {
      const ws = this.ws = new WebSocket(`wss://0.peerjs.com/peerjs?key=peerjs&id=${this.id}&token=${this.the}&version=1.5.4`), het = setTimeout(() => { loi(new Error('cham')); ws.close(); }, 12000);
      let vao = false;
      ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.type === 'OPEN') { vao = true; clearTimeout(het); clearInterval(this.nhip); this.nhip = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000); ok(); }
        else if (m.type === 'ID-TAKEN' || m.type === 'ERROR') { clearTimeout(het); loi(new Error(m.type)); }
        else this.khiTin(m);
      };
      ws.onclose = () => { clearTimeout(het); clearInterval(this.nhip); loi(new Error('dut')); if (vao && !this.dongRoi) setTimeout(() => this.moLai(), 3000); };
    });
  }
  moLai() { if (!this.dongRoi) this.mo().catch(() => setTimeout(() => this.moLai(), 6000)); }   // rớt mạng thì thử tới khi có lại
  gui(type, dst, payload) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ type, dst, payload })); }
  dong() { this.dongRoi = true; clearInterval(this.nhip); this.ws?.close(); }
}

// Tiếng gửi thẳng mặc định là một kênh, 32 kbps. Đổi thành hai kênh, 256 kbps, không thì mất hết 8D.
const tiengDep = sdp => {
  const so = (/a=rtpmap:(\d+) opus\/48000/i.exec(sdp) || [])[1];
  return so ? sdp.replace(new RegExp(`(a=fmtp:${so} )([^\\r\\n]*)`), (d, dau, t) => dau + t.split(';').filter(x => x && !/stereo|maxaverage/.test(x)).concat('stereo=1', 'sprop-stereo=1', 'maxaveragebitrate=256000').join(';')) : sdp;
};

// Một đường nối thẳng giữa hai máy: tin là lời nhắn ngắn, file là nhạc.
// tieng (nghe-youtube.js): 'nhan' là chờ nhận tiếng, còn là một luồng tiếng thì gửi luồng đó đi.
class DayNoi {
  constructor(dai, ban, khi, chuDong, tieng) {
    this.dai = dai; this.ban = ban; this.khi = khi; this.cho = []; this.xong = false;
    this.ma = `dc_${Math.random().toString(36).slice(2, 12)}`;
    const pc = this.pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] });
    pc.onicecandidate = e => e.candidate && this.bao('CANDIDATE', { candidate: e.candidate });
    pc.onconnectionstatechange = () => {
      clearTimeout(this.henMat);
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.mat();
      else if (pc.connectionState === 'disconnected') this.henMat = setTimeout(() => this.mat(), 8000);
    };
    if (tieng === 'nhan') { pc.addTransceiver('audio', { direction: 'recvonly' }); pc.ontrack = e => khi.tieng(e.track, e.receiver); } else if (tieng) pc.addTrack(tieng);
    const nhanKenh = c => {
      c.binaryType = 'arraybuffer'; this[c.label] = c;
      c.onmessage = e => typeof e.data === 'string' ? khi.tin(JSON.parse(e.data)) : khi.khuc(e.data);
      c.onclose = () => this.mat();
      c.onopen = () => { if (!this.daMo && this.tin?.readyState === 'open' && this.file?.readyState === 'open') { this.daMo = true; khi.mo(); } };
    };
    if (chuDong) { nhanKenh(pc.createDataChannel('tin')); nhanKenh(pc.createDataChannel('file')); this.chao(); } else pc.ondatachannel = e => { nhanKenh(e.channel); if (e.channel.readyState === 'open') e.channel.onopen(); };
  }
  // Máy chủ PeerJS chỉ chuyển những tin đúng khuôn của nó, sai khuôn là nó cắt đường dây
  bao(type, them) { this.dai.gui(type, this.ban, { ...them, type: 'data', connectionId: this.ma }); }
  async dat(m) { await this.pc.setLocalDescription({ type: m.type, sdp: tiengDep(m.sdp) }); }
  async chao() { await this.dat(await this.pc.createOffer()); this.bao('OFFER', { sdp: this.pc.localDescription, label: this.ma, reliable: true, serialization: 'binary' }); }
  async nhan({ type, payload }) {
    const { pc } = this;
    try {
      if (type === 'CANDIDATE') { if (!pc.remoteDescription) return void this.cho.push(payload.candidate); await pc.addIceCandidate(payload.candidate); return; }
      await pc.setRemoteDescription(payload.sdp);
      for (const c of this.cho.splice(0)) await pc.addIceCandidate(c);
      if (type === 'OFFER') { await this.dat(await pc.createAnswer()); this.ma = payload.connectionId; this.bao('ANSWER', { sdp: pc.localDescription }); }
    } catch (e) { console.warn('Nối máy:', e); }
  }
  gui(m) { if (this.tin?.readyState === 'open') this.tin.send(JSON.stringify(m)); }
  mat() { if (this.xong) return; this.xong = true; clearTimeout(this.henMat); this.pc.close(); this.khi.mat(); }
}

function cheNgheChung(qt) {
  const { $ } = qt, TOI_DA = 8;
  const dungDuoc = window.top === window && !!window.RTCPeerConnection;     // trang nhúng trong claude.ai không được mở kết nối
  let phong = null, moi = '';                                               // moi: mã phòng trong link vừa mở
  const linkCua = ma => `${/^https?:$/.test(location.protocol) ? location.origin + location.pathname : TRANG_WEB}#phong=${ma}`;
  const treMay = () => (qt.au === qt.truc && qt.ctx ? (qt.ctx.outputLatency || qt.ctx.baseLatency || 0) + qt.treChen : 0);
  const khach = () => !!phong && !phong.chu;

  // ================= Chủ phòng =================
  async function tao() {
    if (phong) return;
    const p = phong = { chu: true, ma: MA.moi(), ds: new Map(), chu_: 'Đang mở phòng' }; ve();
    p.dai = new TongDai(`quanh-tai-${p.ma}`, m => {
      if (m.type === 'OFFER') {
        if (p.ds.size >= TOI_DA) return p.dai.gui('ANSWER', m.src, { sdp: { type: 'answer', sdp: 'day' }, type: 'data', connectionId: m.payload.connectionId });
        const k = { co: new Set(), hang: Promise.resolve(), tien: null };
        k.day = new DayNoi(p.dai, m.src, {
          mo() { k.mo = true; baoSo(); if (qt.dang?.blob) { guiBai(k, qt.dang); nhip(); } guiKe(); ve(); },
          tin(t) { if (t.k === 'ping') k.day.gui({ k: 'pong', t: t.t, h: performance.now() }); else if (t.k === 'co') { k.co.add(t.id); k.tien = null; nhip(); ve(); p.kiem?.(); guiKe(); } },
          khuc() { }, mat() { p.ds.delete(m.src); baoSo(); ve(); p.kiem?.(); },
        }, false);
        p.ds.set(m.src, k);
      }
      p.ds.get(m.src)?.day.nhan(m);
    });
    try { await p.dai.mo(); if (phong !== p) return p.dai.dong(); p.san = true; p.henNhip = setInterval(nhip, 2000); }
    catch { if (phong === p) { dong(); qt.bao('Không mở được phòng. Kiểm tra mạng rồi thử lại.'); } }
    ve();
  }
  const cacKhach = () => phong?.chu ? [...phong.ds.values()].filter(k => k.mo) : [];
  const baoSo = () => { for (const k of cacKhach()) k.day.gui({ k: 'so', n: cacKhach().length + 1 }); };
  function nhip() {
    const b = qt.dang; if (!b) return;
    const m = { k: 'nhip', id: b.id, chay: !qt.au.paused && !phong.dangCho, luc: qt.au.currentTime, t: performance.now(), tre: treMay() };
    for (const k of cacKhach()) k.day.gui(m);
  }
  // Mỗi người nhận lần lượt từng bài. Bài không còn cần nữa thì bỏ giữa chừng.
  const canGui = b => b === qt.dang || b === qt.baiKe();
  function guiBai(k, b) {
    if (k.co.has(b.id) || k.dangGui === b.id) return;
    k.dangGui = b.id;
    k.hang = k.hang.then(async () => {
      if (k.co.has(b.id) || k.day.xong || !canGui(b)) return;
      const f = k.day.file, KHUC = 32768, LO = 8 * KHUC; f.bufferedAmountLowThreshold = 4 * LO;
      f.send(JSON.stringify({ k: 'bai', id: b.id, ten: b.ten, caSi: b.caSi, dai: b.dai, kieu: b.blob.type, co: b.blob.size }));
      for (let o = 0; o < b.blob.size; o += LO) {
        if (k.day.xong) return;
        if (!canGui(b)) return f.send(JSON.stringify({ k: 'bo', id: b.id }));
        const lo = await b.blob.slice(o, o + LO).arrayBuffer();
        for (let i = 0; i < lo.byteLength; i += KHUC) f.send(lo.slice(i, i + KHUC));
        if (b === qt.dang) { k.tien = Math.max(0, o - f.bufferedAmount) / b.blob.size; veTin(); }
        if (f.bufferedAmount > 8 * LO) await new Promise(ok => { f.onbufferedamountlow = ok; const h = setInterval(() => { if (k.day.xong) ok(); }, 500); setTimeout(() => clearInterval(h), 60000); });
      }
      f.send(JSON.stringify({ k: 'het', id: b.id }));
    }).catch(() => {}).finally(() => { if (k.dangGui === b.id) k.dangGui = null; });
  }
  function guiKe() {                                        // gửi trước bài kế để lúc sang bài không ai phải chờ
    const b = qt.dang && qt.baiKe(); if (!b?.blob || b === qt.dang) return;
    for (const k of cacKhach()) if (k.co.has(qt.dang.id)) guiBai(k, b);
  }
  // Sang bài mới: đợi mọi người nhận xong bài rồi cùng phát
  async function cho(b) {
    if (!phong?.chu) return;
    const p = phong, thieu = () => cacKhach().filter(k => !k.co.has(b.id)); if (!thieu().length) return;
    p.dangCho = true; for (const k of thieu()) guiBai(k, b); nhip(); ve();
    await new Promise(ok => { const h = setTimeout(ok, 30000); p.kiem = () => { if (!thieu().length || qt.dang !== b) { clearTimeout(h); ok(); } }; p.phatLuon = () => { clearTimeout(h); ok(); }; });
    p.dangCho = false; p.kiem = p.phatLuon = null; ve();
  }
  for (const a of qt.cacThe) for (const k of ['play', 'pause', 'seeked']) a.addEventListener(k, () => { if (phong?.chu && a === qt.au) { nhip(); if (k === 'play') guiKe(); } });

  // ================= Khách =================
  async function vao(ma) {
    if (phong || !ma) return ma ? undefined : qt.bao('Mã phòng có đủ 8 ký tự sau chữ KT-. Bạn xem lại mã nhé.');
    $('bao').hidden = true; qt.thoiXa(); qt.ngungTab(); qt.dungNhac(); qt.moMay();                              // mở loa ngay trong lần chạm này, lát nữa bài mới tự phát được
    const p = phong = { chu: false, ma, kho: new Map(), do_: [], moc: [], mau: [], lech: null, bu: .05, nghi: 0, chinh: 0, so: 0, chu_: 'Đang tìm phòng' }; ve();
    let gom = null, chuId = `quanh-tai-${ma}`;
    const hong = chu => { if (phong !== p) return; dong(); qt.bao(chu); };
    p.dai = new TongDai(`quanh-tai-k-${MA.moi()}`, m => {
      if (m.type === 'EXPIRE' && !p.mo) return hong(/^KT/.test(ma) ? `Không thấy phòng ${ma}. Xem lại mã, hoặc chủ phòng đã đóng phòng.` : 'Phòng này không còn mở.');
      if (m.src !== chuId) return;
      if (m.payload?.sdp?.sdp === 'day') return hong('Phòng đã đủ người.');
      p.day?.nhan(m);
    });
    try { await p.dai.mo(); } catch { return hong('Không vào được phòng. Kiểm tra mạng rồi thử lại.'); }
    if (phong !== p) return p.dai.dong();
    p.day = new DayNoi(p.dai, chuId, {
      mo() { p.mo = true; p.chu_ = ''; p.dai.dong(); for (let i = 0; i < 6; i++) setTimeout(ping, i * 150); p.ping = setInterval(ping, 3000); p.khop = setInterval(khop, 120); ve(); },
      tin(t) {
        if (t.k === 'pong') { const nay = performance.now(), v = nay - t.t; p.do_.push({ v, l: t.h - (t.t + nay) / 2 }); if (p.do_.length > 20) p.do_.shift(); p.lech = p.do_.reduce((a, b) => b.v < a.v ? b : a).l; }
        else if (t.k === 'nhip') nhanNhip(p, t);
        else if (t.k === 'so') { p.so = t.n; ve(); }
        else if (t.k === 'dong') hong('Chủ phòng đã đóng phòng.');
        else if (t.k === 'bai') { gom = { ...t, phan: [], nhan: 0 }; p.tai = gom; veTin(); }
        else if (t.k === 'bo') { gom = p.tai = null; }
        else if (t.k === 'het' && gom?.id === t.id) {
          p.kho.set(t.id, { id: t.id, ten: gom.ten, caSi: gom.caSi, dai: gom.dai, stt: 0, blob: new Blob(gom.phan, { type: gom.kieu }) }); gom = p.tai = null;
          for (const id of p.kho.keys()) if (p.kho.size > 3 && id !== p.nhip?.id && id !== t.id) p.kho.delete(id);
          p.day.gui({ k: 'co', id: t.id }); khop(); veTin();
        }
      },
      khuc(d) { if (!gom) return; gom.phan.push(d); gom.nhan += d.byteLength; veTin(); },
      mat() { hong(p.mo ? 'Mất kết nối với phòng.' : 'Hai máy không nối được với nhau. Thử đổi sang mạng khác, ví dụ Wi-Fi.'); },
    }, true);
    setTimeout(() => { if (phong === p && !p.mo) hong('Hai máy không nối được với nhau. Thử đổi sang mạng khác, ví dụ Wi-Fi.'); }, 25000);
  }
  const ping = () => phong?.day?.gui({ k: 'ping', t: performance.now() });
  // Chỗ mình phải đang phát, để tai mình nghe đúng giây mà tai chủ phòng đang nghe
  const giua = ds => [...ds].sort((a, b) => a - b)[ds.length >> 1];
  const dich = p => p.nhip.chay ? (performance.now() + p.lech) / 1000 + giua(p.moc) + treMay() : p.nhip.luc;
  function nhanNhip(p, t) {                                  // đồng hồ của thẻ audio nhảy từng nấc nhỏ, nên lấy số giữa của vài nhịp gần nhất
    const m = t.luc - t.t / 1000 - t.tre, cu = p.nhip;
    if (!cu || cu.id !== t.id || !cu.chay || !t.chay || Math.abs(m - giua(p.moc)) > .12) { p.moc = []; p.mau = []; }
    p.moc.push(m); if (p.moc.length > 7) p.moc.shift();
    p.nhip = t; khop(); veTin();
  }
  function khop() {
    const p = phong, n = p?.nhip, au = qt.au; if (!khach() || !n || p.lech === null) return;
    const b = p.kho.get(n.id), nay = performance.now(), nhay = d => { au.playbackRate = 1; au.currentTime = Math.max(0, d + p.bu); p.nghi = nay + 900; p.chinh = 0; p.mau = []; p.vuaNhay = true; };
    if (!b) { if (!au.paused) au.pause(); return; }
    if (qt.dang !== b) { qt.napKhach(b); p.nghi = 0; ve(); return; }
    if (!n.chay || p.tamDung) { if (!au.paused) au.pause(); return; }
    if (au.readyState < 2 || au.seeking) return;
    const d = dich(p); if (d >= qt.daiBai() - .05 || d < 0) return;
    if (au.paused) { nhay(d); qt.phat(); return; }
    if (p.chinh) { if (nay < p.chinh) return; au.playbackRate = 1; p.chinh = 0; p.nghi = nay + 250; }
    if (nay < p.nghi) return;
    if (Math.abs(d - au.currentTime) > 1) return nhay(d);
    // đo chín lần rồi mới quyết, và chỉ chỉnh khi lệch đủ nhiều, để phần lớn thời gian bài chạy đúng tốc độ gốc
    p.mau.push(d - au.currentTime); if (p.mau.length < 9) return;
    const lech = p.lechNghe = giua(p.mau); p.mau = [];
    if (p.vuaNhay) { p.bu = Math.max(0, Math.min(.6, p.bu + lech * .8)); p.vuaNhay = false; }
    if (Math.abs(lech) > .3) nhay(d);
    else if (Math.abs(lech) > .025) { au.playbackRate = 1 + Math.sign(lech) * .03; p.chinh = nay + Math.abs(lech) / .03 * 1000; }
  }

  // ================= Chung =================
  function dong() {
    const p = phong; if (!p) return; phong = null;
    clearInterval(p.henNhip); clearInterval(p.ping); clearInterval(p.khop); p.phatLuon?.();
    if (p.chu) for (const k of p.ds.values()) { k.day.gui({ k: 'dong' }); setTimeout(() => k.day.mat(), 300); }
    else { const d = p.day; if (d) { d.khi.mat = () => {}; d.mat(); } for (const a of qt.cacThe) a.playbackRate = 1; qt.dungNhac(); if (qt.dang && !qt.ds.includes(qt.dang)) qt.boDang(); }
    p.dai?.dong(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); moi = '';
    qt.veThanh(); qt.veDs(); ve();
  }
  addEventListener('pagehide', () => { if (phong?.chu) for (const k of cacKhach()) k.day.gui({ k: 'dong' }); });

  function veTin() {
    const p = phong; let chu = '';
    if (!dungDuoc) chu = '';
    else if (!p) chu = moi ? `Bạn được mời vào phòng ${/^KT/.test(moi) ? moi : 'nghe chung'}. Đeo tai nghe rồi bấm Vào phòng.` : 'Tạo phòng rồi đưa mã cho bạn bè. Bạn phát bài nào, mọi người nghe đúng giây đó của bài.';
    else if (p.chu) {
      const n = cacKhach().length, t = cacKhach().filter(k => k.tien !== null).map(k => k.tien);
      chu = !p.san ? p.chu_ : !n ? 'Phòng đã mở. Bạn bè mở Quanh tai, vào Nghe chung rồi nhập mã này. Gửi link thì họ bấm vào là tới luôn.' : `Có ${n} người đang nghe cùng bạn.`;
      if (n && t.length) chu += ` Đang gửi bài sang, ${Math.round(Math.min(...t) * 100)}%.`;
      if (n && qt.tab) chu += ' Tiếng lấy từ YouTube và trang web khác không gửi sang phòng được, bạn phát bài trong danh sách nhé.';
    } else if (!p.mo) chu = p.chu_;
    else {
      chu = `Bạn đang nghe chung với ${Math.max(1, p.so - 1)} người. Chủ phòng chọn bài, bạn chỉnh 8D và âm lượng theo ý mình.`;
      if (p.tai && p.tai.id === p.nhip?.id) chu += ` Đang nhận bài, ${Math.round(p.tai.nhan / p.tai.co * 100)}%.`; else if (!p.nhip) chu += ' Chủ phòng chưa phát bài nào.';
    }
    if ($('chungChu').textContent !== chu) $('chungChu').textContent = chu;
  }
  function ve() {
    const p = phong;
    veTin();
    $('chungNgoai').hidden = dungDuoc; $('taoPhong').hidden = !dungDuoc || !!p || !!moi; $('phatLuon').hidden = !p?.dangCho;
    $('chungLink').hidden = !p?.chu || !p.san; if (p?.chu) $('maPhong').textContent = p.ma;
    $('chungVao').hidden = !dungDuoc || !!p || !!moi; $('vaoMoi').hidden = !dungDuoc || !!p || !moi;
    $('roiPhong').hidden = !p; $('roiPhong').textContent = p?.chu ? 'Đóng phòng' : 'Rời phòng';
    $('che-chung').parentElement.classList.toggle('dang-mo', !!p);
    qt.veThanh();
  }
  $('taoPhong').onclick = tao; $('roiPhong').onclick = dong; $('phatLuon').onclick = () => phong?.phatLuon?.();
  const maNhap = MA.o($('nhapPhong'), $('vaoPhong')); $('vaoPhong').onclick = () => vao(maNhap());
  $('vaoMoi').onclick = () => vao(moi);
  $('ngoaiLink').href = TRANG_WEB;
  $('chepMa').onclick = async () => qt.bao(await chepChu(phong.ma) ? 'Đã chép mã phòng.' : `Chưa chép được, mã phòng là ${phong.ma}.`);
  $('chepLink').onclick = async () => qt.bao(await chepChu(linkCua(phong.ma)) ? 'Đã chép link phòng.' : `Chưa chép được, bạn gửi mã ${phong.ma} nhé.`);
  const docLink = () => { moi = dungDuoc && /^#phong=/.test(location.hash) ? MA.doc(location.hash) : ''; return !!moi; };

  return {
    ten: 'Nghe chung', cho, khach, docLink, veTin: ve, vao: () => ve(), chuPhong: () => !!phong?.chu, xem: () => phong,
    doiPhat() { const p = phong; if (qt.au.paused && !p.nhip?.chay) return qt.bao(p.nhip ? 'Chủ phòng đang dừng nhạc.' : 'Chủ phòng chưa phát bài nào.'); p.tamDung = !p.tamDung && !qt.au.paused; if (p.tamDung) qt.au.pause(); else khop(); },
  };
}
