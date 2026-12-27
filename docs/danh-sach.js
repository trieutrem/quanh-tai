'use strict';
/*
  Danh sách bài: xem theo từng danh sách phát, tìm, kéo đổi thứ tự, và thêm nhạc từ file hay cả thư mục.
  Mọi bài nằm chung một kho (ung-dung.js). Danh sách phát chỉ ghi mã các bài, nên một bài ở nhiều danh sách cũng không tốn thêm chỗ.
*/
function cheDanhSach(qt) {
  if (!('webkitdirectory' in HTMLInputElement.prototype)) document.getElementById('themThuMuc').hidden = true;   // máy không chọn được cả thư mục
  const { $, cd, kho, gio, bao, BAI_MAU } = qt, ol = $('ds'), khung = ol.parentElement;
  let dsp = [], xem = '', tim = '', cuon = null;
  try { dsp = JSON.parse(localStorage.getItem('quanhtai.ds') || '[]').filter(d => d && typeof d.id === 'string' && Array.isArray(d.bai)); } catch { /* bỏ qua */ }
  const luu = () => { try { localStorage.setItem('quanhtai.ds', JSON.stringify(dsp)); } catch { /* bỏ qua */ } };
  const maMoi = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const bang = () => new Map(qt.ds.map(b => [b.id, b])), layDs = id => dsp.find(d => d.id === id);
  // ---- Danh sách tự động ----
  // Tính từ số liệu nghe (tong-ket.js) và lúc thêm bài, nên không lưu gì thêm. Mỗi danh sách tối đa 50 bài.
  const HAI_TUAN = 14 * 864e5, lucThem = b => { if (b.them) return b.them; const t = b.yt ? 0 : parseInt(String(b.id).split('-')[0], 36); return t > 1.6e12 && t < Date.now() ? t : 0; };      // mã bài thêm từ file có sẵn giờ thêm
  const TU = {
    'tu:nhieu': { ten: T('Nghe nhiều nhất'), trong: T('Nghe nhạc một thời gian rồi bài hay nghe sẽ hiện ở đây.'), lay(ds) { const m = qt.tong?.soLieu(3); return m ? ds.map(b => [b, m.get(qt.tong.khoa(b))?.s || 0]).filter(x => x[1] >= 60).sort((a, b) => b[1] - a[1]).map(x => x[0]) : []; } },
    'tu:moi': { ten: T('Mới thêm'), trong: T('Danh sách này chưa có bài.'), lay: ds => ds.map(b => [b, lucThem(b)]).sort((a, b) => b[1] - a[1] || b[0].stt - a[0].stt).map(x => x[0]) },
    'tu:lau': { ten: T('Lâu chưa nghe'), trong: T('Bài nào hai tuần chưa nghe sẽ hiện ở đây.'), lay(ds) { const m = qt.tong?.soLieu(13), han = Date.now() - HAI_TUAN; return m ? ds.map(b => [b, Math.max(m.get(qt.tong.khoa(b))?.n || 0, lucThem(b))]).filter(x => x[1] < han).sort((a, b) => a[1] - b[1] || a[0].stt - b[0].stt).map(x => x[0]) : []; } },
  };
  // Đang phát theo danh sách tự động thì giữ nguyên thứ tự lúc bấm phát. Không giữ thì vừa nghe thứ tự vừa đổi, bài sau nhảy lung tung.
  let chup = null;
  function hang(id) { if (!TU[id]) return cua(id); if (chup?.id !== id) chup = { id, bai: cua(id).map(b => b.id) }; const m = bang(); return chup.bai.map(i => m.get(i)).filter(Boolean); }
  const chupLai = id => { if (TU[id]) chup = null; };
  function cua(id) { if (TU[id]) return TU[id].lay(qt.ds.filter(b => b !== BAI_MAU)).slice(0, 50); const d = id && layDs(id); if (!d) return qt.ds; const m = bang(); return d.bai.map(i => m.get(i)).filter(Boolean); }
  // tìm không cần gõ dấu
  const tron = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
  const nhoTron = new WeakMap(), tronBai = b => { const k = `${b.ten} ${b.caSi}`; let c = nhoTron.get(b); if (c?.k !== k) nhoTron.set(b, c = { k, s: tron(k) }); return c.s; };   // gõ thêm một chữ thì khỏi bỏ dấu lại cả nghìn tên bài
  const dangXem = () => { const t = tron(tim).split(/\s+/).filter(Boolean), ds = xem === qt.dsPhat ? hang(xem) : cua(xem); return t.length ? ds.filter(b => { const s = tronBai(b); return t.every(x => s.includes(x)); }) : ds; };

  // ---- Ảnh bìa ----
  const url = new WeakMap(), urlAnh = b => { if (b?.yt && !b.anh) return `https://i.ytimg.com/vi/${b.yt}/mqdefault.jpg`; if (!b?.anh) return ''; if (typeof b.anh === 'string') return b.anh; if (!url.has(b.anh)) url.set(b.anh, URL.createObjectURL(b.anh)); return url.get(b.anh); };
  function veBia(o, b) {                                    // không có ảnh thì hiện chữ đầu của tên bài
    const u = urlAnh(b); o.hidden = !b; if (!b || o.dataset.u === (u || b.ten)) return;
    o.dataset.u = u || b.ten; o.style.backgroundImage = u ? `url("${u}")` : ''; o.textContent = u ? '' : (/[\p{L}\p{N}]/u.exec(b.ten) || ['?'])[0].toUpperCase();
  }

  // ---- Vẽ danh sách ----
  // Danh sách dài thì chỉ dựng các hàng gần chỗ đang nhìn, phần còn lại chừa trống đúng bằng chiều cao của nó. Vài nghìn bài vẫn nhẹ như vài chục bài.
  const TRONG = $('trong').textContent, NHIEU = 120, DEM = 18, HANG = 52, tao = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
  let dsVe = [], dau = 0, cuoi = 0, cao = HANG;             // đang dựng các hàng từ dau tới trước cuoi
  function taoHang(b, i) {
    const li = tao('li'), mo = tao('button', 'mo'), bia = tao('span', 'bia'), ten = tao('b'), t = tao('time'), n = tao('button', 'nhieu');
    li.bai = b; ten.textContent = b.ten; t.textContent = b.dai ? gio(b.dai) : ''; veBia(bia, b); bia.setAttribute('aria-hidden', 'true');
    mo.append(bia, ten, t); if (b.caSi) { const c = tao('small'); c.textContent = b.caSi; mo.append(c); }
    if (b === (qt.dang?.yt || !qt.tab && !qt.xaDang ? qt.dang : null)) { li.className = 'dang'; mo.setAttribute('aria-current', 'true'); }
    n.setAttribute('aria-label', T`Làm gì với ${b.ten}`); n.setAttribute('aria-haspopup', 'menu'); n.innerHTML = '<svg aria-hidden="true"><use href="#i-nhieu"/></svg>';
    if (dsVe.length > NHIEU) { li.setAttribute('aria-setsize', dsVe.length); li.setAttribute('aria-posinset', i + 1); }
    li.append(mo, n); return li;
  }
  const taoKhuc = (a, z) => dsVe.slice(a, z).map((b, i) => taoHang(b, a + i));
  function nhin() {                                         // đang nhìn thấy từ hàng nào tới hàng nào
    const r = ol.getBoundingClientRect(), k = khung.getBoundingClientRect(), n = dsVe.length, so = v => Math.max(0, Math.min(n, v));
    const a = so(Math.floor((Math.max(0, k.top) - r.top) / cao)), z = so(Math.ceil((Math.min(innerHeight, k.bottom) - r.top) / cao)); return z > a ? [a, z] : [Math.max(0, Math.min(a, n - 12)), so(a + 12)];
  }
  const chua = () => { ol.style.paddingTop = dau ? `${dau * cao}px` : ''; ol.style.paddingBottom = cuoi < dsVe.length ? `${(dsVe.length - cuoi) * cao}px` : ''; };
  function dung() {                                         // dựng lại từ đầu
    const n = dsVe.length, [a, z] = n > NHIEU ? nhin() : [0, n]; dau = n > NHIEU ? Math.max(0, a - DEM) : 0; cuoi = n > NHIEU ? Math.min(n, z + DEM) : n;
    ol.replaceChildren(...taoKhuc(dau, cuoi)); chua();
  }
  function doiKhuc(a, z) {                                    // đổi khúc đang dựng, hàng nào còn dùng thì giữ nguyên để khỏi mất chỗ đang chọn bằng bàn phím
    if (a >= cuoi || z <= dau) ol.replaceChildren(...taoKhuc(a, z)); else {
      const bo = [...ol.children]; bo.slice(0, Math.max(0, a - dau)).forEach(e => e.remove()); if (z < cuoi) bo.slice(z - dau).forEach(e => e.remove());
      if (a < dau) ol.prepend(...taoKhuc(a, dau)); if (z > cuoi) ol.append(...taoKhuc(cuoi, z));
    }
    dau = a; cuoi = z; chua();
  }
  function cuonToi() {
    const n = dsVe.length; if (n <= NHIEU || !khung.offsetWidth) return;
    const [a, z] = nhin(); if ((dau === 0 || a - dau > 5) && (cuoi === n || cuoi - z > 5)) return;
    const x = Math.max(0, a - DEM), y = Math.min(n, z + DEM); keo?.dang ? doiKhuc(Math.min(x, dau), Math.max(y, cuoi)) : doiKhuc(x, y);
  }
  document.addEventListener('scroll', cuonToi, { capture: true, passive: true });      // máy tính cuộn trong khung danh sách, điện thoại cuộn cả trang
  new ResizeObserver(() => { const c = ol.firstElementChild?.getBoundingClientRect().height; if (c > 20 && Math.abs(c - cao) > .01) { cao = c; chua(); } cuonToi(); }).observe(khung);
  function ve() {
    if (xem && !layDs(xem) && !TU[xem]) xem = '';
    const dsXem = dsVe = dangXem(); dung();
    const that = qt.ds.filter(b => b !== BAI_MAU).length, m = dsp.length && bang();
    $('dsChon').replaceChildren(...[['', T`Tất cả bài${that ? ` (${that})` : ''}`], ...that > 4 || TU[xem] ? Object.entries(TU).map(([id, t]) => [id, t.ten]) : [], ...dsp.map(d => [d.id, `${d.ten} (${d.bai.filter(i => m.has(i)).length})`]), ['+', T('Tạo danh sách mới')]].map(([v, c]) => new Option(c, v, false, v === xem)));
    $('dsNhieu').hidden = !xem; $('timKhung').hidden = that < 7 && !tim;
    $('trong').hidden = dsXem.length > (xem || tim ? 0 : that ? 0 : 1);
    $('trong').textContent = tim ? T('Không có bài nào khớp.') : TU[xem] ? xem !== 'tu:moi' && !cd.ghiNghe ? T('Đang tắt ghi số liệu. Bật lại trong Cài đặt, mục Dữ liệu.') : TU[xem].trong : xem ? T('Danh sách này chưa có bài.') : TRONG;
    if (qt.dang !== cuon) { cuon = qt.dang; const i = dsVe.indexOf(cuon); if (i >= 0 && (i < dau || i >= cuoi)) doiKhuc(Math.max(0, i - DEM), Math.min(dsVe.length, i + DEM)); ol.querySelector('.dang')?.scrollIntoView({ block: 'nearest' }); }
    qt.chung()?.doiDs?.();
  }
  const xemBai = id => { xem = layDs(id) || TU[id] ? id : ''; };

  $('dsChon').onchange = async e => { const v = e.target.value; if (v === '+') { if (!await taoMoi()) ve(); } else { xem = v; if (v !== qt.dsPhat) chupLai(v); ve(); khung.scrollTop = 0; } };
  $('timBai').oninput = e => { tim = e.target.value; ve(); };
  async function taoMoi(bai = [], ten) {
    ten ??= await hoiChu(T('Tên danh sách mới'), '', T('Tạo')); if (!ten) return null;
    const d = { id: maMoi(), ten, bai }; dsp.push(d); luu(); if (!bai.length) xem = d.id; ve(); return d;
  }
  $('dsNhieu').onclick = () => { const d = layDs(xem), tu = TU[xem]; if (tu) moMenu($('dsNhieu'), [
    { chu: T('Lưu thành danh sách riêng'), tat: !dangXem().length, async lam() { const ids = dangXem().map(b => b.id), x = await taoMoi(ids); if (x) { xem = x.id; ve(); bao(T`Đã tạo ${x.ten}.`); } } },
  ], tu.ten); if (d) moMenu($('dsNhieu'), [
    { chu: T('Đổi tên'), async lam() { const t = await hoiChu(T('Tên mới'), d.ten); if (t) { d.ten = t; luu(); ve(); } } },
    { chu: T('Xóa danh sách này'), lam() { const i = dsp.indexOf(d); dsp.splice(i, 1); xem = ''; luu(); ve(); bao(T`Đã xóa danh sách ${d.ten}. Các bài vẫn còn trong máy.`, T('Hoàn tác'), () => { dsp.splice(i, 0, d); xem = d.id; luu(); ve(); }); } },
  ], T('Danh sách')); };

  // ---- Làm gì với một bài ----
  function them(b, d) { if (d.bai.includes(b.id)) return bao(T`${b.ten} đã có trong ${d.ten}.`); d.bai.push(b.id); luu(); ve(); bao(T`Đã thêm vào ${d.ten}.`); }
  const mucDs = b => [...dsp.map(x => ({ chu: x.ten, lam: () => them(b, x) })), { chu: T('Danh sách mới'), ke: !!dsp.length, async lam() { const x = await taoMoi([b.id]); if (x) bao(T`Đã tạo ${x.ten}.`); } }];
  const muc = b => { const mau = b === BAI_MAU, d = layDs(xem); return [
    { chu: T('Phát kế tiếp'), tat: b === qt.dang || qt.khach(), lam: () => { qt.hangDoi = [...qt.hangDoi.filter(x => x !== b), b]; bao(T`Hết bài này sẽ tới ${b.ten}.`); } },
    !mau && { chu: T('Thêm vào danh sách'), lam: () => mucDs(b) },
    !b.yt && { chu: T('Lưu thành file 8D'), lam: () => qt.xuat(b) },
    !mau && b.loi && { chu: T('Xem lời bài hát'), lam: () => qt.loi().moHet(b) },
    !mau && { chu: b.loi ? T('Đổi lời bài hát') : T('Gắn lời bài hát'), lam: () => qt.loi().gan(b) },
    !mau && { chu: T('Sửa tên, ca sĩ, ảnh bìa'), lam: () => { setTimeout(qt.suaBai.mo, 0, b); } },
    b.am && { chu: T('Bỏ chỉnh tiếng riêng'), lam: () => qt.boAm(b) },
    d && { chu: T`Bỏ khỏi ${d.ten}`, ke: true, lam: () => { const i = d.bai.indexOf(b.id); d.bai.splice(i, 1); luu(); ve(); bao(T`Đã bỏ ${b.ten} khỏi ${d.ten}.`, T('Hoàn tác'), () => { d.bai.splice(i, 0, b.id); luu(); ve(); }); } },
    { chu: mau ? T('Bỏ bài mẫu') : T('Xóa khỏi Quanh tai'), ke: !d, lam: () => qt.boBai(b) },
  ]; };
  function boKhoi(b) { const cu = dsp.map(d => [d, d.bai.indexOf(b.id)]).filter(([, i]) => i >= 0); for (const [d] of cu) d.bai = d.bai.filter(x => x !== b.id); if (cu.length) luu(); return () => { for (const [d, i] of cu) d.bai.splice(i, 0, b.id); luu(); }; }

  // ---- Bài YouTube: chỉ ghi mã video với tên bài, tới lúc nghe mới mở trên mạng ----
  const giay = d => typeof d === 'number' ? d : String(d || '').split(':').reduce((s, v) => s * 60 + (+v || 0), 0), timYt = id => qt.ds.find(b => b.yt === id);
  const taoYt = t => ({ id: `yt-${t.id}`, ten: t.ten || T('Bài trên YouTube'), caSi: t.kenh || '', dai: giay(t.dai), yt: t.id, them: Date.now(), ...(biaSp(t.anh) && { anh: biaSp(t.anh) }) });
  async function catYt(t) {
    const cu = timYt(t.id); if (cu) { if (biaSp(t.anh) && !cu.anh) { cu.anh = biaSp(t.anh); kho.ghi(cu).catch(() => {}); } return cu; }
    const b = { ...taoYt(t), stt: Math.max(0, ...qt.ds.map(x => x.stt)) + 1 }, v = qt.ds.indexOf(BAI_MAU);
    v === qt.ds.length - 1 && v >= 0 ? qt.ds.splice(v, 0, b) : qt.ds.push(b);
    await kho.ghi(b).catch(() => bao(T('Đã thêm, nhưng máy không cho lưu. Lần sau mở lại bạn cần thêm lại bài này.'))); ve(); return b;
  }
  // t: { id, ten, kenh, dai }, bấm từ dấu cộng ở chỗ tìm YouTube hoặc cạnh tên bài đang nghe
  function themYt(t, nut) {
    const co = timYt(t.id); moMenu(nut, [
      !co && { chu: T('Thêm vào Tất cả bài'), async lam() { await catYt(t); bao(T`Đã thêm ${t.ten}. Bài nằm ở mục Nghe nhạc.`); } },
      ...dsp.map(d => ({ chu: T`Thêm vào ${d.ten}`, async lam() { them(await catYt(t), d); } })),
      { chu: T('Thêm vào danh sách mới'), async lam() { const ten = await hoiChu(T('Tên danh sách mới'), '', T('Tạo')); if (!ten) return; const b = await catYt(t); await taoMoi([b.id], ten); bao(T`Đã tạo ${ten}. Danh sách nằm ở mục Nghe nhạc.`); } },
      (qt.app || qt.cuaDs) && !qt.khach() && qt.dang?.yt !== t.id && { chu: T('Phát kế tiếp'), ke: true, lam() { const b = co || taoYt(t); qt.hangDoi = [...qt.hangDoi.filter(x => x.yt !== t.id), b]; bao(T`Hết bài này sẽ tới ${t.ten}.`); } },
    ], t.ten);
  }
  // Danh sách từ Spotify (spotify-ds.js): tạo một danh sách phát, tìm được bài nào trên YouTube thì thêm ngay bài đó
  let sp = null;
  const veSp = c => { $('spTT').hidden = !c; if (c) $('spChu').textContent = c; };
  $('spDung').onclick = () => { if (sp) sp.dung = true; };
  async function themSpotify(nguon) {
    if (sp) return bao(T('Đang lấy một danh sách khác. Chờ xong hoặc bấm Dừng đã nhé.'));
    if (qt.khach()) return bao(T('Đang nghe chung thì chủ phòng chọn bài. Rời phòng rồi mở nhạc của mình nhé.'));
    const p = sp = { dung: false }, thuTu = new Map(); let d = null, toi = 0, tong = 0, hang = Promise.resolve();
    // Phát bài đầu danh sách. Bài đầu chưa thấy mà đã có hai bài khác thì thôi khỏi chờ nó.
    const phatDau = b => { if (p.phat || !b) return; p.phat = true; if (tong === 1 || qt.au.paused && !qt.webTin?.chay && !qt.xaDang?.chay && $('manYt').hidden) qt.phatBai(b, { ds: d?.id || '' }); };
    qt.veChe('nhac'); veSp(T('Đang mở danh sách trên Spotify.')); if ($('spTT').getBoundingClientRect().bottom > innerHeight - 160) $('spTT').scrollIntoView({ block: 'center' });   // điện thoại: danh sách nằm dưới mép màn hình
    await qt.yt().timSp(nguon, {
      dung: () => p.dung, hong() { bao(T('Chưa đọc được danh sách này. Danh sách riêng tư thì mở Spotify trong ứng dụng, đăng nhập rồi bấm Nghe bằng Quanh tai.')); },
      dau(ten, so) { tong = so; if (so > 1) { d = { id: maMoi(), ten: ten.slice(0, 60), bai: [] }; dsp.push(d); luu(); xemBai(d.id); ve(); } veSp(T`Đang tìm bài để phát, 0 trên ${so}.`); },
      xem(n) { toi = Math.max(toi, n); veSp(T`Đang tìm bài để phát, ${toi} trên ${tong}.`); },
      nhe: () => qt.mucNhe() > 1,
      bai: (t, i) => hang = hang.then(async () => {
        const b = await catYt(t); if (!d) return phatDau(b);
        if (dsp.includes(d) && !d.bai.includes(b.id)) { thuTu.set(b.id, i); const v = d.bai.findIndex(x => thuTu.get(x) > i); d.bai.splice(v < 0 ? d.bai.length : v, 0, b.id); luu(); ve(); }   // hai bài tìm cùng lúc có thể xong lệch nhau, xếp lại đúng thứ tự gốc
        if (!i || d.bai.length > 2) phatDau(cua(d.id)[0]);
      }),
      xong(duoc, so) { if (duoc) so > 1 && bao(T`Đã đưa về ${duoc} trên ${so} bài.${duoc < so && !p.dung ? T(' Mấy bài còn lại không thấy bản nào khớp.') : ''}`); else if (!p.dung) bao(T('Không tìm thấy bài nào khớp trên YouTube.')); },
    });
    await hang; sp = null; veSp(''); if (d) d.bai.length ? phatDau(cua(d.id)[0]) : (dsp = dsp.filter(x => x !== d), xem === d.id && (xem = ''), luu(), ve());
  }
  const moThem = (b, nut) => moMenu(nut, mucDs(b), b.ten);

  let vuaKeo = false;
  ol.onclick = e => {
    const li = e.target.closest('li'); if (!li || vuaKeo) return; const b = li.bai, n = e.target.closest('.nhieu');
    if (n) moMenu(n, muc(b), b.ten); else if (e.target.closest('.mo')) b === qt.dang && (b.yt || !qt.tab && !qt.xaDang) ? qt.doiPhat() : (TU[xem] && xem !== qt.dsPhat && (chupLai(xem), hang(xem)), qt.phatBai(b, { ds: xem }));
  };
  ol.oncontextmenu = e => { const li = e.target.closest('li'); if (li && !keo) { e.preventDefault(); moMenu(li.querySelector('.nhieu'), muc(li.bai), li.bai.ten); } };

  // ---- Kéo để đổi thứ tự: chuột thì kéo luôn, ngón tay thì giữ một chút rồi kéo ----
  let keo = null;
  function xepLai() {
    const thu = [...dsVe.slice(0, dau), ...[...ol.children].map(li => li.bai), ...dsVe.slice(cuoi)], d = layDs(xem);
    if (d) { d.bai = thu.map(b => b.id); luu(); ve(); return; }
    // bài vừa kéo nhận số thứ tự nằm giữa hai bài cạnh nó, nên chỉ phải ghi lại đúng một bài
    qt.ds = thu; const b = keo.li.bai, i = thu.indexOf(b), a = thu.slice(0, i).reverse().find(x => x !== BAI_MAU), c = thu.slice(i + 1).find(x => x !== BAI_MAU);
    if (b !== BAI_MAU) { const t = a ? a.stt : c ? c.stt - 2 : 0, s = c ? c.stt : t + 2; b.stt = (t + s) / 2; kho.ghi(b).catch(() => {}); }
    ve();
  }
  const batDau = () => { keo.dang = true; keo.li.classList.add('keo'); ol.setPointerCapture?.(keo.id); };
  ol.onpointerdown = e => { const li = e.target.closest('li'); vuaKeo = false; if (!li || e.button || tim || TU[xem] || e.target.closest('.nhieu') || ol.children.length < 2) return; const chuot = e.pointerType === 'mouse'; keo = { li, y: e.clientY, id: e.pointerId, chuot }; if (!chuot) keo.hen = setTimeout(() => keo && batDau(), 380); };
  ol.onpointermove = e => {
    if (!keo) return;
    if (!keo.dang) { if (Math.abs(e.clientY - keo.y) < 7) return; if (!keo.chuot) { clearTimeout(keo.hen); keo = null; return; } batDau(); }
    const { li } = keo; let d = e.clientY - keo.y;
    for (;;) {                                              // vượt quá nửa hàng bên cạnh thì đổi chỗ với nó
      const t = li.previousElementSibling, s = li.nextElementSibling;
      if (d < 0 && t && -d > t.offsetHeight / 2) { keo.y -= t.offsetHeight; d += t.offsetHeight; t.before(li); } else if (d > 0 && s && d > s.offsetHeight / 2) { keo.y += s.offsetHeight; d -= s.offsetHeight; s.after(li); } else break;
    }
    li.style.transform = `translateY(${d}px)`;
    const r = khung.getBoundingClientRect(), cu = khung.scrollTop; khung.scrollTop += e.clientY < r.top + 70 ? -9 : e.clientY > r.bottom - 34 ? 9 : 0; keo.y -= khung.scrollTop - cu;
  };
  ol.onpointerup = ol.onpointercancel = () => { if (!keo) return; clearTimeout(keo.hen); if (keo.dang) { vuaKeo = true; setTimeout(() => { vuaKeo = false; }, 50); xepLai(); } keo = null; };
  ol.addEventListener('touchmove', e => { if (keo?.dang) e.preventDefault(); }, { passive: false });
  ol.onkeydown = e => {                                     // bàn phím: Alt cùng mũi tên lên xuống
    const li = e.target.closest('li'), k = { ArrowUp: 'previousElementSibling', ArrowDown: 'nextElementSibling' }[e.key]; if (!li || !k) return;
    const c = li[k]; if (!c) return; e.preventDefault(); if (!e.altKey) return c.querySelector('.mo').focus(); if (tim || TU[xem]) return;
    e.key === 'ArrowUp' ? c.before(li) : c.after(li); const b = li.bai; keo = { li }; xepLai(); keo = null; [...ol.children].find(x => x.bai === b)?.querySelector('.mo').focus();
  };

  // ---- Thêm nhạc ----
  const doDai = blob => new Promise(ok => {
    const a = new Audio(), u = URL.createObjectURL(blob);
    const xong = v => { URL.revokeObjectURL(u); clearTimeout(h); ok(v); };
    const h = setTimeout(() => xong(0), 8000);
    a.preload = 'metadata';
    a.onloadedmetadata = () => xong(isFinite(a.duration) ? a.duration : 0);
    a.onerror = () => xong(-1);
    a.src = u;
  });
  const bo = s => s.replace(/\.[^.]+$/, ''), cho = f => (f.webkitRelativePath || '').split('/').slice(0, -1).join('/'), tepCua = b => b.tep || (b.blob?.name ? `${b.blob.name}|${b.blob.size}` : '');
  // tenDs: thêm cả thư mục thì lập luôn danh sách mang tên thư mục
  async function themFile(files, tenDs = '') {
    navigator.storage?.persist?.().catch(() => {});       // xin trình duyệt đừng tự dọn nhạc đã thêm
    files = [...files]; const nhac = files.filter(f => /^(audio\/|video\/(mp4|webm))/.test(f.type) || /\.(mp3|m4a|aac|flac|ogg|opus|wav|webm|mp4)$/i.test(f.name)), lrc = files.filter(f => /\.lrc$/i.test(f.name));
    if (!nhac.length) return lrc.length ? ganLrc(lrc) : bao(T('Không thấy file nhạc nào. Thử MP3, M4A, WAV, OGG hoặc FLAC.'));
    nhac.sort((a, b) => cho(a).localeCompare(cho(b), 'vi') || a.name.localeCompare(b.name, 'vi', { numeric: true }));
    const co = new Map(qt.ds.map(b => [tepCua(b), b])), bia = new Map(files.filter(f => /^(cover|folder|front|album)\.(jpe?g|png|webp)$/i.test(f.name)).map(f => [cho(f), f])), loi = new Map(lrc.map(f => [`${cho(f)}/${bo(f.name).toLowerCase()}`, f]));
    const kq = new Array(nhac.length), hong = []; let i = 0, xong = 0, trung = 0, luuDuoc = true, stt = Math.max(0, ...qt.ds.map(b => b.stt)) + 1, daGhi = 0, dau = null;
    const lam = async () => { while (i < nhac.length) {
      const k = i++, f = nhac[k], tep = `${f.name}|${f.size}`, cu = co.get(tep);
      if (cu) { trung++; kq[k] = cu; } else {
        const dai = await doDai(f);
        if (dai < 0) { hong.push(f.name); kq[k] = null; } else {
          const the = await docThe(f).catch(() => ({})), anh = the.anh || bia.get(cho(f)), l = loi.get(`${cho(f)}/${bo(f.name).toLowerCase()}`);
          kq[k] = { id: maMoi(), ten: the.ten || bo(f.name), caSi: the.caSi || '', dai, blob: f, tep, anh: anh ? await thuNho(anh).catch(() => null) : null, loi: l ? await docTep(l) : the.loi || '', them: Date.now(), moi: true };
        }
      }
      if (++xong % 8 === 0 && nhac.length > 12) bao(T`Đang thêm, xong ${xong} trên ${nhac.length} bài.`);
      await ghi();
    } };
    let khoa = Promise.resolve();
    const ghi = () => khoa = khoa.then(async () => {        // đọc nhiều file một lúc, nhưng xếp vào danh sách đúng thứ tự
      let co = false;
      while (daGhi < nhac.length && kq[daGhi] !== undefined) { const b = kq[daGhi++]; if (!b?.moi) continue; delete b.moi; b.stt = stt++; const v = qt.ds.indexOf(BAI_MAU); v === qt.ds.length - 1 && v >= 0 ? qt.ds.splice(v, 0, b) : qt.ds.push(b); dau ??= b; co = true; await kho.ghi(b).catch(() => { luuDuoc = false; }); }
      if (co) ve();
    });
    await Promise.all([lam(), lam(), lam()]); await khoa;
    const bai = kq.filter(Boolean), them = bai.length - trung, ids = bai.map(b => b.id);
    let d = tenDs ? dsp.find(x => x.ten === tenDs) : layDs(xem); if (tenDs && !d && ids.length) { d = { id: maMoi(), ten: tenDs, bai: [] }; dsp.push(d); }
    if (d) { d.bai = [...d.bai, ...ids.filter(x => !d.bai.includes(x))]; if (tenDs) xem = d.id; luu(); } ve();
    if (hong.length) bao(T`Trình duyệt không đọc được ${hong.length > 1 ? T`${hong.length} file, trong đó có ${hong[0]}` : hong[0]}. File có thể bị hỏng, thử tải lại bản khác.`);
    else if (!luuDuoc) bao(T('Đã thêm, nhưng trình duyệt không cho lưu. Lần sau mở lại bạn cần thêm lại file.'));
    else bao(them ? T`Đã thêm ${them} bài${trung ? T`, ${trung} bài đã có sẵn` : ''}.` : trung > 1 ? T('Các bài này đã có sẵn.') : T('Bài này đã có sẵn.'));
    if (bai[0] && qt.au.paused && !qt.tab && !qt.xaDang && !qt.khach()) qt.phatBai(dau || bai[0], { ds: d?.id || '' });
    (async () => { for (const b of bai.slice(0, 6)) await qt.doBai(b); })();
    return bai;
  }
  const docTep = async f => { const u = new Uint8Array(await f.arrayBuffer()), m = u[0] === 255 && u[1] === 254 ? 'utf-16' : u[0] === 254 && u[1] === 255 ? 'utf-16be' : 'utf-8'; return docChu(u, m); };
  async function ganLrc(lrc) {                              // chỉ thả file lời: gắn vào bài trùng tên, không có thì gắn vào bài đang phát
    let n = 0; for (const f of lrc) { const t = tron(bo(f.name)), b = qt.ds.find(b => b !== BAI_MAU && (tron(bo(tepCua(b).split('|')[0])) === t || tron(b.ten) === t)) || (lrc.length === 1 && qt.dang !== BAI_MAU && qt.dang); if (b && qt.ds.includes(b)) { qt.loi().dat(b, await docTep(f)); n++; } }
    bao(n ? T`Đã gắn lời cho ${n} bài.` : T('Không thấy bài nào trùng tên với file lời này. Mở bài đó lên rồi thả lại nhé.'));
  }
  // Bài thêm từ bản cũ chưa có ảnh bìa và lời, phát tới bài nào thì đọc bài đó
  async function docThem(b) {
    if (b === BAI_MAU || !b.blob || b.anh !== undefined || !qt.ds.includes(b)) return;
    const t = await docThe(b.blob).catch(() => ({})); b.anh = t.anh ? await thuNho(t.anh).catch(() => null) : null; b.loi ??= t.loi || '';
    kho.ghi(b).catch(() => {}); if (b.anh) ve(); if (b === qt.dang) { qt.veThanh(); qt.loi().doiBai(); }
  }
  return { ve, tron, cua, hang, cacDs: () => dsp, xem: () => xem, xemBai, dangXem, them: themFile, boKhoi, veBia, urlAnh, docThem, docTep, themYt, moThem, themSpotify };
}
