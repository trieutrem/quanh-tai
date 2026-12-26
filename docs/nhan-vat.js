'use strict';
/*
  Nhân vật của mỗi người trong phòng nghe chung: kiểu đồ, nước da, kiểu tóc, màu tóc, màu áo, phụ kiện.
  Gửi qua lại chỉ là sáu con số nên rất nhẹ. Hình mặt tròn vẽ bằng SVG, trên sân khấu thì san-khau.js vẽ từ cùng các đường nét này.
  Ai chưa chọn thì máy lấy sẵn một dáng theo tên, nên cùng một tên ở máy nào cũng ra cùng một người.
*/
const NHAN_VAT = (() => {
  const DO = [T('Đầm dài'), T('Áo khoác'), T('Áo thun')], TOC = [T('Dài gợn sóng'), T('Ngang vai'), T('Buộc cao'), T('Búi'), T('Ngắn'), T('Xoăn phồng')], PK = [T('Không'), T('Kính'), T('Hoa cài'), T('Tai nghe'), T('Mũ')];
  const DA = ['#f8d6bf', '#e9b59b', '#cf9570', '#a66a47', '#744831'], MT = ['#2b1220', '#4a2a1c', '#8a5230', '#d9a756', '#bdb8c9', '#d14a78', '#3f74d6', '#7d4fc9'], AO = ['#e0457b', '#ee7f32', '#efc13a', '#2fa56d', '#3a8fe0', '#7d57d8', '#e9e2ec', '#2d2733'];
  const TEN_DA = [T('Rất sáng'), T('Sáng'), T('Ngăm'), T('Nâu'), T('Nâu đậm')], TEN_MT = [T('Đen'), T('Nâu đen'), T('Nâu'), T('Vàng'), T('Bạc'), T('Hồng'), T('Xanh'), T('Tím')], TEN_AO = [T('Hồng'), T('Cam'), T('Vàng'), T('Xanh lá'), T('Xanh dương'), T('Tím'), T('Trắng'), T('Đen')];
  // Tọa độ tính theo cái đầu: gốc ở giữa mặt, mặt rộng từ -0,34 tới 0,34, cằm ở 0,5
  const MAT = 'M-.34 -.16C-.36 .16 -.24 .42 .03 .5C.26 .43 .37 .14 .34 -.16C.34 -.62 -.34 -.62 -.34 -.16Z', GON = 'M-.38 .04C-.47 -.4 -.37 -.69 .02 -.68C.41 -.68 .47 -.34 .39 .06C.37 -.14 .3 -.3 .16 -.41C-.02 -.36 -.27 -.26 -.38 .04Z';
  const TRUOC = ['M-.4 .3C-.5 -.2 -.44 -.68 .04 -.66C.46 -.66 .5 -.2 .43 .34C.42 .05 .36 -.16 .12 -.4C-.04 -.2 -.32 -.16 -.4 .3Z', 'M-.42 .34C-.52 -.2 -.46 -.69 .02 -.68C.48 -.68 .52 -.2 .43 .34C.42 .1 .4 -.06 .35 -.19C.12 -.13 -.16 -.13 -.34 -.19C-.38 -.06 -.4 .1 -.42 .34Z', GON, GON,
    'M-.38 -.02C-.48 -.4 -.4 -.7 -.12 -.68C.02 -.82 .4 -.74 .42 -.42C.46 -.26 .4 -.1 .37 0C.36 -.16 .34 -.24 .26 -.3C.1 -.2 -.16 -.22 -.24 -.36C-.32 -.26 -.34 -.14 -.38 -.02Z', 'M-.38 -.02C-.5 -.3 -.42 -.62 -.16 -.66C-.02 -.76 .18 -.74 .26 -.64C.46 -.58 .5 -.26 .38 0C.37 -.12 .33 -.2 .27 -.26C.16 -.2 .08 -.3 0 -.25C-.1 -.2 -.18 -.3 -.26 -.24C-.32 -.18 -.36 -.1 -.38 -.02Z'];
  const SAU = ['M-.1 -.6C-.72 -.56 -.56 .2 -.68 .74C-.76 1.16 -.3 1.24 0 1.2C.3 1.24 .8 1.16 .72 .74C.6 .2 .74 -.56 -.1 -.6Z', 'M0 -.66C-.64 -.66 -.54 .1 -.58 .6C-.36 .74 -.2 .62 -.2 .4L.2 .4C.2 .62 .38 .74 .6 .6C.56 .1 .66 -.66 0 -.66Z', 'M.06 -.74C.46 -1.02 .92 -.72 .84 -.12C.8 .34 .96 .6 .76 .96C.5 .76 .52 .3 .5 -.05C.48 -.3 .35 -.45 .06 -.5Z', 'M0 -1.1A.26 .26 0 1 1 0 -.58A.26 .26 0 1 1 0 -1.1Z', '',
    'M0 -.88C.3 -.98 .58 -.8 .62 -.55C.84 -.4 .82 -.08 .66 .05C.72 .32 .5 .48 .34 .42L-.34 .42C-.5 .48 -.72 .32 -.66 .05C-.82 -.08 -.84 -.4 -.62 -.55C-.58 -.8 -.3 -.98 0 -.88Z'];
  const MU = 'M-.42 -.24C-.46 -.82 .46 -.82 .43 -.24C.6 -.22 .72 -.16 .74 -.08C.6 -.13 .46 -.15 .36 -.15L-.42 -.19Z';
  const bam = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; return (h ^ (h >>> 13)) >>> 0; }, SO = [3, 5, 6, 8, 8, 5];
  function sach(a, ten) { if (Array.isArray(a) && a.length === 6 && a.every((v, i) => Number.isInteger(v) && v >= 0 && v < SO[i])) return a.slice(); const h = bam(ten || ''); return [h % 3, h >> 3 & 1 ? 1 : 0, (h >>> 5) % 6, [0, 0, 1, 1, 2, 3, 5][(h >>> 9) % 7], (h >>> 13) % 8, [0, 0, 0, 1, 2, 3, 4][(h >>> 17) % 7]]; }
  const toi = (m, k) => `#${[1, 3, 5].map(i => Math.round(parseInt(m.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
  // Phụ kiện trên đầu, dùng chung cho SVG và canvas. Mỗi nét: [đường, màu tô, màu viền, độ dày]
  const phuKien = (n, ao) => n === 1 ? [['M-.24 0A.115 .115 0 1 0 -.01 0A.115 .115 0 1 0 -.24 0ZM.1 0A.115 .115 0 1 0 .33 0A.115 .115 0 1 0 .1 0ZM-.01 -.01L.1 -.01', 'rgb(255 255 255 / .16)', '#2a1a28', .036]] : n === 2 ? [[Array.from({ length: 5 }, (_, i) => { const x = -.35 + Math.cos(i * 1.257) * .085, y = -.33 + Math.sin(i * 1.257) * .085; return `M${(x - .07).toFixed(3)} ${y.toFixed(3)}a.07 .07 0 1 0 .14 0a.07 .07 0 1 0 -.14 0Z`; }).join(''), '#ff8fb4', '', 0], ['M-.39 -.33a.04 .04 0 1 0 .08 0a.04 .04 0 1 0 -.08 0Z', '#ffe27a', '', 0]]
    : n === 3 ? [['M-.4 -.06C-.46 -.9 .46 -.9 .41 -.06', '', '#f4eef6', .07], ['M-.48 -.14a.08 .1 0 0 1 .14 .04v.18a.08 .1 0 0 1 -.14 .04ZM.49 -.14a.08 .1 0 0 0 -.14 .04v.18a.08 .1 0 0 0 .14 .04Z', '#e8407c', '#f4eef6', .025]] : n === 4 ? [[MU, toi(ao, .82), toi(ao, .55), .02]] : [];
  const NS = 'http://www.w3.org/2000/svg';
  function mat(nv) {
    const [d, da, t, mt, ao, pk] = nv, s = document.createElementNS(NS, 'svg'), them = (p, fill, stroke, w) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', p); e.setAttribute('fill', fill || 'none'); if (stroke) { e.setAttribute('stroke', stroke); e.setAttribute('stroke-width', w); e.setAttribute('stroke-linecap', 'round'); } s.append(e); };
    s.setAttribute('viewBox', '-1 -1.12 2 2'); s.setAttribute('aria-hidden', 'true'); if (SAU[t]) them(SAU[t], MT[mt]); them('M-.13 .3L.13 .3L.15 .7L-.15 .7Z', toi(DA[da], .82)); them(d ? 'M-.82 1.1C-.8 .72 -.5 .62 -.18 .58L0 .74L.18 .58C.5 .62 .8 .72 .82 1.1Z' : 'M-.7 1.1C-.68 .76 -.5 .66 -.2 .6L.2 .6C.5 .66 .68 .76 .7 1.1Z', d ? AO[ao] : DA[da]); if (!d) them('M-.5 1.1L-.42 .8Q-.2 .96 0 .88Q.2 .96 .42 .8L.5 1.1Z', AO[ao]); if (d === 1) them('M-.18 .58L-.06 1.1M.18 .58L.06 1.1', '', toi(AO[ao], .6), .035);
    them(MAT, DA[da]); them('M-.17 -.03v.03M.17 -.03v.03', '', '#33161f', .085); them('M-.1 .22Q.02 .33 .14 .21', '', '#8f3344', .042); if (!(pk === 4 && t === 5)) them(TRUOC[t], MT[mt]); for (const x of phuKien(pk, AO[ao])) them(...x); return s;
  }
  return { sach, mat, toi, phuKien, DO, TOC, PK, DA, MT, AO, TRUOC, SAU, NHOM: [[T('Đồ'), DO], [T('Nước da'), TEN_DA, DA], [T('Kiểu tóc'), TOC], [T('Màu tóc'), TEN_MT, MT], [T('Màu áo'), TEN_AO, AO], [T('Phụ kiện'), PK]] };
})();

// Hộp chọn nhân vật: chọn tới đâu người trên sân khấu nhỏ đổi tới đó
function cheNhanVat(qt) {
  const { $, cd } = qt, h = $('hopNv'); let nv = [], ve = 0; const mau = b => NHAN_VAT.NHOM[b][2];
  function dungNut() { $('nvChon').replaceChildren(...NHAN_VAT.NHOM.map(([ten, ds, m], b) => { const f = document.createElement('div'), t = document.createElement('p'), o = document.createElement('div'); t.id = `nv${b}`; t.textContent = ten; o.className = m ? 'nv-mau' : 'nv-kieu'; o.setAttribute('role', 'radiogroup'); o.setAttribute('aria-labelledby', t.id); o.append(...ds.map((c, k) => { const n = document.createElement('button'); n.type = 'button'; n.setAttribute('role', 'radio'); n.dataset.b = b; n.dataset.k = k; if (m) { n.style.setProperty('--m', m[k]); n.title = c; n.setAttribute('aria-label', c); } else n.textContent = c; n.onclick = () => { nv[b] = k; danhDau(); }; return n; })); f.append(t, o); return f; })); }
  function danhDau() { for (const n of $('nvChon').querySelectorAll('button')) n.setAttribute('aria-checked', nv[+n.dataset.b] === +n.dataset.k); if (mucTinh()) khung1(); }
  const mucTinh = () => qt.itChuyenDong.matches, khung1 = () => qt.san.veThu($('nvHinh'), nv), khung = () => { if (!h.open) return; ve = requestAnimationFrame(khung); khung1(); };
  $('nvBoc').onclick = () => { nv = [3, 5, 6, 8, 8, 5].map(n => Math.random() * n | 0); danhDau(); };
  h.addEventListener('close', () => { cancelAnimationFrame(ve); if (h.returnValue !== 'co') return; cd.nhanVat = nv.slice(); qt.luu(); qt.chung().baoToi(); });
  return { mo() { if (!$('nvChon').children.length) dungNut(); nv = NHAN_VAT.sach(cd.nhanVat, cd.ten); h.returnValue = ''; h.showModal(); danhDau(); $('nvChon').querySelector('[aria-checked=true]')?.focus({ preventScroll: true }); $('nvChon').scrollTop = 0; mucTinh() ? khung1() : khung(); } };
}
