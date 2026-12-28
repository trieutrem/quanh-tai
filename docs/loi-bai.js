'use strict';
/*
  Lời bài hát: ba dòng chạy dưới hình cái đầu (trên điện thoại thì dưới khung phát), bấm vào thì mở cả bài lời (máy tính: khung bên phải).
  Lời người nghe gắn vào bài, hoặc nằm sẵn trong file, luôn được dùng trước. Không có thì tim-loi.js tìm hộ.
*/
function cheLoi(qt) {
  const { $, cd, bao } = qt, het = $('hopLoi'), sua = $('hopSuaLoi'), TIM = cheTimLoi(qt), CHO = [...document.querySelectorAll('.loi')];
  const NGUON = { video: T('Phụ đề của video'), kho: T('Lời từ LRCLIB'), may: T('YouTube tự nghe ra, có thể sai chữ'), dich: T('Phụ đề tiếng khác của video'), tay: T('Lời bạn tự gắn'), phong: T('Lời từ chủ phòng') };
  const TRONG = []; let dong = [], bai = null, co = false, nay = -2, moCua = null, dongHet = [], ke = -2, khopLai = false, tam = null, chuNay = -1, chuKe = -1, tuCuon = -1e9, ben = false;
  // Bài đang phát: bài trong danh sách, hoặc bài mở thẳng từ YouTube, Spotify thì làm tạm một bài cùng khuôn
  function dangCo() {
    if (qt.dang?.yt || !qt.tab && !qt.xaDang) return qt.dang;
    const x = qt.xaDang || qt.webTin; if (!x?.ten || x.dangMo) return null;
    const yt = /^[\w-]{11}$/.test(x.id || '') ? x.id : '', k = `${yt}|${x.ten}|${x.caSi}`;
    if (tam?.k !== k) tam = { k, tam: true, yt, ten: x.ten, caSi: x.caSi || '', dai: 0, cho: !!qt.xaDang && !x.thang };
    tam.dai = x.dai || tam.dai; return tam;
  }
  const viTri = (ds, t) => { let a = 0, b = ds.length; while (a < b) { const m = (a + b) >> 1; ds[m].t <= t ? a = m + 1 : b = m; } return a - 1; };
  const cuaPhong = b => qt.chung?.()?.loiPhong?.(b) || null;      // đang nghe chung thì lời của chủ phòng được dùng trước, để cả phòng thấy giống nhau
  const cua = b => !b ? null : cuaPhong(b) || (b.loi ? { l: b.loi, n: '', le: 0 } : TIM.cua(b));
  const khoLoi = b => { const m = cua(b); return m ? docLoi(m.l).map(d => d.t === null ? d : { t: Math.max(0, d.t + (m.le || 0)), chu: d.chu, kem: d.kem, tu: d.tu?.map(([t, c]) => [Math.max(0, t + (m.le || 0)), c]) }) : []; };

  // Mỗi câu có thêm am (phiên âm) và dich. Bảng chữ Hán chưa tải thì tải rồi vẽ lại.
  function themPhu(ds) {
    const g = ds.filter(d => d.chu); if (!g.length) return { am: false, dich: false }; const c = PhienAm.cot(g), bo = x => x && x !== '-' ? x : '';
    if (cd.phienAm && c.goc && c.pa < 0 && !PhienAm.san(c.goc)) PhienAm.nap().then(doiBai, () => {});
    for (const d of g) { d.am = cd.phienAm && c.goc ? bo(d.kem?.[c.pa]) || PhienAm.cau(d.chu, c.goc) : ''; d.dich = cd.loiDich && c.dich >= 0 ? bo(d.kem?.[c.dich]) : ''; }
    return { am: !!c.goc, dich: c.dich >= 0 };
  }
  const BA = o => [o.children[0], o.children[1], o.children[4]];
  const vePhu = (o, d) => { o.children[2].textContent = d?.am || ''; o.children[3].textContent = d?.dich || ''; o.classList.toggle('co-phu', !!(d?.am || d?.dich)); };
  function doiBai() {
    bai = dangCo(); dong = khoLoi(bai); themPhu(dong); const m = cua(bai), chua = !!m?.ck; co = !!dong.length && dong[0].t !== null && !chua; nay = -2;
    for (const o of CHO) { o.classList.toggle('an', !cd.loi || !co && !chua); o.classList.toggle('chua', chua); if (chua) vePhu(o), BA(o).forEach((e, j) => { e.textContent = j === 1 ? T('Có lời. Bấm để khớp với nhạc') : ''; }); }
    $('coLoi').hidden = !bai || bai === qt.BAI_MAU && !dong.length || co && cd.loi; khung(); if (het.open && moCua === bai) veHet(); qt.chung?.()?.guiLoi?.();
  }
  // Câu có giờ từng chữ thì mỗi chữ nằm riêng, hát tới đâu sáng tới đó
  const veCau = (o, d) => { if (d?.tu?.length > 1) o.replaceChildren(...d.tu.flatMap(([, c], i) => { const e = document.createElement('i'); e.textContent = c; return i ? [' ', e] : [e]; })); else o.textContent = d?.chu || ''; o.classList.toggle('tung', d?.tu?.length > 1); };
  const sangToi = (o, n) => { if (o?.classList.contains('tung')) [...o.children].forEach((e, i) => e.classList.toggle('roi', i < n)); }, so = (d, t) => { let n = 0; while (n < (d?.tu?.length || 0) && d.tu[n][0] <= t) n++; return n; };
  function khung() {                                        // chỉ sửa trang khi sang câu mới, chữ mới
    if (dangCo() !== bai) return doiBai(); if (ben && qt.dh?.web) dongBen(false);
    const t = qt.lucBai() + .1;
    if (co && cd.loi) {
      const i = viTri(dong, t); if (i !== nay) { const toi = i === nay + 1; nay = i; chuNay = -1; for (const o of CHO) { vePhu(o, dong[i]); BA(o).forEach((e, j) => { const d = dong[i - 1 + j]; j === 1 && i >= 0 ? veCau(e, d) : (e.classList.remove('tung'), e.textContent = d?.chu || (j === 1 && i < 0 ? '...' : '')); }); if (toi && !qt.itChuyenDong.matches && o.offsetWidth) for (const e of o.children) e.animate([{ transform: 'translateY(.7em)', opacity: .3 }, {}], { duration: 260, easing: 'cubic-bezier(.2, .8, .2, 1)' }); } }
      const n = so(dong[i], t); if (n !== chuNay) { chuNay = n; for (const o of CHO) sangToi(o.children[1], n); }
    }
    if (het.open && moCua === bai && dongHet.length && dongHet[0].t !== null && !dangKhop()) {
      const i = viTri(dongHet, t), ol = $('loiHet'), o = k => ol.children[k]?.querySelector('.goc');
      if (i !== ke) {
        if (ol.children[ke]) { ol.children[ke].classList.remove('nay'); veCau(o(ke), dongHet[ke].chu ? { chu: dongHet[ke].chu } : { chu: '...' }); } ke = i; chuKe = -1;
        const li = ol.children[i]; if (li) { li.classList.add('nay'); veCau(o(i), dongHet[i].chu ? dongHet[i] : { chu: '...' }); if (performance.now() - tuCuon > 4000) ol.scrollTo({ top: li.offsetTop - ol.offsetTop - ol.clientHeight * .38 + li.offsetHeight / 2, behavior: qt.itChuyenDong.matches ? 'auto' : 'smooth' }); }
      }
      const n = so(dongHet[i], t); if (n !== chuKe) { chuKe = n; sangToi(o(i), n); }
    }
  }
  // Canh đúng lúc chữ kế tiếp cất lên. Lời không ghi giờ từng chữ thì 1/4 giây xem một lần là đủ.
  let lanTim = 0; function chay() {
    khung(); const bay = performance.now();
    if (bay - lanTim > 2000 && bai) { lanTim = bay; if (qt.app && bai.yt && TIM.cua(bai)) TIM.guiLai(bai); if (!cua(bai) && qt.lucBai() > .5) TIM.tim(bai); if (!bai.loi && !cuaPhong(bai)) TIM.dich(bai); }
    let doi = 250; if (co && (cd.loi || het.open)) { const ds = dong, t = qt.lucBai() + .1, i = viTri(ds, t), k = Math.min(ds[i]?.tu?.[so(ds[i], t)]?.[0] ?? Infinity, ds[i + 1]?.t ?? Infinity) - t; if (k < .25) doi = Math.max(30, k * 1000 + 5); }
    setTimeout(chay, doi);                                    // khung vẽ hình nghỉ khi nghe thẳng, nên lời tự canh giờ riêng
  }
  setTimeout(chay, 250);

  const dangKhop = () => moCua === bai && dongHet[0]?.t !== null && !!dongHet.length && (khopLai || !!cua(moCua)?.ck);
  function veHet() {
    const b = moCua, m = cua(b), khop = (dongHet = khoLoi(b), dangKhop()), phu = themPhu(dongHet), coGio = !!dongHet.length && dongHet[0].t !== null, tu = !b.loi; ke = -2; $('loiTen').textContent = b.ten;
    $('loiHet').replaceChildren(...dongHet.map(d => {
      const li = document.createElement('li'), g = document.createElement('span'); g.className = 'goc'; g.textContent = d.chu; const them = khop ? [] : ['am', 'dich'].filter(k => d[k]).map(k => { const e = document.createElement('em'); e.className = `l-${k}`; e.textContent = d[k]; return e; });
      if (d.t === null || b !== bai || !khop && qt.khach()) { li.append(g, ...them); return li; }
      const n = document.createElement('button'); n.type = 'button'; g.textContent = d.chu || '...'; n.append(g, ...them); li.append(n);
      n.onclick = () => { tuCuon = -1e9; if (!dangKhop()) return qt.datLuc(d.t); const goc = cua(b); khopLai = false; if (b.loi) return; TIM.khop(b, qt.lucBai() - .35 - (d.t - (goc.le || 0))); };
      return li;
    }));
    $('loiHet').classList.toggle('khop', khop);
    $('loiNguon').textContent = khop ? T('Bấm vào câu đang hát, lời sẽ chạy theo nhạc.') : TIM.dangTim(b) ? T('Đang tìm lời.') : dongHet.length ? (NGUON[m?.n] || '') + (m?.dm && cd.loiDich ? `. ${T('Lời dịch do YouTube tự dịch, có thể sai.')}` : '') : T('Chưa thấy lời bài này. Bạn tìm lại hoặc tự dán lời vào.');
    $('loiAm').hidden = !phu.am || khop; $('loiAm').setAttribute('aria-checked', cd.phienAm); $('loiDichNut').hidden = !phu.dich || khop; $('loiDichNut').setAttribute('aria-checked', cd.loiDich);
    $('loiThe').hidden = !dongHet.some(d => d.chu); $('loiHien').hidden = !coGio; $('loiHien').setAttribute('aria-checked', cd.loi); $('loiDoi').hidden = b === qt.BAI_MAU; $('loiDoi').textContent = dongHet.length ? T('Sửa lời') : T('Dán lời');
    $('loiKhop').hidden = !tu || !coGio || khop || b !== bai; $('loiKhac').hidden = !tu || b === qt.BAI_MAU; $('loiKhac').textContent = dongHet.length ? T('Lời khác') : T('Tìm lời'); $('loiKhac').disabled = TIM.dangTim(b); if (cuaPhong(b)) $('loiDoi').hidden = $('loiKhop').hidden = $('loiKhac').hidden = true;
  }
  // Màn hình rộng thì lời mở thành khung bên phải, cột danh sách thụt vào nhường chỗ. Màn hình hẹp thì mở thành hộp như cũ.
  function moHet(b = bai) {
    if (!b) return; if (ben && moCua === b) return dongBen(); moCua = b; khopLai = false; tuCuon = -1e9; veHet(); $('loiHet').scrollTop = 0;
    if (!het.open) if (qt.truot?.rong.matches && !qt.dh?.web && !document.documentElement.classList.contains('nho')) { ben = true; het.classList.add('ben'); document.querySelector('main').append(het); het.show(); qt.truot.loi(true); } else het.showModal();
    khung();
  }
  function dongBen(truot = true) { if (!ben) return; ben = false; if (truot) $('loiBai').focus({ preventScroll: true }); het.close(); het.classList.remove('ben'); document.body.append(het); qt.truot.loi(false, truot); }
  het.querySelector('form').addEventListener('submit', e => { if (ben) { e.preventDefault(); dongBen(); } });
  addEventListener('keydown', e => { if (ben && e.key === 'Escape' && !document.querySelector('dialog:modal, .menu')) dongBen(); });
  for (const k of ['wheel', 'touchmove', 'pointerdown']) $('loiHet').addEventListener(k, () => { tuCuon = performance.now(); }, { passive: true });      // người nghe đang tự cuộn thì đừng kéo về
  function dat(b, chu) {
    chu = chu.trim(); if (b.tam) return TIM.datTay(b, chu);
    b.loi = chu; if (!chu) TIM.datTay(b, ''); if (qt.ds.includes(b) && b !== qt.BAI_MAU) qt.kho.ghi(b).catch(() => {}); if (b === bai) doiBai();
  }
  const gioChu = t => `[${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}]`;
  // Ghép lời dịch người nghe dán vào: câu thứ mấy đi với câu thứ mấy. Dòng chỉ có dấu gạch là câu đó không dịch.
  function ghepTay(l, td) {
    const ds = docLoi(l); if (!ds.length || ds[0].t === null) return l; const g = ds.filter(d => d.chu), c = PhienAm.cot(g), x = td.split(/\r\n|\r|\n/).map(s => s.trim()).filter(Boolean);
    g.forEach((d, i) => { d.kem = [...(c.pa >= 0 ? [d.kem?.[c.pa] || '-'] : []), ...(td ? [x[i] || '-'] : [])]; }); return ds.map(d => [d.chu, ...(d.kem || [])].map(s => gioChu(d.t) + s).join('\n')).join('\n');
  }
  function gan(b) {
    $('suaTen').textContent = b.ten; const tho = (cua(b)?.l || '').replace(/<\d+:\d+(?:\.\d+)?>/g, ''), d0 = docLoi(tho).filter(d => d.chu), c0 = PhienAm.cot(d0); const goc = c0.dich < 0 ? tho : docLoi(tho).flatMap(d => [d.chu, ...(d.kem || []).filter((k, i) => i !== c0.dich && k !== '-')].map(s => gioChu(d.t) + s)).join('\n'); $('suaChu').value = goc; $('suaDich').value = c0.dich < 0 ? '' : d0.map(d => d.kem?.[c0.dich] || '-').join('\n'); const cu = goc, cuDich = $('suaDich').value; sua.returnValue = '';
    sua.onclose = () => { const td = $('suaDich').value.trim(); if (sua.returnValue !== 'co' || $('suaChu').value === cu && td === cuDich.trim()) return; const l = td ? ghepTay($('suaChu').value, td) : $('suaChu').value; dat(b, l); const n = docLoi(l); if (td && td !== cuDich.trim() && n[0]?.t === null) return bao(T('Đã lưu lời. Lời phải có ghi giờ từng câu thì mới ghép được lời dịch.')); bao(!n.length ? T('Đã bỏ lời của bài này.') : n[0].t === null ? T('Đã lưu lời. Lời này không ghi giờ từng câu nên không chạy theo nhạc được.') : T('Đã lưu lời, lời sẽ chạy theo nhạc.')); qt.thuc(); };
    sua.showModal();
  }
  $('suaFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) $('suaChu').value = await qt.danhSach().docTep(f); };
  for (const o of CHO) o.onclick = () => moHet(); $('coLoi').onclick = () => moHet();
  $('loiHien').onclick = () => { cd.loi = !cd.loi; $('loiHien').setAttribute('aria-checked', cd.loi); qt.luu(); doiBai(); };
  for (const [id, k] of [['loiAm', 'phienAm'], ['loiDichNut', 'loiDich']]) $(id).onclick = () => { cd[k] = !cd[k]; qt.luu(); doiBai(); if (het.open && moCua !== bai) veHet(); };
  $('loiDoi').onclick = () => { if (!ben) het.close(); gan(moCua); };
  $('loiKhop').onclick = () => { khopLai = true; veHet(); };
  $('loiKhac').onclick = async () => {
    const b = moCua, coSan = dongHet.length; khopLai = false; const kq = coSan ? await TIM.khac(b) : await TIM.tim(b, true); if (het.open && moCua === b) veHet();
    if (coSan ? !kq : !cua(b)) $('loiNguon').textContent = kq === 'hong' ? T('Chưa hỏi được kho lời. Kiểm tra mạng rồi thử lại.') : coSan ? T('Chỉ tìm được một bản lời này.') : T('Không tìm thấy lời bài này.');
  };
  $('loiThe').onclick = () => qt.theLoi.mo(moCua, dongHet, moCua === bai ? ke : -1);
  return { chiaSe() { if (dangCo() !== bai) doiBai(); return cua(bai); }, ban: () => ({ bai, dong: co ? dong : TRONG, chua: !!cua(bai)?.ck, co: !!dong.length, tim: !!bai && TIM.dangTim(bai) }), khung, doiBai, moHet, dongBen, gan, dat, dangCo, nhan: TIM.nhan, xoaKho: TIM.xoa, doiTen: TIM.doiTen };
}
