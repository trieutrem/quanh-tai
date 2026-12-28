'use strict';
/*
  Thẻ lời bài hát: chọn vài câu, vẽ thành ảnh có ảnh bìa và tên bài để đăng story hoặc gửi bạn bè.
  Ảnh vẽ ngay trên máy. Khung xem thử chính là ảnh sẽ lưu, thu nhỏ lại.
*/
function cheTheLoi(qt) {
  const { $, cd, bao } = qt, h = $('hopThe'), NHIEU = 6, W = 1080, KHO = { doc: 1920, vuong: 1080 }, NEN = ['bia', 'mau', 'giay'];
  let bai = null, dong = [], chon = new Set(), anh = null, lan = 0, dichCo = false, henVe = 0;
  const kieu = { kho: 'doc', nen: 'bia', dich: false };

  const tai1 = u => new Promise((ok, hong) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = hong; i.src = u; });
  async function layAnh(b) {
    const id = b.yt || '', dang = b === qt.loi().dangCo() && /url\("?(.*?)"?\)/.exec($('bia').style.backgroundImage)?.[1], u = qt.danhSach().urlAnh(b) || dang || '';
    const ds = id && !b.anh ? [`https://i.ytimg.com/vi/${id}/hq720.jpg`, `https://i.ytimg.com/vi/${id}/hqdefault.jpg`] : [u];
    for (const x of ds) if (x) { const i = await tai1(x).catch(() => null); if (i && i.width > 120) return i; } return null;
  }
  const phu = (g, i, x, y, w, c, k0 = 1) => { const k = Math.max(w / i.width, c / i.height) * k0, a = i.width * k, b = i.height * k; g.save(); g.beginPath(); g.rect(x, y, w, c); g.clip(); g.drawImage(i, x + (w - a) / 2, y + (c - b) / 2, a, b); g.restore(); };
  // Thu ảnh còn vài điểm rồi phóng lên thì được các mảng màu loang, không cần bộ lọc mờ nên iPhone cũ cũng vẽ được
  function loang(g, i, H) {
    let c = null; for (const n of [96, 28, 9]) { const m = document.createElement('canvas'); m.width = n; m.height = Math.max(4, Math.round(n * H / W)); const q = m.getContext('2d'); q.imageSmoothingQuality = 'high'; c ? q.drawImage(c, 0, 0, m.width, m.height) : phu(q, i, 0, 0, m.width, m.height); c = m; }
    for (const n of [18, 40, 90, 200]) { const m = document.createElement('canvas'); m.width = n; m.height = Math.round(n * H / W); const q = m.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, m.width, m.height); c = m; }
    g.imageSmoothingQuality = 'high'; g.drawImage(c, -W * .06, -H * .06, W * 1.12, H * 1.12);
    // Ảnh sáng tới đâu cũng hạ xuống đủ tối để chữ trắng đọc được
    const p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let k = 0; k < p.length; k += 4) s += .3 * p[k] + .59 * p[k + 1] + .11 * p[k + 2]; s /= p.length / 4;
    g.fillStyle = `rgb(12 8 16 / ${Math.min(.78, Math.max(.28, 1 - 74 / Math.max(1, s))).toFixed(2)})`; g.fillRect(0, 0, W, H);
  }

  // Ngắt dòng theo bề ngang. Chữ Hán, Nhật không có khoảng trắng thì ngắt giữa chữ.
  function ngat(g, t, rong) {
    const ra = []; let d = ''; for (const m of t.match(/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]|[^\s\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]+|\s+/g) || []) { if (d && g.measureText((d + m).trimEnd()).width > rong) { ra.push(d.trimEnd()); d = m.trimStart(); } else d += m; }
    if (d.trim()) ra.push(d.trimEnd()); return ra;
  }
  function xep(g, F, cau, rong, cao, lon) {                 // cỡ chữ lớn nhất mà mọi câu vẫn nằm gọn trong khung
    for (let co = lon; ; co -= 4) {
      const ds = []; let y = 0, tran = false;
      cau.forEach((c, i) => {
        g.font = `700 ${co}px ${F}`; for (const t of ngat(g, c.chu, rong)) { if (g.measureText(t).width > rong) tran = true; ds.push({ t, y: y += co * 1.22, co, dam: 700 }); }
        if (c.dich) { const nho = Math.max(26, Math.round(co * .52)); g.font = `500 ${nho}px ${F}`; y += nho * .3; for (const t of ngat(g, c.dich, rong)) ds.push({ t, y: y += nho * 1.36, co: nho, dam: 500 }); }
        if (i < cau.length - 1) y += co * .42;
      });
      if (!tran && y <= cao || co <= 30) return { ds, cao: y, co };
    }
  }

  async function ve(c = $('theHinh')) {
    const H = KHO[kieu.kho], F = getComputedStyle(document.body).fontFamily, s = getComputedStyle(document.documentElement), m = k => s.getPropertyValue(k).trim(), L = 96; await document.fonts?.ready;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d'); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const nen = nenThat(); let A = '#fff', B = 'rgb(255 255 255 / .74)';
    if (nen === 'bia') loang(g, anh, H);
    else if (nen === 'giay') { g.fillStyle = '#f7f5fa'; g.fillRect(0, 0, W, H); A = '#1d1524'; B = '#6a6072'; }
    else { const n = g.createLinearGradient(0, 0, W * .5, H); n.addColorStop(0, m('--nen-noi') || '#5a2354'); n.addColorStop(1, m('--nen') || '#43163f'); g.fillStyle = n; g.fillRect(0, 0, W, H); A = m('--chu') || A; B = m('--chu-vua') || B; }
    const ngan = (t, co, dam, rong) => { g.font = `${dam} ${co}px ${F}`; let k = String(t); while (k.length > 1 && g.measureText(k).width > rong) k = `${k.slice(0, -2).trimEnd()}…`; return k; };
    const doc = kieu.kho === 'doc', bia = doc ? 168 : 128, le = doc ? 250 : 84, yBia = H - le - bia;          // story: chừa trên dưới cho thanh của Instagram, Facebook khỏi che
    // Tên bài và ảnh bìa ở dưới
    g.save(); g.beginPath(); g.roundRect(L, yBia, bia, bia, 22); g.clip(); if (anh) phu(g, anh, L, yBia, bia, bia); else { g.fillStyle = m('--phai') || '#ff8fb1'; g.fillRect(L, yBia, bia, bia); g.fillStyle = '#1d0f1c'; g.font = `700 ${bia * .5}px ${F}`; g.textAlign = 'center'; g.fillText([...(bai.ten || '?')][0].toUpperCase(), L + bia / 2, yBia + bia * .68); g.textAlign = 'left'; } g.restore();
    const x = L + bia + 34, r = W - x - L, hai = !!bai.caSi; g.fillStyle = A; const t1 = ngan(bai.ten, doc ? 46 : 40, 700, r); g.fillText(t1, x, yBia + bia * (hai ? .38 : .5)); g.fillStyle = B; if (hai) { const t2 = ngan(bai.caSi, doc ? 36 : 32, 500, r); g.fillText(t2, x, yBia + bia * .64); } const t3 = ngan('Quanh tai', doc ? 30 : 27, 600, r); g.fillText(t3, x, yBia + bia * (hai ? .92 : .8));
    // Các câu đã chọn, nằm giữa phần còn trống
    const cau = [...chon].sort((a, b) => a - b).map(i => ({ chu: dong[i].chu, dich: kieu.dich ? dong[i].dich : '' })), tren = doc ? 260 : 96, duoi = yBia - (doc ? 110 : 64), cao = duoi - tren;
    if (cau.length) { const { ds, cao: c1 } = xep(g, F, cau, W - L * 2, cao, doc ? 104 : 88), y0 = tren + (cao - c1) * (doc ? .56 : .5); for (const d of ds) { g.font = `${d.dam} ${d.co}px ${F}`; g.fillStyle = d.dam === 700 ? A : B; g.fillText(d.t, L - (d.dam === 700 ? d.co * .04 : 0), y0 + d.y - d.co * .22); } }
    c.setAttribute('aria-label', T`Thẻ lời của bài ${bai.ten}`); return c;
  }
  const veLai = () => { clearTimeout(henVe); henVe = setTimeout(() => { if (h.open && bai) ve(); }, 30); };

  const nenThat = () => kieu.nen === 'bia' && !anh ? 'mau' : kieu.nen;       // bài không có ảnh bìa thì lấy màu giao diện
  function veNut() {
    for (const [ten, k] of [['theKho', 'kho'], ['theNen', 'nen']]) for (const b of $(ten).querySelectorAll('button')) { const dung = b.dataset.k === (k === 'nen' ? nenThat() : kieu.kho); b.setAttribute('aria-checked', dung); b.tabIndex = dung ? 0 : -1; if (b.dataset.k === 'bia') b.disabled = !anh; }
    $('theDich').hidden = !dichCo; $('theDich').setAttribute('aria-checked', kieu.dich); $('theLuu').disabled = $('theChep').disabled = !chon.size;
    $('theDem').textContent = chon.size ? T`Đã chọn ${chon.size} câu, nhiều nhất ${NHIEU}.` : T('Bấm vào câu bạn thích ở dưới.');
  }
  function veDs() {
    $('theDs').replaceChildren(...dong.map((d, i) => { if (!d.chu) return null; const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = d.chu; b.dataset.i = i; b.setAttribute('aria-pressed', chon.has(i)); li.append(b); return li; }).filter(Boolean));
  }
  $('theDs').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i;
    if (chon.has(i)) chon.delete(i); else { if (chon.size >= NHIEU) return bao(T`Một thẻ chứa nhiều nhất ${NHIEU} câu. Bỏ bớt một câu rồi chọn câu này nhé.`); chon.add(i); }
    b.setAttribute('aria-pressed', chon.has(i)); veNut(); veLai();
  };
  for (const [ten, k] of [['theKho', 'kho'], ['theNen', 'nen']]) {
    const o = $(ten); o.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; kieu[k] = b.dataset.k; if (k === 'kho') h.classList.toggle('vuong', kieu.kho === 'vuong'); veNut(); veLai(); };
    o.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const ds = [...o.querySelectorAll('button')].filter(b => !b.disabled), b = ds[(ds.indexOf(document.activeElement) + d + ds.length) % ds.length]; b.focus(); b.click(); };
  }
  $('theDich').onclick = () => { kieu.dich = !kieu.dich; veNut(); veLai(); };
  const raAnh = async () => { clearTimeout(henVe); const c = await ve(document.createElement('canvas')); return new Promise(ok => c.toBlob(ok, 'image/png')); };
  $('theLuu').onclick = async () => { const a = await raAnh(); if (a) qt.dua(a, `${bai.ten.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 80) || 'loi'} (${T('thẻ lời')}).png`); };
  $('theChep').hidden = !window.ClipboardItem || !navigator.clipboard?.write;
  $('theChep').onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': raAnh() })]); bao(T('Đã chép ảnh. Dán vào tin nhắn hay bài đăng là được.')); } catch { bao(T('Máy này không cho chép ảnh. Bạn bấm Lưu ảnh nhé.')); } };
  h.addEventListener('close', () => { bai = anh = null; dong = []; lan++; $('theHinh').width = 1; $('theDs').replaceChildren(); });

  // b: bài, ds: các câu của bài, nay: câu đang hát
  async function mo(b, ds, nay = -1) {
    if (!b || !ds.some(d => d.chu)) return; bai = b; dong = ds; anh = null; const l = ++lan; dichCo = ds.some(d => d.dich); kieu.dich &&= dichCo;
    chon = new Set(); let i = Math.max(0, nay); while (i > 0 && !ds[i]?.chu) i--; for (let k = i; k < ds.length && chon.size < 2; k++) if (ds[k].chu) chon.add(k);
    h.classList.toggle('vuong', kieu.kho === 'vuong'); h.showModal(); veDs(); veNut(); const dau = $('theDs').querySelector('[aria-pressed="true"]'); if (dau) $('theDs').scrollTop = dau.offsetTop - $('theDs').offsetTop - 40;
    ve(); const a = await layAnh(b); if (l !== lan) return; anh = a; veNut(); ve();
  }
  return { mo, ve, raAnh, kieu, chon: () => chon };
}
