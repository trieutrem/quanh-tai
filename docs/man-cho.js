'use strict';
/*
  Màn hình chờ: phủ kín màn hình, có đồng hồ, ảnh bìa lớn và câu đang hát. Chấm sáng chạy quanh ảnh bìa theo đúng chỗ tiếng đang bay tới.
  Mở bằng nút trên khung nhạc, phím F, hoặc tự hiện khi máy để yên một lúc (Cài đặt, mục Giao diện).
*/
function cheManCho(qt) {
  const { $, cd, bao, gio, toDay } = qt, h = $('manCho'), cham = $('mcCham');
  let mo = false, tu = false, toan = false, khoaMan = null, henVe = 0, xin = 0, henRanh = 0, nay = '', baiCu, chuNay = -1, phutCu = '', dich = 0, choChuot = null, cx = 0, cz = -1, to = 0, lucCham = 0, bo = true;
  const thang = () => !!qt.xaDang?.thang, dangChay = () => qt.xaDang ? qt.xaDang.chay : qt.tab ? !qt.app || !!qt.webTin?.chay : !qt.au.paused;
  const NGAY = new Intl.DateTimeFormat(TIENG === 'en' ? 'en-US' : 'vi-VN', { weekday: 'long', day: 'numeric', month: 'long' });

  function veBai() {                                        // ảnh, tên, ca sĩ lấy đúng những gì thanh phát đang hiện
    const u = /url\("?(.*?)"?\)/.exec($('bia').style.backgroundImage)?.[1] || '', k = `${u}|${$('ten').textContent}|${$('caSi').textContent}`; if (k === baiCu) return; baiCu = k;
    $('mcTen').textContent = $('ten').textContent; $('mcCa').textContent = $('caSi').textContent; const co = !$('bia').hidden;
    $('mcBia').style.backgroundImage = u ? `url("${u.replace('/mqdefault.', '/hqdefault.')}")` : ''; $('mcBia').textContent = u || !co ? '' : $('bia').textContent; h.classList.toggle('khong-anh', !u);
    const c = $('mcNen'), g = c.getContext('2d'); c.width = 64; c.height = 40; if (!u) return;
    const i = new Image(); i.onload = () => { if (baiCu !== k) return; if ('filter' in g) g.filter = 'blur(5px) saturate(1.4)'; const s = Math.max(64 / i.width, 40 / i.height) * 1.3; g.drawImage(i, 32 - i.width * s / 2, 20 - i.height * s / 2, i.width * s, i.height * s); }; i.src = u;   // phóng to từ ảnh bé xíu nên tự nhòe, không tốn máy
  }
  function veGio() {
    const d = new Date(), p = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; if (p === phutCu) return; phutCu = p;
    $('mcGio').textContent = p; const n = NGAY.format(d); $('mcNgay').textContent = n[0].toUpperCase() + n.slice(1);
    dich = (dich + 1) % 8; const a = dich / 8 * Math.PI * 2; h.style.setProperty('--dx', `${Math.round(Math.cos(a) * 10)}px`); h.style.setProperty('--dy', `${Math.round(Math.sin(a) * 8)}px`);      // mỗi phút xê dịch chút ít cho màn hình khỏi in bóng
  }
  function veLoi() {
    const { dong, chua } = qt.loi().ban(), co = dong.length && dong[0].t !== null && !chua, t = qt.lucBai() + .1; let i = -1; if (co) while (i + 1 < dong.length && dong[i + 1].t <= t) i++;
    const d = dong[i], s = !co ? '' : d?.chu || '', ke = co ? dong[i + 1]?.chu || '' : '', k = `${co ? 1 : 0}|${i}|${s}|${d?.am || ''}|${d?.dich || ''}`; h.classList.toggle('co-loi', !!co);
    if (k !== nay) {
      nay = k; chuNay = -1; const o = $('mcNay'); o.classList.toggle('tung', d?.tu?.length > 1);
      if (d?.tu?.length > 1) o.replaceChildren(...d.tu.flatMap(([, c], j) => { const e = document.createElement('i'); e.textContent = c; return j ? [' ', e] : [e]; })); else o.textContent = s;
      $('mcPhu').textContent = d?.am || d?.dich || ''; $('mcKe').textContent = ke; o.classList.toggle('dai', s.length > 44);
      if (co && !qt.itChuyenDong.matches && qt.mucNhe() < 2) $('mcLoi').animate([{ transform: 'translateY(14px)', opacity: 0 }, {}], { duration: 380, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    }
    if (d?.tu?.length > 1) { let n = 0; while (n < d.tu.length && d.tu[n][0] <= t) n++; if (n !== chuNay) { chuNay = n; [...$('mcNay').children].forEach((e, j) => e.classList.toggle('roi', j < n)); } }
  }
  function veThanh() {
    const a = $('tua'), b = $('mcTua'), chay = dangChay(); b.max = a.max; b.disabled = a.disabled; if (document.activeElement !== b || !b.matches(':active')) b.value = a.value; toDay(b);
    for (const [x, y] of [['mcLuc', 'luc'], ['mcDai', 'dai']]) if ($(x).textContent !== $(y).textContent) $(x).textContent = $(y).textContent;
    const u = chay ? '#i-dung' : '#i-phat', n = $('mcPhat').querySelector('use'); if (n.getAttribute('href') !== u) { n.setAttribute('href', u); $('mcPhat').setAttribute('aria-label', chay ? T('Tạm dừng') : T('Phát')); }
    $('mcTruoc').disabled = $('truoc').disabled; $('mcSau').disabled = $('sau').disabled;
  }
  // Chấm sáng: hướng lấy từ bộ âm thanh, còn khoảng cách thì giữ ở ngoài mép ảnh cho khỏi che ảnh
  function veCham() {
    const p = qt.may?.viTri()[0], m = qt.may?.muc() || [0, 0], bay = p && cd.bat && dangChay() && !thang() && !qt.sieu(); cham.classList.toggle('an', !bay); if (!bay) return;
    const l = Math.hypot(p.x, p.z) || 1, t = performance.now(), s = 1 - Math.exp(-Math.min(400, t - lucCham) / 70); lucCham = t; if (bo) { bo = false; cx = p.x / l; cz = p.z / l; } cx += (p.x / l - cx) * s; cz += (p.z / l - cz) * s; to += (Math.max(m[0], m[1]) - to) * s; const d = Math.hypot(cx, cz) || 1, a = cx / d, b = cz / d;
    cham.style.transform = `translate(${(a * 100).toFixed(2)}%, ${(b * 100).toFixed(2)}%)`; cham.style.setProperty('--to', (.7 + to * .9).toFixed(2));
  }
  let lanCham = 0;
  function khung() {
    xin = 0; if (!mo) return; const t = performance.now(); qt.tinTieng(); veCham();
    if (t - lanCham > 90) { lanCham = t; if (thang()) return dong(); veBai(); veGio(); veLoi(); veThanh(); }
    henVe = setTimeout(() => { xin = requestAnimationFrame(khung); }, document.hidden ? 1000 : cham.classList.contains('an') ? 200 : [18, 30, 45][qt.mucNhe()]);
  }

  const thucNut = () => { h.classList.remove('ranh'); clearTimeout(henRanh); henRanh = setTimeout(() => { if (mo && !h.querySelector('.mc-duoi:hover') && !document.activeElement?.matches?.('#manCho :focus-visible')) h.classList.add('ranh'); }, 3200); };
  const giuSang = () => { if (mo && !document.hidden) navigator.wakeLock?.request('screen').then(k => { mo ? khoaMan = k : k.release(); }).catch(() => {}); };
  document.addEventListener('visibilitychange', giuSang);
  async function moRa(tuMo) {
    if (mo || qt.kara?.dang) return; if (thang()) return bao(T('Đang nghe thẳng từ YouTube, Spotify thì khung phát phải nằm trên màn hình, nên chưa mở màn hình chờ được.'));
    mo = bo = true; tu = !!tuMo; choChuot = null; baiCu = nay = phutCu = '';
    if (!tu && !qt.laIOS && document.fullscreenEnabled && !document.fullscreenElement && !document.documentElement.classList.contains('nho')) {
      const yc = document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (!mo) return document.exitFullscreen(); toan = true; if (h.open) { h.close(); h.showModal(); } }).catch(() => {}); await Promise.race([yc, new Promise(f => setTimeout(f, 900))]); if (!mo) return;      // máy lên toàn màn hình chậm thì mở trước, lên rồi xếp lại cho nằm trên cùng
    }
    h.showModal(); h.focus({ preventScroll: true }); thucNut(); giuSang(); khung(); qt.song.ve();
    if (tu) h.classList.add('ranh');
  }
  function dong() {
    if (!mo) return; mo = false; clearTimeout(henVe); cancelAnimationFrame(xin); clearTimeout(henRanh); if (h.open) h.close(); khoaMan?.release().catch(() => {}); khoaMan = null;
    if (toan && document.fullscreenElement) document.exitFullscreen().catch(() => {}); toan = false; qt.thuc(800);
  }
  h.addEventListener('close', () => { if (!h.open && mo && !document.querySelector('#manCho[open]')) setTimeout(() => { if (mo && !h.open) dong(); }, 0); });
  document.addEventListener('fullscreenchange', () => { if (mo && toan && !document.fullscreenElement) dong(); });      // bấm Esc lúc toàn màn hình thì trình duyệt chỉ thoát toàn màn hình
  $('mcDong').onclick = dong; $('mcPhat').onclick = () => { qt.doiPhat(); setTimeout(veThanh, 60); }; $('mcTruoc').onclick = () => $('truoc').click(); $('mcSau').onclick = () => $('sau').click();
  $('mcTua').oninput = e => { toDay(e.target); $('mcLuc').textContent = gio(+e.target.value); }; $('mcTua').onchange = e => { qt.datLuc(+e.target.value); e.target.blur(); };
  // Tự hiện ra thì chạm vào là về, giống màn hình chờ của máy
  h.addEventListener('pointermove', e => { if (tu && e.pointerType === 'mouse') { choChuot ??= [e.clientX, e.clientY]; if (Math.hypot(e.clientX - choChuot[0], e.clientY - choChuot[1]) > 24) return dong(); return; } thucNut(); });
  h.addEventListener('pointerdown', e => { if (tu) { e.preventDefault(); return setTimeout(dong, 0); } thucNut(); });
  h.addEventListener('dblclick', e => { if (!e.target.closest('button, input')) dong(); });
  h.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; e.stopPropagation(); if (tu) { e.preventDefault(); return dong(); } thucNut();
    if (e.code === 'KeyF' || e.key === 'Escape') { e.preventDefault(); dong(); } else if (e.code === 'Space' && !e.target.closest('button')) { e.preventDefault(); $('mcPhat').click(); }
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.matches('input') && !$('mcTua').disabled) { e.preventDefault(); qt.datLuc(Math.max(0, qt.lucBai() + (e.key === 'ArrowLeft' ? -5 : 5))); }
  });
  $('moCho').onclick = () => moRa();
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !e.target.closest('input:not([type=range]), textarea, select, dialog') && !$('moCho').hidden && !qt.dh.web) { e.preventDefault(); moRa(); } });

  // ---- Để yên một lúc thì tự hiện ----
  let dung = performance.now(); for (const k of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(k, () => { dung = performance.now(); }, { capture: true, passive: true });
  function xetTu() {
    if (!cd.choTu || mo || performance.now() - dung < cd.choTu * 60000 || document.hidden || !document.hasFocus() || !dangChay() || thang()) return;
    if (qt.dh.web || qt.kara?.dang || qt.chung().xem() || $('moCho').hidden || document.querySelector('dialog:modal') || document.documentElement.classList.contains('nho') || document.activeElement?.matches?.('input:not([type=range]), textarea')) return; moRa(true);
  }
  setInterval(xetTu, 5000);
  return { mo: moRa, dong, get dang() { return mo; }, xetTu };
}
