'use strict';
/*
  Nghe chung: chủ phòng phát bài nào, mọi người nghe đúng giây đó của bài.
  File nhạc đi thẳng từ máy chủ phòng sang máy bạn bè (WebRTC, có mã hóa). Máy chủ PeerJS chỉ giúp hai bên tìm thấy nhau lúc đầu.
  Mỗi máy đo xem đồng hồ của mình lệch chủ phòng bao nhiêu, rồi chỉnh bài nhanh chậm một chút cho khớp.
  Bài YouTube, Spotify, SoundCloud thì không gửi tiếng đi: chủ phòng chỉ báo đang nghe bài nào, tới giây mấy, còn mỗi máy tự mở bài đó bằng khung phát chính chủ (nghe-youtube.js).

  Tin chủ phòng gửi: so (bản cũ), nguoi (tên mọi người, kèm b: bản của chủ phòng), ds, nhip, bai, bo, het, ngoai (bài YouTube, Spotify, SoundCloud), nhipN (nhịp của bài đó), cx, duoc, dong, pong.
  Tin khách gửi: ping, ten (kèm b: bản của khách, từ 28 mới nghe được ngoai), co, cx, xin (kèm yt khi xin bài trên YouTube).

  Từ bản 29, máy cũ nhận được thì bỏ qua:
  chat, chats (tin nhắn, và các tin cũ cho người vào sau), loi (lời bài hát của chủ phòng), mic (đang mở micro), tatMic (chủ phòng tắt micro của ai đó).
  xinFile (khách muốn phát một file của mình), guiFile (chủ phòng bảo gửi đi), rồi bai, bo, het đi ngược từ khách sang chủ phòng.
  len, xuong (khách lên, xuống sân khấu), san (ai đang hát), chinhHat (người hát chỉnh giọng ca sĩ, tông), diem, ket (điểm karaoke), moiXuong, khongHat.
  Tiếng nói, tiếng hát đi trên kênh "hat" (tieng-phong.js), chủ phòng chuyển lại cho mọi người.

  Từ bản 32, rớt mạng không mất phòng:
  Khách rớt mạng thì nhạc vẫn chạy, máy tự nối lại bằng đúng tên cũ (id và số), chủ phòng giữ chỗ 45 giây. Khách tự rời thì gửi ra trước khi đi. coSan, xoa: khách đang giữ những bài nào.
  Chủ phòng chọn sẵn một người giữ phòng thay (keThua: khóa của mã phòng ở máy chủ PeerJS, bài trong hàng chờ). Chủ phòng mất mạng thì người đó nhận mã phòng rồi mọi người tự nối lại.
  Chủ phòng giao phòng thì gửi lamChu cho người nhận, gửi doiChu cho mọi người. Ai cũng giữ nguyên số của mình, nên chủ phòng mới không phải số 0 (so0, soChu).

  Từ bản 30: viec (khách bấm một việc trong phong-vui.js), vui (chủ phòng báo trạng thái một phần), rieng (báo riêng một người), qua (quà ném lên sân khấu), timTin (thả tim một tin nhắn), san có thêm i2, ten2 khi song ca.
*/
const BAN_PHONG = 32;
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
        else if (m.type === 'ID-TAKEOVER') { this.dong(); this.khiMat?.(); }      // máy khác có khóa đã nhận mã này
        else this.khiTin(m);
      };
      ws.onclose = () => { clearTimeout(het); clearInterval(this.nhip); loi(new Error('dut')); if (vao && !this.dongRoi) setTimeout(() => this.moLai(), 3000); };
    });
  }
  async moLai() { if (this.dongRoi || this.truocLai && !await this.truocLai() || this.dongRoi) return; this.mo().catch(() => setTimeout(() => this.moLai(), 6000)); }   // rớt mạng thì thử tới khi có lại
  gui(type, dst, payload) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ type, dst, payload })); }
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
      else if (pc.connectionState === 'disconnected') this.henMat = setTimeout(() => this.mat(), khi.choMat || 8000);
    };
    if (tieng === 'nhan') { pc.addTransceiver('audio', { direction: 'recvonly' }); pc.addTransceiver('video', { direction: 'recvonly' }); pc.ontrack = e => e.track.kind === 'video' ? khi.hinh?.(e.track, e.receiver) : khi.tieng(e.track, e.receiver); } else if (tieng) pc.addTrack(tieng);
    const nhanKenh = c => {
      c.binaryType = 'arraybuffer'; this[c.label] = c;
      if (c.label === 'hat') { c.onmessage = e => khi.hat?.(e.data); return; }      // tiếng người, mất vài khúc cũng không sao
      c.onmessage = e => typeof e.data === 'string' ? khi.tin(JSON.parse(e.data)) : khi.khuc(e.data);
      c.onclose = () => this.mat();
      c.onopen = () => { if (!this.daMo && this.tin?.readyState === 'open' && this.file?.readyState === 'open') { this.daMo = true; khi.mo(); } };
    };
    this.moHat = () => { if (!this.hat && !this.xong) nhanKenh(pc.createDataChannel('hat', { ordered: false, maxPacketLifeTime: 700 })); };
    if (chuDong) { nhanKenh(pc.createDataChannel('tin')); nhanKenh(pc.createDataChannel('file')); this.chao(); } else pc.ondatachannel = e => { nhanKenh(e.channel); if (e.channel.readyState === 'open') e.channel.onopen?.(); };
  }
  // Máy chủ PeerJS chỉ chuyển những tin đúng khuôn của nó, sai khuôn là nó cắt đường dây
  bao(type, them) { this.dai.gui(type, this.ban, { ...them, type: 'data', connectionId: this.ma }); }
  async dat(m) { await this.pc.setLocalDescription({ type: m.type, sdp: tiengDep(m.sdp) }); }
  async chao() { await this.dat(await this.pc.createOffer()); this.bao('OFFER', { sdp: this.pc.localDescription, label: this.ma, reliable: true, serialization: 'binary', ...this.khi.so === undefined ? {} : { metadata: { so: this.khi.so } } }); }
  async nhan({ type, payload }) {
    const { pc } = this; if (!payload?.candidate && !payload?.sdp) return;      // máy chủ báo tin hết hạn thì không có gì kèm theo
    try {
      if (type === 'CANDIDATE') { if (!pc.remoteDescription) return void this.cho.push(payload.candidate); await pc.addIceCandidate(payload.candidate); return; }
      await pc.setRemoteDescription(payload.sdp);
      for (const c of this.cho.splice(0)) await pc.addIceCandidate(c);
      const v = type === 'OFFER' && this.khi.coHinh && pc.getTransceivers().find(t => t.receiver.track.kind === 'video'); if (v) { v.direction = 'sendonly'; this.hinh = v.sender; }   // điện thoại có chờ nhận hình
      if (type === 'OFFER') { await this.dat(await pc.createAnswer()); this.ma = payload.connectionId; this.bao('ANSWER', { sdp: pc.localDescription }); }
    } catch (e) { console.warn('Nối máy:', e); }
  }
  gui(m) { if (this.tin?.readyState === 'open') this.tin.send(JSON.stringify(m)); }
  guiHat(b) { const c = this.hat; if (c?.readyState === 'open' && c.bufferedAmount < 48000) try { c.send(b); } catch { /* kênh vừa đóng */ } }
  get daTraLoi() { return !!this.pc.remoteDescription; }   // bên kia có trả lời, vậy lỗi nằm ở đường nối chứ không phải nhập sai mã
  mat() { if (this.xong) return; this.xong = true; clearTimeout(this.henMat); this.pc.close(); this.khi.mat(); }
}

function cheNgheChung(qt) {
  const { $, cd } = qt, TOI_DA = 8, CX = ['❤️', '👏', '🔥', '😂', '😮', '🎉'], KHEN = new Set([0, 1, 2, 5]), DAI_TEN = 24;
  const dungDuoc = window.top === window && !!window.RTCPeerConnection;     // trang nhúng trong claude.ai không được mở kết nối
  let phong = null, moi = '';                                               // moi: mã phòng trong link vừa mở
  const treMay = () => (qt.au === qt.truc && qt.ctx ? (qt.ctx.outputLatency || qt.ctx.baseLatency || 0) + qt.treChen : 0);
  const khach = () => !!phong && !phong.chu;
  const chuNgan = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n), KHONG_TEN = T('Khách chưa đặt tên'), gonTen = s => s.length > 50 ? `${s.slice(0, 48).trimEnd()}…` : s;

  // Gửi cho mọi khách dùng bản mới, trừ một người
  const guiMoi = (m, tru) => { for (const k of cacKhach()) if (k.b29 && k !== tru) k.day.gui(m); }, gui30 = (m, tru) => { for (const k of cacKhach()) if (k.b30 && k !== tru) k.day.gui(m); };
  // Số của mình khi làm chủ phòng, và số của chủ phòng. Chủ phòng mở phòng là số 0, người giữ phòng thay thì giữ số cũ của mình.
  const soChu = () => { const p = phong; return !p ? 0 : p.chu ? p.so0 : p.nguoi?.find(n => n.chu)?.i ?? 0; };
  const laHat = (s, i) => !!s && (s.i === i || s.i2 === i), tenSan = s => s ? s.i2 === undefined ? s.ten : T`${s.ten} và ${s.ten2}` : '';      // người đang đứng trên sân khấu, một hoặc hai người
  const CHAT = choTroChuyen(qt, { xem: () => phong, toi: () => soToi(), mau: i => mauCua(i), muc: k => doiMuc(k), nhanh: () => dongNhanh(TOI_CHAT, 6, 6), nhanhTim: () => dongNhanh(TOI_TIM, 10, 5), nguoi: () => cacNguoi(), chanChat: chu => !!phong?.chu && V.nghe(soToi(), cd.ten, chu),
    guiChat: (chu, n, tl) => phong.chu ? guiMoi({ k: 'chat', i: soToi(), ten: cd.ten, t: chu, m: `${soToi()}.${n}`, ...tl && CHAT.trich(tl) ? { tl, td: CHAT.trich(tl) } : {} }) : phong.lai ? (phong.choTin ??= []).push({ k: 'chat', t: chu, n, tl }) : phong.day?.gui({ k: 'chat', t: chu, n, tl }),
    guiTim: (m, co, ai) => phong.chu ? gui30({ k: 'timTin', m, ai: ai || [] }) : phong.day?.gui({ k: 'timTin', m, c: co ? 1 : 0 }) }), TOI_CHAT = {}, TOI_TIM = {};
  const TP = choTiengPhong(qt, {
    doiGiu: () => veMic(),
    con: () => !!phong, dangHat: () => laHat(phong?.sanHat, soToi()), gui(b) { const p = phong; if (!p) return; if (!p.chu) return p.day?.guiHat(b); const noi = new Uint8Array(b)[0] === 1; for (const k of cacKhach()) if (k.b29 && !(noi && TP.phu(k.so))) k.day.guiHat(b); },
    toi: () => soToi(), nguoi: () => cacNguoi(), cam: i => !!cacNguoi().find(n => n.i === i)?.cam, dangLen: i => laHat(phong?.sanHat, i), guiNoi(i, n) { const p = phong; if (!p) return; p.chu ? khachSo(i)?.day.gui({ k: 'noi', i: p.so0, n }) : p.day?.gui({ k: 'noi', i, n }); }, khiMic(co) { phong?.chu ? baoNguoi() : phong?.day?.gui({ k: 'mic', m: co ? 1 : 0 }); vePhong(); },
    // Tiếng hát tới muộn quá: máy khách thì cho nhạc của mình lùi lại, máy chủ phòng thì nhờ người hát đi trước thêm chút nữa
    treHat(t) { const p = phong, s = p?.sanHat; if (!s || performance.now() - p.sanTu < 6000) return; p.sanTu = performance.now(); if (laHat(s, soToi())) return; const d = Math.min(1.5, t + .15); if (p.chu) { if (!laHat(s, p.so0)) { s.D = Math.min(5, s.D + d); baoSan(); } } else { p.bu29 = Math.min(4, (p.bu29 || 0) + d); p.nghi = p.nghiN = 0; p.nhayNgay = true; } },
  });

  // Hàng chờ hát, song ca, thi hát, trò chơi, bỏ phiếu, làm DJ, kiểu sân khấu: nằm ở phong-vui.js, ở đây chỉ chuyển tin
  const V = cheVuiPhong(qt, {
    xem: () => phong, toi: () => soToi(), nguoi: () => cacNguoi(), khach: () => cacKhach(), so: i => khachSo(i), mau: i => mauCua(i), hinh: (n, i) => hinhNguoi(n, i), chuNgan, gonTen, dongNhanh: (...a) => dongNhanh(...a), laHat, tenSan, b30: () => !!phong && (phong.chu || !!phong.b30),
    gui: m => phong?.day?.gui(m), gui30, muc: k => doiMuc(k), docBai: (k, t) => docBai(k, t), layBai: (k, b) => layBai(k, b), xepKe: (b, chu) => xepKe(b, chu), he: c => CHAT.he(c), lenHat: () => lenHat(), xuongSan: i => xuongSan(i), baoSan: () => baoSan(), nghi: () => khach() && !!phong.ngoai, baoNguoi: () => baoNguoi(), dsChu: () => phong?.dsChu, ghiGui: b => (phong.choGui ??= new Map()).set(b.id, b), fileTo: 90e6, khoa: () => khach() ? phong.ngoai ? phong.ngoai.loai + phong.ngoai.id : phong.nhip?.id : khoaNay(), micBat: () => TP.batMic(), get mic() { return TP.mic; }, baoToi: () => baoToi(), soChu, goiBai: (i, b) => goiBai(i, b), moBai: g => moBai(g), doiKeThua: () => doiKeThua(),
  });

  // ================= Tên và danh sách người =================
  // Phòng quen: chủ phòng giữ một mã cố định, bạn bè từng vào thì có sẵn nút để vào lại
  const dsQuen = () => (Array.isArray(cd.phongQuen) ? cd.phongQuen : []).filter(x => x && MA.doc(x.ma) === x.ma).slice(0, 6).map(x => ({ ma: x.ma, ten: chuNgan(x.ten, DAI_TEN) || x.ma }));
  function nhoPhong(p, ten, giu) { if (p.daNho === giu + ten) return; p.daNho = giu + ten; const con = dsQuen().filter(x => x.ma !== p.ma); if (!giu && con.length === dsQuen().length) return; cd.phongQuen = giu ? [{ ma: p.ma, ten }, ...con].slice(0, 6) : con; qt.luu(); }
  function veQuen() {
    const trong = !dungDuoc || !!phong || !!moi, ds = trong ? [] : dsQuen(); $('quenKhung').hidden = !ds.length; $('moQuen').hidden = trong || !cd.maQuen; $('moQuen').textContent = T`Mở phòng quen ${cd.maQuen}`; $('taoPhong').className = cd.maQuen ? 'phu' : 'chinh';
    $('quenDs').replaceChildren(...ds.map(x => { const li = document.createElement('li'), v = document.createElement('button'), b = document.createElement('b'), m = document.createElement('small'), q = document.createElement('button'); v.type = q.type = 'button'; b.textContent = T`Phòng của ${x.ten}`; m.textContent = x.ma; v.append(b, m); v.onclick = () => vao(x.ma); q.className = 'tron-nut'; q.title = T('Quên phòng này'); q.setAttribute('aria-label', T`Quên phòng của ${x.ten}`); q.innerHTML = '<svg aria-hidden="true"><use href="#i-bo"/></svg>'; q.onclick = () => { cd.phongQuen = dsQuen().filter(y => y.ma !== x.ma); qt.luu(); veQuen(); }; li.append(v, q); return li; }));
  }
  $('giuMa').onclick = () => { if (!phong?.chu) return; cd.maQuen = cd.maQuen === phong.ma ? '' : phong.ma; qt.luu(); baoNguoi(); qt.bao(cd.maQuen ? T('Lần sau bấm Mở phòng quen là vẫn mã này. Bạn bè đã vào một lần thì có sẵn nút để vào lại.') : T('Lần sau phòng sẽ có mã mới.')); };

  // Phải có tên mới vào phòng được, để ai cũng biết đang nghe với ai
  function coTen() {
    const t = chuNgan($('tenToi').value, DAI_TEN), thieu = !t; $('tenBao').textContent = thieu ? T('Đặt tên trước đã, để mọi người biết bạn là ai.') : ''; $('tenToi').toggleAttribute('aria-invalid', thieu);
    if (thieu) { $('tenToi').focus(); return false; } $('tenToi').value = t; if (cd.ten !== t) { cd.ten = t; qt.luu(); } return true;
  }
  async function doiTen() {
    const t = chuNgan(await hoiChu(T('Tên của bạn trong phòng'), cd.ten), DAI_TEN); if (!t || t === cd.ten) return;
    cd.ten = $('tenToi').value = t; qt.luu(); baoToi();
  }
  const baoToi = () => { phong?.chu ? baoNguoi() : phong?.day?.gui({ k: 'ten', ten: cd.ten, b: BAN_PHONG, nv: nvToi() }); veNguoi(); };
  const cacNguoi = () => { const p = phong; return !p ? [] : p.chu ? [{ i: p.so0, ten: cd.ten, chu: true, toi: true, mic: TP.mic, nv: nvToi() }, ...[...cacKhach(), ...vangMat()].map(k => ({ i: k.so, k, ten: k.ten || KHONG_TEN, cu: k.hoi && !k.b30, cu29: k.hoi && !k.b29, nhanh: k.b31, b32: k.b32, mic: k.mic, cam: k.cam, quyen: quyenCua(k), nv: k.nv, vang: !k.mo }))] : p.nguoi || []; };
  const nvToi = () => NHAN_VAT.sach(cd.nhanVat, cd.ten), quyenCua = k => V.quyen(k.so) ?? k.quyen ?? cd.choChon, soToi = () => { const p = phong; return !p ? -1 : p.chu ? p.so0 : p.nguoi?.find(n => n.toi)?.i ?? -1; }, mauCua = i => MAU[Math.max(0, i) % MAU.length];
  function baoNguoi() { const ds = cacNguoi().map(n => ({ t: n.ten, i: n.i, ...n.chu ? { c: 1 } : {}, ...n.cu ? { cu: 1 } : {}, ...n.mic ? { m: 1 } : {}, ...n.quyen ? { q: 1 } : {}, ...n.nhanh || n.chu ? { h: 1 } : {}, ...n.cam ? { x: 1 } : {}, ...n.vang ? { w: 1 } : {}, ...n.b32 ? { d: 1 } : {}, ...n.nv ? { v: n.nv } : {} })); cacKhach().forEach((k, i) => k.day.gui({ k: 'nguoi', ds, toi: i + 1, b: BAN_PHONG, ...cd.maQuen === phong.ma || phong.gQuen ? { g: 1 } : {}, ...phong.nhanTu ? { z: 1 } : {} })); TP.soat(); doiKeThua(); veNguoi(); vePhong(); }
  const MAU = ['#f2a5c9', '#f3c677', '#a8d59b', '#cdb0f4', '#f1ae8c', '#93d6c6', '#e7dc8a', '#dba0a0', '#b9c4ee'];
  const hinhNguoi = (n, i) => { const o = document.createElement('span'); o.className = 'mat'; o.setAttribute('aria-hidden', 'true'); o.style.setProperty('--mau', mauCua(n.i ?? i)); o.dataset.so = n.i ?? i; if (n.nv) o.append(NHAN_VAT.mat(n.nv)); else o.textContent = [...n.ten][0]?.toUpperCase() || '?'; return o; };
  function veNguoi() {
    const ds = cacNguoi(), so = ds.length || phong?.so || 0; $('nguoiSo').textContent = so || ''; $('nguoiNut').setAttribute('aria-label', T`Xem ${so} người trong phòng`); $('nguoiMat').replaceChildren(...ds.slice(0, 4).map(hinhNguoi));
    $('nguoiTua').textContent = T`${so} người trong phòng`; if (!ds.length) return void ($('nguoiDs').textContent = T('Chủ phòng đang dùng bản cũ nên chưa xem được tên mọi người.'));
    const nay = document.activeElement, giuNut = nay?.matches?.('#nguoiDs input') ? nay.dataset.so : ''; if (giuNut && nay.matches(':active')) return;      // đang kéo thanh to nhỏ thì khoan vẽ lại
    $('nguoiDs').replaceChildren(...ds.map((n, i) => {
      const li = document.createElement('li'), c = document.createElement('span'), t = document.createElement('b'), p = document.createElement('small'); t.textContent = n.ten; p.textContent = [n.vang && T('Rớt mạng, đang vào lại'), n.toi && n.chu ? T('Bạn là chủ phòng') : n.toi ? T('Bạn') : n.chu && T('Chủ phòng'), laHat(phong?.sanHat, n.i) && T('Đang hát'), n.mic && T('Đang mở micro'), n.cam && T('Đã bị tắt micro'), !n.chu && n.quyen && T('Chọn bài được'), n.cu && T('Đang dùng bản cũ')].filter(Boolean).join(', '); c.append(t, p); li.append(hinhNguoi(n, i), c);
      if (n.k && !n.cu29 && !n.vang) { const m = document.createElement('button'); m.type = 'button'; m.className = 'tron-nut'; m.setAttribute('aria-haspopup', 'menu'); m.setAttribute('aria-label', T`Quyền của ${n.ten}`); m.innerHTML = '<svg aria-hidden="true"><use href="#i-nhieu"/></svg>'; m.onclick = () => viecNguoi(m, n.k); li.append(m); }
      if (n.toi) { const b = document.createElement('button'); b.type = 'button'; b.className = 'phu'; b.textContent = T('Đổi tên'); b.onclick = doiTen; li.append(b); }
      else if (!n.cu29 && !n.vang) li.append(chinhTo(n)); return li;
    })); if (giuNut) $('nguoiDs').querySelector(`input[data-so="${giuNut}"]`)?.focus(); doDuong();
  }
  // Mỗi người một thanh to nhỏ, chỉ đổi trên máy này. Bên dưới là chấm màu kèm chữ cho biết tiếng người đó tới nhanh hay chậm.
  function chinhTo(n) {
    const o = document.createElement('div'), r = document.createElement('input'), v = document.createElement('output'), d = document.createElement('small'), hien = () => { v.textContent = r.value + '%'; r.style.setProperty('--p', r.value / 2 + '%'); }; o.className = 'to-rieng'; d.className = 'duong'; d.dataset.so = n.i;
    Object.assign(r, { type: 'range', min: 0, max: 200, step: 5, value: Math.round(TP.toCua(n.i) * 100) }); r.dataset.so = n.i; r.setAttribute('aria-label', T`Tiếng của ${n.ten}`); r.oninput = () => { TP.datTo(n.i, r.value / 100); hien(); }; hien(); o.append(r, v, d); return o;
  }
  // Giây từ lúc người kia nói tới lúc máy này kêu. Chưa mở micro với nhau thì chỉ biết đường tới chủ phòng nhanh hay chậm.
  async function treCua(p, n) {
    const t = await TP.tre(n.i).catch(() => null); if (t !== null) return { t: t + .04, noi: true }; const pc = p.chu ? khachSo(n.i)?.day.pc : n.chu ? p.day?.pc : null; if (!pc) return null;
    for (const s of (await pc.getStats().catch(() => new Map())).values()) if (s.type === 'candidate-pair' && s.nominated && s.currentRoundTripTime !== undefined) return { t: s.currentRoundTripTime / 2 + .1 }; return null;
  }
  async function doDuong() {
    const p = phong; if (!p || !$('hopNguoi').open) return; await Promise.all(cacNguoi().filter(n => !n.toi && !n.vang).map(async n => {
      const x = await treCua(p, n), e = $('nguoiDs').querySelector(`.duong[data-so="${n.i}"]`); if (!e || phong !== p) return; if (!x) return void (e.textContent = e.dataset.muc = ''); const m = x.t < .16 ? 'tot' : x.t < .32 ? 'vua' : 'cham'; e.dataset.muc = m;
      e.textContent = x.noi ? T`Tiếng tới sau khoảng ${Math.max(.1, x.t).toLocaleString(cd.tieng === 'en' ? 'en' : 'vi', { maximumFractionDigits: 1 })} giây` : { tot: T('Đường mạng tốt'), vua: T('Đường mạng hơi chậm'), cham: T('Đường mạng chậm') }[m];
    }));
  }
  setInterval(() => { if ($('hopNguoi').open && !document.hidden) doDuong(); }, 2000);
  $('nguoiNut').onclick = () => { veNguoi(); $('hopNguoi').showModal(); doDuong(); };

  // ================= Chủ phòng =================
  async function tao(laQuen) {
    if (phong || !coTen()) return;
    const quen = laQuen === true && MA.doc(cd.maQuen) === cd.maQuen; giuNen.mo(); TP.chuanBi(); const p = phong = { chu: true, so0: 0, ma: quen ? cd.maQuen : MA.moi(), ds: new Map(), vang: new Map(), xin: [], chu_: T('Đang mở phòng') }; ve();
    p.dai = daiChu(p);
    // Phòng quen mở lại ngay sau khi đóng thì máy chủ có thể chưa nhả mã, đợi vài giây rồi thử lại
    const moDai = async lan => { try { await p.dai.mo(); } catch (e) { if (e.message !== 'ID-TAKEN' || !quen || !lan || phong !== p) throw e; await new Promise(f => setTimeout(f, 3000)); if (phong === p) await moDai(lan - 1); } };
    try { await Promise.all([moDai(4), MAY_NOI.lay()]); if (phong !== p) return p.dai.dong(); batNhip(p); V.batDau(); }
    catch (e) { if (phong === p) { dong(); if (e.message === 'ID-TAKEN' && quen) { vao(p.ma); return qt.bao(T('Phòng quen đang có người giữ, bạn đang vào phòng đó.')); } qt.bao(T('Không mở được phòng. Kiểm tra mạng rồi thử lại.')); } }
    ve();
  }
  const batNhip = p => { p.san = true; p.henNhip = setInterval(nhip, 2000); p.henN = setInterval(kiemNgoai, 400); };
  function soMoi(p) { const co = new Set([p.so0, ...[...p.ds.values(), ...p.vang.values()].map(k => k.so)]); do p.dem = (p.dem || 0) % 250 + 1; while (co.has(p.dem)); return p.dem; }
  // Tin tới chủ phòng qua máy chủ hẹn nhau: có người xin vào, hoặc người vừa rớt mạng nối lại
  function tinChu(p, m) {
    if (m.type === 'OFFER') {
      const cu = p.ds.get(m.src), so = m.payload?.metadata?.so; if (cu) { cu.day.khi.mat = () => {}; cu.day.mat(); p.ds.delete(m.src); if (cu.mo) vaoVang(p, m.src, cu); }      // bên kia đã nối lại mà bên này chưa kịp biết đường cũ đứt
      const nho = p.vang.get(m.src) || Number.isInteger(so) && p.vang.get(`so:${so}`) || null; if (!nho && p.ds.size >= TOI_DA) return p.dai.gui('ANSWER', m.src, { sdp: { type: 'answer', sdp: 'day' }, type: 'data', connectionId: m.payload.connectionId });
      MAY_NOI.lay();                                       // phòng mở lâu thì xem lại danh sách, cho người vào sau
      const k = { co: new Set(), hang: Promise.resolve(), tien: null, so: nho ? nho.so : soMoi(p) };
      k.day = new DayNoi(p.dai, m.src, {
        mo() {
          k.mo = true; if (nho && p.vang.get(nho.khoa) === nho) { p.vang.delete(nho.khoa); clearTimeout(nho.hen); for (const x of ['ten', 'nv', 'moi', 'b29', 'b30', 'b31', 'b32', 'hoi', 'quyen', 'cam', 'may']) k[x] = nho[x]; k.ve = true; TP.lamLai(k.so); }
          k.day.gui({ k: 'ds', ds: dsGui() }); baoSo(); setTimeout(() => { if (k.mo && !k.hoi) { k.hoi = true; baoNguoi(); veTin(); } }, 4000);
          if (p.ngoai) { k.day.gui({ k: 'ngoai', m: p.ngoai }); nhipN(); } else if (qt.dang?.blob) { const b = qt.dang, gui = () => { if (k.mo && qt.dang === b) { guiBai(k, b); guiKe(); } }; k.ve ? setTimeout(gui, 900) : gui(); nhip(); }      // người nối lại thường còn giữ bài, đợi họ báo rồi hãy gửi
          if (!k.ve) guiKe(); ve();
        },
        tin(t) {
          if (t.k === 'ping') k.day.gui({ k: 'pong', t: t.t, h: performance.now() }); else if (t.k === 'co') { k.co.add(t.id); k.tien = null; nhip(); ve(); p.kiem?.(); guiKe(); }
          else if (t.k === 'coSan') { for (const id of (Array.isArray(t.ds) ? t.ds : []).slice(0, 8)) if (typeof id === 'string') k.co.add(id); nhip(); p.kiem?.(); } else if (t.k === 'xoa') k.co.delete(t.id); else if (t.k === 'ra') k.ra = true; else nhanXin(k, t);
        },
        khuc(d) { const g = k.gom; if (!g) return; g.nhan += d.byteLength; if (g.nhan > g.f.co + 1024) k.gom = null; else g.phan.push(d); },
        // Tiếng của khách: ghi đúng số của người đó rồi chuyển cho những người còn lại
        hat(b) {
          if (!k.b29 || k.cam || !(b instanceof ArrayBuffer) || b.byteLength !== TiengPhong.CO) return; const nay = performance.now(); if (!(nay - k.hatTu < 1000)) { k.hatTu = nay; k.hatDem = 0; } if (++k.hatDem > 45) return;
          if (new Uint8Array(b)[0] === 2 && !laHat(p.sanHat, k.so)) return; TiengPhong.datSo(b, k.so); for (const x of cacKhach()) if (x !== k && x.b29) x.day.guiHat(b); TP.nhan(b);
        },
        mat() { if (p.ds.get(m.src) === k) p.ds.delete(m.src); if (phong !== p || !p.chu) return; if (!k.mo) { ve(); return p.kiem?.(); } if (k.b32 && !k.ra) return vaoVang(p, m.src, k); roiHan(p, k); },
      }, false);
      p.ds.set(m.src, k);
    }
    p.ds.get(m.src)?.day.nhan(m);
  }
  // Rớt mạng thì giữ chỗ 45 giây: tên, quyền, lượt hát chờ, lá phiếu đều còn. Hết giờ mới tính là đã rời.
  function vaoVang(p, khoa, k) {
    k.mo = k.mic = false; k.khoa = khoa; k.gom = null; p.vang.set(khoa, k); clearTimeout(k.hen); k.hen = setTimeout(() => { if (p.vang.get(khoa) !== k) return; p.vang.delete(khoa); if (phong === p) roiHan(p, k); }, 45000);
    if (laHat(p.sanHat, k.so)) xuongSan(k.so); baoSo(); ve(); p.kiem?.();
  }
  function roiHan(p, k) { k.mo = false; TP.boNguoi(k.so); if (laHat(p.sanHat, k.so)) xuongSan(k.so); V.roi(k.so); p.den?.delete(k.so); baoSo(); if (k.ten) { qt.bao(T`${k.ten} đã rời phòng.`); CHAT.he(T`${k.ten} đã rời phòng.`); } ve(); p.kiem?.(); }
  const vangMat = () => phong?.chu ? [...phong.vang.values()] : [];

  // ================= Đổi chủ phòng =================
  // Mã phòng là một cái tên ở máy chủ PeerJS, ai có khóa thì nhận được tên đó. Chủ phòng đưa khóa trước cho một người (keThua), nên lỡ chủ phòng mất mạng thì phòng vẫn còn.
  function daiChu(p, the) {
    const d = new TongDai(`quanh-tai-${p.ma}`, m => tinChu(p, m), the); d.khiMat = () => biThay(p);
    // Mạng của chủ phòng vừa có lại: trong lúc đó bạn bè có thể đã cử người khác giữ phòng, vậy thì vào phòng đó chứ không giành lại
    d.truocLai = async () => { if (!p.daGiao || cacKhach().length) return true; const co = await hoiChu(p.ma).catch(() => false); if (phong !== p) return false; if (!co) return true; thanhKhach(p, T('Mạng của bạn vừa bị rớt nên bạn bè giữ phòng giúp. Bạn đang vào lại phòng.')); return false; };
    return d;
  }
  // Hỏi thử xem có ai đang giữ phòng này không
  async function hoiChu(ma) {
    let xong; const kq = new Promise(ok => { xong = ok; }), chuId = `quanh-tai-${ma}`, dai = new TongDai(`quanh-tai-k-${MA.moi()}`, m => { if (m.type === 'EXPIRE') xong(false); else if (m.src === chuId && m.type === 'ANSWER') xong(true); });
    await dai.mo(); const d = new DayNoi(dai, chuId, { mo() {}, tin() {}, khuc() {}, mat() {} }, true), h = setTimeout(xong, 9000, false); try { return await kq; } finally { clearTimeout(h); d.mat(); dai.dong(); }
  }
  const nhomThay = () => { const ds = cacKhach().filter(k => k.b32 && k.ten), may = ds.filter(k => k.may); return may.length ? may : ds; };      // ưu tiên máy tính, điện thoại khóa màn hình hay bị ngủ
  let henKt = 0;
  function doiKeThua() {
    if (!phong?.chu) return; clearTimeout(henKt); henKt = setTimeout(() => {
      const p = phong; if (!p?.chu || !p.san) return; const nhom = nhomThay(), k = nhom.includes(p.ke) ? p.ke : nhom[0] || null, m = { k: 'keThua', the: p.dai.the, gd: V.cat() }, c = JSON.stringify(m);
      if (p.ke && p.ke !== k && p.ke.mo) p.ke.day.gui({ k: 'keThua', the: '' }); if (k && (p.ke !== k || c !== p.keTin)) { k.day.gui(m); p.daGiao = true; } if (p.ke !== k) { p.ke = k; ve(); } p.keTin = c;
    }, 400);
  }
  function giaoPhong(k, roi) {
    const p = phong; if (!p?.chu || !k?.b32 || !k.mo || p.giao) return; const g = p.giao = { k, roi, ten: tenKhach(k) }; k.day.gui({ k: 'lamChu', the: p.dai.the, gd: V.cat(), ra: roi ? 1 : 0 });
    p.henGiao = setTimeout(() => { if (p.giao !== g) return; p.giao = null; if (phong === p) qt.bao(T`${g.ten} chưa nhận phòng được. Bạn vẫn là chủ phòng.`); }, 12000); qt.bao(T`Đang giao phòng cho ${g.ten}.`);
  }
  // Người kia đã nhận mã phòng: chỉ cho mọi người sang đó, rồi mình thành khách hoặc rời hẳn
  function biThay(p) {
    if (phong !== p || !p.chu) return; const g = p.giao; clearTimeout(p.henGiao); for (const k of cacKhach()) if (k !== (g?.k || p.ke)) k.day.gui({ k: k.b32 ? 'doiChu' : 'dong' });      // người vừa nhận phòng thì khỏi báo
    if (g?.roi) { dong(true); return qt.bao(T`Đã giao phòng cho ${g.ten}.`); } thanhKhach(p, g ? T`Đã giao phòng cho ${g.ten}. Bạn vẫn ở trong phòng.` : T('Bạn bè đang giữ phòng giúp. Bạn đang vào lại phòng.'));
  }
  function thanhKhach(p, chu) { const kho = new Map(), b = qt.dang, choGui = V.tep(), so = p.so0; if (b?.blob && !p.ngoai) kho.set(b.id, { id: b.id, ten: b.ten, caSi: b.caSi, dai: b.dai, stt: 0, blob: b.blob, anh: b.anh }); dong('giu'); vao(p.ma, { kho, so, choGui, lai: true }); qt.bao(chu); }
  // Khách nhận phòng. Bài đang nghe chạy tiếp, không ai phải nghe lại từ đầu.
  async function lenChu(p) {
    if (p.dangLen) return; p.dangLen = true; p.choRot = null; const lan = ++p.lan, con = () => phong === p && p.lan === lan; clearTimeout(p.henLai); p.dai?.dong(); const dai = p.dai = daiChu(p, p.khoaChu || undefined);
    try { await dai.mo(); } catch { dai.dong(); p.dangLen = false; if (!con()) return; p.khoaChu = ''; if (p.lai) return thuLai(p, 1200); p.lan = lan - 1; if (p.choRot || p.day?.xong) rot(p, !!p.choRot); return; }      // có người nhận trước rồi thì vào phòng của họ
    p.dangLen = false; if (!con()) return dai.dong();
    const cu = p.nguoi || [], chuCu = cu.find(n => n.chu), d = p.day, au = qt.au, N = p.ngoai, tiep = !N && p.nhip?.chay && p.lech !== null && p.kho.has(p.nhip.id) ? dich(p) : null, loi = loiPhong(qt.dang);
    p.so0 = Math.max(0, soToi()); if (d) { d.khi.mat = () => {}; setTimeout(() => d.mat(), 500); } thoiHatGap(p); for (const h of [p.ping, p.khop, p.khopN]) clearInterval(h); for (const a of qt.cacThe) a.playbackRate = 1;
    Object.assign(p, { chu: true, nhanTu: true, day: null, ds: new Map(), vang: new Map(), xin: [], lai: null, dangCho: false, dem: Math.max(0, ...cu.map(n => n.i)), ngoai: null, nN: null, loi: null, dsChu: null, sanHat: null, ca: null, camMic: false });
    for (const n of cu) if (!n.toi && !(n.chu && p.chuRa)) vaoVang(p, `so:${n.i}`, { so: n.i, ten: n.ten, nv: n.nv, moi: true, b29: true, b30: true, b31: n.nhanh, b32: true, hoi: true, quyen: n.chu ? undefined : n.quyen, cam: n.cam });
    batNhip(p); V.tiepQuan(p.gd); apSan();
    if (N) { if (!qt.yt().phong.giu()) qt.bao(T('Bài chủ phòng cũ mở chưa phát tiếp được ở máy bạn. Bạn mở lại hoặc chọn bài khác nhé.')); } else if (qt.dang) { if (loi && !qt.dang.loi) qt.dang.loi = loi.l; if (tiep !== null && qt.dang.id === p.nhip.id && au.paused) { au.currentTime = Math.min(tiep, qt.daiBai() || tiep); qt.phat(); } }
    p.nhip = null; loiCu = ''; qt.loi().doiBai(); CHAT.he(T`${cd.ten} giữ phòng thay ${chuCu?.ten || T('chủ phòng')}.`); qt.bao(T('Bạn đang là chủ phòng. Bấm Bài hát để chọn nhạc cho cả phòng.')); qt.veThanh(); qt.veDs(); ve(); baoNguoi(); guiLoi(); if (TP.mic) TP.lamLai();
  }
  function thoiHatGap(p) { if (!p.toiHat) return; p.toiHat = false; TP.batHat(false); qt.kara.dong(); const luu = qt.kara.banThu(); if (luu) qt.bao(T('Bản bạn vừa hát vẫn còn.'), T('Lưu bài vừa hát'), luu, 20000); }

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
      for (const k of cacKhach()) k.day.gui({ k: 'ngoai', m: p.ngoai }); veTin(); if (!v) nhip(); guiLoi(); if (p.sanHat) { p.sanHat.D = Math.max(p.sanHat.D, demHat()); baoSan(); }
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
      await chuyenFile(k.day, b, () => canGui(b), t => { if (b === qt.dang) { k.tien = t; veTin(); } });
    }).catch(() => {}).finally(() => { if (k.dangGui === b.id) k.dangGui = null; });
  }
  async function chuyenFile(day, b, con, tien) {             // trả về true khi gửi đủ
    const f = day.file, KHUC = 32768, LO = 8 * KHUC; f.bufferedAmountLowThreshold = 4 * LO;
    f.send(JSON.stringify({ k: 'bai', id: b.id, ten: b.ten, caSi: b.caSi, dai: b.dai, kieu: b.blob.type, co: b.blob.size }));
    for (let o = 0; o < b.blob.size; o += LO) {
      if (day.xong) return false;
      if (!con()) { f.send(JSON.stringify({ k: 'bo', id: b.id })); return false; }
      const lo = await b.blob.slice(o, o + LO).arrayBuffer();
      for (let i = 0; i < lo.byteLength; i += KHUC) f.send(lo.slice(i, i + KHUC));
      tien(Math.max(0, o - f.bufferedAmount) / b.blob.size);
      if (f.bufferedAmount > 8 * LO) await new Promise(ok => { f.onbufferedamountlow = ok; const h = setInterval(() => { if (day.xong) ok(); }, 500); setTimeout(() => clearInterval(h), 60000); });
    }
    f.send(JSON.stringify({ k: 'het', id: b.id })); return true;
  }
  function guiKe() {                                        // gửi trước bài kế để lúc sang bài không ai phải chờ
    const b = qt.dang && qt.baiKe(); if (!b?.blob || b === qt.dang || phong?.sanHat) return;      // đang có người hát thì nhường đường truyền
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
    if (t.k === 'ten') { const moi = !k.ten; k.ten = chuNgan(t.ten, DAI_TEN); k.moi = t.b >= 28; k.b29 = t.b >= 29; k.b30 = t.b >= 30; k.b31 = t.b >= 31; k.b32 = t.b >= 32; k.may = !!t.d; const ve = k.ve; k.ve = false; if (k.b30) k.nv = NHAN_VAT.sach(t.nv, k.ten); k.hoi = true; veXin(); baoNguoi(); veTin(); if (!moi && !ve) return; if (k.b29) { k.day.gui({ k: 'chats', ds: CHAT.cu() }); if (p29().loi) k.day.gui(p29().loi); if (phong.sanHat) k.day.gui({ k: 'san', s: phong.sanHat }); if (k.b30) V.guiHet(k); } if (k.ten && moi) { qt.bao(T`${k.ten} vừa vào phòng.`); CHAT.he(T`${k.ten} vừa vào phòng.`); } }
    else if (t.k === 'cx' && CX[t.i] && !dongNhanh(k, 12, 4)) { for (const x of cacKhach()) if (x !== k) x.day.gui({ k: 'cx', i: t.i }); bay(t.i); demCung(k.so); if (KHEN.has(t.i)) V.thich(k.so); }
    else if (k.b29 && nhanMoi(k, t)) return;
    else if (t.k === 'xin' && (cd.choXin || quyenCua(k))) {
      const co = t.id && qt.ds.find(x => x.id === t.id), chu = co ? co.ten : chuNgan(t.chu, 80), b = co || /^[\w-]{11}$/.test(t.yt || '') && { id: `xin-${t.yt}`, yt: t.yt, ten: chu, caSi: chuNgan(t.kenh, 60), dai: 0, xin: true }; if (b && quyenCua(k)) { if (!dongNhanh(k.chon ??= {}, 4, 12)) chonLuon(k, b, chu); return; } if (!chu || phong.xin.length > 19 || phong.xin.some(x => x.k === k && x.chu === chu)) return;
      const x = { k, b, chu }; phong.xin.push(x); veXin(); b ? qt.bao(T`${tenKhach(k)} xin bài ${chu}.`, T('Phát kế tiếp'), () => nhanLoiXin(x)) : qt.bao(T`${tenKhach(k)} xin bài ${chu}.`);
    }
  }
  function nhanLoiXin(x) {
    const p = phong; if (!p?.chu || !p.xin.includes(x)) return; p.xin = p.xin.filter(y => y !== x); veXin();
    if (!x.b.xin && !qt.ds.includes(x.b)) return; x.k.day.gui({ k: 'duoc', ten: x.chu }); if (x.b.file) { (x.k.choFile ??= new Map()).set(x.b.file.id, x.b.file); return x.k.day.gui({ k: 'guiFile', id: x.b.file.id }); }
    V.ghiChon(x.k.so, x.b, x.chu); xepKe(x.b, x.chu);
  }
  // Xếp ngay sau bài đang nghe. Chưa có bài nào thì phát luôn.
  function xepKe(b, chu) {
    const p = phong; if (b.xin && qt.yt().ke(b)) return qt.bao(T`Hết bài này sẽ tới ${chu}.`);
    if (!qt.yt().ngoai() && (!qt.dang || qt.au.ended) || p.ngoai && (p.ngoai.loai !== 'yt' || qt.webTin && !qt.webTin.id)) return void qt.phatBai(b); qt.hangDoi = [...qt.hangDoi.filter(x => x !== b), b]; guiKe(); qt.bao(T`Hết bài này sẽ tới ${chu}.`);
  }
  // Bài một người nêu ra (phong-vui.js): bài trong danh sách của chủ phòng, bài YouTube, hoặc file trong máy người đó. Trả về null nếu không đọc được.
  function docBai(k, t) {
    if (!t || typeof t !== 'object') return null; const chu = chuNgan(t.chu, 80); if (t.id) { const b = qt.ds.find(x => x.id === t.id); return b && (!k || cd.choXin || quyenCua(k)) ? { b, chu: chuNgan(b.ten, 80), ca: chuNgan(b.caSi, 40) } : null; }
    if (/^[\w-]{11}$/.test(t.yt || '')) return { b: { id: `xin-${t.yt}`, yt: t.yt, ten: chu || T('Bài trên YouTube'), caSi: chuNgan(t.kenh, 60), dai: 0, xin: true }, chu: chu || T('Bài trên YouTube'), ca: chuNgan(t.kenh, 40) };
    const f = k && t.f && fileSach(t.f); return f ? { b: { id: `ban-${k.so}-${f.id}`, ten: f.ten, xin: true, file: f }, chu: chuNgan(f.ten, 80), ca: chuNgan(f.caSi, 40) } : null;
  }
  // Bài trong hàng chờ, gói lại cho người giữ phòng thay. Bài là file thì ghi file nằm ở máy của ai.
  const goiBai = (i, b) => !b ? null : b.yt ? { yt: b.yt, ten: b.ten, ca: b.caSi } : b.file ? { f: { id: b.file.id, ten: b.file.ten, caSi: b.file.caSi, dai: b.file.dai, co: b.file.co, kieu: b.file.kieu }, cua: b.cua ?? i } : b.blob ? { f: { id: b.id, ten: b.ten, caSi: b.caSi, dai: b.dai, co: b.blob.size, kieu: b.blob.type }, cua: phong.so0 } : null;
  function moBai(g) { if (!g || typeof g !== 'object') return null; if (/^[\w-]{11}$/.test(g.yt || '')) return { id: `xin-${g.yt}`, yt: g.yt, ten: chuNgan(g.ten, 80) || T('Bài trên YouTube'), caSi: chuNgan(g.ca, 60), dai: 0, xin: true }; const f = g.f && fileSach(g.f); return f && Number.isInteger(g.cua) ? { id: `ban-${g.cua}-${f.id}`, ten: f.ten, xin: true, file: f, cua: g.cua } : null; }
  // File nằm ở máy khách thì xin về đã
  function layBai(k, b) {
    if (!b?.file) return Promise.resolve(b); if (b.cua !== undefined) { if (b.cua === soToi()) return Promise.resolve(phong.choGui?.get(b.file.id) || qt.ds.find(x => x.id === b.file.id) || null); k = khachSo(b.cua); } if (!k || k.day.xong) return Promise.resolve(null);
    return new Promise(ok => { const h = setTimeout(() => ok(null), 120000), f = { ...b.file, khi: x => { clearTimeout(h); ok(x); } }; (k.choFile ??= new Map()).set(f.id, f); k.day.gui({ k: 'guiFile', id: f.id }); });
  }
  // Khách được phép chọn bài thì bài lên luôn, cả phòng thấy ai vừa mở
  function chonLuon(k, b, chu) { if (V.djChon(k, b, chu)) return; V.ghiChon(k.so, b, chu); qt.phatBai(b); const ten = tenKhach(k), bai = gonTen(chu); CHAT.he(T`${ten} mở bài ${bai}.`); qt.bao(T`${ten} mở bài ${bai}.`); guiMoi({ k: 'mo', ten, bai }); }
  const FILE_TO = 90e6;
  function fileSach(t) { const f = { id: String(t.id ?? '').slice(0, 80), ten: chuNgan(t.ten, 120) || T('Một bài'), caSi: chuNgan(t.caSi, 80), dai: Math.max(0, Math.min(36000, +t.dai || 0)), co: +t.co || 0, kieu: /^(audio|video)\/[\w.+-]{1,40}$/.test(t.kieu || '') ? t.kieu : 'audio/mpeg', loi: typeof t.loi === 'string' ? t.loi.slice(0, 6e4) : '' }; return f.id && f.co > 0 && f.co <= FILE_TO ? f : null; }
  const noiSach = n => { if (typeof n?.m !== 'string' || n.m.length > 20) return null; const { m } = n; for (const q of ['o', 'a']) if (typeof n[q] === 'string' && n[q].length < 12000) return { m, [q]: n[q] }; const c = n.c; return typeof c?.candidate === 'string' && c.candidate.length < 600 ? { m, c: { candidate: c.candidate, sdpMid: c.sdpMid == null ? null : String(c.sdpMid).slice(0, 20), sdpMLineIndex: Number.isInteger(c.sdpMLineIndex) ? c.sdpMLineIndex : null } } : null; };
  function nhanMoi(k, t) {                                   // các tin từ bản 29, trả về true là đã xử lý
    const p = phong;
    if (t.k === 'chat') { const chu = CHAT.gon(t.t); if (chu && !dongNhanh(k.chat ??= {}, 8, 8)) { const ten = tenKhach(k); if (V.nghe(k.so, ten, chu)) return true; const m = k.b30 && Number.isInteger(t.n) && t.n > 0 && t.n < 1e9 ? `${k.so}.${t.n}` : CHAT.maMoi(), td = CHAT.trich(t.tl), them = { m, ...td ? { tl: t.tl, td } : {} }; if (CHAT.coTin(m)) return true; guiMoi({ k: 'chat', i: k.so, ten, t: chu, ...them }, k); CHAT.them(k.so, ten, chu, them); } }
    else if (t.k === 'timTin') { if (!dongNhanh(k.tim ??= {}, 12, 5)) { const ai = CHAT.datTim(t.m, k.so, !!t.c); if (ai) gui30({ k: 'timTin', m: t.m, ai }); } }
    else if (t.k === 'viec') { if (k.b30 && !dongNhanh(k.viec ??= {}, 20, 6)) V.xuLy(k.so, t); }
    else if (t.k === 'qua') { if (k.b30) nhanQua(k.so, t); }
    // Hai máy hẹn nhau mở đường nói nhanh: chủ phòng chỉ chuyển lời
    else if (t.k === 'noi') { const n = noiSach(t.n); if (!n || k.cam || dongNhanh(k.noi ??= {}, 500, 10)) return true; if (t.i === p.so0) TP.nhanDuong(k.so, n); else { const x = khachSo(t.i); if (x?.b31 && x !== k) x.day.gui({ k: 'noi', i: k.so, n }); } }
    else if (t.k === 'mic') { if (t.m && k.cam) k.day.gui({ k: 'tatMic' }); k.mic = !!t.m && !k.cam; baoNguoi(); }
    else if (t.k === 'xinFile') {
      const f = fileSach(t); if (!f) return true;
      if (quyenCua(k)) { if (dongNhanh(k.chon ??= {}, 4, 12)) return true; f.ngay = true; (k.choFile ??= new Map()).set(f.id, f); k.day.gui({ k: 'guiFile', id: f.id }); qt.bao(T`${tenKhach(k)} đang gửi bài ${gonTen(f.ten)}.`); }
      else if (cd.choXin && p.xin.length < 20 && !p.xin.some(x => x.k === k && x.b?.file?.id === f.id)) { const x = { k, chu: f.ten, b: { id: `ban-${k.so}-${f.id}`, ten: f.ten, xin: true, file: f } }; p.xin.push(x); veXin(); qt.bao(T`${tenKhach(k)} xin bài ${f.ten}.`, T('Phát kế tiếp'), () => nhanLoiXin(x)); }
    }
    else if (t.k === 'bai') { const f = k.choFile?.get(t.id); k.gom = f ? { f, phan: [], nhan: 0 } : null; }
    else if (t.k === 'bo') k.gom = null;
    else if (t.k === 'het') {
      const g = k.gom; k.gom = null; if (!g || g.f.id !== t.id || g.nhan !== g.f.co) return true; const f = g.f; k.choFile.delete(f.id);
      const b = { id: `ban-${k.so}-${f.id}`, ten: f.ten, caSi: f.caSi, dai: f.dai, stt: 0, blob: new Blob(g.phan, { type: f.kieu }), xin: true, ...f.loi ? { loi: f.loi } : {} };
      if (f.khi) f.khi(b); else if (f.ngay) chonLuon(k, b, f.ten); else if (V.ghiChon(k.so, b, f.ten), !qt.yt().ngoai() && (!qt.dang || qt.au.ended)) qt.phatBai(b); else { qt.hangDoi = [...qt.hangDoi, b]; guiKe(); qt.bao(T`Hết bài này sẽ tới ${f.ten}.`); }
    }
    else if (t.k === 'len') { if (!cd.choHat || k.cam || !lenSan(k.so, tenKhach(k), t)) k.day.gui({ k: 'khongHat', ten: cd.choHat && !k.cam ? tenSan(p.sanHat) : '' }); }
    else if (t.k === 'xuong') xuongSan(k.so);
    else if (t.k === 'chinhHat') { if (p.sanHat?.i === k.so) { Object.assign(p.sanHat, chinhCua(t)); baoSan(); apSan(); } }
    else if (t.k === 'diem' || t.k === 'ket') { if (laHat(p.sanHat, k.so) && !dongNhanh(k.diem ??= {}, 12, 10)) diemTu(k.so, t.k, t.d === null ? null : diemSach(t.d)); }
    else return false; return true;
  }

  // ================= Lên sân khấu hát cho cả phòng =================
  // Người hát nghe nhạc sớm hơn mọi người D giây, nên tiếng hát kịp tới các máy khác trước khi nhạc ở đó chạy tới câu ấy. Đồng hồ của phòng là máy chủ phòng, nên chủ phòng hát thì mọi người lùi lại D giây.
  const demHat = () => phong?.ngoai ? 2.2 : .8, diemSach = d => Math.max(0, Math.min(100, Math.round(+d) || 0)), chinhCua = t => ({ g: Math.max(0, Math.min(100, Math.round(+t.g) || 0)), t: Math.max(-7, Math.min(7, Math.round(+t.t) || 0)) });
  // Song ca thì cả hai cùng nghe sớm như nhau, nên hát theo nhạc, nghe nhau thì trễ một chút theo đường mạng; khán giả nghe cả hai khớp.
  const lechSan = p => { const s = p.sanHat, chu = laHat(s, soChu()); return !s ? 0 : laHat(s, soToi()) ? chu ? 0 : s.D : (chu ? -s.D : 0) - (p.bu29 || 0); };
  const baoSan = () => { guiMoi({ k: 'san', s: phong.sanHat }); };
  function datSan(s) { const p = phong; p.sanHat = s; p.diemCa = {}; clearTimeout(p.henKet); if (s) CHAT.he(T`${s.ten} lên sân khấu hát.`); else p.ca = null; baoSan(); apSan(); baoNguoi(); V.doiSan(); }
  // Lên sân khấu: đang trống thì lên hát một mình, đang có người mà được rủ thì vào song ca
  function lenSan(i, ten, t) {
    const p = phong, s = p.sanHat; if (!s) { datSan({ i, ten, D: demHat(), ...chinhCua(t) }); return true; } if (laHat(s, i)) return true;
    if (p.ca?.i !== i || p.ca.den < performance.now() || s.i2 !== undefined) return false; p.ca = null; s.i2 = i; s.ten2 = ten; s.D = Math.max(s.D, demHat()); CHAT.he(T`${ten} lên song ca cùng ${s.ten}.`); baoSan(); apSan(); baoNguoi(); V.doiSan(); return true;
  }
  function xuongSan(i) {
    const s = phong.sanHat; if (!laHat(s, i)) return; if (s.i2 === undefined) return datSan(null);
    if (s.i === i) { s.i = s.i2; s.ten = s.ten2; } delete s.i2; delete s.ten2; baoSan(); apSan(); baoNguoi(); V.doiSan();
  }
  // Điểm của ca sĩ. Song ca thì khán giả thấy điểm trung bình của hai người.
  function diemTu(i, k, d) {
    const p = phong, s = p.sanHat, hai = s.i2 !== undefined, D = p.diemCa ??= {}; if (k === 'diem') { D[i] = d; const m = { k, d: d2(D), ten: tenSan(s) }; guiMoi(m, khachSo(i)); return nhanDiem(m); }
    (p.ket ??= {})[i] = d; const xong = () => {
      clearTimeout(p.henKet); const m = { k: 'ket', d: d2(p.ket), ten: tenSan(s) }; p.ket = null; p.diemCa = {};
      for (const x of cacKhach()) if (laHat(s, x.so) ? x.b30 : x.b29) x.day.gui(laHat(s, x.so) ? { ...m, k: 'ketHat' } : m); nhanDiem(laHat(s, soToi()) ? { ...m, k: 'ketHat' } : m); V.hatXong(s, m.d);
    };
    clearTimeout(p.henKet); if (!hai || p.ket[s.i] !== undefined && p.ket[s.i2] !== undefined) xong(); else p.henKet = setTimeout(xong, 4000);
  }
  const d2 = D => { const v = Object.values(D).filter(x => x !== null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; }, khachSo = i => cacKhach().find(k => k.so === i);
  let sanCu = null;
  function apSan() {
    const p = phong, s = p?.sanHat || null, moi = s && s.i !== sanCu, toi = laHat(s, soToi()); sanCu = s ? s.i : null; TP.canMoc(!!s || !!p?.toiHat); qt.hat().phong(s && s.i !== soToi() ? { giong: s.g / 100, tong: s.t } : null); if (p) { p.nghi = p.nghiN = p.chinh = 0; p.nhayNgay = true; if (moi) { p.bu29 = 0; p.sanTu = performance.now(); } } TP.soat();
    if (moi && !toi) { if (qt.kara.dang || qt.che === 'chung' && !document.hidden && !document.querySelector('dialog:modal')) qt.kara.mo({ xem: true, tu: true }); else qt.bao(T`${tenSan(s)} đang hát cho cả phòng nghe.`, T('Vào xem'), () => qt.kara.mo({ xem: true }), 15000); }
    if (!s) qt.kara?.hetSan(); vePhong(); veNguoi(); qt.thuc();
  }
  function lenHat() {
    const p = phong; if (!p) return qt.kara.mo(); if (!p.chu && !p.b29) return qt.bao(T('Chủ phòng đang dùng bản cũ, cập nhật rồi mới hát chung được.')); if (p.sanHat && !laHat(p.sanHat, soToi()) && !(p.duocCa > performance.now())) return qt.bao(T`${tenSan(p.sanHat)} đang hát. Hết bài rồi tới bạn nhé.`); qt.kara.mo({ hat: true });
  }
  const batDauHat = (m, duong) => { const p = phong; if (!p || p.toiHat) return; p.toiHat = true; p.micCu = TP.mic; TP.tatMic(); TP.batHat(true, duong); TP.canMoc(true); if (!p.chu) return p.day.gui({ k: 'len', ...m }); if (!lenSan(p.so0, cd.ten, m)) { p.toiHat = false; TP.batHat(false); qt.kara.dong(); } };
  function thoiHat() { const p = phong; if (!p?.toiHat) return; p.toiHat = false; TP.batHat(false); p.duocCa = 0; p.chu ? xuongSan(p.so0) : p.day.gui({ k: 'xuong' }); if (p.micCu) TP.batMic(); vePhong(); }
  const chinhHat = m => { const p = phong; if (!p?.toiHat) return; if (p.sanHat?.i2 === soToi()) return; if (p.chu) { if (p.sanHat?.i === p.so0) { Object.assign(p.sanHat, chinhCua(m)); baoSan(); } } else p.day.gui({ k: 'chinhHat', ...m }); };
  const guiDiem = (k, d) => { const p = phong; if (!p?.toiHat) return; if (p.chu) { if (laHat(p.sanHat, p.so0)) diemTu(p.so0, k, d); return; } p.day.gui({ k, d }); if (k === 'ket' && !p.b30) CHAT.he(d === null ? T`${cd.ten} hát xong rồi.` : T`${cd.ten} được ${d} điểm.`); };
  function nhanDiem(m) { const d = m.d === null ? null : diemSach(m.d), ten = chuNgan(m.ten, DAI_TEN * 2 + 4); if (m.k !== 'ketHat') qt.kara.nhanDiem(m.k, d, ten); else m = { ...m, k: 'ket' }; if (m.k === 'ket') CHAT.he(d === null ? T`${ten} hát xong rồi.` : T`${ten} được ${d} điểm.`); }

  // ================= Lời bài hát của chủ phòng, cả phòng cùng thấy =================
  let henLoi, loiCu = ''; const p29 = () => phong || {};
  const khoaNay = () => { const v = qt.yt().ngoai(); return v ? v.loai + v.id : qt.dang?.id; };
  function guiLoi() {
    if (!phong?.chu) return; clearTimeout(henLoi); henLoi = setTimeout(() => {
      const p = phong; if (!p?.chu) return; const l = qt.loi().chiaSe(), khoa = khoaNay(), m = { k: 'loi', khoa, ...l && !l.ck && l.l.length < 1.2e5 ? { l: l.l, le: l.le || 0 } : { l: '' } }, c = JSON.stringify(m); if (!khoa || c === loiCu) return; loiCu = c; p.loi = m; guiMoi(m);
    }, 300);
  }
  const loiPhong = b => { const p = phong, l = khach() && p.loi; return l && l.l && b && (p.ngoai ? l.khoa === p.ngoai.loai + p.ngoai.id && !b.blob : l.khoa === b.id) ? l : null; };

  // ================= Các phần của phòng =================
  const MUC = ['chat', 'bai', 'vui', 'phong']; let mucChon = ''; const muc = () => mucChon || (phong?.chu ? 'bai' : 'chat');
  $('phongMuc').innerHTML = [['chat', T('Trò chuyện')], ['bai', T('Bài hát')], ['vui', T('Vui chơi')], ['phong', T('Phòng')]].map(([v, c]) => `<label><input type="radio" name="phongMuc" value="${v}"><span>${c}${v === 'chat' ? '<i id="chatSo" hidden></i>' : v === 'bai' ? '<i id="xinSo" hidden></i>' : v === 'vui' ? '<i id="vuiSo" hidden></i>' : ''}</span></label>`).join('');
  $('phongMuc').onchange = e => doiMuc(e.target.value);
  function doiMuc(k) { if (!MUC.includes(k)) return; mucChon = k; vePhong(); if (k === 'chat') CHAT.xem(); }
  function vePhong() {
    V?.ve(); const p = phong, mucNay = muc(), trong = !!p && (p.chu ? !!p.san : !!p.mo), moi = trong && (p.chu || p.b29), minh = trong && p.chu && !cacKhach().length; if (trong) document.body.dataset.phong = moi ? mucNay : 'phong'; else delete document.body.dataset.phong;
    $('phongMuc').hidden = !moi; for (const r of $('phongMuc').querySelectorAll('input')) r.checked = r.value === mucNay; if (moi) requestAnimationFrame(() => qt.truot?.xem()); for (const e of document.querySelectorAll('[data-phan]')) e.hidden = !trong || (moi ? e.dataset.phan !== mucNay : e.dataset.phan === 'chat' && !e.dataset.cu);
    $('phongTay').hidden = !moi; $('cxNut').hidden = !trong; $('roiPhong').hidden = !p || moi && mucNay !== 'phong'; qt.kara?.veVai();
    $('chungLink').hidden = !trong || moi && mucNay !== 'phong' && !minh; $('xinSo').textContent = p?.xin?.length || ''; $('xinSo').hidden = !p?.chu || !p.xin.length;
    const s = p?.sanHat, toi = laHat(s, soToi()), mic = TP.mic; veMic(); $('giuMa').setAttribute('aria-checked', !!p?.chu && cd.maQuen === p.ma); $('giuMa').hidden = !p?.chu || !!p.nhanTu; $('micNut').disabled = !!p?.toiHat;
    $('hatNut').textContent = !s ? T('Hát cho cả phòng') : toi ? T('Trở lại sân khấu') : T`Xem ${tenSan(s)} hát`; $('hatNut').hidden = !moi || !p.chu && !p.b29;
    for (const [id, k] of [['choXin', 'choXin'], ['choChon', 'choChon'], ['choHat', 'choHat']]) { $(id).hidden = !p?.chu; $(id).setAttribute('aria-checked', cd[k]); }
    const q = p && !p.chu && p.nguoi?.find(n => n.toi)?.quyen; $('baiChu').textContent = !trong ? '' : p.chu ? T('Bấm vào bài nào trong danh sách của bạn là cả phòng cùng nghe bài đó.') : q ? T('Bạn được chọn bài. Bấm vào bài nào trong danh sách của bạn là cả phòng cùng nghe bài đó.') : p.dsChu && p.b29 ? T('Bấm vào một bài trong danh sách của bạn để xin chủ phòng phát bài đó.') : ''; $('xinMo').textContent = q ? T('Chọn trong danh sách của chủ phòng') : T('Xin bài');
  }
  // ---- Micro: mở hẳn, hoặc giữ phím (điện thoại thì giữ nút) mới có tiếng ----
  const coPhim = matchMedia('(any-pointer: fine)'); let doiPhim = false, giuTu = 0;
  function veMic() {
    const mic = TP.mic, giu = mic && cd.giuNoi, sang = mic && (!giu || TP.dangGiu), chu = !mic ? T('Bật micro') : !giu ? T('Đang mở micro') : TP.dangGiu ? T('Đang nói') : coPhim.matches ? T`Giữ ${cd.phimNoi.chu} để nói` : T('Giữ để nói'); $('micChu').textContent = chu;
    for (const id of ['micNut', 'kMicNut']) { const n = $(id); n.setAttribute('aria-pressed', sang); n.classList.toggle('doi-giu', giu && !sang); n.querySelector('use').setAttribute('href', mic ? '#i-mic' : '#i-micTat'); if (n === $('micNut')) continue; n.title = chu; n.setAttribute('aria-label', chu); }
    $('giuNoi').setAttribute('aria-checked', !!cd.giuNoi); $('phimNoi').hidden = !cd.giuNoi || !coPhim.matches; $('phimNoi').textContent = doiPhim ? T('Bấm phím muốn dùng') : T`Phím ${cd.phimNoi.chu}, bấm để đổi`;
  }
  $('giuNoi').onclick = () => { cd.giuNoi = !cd.giuNoi; qt.luu(); TP.datTieng(); veMic(); };
  $('phimNoi').onclick = () => { doiPhim = true; veMic(); }; $('phimNoi').onblur = () => { doiPhim = false; veMic(); };
  const dangGo = o => !!o.closest?.('input:not([type=range]):not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable=true]');
  addEventListener('keydown', e => {
    if (doiPhim) { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (!/^(Escape|Tab|Enter|NumpadEnter|Space|Arrow.*|F\d+|)$/.test(e.code)) { cd.phimNoi = { ma: e.code, chu: e.key.length === 1 ? e.key.toUpperCase() : e.key }; qt.luu(); } else if (e.code !== 'Escape') return qt.bao(T('Phím này đang dùng cho việc khác, bạn chọn phím khác nhé.')); doiPhim = false; return veMic(); }
    if (!cd.giuNoi || !TP.mic || e.code !== cd.phimNoi.ma || dangGo(e.target) || (e.ctrlKey || e.metaKey || e.altKey) && !/^(Control|Alt|Meta)/.test(e.code)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) TP.giu(true);
  }, true);
  addEventListener('keyup', e => { if (e.code === cd.phimNoi.ma && TP.dangGiu) TP.giu(false); }, true); addEventListener('blur', () => { if (TP.dangGiu) TP.giu(false); });
  for (const id of ['micNut', 'kMicNut']) { const n = $(id); n.addEventListener('pointerdown', e => { giuTu = 0; if (!cd.giuNoi || !TP.mic || e.button) return; giuTu = performance.now(); try { n.setPointerCapture(e.pointerId); } catch { /* chuột đã nhả */ } TP.giu(true); }); for (const k of ['pointerup', 'pointercancel']) n.addEventListener(k, () => { if (!giuTu) return; TP.giu(false); if (performance.now() - giuTu < 300) giuTu = 0; }); n.addEventListener('contextmenu', e => { if (cd.giuNoi && TP.mic) e.preventDefault(); }); }
  $('kMicNut').onclick = $('micNut').onclick = () => { if (giuTu) return void (giuTu = 0); if (TP.mic) return TP.tatMic(); if (!phong) return; if (phong.camMic) return qt.bao(T('Chủ phòng đang tắt micro của bạn.')); TP.batMic(); };
  $('hatNut').onclick = () => { const s = phong?.sanHat; s && !laHat(s, soToi()) ? qt.kara.mo({ xem: true }) : lenHat(); };
  $('choChon').onclick = () => { cd.choChon = !cd.choChon; qt.luu(); if (phong) for (const k of cacKhach()) k.quyen = undefined; phong ? baoNguoi() : vePhong(); }; $('choHat').onclick = () => { cd.choHat = !cd.choHat; qt.luu(); vePhong(); };
  function viecNguoi(nut, k) {
    const q = quyenCua(k); moMenu(nut, [{ chu: q ? T('Thôi cho chọn bài') : T('Cho chọn bài'), lam() { k.quyen = !q; baoNguoi(); } }, { chu: k.cam ? T('Cho mở micro lại') : T('Tắt micro của người này'), lam() { k.cam = !k.cam; if (k.cam) { k.mic = false; TP.boNguoi(k.so); } k.day.gui({ k: 'tatMic', c: k.cam ? 1 : 0 }); baoNguoi(); } }, k.b32 && { chu: T('Giao phòng cho người này'), lam: () => giaoPhong(k) }, laHat(phong?.sanHat, k.so) && { chu: T('Mời xuống sân khấu'), lam() { k.day.gui({ k: 'moiXuong' }); xuongSan(k.so); } }], k.ten);
  }
  // Ai đang nói thì sáng lên ở hàng ảnh tròn và trên sân khấu
  setInterval(() => { if (!phong || document.hidden) return; for (const e of document.querySelectorAll('#nguoiMat .mat, #nguoiDs .mat')) { const i = +e.dataset.so, m = i === soToi() ? TP.mucToi() : TP.muc(i); e.classList.toggle('noi', m > .05); } $('micNut').style.setProperty('--to', TP.mic ? TP.mucToi().toFixed(2) : 0); }, 120);
  function khanSan() { const p = phong; if (!p || (p.chu ? !p.san : !p.mo)) return []; return cacNguoi().filter(n => !laHat(p.sanHat, n.i)).map((n, i) => ({ i: n.i, ten: n.ten, mau: mauCua(n.i ?? i), nv: n.nv, den: !!p.den?.has(n.i), noi: n.toi ? p.toiHat ? 0 : TP.mucToi() : TP.muc(n.i) })); }

  function veXin() {
    const p = phong; vePhong(); $('xinDs').replaceChildren(...(p?.chu ? p.xin : []).map(x => {
      const li = document.createElement('li'), c = document.createElement('span'), t = document.createElement('b'), h = document.createElement('span'), nut = (chu, lop, lam) => { const n = document.createElement('button'); n.className = lop; n.textContent = chu; n.onclick = lam; h.append(n); };
      t.textContent = x.chu; c.append(T`${tenKhach(x.k)} xin `, t); h.className = 'hang'; if (x.b) nut(T('Phát kế tiếp'), 'phu', () => nhanLoiXin(x)); nut(T('Bỏ qua'), 'chu', () => { p.xin = p.xin.filter(y => y !== x); veXin(); }); li.append(c, h); return li;
    }));
  }
  function bay(i) {                                         // biểu cảm bay lên từ đáy hình, sân khấu cũng đổi theo
    if (document.hidden) return; qt.san.no(i); const o = qt.kara?.dang ? $('kCxBay') : $('cxBay'); if (o.children.length > 24) return;
    const e = document.createElement('span'); e.textContent = CX[i]; e.style.left = `${12 + Math.random() * 76}%`; e.style.setProperty('--lac', `${Math.round(Math.random() * 60 - 30)}px`); e.onanimationend = () => e.remove(); o.append(e); setTimeout(() => e.remove(), 4000);
  }
  // ---- Quà tặng ca sĩ: ném hoa, bật đèn điện thoại. Nhiều người cùng thả trong vài giây thì sân khấu bùng sáng. ----
  const QUA = ['hoa', 'den'];
  function apQua(i, q, c) {
    const p = phong; if (!p) return; p.den ??= new Set(); if (q === 'den') { c ? p.den.add(i) : p.den.delete(i); veDen(); return qt.thuc(3000); }
    if (q === 'hoa') { if (!document.hidden) qt.san.no('hoa', i); if (laHat(p.sanHat, soToi()) && i !== soToi()) qt.kara.noi(T`${cacNguoi().find(n => n.i === i)?.ten || KHONG_TEN} tặng bạn một bó hoa.`); }
    else if (q === 'bung') { if (!document.hidden) qt.san.no('bung'); if (qt.kara?.dang) qt.kara.noi(T('Cả phòng cùng cổ vũ!')); }
  }
  function nhanQua(i, t) { const k = khachSo(i); if (!k || !QUA.includes(t.q) || dongNhanh(k.qua ??= {}, 12, 4)) return; gui30({ k: 'qua', i, q: t.q, c: t.c ? 1 : 0 }, k); apQua(i, t.q, t.c); demCung(i); }
  function thaQua(q) { const p = phong, i = soToi(); if (!p || dongNhanh(TOI_QUA, 10, 4)) return; const c = q === 'den' && !p.den?.has(i) ? 1 : 0; apQua(i, q, c); if (p.chu) { gui30({ k: 'qua', i, q, c }); demCung(i); } else p.day?.gui({ k: 'qua', q, c }); }
  function demCung(i) {
    const p = phong, nay = performance.now(); if (!p?.sanHat || laHat(p.sanHat, i)) return; (p.cung ??= new Map()).set(i, nay); for (const [k, t] of p.cung) if (nay - t > 4000) p.cung.delete(k);
    const xem = cacNguoi().filter(n => !laHat(p.sanHat, n.i)).length; if (p.cung.size < Math.max(2, Math.ceil(xem * .6)) || nay - (p.bungLuc || -1e9) < 12000) return; p.bungLuc = nay; p.cung.clear(); gui30({ k: 'qua', i: 0, q: 'bung' }); apQua(0, 'bung');
  }
  const TOI_QUA = {}, veDen = () => { const co = !!phong?.den?.has(soToi()); for (const n of document.querySelectorAll('.nut-den')) n.setAttribute('aria-pressed', co); };
  for (const n of document.querySelectorAll('[data-qua]')) n.onclick = () => thaQua(n.dataset.qua);
  $('nvNut').onclick = () => qt.nv.mo();
  const TOI = {};
  function tha(i) { if (!phong || dongNhanh(TOI, 12, 4)) return; bay(i); if (phong.chu) { for (const k of cacKhach()) k.day.gui({ k: 'cx', i }); demCung(soToi()); if (KHEN.has(i)) V.thich(soToi()); } else phong.day?.gui({ k: 'cx', i }); }
  const veCx = () => CX.map((c, i) => { const n = document.createElement('button'), h = document.createElement('span'); n.type = 'button'; n.className = `cx${i}`; h.textContent = c; h.append(...Array.from({ length: i === 5 ? 6 : 3 }, () => document.createElement('i'))); n.append(h); n.setAttribute('aria-label', T`Thả ${['tim', T('vỗ tay'), T('lửa'), T('cười'), T('ngạc nhiên'), T('pháo giấy')][i]}`); n.onclick = () => { tha(i); if (!qt.itChuyenDong.matches) { n.classList.remove('bam'); n.offsetWidth; n.classList.add('bam'); } }; n.onanimationend = e => { if (e.target === h) n.classList.remove('bam'); }; return n; }); $('cxNut').replaceChildren(...veCx()); $('kCx').replaceChildren(...veCx());
  $('choXin').onclick = () => { cd.choXin = !cd.choXin; qt.luu(); doiDs(); if (!cd.choXin && phong) phong.xin = []; veXin(); ve(); };
  // Phía khách: chọn trong danh sách của chủ phòng, hoặc gõ tên bài
  const xin = t => { phong?.day?.gui({ k: 'xin', ...t }); $('hopXin').close(); qt.bao(T('Đã gửi lời xin bài cho chủ phòng.')); };
  // Khách bấm vào một bài YouTube thì thành lời xin chủ phòng phát bài đó
  function xinYt(b) {
    if (!khach()) return; const q = phong.nguoi?.find(n => n.toi)?.quyen; if (!phong.dsChu && !q) return qt.bao(T('Chủ phòng đang tắt phần xin bài.')); if (!phong.nguoi) return qt.bao(T('Chủ phòng đang dùng bản cũ nên chưa nhận được bài YouTube.'));
    const chu = chuNgan(b.ten, 80) || T('Bài trên YouTube'); phong.day.gui({ k: 'xin', chu, yt: b.id, kenh: chuNgan(b.kenh, 60) }); qt.bao(q ? T`Đang mở ${chu} cho cả phòng.` : T`Đã xin bài ${chu}.`);
  }
  // Khách bấm vào một file nhạc của mình: được phép thì gửi luôn, không thì đợi chủ phòng nhận rồi mới gửi
  function xinFile(b) {
    const p = phong, q = p.nguoi?.find(n => n.toi)?.quyen; if (!p.b29) return qt.bao(T('Đang nghe chung thì chủ phòng chọn bài. Rời phòng rồi mở nhạc của mình nhé.')); if (!p.dsChu && !q) return qt.bao(T('Chủ phòng đang tắt phần xin bài.')); if (!b.blob) return; if (b.blob.size > FILE_TO) return qt.bao(T('Bài này nặng quá 90 MB nên không gửi sang phòng được.'));
    (p.choGui ??= new Map()).set(b.id, b); p.day.gui({ k: 'xinFile', id: b.id, ten: chuNgan(b.ten, 120), caSi: chuNgan(b.caSi, 80), dai: b.dai || 0, co: b.blob.size, kieu: b.blob.type, ...typeof b.loi === 'string' && b.loi && b.loi.length < 6e4 ? { loi: b.loi } : {} }); qt.bao(q ? T`Đang gửi ${gonTen(b.ten)} cho cả phòng.` : T`Đã xin bài ${gonTen(b.ten)}.`);
  }
  function guiFile(p, id) {
    const b = p.choGui?.get(id); if (!b) return; p.hangGui = (p.hangGui || Promise.resolve()).then(async () => {
      p.dangGui = { ten: b.ten, t: 0 }; veTin(); const xong = await chuyenFile(p.day, b, () => phong === p, t => { p.dangGui.t = t; veTin(); }); if (xong) { const m = `ban-${soToi()}-${b.id}`; p.kho.set(m, { id: m, ten: b.ten, caSi: b.caSi, dai: b.dai, stt: 0, blob: b.blob, anh: b.anh }); p.day.gui({ k: 'co', id: m }); }
    }).catch(() => {}).finally(() => { p.choGui.delete(id); p.dangGui = null; if (phong === p) veTin(); });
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
  // o: khi chủ phòng cũ quay lại làm khách thì mang theo số của mình, bài đang giữ, và các file đã hứa gửi
  async function vao(ma, o = {}) {
    if (phong || !coTen()) return; if (!ma) { $('nhapPhong').focus(); return qt.bao(T('Mã phòng có đủ 8 ký tự sau chữ KT-. Bạn xem lại mã nhé.')); }
    giuNen.mo(); $('bao').hidden = true; qt.thoiXa(); qt.ngungTab(); qt.dungNhac(); qt.moMay(); TP.chuanBi();                              // mở loa ngay trong lần chạm này, lát nữa bài mới tự phát được
    const p = phong = { chu: false, ma, id: `quanh-tai-k-${MA.moi()}`, the: Math.random().toString(36).slice(2), lan: 0, soCu: o.so, choGui: o.choGui, kho: o.kho || new Map(), do_: [], moc: [], mau: [], lech: null, bu: .05, nghi: 0, chinh: 0, so: 0, lai: o.lai ? { doi: true, tu: performance.now(), co: null } : null, chu_: T('Đang tìm phòng') }; ve(); await noiPhong(p);
  }
  const hong = (p, chu) => { if (phong !== p) return; dong(); qt.bao(chu); };
  // Một lần nối tới chủ phòng. p.lai có giá trị khi đang nối lại, lúc đó nối hụt thì thử tiếp chứ chưa bỏ phòng.
  async function noiPhong(p) {
    let gom = null; const lan = ++p.lan, con = () => phong === p && p.lan === lan && !p.chu, chuId = `quanh-tai-${p.ma}`; p.dai?.dong();
    const dai = p.dai = new TongDai(p.id, m => {
      if (!con() || p.thong) return; if (m.type === 'EXPIRE') return p.lai ? hut(p, 'het') : hong(p, /^KT/.test(p.ma) ? T`Không thấy phòng ${p.ma}. Xem lại mã, hoặc chủ phòng đã đóng phòng.` : T('Phòng này không còn mở.'));
      if (m.src !== chuId) return;
      if (m.payload?.sdp?.sdp === 'day') return hong(p, T('Phòng đã đủ người.'));
      p.day?.nhan(m);
    }, p.the);
    try { await Promise.all([dai.mo(), MAY_NOI.lay()]); } catch { if (con()) p.lai ? hut(p, 'mang') : hong(p, T('Không vào được phòng. Kiểm tra mạng rồi thử lại.')); return; }
    if (!con()) return dai.dong();
    const day = p.day = new DayNoi(dai, chuId, {
      so: p.nguoi ? Math.max(0, soToi()) : p.soCu, choMat: 4500, hat(b) { TP.nhan(b); },
      mo() {
        const lai = p.lai; p.lai = null; p.thong = p.mo = true; p.chu_ = ''; dai.dong(); p.do_ = []; if (lai) p.choGio = true; if (p.kho.size) day.gui({ k: 'coSan', ds: [...p.kho.keys()] });
        day.gui({ k: 'ten', ten: cd.ten, b: BAN_PHONG, nv: nvToi(), d: matchMedia('(any-pointer: fine)').matches ? 1 : 0 }); if (TP.mic) day.gui({ k: 'mic', m: 1 }); for (const m of p.choTin || []) day.gui(m); p.choTin = null; for (let i = 0; i < 6; i++) setTimeout(ping, i * 150);
        clearInterval(p.ping); p.ping = setInterval(ping, 3000); p.khop ??= setInterval(khop, 120); p.khopN ??= setInterval(khopNgoai, 400); if (lai) { TP.lamLai(); p.vuaLai = true; } ve();
      },
      tin(t) {
        if (t.k === 'pong') { const nay = performance.now(), v = nay - t.t; p.do_.push({ v, l: t.h - (t.t + nay) / 2 }); if (p.do_.length > 20) p.do_.shift(); p.lech = p.do_.reduce((a, b) => b.v < a.v ? b : a).l; if (p.choGio) { p.choGio = false; p.moc = []; p.mocN = []; const { giuNhip: a, giuN: b } = p; p.giuNhip = p.giuN = null; if (a) nhanNhip(p, a); if (b) nhanNhipN(p, b); } }
        else if (t.k === 'nhip') p.choGio ? p.giuNhip = t : nhanNhip(p, t);
        else if (t.k === 'so') { p.so = t.n; ve(); }
        else if (t.k === 'nguoi') nhanNguoi(p, t);
        else if (t.k === 'ngoai') nhanNgoai(p, t.m);
        else if (t.k === 'nhipN') p.choGio ? p.giuN = t : nhanNhipN(p, t);
        // Chủ phòng nhờ giữ khóa của phòng, nhờ nhận phòng, hoặc báo phòng đã có chủ mới
        else if (t.k === 'keThua') { p.khoaChu = typeof t.the === 'string' ? t.the.slice(0, 40) : ''; p.gd = t.gd; }
        else if (t.k === 'lamChu') { if (typeof t.the !== 'string' || !t.the) return; p.khoaChu = t.the.slice(0, 40); p.gd = t.gd; p.chuRa = !!t.ra; lenChu(p); }
        else if (t.k === 'doiChu') rot(p, true);
        else if (t.k === 'ds') { p.dsChu = Array.isArray(t.ds) ? t.ds.filter(b => b && typeof b.id === 'string').slice(0, 300) : null; ve(); if ($('hopXin').open) p.dsChu ? veChon() : $('hopXin').close(); }
        else if (t.k === 'cx') { if (CX[t.i]) bay(t.i); }
        else if (t.k === 'chat') CHAT.them(+t.i || 0, chuNgan(t.ten, DAI_TEN), t.t, t); else if (t.k === 'timTin') CHAT.nhanTim(t.m, t.ai); else if (t.k === 'vui') V.dat(t.p, t.d); else if (t.k === 'rieng') V.rieng(t); else if (t.k === 'qua') { if (Number.isInteger(t.i)) apQua(t.i, t.q, t.c); } else if (t.k === 'chats') CHAT.nap(t.ds);
        else if (t.k === 'loi') { p.loi = typeof t.l === 'string' && typeof t.khoa === 'string' ? { khoa: t.khoa, l: t.l, le: Math.max(-30, Math.min(30, +t.le || 0)), n: 'phong', phong: true } : null; qt.loi().doiBai(); }
        else if (t.k === 'mo') { const ten = chuNgan(t.ten, DAI_TEN), bai = chuNgan(t.bai, 60); CHAT.he(T`${ten} mở bài ${bai}.`); }
        else if (t.k === 'guiFile') guiFile(p, t.id);
        else if (t.k === 'tatMic') { p.camMic = t.c !== 0; if (p.camMic) { if (TP.mic) TP.tatMic(); qt.bao(T('Chủ phòng đã tắt micro của bạn.')); } else qt.bao(T('Bạn mở micro lại được rồi.')); }
        else if (t.k === 'san') { const s = t.s; p.sanHat = s && Number.isInteger(s.i) ? { i: s.i, ten: chuNgan(s.ten, DAI_TEN) || KHONG_TEN, ...Number.isInteger(s.i2) ? { i2: s.i2, ten2: chuNgan(s.ten2, DAI_TEN) || KHONG_TEN } : {}, D: Math.max(.3, Math.min(5, +s.D || .8)), ...chinhCua(s) } : null; if (p.sanHat && p.sanHat.i !== sanCu) CHAT.he(T`${p.sanHat.ten} lên sân khấu hát.`); apSan(); V.doiSan(); }
        else if (t.k === 'diem' || t.k === 'ket' || t.k === 'ketHat') nhanDiem(t);
        else if (t.k === 'khongHat') { p.toiHat = false; p.duocCa = 0; TP.batHat(false); TP.canMoc(!!p.sanHat); qt.kara.dong(); qt.bao(t.ten ? T`${chuNgan(t.ten, DAI_TEN)} đang hát. Hết bài rồi tới bạn nhé.` : T('Chủ phòng đang tắt phần hát cho cả phòng.')); }
        else if (t.k === 'moiXuong') { p.toiHat = false; TP.batHat(false); qt.kara.dong(); const luu = qt.kara.banThu(); qt.bao(t.het ? T('Cảm ơn bạn đã hát.') : T('Mời bạn xuống sân khấu nghỉ một chút.'), luu ? T('Lưu bài vừa hát') : '', luu, luu ? 20000 : 0); }
        else if (t.k === 'noi') { const n = noiSach(t.n); if (n && Number.isInteger(t.i)) TP.nhanDuong(t.i, n); }
        else if (t.k === 'duoc') qt.bao(T`Chủ phòng đã nhận, sắp tới ${chuNgan(t.ten, 80)}.`);
        else if (t.k === 'dong') hong(p, T('Chủ phòng đã đóng phòng.'));
        else if (t.k === 'bai') { gom = { ...t, phan: [], nhan: 0 }; p.tai = gom; veTin(); }
        else if (t.k === 'bo') { gom = p.tai = null; }
        else if (t.k === 'het' && gom?.id === t.id) {
          p.kho.set(t.id, { id: t.id, ten: gom.ten, caSi: gom.caSi, dai: gom.dai, stt: 0, blob: new Blob(gom.phan, { type: gom.kieu }) }); gom = p.tai = null;
          for (const id of p.kho.keys()) if (p.kho.size > 3 && id !== p.nhip?.id && id !== t.id) { p.kho.delete(id); p.day.gui({ k: 'xoa', id }); }
          p.day.gui({ k: 'co', id: t.id }); khop(); veTin();
        }
      },
      khuc(d) { if (!gom) return; gom.phan.push(d); gom.nhan += d.byteLength; veTin(); },
      mat() { if (p.day !== day || !con()) return; p.lai && !p.thong ? hut(p, 'dut') : p.thong ? rot(p) : hong(p, KHONG_NOI); },
    }, true);
    if (p.lai) setTimeout(() => { if (con() && !p.thong && !day.daTraLoi) hut(p, 'im'); }, 5500);      // không ai trả lời thì khỏi đợi lâu, có trả lời thì để hai máy dò đường thêm
    setTimeout(() => { if (!con() || p.thong) return; p.lai ? hut(p, day.daTraLoi ? 'dut' : 'im') : hong(p, day.daTraLoi ? KHONG_NOI : T('Chủ phòng chưa trả lời. Nhờ chủ phòng xem lại mạng rồi bạn vào lại nhé.')); }, p.lai ? 13000 : 30000);
  }
  // ---- Rớt mạng: nhạc vẫn chạy, máy tự nối lại ----
  function thaDay(p) { p.lan++; clearTimeout(p.henLai); p.dai?.dong(); const d = p.day; if (d) { d.khi.mat = () => {}; d.mat(); } }
  function rot(p, doi) {
    if (phong !== p || p.chu || p.lai) return; if (p.dangLen) return void (p.choRot = true); thaDay(p); clearInterval(p.ping); p.thong = false; p.lai = { doi, tu: performance.now(), co: null }; if (!p.b32) p.id = `quanh-tai-k-${MA.moi()}`; thoiHatGap(p);      // chủ phòng bản cũ thì phải vào như người mới
    if (!doi) qt.bao(T('Mất kết nối với phòng, đang tự vào lại. Nhạc vẫn chạy tiếp.')); ve(); veNguoi(); thuLai(p, doi ? 500 : 300);
  }
  const thuLai = (p, ms) => { clearTimeout(p.henLai); p.henLai = setTimeout(() => { if (phong === p && p.lai && !p.chu) noiPhong(p); }, ms); };
  // vi: mang (máy này chưa có mạng), het (không máy nào giữ mã phòng), im (có máy giữ mà không trả lời), dut (có trả lời nhưng nối chưa được)
  function hut(p, vi) {
    if (phong !== p || !p.lai || p.chu) return; thaDay(p); const L = p.lai, nay = performance.now(); if (vi === 'mang') L.co = null; else L.co ??= nay;
    if (vi === 'mang' ? nay - L.tu > 180000 : nay - L.co > 75000) return hong(p, T('Mất kết nối với phòng.'));
    if (vi === 'het' || vi === 'im') {                       // chủ phòng không còn đó: người được giao khóa nhận phòng, người đó cũng mất thì tới lượt người khác
      if (p.khoaChu) return void lenChu(p); const ds = (p.nguoi || []).filter(n => n.b32 && !n.chu), i = ds.findIndex(n => n.toi); if (vi === 'het' && i >= 0 && nay - L.co > 20000 + i * 9000) return void lenChu(p);
    }
    thuLai(p, vi === 'mang' ? 2500 : 1500);
  }
  addEventListener('online', () => { const p = phong; if (p?.lai && !p.thong && !p.chu && !p.dangLen) { thaDay(p); thuLai(p, 200); } });
  function nhanNhipN(p, t) { if (!p.ngoai || !Number.isFinite(t.luc) || !Number.isFinite(t.t)) return; const m = t.luc - t.t / 1000, cu = p.nN; if (!cu?.chay || !t.chay || Math.abs(m - giua(p.mocN)) > .6) p.mocN = []; p.mocN.push(m); if (p.mocN.length > 7) p.mocN.shift(); p.nN = t; khopNgoai(); if (cu?.chay !== t.chay) veTin(); }
  // ---- Khách: tên mọi người, và bài YouTube, Spotify, SoundCloud của chủ phòng ----
  function nhanNguoi(p, t) {
    const cu = p.nguoi, ds = (Array.isArray(t.ds) ? t.ds : []).slice(0, TOI_DA + 1).map((n, i) => ({ i: Number.isInteger(n?.i) ? n.i : i, ten: chuNgan(n?.t, DAI_TEN) || KHONG_TEN, chu: !!n?.c, cu: !!n?.cu, mic: !!n?.m, quyen: !!n?.q, nhanh: !!n?.h, cam: !!n?.x, vang: !!n?.w, b32: !!n?.d, nv: n?.v ? NHAN_VAT.sach(n.v) : null, toi: i === t.toi })); p.nguoi = ds; p.b30 = t.b >= 30; p.b32 = t.b >= 32; p.b29 = t.b >= 29; if (p.b29) p.day.moHat(); for (const n of ds) if (!n.toi && !n.vang && cu?.find(x => x.i === n.i)?.vang) TP.lamLai(n.i); TP.soat(); if (t.g) p.gQuen = true; if (!t.z) nhoPhong(p, ds.find(n => n.chu)?.ten, !!t.g); if (p.vuaLai) { p.vuaLai = false; const c = ds.find(n => n.chu); qt.bao(cu?.find(n => n.chu)?.i === c?.i ? T('Đã vào lại phòng.') : T`${c?.ten || KHONG_TEN} đang giữ phòng.`); } const toi = ds.find(n => n.toi), toiCu = cu?.find(n => n.toi); if (toi && !toi.chu && toi.quyen && (!toiCu || !toiCu.quyen)) qt.bao(T('Chủ phòng cho bạn chọn bài cho cả phòng.'));
    if (cu && p.b29) for (const n of cu) if (!ds.some(x => x.i === n.i)) { TP.boNguoi(n.i); p.den?.delete(n.i); if (n.ten !== KHONG_TEN) CHAT.he(T`${n.ten} đã rời phòng.`); }
    if (cu && ds.length > cu.length) { const m = ds.at(-1); if (!m.toi && m.ten !== KHONG_TEN) qt.bao(T`${m.ten} vừa vào phòng.`); } if (cu && p.b29) for (const n of ds) if (!n.toi && n.ten !== KHONG_TEN && !cu.some(x => x.i === n.i && x.ten !== KHONG_TEN)) CHAT.he(T`${n.ten} vừa vào phòng.`); if (!cu) ve(); veNguoi(); veTin(); vePhong();
  }
  const MA_NGOAI = { yt: /^[\w-]{11}$/, sp: /^spotify:(track|episode):[A-Za-z0-9]{10,40}$/, sc: /^https:\/\/api\.soundcloud\.com\/tracks\/[\w%:-]{1,60}$/ };
  function nhanNgoai(p, m) {
    const cu = p.ngoai; if (!m) { p.ngoai = p.nN = null; p.boN = ''; qt.yt().phong.dong(); ve(); return; }
    if (typeof m.id !== 'string' || !MA_NGOAI[m.loai]?.test(m.id)) return;
    p.ngoai = { loai: m.loai, id: m.id, ten: chuNgan(m.ten, 120), caSi: chuNgan(m.caSi, 80), link: m.loai === 'sp' ? `https://open.spotify.com/${m.id.slice(8).replace(':', '/')}` : /^https:\/\/soundcloud\.com\/[\w/-]{3,200}$/.test(m.link || '') ? m.link : 'https://soundcloud.com/', anh: /^https:\/\/[\w.-]+\.(spotifycdn\.com|scdn\.co|sndcdn\.com)\//.test(m.anh || '') ? m.anh : '' };
    if (cu?.loai + cu?.id !== m.loai + m.id) { p.nN = null; p.mocN = []; p.tamDung = false; if (!qt.au.paused) qt.au.pause(); } ve();
  }
  const dichN = p => p.nN.chay ? (performance.now() + p.lech) / 1000 + giua(p.mocN) + lechSan(p) : p.nN.luc;
  function khopNgoai() {
    const p = phong, m = p?.ngoai, n = p?.nN; if (!khach() || !m || !n || p.lech === null) return;
    const yt = qt.yt().phong, khoa = m.loai + m.id, nay = performance.now(); if (p.boN === khoa) return;
    const v = yt.xem(); if (v?.khoa !== khoa) { if (p.moN === khoa) { p.boN = khoa; return ve(); } p.moN = khoa; p.nghiN = nay + 2500; p.nghiCh = nay + 2500; p.tuaN = 0; return void yt.mo(m, dichN(p)); }
    if (v.hong || v.dangMo) { p.nghiCh = nay + 1500; return; }
    const muon = n.chay && !p.tamDung; if (v.chay !== muon && nay > p.nghiCh && !(muon && v.dai && dichN(p) > v.dai - 1)) { p.nghiCh = nay + 2500; yt.lam(muon ? 'chay' : 'dung'); }
    if (!muon || !v.chay || nay < p.nghiN || n.dai && v.dai && Math.abs(n.dai - v.dai) > 3) return;      // hai bên nghe hai bản dài khác nhau (bản thử 30 giây) thì thôi canh giây
    const lech = dichN(p) - v.luc; if (p.tuaN) { p.tuaN = 0; if (Math.abs(lech) < 4) p.buN = Math.max(0, Math.min(3, (p.buN || 0) + lech * .8)); }
    p.lechN = lech; if (Math.abs(lech) > (p.sanHat ? Math.min(v.nguong, .7) : v.nguong)) { p.tuaN = 1; p.nghiN = nay + 3500; yt.tua(Math.max(0, dichN(p) + (p.buN || 0))); }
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
  const dich = p => p.nhip.chay ? (performance.now() + p.lech) / 1000 + giua(p.moc) + treMay() + lechSan(p) : p.nhip.luc;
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
    if (Math.abs(d - au.currentTime) > (p.nhayNgay ? .12 : 1)) { p.nhayNgay = false; return nhay(d); }
    p.nhayNgay = false;
    // đo chín lần rồi mới quyết, và chỉ chỉnh khi lệch đủ nhiều, để phần lớn thời gian bài chạy đúng tốc độ gốc
    p.mau.push(d - au.currentTime); if (p.mau.length < 9) return;
    const lech = p.lechNghe = giua(p.mau); p.mau = [];
    if (p.vuaNhay) { p.bu = Math.max(0, Math.min(.6, p.bu + lech * .8)); p.vuaNhay = false; }
    if (Math.abs(lech) > .3) nhay(d);
    else if (Math.abs(lech) > .025) { au.playbackRate = 1 + Math.sign(lech) * .03; p.chinh = nay + Math.abs(lech) / .03 * 1000; }
  }

  // ================= Chung =================
  // im: đã giao phòng cho người khác nên đừng báo đóng phòng. 'giu': mình ở lại làm khách, số không đổi nên micro và đường nói với mọi người cứ để nguyên.
  function dong(im) {
    const p = phong; if (!p) return; clearTimeout(p.henLai); clearTimeout(p.henGiao); clearTimeout(henKt); p.lan = (p.lan || 0) + 1; for (const k of p.vang?.values() || []) clearTimeout(k.hen); if (qt.kara?.dang && (p.sanHat || p.toiHat)) { p.toiHat = false; qt.kara.dong(); } p.sanHat = null; if (im === 'giu') { TP.batHat(false); TP.canMoc(false); } else TP.dong(); apSan(); V.dong(); phong = null; CHAT.xoa(); loiCu = ''; mucChon = ''; dsCu = ''; if ($('hopXin').open) $('hopXin').close(); $('cxBay').replaceChildren(); if ($('hopNguoi').open) $('hopNguoi').close(); giuNen.dong();
    clearInterval(p.henNhip); clearInterval(p.henN); clearInterval(p.khopN); if (!p.chu) qt.yt().phong.dong(); clearInterval(p.ping); clearInterval(p.khop); p.phatLuon?.();
    if (!p.chu) qt.loi().doiBai(); if (p.chu) for (const k of p.ds.values()) { if (!im) k.day.gui({ k: 'dong' }); setTimeout(() => k.day.mat(), im ? 900 : 300); }
    else { const d = p.day; if (d) { d.khi.mat = () => {}; if (p.thong) { d.gui({ k: 'ra' }); setTimeout(() => d.mat(), 250); } else d.mat(); } for (const a of qt.cacThe) a.playbackRate = 1; qt.dungNhac(); if (qt.dang && !qt.ds.includes(qt.dang)) qt.boDang(); }
    qt.yt().veThang?.(); p.dai?.dong(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); moi = '';
    qt.veThanh(); qt.veDs(); ve();
  }
  addEventListener('pagehide', e => { const p = phong; if (!p) return; if (!p.chu) return void (e.persisted || p.day?.gui({ k: 'ra' })); if (p.ke?.mo) p.ke.day.gui({ k: 'lamChu', the: p.dai.the, gd: V.cat(), ra: 1 }); for (const k of cacKhach()) if (k !== p.ke) k.day.gui({ k: p.ke?.mo && k.b32 ? 'doiChu' : 'dong' }); });      // tắt ứng dụng thì người kế giữ phòng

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
    } else if (p.lai) chu = p.lai.doi ? T('Đang chuyển sang chủ phòng mới. Nhạc vẫn chạy tiếp.') : T('Mất kết nối, đang tự vào lại phòng. Nhạc vẫn chạy tiếp.');
    else if (!p.mo) chu = p.chu_;
    else {
      const chuP = p.nguoi?.find(n => n.chu)?.ten || T('Chủ phòng');
      chu = p.ngoai ? T`${chuP} đang mở ${gonTen(p.ngoai.ten) || T('một bài')} trên ${NHA_N[p.ngoai.loai]}.${p.nN && !p.nN.chay ? T(' Bài đang dừng.') : ''}` : p.nhip ? T`Bạn đang nghe cùng bài với ${chuP}. Bạn tự chỉnh 8D và âm lượng theo ý mình.` : '';
      if (p.ngoai) { if (p.boN === p.ngoai.loai + p.ngoai.id) chu += T(' Bạn đã tắt bài này.'); } else if (p.tai && p.tai.id === p.nhip?.id) chu += T` Đang nhận bài, ${Math.round(p.tai.nhan / p.tai.co * 100)}%.`; else if (!p.nhip) chu = T`Đã vào phòng. ${chuP} chưa phát bài nào.`;
    }
    if (p?.dangGui) chu += T` Đang gửi ${gonTen(p.dangGui.ten)}, ${Math.round(p.dangGui.t * 100)}%.`;
    if ($('chungChu').textContent !== chu) $('chungChu').textContent = chu;
    $('ngheLai').hidden = !(khach() && p.ngoai && p.boN === p.ngoai.loai + p.ngoai.id);
  }
  const NHA_N = { yt: 'YouTube', sp: 'Spotify', sc: 'SoundCloud' };
  function ve() {
    const p = phong;
    veTin();
    $('chungNgoai').hidden = dungDuoc; $('taoPhong').hidden = !dungDuoc || !!p || !!moi; $('phatLuon').hidden = !p?.dangCho;
    const trong = !!p && (p.chu ? !!p.san : !!p.mo); if (p) $('maPhong').textContent = p.ma;
    $('tenKhung').hidden = !dungDuoc || !!p; $('chungNguon').hidden = !p?.chu;
    veQuen(); $('chungVao').hidden = !dungDuoc || !!p || !!moi; $('vaoMoi').hidden = !dungDuoc || !!p || !moi;
    qt.bangPhong?.veNut(); $('roiPhong').hidden = !p; $('roiPhong').textContent = p?.chu && !p.ke?.mo ? T('Đóng phòng') : T('Rời phòng');
    const vui = trong; $('khachVui').hidden = !vui || p.chu; $('xinMo').hidden = !p?.dsChu; $('xinYt').hidden = !p?.nguoi; if (!vui) veXin(); veNguoi();
    nutChe('chung').classList.toggle('dang-mo', !!p); document.body.classList.toggle('trong-phong', trong); document.body.classList.toggle('b30', trong && (!!p.chu || !!p.b30)); vePhong();
    qt.veThanh();
  }
  $('taoPhong').onclick = () => tao(); $('moQuen').onclick = () => tao(true); $('roiPhong').onclick = () => { const p = phong, k = p?.chu && p.ke?.mo ? p.ke : null; if (!k) return dong(); moMenu($('roiPhong'), [{ chu: T`Rời phòng, giao lại cho ${tenKhach(k)}`, lam: () => giaoPhong(k, true) }, { chu: T('Đóng phòng với mọi người'), lam: () => dong() }], T('Rời phòng')); }; $('phatLuon').onclick = () => phong?.phatLuon?.();
  const maNhap = MA.o($('nhapPhong'), $('vaoPhong')); $('vaoPhong').onclick = () => vao(maNhap());
  $('vaoMoi').onclick = () => vao(moi); $('chungNguon').onclick = () => qt.nguon.mo(); $('ngheLai').onclick = () => { phong.boN = phong.moN = ''; khopNgoai(); ve(); };
  $('ngoaiLink').href = TRANG_WEB;
  $('chepMa').onclick = async () => qt.bao(await chepChu(phong.ma) ? T('Đã chép mã phòng.') : T`Chưa chép được, mã phòng là ${phong.ma}.`);
  // Mời bằng mã. Link kiểu #phong= vẫn mở được vì các bản trước 2.6.0 còn gửi.
  const docLink = () => { moi = dungDuoc && /^#phong=/.test(location.hash) ? MA.doc(location.hash) : ''; return !!moi; };

  return {
    ten: T('Nghe chung'), doiMuc, coNgoai: () => !!phong?.ngoai, biaPhong: () => khach() ? biaSp(phong.ngoai?.anh) : '', xinYt, khachDung() { if (khach()) { phong.tamDung = true; veTin(); } }, khachTat() { const p = phong; if (khach() && p.ngoai) { p.boN = p.ngoai.loai + p.ngoai.id; setTimeout(ve); } }, xinFile, guiLoi, loiPhong, lenHat, batDauHat, thoiHat, chinhHat, guiDiem, khucHat: TP.khucHat, thuHat: TP.thuHat, khanSan, get sanHat() { return phong?.sanHat || null; }, tenSan, toiHat: () => !!phong?.toiHat, nguoiHat: () => tenSan(phong?.sanHat),
    // Hai người trên sân khấu: 0 là người lên trước, 1 là người vào song ca
    vaiSan() { const s = phong?.sanHat; return !s || s.i2 === undefined ? null : s.i === soToi() ? 0 : s.i2 === soToi() ? 1 : null; }, giongSan(k = 0) { const s = phong?.sanHat, i = s && (k ? s.i2 : s.i); return !s || i === undefined ? null : Math.min(1, (i === soToi() ? TP.mucToi() : TP.muc(i)) * 1.8); },
    caSiSan() { const s = phong?.sanHat; return s ? [s.i, s.i2].filter(i => i !== undefined).map(i => cacNguoi().find(n => n.i === i)?.nv || null) : []; }, b30: () => !!phong && (phong.chu || !!phong.b30), soToi, cacNguoi: () => cacNguoi(), baoToi, vui: () => V, thaQua, thu: { TP, CHAT, V }, cho, khach, docLink, doiDs, veTin: ve, vao() { ve(); CHAT.xem(); }, chuPhong: () => !!phong?.chu, xem: () => phong,
    doiPhat() {
      const p = phong; if (p.ngoai) { if (p.boN) return $('ngheLai').click(); if (!p.nN?.chay && !p.tamDung) return qt.bao(T('Chủ phòng đang dừng nhạc.')); p.tamDung = !p.tamDung; p.nghiCh = 0; qt.yt().phong.lam(p.tamDung ? 'dung' : 'chay'); p.nghiN = 0; return; }
      if (qt.au.paused && !p.nhip?.chay) return qt.bao(p.nhip ? T('Chủ phòng đang dừng nhạc.') : T('Chủ phòng chưa phát bài nào.')); p.tamDung = !p.tamDung && !qt.au.paused; if (p.tamDung) qt.au.pause(); else khop();
    },
  };
}
