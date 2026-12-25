'use strict';
/*
  Mã vuông (QR) để điện thoại quét là có sẵn mã nối máy tính. Chỉ làm một cỡ: bản 4, mức sửa lỗi M, chứa tối đa 62 ký tự, vừa đủ cho link trang web kèm mã.
*/
function maVuong(chu) {
  const N = 33, DL = 32, SUA = 18, d = [...new TextEncoder().encode(chu)]; if (d.length > 62) return null;
  // ---- Dữ liệu: kiểu byte, độ dài, nội dung, đệm cho đủ 64 byte rồi chia hai khối ----
  const bit = [0, 1, 0, 0], them = (v, n) => { for (let i = n - 1; i >= 0; i--) bit.push(v >> i & 1); }; them(d.length, 8); for (const b of d) them(b, 8); them(0, 4); while (bit.length % 8) bit.push(0);
  const by = []; for (let i = 0; i < bit.length; i += 8) by.push(parseInt(bit.slice(i, i + 8).join(''), 2)); by.length = Math.min(by.length, 64); for (let p = 0xEC; by.length < 64; p ^= 0xEC ^ 0x11) by.push(p);
  // ---- Phần sửa lỗi Reed-Solomon ----
  const mu = [], lg = []; for (let i = 0, x = 1; i < 255; i++) { mu[i] = x; lg[x] = i; x <<= 1; if (x > 255) x ^= 0x11D; } const nhan = (a, b) => a && b ? mu[(lg[a] + lg[b]) % 255] : 0;
  let g = [1]; for (let i = 0; i < SUA; i++) { const m = Array(g.length + 1).fill(0); g.forEach((v, j) => { m[j] ^= v; m[j + 1] ^= nhan(v, mu[i]); }); g = m; }
  const khoi = [by.slice(0, DL), by.slice(DL)], sua = khoi.map(k => { const r = [...k, ...Array(SUA).fill(0)]; for (let i = 0; i < DL; i++) { const h = r[i]; if (h) g.forEach((v, j) => { r[i + j] ^= nhan(v, h); }); } return r.slice(DL); });
  const xep = []; for (let i = 0; i < DL; i++) for (const k of khoi) xep.push(k[i]); for (let i = 0; i < SUA; i++) for (const k of sua) xep.push(k[i]);
  // ---- Các hình cố định ----
  const o = Array.from({ length: N }, () => Array(N).fill(0)), giu = Array.from({ length: N }, () => Array(N).fill(false)), dat = (x, y, v) => { if (x >= 0 && y >= 0 && x < N && y < N) { o[y][x] = +!!v; giu[y][x] = true; } };
  for (let i = 0; i < N; i++) { dat(6, i, i % 2 === 0); dat(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const k = Math.max(Math.abs(x), Math.abs(y)); dat(cx + x, cy + y, k !== 2 && k !== 4); }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) dat(26 + x, 26 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  const dinhDang = m => {
    let r = m; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; const f = (m << 10 | r) ^ 0x5412, b = i => f >> i & 1;
    for (let i = 0; i < 6; i++) dat(8, i, b(i)); dat(8, 7, b(6)); dat(8, 8, b(7)); dat(7, 8, b(8)); for (let i = 9; i < 15; i++) dat(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) dat(N - 1 - i, 8, b(i)); for (let i = 8; i < 15; i++) dat(8, N - 15 + i, b(i)); dat(8, N - 8, 1);
  };
  dinhDang(0); let i = 0;
  for (let p = N - 1; p >= 1; p -= 2) { if (p === 6) p = 5; for (let v = 0; v < N; v++) for (let j = 0; j < 2; j++) { const x = p - j, y = (p + 1 & 2) === 0 ? N - 1 - v : v; if (!giu[y][x] && i < 800) { o[y][x] = xep[i >> 3] >> 7 - (i & 7) & 1; i++; } } }
  // ---- Chọn kiểu che ít mảng cùng màu nhất cho dễ quét ----
  const CHE = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const lat = m => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!giu[y][x] && CHE[m](x, y) === 0) o[y][x] ^= 1; };
  const diem = () => { let t = 0; for (let k = 0; k < 2; k++) for (let a = 0; a < N; a++) for (let b = 0, dai = 0, cu = -1; b < N; b++) { const v = k ? o[b][a] : o[a][b]; dai = v === cu ? dai + 1 : 1; cu = v; t += dai === 5 ? 3 : dai > 5 ? 1 : 0; } for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) if (o[y][x] === o[y - 1][x] && o[y][x] === o[y][x - 1] && o[y][x] === o[y - 1][x - 1]) t += 3; return t; };
  let hay = 0, it = Infinity; for (let m = 0; m < 8; m++) { lat(m); dinhDang(m); const t = diem(); if (t < it) { it = t; hay = m; } lat(m); } lat(hay); dinhDang(hay);
  return o;
}
// Vẽ thành hình, chừa viền trống bốn ô quanh mã cho máy ảnh nhận ra
function hinhMaVuong(chu) {
  const o = maVuong(chu); if (!o) return ''; const n = o.length + 8;
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" aria-hidden="true"><path d="${o.flatMap((h, y) => h.map((v, x) => v ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')}"/></svg>`;
}
