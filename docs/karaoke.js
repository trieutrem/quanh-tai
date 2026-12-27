'use strict';
/*
  Karaoke: lời to cả màn hình, giọng ca sĩ nhỏ lại, chấm điểm theo từng câu.
  Hai câu nằm so le như đầu karaoke: câu đang hát chạy màu theo từng chữ, chỗ còn lại đã là câu kế để kịp đọc trước.
  Chấm điểm: nhạc và micro đi chung một bộ thu ba kênh nên khớp nhau từng mẫu, hết câu nào thì gửi câu đó cho thoChamTong (thu-giong.js).
  Lúc micro bật thì bài hát cũng được ghi lại trong bộ nhớ (giong-hat.js) để người hát lưu nếu muốn.
  Song ca: câu nằm trên (kA) của người lên trước, câu nằm dưới (kB) của người vào sau, mỗi người chỉ được chấm câu của mình.
  Phía trên là sân khấu vẽ bằng san-khau.js. Trong phòng nghe chung thì có hai vai: người hát (vai 'hat', tiếng micro đi theo tieng-phong.js) và khán giả (vai 'xem', chỉ xem, nghe, thả tim, nhắn tin).
  Bớt giọng, đổi tông nằm ở tap-hat.js. Điện thoại nghe thẳng YouTube thì trang không đụng được vào tiếng, nên chỉ có lời.
*/
function cheKaraoke(qt) {
  const { $, cd, bao, gio, toDay, app, laIOS } = qt, hop = $('kara'), san = $('kSan'), O = [$('kA'), $('kB')], hat = qt.hat(), KHO = 'quanhtai.diem';
  let mo = false, cau = [], goc = null, bai = null, khoa = '', nay = -1, lechCu = null, vCu = 0, henNgu, toan = false, den = null, thu = null, xin = false, moc = null, xongKhoe = false, dangKet = false, giuCu = 0, giu = 0;      // giu: tới lúc nào thì bài mới tự chạy vẫn bị dừng lại để xem điểm
  let kq = new Map(), cho = [], tho = null, vai = '', vSan = 0, henVe = 0, lo = loGiong(), ghi = null, ban = null, tiengNghe = null;
  const P = () => qt.chung(), toiHat = () => P().toiHat(), hatPhong = () => P().chinhHat({ g: cd.giongHat, t: hat.tong() });
  const chay = () => { const x = qt.xaDang, w = qt.webTin; return x ? !!x.chay && !x.cho && !x.dangMo : qt.tab ? !app || !!w?.chay : !qt.au.paused; };
  const thang = () => !!qt.xaDang?.thang, chinhDuoc = () => qt.xaDang ? !thang() : !!qt.may?.datGiong, chamDuoc = () => !qt.xaDang && !!navigator.mediaDevices?.getUserMedia;
  const khoaBai = b => b ? b.yt || `${b.ten}|${b.caSi || ''}` : '';

  // ---- Lời ----
  // Mỗi câu: t lúc cất tiếng, het lúc hát xong, tu: [lúc bắt đầu, lúc xong, chữ]. Lời không ghi giờ từng chữ thì cả câu sáng một lượt.
  function xepCau(ds) {
    const ra = []; ds.forEach((d, i) => {
      if (!d.chu) return; const sau = ds[i + 1]?.t ?? Infinity, co = d.tu?.length > 1;
      const het = Math.max(d.t + .4, Math.min(sau, co ? d.tu.at(-1)[0] + 1 : d.t + Math.max(2, d.chu.length * .11)));
      ra.push({ t: d.t, het, am: d.am || '', tu: co ? d.tu.map(([t, c], k) => [t, Math.min(t + 2, d.tu[k + 1]?.[0] ?? het), c]) : [[d.t, d.t + .35, d.chu]] });
    }); return ra;
  }
  function nap() {
    const l = qt.loi().ban(), k = khoaBai(l.bai);
    if (k !== khoa) { if ((kq.size || toiHat() && P().b30?.()) && khoa && $('kKq').hidden) { giu = performance.now() + (P().sanHat ? 8000 : 6000); ketQua(); $('kKqYeu').hidden = true; } else if (!$('kKq').hidden && chay() && performance.now() > giu) anKq(); if ($('kKq').hidden) xoaDiem(); khoa = k; if (toiHat()) hatPhong(); }
    bai = l.bai; goc = l.dong; cau = xepCau(goc); nay = -2; moc = null; for (const o of O) { o.k = null; o.textContent = ''; }
    $('kTen').textContent = bai?.ten || $('ten').textContent; veVai();
    veBao(l); veNut();
  }
  function veBao(l) {
    const chu = cau.length ? '' : l.chua ? T('Lời bài này chưa khớp giờ với nhạc. Mở lời, bấm vào câu đang hát là khớp.') : l.tim ? T('Đang tìm lời.') : l.co ? T('Lời bài này không ghi giờ nên không chạy theo nhạc được.') : vai === 'xem' || !chamDuoc() ? T('Bài này chưa có lời.') : T('Bài này chưa có lời. Bạn vẫn hát và chấm điểm được.');
    $('kBaoChu').textContent = chu; $('kBao').hidden = !chu; $('kMoLoi').hidden = l.tim || !bai || vai === 'xem'; $('kMoLoi').textContent = l.chua ? T('Khớp lời') : T('Mở lời bài hát');
  }
  function vua(o) {                                          // câu dài thì chữ nhỏ lại cho vừa hai dòng, màn hình đứng thì ba dòng
    const cao = san.clientHeight * .3, dong = san.clientHeight > san.clientWidth ? 3.95 : 2.7; let c = parseFloat(getComputedStyle(san).fontSize); o.style.fontSize = '';
    for (let i = 0; i < 14 && (o.offsetHeight > cao || o.offsetHeight > c * dong || o.scrollWidth > o.clientWidth + 1) && c > 20; i++) { c *= .91; o.style.fontSize = `${c}px`; }
  }
  function datCau(o, k) {
    if (o.k === k) return; o.k = k; const d = cau[k];
    o.replaceChildren(...(d ? d.tu.flatMap(([, , c], i) => { const e = document.createElement('i'); e.textContent = c; return i ? [' ', e] : [e]; }) : [])); o.chu = [...o.children]; if (d?.am) { const e = document.createElement('small'); e.textContent = d.am; o.append(e); } o.p = o.chu.map(() => 0);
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
    if (g - vSan > (qt.sieu() ? 2000 : [31, 44, 90][qt.itChuyenDong.matches ? 2 : qt.mucNhe()]) && !hop.classList.contains('thap')) { vSan = g; qt.san.veTo($('kNen')); }
    const l = qt.loi().ban(); if (l.dong !== goc || khoaBai(l.bai) !== khoa) nap(); else if (!cau.length && g % 500 < 50) veBao(l);
    const t = qt.lucBai() + .1, c = chay(), lech = t - g / 1000, nhay = lechCu !== null && Math.abs(lech - lechCu) > 1.5; lechCu = !c ? null : lechCu === null || nhay ? lech : lechCu + (lech - lechCu) * .02;      // giờ của trang web mỗi giây mới báo một lần, có lúc đứng rồi nhảy bù, chưa phải là tua
    if (!c || nhay) { moc = null; if (nhay) { nay = -2; for (const o of O) o.k = null; } }
    if (c !== hop.classList.contains('chay')) { hop.classList.toggle('chay', c); veNut(); }
    if (!$('kKq').hidden) { if (c && !qt.khach() && g < giu && g - giuCu > 700) { giuCu = g; qt.doiPhat(); } return; }
    if (cau.length) veLoi(t); else if (thu && c) { const k = `d${Math.floor(t / 6)}`; if (moc?.k !== k) { if (moc) xongCau(); moc = { k, tu: qt.ctx.currentTime }; } }
    const dai = qt.daiNghe(), p = dai ? Math.min(1, t / dai) : 0; $('kTien').style.transform = `scaleX(${p.toFixed(4)})`;
    if (thu && c && kq.size && dai > 20 && dai - t < (qt.tab ? 1.7 : .9) && !dangKet && (!qt.khach() || toiHat())) { dangKet = true; if (moc) xongCau(); if (qt.khach()) giu = performance.now() + 9000; else qt.doiPhat(); setTimeout(ketQua, 900); }
  }

  // ---- Trong phòng nghe chung ----
  function veVai() {
    const s = P().sanHat, xem = vai === 'xem', trong = document.body.classList.contains('trong-phong') && document.body.dataset.phong !== undefined; hop.classList.toggle('xem', xem); hop.classList.toggle('co-phong', trong);
    const ca = s?.i2 !== undefined, vc = P().vaiSan(); hop.classList.toggle('song-ca', !!ca); $('kCa').textContent = xem && s ? T`${P().tenSan(s)} đang hát` : bai?.caSi || ''; $('kCaTen').hidden = !ca || !cau.length; if (ca) { $('kCa1').textContent = vc === 0 ? T('Câu của bạn') : s.ten; $('kCa2').textContent = vc === 1 ? T('Câu của bạn') : s.ten2; }
    for (const o of O) o.classList.toggle('nhuong', vc !== null && O.indexOf(o) !== vc); P().vui()?.veSao($('kSao')); $('kPhongO').hidden = !xem || !trong; $('kChatDs').hidden = !trong; veNut();
  }
  async function moPhong() {                                 // bắt đầu hát cho cả phòng nghe
    if (!thu) await batCham(true); if (!thu || !mo) return veNut(); P().batDauHat({ g: cd.giongHat, t: hat.tong() }, thu.duong); noi(T('Cả phòng đang nghe bạn hát. Nên đeo tai nghe để tiếng nhạc không lọt vào micro.')); veNut();
  }
  // Điểm của người đang hát ở máy khác gửi sang
  function nhanDiem(k, d, ten) {
    if (!mo || vai !== 'xem') return; $('kDiem').hidden = d === null; $('kDiemSo').textContent = d ?? ''; if (k !== 'ket') return;
    giu = performance.now() + 9000; const o = $('kKq'); o.hidden = false; hop.classList.add('ket'); $('kKqSo').textContent = d ?? ''; $('kKqLoi').textContent = d === null ? T`${ten} hát xong rồi. Vỗ tay nào!` : loiKhen(d); $('kKqChu').textContent = ten; $('kKqYeu').hidden = true; $('kKqNut').hidden = true; $('kThu').hidden = true; phao(d); clearTimeout(henVe); const het = () => { if (vai !== 'xem') return; const c = P().vui().S.thi?.cham; if (c && !c.da.includes(P().soToi())) { henVe = setTimeout(het, 1500); return; } P().sanHat ? anKq() : dong(); }; henVe = setTimeout(het, 9000);
  }
  const hetSan = () => { if (!mo || vai !== 'xem') return; if (!$('kKq').hidden) return; bao(T('Người hát đã xuống sân khấu.')); dong(); };
  const phao = d => { if (d !== null && d < 50) return; qt.san.no(5); if (d >= 75) setTimeout(() => mo && qt.san.no(5), 700); if (d >= 90) setTimeout(() => mo && qt.san.no(2), 1200); }, loiKhen = d => d >= 90 ? T('Hát như ca sĩ!') : d >= 75 ? T('Hát hay lắm') : d >= 50 ? T('Hát ổn đó') : T('Hát thêm vài lần nữa là lên điểm');

  // ---- Chấm điểm ----
  const treLoi = () => (qt.may instanceof MayDuPhong ? 0 : TRE_DUNG_SAN / 48000) + qt.treChen;
  const phien = kieu => { if (laIOS && navigator.audioSession) navigator.audioSession.type = kieu; };
  async function batCham(phong) {
    if (thu || xin) return; if (!phong && !chamDuoc()) return noi(T('Chấm điểm cần phát nhạc ngay trên máy này.'));
    xin = true; phien('play-and-record'); let luong;
    // Máy tính hay mở loa ngoài: nhờ trình duyệt lọc tiếng nhạc khỏi micro, kẻo nhạc cũng được chấm. Điện thoại mà bật lọc thì nhạc bị chuyển sang tiếng cuộc gọi.
    try { luong = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: !matchMedia('(pointer: coarse)').matches, noiseSuppression: false, autoGainControl: false } }); await qt.moMay(); }
    catch (e) { phien('playback'); veNut(); return noi(e.name === 'NotFoundError' ? T('Không thấy micro nào. Cắm micro hoặc tai nghe có micro rồi thử lại.') : T('Chưa được phép dùng micro. Cho phép trong cài đặt của máy rồi thử lại.')); }
    finally { xin = false; }
    const thoi = () => { luong.getTracks().forEach(t => t.stop()); phien('playback'); }; if (!mo) return thoi();
    const { ctx } = qt, hai = new GainNode(ctx, { channelCount: 2, channelCountMode: 'explicit' }), tach = ctx.createChannelSplitter(2), gop = ctx.createChannelMerger(3), mic = ctx.createMediaStreamSource(luong), cam = new GainNode(ctx, { gain: 0 }); let nut;
    try { nut = new AudioWorkletNode(ctx, 'quanh-tai-thu', { channelCount: 3, channelCountMode: 'explicit', channelInterpretation: 'discrete', processorOptions: { kenh: 3 } }); } catch { thoi(); return noi(T('Trình duyệt này không thu âm được. Thử trong ứng dụng Quanh tai hoặc Chrome.')); }
    hai.connect(tach); tach.connect(gop, 0, 0); tach.connect(gop, 1, 1); mic.connect(gop, 0, 2); gop.connect(nut).connect(cam).connect(ctx.destination); qt.nghe(hai); qt.banRon.add('kara');
    let nghe2 = null; if (qt.may?.ghi) try { nghe2 = new AudioWorkletNode(ctx, 'quanh-tai-thu', { channelCount: 2, channelCountMode: 'explicit', processorOptions: { kenh: 2 } }); qt.may.ghi.connect(nghe2); nghe2.connect(cam); nghe2.port.onmessage = ({ data }) => ghi?.nhac(data.t, data.d[0], data.d[1] || data.d[0], chay()); } catch { nghe2 = null; }
    P().thuHat((luc, v) => ghi?.giong(luc, v)); moiGhi();
    const t = thu = { duong: luong.getAudioTracks()[0], khuc: [], to: 0, bo() { nut.port.onmessage = null; nut.port.postMessage('thoi'); qt.thoiNghe(hai); if (nghe2) { nghe2.port.onmessage = null; nghe2.port.postMessage('thoi'); qt.may.ghi.disconnect(nghe2); nghe2.disconnect(); } P().thuHat(null); for (const n of [hai, tach, gop, mic, nut, cam]) n.disconnect(); thoi(); qt.banRon.delete('kara'); if (!chay()) qt.choNghi(); } };
    luong.getTracks()[0].onended = () => { if (thu === t) { tatCham(); noi(T('Micro vừa bị ngắt.')); } };
    nut.port.onmessage = ({ data }) => {
      const g = lo(data.d[2], cd.hieuGiong), tre = (ctx.outputLatency || ctx.baseLatency || 0) + .03 + g.tre; if (toiHat()) P().khucHat(data.t, g); ghi?.giong(data.t - tre, g.v); t.khuc.push(data); while (t.khuc[0].t < data.t - 45) t.khuc.shift(); let m = 0; const v = data.d[2]; for (let i = 0; i < v.length; i += 2) if (Math.abs(v[i]) > m) m = Math.abs(v[i]);
      t.to = Math.max(m, t.to * .8); $('kMuc').style.transform = `scale(${(1 + Math.min(1, Math.sqrt(t.to)) * .4).toFixed(2)})`;
    };
    if (!phong) { cd.karaCham = true; qt.luu(); } noi(''); veNut(); veDiem();
  }
  function tatCham() { if (!thu) return; const t = thu; if (toiHat()) P().thoiHat(); thu = null; moc = null; t.bo(); $('kMuc').style.transform = ''; veNut(); veDiem(); }
  // Cắt n mẫu của một kênh, bắt đầu từ giây t0 của bộ âm thanh
  function cat(khuc, kenh, t0, n) { const o = new Float32Array(n); for (const { t, d } of khuc) { const v = Math.round((t - t0) * 48000), a = Math.max(0, -v), b = Math.min(2048, n - v); if (b > a) o.set(d[kenh].subarray(a, b), v + a); } return o; }
  const cuaMinh = k => { const v = P().vaiSan(); return v === null || !toiHat() || typeof k !== 'number' || k % 2 === v; };
  function xongCau() {
    const m = moc, t = thu; moc = null; if (!m || !cuaMinh(m.k) || !t || !(m.tu >= 0) || !chamDuoc()) return; const { ctx } = qt, a = m.tu - .1, n = Math.round((ctx.currentTime + .2 - a) * 48000), dai = ctx.currentTime - m.tu, tong = hat.tong(); if (dai < .7) return;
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
  const xoaDiem = () => { kq = new Map(); moc = null; veDiem(); if (thu) moiGhi(); };

  // ---- Bản thu bài vừa hát ----
  function moiGhi() { ghi?.bo(); ghi = moBanGhi(); ghi.bai = null; }
  // Chốt bản đang ghi. Hát chưa được mười lăm giây hoặc không có giọng thì thôi.
  function chotGhi() { const g = ghi; ghi = null; if (!g) return; if (g.giay < 15 || !g.coGiong) return g.bo(); ban = { g, ten: bai?.ten || $('kTen').textContent || T('Bài hát'), caSi: P().nguoiHat() || cd.ten || T('Mình hát'), anh: bai?.anh, xong: null }; }
  const layBan = b => b.xong ??= b.g.xong({ ten: b.ten, caSi: b.caSi, anh: b.anh }).catch(e => { console.warn('Ghi bài hát:', e); return null; });
  async function luuBan(b) { const f = await layBan(b); if (!f) return noi(T('Bản thu này bị lỗi nên không lưu được.')); const chu = [...b.caSi].slice(0, 40).join(''); qt.dua(f.blob, qt.tenFile({ ten: b.ten }, f.kieu, T`${chu} hát`)); }
  async function ngheBan() { if (tiengNghe) return thoiNgheBan(); const b = ban, f = b && await layBan(b); if (!f || b !== ban) return; const a = tiengNghe = new Audio(URL.createObjectURL(f.blob)); a.volume = cd.volume; a.onended = thoiNgheBan; $('kNgheLai').textContent = T('Dừng nghe'); if (chay() && !qt.khach()) qt.doiPhat(); a.play().catch(thoiNgheBan); }
  function thoiNgheBan() { if (!tiengNghe) return; tiengNghe.pause(); URL.revokeObjectURL(tiengNghe.src); tiengNghe = null; $('kNgheLai').textContent = T('Nghe lại'); }
  $('kLuu').onclick = () => ban && luuBan(ban); $('kNgheLai').onclick = ngheBan;
  function veDiem(k) {
    if (vai === 'xem') return; const d = tong(); if (d && k !== undefined && toiHat()) P().guiDiem('diem', d.diem); $('kDiem').hidden = !thu || !chamDuoc(); $('kDiemSo').textContent = d ? d.diem : '0'; if (k === undefined) { $('kKhen').textContent = ''; return; }
    const r = kq.get(k); if (!coHat(r)) return; const v = quy(r), e = $('kKhen'); e.textContent = v >= .85 ? T('Tuyệt!') : v >= .6 ? T('Hay lắm') : v >= .35 ? T('Được') : T('Lệch tông');
    e.getAnimations().forEach(x => x.cancel()); e.animate([{ opacity: 0, transform: qt.itChuyenDong.matches ? 'none' : 'translateY(8px)' }, { opacity: 1, transform: 'none', offset: .12 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 1900, fill: 'forwards' });
  }
  function ketQua() {
    if (!mo || vai === 'xem' || !$('kKq').hidden) return; const d = tong(), o = $('kKq'); ban = null; chotGhi(); $('kThu').hidden = !ban; $('kKqNut').hidden = false; $('kLai').hidden = $('kKe').hidden = qt.khach(); if (toiHat()) P().guiDiem('ket', d && d.giay >= 3 ? d.diem : null); if (d && d.giay >= 3) phao(d.diem); o.hidden = false; hop.classList.add('ket'); hop.classList.remove('ranh'); $('kXem').hidden = true; xongKhoe = false;
    if (!d || d.giay < 3) { $('kKqSo').textContent = ''; $('kKqLoi').textContent = T('Nghe chưa đủ giọng hát để chấm điểm.'); $('kKqChu').textContent = T('Hát to hơn hoặc để micro gần miệng rồi thử lại.'); $('kKqCau').replaceChildren(); $('kKqYeu').hidden = true; $('kLai').focus(); return; }
    let luu = {}; try { luu = JSON.parse(localStorage.getItem(KHO)) || {}; } catch { /* bỏ qua */ } const cu = luu[khoa] || 0; if (d.diem > cu) { delete luu[khoa]; luu[khoa] = d.diem; for (const k of Object.keys(luu).slice(0, -300)) delete luu[k]; try { localStorage.setItem(KHO, JSON.stringify(luu)); } catch { /* đầy chỗ */ } }
    $('kKqSo').textContent = d.diem; $('kKqLoi').textContent = loiKhen(d.diem);
    $('kKqChu').textContent = [cau.length ? T`Hát ${d.hat} trên ${d.het} câu.` : '', cu ? d.diem > cu ? T`Cao hơn lần trước ${d.diem - cu} điểm.` : T`Cao nhất của bạn là ${cu} điểm.` : ''].filter(Boolean).join(' ');
    const yeu = [...kq].filter(([k, r]) => cau[k] && coHat(r) && quy(r) < .5).sort((a, b) => quy(a[1]) - quy(b[1])).slice(0, 3).sort((a, b) => a[0] - b[0]);
    $('kKqYeu').hidden = !yeu.length || qt.khach(); $('kKqCau').replaceChildren(...yeu.map(([k]) => { const n = document.createElement('button'); n.type = 'button'; n.className = 'phu'; n.textContent = cau[k].tu.map(x => x[2]).join(' '); n.onclick = () => { anKq(); tua(Math.max(0, cau[k].t - 3)); }; return n; }));
    if (!qt.itChuyenDong.matches) { const b = performance.now(), len = () => { const p = Math.min(1, (performance.now() - b) / 900); $('kKqSo').textContent = Math.round(d.diem * (1 - (1 - p) ** 3)); if (p < 1 && !o.hidden) requestAnimationFrame(len); }; len(); }
    $('kLai').focus();
  }
  const anKq = () => { thoiNgheBan(); dangKet = false; giu = 0; $('kKq').hidden = true; hop.classList.remove('ket'); nay = -2; }, tua = s => { qt.datLuc(s); if (!chay()) qt.doiPhat(); };

  // ---- Nút ----
  // Điện thoại: phần chỉnh giọng (người hát) và biểu cảm (người xem) thu lại sau một nút
  function moThem(co) { hop.classList.toggle('mo-them', co); for (const k of ['kThem', 'kCxMo']) $(k).setAttribute('aria-expanded', co); }
  $('kThem').onclick = $('kCxMo').onclick = () => moThem(!hop.classList.contains('mo-them'));
  let henNoi; function noi(chu) { clearTimeout(henNoi); $('kNoi').textContent = chu; if (chu) henNoi = setTimeout(() => { $('kNoi').textContent = ''; }, 6000); }
  // Lời xin, lời rủ hiện ngay trên sân khấu, khỏi phải thoát ra mới bấm được
  function hoi(chu, nut, lam, lau, khong) {
    const ds = $('kHoi'); for (const x of [...ds.children]) if (x.dataset.chu === chu) x.xoa(); while (ds.children.length > 2) ds.firstChild.xoa();
    const o = document.createElement('div'), c = document.createElement('p'), co = document.createElement('button'), kh = document.createElement('button'); o.dataset.chu = c.textContent = chu; co.type = kh.type = 'button'; co.className = 'chinh'; kh.className = 'phu'; co.textContent = nut; kh.textContent = khong ? T('Từ chối') : T('Để sau');
    const hen = setTimeout(() => o.xoa(), lau); o.xoa = () => { clearTimeout(hen); o.remove(); }; co.onclick = () => { ds.replaceChildren(); $('bao').hidden = true; lam?.(); }; kh.onclick = () => { o.xoa(); $('bao').hidden = true; khong?.(); }; o.append(c, co, kh); ds.append(o); thucNut();
  }
  function veNut() {
    const c = chay(), dc = chinhDuoc(), t = hat.tong(), nhan = c ? T('Tạm dừng') : T('Phát'); $('kPhat').innerHTML = `<svg aria-hidden="true"><use href="#i-${c ? 'dung' : 'phat'}"/></svg>`; $('kPhat').title = nhan; $('kPhat').setAttribute('aria-label', nhan); $('kPhat').disabled = $('kDau').disabled = qt.khach();
    const s = P().sanHat, th = toiHat(), xem = vai === 'xem'; $('kPhat').parentElement.hidden = xem; $('kCham').hidden = xem || th || !chamDuoc(); $('kCham').setAttribute('aria-pressed', !!thu); $('kChamChu').textContent = thu ? T('Đang chấm điểm') : T('Chấm điểm');
    $('kPhong').hidden = xem || !hop.classList.contains('co-phong') || !!s && !th; $('kPhong').setAttribute('aria-pressed', th); $('kPhongChu').textContent = th ? T('Cả phòng đang nghe') : T('Hát cho cả phòng'); $('kChinh').hidden = xem || !dc || P().vaiSan() === 1; $('kHieuO').hidden = xem || !thu; $('kHieu').value = cd.hieuGiong; const b30 = P().b30(), mot = !!s && s.i2 === undefined; $('kRu').hidden = !b30 || !(th ? s?.i === P().soToi() : xem && mot); $('kRu').textContent = !th ? T('Xin hát cùng') : mot ? T('Rủ song ca') : T`Mời ${s?.ten2 || ''} xuống`; $('kQua').hidden = !xem || !b30; $('kThang').hidden = xem || !thang(); $('kThem').hidden = ['kChinh', 'kThang', 'kHieuO', 'kRu'].every(k => $(k).hidden); $('kGiong').value = cd.giongHat; toDay($('kGiong')); $('kGiongO').textContent = cd.giongHat ? cd.giongHat === 100 ? T('như bản gốc') : `${cd.giongHat}%` : T('tắt');
    $('kTong').textContent = t ? `${t > 0 ? '+' : '−'}${Math.abs(t)}` : T('Gốc'); $('kHa').disabled = t <= -7; $('kNang').disabled = t >= 7;
  }
  $('kHieu').replaceChildren(...Object.entries(HIEU_GIONG).map(([k, t]) => new Option(t, k))); $('kHieu').onchange = () => { cd.hieuGiong = $('kHieu').value; qt.luu(); noi(cd.hieuGiong === 'khong' ? '' : toiHat() ? T('Cả phòng nghe giọng này. Bạn thì vẫn nghe giọng thật của mình.') : T('Bản thu sẽ có giọng này. Bạn thì vẫn nghe giọng thật của mình.')); };
  $('kRu').onclick = e => {
    const s = P().sanHat, V = P().vui(); if (!s) return; if (!toiHat()) { V.lam('xinCa'); return noi(T`Đã xin hát cùng ${s.ten}.`); } if (s.i2 !== undefined) return V.lam('thoiCa');
    const ds = P().cacNguoi().filter(n => !n.toi && !n.cam && !n.cu); if (!ds.length) return noi(T('Chưa có ai khác trong phòng để rủ.')); moMenu(e.currentTarget, ds.map(n => ({ chu: n.ten, lam() { V.lam('moiCa', { i: n.i }); noi(T`Đã rủ ${n.ten}. Bên đó đồng ý thì lên ngay.`); } })), T('Rủ ai song ca'));
  };
  const chinhXong = () => { veNut(); if (toiHat()) hatPhong(); };
  $('kGiong').oninput = () => { hat.datGiong(+$('kGiong').value); chinhXong(); }; $('kHa').onclick = () => { hat.doiTong(-1); chinhXong(); }; $('kNang').onclick = () => { hat.doiTong(1); chinhXong(); }; $('kPhong').onclick = () => { if (toiHat()) { P().thoiHat(); if (!chamDuoc() || !cd.karaCham) tatCham(); veVai(); } else moPhong(); };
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
    hop.style.top = `${Math.round(tren)}px`; hop.style.height = tren || duoi ? `${Math.round(innerHeight - tren - duoi)}px` : ''; hop.classList.toggle('ke', !!(tren || duoi)); hop.classList.toggle('thap', hop.clientHeight < (tren || duoi ? 370 : 280));
  }
  let khoaMan = null, henAnh; const thucMan = () => { if (mo && !document.hidden) navigator.wakeLock?.request('screen').then(k => { if (mo) khoaMan = k; else k.release(); }).catch(() => {}); }; document.addEventListener('visibilitychange', thucMan);
  // o.hat: vào là hát cho cả phòng luôn. o.xem: ngồi dưới xem. o.tu: tự hiện ra, không phải do bấm nút nên đừng chiếm cả màn hình.
  async function moRa(o = {}) {
    if (o.xem && !P().sanHat) return; if (mo) { if (o.xem && vai !== 'xem') { tatCham(); vai = 'xem'; hat.kara(false); } if (o.xem) { clearTimeout(henVe); anKq(); xoaDiem(); $('kDiem').hidden = true; veVai(); } else if (o.hat && !toiHat()) { if (vai === 'xem') { vai = ''; clearTimeout(henVe); anKq(); hat.kara(true); veVai(); } moPhong(); } return; } if (!qt.loi().dangCo()) return bao(T('Phát một bài trước đã, rồi bấm Hát karaoke.')); mo = true; vai = o.xem ? 'xem' : ''; moThem(false); qt.loi().dongBen(false); $('hopLoi').close();
    if (!o.tu && !thang() && !laIOS && document.fullscreenEnabled && !document.fullscreenElement && !document.documentElement.classList.contains('nho')) {
      // Toàn màn hình phải lên trước rồi mới mở hộp, lên sau thì cả trang đè lên hộp. Máy chậm lên muộn thì đóng mở hộp lại cho nằm trên cùng.
      const yc = document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (!mo) return document.exitFullscreen(); toan = true; if (hop.open) { hop.close(); hop.showModal(); } }).catch(() => {}); await Promise.race([yc, new Promise(f => setTimeout(f, 900))]); if (!mo) return;
    }
    khoa = ''; goc = null; anKq(); xoaDiem(); den = null; thang() ? hop.show() : hop.showModal(); datKhung();      // nghe thẳng thì để không khóa phần dưới, khung phát vẫn bấm được
    hop.style.setProperty('--day', qt.san.day()); if (!o.xem) hat.kara(true); qt.giuToc('kara', true); nap(); henAnh = setInterval(() => { if (thang() || hop.classList.contains('ke')) datKhung(); }, 1000); $('kPhat').focus({ preventScroll: true }); thucNut(); thucMan(); lechCu = null; khung();
    if (!chay() && !qt.khach()) { qt.doiPhat(); setTimeout(veNut, 100); } if (o.xem) return; if (o.hat) moPhong(); else if (cd.karaCham && chamDuoc()) batCham();
  }
  hop.addEventListener('close', () => { if (!hop.open) dong(); });                // Esc. Còn lại thì gọi thẳng, vì cửa sổ đang ẩn thì sự kiện này tới muộn.
  function dong() {
    if (!mo) return; mo = false; qt.giuToc('kara', false); $('kHoi').replaceChildren(); thoiNgheBan(); if (ghi && toiHat()) { ban = null; chotGhi(); } ghi?.bo(); ghi = null; if (hop.open) hop.close(); clearInterval(henAnh); clearTimeout(henNgu); clearTimeout(henVe); if (toiHat()) P().thoiHat(); tatCham(); vai = ''; tho?.terminate(); tho = null; cho = []; kq = new Map(); hat.kara(false); khoaMan?.release().catch(() => {}); khoaMan = null; if (toan && document.fullscreenElement) document.exitFullscreen().catch(() => {}); toan = false; qt.thuc();
  }
  document.addEventListener('fullscreenchange', () => { if (mo && toan && !document.fullscreenElement) { toan = false; dong(); } });      // Esc đã thoát toàn màn hình thì thoát luôn karaoke, khỏi bấm hai lần
  for (const n of document.querySelectorAll('.mo-kara')) n.onclick = () => moRa(P().sanHat && !toiHat() ? { xem: true } : {});
  return { mo: moRa, dong, hetSan, nhanDiem, noi: c => mo && noi(c), hoi, banThu() { const b = ban; return b ? () => luuBan(b) : null; }, veVai: () => mo && veVai(), get dang() { return mo; }, thu: { get kq() { return kq; }, get vai() { return vai; }, get thu() { return thu; }, get moc() { return moc; }, tong, ketQua, get cau() { return cau; } } };
}
