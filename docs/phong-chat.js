'use strict';
/*
  Khung chat của phòng nghe chung, và lớp chat nổi trên sân khấu karaoke.
  Tin đi thẳng giữa các máy trong phòng (nghe-chung.js), chủ phòng giữ 60 tin gần nhất cho người vào sau đọc, đóng phòng là hết.
  Chữ của người khác chỉ được đặt bằng textContent, không bao giờ thành mã trang.
*/
function choTroChuyen(qt, K) {
  const { $ } = qt, DAI = 300, GIU = 60; let tin = [], chua = 0, henNoi = [];
  const dangXem = () => !document.hidden && (qt.kara?.dang || qt.che === 'chung' && document.body.dataset.phong === 'chat' && !qt.dh?.web);
  const gon = s => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s*\n\s*/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, DAI);
  function dong(t, truoc) {
    const li = document.createElement('li'); if (t.he) { li.className = 'he'; li.textContent = t.chu; return li; }
    const lien = truoc && !truoc.he && truoc.i === t.i && t.luc - truoc.luc < 120000, p = document.createElement('p'); p.textContent = t.chu; li.className = `${t.toi ? 'toi' : ''}${lien ? ' lien' : ''}`; li.style.setProperty('--mau', K.mau(t.i)); li.title = new Date(t.luc).toLocaleTimeString(TIENG, { hour: '2-digit', minute: '2-digit' });
    if (!t.toi && !lien) { const b = document.createElement('b'); b.textContent = t.ten; li.append(b); } li.append(p); return li;
  }
  function veLai() { $('chatDs').replaceChildren(...tin.map((t, i) => dong(t, tin[i - 1]))); $('chatTrong').hidden = !!tin.some(t => !t.he); cuon(true); veChua(); }
  const cuon = ep => { const o = $('chatDs'); if (ep || o.scrollHeight - o.scrollTop - o.clientHeight < 140) o.scrollTop = 1e9; };
  function veChua() { $('chatSo').textContent = chua > 9 ? '9+' : chua || ''; $('chatSo').hidden = !chua; }
  function them(t) {
    const truoc = tin.at(-1); tin.push(t); const o = $('chatDs'), ep = t.toi; o.append(dong(t, truoc)); if (tin.length > GIU) { tin.shift(); o.firstElementChild?.remove(); } $('chatTrong').hidden = !!tin.some(x => !x.he); cuon(ep);
    if (qt.kara?.dang) noiLen(t); if (t.he || t.toi) return;
    if (!dangXem()) { chua++; veChua(); if (!qt.kara?.dang) qt.bao(`${t.ten}: ${t.chu.length > 90 ? `${t.chu.slice(0, 88)}…` : t.chu}`, T('Trả lời'), mo); }
  }
  function mo() { qt.veChe('chung'); K.muc('chat'); $('chatO').focus(); }
  // Trên sân khấu: năm tin mới nhất nổi lên rồi mờ dần
  function noiLen(t) { const o = $('kChatDs'), li = dong(t); o.append(li); while (o.children.length > 5) o.firstElementChild.remove(); henNoi.push(setTimeout(() => { li.classList.add('tan'); setTimeout(() => li.remove(), 600); }, t.he ? 4000 : 9000)); }
  function gui(o) { const chu = gon(o.value); if (!chu || !K.xem()) return; if (K.nhanh()) return qt.bao(T('Bạn nhắn nhanh quá, đợi một chút nhé.')); o.value = ''; K.guiChat(chu); them({ i: K.toi(), ten: qt.cd.ten, chu, toi: true, luc: Date.now() }); }
  for (const [f, o] of [['chatGo', 'chatO'], ['kChatGo', 'kChatO']]) { $(f).onsubmit = e => { e.preventDefault(); gui($(o)); }; $(o).maxLength = DAI; }
  return {
    gon, them(i, ten, chu, luc = Date.now()) { chu = gon(chu); if (chu) them({ i, ten, chu, luc }); }, he(chu) { them({ he: true, chu, luc: Date.now() }); },
    // Người vào sau nhận các tin gần đây
    cu: () => tin.filter(t => !t.he).slice(-30).map(t => ({ i: t.i, ten: t.ten, t: t.chu, l: Date.now() - t.luc })),
    nap(ds) { const cu = (Array.isArray(ds) ? ds : []).slice(-30).map(t => ({ i: +t?.i || 0, ten: gon(t?.ten).slice(0, 24), chu: gon(t?.t), luc: Date.now() - Math.max(0, Math.min(864e5, +t?.l || 0)) })).filter(t => t.chu); tin = [...cu, ...tin].slice(-GIU); veLai(); },
    xem() { if (dangXem() && chua) { chua = 0; } veChua(); cuon(true); }, xoa() { tin = []; chua = 0; henNoi.forEach(clearTimeout); henNoi = []; $('kChatDs').replaceChildren(); veLai(); }, get so() { return tin.length; },
  };
}
