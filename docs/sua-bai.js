'use strict';
/*
  Sửa tên bài, ca sĩ và ảnh bìa. Chỉ sửa trong Quanh tai, file gốc trong máy không đụng tới.
*/
function cheSuaBai(qt) {
  const { $, kho, bao } = qt, h = $('hopTen'), o = $('tenO'), ca = $('tenCa');
  let b = null, anh;                                        // anh: undefined là để nguyên, null là bỏ ảnh, còn lại là ảnh mới

  // Tên lấy từ file tải trên mạng hay dính số thứ tự, tên trang tải, cỡ nén, "Official MV". Bản remix, live thì giữ lại chữ đó vì là bản khác.
  const RAC = /\b(y2mate|yt1s|yt5s|ytmp3|x2mate|x2download|ssyoutube|savefrom|snapsave|tubidy|mp3juices?|nhaccuatui|chiasenhac|zing ?mp3|soundcloud)(\.(com|net|is|org|vn|cc|nu))?\b/gi, LOAI = /[([]([^)\]]*\b(remix|live|cover|acoustic|lofi|lo-fi|piano|beat|instrumental|speed up|sped up|slowed|version|ver)\b[^)\]]*)[)\]]/i;
  function don(ten, caSi) {
    const t = ten.replace(/_/g, ' ').replace(RAC, ' ').replace(/[([]?\b\d{2,3}\s?kbps\b[)\]]?/gi, ' ').replace(/\.(mp3|m4a|wav|flac|ogg|opus|webm|mp4)$/i, '').replace(/^[\s.-]*(\d{1,3}\s*[.)-]\s*)?/, '').replace(/[\s-]+$/, ''), loai = LOAI.exec(t)?.[1].trim();
    const { phan } = tachTen(t, ''), gon = phan.slice(0, 3), i = caSi ? gon.findIndex(p => tronChu(p) === tronChu(caSi)) : -1; if (!gon.length) return { ten: t.trim() || ten, caSi };
    let ra; if (i >= 0 && gon.length > 1) ra = { ten: gon[i ? 0 : 1], caSi }; else if (!caSi && gon.length > 1) ra = { ten: gon[1], caSi: gon[0] }; else ra = { ten: gon[0], caSi };
    if (loai && !tronChu(ra.ten).includes(tronChu(loai))) ra.ten += ` (${loai})`; return ra;
  }

  const bia = () => ({ ...b, ten: o.value.trim() || b.ten, anh: anh === undefined ? b.anh : anh });
  function ve() {
    if (!b) return; const x = bia(), d = don(o.value, ca.value.trim()); qt.danhSach().veBia($('tenBia'), x); $('tenBoAnh').hidden = !x.anh;
    $('tenDon').hidden = !o.value.trim() || d.ten === o.value.trim() && d.caSi === ca.value.trim(); $('tenDoi').hidden = !o.value.trim() || !ca.value.trim(); $('tenDon').parentElement.hidden = $('tenDon').hidden && $('tenDoi').hidden;
  }
  o.oninput = ca.oninput = ve;
  $('tenDon').onclick = () => { const d = don(o.value, ca.value.trim()); o.value = d.ten; ca.value = d.caSi; ve(); o.focus(); };
  $('tenDoi').onclick = () => { [o.value, ca.value] = [ca.value.trim(), o.value.trim()]; ve(); };
  $('tenChon').onclick = () => $('tenAnh').click(); $('tenBoAnh').onclick = () => { anh = null; ve(); $('tenChon').focus(); };
  const nhan = async f => { if (!f) return; const cua = b; try { const a = await thuNho(f, 640); if (b === cua && a) { anh = a; ve(); } } catch { bao(T('Không mở được ảnh này. Thử ảnh JPG hoặc PNG.')); } };
  $('tenAnh').onchange = e => { const f = e.target.files[0]; e.target.value = ''; nhan(f); };
  h.addEventListener('paste', e => { const f = [...e.clipboardData?.files || []].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); nhan(f); } });      // dán ảnh vừa chép cũng được

  async function luu(b, moi) {
    const cu = { ten: b.ten, caSi: b.caSi, anh: b.anh }, k = qt.tong.khoa(b); Object.assign(b, moi);
    if (qt.tong.khoa(b) !== k) { qt.tong.doiTen(k, b); qt.loi().doiTen(k, b); }
    await kho.ghi(b).catch(() => bao(T('Máy không cho lưu, tắt trang là tên cũ trở lại.'))); qt.veDs(); qt.veThanh(); qt.loi().doiBai(); return cu;
  }
  function mo(bai) {
    b = bai; anh = undefined; o.value = b.ten; ca.value = b.caSi || ''; ve(); h.returnValue = ''; h.showModal(); o.focus(); o.select();
  }
  h.onclose = async () => {
    const x = b, ten = o.value.trim().slice(0, 120), caSi = ca.value.trim().slice(0, 80), a = anh; b = null; anh = undefined; if (h.returnValue !== 'co' || !x || !ten) return;
    if (ten === x.ten && caSi === (x.caSi || '') && a === undefined) return;
    const cu = await luu(x, { ten, caSi, ...(a !== undefined && { anh: a }) }); bao(T`Đã sửa ${ten}.`, T('Hoàn tác'), () => luu(x, cu));
  };
  return { mo, don };
}
