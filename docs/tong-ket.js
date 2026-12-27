'use strict';
/*
  Tổng kết tháng: nghe bao lâu, bài nào, ca sĩ nào, giờ nào trong ngày. Danh sách tự động cũng tính từ đây (danh-sach.js). Số liệu chỉ nằm trong máy này (localStorage), không gửi đi đâu.
  Mỗi tháng: t tổng số giây, n giây theo ngày, g giây theo 24 giờ, b từng bài { t: tên, c: ca sĩ, s: giây, l: số lần nghe, n: lần cuối nghe, tính bằng giây }. Giữ 13 tháng.
*/
function choTongKet(qt) {
  const { $, cd, app, bao } = qt, KHO = 'quanhtai.tongket', h = $('hopTong'), nam = (n, c = 0) => Number.isFinite(+n) ? Math.max(0, Math.round(+n)) : c;
  // Chỉ giữ những gì đúng khuôn, vì file sao lưu có thể bị sửa tay
  function sach(o) {
    const ra = {}; if (!o || typeof o !== 'object') return ra;
    for (const k of Object.keys(o).filter(k => /^\d{4}-(0[1-9]|1[0-2])$/.test(k)).sort().slice(-13)) { const m = o[k]; if (!m || typeof m !== 'object') continue; const n = {}, b = {}; for (const [d, s] of Object.entries(m.n || {})) if (+d >= 1 && +d <= 31) n[+d] = nam(s); for (const [i, x] of Object.entries(m.b || {}).slice(0, 500)) if (x?.t) b[String(i).slice(0, 160)] = { t: String(x.t).slice(0, 120), c: String(x.c ?? '').slice(0, 80), s: nam(x.s), l: nam(x.l), ...(+x.n > 0 && { n: nam(x.n) }) }; ra[k] = { t: nam(m.t), n, g: Array.from({ length: 24 }, (_, i) => nam(m.g?.[i])), b }; }
    return ra;
  }
  let kho = {}; try { kho = sach(JSON.parse(localStorage.getItem(KHO))); } catch { /* bỏ qua */ }
  const thangCua = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, nay = () => thangCua(new Date());
  function luu() {
    const ks = Object.keys(kho).sort(); while (ks.length > 13) delete kho[ks.shift()];
    for (const k of ks) { const e = Object.entries(kho[k].b), giu = ks.indexOf(k) > ks.length - 3 ? 400 : 60; if (e.length > giu * 1.1) kho[k].b = Object.fromEntries(e.sort((a, b) => b[1].s - a[1].s).slice(0, giu)); }
    try { localStorage.setItem(KHO, JSON.stringify(kho)); } catch { /* đầy chỗ */ }
  }

  // ---- Số liệu từng bài ----
  const khoa = b => b.yt || `${tronChu(b.ten)}|${tronChu(b.caSi)}`;
  // Gộp mấy tháng gần đây: s tổng số giây, n lần cuối nghe. Tháng cũ chưa ghi lần cuối thì tính là ngày cuối tháng đó.
  function soLieu(so) {
    const ra = new Map(); for (const k of Object.keys(kho).sort().slice(-so)) { const [y, m] = k.split('-'), cuoi = Math.min(Date.now(), +new Date(y, m, 0)); for (const [i, x] of Object.entries(kho[k].b)) { const r = ra.get(i) || { s: 0, n: 0 }; r.s += x.s; r.n = Math.max(r.n, x.n ? x.n * 1000 : cuoi); ra.set(i, r); } }
    return ra;
  }
  // Sửa tên bài thì số liệu cũ đi theo tên mới
  function doiTen(cu, b) {
    const k = khoa(b); for (const m of Object.values(kho)) { const x = m.b[cu]; if (!x) continue; delete m.b[cu]; const y = m.b[k]; m.b[k] = { t: String(b.ten).slice(0, 120), c: String(b.caSi || '').slice(0, 80), s: x.s + (y?.s || 0), l: x.l + (y?.l || 0), ...((x.n || y?.n) && { n: Math.max(x.n || 0, y?.n || 0) }) }; } if (bai === cu) bai = k; luu();
  }

  // ---- Ghi ----
  const dangChay = () => { const x = qt.xaDang, w = qt.webTin; return x ? !!x.chay && !x.cho && !x.dangMo : qt.tab ? !app || !!w?.chay : !qt.au.paused; };
  let truoc = 0, bai = '', nghe = 0, dem = false, no = 0;
  setInterval(() => {
    const t = performance.now(), chay = cd.ghiNghe && dangChay(), s = truoc && chay ? Math.min(90, (t - truoc) / 1000) : 0; truoc = chay ? t : 0; if (!s) return;      // trang nằm nền thì trình duyệt lâu lâu mới cho chạy một lần
    const d = new Date(), m = kho[thangCua(d)] ??= { t: 0, n: {}, g: new Array(24).fill(0), b: {} }, b = qt.loi().dangCo(); m.t += s; m.n[d.getDate()] = (m.n[d.getDate()] || 0) + s; m.g[d.getHours()] += s;
    if (b && b !== qt.BAI_MAU && !tenTam(b.ten)) {
      const k = khoa(b), luc = qt.lucBai(); if (k !== bai || luc < 6 && nghe > 30) { bai = k; nghe = 0; dem = false; }
      const x = m.b[k] ??= { t: String(b.ten).slice(0, 120), c: String(b.caSi || '').slice(0, 80), s: 0, l: 0 }; x.n = Math.round(d / 1000); x.s += s; nghe += s; if (!dem && nghe >= 30) { dem = true; x.l++; }      // nghe được nửa phút mới tính là một lần
    }
    if ((no += s) > 30) { no = 0; luu(); }
  }, 5000);
  addEventListener('pagehide', () => { if (no) luu(); });

  // ---- Xem ----
  const dai = s => { const p = Math.round(s / 60), g = Math.floor(p / 60); return g ? p % 60 ? T`${g} giờ ${p % 60} phút` : T`${g} giờ` : T`${p} phút`; };
  const tenThang = k => { const [y, m] = k.split('-').map(Number); return TIENG === 'en' ? new Date(y, m - 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : `Tháng ${m}, ${y}`; }, tenNgay = (k, d) => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(TIENG === 'en' ? 'en-GB' : 'vi-VN', { day: 'numeric', month: 'long' }); };
  function gom(k) {
    const m = kho[k]; if (!m || m.t < 60) return null; const bs = Object.values(m.b).filter(b => b.s >= 20).sort((a, b) => b.s - a.s), ca = new Map(); for (const b of bs) { if (!b.c) continue; const q = tronChu(b.c), x = ca.get(q) || { ten: b.c, s: 0 }; x.s += b.s; ca.set(q, x); }
    const ng = Object.entries(m.n).filter(([, s]) => s >= 60), nhat = [...ng].sort((a, b) => b[1] - a[1])[0], g = m.g.indexOf(Math.max(...m.g));
    return { t: m.t, soNgay: ng.length, soBai: bs.length, nhat, bai: bs.slice(0, 5), ca: [...ca.values()].sort((a, b) => b.s - a.s).slice(0, 3), g: m.g, gioNhat: g };
  }
  let xem = nay(); const cacThang = () => [...new Set([...Object.keys(kho).filter(k => kho[k].t >= 60), nay()])].sort(), el = (t, c, chu) => { const e = document.createElement(t); if (c) e.className = c; if (chu !== undefined) e.textContent = chu; return e; };
  const cau2 = d => [T`Nghe ${d.soNgay} ngày, ${d.soBai} bài khác nhau.`, d.nhat && d.soNgay > 1 ? T`Nhiều nhất là ${tenNgay(xem, +d.nhat[0])}, ${dai(d.nhat[1])}.` : ''].filter(Boolean).join(' '), khoang = g => T`${g} giờ tới ${g + 1} giờ`;
  function ve() {
    const ds = cacThang(), i = ds.indexOf(xem), d = gom(xem); $('tongThang').textContent = tenThang(xem); $('tongLui').disabled = i <= 0; $('tongToi').disabled = i >= ds.length - 1; $('tongCo').hidden = !d; $('tongTrong').hidden = !!d; $('tongAnh').hidden = !d; $('tongXoa').hidden = !Object.keys(kho).length;
    $('tongTrong').textContent = cd.ghiNghe ? T('Tháng này chưa có gì. Bạn cứ nghe nhạc, số liệu tự ghi lại ở đây.') : T('Đang tắt ghi số liệu. Bật lại trong Cài đặt, mục Dữ liệu.'); if (!d) return;
    $('tongGio').textContent = dai(d.t); $('tongCau').textContent = cau2(d);
    $('tongBai').replaceChildren(...d.bai.map(b => { const li = el('li'), t = el('span', 't'); t.append(el('b', '', b.t), el('small', '', b.c)); li.append(t, el('span', 'so', dai(b.s))); li.title = T`${b.l} lần nghe`; return li; }));
    $('tongCaKhung').hidden = !d.ca.length; $('tongCa').replaceChildren(...d.ca.map(c => { const li = el('li'), t = el('span', 't'); t.append(el('b', '', c.ten)); li.append(t, el('span', 'so', dai(c.s))); return li; }));
    const nhac = () => { $('tongMeo').textContent = T`Hay nghe nhất từ ${khoang(d.gioNhat)}.`; }; nhac();
    const lon = Math.max(...d.g); $('tongCot').replaceChildren(...d.g.map((s, g) => { const c = el('button', g === d.gioNhat ? 'cao' : ''); c.type = 'button'; c.style.setProperty('--c', lon ? (s / lon).toFixed(3) : 0); c.setAttribute('aria-label', `${khoang(g)}: ${dai(s)}`); c.append(el('i')); const hien = () => { $('tongMeo').textContent = `${khoang(g)}: ${dai(s)}`; }; c.onpointerenter = c.onfocus = hien; c.onpointerleave = c.onblur = nhac; return c; }));
  }
  function mo(k = nay()) { xem = cacThang().includes(k) ? k : nay(); luu(); if (!gom(xem) && k === nay()) { const c = cacThang().filter(x => gom(x)); if (c.length) xem = c.at(-1); } ve(); h.showModal(); }
  $('tongLui').onclick = () => { const ds = cacThang(); xem = ds[Math.max(0, ds.indexOf(xem) - 1)]; ve(); }; $('tongToi').onclick = () => { const ds = cacThang(); xem = ds[Math.min(ds.length - 1, ds.indexOf(xem) + 1)]; ve(); };
  function xoa() { kho = {}; no = 0; try { localStorage.removeItem(KHO); } catch { /* bỏ qua */ } }
  $('tongXoa').onclick = async () => { if (!await hoiChac(T('Xóa hết số liệu nghe?'), T('Tổng kết của mọi tháng sẽ mất và không lấy lại được.'), T('Xóa'))) return; xoa(); xem = nay(); ve(); bao(T('Đã xóa số liệu nghe.')); };

  // ---- Ảnh để khoe ----
  async function veAnh() {
    const d = gom(xem), W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), s = getComputedStyle(document.documentElement), m = k => s.getPropertyValue(k).trim(), F = getComputedStyle(document.body).fontFamily; await document.fonts?.ready;
    const n = g.createLinearGradient(0, 0, W * .4, H); n.addColorStop(0, m('--nen-noi') || '#5a2354'); n.addColorStop(1, m('--nen') || '#43163f'); g.fillStyle = n; g.fillRect(0, 0, W, H);
    const chu = (t, x, y, co, dam, mau, rong = W - 160, canh = 'left') => { g.font = `${dam} ${co}px ${F}`; g.fillStyle = mau; g.textAlign = canh; let k = String(t); while (k.length > 1 && g.measureText(k).width > rong) k = `${k.slice(0, -2).trimEnd()}…`; g.fillText(k, x, y); }, A = m('--chu'), B = m('--chu-vua') || A;
    chu(tenThang(xem), 80, 130, 44, 600, B); let co = 150; g.font = `700 ${co}px ${F}`; while (g.measureText(dai(d.t)).width > W - 160) g.font = `700 ${--co}px ${F}`; chu(dai(d.t), 76, 290, co, 700, A); chu(T`Nghe ${d.soNgay} ngày, ${d.soBai} bài khác nhau.`, 80, 360, 38, 500, B);
    chu(T('Nghe nhiều nhất'), 80, 480, 38, 600, B); d.bai.forEach((b, i) => { const y = 556 + i * 92; chu(b.t, 80, y, 44, 700, A, W - 420); chu(b.c, 80, y + 38, 30, 500, B, W - 420); chu(dai(b.s), W - 80, y + 14, 34, 500, B, 300, 'right'); });
    const day = 1190, cao = 150, lon = Math.max(...d.g), b = (W - 160) / 24; g.fillStyle = m('--phai') || '#ff8fb1'; d.g.forEach((v, i) => { const z = Math.max(v ? 4 : 0, v / lon * cao); if (z) { g.beginPath(); g.roundRect(80 + i * b + (b - 22) / 2, day - z, 22, z, [Math.min(6, z), Math.min(6, z), 0, 0]); g.fill(); } }); g.fillStyle = B; g.fillRect(80, day, W - 160, 1);
    for (const i of [0, 6, 12, 18]) chu(`${i}h`, 80 + i * b + b / 2, day + 38, 26, 500, B, 90, 'center'); chu('Quanh tai', W - 80, 1300, 36, 700, A, 400, 'right'); chu(T`Hay nghe nhất từ ${khoang(d.gioNhat)}.`, 80, 1300, 32, 500, B, 640);
    return new Promise(ok => c.toBlob(ok, 'image/png'));
  }
  $('tongAnh').onclick = async () => { const a = await veAnh(); if (a) qt.dua(a, `quanh-tai-${xem}.png`); };

  // Sang tháng mới thì nhắc một lần là đã có tổng kết tháng trước
  setTimeout(() => { const d = new Date(); d.setDate(0); const k = thangCua(d); if (cd.ghiNghe && cd.daTong !== k && kho[k]?.t > 3600) { cd.daTong = k; qt.luu(); bao(T`Đã có tổng kết ${tenThang(k).toLowerCase()}. Mở Cài đặt, mục Dữ liệu để xem.`); } }, 6000);
  return { mo, xoa, veAnh, khoa, soLieu, doiTen, goi: () => (luu(), kho), gop(o) { for (const [k, m] of Object.entries(sach(o))) if (!kho[k] || kho[k].t < m.t) kho[k] = m; luu(); }, tong: () => kho[nay()]?.t || 0, dai };
}
