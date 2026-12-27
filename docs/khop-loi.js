'use strict';
/*
  Khớp lời với tiếng hát. YouTube tự nghe ra được từng chữ kèm giờ, nhưng hay sai chữ. Lời chép tay thì đúng chữ mà giờ lệch, có khi khác bản thu.
  Ở đây dò hai bên theo thứ tự hát: chữ lấy của lời chép tay, giờ lấy của bản nghe được. Câu nào video không hát thì bỏ, chỗ nào có nói mà lời không có thì chèn chữ nghe được vào.
*/
const chuTron = c => tronChu(c).split(' ').filter(Boolean);
// Hai chữ giống nhau tới đâu: y hệt 1, sai một chữ cái .6
function giongChu(a, b) {
  if (a === b) return 1; if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1) return 0;
  let i = 0; while (i < a.length && a[i] === b[i]) i++; let x = a.length - 1, y = b.length - 1; while (x >= i && y >= i && a[x] === b[y]) x--, y--;
  return x - i < 1 && y - i < 1 ? .6 : 0;
}

// dong: [{ t, chu }] (t null là lời không ghi giờ), tu: [[giờ, chữ]]. giuGio: câu đã đúng giờ sẵn (phụ đề của video), chỉ cần giờ từng chữ.
function khopTu(dong, tu, { giuGio = false } = {}) {
  dong = dong.filter(d => d.chu); const L = [], A = [];
  dong.forEach((d, i) => { d = dong[i] = { ...d, cac: d.chu.split(' ') }; d.cac.forEach((c, k) => { for (const s of chuTron(c)) L.push({ s, i, k }); }); });
  tu.forEach(([t, c], k) => { for (const s of chuTron(c)) A.push({ s, t, k }); });
  const N = L.length, M = A.length; if (!N || M < 8 || N > 2500 || M > 6000 || N * M > 9e6) return null;
  const so = new Map(), ma = s => so.get(s) ?? (so.set(s, so.size), so.size - 1), la = L.map(x => ma(x.s)), aa = A.map(x => ma(x.s)), ten = [...so.keys()], nho = new Map();
  const giong = (i, j) => { if (i < 0 || j < 0 || i >= N || j >= M) return 0; const a = la[i], b = aa[j]; if (a === b) return 1; const k = a * 10000 + b; let v = nho.get(k); if (v === undefined) nho.set(k, v = giongChu(ten[a], ten[b])); return v; };
  // Tìm cách ghép giữ đúng thứ tự mà được nhiều chữ nhất, chữ đứng cạnh nhau cùng khớp thì đáng tin hơn
  let tren = new Float32Array(M + 1), nay = new Float32Array(M + 1); const di = new Uint8Array(N * M);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const g = giong(i, j); let v = tren[j + 1], h = 1; if (nay[j] > v) { v = nay[j]; h = 2; }
      if (g) { const c = tren[j] + g + .6 * (giong(i - 1, j - 1) + giong(i + 1, j + 1)) + (g === 1 ? .2 * (giong(i - 2, j - 2) + giong(i + 2, j + 2)) : 0); if (c > v) { v = c; h = 3; } }
      nay[j + 1] = v; di[i * M + j] = h;
    }
    [tren, nay] = [nay, tren]; nay[0] = 0;
  }
  const neo = dong.map(() => []); for (let i = N - 1, j = M - 1; i >= 0 && j >= 0;) { const h = di[i * M + j]; if (h === 3) { neo[L[i].i].push({ k: L[i].k, t: A[j].t, j }); i--; j--; } else h === 1 ? i-- : j--; }
  const dai = dong.map(() => 0); for (const x of L) dai[x.i]++;
  let xong = 0; const chac = [];
  dong.forEach((d, i) => {
    // Chữ khớp nằm cách xa nhau quá thì chỉ giữ cụm lớn nhất
    const cum = []; for (const n of neo[i].reverse()) { const c = cum[cum.length - 1]; c && n.t - c[c.length - 1].t < 4 ? c.push(n) : cum.push([n]); }
    const c = cum.sort((a, b) => b.length - a.length)[0] || [], phan = c.length / (dai[i] || 1);
    if (!(dai[i] <= 2 ? phan === 1 : phan >= .5 || c.length >= 4 && phan >= .34) || giuGio && Math.abs(c[0].t - d.t) > 5) return;
    d.neo = c; xong++; chac.push(i);
  });
  const duoc = xong / dong.length; if (xong < 4 || duoc < (giuGio ? .1 : .25)) return null;

  // Giờ từng chữ của câu đã khớp: chữ nào không nghe ra thì chia đều giữa hai chữ bên cạnh
  const nhip = c => { const a = c[0], b = c[c.length - 1]; return b.k > a.k ? Math.min(.8, Math.max(.16, (b.t - a.t) / (b.k - a.k))) : .3; };
  function chiaGio(d) {
    const c = d.neo, g = new Array(d.cac.length).fill(null), n = nhip(c); for (const x of c) g[x.k] ??= x.t;
    let truoc = -1; for (let k = 0; k < g.length; k++) if (g[k] !== null) { if (truoc < 0) for (let m = k - 1; m >= 0; m--) g[m] = Math.max(0, g[k] - n * (k - m)); else for (let m = truoc + 1; m < k; m++) g[m] = g[truoc] + (g[k] - g[truoc]) * (m - truoc) / (k - truoc); truoc = k; }
    for (let m = truoc + 1; m < g.length; m++) g[m] = g[truoc] + n * (m - truoc); d.gio = g;
  }
  for (const i of chac) chiaGio(dong[i]);
  if (giuGio) {
    dong.forEach((d, i) => { if (!d.gio) return; const sau = dong[i + 1]?.t ?? Infinity, lui = Math.max(d.t, d.gio[0] - .6); d.gio = d.gio.map((t, k) => Math.min(sau - .05, Math.max(k ? d.t : Math.min(lui, d.gio[0]), t))); d.gio[0] = Math.max(d.t, d.gio[0]); });
    return { dong: dong.map(({ t, chu, cac, gio, kem }) => ({ t, chu, ...(kem && { kem }), tu: gio && gio.map((g, k) => [g, cac[k]]) })), duoc };
  }
  chac.forEach((i, n) => { const d = dong[i], truoc = n ? dong[chac[n - 1]] : null; if (truoc) { const h = truoc.gio[truoc.gio.length - 1] + .05; if (d.gio[0] < h) { const c0 = d.neo[0].t; d.gio = d.gio.map(t => t < c0 ? Math.min(c0, Math.max(t, h)) : t); } } d.moi = d.gio[0]; d.het = d.gio[d.gio.length - 1] + .5; });

  // Câu chưa khớp nằm giữa hai câu đã khớp: có chỗ thì đặt vào theo khoảng cách cũ, không có chỗ là bản này không hát câu đó
  const co = []; let cu = null;
  const dat = (ds, a, b) => {
    if (!ds.length) return; const tu0 = a ? a.het : 0, den = b ? b.moi : a.het + ds.length * 12, nghe = A.filter(x => x.t > tu0 - .2 && x.t < den - .1);
    if (ds[0].t !== null) {
      const la = a && a.moi - a.t, lb = b && b.moi - b.t, deu = a && b && Math.abs(la - lb) < 1.5;
      for (const d of ds) { const l = deu ? la + (lb - la) * (d.t - a.t) / Math.max(.1, b.t - a.t) : !a ? lb : !b ? la : d.t - a.t < b.t - d.t ? la : lb, t = d.t + l; if (t < tu0 - .5 || t > den - .4 || !nghe.some(x => x.t > t - 3 && x.t < t + 8)) continue; d.moi = Math.max(t, tu0); co.push(d); }
      return;
    }
    // Lời không ghi giờ: rải theo những chữ nghe được trong khoảng đó
    const tong = ds.reduce((n, d) => n + d.cac.length, 0); if (nghe.length < tong * .4) return; let n = 0;
    for (const d of ds) { const x = nghe[Math.min(nghe.length - 1, Math.floor(n * nghe.length / tong))]; n += d.cac.length; d.moi = x.t; co.push(d); }
  };
  let cho = []; for (const d of dong) if (d.gio) { dat(cho, cu, d); cho = []; co.push(d); cu = d; } else cho.push(d); dat(cho, cu, null);
  co.sort((a, b) => a.moi - b.moi); const ra = co.map(d => ({ t: d.moi, chu: d.chu, ...(d.kem && { kem: d.kem }), tu: d.gio && d.gio.map((g, k) => [g, d.cac[k]]), het: d.het }));

  // Chữ nghe được mà không câu lời nào phủ tới, như lời thoại đầu MV
  const phu = ra.map((d, i) => [d.t - .7, d.het ? Math.max(d.het + .8, Math.min(ra[i + 1]?.t ?? Infinity, d.het + 1.6)) : Math.min(ra[i + 1]?.t ?? Infinity, d.t + 6)]), thua = []; let p = 0;
  for (const [t, c] of tu) { while (p < phu.length && phu[p][1] < t) p++; if (p < phu.length && t >= phu[p][0]) { thua.push(null); continue; } thua.push([t, c]); }
  // Hát lại điệp khúc nhiều hơn lời chép: chỗ nào nghe giống một câu đã có thì dùng câu đó cho đúng chữ
  const mau = [...new Map(dong.map(d => [tronChu(d.chu), { d, c: chuTron(d.chu) }])).values()].filter(m => m.c.length >= 3), lai = (R, p) => {
    let hay = null; for (const m of mau) for (const k0 of [0, 1]) {
      if (giongChu(m.c[k0], R[p].s) < .6) continue; const n = [[k0, p]]; let j = p; for (let k = k0 + 1; k < m.c.length; k++) for (let q = j + 1; q < j + 4 && q < R.length; q++) if (R[q].t - R[j].t < 4 && giongChu(m.c[k], R[q].s)) { n.push([k, q]); j = q; break; }
      const phan = n.length / m.c.length; if (n.length >= 3 && phan >= .6 && (!hay || n.length * phan > hay.diem)) hay = { m, n, j, diem: n.length * phan };
    } return hay;
  };
  for (let a = 0; a < thua.length; a++) {
    if (!thua[a]) continue; let b = a; while (b < thua.length && thua[b]) b++; const R = []; for (let i = a; i < b; i++) for (const s of chuTron(thua[i][1])) R.push({ s, t: thua[i][0], i });
    for (let p = 0; p < R.length;) {
      const h = lai(R, p); if (!h) { p++; continue; } const viTri = []; h.m.d.cac.forEach((c, k) => { for (const s of chuTron(c)) viTri.push(k); });
      const d = { cac: h.m.d.cac, neo: h.n.map(([k, q]) => ({ k: viTri[k], t: R[q].t })) }; chiaGio(d); ra.push({ t: d.gio[0], chu: h.m.d.chu, ...(h.m.d.kem && { kem: h.m.d.kem }), tu: d.gio.map((g, k) => [g, d.cac[k]]), het: d.gio[d.gio.length - 1] + .5 });
      for (let i = R[p].i; i <= R[h.j].i; i++) thua[i] = null; p = h.j + 1;
    } a = b;
  }
  let nhom = []; const chot = () => { if (nhom.length >= 3) ra.push({ t: nhom[0][0], chu: nhom.map(x => x[1]).join(' '), tu: nhom, het: nhom[nhom.length - 1][0] + .5 }); nhom = []; };
  for (const x of thua) { if (!x) { chot(); continue; } const c = nhom[nhom.length - 1]; if (c && (x[0] - c[0] > 1.6 || nhom.length >= 9)) chot(); nhom.push(x); } chot();
  ra.sort((a, b) => a.t - b.t); ra.forEach((d, i) => { const s = ra[i + 1]?.t; if (s !== undefined && d.tu) d.tu = d.tu.map(([t, c]) => [Math.min(t, s), c]); if (s !== undefined && d.het > s) d.het = s; });
  return { dong: nghiGiua(ra), duoc: .3 * duoc + .7 * chac.reduce((n, i) => n + dong[i].neo.length, 0) / M };      // bản lời nào phủ được nhiều tiếng hát hơn thì đúng hơn
}
// Đoạn chỉ có nhạc thì để trống, không giữ câu cũ trên màn hình
const nghiGiua = ds => ds.flatMap((d, i) => { const h = d.het ?? (d.tu ? d.tu[d.tu.length - 1][0] + .5 : null), s = ds[i + 1]?.t ?? Infinity; return h !== null && s - h > 7 ? [d, { t: h + 2.5, chu: '' }] : [d]; });
