'use strict';
/*
  Tập hát: giảm giọng ca sĩ (lõi 8D đã tách sẵn phần nằm giữa bản thu), nâng hạ tông, lặp lại một đoạn.
  Sóng nhạc được chia thành nhiều dòng như trang lời bài hát, để chọn đoạn cho chính xác.
*/
function cheTapHat(qt) {
  const { $, cd, gio, toDay } = qt, cv = $('song'), g = cv.getContext('2d'), khung = $('khungSong');
  let mo = false, kara = false, xa = null, san = null, baiK = null, nutTong = null, daNoi = 0, song = null, baiSong = null, W = 0, H = 0, nen = null, dongs = [], henLap;
  const tuTab = { tong: 0, tu: null, den: null };          // tông cho nhạc lấy từ YouTube hay tab khác
  const dangNghe = () => qt.tab || qt.xaDang ? 'tab' : qt.dang;
  const rieng = () => { if (qt.tab || qt.xaDang) return tuTab; const b = qt.dang; return b ? b.hat ??= { tong: 0, tu: null, den: null } : { tong: 0, tu: null, den: null }; };
  const luuBai = () => { if (qt.dang && qt.dang !== qt.BAI_MAU && qt.ds.includes(qt.dang)) qt.kho.ghi(qt.dang).catch(() => {}); };

  // ---- Giọng và tông ----
  // Trong phòng nghe chung có người đang hát thì cả phòng theo người đó (san). Điện thoại đang nghe qua máy này thì theo điện thoại, không thì theo mục Tập hát hoặc màn karaoke ở đây
  const muon = () => xa || san || (mo || kara ? { giong: cd.giongHat / 100, tong: rieng().tong } : { giong: 1, tong: 0 });
  async function apDung() {
    await (qt.dangMo || qt.moMay()); if (!qt.may) return;
    const m = muon(), t = m.tong; qt.may.datGiong?.(m.giong);
    if (t && !nutTong && qt.may.datGiong) try { nutTong = new AudioWorkletNode(qt.ctx, 'quanh-tai-tong', { outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' }); } catch { return; }
    if (!nutTong) return;
    // chỉ chen bộ đổi tông vào khi cần, và giữ tới lúc rời Tập hát để tiếng không bị khựng mỗi lần về tông gốc
    const can = mo || kara || !!san || !!t; if (t && !daNoi) { daNoi = 1; qt.chen(nutTong, 5888 / 48000); } else if (!can && daNoi) { daNoi = 0; qt.chen(null); }
    nutTong.port.postMessage(t);
  }

  // ---- Đoạn lặp ----
  function canhLap() {                                       // tab bị ẩn thì phần hình ngừng chạy, nên hẹn giờ riêng
    clearTimeout(henLap); if (!mo || kara || THU.dang()) return;
    const { tu, den } = rieng(), au = qt.au; if (den === null || au.paused || qt.khach()) return;
    const con = (den - au.currentTime) / qt.tocNay();
    if (con <= .012 && con > -.6) { au.currentTime = tu; henLap = setTimeout(canhLap, 200); }
    else henLap = setTimeout(canhLap, con > 0 ? Math.min(500, Math.max(5, con * 1000 - 8)) : 500);
  }
  function datDoan(tu, den) {
    const r = rieng(), dai = qt.daiBai();
    if (tu !== null) { if (den < tu) [tu, den] = [den, tu]; tu = Math.max(0, tu); den = Math.min(dai - .08, den); if (den - tu < .8) tu = den = null; }
    r.tu = tu; r.den = den; nen = null; veBang(); canhLap();
  }

  // ---- Sóng nhạc ----
  async function docSong() {
    const b = dangNghe(); if (!mo || b === baiSong) return;
    baiSong = b; song = nen = null; $('giongBao').textContent = ''; $('songChu').textContent = qt.tab ? T('Nhạc lấy từ web nên không chọn đoạn lặp ở đây được. Giọng và tông vẫn chỉnh được.') : b ? T('Đang đọc sóng nhạc') : T('Phát một bài để tập');
    if (!b?.blob) { if (b !== 'tab') baiSong = null; return; }
    try {
      const a = await new OfflineAudioContext(2, 1, 8000).decodeAudioData(await b.blob.arrayBuffer()); if (dangNghe() !== b) return;
      const L = a.getChannelData(0), R = a.numberOfChannels > 1 ? a.getChannelData(1) : L, o = 200, n = Math.ceil(L.length / o), d = new Float32Array(n); let ben = 0, giua = 0, to = 0;
      for (let i = 0; i < n; i++) { let e = 0; for (let j = i * o; j < Math.min(L.length, (i + 1) * o); j++) { const m = L[j] + R[j], s = L[j] - R[j]; e += m * m + s * s; giua += m * m; ben += s * s; } d[i] = Math.sqrt(e / o); if (d[i] > to) to = d[i]; }
      for (let i = 0; i < n; i++) d[i] = (d[i] / (to || 1)) ** .8;
      song = d; nen = null; $('songChu').textContent = '';
      $('giongBao').textContent = ben < giua * 2e-4 ? T('Bài này thu một kênh nên không tách riêng giọng ra được.') : '';
    } catch { $('songChu').textContent = T('Không đọc được sóng nhạc của bài này'); }
  }
  const LE = 46;
  new ResizeObserver(() => {
    const r = khung.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); nen = null;
  }).observe(khung);
  function xepDong() {
    const dai = qt.daiBai(), toiDa = Math.max(2, Math.floor(H / 58)), giay = [5, 10, 15, 20, 30, 45, 60, 120, 300, 1200].find(s => Math.ceil(dai / s) <= toiDa) || 3600, so = Math.max(1, Math.ceil(dai / giay)), cao = Math.min(96, H / so), dau = Math.max(0, (H - cao * so) / 2);
    dongs = Array.from({ length: so }, (_, i) => ({ y: dau + i * cao, cao, tu: i * giay, den: (i + 1) * giay }));
    return giay;
  }
  const rong = () => W - LE - 14, xCua = (t, d) => LE + (t - d.tu) / (d.den - d.tu) * rong();
  function veNen() {
    nen = document.createElement('canvas'); nen.width = cv.width; nen.height = cv.height; const n = nen.getContext('2d'); n.setTransform(g.getTransform());
    const { tu, den } = rieng(), dai = qt.daiBai(); xepDong();
    n.font = '400 14px Signika, "Segoe UI", sans-serif'; n.textBaseline = 'middle';
    for (const d of dongs) {
      const giua = d.y + d.cao / 2, cao = d.cao * .4;
      n.fillStyle = Mau.chuMo; n.textAlign = 'right'; n.fillText(gio(d.tu), LE - 10, giua);
      if (den !== null && den > d.tu && tu < d.den) {
        const a = xCua(Math.max(tu, d.tu), d), b = xCua(Math.min(den, d.den), d);
        n.fillStyle = Mau.ao1; n.beginPath(); n.roundRect(a, d.y + 3, b - a, d.cao - 6, 8); n.fill();
        n.fillStyle = Mau.chu; if (tu >= d.tu) { n.beginPath(); n.roundRect(a - 2.5, d.y + 3, 5, d.cao - 6, 2.5); n.fill(); } if (den <= d.den) { n.beginPath(); n.roundRect(b - 2.5, d.y + 3, 5, d.cao - 6, 2.5); n.fill(); }
      }
      const cot = Math.floor(rong() / 5), dt = (d.den - d.tu) / cot;
      for (let i = 0; i < cot; i++) {
        const t = d.tu + i * dt; if (t >= dai) break;
        let v = 0; for (let k = Math.floor(t * 40), e = Math.max(k + 1, Math.floor((t + dt) * 40)); k < e && k < song.length; k++) v = Math.max(v, song[k]);
        const c = Math.max(1.5, v * cao); n.fillStyle = den !== null && t + dt / 2 >= tu && t + dt / 2 <= den ? Mau.chu : Mau.song;
        n.beginPath(); n.roundRect(LE + i * 5, giua - c, 3, c * 2, 1.5); n.fill();
      }
    }
  }
  const xemBai = () => { if (kara && dangNghe() !== baiK) { baiK = dangNghe(); apDung(); } if (mo && dangNghe() !== baiSong) { docSong(); veBang(); apDung(); THU.ve(); } };
  function ve() {
    if (!mo || !W) return;
    xemBai();
    const { tu, den } = rieng(), au = qt.au; if (den !== null && !kara && !au.paused && !qt.khach() && !THU.dang() && au.currentTime >= den && au.currentTime < den + .6) au.currentTime = tu;
    g.clearRect(0, 0, W, H);
    if (!song || !qt.daiBai()) return;
    if (!nen) veNen();
    g.save(); g.resetTransform(); g.drawImage(nen, 0, 0); g.restore();
    const t = au.currentTime, d = dongs.find(d => t >= d.tu && t < d.den); if (!d) return;
    const x = xCua(t, d); g.fillStyle = Mau.chu; g.beginPath(); g.roundRect(x - 1.5, d.y + 1, 3, d.cao - 2, 1.5); g.fill(); g.beginPath(); g.arc(x, d.y + 4, 5, 0, 7); g.fill();
  }

  const lucO = e => {
    const r = khung.getBoundingClientRect(), y = e.clientY - r.top, x = e.clientX - r.left, d = dongs.reduce((a, b) => Math.abs(y - b.y - b.cao / 2) < Math.abs(y - a.y - a.cao / 2) ? b : a);
    return Math.min(qt.daiBai(), Math.max(0, d.tu + Math.min(1, Math.max(0, (x - LE) / rong())) * (d.den - d.tu)));
  };
  let keo = null;
  khung.onpointerdown = e => {
    if (!song || !dongs.length || e.button) return;
    if (qt.khach()) return qt.bao(T('Đang nghe chung thì chủ phòng mới tua được. Bạn vẫn đổi được tông và giọng.'));
    const t = lucO(e), { tu, den } = rieng(), gan = 12 / rong() * (dongs[0].den - dongs[0].tu);
    keo = { x: e.clientX, y: e.clientY, t, neo: den !== null && Math.abs(t - tu) < gan ? den : den !== null && Math.abs(t - den) < gan ? tu : null };
    khung.setPointerCapture(e.pointerId);
  };
  khung.onpointermove = e => {
    if (!keo) return;
    if (!keo.co && Math.hypot(e.clientX - keo.x, e.clientY - keo.y) < 6) return;
    keo.co = true; const t = lucO(e), a = keo.neo ?? keo.t, r = rieng(); r.tu = Math.min(a, t); r.den = Math.max(a, t); nen = null; veBang();
  };
  khung.onpointerup = khung.onpointercancel = () => {
    if (!keo) return; const k = keo; keo = null;
    if (!k.co) { qt.au.currentTime = k.t; return; }
    const r = rieng(); datDoan(r.tu, r.den); luuBai();
    if (rieng().den !== null) { qt.au.currentTime = rieng().tu; if (qt.au.paused) qt.phat(); }
  };

  // ---- Bảng bên phải ----
  function veBang() {
    const { tong, tu, den } = rieng();
    $('giongHat').value = cd.giongHat; toDay($('giongHat')); $('giongHat-o').textContent = cd.giongHat ? cd.giongHat === 100 ? T('như bản gốc') : T`còn ${cd.giongHat}%` : T('tắt');
    $('tongChu').textContent = tong ? T`${tong < 0 ? T('Hạ') : T('Nâng')} ${Math.abs(tong)} nửa cung` : T('Tông gốc');
    $('haTong').disabled = tong <= -7; $('nangTong').disabled = tong >= 7;
    $('doanChu').textContent = qt.tab ? '' : den !== null ? T`Đang lặp từ ${gio(tu)} đến ${gio(den)}.` : '';
    $('boDoan').hidden = den === null;
    for (const k of ['haTong', 'nangTong']) if (!dangNghe()) $(k).disabled = true;
    for (const k of ['dauDoan', 'cuoiDoan']) $(k).disabled = !!qt.tab || !!qt.xaDang || !qt.dang || qt.khach();
  }
  $('giongHat').oninput = () => { cd.giongHat = +$('giongHat').value; veBang(); apDung(); qt.luu(); };
  const doiTong = d => { const r = rieng(); r.tong = Math.max(-7, Math.min(7, r.tong + d)); veBang(); apDung(); luuBai(); };
  $('haTong').onclick = () => doiTong(-1); $('nangTong').onclick = () => doiTong(1);
  $('dauDoan').onclick = () => { const t = qt.au.currentTime, { den } = rieng(); datDoan(t, den !== null && den > t + .8 ? den : qt.daiBai()); luuBai(); };
  $('cuoiDoan').onclick = () => { const t = qt.au.currentTime, { tu } = rieng(); datDoan(tu !== null && tu < t - .8 ? tu : 0, t); luuBai(); };
  $('boDoan').onclick = () => { datDoan(null, null); luuBai(); };
  for (const a of qt.cacThe) for (const k of ['play', 'seeked', 'pause']) a.addEventListener(k, () => { xemBai(); if (mo) canhLap(); });     // tab đang ẩn thì phần hình không chạy, sang bài vẫn phải đúng tông

  const THU = cheThuGiong(qt, { dang: () => mo, rieng, datDoan });
  return {
    ten: T('Tập hát'), dang: () => mo || kara || !!san, khung: ve, xemBai, thu: THU.thu, doiMau() { nen = null; },
    vao() { mo = true; qt.veTruc(); docSong(); veBang(); apDung(); canhLap(); THU.ve(); },
    // Karaoke (karaoke.js) mượn phần bớt giọng và đổi tông. xa: điện thoại nối vào máy này đang muốn sao, null là không có.
    kara(co) { kara = co; if (co) { THU.roi(); baiK = dangNghe(); qt.veTruc(); } else if (!mo) qt.henDungNen(); veBang(); apDung(); canhLap(); },
    tong: () => muon().tong, doiTong, datGiong(v) { cd.giongHat = v; veBang(); apDung(); qt.luu(); }, muon,
    xa(m) { const moi = m && (m.giong < 1 || m.tong) ? { giong: m.giong, tong: m.tong } : null; if (JSON.stringify(moi) !== JSON.stringify(xa)) { xa = moi; apDung(); } },
    phong(m) { if (JSON.stringify(m) === JSON.stringify(san)) return; san = m; if (m) qt.veTruc(); else if (!mo && !kara) qt.henDungNen(); apDung(); },
    roi() { THU.roi(); mo = false; clearTimeout(henLap); apDung(); qt.henDungNen(); },
  };
}
