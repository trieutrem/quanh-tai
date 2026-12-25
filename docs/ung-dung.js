'use strict';
{
  const $ = id => document.getElementById(id);
  const truc = $('au');                    // thẻ audio đi qua bộ 8D trực tiếp
  let au = truc;                           // thẻ đang phát. Trên iPhone có lúc là nen, xem phần nghe khi khóa máy
  const app = window.ungDung;              // chỉ có khi chạy trong bản .exe (dong-goi/preload.js)
  const laIOS = !app && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const itChuyenDong = matchMedia('(prefers-reduced-motion: reduce)');

  // ================= Cài đặt nhớ lại giữa các lần mở =================
  const MAC_DINH = { kieu: 'tron', lop: 'cung', giay: 10, chieu: 1, rong: 60, vang: 30, bass: 0, phong: 'sankhau' };
  const cd = { ...MAC_DINH, giongHat: 20, volume: .85, bat: true, tron: false, lap: 'het', mau: true, ytBat: false, ytMa: '', ytThe: '', ytNoi: '' };   // yt: ghép điện thoại với máy tính, xem nghe-youtube.js
  try {
    const cu = JSON.parse(localStorage.getItem('quanhtai.caidat') || '{}');
    for (const k in cd) if (typeof cu[k] === typeof cd[k]) cd[k] = cu[k];
    if (!KIEU_BAY[cd.kieu]) cd.kieu = 'tron';
    if (!PHONG[cd.phong]) cd.phong = 'sankhau';
    if (!LOP[cd.lop]) cd.lop = 'cung';
  } catch { /* trình duyệt chặn lưu thì dùng mặc định */ }
  const luu = () => { try { localStorage.setItem('quanhtai.caidat', JSON.stringify(cd)); } catch { /* bỏ qua */ } doiTieng(); };
  if (laIOS) { cd.volume = 1; document.documentElement.classList.add('ios'); }   // iPhone chỉ cho chỉnh to nhỏ bằng nút bên hông

  // ================= Kho bài hát trong trình duyệt (IndexedDB) =================
  const kho = {
    db: null,
    mo() {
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
    ghi(b) { const { id, ten, caSi, dai, stt, blob, hat } = b; return this.lam('readwrite', s => s.put({ id, ten, caSi, dai, stt, blob, hat })); },   // hat: tông và đoạn lặp lúc tập hát
    xoa(id) { return this.lam('readwrite', s => s.delete(id)); },
  };

  // ================= Bộ âm thanh =================
  let ctx, may, dangMo, canChay, henNghi, henNoi, cua, treChen = 0;               // cua: mọi thứ nhạc đi qua đây rồi mới vào bộ 8D
  const banRon = new Set();                // thứ khác ngoài nhạc cũng đang cần bộ âm thanh: tiếng nền, con muỗi
  function dungMay() {                     // dựng sẵn lúc mở trang, để bấm phát là có tiếng ngay
    if (ctx) return;
    // đệm 80 ms: máy yếu vẫn không hụt tiếng, mà kéo tay vẫn thấy tiếng đi theo
    ctx = new AudioContext({ latencyHint: .08, sampleRate: 48000 });
    const nguon = ctx.createMediaElementSource(truc);
    cua = ctx.createGain();
    // Rút tai nghe, đổi loa hay driver trục trặc thì trình duyệt tự dừng bộ âm thanh. Đang nghe thì nối lại.
    ctx.onstatechange = () => { clearTimeout(henNoi); if (chuyenGoc()) return; if (ctx.state !== 'running' && canNghe()) henNoi = setTimeout(noiLai, 300); };
    dangMo = taoMay(ctx, cd).then(m => {
      may = m; nguon.connect(cua).connect(m.input);
      if (m instanceof MayDuPhong) $('lop').hidden = $('lop').previousElementSibling.hidden = true;   // bộ dự phòng không tách được giọng
      if (!canChay) ctx.suspend();
    });
  }
  // Chen thêm một bộ xử lý trước bộ 8D (đổi tông khi tập hát), nut = null là bỏ ra
  function chen(nut, tre = 0) {
    cua.disconnect(); treChen = nut ? tre : 0;
    nut ? cua.connect(nut).connect(may.input) : cua.connect(may.input);
  }
  const canNghe = () => (au === truc && !au.paused) || !!tab || banRon.size > 0;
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
  let daCuon = null, ds = [], dang = null, lichSu = [], urlDang = null;
  const BAI_MAU = { id: 'mau', ten: 'Bài mẫu', caSi: 'Nghe thử hiệu ứng', dai: 0, stt: -1, blob: null };

  const gio = s => {
    if (!isFinite(s) || s < 0) s = 0;
    s = Math.floor(s);
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, g = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${g}` : `${m}:${g}`;
  };

  function veDs() {
    const nut = (cls, nhan) => { const b = document.createElement('button'); b.className = cls; if (nhan) b.setAttribute('aria-label', nhan); return b; };
    $('ds').replaceChildren(...ds.map(b => {
      const li = document.createElement('li');
      const mo = nut('mo'), ten = document.createElement('b'), ca = document.createElement('small'), t = document.createElement('time');
      ten.textContent = b.ten; ca.textContent = b.caSi || ''; t.textContent = b.dai ? gio(b.dai) : '';
      mo.append(ten, t); if (b.caSi) mo.append(ca);
      mo.onclick = () => b === dang && !tab && !xa() ? doiPhat() : phatBai(b);
      if (b === dang && !tab && !xa()) { li.className = 'dang'; mo.setAttribute('aria-current', 'true'); }
      const x = nut('xoa', `Bỏ ${b.ten} khỏi danh sách`);
      x.innerHTML = '<svg aria-hidden="true"><use href="#i-bo"/></svg>';
      x.onclick = () => boBai(b);
      li.append(mo, x);
      return li;
    }));
    const that = ds.filter(b => b !== BAI_MAU).length;
    $('dem').textContent = that ? `${that} bài` : '';
    $('trong').hidden = that > 0;
    if (dang !== daCuon) { daCuon = dang; $('ds').querySelector('.dang')?.scrollIntoView({ block: 'nearest' }); }
  }

  async function phatBai(b) {
    if (khach()) return bao('Bạn đang nghe chung. Rời phòng rồi mới mở nhạc của mình được.');
    CHE.yt.thoi();
    if (tab) ngungTab();
    const sanCo = timBan(b);
    const chayNgam = !!nen && document.hidden;            // sang bài lúc đang khóa máy
    if (!sanCo && !chayNgam) moMay();
    if (dang && dang !== b) lichSu.push(dang);
    dang = b; keChon = null;
    if (nen) { nen.pause(); if (sanCo) truc.pause(); }
    veDs(); veThanh();
    if (b === BAI_MAU && !b.blob) { $('caSi').textContent = 'Đang chuẩn bị bài mẫu'; await dungMau(); }
    if (dang !== b) return;
    if (CHE.chung.chuPhong()) { au.pause(); await CHE.chung.cho(b); if (dang !== b) return; }   // đợi bạn bè trong phòng nhận xong bài
    if (urlDang) URL.revokeObjectURL(urlDang);
    urlDang = URL.createObjectURL(b.blob);
    henDungNen(800);
    if (sanCo || chayNgam) return phatNen(sanCo || { url: urlDang, bai: b, goc: true }, 0);
    au = truc;
    au.src = urlDang;
    au.currentTime = 0;
    if (nen && !dungXoay) may?.gui?.({ pha: 0, lech: 0 });  // bản dựng trước cho bài sau cũng bay từ góc 0, nên lúc chuyển không nhảy chỗ
    await phat();
  }

  // Nghe chung: nạp bài chủ phòng gửi, chưa phát vội, nghe-chung.js canh đúng giây rồi mới phát
  function napKhach(b) {
    nen?.pause(); truc.pause();
    if (urlDang) URL.revokeObjectURL(urlDang);
    dang = b; keChon = null; au = truc; au.src = urlDang = URL.createObjectURL(b.blob);
    veDs(); veThanh(); henDungNen(800);
  }
  const khach = () => CHE.chung.khach();
  const xa = () => CHE.yt?.xa();           // điện thoại đang nghe YouTube qua máy tính: { ten, caSi, chay, dai, tin }, không thì null
  function boDang() { henDungNen(0); nen?.pause(); au = truc; au.pause(); au.removeAttribute('src'); au.load(); dang = null; veThanh(); }
  function dungMayNay() { if (tab) app ? webTin?.chay && app.lamWeb('dung') : ngungTab(); if (!au.paused) au.pause(); }
  function dungNhac() { if (xa()?.chay) CHE.yt.lam('dung'); dungMayNay(); }
  // Hết giờ hẹn tắt: nhỏ dần rồi dừng, và trả lại âm lượng cho lần nghe sau
  function nhoDan(giay) {
    if (!may) return;
    banRon.add('tat'); may.volume.gain.setTargetAtTime(0, ctx.currentTime, giay / 5);
    setTimeout(() => { dungNhac(); banRon.delete('tat'); may.volume.gain.cancelScheduledValues(ctx.currentTime); may.datVolume(cd.volume); choNghi(); }, giay * 1000);
  }

  let mauDangDung;
  function dungMau() {
    return mauDangDung ??= dungBaiMau().then(blob => { BAI_MAU.blob = blob; BAI_MAU.dai = (blob.size - 44) / 4 / 44100; veDs(); });
  }

  async function phat() {
    if (au === truc) await moMay();
    try { await au.play(); }
    catch (e) { if (e.name !== 'AbortError' && e.name !== 'NotSupportedError') bao('Trình duyệt chưa cho phát. Bấm nút phát thêm lần nữa.'); }
  }
  function doiPhat() {
    if (khach()) return CHE.chung.doiPhat();
    if (xa()) return CHE.yt.lam(xa().chay ? 'dung' : 'chay');
    if (tab) return app ? app.lamWeb('phat') : ngungTab();
    if (!dang) return ds.length ? phatBai(ds[0]) : $('file').click();
    au.paused ? phat() : au.pause();
  }

  function keTiep(tuDong) {
    if (khach()) return;
    if (xa()) return CHE.yt.lam('nexttrack');
    if (tab) return app?.lamWeb('nexttrack');
    if (!ds.length) return;
    if (tuDong && cd.lap === 'mot') { au.currentTime = 0; return phat(); }
    const b = baiKe();
    if (!cd.tron && tuDong && cd.lap === 'khong' && ds.indexOf(b) === 0) return choNghi();
    phatBai(b);
  }
  // Bài sẽ phát sau bài này. Trộn bài thì chọn một lần rồi giữ, để còn dựng sẵn được.
  let keChon = null;
  function baiKe() {
    if (!cd.tron || ds.length < 2) return ds[(ds.indexOf(dang) + 1) % ds.length];
    if (!ds.includes(keChon) || keChon === dang) {
      const gan = lichSu.slice(-Math.floor(ds.length / 2)), con = ds.filter(b => b !== dang && !gan.includes(b));
      keChon = con[Math.floor(Math.random() * con.length)] || ds.find(b => b !== dang);
    }
    return keChon;
  }
  function lui() {
    if (khach()) return;
    if (xa()) return CHE.yt.lam('previoustrack');
    if (tab) return app?.lamWeb('previoustrack');
    if (!dang) return;
    if (au.currentTime > 3) { au.currentTime = 0; return; }
    let b;
    while ((b = lichSu.pop()) && !ds.includes(b));
    if (!b) b = ds[(ds.indexOf(dang) - 1 + ds.length) % ds.length];
    if (!b) return;
    phatBai(b).catch(() => {});
    lichSu.pop();                          // lùi thì không tính là đã nghe thêm
  }

  function boBai(b) {
    const i = ds.indexOf(b);
    ds.splice(i, 1);
    if (b === BAI_MAU) { cd.mau = false; luu(); } else kho.xoa(b.id).catch(() => {});
    if (b === dang) boDang();
    veDs();
    bao(`Đã bỏ ${b.ten}.`, 'Hoàn tác', () => {
      ds.splice(i, 0, b);
      if (b === BAI_MAU) { cd.mau = true; luu(); } else kho.ghi(b).catch(() => {});
      veDs();
    });
  }

  const doDai = blob => new Promise(ok => {
    const a = new Audio(), u = URL.createObjectURL(blob);
    const xong = v => { URL.revokeObjectURL(u); clearTimeout(h); ok(v); };
    const h = setTimeout(() => xong(0), 8000);
    a.preload = 'metadata';
    a.onloadedmetadata = () => xong(isFinite(a.duration) ? a.duration : 0);
    a.onerror = () => xong(-1);
    a.src = u;
  });

  async function themFile(files) {
    navigator.storage?.persist?.().catch(() => {});       // xin trình duyệt đừng tự dọn nhạc đã thêm
    const nhac = [...files].filter(f => /^(audio\/|video\/(mp4|webm))/.test(f.type) || /\.(mp3|m4a|aac|flac|ogg|opus|wav|webm|mp4)$/i.test(f.name));
    if (!nhac.length) return bao('Không thấy file nhạc nào. Thử MP3, M4A, WAV, OGG hoặc FLAC.');
    let them = 0, dau = null, luuDuoc = true;
    const hong = [];
    let stt = Math.max(0, ...ds.map(b => b.stt)) + 1;
    for (const f of nhac) {
      const dai = await doDai(f);
      if (dai < 0) { hong.push(f.name); continue; }
      const the = await docThe(f).catch(() => ({}));
      const b = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        ten: the.ten || f.name.replace(/\.[^.]+$/, ''), caSi: the.caSi || '', dai, stt: stt++, blob: f,
      };
      ds.push(b); dau ??= b; them++;
      veDs();
      await kho.ghi(b).catch(() => { luuDuoc = false; });
    }
    if (hong.length) bao(`Trình duyệt không đọc được ${hong.length > 1 ? `${hong.length} file, trong đó có ${hong[0]}` : hong[0]}. File có thể bị hỏng, thử tải lại bản khác.`);
    else if (!luuDuoc) bao('Đã thêm, nhưng trình duyệt không cho lưu. Lần sau mở lại bạn cần thêm lại file.');
    else bao(`Đã thêm ${them} bài.`);
    if (dau && au.paused && !tab && !xa()) phatBai(dau);
  }

  // Đọc tên bài, ca sĩ từ thẻ ID3v2 ở đầu file MP3
  async function docThe(f) {
    const d = new Uint8Array(await f.slice(0, 262144).arrayBuffer());
    if (d[0] !== 73 || d[1] !== 68 || d[2] !== 51) return {};
    const bv = d[3], het = Math.min(d.length, 10 + (d[6] << 21 | d[7] << 14 | d[8] << 7 | d[9]));
    const kq = {};
    let i = 10;
    if (d[5] & 64 && bv > 2) i += bv === 4 ? (d[10] << 21 | d[11] << 14 | d[12] << 7 | d[13]) : 4 + (d[10] << 24 | d[11] << 16 | d[12] << 8 | d[13]);
    while (i + 10 < het && d[i]) {
      const n = bv === 2 ? 3 : 4, ma = String.fromCharCode(...d.subarray(i, i + n));
      const s = bv === 2 ? d[i + 3] << 16 | d[i + 4] << 8 | d[i + 5]
        : bv === 4 ? d[i + 4] << 21 | d[i + 5] << 14 | d[i + 6] << 7 | d[i + 7]
          : (d[i + 4] << 24 | d[i + 5] << 16 | d[i + 6] << 8 | d[i + 7]) >>> 0;
      i += bv === 2 ? 6 : 10;
      if (s < 1 || i + s > d.length) break;
      const o = { TIT2: 'ten', TT2: 'ten', TPE1: 'caSi', TP1: 'caSi' }[ma];
      if (o) kq[o] = new TextDecoder(['windows-1252', 'utf-16', 'utf-16be', 'utf-8'][d[i]] || 'utf-8').decode(d.subarray(i + 1, i + s)).replace(/\0+$/, '').replace(/\0+/g, ', ').trim();
      i += s;
    }
    return kq;
  }

  // ================= iPhone, iPad: nghe khi khóa máy =================
  // Khóa máy thì iOS hay tắt bộ xử lý trực tiếp, còn file phát bằng thẻ audio thường thì chạy tiếp. Nên phát trực tiếp trước cho có
  // tiếng ngay, trong lúc đó dựng cả bài thành file 8D (dung-san.js) rồi chuyển sang file. Chỉnh tiếng thì quay về bộ trực tiếp và dựng lại.
  const nen = laIOS ? new Audio() : null, tho = new DungSan(), DAI_NHAT = 720;
  let banNen = null, cacBan = [], henDung, dangDung = null, daMoKhoa = false;
  if (laIOS && navigator.audioSession) navigator.audioSession.type = 'playback';   // gạt nút im lặng vẫn có tiếng

  const cachChinh = () => [cd.kieu, cd.lop, cd.giay, cd.chieu, cd.rong, cd.vang, cd.bass, cd.phong, dungXoay && may?.tay ? [may.tay.x.toFixed(2), may.tay.z.toFixed(2)] : dungXoay].join();
  const timBan = b => nen && !CHE.hat.dang() && (cd.bat ? cacBan.find(x => x.bai === b && x.cach === cachChinh()) : null);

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
    if (dangDung && !(dangDung.bai === dang && dangDung.cach === cachChinh())) tho.huy();   // đang dựng đúng bài này thì để dựng nốt
    henDung = setTimeout(dungNen, cho);
  }
  async function layBan(b, bao) {
    if (b === BAI_MAU && !b.blob) await dungMau();
    const co = timBan(b); if (co) return co;
    const cach = cachChinh();
    if (dangDung?.bai === b && dangDung.cach === cach) { dangDung.bao = bao; return dangDung.hua; }
    const viec = dangDung = { bai: b, cach, bao };
    viec.hua = dungBan(b, cach, p => viec.bao?.(p)).finally(() => { if (dangDung === viec) dangDung = null; });
    return viec.hua;
  }
  async function dungBan(b, cach, bao) {
    // góc bay lúc bài ở giây 0, tính ngược từ góc đang nghe, để lúc chuyển tiếng không nhảy chỗ
    const v = dungXoay ? 0 : cd.chieu / cd.giay, dangNghe = b === dang && au === truc;
    const tu = dangNghe || dungXoay ? { pha: (may.tin.pha || 0) - v * truc.currentTime, lech: may.tin.lech || 0 } : { pha: 0, lech: 0 };
    if (dungXoay && may.tay) tu.tay = { ...may.tay };
    const kq = await tho.dung(b.blob, { ...cd, dung: dungXoay }, tu, bao);
    const ban = { bai: b, cach, v, pha: tu.pha, lech: tu.lech, vet: kq.vet, dai: kq.dai, url: URL.createObjectURL(kq.blob) };
    cacBan.push(ban);
    cacBan = cacBan.filter(x => { const giu = x === ban || x === banNen || x.bai === dang && x.cach === cach; if (!giu) URL.revokeObjectURL(x.url); return giu; });
    return ban;
  }
  async function dungNen() {
    const b = dang;
    if (!b?.blob || !(may instanceof May8D) || CHE.hat.dang()) return chuNen('');
    if (!cd.bat) { chuNen(''); return chuyenNen({ url: urlDang, bai: b, tat: true }); }
    try {
      if (au === nen && banNen.goc && document.hidden) chuNen('');   // đang khóa máy và nghe tạm bản gốc: lo cho bài sau trước
      else if (b.dai > DAI_NHAT) chuNen('Bài dài hơn 12 phút nên khóa máy sẽ nghe bản gốc.');
      else {
        const ban = await layBan(b, p => chuNen(`Đang chuẩn bị bản 8D để nghe khi khóa máy, ${Math.round(p * 100)}%.`));
        if (dang !== b) return;
        await chuyenNen(ban);
        chuNen(au === nen && !banNen.goc ? 'Khóa máy hay mở ứng dụng khác vẫn nghe tiếp 8D.' : '');
      }
      const ke = cd.lap === 'mot' || khach() ? null : baiKe();
      if (ke && ke !== b && !(ke.dai > DAI_NHAT)) await layBan(ke).catch(() => {});   // bài sau hỏng thì tới lúc phát nó mới báo
    } catch (e) { if (e.name !== 'AbortError') chuNen('Máy không dựng được bản 8D cho bài này, khóa máy sẽ nghe bản gốc.'); }
  }

  const sanSang = a => a.readyState ? null : new Promise(ok => { for (const k of ['loadedmetadata', 'error']) a.addEventListener(k, ok, { once: true }); setTimeout(ok, 5000); });
  const doi = ms => new Promise(ok => setTimeout(ok, ms));
  // Đang nghe trực tiếp thì chuyển sang file, đúng chỗ đang nghe. Loa có khi mất một hai giây mới nhận thêm luồng tiếng, nên phát
  // đoạn im lặng cuối file trước, thấy nó chạy thật rồi mới nhảy về đúng chỗ và tắt bộ trực tiếp.
  async function chuyenNen(ban) {
    const cu = () => au !== truc || dang !== ban.bai || !!hinh.onpointermove || ban.huy || (ban.tat ? cd.bat : !cd.bat || ban.cach !== cachChinh());
    const hong = () => cu() || nen.src !== ban.url;
    const chayThat = async (tu, them, lau) => { for (const het = performance.now() + lau; performance.now() < het && nen.currentTime < tu + them && !hong();) await doi(15); };
    if (cu()) return;                      // thẻ nen có thể đang phát thứ khác, đừng đụng vào
    nen.pause(); nen.src = ban.url; nen.load(); await sanSang(nen);
    if (hong()) return;
    nen.currentTime = ban.dai ? ban.dai + .1 : truc.currentTime;
    if (!truc.paused) {
      try { await nen.play(); } catch { return; }          // không cho phát thì cứ nghe trực tiếp tiếp
      await chayThat(nen.currentTime, .15, 6000);
      for (let i = 0, bu = 0; i < 2 && !hong(); i++) {      // bộ trực tiếp ra loa trễ khoảng 0,1 giây, canh cho trùng
        const t = nen.currentTime = Math.max(0, truc.currentTime - .1 + bu);
        await chayThat(t, .03, 800);
        const lech = truc.currentTime - .1 - nen.currentTime;
        if (Math.abs(lech) < .06) break;
        bu += lech;
      }
      if (hong()) return au === truc && nen.pause();
      if (truc.paused) nen.pause();
    }
    if (truc.paused) nen.currentTime = truc.currentTime;
    banNen = ban; au = nen; truc.pause();
    veThanh(); choNghi();
  }
  async function phatNen(ban, luc) {
    banNen = ban; au = nen; truc.pause();
    nen.src = ban.url; nen.currentTime = luc;
    veThanh();
    await phat();
  }
  // Quay về bộ trực tiếp, giữ nguyên chỗ đang nghe. Bộ trực tiếp chạy rồi mới tắt file.
  let dangVe = null, daKeo = false;
  const veTruc = () => !nen || au !== nen ? null : dangVe ??= (async () => {
    const b = dang, hong = () => au !== nen || dang !== b;
    try {
      if (truc.src !== urlDang) truc.src = urlDang;
      const mo = nen.paused ? null : moMay().then(() => Promise.race([ctx.resume().catch(() => {}), doi(3000)]));
      await Promise.all([mo, sanSang(truc)]);
      if (hong()) return;
      const luc = nen.currentTime, chay = !nen.paused;
      if (banNen.vet && !daKeo) may.gui({ pha: banNen.pha + banNen.v * luc, lech: banNen.lech });   // bay tiếp từ đúng chỗ đang ở
      truc.currentTime = luc;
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
    if (buoc || !banNen || banNen.goc || !!banNen.tat === cd.bat || (cd.bat && banNen.cach !== cachChinh())) veTruc();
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
    if (au !== nen || !banNen?.goc || !cd.bat) return;
    const ban = timBan(dang);
    if (ban) phatNen(ban, nen.currentTime); else { veTruc(); henDungNen(); }
  });

  // ================= Lấy tiếng từ tab khác =================
  let tab = null, webTin = null;           // webTin: trang nhạc trong cửa sổ web đang phát gì (chỉ bản .exe)
  async function layTab() {
    if (tab) return ngungTab();
    if (khach()) return bao('Bạn đang nghe chung. Rời phòng rồi mới mở nhạc của mình được.');
    let luong;
    try {
      luong = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'browser', frameRate: 1 },
        audio: { suppressLocalAudioPlayback: true, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        systemAudio: 'exclude', selfBrowserSurface: 'exclude', surfaceSwitching: 'include',
      });
    } catch (e) {
      if (e.name !== 'NotAllowedError') bao('Trình duyệt này không cho lấy tiếng từ tab. Dùng Chrome hoặc Edge trên máy tính.');
      return;
    }
    const tieng = luong.getAudioTracks()[0], hinh = luong.getVideoTracks()[0];
    const loai = hinh?.getSettings().displaySurface;
    if (!tieng || (loai && loai !== 'browser')) {
      luong.getTracks().forEach(t => t.stop());
      return bao(tieng ? 'Hãy chọn một thẻ trình duyệt, không chọn cửa sổ hay cả màn hình.' : 'Chưa có tiếng. Bấm lại, chọn thẻ đang phát nhạc và bật chia sẻ âm thanh của thẻ.');
    }
    au.pause();
    await moMay();
    const nguon = ctx.createMediaStreamSource(new MediaStream([tieng]));
    nguon.connect(cua);
    tab = { luong, nguon };
    tieng.onended = () => tab?.luong === luong && ngungTab();
    veDs(); veThanh(); CHE.yt.nhat(webTin);
  }
  function ngungTab() {
    if (!tab) return;
    const { luong, nguon } = tab;
    tab = webTin = null;
    nguon.disconnect();
    luong.getTracks().forEach(t => t.stop());
    app?.dongWeb();
    choNghi(); veDs(); veThanh(); CHE.yt.dut();
  }
  const coQuyen = () => { try { return document.featurePolicy?.allowsFeature('display-capture') ?? true; } catch { return true; } };
  $('layTab').hidden = !app && (!navigator.mediaDevices?.getDisplayMedia || !coQuyen() || matchMedia('(pointer: coarse)').matches);
  // Bản .exe: chọn trang nhạc trong menu, trang mở ở cửa sổ riêng rồi main.js gọi layTab
  $('layTab').onclick = () => app && !tab ? app.chonWeb() : layTab();
  let dangLay;
  $('hienWeb').onclick = () => app.hienWeb();
  app?.khiWebTin(t => { const cu = webTin; webTin = t; if (tab && !(cu && cu.ten === t.ten && cu.caSi === t.caSi && cu.chay === t.chay)) veThanh(); CHE.yt.nhat(t); });
  app?.khiLam(viec => viec !== 'phat' ? keTiep(false) : au.paused && !tab && CHE.nen.dangBat().length ? CHE.nen.tatHet() : doiPhat());   // bấm từ biểu tượng cạnh đồng hồ
  app?.khiCoBanMoi(({ ban, tay }) => {
    $('moiChu').textContent = tay ? `Đã có bản ${ban}. Bản chạy ngay không tự cập nhật được, bạn tải file mới về dùng nhé.` : `Đã tải xong bản ${ban}. Cập nhật thì ứng dụng tắt một lát rồi tự mở lại.`;
    $('moiCai').textContent = tay ? 'Mở trang tải' : 'Cập nhật';
    $('moi').hidden = false;
  });
  $('moiCai').onclick = () => { $('moi').hidden = true; app.capNhat(); };
  $('moiSau').onclick = () => { $('moi').hidden = true; };
  if (app) window.layTab = async () => { if (!tab) await (dangLay ??= layTab().finally(() => { dangLay = null; })); };

  // ================= Thanh phát =================
  let dangTua = false;
  const toDay = r => r.style.setProperty('--p', `${(r.value - r.min) / (r.max - r.min) * 100}%`);

  function veThanh() {
    CHE.hat?.xemBai();
    const x = xa(), chay = x ? x.chay : tab ? !app || !!webTin?.chay : !au.paused;
    $('phat').innerHTML = `<svg aria-hidden="true"><use href="#i-${chay ? 'dung' : 'phat'}"/></svg>`;
    const nhan = tab && !app ? 'Ngừng lấy tiếng' : chay ? 'Tạm dừng' : 'Phát';
    $('phat').setAttribute('aria-label', nhan); $('phat').title = nhan;
    $('ten').textContent = x ? x.ten : tab ? (app ? webTin?.ten || 'Đang nghe từ cửa sổ web' : 'Đang lấy tiếng từ tab khác') : dang ? dang.ten : 'Chưa phát bài nào';
    $('caSi').textContent = x ? (x.dangMo || x.cho ? 'Máy tính đang mở bài' : x.caSi) : tab ? (app ? webTin?.caSi || 'Chọn bài ở cửa sổ web' : 'Phát, dừng nhạc ở tab bên kia') : dang ? dang.caSi : 'Bấm phát để nghe bài mẫu';
    if (!x && !dang && !ds.includes(BAI_MAU)) $('caSi').textContent = ds.length ? '' : 'Thêm nhạc để bắt đầu';
    $('layTab').textContent = tab ? 'Ngừng lấy tiếng' : app ? 'Nghe từ YouTube, web' : 'Lấy tiếng từ tab khác';
    $('layTab').setAttribute('aria-pressed', !!tab);
    $('hienWeb').hidden = !app || !tab;
    app?.baoPhat(!tab && (!au.paused || banRon.has('nen')));
    $('tua').disabled = x ? !x.dai : !!tab || !dang || khach();
    $('truoc').disabled = $('sau').disabled = !x && ((!!tab && !app) || khach());
    document.title = x && chay ? `${x.ten} | Quanh tai` : chay && dang && !tab ? `${dang.ten} | Quanh tai` : 'Quanh tai';
    veLuc();
    if ('mediaSession' in navigator) {
      const nenDang = au.paused && !tab && !x ? CHE.nen.dangBat() : [];
      navigator.mediaSession.metadata = x ? new MediaMetadata({ title: x.ten, artist: x.caSi, artwork: x.id ? [{ src: `https://i.ytimg.com/vi/${x.id}/mqdefault.jpg`, sizes: '320x180', type: 'image/jpeg' }] : [] }) : nenDang.length ? new MediaMetadata({ title: nenDang.join(', '), artist: 'Quanh tai' }) : dang && !tab ? new MediaMetadata({ title: dang.ten, artist: dang === BAI_MAU ? 'Quanh tai' : dang.caSi }) : null;
      navigator.mediaSession.playbackState = chay || nenDang.length ? 'playing' : 'paused';
      if (x) try { x.dai ? navigator.mediaSession.setPositionState({ duration: x.dai, position: CHE.yt.luc(), playbackRate: 1 }) : navigator.mediaSession.setPositionState(); } catch { /* bỏ qua */ }
      else if (nen && dang && daiBai()) try { navigator.mediaSession.setPositionState({ duration: daiBai(), position: Math.min(au.currentTime, daiBai()), playbackRate: 1 }); } catch { /* bỏ qua */ }
    }
  }
  const daiBai = () => (au === nen && banNen?.dai) || (isFinite(au.duration) && au.duration) || dang?.dai || 0;
  function veLuc() {
    const x = xa(), d = x ? x.dai : tab ? 0 : daiBai(), luc = x ? CHE.yt.luc() : tab ? 0 : au.currentTime;
    $('tua').max = d || 1;
    if (!dangTua) $('tua').value = luc;
    $('luc').textContent = gio(dangTua ? +$('tua').value : luc);
    $('dai').textContent = gio(d);
    $('tua').setAttribute('aria-valuetext', `${$('luc').textContent} trên ${$('dai').textContent}`);
    toDay($('tua'));
  }

  for (const a of nen ? [truc, nen] : [truc]) {
    const khi = lam => () => { if (a === au && !(IM && a.src === IM)) lam(); };
    a.onplay = khi(() => { if (a === truc) clearTimeout(henNghi); veThanh(); });
    a.onpause = khi(() => { veThanh(); choNghi(); });
    a.ontimeupdate = a.onloadedmetadata = khi(() => { if (a === nen && !a.paused && banNen.dai && a.currentTime >= banNen.dai) return keTiep(true); veLuc(); });   // sau đó chỉ còn đoạn im lặng
    a.onended = khi(() => keTiep(true));
    a.onerror = khi(() => { if (dang && a.getAttribute('src')) bao(`Không phát được ${dang.ten}. File hỏng hoặc trình duyệt không hỗ trợ định dạng này.`); });
  }

  $('phat').onclick = doiPhat;
  $('sau').onclick = () => keTiep(false);
  $('truoc').onclick = lui;
  $('tua').oninput = () => { dangTua = true; veLuc(); };
  $('tua').onchange = () => { if (xa()) CHE.yt.tua(+$('tua').value); else if (dang) au.currentTime = +$('tua').value; dangTua = false; veLuc(); };

  const veTronLap = () => {
    $('tron').setAttribute('aria-pressed', cd.tron);
    const t = { het: 'cả danh sách', mot: 'một bài', khong: 'tắt' }[cd.lap] || 'tắt';
    $('lap').setAttribute('aria-label', `Lặp lại: ${t}`); $('lap').title = `Lặp lại: ${t}`;
    $('lap').classList.toggle('co', cd.lap !== 'khong');
    $('lap1').hidden = cd.lap !== 'mot';
  };
  $('tron').onclick = () => { cd.tron = !cd.tron; veTronLap(); luu(); };
  $('lap').onclick = () => { cd.lap = { het: 'mot', mot: 'khong', khong: 'het' }[cd.lap] || 'het'; veTronLap(); luu(); };

  $('bat').onclick = () => { cd.bat = !cd.bat; may?.datBat(cd.bat); veBat(); luu(); };
  const veBat = () => $('bat').setAttribute('aria-checked', cd.bat);

  if ('mediaSession' in navigator) {
    const ms = navigator.mediaSession;
    for (const [a, f] of [['play', () => khach() ? CHE.chung.doiPhat() : xa() ? CHE.yt.lam('chay') : phat()], ['pause', () => xa() ? CHE.yt.lam('dung') : au.paused && CHE.nen.dangBat().length ? CHE.nen.tatHet() : khach() ? CHE.chung.doiPhat() : au.pause()], ['nexttrack', () => keTiep(false)], ['previoustrack', lui], ['seekto', e => { if (xa()) CHE.yt.tua(e.seekTime); else if (!khach()) au.currentTime = e.seekTime; }]])
      try { ms.setActionHandler(a, f); } catch { /* trình duyệt cũ */ }
  }

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const o = e.target;
    if (CHE[che].phim?.(e)) return;
    if (e.code === 'Space' && !o.closest('button, input:not([type=range]), label')) { e.preventDefault(); doiPhat(); }
    if (o !== document.body || !dang || tab || xa() || khach()) return;
    if (e.key === 'ArrowRight') au.currentTime = Math.min(daiBai(), au.currentTime + 5);
    if (e.key === 'ArrowLeft') au.currentTime = Math.max(0, au.currentTime - 5);
  });

  // ================= Bảng chỉnh tiếng =================
  const vetTich = [[], []];     // mỗi tiếng một vệt {x, z, m, t}: đã đi qua đâu, lúc đó to cỡ nào
  const nhomChon = (id, muc, khoa, doi) => {
    $(id).innerHTML = Object.entries(muc).map(([k, v]) => `<label><input type="radio" name="${id}" id="${id}-${k}" value="${k}"><span>${v.ten}</span></label>`).join('');
    $(id).onchange = e => { cd[khoa] = e.target.value; doi(); luu(); };
  };
  nhomChon('kieu', KIEU_BAY, 'kieu', () => { if (dungXoay) doiDung(false); may?.datKieu(cd.kieu); });
  nhomChon('lop', LOP, 'lop', () => { may?.datLop(cd.lop); veLop(); });
  nhomChon('phong', PHONG, 'phong', () => may?.datPhong(cd.phong));

  const THANH = {
    giay: [v => `${v} giây`, v => may?.datGiay(v)],
    rong: [v => v ? `${v}°` : 'gom lại', v => may?.datRong(v)],
    vang: [v => v ? `${v}%` : 'tắt', v => may?.datVang(v / 100)],
    bass: [v => `${v > 0 ? '+' : ''}${v} dB`, v => may?.datBass(v)],
  };
  for (const [k, [, doi]] of Object.entries(THANH))
    $(k).oninput = () => { cd[k] = +$(k).value; veChinh(); doi(cd[k]); luu(); };
  $('volume').oninput = () => { cd.volume = +$('volume').value; toDay($('volume')); may?.datVolume(cd.volume); CHE.yt.datVolume(cd.volume); luu(); };

  const veLop = () => {
    vetTich.forEach(v => { v.length = 0; });
    $('meo').textContent = cd.lop === 'cung' ? 'Đeo tai nghe đúng bên trái, phải. Kéo chấm tròn để tự đưa tiếng đi.'
      : 'Giọng hát được nhận ra vì nằm giữa bản thu, nên trống và đàn thu ở giữa cũng đi theo giọng.';
  };
  function veChinh() {
    for (const [k, [chu]] of Object.entries(THANH)) {
      $(k).value = cd[k];
      $(`${k}-o`).textContent = chu(cd[k]);
      $(k).setAttribute('aria-valuetext', chu(cd[k]));
      toDay($(k));
    }
    $(`kieu-${cd.kieu}`).checked = true;
    $(`phong-${cd.phong}`).checked = true;
    $(`lop-${cd.lop}`).checked = true; veLop();
    $('volume').value = cd.volume; toDay($('volume'));
  }
  $('macDinh').onclick = () => {
    Object.assign(cd, MAC_DINH);
    veChinh(); luu(); doiDung(false);
    if (!may) return;
    may.datKieu(cd.kieu); may.datGiay(cd.giay); may.datChieu(cd.chieu); may.datRong(cd.rong); may.datBass(cd.bass);
    may.datLop(cd.lop); may.datVang(cd.vang / 100); may.datPhong(cd.phong);
  };

  // Điện thoại đang nghe nhờ máy này thì tiếng theo cài đặt của điện thoại, c bỏ trống là trở về cài đặt của máy này
  let daAp = null;
  function apTieng(c) {
    const m = c || { ...cd, dung: dungXoay, tay: null }, cu = daAp || { ...cd, dung: dungXoay }; daAp = c || null;
    if (!may) return;
    for (const [k, dat] of [['kieu', 'datKieu'], ['lop', 'datLop'], ['phong', 'datPhong'], ['giay', 'datGiay'], ['chieu', 'datChieu'], ['rong', 'datRong'], ['bass', 'datBass'], ['bat', 'datBat']]) if (!c || m[k] !== cu[k]) may[dat](m[k]);
    if (!c || m.vang !== cu.vang) may.datVang(m.vang / 100);
    if (!!m.dung !== !!cu.dung || !c) may.datDung(m.dung);
    if (m.tay) may.datTay(m.tay[0], m.tay[1]); else if (!m.dung && may.tay) may.thaTay();
  }

  let dungXoay = false;
  function doiDung(d) {
    dungXoay = d;
    $('giu').setAttribute('aria-pressed', d);
    $('giu').textContent = d ? 'Xoay tiếp' : 'Dừng xoay';
    may?.datDung(d);
    doiTieng();
  }
  $('giu').onclick = async () => { await moMay(); doiDung(!dungXoay); if (au.paused && !tab) choNghi(); };
  $('chieu').onclick = () => { cd.chieu = -cd.chieu; may?.datChieu(cd.chieu); luu(); };

  // ================= Hình cái đầu =================
  const cv = $('ve'), g = cv.getContext('2d'), hinh = $('hinh'), cham = $('cham');
  let W = 0, H = 0, P = 1, cx = 0, cy = 0;
  const TRAI = [111, 195, 255], GIUA = [251, 234, 240], PHAI = [255, 107, 94];
  const NEN = [67, 22, 63];
  // dam = 1 là màu đủ, dam = 0 chìm hẳn vào nền. Pha sẵn thành màu đặc để các đoạn vệt không lộ mối nối.
  const mauBen = (x, dam = 1) => {
    const b = x < 0 ? TRAI : PHAI, t = Math.min(1, Math.abs(x) * 1.15);
    return `rgb(${GIUA.map((v, i) => Math.round(NEN[i] + (v + (b[i] - v) * t - NEN[i]) * dam)).join(' ')})`;
  };
  const roKhung = new ResizeObserver(() => {
    const r = hinh.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height; cx = W / 2; cy = H / 2;
    P = Math.max(60, Math.min(W / 2 - 62, H / 2 - 44));
    cv.width = W * d; cv.height = H * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    ve();
  });
  roKhung.observe(hinh);

  let mucT = 0, mucP = 0;

  const elip = (x, y, rx, ry, mau) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = mau; g.fill(); };
  const vien = (x, y, w, h, r, mau) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = mau; g.fill(); };

  function veDau(h, bitMat) {
    // vai áo
    elip(cx, cy + h * .5, h * 1.75, h * .68, '#6b2c64');
    elip(cx, cy + h * .4, h * 1.62, h * .52, '#7a3872');
    // mặt nhìn từ trên: trán và mũi nhô ra phía trước
    g.beginPath();
    g.moveTo(cx - h * .15, cy - h * .9);
    g.quadraticCurveTo(cx - h * .1, cy - h * 1.2, cx, cy - h * 1.22);
    g.quadraticCurveTo(cx + h * .1, cy - h * 1.2, cx + h * .15, cy - h * .9);
    g.fillStyle = '#eba98f'; g.fill();
    elip(cx, cy - h * .06, h * .74, h * .96, '#f3bda4');
    // tóc
    elip(cx, cy + h * .06, h * .77, h * .93, '#24091f');
    g.lineCap = 'round';
    g.strokeStyle = '#4a2443'; g.lineWidth = h * .045;
    for (const k of [-.42, -.2, .2, .42]) {
      g.beginPath(); g.moveTo(cx + h * k * .3, cy + h * .24);
      g.quadraticCurveTo(cx + h * k * 1.25, cy - h * .1, cx + h * k * 1.2, cy - h * .56); g.stroke();
    }
    if (bitMat) {                          // khăn bịt mắt, nút buộc phía sau
      g.strokeStyle = '#b583ae'; g.lineWidth = h * .24;
      g.beginPath(); g.moveTo(cx - h * .72, cy - h * .36); g.quadraticCurveTo(cx - h * .5, cy - h * 1.02, cx, cy - h * 1.03); g.quadraticCurveTo(cx + h * .5, cy - h * 1.02, cx + h * .72, cy - h * .36); g.stroke();
      g.lineWidth = h * .1; for (const b of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy + h * .95); g.quadraticCurveTo(cx + b * h * .12, cy + h * 1.12, cx + b * h * .26, cy + h * 1.2); g.stroke(); }
      elip(cx, cy + h * .95, h * .1, h * .09, '#b583ae');
    }
    // gọng tai nghe vắt ngang đỉnh đầu
    g.lineWidth = h * .25; g.strokeStyle = '#c9a5c0';
    g.beginPath(); g.moveTo(cx - h * .86, cy + h * .05); g.quadraticCurveTo(cx, cy - h * .03, cx + h * .86, cy + h * .05); g.stroke();
    g.lineWidth = h * .15; g.strokeStyle = '#fbeaf0';
    g.beginPath(); g.moveTo(cx - h * .86, cy + h * .02); g.quadraticCurveTo(cx, cy - h * .06, cx + h * .86, cy + h * .02); g.stroke();
    // hai chụp tai, vòng cung ngoài lan ra theo độ lớn thật ở từng tai
    for (const [b, mau, m] of [[-1, TRAI, mucT], [1, PHAI, mucP]]) {
      const x = cx + b * h * .92;
      vien(x - b * h * .1 - h * .1, cy - h * .36, h * .2, h * .78, h * .09, '#24091f');
      vien(x + b * h * .1 - h * .15, cy - h * .42, h * .3, h * .9, h * .13, `rgb(${mau.join(' ')})`);
      g.lineWidth = Math.max(2.5, h * .055);
      for (let i = 0; i < 3; i++) {
        const a = Math.min(1, Math.max(0, m * 3.4 - i * .95));
        if (a <= 0) continue;
        g.strokeStyle = `rgb(${mau.join(' ')} / ${a})`;
        g.beginPath();
        g.arc(cx + b * h * .8, cy + h * .03, h * (.62 + i * .17), b < 0 ? Math.PI - .62 : -.62, b < 0 ? Math.PI + .62 : .62);
        g.stroke();
      }
    }
  }

  function veDuong() {
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const p = diemTrenDuongBay(cd.kieu, i / 120 * Math.PI * 2);
      const X = cx + p.x * P, Y = cy + p.z * P;
      i ? g.lineTo(X, Y) : g.moveTo(X, Y);
    }
    g.lineWidth = 1.5; g.strokeStyle = '#8b5784'; g.stroke();
  }

  function veVet(vetTich, t) {
    const song = Math.min(9, cd.giay * .8);
    while (vetTich.length && t - vetTich[0].t > song) vetTich.shift();
    if (itChuyenDong.matches) return;
    g.lineWidth = 1; g.lineJoin = 'round';
    let truoc = null;                      // hai mép của vệt ở điểm liền trước
    for (let i = 1; i < vetTich.length; i++) {
      const a = vetTich[i - 1], b = vetTich[i];
      const dx = (b.x - a.x) * P, dy = (b.z - a.z) * P, l = Math.hypot(dx, dy);
      if (l < .2) continue;
      if (l > P * .5) { truoc = null; continue; }
      const tuoi = 1 - (t - b.t) / song, r = (1.5 + b.m * P * .11) * (.35 + .65 * tuoi);
      const nx = -dy / l * r, ny = dx / l * r, X = cx + b.x * P, Y = cy + b.z * P;
      const mep = [X + nx, Y + ny, X - nx, Y - ny];
      if (truoc) {
        g.beginPath(); g.moveTo(truoc[0], truoc[1]); g.lineTo(mep[0], mep[1]); g.lineTo(mep[2], mep[3]); g.lineTo(truoc[2], truoc[3]); g.closePath();
        g.fillStyle = g.strokeStyle = mauBen(b.x, tuoi * .85); g.fill(); g.stroke();
      }
      truoc = mep;
    }
  }

  function veHuong() {
    g.fillStyle = '#d5aecb'; g.font = '500 16px Signika, "Segoe UI", sans-serif'; g.textBaseline = 'middle';
    g.textAlign = 'center'; g.fillText('Trước', cx, cy - P - 30); g.fillText('Sau', cx, cy + P + 30);
    g.fillStyle = '#6fc3ff'; g.textAlign = 'right'; g.fillText('Trái', cx - P - 24, cy);
    g.fillStyle = '#ff8a7f'; g.textAlign = 'left'; g.fillText('Phải', cx + P + 24, cy);
  }

  const huong = p => {
    const d = Math.hypot(p.x, p.z);
    if (d < .2) return 'trên đỉnh đầu';
    const doc = p.z < -.38 * d ? 'phía trước' : p.z > .38 * d ? 'phía sau' : '', ngang = p.x < -.38 * d ? 'bên trái' : p.x > .38 * d ? 'bên phải' : '';
    return [doc, ngang].filter(Boolean).join(', ');
  };

  // Các tiếng đang có quanh đầu. Tiếng đứng đầu là tiếng kéo được bằng tay.
  const mucNg = [0, 0], vetMuc = [0, 0];
  function cacTieng() {
    const v = may ? may.viTri() : [diemTrenDuongBay(cd.kieu, 0)];
    if (cd.lop === 'cung' || (may && v.length < 2)) return [{ p: v[0], bay: true, rong: cd.rong }];
    const g = { p: v[0], ten: 'Giọng', bay: cd.lop !== 'nhac', rong: 0, i: 2 }, n = { p: v[1] || { x: 0, y: 0, z: -1 }, ten: 'Nhạc', bay: cd.lop !== 'hat', rong: cd.lop === 'hat' ? Math.max(100, cd.rong) : cd.rong, i: 3 };
    return cd.lop === 'nhac' ? [n, g] : [g, n];
  }

  let vetT = 0, docT = 0;
  function ve(t = performance.now() / 1000) {
    if (!W) return;
    if (nen && may) {
      may.tuFile = au === nen && !nen.paused;
      if (au === nen && !xa()) may.tin = banNen.vet ? { ...DungSan.luc(banNen.vet, nen.currentTime), pha: banNen.pha + banNen.v * nen.currentTime, lech: banNen.lech } : { ...may.tin, m: [0, 0, 0, 0] };
    }
    if (may && xa()) { may.tuFile = xa().chay && !xa().dangMo; if (xa().tin) may.tin = xa().tin; else if (!may.tuFile) may.tin = { ...may.tin, m: [0, 0, 0, 0] }; } else if (may && !nen) may.tuFile = false;
    const tieng = cacTieng(), muc = may ? may.muc() : [0, 0, 0, 0], phu = [CHE.nen.muc(), CHE.muoi.muc()], [a, b] = [0, 1].map(i => Math.max(muc[i], ...phu.map(m => m[i])));
    mucT += (a - mucT) * (a > mucT ? .5 : .14); mucP += (b - mucP) * (b > mucP ? .5 : .14);
    const ghiVet = (ctx?.state === 'running' || may?.tuFile) && t - vetT > .024;
    tieng.forEach((n, i) => {
      const m = n.i ? muc[n.i] : Math.max(muc[0], muc[1]);
      n.m = mucNg[i] += (m - mucNg[i]) * (m > mucNg[i] ? .5 : .14);
      if (ghiVet && n.bay) { vetMuc[i] += (n.m - vetMuc[i]) * .35; vetTich[i].push({ x: n.p.x, z: n.p.z, m: vetMuc[i], t }); }
    });
    if (ghiVet) vetT = t;

    g.clearRect(0, 0, W, H);
    cham.hidden = !cd.bat || !!CHE[che].ve;
    if (CHE[che].ve) return CHE[che].ve(t, { g, cx, cy, P });
    const h = P * .36;
    g.globalAlpha = cd.bat ? 1 : .45;
    veDuong(); for (const v of vetTich) veVet(v, t);
    g.globalAlpha = 1;
    veDau(h);

    veHuong();

    // nguồn tiếng: chấm to dần khi bay lên cao, nhịp theo độ lớn
    if (cd.bat) for (const { p, m, ten, bay, rong } of [...tieng].reverse()) {
      const X = cx + p.x * P, Y = cy + p.z * P, dap = itChuyenDong.matches ? 0 : m;
      const r = (P * .062 + 5) * (1 + (p.y || 0) * .4) * (1 + dap * .3) * (bay ? 1 : .8);
      const ban = Math.hypot(p.x, p.z), goc = Math.atan2(p.x, -p.z), nua = rong * Math.PI / 360;
      if (ban > .3 && rong) {
        g.beginPath(); g.arc(cx, cy, ban * P, goc - nua - Math.PI / 2, goc + nua - Math.PI / 2);
        g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = mauBen(p.x, .75); g.stroke();
      }
      elip(X, Y, r + 5, r + 5, '#43163f');
      elip(X, Y, r, r, mauBen(p.x));
      if (bay) elip(X, Y, r * .36, r * .36, '#310f2e');
      if (ten) {
        const k = ban > .3 ? 1 / ban : 0, TX = X - p.x * k * (r + 28), TY = Y - (k ? p.z * k : -1) * (r + 18);
        g.font = '600 15px Signika, "Segoe UI", sans-serif'; g.textAlign = 'center';
        g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#43163f'; g.strokeText(ten, TX, TY);
        g.fillStyle = '#fbeaf0'; g.fillText(ten, TX, TY);
      }
    }
    const p = tieng[0].p;
    cham.style.transform = `translate(${cx + p.x * P}px, ${cy + p.z * P}px)`;
    if (t - docT > .5) {
      docT = t;
      cham.setAttribute('aria-valuenow', Math.round((Math.atan2(p.x, -p.z) * 180 / Math.PI + 360) % 360));
      cham.setAttribute('aria-valuetext', huong(p));
    }
  }
  const lap = () => { ve(); CHE[che].khung?.(); requestAnimationFrame(lap); };
  // Kéo tiếng đi bằng tay
  const dua = (x, z) => {
    const d = Math.hypot(x, z) || 1, k = d > 1 ? 1 / d : d < .3 ? .3 / d : 1;
    may?.datTay(x * k, z * k);
  };
  const duaChuot = e => { const r = hinh.getBoundingClientRect(); dua((e.clientX - r.left - cx) / P, (e.clientY - r.top - cy) / P); };
  hinh.onpointerdown = e => {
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
  $('file').onchange = e => { themFile(e.target.files); e.target.value = ''; };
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
    themFile(muc.some(m => m.isDirectory) ? (await Promise.all(muc.map(trongMuc))).flat() : file);
  });

  let henBao;
  function bao(chu, nut, lam) {
    clearTimeout(henBao);
    $('baoChu').textContent = chu;
    $('baoNut').hidden = !nut; $('baoNut').textContent = nut || '';
    $('baoNut').onclick = () => { $('bao').hidden = true; lam?.(); };
    $('bao').hidden = false;
    henBao = setTimeout(() => { $('bao').hidden = true; }, nut ? 8000 : 5000);
  }

  // ================= Các chế độ =================
  // Mỗi chế độ ở một file riêng, dùng chung bộ âm thanh, cái đầu và thanh phát qua qt.
  // ve: tự vẽ hình quanh đầu. khung: chạy mỗi khung hình. vao, roi: lúc mở và lúc rời.
  const qt = {
    $, cd, luu, app, laIOS, bao, gio, toDay, kho, moMay, choNghi, banRon, chen, phat, dungNhac, dungMayNay, ngungTab, apTieng, veLuc, thoiXa: () => CHE.yt.thoi(), nhoDan, napKhach, boDang, veTruc, henDungNen, veThanh, veDs, baiKe, daiBai,
    theKhoa, truc, cacThe: nen ? [truc, nen] : [truc], BAI_MAU, hinh, veDau, veHuong, huong, mauBen, elip, itChuyenDong, khung: () => ({ cx, cy, P }), khach: () => khach(), imNen: co => CHE.nen.im(co),
    get ctx() { return ctx; }, get may() { return may; }, get dangMo() { return dangMo; }, get au() { return au; }, get dang() { return dang; }, get ds() { return ds; }, get tab() { return tab; }, get treChen() { return treChen; }, get dungXoay() { return dungXoay; },
  };
  let che = 'nhac';
  const CHE = { nhac: { ten: 'Nghe nhạc' } };
  $('che').innerHTML = [['nhac', 'Nghe nhạc'], ['yt', 'YouTube'], ['nen', 'Tiếng nền'], ['hat', 'Tập hát'], ['chung', 'Nghe chung'], ['muoi', 'Bắt muỗi']].map(([k, t]) => `<label><input type="radio" name="che" id="che-${k}" value="${k}"><span>${t}</span></label>`).join('');
  Object.assign(CHE, { yt: cheYouTube(qt), nen: cheTiengNen(qt), hat: cheTapHat(qt), chung: cheNgheChung(qt), muoi: cheBatMuoi(qt) });
  function doiChe(k) {
    if (k !== che) CHE[che].roi?.();
    che = k; $(`che-${k}`).checked = true; document.body.dataset.che = k;
    for (const e of document.querySelectorAll('[data-cho]')) e.hidden = !e.dataset.cho.split(' ').includes(k);
    CHE[k].vao?.();
  }
  $('che').onchange = e => doiChe(e.target.value);
  const theoLink = () => { if (CHE.chung.docLink()) { doiChe('chung'); CHE.chung.veTin(); } else if (CHE.yt.docLink()) doiChe('yt'); };
  addEventListener('hashchange', theoLink);

  // ================= Mở trang =================
  // phông chữ tải sau, mạng yếu hay mất mạng thì trang vẫn mở ngay
  const chu = $('phongChu'); chu.sheet ? chu.media = 'all' : chu.onload = () => { chu.media = 'all'; };
  ds = cd.mau ? [BAI_MAU] : [];
  veChinh(); veTronLap(); veBat(); veDs(); veThanh();
  doiChe('nhac'); theoLink(); CHE.chung.veTin(); CHE.yt.mo(); CHE.yt.datVolume(cd.volume);
  requestAnimationFrame(lap);
  const moKho = kho.mo().then(() => kho.tatCa()).then(cu => {
    ds = [...cu.sort((a, b) => a.stt - b.stt), ...ds.filter(b => !cu.some(c => c.id === b.id))];
    veDs(); veThanh();
  }).catch(() => { /* không có kho thì danh sách chỉ sống trong lần mở này */ });
  if (app) moKho.then(() => app.khiMoFile(ds => themFile(ds.map(f => new File([f.duLieu], f.ten)))));
  if (cd.mau) dungMau();
  setTimeout(dungMay, 300);

  // Bản web đặt trên địa chỉ riêng: cất sẵn trang để mở được cả khi mất mạng, và chỉ cách đưa lên màn hình chính iPhone
  const rieng = !app && window.top === window && /^https?:$/.test(location.protocol);
  if (rieng) navigator.serviceWorker?.register('sw.js').catch(() => {});
  if (rieng && laIOS && !navigator.standalone) {
    let xem; try { xem = localStorage.getItem('quanhtai.cai'); } catch { /* bỏ qua */ }
    $('cai').hidden = !!xem;
    $('caiXong').onclick = () => { $('cai').hidden = true; try { localStorage.setItem('quanhtai.cai', '1'); } catch { /* bỏ qua */ } };
  }
}
