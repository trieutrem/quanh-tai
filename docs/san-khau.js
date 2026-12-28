'use strict';
/*
  Sân khấu: thay cái đầu nhìn từ trên xuống bằng một đêm diễn thật, có người đứng hát, màn hình LED, dàn đèn, khói và khán giả.
  Dùng ở hai chỗ: khung hình lúc nghe nhạc (ung-dung.js) và màn karaoke cả màn hình (karaoke.js).
  Mọi thứ chạy theo tiếng thật: đèn quét theo nhịp trầm, màn LED theo phổ tiếng, người hát mở miệng khi có câu hát. Nghe chung thì hàng ghế đầu là bạn bè trong phòng.
  Vệt đèn, khói, khán giả đều vẽ sẵn thành ảnh nhỏ rồi mỗi khung hình chỉ dời và chồng lên nhau, nên máy yếu vẫn theo được.
*/
const MAU_SAN = { man: ['#ff5fb0', '#5aa8ff', '#a86bff'], do: ['#ff5a3c', '#ffb14a', '#ff3d7a'], tuyet: ['#7fd4ff', '#ffffff', '#6f9bff'], tet: ['#ffc93c', '#ff5a3c', '#ff9d2e'] };
const NEN_SAN = { man: ['#0e0412', '#2b0f33'], do: ['#100204', '#380a14'], tuyet: ['#040c18', '#10304f'], tet: ['#130203', '#4a0a0e'] };
// Kiểu sân khấu. Sân khấu lớn và sân vận động theo màu giao diện, ba nơi còn lại có màu riêng.
const SAN_KIEU = ['san', 'bien', 'acoustic', 'vandong', 'phongtra'], SAN_TEN = { san: T('Sân khấu lớn'), bien: T('Bãi biển đêm'), acoustic: T('Quán acoustic'), vandong: T('Sân vận động'), phongtra: T('Phòng trà') };
const SAN_MAU = { bien: { mau: ['#ffb36b', '#7ab8ff', '#b58cff'], nen: ['#050b20', '#1d2455'] }, acoustic: { mau: ['#ffb45e', '#ff8a4c', '#ffdca6'], nen: ['#140a06', '#472a1a'] }, phongtra: { mau: ['#ffcf6b', '#ff5a6e', '#ff9ac0'], nen: ['#120308', '#4d0d1c'] } };

function taoSanKhau() {
  const TAU = Math.PI * 2, kep = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), tron = (a, b, k) => a + (b - a) * k, em = x => x * x * (3 - 2 * x);
  const to = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const rgb = (m = '#000000') => [1, 3, 5].map(i => parseInt(m.slice(i, i + 2), 16)), mo = (m, a) => `rgb(${rgb(m).join(' ')} / ${a})`;
  const pha = (a, b, k) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(tron(v, y[i], k)).toString(16).padStart(2, '0')).join('')}`; };
  const ngau = s => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  let mau = MAU_SAN.man, nen = NEN_SAN.man, anh = null, chu = { tren: '', duoi: '' }, dang = 'nu', khan = [], W = 0, H = 0, D = 1, muc = 0, khoaNen = '', lopNen = null, lopTruoc = null;
  let nang = 0, dap = 0, tramTb = 0, quet = 0, hatEm = 0, daN = 0, bung = 0, kieu = 'san', ai = [null], buc = null, lua = 0, vui = 0, ngac = 0, yeu = 0;
  const moiNguoi = le => ({ le, nv: null, k: '', H: null, mieng: 0, hatEm: 0, tay: { x: -1, y: -4, tu: [-1, -4], den: [-1, -4], luc: 0, lau: 1 } }), CA = [moiNguoi(0), moiNguoi(3.7), moiNguoi(7.1)];
  const hat = [], bui = [];
  const nguoi = to(4, 4), vienSang = to(4, 4), led = to(192, 100);

  // ---- Ảnh vẽ sẵn ----
  const kho = new Map(), san = (k, lam) => { let v = kho.get(k); if (!v) { if (kho.size > 60) kho.clear(); kho.set(k, v = lam()); } return v; };
  const cham = m => san(`c${m}`, () => { const c = to(64, 64), g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, mo(m, 1)); d.addColorStop(.25, mo(m, .45)); d.addColorStop(.6, mo(m, .12)); d.addColorStop(1, mo(m, 0)); g.fillStyle = d; g.fillRect(0, 0, 64, 64); return c; });
  // Vệt đèn: hẹp ở đầu đèn, xòe dần, mép mềm, xa thì nhạt
  const vet = m => san(`v${m}`, () => {
    const c = to(128, 256), g = c.getContext('2d'), v = to(128, 1), n = v.getContext('2d'), d = n.createLinearGradient(0, 0, 128, 0);
    for (let i = 0; i <= 12; i++) { const x = i / 12 * 2 - 1; d.addColorStop(i / 12, mo(m, Math.exp(-x * x * 5.5) * (1 - Math.abs(x)) ** .5)); } n.fillStyle = d; n.fillRect(0, 0, 128, 1);
    for (let y = 0; y < 256; y++) { const k = y / 255, r = tron(7, 126, k); g.globalAlpha = (1 - k) ** 1.35 * .95 + .02 * (1 - k); g.drawImage(v, 64 - r / 2, y, r, 1.5); } return c;
  });
  const khoi = m => san(`k${m}`, () => {
    const c = to(256, 128), g = c.getContext('2d'), r = ngau(7); g.globalCompositeOperation = 'lighter'; const s = cham(m);
    for (let i = 0; i < 46; i++) { const x = r() * 256, y = 24 + r() * 80, z = 30 + r() * 66; g.globalAlpha = .05 + r() * .08; for (const dx of [-256, 0, 256]) g.drawImage(s, x + dx - z, y - z * .5, z * 2, z); } return c;
  });
  // Một hàng khán giả nhìn từ sau lưng: đầu, vai, vài cánh tay giơ lên
  const hangKhan = (stt, gio) => san(`h${stt}${gio}${nen[0]}`, () => {
    const c = to(1024, 220), g = c.getContext('2d'), r = ngau(41 + stt * 17), s = [1, .84, .7][stt] || 1; g.fillStyle = [pha(nen[0], '#000000', .55), pha(nen[0], nen[1], .3), pha(nen[0], nen[1], .62)][stt]; g.strokeStyle = g.fillStyle; g.lineCap = 'round'; g.lineJoin = 'round';
    const so = Math.round(1024 / (62 * s)); for (let n = 0; n <= so; n++) {
      const x = n === so ? 1024 : n && (n + (r() - .5) * .34) * 1024 / so;
      const y = 220 - (78 + r() * 26) * s, h = (17 + r() * 4) * s, toc = r();
      g.beginPath(); g.ellipse(x, y, h * .86, h * 1.08, 0, 0, TAU); g.fill(); if (toc > .62) { g.beginPath(); g.ellipse(x, y + h * .75, h * 1.02, h * 1.35, 0, 0, TAU); g.fill(); } else if (toc < .14) { g.beginPath(); g.ellipse(x, y - h * 1.12, h * .42, h * .4, 0, 0, TAU); g.fill(); }
      g.beginPath(); g.moveTo(x - h * 2.05, 222); g.bezierCurveTo(x - h * 2, y + h * 1.7, x - h * 1.1, y + h * 1.35, x - h * .4, y + h * .9); g.lineTo(x + h * .4, y + h * .9); g.bezierCurveTo(x + h * 1.1, y + h * 1.35, x + h * 2, y + h * 1.7, x + h * 2.05, 222); g.fill();
      if (r() < (gio ? .62 : .16)) for (const b of r() < .45 ? [-1, 1] : [r() < .5 ? -1 : 1]) {
        const vx = x + b * h * 1.45, vy = y + h * 1.9, kx = vx + b * h * (.5 + r() * .5), ky = vy - h * 1.7, tx = kx - b * h * (r() * .9 - .1), ty = ky - h * (1.7 + r() * .7);
        g.lineWidth = h * .62; g.beginPath(); g.moveTo(vx, vy); g.lineTo(kx, ky); g.stroke(); g.lineWidth = h * .48; g.beginPath(); g.moveTo(kx, ky); g.lineTo(tx, ty); g.stroke();
        g.beginPath(); g.ellipse(tx, ty - h * .22, h * .3, h * .36, 0, 0, TAU); g.fill(); g.lineWidth = h * .14; for (let k = -1; k < 3; k++) { g.beginPath(); g.moveTo(tx + k * h * .13, ty - h * .3); g.lineTo(tx + k * h * .17, ty - h * .85); g.stroke(); }
      }
    } return c;
  });

  // ---- Bố cục ----
  // Người hát đứng giữa. Màn hình ngang thì cao gần nửa khung, màn hình đứng thì nhỏ lại cho đủ hai bên.
  function bo() {
    const dung = W / H < .95, fy = H * (dung ? .7 : .725), cao = Math.min(H * (dung ? .4 : .54), W * .62), u = cao / 7.75, rx = Math.min(W * .42, cao * 1.16), ry = Math.min(rx * .22, H * .088);
    const s = fy - ry * 1.5, ly = H * .058, lh = s - ly - H * .022, lw = Math.min(W * (dung ? 1.04 : .82), lh * 2.6); return { cx: W / 2, fy, u, rx, ry, dung, cao, led: { x: W / 2 - lw / 2, y: ly, w: lw, h: lh }, san: s };
  }
  let B = null;
  // Chỗ đứng: một người ở giữa, song ca thì hai người hai bên, trao cúp thì ba bục cao thấp
  const cho2 = n => buc ? buc.map((_, i) => ({ i, x: B.cx + [0, -1, 1][i] * B.u * 3.1, y: B.fy - B.u * [2, 1.25, .75][i], z: .82 })) : n > 1 ? [{ i: 1, x: B.cx + B.u * 1.75, y: B.fy, z: .95 }, { i: 0, x: B.cx - B.u * 1.75, y: B.fy, z: .95 }] : [{ i: 0, x: B.cx, y: B.fy, z: 1 }];

  // Phần đứng yên: vách, dàn khung treo đèn, loa hai bên, mặt sàn
  function veNen() {
    if (SAN_MAU[kieu]) return veNenKhac();
    lopNen = to(W * D, H * D); const g = lopNen.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0); const { led: L, san: S } = B;
    let d = g.createLinearGradient(0, 0, 0, H); d.addColorStop(0, nen[0]); d.addColorStop(.55, nen[1]); d.addColorStop(1, nen[0]); g.fillStyle = d; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5; g.drawImage(cham(pha(mau[2], nen[1], .45)), W * .5 - W * .7, S - H * .75, W * 1.4, H * 1.1); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (kieu === 'vandong') veKhanDai(g);
    // khung màn LED
    g.fillStyle = pha(nen[0], '#000000', .4); g.beginPath(); g.roundRect(L.x - 7, L.y - 7, L.w + 14, L.h + 14, 10); g.fill();
    // hai cột loa cong
    const lw = Math.max(16, B.u * 1.05); for (const b of [-1, 1]) for (let i = 0; i < 7; i++) {
      const x = B.cx + b * (Math.min(W * .47, L.w * .5 + lw * .9)) - lw / 2, y = H * .04 + i * lw * .62; g.save(); g.translate(x + lw / 2, y); g.rotate(-b * (i * i * .006)); g.fillStyle = pha(nen[0], '#000000', .25); g.fillRect(-lw / 2, 0, lw, lw * .56); g.strokeStyle = mo(mau[2], .2); g.lineWidth = 1; g.strokeRect(-lw / 2 + .5, .5, lw - 1, lw * .56 - 1); g.fillStyle = 'rgb(255 255 255 / .05)'; g.fillRect(-lw / 2 + 3, lw * .1, lw - 6, lw * .1); g.restore();
    }
    // mặt sàn bóng, xa sáng gần tối
    d = g.createLinearGradient(0, S, 0, H); d.addColorStop(0, pha(nen[1], mau[2], .34)); d.addColorStop(.3, pha(nen[1], nen[0], .25)); d.addColorStop(1, pha(nen[0], '#000000', .5)); g.fillStyle = d; g.fillRect(0, S, W, H - S);
    g.save(); g.beginPath(); g.rect(0, S, W, H - S); g.clip(); g.strokeStyle = 'rgb(255 255 255 / .045)'; g.lineWidth = 1; for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(B.cx + i * W * .05, S); g.lineTo(B.cx + i * W * .16, H); g.stroke(); } for (let i = 1; i < 7; i++) { const y = S + (H - S) * (i / 7) ** 1.9; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.restore();
    d = g.createLinearGradient(0, S - 5, 0, S + 5); d.addColorStop(0, mo(mau[0], 0)); d.addColorStop(.5, mo(pha(mau[0], '#ffffff', .5), .55)); d.addColorStop(1, mo(mau[0], 0)); g.fillStyle = d; g.fillRect(0, S - 5, W, 10);
    // dàn khung treo đèn nằm trước màn LED
    lopTruoc = to(W * D, H * .1 * D); const f = lopTruoc.getContext('2d'); f.setTransform(D, 0, 0, D, 0, 0); const y0 = H * .012, y1 = y0 + Math.max(9, H * .026); f.strokeStyle = pha(nen[0], '#000000', .35); f.lineWidth = Math.max(2, H * .0052); f.beginPath(); f.moveTo(0, y0); f.lineTo(W, y0); f.moveTo(0, y1); f.lineTo(W, y1); const o = (y1 - y0) * 1.5; for (let x = -o; x < W; x += o) { f.moveTo(x, y1); f.lineTo(x + o / 2, y0); f.lineTo(x + o, y1); } f.stroke(); f.strokeStyle = mo(mau[1], .2); f.lineWidth = 1; f.beginPath(); f.moveTo(0, y0 - f.lineWidth * 1.4); f.lineTo(W, y0 - f.lineWidth * 1.4); f.stroke();
  }

  // Màn LED: ảnh bài hát hoặc các vòng sáng, thêm cột phổ tiếng. Vẽ nhỏ rồi phóng to, có lưới điểm nên giống màn thật.
  const luoi = () => san('luoi', () => { const c = to(4, 4), g = c.getContext('2d'); g.fillStyle = 'rgb(0 0 0 / .42)'; g.fillRect(0, 3, 4, 1); g.fillRect(3, 0, 1, 4); return c; });
  // Tên bài và ca sĩ phía trên người hát
  function veTua(g) {
    const L = B.led; if (chu.tren) { const c = Math.min((B.fy - B.cao - L.y) * .42, L.w * .06, 46); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${c}px Signika, "Segoe UI", sans-serif`; let t = chu.tren; while (t.length > 6 && g.measureText(t).width > L.w * .86) t = `${t.slice(0, -2).trimEnd()}…`; const y = L.y + c * .86; g.lineWidth = c * .22; g.lineJoin = 'round'; g.strokeStyle = 'rgb(10 0 16 / .55)'; g.strokeText(t, B.cx, y); g.fillStyle = '#fff'; g.fillText(t, B.cx, y); if (chu.duoi) { g.font = `500 ${c * .62}px Signika, "Segoe UI", sans-serif`; g.lineWidth = c * .16; g.strokeText(chu.duoi, B.cx, y + c * .94, L.w * .86); g.fillStyle = pha(mau[0], '#ffffff', .62); g.fillText(chu.duoi, B.cx, y + c * .94, L.w * .86); } }
  }
  function veLed(g, s) {
    const L = B.led, n = led.getContext('2d'), w = led.width, h = led.height, a = L.w / L.h; n.globalCompositeOperation = 'source-over'; n.globalAlpha = 1;
    if (anh?.width) { const k = Math.max(w / anh.width, w / a / anh.height * (h / (w / a))) * (1.04 + dap * .03), iw = anh.width * k, ih = anh.height * k * (h * a / w); try { n.drawImage(anh, (w - iw) / 2 + Math.sin(s.t * .11) * (iw - w) * .5, (h - ih) / 2 + Math.cos(s.t * .09) * Math.max(0, ih - h) * .5, iw, ih); } catch { anh = null; } n.fillStyle = `rgb(8 0 14 / ${(.44 - dap * .16).toFixed(2)})`; n.fillRect(0, 0, w, h); }
    else {
      const d = n.createLinearGradient(0, 0, w, h); d.addColorStop(0, pha(nen[1], mau[0], .3)); d.addColorStop(.5, pha(nen[0], mau[2], .3)); d.addColorStop(1, pha(nen[1], mau[1], .3)); n.fillStyle = d; n.fillRect(0, 0, w, h); n.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) { const k = Math.max(0, (s.t * .1 + i / 5) % 1); n.strokeStyle = mo(mau[i % 3], (1 - k) * (.22 + dap * .4)); n.lineWidth = 1.5 + (1 - k) * 5; n.beginPath(); n.ellipse(w / 2, h * .62, k * w * .68, k * h * 1.05, 0, 0, TAU); n.stroke(); }
    }
    n.globalCompositeOperation = 'lighter'; const c = 32, b = w / c; for (let i = 0; i < c; i++) { const x = Math.abs(i - (c - 1) / 2) / (c / 2), v = s.pho ? s.pho[Math.floor(x * 22)] / 255 : nang * (.35 + .65 * Math.abs(Math.sin(i * 1.7 + s.t * (2 + i % 5)))) * (1 - x * .5), y = Math.max(1, v ** 1.5 * h * .6); n.fillStyle = mo(pha(mau[0], mau[1], x), .5); n.fillRect(i * b + 1, h - y, b - 2, y); }
    n.globalCompositeOperation = 'source-over';
    g.save(); g.beginPath(); g.roundRect(L.x, L.y, L.w, L.h, 6); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(led, L.x, L.y, L.w, L.h);
    if (!muc) { g.fillStyle = g.createPattern(luoi(), 'repeat'); g.fillRect(L.x, L.y, L.w, L.h); }
    veTua(g);
    g.restore();
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .2 + dap * .1; g.translate(0, B.san); g.scale(1, -1); for (let i = 0; i < (muc ? 1 : 3); i++) { g.globalAlpha *= .62; g.drawImage(led, 0, h * .35, w, h * .65, L.x - L.w * .06 * i, -(H - B.san) * (.42 + i * .22), L.w * (1 + .12 * i), (H - B.san) * (.42 + i * .22)); } g.restore(); g.globalAlpha = 1; { const d = g.createLinearGradient(0, B.san, 0, H); d.addColorStop(0, mo(nen[0], 0)); d.addColorStop(.42, mo(nen[0], .5)); d.addColorStop(1, mo(nen[0], .86)); g.globalCompositeOperation = 'source-over'; g.fillStyle = d; g.fillRect(0, B.san + 5, W, H - B.san); }
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = .16 + dap * .16; g.drawImage(cham(mau[0]), L.x - L.w * .2, L.y - L.h * .3, L.w * 1.4, L.h * 1.6); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  // ---- Các sân khấu khác ----
  function veKhanDai(g) {                                    // khán đài sân vận động: vành cong nhiều tầng, đầy chấm người
    const r = ngau(19), S = B.san, day = S + 2, dinh = H * .2; for (let t = 0; t < 3; t++) { const y = tron(dinh, S - H * .13, t / 2.2), v = H * (.075 - t * .012); g.fillStyle = pha(nen[1], '#000000', .25 + t * .1); g.beginPath(); g.moveTo(-5, y - v); g.quadraticCurveTo(W / 2, y + v * 1.5, W + 5, y - v); g.lineTo(W + 5, day); g.lineTo(-5, day); g.fill(); g.strokeStyle = mo(pha(mau[1], '#ffffff', .4), .5); g.lineWidth = 2; g.beginPath(); g.moveTo(-5, y - v); g.quadraticCurveTo(W / 2, y + v * 1.5, W + 5, y - v); g.stroke();
      const n = Math.round(W * (muc ? .5 : 1.1)); for (let i = 0; i < n; i++) { const k = r(), x = k * W, c = 1 - (2 * k - 1) ** 2, Y = y - v + c * v * 1.25 + 6 + r() * (S - y) * .42; g.fillStyle = r() < .12 ? 'rgb(255 246 220 / .8)' : mo(pha(mau[Math.floor(r() * 3)], nen[1], .3 + r() * .4), .75); g.fillRect(x, Y, 2.2, 2.6); } }
    for (const b of [-1, 1]) { const x = W / 2 + b * W * .455, w = Math.max(30, W * .06), y = H * .13; g.fillStyle = pha(nen[0], '#000000', .3); g.fillRect(x - 3, y, 6, S - y); g.fillRect(x - w / 2, y - w * .32, w, w * .64); }
  }
  const cay = (g, x, y, c, b) => {                           // cây dừa
    g.strokeStyle = g.fillStyle = '#060814'; g.lineCap = 'round'; const X = x + b * c * .2, Y = y - c; g.beginPath(); g.moveTo(x - c * .035, y); g.quadraticCurveTo(x + b * c * .02, y - c * .6, X - c * .012, Y); g.lineTo(X + c * .012, Y); g.quadraticCurveTo(x + b * c * .07, y - c * .6, x + c * .035, y); g.fill();
    for (let i = 0; i < 9; i++) { const a = -Math.PI * (.06 + i * .11), l = c * (.42 + (i % 3) * .05), ex = X + Math.cos(a) * l, ey = Y + Math.sin(a) * l * .55 + c * .16, mx = X + Math.cos(a) * l * .55, my = Y + Math.sin(a) * l * .85 - c * .03; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(mx, my, ex, ey); g.quadraticCurveTo(mx, my + c * .075, X, Y); g.fill(); g.lineWidth = Math.max(1, c * .006); for (let k = 2; k < 9; k++) { const u = k / 9, px = (1 - u) ** 2 * X + 2 * u * (1 - u) * mx + u * u * ex, py = (1 - u) ** 2 * Y + 2 * u * (1 - u) * my + u * u * ey; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * c * .035, py + c * .075 * (1.1 - u * .5)); g.stroke(); } } g.beginPath(); for (const [dx, dy] of [[-.02, .02], [.025, .03], [.002, .045]]) { g.moveTo(X + dx * c, Y + dy * c); g.arc(X + dx * c, Y + dy * c, c * .02, 0, TAU); } g.fill();
  };
  const sanGo = (g, m1, m2, van) => { const S = B.san, d = g.createLinearGradient(0, S, 0, H); d.addColorStop(0, m1); d.addColorStop(1, m2); g.fillStyle = d; g.fillRect(0, S, W, H - S); g.save(); g.beginPath(); g.rect(0, S, W, H - S); g.clip(); g.strokeStyle = van; g.lineWidth = 1.5; const r = ngau(5); for (let i = -22; i <= 22; i++) { g.beginPath(); g.moveTo(B.cx + i * W * .035, S); g.lineTo(B.cx + i * W * .1, H); g.stroke(); } for (let i = -22; i < 22; i++) for (let k = 0; k < 2; k++) { const u = r() ** 1.5, y = S + (H - S) * u, a = W * tron(.035, .1, u); g.beginPath(); g.moveTo(B.cx + i * a, y); g.lineTo(B.cx + (i + 1) * a, y); g.stroke(); } g.restore(); };
  let BONG = [];                                             // bóng đèn dây, đèn treo: [x, y, cỡ]
  const dayDen = (g, x0, y0, x1, y1, vong, n, c) => { g.strokeStyle = 'rgb(10 6 14 / .85)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + vong * 2, x1, y1); g.stroke(); for (let i = 0; i < n; i++) { const u = (i + .5) / n, x = (1 - u) ** 2 * x0 + 2 * u * (1 - u) * (x0 + x1) / 2 + u * u * x1, y = (1 - u) ** 2 * y0 + 2 * u * (1 - u) * ((y0 + y1) / 2 + vong * 2) + u * u * y1; BONG.push([x, y + c * .6, c]); } };
  function veNenKhac() {
    lopNen = to(W * D, H * D); lopTruoc = to(1, 1); BONG = []; const g = lopNen.getContext('2d'), S = B.san, r = ngau(11), u = B.u; g.setTransform(D, 0, 0, D, 0, 0); let d;
    if (kieu === 'bien') {
      const hy = S - H * .15; d = g.createLinearGradient(0, 0, 0, hy); d.addColorStop(0, '#040a1f'); d.addColorStop(.55, '#1c2458'); d.addColorStop(.85, '#5b3f7f'); d.addColorStop(1, '#c0708a'); g.fillStyle = d; g.fillRect(0, 0, W, hy + 1);
      for (let i = 0; i < 170; i++) { g.globalAlpha = .25 + r() * .75; g.fillStyle = '#fff'; g.beginPath(); g.arc(r() * W, r() ** 1.4 * hy * .85, .5 + r() ** 3 * 1.5, 0, TAU); g.fill(); } g.globalAlpha = 1;
      const mx = W * .8, my = H * .2, mr = Math.min(W, H) * .06; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55; g.drawImage(cham('#cfe0ff'), mx - mr * 6, my - mr * 6, mr * 12, mr * 12); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fdf6e0'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill(); g.fillStyle = 'rgb(190 180 170 / .35)'; for (const [x, y, z] of [[-.3, -.2, .24], [.25, .1, .3], [-.1, .45, .16], [.35, -.45, .13]]) { g.beginPath(); g.arc(mx + x * mr, my + y * mr, z * mr, 0, TAU); g.fill(); }
      g.fillStyle = '#2a2350'; g.beginPath(); g.moveTo(0, hy); g.quadraticCurveTo(W * .1, hy - H * .06, W * .2, hy - H * .025); g.quadraticCurveTo(W * .27, hy - H * .05, W * .36, hy); g.fill();
      d = g.createLinearGradient(0, hy, 0, S); d.addColorStop(0, '#6a4b86'); d.addColorStop(.25, '#2c3270'); d.addColorStop(1, '#0a1238'); g.fillStyle = d; g.fillRect(0, hy, W, S - hy + 2); sanGo(g, '#6b4532', '#120a10', 'rgb(20 8 6 / .5)'); g.fillStyle = 'rgb(255 214 160 / .35)'; g.fillRect(0, S, W, 2);
      const c = Math.min(H * .62, W * .7); cay(g, W * .06, S + H * .05, c, 1); cay(g, W * .945, S + H * .06, c * .85, -1); if (!B.dung) cay(g, W * .005, S + H * .04, c * .66, 1); const n = B.dung ? 5 : 9; dayDen(g, -10, H * .16, W * .5, H * .075, H * .05, n, u * .16); dayDen(g, W * .5, H * .075, W + 10, H * .18, H * .05, n, u * .16);
    } else if (kieu === 'acoustic') {
      g.fillStyle = '#4a2a1c'; g.fillRect(0, 0, W, S + 2); const gc = Math.max(12, H * .03), gr = gc * 2.7; for (let y = 0, k = 0; y < S; y += gc, k++) for (let x = -(k % 2) * gr / 2; x < W; x += gr) { const v = r(); g.fillStyle = pha(pha('#6a3a26', '#3c2016', v), '#8a5138', r() < .1 ? .5 : 0); g.fillRect(x + 1.5, y + 1.5, gr - 3, gc - 3); }
      d = g.createRadialGradient(B.cx, S * .5, 10, B.cx, S * .5, Math.max(W, H) * .62); d.addColorStop(0, 'rgb(255 190 110 / .3)'); d.addColorStop(.5, 'rgb(20 8 4 / .3)'); d.addColorStop(1, 'rgb(10 4 2 / .86)'); g.fillStyle = d; g.fillRect(0, 0, W, S + 2);
      if (!B.dung) {
        const z = Math.min(H * .34, W * .19), x = W * .075, y = H * .2; g.fillStyle = '#1c0f09'; g.fillRect(x - 12, y - 12, z + 24, z + 24); g.fillStyle = '#b98a4e'; g.fillRect(x - 9, y - 9, z + 18, z + 18); g.fillStyle = '#20120c'; g.fillRect(x, y, z, z); let co = false; if (anh?.width) try { const k = Math.min(anh.width, anh.height); g.drawImage(anh, (anh.width - k) / 2, (anh.height - k) / 2, k, k, x, y, z, z); co = true; } catch { /* ảnh chưa vẽ được */ } if (!co) { g.fillStyle = '#d99a55'; g.beginPath(); g.arc(x + z / 2, y + z / 2, z * .34, 0, TAU); g.fill(); g.fillStyle = '#20120c'; g.beginPath(); g.arc(x + z / 2, y + z / 2, z * .07, 0, TAU); g.fill(); } g.fillStyle = 'rgb(255 220 160 / .07)'; g.fillRect(x, y, z, z);
        const wx = W * .75, wy = H * .15, ww = W * .18, wh = H * .37; g.fillStyle = '#1a0e08'; g.fillRect(wx - 9, wy - 9, ww + 18, wh + 18); d = g.createLinearGradient(0, wy, 0, wy + wh); d.addColorStop(0, '#101a36'); d.addColorStop(1, '#33305a'); g.fillStyle = d; g.fillRect(wx, wy, ww, wh); g.save(); g.beginPath(); g.rect(wx, wy, ww, wh); g.clip(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const z = 8 + r() * 26; g.globalAlpha = .25 + r() * .4; g.drawImage(cham(['#ffd08a', '#ff8f6a', '#8fb8ff'][i % 3]), wx + r() * ww - z, wy + wh * (.35 + r() * .65) - z, z * 2, z * 2); } g.restore(); g.fillStyle = '#1a0e08'; g.fillRect(wx + ww / 2 - 3, wy, 6, wh); g.fillRect(wx, wy + wh * .45 - 3, ww, 6);
      }
      g.fillStyle = '#24130c'; g.fillRect(0, S - H * .06, W, H * .06 + 2); g.fillStyle = 'rgb(255 210 150 / .25)'; g.fillRect(0, S - H * .06, W, 2); sanGo(g, '#7a4a2c', '#170b07', 'rgb(24 10 4 / .55)');
      g.save(); g.translate(B.cx, B.fy + u * .1); g.scale(1, .24); for (const [k, m] of [[4.1, '#5a1f22'], [3.8, '#c98f4e'], [3.6, '#7a2a2c'], [2.4, '#c98f4e'], [2.25, '#45181c']]) { g.fillStyle = m; g.beginPath(); g.arc(0, 0, u * k * (B.dung ? .85 : 1), 0, TAU); g.fill(); } g.restore();
      // ghế cao và cây đàn dựng bên cạnh
      { const x = B.cx + u * 3.3, y = B.fy + u * .1; g.strokeStyle = '#1d100a'; g.lineWidth = u * .13; g.lineCap = 'round'; for (const b of [-.42, 0, .42]) { g.beginPath(); g.moveTo(x + b * u * .6, y - u * 2.6); g.lineTo(x + b * u * 1.3, y); g.stroke(); } g.fillStyle = '#8a5a34'; g.beginPath(); g.ellipse(x, y - u * 2.65, u * .62, u * .16, 0, 0, TAU); g.fill();
        g.save(); g.translate(x + u * 1.25, y - u * .1); g.rotate(.2); d = g.createRadialGradient(0, -u * .9, 2, 0, -u * .9, u * 1.2); d.addColorStop(0, '#e0a255'); d.addColorStop(1, '#8a4a1c'); g.fillStyle = d; g.beginPath(); g.ellipse(0, -u * .72, u * .74, u * .7, 0, 0, TAU); g.ellipse(0, -u * 1.72, u * .54, u * .52, 0, 0, TAU); g.fill(); g.fillStyle = '#1d0e08'; g.beginPath(); g.arc(0, -u * 1.3, u * .21, 0, TAU); g.fill(); g.fillRect(-u * .3, -u * .62, u * .6, u * .1); g.fillStyle = '#3a2014'; g.fillRect(-u * .09, -u * 4.1, u * .18, u * 2.7); g.fillRect(-u * .16, -u * 4.6, u * .32, u * .55); g.strokeStyle = 'rgb(255 240 210 / .5)'; g.lineWidth = 1; for (const k of [-.05, 0, .05]) { g.beginPath(); g.moveTo(k * u, -u * 4.2); g.lineTo(k * u, -u * .6); g.stroke(); } g.restore(); }
      const n = B.dung ? 4 : 7; for (let i = 0; i < n; i++) { const x = W * (i + .5) / n, y = H * (.1 + .07 * ((i * 5) % 3)); if (Math.abs(x - B.cx) < W * .04 && !B.dung) continue; g.strokeStyle = '#120804'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke(); g.fillStyle = '#120804'; g.fillRect(x - u * .1, y - u * .1, u * .2, u * .2); BONG.push([x, y + u * .3, u * .26]); }
    } else {
      const n = Math.round(W / 46), w = W / n; for (let i = 0; i < n; i++) { d = g.createLinearGradient(i * w, 0, (i + 1) * w, 0); const k = .82 + r() * .36; d.addColorStop(0, pha('#3a0710', '#000000', .2)); d.addColorStop(.35, pha('#8f1a2c', '#c02a40', k - .8)); d.addColorStop(.6, '#6b1020'); d.addColorStop(1, '#2a040b'); g.fillStyle = d; g.fillRect(i * w, 0, w + 1, S + 2); }
      d = g.createRadialGradient(B.cx, S * .55, 10, B.cx, S * .55, Math.max(W, H) * .6); d.addColorStop(0, 'rgb(255 190 130 / .22)'); d.addColorStop(.55, 'rgb(20 0 6 / .35)'); d.addColorStop(1, 'rgb(8 0 3 / .88)'); g.fillStyle = d; g.fillRect(0, 0, W, S + 2);
      const m = B.dung ? 4 : 8, vw = W / m, vh = H * .085; for (let i = 0; i < m; i++) { d = g.createLinearGradient(0, 0, 0, vh * 1.5); d.addColorStop(0, '#4a0914'); d.addColorStop(1, '#a01f33'); g.fillStyle = d; g.beginPath(); g.moveTo(i * vw, 0); g.lineTo((i + 1) * vw, 0); g.lineTo((i + 1) * vw, vh * .45); g.quadraticCurveTo((i + .5) * vw, vh * 1.55, i * vw, vh * .45); g.fill(); g.strokeStyle = '#e3b457'; g.lineWidth = 3; g.beginPath(); g.moveTo(i * vw, vh * .45); g.quadraticCurveTo((i + .5) * vw, vh * 1.55, (i + 1) * vw, vh * .45); g.stroke(); }
      d = g.createLinearGradient(0, S, 0, H); d.addColorStop(0, '#4c1420'); d.addColorStop(.4, '#200710'); d.addColorStop(1, '#080206'); g.fillStyle = d; g.fillRect(0, S, W, H - S); g.fillStyle = '#e3b457'; g.fillRect(0, S - 2, W, 3);
      if (!B.dung) { const x = B.cx - u * 5.2, y = B.fy + u * .2; g.fillStyle = '#09050a'; g.strokeStyle = 'rgb(255 207 107 / .6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - u * 2.4, y - u * 2.2); g.lineTo(x + u * 1.9, y - u * 2.2); g.lineTo(x + u * 1.9, y - u * 1.55); g.lineTo(x - u * 2.4, y - u * 1.55); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - u * 2.3, y - u * 2.25); g.quadraticCurveTo(x - u * 2.2, y - u * 4.6, x + u * .2, y - u * 4.2); g.quadraticCurveTo(x + u * 1.3, y - u * 4, x + u * 1.2, y - u * 2.25); g.fill(); g.stroke(); g.fillStyle = '#f2ead8'; g.fillRect(x + u * 1.25, y - u * 1.98, u * .9, u * .16); g.fillStyle = '#09050a'; for (const b of [-2.1, -.2, 1.6]) g.fillRect(x + b * u, y - u * 1.6, u * .17, u * 1.65); g.fillRect(x + u * 2.3, y - u * 1.15, u * 1.1, u * .22); g.fillRect(x + u * 2.45, y - u, u * .12, u * 1.05); g.fillRect(x + u * 3.1, y - u, u * .12, u * 1.05); }
      const cy = H * .13; g.strokeStyle = '#e3b457'; g.lineWidth = 2; for (const k of B.dung ? [0] : [-.33, .33]) { const x = B.cx + k * W; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, cy); g.stroke(); for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x, cy - u * .3); g.quadraticCurveTo(x + i * u * .3, cy + u * .5, x + i * u * .5, cy + u * (.1 + Math.abs(i) * .02)); g.stroke(); BONG.push([x + i * u * .5, cy, u * .15]); } }
    }
  }
  // Phần động của từng nơi
  function veDong(g, s) {
    const S = B.san, u = B.u; g.globalCompositeOperation = 'lighter';
    if (kieu === 'vandong') { const n = muc ? 26 : 80; for (let i = 0; i < n; i++) { const x = W * ((i * .618) % 1), l = Math.sin(s.t * (1.4 + i % 5 * .5) + i * 3); if (l < .1) continue; const z = 3 + (i % 3) * 2; g.globalAlpha = l * (.5 + dap * .4); g.drawImage(cham('#fff6de'), x - z, H * (.2 + (i * .377 % 1) * .3) - z, z * 2, z * 2); } for (const b of [-1, 1]) { const x = W / 2 + b * W * .455, w = Math.max(30, W * .06), y = H * .13; for (let i = 0; i < 8; i++) { const X = x - w * .38 + (i % 4) * w * .253, Y = y - w * .16 + (i >> 2) * w * .32, z = w * (.3 + dap * .08); g.globalAlpha = .85; g.drawImage(cham('#f4f8ff'), X - z, Y - z, z * 2, z * 2); } g.globalAlpha = .2 + dap * .12; g.drawImage(cham('#dfe9ff'), x - W * .3, y - W * .3, W * .6, W * .6); } }
    else {
      if (kieu === 'bien') { const hy = S - H * .15, mx = W * .8; for (let i = 0; i < (muc ? 14 : 34); i++) { const k = (i + .5) / (muc ? 14 : 34), y = hy + (S - hy) * k, w = W * (.02 + k * .06) * (.6 + .5 * Math.sin(s.t * 1.6 + i * 2.1)), x = mx + Math.sin(s.t * .9 + i * 1.7) * W * .012 * (1 + k); g.globalAlpha = .5 * (1 - k * .5); g.fillStyle = '#ffeec8'; g.fillRect(x - w, y, w * 2, 1.2 + k * 1.6); } for (let i = 0; i < (muc ? 8 : 22); i++) { const k = (i * .618) % 1, y = hy + (S - hy) * k, x = ((i * .377 + s.t * .006 * (k + .3)) % 1) * W; g.globalAlpha = .1 + .1 * Math.sin(s.t + i); g.fillStyle = '#a9b8ff'; g.fillRect(x, y, W * (.03 + k * .06), 1.4); }
        for (const b of [-1, 1]) { const x = B.cx + b * Math.min(W * .4, u * 5), y = S + (H - S) * .24; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#24130d'; g.fillRect(x - u * .07, y - u * 1.9, u * .14, u * 1.9); g.beginPath(); g.moveTo(x - u * .24, y - u * 2.2); g.lineTo(x + u * .24, y - u * 2.2); g.lineTo(x + u * .1, y - u * 1.8); g.lineTo(x - u * .1, y - u * 1.8); g.fill(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const k = i / 6, r = u * (.42 - k * .28) * (1 + .15 * Math.sin(s.t * 13 + i * 2 + b)); g.globalAlpha = (1 - k) * .75; g.drawImage(cham(k < .3 ? '#fff0b0' : k < .65 ? '#ffac3e' : '#ff5a26'), x - r + Math.sin(s.t * 9 + i) * u * .05, y - u * 2.2 - k * u * (.75 + dap * .3) - r, r * 2, r * 2.2); } g.globalAlpha = .2 + dap * .06; g.drawImage(cham('#ff9a4c'), x - u * 3, y - u * 4.6, u * 6, u * 6); } }
      BONG.forEach(([x, y, c], i) => { const l = .78 + .1 * Math.sin(s.t * 1.3 + i * 1.9) + dap * .3, z = c * 5.2; g.globalAlpha = kep(l * .5); g.drawImage(cham('#ffb057'), x - z, y - z, z * 2, z * 2); g.globalAlpha = kep(l); g.drawImage(cham('#fff0cc'), x - c * 1.6, y - c * 1.6, c * 3.2, c * 3.2); });
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  // Phòng trà và quán acoustic: khán giả ngồi bàn, giữa bàn có ngọn nến
  function veBanTra(g, s) {
    const n = B.dung ? 2 : 4, c = H * (B.dung ? .1 : .125), nguoi = pha(nen[0], '#000000', .45); for (let i = 0; i < n; i++) {
      const x = W * (i + .5) / n + (i % 2 ? 1 : -1) * W * .02, y = H - c * .42; g.fillStyle = nguoi; for (const b of [-1, 1]) { const X = x + b * c * .98, Y = y - c * .5 + Math.sin(s.t * .8 + i * 2 + b) * 2, h = c * .22; g.beginPath(); g.ellipse(X, Y, h * .86, h * 1.05, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(X - h * 2, H + 2); g.bezierCurveTo(X - h * 2, Y + h * 1.6, X - h, Y + h * 1.3, X, Y + h * .8); g.bezierCurveTo(X + h, Y + h * 1.3, X + h * 2, Y + h * 1.6, X + h * 2, H + 2); g.fill(); }
      const d = g.createLinearGradient(0, y - c * .1, 0, H); d.addColorStop(0, pha(nen[1], mau[0], .28)); d.addColorStop(1, nen[0]); g.fillStyle = d; g.beginPath(); g.ellipse(x, y, c * .72, c * .17, 0, 0, TAU); g.fill(); g.fillRect(x - c * .72, y, 0, 0); g.beginPath(); g.moveTo(x - c * .72, y); g.quadraticCurveTo(x - c * .62, H, x - c * .66, H + 2); g.lineTo(x + c * .66, H + 2); g.quadraticCurveTo(x + c * .62, H, x + c * .72, y); g.fill();
      g.fillStyle = 'rgb(255 244 226 / .9)'; g.fillRect(x - c * .035, y - c * .22, c * .07, c * .22); g.globalCompositeOperation = 'lighter'; const l = .8 + .14 * Math.sin(s.t * 9 + i * 3), z = c * 1.25; g.globalAlpha = l * .45; g.drawImage(cham('#ff9d45'), x - z, y - c * .3 - z, z * 2, z * 2); g.globalAlpha = l; g.drawImage(cham('#fff2c4'), x - c * .13, y - c * .46, c * .26, c * .36); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgb(255 255 255 / .4)'; g.lineWidth = 1.5; for (const b of [-.36, .36]) { g.beginPath(); g.moveTo(x + b * c - c * .07, y - c * .2); g.quadraticCurveTo(x + b * c, y - c * .02, x + b * c + c * .07, y - c * .2); g.moveTo(x + b * c, y - c * .1); g.lineTo(x + b * c, y + c * .02); g.stroke(); }
    }
  }

  // ---- Đèn ----
  const den = (g, m, x, y, goc, dai, rong, a) => { g.save(); g.translate(x, y); g.rotate(goc); g.globalAlpha = a; g.drawImage(vet(m), -rong / 2, 0, rong, dai); g.restore(); };
  function veDen(g, s) {
    const n = muc === 2 || kieu === 'acoustic' || kieu === 'phongtra' ? 0 : kieu === 'bien' ? 2 : muc ? 4 : 8, y = H * .045, dai = H * 1.12; g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const k = (i + .5) / n * 2 - 1, x = B.cx + k * W * .47, m = yeu > .05 && i % 2 ? '#ff5f8f' : mau[(i + Math.floor(s.t / 7.3)) % 3], b = Math.abs(k), goc = k * .42 + Math.sin(quet * .8 + i * 1.05) * .36 * (.45 + nang) - Math.sign(k) * dap * .05;
      den(g, m, x, y, goc, dai, W * (.19 + .05 * Math.sin(i * 2.3)), kep(.24 + nang * .3 + dap * .4 * (i % 2 ? 1 : .6) - b * .06 + ngac * .3 + bung * .5, 0, .95)); g.globalAlpha = kep(.5 + dap * .5); g.drawImage(cham('#ffffff'), x - 12, y - 12, 24, 24);
    }
    // đèn hắt từ sàn sau lưng người hát lên
    if (muc < 2 && (kieu === 'san' || kieu === 'vandong')) for (let i = 0; i < 6; i++) { const k = i / 5 * 2 - 1; den(g, mau[i % 2 ? 1 : 0], B.cx + k * B.rx * .95, B.san + 4, Math.PI + k * .5 + Math.sin(quet * .55 + i) * .1, H * .62, W * .1, .1 + dap * .3 + nang * .12); }
    // đèn rọi theo người hát
    for (const { i, x, y } of cho2(Math.max(1, ai.length))) { const h = CA[i].hatEm; den(g, '#fff3e2', x - W * .03, -H * .06, -.035, y + H * .1, B.u * 7.4, (.3 + h * .14) * (kieu === 'san' || kieu === 'vandong' ? 1 : .72)); g.globalAlpha = .42 + h * .2; g.drawImage(cham('#fff0dc'), x - B.u * 3.7, y - B.u * .72, B.u * 7.4, B.u * 1.5); }
    if (!muc) { g.globalAlpha = .3 + nang * .22; const w = W * 1.5, x = -((s.t * 9) % w); for (const d of [0, w]) g.drawImage(khoi(pha(mau[2], '#ffffff', .25)), x + d, B.san - H * .24, w, H * .5); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  // ---- Người hát ----
  // Đơn vị u là chiều cao cái đầu, gốc ở giữa hai chân, đi lên là âm. Tay tính từ vai và bàn tay ra khuỷu nên cử động nào cũng tự nhiên.
  const chi = (g, x1, y1, r1, x2, y2, r2) => { const a = Math.atan2(y2 - y1, x2 - x1); g.beginPath(); g.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2); g.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2); g.closePath(); g.fill(); };
  const khuyu = (vx, vy, tx, ty, a, b, ben) => { const dx = tx - vx, dy = ty - vy, d = kep(Math.hypot(dx, dy), .3, a + b - .02), g = Math.atan2(dy, dx), c = Math.acos(kep((a * a + d * d - b * b) / (2 * a * d), -1, 1)); const e = g + c * ben; return [vx + Math.cos(e) * a, vy + Math.sin(e) * a, vx + Math.cos(g) * d, vy + Math.sin(g) * d]; };
  const DANG_TAY = [[-1.05, -3.75], [-1.75, -5.3], [-2.1, -6.3], [-1.35, -7.75], [-.34, -5.35], [-1.5, -4.6], [-1.9, -7.1]];
  function veCupTay(g, x, y) { const d = g.createLinearGradient(x - .4, 0, x + .4, 0); d.addColorStop(0, '#b8780f'); d.addColorStop(.4, '#fff0a8'); d.addColorStop(1, '#c98a14'); g.fillStyle = d; g.strokeStyle = '#d9a32a'; g.lineWidth = .07; g.beginPath(); g.arc(x - .34, y - .78, .17, 1.2, 5); g.stroke(); g.beginPath(); g.arc(x + .34, y - .78, .17, -1.9, 1.9); g.stroke(); g.beginPath(); g.moveTo(x - .38, y - 1.05); g.lineTo(x + .38, y - 1.05); g.bezierCurveTo(x + .36, y - .5, x + .16, y - .4, x + .07, y - .34); g.lineTo(x + .07, y - .12); g.lineTo(x + .24, y); g.lineTo(x - .24, y); g.lineTo(x - .07, y - .12); g.lineTo(x - .07, y - .34); g.bezierCurveTo(x - .16, y - .4, x - .36, y - .5, x - .38, y - 1.05); g.fill(); }
  function doiTay(p, t, manh) { const { tay } = p; if (t < tay.luc + tay.lau) return; tay.tu = [tay.x, tay.y]; const r = Math.random(), ds = manh > .55 ? [2, 3, 6, 1, 3] : manh > .2 ? [1, 4, 5, 2] : [0, 0, 5, 4]; tay.den = DANG_TAY[ds[Math.floor(r * ds.length)]]; tay.luc = t; tay.lau = 2.2 + Math.random() * 3; }

  // Dáng của một người: theo nhân vật họ chọn, không có thì là ca sĩ của sân khấu, áo theo màu đèn
  const LOI = {}; for (const k of ['TRUOC', 'SAU']) LOI[k] = NHAN_VAT[k].map(d => d && new Path2D(d));
  function dangNguoi(p) {
    const v = p.nv, k = v ? v.join() : `${dang}${mau}`; if (p.k === k) return p.H; p.k = k; if (!v) { const nu = dang === 'nu'; return p.H = { do: nu ? 0 : 1, da: '#e9b59b', daToi: '#b97c6d', toc: nu ? '#2b1220' : '#1b1016', kt: nu ? 0 : 4, pk: [], ao: nu ? [pha(mau[0], '#30081f', .5), pha(mau[0], '#ffffff', .22), pha(mau[2], '#1a0620', .5)] : ['#17121d', '#3a3144', '#120d18'] }; }
    const c = NHAN_VAT.AO[v[4]], da = NHAN_VAT.DA[v[1]]; return p.H = { do: v[0], da, daToi: pha(da, '#5a2030', .34), toc: NHAN_VAT.MT[v[3]], kt: v[2], pk: NHAN_VAT.phuKien(v[5], c).map(([d, ...x]) => [new Path2D(d), ...x]), mu: v[5] === 4, ao: v[0] === 0 ? [pha(c, '#30081f', .42), pha(c, '#ffffff', .24), pha(c, '#1a0620', .55)] : [pha(c, '#120818', .4), pha(c, '#ffffff', .1), pha(c, '#0c0512', .62)] };
  }

  function veNguoi(g, s, u, p) {
    const { tay, mieng, hatEm } = p, H = dangNguoi(p), t = s.t + p.le, nu = H.do === 0, thun = H.do === 2, nh = s.pha, lac = Math.sin(nh * Math.PI) * (.35 + nang * .75), nhun = Math.abs(Math.cos(nh * Math.PI)) * .05 * (.4 + nang), hx = lac * .13, vx = -lac * .07 + Math.sin(t * .6) * .05, y0 = nhun;
    const { da, daToi, toc } = H, vai = nu ? .62 : .84, vy = -6.12 + y0, dauX = vx + lac * .1 + Math.sin(t * .45) * .05, dauY = -7.13 + y0 + hatEm * -.02, nghieng = lac * .08 + Math.sin(t * .5) * .06 - .05;
    const mx = dauX + .1, my = dauY + .27;                   // miệng
    g.save(); g.scale(u, u); g.lineCap = 'round'; g.lineJoin = 'round';
    const L = g.createLinearGradient(-1.2, 0, 1.2, 0);
    // tóc phía sau
    if (H.kt === 0) {
      const w1 = Math.sin(t * 1.3) * .08 - lac * .22, w2 = Math.sin(t * 1.3 + 1) * .1 - lac * .34; g.fillStyle = toc; g.beginPath(); g.moveTo(dauX - .1, dauY - .56); g.bezierCurveTo(dauX - .72, dauY - .5, dauX - .5, dauY + .5, vx - .66 + w1, vy + .5); g.bezierCurveTo(vx - .86 + w1, vy + 1.05, vx - .5 + w2, vy + 1.5, vx - .62 + w2, vy + 2.02); g.bezierCurveTo(vx - .2 + w2, vy + 1.92, vx + .1 + w2, vy + 2.1, vx + .42 + w2, vy + 1.86); g.bezierCurveTo(vx + .4 + w1, vy + 1.3, vx + .78 + w1, vy + 1, vx + .58 + w1, vy + .4); g.bezierCurveTo(dauX + .5, dauY + .5, dauX + .74, dauY - .5, dauX - .1, dauY - .56); g.fill();
    } else if (LOI.SAU[H.kt]) { g.save(); g.translate(dauX, dauY); g.rotate(nghieng + (H.kt === 2 ? Math.sin(t * 1.9) * .05 - lac * .14 : 0)); g.fillStyle = toc; g.fill(LOI.SAU[H.kt]); g.restore(); }
    // tay để không, vẽ sau lưng áo
    const kt = em(kep((t - tay.luc) / 1.3)); tay.x = tron(tay.tu[0], tay.den[0], kt); tay.y = tron(tay.tu[1], tay.den[1], kt); const tx = tay.x + Math.sin(t * 1.1) * .07 + hx * .6, ty = tay.y + Math.sin(t * 1.4 + 1) * .08 + y0;
    const { ao } = H;
    const [ex, ey, hxt, hyt] = khuyu(vx - vai * .92, vy + .12, tx, ty, nu ? 1.22 : 1.32, nu ? 1.12 : 1.2, ty > vy + .8 ? 1 : ty < vy - .4 ? 1 : 1);
    const canhTay = (sx, sy, kx, ky, bx, by) => { g.fillStyle = nu ? da : ao[1]; chi(g, sx, sy, nu ? .15 : .21, kx, ky, nu ? .115 : .16); if (thun) { g.fillStyle = da; chi(g, tron(sx, kx, .62), tron(sy, ky, .62), .135, kx, ky, .12); } else if (!nu) g.fillStyle = pha(ao[1], ao[0], .3); chi(g, kx, ky, nu || thun ? .115 : .16, bx, by, nu || thun ? .078 : .115); g.fillStyle = da; const a = Math.atan2(by - ky, bx - kx); chi(g, bx, by, .085, bx + Math.cos(a) * .12, by + Math.sin(a) * .12, .1); g.strokeStyle = da; g.lineWidth = .055; for (let i = 0; i < 4; i++) { const b = a + (i - 1.4) * .23; g.beginPath(); g.moveTo(bx + Math.cos(a) * .14, by + Math.sin(a) * .14); g.lineTo(bx + Math.cos(b) * .4, by + Math.sin(b) * .4); g.stroke(); } if (nu) { g.fillStyle = pha(mau[1], '#ffffff', .6); chi(g, tron(kx, bx, .93), tron(ky, by, .93), .09, tron(kx, bx, .97), tron(ky, by, .97), .09); } };
    canhTay(vx - vai * .92, vy + .14, ex, ey, hxt, hyt);
    if (nu) {
      // váy dài xòe, gấu váy gợn theo người
      const f = i => Math.sin(t * 1.7 + i * 1.3) * .06 - lac * .1; L.addColorStop(0, ao[2]); L.addColorStop(.42, ao[1]); L.addColorStop(.62, ao[0]); L.addColorStop(1, ao[2]); g.fillStyle = L; g.beginPath();
      g.moveTo(vx - .34, vy + .34); g.bezierCurveTo(vx - .52, vy + .8, vx - .3, vy + 1.1, hx * .5 - .31, vy + 1.5); g.bezierCurveTo(hx - .62, vy + 2.1, hx - .55, -2.2, -.95 + f(0), -.5); g.quadraticCurveTo(-1.2 + f(1), -.1, -1.55 + f(1), .02); g.quadraticCurveTo(-.8, .16 + f(2) * .4, -.3, .05); g.quadraticCurveTo(.3, .17, .85, .04); g.quadraticCurveTo(1.2 + f(3), .1, 1.36 + f(3), -.02); g.quadraticCurveTo(1 + f(3), -.6, .86 + f(4), -1.1); g.bezierCurveTo(hx + .6, -2.6, hx + .64, vy + 2.1, hx * .5 + .31, vy + 1.5); g.bezierCurveTo(vx + .3, vy + 1.1, vx + .52, vy + .8, vx + .34, vy + .34); g.quadraticCurveTo(vx + .16, vy + .5, vx, vy + .44); g.quadraticCurveTo(vx - .16, vy + .5, vx - .34, vy + .34); g.fill();
      g.strokeStyle = 'rgb(255 255 255 / .16)'; g.lineWidth = .03; for (const [a, b] of [[-.16, -.86], [.02, -.25], [.14, .3], [.24, .82]]) { g.beginPath(); g.moveTo(hx * .6 + a, vy + 1.75); g.quadraticCurveTo(hx + a * 1.6, -2.4, b + f(2) * .6, -.12); g.stroke(); }
      g.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { const k = (i * .618) % 1, y = vy + .6 + k * 5.1, x = Math.sin(i * 7.7) * (.24 + k * .6) + hx * (1 - k), l = Math.sin(t * 3 + i * 2.1); if (l > .35) { g.globalAlpha = (l - .35) * 1.1; g.beginPath(); g.arc(x, y, .022 + (l - .35) * .02, 0, TAU); g.fill(); } } g.globalAlpha = 1;
      // vai, xương đòn
      g.fillStyle = da; g.beginPath(); g.moveTo(vx - .13, vy - .3); g.quadraticCurveTo(vx - .16, vy - .04, vx - vai * .96, vy + .04); g.quadraticCurveTo(vx - vai * 1.08, vy + .2, vx - .5, vy + .42); g.lineTo(vx - .34, vy + .36); g.quadraticCurveTo(vx - .16, vy + .5, vx, vy + .44); g.quadraticCurveTo(vx + .16, vy + .5, vx + .34, vy + .36); g.lineTo(vx + .5, vy + .42); g.quadraticCurveTo(vx + vai * 1.08, vy + .2, vx + vai * .96, vy + .04); g.quadraticCurveTo(vx + .16, vy - .04, vx + .13, vy - .3); g.fill();
      g.strokeStyle = pha(mau[1], '#ffffff', .65); g.lineWidth = .035; g.beginPath(); g.arc(vx, vy - .14, .2, .35, Math.PI - .35); g.stroke();
    } else {
      // quần, giày
      for (const b of [-1, 1]) { const c = b < 0 ? -.52 : .44, k = b * .4 + hx * .5; g.fillStyle = b < 0 ? '#171320' : '#201b2b'; chi(g, hx + b * .24, -3.95, .33, k, -2.05, .215); chi(g, k, -2.05, .215, c, -.26, .15); g.fillStyle = '#0c0910'; g.beginPath(); g.moveTo(c - .17, -.24); g.lineTo(c + .17, -.24); g.quadraticCurveTo(c + (b > 0 ? .5 : .2), -.06, c + (b > 0 ? .5 : .2), .03); g.lineTo(c - (b < 0 ? .5 : .2), .03); g.quadraticCurveTo(c - (b < 0 ? .5 : .2), -.06, c - .17, -.24); g.fill(); }
      // áo thun, hoặc áo trong rồi áo khoác
      if (thun) { L.addColorStop(0, ao[2]); L.addColorStop(.35, ao[1]); L.addColorStop(.7, ao[0]); L.addColorStop(1, ao[2]); g.fillStyle = L; g.beginPath(); g.moveTo(vx - .2, vy - .14); g.quadraticCurveTo(vx - .55, vy - .08, vx - vai, vy + .08); g.quadraticCurveTo(vx - vai - .06, vy + .5, vx - .64, vy + 1); g.quadraticCurveTo(hx - .52, vy + 1.6, hx - .56, -3.75); g.quadraticCurveTo(hx, -3.62, hx + .56, -3.75); g.quadraticCurveTo(hx + .52, vy + 1.6, vx + .64, vy + 1); g.quadraticCurveTo(vx + vai + .06, vy + .5, vx + vai, vy + .08); g.quadraticCurveTo(vx + .55, vy - .08, vx + .2, vy - .14); g.quadraticCurveTo(vx, vy + .1, vx - .2, vy - .14); g.fill(); g.fillStyle = 'rgb(255 255 255 / .82)'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, z = i % 2 ? .1 : .24; g.lineTo(vx * .7 + hx * .3 + Math.cos(a) * z, vy + .92 + Math.sin(a) * z); } g.fill(); g.fillStyle = da; g.beginPath(); g.ellipse(vx, vy - .1, .2, .14, 0, 0, TAU); g.fill(); } else {
      g.fillStyle = '#e8dfe8'; g.beginPath(); g.moveTo(vx - .4, vy - .05); g.lineTo(vx + .4, vy - .05); g.lineTo(hx + .42, -3.85); g.lineTo(hx - .42, -3.85); g.fill(); g.fillStyle = da; g.beginPath(); g.moveTo(vx - .16, vy - .35); g.lineTo(vx + .16, vy - .35); g.lineTo(vx + .2, vy + .02); g.lineTo(vx, vy + .62); g.lineTo(vx - .2, vy + .02); g.fill();
      L.addColorStop(0, ao[2]); L.addColorStop(.35, ao[1]); L.addColorStop(.7, ao[0]); L.addColorStop(1, ao[2]); g.fillStyle = L;
      for (const b of [-1, 1]) { g.beginPath(); g.moveTo(vx + b * .16, vy - .16); g.quadraticCurveTo(vx + b * .6, vy - .04, vx + b * vai, vy + .1); g.quadraticCurveTo(vx + b * (vai + .1), vy + .5, vx + b * .68, vy + 1.1); g.quadraticCurveTo(hx + b * .56, vy + 1.6, hx + b * .66 + Math.sin(t * 1.6) * .04, -3.55); g.lineTo(hx + b * .26, -3.62); g.quadraticCurveTo(hx + b * .22, vy + 1.6, vx + b * .12, vy + .95); g.lineTo(vx + b * .34, vy + .3); g.closePath(); g.fill(); g.strokeStyle = mo(mau[1], .55); g.lineWidth = .03; g.beginPath(); g.moveTo(vx + b * .17, vy - .13); g.lineTo(vx + b * .35, vy + .3); g.lineTo(vx + b * .13, vy + .95); g.stroke(); }
      g.strokeStyle = '#d9c48a'; g.lineWidth = .03; g.beginPath(); g.arc(vx, vy + .02, .2, .3, Math.PI - .3); g.stroke(); }
    }
    // cổ, đầu
    g.fillStyle = daToi; chi(g, vx, vy - .02, .135, dauX, dauY + .3, .13);
    g.save(); g.translate(dauX, dauY); g.rotate(nghieng); g.fillStyle = da; g.beginPath(); g.moveTo(-.34, -.16); g.bezierCurveTo(-.36, .16, -.24, .42, .03, .5 + mieng * .05); g.bezierCurveTo(.26, .43, .37, .14, .34, -.16); g.bezierCurveTo(.34, -.62, -.34, -.62, -.34, -.16); g.fill();
    g.fillStyle = 'rgb(150 70 75 / .28)'; g.beginPath(); g.ellipse(-.17, .14, .1, .06, 0, 0, TAU); g.ellipse(.25, .14, .08, .06, 0, 0, TAU); g.fill();
    g.strokeStyle = '#4a2530'; g.lineWidth = .034; const mm = hatEm > .25 || Math.sin(t * .9) > -.96; for (const [x, k] of [[-.12, 1], [.2, .9]]) { if (hatEm > .35) { g.beginPath(); g.arc(x, -.045, .078 * k, .3, Math.PI - .3); g.stroke(); } else if (mm) { g.fillStyle = '#2a1218'; g.beginPath(); g.ellipse(x, -.01, .035 * k, .048, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(x, .01, .085 * k, Math.PI + .5, -.5); g.stroke(); } g.lineWidth = .03; g.beginPath(); g.moveTo(x - .085, -.135 - hatEm * .03); g.quadraticCurveTo(x, -.19 - hatEm * .03, x + .085, -.145 - hatEm * .02); g.stroke(); }
    g.strokeStyle = 'rgb(130 70 65 / .55)'; g.lineWidth = .026; g.beginPath(); g.moveTo(.06, .02); g.quadraticCurveTo(.1, .12, .045, .135); g.stroke();
    if (mieng > .06) { g.fillStyle = '#5a1020'; g.beginPath(); g.ellipse(.05, .29, .07 + mieng * .02, .022 + mieng * .085, 0, 0, TAU); g.fill(); g.strokeStyle = nu ? '#c93a5b' : '#a8605a'; g.lineWidth = .03; g.stroke(); } else { g.strokeStyle = nu ? '#c93a5b' : '#a8605a'; g.lineWidth = .035; g.beginPath(); g.arc(.05, .2, .1, .7, Math.PI - .7); g.stroke(); }
    // tóc phía trước
    g.fillStyle = toc; if (!(H.mu && H.kt === 5)) g.fill(LOI.TRUOC[H.kt]);
    g.strokeStyle = 'rgb(255 255 255 / .13)'; g.lineWidth = .035; g.beginPath(); g.arc(0, -.2, .36, -2.4, -1.2); g.stroke(); if (nu) { g.fillStyle = '#fff'; g.beginPath(); g.arc(-.37, .22, .035, 0, TAU); g.arc(.39, .22, .035, 0, TAU); g.fill(); } for (const [d, to, vien, day] of H.pk) { if (to) { g.fillStyle = to; g.fill(d); } if (vien) { g.strokeStyle = vien; g.lineWidth = day; g.stroke(d); } } g.restore();
    // giá micro (nam), micro và tay cầm
    if (p.cup) { veCupTay(g, hxt, hyt); }
    const bx = mx + .27, by = my + .44; if (H.do === 1 && !p.cup && !p.doi) { g.strokeStyle = '#5d5568'; g.lineWidth = .055; g.beginPath(); g.moveTo(mx + .82, -.05); g.lineTo(mx + .5, by + .5); g.lineTo(bx - .05, by - .1); g.stroke(); g.fillStyle = '#3a3344'; g.beginPath(); g.ellipse(mx + .84, 0, .46, .09, 0, 0, TAU); g.fill(); }
    g.strokeStyle = '#26212c'; g.lineWidth = .1; g.beginPath(); g.moveTo(bx + .1, by + .22); g.lineTo(mx + .14, my + .12); g.stroke(); g.fillStyle = '#b9b3c2'; g.beginPath(); g.ellipse(mx + .1, my + .055, .095, .11, -.5, 0, TAU); g.fill(); g.fillStyle = 'rgb(255 255 255 / .6)'; g.beginPath(); g.arc(mx + .07, my + .02, .03, 0, TAU); g.fill();
    const nangTay = em(kep(nang * .7 + hatEm * .3)), rx = bx, ry = by, qx = vx + vai * .92 + .2 + nangTay * .34, qy = vy + 1.12 - nangTay * .34 + Math.sin(t * 1.2) * .03; g.fillStyle = nu ? da : ao[1]; chi(g, vx + vai * .92, vy + .14, nu ? .15 : .21, qx, qy, nu ? .118 : .165); if (thun) { g.fillStyle = da; chi(g, tron(vx + vai * .92, qx, .62), tron(vy + .14, qy, .62), .135, qx, qy, .12); } else if (!nu) g.fillStyle = pha(ao[1], ao[0], .25); chi(g, qx, qy, nu || thun ? .118 : .165, rx, ry, nu || thun ? .08 : .12); g.fillStyle = da; g.beginPath(); g.ellipse(rx, ry - .02, .125, .15, -.4, 0, TAU); g.fill(); g.strokeStyle = daToi; g.lineWidth = .02; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(rx - .1, ry - .08 + i * .07); g.lineTo(rx + .04, ry - .05 + i * .07); g.stroke(); }
    g.restore();
  }
  // Vẽ người ra ảnh riêng rồi chiếu sáng: tối dần về chân, hai mép hắt màu đèn. Mép sáng lấy từ chính hình người xê đi vài điểm.
  function anhNguoi(s, p) {
    const u = B.u, w = Math.ceil(u * 6.6 * D), h = Math.ceil(u * 9.3 * D), g = nguoi.getContext('2d'); if (nguoi.width !== w || nguoi.height !== h) { nguoi.width = vienSang.width = w; nguoi.height = vienSang.height = h; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.setTransform(D, 0, 0, D, u * 3.3 * D, u * 8.95 * D); veNguoi(g, s, u, p);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; let d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgb(255 236 214 / .1)'); d.addColorStop(.3, mo(nen[0], .06)); d.addColorStop(1, mo(nen[0], .62)); g.fillStyle = d; g.fillRect(0, 0, w, h);
    if (muc < 2) { const v = vienSang.getContext('2d'), x = Math.max(1.5, u * .055 * D); for (const [b, m] of [[-1, mau[1]], [1, mau[0]]]) { v.globalCompositeOperation = 'copy'; v.drawImage(nguoi, 0, 0); v.globalCompositeOperation = 'source-in'; v.fillStyle = pha(m, '#ffffff', .35); v.fillRect(0, 0, w, h); v.globalCompositeOperation = 'destination-out'; v.drawImage(nguoi, -b * x, x * .5); g.globalCompositeOperation = 'lighter'; g.globalAlpha = kep(.5 + dap * .4); g.drawImage(vienSang, 0, 0); g.globalAlpha = 1; } }
    return nguoi;
  }

  // ---- Khán giả, bạn bè, hiệu ứng ----
  function veKhan(g, s) {
    const cao = H * (B.dung ? .13 : .152), rong = cao * 1024 / 220, gio = vui > .15 || nang > .62, ds = muc === 2 || kieu === 'bien' ? [0] : [2, 1, 0];
    for (const i of ds) { const n = s.yen ? 0 : Math.abs(Math.sin((s.pha + i * .33) * Math.PI)) * H * .008 * (.35 + nang + vui), y = H - cao * (1 - i * .02) - i * cao * .2 + H * .014 - n; const x0 = -((i * .37) * rong) + Math.sin(s.pha * Math.PI * .5 + i) * 3, c = hangKhan(i, gio && i < 2 ? 1 : 0); for (let x = x0; x < W; x += rong - 1) g.drawImage(c, x, y, rong, cao); }
    if (muc < 2) { g.globalCompositeOperation = 'lighter'; const n = Math.round((muc ? 7 : 16) * kep(W / 900, .4, 1.6)); for (let i = 0; i < n; i++) { const x = W * ((i * .618 + .07) % 1), l = .5 + .5 * Math.sin(s.t * (1 + i % 3 * .4) + i * 2), y = H - cao * (.62 + (i * .37 % 1) * .72) + Math.sin(s.pha * Math.PI + i) * 3, z = H * (.016 + (i % 4) * .004) * (1 + yeu * .8); g.globalAlpha = (.25 + l * .5) * (.45 + hatEm * .3 + yeu * .5); g.drawImage(cham(i % 3 ? '#fff4d8' : mau[i % 2]), x - z, y - z, z * 2, z * 2); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }
  // Bạn bè trong phòng ngồi hàng đầu, mỗi người một màu, đang nói thì vòng sáng quanh đầu
  function veBan(g, s) {
    const n = khan.length; if (!n) return; const c = kep(W / n * .42, 26, B.dung ? 44 : 58), h = c * .34, y = H - h * 2.1, x0 = B.cx - (n - 1) * c * .92;
    khan.forEach((k, i) => {
      const x = n === 1 ? B.cx : x0 + i * c * 1.84, n2 = s.yen ? 0 : Math.abs(Math.sin((s.pha + i * .29) * Math.PI)) * h * .12, Y = y - n2, m = k.mau; k.x = x; k.y = Y; g.fillStyle = pha(nen[0], '#000000', .3);
      const v = k.nv, ao = v ? NHAN_VAT.AO[v[4]] : null, toc = v ? NHAN_VAT.MT[v[3]] : null, tay = (b, cao) => { g.strokeStyle = v ? pha(v[0] === 1 ? ao : NHAN_VAT.DA[v[1]], nen[0], .4) : g.fillStyle; g.lineCap = 'round'; g.lineWidth = h * .5; const sx = x + b * h * 1.4, sy = Y + h * 1.7, q = s.yen ? 0 : Math.sin(s.t * 1.7 + i) * h * .28; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + b * h * .5, sy - h * 1.3); g.lineTo(sx + b * h * .3 + q, sy - h * (2.4 + cao)); g.stroke(); return [sx + b * h * .3 + q, sy - h * (2.7 + cao)]; };
      if (k.den) { const [X, Y1] = tay(i % 2 ? 1 : -1, .5); g.fillStyle = '#1a1420'; g.beginPath(); g.roundRect(X - h * .3, Y1 - h * .85, h * .6, h * 1.05, h * .1); g.fill(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .9; const z = h * (2.6 + dap * .8); g.drawImage(cham('#fff6dc'), X - z, Y1 - h * .4 - z, z * 2, z * 2); g.globalAlpha = 1; g.drawImage(cham('#ffffff'), X - h * .8, Y1 - h * 1.2, h * 1.6, h * 1.6); g.globalCompositeOperation = 'source-over'; }
      g.fillStyle = v ? pha(v[0] === 0 ? NHAN_VAT.DA[v[1]] : ao, nen[0], .4) : pha(nen[0], '#000000', .3); g.beginPath(); g.moveTo(x - h * 2.1, H + 2); g.bezierCurveTo(x - h * 2, Y + h * 1.5, x - h * 1.1, Y + h * 1.3, x - h * .35, Y + h * .85); g.lineTo(x + h * .35, Y + h * .85); g.bezierCurveTo(x + h * 1.1, Y + h * 1.3, x + h * 2, Y + h * 1.5, x + h * 2.1, H + 2); g.fill(); g.strokeStyle = mo(m, .8); g.lineWidth = 2; g.stroke();
      if (v) {
        // nhìn từ sau lưng: tóc che gần hết đầu
        const z = h * 2.05, C = pha(toc, nen[0], .22), S1 = LOI.SAU[v[2]]; if (v[0] === 0) { g.fillStyle = pha(ao, nen[0], .3); g.beginPath(); g.moveTo(x - h * 1.35, H + 2); g.lineTo(x - h * 1.15, Y + h * 1.75); g.quadraticCurveTo(x, Y + h * 2.2, x + h * 1.15, Y + h * 1.75); g.lineTo(x + h * 1.35, H + 2); g.fill(); }
        g.fillStyle = pha(NHAN_VAT.DA[v[1]], nen[0], .4); g.fillRect(x - h * .32, Y + h * .5, h * .64, h * .6); g.fillStyle = C; g.beginPath(); g.ellipse(x, Y - h * .1, h * .92, h * 1.08, 0, 0, TAU); g.fill(); if (S1) { g.save(); g.translate(x - (v[2] === 2 ? z * .5 : 0), Y); g.scale(z, z * (v[2] ? 1 : .72)); g.fill(S1); g.restore(); } g.strokeStyle = 'rgb(255 255 255 / .2)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, Y - h * .1, h * .8, -2.5, -.9); g.stroke();
        if (v[5] === 3) { g.strokeStyle = '#f4eef6'; g.lineWidth = h * .16; g.beginPath(); g.arc(x, Y - h * .1, h * 1.02, Math.PI, 0); g.stroke(); g.fillStyle = '#e8407c'; for (const b of [-1, 1]) { g.beginPath(); g.roundRect(x + b * h * 1.02 - h * .2, Y - h * .3, h * .4, h * .7, h * .16); g.fill(); } } else if (v[5] === 4) { g.fillStyle = pha(ao, nen[0], .15); g.beginPath(); g.ellipse(x, Y - h * .42, h * 1.02, h * .84, 0, Math.PI, 0); g.fill(); } else if (v[5] === 2) { g.fillStyle = '#ff8fb4'; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x - h * .8 + Math.cos(j * 1.257) * h * .2, Y - h * .5 + Math.sin(j * 1.257) * h * .2, h * .17, 0, TAU); g.fill(); } }
      } else { g.beginPath(); g.ellipse(x, Y, h * .86, h * 1.05, 0, 0, TAU); g.fill(); g.stroke(); }
      if (k.noi > .02) { g.strokeStyle = m; for (let j = 0; j < 2; j++) { g.globalAlpha = kep(k.noi * 1.6 - j * .3); g.lineWidth = 2.5; g.beginPath(); g.arc(x, Y, h * (1.4 + j * .38 + k.noi * .3), 0, TAU); g.stroke(); } g.globalAlpha = 1; }
      const co = kep(h * .74, 12, 17); g.font = `600 ${co}px Signika, "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; let t = k.ten; while (t.length > 3 && g.measureText(t).width > c * 1.6) t = `${t.slice(0, -2)}…`; const r = g.measureText(t).width / 2 + 8; g.fillStyle = m; g.beginPath(); g.roundRect(x - r, H - co * 1.72, r * 2, co * 1.45, co * .7); g.fill(); g.fillStyle = '#22091e'; g.fillText(t, x, H - co * .97);
    });
  }
  // Bục trao cúp
  function veBuc(g) { const u = B.u, w = u * 2.7; for (const { i, x, y } of cho2(3).slice().reverse()) { const h = B.fy + u * .5 - y, m = ['#ffd45e', '#cfd6e6', '#e09a62'][i], d = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); d.addColorStop(0, pha(m, nen[0], .62)); d.addColorStop(.5, pha(m, nen[0], .3)); d.addColorStop(1, pha(m, nen[0], .68)); g.fillStyle = d; g.fillRect(x - w / 2, y, w, h); g.fillStyle = pha(m, '#ffffff', .25); g.beginPath(); g.ellipse(x, y, w / 2, u * .16, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${u * .62}px Signika, "Segoe UI", sans-serif`; g.fillText(i + 1, x, y + u * .56); const t = buc[i]; if (t) { const c = kep(u * .34, 12, 26); g.font = `600 ${c}px Signika, "Segoe UI", sans-serif`; g.lineWidth = c * .24; g.lineJoin = 'round'; g.strokeStyle = 'rgb(10 0 16 / .7)'; for (const [s, k] of [[t.ten, 0], [String(t.diem), 1]]) { g.strokeText(s, x, B.fy + u * .95 + k * c * 1.2, w * 1.12); g.fillStyle = k ? m : '#fff'; g.fillText(s, x, B.fy + u * .95 + k * c * 1.2, w * 1.12); } } } }
  function them(o) { if (hat.length < (muc === 2 ? 20 : muc ? 90 : 260)) hat.push(o); }
  // Biểu cảm của mọi người làm cả sân khấu đổi theo: tim thì đèn hồng, lửa thì cột lửa, pháo giấy thì mưa giấy màu
  function no(i, ai1) {
    if (!B) return; const u = B.u;
    if (i === 0) { yeu = 1; for (let k = 0; k < 9; k++) them({ k: 'tim', x: B.cx + (Math.random() - .5) * W * .7, y: H * .9, vx: (Math.random() - .5) * 30, vy: -H * (.2 + Math.random() * .16), s: u * (.24 + Math.random() * .3), m: ['#ff4f7d', '#ff8fb0', mau[0]][k % 3], t: 0, l: 2.8 }); }
    else if (i === 1) vui = 1;
    else if (i === 2) { lua = 1; vui = Math.max(vui, .5); }
    else if (i === 3) { vui = .8; nang = Math.min(1, nang + .3); }
    else if (i === 4) { ngac = 1; daN = 1; }
    else if (i === 'hoa') { const k = khan.find(x => x.i === ai1), x = k?.x ?? B.cx + (Math.random() - .5) * W * .8; for (let j = 0; j < 5; j++) { const l = 1 + Math.random() * .35, X = B.cx + (Math.random() - .5) * u * 5, Y = B.fy + B.ry * (.1 + Math.random() * .7); them({ k: 'hoa', x, y: H * .93, x0: x, y0: H * .93, x1: X, y1: Y, bay: l, cao: H * (.28 + Math.random() * .14), s: u * (.2 + Math.random() * .08), m: ['#ff5f8f', '#ff3d5a', '#ffd23f', '#ffffff', '#c79bff'][j], q: Math.random() * 6, t: 0, l: 9 }); } vui = Math.max(vui, .4); }
    else if (i === 'bung') { bung = 1; lua = 1; yeu = 1; ngac = .7; daN = 1; no(5); }
    else { vui = 1; for (const b of [-1, 1]) for (let k = 0; k < 42; k++) them({ k: 'giay', x: B.cx + b * B.rx * 1.05, y: B.fy - u * .5, vx: -b * (20 + Math.random() * W * .32), vy: -H * (.5 + Math.random() * .55), s: u * (.09 + Math.random() * .1), m: ['#ffd23f', '#ff5f8f', '#5ad1ff', '#8ef29a', '#c79bff', '#ffffff'][k % 6], q: Math.random() * 6, vq: 4 + Math.random() * 9, t: 0, l: 5 }); }
  }
  function veHat(g, dt) {
    for (let i = hat.length - 1; i >= 0; i--) {
      const o = hat[i]; o.t += dt; if (o.t > o.l || o.y > H + 20) { hat.splice(i, 1); continue; } const a = kep((o.l - o.t) * 1.4); g.globalAlpha = a;
      if (o.k === 'giay') { o.vy += H * .55 * dt; o.vx *= 1 - .9 * dt; o.vy = Math.min(o.vy, H * .13); o.x += o.vx * dt + Math.sin(o.t * 3 + o.q) * .7; o.y += o.vy * dt; o.q += o.vq * dt; g.save(); g.translate(o.x, o.y); g.rotate(o.q * .6); g.scale(1, Math.cos(o.q)); g.fillStyle = o.m; g.fillRect(-o.s, -o.s * .55, o.s * 2, o.s * 1.1); g.restore(); }
      else if (o.k === 'hoa') { const p = Math.min(1, o.t / o.bay); o.x = tron(o.x0, o.x1, p); o.y = tron(o.y0, o.y1, p) - Math.sin(p * Math.PI) * o.cao; const z = o.s * tron(1.7, 1, p), q = o.q + p * 7; g.save(); g.translate(o.x, o.y); if (p === 1) g.scale(1, .55); g.rotate(q); g.scale(z, z); g.strokeStyle = '#3f9a58'; g.lineWidth = .22; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 2.1); g.stroke(); g.fillStyle = o.m; for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(Math.cos(j * 1.257) * .55, Math.sin(j * 1.257) * .55, .5, .5, 0, 0, TAU); g.fill(); } g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(0, 0, .36, 0, TAU); g.fill(); g.restore(); }
      else { o.x += (o.vx + Math.sin(o.t * 2.4 + o.s) * 16) * dt; o.y += o.vy * dt; o.vy *= 1 - .25 * dt; const z = o.s * (1 + Math.sin(o.t * 5) * .08); g.save(); g.translate(o.x, o.y); g.scale(z, z); g.fillStyle = o.m; g.beginPath(); g.moveTo(0, .9); g.bezierCurveTo(-1.3, 0, -.9, -1, 0, -.4); g.bezierCurveTo(.9, -1, 1.3, 0, 0, .9); g.fill(); g.restore(); }
    } g.globalAlpha = 1;
  }
  function veLua(g, s) {
    if (lua < .02) return; g.globalCompositeOperation = 'lighter'; const u = B.u; for (const b of [-1.12, -.72, .72, 1.12]) { const x = B.cx + b * B.rx, y = B.fy + B.ry * .5, c = u * (5.2 + Math.sin(s.t * 23 + b * 9) * .8) * em(kep(lua * 1.4)); for (let i = 0; i < 12; i++) { const k = i / 12, r = u * (.95 - k * .62) * (1 + .2 * Math.sin(s.t * 31 + i * 2 + b)); g.globalAlpha = (1 - k) * .75; g.drawImage(cham(k < .3 ? '#fff2b8' : k < .62 ? '#ffb02e' : '#ff4a1c'), x - r + Math.sin(s.t * 17 + i) * u * .12 * k, y - c * k - r, r * 2, r * 2.4); } } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function veBui(g, s) { if (muc) return; if (!bui.length) { const r = ngau(3); for (let i = 0; i < 34; i++) bui.push([r(), r(), r()]); } g.globalCompositeOperation = 'lighter'; for (const [x, y, z] of bui) { const X = ((x + s.t * .006 * (z + .3)) % 1) * W, Y = ((y - s.t * .01 * (z + .4)) % 1 + 1) % 1 * B.fy, r = 1.2 + z * 2.4; g.globalAlpha = (.2 + .3 * Math.sin(s.t * (1 + z) + x * 20) ** 2) * (.4 + nang * .6); g.drawImage(cham('#ffffff'), X - r, Y - r, r * 2, r * 2); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }

  // ---- Tiếng đang bay ----
  // Vòng bay nằm trên mặt sàn quanh người hát. Phía trước mặt người nghe là phía sau lưng người hát.
  const cho = p => ({ x: B.cx + p.x * B.rx, y: B.fy + p.z * B.ry - (p.y || 0) * B.u * 2.4 - B.u * .16 });
  function veVong(g, bat, duong) { g.strokeStyle = `rgb(255 255 255 / ${bat ? .2 : .09})`; g.lineWidth = 1.5; g.setLineDash([2, 7]); g.lineCap = 'round'; g.beginPath(); if (duong) duong.forEach((p, i) => { const x = B.cx + p.x * B.rx, y = B.fy + p.z * B.ry; i ? g.lineTo(x, y) : g.moveTo(x, y); }); else g.ellipse(B.cx, B.fy, B.rx, B.ry, 0, 0, TAU); g.stroke(); g.setLineDash([]); }
  function veTieng(g, ds, sau) {
    for (const n of ds) { const v = n.vet; if (v?.length > 1) { g.globalCompositeOperation = 'lighter'; for (let i = Math.max(0, v.length - (muc ? 14 : 34)); i < v.length; i += muc ? 2 : 1) { const q = v[i]; if ((q.z < 0) !== sau) continue; const c = cho(q), k = (i - v.length + 34) / 34, r = B.u * (.14 + q.m * .5) * (.3 + k * .7); g.globalAlpha = kep(k * .42); g.drawImage(cham(n.mau), c.x - r * 1.6, c.y - r * 1.2, r * 3.2, r * 2.4); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } }
    for (const n of ds) {
      if ((n.p.z < 0) !== sau) continue; const c = cho(n.p), xa = 1 + n.p.z * .22, r = B.u * .34 * xa * (1 + n.m * .5); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55; g.drawImage(cham(n.mau), c.x - r * 4, B.fy + n.p.z * B.ry - r * 1.1, r * 8, r * 2.2); g.globalAlpha = .9; g.drawImage(cham(n.mau), c.x - r * 3.2, c.y - r * 3.2, r * 6.4, r * 6.4); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      const d = g.createRadialGradient(c.x - r * .3, c.y - r * .35, r * .05, c.x, c.y, r); d.addColorStop(0, '#fff'); d.addColorStop(.45, pha(n.mau, '#ffffff', .35)); d.addColorStop(1, n.mau); g.fillStyle = d; g.beginPath(); g.arc(c.x, c.y, r, 0, TAU); g.fill(); if (n.ten) { g.font = '600 14px Signika, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgb(10 0 16 / .7)'; g.strokeText(n.ten, c.x, c.y - r - 11); g.fillStyle = '#fff'; g.fillText(n.ten, c.x, c.y - r - 11); }
    }
  }

  // s: t giây chạy liền mạch, dt, trai, phai độ lớn hai tai, pho phổ tiếng (có thì tốt), hat 0..1 đang cất tiếng, nhip phách hiện tại, tieng các tiếng đang bay, yen: máy xin ít chuyển động
  function ve(g, w, h, d, s) {
    if (w !== W || h !== H || d !== D || muc !== s.muc) { W = w; H = h; D = d; muc = s.muc; khoaNen = ''; } B = bo(); const k = `${mau}|${nen}|${kieu}`; if (k !== khoaNen) { khoaNen = k; veNen(); }
    const dt = Math.min(.1, s.dt), hs = k => 1 - Math.exp(-k * dt), to1 = Math.max(s.trai, s.phai), tram = s.pho ? (s.pho[1] + s.pho[2] + s.pho[3]) / 765 : kep(to1 * 1.6), manh = s.pho ? kep((s.pho[1] + s.pho[4] + s.pho[8] + s.pho[14]) / 900) : kep(to1 * 1.7);
    if (tram > tramTb * 1.16 + .03) dap = Math.max(dap, kep((tram - tramTb) * 3.6)); dap *= Math.exp(-dt * 5.2); tramTb += (tram - tramTb) * hs(5); nang += ((s.dong ? manh : 0) - nang) * hs(1.8); quet += dt * (.35 + nang * 1.1 + dap * .8);
    const so = buc ? buc.length : Math.max(1, ai.length); hatEm = 0; for (let i = 0; i < so; i++) { const p = CA[i], h = !s.dong ? 0 : (Array.isArray(s.hat) ? s.hat[i] : s.hat) || 0, T = s.t + p.le; p.nv = buc ? buc[i].nv : ai[i]; p.doi = so > 1; p.cup = !!buc && i === 0; p.hatEm += (h - p.hatEm) * hs(6); const m = kep(h * (.25 + .75 * Math.abs(Math.sin(T * 9.3) * .6 + Math.sin(T * 15.1) * .4)) * (.45 + manh * .8)); p.mieng += (m - p.mieng) * hs(18); hatEm = Math.max(hatEm, p.hatEm); }
    for (const f of [() => { lua *= Math.exp(-dt * .9); }, () => { vui *= Math.exp(-dt * .35); }, () => { ngac *= Math.exp(-dt * 1.6); }, () => { yeu *= Math.exp(-dt * .4); }, () => { bung *= Math.exp(-dt * .45); }]) f(); if (lua < .02) lua = 0;
    for (let i = 0; i < so; i++) { const p = CA[i]; if (p.cup) { p.tay.tu = p.tay.den = [-1.3, -7.7]; } else if (!s.yen) doiTay(p, s.t + p.le, buc ? .5 : s.dong ? .15 + nang * .8 * (.4 + p.hatEm * .6) + vui * .2 : 0); } const S = { ...s, pha: s.yen ? 0 : s.nhip };
    g.drawImage(lopNen, 0, 0, W, H); const khac = !!SAN_MAU[kieu]; if (kieu === 'vandong') veDong(g, S); if (khac) { veDong(g, S); veTua(g); } else veLed(g, S); veDen(g, S); if (!khac) g.drawImage(lopTruoc, 0, 0, W, H * .1); if (buc) veBuc(g);
    if (s.tieng?.length) { veVong(g, s.bat, s.duong); if (s.bat) veTieng(g, s.tieng, true); }
    for (const { i, x, y, z } of cho2(so)) { const u = B.u * z, a = anhNguoi(S, CA[i]), nw = u * 6.6, nh = u * 9.3; if (!buc) { g.save(); g.globalAlpha = .22; g.translate(x, y + u * .06); g.scale(1, -.34); g.drawImage(a, -u * 3.3, -u * 8.95, nw, nh); g.restore(); } g.fillStyle = 'rgb(0 0 0 / .4)'; g.beginPath(); g.ellipse(x, y + u * .04, u * 1.5, u * .2, 0, 0, TAU); g.fill(); g.drawImage(a, x - u * 3.3, y - u * 8.95, nw, nh); }
    if (s.tieng?.length && s.bat) veTieng(g, s.tieng, false); veLua(g, S); veBui(g, S); veHat(g, dt); if (kieu === 'acoustic' || kieu === 'phongtra') { if (!khan.length || s.ban === false) veBanTra(g, S); } else veKhan(g, S); if (s.ban !== false) veBan(g, S);
    if (ngac > .04 && !s.yen) { g.fillStyle = `rgb(255 255 255 / ${(ngac * .3).toFixed(3)})`; g.fillRect(0, 0, W, H); }
    return B;
  }
  return { ve, no, dat(o) { if (o.mau) mau = o.mau; if (o.nen) nen = o.nen; if ('anh' in o) { if (o.anh !== anh && kieu === 'acoustic') khoaNen = ''; anh = o.anh; } if (o.chu) chu = o.chu; if (o.nguoi) dang = o.nguoi; if (o.ca) ai = o.ca.length ? o.ca : [null]; if ('buc' in o) buc = o.buc; if (o.kieu && o.kieu !== kieu) { kieu = o.kieu; khoaNen = ''; } if (o.khan) khan = o.khan.map((k, i) => ({ ...khan[i], ...k })); }, get B() { return B; }, cho };
}

/*
  Nối sân khấu với bài đang phát: tiếng to nhỏ, phổ tiếng, nhịp, câu hát, ảnh bài, màu giao diện và bạn bè trong phòng nghe chung.
  Khung hình chính và màn karaoke mỗi bên có một sân khấu riêng, dùng chung phần đo này.
*/
function cheSan(qt) {
  const { cd, mucNhe, itChuyenDong } = qt, SK = [taoSanKhau(), taoSanKhau(), taoSanKhau()], pho = new Uint8Array(24); let an = null, tho = null, bac = 0, luc = 0, truoc = 0, T1 = 0, P1 = 0, nhipTu = 0, ds = null, giong = 0, xemTu = 0, duongK = '', duong = null;
  // Gộp phổ thành 24 dải theo quãng tám, dải đầu là tiếng trầm
  const BIEN = Array.from({ length: 25 }, (_, i) => Math.round(40 * 2 ** (i * .345) / 46.875));
  function docPho() {
    if (!qt.ctx || mucNhe() === 2) return null; if (!an) { an = new AnalyserNode(qt.ctx, { fftSize: 1024, smoothingTimeConstant: .68, minDecibels: -78, maxDecibels: -18 }); tho = new Uint8Array(512); qt.nghe(an); }
    an.getByteFrequencyData(tho); let co = 0; for (let i = 0; i < 24; i++) { let m = 0; for (let k = BIEN[i]; k <= Math.max(BIEN[i], BIEN[i + 1] - 1); k++) if (tho[k] > m) m = tho[k]; pho[i] = m; co |= m; } return co ? pho : null;
  }
  const chay = () => { const x = qt.xaDang, w = qt.webTin; return x ? !!x.chay && !x.dangMo : qt.tab ? !w || !!w.chay : !qt.au.paused; };
  // Có lời thì người hát mở miệng đúng lúc có câu. Không có lời thì nghe phần giọng nằm giữa bản thu.
  function dangHat(t, g, c) {
    const C = qt.chung?.(), p = C?.giongSan?.(); if (p !== undefined && p !== null) { const q = C.giongSan(1); return q === null ? p : [p, q]; } if (!c) return 0;
    const l = qt.loi().ban(); if (l.dong.length) { if (ds !== l.dong) { ds = l.dong; } let a = 0, b = ds.length; while (a < b) { const m = (a + b) >> 1; ds[m].t <= t ? a = m + 1 : b = m; } const d = ds[a - 1]; if (!d?.chu) return 0; const w = d.tu?.length > 1 ? d.tu.at(-1)[0] + .9 : d.t + Math.max(1.8, d.chu.length * .11); return t < Math.min(w, ds[a]?.t ?? 1e9) ? 1 : 0; }
    giong += ((g > .02 ? Math.min(1, g * 7) : 0) - giong) * .12; return g > 0 ? giong : Math.sin(luc * .42) > -.45 ? .8 : 0;
  }
  function tin(dt, trai, phai) {
    luc += dt; const c = chay(), m = qt.may ? qt.may.muc() : [0, 0, 0, 0], t = qt.lucBai(); if (trai === undefined) { trai = T1 += (m[0] - T1) * .3; phai = P1 += (m[1] - P1) * .3; }
    const p = c ? docPho() : null, b = qt.dang, bpm = !qt.tab && !qt.xaDang && b?.do?.nhip ? b.do.nhip > 138 ? b.do.nhip / 2 : b.do.nhip : 0; nhipTu += c ? dt * 1.5 : 0;
    // Nghe thẳng bằng khung phát của YouTube, Spotify thì trang không nghe được tiếng, nên cho đèn chạy theo một nhịp đều
    if (c && !p && trai + phai < .01) { const k = Math.exp(-(nhipTu % 1) * 4); trai = phai = .2 + .22 * k; }
    return { t: luc, dt, trai, phai, pho: p, hat: dangHat(t, m[2] || 0, c), nhip: bpm ? (t - b.do.dau) * bpm / 60 : nhipTu, dong: c, muc: itChuyenDong.matches ? 2 : mucNhe(), yen: itChuyenDong.matches };
  }
  const bam = s => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
  function chuan(o, chu) {
    const g = bangSan(), k = kieuNay(), M = SAN_MAU[k], C = qt.chung?.(), b = qt.dang, x = qt.xaDang || qt.webTin, ten = x?.ten || b?.ten || '', ca = x ? x.caSi || '' : b?.caSi || '', H = qt.chung?.()?.nguoiHat?.();
    o.dat({ kieu: k, ca: C?.caSiSan?.() || [], mau: M ? M.mau : g.mau, nen: M ? M.nen : g.nen, anh: qt.anh().anh, chu: chu || (H ? { tren: H, duoi: ten } : { tren: ten, duoi: ca }), nguoi: cd.nguoiHat === 'tu' ? bam(H || ca || ten) % 2 ? 'nam' : 'nu' : cd.nguoiHat, khan: qt.chung?.()?.khanSan?.() || [] });
  }
  const bangSan = () => { const g = MAU_SAN[cd.giao] ? cd.giao : 'man'; return cd.giao === 'bia' && Mau.san || { mau: MAU_SAN[g], nen: NEN_SAN[g] }; };       // đèn sân khấu theo giao diện, hoặc theo ảnh bìa
  const kieuNay = () => qt.chung?.()?.vui?.()?.kieuSan() || cd.sanKhau;
  let hopTruoc = 0;
  function veHop(cv, o, s) {
    const r = cv.getBoundingClientRect(), m = itChuyenDong.matches ? 2 : mucNhe(), d = Math.min([2, 1.25, 1][m], devicePixelRatio || 1), w = Math.round(cv.clientWidth), h = Math.round(cv.clientHeight), n = performance.now(); if (w < 40 || h < 40 || n - hopTruoc < (m ? 40 : 15)) return; const dt = Math.min(.1, (n - hopTruoc) / 1000); hopTruoc = n; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    const k = kieuNay(), M = SAN_MAU[k], g = cv.getContext('2d'), t = bangSan(); g.setTransform(d, 0, 0, d, 0, 0); SK[2].dat({ kieu: k, mau: M ? M.mau : t.mau, nen: M ? M.nen : t.nen, anh: null, ca: [], ...o }); SK[2].ve(g, w, h, d, { t: n / 1000, dt, nhip: n / 1000 * 1.6, pho: null, muc: m, yen: itChuyenDong.matches, tieng: null, ...s });
  }
  // Đổi qua lại giữa sân khấu và cái đầu đeo tai nghe
  const nut = qt.$('doiCanh'); function veNut() { const s = cd.canh === 'san', c = s ? T('Xem tiếng bay quanh đầu') : T('Xem sân khấu'); nut.title = c; nut.setAttribute('aria-label', c); nut.querySelector('use').setAttribute('href', s ? '#i-dau' : '#i-san'); }
  function doi(k) { cd.canh = k; qt.luu(); veNut(); qt.datMuc(); } nut.onclick = () => doi(cd.canh === 'san' ? 'dau' : 'san'); veNut();
  return {
    doi,
    // Khung hình chính. Trả về chỗ của tiếng đang bay trên hình, để vùng kéo bằng tay nằm đúng đó.
    ve(g, o) {
      chuan(SK[0]); if (o.kieu !== duongK) { duongK = o.kieu; duong = o.duong(); } SK[0].ve(g, o.W, o.H, o.d, { ...tin(o.dt, o.trai, o.phai), tieng: o.tieng, bat: o.bat, duong }); return SK[0].cho(o.tieng[0].p);
    },
    nguoc(x, y) { const { cx, fy, rx, ry, u } = SK[0].B; return [(x - cx) / rx, (y + u * .16 - fy) / ry]; },
    // Màn karaoke
    veTo(cv, chu) { const r = cv.getBoundingClientRect(), m = mucNhe(), d = Math.min([1.5, 1, .8][m], devicePixelRatio || 1), w = Math.round(r.width), h = Math.round(r.height); if (w < 40 || h < 40) return; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const g = cv.getContext('2d'), n = performance.now(), dt = Math.min(.1, (n - truoc) / 1000); truoc = n; g.setTransform(d, 0, 0, d, 0, 0); chuan(SK[1], w < 620 ? { tren: '', duoi: '' } : chu); SK[1].ve(g, w, h, d, { ...tin(dt), tieng: null }); },
    no(i, ai) { SK[qt.kara?.dang ? 1 : 0].no(i, ai); qt.thuc(4500); },
    // Lễ trao cúp và hình thử trong hộp chọn nhân vật dùng chung sân khấu thứ ba, hai hộp này không bao giờ mở cùng lúc
    noCup() { SK[2].no(5); },
    veCup(cv, ds) { veHop(cv, { buc: ds, chu: { tren: '', duoi: '' }, khan: [] }, { trai: .3, phai: .3, hat: 0, dong: true }); },
    veThu(cv, nv) { veHop(cv, { buc: null, ca: [nv], chu: { tren: '', duoi: '' }, khan: [] }, { trai: .16, phai: .16, hat: .7, dong: true, ban: false }); },
    day: () => { const m = (SAN_MAU[kieuNay()]?.nen || bangSan().nen)[0]; return `rgb(${[1, 3, 5].map(i => Math.round(parseInt(m.slice(i, i + 2), 16) * .45)).join(' ')})`; },
  };
}
