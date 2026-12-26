'use strict';
/*
  Karaoke: lời to cả màn hình, giọng ca sĩ nhỏ lại, chấm điểm theo từng câu.
  Hai câu nằm so le như đầu karaoke: câu đang hát chạy màu theo từng chữ, chỗ còn lại đã là câu kế để kịp đọc trước.
  Chấm điểm: nhạc và micro đi chung một bộ thu ba kênh nên khớp nhau từng mẫu, hết câu nào thì gửi câu đó cho thoChamTong (thu-giong.js). Tiếng thu không được giữ lại.
  Bớt giọng, đổi tông nằm ở tap-hat.js. Điện thoại nghe thẳng YouTube thì trang không đụng được vào tiếng, nên chỉ có lời.
*/
function cheKaraoke(qt) {
  const { $, cd, bao, gio, toDay, app, laIOS } = qt, hop = $('kara'), san = $('kSan'), O = [$('kA'), $('kB')], hat = qt.hat(), KHO = 'quanhtai.diem';
  let mo = false, cau = [], goc = null, bai = null, khoa = '', nay = -1, lechCu = null, vCu = 0, henNgu, toan = false, den = null, thu = null, xin = false, moc = null, xongKhoe = false, dangKet = false, giuCu = 0, giu = 0;      // giu: tới lúc nào thì bài mới tự chạy vẫn bị dừng lại để xem điểm
  let kq = new Map(), cho = [], tho = null;
  const chay = () => { const x = qt.xaDang, w = qt.webTin; return x ? !!x.chay && !x.cho && !x.dangMo : qt.tab ? !app || !!w?.chay : !qt.au.paused; };
  const thang = () => !!qt.xaDang?.thang, chinhDuoc = () => qt.xaDang ? !thang() : !!qt.may?.datGiong, chamDuoc = () => !qt.xaDang && !!navigator.mediaDevices?.getUserMedia;
  const khoaBai = b => b ? b.yt || `${b.ten}|${b.caSi || ''}` : '';

  // ---- Lời ----
  // Mỗi câu: t lúc cất tiếng, het lúc hát xong, tu: [lúc bắt đầu, lúc xong, chữ]. Lời không ghi giờ từng chữ thì cả câu sáng một lượt.
  function xepCau(ds) {
    const ra = []; ds.forEach((d, i) => {
      if (!d.chu) return; const sau = ds[i + 1]?.t ?? Infinity, co = d.tu?.length > 1;
      const het = Math.max(d.t + .4, Math.min(sau, co ? d.tu.at(-1)[0] + 1 : d.t + Math.max(2, d.chu.length * .11)));
      ra.push({ t: d.t, het, tu: co ? d.tu.map(([t, c], k) => [t, Math.min(t + 2, d.tu[k + 1]?.[0] ?? het), c]) : [[d.t, d.t + .35, d.chu]] });
    }); return ra;
  }
  function nap() {
    const l = qt.loi().ban(), k = khoaBai(l.bai);
    if (k !== khoa) { if (kq.size && khoa && $('kKq').hidden) { if (!qt.khach()) giu = performance.now() + 6000; ketQua(); $('kKqYeu').hidden = true; } else if (!$('kKq').hidden && chay() && performance.now() > giu) anKq(); if ($('kKq').hidden) xoaDiem(); khoa = k; }
    bai = l.bai; goc = l.dong; cau = xepCau(goc); nay = -2; moc = null; for (const o of O) { o.k = null; o.textContent = ''; }
    $('kTen').textContent = bai?.ten || $('ten').textContent; $('kCa').textContent = bai?.caSi || '';
    veBao(l); veNut();
  }
  function veBao(l) {
    const chu = cau.length ? '' : l.chua ? T('Lời bài này chưa khớp giờ với nhạc. Mở lời, bấm vào câu đang hát là khớp.') : l.tim ? T('Đang tìm lời.') : l.co ? T('Lời bài này không ghi giờ nên không chạy theo nhạc được.') : T('Bài này chưa có lời. Bạn vẫn hát và chấm điểm được.');
    $('kBaoChu').textContent = chu; $('kBao').hidden = !chu; $('kMoLoi').hidden = l.tim || !bai; $('kMoLoi').textContent = l.chua ? T('Khớp lời') : T('Mở lời bài hát');
  }
  function vua(o) {                                          // câu dài thì chữ nhỏ lại cho vừa hai dòng, màn hình đứng thì ba dòng
    const cao = san.clientHeight * .4, dong = san.clientHeight > san.clientWidth ? 3.95 : 2.7; let c = parseFloat(getComputedStyle(san).fontSize); o.style.fontSize = '';
    for (let i = 0; i < 14 && (o.offsetHeight > cao || o.offsetHeight > c * dong || o.scrollWidth > o.clientWidth + 1) && c > 20; i++) { c *= .91; o.style.fontSize = `${c}px`; }
  }
  function datCau(o, k) {
    if (o.k === k) return; o.k = k; const d = cau[k];
    o.replaceChildren(...(d ? d.tu.flatMap(([, , c], i) => { const e = document.createElement('i'); e.textContent = c; return i ? [' ', e] : [e]; }) : [])); o.chu = [...o.children]; o.p = o.chu.map(() => 0);
    if (d) { vua(o); if (!qt.itChuyenDong.matches) o.animate([{ opacity: 0 }, {}], { duration: 220 }); }
  }
  function to(o, t) {
    const d = cau[o.k]; if (!d) return; const gon = qt.mucNhe() === 2 || qt.itChuyenDong.matches;
    d.tu.forEach(([a, b], i) => { const p = t < a ? 0 : gon || t >= b ? 100 : Math.round((t - a) / (b - a) * 100); if (p !== o.p[i]) { o.p[i] = p; o.chu[i].style.setProperty('--p', `${p}%`); } });
    o.classList.toggle('dang', t >= d.t && t < d.het + .3);
  }
  function veLoi(t) {
    let i = -1; while (i + 1 < cau.length && cau[i + 1].t <= t) i++;
    if (i !== nay) { if (moc && moc.k !== i) xongCau(); nay = i; if (i >= 0 && chay() && t - cau[i].t < .6) moc = { k: i, tu: qt.ctx?.currentTime }; }
    const d = cau[i], sau = cau[i + 1]; if (moc && d && t > d.het + .15) xongCau();
    if (i < 0) { datCau(O[0], 0); datCau(O[1], 1); }
    else { datCau(O[i % 2], i); if (t > d.t + Math.min(.9, (d.het - d.t) * .4)) datCau(O[(i + 1) % 2], i + 1); else if (O[(i + 1) % 2].k !== i - 1) datCau(O[(i + 1) % 2], i + 1); }
    for (const o of O) to(o, t);
    // Chỗ nhạc dạo: báo còn bao lâu, ba giây cuối thì đếm bằng ba chấm ngay trên câu sắp hát
    const nghi = sau ? sau.t - (d ? d.het : 0) : 0, con = sau ? sau.t - t : 0, dem = nghi > 4 && (!d || t > d.het), so = dem ? Math.ceil(con) : 0, v = !dem ? '' : so > 3 ? `c${so}` : `d${so}`;
    if (den !== v) { den = v; const o = $('kDem'); o.className = v[0] || ''; o.dataset.o = (i + 1) % 2; $('kDemChu').textContent = v[0] === 'c' ? T`Nhạc dạo, còn ${so} giây` : ''; [...o.querySelectorAll('i')].forEach((e, n) => e.classList.toggle('sang', v[0] === 'd' && n < so)); }
    const xong = !!thu && kq.size > 0 && i === cau.length - 1 && !!d && t > d.het + 2; if (xong !== xongKhoe) { xongKhoe = xong; $('kXem').hidden = !xong; }
  }

  // ---- Mỗi khung hình ----
  function khung() {
    if (!mo) return; requestAnimationFrame(khung); const g = performance.now(); if (g - vCu < (qt.mucNhe() ? 45 : 12)) return; vCu = g;
    const l = qt.loi().ban(); if (l.dong !== goc || khoaBai(l.bai) !== khoa) nap(); else if (!cau.length && g % 500 < 50) veBao(l);
    const t = qt.lucBai() + .1, c = chay(), lech = t - g / 1000, nhay = lechCu !== null && Math.abs(lech - lechCu) > 1.5; lechCu = !c ? null : lechCu === null || nhay ? lech : lechCu + (lech - lechCu) * .02;      // giờ của trang web mỗi giây mới báo một lần, có lúc đứng rồi nhảy bù, chưa phải là tua
    if (!c || nhay) { moc = null; if (nhay) { nay = -2; for (const o of O) o.k = null; } }
    if (c !== hop.classList.contains('chay')) { hop.classList.toggle('chay', c); veNut(); }
    if (!$('kKq').hidden) { if (c && g < giu && g - giuCu > 700) { giuCu = g; qt.doiPhat(); } return; }
    if (cau.length) veLoi(t); else if (thu && c) { const k = `d${Math.floor(t / 6)}`; if (moc?.k !== k) { if (moc) xongCau(); moc = { k, tu: qt.ctx.currentTime }; } }
    const dai = qt.daiNghe(), p = dai ? Math.min(1, t / dai) : 0; $('kTien').style.transform = `scaleX(${p.toFixed(4)})`;
    if (thu && c && kq.size && dai > 20 && dai - t < (qt.tab ? 1.7 : .9) && !dangKet && !qt.khach()) { dangKet = true; if (moc) xongCau(); qt.doiPhat(); setTimeout(ketQua, 900); }
  }
  const anh = () => {                                       // mượn phần màu loang đã tính sẵn của ảnh bài (anh-bai.js)
    const c = $('kNen'), g = c.getContext('2d'), m = $('nenBai').lastElementChild; if (c.m === m) return; c.m = m; g.clearRect(0, 0, c.width, c.height); if (m?.width) g.drawImage(m, 0, 0, c.width, c.height);
  };

  // ---- Chấm điểm ----
  const treLoi = () => (qt.may instanceof MayDuPhong ? 0 : TRE_DUNG_SAN / 48000) + qt.treChen;
  const phien = kieu => { if (laIOS && navigator.audioSession) navigator.audioSession.type = kieu; };
  async function batCham() {
    if (thu || xin) return; if (!chamDuoc()) return noi(T('Chấm điểm cần phát nhạc ngay trên máy này.'));
    xin = true; phien('play-and-record'); let luong;
    // Máy tính hay mở loa ngoài: nhờ trình duyệt lọc tiếng nhạc khỏi micro, kẻo nhạc cũng được chấm. Điện thoại mà bật lọc thì nhạc bị chuyển sang tiếng cuộc gọi.
    try { luong = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: !matchMedia('(pointer: coarse)').matches, noiseSuppression: false, autoGainControl: false } }); await qt.moMay(); }
    catch (e) { phien('playback'); veNut(); return noi(e.name === 'NotFoundError' ? T('Không thấy micro nào. Cắm micro hoặc tai nghe có micro rồi thử lại.') : T('Chưa được phép dùng micro. Cho phép trong cài đặt của máy rồi thử lại.')); }
    finally { xin = false; }
    const thoi = () => { luong.getTracks().forEach(t => t.stop()); phien('playback'); }; if (!mo) return thoi();
    const { ctx } = qt, hai = new GainNode(ctx, { channelCount: 2, channelCountMode: 'explicit' }), tach = ctx.createChannelSplitter(2), gop = ctx.createChannelMerger(3), mic = ctx.createMediaStreamSource(luong), cam = new GainNode(ctx, { gain: 0 }); let nut;
    try { nut = new AudioWorkletNode(ctx, 'quanh-tai-thu', { channelCount: 3, channelCountMode: 'explicit', channelInterpretation: 'discrete', processorOptions: { kenh: 3 } }); } catch { thoi(); return noi(T('Trình duyệt này không thu âm được. Thử trong ứng dụng Quanh tai hoặc Chrome.')); }
    hai.connect(tach); tach.connect(gop, 0, 0); tach.connect(gop, 1, 1); mic.connect(gop, 0, 2); gop.connect(nut).connect(cam).connect(ctx.destination); qt.nghe(hai); qt.banRon.add('kara');
    const t = thu = { khuc: [], to: 0, bo() { nut.port.onmessage = null; nut.port.postMessage('thoi'); qt.thoiNghe(hai); for (const n of [hai, tach, gop, mic, nut, cam]) n.disconnect(); thoi(); qt.banRon.delete('kara'); if (!chay()) qt.choNghi(); } };
    luong.getTracks()[0].onended = () => { if (thu === t) { tatCham(); noi(T('Micro vừa bị ngắt.')); } };
    nut.port.onmessage = ({ data }) => {
      t.khuc.push(data); while (t.khuc[0].t < data.t - 45) t.khuc.shift(); let m = 0; const v = data.d[2]; for (let i = 0; i < v.length; i += 2) if (Math.abs(v[i]) > m) m = Math.abs(v[i]);
      t.to = Math.max(m, t.to * .8); $('kMuc').style.transform = `scale(${(1 + Math.min(1, Math.sqrt(t.to)) * .4).toFixed(2)})`;
    };
    cd.karaCham = true; qt.luu(); noi(''); veNut(); veDiem();
  }
  function tatCham() { if (!thu) return; const t = thu; thu = null; moc = null; t.bo(); $('kMuc').style.transform = ''; veNut(); veDiem(); }
  // Cắt n mẫu của một kênh, bắt đầu từ giây t0 của bộ âm thanh
  function cat(khuc, kenh, t0, n) { const o = new Float32Array(n); for (const { t, d } of khuc) { const v = Math.round((t - t0) * 48000), a = Math.max(0, -v), b = Math.min(2048, n - v); if (b > a) o.set(d[kenh].subarray(a, b), v + a); } return o; }
  function xongCau() {
    const m = moc, t = thu; moc = null; if (!m || !t || !(m.tu >= 0)) return; const { ctx } = qt, a = m.tu - .1, n = Math.round((ctx.currentTime + .2 - a) * 48000), dai = ctx.currentTime - m.tu, tong = hat.tong(); if (dai < .7) return;
    // Nhạc tới tai người hát trễ hơn lúc thu, giọng họ vào micro lại trễ thêm chừng 30 ms
    const tre = treLoi() + (ctx.outputLatency || ctx.baseLatency || 0) + .03, lan = kq;
    setTimeout(() => {
      if (kq !== lan) return; const L = cat(t.khuc, 0, a - tre, n), R = cat(t.khuc, 1, a - tre, n), V = cat(t.khuc, 2, a, n);
      if (!tho) { tho = moThoCham(); tho.onmessage = e => { const c = cho.shift(); if (c?.lan === kq) { const r = e.data || { dung: 0, giay: 0 }; kq.set(c.k, { dung: r.dung, bua: r.bua, giay: r.giay, dai: c.dai }); veDiem(c.k); } }; tho.onerror = e => { console.warn('Chấm karaoke:', e.message); cho = []; tho = null; }; }
      cho.push({ k: m.k, dai, lan }); tho.postMessage({ L, R, V, tong, k3: true }, [L.buffer, R.buffer, V.buffer]);
    }, 420);
  }
  // Bài nào cũng có nhiều nốt cùng vang nên hát bừa vẫn trúng một phần (bua). Đo trên bài thật: từ bốn tới bảy phần mười. Trừ phần đó đi rồi mới ra điểm.
  const quy = r => { const b = Math.min(.8, r.bua || 0); return Math.min(1, Math.max(0, (r.dung - b) / (1 - b) / .75)); }, coHat = r => r.giay > Math.max(.3, r.dai * .12), diemCau = r => coHat(r) ? quy(r) * Math.min(1, r.giay / (r.dai * .3)) : 0;
  function tong() {
    const ds = [...kq.entries()].map(([k, r]) => ({ k, ...r })), co = ds.filter(coHat); if (!co.length) return null; const tinh = cau.length ? ds : co;      // bài không có lời thì không biết chỗ nào phải hát, chỉ tính lúc có hát
    const w = r => r.dai; let s = 0, n = 0; for (const r of tinh) { s += w(r) * diemCau(r); n += w(r); } const g = co.reduce((a, r) => a + r.giay, 0);
    return { diem: Math.round(s / n * 100), hat: co.length, het: ds.length, giay: g };
  }
  const xoaDiem = () => { kq = new Map(); moc = null; veDiem(); };
  function veDiem(k) {
    const d = tong(); $('kDiem').hidden = !thu; $('kDiemSo').textContent = d ? d.diem : '0'; if (k === undefined) { $('kKhen').textContent = ''; return; }
    const r = kq.get(k); if (!coHat(r)) return; const v = quy(r), e = $('kKhen'); e.textContent = v >= .85 ? T('Tuyệt!') : v >= .6 ? T('Hay lắm') : v >= .35 ? T('Được') : T('Lệch tông');
    e.getAnimations().forEach(x => x.cancel()); e.animate([{ opacity: 0, transform: qt.itChuyenDong.matches ? 'none' : 'translateY(8px)' }, { opacity: 1, transform: 'none', offset: .12 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 1900, fill: 'forwards' });
  }
  function ketQua() {
    if (!mo || !$('kKq').hidden) return; const d = tong(), o = $('kKq'); o.hidden = false; hop.classList.add('ket'); hop.classList.remove('ranh'); $('kXem').hidden = true; xongKhoe = false;
    if (!d || d.giay < 3) { $('kKqSo').textContent = ''; $('kKqLoi').textContent = T('Nghe chưa đủ giọng hát để chấm điểm.'); $('kKqChu').textContent = T('Hát to hơn hoặc để micro gần miệng rồi thử lại.'); $('kKqCau').replaceChildren(); $('kKqYeu').hidden = true; $('kLai').focus(); return; }
    let luu = {}; try { luu = JSON.parse(localStorage.getItem(KHO)) || {}; } catch { /* bỏ qua */ } const cu = luu[khoa] || 0; if (d.diem > cu) { delete luu[khoa]; luu[khoa] = d.diem; for (const k of Object.keys(luu).slice(0, -300)) delete luu[k]; try { localStorage.setItem(KHO, JSON.stringify(luu)); } catch { /* đầy chỗ */ } }
    $('kKqSo').textContent = d.diem; $('kKqLoi').textContent = d.diem >= 90 ? T('Hát như ca sĩ!') : d.diem >= 75 ? T('Hát hay lắm') : d.diem >= 50 ? T('Hát ổn đó') : T('Hát thêm vài lần nữa là lên điểm');
    $('kKqChu').textContent = [cau.length ? T`Hát ${d.hat} trên ${d.het} câu.` : '', cu ? d.diem > cu ? T`Cao hơn lần trước ${d.diem - cu} điểm.` : T`Cao nhất của bạn là ${cu} điểm.` : ''].filter(Boolean).join(' ');
    const yeu = [...kq].filter(([k, r]) => cau[k] && coHat(r) && quy(r) < .5).sort((a, b) => quy(a[1]) - quy(b[1])).slice(0, 3).sort((a, b) => a[0] - b[0]);
    $('kKqYeu').hidden = !yeu.length || qt.khach(); $('kKqCau').replaceChildren(...yeu.map(([k]) => { const n = document.createElement('button'); n.type = 'button'; n.className = 'phu'; n.textContent = cau[k].tu.map(x => x[2]).join(' '); n.onclick = () => { anKq(); tua(Math.max(0, cau[k].t - 3)); }; return n; }));
    if (!qt.itChuyenDong.matches) { const b = performance.now(), len = () => { const p = Math.min(1, (performance.now() - b) / 900); $('kKqSo').textContent = Math.round(d.diem * (1 - (1 - p) ** 3)); if (p < 1 && !o.hidden) requestAnimationFrame(len); }; len(); }
    $('kLai').focus();
  }
  const anKq = () => { dangKet = false; giu = 0; $('kKq').hidden = true; hop.classList.remove('ket'); nay = -2; }, tua = s => { qt.datLuc(s); if (!chay()) qt.doiPhat(); };

  // ---- Nút ----
  let henNoi; function noi(chu) { clearTimeout(henNoi); $('kNoi').textContent = chu; if (chu) henNoi = setTimeout(() => { $('kNoi').textContent = ''; }, 6000); }
  function veNut() {
    const c = chay(), dc = chinhDuoc(), t = hat.tong(), nhan = c ? T('Tạm dừng') : T('Phát'); $('kPhat').innerHTML = `<svg aria-hidden="true"><use href="#i-${c ? 'dung' : 'phat'}"/></svg>`; $('kPhat').title = nhan; $('kPhat').setAttribute('aria-label', nhan); $('kPhat').disabled = $('kDau').disabled = qt.khach();
    $('kCham').hidden = !chamDuoc(); $('kCham').setAttribute('aria-pressed', !!thu); $('kChamChu').textContent = thu ? T('Đang chấm điểm') : T('Chấm điểm');
    $('kChinh').hidden = !dc; $('kThang').hidden = !thang(); $('kGiong').value = cd.giongHat; toDay($('kGiong')); $('kGiongO').textContent = cd.giongHat ? cd.giongHat === 100 ? T('như bản gốc') : `${cd.giongHat}%` : T('tắt');
    $('kTong').textContent = t ? `${t > 0 ? '+' : '−'}${Math.abs(t)}` : T('Gốc'); $('kHa').disabled = t <= -7; $('kNang').disabled = t >= 7;
  }
  $('kGiong').oninput = () => { hat.datGiong(+$('kGiong').value); veNut(); }; $('kHa').onclick = () => { hat.doiTong(-1); veNut(); }; $('kNang').onclick = () => { hat.doiTong(1); veNut(); };
  $('kPhat').onclick = () => { giu = 0; qt.doiPhat(); setTimeout(veNut, 60); }; $('kCham').onclick = () => { if (thu) { tatCham(); cd.karaCham = false; qt.luu(); } else batCham(); };
  $('kDau').onclick = $('kLai').onclick = () => { anKq(); xoaDiem(); tua(0); }; $('kKe').onclick = () => { anKq(); xoaDiem(); qt.keTiep(false); }; $('kXem').onclick = () => { if (chay() && !qt.khach()) qt.doiPhat(); ketQua(); };
  $('kDong').onclick = () => dong(); $('kMoLoi').onclick = () => { dong(); qt.loi().moHet(); };
  const thucNut = () => { hop.classList.remove('ranh'); clearTimeout(henNgu); henNgu = setTimeout(() => { if (mo && chay() && $('kKq').hidden && !hop.querySelector('.k-duoi:hover, .k-dau button:hover') && !document.activeElement?.matches?.('#kara input:focus-visible, #kara button:focus-visible')) hop.classList.add('ranh'); }, 3500); };
  for (const k of ['pointermove', 'pointerdown', 'keydown']) hop.addEventListener(k, thucNut);
  addEventListener('keydown', e => { if (mo && e.key === 'Escape' && !document.querySelector('dialog:modal')) dong(); });
  hop.addEventListener('keydown', e => { if (qt.khach() || e.target.matches('input') || e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); e.stopPropagation(); qt.datLuc(Math.max(0, qt.lucBai() + (e.key === 'ArrowLeft' ? -5 : 5))); });
  new ResizeObserver(() => { if (mo) { datKhung(); for (const o of O) if (cau[o.k]) vua(o); } }).observe(san); addEventListener('resize', () => mo && datKhung());

  // ---- Mở, đóng ----
  // Nghe thẳng thì khung hình của YouTube, Spotify phải nằm nguyên trên màn hình, karaoke chỉ lấy phần còn lại
  function datKhung() {
    const f = thang() ? $('thang').querySelector('iframe') : null, r = f?.getBoundingClientRect(); let tren = 0, duoi = 0; if (r?.height > 40) r.top + r.height / 2 < innerHeight / 2 ? tren = r.bottom : duoi = innerHeight - r.top;
    hop.style.top = `${Math.round(tren)}px`; hop.style.height = tren || duoi ? `${Math.round(innerHeight - tren - duoi)}px` : ''; hop.classList.toggle('ke', !!(tren || duoi));
  }
  let khoaMan = null, henAnh; const thucMan = () => { if (mo && !document.hidden) navigator.wakeLock?.request('screen').then(k => { if (mo) khoaMan = k; else k.release(); }).catch(() => {}); }; document.addEventListener('visibilitychange', thucMan);
  async function moRa() {
    if (mo) return; if (!qt.loi().dangCo()) return bao(T('Phát một bài trước đã, rồi bấm Hát karaoke.')); mo = true; qt.loi().dongBen(false); $('hopLoi').close();
    if (!thang() && !laIOS && document.fullscreenEnabled && !document.fullscreenElement && !document.documentElement.classList.contains('nho')) {
      // Toàn màn hình phải lên trước rồi mới mở hộp, lên sau thì cả trang đè lên hộp. Máy chậm lên muộn thì đóng mở hộp lại cho nằm trên cùng.
      const yc = document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (!mo) return document.exitFullscreen(); toan = true; if (hop.open) { hop.close(); hop.showModal(); } }).catch(() => {}); await Promise.race([yc, new Promise(f => setTimeout(f, 900))]); if (!mo) return;
    }
    khoa = ''; goc = null; anKq(); xoaDiem(); den = null; thang() ? hop.show() : hop.showModal(); datKhung();      // nghe thẳng thì để không khóa phần dưới, khung phát vẫn bấm được
    hat.kara(true); nap(); anh(); henAnh = setInterval(() => { anh(); if (thang() || hop.classList.contains('ke')) datKhung(); }, 1000); $('kPhat').focus({ preventScroll: true }); thucNut(); thucMan(); lechCu = null; khung();
    if (!chay() && !qt.khach()) { qt.doiPhat(); setTimeout(veNut, 100); } if (cd.karaCham && chamDuoc()) batCham();
  }
  hop.addEventListener('close', () => { if (!hop.open) dong(); });                // Esc. Còn lại thì gọi thẳng, vì cửa sổ đang ẩn thì sự kiện này tới muộn.
  function dong() {
    if (!mo) return; mo = false; if (hop.open) hop.close(); clearInterval(henAnh); clearTimeout(henNgu); tatCham(); tho?.terminate(); tho = null; cho = []; kq = new Map(); hat.kara(false); khoaMan?.release().catch(() => {}); khoaMan = null; if (toan && document.fullscreenElement) document.exitFullscreen().catch(() => {}); toan = false; qt.thuc();
  }
  document.addEventListener('fullscreenchange', () => { if (mo && toan && !document.fullscreenElement) { toan = false; dong(); } });      // Esc đã thoát toàn màn hình thì thoát luôn karaoke, khỏi bấm hai lần
  for (const n of document.querySelectorAll('.mo-kara')) n.onclick = moRa;
  return { mo: moRa, get dang() { return mo; }, thu: { get kq() { return kq; }, get thu() { return thu; }, get moc() { return moc; }, tong, ketQua, get cau() { return cau; } } };
}
