'use strict';
/*
  Màn Cài đặt (nút bánh răng). Máy tính: các mục ở bên trái, nội dung ở bên phải. Điện thoại: hiện các mục trước, bấm vào mới sang nội dung.
  Tùy chỉnh nào đã có chỗ xử lý thì giữ nguyên chỗ đó, ở đây chỉ gom lại: cỡ tai, nối bài, chế độ nhẹ, phím tắt ở chinh-them.js; màu ở mau.js; cập nhật ở ung-dung.js.
*/
function cheCaiDat(qt) {
  const { $, cd, app, luu, kho, BAI_MAU } = qt, h = $('hopCai'), than = $('caiThan'), nutMuc = [...$('caiMuc').querySelectorAll('button')], hep = matchMedia('(max-width: 700px)');
  const MA_NGUON = 'https://github.com/trieutrem/quanh-tai/releases', RIENG = ['ytBat', 'ytMa', 'ytThe', 'ytNoi'], EM = 'cubic-bezier(.3, .75, .25, 1)';   // RIENG: mã ghép điện thoại với máy tính, không đưa vào bản sao lưu
  let muc = 'chung'; const bao = chu => { $('caiBao').textContent = chu; };
  if (!app) nutMuc.find(n => n.dataset.muc === 'may').hidden = $('phimApp').hidden = true;
  if (!matchMedia('(any-pointer: fine)').matches) nutMuc.find(n => n.dataset.muc === 'phim').hidden = true;   // máy chỉ có cảm ứng thì không có phím

  function sang(k, dong = true) {
    const cu = muc, thu = nutMuc.map(n => n.dataset.muc); muc = k; bao(''); qt.chinh().ngungThu();
    for (const s of than.querySelectorAll('[data-cai]')) s.hidden = s.dataset.cai !== k;
    for (const n of nutMuc) n.toggleAttribute('aria-current', n.dataset.muc === k);
    $('caiTen').textContent = nutMuc.find(n => n.dataset.muc === k).textContent; than.scrollTop = 0; ve();
    if (!dong || qt.itChuyenDong.matches || qt.mucNhe() === 2) return;
    than.querySelector(`[data-cai=${k}]`).animate([{ transform: hep.matches ? 'translateX(28px)' : `translateY(${thu.indexOf(k) >= thu.indexOf(cu) ? 16 : -16}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EM });
  }
  for (const n of nutMuc) n.onclick = () => { h.dataset.xem = 'trong'; sang(n.dataset.muc, n.dataset.muc !== muc || hep.matches); if (hep.matches) $('caiTen').focus({ preventScroll: true }); };
  $('caiLui').onclick = () => { h.dataset.xem = 'muc'; qt.chinh().ngungThu(); nutMuc.find(n => n.dataset.muc === muc).focus(); };
  function mo(k) { h.dataset.xem = k ? 'trong' : 'muc'; sang(k || muc, false); if (!h.open) h.showModal(); }
  $('caiNut').onclick = () => mo(); $('moCai').onclick = () => mo('tieng'); $('caiDong').onclick = () => h.close();
  h.addEventListener('click', e => { if (e.target === h) h.close(); }); h.addEventListener('close', () => qt.chinh().ngungThu());

  const to = n => n < 1e6 ? `${Math.ceil(n / 1e3)} KB` : n < 1e9 ? `${thapPhan((n / 1e6).toFixed(n < 1e7 ? 1 : 0))} MB` : `${thapPhan((n / 1e9).toFixed(1))} GB`, nhac = () => qt.ds.filter(b => b !== BAI_MAU);
  function ve() {
    $('caiTenToi').value = cd.ten; $('choTu').value = cd.choTu; $('pinCai').closest('.dong').hidden = !qt.coPin(); $('canhCai').value = cd.canh; $('nguoiCai').value = cd.nguoiHat; $('sanCai').value = cd.sanKhau; for (const [id, k] of [['hoaRoi', 'roi'], ['loiCai', 'loi'], ['timLoiCai', 'timLoi'], ['phienAmCai', 'phienAm'], ['loiDichCai', 'loiDich'], ['ghiNgheCai', 'ghiNghe'], ['moSan', 'moSan'], ['songCai', 'song'], ['pinCai', 'tietPin']]) $(id).setAttribute('aria-checked', cd[k]);
    const ds = nhac(), qua = qt.yt()?.bang?.kho().qua.length || 0, nang = ds.reduce((a, b) => a + (b.blob?.size || 0), 0);
    $('nhacSo').textContent = nang ? T`${ds.length} bài, ${to(nang)}` : T`${ds.length} bài`; $('xoaNhac').disabled = !ds.length; $('quaSo').textContent = T`${qua} bài`; $('xoaQua').disabled = !qua && !qt.tong?.tong(); qt.chinh().ve();
  }

  // ---- Chung ----
  $('tieng').value = TIENG; $('tiengPhu').hidden = TIENG === 'en';
  $('tieng').onchange = async e => {
    const v = e.target.value; if (qt.chung().xem() && !await hoiChac(T('Ngôn ngữ'), qt.khach() ? T('Đổi ngôn ngữ thì trang tải lại, bạn sẽ rời phòng đang nghe chung.') : T('Đổi ngôn ngữ thì trang tải lại, phòng của bạn sẽ đóng.'), T('Vẫn đổi'))) { e.target.value = TIENG; return; }
    cd.tieng = v; luu(); app?.doiTieng?.(v); taiLai('chung');
  };
  // Mở lại trang rồi hiện lại đúng mục đang xem
  function taiLai(k, chu = '') { try { sessionStorage.setItem('quanhtai.mocai', JSON.stringify([k, chu])); } catch { /* bỏ qua */ } app?.taiLai ? app.taiLai(true) : location.reload(); }   // trong ứng dụng, cửa sổ chặn trang tự chuyển đi nên phải nhờ main.js
  $('caiTenToi').onchange = e => { const o = $('tenToi'); o.value = e.target.value; o.dispatchEvent(new Event('input')); o.dispatchEvent(new Event('change')); e.target.value = cd.ten; };

  // ---- Giao diện, âm thanh ----
  $('hoaRoi').onclick = () => { cd.roi = !cd.roi; luu(); ve(); qt.giao.veRoi(); };
  $('timLoiCai').onclick = () => { cd.timLoi = !cd.timLoi; luu(); ve(); qt.loi().doiBai(); };
  $('ghiNgheCai').onclick = () => { cd.ghiNghe = !cd.ghiNghe; luu(); ve(); }; $('moTong').onclick = () => qt.tong.mo();
  for (const [id, k] of [['phienAmCai', 'phienAm'], ['loiDichCai', 'loiDich']]) $(id).onclick = () => { cd[k] = !cd[k]; luu(); ve(); qt.loi().doiBai(); };
  $('loiCai').onclick = () => { cd.loi = !cd.loi; luu(); ve(); qt.loi().doiBai(); };
  $('songCai').onclick = () => { cd.song = !cd.song; luu(); ve(); qt.veLuc(); qt.song.ve(); if (cd.song && qt.dang) qt.doBai(qt.dang); }; $('pinCai').onclick = () => { cd.tietPin = !cd.tietPin; luu(); qt.xemPin(true); ve(); }; $('choTu').onchange = e => { cd.choTu = +e.target.value; luu(); };
  $('caiChinh').onclick = () => { h.close(); if (qt.dh.web || !['nhac', 'yt'].includes(qt.che)) qt.doiChe('nhac'); qt.truot.moCot(); $('moThem').click(); };

  $('canhCai').onchange = e => qt.san.doi(e.target.value); $('nguoiCai').onchange = e => { cd.nguoiHat = e.target.value; luu(); }; $('sanCai').replaceChildren(...SAN_KIEU.map(k => new Option(SAN_TEN[k], k))); $('sanCai').onchange = e => { cd.sanKhau = e.target.value; luu(); qt.chung().vui().doiCanh(); qt.thuc(3000); };
  $('moSan').onclick = () => { cd.moSan = !cd.moSan; luu(); ve(); };

  // ---- Phím tắt ----
  const phim = ds => ds.map(([ten, ...cach]) => { const d = document.createElement('div'), t = document.createElement('span'), p = document.createElement('span'); d.className = 'dong'; t.className = 'ten'; t.textContent = ten; p.className = 'phim'; cach.forEach((c, i) => { if (i) p.append(T('hoặc')); for (const k of c) { const e = document.createElement('kbd'); e.textContent = k; p.append(e); } }); d.append(t, p); return d; });
  $('phimDs').replaceChildren(...phim([[T('Phát hoặc dừng'), [T('Phím cách')]], [T('Tua lùi, tua tới 5 giây'), ['←'], ['→']], [T('Trở về, đi tới màn khác'), ['Alt', '←'], ['Alt', '→']], [T('Đổi thứ tự bài đang chọn trong danh sách'), ['Alt', '↑'], ['Alt', '↓']], [T('Mở, đóng màn hình chờ'), ['F']], [T('Đóng bảng đang mở'), ['Esc']]]));
  $('phimDsApp').replaceChildren(...phim([[T('Phát, dừng'), ['Ctrl', 'Alt', 'P']], [T('Bài trước, bài sau'), ['Ctrl', 'Alt', '←'], ['Ctrl', 'Alt', '→']], [T('Nhỏ, to hơn'), ['Ctrl', 'Alt', '↓'], ['Ctrl', 'Alt', '↑']], [T('Cửa sổ nhỏ'), ['Ctrl', 'Alt', 'M']]]));

  // ---- Dữ liệu ----
  const doc = (k, khong) => { try { return JSON.parse(localStorage.getItem(k)) ?? khong; } catch { return khong; } }, chuoi = (s, n = 200) => String(s ?? '').slice(0, n), mang = a => Array.isArray(a) ? a : [], maYt = b => /^[\w-]{11}$/.test(b?.id);
  $('saoLuu').onclick = () => {
    const rieng = Object.fromEntries(Object.entries(qt.cdLuu()).filter(([k]) => !RIENG.includes(k))), th = doc('quanhtai.thang', {}), yt = qt.yt().bang.kho();
    const goi = { ungDung: 'quanh-tai', ban: document.querySelector('meta[name=ban]').content, luc: new Date().toISOString(), caiDat: rieng, danhSach: doc('quanhtai.ds', []), thich: yt.thich, qua: yt.qua, sp: mang(th.sp), sc: mang(th.sc), nen: doc('quanhtai.nen', {}), muoi: +doc('quanhtai.muoi', 0) || 0, tong: qt.tong.goi(),
      bai: nhac().filter(b => b.yt).map(({ id, ten, caSi, dai, stt, yt, loi, anh, am, them }) => ({ id, ten, caSi, dai, stt, yt, loi, am, them, ...(biaSp(typeof anh === 'string' ? anh : '') && { anh }) })) };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(goi, null, 1)], { type: 'application/json' })); a.download = `quanh-tai-${new Date().toLocaleDateString('sv')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    if (!app) bao(T('Đã lưu bản sao. Cất file này ở chỗ dễ nhớ nhé.'));      // ứng dụng thì còn hỏi chỗ lưu, xong mới báo
  };
  $('khoiPhuc').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; let g = null; try { if (f.size < 2e7) g = JSON.parse(await f.text()); } catch { /* báo ở dưới */ }
    if (g?.ungDung !== 'quanh-tai' || !g.caiDat) return bao(T('File này không phải bản sao lưu của Quanh tai.'));
    const bai = mang(g.bai).filter(b => /^[\w-]{11}$/.test(b?.yt) && typeof b.id === 'string'), ds = mang(g.danhSach).filter(d => typeof d?.id === 'string' && Array.isArray(d.bai)), loc = a => mang(a).filter(maYt).map(b => ({ id: b.id, ten: chuoi(b.ten), kenh: chuoi(b.kenh), dai: chuoi(b.dai, 12) }));
    if (!await hoiChac(T('Khôi phục từ file này?'), T`Trong file có ${ds.length} danh sách phát, ${loc(g.thich).length} bài yêu thích và ${bai.length} bài YouTube. Trang sẽ tải lại.`, T('Khôi phục'))) return;
    // Bài YouTube đã có rồi thì dùng bài đang có, danh sách phát trong file trỏ sang đó
    const co = new Map(nhac().map(b => [b.id, b.id])), theoYt = new Map(nhac().filter(b => b.yt).map(b => [b.yt, b.id])); let stt = Math.max(0, ...nhac().map(b => b.stt || 0));
    for (const b of bai) { if (co.has(b.id)) continue; if (theoYt.has(b.yt)) { co.set(b.id, theoYt.get(b.yt)); continue; } const id = chuoi(b.id, 60); await kho.ghi({ id, ten: chuoi(b.ten), caSi: chuoi(b.caSi), dai: +b.dai || 0, stt: ++stt, yt: b.yt, loi: b.loi ? chuoi(b.loi, 20000) : undefined, am: b.am ? qt.soatAm(b.am) : undefined, them: +b.them || undefined, ...(biaSp(b.anh) && { anh: b.anh }) }).catch(() => {}); co.set(b.id, id); theoYt.set(b.yt, id); }
    const cu = mang(doc('quanhtai.ds', [])), dsMoi = ds.map(d => ({ id: chuoi(d.id, 60), ten: chuoi(d.ten, 60), bai: [...new Set(d.bai.map(i => co.get(i)).filter(Boolean))] }));
    for (const d of dsMoi) { const c = cu.find(x => x.id === d.id); c ? c.bai = [...new Set([...c.bai, ...d.bai])] : cu.push(d); }
    const gop = (a, b, k, n) => [...a, ...b.filter(x => !a.some(y => y[k] === x[k]))].slice(0, n), yt = qt.yt().bang.kho(), th = doc('quanhtai.thang', {}), linkOk = (a, m) => mang(a).filter(x => typeof x?.uri === 'string' && String(x.link).startsWith(m)).map(x => ({ uri: chuoi(x.uri), link: chuoi(x.link, 300), ten: chuoi(x.ten), loai: chuoi(x.loai, 40), ...String(x.anh).startsWith('https://') && { anh: chuoi(x.anh, 500) } }));
    const ghi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* hết chỗ */ } };
    ghi('quanhtai.ds', cu); ghi('quanhtai.yt', { thich: gop(yt.thich, loc(g.thich), 'id', 2000), qua: gop(yt.qua, loc(g.qua), 'id', 50) }); ghi('quanhtai.muoi', Math.max(+doc('quanhtai.muoi', 0) || 0, +g.muoi || 0)); qt.tong.gop(g.tong); if (g.nen && typeof g.nen === 'object') ghi('quanhtai.nen', g.nen);
    ghi('quanhtai.thang', { ...th, sp: gop(mang(th.sp), linkOk(g.sp, 'https://open.spotify.com/'), 'uri', 30), sc: gop(mang(th.sc), linkOk(g.sc, 'https://soundcloud.com/'), 'uri', 30) });
    qt.boRieng(); for (const k in cd) if (!RIENG.includes(k) && typeof g.caiDat[k] === typeof cd[k]) cd[k] = g.caiDat[k];
    luu(); app?.doiTieng?.(cd.tieng === 'en' ? 'en' : 'vi'); taiLai('kho', 'xong');
  };
  $('xoaQua').onclick = async () => { if (!await hoiChac(T('Xóa lịch sử nghe?'), T('Danh sách Đã nghe và tổng kết các tháng sẽ mất. Bài yêu thích vẫn còn.'), T('Xóa'))) return; qt.yt().bang.xoaQua(); qt.loi().xoaKho(); qt.song.xoa(); qt.tong.xoa(); ve(); bao(T('Đã xóa lịch sử nghe.')); };
  $('xoaNhac').onclick = async () => { if (!await hoiChac(T('Xóa hết nhạc đã thêm?'), T`${nhac().length} bài sẽ bị xóa khỏi Quanh tai và không lấy lại được. File gốc trong máy bạn vẫn còn.`, T('Xóa'))) return; await qt.xoaHet(); ve(); bao(T('Đã xóa hết nhạc.')); };
  $('datLai').onclick = async () => {
    if (!await hoiChac(T('Đặt lại mọi tùy chỉnh?'), T('Âm thanh, giao diện và ngôn ngữ trở về như lúc mới cài. Nhạc, danh sách phát và kết nối với điện thoại vẫn còn.'), T('Đặt lại'))) return;
    qt.boRieng(); for (const k in qt.cdGoc) if (![...RIENG, 'ten', 'duongVe'].includes(k)) cd[k] = structuredClone(qt.cdGoc[k]); luu(); app?.doiTieng?.('vi'); taiLai('kho');
  };

  // ---- Giới thiệu ----
  $('veTai').href = TAI_APP; $('veGit').href = MA_NGUON; $('veApp').hidden = $('veMa').hidden = !!app;
  if (!app) { $('banChu').textContent = T`Bản ${document.querySelector('meta[name=ban]').content}`; $('xemMoi').textContent = T('Lấy bản mới nhất'); $('xemMoi').onclick = () => { h.close(); $('taiLai').click(); }; }
  $('chepWeb').onclick = () => navigator.clipboard.writeText(TRANG_WEB).then(() => bao(T('Đã chép địa chỉ.')), () => bao(T`Chưa chép được, địa chỉ là ${TRANG_WEB}`));
  $('caiMoiNut').onclick = () => $('moiCai').click();
  const veMoi = (chu, nut) => { $('caiMoi').hidden = !chu; if ($('caiMoiChu').textContent !== chu) $('caiMoiChu').textContent = chu; $('caiMoiNut').hidden = !nut; $('caiMoiNut').textContent = nut; };

  app?.doiTieng?.(TIENG);
  function moLai() { let m = null; try { m = JSON.parse(sessionStorage.getItem('quanhtai.mocai')); sessionStorage.removeItem('quanhtai.mocai'); } catch { /* bỏ qua */ } if (!m || !nutMuc.some(n => n.dataset.muc === m[0])) return; mo(m[0]); if (m[1] === 'xong') bao(T('Đã khôi phục xong.')); }
  return { mo, veMoi, moLai, bao, ve };
}
