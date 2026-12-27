'use strict';
/*
  Dạng sóng trên thanh thời gian: nhìn là biết đoạn nào êm, đoạn nào cao trào.
  Bài có file thì đo cả bài một lần (do-nhac.js). YouTube và bài rất dài không đọc trước được, nên nghe tới đâu ghi độ to tới đó, lần sau mở lại vẫn còn.
  Mỗi bài là một chuỗi 200 ký tự, mỗi ký tự là độ to của một khúc, '0' là chưa biết.
*/
function cheSongNhac(qt) {
  const { $, cd, gio } = qt, O = [$('tua'), $('mcTua')], SO = 200, KHO = 'quanhtai.song', GIU = 80;
  let kho = new Map(), khoa = '', bang = null, dai = 0, o = -1, tong = 0, dem = 0, doi = false, luuLuc = 0, tu = -1;
  try { kho = new Map(JSON.parse(localStorage.getItem(KHO) || '[]').filter(x => typeof x?.[0] === 'string' && x[1]?.length === SO)); } catch { /* bỏ qua */ }
  const doc = s => Array.from(s, c => Math.max(0, Math.min(74, c.charCodeAt(0) - 48))), ghi = a => String.fromCharCode(...a.map(v => v + 48));
  function cat() {                                          // cất phần vừa nghe được
    if (!doi || !khoa || !bang) return; doi = false; luuLuc = performance.now(); kho.delete(khoa); kho.set(khoa, ghi(bang));
    while (kho.size > GIU) kho.delete(kho.keys().next().value); try { localStorage.setItem(KHO, JSON.stringify([...kho])); } catch { /* hết chỗ */ }
  }
  // Bài đang nghe là bài nào, và lấy sóng ở đâu
  function bai() {
    const x = qt.xaDang || (qt.tab ? qt.webTin : null); if (x) return x.ten && !x.thang && !x.dangMo ? { k: x.id || `${x.ten}|${x.caSi || ''}` } : null;
    const b = qt.dang; return !b || qt.tab ? null : { k: b.yt || b.id, s: b.do?.song };
  }
  function ve() {
    const b = cd.song && dai > 5 ? bai() : null, co = !!b && bang;
    for (const i of O) {
      const w = i.clientWidth; i.classList.toggle('co-song', !!co); if (!co || w < 40) continue;
      // Lấy độ to nhỏ của chính bài này làm thước, nên bài thu to hay thu nhỏ đều thấy rõ chỗ lên chỗ xuống
      const biet = bang.filter(v => v).sort((a, b) => a - b), q = p => biet[Math.floor((biet.length - 1) * p)] || 0, thap = q(.08) - 7, dinh = Math.max(q(.98), thap + 15), n = Math.floor(w / 4), buoc = w / n; let d = '';
      for (let j = 0; j < n; j++) {
        let s = 0, c = 0; for (let k = Math.floor(j * SO / n), z = Math.max(k + 1, Math.ceil((j + 1) * SO / n)); k < z && k < SO; k++) if (bang[k]) { s += bang[k]; c++; }
        const cao = c ? 2 + 19 * Math.max(0, Math.min(1, (s / c - thap) / (dinh - thap))) ** 2 : .6; d += `M${(j * buoc + buoc / 2).toFixed(1)} ${(13 - cao / 2).toFixed(1)}v${cao.toFixed(1)}`;
      }
      i.style.setProperty('--song', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} 26' preserveAspectRatio='none'><path d='${d}' stroke='#000' stroke-width='2.4' stroke-linecap='round'/></svg>`)}")`);
    }
  }
  // Gọi mỗi lần thanh thời gian nhích
  function theo(luc, d, chay) {
    const b = d > 5 ? bai() : null, k = b?.k || '';
    if (k !== khoa || b?.s && b.s !== tu || Math.abs(d - dai) > 2) {
      if (k !== khoa) cat(); const cu = k !== khoa; khoa = k; dai = d; tu = b?.s || -1; o = -1; const s = b?.s?.length === SO ? b.s : kho.get(k); if (cu || s) bang = k ? (s ? doc(s) : new Array(SO).fill(0)) : null; ve();
    }
    if (!bang || tu !== -1 || !chay || !cd.song) return;
    const i = Math.min(SO - 1, Math.floor(luc / d * SO)), m = qt.may?.muc(), v = m ? Math.max(m[0], m[1]) : 0;
    if (i !== o) { if (dem && i > o && (i - o <= 2 || (i - o) * d / SO <= 3)) {      // bài ngắn thì mỗi lần đồng hồ nhích đã qua mấy khúc
      bang.fill(Math.max(1, Math.round(tong / dem * 74)), o, i); doi = true; ve(); if (performance.now() - luuLuc > 20000) cat(); } o = i; tong = dem = 0; }
    if (v > 0) { tong += v; dem++; }
  }
  addEventListener('pagehide', cat); const ro = new ResizeObserver(ve); O.forEach(i => ro.observe(i));

  // Rê chuột lên thanh thì hiện giờ ở chỗ đó, khỏi bấm mò
  const bong = $('tuaGio');
  $('tua').addEventListener('pointermove', e => { const i = $('tua'); if (e.pointerType !== 'mouse' || i.disabled || +i.max < 2) return; const r = i.getBoundingClientRect(), c = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); bong.hidden = false; bong.textContent = gio(c * i.max); bong.style.left = `${i.offsetLeft + c * r.width}px`; });
  $('tua').addEventListener('pointerleave', () => { bong.hidden = true; });
  return { ve, theo, xoa() { kho.clear(); doi = false; khoa = ''; try { localStorage.removeItem(KHO); } catch { /* bỏ qua */ } } };
}
