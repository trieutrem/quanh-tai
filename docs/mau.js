'use strict';
/*
  Giao diện: Mận, Đỏ, Tuyết, Tết, và Theo ảnh bìa (lấy màu từ ảnh của bài đang nghe). Bảng màu nằm hết ở đầu giao-dien.css, file này đọc ra cho các hình vẽ bằng canvas dùng chung.
  Chạy ngay trong phần head để trang mở lên đã đúng màu, không chớp màu cũ. Đổi giao diện thì màu mới loan ra từ chỗ vừa bấm.
*/
const GIAO = { man: T('Mận'), do: T('Đỏ'), tuyet: T('Tuyết'), tet: T('Tết'), bia: T('Theo ảnh bìa') };
const Mau = {
  doc() {
    const s = getComputedStyle(document.documentElement);
    for (const k of ['nen', 'nen-sau', 'nen-noi', 'nen-bam', 'chu', 'chu-mo', 'chu-vua', 'vien', 'ray', 'trai', 'phai', 'phai-chu', 'duong', 'ao1', 'ao2', 'song', 'gong', 'gong-sang', 'toc', 'toc-sang', 'nut', 'nut-chu', 'nut-ro']) Mau[k.replace(/-(.)/, (_, c) => c.toUpperCase())] = s.getPropertyValue(`--${k}`).trim();
  },
  mo: (k, a) => Mau[k] + Math.round(a * 255).toString(16).padStart(2, '0'),           // màu trong bớt
  so: k => [1, 3, 5].map(i => parseInt(Mau[k].slice(i, i + 2), 16)),
};

// ---- Màu theo ảnh bìa ----
// Lấy bảng Mận làm khuôn: giữ nguyên độ sáng của từng màu, chỉ xoay sắc và đổi độ đậm. Nhờ vậy ảnh màu gì thì chữ vẫn rõ như ở Mận.
// Tính trong không gian OKLab, nơi hai màu cùng độ sáng thì mắt cũng thấy sáng ngang nhau. ma: { h: sắc chính, k: đậm nhạt, h2: sắc phụ }.
const MauBia = {
  KHUON: { nen: '#43163f', 'nen-sau': '#310f2e', 'nen-noi': '#5a2354', 'nen-bam': '#713369', 'nen-bam2': '#83407a', 'nen-re': '#451a41', chu: '#fbeaf0', 'chu-mo': '#d5aecb', 'chu-vua': '#e6c6de', vien: '#a0709a', ray: '#7d4a77', nut: '#fbeaf0', 'nut-chu': '#310f2e', 'menu-bam': '#edc9dc', 'menu-ke': '#d9a9c5', duong: '#8b5784', ao1: '#6b2c64', ao2: '#7a3872', song: '#b583ae', gong: '#c9a5c0', 'gong-sang': '#fbeaf0', toc: '#24091f', 'toc-sang': '#4a2443', l1: '#8a2f6c', l2: '#45307f', l3: '#7c2a55', bong: '#1a0618', man: '#21091f', hat: '#ff9ed0', k0: '#2a0d28', k1: '#4b1a46', s0: '#ff5fb0', s1: '#5aa8ff', s2: '#a86bff', n0: '#0e0412', n1: '#2b0f33' },
  lab(r, g, b) {
    const [R, G, B] = [r, g, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), l = Math.cbrt(.4122214708 * R + .5363325363 * G + .0514459929 * B), m = Math.cbrt(.2119034982 * R + .6806995451 * G + .1073969566 * B), s = Math.cbrt(.0883024619 * R + .2817188376 * G + .6299787005 * B);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  },
  hex(L, a, b) {
    const ra = k => { const l = (L + .3963377774 * a * k + .2158037573 * b * k) ** 3, m = (L - .1055613458 * a * k - .0638541728 * b * k) ** 3, s = (L - .0894841775 * a * k - 1.291485548 * b * k) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; };
    let k = 1, v = ra(1); while (k > 0 && v.some(x => x < -.0005 || x > 1.0005)) v = ra(k = Math.max(0, k - .04));      // màu quá đậm, màn hình không hiện được thì nhạt bớt
    return `#${v.map(x => { x = Math.max(0, Math.min(1, x)); return Math.round(255 * (x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055)).toString(16).padStart(2, '0'); }).join('')}`;
  },
  lch(h) { const [L, a, b] = MauBia.lab(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))); return [L, Math.hypot(a, b), Math.atan2(b, a) * 180 / Math.PI]; },
  // Bảng OKLab đủ mọi màu cho một ảnh. ma rỗng là bảng Mận nguyên gốc.
  bang(ma) {
    const ra = {}, goc = MauBia.lch(MauBia.KHUON.nen)[2];
    for (const [t, m] of Object.entries(MauBia.KHUON)) {
      const [L, C, H] = MauBia.lch(m); let h = H, c = C;
      if (ma) { const lech = ((H - goc + 540) % 360) - 180, phu = /^(l2|s1)$/.test(t); h = phu ? ma.h2 : ma.h + Math.max(-28, Math.min(28, lech)) * .7; c = C * ma.k * (/^l\d$/.test(t) ? 1.15 : 1); }
      h *= Math.PI / 180; ra[t] = [L, Math.cos(h) * c, Math.sin(h) * c];
    }
    return ra;
  },
  // Sắc chính của ảnh: gom điểm ảnh vào 24 múi màu, điểm càng đậm càng nặng ký, rồi chọn múi nặng nhất
  doc(i) {
    const n = 32, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), k = Math.max(n / i.width, n / i.height); g.drawImage(i, (n - i.width * k) / 2, (n - i.height * k) / 2, i.width * k, i.height * k);
    const d = g.getImageData(0, 0, n, n).data, mui = Array.from({ length: 24 }, () => [0, 0, 0, 0]); let tong = 0, so = 0;
    for (let j = 0; j < d.length; j += 4) { const [L, a, b] = MauBia.lab(d[j], d[j + 1], d[j + 2]), C = Math.hypot(a, b); so++; if (L < .16 || C < .015) continue; const w = C ** 1.2, m = mui[Math.floor(((Math.atan2(b, a) / Math.PI * 180 + 360) % 360) / 15) % 24]; m[0] += w; m[1] += a / C * w; m[2] += b / C * w; m[3] += C * w; tong += w; }
    if (tong / so < .008) return { h: 285, k: .22, h2: 250 };                                // ảnh đen trắng thì nền xám hơi xanh
    const quanh = q => [0, 1, 2, 3].map(x => mui[q][x] + .6 * (mui[(q + 1) % 24][x] + mui[(q + 23) % 24][x])), goc = m => (Math.atan2(m[2], m[1]) / Math.PI * 180 + 360) % 360, xep = mui.map((_, q) => q).sort((a, b) => quanh(b)[0] - quanh(a)[0]), m1 = quanh(xep[0]), h = goc(m1);
    const q2 = xep.find(q => { const l = Math.abs((goc(quanh(q)) - h + 540) % 360 - 180); return l > 50; }), m2 = q2 === undefined ? null : quanh(q2);
    return { h: Math.round(h), k: +Math.max(.45, Math.min(1.25, m1[3] / m1[0] / .11)).toFixed(2), h2: Math.round(m2 && m2[0] > m1[0] * .12 ? goc(m2) : h + 32) % 360 };
  },
  // Ghi bảng màu lên một thẻ. Trả về bảng dạng #rrggbb để các hình vẽ dùng chung.
  dat(e, b) {
    const ra = {}; for (const [t, v] of Object.entries(b)) { ra[t] = MauBia.hex(...v); if (/^[sn]\d$/.test(t)) continue; e.style.setProperty(/^k\d$|^hat$/.test(t) ? `--b${t}` : `--${t}`, /^(bong|man)$/.test(t) ? [1, 3, 5].map(i => parseInt(ra[t].slice(i, i + 2), 16)).join(' ') : ra[t]); }
    return ra;
  },
  go(e) { for (const t of Object.keys(MauBia.KHUON)) { e.style.removeProperty(`--${t}`); e.style.removeProperty(`--b${t}`); } },
};
{
  let g = 'man'; try { g = JSON.parse(localStorage.getItem('quanhtai.caidat') || '{}').giao; } catch { /* trình duyệt chặn lưu */ }
  document.documentElement.dataset.giao = Object.hasOwn(GIAO, g) ? g : 'man';
  try { if (g === 'bia') MauBia.dat(document.documentElement, MauBia.bang(MauBia.nho = JSON.parse(localStorage.getItem('quanhtai.maubia')))); } catch { /* chưa có ảnh nào thì cứ màu Mận */ }
  Mau.doc();
}

function cheGiao(qt) {
  const { $, cd, app } = qt, goc = document.documentElement, h = $('hopCai'), ds = $('giaoDs');
  if (!Object.hasOwn(GIAO, cd.giao)) cd.giao = 'man';
  const vo = () => { document.querySelector('meta[name=theme-color]').content = Mau.nen; app?.doiMau?.({ nen: Mau.nen, chu: Mau.chu, noi: Mau.nenNoi }); };

  // ---- Theo ảnh bìa: đổi bài thì màu chuyển dần, qua từng nấc. Máy yếu thì ít nấc hơn hoặc đổi thẳng ----
  let ma = MauBia.nho || null, bangNay = MauBia.bang(ma), henMau = 0, henBo = 0;
  const datSan = b => { Mau.san = { mau: [b.s0, b.s1, b.s2].map(v => MauBia.hex(...v)), nen: [b.n0, b.n1].map(v => MauBia.hex(...v)) }; };
  const anhThu = u => { const o = ds.querySelector(':scope button[data-giao=bia] .mau-thu i'); if (o) o.style.background = u ? `center / cover url("${u}")` : ''; };
  function theoAnh(i) {                    // i: ảnh vừa hiện, rỗng là bài không có ảnh
    clearTimeout(henBo); if (!i) { henBo = setTimeout(() => sang(null, ''), 900); return; }
    let m; try { m = MauBia.doc(i); } catch { m = null; } sang(m, i.src);
  }
  function sang(m, u) {
    anhThu(u); if (JSON.stringify(m) === JSON.stringify(ma)) return; ma = m; try { m ? localStorage.setItem('quanhtai.maubia', JSON.stringify(m)) : localStorage.removeItem('quanhtai.maubia'); } catch { /* bỏ qua */ }
    clearInterval(henMau); const tu = bangNay, toi = MauBia.bang(m), nut = ds.querySelector('[data-giao=bia]'); if (nut) MauBia.dat(nut, toi);
    if (cd.giao !== 'bia') { bangNay = toi; return; }
    const nac = document.hidden || qt.itChuyenDong.matches ? 1 : [22, 8, 1][qt.mucNhe()], lau = 950; let n = 0;
    const buoc = () => {
      const x = ++n / nac, e = x * x * (3 - 2 * x); bangNay = n >= nac ? toi : Object.fromEntries(Object.entries(toi).map(([t, v]) => [t, v.map((q, j) => tu[t][j] + (q - tu[t][j]) * e)]));
      MauBia.dat(goc, bangNay); if (n >= nac) { clearInterval(henMau); datSan(toi); } Mau.doc(); qt.doiMau(true); if (n >= nac) vo();
    };
    buoc(); if (nac > 1) henMau = setInterval(buoc, lau / nac);
  }

  function thay(k) { clearInterval(henMau); cd.giao = k; goc.dataset.giao = k; if (k === 'bia') { bangNay = MauBia.bang(ma); MauBia.dat(goc, bangNay); datSan(bangNay); } else MauBia.go(goc); Mau.doc(); qt.doiMau(); veRoi(true); danhDau(); qt.luu(); }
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
  danhDau(); MauBia.dat(ds.querySelector('[data-giao=bia]'), bangNay); datSan(bangNay);

  // ---- Tuyết rơi, hoa mai hoa đào rơi, nằm dưới mọi thứ. Máy yếu thì rơi ít hoặc thôi ----
  const lop = $('trangTri'), HINH = {
    tuyet: ['<circle cx="12" cy="12" r="6" fill="#fff"/>', '<path d="M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M12 6 9.500 3.700M12 6l2.500-2.300M12 18l-2.500 2.300M12 18l2.500 2.300" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/>'],
    tet: ['#ffd23f', '#ff9fb6'].map((m, i) => [0, 72, 144, 216, 288].map(a => `<ellipse cx="12" cy="6.200" rx="4.300" ry="5" fill="${m}" transform="rotate(${a} 12 12)"/>`).join('') + `<circle cx="12" cy="12" r="2.400" fill="${i ? '#d6365f' : '#d9731a'}"/>`),
  };
  const bong = (x, y, r, i = 0) => `<svg x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" viewBox="0 0 24 24">${HINH.tet[i]}</svg>`;
  const la = (x, y, d, goc) => `<path d="M0 0 ${d} -3M0 0 ${d} 3M0 0 ${d * 1.1} 0" transform="translate(${x} ${y}) rotate(${goc})"/>`;
  const CANH = {
    tet: '<g fill="none" stroke="#5a2412" stroke-linecap="round"><path d="M-6 26C50 34 96 58 150 60s70 26 92 58" stroke-width="7"/><path d="M70 42c18 26 22 54 20 86M150 60c22-14 40-18 62-14" stroke-width="4.500"/><path d="M90 92c12 6 20 16 24 30M186 72c18 2 34 10 46 22" stroke-width="3"/></g>'
      + [[36, 30, 15], [96, 50, 19], [88, 128, 14], [116, 124, 12], [152, 64, 16], [214, 44, 15], [236, 96, 12], [242, 122, 14], [92, 88, 12], [186, 78, 11]].map(([x, y, r]) => bong(x, y, r)).join('') + '<g fill="#ffb52e"><circle cx="62" cy="58" r="5"/><circle cx="128" cy="78" r="4.500"/><circle cx="198" cy="60" r="4.500"/><circle cx="224" cy="70" r="4"/></g>',
    tuyet: '<path d="M-6 22C60 34 130 42 236 84" fill="none" stroke="#6b5a4d" stroke-width="5" stroke-linecap="round"/><g fill="none" stroke="#3f7a63" stroke-width="3" stroke-linecap="round">'
      + Array.from({ length: 13 }, (_, i) => { const x = 14 + i * 17, y = 25 + i * 1.6 + i * i * .22; return la(x, y, 40 - i, 78 - i * 2) + la(x, y, 34 - i, -34 + i); }).join('') + '</g><path d="M4 18c36-2 70 8 104 14 40 6 84 20 122 42-46-12-86-18-126-24C70 45 38 36 4 32z" fill="#fff"/>',
  };
  let khoa = '', roi = [], henHoa = 0, hoaLuc = 0, gio = 0, tiLe = 1; const khung = document.createElement('canvas'), but = khung.getContext('2d');
  function veRoi(doiMau) {
    const k = cd.giao, co = HINH[k] && cd.roi && !qt.itChuyenDong.matches, so = co ? [innerWidth < 701 ? 12 : 20, 9, 0][qt.mucNhe()] : 0, moi = `${k} ${so}`; if (moi === khoa && !doiMau) return; khoa = moi;
    const ra = []; if (CANH[k]) { const c = document.createElement('div'); c.className = 'canh'; c.innerHTML = `<svg viewBox="0 0 260 180" aria-hidden="true">${CANH[k]}</svg>`; ra.push(c); }
    // Hoa vẽ sẵn thành ảnh nhỏ, mỗi khung chỉ việc dán lên
    roi = []; if (so) { ra.push(khung); const co2 = 48, anh = HINH[k].map(h => { const c = document.createElement('canvas'), im = new Image(); c.width = c.height = co2; im.onload = () => { c.getContext('2d').drawImage(im, 0, 0, co2, co2); hoa(true); }; im.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${co2}" height="${co2}" viewBox="0 0 24 24">${h}</svg>`)}`; return c; });
      for (let i = 0; i < so; i++) { const xa = Math.random(); roi.push({ anh: anh[k === 'tuyet' ? +(xa > .55) : i % 2], x: (i + Math.random()) / so, co: k === 'tuyet' ? 7 + xa * 15 : 11 + xa * 13, mo: .45 + xa * .5, lau: 26 - xa * 12, da: Math.random(), dua: 1.6 + Math.random() * 1.6, pha: Math.random() * 6.3 }); } }
    lop.replaceChildren(...ra); clearTimeout(henHoa); if (so) { doCo(); nhip(); }
  }
  // Cả đám hoa nằm chung một khung vẽ, 25 hình mỗi giây. Đang phát nhạc thì ung-dung.js gọi hoa() cùng lúc vẽ vòng bay nên màn hình không phải ghép thêm lần nào.
  function doCo() { const r = Math.min(devicePixelRatio || 1, qt.mucNhe() ? 1 : 1.5), w = Math.round(lop.offsetWidth * r), h = Math.round(lop.offsetHeight * r); tiLe = r; if (khung.width !== w || khung.height !== h) { khung.width = w; khung.height = h; } }
  function hoa(ep) {
    if (!roi.length || !khung.width || ep !== true && (goc.classList.contains('khuat') || document.body.dataset.web)) return; const luc = performance.now(); gio += Math.min(.1, (luc - hoaLuc) / 1000); hoaLuc = luc;
    const W = khung.width / tiLe, H = khung.height / tiLe; but.setTransform(1, 0, 0, 1, 0, 0); but.clearRect(0, 0, khung.width, khung.height);
    for (const f of roi) { const l = Math.sin(gio / f.dua + f.pha), x = f.x * W + l * 24, y = (gio / f.lau + f.da) % 1 * (H + 60) - 30, c = Math.cos(l * 1.3) * tiLe, n = Math.sin(l * 1.3) * tiLe; but.setTransform(c, n, -n, c, x * tiLe, y * tiLe); but.globalAlpha = f.mo; but.drawImage(f.anh, -f.co / 2, -f.co / 2, f.co, f.co); }
  }
  function nhip() { henHoa = setTimeout(() => { if (performance.now() - hoaLuc > 34) requestAnimationFrame(hoa); nhip(); }, goc.classList.contains('khuat') ? 600 : [40, 66, 66][qt.mucNhe()]); }
  new ResizeObserver(() => { if (!roi.length) return; doCo(); hoa(true); }).observe(lop);
  new ResizeObserver(() => lop.style.setProperty('--dau', `${document.querySelector('header').offsetHeight - 2}px`)).observe(document.querySelector('header'));   // cành cây treo ngay dưới đầu trang
  // Chỉ rơi khi đang nhìn vào cửa sổ này. Chuyển sang chương trình khác thì đứng yên, khỏi tốn máy lúc nghe nền.
  let che = false; const xem = () => goc.classList.toggle('khuat', che || document.hidden || !document.hasFocus()); app?.khiKhuat?.(co => { che = co; xem(); }); document.addEventListener('visibilitychange', xem); addEventListener('focus', xem); addEventListener('blur', xem); xem();
  veRoi(); vo();
  return { veRoi, doi, hoa, theoAnh };
}
