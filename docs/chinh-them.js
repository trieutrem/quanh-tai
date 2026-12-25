'use strict';
/*
  Trang Chỉnh thêm: chỉnh âm năm dải, chọn cỡ tai, bay theo nhịp, các bài to đều nhau, nối bài. Trong ứng dụng Windows còn có phím tắt và mở cùng máy.
*/
const KIEU_AM = {
  phang: ['Như bản gốc', [0, 0, 0, 0, 0]], bass: ['Bass sâu', [7, 3, 0, 0, 1]], trong: ['Trong trẻo', [-1, -2, 0, 3, 5]],
  giong: ['Rõ giọng hát', [-3, -1, 3, 4, 0]], am: ['Ấm, dịu', [3, 2, 0, -2, -4]], soi: ['Sôi động', [5, 1, -2, 2, 5]],
};
function cheChinhThem(qt) {
  const { $, cd, luu, app, toDay, bao } = qt, trang = $('chinhThem'), aside = trang.parentElement, DAI = ['Trầm sâu', 'Trầm', 'Giữa', 'Cao', 'Rất cao'], HZ = ['60 Hz', '250 Hz', '1 kHz', '4 kHz', '12 kHz'];
  $('eq').innerHTML = DAI.map((t, i) => `<div><label for="eq${i}" class="hai-dau"><span>${t} <small>${HZ[i]}</small></span><output id="eq${i}-o"></output></label><input id="eq${i}" type="range" min="-12" max="12" step="1"></div>`).join('');
  $('kieuAm').innerHTML = [...Object.entries(KIEU_AM).map(([k, [t]]) => `<option value="${k}">${t}</option>`), '<option value="" disabled>Tự chỉnh</option>'].join('');
  $('coTai').innerHTML = Object.entries(KIEU_TAI).map(([k, v]) => `<label><input type="radio" name="coTai" value="${k}"><span>${v.ten}</span></label>`).join('');
  const datEq = eq => { cd.eq = eq; qt.may?.datEq(eq); veEq(); luu(); };
  DAI.forEach((_, i) => { $(`eq${i}`).oninput = e => datEq(cd.eq.map((v, j) => j === i ? +e.target.value : v)); });
  $('kieuAm').onchange = e => datEq([...KIEU_AM[e.target.value][1]]);
  $('coTai').onchange = e => { cd.tai = e.target.value; qt.may?.datTai(cd.tai); BoCham.doiTai(cd.tai); luu(); };
  function veEq() {
    cd.eq.forEach((v, i) => { const o = $(`eq${i}`), c = v ? `${v > 0 ? '+' : ''}${v} dB` : '0'; o.value = v; $(`eq${i}-o`).textContent = c; o.setAttribute('aria-valuetext', c); toDay(o); });
    $('kieuAm').value = Object.keys(KIEU_AM).find(k => String(KIEU_AM[k][1]) === String(cd.eq)) || '';
  }
  const cong = (id, k, lam) => { $(id).onclick = () => { cd[k] = !cd[k]; ve(); lam?.(); luu(); }; };
  cong('nhip', 'nhip', () => { qt.doBai(qt.dang); qt.theoNhip(); }); cong('deu', 'deu', () => { qt.doBai(qt.dang); qt.datTo(); });
  $('noi').oninput = e => { cd.noi = +e.target.value; ve(); luu(); };
  function veNhip() {
    const d = qt.dang, n = d?.do?.nhip, c = !cd.nhip ? 'Mỗi vòng bay dài tròn mấy ô nhịp của bài, đầu ô nhịp thì tiếng ở ngay trước mặt.' : qt.tab || qt.xaDang ? 'Nhạc từ web thì không đo nhịp được, tiếng bay theo thanh Một vòng.' : !d ? 'Phát một bài để đo nhịp.' : d.do === undefined ? 'Đang đo nhịp.' : n ? `Bài này khoảng ${Math.round(n)} nhịp mỗi phút, một vòng ${qt.giayBay().toFixed(1).replace('.', ',')} giây.` : 'Không nghe ra nhịp đều ở bài này, tiếng bay theo thanh Một vòng.';
    if ($('nhipChu').textContent !== c) $('nhipChu').textContent = c;
  }
  function ve() {
    veEq(); veNhip(); veNhe(); for (const k of ['nhip', 'deu']) $(k).setAttribute('aria-checked', cd[k]);
    aside.querySelector(`#coTai [value=${cd.tai}]`).checked = true;
    $('noi').value = cd.noi; $('noi-o').textContent = cd.noi ? `${cd.noi} giây` : 'tắt'; toDay($('noi'));
  }
  function veNhe() { $('nhe').value = cd.nhe; $('nheChu').textContent = `Hình vẽ thưa và gọn lại, bớt tiếng dội trong phòng.${cd.nhe === 'tu' ? ` Máy này đang ${['chạy đủ hình', 'giảm bớt hình', 'ở mức nhẹ nhất'][qt.mucNhe()]}.` : ''}`; }
  $('nhe').onchange = e => { cd.nhe = e.target.value; cd.mucTu = -1; luu(); qt.datMuc(); };
  $('noiKhung').hidden = qt.laIOS;

  // Nghe thử cỡ tai: tiếng gõ đi một vòng quanh đầu, vừa nghe vừa đọc xem nó đang ở đâu
  let bo = null, thu = 0;
  const HUONG = ['trước mặt', 'chếch bên phải', 'bên phải', 'sau lưng, bên phải', 'sau lưng', 'sau lưng, bên trái', 'bên trái', 'chếch bên trái', 'trước mặt'];
  $('thuTai').onclick = async () => {
    if (thu) return ngungThu(); const lan = thu = Math.random(); qt.dungNhac(); qt.banRon.add('tai'); $('thuTai').textContent = 'Dừng nghe thử'; await qt.moMay(); const { ctx } = qt; if (thu !== lan) return;
    if (!bo) { const ra = ctx.createGain(); ra.gain.value = .9; ra.connect(qt.may.volume); bo = new BoCham(ctx, 1, PHONG.phong, ra); }
    const n = 48000 * .16, b = ctx.createBuffer(1, n, 48000), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const t = i / 48000; d[i] = (Math.sin(2 * Math.PI * 820 * t) * .45 + Math.sin(2 * Math.PI * 2100 * t) * .25) * Math.exp(-t * 55) + (Math.random() - .5) * 1.3 * Math.exp(-t * 95); }
    for (let i = 0; i < HUONG.length && thu === lan; i++) {
      const a = i * Math.PI / 4; bo.dat(0, { p: { x: Math.sin(a) * 1.1, y: 0, z: -Math.cos(a) * 1.1 }, to: 1, rong: 0, nhay: true }); $('thuTaiChu').textContent = `Tiếng gõ đang ở ${HUONG[i]}.`;
      for (let k = 0; k < 3 && thu === lan; k++) { const s = ctx.createBufferSource(); s.buffer = b; bo.noi(0, s); s.start(); await new Promise(f => setTimeout(f, k === 2 ? 420 : 190)); }
    }
    if (thu === lan) ngungThu();
  };
  function ngungThu() { if (!thu) return; thu = 0; qt.banRon.delete('tai'); qt.choNghi(); $('thuTai').textContent = 'Nghe thử'; $('thuTaiChu').textContent = CHU_TAI; }
  const CHU_TAI = 'Tai mỗi người mỗi khác. Đeo tai nghe, nghe thử từng cỡ, cỡ nào nghe rõ tiếng ở ngoài đầu và phân biệt được trước với sau thì chọn.';
  $('thuTaiChu').textContent = CHU_TAI;
  $('luuFile').onclick = qt.luuDang;

  // ---- Riêng cho ứng dụng Windows ----
  if (app?.docUngDung) {
    $('riengApp').hidden = false; let ud = {};
    const veUd = m => { ud = m || ud; $('moCung').setAttribute('aria-checked', !!ud.moCung); $('phimNong').setAttribute('aria-checked', !!ud.phimNong); $('phimHong').textContent = ud.hong?.length ? `Phím ${ud.hong.join(', ')} đang có chương trình khác dùng.` : ''; };
    app.docUngDung().then(veUd); for (const k of ['moCung', 'phimNong']) $(k).onclick = async () => veUd(await app.datUngDung({ [k]: !ud[k] }));
    // cửa sổ nhỏ: cùng một trang, giao-dien.css xếp lại theo lớp nho
    const nut = $('thuNho'); nut.hidden = false; nut.onclick = () => app.thuNho();
    app.khiThuNho(co => { document.documentElement.classList.toggle('nho', co); document.body.classList.remove('mo-rong'); const c = co ? 'Mở lại cửa sổ lớn' : 'Thu thành cửa sổ nhỏ'; nut.title = c; nut.setAttribute('aria-label', c); moMenu.dong?.(); qt.thuc(); });
  } else $('riengApp').remove();

  $('moThem').onclick = () => { aside.classList.add('them'); ve(); aside.scrollTop = trang.scrollTop = 0; if (matchMedia('(max-width: 940px), (max-height: 620px)').matches) trang.scrollIntoView({ block: 'start' }); $('themXong').focus({ preventScroll: true }); };
  const dong = () => { if (!aside.classList.contains('them')) return; ngungThu(); aside.classList.remove('them'); $('moThem').focus({ preventScroll: true }); };
  $('themXong').onclick = dong; trang.onkeydown = e => { if (e.key === 'Escape') dong(); };
  BoCham.doiTai(cd.tai); veEq();
  return { ve, veNhip, veNhe, dong };
}
