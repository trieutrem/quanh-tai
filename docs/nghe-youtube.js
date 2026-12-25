'use strict';
/*
  YouTube. Chỗ tìm bài, Yêu thích, Đã nghe (bangYt) dùng chung cho ứng dụng Windows và trang web trên điện thoại.
  Ứng dụng tự mở bài bằng cửa sổ web ẩn. Còn trên điện thoại thì: trang web không tự đọc được tiếng YouTube, nên nhờ ứng dụng Quanh tai trên máy tính của chính người nghe:
  máy tính mở bài (đã bỏ quảng cáo), cho qua bộ 8D rồi gửi tiếng thẳng sang điện thoại. Điện thoại chỉ phát một luồng tiếng thường nên
  khóa máy vẫn nghe tiếp. Hai máy nhận nhau bằng mã KT-, mã này giữ nguyên tới khi bấm Đổi mã. Mỗi lúc chỉ một điện thoại nối được.
  Điện thoại gửi: tim, phat (kèm theo khi phát theo danh sách, để máy tính dừng lúc hết bài thay vì để YouTube tự sang bài), lam, tua, cd (cài đặt 8D), an, di. Máy tính gửi: kq, bai, vt (tiếng đang ở đâu), loi, thay.
*/
const maYouTube = ma => `quanh-tai-yt-${ma}`;

// Link YouTube kiểu nào cũng lấy ra được mã video và mã danh sách
function docLinkYT(s) {
  let u; try { u = new URL(/^https?:\/\//i.test(s = s.trim()) ? s : `https://${s}`); } catch { return null; }
  if (!/(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname)) return null;
  const id = u.hostname.endsWith('youtu.be') ? u.pathname.slice(1) : u.searchParams.get('v') || (/^\/(?:shorts|live|embed)\/([^/]+)/.exec(u.pathname) || [])[1] || '', ds = u.searchParams.get('list') || '';
  return { id: /^[\w-]{11}$/.test(id) ? id : '', ds: /^[\w-]{10,60}$/.test(ds) ? ds : '' };
}

function cheYouTube(qt) { return { ten: 'YouTube', xa: () => null, thoi() {}, lam() {}, tua() {}, nhat() {}, dut() {}, mo() {}, docLink: () => false, datVolume() {}, layLai() {}, ...qt.app ? ytMayTinh(qt) : ytDienThoai(qt) }; }

// ================= Tìm bài, Yêu thích, Đã nghe =================
// o.tim(chu): trả về danh sách bài, null là không mở được YouTube. o.phat(bài, nằm trong Yêu thích). o.dang(): { id, chay } của bài đang nghe.
// o.doi(): bấm vào bài đang nghe. o.coTim(): đang tìm được không. o.hien(): có cho xem Yêu thích và Đã nghe không.
function bangYt(qt, o) {
  const { $ } = qt; let muc = 'kq', yt = { thich: [], qua: [] }, ds = null, lan = 0, chuTim = '', nguon = '', dangCu = null;
  try { const c = JSON.parse(localStorage.getItem('quanhtai.yt')), loc = a => (Array.isArray(a) ? a : []).filter(b => /^[\w-]{11}$/.test(b?.id)); if (c) yt = { thich: loc(c.thich), qua: loc(c.qua) }; } catch { /* bỏ qua */ }
  const luu = () => { try { localStorage.setItem('quanhtai.yt', JSON.stringify(yt)); } catch { /* bỏ qua */ } };
  const gon = b => ({ id: b.id, ten: b.ten, kenh: b.kenh || '', dai: b.dai || '' }), coThich = id => yt.thich.some(b => b.id === id);
  function thich(b) { const i = yt.thich.findIndex(x => x.id === b.id); i < 0 ? yt.thich.unshift(gon(b)) : yt.thich.splice(i, 1); luu(); ve(); if (i >= 0) qt.bao(`Đã bỏ ${b.ten} khỏi Yêu thích.`, 'Hoàn tác', () => { yt.thich.splice(i, 0, gon(b)); luu(); ve(); }); }
  function nhoQua(t) { if (yt.qua[0]?.id === t.id) return; const cu = yt.qua.find(b => b.id === t.id); yt.qua = [{ id: t.id, ten: t.ten, kenh: t.caSi || cu?.kenh || '', dai: t.dai ? qt.gio(t.dai) : cu?.dai || '' }, ...yt.qua.filter(b => b.id !== t.id)].slice(0, 50); luu(); if (muc === 'qua') ve(); }
  // Đang nghe từ Yêu thích thì bài sau, bài trước cũng lấy trong đó
  const ke = (goc, d) => { const n = yt.thich.length, i = yt.thich.findIndex(b => b.id === goc); return n ? yt.thich[((i < 0 ? -1 : i) + d + n) % n] : null; };

  async function tim() {
    const chu = $('ytTim').value.trim(); if (!chu) return $('ytTim').focus();
    o.cham?.(); $('ytTim').blur();
    const l = docLinkYT(chu);
    if (l) return l.id || l.ds ? o.phat({ id: l.id, ds: l.ds, ten: '' }) : qt.bao('Link này không phải link một bài YouTube.');
    if (!o.coTim()) return qt.bao('Chưa nối được với máy tính.');
    const n = ++lan; ds = null; muc = 'kq'; chuTim = 'Đang tìm.'; ve();
    const kq = await o.tim(chu); if (n !== lan) return;
    ds = kq; chuTim = !ds ? o.hong : ds.length ? '' : 'Không tìm thấy bài nào. Thử gõ khác đi.'; ve(); $('ytDs').scrollTop = 0;
  }
  function veDs(ep) {
    const hien = muc === 'kq' ? o.coTim() && ds || [] : o.hien() ? yt[muc] : [], dang = o.dang(), khoa = JSON.stringify([hien, yt.thich.map(b => b.id)]), k2 = `${dang?.id} ${dang?.chay}`;
    if (khoa !== nguon || ep) {
      nguon = khoa; dangCu = null;
      $('ytDs').replaceChildren(...hien.map(b => {
        const li = document.createElement('li'), nut = document.createElement('button'), tim = document.createElement('button'), them = document.createElement('button'), anh = new Image(), ten = document.createElement('b'), kenh = document.createElement('small'), dai = document.createElement('time');
        anh.src = `https://i.ytimg.com/vi/${b.id}/mqdefault.jpg`; anh.alt = ''; anh.loading = 'lazy'; anh.decoding = 'async'; anh.referrerPolicy = 'no-referrer';
        ten.textContent = b.ten; ten.title = b.ten; kenh.textContent = b.kenh; dai.textContent = b.dai; li.dataset.id = b.id;
        nut.className = 'mo'; nut.append(anh, ten, kenh, dai); nut.onclick = () => o.dang()?.id === b.id ? o.doi() : o.phat(b, muc === 'thich');
        tim.className = 'nhieu yeu'; tim.setAttribute('aria-pressed', coThich(b.id)); tim.title = 'Yêu thích'; tim.setAttribute('aria-label', `Yêu thích ${b.ten}`); tim.innerHTML = '<svg aria-hidden="true"><use href="#i-yeu"/></svg>'; tim.onclick = () => thich(b);
        them.className = 'nhieu'; them.title = 'Thêm vào danh sách phát'; them.setAttribute('aria-label', `Thêm ${b.ten} vào danh sách phát`); them.setAttribute('aria-haspopup', 'menu'); them.innerHTML = '<svg aria-hidden="true"><use href="#i-them"/></svg>'; them.onclick = () => qt.danhSach().themYt(b, them);
        li.append(nut, tim, them); return li;
      }));
    }
    if (dangCu === k2) return; dangCu = k2;
    for (const li of $('ytDs').children) { const co = !!dang && li.dataset.id === dang.id; li.classList.toggle('dang', co); co ? li.firstChild.setAttribute('aria-current', 'true') : li.firstChild.removeAttribute('aria-current'); }
  }
  function ve() {
    const co = o.coTim(), hien = o.hien();
    $('ytTimKhung').hidden = !co; $('ytMuc').hidden = !hien || !yt.thich.length && !yt.qua.length && !ds; $('ytMuc').querySelector(`[value=${muc}]`).checked = true;
    const trong = !hien ? '' : muc === 'thich' && !yt.thich.length ? 'Bấm hình trái tim cạnh một bài để cất vào đây.' : muc === 'qua' && !yt.qua.length ? 'Các bài đã nghe sẽ hiện ở đây.' : '';
    const chu = o.chu() || muc === 'kq' && chuTim || trong || (co && !ds && muc === 'kq' ? o.moi : '');
    if ($('ytTT').textContent !== chu) $('ytTT').textContent = chu;
    veDs();
  }
  $('ytMuc').innerHTML = [['kq', 'Tìm thấy'], ['thich', 'Yêu thích'], ['qua', 'Đã nghe']].map(([v, c]) => `<label><input type="radio" name="ytMuc" value="${v}"><span>${c}</span></label>`).join('');
  $('ytMuc').onchange = e => { muc = e.target.value; ve(); };
  $('ytTimNut').onclick = tim; $('ytTim').onkeydown = e => { if (e.key === 'Enter') tim(); };
  return { ve, veDs, nhoQua, ke, thoiTim() { lan++; ds = null; chuTim = ''; } };
}

// ================= Phần trên máy tính, trong ứng dụng =================
function ytMayTinh(qt) {
  const { $, app, cd } = qt;
  let dai = null, day = null, san = false, nghe = false, henLai, henTra, daAp = null, an = false, bai = null, nhuong = false, daNho = '';   // nhuong: người ngồi ở máy tính vừa tự mở nhạc, điện thoại thôi nghe
  const bang = bangYt(qt, {
    tim: chu => app.timYt(chu.slice(0, 120)), coTim: () => true, hien: () => true, chu: () => '', moi: 'Gõ tên bài, hoặc dán link YouTube.', hong: 'Không mở được YouTube. Kiểm tra mạng của máy này.',
    dang: () => qt.dang?.yt ? { id: qt.dang.yt, chay: !!qt.webTin?.chay } : qt.webTin?.id ? qt.webTin : null, doi: () => qt.doiPhat(),
    phat(b, trongThich) { if (b.ds) { if (qt.khach()) return qt.bao('Bạn đang nghe chung. Rời phòng rồi mới mở nhạc của mình được.'); layLai(); qt.dungNhac(); qt.moMay(); return app.phatYt({ id: b.id, ds: b.ds }); } qt.phatBai(baiTam(b, trongThich)); },
  });
  // Bài bấm từ chỗ tìm. Nằm trong Yêu thích thì hết bài sang bài kế trong đó, còn lại thì phát xong để YouTube tự chọn bài tiếp.
  const baiTam = (b, trongThich) => ({ id: `tam-${b.id}`, yt: b.id, ten: b.ten || 'Bài trên YouTube', caSi: b.kenh || '', dai: 0, tam: trongThich ? 'thich' : 'kq' });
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
    qt.luu(); bao();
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
        mo() { cho.delete(m.src); if (day) { day.gui({ k: 'thay' }); const cu = day; cu.khi.mat = () => {}; setTimeout(() => cu.mat(), 300); tra(); } day = d; an = false; guiBai(); ve(); },
        tin: t => { if (d === day) lamTheo(t); }, khuc() {},
        mat() { cho.delete(m.src); if (d === day) { day = null; tra(); ve(); } },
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
    kieu: duongDT(c.duong) ? 'veDT' : trong(KIEU_BAY, c.kieu, 'tron'), lop: trong(LOP, c.lop, 'cung'), phong: trong(PHONG, c.phong, 'sankhau'), giay: so(c.giay, 3, 24, 10), chieu: c.chieu === -1 ? -1 : 1,
    rong: so(c.rong, 0, 120, 60), vang: so(c.vang, 0, 100, 30), bass: so(c.bass, -6, 9, 0), bat: c.bat !== false, dung: !!c.dung,
    eq: Array.isArray(c.eq) && c.eq.length === 5 ? c.eq.map(v => so(v, -12, 12, 0)) : [0, 0, 0, 0, 0], tai: trong(KIEU_TAI, c.tai, 'vua'), tay: Array.isArray(c.tay) ? [so(c.tay[0], -1, 1, 0), so(c.tay[1], -1, 1, -1)] : null,
  });

  async function lamTheo(t) {
    if (t.k === 'tim') { const n = t.n, ds = await app.timYt(String(t.chu || '').slice(0, 120)); day?.gui({ k: 'kq', n, ds }); }
    else if (t.k === 'cd') { daAp = soatCd(t.cd || {}); if (nghe) qt.apTieng(daAp); }
    else if (t.k === 'an') an = !!t.co;
    else if (t.k === 'di') day?.mat();
    else if (t.k === 'phat') {
      if (qt.khach()) return day.gui({ k: 'loi', chu: 'Máy tính đang nghe chung trong một phòng khác. Rời phòng đó rồi thử lại.' });
      qt.dungNhac(); qt.boTheo(); await qt.moMay(); nhan();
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

  function ve() {
    bang.ve(); $('ytMay').hidden = false; $('ytMa').hidden = !cd.ytBat || !san; $('ytDoi').hidden = !cd.ytBat; if (cd.ytMa) $('ytMaChu').textContent = cd.ytMa;
    $('ytMayTT').textContent = !cd.ytBat ? '' : !san ? 'đang chờ mạng' : !day ? cd.ytMa : nghe && qt.tab ? 'đang nghe' : 'đã nối';
    $('ytBat').textContent = cd.ytBat ? 'Tắt phần này' : 'Cho điện thoại nghe'; $('ytBat').className = cd.ytBat ? 'phu' : 'chinh';
    const chu = !cd.ytBat ? 'Nghe YouTube trên điện thoại, không quảng cáo, khóa máy vẫn nghe tiếp. Máy tính này mở bài rồi gửi tiếng sang, nên máy phải bật và ứng dụng phải đang mở.'
      : !san ? 'Đang chờ mạng.'
        : !day ? `Trên điện thoại, mở ${TRANG_WEB.replace(/^https:\/\/|\/$/g, '')}, vào YouTube rồi nhập mã này. Chỉ cần nhập một lần.`
          : nghe && qt.tab ? 'Điện thoại đang nghe. Loa máy tính tạm im.' : 'Điện thoại đã nối. Chọn bài trên điện thoại để nghe.';
    if ($('ytMayChu').textContent !== chu) $('ytMayChu').textContent = chu;
    $('che-yt').parentElement.classList.toggle('dang-mo', !!day);
  }
  $('ytMo').onclick = () => { if (!qt.khach()) return qt.tab ? app.hienWeb() : app.phatYt({ hien: true }); qt.bao('Bạn đang nghe chung. Rời phòng rồi mới mở nhạc của mình được.'); };
  $('ytBat').onclick = () => bat(!cd.ytBat);
  $('ytDoi').onclick = () => { bat(false); doiMa(); bat(true); qt.bao('Đã đổi mã. Điện thoại cũ phải nhập mã mới.'); };
  for (const k of ['ytXa', 'ytThu', 'ytQuen']) $(k).remove(); document.querySelector('.chinh-am').dataset.cho = 'nhac';   // cửa sổ thấp, nhường chỗ cho phần mã

  return {
    vao: ve, san: () => true, sang, layLai, veDs: () => bang.veDs(),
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
  const bang = bangYt(qt, {
    tim: chu => new Promise(ok => { choTim?.ok(undefined); choTim = { n: ++lanTim, ok }; noi.day.gui({ k: 'tim', chu, n: lanTim }); }), coTim: () => !!noi?.mo, hien: () => !!cd.ytNoi || !!noi?.mo, chu: () => chuTT, cham: moLoa,
    moi: 'Đã nối với máy tính. Gõ tên bài, hoặc dán link YouTube.', hong: 'Máy tính không mở được YouTube. Kiểm tra mạng của máy tính.',
    dang: () => xa && !xa.dangMo ? xa : null, doi: () => lam(xa.chay ? 'dung' : 'chay'), phat: (b, trongThich) => phat(b, trongThich),
  });
  const ke = d => xa?.tuThich ? bang.ke(xa.goc, d) : null;

  // iPhone chỉ cho thẻ audio tự phát sau khi nó từng được phát trong một lần chạm
  function moLoa() { if (!loa.srcObject && !loa.src) loa.src = IM; loa.play().catch(() => {}); }

  async function ket(ma, tuBam) {
    if (!duoc || noi) return;
    clearTimeout(henNoi);
    const p = noi = { ma, mo: false }, chu = maYouTube(ma); chuTT = 'Đang tìm máy tính.'; ve();
    const hong = c => {
      if (noi !== p) return;
      noi = null; clearTimeout(p.hen); p.dai?.dong(); if (p.day) { p.day.khi.mat = () => {}; p.day.mat(); } loa.srcObject = null;
      if (xa) { xa.chay = false; xa.dangMo = false; qt.veThanh(); }
      chuTT = c; ve();
      if (cd.ytNoi && c !== THAY) henNoi = setTimeout(() => !document.hidden && cd.ytNoi && ket(cd.ytNoi), p.mo ? 1500 : 12000);
    };
    const KHONG = `Chưa thấy máy tính mang mã ${ma}. Xem máy tính đã bật và đang mở ứng dụng Quanh tai chưa.`, THAY = p.thay = 'Điện thoại khác vừa nối vào máy tính này.';
    p.dai = new TongDai(`quanh-tai-yk-${MA.moi()}`, m => { if (m.type === 'EXPIRE' && !p.mo) return hong(KHONG); if (m.src === chu) p.day?.nhan(m); });
    p.hen = setTimeout(() => { if (!p.mo) hong(p.day?.daTraLoi ? KHONG_NOI : KHONG); }, 30000);
    try { await Promise.all([p.dai.mo(), MAY_NOI.lay()]); } catch { return hong('Không có mạng, hoặc mạng này chặn kết nối. Thử mạng khác nhé.'); }
    if (noi !== p) return p.dai.dong();
    p.day = new DayNoi(p.dai, chu, {
      mo() {
        p.mo = true; clearTimeout(p.hen); setTimeout(() => p.dai.dong(), 2000); chuTT = ''; cdCu = '';
        if (cd.ytNoi !== ma) { cd.ytNoi = ma; qt.luu(); } guiCd(); if (document.hidden) p.day.gui({ k: 'an', co: true }); ve();
        if (xa?.nho) { const n = xa.nho; xa.nho = null; phat(n, xa.tuThich, xa.cuaDs); }
      },
      tieng(track, nhan) { try { nhan.jitterBufferTarget = 400; } catch { /* trình duyệt cũ */ } loa.srcObject = new MediaStream([track]); loa.play().catch(() => {}); },   // đệm 0,4 giây cho mạng chập chờn
      tin(t) {
        if (t.k === 'bai') nhanBai(t);
        else if (t.k === 'vt') { if (xa) xa.tin = { ...qt.may?.tin, g: t.g, n: t.n, m: t.m }; }
        else if (t.k === 'kq' && t.n === choTim?.n) { choTim.ok(t.ds); choTim = null; }
        else if (t.k === 'loi') { xa = null; qt.bao(t.chu); qt.veThanh(); ve(); }
        else if (t.k === 'thay') hong(THAY);
        else if (t.k === 'dong') { cd.ytNoi = ''; qt.luu(); xa = null; hong('Máy tính đã tắt phần cho điện thoại nghe.'); qt.veThanh(); }
      },
      khuc() {}, mat() { hong(p.mo ? 'Mất kết nối với máy tính, đang nối lại.' : p.day.daTraLoi ? KHONG_NOI : KHONG); },
    }, true, 'nhan');
  }
  function quen() { cd.ytNoi = ''; qt.luu(); clearTimeout(henNoi); thoi(); const p = noi; if (p) { noi = null; clearTimeout(p.hen); p.day?.gui({ k: 'di' }); p.dai?.dong(); setTimeout(() => { if (p.day) { p.day.khi.mat = () => {}; p.day.mat(); } }, 200); loa.srcObject = null; } bang.thoiTim(); chuTT = ''; ve(); }

  function nhanBai(t) {
    if (!xa) return;
    if (!t.co) { if (xa.dangMo) return; if (xa.chay) xa.chay = false; xa.mat = true; qt.veThanh(); return; }   // cửa sổ web trên máy tính đã bị đóng
    xa.mat = false;
    if (xa.dangMo) { if (!t.chay || !t.luc || (xa.id && t.id !== xa.id)) return; xa.dangMo = false; clearTimeout(henCho); }
    if (xa.cho && t.id !== xa.cho) xa.cho = null;
    // hết bài, hoặc YouTube tự sang bài khác. het: máy tính bản 2.6 trở lên tự báo, bản cũ thì canh gần hết giờ.
    if ((xa.tuThich || xa.cuaDs) && (t.id && t.id !== xa.goc || t.het || t.het === undefined && t.chay && t.dai > 5 && t.luc > t.dai - 1.3)) { if (xa.het) return; xa.het = true; return xa.cuaDs ? qt.keTiep(true) : phat(ke(1), true); }
    if (t.chay) xa.het = false;
    const doi = xa.chay !== !!t.chay || xa.id !== t.id || xa.ten !== t.ten || !xa.dai !== !t.dai;
    Object.assign(xa, { id: t.id || xa.id, ten: t.ten, caSi: t.caSi, chay: !!t.chay, luc: t.luc || 0, dai: t.dai || 0, moc: performance.now() });
    if (t.chay && t.id && t.ten && t.dai && xa.daNho !== t.id) { xa.daNho = t.id; bang.nhoQua(t); if (xa.cuaDs) qt.nhoDai(t.id, t.dai); }
    if (doi) { qt.veThanh(); bang.veDs(); } else qt.veLuc();
  }
  // tuThich: đang nghe lần lượt trong Yêu thích. cuaDs: đang nghe theo danh sách phát, ung-dung.js lo bài kế.
  function phat(b, tuThich = false, cuaDs = false) {
    if (!b) return; if (qt.khach()) return qt.bao('Bạn đang nghe chung. Rời phòng rồi mới mở nhạc của mình được.');
    moLoa(); qt.dungMayNay(); if (!cuaDs) qt.boTheo();
    xa = { id: b.id, goc: b.id, tuThich, cuaDs, dsId: b.ds, ten: b.ten || 'Đang mở bài', caSi: b.kenh || 'YouTube', chay: true, dangMo: true, luc: 0, dai: 0, moc: performance.now(), tin: null };
    if (noi?.mo) { guiCd(); noi.day.gui({ k: 'phat', id: b.id, ds: b.ds || '', theo: tuThich || cuaDs ? { ten: b.ten, caSi: b.kenh || '' } : undefined }); }
    else { xa.nho = b; if (cd.ytNoi) ket(cd.ytNoi); }
    clearTimeout(henCho);
    henCho = setTimeout(() => { if (!xa?.dangMo) return; xa.dangMo = xa.chay = false; qt.veThanh(); if (xa.cuaDs && noi?.mo && qt.hongYt()) return; qt.bao('Máy tính chưa mở được bài này. Thử bài khác, hoặc xem cửa sổ web trên máy tính.'); }, 25000);
    qt.veThanh(); qt.veDs(); bang.veDs();
  }
  function lam(viec) {
    if (!xa) return;
    moLoa();
    if (viec === 'previoustrack' && xa.tuThich) return xa.luc > 4 ? tua(0) : phat(ke(-1), true);
    if (viec === 'nexttrack' && xa.tuThich) return phat(ke(1), true);
    if (!noi?.mo || xa.mat) { if (viec !== 'dung') phat({ id: xa.id, ds: xa.dsId, ten: xa.ten, kenh: xa.caSi }, xa.tuThich, xa.cuaDs); return; }
    noi.day.gui({ k: 'lam', viec });
    if (viec === 'nexttrack') { const x = xa; x.cho = x.id; clearTimeout(henCho); henCho = setTimeout(() => { if (x.cho) { x.cho = null; qt.veThanh(); } }, 15000); qt.veThanh(); }
    if (viec === 'chay' || viec === 'dung') { xa.chay = viec === 'chay'; xa.moc = performance.now(); qt.veThanh(); }
  }
  function thoi() { if (!xa) return; clearTimeout(henCho); noi?.day?.gui({ k: 'lam', viec: 'dung' }); xa = null; qt.boTheo(); qt.veThanh(); qt.veDs(); bang.veDs(); }
  function tua(s) { if (xa && noi?.mo) { xa.het = false; xa.luc = s; xa.moc = performance.now(); noi.day.gui({ k: 'tua', s }); } }

  // Chỉnh 8D ở điện thoại thì máy tính làm theo
  function guiCd() {
    if (!noi?.mo) return;
    const t = qt.may?.tay, { kieu, lop, phong, giay, chieu, rong, vang, bass, bat, eq, tai } = cd, v = cd.duongVe.find(d => d.id === kieu), c = { kieu, lop, phong, giay, chieu, rong, vang, bass, bat, eq, tai, duong: v && { x: v.x, z: v.z }, dung: qt.dungXoay, tay: t ? [+t.x.toFixed(3), +t.z.toFixed(3)] : null }, chu = JSON.stringify(c);
    if (chu !== cdCu) { cdCu = chu; noi.day.gui({ k: 'cd', cd: c }); }
  }
  setInterval(guiCd, 60);

  function ve() {
    const co = !!noi?.mo;
    $('ytXa').hidden = duoc && (!!cd.ytNoi || !!noi); $('ytNgoai').hidden = duoc; $('ytChua').hidden = !duoc || !!cd.ytNoi || !!noi; $('ytVao').hidden = !duoc || !!cd.ytNoi || !!noi;
    $('ytQuen').hidden = !cd.ytNoi && !noi; $('ytThu').hidden = !duoc || !cd.ytNoi || !!noi;
    $('che-yt').parentElement.classList.toggle('dang-mo', co);
    bang.ve();
  }
  const maNhap = MA.o($('ytNhap'), $('ytNoi'));
  $('ytNoi').onclick = () => { const ma = maNhap(); if (!ma) return qt.bao('Mã có đủ 8 ký tự sau chữ KT-. Bạn xem lại mã trên máy tính nhé.'); moLoa(); ket(ma); };
  $('ytThu').onclick = () => { moLoa(); ket(cd.ytNoi); };
  $('ytQuen').onclick = quen; $('ytTai').href = TAI_APP; $('ytNgoaiLink').href = TRANG_WEB;
  // Bấm trên máy Windows thì tải bộ cài về luôn. Điện thoại không chạy được file đó nên chỉ đường sang máy tính.
  $('ytTai').onclick = e => { if (/Windows/.test(navigator.userAgent)) return qt.bao('Đang tải bộ cài. Tải xong thì mở file Quanh-tai-cai-dat.exe.'); e.preventDefault(); qt.bao(`Ứng dụng chạy trên máy tính Windows. Trên máy tính, mở ${TRANG_WEB.slice(8, -1)}, vào mục YouTube rồi bấm Tải ứng dụng Quanh tai.`, 'Chép địa chỉ', async () => qt.bao(await chepChu(TRANG_WEB) ? 'Đã chép địa chỉ.' : `Chưa chép được, địa chỉ là ${TRANG_WEB}`), 12000); };
  $('ytMay').remove(); $('ytMo').remove();
  document.addEventListener('visibilitychange', () => {
    noi?.day?.gui({ k: 'an', co: document.hidden });
    if (!document.hidden && !noi && cd.ytNoi && (xa || $('che-yt').checked)) ket(cd.ytNoi);
  });
  addEventListener('pagehide', e => { if (!e.persisted) noi?.day?.gui({ k: 'di' }); });

  return {
    vao() { if (cd.ytNoi && !noi) ket(cd.ytNoi); ve(); },
    docLink() { const m = /^#yt=/.test(location.hash) && MA.doc(location.hash); if (!m || !duoc) return false; history.replaceState(null, '', location.pathname + location.search); $('ytNhap').value = m.slice(3); if (cd.ytNoi && cd.ytNoi !== m) { cd.ytNoi = ''; qt.luu(); } return true; },
    // Bài YouTube trong danh sách phát (ung-dung.js)
    san: () => duoc && (!!cd.ytNoi || !!noi?.mo), phatDs: b => phat({ id: b.yt, ten: b.ten, kenh: b.caSi }, false, true), veDs: () => bang.veDs(),
    xa: () => xa, thoi, lam, tua, datVolume(v) { loa.volume = v * v; },
    luc: () => !xa ? 0 : Math.min(xa.dai || Infinity, xa.luc + (xa.chay && !xa.dangMo ? Math.min(2.6, (performance.now() - xa.moc) / 1000) : 0)),
  };
}
