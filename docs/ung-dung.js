'use strict';
{
  const $ = id => document.getElementById(id);
  const app = window.ungDung;              // chỉ có khi chạy trong bản .exe (dong-goi/preload.js)
  const laIOS = !app && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const thes = laIOS ? [$('au')] : [$('au'), new Audio()], khoi = new Map();   // hai thẻ audio thay phiên để nối bài. khoi: nút to nhỏ của từng thẻ
  let truc = thes[0];                      // thẻ audio đi qua bộ 8D trực tiếp
  let au = truc;                           // thẻ đang phát. Trên iPhone có lúc là nen, xem phần nghe khi khóa máy
  const itChuyenDong = matchMedia('(prefers-reduced-motion: reduce)');

  // ================= Cài đặt nhớ lại giữa các lần mở =================
  const MAC_DINH = { kieu: 'tron', lop: 'cung', giay: 10, chieu: 1, rong: 60, vang: 30, bass: 0, phong: 'sankhau', eq: [0, 0, 0, 0, 0], tai: 'vua', taiNghe: '', nhip: false, cao: true, toc: 1 };
  const KHOA_AM = ['kieu', 'lop', 'giay', 'chieu', 'rong', 'vang', 'bass', 'phong', 'eq', 'nhip', 'cao', 'toc'];   // những thứ một bài có thể nhớ riêng. Cỡ tai và loại tai nghe là của người nghe, không theo bài
  const cd = { ...MAC_DINH, giongHat: 20, karaCham: false, volume: .85, bat: true, deu: true, noi: 0, lien: true, duongVe: [], loi: true, phienAm: true, loiDich: true, ghiNghe: true, daTong: '', ten: '', choXin: true, tron: false, lap: 'tiep', lapMoi: false, mau: true, nhe: 'tu', mucTu: -1, ytBat: false, ytMa: '', ytThe: '', ytNoi: '', giao: 'man', gon: [], tieng: 'vi', roi: true, timLoi: true, moSan: true, song: true, tietPin: true, choTu: 0, canh: 'san', nguoiHat: 'tu', choChon: false, giuNoi: false, phimNoi: { ma: 'KeyV', chu: 'V' }, choHat: true, hieuGiong: 'khong', sanKhau: 'san', maQuen: '', phongQuen: [], nhanVat: [] };   // yt: ghép điện thoại với máy tính, xem nghe-youtube.js
  const cdGoc = structuredClone(cd);
  try {
    const cu = JSON.parse(localStorage.getItem('quanhtai.caidat') || '{}');
    for (const k in cd) if (typeof cu[k] === typeof cd[k]) cd[k] = cu[k];
    if (!cd.lapMoi) { cd.lapMoi = true; if (cd.lap === 'het') cd.lap = 'tiep'; }      // trước 2.15 lặp cả danh sách là mặc định
    if (!['tiep', 'het', 'mot', 'khong'].includes(cd.lap)) cd.lap = 'tiep';
    if (typeof cd.phimNoi?.ma !== 'string' || typeof cd.phimNoi.chu !== 'string') cd.phimNoi = cdGoc.phimNoi;
    napDuongVe(cd);
    if (!Array.isArray(cd.eq) || cd.eq.length !== 5 || !cd.eq.every(v => Math.abs(v) <= 12)) cd.eq = MAC_DINH.eq;
    if (!KIEU_TAI[cd.tai]) cd.tai = 'vua'; if (!Object.hasOwn(TAI_NGHE, cd.taiNghe)) cd.taiNghe = '';
    if (!KIEU_BAY[cd.kieu]) cd.kieu = 'tron'; cd.toc = Math.min(2, Math.max(.5, cd.toc || 1));
    if (!PHONG[cd.phong]) cd.phong = 'sankhau';
    if (!Object.hasOwn(HIEU_GIONG, cd.hieuGiong)) cd.hieuGiong = 'khong';
    if (!SAN_KIEU.includes(cd.sanKhau)) cd.sanKhau = 'san';
    if (!LOP[cd.lop]) cd.lop = 'cung'; if (!['san', 'dau'].includes(cd.canh)) cd.canh = 'san'; if (!['tu', 'nu', 'nam'].includes(cd.nguoiHat)) cd.nguoiHat = 'tu'; cd.tieng = TIENG;
  } catch { /* trình duyệt chặn lưu thì dùng mặc định */ }
  // rieng: bài đang nghe có chỉnh tiếng riêng thì cd đang giữ bộ của bài đó, còn bộ chung cất ở rieng.chung. Xem phần Chỉnh tiếng riêng từng bài.
  let rieng = null; const cdLuu = () => rieng ? { ...cd, ...rieng.chung } : cd;
  const luu = () => { ghiRieng(); try { localStorage.setItem('quanhtai.caidat', JSON.stringify(cdLuu())); } catch { /* bỏ qua */ } doiTieng(); thuc(); };
  if (laIOS) { cd.volume = 1; document.documentElement.classList.add('ios'); }   // iPhone chỉ cho chỉnh to nhỏ bằng nút bên hông

  // ================= Kho bài hát trong trình duyệt (IndexedDB) =================
  const kho = {
    db: null,
    // Lần trước tắt ngang (mất điện, sập máy) thì Windows có khi còn giữ file, mở lần đầu bị từ chối. Thử lại vài lần, đừng vội coi là chưa có bài nào.
    async mo() {
      for (const cho of [400, 900, 1800, 3500, 0]) try { return await this.moMot(); } catch (e) { if (!cho || e?.name === 'SecurityError') throw e; await new Promise(f => setTimeout(f, cho)); }
    },
    moMot() {
      return new Promise((ok, loi) => {
        const r = indexedDB.open('quanhtai', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('bai', { keyPath: 'id' });
        r.onsuccess = () => ok(this.db = r.result);
        r.onerror = () => loi(r.error);
      });
    },
    lam(kieu, viec) {
      return new Promise((ok, loi) => {
        if (!this.db) return loi(new Error('khong co kho'));
        const t = this.db.transaction('bai', kieu), r = viec(t.objectStore('bai'));
        t.oncomplete = () => ok(r.result);
        t.onerror = t.onabort = () => loi(t.error);
      });
    },
    tatCa() { return this.lam('readonly', s => s.getAll()); },
    // hat: tông và đoạn lặp lúc tập hát. anh: ảnh bìa đã thu nhỏ. loi: lời bài hát. do: độ to và nhịp, xem do-nhac.js. tep: tên và cỡ file, để khỏi thêm trùng
    // yt: mã video, dành cho bài YouTube trong danh sách. Bài đó không có blob, tới lúc phát mới mở trên mạng.
    // am: chỉnh tiếng riêng của bài. them: lúc thêm bài vào
    ghi(b) { const { id, ten, caSi, dai, stt, blob, hat, anh, loi, do: d, tep, yt, am, them } = b; return this.lam('readwrite', s => s.put({ id, ten, caSi, dai, stt, blob, hat, anh, loi, do: d, tep, yt, am, them })); },
    xoa(id) { return this.lam('readwrite', s => s.delete(id)); },
  };

  // ================= Bộ âm thanh =================
  let ctx, may, dangMo, canChay, henNghi, henNoi, cua, treChen = 0;               // cua: mọi thứ nhạc đi qua đây rồi mới vào bộ 8D
  const banRon = new Set();                // thứ khác ngoài nhạc cũng đang cần bộ âm thanh: tiếng nền, con muỗi
  function dungMay() {                     // dựng sẵn lúc mở trang, để bấm phát là có tiếng ngay
    if (ctx) return;
    // đệm 80 ms: máy thường không hụt tiếng, mà kéo tay vẫn thấy tiếng đi theo. Máy yếu thì đệm dày hơn.
    ctx = new AudioContext({ latencyHint: mucMay() === 2 ? .18 : .08, sampleRate: 48000 });
    const ra = thes.map(a => { const mo = ctx.createGain(), to = ctx.createGain(); ctx.createMediaElementSource(a).connect(mo).connect(to); khoi.set(a, { mo, to }); return to; });   // mo: to dần nhỏ dần lúc nối bài, to: cho các bài to đều nhau
    cua = ctx.createGain();
    // Rút tai nghe, đổi loa hay driver trục trặc thì trình duyệt tự dừng bộ âm thanh. Đang nghe thì nối lại.
    ctx.onstatechange = () => { thuc(900); clearTimeout(henNoi); if (chuyenGoc()) return; if (ctx.state !== 'running' && canNghe()) henNoi = setTimeout(noiLai, 300); };
    dangMo = taoMay(ctx, cd).then(m => {
      may = m; for (const n of ra) n.connect(cua); cua.connect(m.input);
      datTo(true); theoNhip(); m.gui?.({ nhe: mucMay() === 2 });
      if (m instanceof MayDuPhong) $('lop').hidden = $('lop').previousElementSibling.hidden = true;   // bộ dự phòng không tách được giọng
      if (!canChay) ctx.suspend();
    });
  }
  // Chen thêm một bộ xử lý trước bộ 8D (đổi tông khi tập hát), nut = null là bỏ ra
  function chen(nut, tre = 0) {
    cua.disconnect(); treChen = nut ? tre : 0; if (nut) nut.disconnect();
    nut ? cua.connect(nut).connect(may.input) : cua.connect(may.input); for (const n of ngheKe) cua.connect(n);
  }
  const ngheKe = new Set(), nghe = nut => { ngheKe.add(nut); cua.connect(nut); }, thoiNghe = nut => { if (ngheKe.delete(nut)) cua.disconnect(nut); };   // nghe ké nhạc trước khi vào bộ 8D (karaoke.js chấm điểm)
  const canNghe = () => (au === truc && !au.paused) || (!!tab && (!app || !!webTin?.chay)) || banRon.size > 0;
  function noiLai() {
    if (ctx.state === 'running' || !canNghe()) return;
    ctx.resume().catch(() => {});
    henNoi = setTimeout(noiLai, 1000);
  }
  function moMay() {                       // chỉ gọi sau khi người nghe bấm
    clearTimeout(henNghi);
    moKhoa();
    canChay = true;
    dungMay();
    ctx.resume().catch(() => {});
    return dangMo;
  }
  function choNghi() {                     // để đuôi vang tắt hẳn rồi mới nghỉ
    clearTimeout(henNghi);
    henNghi = setTimeout(() => { if (!canNghe()) ctx?.suspend(); }, 4000);
  }

  // ================= Danh sách phát =================
  // ds: mọi bài trong máy. dsPhat: đang phát theo danh sách nào (danh-sach.js), rỗng là tất cả. hangDoi: các bài được xin phát kế tiếp.
  let ds = [], dang = null, lichSu = [], urlDang = null, dsPhat = '', hangDoi = [];
  const hang = () => DS.hang(dsPhat);
  const BAI_MAU = { id: 'mau', ten: T('Bài mẫu'), caSi: T('Nghe thử hiệu ứng'), dai: DAI_MAU, stt: -1, blob: null };

  const gio = s => {
    if (!isFinite(s) || s < 0) s = 0;
    s = Math.floor(s);
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, g = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${g}` : `${m}:${g}`;
  };

  // ---- Hai thẻ thay phiên: bài cũ nhỏ dần trên thẻ này trong lúc bài mới to dần trên thẻ kia ----
  let boCu = null;
  function doiThe(noi, san) {
    boCu?.(); clearTimeout(henLien); if (!san) boSanKe(); sanKe = null;
    const cu = truc, kia = thes.find(a => a !== cu), urlCu = urlDang, xoa = () => { if (urlCu) URL.revokeObjectURL(urlCu); }, t = ctx?.currentTime;
    const mo = (a, tu) => { const g = khoi.get(a)?.mo.gain; if (!g) return; g.cancelScheduledValues(t); if (!noi) return g.setValueAtTime(1, t); g.setValueCurveAtTime(Float32Array.from({ length: 33 }, (_, i) => Math.sin((tu ? 32 - i : i) / 32 * Math.PI / 2)), t, noi); };
    if (san && !noi) {                     // nối liền: bài cũ giữ nguyên độ to tới lúc dứt tiếng, bài mới vào là đủ to ngay
      const con = Math.max(.02, (hetTieng() - cu.currentTime) / tocDat), g = khoi.get(cu).mo.gain; mo(kia); g.cancelScheduledValues(t); g.setValueAtTime(1, t + con); g.linearRampToValueAtTime(0, t + con + .06); noi = con; truc = kia;
    } else {
      if (!noi || !kia || !khoi.size || cu.paused) { noi = 0; mo(cu); return xoa(); }
      mo(cu, 1); mo(kia, 0); truc = kia;
    }
    const hen = setTimeout(() => boCu?.(), noi * 1000 + 150);
    boCu = () => { boCu = null; clearTimeout(hen); cu.pause(); cu.removeAttribute('src'); cu.load(); xoa(); };
  }
  // ---- Nối liền ----
  // Gần hết bài thì nạp sẵn bài sau vào thẻ kia, tua qua khoảng lặng đầu bài. Tới lúc bài này dứt tiếng thì bài sau cất lên luôn.
  let tocDat = 1, baiThe = null;
  let sanKe = null, henLien = 0, treThe = .045;                                      // treThe: từ lúc bảo phát tới lúc thẻ audio ra tiếng, đo mỗi lần nối
  const hetTieng = () => { const d = daiBai(), r = cd.lien && dang?.do?.ra; return r && d - r < 30 ? Math.min(d, r + .08) : d; };
  const vaoTieng = b => cd.lien && b?.do?.vao > .1 ? Math.min(b.do.vao, 15) - .05 : 0;      // chừa 0,05 giây để không cắt vào tiếng đầu tiên
  function boSanKe() { if (!sanKe) return; const { a, url } = sanKe; sanKe = null; if (a !== truc) { a.removeAttribute('src'); a.load(); } URL.revokeObjectURL(url); }
  function napKe() {
    const b = tiepTheo(), a = thes.find(x => x !== truc); if (!b?.blob || b === dang) return boSanKe(); doBai(b);
    if (sanKe?.b !== b) { boSanKe(); if (boCu) return; const url = URL.createObjectURL(b.blob); a.preload = 'auto'; a.defaultPlaybackRate = tocCua(b); a.src = url; const s = sanKe = { b, a, url, tu: 0 }; amThe(s); }
    const tu = vaoTieng(b); if (tu !== sanKe.tu) { sanKe.tu = tu; if (!sanKe.am) a.currentTime = tu; }
  }
  // Phát thử một chút lúc còn tắt tiếng, để tới lượt thì thẻ audio ra tiếng ngay
  async function amThe(s) {
    const g = khoi.get(s.a)?.mo.gain; if (!g) return; s.am = true; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(0, ctx.currentTime);
    try { await s.a.play(); await new Promise(f => setTimeout(f, 120)); } catch { /* chưa phát được thì thôi */ }
    s.am = false; if (sanKe === s) { s.a.pause(); s.a.currentTime = s.tu; }
  }
  function canhLien() {
    clearTimeout(henLien); const con = (hetTieng() - truc.currentTime) / tocDat - treThe;
    if (con > .004 && !truc.ended) { henLien = setTimeout(canhLien, con > .3 ? (con - .2) * 1000 : Math.min(con * 1000, 15)); return; }
    sangLien();
  }
  function sangLien() {                    // trả về false nếu chưa kịp nạp, khi đó hết bài thì sang như thường
    const s = sanKe; if (!s || s.am || truc.paused && !truc.ended || s.a.readyState < 3 || s.b !== tiepTheo() || !duocNoi()) return false;
    const bat = performance.now(), { a, tu } = s, v = tocCua(s.b); a.play().catch(() => {}); phatBai(s.b, { san: s });
    const xem = () => { const di = (a.currentTime - tu) / v, qua = (performance.now() - bat) / 1000; if (di > .002) treThe += (Math.min(.12, Math.max(0, qua - di)) - treThe) * .5; else if (qua < .4) setTimeout(xem, 4); }; xem(); return true;
  }
  // Các bài to đều nhau: nhân mỗi bài với hệ số đo được
  function datTo(ngay) {
    const g = khoi.get(truc)?.to.gain; if (!g) return;
    const h = cd.deu ? DoNhac.heSo(dang?.do) : 1, t = ctx.currentTime; g.cancelScheduledValues(t); ngay ? g.setValueAtTime(h, t) : g.setTargetAtTime(h, t, .6);
  }
  let hangDo = Promise.resolve();
  function doBai(b) {
    const xong = () => b.do !== undefined && (!(cd.lien || cd.cao) || !b.do || b.do.ra !== undefined) && (!cd.song || !b.do || b.do.song !== undefined);      // bài đo từ bản trước 2.22 chưa biết khoảng lặng, cao trào thì đo lại
    if (!b || xong() || !(cd.deu || cd.nhip || cd.lien || cd.cao || cd.song)) return null;
    return hangDo = hangDo.then(async () => {
      if (xong() || !b.blob) return;
      b.do = await DoNhac.do(b.blob, b.dai).catch(() => b.do ? { ...b.do, vao: 0, ra: 0, cao: [], song: '' } : null);
      if (b.do && b !== BAI_MAU && ds.includes(b)) kho.ghi(b).catch(() => {});
      if (b === dang) { datTo(); theoNhip(); CHINH.veNhip(); veLuc(); }
    });
  }
  // Bay theo nhịp: một vòng dài đúng mấy ô nhịp, chọn số ô gần với thanh Một vòng nhất. Đầu ô nhịp thì tiếng ở trước mặt.
  // giayBay tính bằng giây thật. Phát nhanh gấp đôi thì ô nhịp ngắn còn một nửa, nên góc bay tính theo giây của bài phải nhân thêm toc.
  function giayBay(b = dang, toc = tocCua(b)) { const c = cdCua(b), n = c.nhip && !tab && !xa() && b?.do?.nhip; if (!n) return c.giay; const o = 240 / n / toc; return Math.max(1, Math.round(c.giay / o)) * o; }
  const gocNhip = (b, luc, toc = tocCua(b)) => cdCua(b).chieu * (luc - b.do.dau) / (giayBay(b, toc) * toc);
  const phachBay = (b = dang, toc = tocCua(b)) => cdCua(b).nhip && !tab && !xa() && b?.do?.nhip ? Math.round(giayBay(b, toc) * toc * b.do.nhip / 60) : 0;
  // Tới đoạn cao trào thì tiếng bung ra. Lõi âm thanh tự chuyển êm, ở đây chỉ báo lúc vào và lúc ra.
  let dangBung = false;
  function theoCao() {
    const t = cd.cao && !daAp && !tab && !xa() && au === truc && !truc.paused ? truc.currentTime : -1, co = t >= 0 && !!dang?.do?.cao?.some(([a, b]) => t >= a - .5 && t < b - .2);
    if (may && co !== dangBung) { dangBung = co; may.gui?.({ bung: co }); }
  }
  function theoNhip() {
    if (!may || daAp) return;
    may.datGiay(giayBay()); may.gui?.({ phach: phachBay() }); theoCao();
    if (cd.nhip && dang?.do?.nhip && !dungXoay && au === truc && !tab) may.gui?.({ theo: gocNhip(dang, truc.currentTime) });
  }
  // Nhớ đang nghe tới đâu, lần sau mở lại đúng chỗ đó
  function nhoCho() { try { dang && dang !== BAI_MAU && ds.includes(dang) ? localStorage.setItem('quanhtai.cho', JSON.stringify({ id: dang.id, luc: dang.yt ? 0 : Math.round(lucFile() * 10) / 10, ds: dsPhat })) : localStorage.removeItem('quanhtai.cho'); } catch { /* bỏ qua */ } }

  // tuDs: bấm phát từ danh sách nào. noi: nối vào bài đang phát trong mấy giây. san: bài đã nạp sẵn ở thẻ kia. dau: bắt đầu từ giây nào.
  async function phatBai(b, { ds: tuDs = dsPhat, noi = 0, san = null, dau = 0 } = {}) {
    if (khach()) return b.yt ? CHE.chung.xinYt({ id: b.yt, ten: b.ten, kenh: b.caSi }) : CHE.chung.xinFile(b);
    if (b.yt) return phatYt(b, tuDs);
    ghiPhat(b, tuDs); dsPhat = tuDs; if (hangDoi.includes(b)) hangDoi.splice(hangDoi.indexOf(b), 1);
    if (dang && dang !== b) lichSu.push(dang);
    CHE.yt.thoi();
    if (tab) ngungTab(hang().some(x => x.yt));             // lát nữa còn bài YouTube thì giữ cửa sổ web, khỏi phải mở lại từ đầu
    const sanCo = timBan(b);
    const chayNgam = !!nen && document.hidden;            // sang bài lúc đang khóa máy
    if (!sanCo && !chayNgam) moMay();
    dang = b; keChon = null;
    if (nen) { nen.pause(); if (sanCo) truc.pause(); }
    veDs(); veThanh();
    if (b === BAI_MAU && !b.blob) { $('caSi').textContent = T('Đang chuẩn bị bài mẫu'); await dungMau(); }
    if (dang !== b) return;
    if (CHE.chung.chuPhong()) { au.pause(); await CHE.chung.cho(b); if (dang !== b) return; }   // đợi bạn bè trong phòng nhận xong bài
    doiThe(noi, san);
    urlDang = san ? san.url : URL.createObjectURL(b.blob);
    henDungNen(800);
    setTimeout(async () => { if (dang !== b) return; await doBai(b); if (!nen) doBai(baiKe()); DS.docThem(b); }, 1200);
    if (sanCo || chayNgam) baiThe = b, theoToc(); if (sanCo || chayNgam) return phatNen(sanCo || { url: urlDang, bai: b, goc: true }, dau);
    au = truc;
    baiThe = b; theoToc(); if (!san) { au.src = urlDang; au.currentTime = dau; } datTo(true);
    if (nen && !dungXoay) may?.gui?.({ pha: cd.nhip && b.do?.nhip ? gocNhip(b, 0) : 0, lech: 0 });  // bản dựng trước cho bài sau cũng bay từ góc này, nên lúc chuyển không nhảy chỗ
    await phat();
  }

  // Bài YouTube. Ứng dụng Windows phát bằng cửa sổ web ẩn, trang web thì nhờ máy tính đã nối (nghe-youtube.js).
  // Bài nằm trong danh sách thì có trong ds. Bài bấm từ chỗ tìm YouTube thì có thêm tam: 'thich' là hết bài sang bài kế trong Yêu thích,
  // 'kq' là phát được rồi thì để YouTube tự chọn bài tiếp, 'cho' là đang nghe thả như vậy mà có bài được xin phát kế.
  // xin: bài bạn bè trong phòng nghe chung xin, hết bài thì quay lại danh sách đang nghe dở.
  let henYt = 0, hongYt = 0;
  const cuaDs = () => xa() ? !!xa().cuaDs : tab ? !!dang?.yt && !/^(kq|thich|sp)$/.test(dang.tam) : true;   // đang nghe theo danh sách của mình
  async function phatYt(b, tuDs) {
    if (!CHE.yt.san()) { doiChe('yt'); return bao(T('Bài này nằm trên YouTube. Nối với máy tính rồi nghe nhé.')); }
    ghiPhat(b, tuDs); if (!b.tam) dsPhat = tuDs;
    if (hangDoi.includes(b)) hangDoi.splice(hangDoi.indexOf(b), 1);
    if (dang && dang !== b) lichSu.push(dang);
    thaFile(); dang = b; keChon = null;
    if (!app) { CHE.yt.phatDs(b); return veDs(); }
    CHE.yt.layLai();
    clearTimeout(henYt); henYt = setTimeout(hongBaiYt, 30000, b);
    veDs(); veThanh();
    await moMay(); if (dang === b) app.phatYt({ id: b.yt, theo: b.tam === 'kq' ? undefined : { ten: tenTam(b.ten) ? '' : b.ten, caSi: b.caSi } });
  }
  function hongBaiYt(b) {
    henYt = 0; if (dang !== b) return;
    bao(T`Chưa mở được ${b.ten}. Bài có thể đã bị gỡ khỏi YouTube, hoặc mạng đang yếu.`);
    if (b.tam === 'kq') dang = null; veDs(); veThanh();
    if (b.tam !== 'kq' && ++hongYt < 3) keTiep(true);
  }
  // Cửa sổ web báo tin về bài YouTube đang phát
  // Bài cất vào danh sách lúc chưa kịp có tên thì lấy tên thật khi trang báo sang
  function vaTen(t) {
    if (!t?.id || tenTam(t.ten)) return;
    for (const b of new Set([...ds, dang])) if (b?.yt === t.id && tenTam(b.ten)) { b.ten = t.ten; b.caSi = t.caSi || b.caSi; if (ds.includes(b)) kho.ghi(b).catch(() => {}); veDs(); veThanh(); }
  }
  function theoYt(t) {
    if (t.id !== dang.yt) { if (!henYt && t.id) { dang = null; app.thoiTheo(); veDs(); } return; }   // người nghe tự mở bài khác ở cửa sổ web
    if (t.chay && t.luc > 0) { const vua = henYt; clearTimeout(henYt); henYt = hongYt = 0; if (dang.tam === 'kq') { dang = null; veDs(); return veThanh(); } if (vua) veThanh(); }
    if (t.dai && t.chay && dang.dai !== t.dai) { dang.dai = t.dai; if (ds.includes(dang)) { kho.ghi(dang).catch(() => {}); veDs(); } }
    if (t.het && !henYt) keTiep(true);
  }

  // Nghe chung: nạp bài chủ phòng gửi, chưa phát vội, nghe-chung.js canh đúng giây rồi mới phát
  function napKhach(b) {
    nen?.pause(); truc.pause(); doiThe(0);
    dang = baiThe = b; keChon = null; au = truc; theoToc(); au.src = urlDang = URL.createObjectURL(b.blob);
    veDs(); veThanh(); henDungNen(800); datTo(true); doBai(b);
  }
  const khach = () => CHE.chung.khach();
  const xa = () => CHE.yt?.xa();           // điện thoại đang nghe YouTube qua máy tính: { ten, caSi, chay, dai, tin }, không thì null
  function thaFile() { boCu?.(); clearTimeout(henLien); boSanKe(); henDungNen(0); nen?.pause(); au = truc; au.pause(); au.removeAttribute('src'); au.load(); }
  function boDang() { if (tab && dang?.yt) app.lamWeb('dung'); clearTimeout(henYt); henYt = 0; thaFile(); dang = null; veThanh(); }
  function dungMayNay() { if (tab) app ? webTin?.chay && app.lamWeb('dung') : ngungTab(); if (!au.paused) au.pause(); }
  function dungNhac() { if (xa()?.chay) CHE.yt.lam('dung'); dungMayNay(); }
  // Hết giờ hẹn tắt: nhỏ dần rồi dừng, và trả lại âm lượng cho lần nghe sau
  function nhoDan(giay) {
    if (!may || xa()?.thang) return dungNhac();
    banRon.add('tat'); boCu?.(); may.volume.gain.setTargetAtTime(0, ctx.currentTime, giay / 5);
    setTimeout(() => { dungNhac(); banRon.delete('tat'); may.volume.gain.cancelScheduledValues(ctx.currentTime); may.datVolume(cd.volume); choNghi(); }, giay * 1000);
  }

  let mauDangDung;
  function dungMau() {
    return mauDangDung ??= dungBaiMau().then(blob => { BAI_MAU.blob = blob; });
  }

  async function phat() {
    if (dang?.yt && !tab && !xa()) return henYt ? undefined : phatBai(dang);   // henYt: đang mở rồi, đợi chút
    if (au === truc) await moMay();
    try { await au.play(); }
    catch (e) { if (e.name !== 'AbortError' && e.name !== 'NotSupportedError') bao(T('Trình duyệt chưa cho phát. Bấm nút phát thêm lần nữa.')); }
  }
  function doiPhat() {
    if (khach()) return CHE.chung.doiPhat();
    if (xa()) return CHE.yt.lam(xa().chay ? 'dung' : 'chay');
    if (tab && !app) return ngungTab();
    if (tab) { clearTimeout(henYt); henYt = 0; if (webTin?.chay) return app.lamWeb('dung'); moMay(); if (webTin?.het) datLuc(0); return app.lamWeb('chay'); }
    if (!dang) { const h = DS.dangXem(); return h.length ? phatBai(h[0], { ds: DS.xem() }) : $('file').click(); }
    au.paused ? phat() : au.pause();
  }

  function keTiep(tuDong) {
    if (khach()) return;
    if (xa() && !cuaDs()) return CHE.yt.lam('nexttrack');
    if (tuDong && HEN.hetBai()) { if (xa()) CHE.yt.lam('dung'); return HEN.xong(); }
    if (tuDong && cd.lap === 'mot' && !(tab && !webTin?.het)) { datLuc(0); return xa() ? CHE.yt.lam('chay') : tab ? app.lamWeb('chay') : phat(); }
    if (TIEP.toiLuot()) return TIEP.sang();
    if (dang?.tam === 'sp' && !hangDoi.length) return SP.sang(1);
    if (dang?.tam === 'thich' && !hangDoi.length) return CHE.yt.sang(1);
    if (dang?.tam === 'kq') return;
    if (tab && !cuaDs() && !hangDoi.length) return app?.lamWeb('nexttrack');
    if (!ds.length && !hangDoi.length) return;
    const b = tuDong ? tiepTheo() : baiKe();
    if (b) return phatBai(b, { dau: tuDong ? vaoTieng(b) : 0 });
    if (xa()) CHE.yt.lam('dung'); choNghi();
  }
  // Hết bài thì phát gì, null là dừng ở đây
  function tiepTheo() { if (TIEP.toiLuot()) return null; const b = baiKe(); if (dang?.yt && !dang.xin && !ds.includes(dang) && !hangDoi.length) return null; return !b || (!cd.tron && cd.lap === 'khong' && !hangDoi.length && hang().indexOf(b) === 0) ? null : b; }
  // Bài sẽ phát sau bài này. Trộn bài thì chọn một lần rồi giữ, để còn dựng sẵn được.
  let keChon = null; const daPhat = new Set();             // daPhat: bật trộn bài thì phải qua hết các bài mới tính là hết danh sách
  function ghiPhat(b, tuDs) { if (tuDs !== dsPhat || b.tam === 'tiep') daPhat.clear(); if (!b.tam) daPhat.add(b); }
  const hetHang = () => { const h = hang().filter(b => b !== BAI_MAU); return cd.tron ? h.includes(dang) && h.every(b => b === dang || daPhat.has(b)) : !!h.length && h.at(-1) === dang; };
  function baiKe() {
    if (hangDoi.length) return hangDoi[0];
    const h = hang(); if (!cd.tron || h.length < 2) return h[(h.indexOf(dang?.xin ? lichSu.findLast(b => h.includes(b)) : dang) + 1) % h.length];
    if (!h.includes(keChon) || keChon === dang) {
      const gan = lichSu.slice(-Math.floor(h.length / 2)), chua = cd.lap === 'tiep' ? h.filter(b => b !== dang && b !== BAI_MAU && !daPhat.has(b)) : [], con = chua.length ? chua : h.filter(b => b !== dang && !gan.includes(b));
      keChon = con[Math.floor(Math.random() * con.length)] || h.find(b => b !== dang);
    }
    return keChon;
  }
  function lui() {
    if (khach()) return;
    if (xa() && !cuaDs()) return CHE.yt.lam('previoustrack');
    if (tab && !dang?.yt) return app?.lamWeb('previoustrack');
    if (!dang) return;
    if (lucBai() > 3) return datLuc(0);
    if (dang.tam === 'sp') return SP.sang(-1);
    if (dang.tam === 'thich') return CHE.yt.sang(-1);
    if (dang.tam === 'tiep' && (TIEP.lui() || !lichSu.some(b => ds.includes(b)))) return;
    let b; const h = hang();
    while ((b = lichSu.pop()) && !ds.includes(b));
    if (!b) b = h[(h.indexOf(dang) - 1 + h.length) % h.length];
    if (!b) return;
    phatBai(b).catch(() => {});
    lichSu.pop();                          // lùi thì không tính là đã nghe thêm
  }

  function boBai(b) {
    const i = ds.indexOf(b), tra = DS.boKhoi(b);           // tra: đặt bài lại vào các danh sách nó từng nằm
    ds.splice(i, 1); hangDoi = hangDoi.filter(x => x !== b);
    if (b === BAI_MAU) { cd.mau = false; luu(); } else kho.xoa(b.id).catch(() => {});
    if (b === dang) { if (xa()) CHE.yt.thoi(); boDang(); }
    veDs();
    bao(T`Đã bỏ ${b.ten}.`, T('Hoàn tác'), () => {
      ds.splice(i, 0, b); tra();
      if (b === BAI_MAU) { cd.mau = true; luu(); } else kho.ghi(b).catch(() => {});
      veDs();
    });
  }

  // Xóa mọi bài đã thêm, giữ lại bài mẫu và tên các danh sách phát
  async function xoaHet() {
    const bo = ds.filter(b => b !== BAI_MAU); if (bo.includes(dang)) { if (xa()) CHE.yt.thoi(); boDang(); }
    for (const b of bo) { DS.boKhoi(b); await kho.xoa(b.id).catch(() => {}); }
    ds = ds.filter(b => !bo.includes(b)); hangDoi = []; keChon = null; veDs(); veThanh();
  }

  // ================= iPhone, iPad: nghe khi khóa máy =================
  // Khóa máy thì iOS hay tắt bộ xử lý trực tiếp, còn file phát bằng thẻ audio thường thì chạy tiếp. Nên phát trực tiếp trước cho có
  // tiếng ngay, trong lúc đó dựng cả bài thành file 8D (dung-san.js) rồi chuyển sang file. Chỉnh tiếng thì quay về bộ trực tiếp và dựng lại.
  const nen = laIOS ? new Audio() : null, tho = new DungSan(), DAI_NHAT = 720, DOAN = 512;   // bài dài quá DAI_NHAT giây thì dựng từng đoạn DOAN giây
  let banNen = null, cacBan = [], henDung, dangDung = null, daMoKhoa = false;
  if (laIOS && navigator.audioSession) navigator.audioSession.type = 'playback';   // gạt nút im lặng vẫn có tiếng

  const thang = () => !cd.bat && !eqGop(cd).some(v => v);     // không chỉnh gì cả thì phát thẳng bản gốc
  // Bản dựng sẵn được thẻ audio phát nhanh chậm theo tốc độ đang chọn, nên vòng bay trong file phải dài ra hay ngắn lại cho khớp
  const giayFile = b => +(giayBay(b) * tocCua(b)).toFixed(4);
  const cachChinh = (b, c = cdCua(b)) => [c.kieu, c.lop, giayFile(b), c.chieu, c.rong, c.vang, c.bass, c.phong, eqGop(c), c.tai, c.bat, c.deu, phachBay(b), c.cao && !!b.do?.cao?.length, KIEU_BAY[c.kieu].bang?.so, dungXoay && may?.tay ? [may.tay.x.toFixed(2), may.tay.z.toFixed(2)] : dungXoay].join();
  const timBan = (b, k = 0) => nen && !CHE.hat.dang() && !thang() ? cacBan.find(x => x.bai === b && x.k === k && x.cach === cachChinh(b)) : null;
  const doanCua = (b, luc) => b.dai > DAI_NHAT ? Math.floor(luc / DOAN) : 0;
  // Đang ở giây thứ mấy của bài. File trong thẻ nen có khi chỉ là một đoạn của bài dài.
  const lucFile = () => au.currentTime + (au === nen && banNen?.dau || 0);
  const tinTab = () => webTin && (!dang?.yt || webTin.id === dang.yt) ? webTin : null;   // vừa đổi bài thì tin đang có là của bài cũ
  const lucTab = () => { const t = tinTab(); return !t ? 0 : Math.min(t.dai || Infinity, t.luc + (t.chay ? Math.min(1.4, (performance.now() - t.moc) / 1000) * (t.toc || 1) : 0)); };   // quá 1,4 giây chưa có tin là nhạc đang đứng đợi mạng   // cửa sổ web mỗi giây báo một lần, ở giữa thì tự tính
  const lucBai = () => xa() ? CHE.yt.luc() : tab ? lucTab() : lucFile();
  function datLuc(s) {
    if (xa()) return CHE.yt.tua(s);
    if (tab) { if (webTin) { webTin.luc = s; webTin.moc = performance.now(); webTin.het = false; } app?.tuaWeb(s); return veLuc(); }
    if (au !== nen || !banNen?.doan || (s >= banNen.dau && s < banNen.dau + banNen.dai)) { au.currentTime = s - (au === nen && banNen?.dau || 0); return; }
    const ban = timBan(dang, doanCua(dang, s)), chay = !nen.paused;
    if (ban || document.hidden) { phatNen(ban || { url: urlDang, bai: dang, goc: true }, s - (ban?.dau || 0), !chay); henDungNen(300); } else { veTruc(s); henDungNen(); }
  }

  // iOS chỉ cho thẻ audio tự phát sau khi nó từng được phát trong một lần chạm, nên lần chạm đầu tiên phát thử đoạn im lặng
  const theKhoa = [];                      // thẻ audio khác cũng cần mở khóa (tieng-nen.js)
  const IM = nen && URL.createObjectURL(sangWav([new Float32Array(9600)], 48000));
  function moKhoa() {
    if (!nen || daMoKhoa) return;
    daMoKhoa = true;
    for (const a of [...dang ? [nen] : [truc, nen], ...theKhoa]) { a.src = IM; a.play().then(() => { if (a.src === IM) a.pause(); }).catch(() => {}); }
  }

  const chuNen = chu => { $('nghenen').hidden = !nen || !chu; $('nghenen').textContent = chu; };
  function henDungNen(cho = 1500) {
    if (!nen) return;
    clearTimeout(henDung);
    if (dangDung && !(dangDung.bai === dang && dangDung.cach === cachChinh(dang))) tho.huy();   // đang dựng đúng bài này thì để dựng nốt
    henDung = setTimeout(dungNen, cho);
  }
  async function layBan(b, bao, k = 0) {
    if (b === BAI_MAU && !b.blob) await dungMau();
    await doBai(b);                        // biết độ to và nhịp rồi mới dựng
    const co = timBan(b, k); if (co) return co;
    const cach = cachChinh(b);
    if (dangDung?.bai === b && dangDung.k === k && dangDung.cach === cach) { dangDung.bao = bao; return dangDung.hua; }
    const viec = dangDung = { bai: b, k, cach, bao };
    viec.hua = dungBan(b, cach, p => viec.bao?.(p), k).finally(() => { if (dangDung === viec) dangDung = null; });
    return viec.hua;
  }
  const bayBai = (b, toc) => ({ phach: phachBay(b, toc), caoDs: cdCua(b).cao && b.do?.cao?.length ? b.do.cao : null });
  async function dungBan(b, cach, bao, k) {
    // góc bay lúc bài ở giây 0, tính ngược từ góc đang nghe, để lúc chuyển tiếng không nhảy chỗ
    const c = cdCua(b), giay = giayFile(b), v = dungXoay ? 0 : c.chieu / giay, dangNghe = b === dang && au === truc, theo = !dungXoay && c.nhip && b.do?.nhip, cu = k && cacBan.find(x => x.bai === b && x.cach === cach);
    const tu = theo ? { pha: gocNhip(b, 0), lech: may.tin.lech || 0 } : cu ? { pha: cu.pha, lech: cu.lech } : dangNghe || dungXoay ? { pha: (may.tin.pha || 0) - v * truc.currentTime, lech: may.tin.lech || 0 } : { pha: 0, lech: 0 };
    if (dungXoay && may.tay) tu.tay = { ...may.tay };
    const doan = b.dai > DAI_NHAT, dau = k * DOAN; if (doan) Object.assign(tu, { dau, den: Math.min(b.dai, dau + DOAN) });
    if (cd.deu) tu.khuech = DoNhac.heSo(b.do);
    const kq = await tho.dung(b.blob, { ...c, giay, dung: dungXoay, ...bayBai(b) }, tu, bao);
    const ban = { bai: b, k, doan, dau, cach, v, pha: tu.pha, lech: tu.lech, vet: kq.vet, dai: kq.dai, url: URL.createObjectURL(kq.blob) };
    cacBan.push(ban);
    cacBan = cacBan.filter(x => { const giu = x === ban || x === banNen || x.bai === dang && x.cach === cach && Math.abs(x.k - k) < 2; if (!giu) URL.revokeObjectURL(x.url); return giu; });
    return ban;
  }
  async function dungNen() {
    const b = dang;
    if (!b?.blob || !(may instanceof May8D) || CHE.hat.dang()) return chuNen('');
    if (thang()) { chuNen(''); return chuyenNen({ url: urlDang, bai: b, tat: true }); }
    try {
      const doan = b.dai > DAI_NHAT, k = doanCua(b, lucFile()), ngam = au === nen && banNen.goc && document.hidden;
      if (doan && (khach() || !(b.cat ??= await NguonNhac.catDuoc(b.blob)))) chuNen(T('Bài dài hơn 12 phút nên khóa máy sẽ nghe bản gốc.'));
      else if (ngam) chuNen('');           // đang khóa máy và nghe tạm bản gốc: lo cho đoạn sau, bài sau trước
      else {
        const ban = await layBan(b, p => chuNen(T`Đang chuẩn bị bản 8D để nghe khi khóa máy, ${Math.round(p * 100)}%.`), k);
        if (dang !== b) return;
        await chuyenNen(ban);
        chuNen(au === nen && !banNen.goc ? T('Khóa máy hay mở ứng dụng khác vẫn nghe tiếp 8D.') : '');
      }
      if (doan && b.cat && !khach() && (k + 1) * DOAN < b.dai - 1) return void await layBan(b, null, k + 1).catch(() => {});
      const ke = cd.lap === 'mot' || khach() ? null : baiKe();
      if (ke && ke !== b && !ke.yt && !(ke.dai > DAI_NHAT)) await layBan(ke).catch(() => {});   // bài sau hỏng thì tới lúc phát nó mới báo
    } catch (e) { if (e.name !== 'AbortError') chuNen(T('Máy không dựng được bản 8D cho bài này, khóa máy sẽ nghe bản gốc.')); }
  }

  const sanSang = a => a.readyState ? null : new Promise(ok => { for (const k of ['loadedmetadata', 'error']) a.addEventListener(k, ok, { once: true }); setTimeout(ok, 5000); });
  const doi = ms => new Promise(ok => setTimeout(ok, ms));
  // Đang nghe trực tiếp thì chuyển sang file, đúng chỗ đang nghe. Loa có khi mất một hai giây mới nhận thêm luồng tiếng, nên phát
  // đoạn im lặng cuối file trước, thấy nó chạy thật rồi mới nhảy về đúng chỗ và tắt bộ trực tiếp.
  async function chuyenNen(ban) {
    const dau = ban.dau || 0, cu = () => au !== truc || dang !== ban.bai || !!hinh.onpointermove || ban.huy || (ban.tat ? !thang() : thang() || ban.cach !== cachChinh(ban.bai)) || (ban.doan && doanCua(dang, truc.currentTime) !== ban.k);
    const hong = () => cu() || nen.src !== ban.url;
    const chayThat = async (tu, them, lau) => { for (const het = performance.now() + lau; performance.now() < het && nen.currentTime < tu + them && !hong();) await doi(15); };
    if (cu()) return;                      // thẻ nen có thể đang phát thứ khác, đừng đụng vào
    nen.pause(); nen.src = ban.url; nen.load(); await sanSang(nen);
    if (hong()) return;
    nen.currentTime = ban.dai ? ban.dai + .1 : truc.currentTime - dau; const tre = .1 * tocDat;
    if (!truc.paused) {
      try { await nen.play(); } catch { return; }          // không cho phát thì cứ nghe trực tiếp tiếp
      await chayThat(nen.currentTime, .15, 6000);
      for (let i = 0, bu = 0; i < 2 && !hong(); i++) {      // bộ trực tiếp ra loa trễ khoảng 0,1 giây, canh cho trùng
        const t = nen.currentTime = Math.max(0, truc.currentTime - dau - tre + bu);
        await chayThat(t, .03, 800);
        const lech = truc.currentTime - dau - tre - nen.currentTime;
        if (Math.abs(lech) < .06) break;
        bu += lech;
      }
      if (hong()) return au === truc && nen.pause();
      if (truc.paused) nen.pause();
    }
    if (truc.paused) nen.currentTime = truc.currentTime - dau;
    banNen = ban; au = nen; truc.pause();
    veThanh(); choNghi();
  }
  async function phatNen(ban, luc, dung) {
    banNen = ban; au = nen; truc.pause();
    nen.src = ban.url; nen.currentTime = luc;
    veThanh();
    if (!dung) await phat();
  }
  // File trong thẻ nen chạy hết: sang đoạn sau của bài dài, hoặc sang bài
  function hetNen() {
    const { doan, dau, dai, k, bai } = banNen; if (!doan || dau + dai >= bai.dai - 1) return keTiep(true);
    const sau = timBan(bai, k + 1); phatNen(sau || { url: urlDang, bai, goc: true }, sau ? 0 : dau + dai); henDungNen(300);
  }
  // Quay về bộ trực tiếp, giữ nguyên chỗ đang nghe. Bộ trực tiếp chạy rồi mới tắt file.
  let dangVe = null, daKeo = false;
  const veTruc = den => !nen || au !== nen ? null : dangVe ??= (async () => {
    const b = dang, hong = () => au !== nen || dang !== b;
    try {
      if (truc.src !== urlDang) truc.src = urlDang;
      const mo = nen.paused ? null : moMay().then(() => Promise.race([ctx.resume().catch(() => {}), doi(3000)]));
      await Promise.all([mo, sanSang(truc)]);
      if (hong()) return;
      const luc = den ?? lucFile(), chay = !nen.paused;
      if (banNen.vet && !daKeo) may.gui({ pha: banNen.pha + banNen.v * luc, lech: banNen.lech });   // bay tiếp từ đúng chỗ đang ở
      truc.currentTime = luc; datTo(true);
      if (chay) try { await truc.play(); } catch { return; }
      if (hong()) return truc.pause();
      au = truc; nen.pause(); chuNen(''); veThanh();
      if (!chay) choNghi();
    } finally { dangVe = null; daKeo = false; }
  })();
  function thaBan() {                      // bỏ bản đã dựng và đang dựng của bài này
    for (const x of cacBan) if (x.bai === dang) { x.huy = true; if (x !== banNen) URL.revokeObjectURL(x.url); }
    cacBan = cacBan.filter(x => !x.huy);
    if (dangDung?.bai === dang) tho.huy();
  }
  function doiTieng(buoc) {
    if (!nen || !dang || xa()) return;
    if (buoc || !banNen || banNen.goc || !!banNen.tat !== thang() || (!thang() && banNen.cach !== cachChinh(dang))) veTruc();
    henDungNen();
  }
  // Khóa máy lúc file chưa dựng xong mà iOS tắt bộ trực tiếp: phát tạm bản gốc để nhạc không đứt
  function chuyenGoc() {
    if (!nen || !document.hidden || au !== truc || truc.paused || ctx.state === 'running') return false;
    phatNen({ url: urlDang, bai: dang, goc: true }, truc.currentTime);
    tho.huy(); henDungNen(300);            // bài này lỡ rồi, dồn sức dựng bài sau
    return true;
  }
  if (nen) document.addEventListener('visibilitychange', () => {
    if (document.hidden) return setTimeout(() => ctx && chuyenGoc(), 400);
    if (au !== nen || !banNen?.goc || thang()) return;
    const ban = timBan(dang, doanCua(dang, nen.currentTime));
    if (ban) phatNen(ban, nen.currentTime - ban.dau); else { veTruc(); henDungNen(); }
  });

  // ================= Lấy tiếng từ tab khác =================
  let tab = null, tabKe = null, webTin = null;   // tabKe: tiếng của trang dự bị, lấy sẵn để lúc chuyển bài chỉ việc nối vào. webTin: trang nhạc trong cửa sổ web đang phát gì (chỉ bản .exe)
  // Bản .exe có hai trang, mỗi trang một số (main.js đặt). soWeb: trang đang phát là số mấy. Tiếng lấy xong mới xem số để nối vào hay cất đó, vì trong lúc lấy hai trang có thể đã đổi chỗ.
  let soWeb;
  const boLuong = t => { if (!t) return; t.nguon.disconnect(); t.nguon.thoi(); t.luong.getTracks().forEach(x => x.stop()); };
  function boTabKe() { const t = tabKe; tabKe = null; boLuong(t); }
  function noiTab(t) { tab = t; t.nguon.port?.postMessage({ xa: 1 }); t.nguon.connect(cua); }
  // Trang dự bị vừa lên thay trang đang phát. Tiếng của trang cũ giữ lại, vì trang đó thành trang dự bị cho bài sau nữa.
  function doiTab(so) {
    const cu = tab, moi = tabKe?.so === so ? tabKe : null; if (!moi) boTabKe(); soWeb = so; tab = webTin = null; cu?.nguon.disconnect(); tabKe = cu; if (moi) noiTab(moi); veThanh(); return !!moi;
  }
  async function layTab(conThu, so, laKe) {
    if (laKe ? !ctx || so !== soWeb && tabKe?.so === so : tab && tab.so === so) return app ? undefined : ngungTab();
    if (!laKe) { soWeb = so; const cu = tab; if (cu) { tab = null; boLuong(cu); } }
    if (khach() && !CHE.chung.coNgoai()) return bao(T('Đang nghe chung thì chủ phòng chọn bài. Rời phòng rồi mở nhạc của mình nhé.'));
    let luong;
    try {
      luong = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'browser', frameRate: 1 },
        audio: { suppressLocalAudioPlayback: true, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        systemAudio: 'exclude', selfBrowserSurface: 'exclude', surfaceSwitching: 'include',
      });
    } catch (e) {
      if (conThu === true && e.name !== 'NotAllowedError') return 'thu-lai';      // main.js gọi lại lần nữa
      if (laKe) return;
      if (e.name !== 'NotAllowedError') bao(app ? T('Chưa lấy được tiếng của trang nhạc. Tải lại trang rồi thử lần nữa.') : T('Trình duyệt này không cho lấy tiếng từ tab. Dùng Chrome hoặc Edge trên máy tính.'));
      return;
    }
    const tieng = luong.getAudioTracks()[0], hinh = luong.getVideoTracks()[0];
    const loai = hinh?.getSettings().displaySurface;
    if (!tieng || (loai && loai !== 'browser')) {
      luong.getTracks().forEach(t => t.stop()); if (laKe) return;
      return bao(tieng ? T('Hãy chọn một thẻ trình duyệt, không chọn cửa sổ hay cả màn hình.') : T('Chưa có tiếng. Bấm lại, chọn thẻ đang phát nhạc và bật chia sẻ âm thanh của thẻ.'));
    }
    if (so === soWeb) { au.pause(); await moMay(); }
    const nguon = await nguonTieng(ctx, tieng, mucMay() === 2 ? .26 : .13);
    if (tieng.readyState === 'ended') return nguon.thoi();
    if (app) hinh.stop();                  // chỉ cần tiếng, thôi chụp hình cho nhẹ máy
    tieng.onended = () => tab?.luong === luong ? ngungTab() : tabKe?.luong === luong && boTabKe();
    if (so !== soWeb) { boTabKe(); tabKe = { luong, nguon, so }; return; }
    if (tab) return boLuong({ luong, nguon });
    noiTab({ luong, nguon, so });
    veDs(); veThanh(); CHE.yt.nhat(webTin);
  }
  function ngungTab(giu) {                 // giu: chỉ dừng nhạc, vẫn để cửa sổ web nằm chờ
    if (!tab) return;
    const { luong, nguon } = tab;
    tab = webTin = null;
    nguon.disconnect(); nguon.thoi();
    luong.getTracks().forEach(t => t.stop());
    giu === true ? app?.lamWeb('dung') : app?.dongWeb();
    choNghi(); veDs(); veThanh(); CHE.yt.dut();
  }
  const coQuyen = () => { try { return document.featurePolicy?.allowsFeature('display-capture') ?? true; } catch { return true; } };
  const coTab = !app && !!navigator.mediaDevices?.getDisplayMedia && coQuyen() && !matchMedia('(pointer: coarse)').matches;
  // Bản .exe: chọn trang nhạc trong bảng Nghe từ (nguon-nghe.js), trang mở ngay trong ứng dụng (dieu-huong.js) rồi main.js gọi layTab. Trang web thì nút này chỉ hiện lúc đang lấy tiếng, để ngừng.
  $('layTab').onclick = () => app ? qt.nguon.mo() : layTab();
  let dangLay;
  app?.khiWebTin(t => {
    const cu = webTin; webTin = t; t.moc = performance.now(); theoToc();
    vaTen(t); if (dang?.yt) theoYt(t);
    if (!tab) return CHE.yt.nhat(t);
    if (t.chay && ctx?.state !== 'running') moMay(); if (!t.chay && cu?.chay) choNghi();
    cu && ['id', 'ten', 'caSi', 'chay', 'dai'].every(k => cu[k] === t[k]) ? veLuc() : veThanh();
    CHE.yt.nhat(t);
  });
  setInterval(() => { if (tab && webTin?.chay && !khuat && !dangTua) veLuc(); }, 250);
  const chinhTo = d => { const v = $('volume'); v.value = Math.min(1, Math.max(0, +v.value + d)); v.dispatchEvent(new Event('input')); };
  app?.khiLam(viec => viec === 'to' || viec === 'nho' ? chinhTo(viec === 'to' ? .05 : -.05) : viec === 'previoustrack' ? lui() : viec !== 'phat' ? keTiep(false) : au.paused && !tab && !dang?.yt && CHE.nen.dangBat().length ? CHE.nen.tatHet() : doiPhat());   // bấm từ biểu tượng cạnh đồng hồ
  // Cập nhật: tải về máy, báo phần trăm, hỏi rồi cài, tất cả ngay ở dòng này
  const MOI_CO = T('8D theo hướng đầu bằng webcam, thẻ lời bài hát để đăng story, bảng thành tích của phòng, hiện bài đang nghe trên Discord');
  let banTin = {}, boQua = '';
  function veMoi(t) {
    banTin = t; const { tt, ban, pt } = t, an = tt === 'nghi' || boQua === `${tt} ${ban}`;
    const chu = { xem: T('Đang xem có bản mới không.'), tai: T`Đang tải bản ${ban} về máy, ${pt}%. Bạn cứ nghe nhạc bình thường.`, san: T`Bản ${ban} đã tải xong. Bấm Cập nhật thì ứng dụng tắt chừng nửa phút rồi tự mở lại.`, cai: T`Đang lên bản ${ban}. Ứng dụng sẽ tự mở lại.`,
      moiNhat: T`Bạn đang dùng bản mới nhất, ${ban}.`, loi: T('Chưa tải được bản mới. Kiểm tra mạng rồi thử lại.'), tay: T`Bản ${ban} đã nằm trong máy, ở thư mục vừa mở. Tắt ứng dụng này rồi mở file đó.`, vuaLen: T`Đã lên bản ${ban}: ${MOI_CO}.` }[tt];
    $('moi').hidden = an || $('hopCai').open && (tt === 'xem' || tt === 'moiNhat'); if (an || !chu) return;   // đang mở Cài đặt thì hai câu này hiện ngay trong đó
    if (tt !== 'tai' || !$('moiChu').textContent.startsWith(T('Đang tải'))) $('moiChu').textContent = chu; else $('moiChu').firstChild.data = chu;
    $('moiChu').setAttribute('aria-live', tt === 'tai' ? 'off' : 'polite');
    $('moiPt').hidden = tt !== 'tai'; $('moiPt').value = pt || 0; $('moiCai').hidden = tt !== 'san' && tt !== 'loi'; $('moiCai').textContent = tt === 'loi' ? T('Thử lại') : T('Cập nhật');
    qt.caiDat?.veMoi(chu, $('moiCai').hidden ? '' : $('moiCai').textContent);
    $('moiSau').hidden = tt === 'cai' || tt === 'xem'; $('moiSau').textContent = tt === 'san' ? T('Để sau') : tt === 'tai' ? T('Ẩn đi') : T('Đóng');
  }
  $('moiCai').onclick = () => banTin.tt === 'loi' ? app.xemCapNhat() : app.capNhat();
  $('moiSau').onclick = () => { boQua = `${banTin.tt} ${banTin.ban}`; $('moi').hidden = true; };
  if (app?.docBan) {
    app.khiCapNhat(veMoi);
    app.docBan().then(b => { $('banChu').textContent = T`Bản ${b.ban}`; if (b.tin.tt !== 'nghi') veMoi(b.tin); else if (b.vuaLen) veMoi({ tt: 'vuaLen', ban: b.ban }); });
    $('xemMoi').onclick = () => { boQua = ''; app.xemCapNhat(); };
  }
  if (app) Object.assign(window, { doiTab, boTabKe, layKe: (conThu, so) => layTab(conThu, so, true) });
  if (app) window.layTab = async (conThu, so) => { if (tab?.so !== so || !tab) return dangLay ??= layTab(conThu, so).finally(() => { dangLay = null; }); };

  // ================= Thanh phát =================
  let dangTua = false;
  const toDay = r => r.style.setProperty('--p', `${(r.value - r.min) / (r.max - r.min) * 100}%`);

  function veThanh() {
    theoRieng(); theoToc(); theoCao();
    const x = xa(), yt = !x && dang?.yt ? dang : null, W = !x && tab && app ? tinTab() : null, bia = x ? (x.id || x.anh) && { ten: x.ten, yt: x.id, anh: x.anh } : yt || (tab ? W?.id && { ten: W.ten, yt: W.id, anh: CHE.chung.biaPhong() } : dang);
    thuc(); DS.veBia($('bia'), bia || null); ANH.dat(bia ? DS.urlAnh(bia) : '');
    CHE.hat?.xemBai(); qt.sp?.xem();
    const chay = x ? x.chay : tab ? !app || !!W?.chay : !au.paused;
    $('phat').innerHTML = `<svg aria-hidden="true"><use href="#i-${chay ? 'dung' : 'phat'}"/></svg>`;
    const nhan = tab && !app ? T('Ngừng lấy tiếng') : chay ? T('Tạm dừng') : T('Phát');
    $('phat').setAttribute('aria-label', nhan); $('phat').title = nhan;
    $('ten').textContent = x ? x.ten : yt ? yt.ten : tab ? (app ? webTin?.ten || T('Đang nghe từ trang nhạc') : T('Đang lấy tiếng từ tab khác')) : dang ? dang.ten : T('Chưa phát bài nào');
    $('caSi').textContent = x ? (x.dangMo || x.cho ? x.nhung ? T('Bấm phát trong khung để nghe') : x.thang ? T('Đang mở trên YouTube') : T('Máy tính đang mở bài') : x.caSi) : yt ? (henYt ? biaSp(yt.anh) ? T('Đang mở bài') : T('Đang mở trên YouTube') : yt.caSi) : tab ? (app ? webTin?.caSi || T('Chọn bài ở trang nhạc') : T('Phát, dừng nhạc ở tab bên kia')) : dang ? dang.caSi : T('Bấm phát để nghe bài mẫu');
    if (!x && !dang && !ds.includes(BAI_MAU)) $('caSi').textContent = ds.length ? '' : T('Thêm nhạc để bắt đầu');
    $('layTab').hidden = !app && !tab; $('layTab').textContent = app ? T('Nghe từ') : T('Ngừng lấy tiếng');
    app?.baoPhat(!tab && (!au.paused || banRon.has('nen')));
    $('tua').disabled = khach() || (x ? !x.dai : tab ? !W?.dai : !dang || !!dang.yt);
    $('themVao').hidden = !(x ? x.id : yt || (tab ? W?.id : dang && dang !== BAI_MAU && ds.includes(dang))); $('luuBai').hidden = !x && !tab && !dang;
    $('truoc').disabled = $('sau').disabled = khach() || !x && !!tab && !app;
    document.title = x && chay ? `${x.ten} | Quanh tai` : chay && dang && (yt || !tab) ? `${dang.ten} | Quanh tai` : 'Quanh tai';
    veLuc();
    if ('mediaSession' in navigator) {
      const nenDang = au.paused && !tab && !x ? CHE.nen.dangBat() : [];
      navigator.mediaSession.metadata = x ? new MediaMetadata({ title: x.ten, artist: x.caSi, artwork: bia ? [{ src: DS.urlAnh(bia), sizes: '320x180', type: 'image/jpeg' }] : [] }) : nenDang.length ? new MediaMetadata({ title: nenDang.join(', '), artist: 'Quanh tai' }) : dang && !tab ? new MediaMetadata({ title: dang.ten, artist: dang === BAI_MAU ? 'Quanh tai' : dang.caSi, artwork: DS.urlAnh(dang) ? [{ src: DS.urlAnh(dang), sizes: '320x320', type: 'image/jpeg' }] : [] }) : null;
      navigator.mediaSession.playbackState = chay || nenDang.length ? 'playing' : 'paused';
      if (x) try { x.dai ? navigator.mediaSession.setPositionState({ duration: x.dai, position: CHE.yt.luc(), playbackRate: 1 }) : navigator.mediaSession.setPositionState(); } catch { /* bỏ qua */ }
      else if (nen && dang && daiBai()) try { navigator.mediaSession.setPositionState({ duration: daiBai(), position: Math.min(lucBai(), daiBai()), playbackRate: tocDat }); } catch { /* bỏ qua */ }
    }
    baoBai();
  }
  // Tên bài cho khay Windows và cho Discord (dong-goi/discord.js). that: đúng là tên bài, không phải câu nhắc như "Đang mở trên YouTube".
  const baoBai = () => { if (!app?.baoBai) return; const x = xa(), w = tinTab(), chay = !!$('phat').querySelector('[href="#i-dung"]'); app.baoBai({ ten: $('ten').textContent, caSi: $('caSi').textContent, chay, that: x ? !x.dangMo && !x.cho : tab ? !!w?.ten : !!dang, luc: lucBai(), dai: daiNghe(), anh: /url\("?(https:.*?)"?\)/.exec($('bia').style.backgroundImage)?.[1] || '' }); };
  const daiBai = () => (au === nen && banNen?.dai && (banNen.doan ? dang.dai : banNen.dai)) || (isFinite(au.duration) && au.duration) || dang?.dai || 0;
  const daiNghe = () => xa() ? xa().dai : tab ? tinTab()?.dai || 0 : daiBai();   // bài đang nghe dài bao nhiêu, dù là file, YouTube hay trang web
  function veLuc() {
    const d = daiNghe(), luc = lucBai();
    if ($('tua').max !== String(d || 1)) $('tua').max = d || 1;
    if (!dangTua) $('tua').value = luc;
    const a = gio(dangTua ? +$('tua').value : luc), b = gio(d); toDay($('tua')); qt.song?.theo(luc, d, !dangTua && !$('phat').querySelector('[href="#i-phat"]'));
    if ($('luc').textContent === a && $('dai').textContent === b) return;   // chưa sang giây mới thì khỏi động vào chữ
    $('luc').textContent = a; $('dai').textContent = b; $('tua').setAttribute('aria-valuetext', T`${a} trên ${b}`);
  }

  // Nối bài được khi máy này tự quyết bài sau: không ở trong phòng, không tập hát, không lặp một bài
  const duocNoi = () => (cd.noi > 0 || cd.lien) && thes.length > 1 && !CHE.chung.xem() && !CHE.hat.dang() && cd.lap !== 'mot' && !HEN.hetBai();
  let nhoLuc = 0;
  for (const a of nen ? [truc, nen] : thes) {
    const khi = lam => () => { if (a === au && !(IM && a.src === IM)) lam(); };
    a.onplay = khi(() => { if (a === truc) clearTimeout(henNghi); if (nen && a === truc && !dangDung) henDungNen(); theoNhip(); veThanh(); });
    a.onpause = khi(() => { clearTimeout(henLien); boCu?.(); nhoCho(); veThanh(); choNghi(); });
    a.onseeked = khi(() => { clearTimeout(henLien); theoNhip(); veLuc(); });
    a.ontimeupdate = a.onloadedmetadata = khi(() => {
      if (a === nen && !a.paused && banNen.dai && a.currentTime >= (banNen.doan || CHE.chung.xem() ? banNen.dai : Math.min(banNen.dai, hetTieng() + .5))) return hetNen();   // sau đó chỉ còn đoạn im lặng
      veLuc(); theoToc(); theoCao(); if (a.paused) return;
      if (performance.now() - nhoLuc > 5000) { nhoLuc = performance.now(); nhoCho(); }
      const con = (hetTieng() - a.currentTime) / tocDat, noi = a.duration < cd.noi * 3 ? 0 : cd.noi; if (a !== truc || con > noi + 12 || a.duration < 3 || !noi && !cd.lien || !duocNoi()) return;
      napKe(); if (!noi) return con < 1.5 ? canhLien() : undefined; if (con > noi) return;
      const b = tiepTheo(); if (b?.blob && b !== dang) phatBai(b, { noi: Math.max(.4, con), san: sanKe?.b === b && !sanKe.am && sanKe.a.readyState > 2 ? sanKe : null, dau: vaoTieng(b) });
    });
    a.onended = khi(() => a === nen ? hetNen() : cd.lien && !cd.noi && sangLien() || keTiep(true));
    a.onerror = khi(() => { if (dang && a.getAttribute('src')) bao(T`Không phát được ${dang.ten}. File hỏng hoặc trình duyệt không hỗ trợ định dạng này.`); });
  }

  $('phat').onclick = doiPhat;
  $('sau').onclick = () => keTiep(false);
  $('truoc').onclick = lui;
  $('tua').oninput = () => { dangTua = true; veLuc(); };
  $('tua').onchange = () => { dangTua = false; if (xa() || tab || dang) datLuc(+$('tua').value); veLuc(); };
  // Hai nút cạnh tên bài: cất bài đang nghe vào danh sách phát, và lưu thành file
  function baiYt() { const x = xa(), y = x || (tab ? webTin : null); return !x && dang?.yt ? { id: dang.yt, ten: dang.ten, kenh: dang.caSi, dai: dang.dai, anh: biaSp(dang.anh) } : y?.id ? { id: y.id, ten: y.ten, kenh: y.caSi, dai: y.dai } : null; }
  function themDang() {
    const nut = $('themVao'), t = baiYt();
    if (t) DS.themYt(t, nut); else if (dang) DS.moThem(dang, nut);
  }
  // Bài YouTube và trang web chỉ nghe trên mạng, không có file để lưu. Bấm lưu thì cho cất bài để nghe lại, hoặc chọn file nhạc trong máy rồi làm bản 8D từ file đó.
  let oChon = null;
  function chonRoiLuu() {
    const o = oChon = document.createElement('input'); o.type = 'file'; o.accept = $('file').accept;
    o.onchange = async () => { oChon = null; const b = o.files[0] && (await DS.them([o.files[0]]))?.[0]; if (b) XUAT.moi(b); };
    o.click();
  }
  function luuDang(e) {
    if (!(xa() || tab || dang?.yt)) return dang ? XUAT.moi(dang) : bao(T('Phát một bài trong danh sách trước đã.'));
    const t = baiYt(), nut = e.currentTarget;
    moMenu(nut, [
      t && { chu: T('Cất bài này để nghe lại'), lam: () => setTimeout(() => DS.themYt(t, nut)) },
      { chu: T('Lưu file 8D từ file nhạc trong máy'), lam: chonRoiLuu },
      { chu: T('Vì sao không lưu thẳng thành file?'), ke: true, lam: () => bao(T('YouTube và các trang nhạc chỉ cho nghe trên mạng, không cho lấy file. Bạn có file của bài này trong máy thì chọn file đó, Quanh tai lưu thành bản 8D ngay.'), T('Chọn file nhạc'), chonRoiLuu, 12000) },
    ], T('Lưu bài đang nghe'));
  }
  // Bài YouTube nghe từ danh sách trên điện thoại: máy tính mở không được, và biết bài dài bao nhiêu thì ghi lại
  function hongYtXa() { if (!dang?.yt) return false; hongBaiYt(dang); return true; }
  function nhoDai(id, dai) { if (dang?.yt === id && dang.dai !== dai) { dang.dai = dai; hongYt = 0; if (ds.includes(dang)) { kho.ghi(dang).catch(() => {}); veDs(); } } }
  // Xin phát kế lúc đang để YouTube tự chọn bài: hết bài này thì dừng lại rồi sang bài được xin
  function giuYt() { if (!app || !tab || dang || !webTin?.id || !hangDoi.length) return; dang = { id: `tam-${webTin.id}`, yt: webTin.id, ten: webTin.ten, caSi: webTin.caSi, dai: webTin.dai, tam: 'cho' }; app.phatYt({ id: webTin.id, theo: { ten: webTin.ten, caSi: webTin.caSi }, giu: true }); veThanh(); }
  $('themVao').onclick = themDang; $('luuBai').onclick = luuDang;

  const chuLap = () => { if (cd.lap === 'tiep') return T('Hết danh sách thì phát tiếp bài cùng kiểu'); const t = { het: T('cả danh sách'), mot: T('một bài') }[cd.lap] || T('tắt'); return T`Lặp lại: ${t}`; };
  const veTronLap = () => {
    $('tron').setAttribute('aria-pressed', cd.tron);
    const t = chuLap(); $('lap').setAttribute('aria-label', t); $('lap').title = t; $('lapHinh').setAttribute('href', cd.lap === 'tiep' ? '#i-tiep' : '#i-lap');
    $('lap').classList.toggle('co', cd.lap !== 'khong');
    $('lap1').hidden = cd.lap !== 'mot';
  };
  $('tron').onclick = () => { cd.tron = !cd.tron; veTronLap(); luu(); };
  function datLap(v) { cd.lap = v; veTronLap(); luu(); TIEP.ve(); }
  $('lap').onclick = () => { datLap({ tiep: 'het', het: 'mot', mot: 'khong', khong: 'tiep' }[cd.lap] || 'tiep'); bao(chuLap()); };

  $('bat').onclick = () => { cd.bat = !cd.bat; may?.datBat(cd.bat); veBat(); luu(); };
  const veBat = () => $('bat').setAttribute('aria-checked', cd.bat);

  if ('mediaSession' in navigator) {
    const ms = navigator.mediaSession;
    for (const [a, f] of [['play', () => khach() ? CHE.chung.doiPhat() : xa() ? CHE.yt.lam('chay') : phat()], ['pause', () => khach() && !(au.paused && !xa() && CHE.nen.dangBat().length) ? CHE.chung.doiPhat() : xa() ? CHE.yt.lam('dung') : au.paused && CHE.nen.dangBat().length ? CHE.nen.tatHet() : au.pause()], ['nexttrack', () => keTiep(false)], ['previoustrack', lui], ['seekto', e => { if (!khach()) datLuc(e.seekTime); }]])
      try { ms.setActionHandler(a, f); } catch { /* trình duyệt cũ */ }
  }

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const o = e.target;
    if (CHE[che].phim?.(e)) return;
    if (e.code === 'Space' && !o.closest('button, input:not([type=range]), label')) { e.preventDefault(); doiPhat(); }
    if (o !== document.body || !daiNghe() || khach() || (dang?.yt && !tab && !xa())) return;
    if (e.key === 'ArrowRight') datLuc(Math.min(daiNghe(), lucBai() + 5));
    if (e.key === 'ArrowLeft') datLuc(Math.max(0, lucBai() - 5));
  });

  // ================= Bảng chỉnh tiếng =================
  const vetTich = [[], []];     // mỗi tiếng một vệt {x, z, m, t}: đã đi qua đâu, lúc đó to cỡ nào
  const nhomChon = (id, muc, khoa, doi) => {
    $(id).innerHTML = Object.entries(muc).map(([k, v]) => `<label><input type="radio" name="${id}" id="${id}-${k}" value="${k}"><span>${v.ten}</span></label>`).join('');
    $(id).onchange = e => { cd[khoa] = e.target.value; doi(); luu(); };
  };
  const veKieu = () => nhomChon('kieu', KIEU_BAY, 'kieu', () => { if (dungXoay) doiDung(false); may?.datKieu(cd.kieu); $('boVe').hidden = !KIEU_BAY[cd.kieu].bang; });
  veKieu();
  nhomChon('lop', LOP, 'lop', () => { may?.datLop(cd.lop); veLop(); });
  nhomChon('phong', PHONG, 'phong', () => may?.datPhong(cd.phong));

  const THANH = {
    giay: [v => T`${v} giây`, () => theoNhip()],
    rong: [v => v ? `${v}°` : T('gom lại'), v => may?.datRong(v)],
    vang: [v => v ? `${v}%` : T('tắt'), v => may?.datVang(v / 100)],
    bass: [v => `${v > 0 ? '+' : ''}${v} dB`, v => may?.datBass(v)],
    toc: [v => v === 1 ? T('như gốc') : T`${thapPhan(v)} lần`, () => { theoToc(); veToc(); }],
  };
  for (const [k, [, doi]] of Object.entries(THANH))
    $(k).oninput = () => { cd[k] = +$(k).value; veChinh(); doi(cd[k]); luu(); };
  $('volume').oninput = () => { cd.volume = +$('volume').value; toDay($('volume')); may?.datVolume(cd.volume); CHE.yt.datVolume(cd.volume); luu(); };

  const veLop = () => {
    vetTich.forEach(v => { v.length = 0; });
  };
  function veChinh() {
    for (const [k, [chu]] of Object.entries(THANH)) {
      $(k).value = cd[k];
      $(`${k}-o`).textContent = chu(cd[k]);
      $(k).setAttribute('aria-valuetext', chu(cd[k]));
      toDay($(k));
    }
    $(`kieu-${cd.kieu}`).checked = true; $('boVe').hidden = !KIEU_BAY[cd.kieu].bang;
    $(`phong-${cd.phong}`).checked = true;
    $(`lop-${cd.lop}`).checked = true; veLop();
    $('volume').value = cd.volume; toDay($('volume')); veToc();
  }
  $('macDinh').onclick = () => { Object.assign(cd, structuredClone(MAC_DINH)); luu(); doiDung(false); apMay(); };
  // Cho cả bảng chỉnh lẫn bộ âm thanh theo đúng cd
  function apMay() {
    veChinh(); CHINH.ve(); theoToc();
    if (!may || daAp) return;
    may.datEq(eqGop(cd)); may.datTai(cd.tai);
    may.datKieu(cd.kieu); theoNhip(); may.datChieu(cd.chieu); may.datRong(cd.rong); may.datBass(cd.bass);
    may.datLop(cd.lop); may.datVang(cd.vang / 100); may.datPhong(cd.phong);
  };

  // ================= Tốc độ phát =================
  // Trình duyệt tự giữ cao độ khi phát nhanh chậm. Nghe chung, hát karaoke, thu giọng thì phải đúng tốc độ gốc.
  // tocDat: tốc độ đang áp cho máy. baiThe: bài đang nằm trong thẻ audio, để lúc đang nối bài không làm đổi tốc độ của bài cũ.
  let tocWeb = 1; const khoaToc = new Set(), tocKhoa = () => khoaToc.size > 0 || !!CHE.chung?.xem();
  const tocNay = () => tocKhoa() ? 1 : daAp ? daAp.toc || 1 : cd.toc;
  function tocCua(b) { return b === dang ? tocNay() : tocKhoa() ? 1 : cdCua(b).toc; }
  function theoToc() {
    const v = tocNay(); if (app && v !== tocWeb) app.tocWeb?.(tocWeb = v); CHE.yt?.datToc?.(v);
    if (v === tocDat || dang && !dang.yt && baiThe !== dang) return; tocDat = v;
    for (const a of nen ? [truc, nen] : [truc]) a.defaultPlaybackRate = a.playbackRate = v;
    boSanKe(); theoNhip(); veToc();
  }
  function giuToc(ten, co) { co ? khoaToc.add(ten) : khoaToc.delete(ten); theoToc(); }
  function veToc() {
    const x = xa(), khoa = tocKhoa() || !!x?.nhung || !app && !!tab, chu = tocKhoa() ? T('Đang nghe chung hoặc hát thì bài phát đúng tốc độ gốc.') : khoa ? T('Nguồn nhạc này không đổi tốc độ được.') : '';
    for (const [k, o] of [['toc', 'toc-o'], ['tocHat', 'tocHat-o']]) { const r = $(k); r.disabled = khoa; r.value = khoa ? 1 : cd.toc; $(o).textContent = THANH.toc[0](khoa ? 1 : cd.toc); r.setAttribute('aria-valuetext', $(o).textContent); r.title = chu; toDay(r); }
  }
  $('tocHat').oninput = () => { cd.toc = +$('tocHat').value; theoToc(); veToc(); luu(); };

  // ================= Chỉnh tiếng riêng từng bài =================
  // Bài bật Nhớ riêng thì mang theo bộ chỉnh của nó (b.am). Phát tới bài đó thì cd đổi sang bộ này, sang bài khác thì trở về bộ chung.
  const layAm = o => structuredClone(Object.fromEntries(KHOA_AM.map(k => [k, o[k]])));
  let henRieng = 0, baiMoc = null, mocAm = null;              // mocAm: bộ chung lúc bài này mới phát, để bật Nhớ riêng sau khi đã chỉnh thì các bài khác vẫn như trước
  function soatAm(a) {
    const ra = {}; if (!a || typeof a !== 'object') return ra; for (const k of KHOA_AM) if (typeof a[k] === typeof MAC_DINH[k]) ra[k] = structuredClone(a[k]);
    if (!KIEU_BAY[ra.kieu]) ra.kieu = 'tron'; if (!LOP[ra.lop]) delete ra.lop; if (!PHONG[ra.phong]) delete ra.phong; if (ra.eq?.length !== 5 || !ra.eq.every(v => Math.abs(v) <= 12)) delete ra.eq;
    for (const [k, a1, b1] of [['giay', 3, 24], ['rong', 0, 120], ['vang', 0, 100], ['bass', -6, 9], ['toc', .5, 2]]) if (k in ra) ra[k] = Number.isFinite(ra[k]) ? Math.min(b1, Math.max(a1, ra[k])) : MAC_DINH[k]; return ra;
  }
  const cdCua = b => !b || b === dang ? cd : b.am ? { ...cdLuu(), ...soatAm(b.am) } : cdLuu();
  // Bài nào đang nghe mà nhớ riêng được. Nhạc từ trang web thì phải là bài đã cất vào danh sách.
  function baiAm() {
    if (daAp || khach()) return null; const x = xa(), yt = x ? !x.nhung && x.id : tab ? app && (dang?.yt || webTin?.id) : dang?.yt;
    return x || tab || yt ? yt && ds.find(b => b.yt === yt) || null : dang && dang !== BAI_MAU && ds.includes(dang) ? dang : null;
  }
  function ghiRieng(ngay) {
    if (!rieng) return; const { b } = rieng, m = layAm(cd); if (JSON.stringify(m) !== JSON.stringify(b.am)) { b.am = m; clearTimeout(henRieng); henRieng = setTimeout(ghiRieng, 700, true); return; }
    if (ngay) { clearTimeout(henRieng); henRieng = 0; if (ds.includes(b)) kho.ghi(b).catch(() => {}); }
  }
  function theoRieng() {
    const b = baiAm(), co = b?.am ? b : null, cu = rieng;
    if ((cu?.b || null) !== co) {
      if (henRieng) ghiRieng(true); const truoc = JSON.stringify(layAm(cd)), chung = cu ? cu.chung : layAm(cd); rieng = null;
      Object.assign(cd, structuredClone(chung), co ? soatAm(co.am) : null); if (co) rieng = { b: co, chung };
      if (JSON.stringify(layAm(cd)) !== truoc) { apMay(); }
    }
    if (b !== baiMoc) { baiMoc = b; mocAm = layAm(cdLuu()); } veRieng();
  }
  function veRieng() { const b = baiAm(), n = $('rieng'); n.parentElement.hidden = !b; n.setAttribute('aria-checked', !!b?.am); }
  function boAm(b) { const cu = b.am; if (!cu) return; if (rieng?.b === b) { const { chung } = rieng; clearTimeout(henRieng); henRieng = 0; rieng = null; b.am = undefined; Object.assign(cd, structuredClone(chung)); apMay(); luu(); } b.am = undefined; kho.ghi(b).catch(() => {}); theoRieng(); bao(T`${b.ten} trở về chỉnh tiếng chung.`, T('Hoàn tác'), () => { b.am = cu; kho.ghi(b).catch(() => {}); theoRieng(); luu(); }); }
  $('rieng').onclick = () => {
    const b = baiAm(); if (!b) return; if (b.am) return boAm(b);
    b.am = layAm(cd); const chung = baiMoc === b && mocAm || layAm(cd); rieng = { b, chung }; kho.ghi(b).catch(() => {}); luu(); veRieng(); bao(T`Đã nhớ riêng cho ${b.ten}. Bài khác vẫn như trước.`);
  };

  // Điện thoại đang nghe nhờ máy này thì tiếng theo cài đặt của điện thoại, c bỏ trống là trở về cài đặt của máy này
  let daAp = null;
  function apTieng(c) {
    const m = c || { ...cd, eq: eqGop(cd), giay: giayBay(), dung: dungXoay, tay: null }, cu = daAp || { ...cd, eq: eqGop(cd), dung: dungXoay }; daAp = c || null; theoRieng(); theoToc();
    if (!may) return;
    for (const [k, dat] of [['kieu', 'datKieu'], ['lop', 'datLop'], ['phong', 'datPhong'], ['giay', 'datGiay'], ['chieu', 'datChieu'], ['rong', 'datRong'], ['bass', 'datBass'], ['bat', 'datBat'], ['eq', 'datEq'], ['tai', 'datTai']]) if (m[k] !== undefined && (!c || String(m[k]) !== String(cu[k]) || k === 'kieu')) may[dat](m[k]);
    if (!c || m.vang !== cu.vang) may.datVang(m.vang / 100);
    if (!!m.dung !== !!cu.dung || !c) may.datDung(m.dung);
    CHE.hat?.xa(c);
    if (m.tay) may.datTay(m.tay[0], m.tay[1]); else if (!m.dung && may.tay) may.thaTay();
  }

  let dungXoay = false;
  function doiDung(d) { thuc();
    dungXoay = d;
    $('giu').setAttribute('aria-pressed', d);
    $('giu').textContent = d ? T('Xoay tiếp') : T('Dừng xoay');
    may?.datDung(d); if (!d) theoNhip();
    doiTieng();
  }
  // Đường bay người dùng tự vẽ (tu-ve.js)
  // Lưu thành file hay dựng bản khóa máy thì bắt đầu bay từ đâu, to nhỏ cỡ nào
  const banDung = b => ({ cd: { ...cdCua(b), giay: giayBay(b, 1), bat: true, dung: false, ...bayBai(b, 1) }, tu: { pha: cdCua(b).nhip && b.do?.nhip ? gocNhip(b, 0, 1) : 0, khuech: cd.deu ? DoNhac.heSo(b.do) : 1 } });
  function doiDuongVe(kieu) { if (!KIEU_BAY[cd.kieu]) cd.kieu = 'tron'; if (kieu) cd.kieu = kieu; veKieu(); veChinh(); if (dungXoay) doiDung(false); may?.datKieu(cd.kieu); luu(); }
  $('giu').onclick = async () => { await moMay(); doiDung(!dungXoay); if (au.paused && !tab) choNghi(); };
  $('chieu').onclick = () => { cd.chieu = -cd.chieu; may?.datChieu(cd.chieu); luu(); };

  // ================= Hình cái đầu =================
  const cv = $('ve'), hinh = $('hinh'), cham = $('cham');
  let g = cv.getContext('2d'), W = 0, H = 0, P = 1, cx = 0, cy = 0, diem = 1;
  let TRAI, GIUA, PHAI, NEN; const layMau = () => { [TRAI, GIUA, PHAI, NEN] = ['trai', 'chu', 'phai', 'nen'].map(Mau.so); }; layMau();   // theo giao diện đang chọn, xem mau.js
  // dam = 1 là màu đủ, dam = 0 chìm hẳn vào nền. Pha sẵn thành màu đặc để các đoạn vệt không lộ mối nối.
  const khoMau = new Map();                 // màu đã pha rồi thì dùng lại
  const mauBen = (x, dam = 1) => { x = Math.round(x * 32); dam = Math.round(dam * 24); const k = x * 100 + dam; let m = khoMau.get(k); if (!m) khoMau.set(k, m = phaMau(x / 32, dam / 24)); return m; };
  const doiMau = giuVet => { layMau(); khoMau.clear(); if (!giuVet) vetTich.forEach(v => { v.length = 0; }); anhDau = null; khoaNen = ''; CHE.hat?.doiMau?.(); ve(); thuc(); };
  const phaMau = (x, dam) => {
    const b = x < 0 ? TRAI : PHAI, t = Math.min(1, Math.abs(x) * 1.15);
    return `rgb(${GIUA.map((v, i) => Math.round(NEN[i] + (v + (b[i] - v) * t - NEN[i]) * dam)).join(' ')})`;
  };
  // Màu tiếng cho sân khấu: chín nấc từ trái sang phải, để ảnh vẽ sẵn của từng màu dùng lại được
  const mauHex = x => { const k = Math.round(Math.max(-1, Math.min(1, x)) * 4) / 4, b = k < 0 ? TRAI : PHAI, t = Math.min(1, Math.abs(k) * 1.15); return `#${GIUA.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
  const cvNen = $('veNen'), gNen = cvNen.getContext('2d'); let khoaNen = '', nenAnh = false;   // nenAnh: sau lưng đang là ảnh bài hát (anh-bai.js). Lớp dưới: vòng bay và chữ Trước, Sau, Trái, Phải, chỉ vẽ lại khi đổi
  const doKhung = () => {
    const r = hinh.getBoundingClientRect(), d = Math.min([2, 1.25, 1][mucNhe()], devicePixelRatio || 1);
    W = r.width; H = r.height; cx = W / 2; cy = H / 2;
    P = W < 200 ? Math.min(W, H) / 2 - 8 : Math.max(60, Math.min(W / 2 - 62, H / 2 - 44));   // cửa sổ nhỏ thì không ghi chữ, cái đầu được to hơn
    cv.width = cvNen.width = W * d; cv.height = cvNen.height = H * d; diem = d; anhDau = null; khoaNen = '';
    g.setTransform(d, 0, 0, d, 0, 0);
    ve(); thuc();
  };
  const roKhung = new ResizeObserver(doKhung); roKhung.observe(hinh);
  document.fonts?.addEventListener?.('loadingdone', () => { khoaNen = ''; thuc(); });
  function veNen(co) {                      // co: có vòng bay, không thì để trống cho chế độ khác tự vẽ
    const khoa = `${co} ${nenAnh} ${cd.bat} ${cd.kieu} ${KIEU_BAY[cd.kieu].bang?.so}`; if (khoa === khoaNen) return; khoaNen = khoa;
    gNen.setTransform(diem, 0, 0, diem, 0, 0); gNen.clearRect(0, 0, W, H); if (!co) return;
    const cu = g; g = gNen; g.globalAlpha = cd.bat ? 1 : .45; if (co === 2) veDuong(); g.globalAlpha = 1; veHuong(); g = cu;
  }

  let mucT = 0, mucP = 0;

  const elip = (x, y, rx, ry, mau) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = mau; g.fill(); };
  const khoet = (x, y, r) => { g.globalCompositeOperation = 'destination-out'; elip(x, y, r, r, '#000'); g.globalCompositeOperation = 'source-over'; };
  const vien = (x, y, w, h, r, mau) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = mau; g.fill(); };

  // Cái đầu không đổi, nên vẽ một lần ra ảnh rồi dán lại mỗi khung hình
  let anhDau = null;
  function veRa(w, c, lam) { const o = document.createElement('canvas'), cu = g; o.width = Math.ceil(w * diem); o.height = Math.ceil(c * diem); g = o.getContext('2d'); g.setTransform(diem, 0, 0, diem, 0, 0); try { lam(); } finally { g = cu; } return o; }
  function veDau(h, bitMat) {
    const w = h * 4, khoa = `${h} ${!!bitMat}`;
    if (anhDau?.khoa !== khoa) { const [x, y] = [cx, cy]; anhDau = { khoa, o: veRa(w, w, () => { cx = cy = w / 2; veDauThat(h, bitMat); }) }; cx = x; cy = y; }
    g.drawImage(anhDau.o, cx - w / 2, cy - w / 2, w, w);
    veSongTai(h);
  }
  // vòng cung ở hai tai lan ra theo độ lớn thật ở từng tai
  function veSongTai(h) {
    g.lineCap = 'round'; g.lineWidth = Math.max(2.5, h * .055);
    for (const [b, mau, m] of [[-1, TRAI, mucT], [1, PHAI, mucP]]) for (let i = 0; i < 3; i++) {
      const a = Math.min(1, Math.max(0, m * 3.4 - i * .95)); if (a <= 0) continue;
      g.strokeStyle = `rgb(${mau.join(' ')} / ${a})`; g.beginPath();
      g.arc(cx + b * h * .8, cy + h * .03, h * (.62 + i * .17), b < 0 ? Math.PI - .62 : -.62, b < 0 ? Math.PI + .62 : .62); g.stroke();
    }
  }
  function veDauThat(h, bitMat) {
    // vai áo
    elip(cx, cy + h * .5, h * 1.75, h * .68, Mau.ao1);
    elip(cx, cy + h * .4, h * 1.62, h * .52, Mau.ao2);
    // mặt nhìn từ trên: trán và mũi nhô ra phía trước
    g.beginPath();
    g.moveTo(cx - h * .15, cy - h * .9);
    g.quadraticCurveTo(cx - h * .1, cy - h * 1.2, cx, cy - h * 1.22);
    g.quadraticCurveTo(cx + h * .1, cy - h * 1.2, cx + h * .15, cy - h * .9);
    g.fillStyle = '#eba98f'; g.fill();
    elip(cx, cy - h * .06, h * .74, h * .96, '#f3bda4');
    // tóc
    elip(cx, cy + h * .06, h * .77, h * .93, Mau.toc);
    g.lineCap = 'round';
    g.strokeStyle = Mau.tocSang; g.lineWidth = h * .045;
    for (const k of [-.42, -.2, .2, .42]) {
      g.beginPath(); g.moveTo(cx + h * k * .3, cy + h * .24);
      g.quadraticCurveTo(cx + h * k * 1.25, cy - h * .1, cx + h * k * 1.2, cy - h * .56); g.stroke();
    }
    if (bitMat) {                          // khăn bịt mắt, nút buộc phía sau
      g.strokeStyle = Mau.song; g.lineWidth = h * .24;
      g.beginPath(); g.moveTo(cx - h * .72, cy - h * .36); g.quadraticCurveTo(cx - h * .5, cy - h * 1.02, cx, cy - h * 1.03); g.quadraticCurveTo(cx + h * .5, cy - h * 1.02, cx + h * .72, cy - h * .36); g.stroke();
      g.lineWidth = h * .1; for (const b of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy + h * .95); g.quadraticCurveTo(cx + b * h * .12, cy + h * 1.12, cx + b * h * .26, cy + h * 1.2); g.stroke(); }
      elip(cx, cy + h * .95, h * .1, h * .09, Mau.song);
    }
    // gọng tai nghe vắt ngang đỉnh đầu
    g.lineWidth = h * .25; g.strokeStyle = Mau.gong;
    g.beginPath(); g.moveTo(cx - h * .86, cy + h * .05); g.quadraticCurveTo(cx, cy - h * .03, cx + h * .86, cy + h * .05); g.stroke();
    g.lineWidth = h * .15; g.strokeStyle = Mau.gongSang;
    g.beginPath(); g.moveTo(cx - h * .86, cy + h * .02); g.quadraticCurveTo(cx, cy - h * .06, cx + h * .86, cy + h * .02); g.stroke();
    // hai chụp tai
    for (const [b, mau] of [[-1, TRAI], [1, PHAI]]) {
      const x = cx + b * h * .92;
      vien(x - b * h * .1 - h * .1, cy - h * .36, h * .2, h * .78, h * .09, Mau.toc);
      vien(x + b * h * .1 - h * .15, cy - h * .42, h * .3, h * .9, h * .13, `rgb(${mau.join(' ')})`);
    }
  }

  function veDuong() {
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const p = diemTrenDuongBay(cd.kieu, i / 120 * Math.PI * 2);
      const X = cx + p.x * P, Y = cy + p.z * P;
      i ? g.lineTo(X, Y) : g.moveTo(X, Y);
    }
    g.lineWidth = 1.5; g.strokeStyle = nenAnh ? Mau.mo('chu', .3) : Mau.duong; g.stroke();
  }

  // Vệt là vài chục mảng nối nhau, màu trong mỗi mảng chuyển dần sang màu của mảng kế. Mỗi mảng lấn sang mảng sau một nấc, mảng sau đè lên nên không lộ khe.
  const MANG = 6, mep = [], mauMep = m => mauBen(m[4], m[5] * .85);
  // Sau lưng là ảnh bài hát thì vệt không pha vào màu nền được, phải trong dần đi. Mảng sau xóa chỗ lấn rồi mới tô nên không lộ mối nối.
  const mauTrong = m => mauBen(m[4]).replace(')', ` / ${(m[5] * .8).toFixed(2)})`);
  function veVet(vetTich, t, trong) {
    const muc = mucNhe(), song = Math.min(9, cd.giay * .8) * (muc ? .55 : 1);
    let bo = 0; while (bo < vetTich.length && t - vetTich[bo].t > song) bo++; if (bo) vetTich.splice(0, bo);
    if (itChuyenDong.matches || muc === 2) return;
    let n = 0;
    const to = () => {
      for (let s = 0; s < n - 1; s += MANG) {
        const e = Math.min(n - 1, s + MANG + 1), a = mep[s], b = mep[Math.min(n - 1, s + MANG)], m1 = (trong ? mauTrong : mauMep)(a), m2 = (trong ? mauTrong : mauMep)(b);
        g.beginPath(); g.moveTo(mep[s][0], mep[s][1]);
        for (let i = s + 1; i <= e; i++) g.lineTo(mep[i][0], mep[i][1]);
        for (let i = e; i >= s; i--) g.lineTo(mep[i][2], mep[i][3]);
        if (muc || m1 === m2) g.fillStyle = m1; else { const d = g.createLinearGradient((a[0] + a[2]) / 2, (a[1] + a[3]) / 2, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2); d.addColorStop(0, m1); d.addColorStop(1, m2); g.fillStyle = d; }
        if (trong) { g.globalCompositeOperation = 'destination-out'; const f = g.fillStyle; g.fillStyle = '#000'; g.fill(); g.fillStyle = f; g.globalCompositeOperation = 'source-over'; }
        g.fill();
      }
      n = 0;
    };
    for (let i = 1; i < vetTich.length; i++) {
      const a = vetTich[i - 1], b = vetTich[i];
      const dx = (b.x - a.x) * P, dy = (b.z - a.z) * P, l = Math.hypot(dx, dy);
      if (l < .2) continue;
      if (l > P * .5) { to(); continue; }
      const tuoi = 1 - (t - b.t) / song, r = (1.5 + b.m * P * .11) * (.35 + .65 * tuoi);
      const nx = -dy / l * r, ny = dx / l * r, X = cx + b.x * P, Y = cy + b.z * P, m = mep[n++] ??= [];
      m[0] = X + nx; m[1] = Y + ny; m[2] = X - nx; m[3] = Y - ny; m[4] = b.x; m[5] = tuoi;
    }
    to();
  }

  function veHuong() {
    if (W < 200) return;
    g.fillStyle = Mau.chuMo; g.font = '500 16px Signika, "Segoe UI", sans-serif'; g.textBaseline = 'middle';
    g.textAlign = 'center'; g.fillText(T('Trước'), cx, cy - P - 30); g.fillText(T('Sau'), cx, cy + P + 30);
    g.fillStyle = Mau.trai; g.textAlign = 'right'; g.fillText(T('Trái'), cx - P - 24, cy);
    g.fillStyle = Mau.phaiChu; g.textAlign = 'left'; g.fillText(T('Phải'), cx + P + 24, cy);
  }

  const huong = p => {
    const d = Math.hypot(p.x, p.z);
    if (d < .2) return T('trên đỉnh đầu');
    const doc = p.z < -.38 * d ? T('phía trước') : p.z > .38 * d ? T('phía sau') : '', ngang = p.x < -.38 * d ? T('bên trái') : p.x > .38 * d ? T('bên phải') : '';
    return [doc, ngang].filter(Boolean).join(', ');
  };

  // Các tiếng đang có quanh đầu. Tiếng đứng đầu là tiếng kéo được bằng tay.
  const mucNg = [0, 0], vetMuc = [0, 0];
  function cacTieng() {
    const v = may ? may.viTri() : [diemTrenDuongBay(cd.kieu, 0)];
    if (cd.lop === 'cung' || (may && v.length < 2)) return [{ p: v[0], bay: true, rong: cd.rong }];
    const g = { p: v[0], ten: T('Giọng'), bay: cd.lop !== 'nhac', rong: 0, i: 2 }, n = { p: v[1] || { x: 0, y: 0, z: -1 }, ten: T('Nhạc'), bay: cd.lop !== 'hat', rong: cd.lop === 'hat' ? Math.max(100, cd.rong) : cd.rong, i: 3 };
    return cd.lop === 'nhac' ? [n, g] : [g, n];
  }

  // Số cũ tính cho 60 hình mỗi giây. hs đổi ra cho đúng khoảng cách thật giữa hai lần vẽ, vẽ thưa hay dày thì nhịp vẫn thế.
  let vetT = 0, docT = 0, chamT = 0, taiT = 0, truocVe = 0, buocVe = 1, gioVet = 0;
  const hs = k => 1 - (1 - k) ** buocVe;
  function tinTieng() {                    // lấy vị trí và độ to của tiếng đang phát từ nơi đang phát nó
    if (nen && may) {
      may.tuFile = au === nen && !nen.paused;
      if (au === nen && !xa()) may.tin = banNen.vet ? { ...DungSan.luc(banNen.vet, nen.currentTime), pha: banNen.pha + banNen.v * lucFile(), lech: banNen.lech } : { ...may.tin, m: [0, 0, 0, 0] };
    }
    if (may && xa()) { may.tuFile = xa().chay && !xa().dangMo && !xa().thang; if (xa().tin) may.tin = xa().tin; else if (!may.tuFile) may.tin = { ...may.tin, m: [0, 0, 0, 0] }; } else if (may && !nen) may.tuFile = false;
  }
  function ve(t = performance.now() / 1000) {
    if (!W) return;
    const dt = Math.min(.1, t - truocVe); truocVe = t; buocVe = dt * 60; gioVet += dt;   // gioVet đứng lại khi không vẽ, nên dừng nhạc rồi vệt vẫn còn đó
    tinTieng(); const an = sieu() && !canVe() && !dungXoay;      // tiếng đang bay mà hình đứng yên thì đừng vẽ chấm, kẻo chỉ sai chỗ
    const tieng = cacTieng(), muc = may ? may.muc() : [0, 0, 0, 0], phu = [CHE.nen.muc(), CHE.muoi.muc()], [a, b] = [0, 1].map(i => Math.max(muc[i], ...phu.map(m => m[i])));
    mucT += (a - mucT) * hs(a > mucT ? .5 : .14); mucP += (b - mucP) * hs(b > mucP ? .5 : .14);
    if (t - taiT > .09 && mucNhe() < 2 && !itChuyenDong.matches) { taiT = t; const s = $('bia').style; s.setProperty('--tt', (1 + Math.min(.5, mucT * 1.1)).toFixed(2)); s.setProperty('--tp', (1 + Math.min(.5, mucP * 1.1)).toFixed(2)); }   // hai chụp tai ở ảnh bìa phập phồng theo tiếng từng bên
    const ghiVet = (ctx?.state === 'running' || may?.tuFile) && gioVet - vetT > Math.min(.04, Math.max(.024, cd.giay / 280)) * (mucNhe() ? 1.6 : 1);
    tieng.forEach((n, i) => {
      const m = n.i ? muc[n.i] : Math.max(muc[0], muc[1]);
      n.m = mucNg[i] += (m - mucNg[i]) * hs(m > mucNg[i] ? .5 : .14);
      if (ghiVet && n.bay) { vetMuc[i] += (n.m - vetMuc[i]) * .28; vetTich[i].push({ x: n.p.x, z: n.p.z, m: vetMuc[i], t: gioVet }); }
    });
    if (ghiVet) vetT = gioVet;

    const trenSan = SAN.dung = cd.canh === 'san' && !sieu() && !CHE[che].ve && !VE.dang() && W >= 200 && H >= 180; if (hinh.classList.contains('co-san') !== trenSan) hinh.classList.toggle('co-san', trenSan);
    if (!trenSan) g.clearRect(0, 0, W, H);
    cham.hidden = !cd.bat || an || !!CHE[che].ve || VE.dang();
    const rAnh = ANH.ve({ cho: !CHE[che].ve, trenSan, cx, cy, P, nho: W < 200, p: tieng[0].p, trai: mucT, phai: mucP, luc: gioVet, bat: cd.bat }); nenAnh = rAnh > 0;
    veNen(CHE[che].ve || trenSan ? 0 : VE.dang() ? 1 : 2);
    if (CHE[che].ve) return CHE[che].ve(t, { g, cx, cy, P });
    let dung = null;
    if (trenSan) {                          // san-khau.js
      tieng.forEach((n, i) => { n.mau = mauHex(n.p.x); n.vet = vetTich[i]; }); vetTich.forEach(v => { let k = 0; while (k < v.length && gioVet - v[k].t > 1.6) k++; if (k) v.splice(0, k); });
      dung = SAN.ve(g, { W, H, d: diem, dt, trai: mucT, phai: mucP, tieng, bat: cd.bat, kieu: `${cd.kieu} ${KIEU_BAY[cd.kieu].bang?.so}`, duong: () => Array.from({ length: 97 }, (_, i) => diemTrenDuongBay(cd.kieu, i / 96 * Math.PI * 2)) });
    } else {
    const h = P * .36;
    g.globalAlpha = cd.bat ? 1 : .45;
    if (VE.dang()) VE.ve(g, { cx, cy, P }); else for (const v of vetTich) veVet(v, gioVet, nenAnh);
    g.globalAlpha = 1;
    if (nenAnh) { khoet(cx, cy, rAnh * 1.2); if (W >= 200 && !sieu()) veSongTai(rAnh * 1.24); } else veDau(h); if (VE.dang()) VE.veNet(g, { cx, cy, P });

    // nguồn tiếng: chấm to dần khi bay lên cao, nhịp theo độ lớn
    if (cd.bat && !an && !VE.dang()) for (const { p, m, ten, bay, rong } of [...tieng].reverse()) {
      const X = cx + p.x * P, Y = cy + p.z * P, dap = itChuyenDong.matches ? 0 : m;
      const r = (P * .062 + 5) * (1 + (p.y || 0) * .4) * (1 + dap * .3) * (bay ? 1 : .8);
      const ban = Math.hypot(p.x, p.z), goc = Math.atan2(p.x, -p.z), nua = rong * Math.PI / 360;
      if (ban > .3 && rong) {
        g.beginPath(); g.arc(cx, cy, ban * P, goc - nua - Math.PI / 2, goc + nua - Math.PI / 2);
        g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = mauBen(p.x, .75); g.stroke();
      }
      nenAnh ? khoet(X, Y, r + 4) : elip(X, Y, r + 5, r + 5, Mau.nen);
      elip(X, Y, r, r, mauBen(p.x));
      if (bay) elip(X, Y, r * .36, r * .36, Mau.nenSau);
      if (ten) {
        const k = ban > .3 ? 1 / ban : 0, TX = X - p.x * k * (r + 28), TY = Y - (k ? p.z * k : -1) * (r + 18);
        g.font = '600 15px Signika, "Segoe UI", sans-serif'; g.textAlign = 'center';
        g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = Mau.nen; g.strokeText(ten, TX, TY);
        g.fillStyle = Mau.chu; g.fillText(ten, TX, TY);
      }
    }
    }
    const p = tieng[0].p; dung ??= { x: cx + p.x * P, y: cy + p.z * P };
    if (t - chamT > .1 || hinh.onpointermove) { chamT = t; cham.style.transform = `translate(${Math.round(dung.x)}px, ${Math.round(dung.y)}px)`; }   // vùng bấm rộng hơn chấm nhiều, đi sau một chút không sao
    if (t - docT > .5) {
      docT = t;
      cham.setAttribute('aria-valuenow', Math.round((Math.atan2(p.x, -p.z) * 180 / Math.PI + 360) % 360));
      cham.setAttribute('aria-valuetext', huong(p));
    }
  }
  // ---- Chế độ nhẹ ----
  // Mức 0: đủ hình. Mức 1: hình thưa hơn, vệt ngắn. Mức 2: thưa nữa, bỏ vệt, bớt tiếng dội trong phòng, đệm âm thanh dày hơn.
  // Để tự động thì đoán theo số nhân và bộ nhớ, rồi canh lúc chạy: hình ra trễ hoài thì xuống nhẹ, lần mở sau rảnh máy thì thử trả lại một mức.
  function doanMuc() { const n = navigator.hardwareConcurrency || 4, m = navigator.deviceMemory || 8; return n <= 2 || m <= 2 ? 2 : n <= 4 || m <= 4 ? 1 : 0; }
  // Siêu nhẹ: không sân khấu, không vòng bay, không hiệu ứng. Hình chỉ vẽ lại khi có gì đổi, còn nhạc, 8D và lời vẫn chạy.
  const sieu = () => cd.nhe === 'sieu', canVe = () => !!hinh.onpointermove || VE.dang() || che === 'muoi' || !!CHE[che].ve; let veTinh = true;
  // Máy tính xách tay rút sạc thì xuống một mức, pin còn dưới 20% thì xuống hẳn. Điện thoại lúc nào cũng dùng pin nên chỉ tính khi pin thấp. Tiếng thì giữ nguyên, chỉ bớt hình.
  let pinMay = null, pin = 0;
  const mucMay = () => cd.nhe === 'bat' || sieu() ? 2 : cd.nhe === 'tat' ? 0 : cd.mucTu >= 0 ? Math.min(2, cd.mucTu) : doanMuc(), mucNhe = () => cd.nhe === 'tu' ? Math.min(2, mucMay() + pin) : mucMay();
  function xemPin(lucMo) {
    const cu = pin, b = pinMay; pin = !b || !cd.tietPin || b.charging ? 0 : b.level <= .2 ? 2 : matchMedia('(any-pointer: fine)').matches ? 1 : 0; if (pin === cu) return; if (lucMo) return datMuc();
    datMuc(); if (!cu && cd.nhe === 'tu') bao(pin === 2 ? T('Pin còn ít nên hình giảm bớt cho đỡ hao. Tiếng vẫn như cũ.') : T('Máy đang chạy bằng pin nên hình giảm bớt. Cắm sạc là đủ hình lại.'), T('Để đủ hình'), () => { cd.tietPin = false; luu(); xemPin(true); qt.caiDat.ve(); });
  }
  if (navigator.getBattery) navigator.getBattery().then(b => { pinMay = b; b.onchargingchange = b.onlevelchange = () => xemPin(); xemPin(true); }).catch(() => {});
  function datMuc() { document.documentElement.toggleAttribute('data-sieu', sieu()); veTinh = true; doKhung(); may?.gui?.({ nhe: mucMay() === 2 }); tab?.nguon.datDem?.(mucMay() === 2 ? .26 : .13); CHINH.veNhe(); qt.giao?.veRoi(); qt.kinh?.datBac(); }
  const canh = { truoc: 0, cho: 0, tre: 0, ton: 0, nang: 0, nhe: 0, thu: false, tu: performance.now() + 6000 };
  function canhMay(luc, ton) {
    const cach = luc - canh.truoc, dangNhin = document.hasFocus() && !document.hidden && cd.nhe === 'tu'; canh.truoc = luc;
    if (!dangNhin || luc < canh.tu || cach > 1000 || !canh.cho) { canh.nang = canh.nhe = canh.tre = canh.ton = 0; return; }
    canh.tre += (Math.max(0, cach - canh.cho) - canh.tre) * .06; canh.ton += (ton - canh.ton) * .06;
    const muc = mucNhe(), doi = m => { cd.mucTu = m; canh.nang = canh.nhe = 0; canh.tu = luc + 4000; luu(); datMuc(); };
    canh.nang = canh.tre > 45 || canh.ton > 9 ? canh.nang + cach : 0; canh.nhe = canh.tre < 22 && canh.ton < 3 ? canh.nhe + cach : 0;
    if (canh.nang > 3000 && muc < 2) doi(mucMay() + 1);
    else if (canh.nang > 8000 && !cd.hoiSieu) { cd.hoiSieu = true; luu(); bao(T('Máy đang nặng. Bật siêu nhẹ để chỉ giữ nhạc, lời và 8D?'), T('Bật'), () => { cd.nhe = 'sieu'; luu(); datMuc(); }, 12000); }
    else if (canh.nhe > 25000 && !pin && muc > doanMuc() && !canh.thu) { canh.thu = true; doi(muc - 1); }
  }

  // Đang nhìn sang cửa sổ khác thì canhMay ở trên không đo được, mà đó lại là lúc người nghe mở thêm thẻ. Nên đếm thẳng số lần loa bị thiếu tiếng.
  let hutCu = -1, hutDon = 0, hutTu = 0;
  setInterval(() => {
    const s = ctx?.playbackStats; if (!s || ctx.state !== 'running') { hutCu = -1; return; }
    const n = s.underrunEvents, them = hutCu < 0 ? 0 : n - hutCu; if (hutCu < 0) hutTu = performance.now() + 8000; hutCu = n;
    if (performance.now() < hutTu) return;                  // vài giây đầu máy nào cũng hụt chút ít
    hutDon = them ? hutDon + them : Math.max(0, hutDon - 1);
    if (hutDon < 4 || cd.nhe !== 'tu' || mucMay() === 2) return;
    hutDon = 0; cd.mucTu = Math.min(2, mucMay() + 1); canh.nang = canh.nhe = 0; canh.thu = true; luu(); datMuc();
  }, 3000);

  // Chỉ vẽ khi có thứ đang động. 30 hình mỗi giây là đủ mượt, lúc kéo tay, tự vẽ hay bắt muỗi thì vẽ hết cỡ.
  // Đang nhìn cửa sổ khác thì vẽ thưa một nửa. Mọi thứ đứng yên thì thôi hẳn, có gì đổi thì thuc() gọi dậy.
  let khuat = false, veToi = 0, henVe = 0, xinVe = 0;
  const dangDong = () => performance.now() < veToi || ctx?.state === 'running' || !!may?.tuFile || !!xa()?.chay && !xa().thang || !au.paused;
  function thuc(ms = 400) { veToi = Math.max(veToi, performance.now() + ms); veTinh = true; if (!xinVe && !khuat) { clearTimeout(henVe); xinVe = requestAnimationFrame(lap); } }
  function lap() {
    xinVe = 0; if (khuat || qt.kara?.dang || qt.manCho?.dang) return;      // karaoke, màn hình chờ phủ kín màn hình thì khỏi vẽ cái đầu bên dưới
    const luc = performance.now(); if (sieu() && !canVe()) { if (veTinh) { veTinh = false; ve(); } else tinTieng(); CHE[che].khung?.(); LOI.khung(); if (dangDong()) henVe = setTimeout(lap, 250); return; }
    ve(); CHE[che].khung?.(); LOI.khung(); qt.giao?.hoa(); canhMay(luc, performance.now() - luc);
    if (!dangDong()) { canh.cho = 0; return; }
    if (hinh.onpointermove || VE.dang() || che === 'muoi') { canh.cho = 0; xinVe = requestAnimationFrame(lap); } else henVe = setTimeout(() => { xinVe = requestAnimationFrame(lap); }, canh.cho = Math.max([20, 45, 62][mucNhe()], document.hasFocus() ? 0 : 55, pin ? 60 : 0));
  }
  for (const k of ['pointerdown', 'pointerup', 'keydown', 'input', 'change']) addEventListener(k, () => thuc(), { capture: true, passive: true });
  hinh.addEventListener('pointermove', e => { if (e.buttons) thuc(); }, { passive: true });
  app?.khiKhuat?.(co => { khuat = co; if (!co) thuc(); });   // cửa sổ thu nhỏ hay bị cất thì khỏi vẽ
  // Kéo tiếng đi bằng tay
  const dua = (x, z) => {
    const d = Math.hypot(x, z) || 1, k = d > 1 ? 1 / d : d < .3 ? .3 / d : 1;
    may?.datTay(x * k, z * k);
  };
  const duaChuot = e => { const r = hinh.getBoundingClientRect(); if (SAN.dung) return dua(...SAN.nguoc(e.clientX - r.left, e.clientY - r.top)); dua((e.clientX - r.left - cx) / P, (e.clientY - r.top - cy) / P); };
  hinh.onpointerdown = e => {
    if (VE.dang()) return VE.bam(e);
    if (CHE[che].ve) return CHE[che].bam?.(e);
    if (!cd.bat || e.button || (e.pointerType !== 'mouse' && e.target !== cham)) return;
    hinh.classList.add('keo');
    daKeo = au !== truc; veTruc();
    hinh.setPointerCapture(e.pointerId);
    hinh.onpointermove = duaChuot;
    moMay().then(() => hinh.onpointermove && duaChuot(e));
    if (may) duaChuot(e);
  };
  hinh.onpointerup = hinh.onpointercancel = () => {
    if (!hinh.onpointermove) return;
    hinh.onpointermove = null;
    hinh.classList.remove('keo');
    if (!dungXoay) may?.thaTay();
    thaBan(); doiTieng(true);   // thả chỗ khác thì bản dựng cũ không còn khớp
    if (au.paused && !tab) choNghi();
  };
  cham.onkeydown = async e => {
    const buoc = { ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10 }[e.key];
    if (!buoc) return;
    e.preventDefault();
    await moMay();
    if (!dungXoay) doiDung(true);
    const { p } = cacTieng()[0], a = Math.atan2(p.x, -p.z) + buoc * Math.PI / 180;
    dua(Math.sin(a), -Math.cos(a)); doiTieng();
    docT = 0;
  };

  // ================= Thêm file, thông báo =================
  const themFile = (...a) => DS.them(...a);
  for (const k of ['file', 'thuMuc']) $(k).onchange = e => { const f = [...e.target.files]; e.target.value = ''; themFile(f, k === 'thuMuc' ? f[0]?.webkitRelativePath.split('/')[0] : ''); };
  const trongMuc = async muc => {
    if (muc.isFile) return [await new Promise((ok, loi) => muc.file(ok, loi))];
    const doc = muc.createReader(), con = [];
    for (;;) {
      const lo = await new Promise((ok, loi) => doc.readEntries(ok, loi));
      if (!lo.length) break;
      con.push(...lo);
    }
    return (await Promise.all(con.map(trongMuc))).flat();
  };
  let sau = 0;
  const coFile = e => e.dataTransfer?.types.includes('Files');
  addEventListener('dragenter', e => { if (coFile(e)) { sau++; $('tha').hidden = false; } });
  addEventListener('dragleave', e => { if (coFile(e) && --sau <= 0) { sau = 0; $('tha').hidden = true; } });
  addEventListener('dragover', e => { if (coFile(e)) e.preventDefault(); });
  addEventListener('drop', async e => {
    if (!coFile(e)) return;
    e.preventDefault(); sau = 0; $('tha').hidden = true;
    const muc = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean), file = [...e.dataTransfer.files];
    const tm = muc.filter(m => m.isDirectory);
    themFile(tm.length ? (await Promise.all(muc.map(trongMuc))).flat() : file, tm.length === 1 && muc.length === 1 ? tm[0].name : '');
  });

  let henBao;
  // khong: việc làm khi từ chối. Màn hình hát phủ kín trang nên lúc đó phải báo ngay trên sân khấu mới thấy.
  function bao(chu, nut, lam, lau, khong) {
    clearTimeout(henBao); if (qt.kara?.dang) nut ? qt.kara.hoi(chu, nut, lam, lau || 8000, khong) : qt.kara.noi(chu);
    $('baoChu').textContent = chu;
    $('baoNut').hidden = !nut; $('baoNut').textContent = nut || '';
    $('baoNut').onclick = () => { $('bao').hidden = true; lam?.(); };
    $('bao').hidden = false;
    henBao = setTimeout(() => { $('bao').hidden = true; }, lau || (nut ? 8000 : 5000));
  }

  // ================= Các chế độ =================
  // Mỗi chế độ ở một file riêng, dùng chung bộ âm thanh, cái đầu và thanh phát qua qt.
  // ve: tự vẽ hình quanh đầu. khung: chạy mỗi khung hình. vao, roi: lúc mở và lúc rời.
  const qt = {
    $, cd, cdGoc, luu, app, laIOS, xoaHet, chinh: () => CHINH, bao, gio, toDay, kho, moMay, choNghi, banRon, chen, nghe, thoiNghe, hat: () => CHE.hat, daiNghe: () => daiNghe(), phat, dungNhac, dungMayNay, ngungTab, apTieng, veLuc, thoiXa: () => CHE.yt.thoi(), nhoDan, napKhach, boDang, veTruc, henDungNen, veThanh, veDs: () => veDs(), baiKe, daiBai, hetHang, hangPhat: hang, datLap: v => datLap(v), sapHet() { const x = xa(), d = x ? x.dai : daiBai(); return d > 0 && d - (x ? CHE.yt.luc() : lucBai()) < 60; },
    theKhoa, cacThe: nen ? [truc, nen] : thes, BAI_MAU, hinh, veDau, veHuong, huong, mauBen, elip, itChuyenDong, khung: () => ({ cx, cy, P }), khach: () => khach(), imNen: co => CHE.nen.im(co),
    thuc, hs, lucBai, datLuc, phatBai, boBai, doBai, theoNhip, datTo, giayBay, tocNay, giuToc, theoToc, cdLuu, boAm, soatAm, boRieng() { ghiRieng(); if (henRieng) ghiRieng(true); if (rieng) Object.assign(cd, rieng.chung); rieng = null; }, get dsPhat() { return dsPhat; }, doiDuongVe, banDung, luuDang, doiMau, datMuc, mucNhe, sieu, tinTieng, xemPin, coPin: () => !!pinMay, get pin() { return pin; }, boTheo() { if (dang?.yt) { clearTimeout(henYt); henYt = 0; dang = null; } }, hongYt: hongYtXa, nhoDai, keTiep, doiPhat, hen: () => HEN, nhacNen: () => CHE.nen, xuat: b => XUAT.moi(b), xuatLam: (...a) => XUAT.lam(...a), dua: (blob, ten) => XUAT.dua(blob, ten), tenFile: (...a) => XUAT.tenFile(...a), loi: () => LOI, anh: () => ANH, danhSach: () => DS, chung: () => CHE.chung, yt: () => CHE.yt, veChe: k => { if (che !== k || qt.dh.web) doiChe(k); }, doiChe: k => doiChe(k), get che() { return che; }, boTab() { for (const r of $('che').querySelectorAll('input')) r.checked = false; }, dongThem: () => CHINH.dong(), duaDiem: e => { const r = hinh.getBoundingClientRect(); return { x: (e.clientX - r.left - cx) / P, z: (e.clientY - r.top - cy) / P }; },
    get hangDoi() { return hangDoi; }, set hangDoi(v) { hangDoi = v; keChon = null; giuYt(); }, get xaDang() { return xa(); }, get cuaDs() { return cuaDs(); }, get webTin() { return tab ? webTin : null; }, get g() { return g; }, get truc() { return truc; }, set ds(v) { ds = v; },
    get ctx() { return ctx; }, get may() { return may; }, get dangMo() { return dangMo; }, get au() { return au; }, get dang() { return dang; }, get ds() { return ds; }, get tab() { return tab; }, get treChen() { return treChen; }, get dungXoay() { return dungXoay; }, coTab, layTab: () => layTab(),
  };
  let che = 'nhac';
  const CHE = { nhac: { ten: T('Nghe nhạc') } }, HEN = cheHen(qt), DS = cheDanhSach(qt), LOI = cheLoi(qt), CHINH = cheChinhThem(qt), VE = cheTuVe(qt), XUAT = cheXuat(qt), ANH = cheAnhBai(qt), SAN = qt.san = cheSan(qt); qt.dh = cheDieuHuong(qt);
  const veDs = () => { DS.ve(); CHE.yt?.veDs?.(); qt.tiep?.ve(); };
  // Trang web: mục Nghe từ là một nút, bấm vào hiện bảng chọn. Ứng dụng: YouTube là một mục riêng, còn nút Nghe từ nằm trên đầu trang.
  $('che').innerHTML = [['nhac', T('Nghe nhạc')], ['yt', app ? 'YouTube' : T('Nghe từ')], ['chung', T('Nghe chung')], ['nen', T('Tiếng nền')], ['hat', T('Tập hát')], ['muoi', T('Bắt muỗi')]].map(([k, t]) => {
    const trong = `<span><svg aria-hidden="true"><use href="#c-${k}"/></svg>${t}</span>`; return !app && k === 'yt' ? `<button type="button" id="che-yt" aria-haspopup="dialog">${trong}</button>` : `<label><input type="radio" name="che" id="che-${k}" value="${k}">${trong}</label>`;
  }).join('');
  qt.pip = app ? null : cuaSoNho(qt); qt.nguon = cheNguon(qt); qt.giao = cheGiao(qt);
  qt.kinh = cheKinh(qt); qt.caiDat = cheCaiDat(qt);
  Object.assign(CHE, { yt: cheYouTube(qt), nen: cheTiengNen(qt), hat: cheTapHat(qt), chung: cheNgheChung(qt), muoi: cheBatMuoi(qt) }); qt.truot = cheTruot(qt); const SP = qt.sp = choSpotify(qt), TIEP = qt.tiep = choPhatTiep(qt); qt.moSan = choMoSan(qt); qt.kara = cheKaraoke(qt); qt.baoThuc = cheBaoThuc(qt); qt.tong = choTongKet(qt); qt.suaBai = cheSuaBai(qt); qt.song = cheSongNhac(qt); qt.manCho = cheManCho(qt); qt.baoBai = baoBai; qt.theLoi = cheTheLoi(qt); qt.bangPhong = cheBangPhong(qt); qt.theoDau = cheTheoDau(qt); qt.nv = cheNhanVat(qt);
  function doiChe(k) {
    qt.dh.dongWeb(); qt.dh.ghi(k); const cu = che;
    if (k !== che) CHE[che].roi?.();
    che = k; document.body.dataset.che = k; for (const r of $('che').querySelectorAll('input')) r.checked = r.value === k;
    if (!app) k === 'yt' ? $('che-yt').setAttribute('aria-current', 'true') : $('che-yt').removeAttribute('aria-current');
    for (const e of document.querySelectorAll('[data-cho]')) e.hidden = !e.dataset.cho.split(' ').includes(k);
    CHINH.dong(); VE.thoi(); CHE[k].vao?.(); thuc(); qt.truot.sang(cu, k);
  }
  $('che').onchange = e => doiChe(e.target.value);
  if (!app) $('che-yt').onclick = () => qt.nguon.mo();
  // Điện thoại: thanh phát thu gọn thành một dòng, bấm vào tên bài thì mở đủ nút
  const moRong = co => { document.body.classList.toggle('mo-rong', co); $('moRong').setAttribute('aria-expanded', co); const c = co ? T('Thu gọn thanh phát') : T('Mở đủ nút'); $('moRong').title = c; $('moRong').setAttribute('aria-label', c); };
  $('moRong').onclick = () => moRong(!document.body.classList.contains('mo-rong')); moRong(false);
  document.querySelector('footer .bai').addEventListener('click', e => { if (!e.target.closest('button') && $('moRong').offsetParent) moRong(!document.body.classList.contains('mo-rong')); });
  $('phuDen').onclick = () => moRong(false); addEventListener('keydown', e => { if (e.key === 'Escape') moRong(false); });
  const theoLink = () => { if (CHE.chung.docLink()) { doiChe('chung'); CHE.chung.veTin(); } else if (CHE.yt.docLink()) doiChe('yt'); };
  addEventListener('hashchange', theoLink);

  // ================= Mở trang =================
  // phông chữ tải sau, mạng yếu hay mất mạng thì trang vẫn mở ngay
  const chu = $('phongChu'); chu.sheet ? chu.media = 'all' : chu.onload = () => { chu.media = 'all'; };
  ds = cd.mau ? [BAI_MAU] : [];
  veChinh(); veTronLap(); veBat(); veDs(); veThanh();
  doiChe('nhac'); theoLink(); CHE.chung.veTin(); CHE.yt.mo(); CHE.yt.datVolume(cd.volume);
  document.documentElement.toggleAttribute('data-sieu', sieu()); thuc(1500);
  const moKho = kho.mo().then(() => kho.tatCa()).then(cu => {
    ds = [...cu.sort((a, b) => a.stt - b.stt), ...ds.filter(b => !cu.some(c => c.id === b.id))];
    // mở lại đúng bài và đúng chỗ của lần trước, chưa phát vội
    let cho = null; try { cho = JSON.parse(localStorage.getItem('quanhtai.cho')); } catch { /* bỏ qua */ }
    const b = cho && ds.find(x => x.id === cho.id);
    if (b && !dang && !location.hash) { dang = b; dsPhat = String(cho.ds || ''); if (!b.yt) { baiThe = b; au.src = urlDang = URL.createObjectURL(b.blob); au.currentTime = +cho.luc || 0; } DS.xemBai(dsPhat); }
    veDs(); veThanh();
  }).catch(() => { if (app) bao(T('Chưa mở được danh sách nhạc. Bài hát vẫn còn trong máy, bạn đóng ứng dụng rồi mở lại nhé.'), '', null, 12000); });      // không có kho thì danh sách chỉ sống trong lần mở này
  if (app) moKho.then(() => app.khiMoFile(ds => themFile(ds.map(f => new File([f.duLieu], f.ten)))));
  // Dựng bài mẫu tốn máy, nên có người nghe mới dựng. Trong máy chưa có bài nào thì dựng ngay, vì chắc sẽ bấm nghe thử.
  if (cd.mau) moKho.then(() => { if (ds.length === 1) dungMau(); });
  setTimeout(dungMay, 300); moKho.then(qt.caiDat.moLai);

  addEventListener('pagehide', () => { nhoCho(); if (henRieng) ghiRieng(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) nhoCho(); else thuc(); });

  // Bản web đặt trên địa chỉ riêng: cất sẵn trang để mở được cả khi mất mạng, và chỉ cách đưa lên màn hình chính iPhone
  const trangRieng = !app && window.top === window && /^https?:$/.test(location.protocol);
  if (trangRieng) navigator.serviceWorker?.register('sw.js').catch(() => {});
  if (trangRieng && laIOS && !navigator.standalone) {
    let xem; try { xem = localStorage.getItem('quanhtai.cai'); } catch { /* bỏ qua */ }
    $('cai').hidden = !!xem;
    $('caiXong').onclick = () => { $('cai').hidden = true; try { localStorage.setItem('quanhtai.cai', '1'); } catch { /* bỏ qua */ } };
  }
}
