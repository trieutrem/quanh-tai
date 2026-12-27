'use strict';
/*
  YouTube. Chỗ tìm bài, Yêu thích, Đã nghe (bangYt) dùng chung cho ứng dụng Windows và trang web trên điện thoại.
  Ứng dụng tự mở bài bằng cửa sổ web ẩn. Còn trên điện thoại thì: trang web không tự đọc được tiếng YouTube, nên nhờ ứng dụng Quanh tai trên máy tính của chính người nghe:
  máy tính mở bài (đã bỏ quảng cáo), cho qua bộ 8D rồi gửi tiếng thẳng sang điện thoại. Điện thoại chỉ phát một luồng tiếng thường nên
  khóa máy vẫn nghe tiếp. Hai máy nhận nhau bằng mã KT-, mã này giữ nguyên tới khi bấm Đổi mã. Mỗi lúc chỉ một điện thoại nối được.
  Chưa nối, hoặc máy tính đang tắt, thì điện thoại nghe thẳng bằng khung phát của YouTube (nghe-thang.js), không có 8D.
  Điện thoại còn mở được cả trang YouTube: máy tính chiếu hình sang, điện thoại gửi lại cú chạm (dong-goi/chieu.js). Thu trang xuống thì thôi chiếu, tiếng vẫn chạy.
  Điện thoại gửi: man, ch (cú chạm), tim, phat (kèm theo khi phát theo danh sách, để máy tính dừng lúc hết bài thay vì để YouTube tự sang bài), lam, tua, cd (cài đặt 8D), an, di. Máy tính gửi: may (biết chiếu trang), man, kq, bai, vt (tiếng đang ở đâu), loi, thay.
*/
const maYouTube = ma => `quanh-tai-yt-${ma}`;

// Link YouTube kiểu nào cũng lấy ra được mã video và mã danh sách
function docLinkYT(s) {
  let u; try { u = new URL(/^https?:\/\//i.test(s = s.trim()) ? s : `https://${s}`); } catch { return null; }
  if (!/(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname)) return null;
  const id = u.hostname.endsWith('youtu.be') ? u.pathname.slice(1) : u.searchParams.get('v') || (/^\/(?:shorts|live|embed)\/([^/]+)/.exec(u.pathname) || [])[1] || '', ds = u.searchParams.get('list') || '';
  return { id: /^[\w-]{11}$/.test(id) ? id : '', ds: /^[\w-]{10,60}$/.test(ds) ? ds : '' };
}

// ngoai(): bài YouTube, Spotify, SoundCloud đang phát ở máy này. phong: nghe theo bài của chủ phòng nghe chung, mo, xem, lam, tua, dong (nghe-chung.js).
function cheYouTube(qt) { return { ten: 'YouTube', xa: () => null, thoi() {}, lam() {}, tua() {}, nhat() {}, dut() {}, mo() {}, docLink: () => false, datVolume() {}, layLai() {}, ke: () => false, ...qt.app ? ytMayTinh(qt) : ytDienThoai(qt) }; }
const nutChe = k => document.getElementById(`che-${k}`).closest('label, button');

// ================= Tìm bài, Yêu thích, Đã nghe =================
// o.tim(chu): trả về danh sách bài, null là không mở được YouTube. o.phat(bài, nằm trong Yêu thích). o.dang(): { id, chay } của bài đang nghe.
// o.doi(): bấm vào bài đang nghe. o.coTim(): đang tìm được không. o.hien(): có cho xem Yêu thích và Đã nghe không.
function bangYt(qt, o) {
  const { $ } = qt; let muc = 'kq', yt = { thich: [], qua: [] }, ds = null, lan = 0, chuTim = '', nguon = '', dangCu = null;
  try { const c = JSON.parse(localStorage.getItem('quanhtai.yt')), loc = a => (Array.isArray(a) ? a : []).filter(b => /^[\w-]{11}$/.test(b?.id)); if (c) yt = { thich: loc(c.thich), qua: loc(c.qua) }; } catch { /* bỏ qua */ }
  const luu = () => { try { localStorage.setItem('quanhtai.yt', JSON.stringify(yt)); } catch { /* bỏ qua */ } };
  const gon = b => ({ id: b.id, ten: b.ten, kenh: b.kenh || '', dai: b.dai || '' }), coThich = id => yt.thich.some(b => b.id === id);
  function thich(b) { const i = yt.thich.findIndex(x => x.id === b.id); i < 0 ? yt.thich.unshift(gon(b)) : yt.thich.splice(i, 1); luu(); ve(); for (const n of document.querySelectorAll('#thDs .yeu')) if (n.parentElement.dataset.id === b.id) n.setAttribute('aria-pressed', i < 0); if (i >= 0) qt.bao(T`Đã bỏ ${b.ten} khỏi Yêu thích.`, T('Hoàn tác'), () => { yt.thich.splice(i, 0, gon(b)); luu(); ve(); }); }
  function nhoQua(t) { if (yt.qua[0]?.id === t.id) return; const cu = yt.qua.find(b => b.id === t.id); yt.qua = [{ id: t.id, ten: t.ten, kenh: t.caSi || cu?.kenh || '', dai: t.dai ? qt.gio(t.dai) : cu?.dai || '' }, ...yt.qua.filter(b => b.id !== t.id)].slice(0, 50); luu(); if (muc === 'qua') ve(); }
  // Đang nghe từ Yêu thích thì bài sau, bài trước cũng lấy trong đó
  const ke = (goc, d) => { const n = yt.thich.length, i = yt.thich.findIndex(b => b.id === goc); return n ? yt.thich[((i < 0 ? -1 : i) + d + n) % n] : null; };

  async function tim() {
    const chu = $('ytTim').value.trim(); if (!chu) return $('ytTim').focus();
    o.cham?.(); $('ytTim').blur();
    if (laSpotify(chu)) { if (!o.coTim()) return qt.bao(T('Chưa nối được với máy tính.')); $('ytTim').value = ''; return o.spotify(chu); }
    const l = docLinkYT(chu);
    if (l) return l.id || l.ds ? o.phat({ id: l.id, ds: l.ds, ten: '' }) : qt.bao(T('Link này không phải link một bài YouTube.'));
    if (!o.coTim()) return qt.bao(T('Chưa nối được với máy tính.'));
    const n = ++lan; ds = null; muc = 'kq'; chuTim = T('Đang tìm.'); ve();
    const kq = await o.tim(chu); if (n !== lan) return;
    ds = kq; chuTim = !ds ? o.hong : ds.length ? '' : T('Không tìm thấy bài nào. Thử gõ khác đi.'); ve(); $('ytDs').scrollTop = 0;
  }
  function veDs(ep) {
    const hien = muc === 'kq' ? o.coTim() && ds || [] : o.hien() ? yt[muc] : [], dang = o.dang(), khoa = JSON.stringify([hien, yt.thich.map(b => b.id)]), k2 = `${dang?.id} ${dang?.chay}`;
    if (khoa !== nguon || ep) {
      nguon = khoa; dangCu = null;
      $('ytDs').replaceChildren(...hien.map(b => dong(b, () => o.dang()?.id === b.id ? o.doi() : o.phat(b, muc === 'thich'))));
    }
    if (dangCu === k2) return; dangCu = k2;
    for (const li of $('ytDs').children) { const co = !!dang && li.dataset.id === dang.id; li.classList.toggle('dang', co); co ? li.firstChild.setAttribute('aria-current', 'true') : li.firstChild.removeAttribute('aria-current'); }
  }
  // Một dòng trong danh sách bài YouTube, bam: bấm vào bài thì làm gì
  function dong(b, bam) {
    const li = document.createElement('li'), nut = document.createElement('button'), tim = document.createElement('button'), them = document.createElement('button'), anh = new Image(), ten = document.createElement('b'), kenh = document.createElement('small'), dai = document.createElement('time');
    anh.src = `https://i.ytimg.com/vi/${b.id}/mqdefault.jpg`; anh.alt = ''; anh.loading = 'lazy'; anh.decoding = 'async'; anh.referrerPolicy = 'no-referrer';
    ten.textContent = b.ten; ten.title = b.ten; kenh.textContent = b.kenh; dai.textContent = b.dai; li.dataset.id = b.id;
    nut.className = 'mo'; nut.append(anh, ten, kenh, dai); nut.onclick = bam;
    tim.className = 'nhieu yeu'; tim.setAttribute('aria-pressed', coThich(b.id)); tim.title = T('Yêu thích'); tim.setAttribute('aria-label', T`Yêu thích ${b.ten}`); tim.innerHTML = '<svg aria-hidden="true"><use href="#i-yeu"/></svg>'; tim.onclick = () => thich(b);
    them.className = 'nhieu'; them.title = T('Thêm vào danh sách phát'); them.setAttribute('aria-label', T`Thêm ${b.ten} vào danh sách phát`); them.setAttribute('aria-haspopup', 'menu'); them.innerHTML = '<svg aria-hidden="true"><use href="#i-them"/></svg>'; them.onclick = () => qt.danhSach().themYt(b, them);
    li.append(nut, tim, them); return li;
  }
  function ve() {
    const co = o.coTim(), hien = o.hien();
    $('ytTimKhung').hidden = !co; $('ytMuc').hidden = !hien || !yt.thich.length && !yt.qua.length && !ds; $('ytMuc').querySelector(`[value=${muc}]`).checked = true;
    const trong = !hien ? '' : muc === 'thich' && !yt.thich.length ? T('Bấm hình trái tim cạnh một bài để cất vào đây.') : muc === 'qua' && !yt.qua.length ? T('Các bài đã nghe sẽ hiện ở đây.') : '';
    const chu = o.chu() || muc === 'kq' && chuTim || trong || (co && !ds && muc === 'kq' ? o.moi : '');
    if ($('ytTT').textContent !== chu) $('ytTT').textContent = chu;
    veDs();
  }
  $('ytMuc').innerHTML = [['kq', T('Tìm thấy')], ['thich', T('Yêu thích')], ['qua', T('Đã nghe')]].map(([v, c]) => `<label><input type="radio" name="ytMuc" value="${v}"><span>${c}</span></label>`).join('');
  $('ytMuc').onchange = e => { muc = e.target.value; ve(); };
  $('ytTimNut').onclick = tim; $('ytTim').onkeydown = e => { if (e.key === 'Enter') tim(); };
  return { ve, veDs, nhoQua, ke, dong, thich, coThich, xoaQua() { yt.qua = []; luu(); ve(); }, kho: () => yt, thoiTim() { lan++; ds = null; chuTim = ''; } };
}

// ================= Phần trên máy tính, trong ứng dụng =================
function ytMayTinh(qt) {
  const { $, app, cd } = qt;
  let dai = null, day = null, san = false, nghe = false, henLai, henTra, daAp = null, an = false, bai = null, nhuong = false, daNho = '', loiCu = '';   // nhuong: người ngồi ở máy tính vừa tự mở nhạc, điện thoại thôi nghe
  const bang = bangYt(qt, {
    spotify: link => qt.danhSach().themSpotify({ link }),
    tim: chu => app.timYt(chu.slice(0, 120)), coTim: () => true, hien: () => true, chu: () => '', moi: '', hong: T('Không mở được YouTube. Kiểm tra mạng của máy này.'),
    dang: () => qt.dang?.yt ? { id: qt.dang.yt, chay: !!qt.webTin?.chay } : qt.webTin?.id ? qt.webTin : null, doi: () => qt.doiPhat(),
    phat(b, trongThich) { if (b.ds) { if (qt.khach()) return qt.bao(T('Đang nghe chung thì xin từng bài thôi, chưa xin cả danh sách được.')); layLai(); qt.dungNhac(); qt.moMay(); return app.phatYt({ id: b.id, ds: b.ds }); } qt.phatBai(baiTam(b, trongThich)); },
  });
  // Bài bấm từ chỗ tìm. Nằm trong Yêu thích thì hết bài sang bài kế trong đó, còn lại thì phát xong để YouTube tự chọn bài tiếp.
  const baiTam = (b, trongThich) => ({ id: `tam-${b.id}`, yt: b.id, ten: b.ten || T('Bài trên YouTube'), caSi: b.kenh || '', dai: 0, tam: trongThich ? 'thich' : cd.lap === 'tiep' ? 'tiep' : 'kq' });
  function sang(d) { const b = bang.ke(qt.dang?.yt, d); if (b) qt.phatBai(baiTam(b, true)); }
  // Máy tính tự mở nhạc trong lúc điện thoại đang nghe: trả loa về máy tính ngay
  function layLai() { nhuong = true; clearTimeout(henTra); if (nghe) { app.lamWeb('dung'); nghe = false; qt.may.datVolume(cd.volume); qt.apTieng(); qt.may.datLoa(true); bao(); ve(); } guiBai(); }
  const cho = new Map();                                    // các điện thoại đang bắt tay

  async function moDai() {
    clearTimeout(henLai); if (!cd.ytBat || dai) return;
    const d = dai = new TongDai(maYouTube(cd.ytMa), nhanLoi, cd.ytThe);
    try { await Promise.all([d.mo(), MAY_NOI.lay()]); if (d !== dai) return d.dong(); san = true; }
    catch { d.dong(); if (d === dai) { dai = null; henLai = setTimeout(moDai, 8000); } }
    ve();
  }
  function bat(co) {
    cd.ytBat = co; if (co && !cd.ytMa) doiMa();
    qt.luu(); bao(); if (co) app.docUngDung().then(u => u && !u.moCung && qt.bao(T('Muốn điện thoại lúc nào cũng nghe được thì để Quanh tai chạy sẵn khi bật máy.'), T('Mở cùng Windows'), () => app.datUngDung({ moCung: true }).then(() => qt.bao(T('Từ lần bật máy sau, Quanh tai chạy sẵn cạnh đồng hồ.'))), 12000)).catch(() => {});
    if (co) moDai(); else { ngat(); dai?.dong(); dai = null; san = false; clearTimeout(henLai); }
    ve();
  }
  function doiMa() { cd.ytMa = MA.moi(); cd.ytThe = crypto.randomUUID(); }
  const bao = () => app.baoDienThoai({ bat: cd.ytBat, nghe });   // main.js: đang chờ điện thoại thì đóng cửa sổ chỉ là cất đi, đang nghe thì máy không ngủ

  const hang = [];                                          // các tin tới trong lúc bắt tay, để nối tiếp đúng thứ tự
  async function nhanLoi(m) { hang.push(m); if (hang.length > 1) return; while (hang.length) { await xuLy(hang[0]).catch(e => console.warn('Nối điện thoại:', e)); hang.shift(); } }
  async function xuLy(m) {
    if (m.type === 'OFFER') {
      await Promise.all([qt.moMay(), MAY_NOI.lay()]); qt.choNghi();
      if (!qt.may?.layLuong || !dai) return;
      const d = new DayNoi(dai, m.src, {
        mo() { cho.delete(m.src); if (day) { thoiHinh(); day.gui({ k: 'thay' }); const cu = day; cu.khi.mat = () => {}; setTimeout(() => cu.mat(), 300); tra(); } day = d; an = false; if (d.hinh) d.gui({ k: 'may', man: 2 }); guiBai(); ve(); },
        coHinh: true, tin: t => { if (d === day) lamTheo(t); }, khuc() {},
        mat() { cho.delete(m.src); if (d === day) { thoiHinh(); day = null; qt.moSan.xin(null); tra(); ve(); } },
      }, false, qt.may.layLuong());
      cho.set(m.src, d);
    }
    await cho.get(m.src)?.nhan(m);
  }
  function ngat() { const d = day; if (d) { d.gui({ k: 'dong' }); setTimeout(() => d.mat(), 200); } }

  // Điện thoại đang nghe: loa máy tính im, cài đặt 8D theo điện thoại. Hết nghe thì trả lại như cũ.
  function nhan() {
    clearTimeout(henTra); nhuong = false; if (nghe) return;
    nghe = true; qt.may.datLoa(false); qt.may.datVolume(.85); if (daAp) qt.apTieng(daAp); bao(); ve();
  }
  function tra() {
    if (!nghe) return;
    app.lamWeb('dung'); clearTimeout(henTra);
    henTra = setTimeout(() => { nghe = false; qt.may.datVolume(cd.volume); qt.apTieng(); qt.may.datLoa(true); bao(); ve(); }, 700);   // đợi nhạc dừng hẳn rồi mới mở loa
  }
  const so = (v, a, b, md) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : md, trong = (o, k, md) => typeof k === 'string' && Object.hasOwn(o, k) ? k : md;
  // Đường bay vẽ trên điện thoại: để riêng, không hiện trong danh sách kiểu bay của máy tính
  const duongDT = d => { if (!duongHopLe(d)) return false; Object.defineProperty(KIEU_BAY, 'veDT', { value: taoDuongVe(`dt${Math.random()}`, '', d.x, d.z), configurable: true }); return true; };
  const soatCd = c => ({
    kieu: duongDT(c.duong) ? 'veDT' : trong(KIEU_BAY, c.kieu, 'tron'), lop: trong(LOP, c.lop, 'cung'), phong: trong(PHONG, c.phong, 'sankhau'), giay: so(c.giay, 3, 24, 10), toc: so(c.toc, .5, 2, 1), chieu: c.chieu === -1 ? -1 : 1,
    rong: so(c.rong, 0, 120, 60), vang: so(c.vang, 0, 100, 30), bass: so(c.bass, -6, 9, 0), bat: c.bat !== false, dung: !!c.dung,
    eq: Array.isArray(c.eq) && c.eq.length === 5 ? c.eq.map(v => so(v, -12, 12, 0)) : [0, 0, 0, 0, 0], tai: trong(KIEU_TAI, c.tai, 'vua'), giong: so(c.giong, 0, 1, 1), tong: Math.round(so(c.tong, -7, 7, 0)), tay: Array.isArray(c.tay) ? [so(c.tay[0], -1, 1, 0), so(c.tay[1], -1, 1, -1)] : null,
  });

  let dungSp = 0;                                          // điện thoại đã bấm dừng lượt lấy danh sách Spotify nào
  // ---- Chiếu trang YouTube sang điện thoại ----
  let hinh = null, muonHinh = null;                         // muonHinh: cỡ màn hình điện thoại, null là đang không xem
  function thoiHinh(giu) { if (!giu) { if (muonHinh) app.man({ viec: 'dong' }); muonHinh = null; } hinh?.stop(); hinh = null; day?.hinh?.replaceTrack(null).catch(() => {}); }
  // Hình gửi đi nét gấp mấy lần cỡ trang: theo màn hình điện thoại, máy yếu thì bớt. Xin to hơn cửa sổ thì Chromium tự vẽ trang dày điểm ảnh hơn, không phải phóng to hình mờ.
  const net = () => Math.min(muonHinh?.net || 2, [2, 1.5, 1][qt.mucNhe()]);
  window.chieuMan = async () => {
    if (!muonHinh || !day?.hinh || hinh?.readyState === 'live') return;
    await window.layTab();                                  // lấy tiếng xong đã: phần đó thu hình 1 hình mỗi giây, thu cùng lúc thì hình ở đây cũng bị thưa theo
    const muc = qt.mucNhe(), toi = v => ({ max: Math.round(muonHinh ? muonHinh[v] * net() : 720) }), l = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { max: [30, 24, 15][muc] }, width: toi('w'), height: toi('h') }, audio: false }), tr = l.getVideoTracks()[0];
    if (!muonHinh || !day?.hinh || hinh?.readyState === 'live') return tr.stop();
    hinh = tr; const s = day.hinh; await s.replaceTrack(tr);
    const p = s.getParameters(); if (p.encodings?.[0]) { Object.assign(p.encodings[0], { maxBitrate: [6e6, 3e6, 1.2e6][muc], maxFramerate: [30, 24, 15][muc] }); p.degradationPreference = 'maintain-resolution'; s.setParameters(p).catch(() => {}); }
  };
  app.khiMan(t => { if (!day || !muonHinh) return; day.gui({ k: 'man', ...t }); if (t.het) { muonHinh = null; thoiHinh(true); } });
  async function manTheo(t) {
    if (t.co === false) return thoiHinh();
    if (t.viec === 'lui' || t.viec === 'dn') return app.man({ viec: t.viec });      // dn: mở trang đăng nhập YouTube ra màn hình máy tính
    if (typeof t.go === 'string') return app.man({ viec: 'go', chu: t.go.slice(0, 200) });
    if (!Number.isFinite(t.w) || !Number.isFinite(t.h)) return;
    const co = { w: t.w, h: t.h, net: so(t.net, 1, 4, 2), muc: qt.mucNhe() };
    if (muonHinh) { muonHinh = co; app.man({ viec: 'co', ...co }); hinh?.stop(); hinh = null; return window.chieuMan(); }   // xoay máy: thu lại theo cỡ mới cho nét
    if (qt.khach()) return day.gui({ k: 'loi', chu: T('Máy tính đang nghe chung trong một phòng khác. Rời phòng đó rồi thử lại.') });
    if (!nghe) qt.dungNhac(); qt.boTheo(); app.thoiTheo(); muonHinh = co; await qt.moMay(); nhan(); app.man({ viec: 'mo', ...co });
  }

  async function lamTheo(t) {
    if (t.k === 'ch') { if (muonHinh && Number.isFinite(t.x) && Number.isFinite(t.y)) app.man({ viec: 'cham', t: t.t, x: t.x, y: t.y }); return; }
    if (t.k === 'man') return manTheo(t);
    if (t.k === 'sp') { const d = day, n = t.n, gui = x => { if (d === day) d.gui({ k: 'sp', n, ...x }); }; dungSp = t.dung ? n : dungSp; if (t.dung) return; return timSpotify(app, { link: String(t.link || '').slice(0, 300) }, { dung: () => d !== day || dungSp === n, hong: () => gui({ hong: 1 }), dau: (ten, tong) => gui({ ten, tong }), xem: i => gui({ xem: i }), bai: (b, i) => gui({ bai: b, i }), nhe: () => qt.mucNhe() > 1, xong: (duoc, tong) => gui({ xong: 1, duoc, tong }) }); }
    if (t.k === 'tim') { const n = t.n, ds = await app.timYt(String(t.chu || '').slice(0, 120)); day?.gui({ k: 'kq', n, ds }); }
    else if (t.k === 'giong') { const n = t.n, ds = /^[\w-]{11}$/.test(t.id) ? await app.giongYt(t.id) : null; day?.gui({ k: 'kq-giong', n, ds }); }
    else if (t.k === 'san') qt.moSan.xin(/^[\w-]{11}$/.test(t.id) ? { id: t.id, ten: String(t.ten || '').slice(0, 200), caSi: String(t.caSi || '').slice(0, 200) } : null);
    else if (t.k === 'cd') { daAp = soatCd(t.cd || {}); if (nghe) qt.apTieng(daAp); }
    else if (t.k === 'an') { an = !!t.co; if (muonHinh) an ? thoiHinh(true) : app.man({ viec: 'mo', ...muonHinh }); }   // điện thoại khóa màn hình thì thôi gửi hình, tiếng vẫn gửi
    else if (t.k === 'di') day?.mat();
    else if (t.k === 'phat') {
      if (qt.khach()) return day.gui({ k: 'loi', chu: T('Máy tính đang nghe chung trong một phòng khác. Rời phòng đó rồi thử lại.') });
      qt.moSan.xin(null); qt.dungNhac(); qt.boTheo(); await qt.moMay(); nhan();
      const theo = t.theo && { ten: String(t.theo.ten || '').slice(0, 200), caSi: String(t.theo.caSi || '').slice(0, 200) };
      app.phatYt({ id: String(t.id || ''), ds: String(t.ds || ''), theo });
    } else if (t.k === 'lam' && ['chay', 'dung', 'nexttrack', 'previoustrack'].includes(t.viec)) {
      if (!qt.tab || nhuong) return guiBai();
      if (t.viec !== 'dung') nhan();
      app.lamWeb(t.viec);
    } else if (t.k === 'tua' && qt.tab && Number.isFinite(t.s)) app.tuaWeb(t.s);
  }
  const guiBai = () => day?.gui({ k: 'bai', co: !!qt.tab && !nhuong, ...bai });
  setInterval(() => { if (day && nghe && !an && qt.tab && bai?.chay) { const t = qt.may.tin, g = v => Math.round(v * 1000) / 1000; day.gui({ k: 'vt', g: t.g.map(g), n: t.n.map(g), m: t.m.map(v => +v.toPrecision(3)) }); } }, 40);

  let vuongCu = '';
  function ve() {
    bang.ve(); $('ytMay').hidden = false; $('ytMa').hidden = !cd.ytBat || !san; $('ytDoi').hidden = !cd.ytBat; if (cd.ytMa) $('ytMaChu').textContent = cd.ytMa;
    $('ytMayTT').textContent = !cd.ytBat ? '' : !san ? T('đang chờ mạng') : !day ? cd.ytMa : nghe && qt.tab ? T('đang nghe') : T('đã nối');
    $('ytBat').textContent = cd.ytBat ? T('Tắt phần này') : T('Cho điện thoại nghe'); $('ytBat').className = cd.ytBat ? 'phu' : 'chinh';
    const chu = !cd.ytBat ? T('Khóa máy vẫn nghe, không quảng cáo.')
      : !san ? T('Đang chờ mạng.')
        : !day ? T('Quét mã này bằng máy ảnh điện thoại.')
          : nghe && qt.tab ? T('Điện thoại đang nghe. Loa máy tính tạm im.') : T('Điện thoại đã nối. Chọn bài trên điện thoại để nghe.');
    if ($('ytMayChu').textContent !== chu) $('ytMayChu').textContent = chu;
    const vuong = cd.ytBat && san && !day && $('ytMay').open ? `${TRANG_WEB}#yt=${cd.ytMa}` : ''; $('ytVuong').hidden = !vuong; if (vuong && vuong !== vuongCu) $('ytVuong').innerHTML = hinhMaVuong(vuongCu = vuong);
    nutChe('yt').classList.toggle('dang-mo', !!day);
  }
  // ---- Nghe theo chủ phòng ----
  // Bài Spotify, SoundCloud thì tìm bản khớp trên YouTube, vì khung phát của hai bên đó không chạy trong ứng dụng.
  let tp = null, baiWeb = {};
  const phong = {
    async mo(m, luc) {
      const n = tp = { khoa: m.loai + m.id, id: '', hong: false }; layLai(); await qt.moMay(); let b = m;
      if (m.loai === 'sp') { b = null; await timSpotify(app, { link: m.link }, { dau() {}, bai: y => { b = { id: y.id, ten: y.ten, caSi: y.kenh }; }, xong() {}, dung: () => tp !== n }); }
      else if (m.loai === 'sc') { const y = chonBan(await app.timYt(`${m.ten} ${m.caSi}`.slice(0, 120)) || [], { ten: m.ten, caSi: m.caSi, dai: 0 }); b = y && { id: y.id, ten: y.ten, caSi: y.kenh }; }
      if (tp !== n) return; if (!b) { n.hong = true; return qt.bao(T`Không tìm thấy bản YouTube của ${m.ten || T('bài này')} nên máy bạn chưa nghe được.`); }
      n.id = b.id; app.phatYt({ id: b.id, theo: { ten: b.ten || '', caSi: b.caSi || '' } });
    },
    xem() { if (!tp) return null; const t = qt.webTin, co = !!t && t.id === tp.id; return { khoa: tp.khoa, hong: tp.hong, dangMo: !tp.hong && !(co && t.luc > 0), chay: co && t.chay, luc: co ? qt.lucBai() : 0, dai: co ? t.dai : 0, nguong: 1 }; },
    lam: v => app.lamWeb(v), tua: s => app.tuaWeb(s), dong() { if (tp) { tp = null; qt.ngungTab(); } }, giu() { const co = !!tp?.id; tp = null; return co; },      // vừa thành chủ phòng: cửa sổ web cứ phát tiếp, từ giờ là bài của mình
  };
  $('spMo').onclick = () => { if (!qt.khach()) return app.moSpotify(); qt.bao(T('Bạn đang nghe chung. Rời phòng rồi mới mở nhạc của mình được.')); };
  app.khiSpotify(t => qt.danhSach().themSpotify(t));
  $('ytMo').onclick = () => { if (!qt.khach()) return qt.dh.coWeb ? app.hienWeb() : app.phatYt({ hien: true }); qt.bao(T('Bạn đang nghe chung. Rời phòng rồi mới mở nhạc của mình được.')); };
  $('ytBat').onclick = () => bat(!cd.ytBat); $('ytMay').addEventListener('toggle', () => ve());
  $('ytDoi').onclick = () => { bat(false); doiMa(); bat(true); qt.bao(T('Đã đổi mã. Điện thoại cũ phải nhập mã mới.')); };
  for (const k of ['ytXa', 'ytThu', 'ytQuen', 'thang']) $(k).remove(); document.querySelector('.chinh-am').dataset.cho = 'nhac';   // cửa sổ thấp, nhường chỗ cho phần mã

  return {
    guiLoi(t) { const c = `${t.id}|${t.n}|${t.le}|${t.ck}|${t.l.length}`; if (!day || !nghe) { loiCu = ''; return; } if (c !== loiCu) { loiCu = c; day.gui({ k: 'loi-bai', ...t }); } },      // điện thoại đang nghe thì xem được cùng lời với máy tính
    bang, phong, ngoai() {
      const t = qt.webTin; if (t && !t.id && t.ten && t.caSi) {      // đang nghe Spotify hay trang khác trong cửa sổ web: bạn bè trong phòng nghe bản YouTube của đúng bài đó
        const khoa = `${t.ten}|${t.caSi}`; if (baiWeb.khoa !== khoa) { const n = baiWeb = { khoa, b: null }; app.timYt(`${t.ten} ${t.caSi}`.slice(0, 120)).then(ds => { n.b = chonBan(ds || [], { ten: t.ten, caSi: t.caSi, dai: t.dai || 0 }); }).catch(() => {}); }
        return baiWeb.b ? { loai: 'yt', id: baiWeb.b.id, ten: t.ten, caSi: t.caSi, chay: t.chay, luc: qt.lucBai(), dai: t.dai } : null;
      }
      return /^[\w-]{11}$/.test(t?.id || '') ? { loai: 'yt', id: t.id, ten: t.ten, caSi: t.caSi, anh: qt.dang?.yt === t.id ? biaSp(qt.dang.anh) : '', chay: t.chay && t.luc > 0, luc: qt.lucBai(), dai: t.dai } : null;
    },
    // Mục Nghe trên điện thoại trong bảng Nghe từ: bật phần này lên rồi hiện mã
    choDt() { qt.veChe('yt'); qt.truot.moCot(); $('ytMay').open = true; cd.ytBat ? ve() : bat(true); $('ytMay').scrollIntoView({ block: 'start' }); },
    timSp: (nguon, khi) => timSpotify(app, nguon, khi), giongDuoc: () => 'may', giong: id => app.giongYt(id), timTen: chu => app.timYt(chu), timBai: chu => app.timYt(chu.slice(0, 120)), vao: ve, san: () => true, sang, layLai, veDs: () => bang.veDs(),
    // Cửa sổ web báo đang phát gì
    nhat(t) {
      const doi = !bai !== !t || bai && ['id', 'chay', 'ten'].some(k => bai[k] !== t[k]); bai = t; guiBai();
      if (!nghe && t?.chay && t.id && t.ten && t.dai && daNho !== t.id) { daNho = t.id; bang.nhoQua(t); }
      if (doi) ve();
    },
    dut() { bai = null; guiBai(); tra(); ve(); },           // cửa sổ web đã đóng
    mo() { if (cd.ytBat && !cd.ytMa) doiMa(); bao(); if (cd.ytBat) moDai(); },
  };
}

// ================= Phần trên điện thoại, trong trang web =================
function ytDienThoai(qt) {
  const { $, cd } = qt, duoc = window.top === window && !!window.RTCPeerConnection;
  const loa = new Audio(); loa.autoplay = true; loa.setAttribute('playsinline', '');
  const IM = URL.createObjectURL(sangWav([new Float32Array(4800)], 48000));
  let noi = null, xa = null, lanTim = 0, choTim = null, chuTT = '', henNoi, henCho, cdCu = '';
  const hoiTim = chu => new Promise(ok => { choTim?.ok(undefined); choTim = { n: ++lanTim, ok }; noi.day.gui({ k: 'tim', chu, n: lanTim }); });
  // Dãy bài cùng kiểu, nhờ máy tính đọc. Máy tính bản trước 2.15 không trả lời thì thôi chờ.
  let choGiong = null; const hoiGiong = id => new Promise(ok => { const c = choGiong = { n: ++lanTim, ok }; noi.day.gui({ k: 'giong', id, n: c.n }); setTimeout(ok, 12000, null); });
  const bang = bangYt(qt, {
    spotify: link => qt.danhSach().themSpotify({ link }), tim: hoiTim, coTim: () => !!noi?.mo, hien: () => !!cd.ytNoi || !!noi?.mo, chu: () => chuTT, cham: moLoa,
    moi: T('Đã nối với máy tính.'), hong: T('Máy tính không mở được YouTube. Kiểm tra mạng của máy tính.'),
    dang: () => xa && !xa.dangMo ? xa : null, doi: () => lam(xa.chay ? 'dung' : 'chay'), phat: (b, trongThich) => phat(b, trongThich),
  });
  const ke = d => xa?.tuThich ? bang.ke(xa.goc, d) : null;
  // Nghe thẳng, không qua máy tính. mayVang: vừa tìm mà không thấy máy tính, lần sau mở thẳng luôn cho nhanh.
  let mayVang = false, dangDo = null;   // dangDo: bài đang nghe dở lúc bấm nối máy tính, nối xong thì máy tính phát tiếp
  const thang = ngheThang(qt, { bang, doi: () => ve(), sangMay: {
    dung: () => thoi(), co: () => !!noi?.mo && !!noi.man, dangTim: () => !!noi && !noi.mo,
    // Đã ghép máy tính mà chưa nối thì nối, chờ tối đa 8 giây
    async doi() { if (cd.ytNoi && duoc && !noi) { moLoa(); ket(cd.ytNoi); } const p = noi; for (let i = 0; i < 40 && p && noi === p && !(p.mo && p.man); i++) await new Promise(f => setTimeout(f, 200)); return !!noi?.mo && !!noi.man; }, ghep: () => !!cd.ytNoi && !noi?.mo,
    tim: chu => noi?.mo ? Promise.race([hoiTim(chu), new Promise(ok => setTimeout(ok, 15000, null))]) : null,
    // Điện thoại sắp khóa: máy tính mở tiếp đúng bài, đúng giây đó
    tiep(b, luc) { if (!noi?.mo) return false; if (b.phong && tp) tp.may = true; phat({ id: b.id, ten: b.ten, kenh: b.caSi }, false, b.cuaDs, { phong: b.phong, luc }); return true; },
    xem(b, luc) { dangDo = b ? { b, luc, moc: Date.now() } : null; qt.veChe('yt'); ($('ytVao').hidden ? $('ytThu') : $('ytVao')).scrollIntoView({ block: 'center' }); if (!$('ytVao').hidden) $('ytNhap').focus(); } } });
  const quaMay = () => !!noi?.mo || !!cd.ytNoi && (!mayVang || !thang.duoc), dangO = () => document.body.dataset.che === 'yt';

  // Link Spotify: máy tính đọc danh sách và tìm bài hộ, gửi sang từng bài
  let spCho = null, spLan = 0;
  const nhoMaySp = (nguon, khi) => new Promise(ok => {
    if (!noi?.mo || !noi.man) { qt.bao(noi?.mo ? T('Ứng dụng trên máy tính là bản cũ. Trên máy tính, bấm Cập nhật để lên bản 2.7 rồi thử lại.') : T('Chưa nối được với máy tính.')); return ok(); }
    const n = Date.now() + ++spLan, p = noi, hen = setInterval(() => { if (noi !== p) xong(() => khi.hong()); else if (khi.dung()) { p.day.gui({ k: 'sp', n, dung: 1 }); xong(() => khi.xong(0, 0)); } }, 400), xong = f => { clearInterval(hen); spCho = null; f(); ok(); };
    spCho = t => { if (t.n !== n) return; if (t.hong) xong(() => khi.hong()); else if (t.tong && !t.xong) khi.dau(String(t.ten || 'Spotify'), t.tong); else if (t.xem) khi.xem(t.xem); else if (t.bai && /^[\w-]{11}$/.test(t.bai.id)) khi.bai({ ...t.bai, anh: biaSp(t.bai.anh) }, t.i | 0); else if (t.xong) xong(() => khi.xong(t.duoc, t.tong)); };
    p.day.gui({ k: 'sp', n, link: nguon.link });
  });
  // ---- Trang YouTube hiện ngay trên điện thoại ----
  const man = $('manYt'), hinh = $('manHinh'); let vuaDn = false, mo = false, muonMo = false, cu = null, xin = 0;
  const co = () => { const r = hinh.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), net: Math.round((devicePixelRatio || 1) * 100) / 100 }; };
  function moMan() {
    muonMo = false; if (mo || !noi?.mo) return;
    if (!noi.man) return qt.bao(T('Ứng dụng trên máy tính là bản cũ. Trên máy tính, bấm Cập nhật để lên bản 2.7 rồi thử lại.'));
    if (qt.khach()) return thang.mo('yt');
    vuaDn = false; thang.dong(); moLoa(); qt.dungMayNay(); qt.boTheo(); if (xa) xa.tuThich = xa.cuaDs = false;
    mo = true; man.hidden = false; document.body.classList.add('co-man'); $('manTT').textContent = T('Đang mở YouTube.'); $('manTT').hidden = false; $('manGo').hidden = true; choHinh(); cu = co(); noi.day.gui({ k: 'man', co: true, ...cu }); guiCd(); $('manDong').focus({ preventScroll: true });
  }
  function dongMan(bao = true) { if (!mo) return; mo = false; if (qt.pip?.dang(hinh)) qt.pip.thoi(); man.hidden = true; document.body.classList.remove('co-man'); $('manChu').blur(); if (bao) noi?.day?.gui({ k: 'man', co: false }); hinh.srcObject = null; if (noi) noi.hinh && (hinh.srcObject = new MediaStream([noi.hinh])); ve(); }
  // Có hình đầu tiên thì bỏ dòng chờ. Mở lại mà cỡ hình vẫn như cũ thì không có sự kiện resize, nên phải đợi đúng khung hình.
  const coHinh = () => { if (mo && hinh.videoWidth > 2) $('manTT').hidden = true; }, choHinh = () => hinh.requestVideoFrameCallback?.(() => { coHinh(); if (mo && !$('manTT').hidden) choHinh(); });
  hinh.onresize = hinh.ontimeupdate = coHinh;
  // Cú chạm: gửi vị trí tính theo phần của khung hình, mỗi khung hình của máy nhiều nhất một lần
  let ngon = null, cho = null;
  const guiCham = (t, e) => { const r = hinh.getBoundingClientRect(), v = x => Math.min(1, Math.max(0, +x.toFixed(4))); noi?.day?.gui({ k: 'ch', t, x: v((e.clientX - r.left) / r.width), y: v((e.clientY - r.top) / r.height) }); };
  hinh.onpointerdown = e => { if (ngon !== null || !e.isPrimary) return; ngon = e.pointerId; hinh.setPointerCapture?.(ngon); moLoa(); hinh.play().catch(() => {}); guiCham('d', e); };
  hinh.onpointermove = e => { if (e.pointerId !== ngon) return; cho = e; if (!xin) xin = requestAnimationFrame(() => { xin = 0; if (cho && ngon !== null) guiCham('m', cho); cho = null; }); };
  const nhac = t => e => { if (e.pointerId !== ngon) return; if (cho) guiCham('m', cho); cho = null; ngon = null; guiCham(t, e); };
  hinh.onpointerup = nhac('u'); hinh.onpointercancel = nhac('h'); hinh.oncontextmenu = e => e.preventDefault();
  $('manDong').onclick = () => { dongMan(); qt.dh.datLui({ ten: 'YouTube', con: () => !mo && !!noi?.mo && !thang.dangMo(), lam: moMan }); }; $('manLui').onclick = () => noi?.day?.gui({ k: 'man', viec: 'lui' });
  $('manGoNut').onclick = () => { const g = $('manGo'); g.hidden = !g.hidden; if (!g.hidden) $('manChu').focus(); };
  $('manGo').onsubmit = e => { e.preventDefault(); const c = $('manChu').value.trim(); if (!c) return; noi?.day?.gui({ k: 'man', go: c }); $('manChu').blur(); $('manGo').hidden = true; };
  // Bàn phím hiện lên cũng làm trang thấp đi, chỉ xoay máy mới tính là đổi cỡ
  addEventListener('resize', () => { if (!mo) return; const c = co(); if (cu && Math.abs(c.w - cu.w) > 40) { cu = c; noi?.day?.gui({ k: 'man', co: true, ...c }); } });
  function manTin(t) {
    if (!mo) return;
    if (t.het) { dongMan(false); if (vuaDn) { vuaDn = false; return qt.bao(T('Máy tính đã mở trang đăng nhập. Đăng nhập ở đó xong thì mở lại YouTube ở đây, đúng nick của bạn.'), '', null, 12000); } return qt.bao(T('Máy tính vừa mở trang nhạc nên phần xem ở đây đóng lại. Muốn xem tiếp thì bấm Mở YouTube.')); }
    if (t.go) { if (t.go.co) { $('manChu').value = t.go.chu || ''; $('manGo').hidden = false; $('manChu').focus(); } else if (document.activeElement !== $('manChu')) $('manGo').hidden = true; }
    if (t.ngoai) /google/.test(t.ngoai) ? qt.bao(T('Đăng nhập nick YouTube thì gõ mật khẩu trên máy tính, một lần là xong.'), noi?.man > 1 ? T('Mở trên máy tính') : '', () => { vuaDn = true; noi?.day?.gui({ k: 'man', viec: 'dn' }); }, 12000) : qt.bao(T('Trang này nằm ngoài YouTube, phải mở trên máy tính.'));
  }

  // iPhone chỉ cho thẻ audio tự phát sau khi nó từng được phát trong một lần chạm
  function moLoa() { if (!loa.srcObject && !loa.src) loa.src = IM; loa.play().catch(() => {}); }

  async function ket(ma, tuBam) {
    if (!duoc || noi) return;
    clearTimeout(henNoi);
    const p = noi = { ma, mo: false }, chu = maYouTube(ma); chuTT = T('Đang tìm máy tính.'); ve();
    const hong = c => {
      if (noi !== p) return;
      dongMan(false); noi = null; clearTimeout(p.hen); p.dai?.dong(); if (p.day) { p.day.khi.mat = () => {}; p.day.mat(); } loa.srcObject = null;
      const cho = xa?.nho && { b: xa.nho, cuaDs: xa.cuaDs }; if (!p.mo) mayVang = true;
      if (xa) { xa.chay = false; xa.dangMo = false; qt.veThanh(); }
      chuTT = c; ve(); if (thang.dangMo()) thang.ve();
      // Máy tính không trả lời mà người nghe đang đợi thì mở thẳng trên điện thoại
      if (!p.mo && cd.ytNoi && thang.duoc && !document.hidden && (cho || muonMo && dangO())) { muonMo = false; qt.bao(T('Không thấy máy tính nên mở YouTube ngay ở đây, không có 8D.')); if (tp) tp.may = false; cho ? thang.phat(cho.b, null, cho.cuaDs, false, { phong: !!tp }) : thang.mo('yt'); }
      if (cd.ytNoi && c !== THAY) henNoi = setTimeout(() => !document.hidden && cd.ytNoi && ket(cd.ytNoi), p.mo ? 1500 : 12000);
    };
    const KHONG = T`Chưa thấy máy tính mang mã ${ma}. Xem máy tính đã bật và đang mở ứng dụng Quanh tai chưa.`, THAY = p.thay = T('Điện thoại khác vừa nối vào máy tính này.');
    p.dai = new TongDai(`quanh-tai-yk-${MA.moi()}`, m => { if (m.type === 'EXPIRE' && !p.mo) return hong(KHONG); if (m.src === chu) p.day?.nhan(m); });
    p.hen = setTimeout(() => { if (!p.mo) hong(p.day?.daTraLoi ? KHONG_NOI : KHONG); }, 30000);
    try { await Promise.all([p.dai.mo(), MAY_NOI.lay()]); } catch { return hong(T('Không có mạng, hoặc mạng này chặn kết nối. Thử mạng khác nhé.')); }
    if (noi !== p) return p.dai.dong();
    p.day = new DayNoi(p.dai, chu, {
      mo() {
        p.mo = true; mayVang = false; clearTimeout(p.hen); setTimeout(() => p.dai.dong(), 2000); chuTT = ''; cdCu = '';
        if (cd.ytNoi !== ma) { cd.ytNoi = ma; qt.luu(); } guiCd(); if (document.hidden) p.day.gui({ k: 'an', co: true }); ve();
        const d = dangDo; dangDo = null;
        if (thang.quaMay() || d && Date.now() - d.moc < 600000 && !document.hidden && $('phat').title === T('Phát') && thang.nho(d.b, d.luc)) muonMo = false, qt.bao(T('Đã thấy máy tính. Bài đang nghe chuyển sang 8D, không quảng cáo.'));   // đang nghe thẳng thì sang máy tính ngay, đúng giây đang nghe
        else if (thang.toMan() && !document.hidden && !thang.xa()) qt.bao(T('Đã thấy máy tính. Bấm vào bài nào là nghe 8D, không quảng cáo.'), T('Mở trang YouTube'), moMan);
        if (muonMo) setTimeout(() => muonMo && dangO() && !document.hidden && !thang.toMan() && moMan(), 400);
        if (xa?.nho) { const n = xa.nho; xa.nho = null; phat(n, xa.tuThich, xa.cuaDs, { phong: xa.phong }); }
      },
      tieng(track, nhan) { try { nhan.jitterBufferTarget = 400; } catch { /* trình duyệt cũ */ } loa.srcObject = new MediaStream([track]); loa.play().catch(() => {}); },   // đệm 0,4 giây cho mạng chập chờn
      hinh(track) { p.hinh = track; hinh.srcObject = new MediaStream([track]); hinh.play().catch(() => {}); },
      tin(t) {
        if (t.k === 'bai') nhanBai(t);
        else if (t.k === 'may') { p.man = +t.man || 0; ve(); if (thang.dangMo()) thang.ve(); }
        else if (t.k === 'man') manTin(t);
        else if (t.k === 'sp') spCho?.(t);
        else if (t.k === 'vt') { if (xa) xa.tin = { ...qt.may?.tin, g: t.g, n: t.n, m: t.m }; }
        else if (t.k === 'kq' && t.n === choTim?.n) { choTim.ok(t.ds); choTim = null; }
        else if (t.k === 'kq-giong') { if (t.n === choGiong?.n) choGiong.ok(Array.isArray(t.ds) ? t.ds : null); }
        else if (t.k === 'loi-bai') qt.loi().nhan(t);
        else if (t.k === 'loi') { dongMan(false); xa = null; qt.bao(t.chu); qt.veThanh(); ve(); }
        else if (t.k === 'thay') hong(THAY);
        else if (t.k === 'dong') { cd.ytNoi = ''; qt.luu(); xa = null; hong(T('Máy tính đã tắt phần cho điện thoại nghe.')); qt.veThanh(); }
      },
      khuc() {}, mat() { hong(p.mo ? T('Mất kết nối với máy tính, đang nối lại.') : p.day.daTraLoi ? KHONG_NOI : KHONG); },
    }, true, 'nhan');
  }
  function quen() { dongMan(false); cd.ytNoi = ''; qt.luu(); clearTimeout(henNoi); thoi(); const p = noi; if (p) { noi = null; clearTimeout(p.hen); p.day?.gui({ k: 'di' }); p.dai?.dong(); setTimeout(() => { if (p.day) { p.day.khi.mat = () => {}; p.day.mat(); } }, 200); loa.srcObject = null; } bang.thoiTim(); chuTT = ''; ve(); }

  function nhanBai(t) {
    if (mo && t.co && t.chay && t.id && t.ten && (!xa || xa.goc !== t.id)) { clearTimeout(henCho); xa = { id: t.id, goc: t.id, tuThich: false, cuaDs: false, dsId: '', ten: t.ten, caSi: t.caSi, chay: false, dangMo: false, luc: 0, dai: 0, moc: performance.now(), tin: null }; }   // bài vừa bấm trong trang YouTube
    if (!xa) return;
    if (!t.co) { if (xa.dangMo) return; if (xa.chay) xa.chay = false; xa.mat = true; qt.veThanh(); return; }   // cửa sổ web trên máy tính đã bị đóng
    xa.mat = false;
    if (xa.dangMo) { if (!t.chay || !t.luc || (xa.id && t.id !== xa.id)) return; xa.dangMo = false; clearTimeout(henCho); if (xa.tuLuc) { const s = xa.tuLuc; xa.tuLuc = 0; if (Math.abs(s - t.luc) > 3) noi?.day?.gui({ k: 'tua', s }); } }
    if (xa.cho && t.id !== xa.cho) xa.cho = null;
    // hết bài, hoặc YouTube tự sang bài khác. het: máy tính bản 2.6 trở lên tự báo, bản cũ thì canh gần hết giờ.
    if ((xa.tuThich || xa.cuaDs) && (t.id && t.id !== xa.goc || t.het || t.het === undefined && t.chay && t.dai > 5 && t.luc > t.dai - 1.3)) { if (xa.het) return; xa.het = true; if (xa.phong) { xa.chay = false; return qt.veThanh(); } return xa.cuaDs ? qt.keTiep(true) : thichKe(); }
    if (t.chay) xa.het = false;
    const doi = xa.chay !== !!t.chay || xa.id !== t.id || xa.ten !== t.ten || !xa.dai !== !t.dai;
    Object.assign(xa, { id: t.id || xa.id, ten: t.ten, caSi: t.caSi, chay: !!t.chay, luc: t.luc || 0, dai: t.dai || 0, moc: performance.now() });
    if (t.chay && t.id && t.ten && t.dai && xa.daNho !== t.id) { xa.daNho = t.id; bang.nhoQua(t); if (xa.cuaDs) qt.nhoDai(t.id, t.dai); }
    if (doi) { qt.veThanh(); bang.veDs(); } else qt.veLuc();
  }
  // tuThich: đang nghe lần lượt trong Yêu thích. cuaDs: đang nghe theo danh sách phát, ung-dung.js lo bài kế.
  // o.phong: bài của chủ phòng nghe chung. o.luc: mở xong thì tua tới giây đó.
  function phat(b, tuThich = false, cuaDs = false, o = {}) {
    if (!b) return; if (qt.khach() && !o.phong) return b.id ? qt.chung().xinYt(b) : qt.bao(T('Đang nghe chung thì xin từng bài thôi, chưa xin cả danh sách được.'));
    thang.thoi(); muonMo = false; dongMan(false); moLoa(); qt.dh.datLui(null); qt.dungMayNay(); if (!cuaDs) qt.boTheo();   // đã chọn bài thì thôi tự mở trang YouTube
    xa = { id: b.id, goc: b.id, tuThich, cuaDs, dsId: b.ds, ten: b.ten || T('Đang mở bài'), caSi: b.kenh || 'YouTube', anh: biaSp(b.anh), chay: true, dangMo: true, luc: 0, dai: 0, moc: performance.now(), tin: null, phong: !!o.phong, tuLuc: o.luc > 3 ? o.luc : 0 };
    if (noi?.mo) { guiCd(); noi.day.gui({ k: 'phat', id: b.id, ds: b.ds || '', theo: tuThich || cuaDs || o.phong ? { ten: b.ten, caSi: b.kenh || '' } : undefined }); }
    else { xa.nho = b; if (cd.ytNoi) ket(cd.ytNoi); }
    clearTimeout(henCho);
    henCho = setTimeout(() => { if (!xa?.dangMo) return; xa.dangMo = xa.chay = false; qt.veThanh(); if (xa.cuaDs && noi?.mo && qt.hongYt()) return; qt.bao(T('Máy tính chưa mở được bài này. Thử bài khác, hoặc xem cửa sổ web trên máy tính.')); }, 25000);
    qt.veThanh(); qt.veDs(); bang.veDs();
  }
  // Hết Yêu thích thì phát tiếp bài cùng kiểu, hoặc quay lại bài đầu
  async function thichKe() { const x = xa; if (qt.tiep.bat() && qt.tiep.cuoiThich(x.goc) && qt.tiep.duoc({ yt: x.goc }) && await qt.tiep.tu({ id: x.goc, ten: x.ten, caSi: x.caSi }, () => xa === x)) return; if (xa === x) phat(ke(1), true); }
  function lam(viec) {
    if (!xa) return;
    moLoa();
    if (viec === 'previoustrack' && xa.tuThich) return xa.luc > 4 ? tua(0) : phat(ke(-1), true);
    if (viec === 'nexttrack' && xa.tuThich) return thichKe();
    if (!noi?.mo || xa.mat) { if (viec !== 'dung') phat({ id: xa.id, ds: xa.dsId, ten: xa.ten, kenh: xa.caSi }, xa.tuThich, xa.cuaDs, { phong: xa.phong, luc: xa.luc }); return; }
    noi.day.gui({ k: 'lam', viec });
    if (viec === 'nexttrack') { const x = xa; x.cho = x.id; clearTimeout(henCho); henCho = setTimeout(() => { if (x.cho) { x.cho = null; qt.veThanh(); } }, 15000); qt.veThanh(); }
    if (viec === 'chay' || viec === 'dung') { xa.chay = viec === 'chay'; xa.moc = performance.now(); qt.veThanh(); }
  }
  function thoi() { if (!xa) return; clearTimeout(henCho); noi?.day?.gui({ k: 'lam', viec: 'dung' }); xa = null; qt.boTheo(); qt.veThanh(); qt.veDs(); bang.veDs(); }
  function tua(s) { if (xa && noi?.mo) { xa.het = false; xa.luc = s; xa.moc = performance.now(); noi.day.gui({ k: 'tua', s }); } }

  // Chỉnh 8D ở điện thoại thì máy tính làm theo
  function guiCd() {
    if (!noi?.mo) return;
    const t = qt.may?.tay, { kieu, lop, phong, giay, chieu, rong, vang, bass, bat, eq, tai } = cd, v = cd.duongVe.find(d => d.id === kieu), c = { kieu, lop, phong, giay, toc: qt.tocNay(), chieu, rong, vang, bass, bat, eq: eqGop(cd), tai, ...qt.hat().muon(), duong: v && { x: v.x, z: v.z }, dung: qt.dungXoay, tay: t ? [+t.x.toFixed(3), +t.z.toFixed(3)] : null }, chu = JSON.stringify(c);
    if (chu !== cdCu) { cdCu = chu; noi.day.gui({ k: 'cd', cd: c }); }
  }
  setInterval(guiCd, 60);

  function ve() {
    const co = !!noi?.mo; qt.dh?.ve();
    $('ytXa').hidden = duoc && (!!cd.ytNoi || !!noi); $('ytNgoai').hidden = duoc; $('ytChua').hidden = !duoc || !!cd.ytNoi || !!noi; $('ytVao').hidden = !duoc || !!cd.ytNoi || !!noi;
    $('ytMo').hidden = !co;
    $('ytQuen').hidden = !cd.ytNoi && !noi; $('ytThu').hidden = !duoc || !cd.ytNoi || !!noi;
    nutChe('yt').classList.toggle('dang-mo', co); $('ytTua').textContent = co || cd.ytNoi || noi ? T('YouTube qua máy tính') : T('Nghe qua máy tính');
    bang.ve();
  }
  // ---- Nghe theo chủ phòng: đang nối máy tính thì bài YouTube đi qua máy tính, có 8D và khóa máy vẫn nghe. Còn lại thì mở bằng khung phát ở đây ----
  let tp = null;
  const phong = {
    mo(m, l) { tp = { khoa: m.loai + m.id, may: m.loai === 'yt' && !!noi?.mo }; tp.may ? phat({ id: m.id, ten: m.ten, kenh: m.caSi, anh: m.anh }, false, false, { phong: true, luc: l }) : thang.duoc && thang.theoPhong(m, l); },
    xem() { if (!tp) return null; const v = tp.may ? xa?.phong && { dangMo: xa.dangMo, chay: xa.chay, luc: luc(), dai: xa.dai, nguong: 2 } : thang.viPhong(); return v ? { khoa: tp.khoa, ...v } : null; },
    lam: v => tp?.may ? lam(v) : thang.lam(v), tua: s => tp?.may ? tua(s) : thang.tua(s), dong() { if (!tp) return; tp = null; thang.thoi(); thoi(); }, giu() { const may = tp?.may; tp = null; if (!may) return thang.giuPhong(); if (xa) xa.phong = false; return !!xa; },
  };
  // Bấm YouTube hay Spotify trong bảng Nghe từ là mở được ngay, không bắt chờ hay bắt nối máy tính trước (2.9.1 từng bắt nối trước, người dùng tưởng nút hỏng).
  // Đang nối sẵn thì mở trang YouTube của máy tính. Đã ghép mà chưa nối thì vẫn mở ngay ở đây, vừa tìm máy tính ở phía sau, thấy thì bài sau nghe 8D.
  function timMay() { if (!qt.khach() && cd.ytNoi && duoc && !noi) { moLoa(); ket(cd.ytNoi); } }
  function moThang(k) { if (!thang.duoc) return qt.veChe('yt'); timMay(); thang.mo(k); }
  function moYt() {
    if (!qt.khach() && noi?.mo) { moLoa(); qt.veChe('yt'); ve(); return moMan(); }
    moThang('yt');
  }
  const luc = () => thang.xa() ? thang.luc() : !xa ? 0 : Math.min(xa.dai || Infinity, xa.luc + (xa.chay && !xa.dangMo ? Math.min(2.6, (performance.now() - xa.moc) / 1000) * qt.tocNay() : 0));
  const maNhap = MA.o($('ytNhap'), $('ytNoi'));
  $('ytNoi').onclick = () => { const ma = maNhap(); if (!ma) return qt.bao(T('Mã có đủ 8 ký tự sau chữ KT-. Bạn xem lại mã trên máy tính nhé.')); moLoa(); muonMo = true; ket(ma); };
  $('ytThu').onclick = () => { moLoa(); muonMo = true; ket(cd.ytNoi); };
  $('ytQuen').onclick = quen; $('ytTai').href = TAI_APP; $('ytNgoaiLink').href = TRANG_WEB;
  // Bấm trên máy Windows thì tải bộ cài về luôn. Điện thoại không chạy được file đó nên chỉ đường sang máy tính.
  $('ytTai').onclick = e => { if (/Windows/.test(navigator.userAgent)) return qt.bao(T('Đang tải bộ cài. Tải xong thì mở file Quanh-tai-cai-dat.exe.')); e.preventDefault(); qt.bao(T`Ứng dụng chạy trên máy tính Windows. Trên máy tính, mở ${TRANG_WEB.slice(8, -1)}, vào mục YouTube rồi bấm Tải ứng dụng Quanh tai.`, T('Chép địa chỉ'), async () => qt.bao(await chepChu(TRANG_WEB) ? T('Đã chép địa chỉ.') : T`Chưa chép được, địa chỉ là ${TRANG_WEB}`), 12000); };
  $('ytMay').remove(); $('spMo').remove(); $('ytMo').className = 'chinh'; $('ytMo').textContent = T('Mở YouTube'); $('ytMo').onclick = moMan;
  // Cửa sổ nhỏ đang chiếu trang YouTube thì vẫn cần hình, dù trang này đã bị che
  const guiAn = () => noi?.day?.gui({ k: 'an', co: document.hidden && !qt.pip?.dang(hinh) });
  $('manNho').hidden = !qt.pip?.duoc; $('manNho').onclick = () => qt.pip.mo(hinh); qt.pip?.khiDoi(guiAn);
  document.addEventListener('visibilitychange', () => {
    guiAn(); if (!document.hidden && !noi && cd.ytNoi && (xa || dangO())) ket(cd.ytNoi);
  });
  addEventListener('pagehide', e => { if (!e.persisted) noi?.day?.gui({ k: 'di' }); });

  return {
    vao() { if (cd.ytNoi && !noi) ket(cd.ytNoi); ve(); }, roi() { muonMo = false; },
    phong, moYt, moThang, moLink: thang.duoc && (s => thang.moLink(s)), veThang: () => thang.ve(), may: () => noi?.mo ? 'noi' : cd.ytNoi ? 'ghep' : '',
    ngoai: () => thang.ngoai() || (xa?.id ? { loai: 'yt', id: xa.id, ten: tenTam(xa.ten) ? '' : xa.ten, caSi: xa.caSi, anh: xa.anh || '', chay: xa.chay && !xa.dangMo, luc: luc(), dai: xa.dai } : null),
    guiSan(b) { noi?.day?.gui({ k: 'san', ...b }); },
    ke(b) { if (thang.ke({ id: b.yt, ten: b.ten, kenh: b.caSi })) return true; if (!thang.xa() && xa) xa.cuaDs = true; return false; },
    docLink() {
      const q = new URLSearchParams(location.search), chia = [q.get('url'), q.get('text')].find(s => /https?:\/\//.test(s || ''));      // Android: bấm Chia sẻ ở YouTube, Spotify rồi chọn Quanh tai
      if (chia && thang.duoc) { history.replaceState(null, '', location.pathname); setTimeout(() => thang.moLink(chia)); return true; }
      const m = /^#yt=/.test(location.hash) && MA.doc(location.hash); if (!m || !duoc) return false; history.replaceState(null, '', location.pathname + location.search); $('ytNhap').value = m.slice(3); if (cd.ytNoi && cd.ytNoi !== m) { cd.ytNoi = ''; qt.luu(); } return true; },
    // Bài YouTube trong danh sách phát (ung-dung.js)
    phatThich: b => app ? qt.phatBai(baiTam(b, true)) : quaMay() ? phat(b, true) : thang.phat(b, yt.thich),
    san: () => thang.duoc || duoc && quaMay(), phatDs(b) { const y = { id: b.yt, ten: b.ten, kenh: b.caSi, anh: biaSp(b.anh) }; quaMay() ? phat(y, false, true) : thang.phat(y, null, true); }, veDs: () => bang.veDs(),
    giongDuoc: () => noi?.mo ? 'may' : thang.duoc ? 'thang' : '', giong: id => noi?.mo ? hoiGiong(id) : thang.giong(id), timTen: chu => noi?.mo ? hoiTim(chu) : null, timBai: chu => noi?.mo ? Promise.race([hoiTim(chu), new Promise(ok => setTimeout(ok, 15000, null))]) : thang.timBai(chu),
    bang, timSp: nhoMaySp, xa: () => thang.xa() || xa, thoi() { thang.thoi(); thoi(); }, lam: v => thang.xa() ? thang.lam(v) : lam(v), tua: s => thang.xa() ? thang.tua(s) : tua(s), datVolume(v) { loa.volume = v * v; thang.datVolume(v); }, datToc: v => thang.datToc(v), luc,
  };
}
