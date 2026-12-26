'use strict';
/*
  Lời bài hát: ba dòng chạy dưới hình cái đầu, bấm vào thì mở cả bài lời. Lời lấy từ trong file nhạc, từ file .lrc, hoặc người nghe dán vào.
*/
function cheLoi(qt) {
  const { $, cd, bao } = qt, o = $('loiBai'), het = $('hopLoi'), sua = $('hopSuaLoi');
  let dong = [], bai = null, co = false, nay = -2, moCua = null, dongHet = [], ke = -2;
  const dangCo = () => qt.dang?.yt || !qt.tab && !qt.xaDang ? qt.dang : null, khoLoi = b => b ? docLoi(b.loi) : [];   // bài YouTube trong danh sách cũng gắn lời được
  const viTri = (ds, t) => { let a = 0, b = ds.length; while (a < b) { const m = (a + b) >> 1; ds[m].t <= t ? a = m + 1 : b = m; } return a - 1; };

  function doiBai() {
    bai = dangCo(); dong = khoLoi(bai); co = !!dong.length && dong[0].t !== null; nay = -2;
    o.classList.toggle('an', !co || !cd.loi); $('coLoi').hidden = !dong.length || (co && cd.loi); khung();
  }
  function khung() {                                        // chạy theo từng khung hình, chỉ sửa trang khi sang câu mới
    if (dangCo() !== bai) return doiBai();
    if (co && cd.loi) { const i = viTri(dong, qt.lucBai() + .1); if (i !== nay) { nay = i; ['loiTruoc', 'loiNay', 'loiSau'].forEach((k, j) => { $(k).textContent = dong[i - 1 + j]?.chu || (j === 1 && i < 0 ? '...' : ''); }); } }
    if (het.open && moCua === qt.dang && dongHet[0]?.t !== null) { const i = viTri(dongHet, qt.lucBai() + .1); if (i !== ke) { $('loiHet').children[ke]?.classList.remove('nay'); ke = i; const li = $('loiHet').children[i]; li?.classList.add('nay'); li?.scrollIntoView({ block: 'center', behavior: qt.itChuyenDong.matches ? 'auto' : 'smooth' }); } }
  }
  function moHet(b = bai) {
    if (!b) return; moCua = b; dongHet = docLoi(b.loi); ke = -2; $('loiTen').textContent = b.ten;
    $('loiHet').replaceChildren(...dongHet.map(d => { const li = document.createElement('li'); if (d.t !== null && b === qt.dang && !qt.khach()) { const n = document.createElement('button'); n.textContent = d.chu || '...'; n.onclick = () => qt.datLuc(d.t); li.append(n); } else li.textContent = d.chu; return li; }));
    $('loiHien').hidden = !dongHet.length || dongHet[0].t === null; $('loiHien').setAttribute('aria-checked', cd.loi); $('loiDoi').hidden = !qt.ds.includes(b);
    if (!het.open) het.showModal(); $('loiHet').scrollTop = 0; khung();
  }
  function dat(b, chu) { b.loi = chu.trim(); if (qt.ds.includes(b) && b !== qt.BAI_MAU) qt.kho.ghi(b).catch(() => {}); if (b === qt.dang) doiBai(); }
  function gan(b) {
    $('suaTen').textContent = b.ten; $('suaChu').value = b.loi || ''; sua.returnValue = '';
    sua.onclose = () => { if (sua.returnValue !== 'co') return; dat(b, $('suaChu').value); const n = docLoi(b.loi); bao(!n.length ? T('Đã bỏ lời của bài này.') : n[0].t === null ? T('Đã lưu lời. Lời này không ghi giờ từng câu nên không chạy theo nhạc được.') : T('Đã lưu lời, lời sẽ chạy theo nhạc.')); qt.thuc(); };
    sua.showModal();
  }
  $('suaFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) $('suaChu').value = await qt.danhSach().docTep(f); };
  o.onclick = () => moHet(); $('coLoi').onclick = () => moHet();
  $('loiHien').onclick = () => { cd.loi = !cd.loi; $('loiHien').setAttribute('aria-checked', cd.loi); qt.luu(); doiBai(); };
  $('loiDoi').onclick = () => { het.close(); gan(moCua); };
  return { khung, doiBai, moHet, gan, dat };
}
