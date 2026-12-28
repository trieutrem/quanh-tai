'use strict';
/*
  Bảng thành tích của phòng nghe chung: ai hát điểm cao nhất, bài ai chọn được nhiều người thích nhất, ai thắng trò Đoán tên bài.
  Số liệu do chủ phòng đếm (phong-vui.js) rồi báo cho cả phòng. Mỗi máy tự cất lại các buổi mình có mặt nên phòng tan rồi vẫn mở xem được.
*/
const BANG_PHONG = {
  moi: () => ({ tu: Date.now(), hat: [], chon: [], doan: [], cup: null }),
  co: b => !!b && !!(b.hat.length || b.chon.length || b.doan.length || b.cup),
  sach(d, chuNgan) {                                        // dùng chung cho tin của chủ phòng và cho bản cất trong máy
    const mang = a => (Array.isArray(a) ? a : []).slice(0, 12).filter(x => x && typeof x === 'object'), so = (v, b) => Math.max(0, Math.min(b, Math.round(+v) || 0)), ai = a => (Array.isArray(a) ? a : []).slice(0, 12).filter(i => Number.isInteger(i) && i >= 0 && i < 256);
    return {
      tu: so(d?.tu, 9e15), cup: d?.cup && typeof d.cup === 'object' ? { ten: chuNgan(d.cup.ten, 54), d: so(d.cup.d, 100) } : null,
      hat: mang(d?.hat).map(x => ({ i: so(x.i, 255), ten: chuNgan(x.ten, 24), bai: chuNgan(x.bai, 80), d: so(x.d, 100) })), chon: mang(d?.chon).map(x => ({ i: so(x.i, 255), ten: chuNgan(x.ten, 24), bai: chuNgan(x.bai, 80), ai: ai(x.ai) })).filter(x => x.ai.length), doan: mang(d?.doan).map(x => ({ i: so(x.i, 255), ten: chuNgan(x.ten, 24), n: so(x.n, 99) })),
    };
  },
};

function cheBangPhong(qt) {
  const { $ } = qt, h = $('hopBang'), KHO = 'quanhtai.buoi', NHIEU = 12, cat = (s, n) => [...String(s ?? '').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
  let ds = [], xem = 0; try { ds = (JSON.parse(localStorage.getItem(KHO)) || []).slice(0, NHIEU).map(x => ({ nguoi: Math.max(1, Math.min(8, +x.nguoi || 1)), b: BANG_PHONG.sach(x.b, cat) })).filter(x => x.b.tu && BANG_PHONG.co(x.b)); } catch { /* bỏ qua */ }
  const ghi = () => { try { localStorage.setItem(KHO, JSON.stringify(ds)); } catch { /* hết chỗ thì thôi */ } }, NGAY = new Intl.DateTimeFormat(TIENG === 'en' ? 'en-US' : 'vi-VN', { weekday: 'long', day: 'numeric', month: 'long' }), GIO = new Intl.DateTimeFormat(TIENG === 'en' ? 'en-US' : 'vi-VN', { hour: 'numeric', minute: '2-digit' });
  const e = (the, lop, chu) => { const o = document.createElement(the); if (lop) o.className = lop; if (chu !== undefined) o.textContent = chu; return o; };
  const veNut = () => { $('buoiCu').hidden = !ds.length || !!qt.chung?.()?.xem?.(); };
  // Bảng có đổi thì cất lại ngay, lỡ máy tắt ngang vẫn còn
  function luu(b, nguoi) {
    if (!BANG_PHONG.co(b)) return; const cu = ds.find(x => x.b.tu === b.tu), moi = { nguoi: Math.max(nguoi, cu?.nguoi || 0), b: JSON.parse(JSON.stringify(b)) };
    if (cu) Object.assign(cu, moi); else ds = [moi, ...ds].sort((x, y) => y.b.tu - x.b.tu).slice(0, NHIEU); ghi(); veNut(); if (h.open && ds[xem]?.b.tu === b.tu) ve();
  }
  // Ba bảng, mỗi dòng: tên, dòng nhỏ, con số
  const phan = b => [
    [T('Hát hay nhất'), b.hat.map(x => [x.ten, x.bai, T`${x.d} điểm`])], [T('Bài được thích nhất'), b.chon.map(x => [x.bai, T`${x.ten} chọn`, T`${x.ai.length} người thích`])], [T('Thắng Đoán tên bài'), b.doan.map(x => [x.ten, '', T`${x.n} lần`])],
  ].filter(x => x[1].length);
  const ngay = b => { const d = new Date(b.tu), s = NGAY.format(d); return `${s[0].toUpperCase()}${s.slice(1)}`; };
  function ve() {
    const x = ds[xem]; if (!x) return h.open && h.close(); $('bangNgay').textContent = ngay(x.b); $('bangChu').textContent = T`Mở phòng lúc ${GIO.format(new Date(x.b.tu))}, đông nhất ${x.nguoi} người.`; $('bangLui').disabled = xem >= ds.length - 1; $('bangToi').disabled = xem <= 0;
    $('bangCup').hidden = !x.b.cup; if (x.b.cup) $('bangCup').textContent = T`${x.b.cup.ten} đoạt cúp thi hát với ${x.b.cup.d} điểm.`;
    $('bangThan').replaceChildren(...phan(x.b).flatMap(([tua, hang]) => { const ol = e('ol'); ol.append(...hang.slice(0, 5).map(([a, b, c]) => { const li = e('li'), t = e('span', 't'); t.append(e('b', '', a)); if (b) t.append(e('small', '', b)); li.append(t, e('span', 'so', c)); return li; })); return [e('h3', '', tua), ol]; }));
  }
  function mo(tu) { const k = tu ? ds.findIndex(x => x.b.tu === tu) : 0; if (!ds.length || k < 0) return; xem = k; ve(); if (!h.open) h.showModal(); $('bangThan').scrollTop = 0; }
  $('bangLui').onclick = () => { xem = Math.min(ds.length - 1, xem + 1); ve(); }; $('bangToi').onclick = () => { xem = Math.max(0, xem - 1); ve(); }; $('buoiCu').onclick = () => mo();
  $('bangXoa').onclick = async () => { const x = ds[xem]; if (!x || !await hoiChac(T('Xóa bảng của buổi này?'), T('Chỉ xóa trên máy bạn, máy của bạn bè vẫn còn.'), T('Xóa'))) return; ds = ds.filter(y => y !== x); ghi(); veNut(); xem = Math.min(xem, ds.length - 1); ve(); };

  async function veAnh() {
    const x = ds[xem], P = phan(x.b), W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), s = getComputedStyle(document.documentElement), m = k => s.getPropertyValue(k).trim(), F = getComputedStyle(document.body).fontFamily; await document.fonts?.ready;
    const n = g.createLinearGradient(0, 0, W * .4, H); n.addColorStop(0, m('--nen-noi') || '#5a2354'); n.addColorStop(1, m('--nen') || '#43163f'); g.fillStyle = n; g.fillRect(0, 0, W, H); const A = m('--chu'), B = m('--chu-vua') || A;
    const chu = (t, x, y, co, dam, mau, rong = W - 160, canh = 'left') => { g.font = `${dam} ${co}px ${F}`; g.fillStyle = mau; g.textAlign = canh; let k = String(t); while (k.length > 1 && g.measureText(k).width > rong) k = `${k.slice(0, -2).trimEnd()}…`; g.fillText(k, x, y); };
    chu(ngay(x.b), 80, 130, 42, 600, B); chu(T('Bảng thành tích'), 76, 230, 92, 700, A); let y = 300; if (x.b.cup) { chu(T`${x.b.cup.ten} đoạt cúp thi hát với ${x.b.cup.d} điểm.`, 80, y, 36, 500, B); y += 20; }
    const moi = P.length > 2 ? 2 : P.length > 1 ? 3 : 5; for (const [tua, hang] of P) { y += 74; chu(tua, 80, y, 36, 600, B); for (const [a, b, d] of hang.slice(0, moi)) { y += b ? 72 : 60; chu(a, 80, y, 44, 700, A, W - 480); chu(d, W - 80, y + (b ? 14 : 0), 34, 500, B, 300, 'right'); if (b) { y += 38; chu(b, 80, y, 30, 500, B, W - 480); } } }
    chu('Quanh tai', W - 80, 1290, 36, 700, A, 400, 'right'); return new Promise(ok => c.toBlob(ok, 'image/png'));
  }
  $('bangAnh').onclick = async () => { const a = await veAnh(); if (a) qt.dua(a, `quanh-tai-phong-${new Date(ds[xem].b.tu).toISOString().slice(0, 10)}.png`); };
  return { luu, mo, veNut, veAnh, xem: () => ds };
}
