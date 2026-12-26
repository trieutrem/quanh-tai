'use strict';
/*
  Nghe chung: chủ phòng phát bài nào, mọi người nghe đúng giây đó của bài.
  File nhạc đi thẳng từ máy chủ phòng sang máy bạn bè (WebRTC, có mã hóa). Máy chủ PeerJS chỉ giúp hai bên tìm thấy nhau lúc đầu.
  Mỗi máy đo xem đồng hồ của mình lệch chủ phòng bao nhiêu, rồi chỉnh bài nhanh chậm một chút cho khớp.
  Bài YouTube, Spotify, SoundCloud thì không gửi tiếng đi: chủ phòng chỉ báo đang nghe bài nào, tới giây mấy, còn mỗi máy tự mở bài đó bằng khung phát chính chủ (nghe-youtube.js).

  Tin chủ phòng gửi: so (bản cũ), nguoi (tên mọi người), ds, nhip, bai, bo, het, ngoai (bài YouTube, Spotify, SoundCloud), nhipN (nhịp của bài đó), cx, duoc, dong, pong.
  Tin khách gửi: ping, ten (kèm b: bản của khách, từ 28 mới nghe được ngoai), co, cx, xin (kèm yt khi xin bài trên YouTube).
*/
const BAN_PHONG = 28;
const TRANG_WEB = 'https://trieutrem.github.io/quanh-tai/';
// Tên file bộ cài giữ nguyên qua các bản, nên địa chỉ này lúc nào cũng tải về bản mới nhất
const TAI_APP = 'https://github.com/trieutrem/quanh-tai/releases/latest/download/Quanh-tai-cai-dat.exe';

// Nhiều mạng (nhất là mạng dùng chung địa chỉ của nhà mạng) không cho hai máy ở hai nơi nối thẳng với nhau, lúc đó phải đi vòng qua máy chuyển tiếp (TURN).
// Máy chuyển tiếp khai ở trang web, trong file chuyen-tiep.json. Điền file đó là mọi máy dùng được ngay, khỏi ra bản mới. Khuôn của nó:
// { "dia_chi": "ten-may:3478", "ten": "...", "mat_khau": "..." }
const MAY_NOI = {
  chuyen: [], luc: -1e9, dang: null,
  ds() { return [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...MAY_NOI.chuyen]; },
  // Đi bằng UDP trước cho đỡ trễ, mạng chặn UDP thì đi TCP
  loc(d) {
    const chu = v => typeof v === 'string' ? v.trim() : '', may = chu(d?.dia_chi).replace(/^turns?:(\/\/)?/i, '').replace(/\?.*$/, ''), username = chu(d?.ten), credential = chu(d?.mat_khau);
    return /^[\w-]+(\.[\w-]+)+(:\d{2,5})?$/.test(may) && username && credential ? [{ urls: [`turn:${may}`, `turn:${may}?transport=tcp`], username, credential }] : [];
  },
  // Không lấy được thì thôi, hai máy cứ thử nối thẳng
  lay() {
    if (performance.now() - MAY_NOI.luc < 600000) return Promise.resolve();
    return MAY_NOI.dang ??= fetch(/^https?:$/.test(location.protocol) ? 'chuyen-tiep.json' : `${TRANG_WEB}chuyen-tiep.json`, { cache: 'no-cache', signal: AbortSignal.timeout?.(4000) })
      .then(r => r.ok ? r.json() : null).then(d => { MAY_NOI.chuyen = MAY_NOI.loc(d); MAY_NOI.luc = performance.now(); }).catch(() => {}).finally(() => { MAY_NOI.dang = null; });
  },
};
const KHONG_NOI = T('Mạng của hai bên không cho hai máy nối thẳng với nhau. Cho hai máy dùng chung một Wi-Fi rồi nối lại nhé.');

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
    const pc = this.pc = new RTCPeerConnection({ iceServers: MAY_NOI.ds() });
    pc.onicecandidate = e => e.candidate && this.bao('CANDIDATE', { candidate: e.candidate });
    pc.onconnectionstatechange = () => {
      clearTimeout(this.henMat);
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.mat();
      else if (pc.connectionState === 'disconnected') this.henMat = setTimeout(() => this.mat(), 8000);
    };
    if (tieng === 'nhan') { pc.addTransceiver('audio', { direction: 'recvonly' }); pc.addTransceiver('video', { direction: 'recvonly' }); pc.ontrack = e => e.track.kind === 'video' ? khi.hinh?.(e.track, e.receiver) : khi.tieng(e.track, e.receiver); } else if (tieng) pc.addTrack(tieng);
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
      const v = type === 'OFFER' && this.khi.coHinh && pc.getTransceivers().find(t => t.receiver.track.kind === 'video'); if (v) { v.direction = 'sendonly'; this.hinh = v.sender; }   // điện thoại có chờ nhận hình
      if (type === 'OFFER') { await this.dat(await pc.createAnswer()); this.ma = payload.connectionId; this.bao('ANSWER', { sdp: pc.localDescription }); }
    } catch (e) { console.warn('Nối máy:', e); }
  }
  gui(m) { if (this.tin?.readyState === 'open') this.tin.send(JSON.stringify(m)); }
  get daTraLoi() { return !!this.pc.remoteDescription; }   // bên kia có trả lời, vậy lỗi nằm ở đường nối chứ không phải nhập sai mã
  mat() { if (this.xong) return; this.xong = true; clearTimeout(this.henMat); this.pc.close(); this.khi.mat(); }
}

function cheNgheChung(qt) {
  const { $, cd } = qt, TOI_DA = 8, CX = ['❤️', '👏', '🔥', '😂', '😮', '🎉'], DAI_TEN = 24;
  const dungDuoc = window.top === window && !!window.RTCPeerConnection;     // trang nhúng trong claude.ai không được mở kết nối
  let phong = null, moi = '';                                               // moi: mã phòng trong link vừa mở
  const treMay = () => (qt.au === qt.truc && qt.ctx ? (qt.ctx.outputLatency || qt.ctx.baseLatency || 0) + qt.treChen : 0);
  const khach = () => !!phong && !phong.chu;
  const chuNgan = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n), KHONG_TEN = T('Khách chưa đặt tên'), gonTen = s => s.length > 50 ? `${s.slice(0, 48).trimEnd()}…` : s;

  // ================= Tên và danh sách người =================
  // Phải có tên mới vào phòng được, để ai cũng biết đang nghe với ai
  function coTen() {
    const t = chuNgan($('tenToi').value, DAI_TEN), thieu = !t; $('tenBao').textContent = thieu ? T('Đặt tên trước đã, để mọi người biết bạn là ai.') : ''; $('tenToi').toggleAttribute('aria-invalid', thieu);
    if (thieu) { $('tenToi').focus(); return false; } $('tenToi').value = t; if (cd.ten !== t) { cd.ten = t; qt.luu(); } return true;
  }
  async function doiTen() {
    const t = chuNgan(await hoiChu(T('Tên của bạn trong phòng'), cd.ten), DAI_TEN); if (!t || t === cd.ten) return;
    cd.ten = $('tenToi').value = t; qt.luu(); phong?.chu ? baoNguoi() : phong?.day?.gui({ k: 'ten', ten: t, b: BAN_PHONG }); veNguoi();
  }
  const cacNguoi = () => { const p = phong; return !p ? [] : p.chu ? [{ ten: cd.ten, chu: true, toi: true }, ...cacKhach().map(k => ({ ten: k.ten || KHONG_TEN, cu: k.hoi && !k.moi }))] : p.nguoi || []; };
  function baoNguoi() { const ds = cacNguoi().map(n => ({ t: n.ten, ...n.chu ? { c: 1 } : {}, ...n.cu ? { cu: 1 } : {} })); cacKhach().forEach((k, i) => k.day.gui({ k: 'nguoi', ds, toi: i + 1 })); veNguoi(); }
  const MAU = ['#f2a5c9', '#f3c677', '#a8d59b', '#cdb0f4', '#f1ae8c', '#93d6c6', '#e7dc8a', '#dba0a0', '#b9c4ee'];
  const hinhNguoi = (n, i) => { const o = document.createElement('span'); o.className = 'mat'; o.setAttribute('aria-hidden', 'true'); o.style.setProperty('--mau', MAU[i % MAU.length]); o.textContent = [...n.ten][0]?.toUpperCase() || '?'; return o; };
  function veNguoi() {
    const ds = cacNguoi(), so = ds.length || phong?.so || 0; $('nguoiSo').textContent = so || ''; $('nguoiNut').setAttribute('aria-label', T`Xem ${so} người trong phòng`); $('nguoiMat').replaceChildren(...ds.slice(0, 4).map(hinhNguoi));
    $('nguoiTua').textContent = T`${so} người trong phòng`; if (!ds.length) return void ($('nguoiDs').textContent = T('Chủ phòng đang dùng bản cũ nên chưa xem được tên mọi người.'));
    $('nguoiDs').replaceChildren(...ds.map((n, i) => {
      const li = document.createElement('li'), c = document.createElement('span'), t = document.createElement('b'), p = document.createElement('small'); t.textContent = n.ten; p.textContent = [n.toi && n.chu ? T('Bạn là chủ phòng') : n.toi ? T('Bạn') : n.chu && T('Chủ phòng'), n.cu && T('Đang dùng bản cũ')].filter(Boolean).join(', '); c.append(t, p); li.append(hinhNguoi(n, i), c);
      if (n.toi) { const b = document.createElement('button'); b.type = 'button'; b.className = 'phu'; b.textContent = T('Đổi tên'); b.onclick = doiTen; li.append(b); } return li;
    }));
  }
  $('nguoiNut').onclick = () => { veNguoi(); $('hopNguoi').showModal(); };

  // ================= Chủ phòng =================
  async function tao() {
    if (phong || !coTen()) return;
    giuNen.mo(); const p = phong = { chu: true, ma: MA.moi(), ds: new Map(), xin: [], chu_: T('Đang mở phòng') }; ve();
    p.dai = new TongDai(`quanh-tai-${p.ma}`, m => {
      if (m.type === 'OFFER') {
        if (p.ds.size >= TOI_DA) return p.dai.gui('ANSWER', m.src, { sdp: { type: 'answer', sdp: 'day' }, type: 'data', connectionId: m.payload.connectionId });
        MAY_NOI.lay();                                       // phòng mở lâu thì xem lại danh sách, cho người vào sau
        const k = { co: new Set(), hang: Promise.resolve(), tien: null };
        k.day = new DayNoi(p.dai, m.src, {
          mo() { k.mo = true; k.day.gui({ k: 'ds', ds: dsGui() }); baoSo(); setTimeout(() => { if (k.mo && !k.hoi) { k.hoi = true; baoNguoi(); veTin(); } }, 4000); if (p.ngoai) { k.day.gui({ k: 'ngoai', m: p.ngoai }); nhipN(); } else if (qt.dang?.blob) { guiBai(k, qt.dang); nhip(); } guiKe(); ve(); },
          tin(t) { if (t.k === 'ping') k.day.gui({ k: 'pong', t: t.t, h: performance.now() }); else if (t.k === 'co') { k.co.add(t.id); k.tien = null; nhip(); ve(); p.kiem?.(); guiKe(); } else nhanXin(k, t); },
          khuc() { }, mat() { p.ds.delete(m.src); if (k.mo && phong === p) { baoSo(); if (k.ten) qt.bao(T`${k.ten} đã rời phòng.`); } ve(); p.kiem?.(); },
        }, false);
        p.ds.set(m.src, k);
      }
      p.ds.get(m.src)?.day.nhan(m);
    });
    try { await Promise.all([p.dai.mo(), MAY_NOI.lay()]); if (phong !== p) return p.dai.dong(); p.san = true; p.henNhip = setInterval(nhip, 2000); p.henN = setInterval(kiemNgoai, 400); }
    catch { if (phong === p) { dong(); qt.bao(T('Không mở được phòng. Kiểm tra mạng rồi thử lại.')); } }
    ve();
  }
  const cacKhach = () => phong?.chu ? [...phong.ds.values()].filter(k => k.mo) : [];
  const baoSo = () => { for (const k of cacKhach()) k.day.gui({ k: 'so', n: cacKhach().length + 1 }); baoNguoi(); };
  // ---- Bài YouTube, Spotify, SoundCloud: nhìn xem máy này đang phát gì rồi báo cho cả phòng ----
  let henNhipN = 0;
  function nhipN() { const p = phong, v = p?.chu && p.ngoai && qt.yt().ngoai(); if (!v || v.loai + v.id !== p.ngoai.loai + p.ngoai.id) return; henNhipN = performance.now(); const m = { k: 'nhipN', chay: v.chay, luc: Math.round(v.luc * 1000) / 1000, dai: v.dai || 0, t: performance.now() }; for (const k of cacKhach()) k.day.gui(m); }
  function kiemNgoai() {
    const p = phong; if (!p?.chu) return; const v = qt.yt().ngoai(), cu = p.ngoai, khoa = v ? v.loai + v.id : '';
    if (khoa !== (cu ? cu.loai + cu.id : '')) {
      p.ngoai = v && { loai: v.loai, id: v.id, link: v.link || '', ten: v.ten || '', caSi: v.caSi || '', anh: v.anh || '' }; p.chayN = null;
      if (v && !cu && p.nhipCu) for (const k of cacKhach()) k.day.gui({ ...p.nhipCu, chay: false, t: performance.now() });      // khách bản cũ không hiểu ngoai, nhưng ít nhất cũng biết bài đang nghe đã dừng
      for (const k of cacKhach()) k.day.gui({ k: 'ngoai', m: p.ngoai }); veTin(); if (!v) nhip();
    } else if (v && (v.ten || '') !== cu.ten) { cu.ten = v.ten; cu.caSi = v.caSi || ''; for (const k of cacKhach()) k.day.gui({ k: 'ngoai', m: cu }); veTin(); }
    if (v && (v.chay !== p.chayN || performance.now() - henNhipN > 1500)) { p.chayN = v.chay; nhipN(); }
  }
  function nhip() {
    const b = qt.dang; if (!b?.blob || phong.ngoai) return;
    const m = phong.nhipCu = { k: 'nhip', id: b.id, chay: !qt.au.paused && !phong.dangCho, luc: qt.lucBai(), t: performance.now(), tre: treMay() };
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

  // ---- Bạn bè xin bài và thả biểu cảm ----
  const tenKhach = k => k.ten || T('Một người bạn');
  const dsGui = () => cd.choXin ? qt.danhSach().cua(qt.danhSach().xem()).slice(0, 300).map(b => ({ id: b.id, ten: chuNgan(b.ten, 80), caSi: chuNgan(b.caSi, 40) })) : null;
  let henDs, dsCu = '';
  function doiDs() { if (!cacKhach().length) return; clearTimeout(henDs); henDs = setTimeout(() => { const ds = dsGui(), c = JSON.stringify(ds); if (c === dsCu) return; dsCu = c; for (const k of cacKhach()) k.day.gui({ k: 'ds', ds }); }, 600); }
  const dongNhanh = (k, n, giay) => { const nay = performance.now(); k.luot = (k.luot || []).filter(t => nay - t < giay * 1000); if (k.luot.length >= n) return true; k.luot.push(nay); return false; };   // một người bấm liên tục thì bỏ bớt
  function nhanXin(k, t) {
    if (t.k === 'ten') { const moi = !k.ten; k.ten = chuNgan(t.ten, DAI_TEN); k.moi = t.b >= BAN_PHONG; k.hoi = true; veXin(); baoNguoi(); veTin(); if (moi && k.ten) qt.bao(T`${k.ten} vừa vào phòng.`); }
    else if (t.k === 'cx' && CX[t.i] && !dongNhanh(k, 12, 4)) { for (const x of cacKhach()) if (x !== k) x.day.gui({ k: 'cx', i: t.i }); bay(t.i); }
    else if (t.k === 'xin' && cd.choXin) {
      const co = t.id && qt.ds.find(x => x.id === t.id), chu = co ? co.ten : chuNgan(t.chu, 80), b = co || /^[\w-]{11}$/.test(t.yt || '') && { id: `xin-${t.yt}`, yt: t.yt, ten: chu, caSi: chuNgan(t.kenh, 60), dai: 0, xin: true }; if (!chu || phong.xin.length > 19 || phong.xin.some(x => x.k === k && x.chu === chu)) return;
      const x = { k, b, chu }; phong.xin.push(x); veXin(); b ? qt.bao(T`${tenKhach(k)} xin bài ${chu}.`, T('Phát kế tiếp'), () => nhanLoiXin(x)) : qt.bao(T`${tenKhach(k)} xin bài ${chu}.`);
    }
  }
  function nhanLoiXin(x) {
    const p = phong; if (!p?.chu || !p.xin.includes(x)) return; p.xin = p.xin.filter(y => y !== x); veXin();
    if (!x.b.xin && !qt.ds.includes(x.b)) return; x.k.day.gui({ k: 'duoc', ten: x.chu });
    if (x.b.xin && qt.yt().ke(x.b)) return qt.bao(T`Hết bài này sẽ tới ${x.chu}.`);
    if (!qt.yt().ngoai() && (!qt.dang || qt.au.ended) || p.ngoai && (p.ngoai.loai !== 'yt' || qt.webTin && !qt.webTin.id)) return qt.phatBai(x.b); qt.hangDoi = [...qt.hangDoi.filter(b => b !== x.b), x.b]; guiKe(); qt.bao(T`Hết bài này sẽ tới ${x.chu}.`);
  }
  function veXin() {
    const p = phong; $('xinDs').replaceChildren(...(p?.chu ? p.xin : []).map(x => {
      const li = document.createElement('li'), c = document.createElement('span'), t = document.createElement('b'), h = document.createElement('span'), nut = (chu, lop, lam) => { const n = document.createElement('button'); n.className = lop; n.textContent = chu; n.onclick = lam; h.append(n); };
      t.textContent = x.chu; c.append(T`${tenKhach(x.k)} xin `, t); h.className = 'hang'; if (x.b) nut(T('Phát kế tiếp'), 'phu', () => nhanLoiXin(x)); nut(T('Bỏ qua'), 'chu', () => { p.xin = p.xin.filter(y => y !== x); veXin(); }); li.append(c, h); return li;
    }));
  }
  function bay(i) {                                         // biểu cảm bay lên từ đáy hình
    if (document.hidden) return; const o = $('cxBay'); if (o.children.length > 24) return;
    const e = document.createElement('span'); e.textContent = CX[i]; e.style.left = `${12 + Math.random() * 76}%`; e.style.setProperty('--lac', `${Math.round(Math.random() * 60 - 30)}px`); e.onanimationend = () => e.remove(); o.append(e); setTimeout(() => e.remove(), 4000);
  }
  const TOI = {};
  function tha(i) { if (!phong || dongNhanh(TOI, 12, 4)) return; bay(i); if (phong.chu) for (const k of cacKhach()) k.day.gui({ k: 'cx', i }); else phong.day?.gui({ k: 'cx', i }); }
  $('cxNut').replaceChildren(...CX.map((c, i) => { const n = document.createElement('button'); n.textContent = c; n.setAttribute('aria-label', T`Thả ${['tim', T('vỗ tay'), T('lửa'), T('cười'), T('ngạc nhiên'), T('pháo giấy')][i]}`); n.onclick = () => tha(i); return n; }));
  $('choXin').onclick = () => { cd.choXin = !cd.choXin; qt.luu(); doiDs(); if (!cd.choXin && phong) phong.xin = []; veXin(); ve(); };
  // Phía khách: chọn trong danh sách của chủ phòng, hoặc gõ tên bài
  const xin = t => { phong?.day?.gui({ k: 'xin', ...t }); $('hopXin').close(); qt.bao(T('Đã gửi lời xin bài cho chủ phòng.')); };
  // Khách bấm vào một bài YouTube thì thành lời xin chủ phòng phát bài đó
  function xinYt(b) {
    if (!khach()) return; if (!phong.dsChu) return qt.bao(T('Chủ phòng đang tắt phần xin bài.')); if (!phong.nguoi) return qt.bao(T('Chủ phòng đang dùng bản cũ nên chưa nhận được bài YouTube.'));
    const chu = chuNgan(b.ten, 80) || T('Bài trên YouTube'); phong.day.gui({ k: 'xin', chu, yt: b.id, kenh: chuNgan(b.kenh, 60) }); qt.bao(T`Đã xin bài ${chu}.`);
  }
  $('xinYt').onclick = () => { $('hopXin').close(); qt.app ? qt.veChe('yt') : qt.yt().moThang('yt'); };
  function veChon() {
    const tron = qt.danhSach().tron, chu = chuNgan($('xinTim').value, 80), tu = tron(chu).split(' ').filter(Boolean), ds = (phong?.dsChu || []).filter(b => { const s = tron(`${b.ten} ${b.caSi}`); return tu.every(x => s.includes(x)); }).slice(0, 100);
    const hang = (ten, phu, lam) => { const li = document.createElement('li'), n = document.createElement('button'), b = document.createElement('b'), s = document.createElement('small'); n.type = 'button'; b.textContent = ten; s.textContent = phu; n.append(b, s); n.onclick = lam; li.append(n); return li; };
    $('xinChon').replaceChildren(...ds.map(b => hang(b.ten, b.caSi, () => xin({ id: b.id, chu: b.ten }))), ...chu && !ds.some(b => tron(b.ten) === tron(chu)) ? [hang(T`Xin bài “${chu}”`, T('Nhắn cho chủ phòng, có thì họ thêm vào'), () => xin({ chu }))] : []);
  }
  $('xinMo').onclick = () => { $('xinTim').value = ''; veChon(); $('hopXin').showModal(); }; $('xinTim').oninput = veChon;
  $('xinTim').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('xinChon').querySelector('button')?.click(); } };
  $('tenToi').value = cd.ten; $('tenToi').onchange = e => { cd.ten = e.target.value = chuNgan(e.target.value, DAI_TEN); qt.luu(); }; $('tenToi').oninput = () => { if ($('tenToi').value.trim()) { $('tenBao').textContent = ''; $('tenToi').removeAttribute('aria-invalid'); } };
  $('tenToi').onkeydown = e => { if (e.key === 'Enter' && coTen()) (moi ? $('vaoMoi') : $('nhapPhong')).focus(); };

  // ================= Khách =================
  async function vao(ma) {
    if (phong || !coTen()) return; if (!ma) { $('nhapPhong').focus(); return qt.bao(T('Mã phòng có đủ 8 ký tự sau chữ KT-. Bạn xem lại mã nhé.')); }
    giuNen.mo(); $('bao').hidden = true; qt.thoiXa(); qt.ngungTab(); qt.dungNhac(); qt.moMay();                              // mở loa ngay trong lần chạm này, lát nữa bài mới tự phát được
    const p = phong = { chu: false, ma, kho: new Map(), do_: [], moc: [], mau: [], lech: null, bu: .05, nghi: 0, chinh: 0, so: 0, chu_: T('Đang tìm phòng') }; ve();
    let gom = null, chuId = `quanh-tai-${ma}`;
    const hong = chu => { if (phong !== p) return; dong(); qt.bao(chu); };
    p.dai = new TongDai(`quanh-tai-k-${MA.moi()}`, m => {
      if (m.type === 'EXPIRE' && !p.mo) return hong(/^KT/.test(ma) ? T`Không thấy phòng ${ma}. Xem lại mã, hoặc chủ phòng đã đóng phòng.` : T('Phòng này không còn mở.'));
      if (m.src !== chuId) return;
      if (m.payload?.sdp?.sdp === 'day') return hong(T('Phòng đã đủ người.'));
      p.day?.nhan(m);
    });
    try { await Promise.all([p.dai.mo(), MAY_NOI.lay()]); } catch { return hong(T('Không vào được phòng. Kiểm tra mạng rồi thử lại.')); }
    if (phong !== p) return p.dai.dong();
    p.day = new DayNoi(p.dai, chuId, {
      mo() { p.mo = true; p.chu_ = ''; p.dai.dong(); p.day.gui({ k: 'ten', ten: cd.ten, b: BAN_PHONG }); for (let i = 0; i < 6; i++) setTimeout(ping, i * 150); p.ping = setInterval(ping, 3000); p.khop = setInterval(khop, 120); p.khopN = setInterval(khopNgoai, 400); ve(); },
      tin(t) {
        if (t.k === 'pong') { const nay = performance.now(), v = nay - t.t; p.do_.push({ v, l: t.h - (t.t + nay) / 2 }); if (p.do_.length > 20) p.do_.shift(); p.lech = p.do_.reduce((a, b) => b.v < a.v ? b : a).l; }
        else if (t.k === 'nhip') nhanNhip(p, t);
        else if (t.k === 'so') { p.so = t.n; ve(); }
        else if (t.k === 'nguoi') nhanNguoi(p, t);
        else if (t.k === 'ngoai') nhanNgoai(p, t.m);
        else if (t.k === 'nhipN') { if (p.ngoai && Number.isFinite(t.luc) && Number.isFinite(t.t)) { const m = t.luc - t.t / 1000, cu = p.nN; if (!cu?.chay || !t.chay || Math.abs(m - giua(p.mocN)) > .6) p.mocN = []; p.mocN.push(m); if (p.mocN.length > 7) p.mocN.shift(); p.nN = t; khopNgoai(); if (cu?.chay !== t.chay) veTin(); } }
        else if (t.k === 'ds') { p.dsChu = Array.isArray(t.ds) ? t.ds.filter(b => b && typeof b.id === 'string').slice(0, 300) : null; ve(); if ($('hopXin').open) p.dsChu ? veChon() : $('hopXin').close(); }
        else if (t.k === 'cx') { if (CX[t.i]) bay(t.i); }
        else if (t.k === 'duoc') qt.bao(T`Chủ phòng đã nhận, sắp tới ${chuNgan(t.ten, 80)}.`);
        else if (t.k === 'dong') hong(T('Chủ phòng đã đóng phòng.'));
        else if (t.k === 'bai') { gom = { ...t, phan: [], nhan: 0 }; p.tai = gom; veTin(); }
        else if (t.k === 'bo') { gom = p.tai = null; }
        else if (t.k === 'het' && gom?.id === t.id) {
          p.kho.set(t.id, { id: t.id, ten: gom.ten, caSi: gom.caSi, dai: gom.dai, stt: 0, blob: new Blob(gom.phan, { type: gom.kieu }) }); gom = p.tai = null;
          for (const id of p.kho.keys()) if (p.kho.size > 3 && id !== p.nhip?.id && id !== t.id) p.kho.delete(id);
          p.day.gui({ k: 'co', id: t.id }); khop(); veTin();
        }
      },
      khuc(d) { if (!gom) return; gom.phan.push(d); gom.nhan += d.byteLength; veTin(); },
      mat() { hong(p.mo ? T('Mất kết nối với phòng.') : KHONG_NOI); },
    }, true);
    setTimeout(() => { if (phong === p && !p.mo) hong(p.day?.daTraLoi ? KHONG_NOI : T('Chủ phòng chưa trả lời. Nhờ chủ phòng xem lại mạng rồi bạn vào lại nhé.')); }, 30000);
  }
  // ---- Khách: tên mọi người, và bài YouTube, Spotify, SoundCloud của chủ phòng ----
  function nhanNguoi(p, t) {
    const cu = p.nguoi, ds = (Array.isArray(t.ds) ? t.ds : []).slice(0, TOI_DA + 1).map((n, i) => ({ ten: chuNgan(n?.t, DAI_TEN) || KHONG_TEN, chu: !!n?.c, cu: !!n?.cu, toi: i === t.toi })); p.nguoi = ds;
    if (cu && ds.length > cu.length) { const m = ds.at(-1); if (!m.toi && m.ten !== KHONG_TEN) qt.bao(T`${m.ten} vừa vào phòng.`); } if (!cu) ve(); veNguoi(); veTin();
  }
  const MA_NGOAI = { yt: /^[\w-]{11}$/, sp: /^spotify:(track|episode):[A-Za-z0-9]{10,40}$/, sc: /^https:\/\/api\.soundcloud\.com\/tracks\/[\w%:-]{1,60}$/ };
  function nhanNgoai(p, m) {
    const cu = p.ngoai; if (!m) { p.ngoai = p.nN = null; p.boN = ''; qt.yt().phong.dong(); ve(); return; }
    if (typeof m.id !== 'string' || !MA_NGOAI[m.loai]?.test(m.id)) return;
    p.ngoai = { loai: m.loai, id: m.id, ten: chuNgan(m.ten, 120), caSi: chuNgan(m.caSi, 80), link: m.loai === 'sp' ? `https://open.spotify.com/${m.id.slice(8).replace(':', '/')}` : /^https:\/\/soundcloud\.com\/[\w/-]{3,200}$/.test(m.link || '') ? m.link : 'https://soundcloud.com/', anh: /^https:\/\/[\w.-]+\.(spotifycdn\.com|scdn\.co|sndcdn\.com)\//.test(m.anh || '') ? m.anh : '' };
    if (cu?.loai + cu?.id !== m.loai + m.id) { p.nN = null; p.mocN = []; p.tamDung = false; if (!qt.au.paused) qt.au.pause(); } ve();
  }
  const dichN = p => p.nN.chay ? (performance.now() + p.lech) / 1000 + giua(p.mocN) : p.nN.luc;
  function khopNgoai() {
    const p = phong, m = p?.ngoai, n = p?.nN; if (!khach() || !m || !n || p.lech === null) return;
    const yt = qt.yt().phong, khoa = m.loai + m.id, nay = performance.now(); if (p.boN === khoa) return;
    const v = yt.xem(); if (v?.khoa !== khoa) { if (p.moN === khoa) { p.boN = khoa; return ve(); } p.moN = khoa; p.nghiN = nay + 2500; p.nghiCh = nay + 2500; p.tuaN = 0; return void yt.mo(m, dichN(p)); }
    if (v.hong || v.dangMo) { p.nghiCh = nay + 1500; return; }
    const muon = n.chay && !p.tamDung; if (v.chay !== muon && nay > p.nghiCh && !(muon && v.dai && dichN(p) > v.dai - 1)) { p.nghiCh = nay + 2500; yt.lam(muon ? 'chay' : 'dung'); }
    if (!muon || !v.chay || nay < p.nghiN || n.dai && v.dai && Math.abs(n.dai - v.dai) > 3) return;      // hai bên nghe hai bản dài khác nhau (bản thử 30 giây) thì thôi canh giây
    const lech = dichN(p) - v.luc; if (p.tuaN) { p.tuaN = 0; if (Math.abs(lech) < 4) p.buN = Math.max(0, Math.min(3, (p.buN || 0) + lech * .8)); }
    p.lechN = lech; if (Math.abs(lech) > v.nguong) { p.tuaN = 1; p.nghiN = nay + 3500; yt.tua(Math.max(0, dichN(p) + (p.buN || 0))); }
  }
  // Giữ trang sống khi khóa điện thoại: giữa hai bài không có tiếng nào thì máy cho trang ngủ, bài sau không tới được. Nên lúc đó phát một đoạn im lặng.
  const giuNen = (() => {
    if (qt.app || !matchMedia('(pointer: coarse)').matches) return { mo() {}, dong() {}, xem() {} };
    const a = new Audio(); a.loop = true; let san = false; const im = () => qt.au.paused && !qt.yt().ngoai()?.chay;
    return { mo() { if (!san) { san = true; a.src = URL.createObjectURL(sangWav([new Float32Array(8000 * 8)], 8000)); } a.play().catch(() => {}); }, dong() { a.pause(); }, xem() { if (!phong) return; im() ? a.paused && a.play().catch(() => {}) : a.pause(); } };
  })();
  for (const a of qt.cacThe) for (const k of ['play', 'pause', 'ended']) a.addEventListener(k, () => giuNen.xem());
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
    const p = phong, n = p?.nhip, au = qt.au; if (!khach() || !n || p.ngoai || p.lech === null) return;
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
    const p = phong; if (!p) return; phong = null; dsCu = ''; if ($('hopXin').open) $('hopXin').close(); $('cxBay').replaceChildren(); if ($('hopNguoi').open) $('hopNguoi').close(); giuNen.dong();
    clearInterval(p.henNhip); clearInterval(p.henN); clearInterval(p.khopN); if (!p.chu) qt.yt().phong.dong(); clearInterval(p.ping); clearInterval(p.khop); p.phatLuon?.();
    if (p.chu) for (const k of p.ds.values()) { k.day.gui({ k: 'dong' }); setTimeout(() => k.day.mat(), 300); }
    else { const d = p.day; if (d) { d.khi.mat = () => {}; d.mat(); } for (const a of qt.cacThe) a.playbackRate = 1; qt.dungNhac(); if (qt.dang && !qt.ds.includes(qt.dang)) qt.boDang(); }
    qt.yt().veThang?.(); p.dai?.dong(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); moi = '';
    qt.veThanh(); qt.veDs(); ve();
  }
  addEventListener('pagehide', () => { if (phong?.chu) for (const k of cacKhach()) k.day.gui({ k: 'dong' }); });

  function veTin() {
    const p = phong; let chu = '';
    if (!dungDuoc) chu = '';
    else if (!p) chu = moi ? T`Bạn được mời vào phòng ${/^KT/.test(moi) ? moi : 'nghe chung'}. Đeo tai nghe rồi bấm Vào phòng.` : T('Tạo phòng rồi đưa mã cho bạn bè.');
    else if (p.chu) {
      const n = cacKhach().length, t = cacKhach().filter(k => k.tien !== null).map(k => k.tien);
      chu = !p.san ? p.chu_ : !n ? T('Phòng đã mở. Bạn bè mở Quanh tai, vào Nghe chung rồi nhập mã này.') : p.ngoai ? T`Cả phòng đang nghe ${gonTen(p.ngoai.ten) || T('bài bạn mở')} trên ${NHA_N[p.ngoai.loai]}.` : qt.dang ? T`Cả phòng đang nghe ${gonTen(qt.dang.ten)}.` : T('Bạn bè đã vào phòng. Mở một bài để cả phòng cùng nghe.');
      if (n && !p.ngoai && t.length) chu += T` Đang gửi bài sang, ${Math.round(Math.min(...t) * 100)}%.`;
      const cu = p.ngoai ? cacKhach().filter(k => k.hoi && !k.moi) : []; if (cu.length) chu += T` ${cu.map(tenKhach).join(', ')} đang dùng bản cũ nên chưa nghe được bài này, nhờ bạn ấy cập nhật nhé.`;
      if (n && qt.tab && !p.ngoai) chu += T(' Tiếng lấy từ trang web này không gửi sang phòng được. Mở bài trên YouTube hoặc nhạc trong máy nhé.');
    } else if (!p.mo) chu = p.chu_;
    else {
      const chuP = p.nguoi?.find(n => n.chu)?.ten || T('Chủ phòng');
      chu = p.ngoai ? T`${chuP} đang mở ${gonTen(p.ngoai.ten) || T('một bài')} trên ${NHA_N[p.ngoai.loai]}.${p.nN && !p.nN.chay ? T(' Bài đang dừng.') : ''}` : p.nhip ? T`Bạn đang nghe cùng bài với ${chuP}. Bạn tự chỉnh 8D và âm lượng theo ý mình.` : '';
      if (p.ngoai) { if (p.boN === p.ngoai.loai + p.ngoai.id) chu += T(' Bạn đã tắt bài này.'); } else if (p.tai && p.tai.id === p.nhip?.id) chu += T` Đang nhận bài, ${Math.round(p.tai.nhan / p.tai.co * 100)}%.`; else if (!p.nhip) chu = T`Đã vào phòng. ${chuP} chưa phát bài nào.`;
    }
    if ($('chungChu').textContent !== chu) $('chungChu').textContent = chu;
    $('ngheLai').hidden = !(khach() && p.ngoai && p.boN === p.ngoai.loai + p.ngoai.id);
  }
  const NHA_N = { yt: 'YouTube', sp: 'Spotify', sc: 'SoundCloud' };
  function ve() {
    const p = phong;
    veTin();
    $('chungNgoai').hidden = dungDuoc; $('taoPhong').hidden = !dungDuoc || !!p || !!moi; $('phatLuon').hidden = !p?.dangCho;
    const trong = !!p && (p.chu ? !!p.san : !!p.mo); $('chungLink').hidden = !trong; if (p) $('maPhong').textContent = p.ma;
    $('tenKhung').hidden = !dungDuoc || !!p; $('chungNguon').hidden = !trong || !p.chu;
    $('chungVao').hidden = !dungDuoc || !!p || !!moi; $('vaoMoi').hidden = !dungDuoc || !!p || !moi;
    $('roiPhong').hidden = !p; $('roiPhong').textContent = p?.chu ? T('Đóng phòng') : T('Rời phòng');
    const vui = trong; $('phongVui').hidden = !vui; $('choXin').hidden = !p?.chu; $('choXin').setAttribute('aria-checked', cd.choXin); $('khachVui').hidden = !vui || p.chu; $('xinMo').hidden = !p?.dsChu; $('xinYt').hidden = !p?.nguoi; if (!vui) veXin(); veNguoi();
    nutChe('chung').classList.toggle('dang-mo', !!p); document.body.classList.toggle('trong-phong', trong);
    qt.veThanh();
  }
  $('taoPhong').onclick = tao; $('roiPhong').onclick = dong; $('phatLuon').onclick = () => phong?.phatLuon?.();
  const maNhap = MA.o($('nhapPhong'), $('vaoPhong')); $('vaoPhong').onclick = () => vao(maNhap());
  $('vaoMoi').onclick = () => vao(moi); $('chungNguon').onclick = () => qt.nguon.mo(); $('ngheLai').onclick = () => { phong.boN = phong.moN = ''; khopNgoai(); ve(); };
  $('ngoaiLink').href = TRANG_WEB;
  $('chepMa').onclick = async () => qt.bao(await chepChu(phong.ma) ? T('Đã chép mã phòng.') : T`Chưa chép được, mã phòng là ${phong.ma}.`);
  // Mời bằng mã. Link kiểu #phong= vẫn mở được vì các bản trước 2.6.0 còn gửi.
  const docLink = () => { moi = dungDuoc && /^#phong=/.test(location.hash) ? MA.doc(location.hash) : ''; return !!moi; };

  return {
    ten: T('Nghe chung'), coNgoai: () => !!phong?.ngoai, biaPhong: () => khach() ? biaSp(phong.ngoai?.anh) : '', xinYt, khachDung() { if (khach()) { phong.tamDung = true; veTin(); } }, khachTat() { const p = phong; if (khach() && p.ngoai) { p.boN = p.ngoai.loai + p.ngoai.id; setTimeout(ve); } }, cho, khach, docLink, doiDs, veTin: ve, vao: () => ve(), chuPhong: () => !!phong?.chu, xem: () => phong,
    doiPhat() {
      const p = phong; if (p.ngoai) { if (p.boN) return $('ngheLai').click(); if (!p.nN?.chay && !p.tamDung) return qt.bao(T('Chủ phòng đang dừng nhạc.')); p.tamDung = !p.tamDung; p.nghiCh = 0; qt.yt().phong.lam(p.tamDung ? 'dung' : 'chay'); p.nghiN = 0; return; }
      if (qt.au.paused && !p.nhip?.chay) return qt.bao(p.nhip ? T('Chủ phòng đang dừng nhạc.') : T('Chủ phòng chưa phát bài nào.')); p.tamDung = !p.tamDung && !qt.au.paused; if (p.tamDung) qt.au.pause(); else khop();
    },
  };
}
