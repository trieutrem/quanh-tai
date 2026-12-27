'use strict';
/*
  Chuyển qua lại cho mượt: viên đang chọn trượt từ mục cũ sang mục mới, phần bên phải lướt theo cùng hướng, và nút thu gọn, mở lại cột bên phải.
  Viên trượt (.truot) là một thẻ i nằm dưới chữ. Máy khỏe thì lúc trượt có thêm một giọt kính trong (.giot) đi trên mặt chữ, chữ bên dưới cong theo (kinh.js).
  Chưa chạy tới file này thì mục đang chọn vẫn tô nền như thường, xem .chon trong giao-dien.css.
*/
function cheTruot(qt) {
  const { $, cd, itChuyenDong } = qt, nhom = new Map(), yen = () => itChuyenDong.matches || qt.mucNhe() === 2 || document.hidden, EM = 'cubic-bezier(.3, .75, .25, 1)';
  const daChon = g => g.querySelector('input:checked')?.parentElement || g.querySelector('button[aria-current]');

  // Đo xong hết các hàng nút rồi mới đặt viên trượt. Đo xen kẽ với đặt thì trình duyệt phải xếp lại trang sau mỗi hàng.
  const doc = g => { const o = daChon(g); return g.offsetWidth ? [o, o?.offsetLeft, o?.offsetTop, o?.offsetWidth, o?.offsetHeight] : null; }, datHet = (ds, dong) => { for (const [g, s] of ds.map(g => [g, doc(g)])) dat(g, dong, s); };
  function dat(g, dong = true, so = doc(g)) {
    const m = nhom.get(g), i = m.i; if (!so) { m.x = null; return; }
    const [o, x, y, w, h] = so; if (!o) { i.style.opacity = 0; m.x = null; return; }
    if (m.x === x && m.w === w && m.y === y && m.h === h) return;
    const doiMuc = m.x !== null && m.o !== o && m.y === y, x0 = doiMuc && m.chay?.playState === 'running' ? i.getBoundingClientRect().left - g.getBoundingClientRect().left + g.scrollLeft : m.x, w0 = m.w; m.chay?.cancel(); m.giot?.remove();
    Object.assign(m, { x, y, w, h, o }); Object.assign(i.style, { opacity: 1, width: `${w}px`, height: `${h}px`, transform: `translate(${x}px, ${y}px)` });
    if (!dong || !doiMuc || yen()) return;
    // Giữa đường thì viên dài ra và dẹt đi một chút, tới nơi thì về đúng cỡ
    const wg = Math.max(w0, w) * 1.22, xg = (x0 + w0 / 2 + x + w / 2) / 2 - wg / 2;
    m.chay = i.animate([{ transform: `translate(${x0}px, ${y}px)`, width: `${w0}px` }, { transform: `translate(${xg}px, ${y}px) scaleY(.9)`, width: `${wg}px`, offset: .45 }, { transform: `translate(${x}px, ${y}px)`, width: `${w}px` }], { duration: 400, easing: EM });
    if (!qt.kinh?.cong()) return;
    const gw = Math.round(Math.max(w0, w) + 10), gh = h + 8, k = m.giot = document.createElement('i'); k.className = 'giot'; k.style.cssText = `width:${gw}px;height:${gh}px`; g.append(k); qt.kinh.giot(k, gw, gh);
    const cho = (a, b) => `translate(${a + b / 2 - gw / 2}px, ${y - 4}px)`;
    k.animate([{ transform: `${cho(x0, w0)} scale(.94)`, opacity: 0 }, { opacity: 1, offset: .18 }, { opacity: 1, offset: .7 }, { transform: `${cho(x, w)} scale(.96)`, opacity: 0 }], { duration: 460, easing: EM }).onfinish = () => k.remove();
  }
  const canh = new ResizeObserver(ds => datHet(ds.map(d => d.target), false));
  const them = g => { if (nhom.has(g)) return; const i = document.createElement('i'); i.className = 'truot'; i.setAttribute('aria-hidden', 'true'); nhom.set(g, { i, x: null }); g.prepend(i); g.classList.add('co-truot'); canh.observe(g);
    // Có nơi vẽ lại cả hàng nút, viên trượt bị xóa theo thì đặt lại vào
    new MutationObserver(ds => { if (ds.every(d => [...d.addedNodes, ...d.removedNodes].every(n => n.className === 'giot'))) return; const m = nhom.get(g); if (m.i.parentNode !== g) g.prepend(m.i); dat(g); }).observe(g, { childList: true }); };
  const xem = () => datHet([...nhom.keys()]);
  for (const g of document.querySelectorAll('.chon')) them(g);
  document.addEventListener('change', e => { const g = e.target.closest?.('.chon'); if (g && nhom.has(g)) dat(g); }); document.addEventListener('click', () => requestAnimationFrame(xem)); document.fonts?.addEventListener?.('loadingdone', xem);

  // ---- Sang mục khác: phần bên phải lướt vào theo hướng vừa đi ----
  const THU = ['nhac', 'yt', 'chung', 'nen', 'hat', 'muoi'];
  function sang(cu, moi) {
    if (cu !== moi) { xem(); qt.loi().dongBen(false); } apCot(moi); if (cu === moi || yen()) return; const d = THU.indexOf(moi) > THU.indexOf(cu) ? 1 : -1;
    [...cot.children].filter(s => s.offsetHeight).forEach((s, i) => s.animate([{ transform: `translateX(${d * 34}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, delay: i * 45, easing: EM, fill: 'backwards' }));
  }

  // ---- Thu gọn cột bên phải. Mỗi mục nhớ riêng, vì có mục mà phần cần bấm nằm hết ở cột này ----
  const cot = document.querySelector('aside'), nut = $('thuCot'), rong = matchMedia('(min-width: 941px) and (min-height: 621px)'); if (!Array.isArray(cd.gon)) cd.gon = []; let coLoi = false;
  function apCot(k = qt.che, dong = true) {
    const co = cd.gon.includes(k) && !coLoi, cu = document.body.classList.contains('gon-cot'); cot.inert = (co || coLoi) && rong.matches; const t = coLoi ? T('Đóng khung lời') : co ? T('Mở rộng cột bên phải') : T('Thu gọn cột bên phải'); nut.title = t; nut.setAttribute('aria-label', t); nut.setAttribute('aria-expanded', !co);
    if (co === cu) return; const w = cot.offsetWidth; document.body.classList.toggle('gon-cot', co); if (!dong || !rong.matches || yen() || qt.dh?.web) return;
    // Cột trượt ra ngoài, hình bay trượt vào giữa. Khung chỉ đổi cỡ một lần nên máy yếu cũng không khựng.
    const kieu = { duration: 380, easing: EM }, lech = co ? -w / 2 : w / 2, ra = { transform: `translateX(${w}px)`, opacity: .2, visibility: 'visible' }, vao = { transform: 'none', opacity: 1, visibility: 'visible' };
    if (!coLoi) cot.animate(co ? [vao, ra] : [ra, vao], kieu); nut.animate([{ transform: `translateX(${lech * 2}px)` }, { transform: 'none' }], kieu);
    for (const e of document.querySelectorAll('.san > :not([hidden])')) if (e.offsetWidth) e.animate([{ transform: `translateX(${e.id === 'hoiHinh' ? lech * 2 : lech}px)` }, { transform: 'none' }], kieu);
  }
  function gon(co, k = qt.che) { cd.gon = cd.gon.filter(m => m !== k); if (co) cd.gon.push(k); qt.luu(); apCot(k); }
  // Khung lời chiếm chỗ của cột: cột thụt vào trong rồi ẩn, khung lời trượt ra từ mép phải. Đóng lời thì ngược lại.
  function loi(mo, dong = true) {
    if (mo === coLoi) return; const da = cd.gon.includes(qt.che), w = cot.offsetWidth; coLoi = mo; document.body.classList.toggle('mo-loi', mo); apCot(qt.che, dong); if (!dong || !rong.matches || yen()) return;
    const thut = { transform: 'translateX(-36px) scale(.93)', opacity: 0, visibility: 'visible' }, day = { transform: 'none', opacity: 1, visibility: 'visible' }, kieu = { duration: 380, easing: EM };
    if (!da) cot.animate(mo ? [day, thut] : [thut, day], kieu); if (mo) $('hopLoi').animate([{ transform: `translateX(${w}px)`, opacity: .3 }, { transform: 'none', opacity: 1 }], kieu);
  }
  nut.onclick = () => coLoi ? qt.loi().dongBen() : gon(!cd.gon.includes(qt.che)); rong.addEventListener('change', () => { qt.loi().dongBen(false); apCot(); });
  return { xem, sang, rong, loi, moCot() { qt.loi().dongBen(false); if (cd.gon.includes(qt.che)) gon(false); } };
}
