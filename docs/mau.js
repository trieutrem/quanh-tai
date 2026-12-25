'use strict';
/*
  Giao diện: Mận, Đỏ, Tuyết, Tết. Bảng màu nằm hết ở đầu giao-dien.css, file này đọc ra cho các hình vẽ bằng canvas dùng chung.
  Chạy ngay trong phần head để trang mở lên đã đúng màu, không chớp màu cũ. Đổi giao diện thì màu mới loan ra từ chỗ vừa bấm.
*/
const GIAO = { man: 'Mận', do: 'Đỏ', tuyet: 'Tuyết', tet: 'Tết' };
const Mau = {
  doc() {
    const s = getComputedStyle(document.documentElement);
    for (const k of ['nen', 'nen-sau', 'nen-noi', 'nen-bam', 'chu', 'chu-mo', 'chu-vua', 'vien', 'ray', 'trai', 'phai', 'phai-chu', 'duong', 'ao1', 'ao2', 'song', 'gong', 'gong-sang', 'toc', 'toc-sang', 'nut', 'nut-chu', 'nut-ro']) Mau[k.replace(/-(.)/, (_, c) => c.toUpperCase())] = s.getPropertyValue(`--${k}`).trim();
  },
  mo: (k, a) => Mau[k] + Math.round(a * 255).toString(16).padStart(2, '0'),           // màu trong bớt
  so: k => [1, 3, 5].map(i => parseInt(Mau[k].slice(i, i + 2), 16)),
};
{
  let g = 'man'; try { g = JSON.parse(localStorage.getItem('quanhtai.caidat') || '{}').giao; } catch { /* trình duyệt chặn lưu */ }
  document.documentElement.dataset.giao = Object.hasOwn(GIAO, g) ? g : 'man'; Mau.doc();
}

function cheGiao(qt) {
  const { $, cd, app } = qt, goc = document.documentElement, h = $('hopGiao'), ds = $('giaoDs');
  if (!Object.hasOwn(GIAO, cd.giao)) cd.giao = 'man';
  const vo = () => { document.querySelector('meta[name=theme-color]').content = Mau.nen; app?.doiMau?.({ nen: Mau.nen, chu: Mau.chu, noi: Mau.nenNoi }); };

  function thay(k) { cd.giao = k; goc.dataset.giao = k; Mau.doc(); qt.doiMau(); veRoi(true); danhDau(); qt.luu(); }
  function danhDau() { for (const n of ds.querySelectorAll('button')) n.setAttribute('aria-checked', n.dataset.giao === cd.giao); }
  // Trình duyệt chụp màn cũ và màn mới, màn mới hiện dần trong một vòng tròn lớn lên từ chỗ bấm
  let dang = null;
  function doi(k, x, y) {
    if (k === cd.giao || dang) return;
    if (!document.startViewTransition || qt.itChuyenDong.matches || document.hidden) { thay(k); return vo(); }
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)), lau = qt.mucNhe() === 2 ? 480 : 820;
    goc.classList.add('loang'); dang = document.startViewTransition(() => thay(k));
    dang.ready.then(() => {
      goc.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: lau, easing: 'cubic-bezier(.45, .05, .25, 1)', pseudoElement: '::view-transition-new(root)' });
      setTimeout(vo, lau * .55);
    }).catch(vo);
    const day = dang, hen = setTimeout(() => day.skipTransition(), lau + 1500);          // máy bận quá thì thôi loan, vào thẳng màu mới
    dang.finished.catch(() => {}).finally(() => { clearTimeout(hen); dang = null; goc.classList.remove('loang'); vo(); });
  }

  ds.replaceChildren(...Object.entries(GIAO).map(([k, ten]) => {
    const li = document.createElement('li'), n = document.createElement('button'), o = document.createElement('span'), t = document.createElement('b');
    n.type = 'button'; n.dataset.giao = k; n.setAttribute('role', 'radio'); o.className = 'mau-thu'; o.append(document.createElement('i'), document.createElement('i')); t.textContent = ten; n.append(o, t);
    n.onclick = e => { const r = o.getBoundingClientRect(); doi(k, e.clientX || r.x + r.width / 2, e.clientY || r.y + r.height / 2); }; li.append(n); return li;
  }));
  $('doiGiao').onclick = () => { danhDau(); h.showModal(); }; h.addEventListener('click', e => { if (e.target === h) h.close(); });

  // ---- Tuyết rơi, hoa mai hoa đào rơi, nằm dưới mọi thứ. Máy yếu thì rơi ít hoặc thôi ----
  const lop = $('trangTri'), HINH = {
    tuyet: ['<circle cx="12" cy="12" r="6" fill="#fff"/>', '<path d="M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M12 6 9.500 3.700M12 6l2.500-2.300M12 18l-2.500 2.300M12 18l2.500 2.300" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/>'],
    tet: ['#ffd23f', '#ff9fb6'].map((m, i) => [0, 72, 144, 216, 288].map(a => `<ellipse cx="12" cy="6.200" rx="4.300" ry="5" fill="${m}" transform="rotate(${a} 12 12)"/>`).join('') + `<circle cx="12" cy="12" r="2.400" fill="${i ? '#d6365f' : '#d9731a'}"/>`),
  };
  const hoa = (x, y, r, i = 0) => `<svg x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" viewBox="0 0 24 24">${HINH.tet[i]}</svg>`;
  const la = (x, y, d, goc) => `<path d="M0 0 ${d} -3M0 0 ${d} 3M0 0 ${d * 1.1} 0" transform="translate(${x} ${y}) rotate(${goc})"/>`;
  const CANH = {
    tet: '<g fill="none" stroke="#5a2412" stroke-linecap="round"><path d="M-6 26C50 34 96 58 150 60s70 26 92 58" stroke-width="7"/><path d="M70 42c18 26 22 54 20 86M150 60c22-14 40-18 62-14" stroke-width="4.500"/><path d="M90 92c12 6 20 16 24 30M186 72c18 2 34 10 46 22" stroke-width="3"/></g>'
      + [[36, 30, 15], [96, 50, 19], [88, 128, 14], [116, 124, 12], [152, 64, 16], [214, 44, 15], [236, 96, 12], [242, 122, 14], [92, 88, 12], [186, 78, 11]].map(([x, y, r]) => hoa(x, y, r)).join('') + '<g fill="#ffb52e"><circle cx="62" cy="58" r="5"/><circle cx="128" cy="78" r="4.500"/><circle cx="198" cy="60" r="4.500"/><circle cx="224" cy="70" r="4"/></g>',
    tuyet: '<path d="M-6 22C60 34 130 42 236 84" fill="none" stroke="#6b5a4d" stroke-width="5" stroke-linecap="round"/><g fill="none" stroke="#3f7a63" stroke-width="3" stroke-linecap="round">'
      + Array.from({ length: 13 }, (_, i) => { const x = 14 + i * 17, y = 25 + i * 1.6 + i * i * .22; return la(x, y, 40 - i, 78 - i * 2) + la(x, y, 34 - i, -34 + i); }).join('') + '</g><path d="M4 18c36-2 70 8 104 14 40 6 84 20 122 42-46-12-86-18-126-24C70 45 38 36 4 32z" fill="#fff"/>',
  };
  let khoa = '';
  function veRoi(doiMau) {
    const k = cd.giao, co = HINH[k] && !qt.itChuyenDong.matches, so = co ? [innerWidth < 701 ? 12 : 20, 9, 0][qt.mucNhe()] : 0, moi = `${k} ${so}`; if (moi === khoa && !doiMau) return; khoa = moi;
    const ra = []; if (CANH[k]) { const c = document.createElement('div'); c.className = 'canh'; c.innerHTML = `<svg viewBox="0 0 260 180" aria-hidden="true">${CANH[k]}</svg>`; ra.push(c); }
    for (let i = 0; i < so; i++) {
      const o = document.createElement('i'), t = document.createElement('i'), xa = Math.random(), s = o.style, lau = 26 - xa * 12;
      t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${HINH[k][k === 'tuyet' ? +(xa > .55) : i % 2]}</svg>`; o.append(t);
      s.left = `${(i + Math.random()) / so * 100}%`; s.width = `${k === 'tuyet' ? 7 + xa * 15 : 11 + xa * 13}px`; s.opacity = (.45 + xa * .5).toFixed(2); s.animationDuration = `${lau.toFixed(1)}s`; s.animationDelay = `${(-Math.random() * lau).toFixed(1)}s`;
      t.style.animationDuration = `${(5 + Math.random() * 5).toFixed(1)}s`; t.style.animationDelay = `${(-Math.random() * 6).toFixed(1)}s`; ra.push(o);
    }
    lop.replaceChildren(...ra);
  }
  new ResizeObserver(() => lop.style.setProperty('--dau', `${document.querySelector('header').offsetHeight - 2}px`)).observe(document.querySelector('header'));   // cành cây treo ngay dưới đầu trang
  // Chỉ rơi khi đang nhìn vào cửa sổ này. Chuyển sang chương trình khác thì đứng yên, khỏi tốn máy lúc nghe nền.
  let che = false; const xem = () => goc.classList.toggle('khuat', che || document.hidden || !document.hasFocus()); app?.khiKhuat?.(co => { che = co; xem(); }); document.addEventListener('visibilitychange', xem); addEventListener('focus', xem); addEventListener('blur', xem); xem();
  veRoi(); vo();
  return { veRoi, doi };
}
