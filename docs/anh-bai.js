'use strict';
/*
  Ảnh của bài đang nghe, nằm giữa vòng bay và đeo tai nghe, thay chỗ cái đầu. Bài không có ảnh thì cái đầu hiện lại.
  Ảnh nghiêng về phía tiếng đang bay tới, vệt sáng trên mặt ảnh cũng chạy theo, hai chụp tai và quầng sáng phập phồng theo tiếng thật ở từng bên.
  Màu của ảnh được pha loãng ra làm nền phía sau, luôn ghìm cho tối để chữ đọc được.
  Mọi thứ làm mờ đều tính một lần lúc đổi bài. Mỗi khung hình chỉ dời, xoay các lớp có sẵn nên máy yếu vẫn chạy được; chế độ nhẹ thì đứng yên.
*/
function cheAnhBai(qt) {
  const { $, mucNhe, itChuyenDong, hs } = qt, khung = $('anhBai'), nen = $('nenBai'), [hao, dia] = khung.children, mat = dia.querySelector('.mat-anh'), sang = mat.querySelector('.sang'), tai = dia.querySelectorAll('.chup'), san = khung.closest('.san');
  let url = '', co = false, hien = null, R = 0, anh = null, ti = 1, x = 0, z = 0, dap = 0, ranh = false;

  const tai1 = (u, cors) => new Promise((ok, hong) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => hong(new Error('anh')); i.src = u; });
  const to = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // Vẽ ảnh phủ kín một khung w x h
  const phu = (g, i, w, h, them = 1) => { const k = Math.max(w / i.width, h / i.height) * them, a = i.width * k, b = i.height * k; g.drawImage(i, (w - a) / 2, (h - b) / 2, a, b); };

  // Thu ảnh còn vài điểm rồi phóng lên thì thành các mảng màu loang, máy nào cũng làm được, không cần bộ lọc mờ
  function loang(i, w, h, a, b, soat) {
    const nho = to(a * 4, b * 4), g0 = nho.getContext('2d', { willReadFrequently: true }); g0.imageSmoothingQuality = 'high'; phu(g0, i, nho.width, nho.height);
    const ti1 = to(a, b), g1 = ti1.getContext('2d', { willReadFrequently: true }); g1.imageSmoothingQuality = 'high'; g1.drawImage(nho, 0, 0, a, b);
    const d = g1.getImageData(0, 0, a, b); soat(d.data); g1.putImageData(d, 0, 0);
    const ra = to(w, h), g = ra.getContext('2d'); g.imageSmoothingQuality = 'high'; if ('filter' in g) g.filter = `blur(${Math.round(w / a / 2)}px)`; g.drawImage(ti1, -w * .08, -h * .08, w * 1.16, h * 1.16); if ('filter' in g) g.filter = 'none'; return [ra, g];
  }
  const tuyen = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  // Đậm màu thêm, rồi hạ xuống tới độ sáng tối đa y
  const damMau = (dam, y) => d => { for (let i = 0; i < d.length; i += 4) {
    const tb = (d[i] + d[i + 1] + d[i + 2]) / 3; for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, tb + (d[i + k] - tb) * dam));
    let s = .2126 * tuyen(d[i]) + .7152 * tuyen(d[i + 1]) + .0722 * tuyen(d[i + 2]); if (s > y) { const k = (y / s) ** (1 / 2.2); for (let j = 0; j < 3; j++) d[i + j] *= k; }
  } };
  const tanRa = (g, w, h, moc) => { g.globalCompositeOperation = 'destination-in'; g.setTransform(w / 2, 0, 0, h / 2, w / 2, h / 2); const m = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [v, a] of moc) m.addColorStop(v, `rgb(0 0 0 / ${a})`); g.fillStyle = m; g.fillRect(-1, -1, 2, 2); };

  function pha(i) {
    try {
      const [a, ga] = loang(i, 480, 300, 8, 5, damMau(1.7, .05)); tanRa(ga, 480, 300, [[0, 1], [.5, .92], [.78, .45], [1, 0]]);
      const [b, gb] = loang(i, 220, 220, 6, 6, damMau(1.5, .34)); tanRa(gb, 220, 220, [[0, 1], [.58, 1], [.7, .55], [.84, .18], [1, 0]]);
      doiLop(nen, a); doiLop(hao, b);
    } catch { nen.replaceChildren(); hao.replaceChildren(); }                                // ảnh từ nơi không cho đọc điểm màu: vẫn hiện ảnh, chỉ thiếu phần nền
  }
  function doiLop(o, moi) { for (const c of o.children) { c.classList.remove('ro'); setTimeout(() => c.remove(), 900); } o.append(moi); moi.offsetWidth; moi.classList.add('ro'); }

  async function dat(u, lai = 0) {
    if (u === url && !lai) return; url = u; if (!u) { co = false; ve0(); qt.giao?.theoAnh(null); return; }
    let i; try { i = await tai1(u, true).catch(() => tai1(u, false)); } catch { i = null; }
    if (url !== u) return; if (!i && lai < 3) setTimeout(() => url === u && dat(u, lai + 1), 3000 * (lai + 1));   // mạng chập chờn thì thử lại
    if (!i || i.width < 60 || /ytimg/.test(u) && i.width <= 120) { co = false; qt.giao?.theoAnh(null); return ve0(); }
    const cu = anh; anh = i; i.alt = ''; i.className = 'anh'; ti = Math.min(2.4, i.width / i.height); datCo(i); mat.insertBefore(i, sang);
    if (cu && co) { i.classList.add('vao'); setTimeout(() => cu.remove(), 750); } else cu?.remove();
    const moi = !co; co = true; pha(i); ve0(); qt.giao?.theoAnh(i); if (moi) { khung.classList.remove('hien-ra'); khung.offsetWidth; khung.classList.add('hien-ra'); }
    // Ảnh nhỏ hiện trước cho nhanh, có bản nét thì thay vào
    const id = /ytimg\.com\/vi\/([\w-]{11})\//.exec(u)?.[1]; if (!id || mucNhe() === 2) return;
    const net = await tai1(`https://i.ytimg.com/vi/${id}/hq720.jpg`, true).catch(() => null); if (net && net.width > 600 && url === u && anh === i) { net.alt = ''; net.className = 'anh'; datCo(net); net.style.transform = i.style.transform; i.after(net); anh = net; setTimeout(() => i.remove(), 300); }
  }
  const datCo = i => { i.style.width = `${ti >= 1 ? ti * 108 : 108}%`; i.style.height = `${ti >= 1 ? 108 : 108 / ti}%`; };
  function ve0() { hien = null; qt.thuc(); }

  // Gọi mỗi lần vẽ sân khấu. Trả về bán kính của ảnh, 0 là đang không có ảnh.
  function ve({ cho, trenSan, cx, cy, P, nho, p, trai, phai, luc, bat }) {
    const h = co && cho && (trenSan ? 2 : 1); if (h !== hien) { hien = h; khung.hidden = h !== 1; nen.hidden = !h; san.classList.toggle('co-anh', h); ranh = false; } if (!h || trenSan) return 0;      // trên sân khấu thì ảnh nằm ở màn LED (san-khau.js), ở đây chỉ còn phần màu loang
    const r = Math.round(P * (nho ? .76 : .6)); if (r !== R || khung.dataset.o !== `${cx} ${cy}`) { R = r; khung.dataset.o = `${cx} ${cy}`; khung.style.setProperty('--r', `${r}px`); khung.style.left = `${cx}px`; khung.style.top = `${cy}px`; }
    const muc = mucNhe(); if (muc === 2 || itChuyenDong.matches) { if (!ranh) { ranh = true; for (const o of [dia, sang, hao, nen, ...tai]) o.style.transform = ''; hao.style.opacity = ''; } anh.style.transform = 'translate(-50%, -50%)'; return r; }
    ranh = false; const m = Math.max(trai, phai); x += ((bat ? p.x : 0) - x) * hs(.14); z += ((bat ? p.z : 0) - z) * hs(.14); dap += (m - dap) * hs(m > dap ? .45 : .1); const d = Math.min(.6, dap);
    dia.style.transform = `rotateX(${(-z * 13).toFixed(2)}deg) rotateY(${(x * 15).toFixed(2)}deg) scale(${(1 + d * .07).toFixed(4)})`;
    // Ảnh ngang thì trôi chậm qua lại, để thấy được cả hai đầu tấm ảnh
    const du = ti > 1 ? (ti - 1) / ti * 50 : 0; anh.style.transform = `translate(calc(-50% + ${(Math.sin(luc * .19) * du * .92 - x * 1.6).toFixed(2)}%), calc(-50% + ${(-z * 1.6).toFixed(2)}%))`;
    sang.style.transform = `translate(${(x * 46).toFixed(1)}%, ${(z * 46).toFixed(1)}%)`;
    tai[0].style.transform = `translateZ(${Math.round(r * .1)}px) scale(${(1 + Math.min(.3, trai * .5)).toFixed(3)}, ${(1 + Math.min(.4, trai * .7)).toFixed(3)})`; tai[1].style.transform = `translateZ(${Math.round(r * .1)}px) scale(${(1 + Math.min(.3, phai * .5)).toFixed(3)}, ${(1 + Math.min(.4, phai * .7)).toFixed(3)})`;
    if (muc) return r;
    hao.style.transform = `translate(${(x * 5).toFixed(1)}%, ${(z * 5).toFixed(1)}%) scale(${(1 + d * .5).toFixed(3)})`; hao.style.opacity = Math.min(1, .55 + d * 1.1).toFixed(3);
    nen.style.transform = `translate(${(x * 2.2).toFixed(2)}%, ${(z * 2.2).toFixed(2)}%) scale(${(1.04 + d * .08).toFixed(3)})`; return r;
  }
  return { dat, ve, get anh() { return co ? anh : null; } };
}
