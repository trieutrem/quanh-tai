'use strict';
/*
  Thu giọng lúc tập hát: micro thu giọng người hát, ghép lại đúng nhịp với bài, nghe lại, chấm tông và lưu thành file.
  Bản thu chỉ nằm trong bộ nhớ của máy này, không gửi đi đâu.
*/

// Chạy trong Worker. L, R là đoạn bài hát, V là giọng, cùng 16 kHz và đã khớp nhau từng mẫu. tong: bài đang nâng hạ mấy nửa cung.
// Cách chấm: từng lúc, tìm cao độ của giọng rồi xem nốt đó có nổi bật trong phần nằm giữa bản thu (chỗ của giọng ca sĩ) hay không.
// Hát cao hay thấp hơn đúng một quãng tám vẫn tính là đúng, vì nam hát bài nữ là chuyện thường.
function thoChamTong({ FFT }) {
  const SR = 16000, N = 4096, B = 1024, NB = 120;            // 120 ô mỗi quãng tám, mỗi ô 10 cent
  // Bớt từ 48 xuống 16 kHz (karaoke gửi thẳng tiếng vừa thu): lọc phần trên 7 kHz rồi lấy một trong ba mẫu
  const LOC = Float64Array.from({ length: 49 }, (_, i) => { const x = i - 24, h = .42 + .5 * Math.cos(Math.PI * x / 24.5) + .08 * Math.cos(2 * Math.PI * x / 24.5); return h * (x ? Math.sin(2 * Math.PI * 7 / 48 * x) / (Math.PI * x) : 14 / 48); });
  const giam = x => { const o = new Float32Array(Math.floor(x.length / 3)); for (let i = 0; i < o.length; i++) { let s = 0; for (let k = 0; k < 49; k++) s += LOC[k] * (x[i * 3 + k - 24] || 0); o[i] = s; } return o; };
  onmessage = ({ data: { L, R, V, tong, k3 } }) => {
    if (k3) [L, R, V] = [L, R, V].map(giam);
    const fft = new FFT(N), re = new Float64Array(N), im = new Float64Array(N), cua = Float64Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), so = Math.floor((V.length - N) / B);
    if (so < 4) return postMessage(null);
    const day = Array.from({ length: NB }, (_, p) => { const ds = []; for (let f = 65.406 * 2 ** (p / NB); f < 1000; f *= 2) if (f > 95) for (let h = 1, w = 1; h < 5; h++, w *= .7) ds.push([f * h * N / SR, w]); return ds; });
    const pho = new Float32Array(so * NB), to = new Float32Array(so), H = N / 2, m = new Float64Array(H), tb = new Float64Array(H + 1);
    for (let t = 0; t < so; t++) {
      for (let i = 0; i < N; i++) { re[i] = (L[t * B + i] || 0) * cua[i]; im[i] = (R[t * B + i] || 0) * cua[i]; } fft.chay(re, im);
      let e = 0;
      for (let k = 1; k < H; k++) {                          // phần giống nhau ở hai kênh trừ đi phần khác nhau
        const j = N - k, lr = re[k] + re[j], li = im[k] - im[j], rr = im[k] + im[j], ri = re[j] - re[k], g = Math.hypot(lr + rr, li + ri), b = Math.hypot(lr - rr, li - ri);
        m[k] = Math.sqrt(Math.max(0, g - 1.5 * b)); e += g * g;
      }
      to[t] = e; for (let k = 0; k < H; k++) tb[k + 1] = tb[k] + m[k];
      for (let k = H - 1; k > 0; k--) { const r = Math.max(12, k >> 2), a = Math.max(0, k - r), b = Math.min(H, k + r + 1), n = (tb[b] - tb[a]) / (b - a); m[k] = n > 0 ? Math.min(6, m[k] / n) : 0; }
      for (let p = 0; p < NB; p++) { let s = 0; for (const [k, w] of day[p]) { const a = k | 0, u = k - a; s += w * (m[a] * (1 - u) + m[a + 1] * u); } pho[t * NB + p] = s; }
    }
    // cao độ của giọng: YIN, từ 75 đến 900 Hz
    const W = 1024, T0 = 17, T1 = 214, cao = new Float32Array(so).fill(-1), manh = new Float32Array(so), d = new Float64Array(T1 + 2);
    for (let t = 0; t < so; t++) {
      const o = t * B + (N - W - T1 >> 1); let e = 0; for (let i = 0; i < W; i++) e += V[o + i] ** 2; manh[t] = Math.sqrt(e / W);
      let tich = 0, tau = -1; d[0] = 1;
      for (let k = 1; k <= T1 + 1; k++) { let s = 0; for (let i = 0; i < W; i += 1) { const x = V[o + i] - V[o + i + k]; s += x * x; } tich += s; d[k] = tich ? s * k / tich : 1; }
      for (let k = T0; k <= T1; k++) if (d[k] < .18 && d[k] <= d[k + 1]) { tau = k; break; }
      if (tau > 0) { const a = d[tau - 1], b = d[tau], c = d[tau + 1], x = a + c - 2 * b; cao[t] = SR / (tau + (x > 0 ? (a - c) / (2 * x) : 0)); }
    }
    const xep = [...manh].sort((a, b) => a - b), nguong = Math.max(.0025, xep[Math.floor(so * .95)] * .1), toMax = Math.max(...to), diem = new Float32Array(so).fill(-1); let co = 0, dung = 0, bua = 0;
    // bua: hát bừa một nốt bất kỳ thì trúng được bao nhiêu phần. Bài phối dày, nhiều nốt cùng vang thì số này cao, karaoke.js trừ đi rồi mới ra điểm.
    const qua = new Uint8Array(so * NB); for (let u = 0; u < so; u++) { let b = 0; for (let q = 0; q < NB; q++) b = Math.max(b, pho[u * NB + q]); if (b) for (let p = 0; p < NB; p++) if (pho[u * NB + p] / b > .72) for (let q = -4; q <= 4; q++) qua[u * NB + (p + q + NB) % NB] = 1; }
    const lot = t => { let n = 0; for (let p = 0; p < NB; p++) for (let u = Math.max(0, t - 2); u <= Math.min(so - 1, t + 2); u++) if (qua[u * NB + p]) { n++; break; } return n / NB; };
    for (let t = 0; t < so; t++) {
      if (cao[t] < 0 || manh[t] < nguong || to[t] < toMax * 1e-5) continue;
      if (t && t < so - 1 && Math.min(Math.abs(Math.log2(cao[t] / (cao[t - 1] > 0 ? cao[t - 1] : 1e9))), Math.abs(Math.log2(cao[t] / (cao[t + 1] > 0 ? cao[t + 1] : 1e9)))) > .08) continue;   // đang lướt nhanh giữa hai nốt thì bỏ qua
      const p = Math.round(((Math.log2(cao[t] / 65.406) - tong / 12) % 1 + 1) % 1 * NB) % NB; let v = 0, dinh = 0;
      for (let u = Math.max(0, t - 2); u <= Math.min(so - 1, t + 2); u++) { let a = 0, b = 0; for (let q = -4; q <= 4; q++) a = Math.max(a, pho[u * NB + (p + q + NB) % NB]); for (let q = 0; q < NB; q++) b = Math.max(b, pho[u * NB + q]); if (b && a / b > v / (dinh || 1)) { v = a; dinh = b; } }
      const r = dinh ? v / dinh : 0; diem[t] = r; co++; bua += lot(t); if (r > .72) dung++;
    }
    // những đoạn bốn giây hay lạc nhất
    const D = Math.round(4 * SR / B), xau = [];
    for (let a = 0; a < so; a += D) { let n = 0, s = 0; for (let t = a; t < Math.min(so, a + D); t++) if (diem[t] >= 0) { n++; if (diem[t] > .72) s++; } if (n > D * .3 && s / n < .55) xau.push({ tu: a * B / SR, den: Math.min(so, a + D) * B / SR, dung: s / n }); }
    postMessage({ dung: co ? dung / co : 0, bua: co ? bua / co : 0, giay: co * B / SR, xau: xau.sort((a, b) => a.dung - b.dung).slice(0, 3).sort((a, b) => a.tu - b.tu) });
  };
}

function moThoCham() {
  const ma = `var sampleRate=48000;class AudioWorkletProcessor{constructor(){this.port={postMessage(){}}}}function registerProcessor(){}(${thoChamTong})((${loiAmThanh})())`, u = URL.createObjectURL(new Blob([ma], { type: 'text/javascript' })), w = new Worker(u);
  setTimeout(() => URL.revokeObjectURL(u), 10000); return w;
}

function cheThuGiong(qt, hat) {
  const { $, bao, gio, toDay } = qt, giua = ds => [...ds].sort((a, b) => a - b)[ds.length >> 1];
  let thu = null, rec = null, xin = false, nghe = false, nguon = null, lanPhat = 0, henXem;
  const treLoi = () => (qt.may instanceof MayDuPhong ? 0 : TRE_DUNG_SAN / 48000) + qt.treChen;   // nhạc vào bộ 8D bao lâu thì ra

  const phienTieng = kieu => { if (qt.laIOS && navigator.audioSession) navigator.audioSession.type = kieu; };   // iPhone đang ở kiểu chỉ phát thì không cho dùng micro

  // ---- Thu ----
  async function bat() {
    if (thu || xin) return;
    const b = qt.dang; if (!b?.blob || qt.tab || qt.xaDang || qt.khach()) return bao(T('Phát một bài trong danh sách của bạn trước đã.'));
    if (b.dai > 600) return bao(T('Bài này dài quá. Thu được bài dài tối đa 10 phút.'));
    if (!navigator.mediaDevices?.getUserMedia) return bao(T('Trình duyệt này không cho trang web dùng micro.'));
    ngungNghe(); xin = true; phienTieng('play-and-record'); let luong;
    try { luong = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); await qt.moMay(); }
    catch (e) { phienTieng('playback'); return bao(e.name === 'NotFoundError' ? T('Không thấy micro nào. Cắm micro hoặc tai nghe có micro rồi thử lại.') : T('Chưa được phép dùng micro. Cho phép trong cài đặt của máy rồi thử lại.')); }
    finally { xin = false; }
    const tat = () => { luong.getTracks().forEach(t => t.stop()); phienTieng('playback'); }; if (qt.dang !== b || !hat.dang()) return tat();
    const { ctx, truc } = qt, { tu, den } = hat.rieng(), vao = ctx.createMediaStreamSource(luong), cam = ctx.createGain(); let nut;
    try { nut = new AudioWorkletNode(ctx, 'quanh-tai-thu', { channelCount: 1, channelCountMode: 'explicit' }); } catch { tat(); return bao(T('Trình duyệt này không thu âm được. Thử trong ứng dụng Quanh tai hoặc Chrome.')); }
    cam.gain.value = 0; vao.connect(nut).connect(cam).connect(ctx.destination);
    const t = thu = { b, tu: den !== null ? tu : 0, den: den !== null ? den : b.dai - .1, khuc: [], moc: [], t0: null, to: 0, tong: hat.rieng().tong, bo() { nut.port.onmessage = null; nut.port.postMessage('thoi'); vao.disconnect(); nut.disconnect(); cam.disconnect(); tat(); } };
    truc.pause(); qt.giuToc('thu', true); qt.datLuc(t.tu); qt.banRon.add('thu');
    nut.port.onmessage = ({ data }) => {                    // mỗi khúc 43 ms, kèm giờ của bộ âm thanh lúc bắt đầu khúc
      if (thu !== t || !t.chay) return; t.t0 ??= data.t; t.khuc.push(data.d);
      let m = 0; for (const v of data.d) if (Math.abs(v) > m) m = Math.abs(v); t.to = Math.max(m, t.to * .8); $('mucThu').style.transform = `scaleX(${Math.min(1, Math.sqrt(t.to)).toFixed(3)})`;
      if (!truc.paused && truc.currentTime > t.tu + .15) t.moc.push(ctx.currentTime - truc.currentTime);
      const c = T`Đang thu, ${gio(Math.max(0, truc.currentTime - t.tu))}`; if ($('thuChu').textContent !== c) $('thuChu').textContent = c;
      if (truc.currentTime >= t.den) dung();
    };
    ve(); await qt.phat(); t.chay = true; if (truc.paused) dung();
  }
  function dung() {
    const t = thu; if (!t) return; thu = null; t.bo(); qt.banRon.delete('thu'); qt.giuToc('thu', false); if (!qt.au.paused) qt.au.pause();
    const n = t.khuc.reduce((a, k) => a + k.length, 0); if (t.moc.length < 20) { ve(); return bao(T('Đoạn thu ngắn quá, chưa giữ lại.')); }
    let V = new Float32Array(n), o = 0; for (const k of t.khuc) { V.set(k, o); o += k.length; }
    // giây s của bài tới tai người hát lúc s + moc + treLoi + loa, rồi giọng họ vào micro trễ thêm chừng 20 ms
    const s0 = t.t0 - giua(t.moc) - treLoi() - (qt.ctx.outputLatency || qt.ctx.baseLatency || 0) - .02, cat = Math.round((t.tu - s0) * 48000);
    if (cat > 0) V = V.slice(cat); const r = rec = { bai: t.b, tu: cat > 0 ? t.tu : s0, V, tong: t.tong, khop: 0, to: 1, diem: undefined }; r.den = r.tu + V.length / 48000;
    ve(); lamSach(r).catch(e => { console.warn('Giọng thu:', e); if (rec === r) boRec(); bao(T('Không xử lý được bản thu này.')); }); cham(r).catch(e => { console.warn('Chấm tông:', e); r.diem = null; ve(); });
  }
  function boRec() { ngungNghe(); rec = null; ve(); }

  // Bỏ tiếng ù, nén cho đều, thêm chút vang của phòng nhỏ cho giọng khỏi khô
  async function lamSach(r) {
    const x = new OfflineAudioContext(2, r.V.length + 24000, 48000), b = x.createBuffer(1, r.V.length, 48000), s = x.createBufferSource(), loc = new BiquadFilterNode(x, { type: 'highpass', frequency: 90 }), nen = new DynamicsCompressorNode(x, { threshold: -26, ratio: 3, attack: .006, release: .16, knee: 10 }), vang = new ConvolverNode(x, { buffer: await taoVang(48000, PHONG.phong) }), uot = new GainNode(x, { gain: .3 });
    b.copyToChannel(r.V, 0); s.buffer = b; s.connect(loc).connect(nen).connect(x.destination); nen.connect(vang).connect(uot).connect(x.destination); s.start(); const ra = await x.startRendering();
    const d = ra.getChannelData(0), K = 4800, muc = []; let dinh = 0; for (let i = 0; i + K <= d.length; i += K) { let e = 0; for (let j = 0; j < K; j++) { e += d[i + j] ** 2; dinh = Math.max(dinh, Math.abs(d[i + j])); } muc.push(e / K); }
    muc.sort((a, b) => a - b); const hat = muc.slice(Math.floor(muc.length * .6)), rms = Math.sqrt(hat.reduce((a, v) => a + v, 0) / (hat.length || 1)), k = Math.min(40, .12 / (rms || 1), .9 / (dinh || 1));
    for (let c = 0; c < 2; c++) { const a = ra.getChannelData(c); for (let i = 0; i < a.length; i++) a[i] *= k; } r.sach = ra; ve(); if (nghe) phatGiong();
  }
  async function cham(r) {
    const n = r.V.length, dau = Math.round(Math.max(0, r.tu) * 48000), [L, R] = await (await NguonNhac.mo(r.bai.blob, 0)).lay(dau, n), x = new OfflineAudioContext(3, Math.ceil(n / 3), 16000), b = x.createBuffer(3, n, 48000), s = x.createBufferSource();
    [L, R, r.V].forEach((d, i) => b.copyToChannel(d, i)); s.buffer = b; x.destination.channelInterpretation = 'discrete'; s.connect(x.destination); s.start(); const y = await x.startRendering(), [l, p, v] = [0, 1, 2].map(i => y.getChannelData(i).slice());
    const w = moThoCham();
    try { r.diem = await new Promise((ok, loi) => { w.onmessage = e => ok(e.data); w.onerror = e => loi(new Error(e.message)); w.postMessage({ L: l, R: p, V: v, tong: r.tong }, [l.buffer, p.buffer, v.buffer]); }); } finally { w.terminate(); }
    ve();
  }

  // ---- Nghe lại: bài phát như thường, giọng thu ghép vào đúng chỗ ----
  const dungNguon = () => { lanPhat++; clearInterval(henXem); if (nguon) { try { nguon.s.stop(); } catch { /* chưa kịp phát */ } nguon.g.disconnect(); nguon = null; } };
  async function phatGiong() {
    dungNguon(); const r = rec, lan = lanPhat; if (!nghe || !r?.sach || qt.dang !== r.bai || qt.truc.paused) return;
    const { ctx, truc } = qt, lech = async () => { const ds = []; for (let i = 0; i < 9; i++) { ds.push(ctx.currentTime - truc.currentTime); await new Promise(f => setTimeout(f, 8)); } return giua(ds); };
    const m = await lech(); if (lan !== lanPhat || truc.paused) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), luc = ctx.currentTime + .03, o = luc - m - treLoi() - r.tu + r.khop; s.buffer = r.sach; g.gain.value = r.to; s.connect(g).connect(qt.may.volume);
    if (o < r.sach.duration) o >= 0 ? s.start(luc, o) : s.start(luc - o); nguon = { s, g };
    henXem = setInterval(async () => { const v = await lech(); if (lan === lanPhat && Math.abs(v - m) > .03) phatGiong(); }, 3000);
  }
  function ngungNghe() { if (!nghe) return; nghe = false; dungNguon(); if (!qt.au.paused) qt.au.pause(); ve(); }
  for (const a of qt.cacThe) {
    a.addEventListener('playing', () => nghe && phatGiong()); a.addEventListener('seeked', () => nghe && phatGiong());
    a.addEventListener('pause', () => { if (thu?.chay) dung(); if (nghe) dungNguon(); });
    a.addEventListener('timeupdate', () => { if (nghe && rec && qt.truc.currentTime > rec.den + .4) ngungNghe(); });
  }

  // ---- Bảng ----
  function ve() {
    const r = rec?.bai === qt.dang ? rec : null, d = r?.diem;
    $('thuBat').hidden = !!r && !thu; $('thuBat').textContent = thu ? T('Dừng thu') : T('Thu giọng của mình'); $('mucThuKhung').hidden = !thu; $('thuXong').hidden = !r || !!thu;
    if (!thu) $('thuChu').textContent = r ? T`Bản thu dài ${gio(r.den - r.tu)}.` : '';
    if (!r) return;
    $('thuNghe').textContent = nghe ? T('Dừng nghe lại') : T('Nghe lại'); $('thuNghe').disabled = $('thuLuu').disabled = !r.sach;
    $('thuTo').value = r.to; toDay($('thuTo')); $('thuTo-o').textContent = `${Math.round(r.to * 100)}%`;
    const ms = Math.round(r.khop * 1000); $('thuKhop').value = ms; toDay($('thuKhop')); $('thuKhop-o').textContent = ms ? T`${ms > 0 ? T('sớm') : T('muộn')} hơn ${Math.abs(ms)} ms` : T('như lúc thu');
    $('thuDiem').textContent = d === undefined ? T('Đang chấm tông.') : !d || d.giay < 3 ? T('Nghe chưa đủ giọng hát để chấm tông.') : T`Đúng nốt khoảng ${Math.round(d.dung * 100)}% thời gian hát.${d.xau.length ? T(' Chỗ hay lạc, bấm vào để tập lại:') : ''}`;
    $('thuXau').replaceChildren(...(d && d.giay >= 3 ? d.xau : []).map(x => { const n = document.createElement('button'), a = Math.max(0, r.tu) + x.tu, b = Math.max(0, r.tu) + x.den; n.className = 'phu'; n.textContent = T`${gio(a)} đến ${gio(b)}`; n.onclick = () => { ngungNghe(); hat.datDoan(Math.max(0, a - .6), b + .4); qt.datLuc(hat.rieng().tu ?? a); qt.phat(); }; return n; }));
  }
  $('thuBat').onclick = () => thu ? dung() : bat(); $('thuLai').onclick = () => { boRec(); bat(); };
  $('thuBo').onclick = () => { const r = rec; boRec(); bao(T('Đã bỏ bản thu.'), T('Hoàn tác'), () => { rec = r; ve(); }); };
  $('thuNghe').onclick = () => { if (nghe) return ngungNghe(); nghe = true; ve(); qt.datLuc(Math.max(0, rec.tu)); qt.au.paused ? qt.phat() : phatGiong(); };
  $('thuTo').oninput = e => { rec.to = +e.target.value; if (nguon) nguon.g.gain.value = rec.to; ve(); };
  $('thuKhop').oninput = e => { rec.khop = e.target.value / 1000; ve(); }; $('thuKhop').onchange = () => nghe && phatGiong();
  $('thuLuu').onclick = () => {
    ngungNghe(); const r = rec, { cd, tu } = qt.banDung(r.bai), dau = Math.floor(Math.max(0, r.tu) / .256) * .256, den = Math.min(r.bai.dai, r.den + .6), k = r.to, lech = Math.round((dau - r.tu + r.khop) * 48000), S = [r.sach.getChannelData(0), r.sach.getChannelData(1)];
    qt.xuatLam(r.bai, { dai: den - dau, cd: { ...cd, bat: qt.cd.bat, giong: qt.cd.giongHat / 100 }, tu: { ...tu, dau, den }, tong: r.tong, them: T('mình hát'), chu: T('File gồm nhạc như đang chỉnh và giọng bạn vừa thu.'),
      tron(so, mau) { for (let i = 0, j = mau + lech; i < so.length; i += 2, j++) for (let c = 0; c < 2; c++) { let x = so[i + c] / 32768 * .85 + (S[c][j] || 0) * k; const a = Math.abs(x); if (a > .88) x = Math.sign(x) * (.88 + .12 * Math.tanh((a - .88) / .12)); so[i + c] = Math.round(x * 32767); } } });
  };
  return { dang: () => !!thu, ve, roi() { dung(); ngungNghe(); }, thu: { get rec() { return rec; }, set rec(r) { rec = r; ve(); } } };
}
