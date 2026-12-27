'use strict';
/*
  Báo thức bằng nhạc: tới giờ thì phát nhạc nhỏ rồi to dần. Mở từ nút hẹn giờ.
  Máy phải bật và Quanh tai phải đang mở. Trong ứng dụng Windows, có hẹn báo thức thì main.js giữ cho máy không tự ngủ và đóng cửa sổ chỉ là cất xuống cạnh đồng hồ.
  Nhạc không lên được sau 20 giây (mất mạng, bài đã xóa) thì reo chuông tự tạo, khỏi ngủ quên. Điện thoại khóa máy là trang bị dừng nên không có mục này.
*/
function cheBaoThuc(qt) {
  const { $, cd, app, bao } = qt, KHO = 'quanhtai.baothuc', NGAY = [1, 2, 3, 4, 5, 6, 0], TEN = [T('CN'), T('T2'), T('T3'), T('T4'), T('T5'), T('T6'), T('T7')], TEN_DAI = [T('Chủ nhật'), T('thứ Hai'), T('thứ Ba'), T('thứ Tư'), T('thứ Năm'), T('thứ Sáu'), T('thứ Bảy')];
  const duoc = !!app || !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)), h = $('hopThuc'), reoH = $('hopReo');
  let bt = { bat: false, gio: '06:30', ngay: [], nguon: '', len: 3, to: .8 }, den = 0, reo = null;
  try { const c = JSON.parse(localStorage.getItem(KHO)); if (c && /^([01]\d|2[0-3]):[0-5]\d$/.test(c.gio)) bt = { bat: !!c.bat, gio: c.gio, ngay: (Array.isArray(c.ngay) ? c.ngay : []).filter(n => NGAY.includes(n)), nguon: String(c.nguon ?? ''), len: [0, 1, 3, 5, 10].includes(c.len) ? c.len : 3, to: Math.min(1, Math.max(.2, +c.to || .8)) }; } catch { /* bỏ qua */ }
  const luu = () => { try { localStorage.setItem(KHO, JSON.stringify(bt)); } catch { /* đầy chỗ */ } };
  // Lần reo kế tiếp tính từ lúc tu. Không chọn ngày nào thì reo một lần, vào giờ đó gần nhất.
  function lanKe(tu = Date.now()) {
    const [g, p] = bt.gio.split(':').map(Number); for (let i = 0; i < 8; i++) { const d = new Date(tu); d.setDate(d.getDate() + i); d.setHours(g, p, 0, 0); if (+d > tu && (!bt.ngay.length || bt.ngay.includes(d.getDay()))) return +d; } return 0;
  }
  const conLai = ms => { const p = Math.max(1, Math.round(ms / 60000)), g = Math.floor(p / 60); return g ? p % 60 ? T`${g} giờ ${p % 60} phút` : T`${g} giờ` : T`${p} phút`; };
  function canh(luc) { den = luc ?? (bt.bat && duoc ? lanKe() : 0); app?.baoThuc?.({ den }); ve(); }
  function ve() {
    $('henGio').classList.toggle('co-thuc', !!den);
    if (!h.open) return; $('thucBat').setAttribute('aria-checked', bt.bat); $('thucGio').value = bt.gio; $('thucLen').value = bt.len; $('thucTo').value = bt.to; qt.toDay($('thucTo'));
    for (const o of $('thucNgay').querySelectorAll('input')) o.checked = bt.ngay.includes(+o.value);
    const d = den && new Date(den); $('thucChu').textContent = !den ? T('Chưa bật báo thức.') : T`Reo lúc ${`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`} ${TEN_DAI[d.getDay()]}, còn ${conLai(den - Date.now())}.`;
  }
  function veNguon() {
    const co = [['', T('Mọi bài trong danh sách')], ...qt.danhSach().cacDs().map(d => [d.id, d.ten]), ...(qt.yt().bang.kho().thich.length ? [['+thich', T('Bài YouTube yêu thích')]] : []), ['+chuong', T('Tiếng chuông')]];
    $('thucNguon').replaceChildren(...co.map(([v, c]) => new Option(c, v))); if (!co.some(c => c[0] === bt.nguon)) bt.nguon = ''; $('thucNguon').value = bt.nguon;
  }
  function mo() { veNguon(); h.showModal(); ve(); }

  // ---- Tiếng ----
  const dangChay = () => { const x = qt.xaDang, w = qt.webTin; return x ? !!x.chay && !x.cho && !x.dangMo : qt.tab ? !app || !!w?.chay && w.luc > 0 : !qt.au.paused && qt.au.currentTime > 0; };
  function toDan(gain, tu, toi, giay) { const t = qt.ctx.currentTime; gain.cancelScheduledValues(t); gain.setValueAtTime(giay ? Math.max(.0005, tu) : toi, t); if (giay) gain.exponentialRampToValueAtTime(Math.max(.001, toi), t + giay); }
  function chuong(giay, toi) {
    const c = qt.ctx, ra = new GainNode(c), NOT = [523.25, 659.25, 783.99, 1046.5]; ra.connect(c.destination); toDan(ra.gain, .02, toi, giay); let n = 0;
    const danh = () => { NOT.forEach((f, i) => { const t = c.currentTime + .05 + i * .28, o = new OscillatorNode(c, { frequency: f }), p = new OscillatorNode(c, { frequency: f * 2.76 }), g = new GainNode(c, { gain: 0 }), k = new GainNode(c, { gain: .18 }); o.connect(g); p.connect(k).connect(g); g.connect(ra); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.4, t + .01); g.gain.exponentialRampToValueAtTime(.0005, t + 1.9); for (const x of [o, p]) { x.start(t); x.stop(t + 2); } }); if (++n > 170) tat(); };
    danh(); const lap = setInterval(danh, 3500); return () => { clearInterval(lap); ra.gain.cancelScheduledValues(c.currentTime); ra.gain.setTargetAtTime(0, c.currentTime, .08); setTimeout(() => ra.disconnect(), 700); };
  }
  function bai() {
    if (bt.nguon === '+thich') { const y = qt.yt().bang.kho().thich; return y.length ? () => qt.yt().phatThich(y[Math.floor(Math.random() * y.length)]) : null; }
    const ds = qt.danhSach().cua(bt.nguon).filter(b => b !== qt.BAI_MAU), b = ds[cd.tron ? Math.floor(Math.random() * ds.length) : 0]; return b ? () => qt.phatBai(b, { ds: bt.nguon }) : null;
  }
  // thu: bấm Nghe thử thì to dần trong 8 giây rồi thôi
  async function keu(thu = false) {
    tat(); const giay = thu ? 8 : bt.len * 60, toi = bt.to * bt.to, r = reo = { thu, cu: cd.volume, chuong: null, hen: [], nhac: false };
    if (!thu) { const d = new Date(); $('reoGio').textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; $('reoNgay').textContent = `${TEN_DAI[d.getDay()]}, ${d.toLocaleDateString(TIENG === 'en' ? 'en-GB' : 'vi-VN', { day: 'numeric', month: 'long' })}`; if (!reoH.open) reoH.showModal(); app?.baoThuc?.({ den: 0, reo: true }); }
    await qt.moMay(); if (reo !== r) return; const reoChuong = () => { if (reo === r && !r.chuong) r.chuong = chuong(giay, toi); };
    const chay = dangChay(), p = !chay && !qt.chung().xem() && bt.nguon !== '+chuong' && bai();       // đang nghe nhạc hoặc đang ở trong phòng thì để yên nhạc, chỉ thêm chuông
    if (!p) reoChuong(); else {
      r.nhac = true; const v = $('volume'); cd.volume = bt.to; v.value = bt.to; qt.toDay(v); toDan(qt.may.volume.gain, .0016, toi, giay);
      try { await p(); } catch { /* không mở được thì chuông thay */ }
      r.hen.push(setTimeout(() => { if (reo === r && !dangChay()) { reoChuong(); if (!thu) bao(T('Không mở được nhạc nên báo thức reo chuông.')); } }, thu ? 6000 : 20000));
    }
    if (thu) { $('thucThu').textContent = T('Dừng thử'); r.hen.push(setTimeout(() => tat(), 13000)); }
  }
  function tat(giuNhac = false) {
    const r = reo; if (!r) return; reo = null; r.hen.forEach(clearTimeout); r.chuong?.(); $('thucThu').textContent = T('Nghe thử'); if (reoH.open) reoH.close(); if (!r.nhac) return;
    const v = $('volume'); if (!giuNhac) { qt.dungNhac(); cd.volume = r.cu; v.value = r.cu; qt.toDay(v); } const g = qt.may.volume.gain; g.cancelScheduledValues(qt.ctx.currentTime); setTimeout(() => qt.may.datVolume(cd.volume), giuNhac ? 0 : 200);
  }
  $('volume').addEventListener('input', () => { if (reo?.nhac) { qt.may.volume.gain.cancelScheduledValues(qt.ctx.currentTime); reo.cu = +$('volume').value; } }, true);      // người nghe tự chỉnh âm lượng thì thôi to dần

  // Máy vừa ngủ dậy thì hẹn có thể đã qua. Trễ trong 10 phút vẫn reo, trễ hơn thì chỉ báo lại.
  setInterval(() => {
    if (!den) return; const tre = Date.now() - den; if (tre < 0) { if (h.open) ve(); return; }
    if (!bt.ngay.length) { bt.bat = false; luu(); } canh(); if (tre < 6e5) keu(); else bao(T`Lúc ${bt.gio} máy đang ngủ hoặc ứng dụng chưa mở nên báo thức không reo.`);
  }, 1000);

  $('thucNgay').replaceChildren(...NGAY.map(n => { const l = document.createElement('label'), o = document.createElement('input'), s = document.createElement('span'); o.type = 'checkbox'; o.value = n; o.setAttribute('aria-label', TEN_DAI[n]); s.textContent = TEN[n]; l.append(o, s); return l; }));
  const doi = m => { Object.assign(bt, m); luu(); canh(); };
  $('thucBat').onclick = () => { qt.moMay(); doi({ bat: !bt.bat }); }; $('thucGio').onchange = e => { if (e.target.value) doi({ gio: e.target.value.slice(0, 5), bat: true }); };
  $('thucNgay').onchange = () => doi({ ngay: [...$('thucNgay').querySelectorAll('input:checked')].map(o => +o.value) }); $('thucNguon').onchange = e => doi({ nguon: e.target.value }); $('thucLen').onchange = e => doi({ len: +e.target.value }); $('thucTo').oninput = e => { qt.toDay(e.target); doi({ to: +e.target.value }); };
  $('thucThu').onclick = () => reo ? tat() : keu(true); h.addEventListener('close', () => { if (reo?.thu) tat(); }); reoH.addEventListener('cancel', e => e.preventDefault());
  $('reoTat').onclick = () => tat(); $('reoNghe').onclick = () => tat(true); $('reoThem').onclick = () => { tat(); canh(Date.now() + 6e5); bao(T('10 phút nữa báo thức reo lại.')); };
  canh();
  return { duoc, mo, den: () => den, chu: () => den ? T`Báo thức ${`${String(new Date(den).getHours()).padStart(2, '0')}:${String(new Date(den).getMinutes()).padStart(2, '0')}`}` : T('Báo thức bằng nhạc') };
}
