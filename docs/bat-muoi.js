'use strict';
/*
  Bịt mắt bắt muỗi: con muỗi bay quanh đầu, càng lúc càng sát tai. Nghe nó ở hướng nào thì đập hướng đó.
  Tiếng muỗi soạn bằng mã, bay qua cùng bộ lọc tai người với phần nhạc nên phân biệt được cả trước và sau.
*/
function cheBatMuoi(qt) {
  const { $, banRon } = qt, DO = 180 / Math.PI, gocLech = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  let bo = null, nut = null, choi = null, ngam = 0, ky = 0;                 // ngam: hướng vợt, tính từ phía trước theo chiều kim đồng hồ
  try { ky = +localStorage.getItem('quanhtai.muoi') || 0; } catch { /* bỏ qua */ }

  async function dungBo() {
    await qt.moMay();
    if (bo) return;
    const { ctx } = qt, ra = ctx.createGain(); ra.connect(qt.may.volume); bo = new BoCham(ctx, 2, PHONG.phong, ra);
    // cánh muỗi: nhiều họa âm cho tai dễ đoán hướng, thêm chút tiếng gió của cánh
    const n = 26, th = new Float32Array(n), ao = new Float32Array(n); for (let i = 1; i < n; i++) ao[i] = (i % 2 ? 1 : .75) / i ** .85;
    const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createBiquadFilter(), gio = ctx.createBufferSource(), lg = ctx.createBiquadFilter(), gg = ctx.createGain();
    o.setPeriodicWave(ctx.createPeriodicWave(th, ao)); o.frequency.value = 560; l.type = 'highpass'; l.frequency.value = 380; g.gain.value = 0;
    const d = nhieuTrang(SR_NEN * 2, 3), b = ctx.createBuffer(1, d.length, SR_NEN); b.copyToChannel(d, 0); gio.buffer = b; gio.loop = true; lg.type = 'bandpass'; lg.frequency.value = 6500; lg.Q.value = .6; gg.gain.value = .12;
    o.connect(l).connect(g); gio.connect(lg).connect(gg).connect(g); o.start(); gio.start(); bo.noi(0, g);
    nut = { o, g, dap(goc, trung) {                                          // tiếng vỗ, nằm đúng hướng vừa đập
      const N = SR_NEN * .3, x = new Float32Array(N), r = taoNgau(Date.now()); for (let i = 0; i < N; i++) { const t = i / SR_NEN; x[i] = (r() * 2 - 1) * Math.exp(-t / .012) * .8 + Math.sin(2 * Math.PI * (trung ? 170 : 110) * t) * Math.exp(-t / .035) * .5; }
      const s = ctx.createBufferSource(), bf = ctx.createBuffer(1, N, SR_NEN); bf.copyToChannel(x, 0); s.buffer = bf; bo.dat(1, { p: { x: Math.sin(goc) * .7, y: 0, z: -Math.cos(goc) * .7 }, to: .5, nhay: true }); bo.noi(1, s); s.start(); s.onended = () => s.disconnect();
    } };
  }

  const kho = () => ({ giay: Math.max(4.5, 10 - choi.diem * .4), nhanh: Math.min(1.7, .35 + choi.diem * .07), sai: Math.max(22, 40 - choi.diem) / DO });
  function thaMuoi(tuGoc) {
    const k = kho();
    Object.assign(choi, { buoc: 'bay', a: tuGoc + (Math.random() < .5 ? -1 : 1) * (1.4 + Math.random() * 1.7), v: 0, vd: 0, doiLuc: 0, r: 2.2, giay: k.giay, sai: k.sai, qua: [], tat: 0, hien: null });
    nut.g.gain.setTargetAtTime(.16, qt.ctx.currentTime, .25);
  }
  async function batDau() {
    if (choi) return ketThuc(true);
    choi = { diem: 0, mang: 3, buoc: 'cho', luc: performance.now() / 1000 };
    qt.dungNhac(); veChu(); banRon.add('muoi');
    await dungBo(); if (!choi) return;
    qt.imNen(true);
    setTimeout(() => choi?.buoc === 'cho' && thaMuoi(0), 900);
  }
  function ketThuc(thoi) {
    if (!choi) return;
    const { diem } = choi, moi = diem > ky; if (moi) { ky = diem; try { localStorage.setItem('quanhtai.muoi', ky); } catch { /* bỏ qua */ } }
    nut?.g.gain.setTargetAtTime(0, qt.ctx.currentTime, .05);
    choi = null; banRon.delete('muoi'); qt.imNen(false); qt.choNghi();
    veChu(thoi && !diem ? '' : T`Bạn bắt được ${diem} con.${moi && diem ? T(' Kỷ lục mới.') : ''}`);
  }
  function nghi(chu, tiep, lau = 1100) {                    // dừng một nhịp cho người chơi thấy con muỗi vừa ở đâu
    choi.buoc = 'nghi'; choi.tat = performance.now() / 1000; veChu(chu);
    const c = choi; setTimeout(() => { if (choi !== c) return; if (choi.mang <= 0) return ketThuc(); veChu(); tiep(); }, lau);
  }
  function dap() {
    if (choi?.buoc !== 'bay') return;
    // tiếng ra tới tai trễ một chút, nên so với chỗ con muỗi lúc người chơi nghe thấy
    const luc = performance.now() / 1000 - (qt.ctx.outputLatency || .05) - .04, cho = choi.qua.find(q => q.t >= luc) || { a: choi.a, r: choi.r };
    const lech = Math.abs(gocLech(cho.a, ngam)), trung = lech <= choi.sai;
    nut.dap(ngam, trung); choi.hien = { ...cho, trung };
    if (trung) {
      choi.diem++; nut.g.gain.setTargetAtTime(0, qt.ctx.currentTime, .008);
      nghi([T('Trúng rồi.'), T('Bẹp.'), T('Gọn.')][choi.diem % 3], () => thaMuoi(cho.a));
    } else {
      choi.giay = Math.max(2.5, choi.giay - 1.5);           // hụt thì nó hoảng, lao vào nhanh hơn
      nghi(T`Hụt. Nó ở ${qt.huong({ x: Math.sin(cho.a), z: -Math.cos(cho.a) })}.`, () => { choi.buoc = 'bay'; choi.hien = null; choi.a += (Math.random() < .5 ? -1 : 1) * (.6 + Math.random()); }, 900);
    }
  }
  function bay(t, dt) {
    const k = kho();
    if (t > choi.doiLuc) { choi.vd = (Math.random() * 2 - 1) * k.nhanh * 1.6; choi.doiLuc = t + .5 + Math.random() * 1.2; }
    choi.v += (choi.vd - choi.v) * Math.min(1, dt * 4); choi.a += choi.v * dt;
    choi.r -= (2.2 - .32) / choi.giay * dt;
    const rung = Math.sin(t * 11) * .03 + Math.sin(t * 3.7) * .05, r = Math.max(.3, choi.r + rung);
    bo.dat(0, { p: { x: Math.sin(choi.a) * r, y: .12 + Math.sin(t * 2.3) * .12, z: -Math.cos(choi.a) * r }, to: 1 });
    nut.o.frequency.setTargetAtTime(560 + 26 * Math.sin(t * 5.1) + 18 * Math.sin(t * 13.7) + 70 * (1 - choi.r / 2.2), qt.ctx.currentTime, .03);
    choi.qua.push({ t, a: choi.a, r }); while (choi.qua.length > 60) choi.qua.shift();
    if (choi.r <= .34) {
      choi.mang--; choi.hien = { a: choi.a, r: .34, dot: true }; nut.g.gain.setTargetAtTime(0, qt.ctx.currentTime, .02);
      const cu = choi.a; nghi(choi.mang ? T('Bị đốt rồi.') : T('Bị đốt ba lần rồi.'), () => thaMuoi(cu), 1300);
    }
  }

  function veChu(chu) {
    $('muoiBat').textContent = choi ? T('Thôi chơi') : T('Bắt đầu');
    $('muoiBat').className = choi ? 'phu' : 'chinh';
    $('muoiChu').textContent = chu || (choi ? T('Nghe tiếng vo ve rồi chạm vào hướng đó để đập.') : T('Đeo tai nghe vào, nhắm mắt càng dễ nghe.'));
    $('muoiDiem').textContent = choi ? T`Bắt được ${choi.diem} con, còn chịu được ${choi.mang} lần đốt` : ky ? T`Kỷ lục của bạn: ${ky} con` : T('Chưa có kỷ lục');
  }
  $('muoiBat').onclick = batDau; veChu();

  const chiHuong = e => { const r = qt.hinh.getBoundingClientRect(), { cx, cy } = qt.khung(), x = e.clientX - r.left - cx, y = e.clientY - r.top - cy; if (Math.hypot(x, y) > 12) ngam = Math.atan2(x, -y); };
  qt.hinh.addEventListener('pointermove', e => { if (choi) chiHuong(e); });
  let truoc = 0;
  return {
    ten: T('Bắt muỗi'), roi: () => ketThuc(true),
    muc: () => choi && bo ? [mucRaThang(bo.muc[0] * .5), mucRaThang(bo.muc[1] * .5)] : [0, 0],
    bam: e => { if (!choi) return; e.preventDefault(); chiHuong(e); dap(); },
    phim(e) {
      if (!choi) return false;
      const q = { ArrowLeft: -12, ArrowRight: 12 }[e.key];
      if (q) ngam += q / DO; else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')) dap(); else return e.key === ' ' && !e.target.closest('button');
      e.preventDefault(); return true;
    },
    ve(t, { g, cx, cy, P }) {
      const dt = Math.min(.05, t - truoc); truoc = t;
      if (choi?.buoc === 'bay') bay(t, dt);
      g.lineWidth = 1.5; g.strokeStyle = Mau.duong; g.beginPath(); g.arc(cx, cy, P, 0, 7); g.stroke();
      const h = P * .36, goc = a => a - Math.PI / 2;
      if (choi) {                                           // vùng vợt với tới
        g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, P, goc(ngam - (choi.sai || .6)), goc(ngam + (choi.sai || .6))); g.closePath(); g.fillStyle = Mau.mo('chu', .1); g.fill();
      }
      qt.veDau(h, true); qt.veHuong();
      if (!choi) return;
      const x = Math.sin(ngam), y = -Math.cos(ngam), v = P * .13, X = cx + x * P * .86, Y = cy + y * P * .86;   // cái vợt
      g.save(); g.translate(X, Y); g.rotate(ngam); g.strokeStyle = Mau.chu; g.lineCap = 'round';
      g.lineWidth = 7; g.beginPath(); g.moveTo(0, v * 1.2); g.lineTo(0, v * 2.5); g.stroke();
      g.beginPath(); g.ellipse(0, 0, v, v * 1.2, 0, 0, 7); g.fillStyle = Mau.mo('nen', .75); g.fill();
      g.lineWidth = 1.2; g.save(); g.clip(); g.beginPath(); for (let i = -4; i <= 4; i++) { g.moveTo(i * v / 4, -v * 1.2); g.lineTo(i * v / 4, v * 1.2); g.moveTo(-v, i * v * .3); g.lineTo(v, i * v * .3); } g.stroke(); g.restore();
      g.lineWidth = 4; g.beginPath(); g.ellipse(0, 0, v, v * 1.2, 0, 0, 7); g.stroke(); g.restore();
      const c = choi.hien; if (!c || choi.buoc !== 'nghi') return;
      const xa = c.dot ? h * 1.35 : P * (.45 + .5 * Math.min(1, c.r / 2.2)), mx = cx + Math.sin(c.a) * xa, my = cy - Math.cos(c.a) * xa;
      qt.elip(mx, my, 17, 17, Mau.nen); g.save(); g.translate(mx, my); g.rotate(c.a + Math.PI);
      g.fillStyle = g.strokeStyle = c.trung ? Mau.chuMo : Mau.chu; g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath(); g.ellipse(0, 1, 2.6, 8, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(0, -7); g.lineTo(0, -14); g.stroke();
      for (const b of [-1, 1]) { g.beginPath(); g.ellipse(b * 7, c.trung ? 5 : 0, 8, 2.8, b * (c.trung ? 1 : .35), 0, 7); g.globalAlpha = .55; g.fill(); g.globalAlpha = 1; for (const k of [-3, 1, 5]) { g.beginPath(); g.moveTo(0, k); g.lineTo(b * 6, k + 3); g.lineTo(b * 9, k + 10); g.stroke(); } }
      g.restore();
    },
  };
}
