'use strict';
/*
  Kính lỏng (Liquid Glass): bảng, nút, thanh phát là những miếng kính nằm trên nền màu. Màu kính, viền sáng ghi trong giao-dien.css, phần "Kính lỏng".
  Ba bậc, theo Chế độ nhẹ, ghi ở html[data-kinh]:
    2  kính nổi làm mờ thứ phía sau, mép kính bẻ cong hình như thấu kính. Mép cong dùng bộ lọc SVG, chỉ trình duyệt nhân Chromium vẽ được, nơi khác tự lùi về bậc 1.
    1  kính nổi làm mờ phía sau.
    0  máy yếu, hoặc người dùng tắt độ trong của hệ thống: nền đặc, chỉ giữ viền sáng.
  Các bảng cố định không dùng bộ lọc mờ ở bậc nào: sau lưng chúng vốn đã là màu loang, làm mờ thêm chỉ tốn máy.
*/
function cheKinh(qt) {
  const goc = document.documentElement, dac = matchMedia('(prefers-reduced-transparency: reduce)'), chromium = /Chrom(e|ium)\/\d/.test(navigator.userAgent), tay = matchMedia('(pointer: coarse)').matches;
  let bac = -1; const cong = () => bac === 2;

  // Bản đồ khúc xạ cho miếng kính w x h, góc bo r: gần mép trong khoảng day thì kéo hình từ phía trong ra, càng sát mép kéo càng mạnh
  const khoBan = new Map();
  function banDo(w, h, r, day) {
    const khoa = `${w} ${h} ${r} ${day}`; if (khoBan.has(khoa)) return khoBan.get(khoa);
    const ti = Math.min(1, 420 / Math.max(w, h)), W = Math.max(8, Math.round(w * ti)), H = Math.max(8, Math.round(h * ti)), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), d = g.createImageData(W, H), a = d.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = (i + .5) / ti - w / 2, y = (j + .5) / ti - h / 2, qx = Math.abs(x) - w / 2 + r, qy = Math.abs(y) - h / 2 + r, goctron = qx > 0 && qy > 0, l = Math.hypot(qx, qy) || 1, sau = goctron ? r - l : Math.min(r - qx, r - qy);
      const nx = goctron ? qx / l * Math.sign(x) : qx > qy ? Math.sign(x) : 0, ny = goctron ? qy / l * Math.sign(y) : qx > qy ? 0 : Math.sign(y), m = Math.max(0, 1 - Math.max(0, sau) / day) ** 2, k = (j * W + i) * 4;
      a[k] = 128 - nx * m * 127; a[k + 1] = 128 - ny * m * 127; a[k + 2] = 128; a[k + 3] = 255;
    }
    g.putImageData(d, 0, 0); const u = c.toDataURL(); khoBan.set(khoa, u); if (khoBan.size > 24) khoBan.delete(khoBan.keys().next().value); return u;
  }
  const NS = 'http://www.w3.org/2000/svg', kho = document.createElementNS(NS, 'svg'); kho.setAttribute('aria-hidden', 'true'); kho.style.cssText = 'position:absolute;width:0;height:0'; document.body.append(kho);
  let so = 0;
  function loc(id, w, h, r, day, manh) {
    let f = document.getElementById(id); if (!f) { f = document.createElementNS(NS, 'filter'); f.id = id; kho.append(f); }
    f.setAttribute('filterUnits', 'userSpaceOnUse'); f.setAttribute('color-interpolation-filters', 'sRGB'); for (const [k, v] of [['x', 0], ['y', 0], ['width', w], ['height', h]]) f.setAttribute(k, v);
    f.innerHTML = `<feImage href="${banDo(w, h, r, day)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="b"/><feDisplacementMap in="SourceGraphic" in2="b" scale="${manh}" xChannelSelector="R" yChannelSelector="G"/>`;
  }
  // Gắn mép cong cho một miếng kính nổi. Cỡ đổi thì làm lại bản đồ.
  const daGan = new Map(), nhinCo = new ResizeObserver(ds => { for (const { target: e } of ds) ve(e); });
  function ve(e) {
    const m = daGan.get(e); if (!m) return; if (!e.isConnected) { nhinCo.unobserve(e); daGan.delete(e); document.getElementById(m.id)?.remove(); return; } if (!cong()) { e.style.backdropFilter = ''; m.khoa = ''; return; }
    const w = e.offsetWidth, h = e.offsetHeight; if (w < 8 || h < 8) return; const r = Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, w / 2, h / 2), khoa = `${w} ${h} ${r}`; if (khoa === m.khoa) return; m.khoa = khoa;
    loc(m.id, w, h, r, m.day, m.manh); e.style.backdropFilter = `blur(${m.mo}px) url(#${m.id}) saturate(1.5)`;
  }
  function gan(e, { day = 22, manh = 46, mo = 7 } = {}) { if (!e || daGan.has(e)) return; daGan.set(e, { id: `kinh${++so}`, day, manh, mo, khoa: '' }); nhinCo.observe(e); }   // vừa nhìn vào là nhinCo gọi ve() một lần, ngay trước khi hiện ra
  // Giọt kính đi theo viên đang trượt (truot.js), trong veo, không làm mờ
  function giot(e, w, h) { const id = `giot${w}x${h}`; if (!document.getElementById(id)) { for (const f of kho.querySelectorAll('[id^=giot]')) if (kho.querySelectorAll('[id^=giot]').length > 16) f.remove(); loc(id, w, h, h / 2, h * .42, h * .7); } e.style.backdropFilter = `url(#${id}) brightness(1.08)`; }

  function datBac() {
    const b = dac.matches ? 0 : [chromium && !tay ? 2 : 1, 1, 0][qt.mucNhe()]; if (b === bac) return; bac = b; goc.dataset.kinh = b; for (const e of daGan.keys()) ve(e);
  }
  dac.addEventListener?.('change', datBac); datBac();
  for (const id of ['veLai', 'bao', 'luuDang']) gan(document.getElementById(id), { day: 16, manh: 34, mo: 5 }); for (const d of document.querySelectorAll('dialog')) gan(d, { day: 26, manh: 60, mo: 12 });
  const menu = new MutationObserver(ds => { for (const d of ds) for (const n of d.addedNodes) if (n.className === 'menu') gan(n, { day: 14, manh: 30, mo: 9 }); }); for (const o of [document.body, ...document.querySelectorAll('dialog')]) menu.observe(o, { childList: true });
  return { datBac, cong, gan, giot };
}
