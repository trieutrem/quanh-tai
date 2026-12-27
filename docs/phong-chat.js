'use strict';
/*
  Khung chat của phòng nghe chung, và lớp chat nổi trên sân khấu karaoke.
  Tin đi thẳng giữa các máy trong phòng (nghe-chung.js), chủ phòng giữ 60 tin gần nhất cho người vào sau đọc, đóng phòng là hết.
  Mỗi tin có mã "số của người.số thứ tự", nhờ vậy trả lời và thả tim đúng được một tin. Đoạn trích của tin được trả lời do chủ phòng ghép vào, người gửi không tự bịa được.
  Chữ của người khác chỉ được đặt bằng textContent, không bao giờ thành mã trang.
*/
function choTroChuyen(qt, K) {
  const { $ } = qt, DAI = 300, GIU = 60; let tin = [], chua = 0, henNoi = [], dem = Math.random() * 1e6 | 0, demLa = 0, traLoi = null;
  const dangXem = () => !document.hidden && (qt.kara?.dang || qt.che === 'chung' && document.body.dataset.phong === 'chat' && !qt.dh?.web);
  const gon = s => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s*\n\s*/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, DAI);
  const tron = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase(), tim1 = m => m ? tin.find(t => t.m === m) : null, motDong = (s, n) => { s = s.replace(/\s+/g, ' '); return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s; };
  const trich = m => { const t = tim1(m); return t && !t.he ? { ten: t.ten, chu: motDong(t.chu, 90), i: t.i } : null; }, soSach = a => (Array.isArray(a) ? a : []).filter(i => Number.isInteger(i) && i >= 0 && i < 256).slice(0, 12);

  // ---- Nhắc tên ----
  // Tên có dấu cách nên không cắt theo chữ, mà so với tên của những người đang ở trong phòng, tên dài trước
  const tenPhong = () => [...new Set(K.nguoi().map(n => n.ten))].sort((a, b) => b.length - a.length);
  function chia(chu) { const ra = [], ten = tenPhong(), thuong = chu.toLowerCase(); let a = 0; for (let i = thuong.indexOf('@'); i >= 0; i = thuong.indexOf('@', i + 1)) { const t = ten.find(t => thuong.startsWith(t.toLowerCase(), i + 1)); if (!t) continue; if (i > a) ra.push(chu.slice(a, i)); ra.push([chu.slice(i, i + 1 + t.length)]); a = i + 1 + t.length; i = a - 1; } if (a < chu.length) ra.push(chu.slice(a)); return ra; }
  const goiToi = chu => chia(chu).some(x => Array.isArray(x) && x[0].slice(1).toLowerCase() === qt.cd.ten.toLowerCase());

  function nut(hinh, chu, lam, lop = '') { const n = document.createElement('button'); n.type = 'button'; n.className = lop; n.title = chu; n.setAttribute('aria-label', chu); n.innerHTML = `<svg aria-hidden="true"><use href="#${hinh}"/></svg>`; n.onclick = e => { e.stopPropagation(); lam(); }; return n; }
  function dong(t, truoc, noi) {
    const li = document.createElement('li'); if (t.he) { li.className = 'he'; li.textContent = t.chu; return li; }
    const lien = truoc && !truoc.he && truoc.i === t.i && !t.td && t.luc - truoc.luc < 120000, p = document.createElement('p'); li.className = `${t.toi ? 'toi' : ''}${lien ? ' lien' : ''}${!t.toi && (goiToi(t.chu) || t.td?.i === K.toi()) ? ' goi' : ''}`; li.style.setProperty('--mau', K.mau(t.i)); li.title = new Date(t.luc).toLocaleTimeString(TIENG, { hour: '2-digit', minute: '2-digit' });
    p.append(...chia(t.chu).map(x => { if (typeof x === 'string') return x; const m = document.createElement('mark'); m.textContent = x[0]; return m; }));
    if (!t.toi && !lien) { const b = document.createElement('b'); b.textContent = t.ten; li.append(b); }
    if (t.td) { const q = document.createElement('q'), b = document.createElement('b'); b.textContent = t.td.ten; q.style.setProperty('--mau', K.mau(t.td.i)); q.append(b, ` ${t.td.chu}`); if (!noi) q.onclick = () => { const g = t.tl && $('chatDs').querySelector(`[data-ma="${CSS.escape(t.tl)}"]`); if (g) { g.scrollIntoView({ block: 'center', behavior: qt.itChuyenDong.matches ? 'auto' : 'smooth' }); g.classList.remove('nhay'); g.offsetWidth; g.classList.add('nhay'); } }; li.append(q); }
    li.append(p); if (noi || !t.m) return li;
    const minh = t.ai?.includes(K.toi()), h = document.createElement('span'); li.dataset.ma = t.m; h.className = 'tin-lam'; h.append(nut('i-yeu', minh ? T('Bỏ tim') : T('Thả tim'), () => bamTim(t), minh ? 'co' : ''), nut('i-tra', T('Trả lời'), () => datTra(t))); li.append(h);
    if (t.ai?.length) { const c = document.createElement('button'); c.type = 'button'; c.className = `tin-tim${minh ? ' co' : ''}`; c.innerHTML = '<svg aria-hidden="true"><use href="#i-yeu"/></svg>'; c.append(String(t.ai.length)); const ai = t.ai.map(i => K.nguoi().find(n => n.i === i)?.ten).filter(Boolean).join(', '); c.title = ai; c.setAttribute('aria-label', T`${t.ai.length} người thả tim: ${ai}`); c.onclick = e => { e.stopPropagation(); bamTim(t); }; li.append(c); }
    li.ondblclick = () => { getSelection()?.removeAllRanges(); if (!t.ai?.includes(K.toi())) bamTim(t); }; li.onclick = () => { if (getSelection()?.toString()) return; for (const e of $('chatDs').querySelectorAll('.mo')) if (e !== li) e.classList.remove('mo'); li.classList.toggle('mo'); }; return li;
  }
  function veLai() { $('chatDs').replaceChildren(...tin.map((t, i) => dong(t, tin[i - 1]))); $('chatTrong').hidden = !!tin.some(t => !t.he); cuon(true); veChua(); }
  function veMot(t) { const i = tin.indexOf(t), o = $('chatDs').children[i]; if (o) { const m = dong(t, tin[i - 1]); m.classList.add('yen'); if (o.classList.contains('mo')) m.classList.add('mo'); const f = o.contains(document.activeElement); o.replaceWith(m); if (f) m.querySelector('button')?.focus({ preventScroll: true }); } }
  const cuon = ep => { const o = $('chatDs'); if (ep || o.scrollHeight - o.scrollTop - o.clientHeight < 140) o.scrollTop = 1e9; };
  function veChua() { $('chatSo').textContent = chua > 9 ? '9+' : chua || ''; $('chatSo').hidden = !chua; }
  function them(t) {
    const truoc = tin.at(-1); tin.push(t); const o = $('chatDs'), ep = t.toi; o.append(dong(t, truoc)); if (tin.length > GIU) { tin.shift(); o.firstElementChild?.remove(); } $('chatTrong').hidden = !!tin.some(x => !x.he); cuon(ep);
    if (qt.kara?.dang) noiLen(t); if (t.he || t.toi) return;
    if (!dangXem()) { chua++; veChua(); const chu = motDong(t.chu, 90); if (!qt.kara?.dang) qt.bao(t.td?.i === K.toi() ? T`${t.ten} trả lời bạn: ${chu}` : goiToi(t.chu) ? T`${t.ten} nhắc tên bạn: ${chu}` : `${t.ten}: ${chu}`, T('Trả lời'), () => { mo(); datTra(t); }, goiToi(t.chu) || t.td?.i === K.toi() ? 12000 : undefined); }
  }
  function mo() { qt.veChe('chung'); K.muc('chat'); $('chatO').focus(); }
  // Trên sân khấu: năm tin mới nhất nổi lên rồi mờ dần
  function noiLen(t) { const o = $('kChatDs'), li = dong(t, null, true); o.append(li); while (o.children.length > 5) o.firstElementChild.remove(); henNoi.push(setTimeout(() => { li.classList.add('tan'); setTimeout(() => li.remove(), 600); }, t.he ? 4000 : 9000)); }

  // ---- Trả lời, thả tim ----
  function datTra(t) { traLoi = t; const o = $('chatTra'); o.hidden = !t; $('chatTraChu').replaceChildren(); if (!t) return; const b = document.createElement('b'); b.textContent = t.toi ? T('Trả lời chính mình') : T`Trả lời ${t.ten}`; $('chatTraChu').append(b, ` ${motDong(t.chu, 80)}`); $('chatO').focus(); }
  $('chatTraBo').onclick = () => { datTra(null); $('chatO').focus(); };
  function bamTim(t) { const i = K.toi(), co = !t.ai?.includes(i); if (i < 0 || K.nhanhTim()) return; datTim(t.m, i, co); K.guiTim(t.m, co, t.ai); }
  function datTim(m, i, co) { const t = tim1(m); if (!t) return null; t.ai = (t.ai || []).filter(x => x !== i); if (co) t.ai.push(i); veMot(t); return t.ai; }

  function gui(o) {
    const chu = gon(o.value); if (!chu || !K.xem()) return; if (K.nhanh()) return qt.bao(T('Bạn nhắn nhanh quá, đợi một chút nhé.')); o.value = ''; const tl = o.id === 'chatO' && traLoi?.m, m = `${K.toi()}.${++dem}`; datTra(null); if (K.chanChat(chu)) return;
    K.guiChat(chu, dem, tl || undefined); them({ i: K.toi(), ten: qt.cd.ten, chu, toi: true, luc: Date.now(), m, ...tl && trich(tl) ? { tl, td: trich(tl) } : {} });
  }
  for (const [f, o] of [['chatGo', 'chatO'], ['kChatGo', 'kChatO']]) {
    const O = $(o), g = document.createElement('div'); let ds = [], chon = 0; g.className = 'nhac-ten'; g.hidden = true; g.setAttribute('role', 'listbox'); g.setAttribute('aria-label', T('Nhắc tên ai')); $(f).append(g);
    const cho = () => { const v = O.value.slice(0, O.selectionStart), i = v.lastIndexOf('@'); return i < 0 || i && !/\s/.test(v[i - 1]) || v.length - i > 25 ? null : { i, chu: tron(v.slice(i + 1)) }; };
    const an = () => { g.hidden = true; ds = []; }, lay = ten => { const c = cho(); if (!c) return an(); const sau = O.value.slice(O.selectionStart); O.value = `${O.value.slice(0, c.i)}@${ten} ${sau.trimStart()}`; const v = c.i + ten.length + 2; O.setSelectionRange(v, v); an(); O.focus(); };
    const ve = () => { const c = cho(); ds = c ? K.nguoi().filter(n => !n.toi && tron(n.ten).startsWith(c.chu)).slice(0, 6) : []; chon = 0; g.hidden = !ds.length; g.replaceChildren(...ds.map((n, k) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', !k); b.style.setProperty('--mau', K.mau(n.i)); b.textContent = n.ten; b.onpointerdown = e => { e.preventDefault(); lay(n.ten); }; return b; })); };
    O.addEventListener('input', ve); O.addEventListener('blur', an);
    O.addEventListener('keydown', e => { if (e.key === 'Escape' && O.id === 'chatO' && g.hidden && traLoi) { e.stopPropagation(); return datTra(null); } if (g.hidden) return; const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { chon = (chon + d + ds.length) % ds.length; [...g.children].forEach((b, k) => b.setAttribute('aria-selected', k === chon)); } else if (e.key === 'Enter' || e.key === 'Tab') lay(ds[chon].ten); else if (e.key === 'Escape') an(); else return; e.preventDefault(); e.stopPropagation(); });
    $(f).onsubmit = e => { e.preventDefault(); gui(O); }; O.maxLength = DAI;
  }
  const maSach = m => /^\d{1,3}\.\d{1,9}$/.test(m || '') ? m : undefined, tdSach = d => d && typeof d === 'object' ? { ten: gon(d.ten).slice(0, 24), chu: gon(d.chu).slice(0, 90), i: +d.i || 0 } : undefined;
  return {
    gon, trich, datTim, coTin: m => !!tim1(m), maMoi: () => `255.${++demLa}`,
    them(i, ten, chu, o = {}) { chu = gon(chu); if (chu) them({ i, ten, chu, luc: Date.now(), m: maSach(o.m), tl: maSach(o.tl), td: tdSach(o.td) }); }, he(chu) { them({ he: true, chu, luc: Date.now() }); },
    nhanTim(m, ai) { const t = tim1(maSach(m)); if (t) { t.ai = soSach(ai); veMot(t); } },
    // Người vào sau nhận các tin gần đây
    cu: () => tin.filter(t => !t.he).slice(-30).map(t => ({ i: t.i, ten: t.ten, t: t.chu, l: Date.now() - t.luc, m: t.m, ...t.td ? { tl: t.tl, td: t.td } : {}, ...t.ai?.length ? { ai: t.ai } : {} })),
    nap(ds) { const cu = (Array.isArray(ds) ? ds : []).slice(-30).map(t => ({ i: +t?.i || 0, ten: gon(t?.ten).slice(0, 24), chu: gon(t?.t), luc: Date.now() - Math.max(0, Math.min(864e5, +t?.l || 0)), m: maSach(t?.m), tl: maSach(t?.tl), td: tdSach(t?.td), ai: soSach(t?.ai) })).filter(t => t.chu && !(t.m && tim1(t.m))); tin = [...cu, ...tin].sort((a, b) => a.luc - b.luc).slice(-GIU); veLai(); },
    xem() { if (dangXem() && chua) { chua = 0; } veChua(); cuon(true); }, xoa() { tin = []; chua = 0; henNoi.forEach(clearTimeout); henNoi = []; $('kChatDs').replaceChildren(); datTra(null); veLai(); }, get so() { return tin.length; }, get ds() { return tin; },
  };
}
