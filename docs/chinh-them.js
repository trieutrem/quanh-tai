'use strict';
/*
  Trang Chỉnh thêm: chỉnh âm năm dải, chọn cỡ tai, bay theo nhịp, các bài to đều nhau, nối bài. Trong ứng dụng Windows còn có phím tắt và mở cùng máy.
*/
const KIEU_AM = {
  phang: [T('Như bản gốc'), [0, 0, 0, 0, 0]], bass: [T('Bass sâu'), [7, 3, 0, 0, 1]], trong: [T('Trong trẻo'), [-1, -2, 0, 3, 5]],
  giong: [T('Rõ giọng hát'), [-3, -1, 3, 4, 0]], am: [T('Ấm, dịu'), [3, 2, 0, -2, -4]], soi: [T('Sôi động'), [5, 1, -2, 2, 5]],
};
function cheChinhThem(qt) {
  const { $, cd, luu, app, toDay, bao } = qt, trang = $('chinhThem'), aside = trang.parentElement, DAI = [T('Trầm sâu'), T('Trầm'), T('Giữa'), T('Cao'), T('Rất cao')], HZ = ['60 Hz', '250 Hz', '1 kHz', '4 kHz', '12 kHz'];
  $('eq').innerHTML = DAI.map((t, i) => `<div><label for="eq${i}" class="hai-dau"><span>${t} <small>${HZ[i]}</small></span><output id="eq${i}-o"></output></label><input id="eq${i}" type="range" min="-12" max="12" step="1"></div>`).join('');
  $('kieuAm').innerHTML = [...Object.entries(KIEU_AM).map(([k, [t]]) => `<option value="${k}">${t}</option>`), `<option value="" disabled>${T('Tự chỉnh')}</option>`].join('');
  $('coTai').innerHTML = Object.entries(KIEU_TAI).map(([k, v]) => `<label><input type="radio" name="coTai" value="${k}"><span>${v.ten}</span></label>`).join('');
  const datEq = eq => { cd.eq = eq; qt.may?.datEq(eqGop(cd)); veEq(); luu(); };
  DAI.forEach((_, i) => { $(`eq${i}`).oninput = e => datEq(cd.eq.map((v, j) => j === i ? +e.target.value : v)); });
  $('kieuAm').onchange = e => datEq([...KIEU_AM[e.target.value][1]]);
  $('coTai').onchange = e => { cd.tai = e.target.value; qt.may?.datTai(cd.tai); BoCham.doiTai(cd.tai); luu(); };
  $('taiNghe').replaceChildren(...Object.entries(TAI_NGHE).map(([k, v]) => new Option(v.ten, k))); $('taiNghe').onchange = e => { cd.taiNghe = e.target.value; datEq(cd.eq); };
  function veEq() {
    cd.eq.forEach((v, i) => { const o = $(`eq${i}`), c = v ? `${v > 0 ? '+' : ''}${v} dB` : '0'; o.value = v; $(`eq${i}-o`).textContent = c; o.setAttribute('aria-valuetext', c); toDay(o); });
    $('kieuAm').value = Object.keys(KIEU_AM).find(k => String(KIEU_AM[k][1]) === String(cd.eq)) || '';
  }
  const cong = (id, k, lam) => { $(id).onclick = () => { cd[k] = !cd[k]; ve(); lam?.(); luu(); }; };
  cong('nhip', 'nhip', () => { qt.doBai(qt.dang); qt.theoNhip(); }); cong('deu', 'deu', () => { qt.doBai(qt.dang); qt.datTo(); });
  cong('cao', 'cao', () => { qt.doBai(qt.dang); qt.theoNhip(); }); cong('lien', 'lien', () => qt.doBai(qt.dang));
  $('noi').oninput = e => { cd.noi = +e.target.value; ve(); luu(); };
  function veNhip() {
    const d = qt.dang, n = d?.do?.nhip, c = !cd.nhip ? '' : qt.tab || qt.xaDang ? T('Nhạc từ web thì không đo nhịp được, tiếng bay theo thanh Một vòng.') : !d ? T('Phát một bài để đo nhịp.') : d.do === undefined ? T('Đang đo nhịp.') : n ? T`Bài này khoảng ${Math.round(n)} nhịp mỗi phút, một vòng ${thapPhan(qt.giayBay().toFixed(1))} giây.` : T('Không nghe ra nhịp đều ở bài này, tiếng bay theo thanh Một vòng.');
    if ($('nhipChu').textContent !== c) $('nhipChu').textContent = c;
    const s = d?.do?.cao, e = !cd.cao || qt.tab || qt.xaDang || !d?.do ? '' : s?.length ? T`Bài này có cao trào ở ${s.slice(0, 5).map(x => `${Math.floor(x[0] / 60)}:${String(Math.floor(x[0] % 60)).padStart(2, '0')}`).join(', ')}.` : s ? T('Bài này to đều từ đầu tới cuối nên không có đoạn bung ra.') : '';
    if ($('caoChu').textContent !== e) $('caoChu').textContent = e;
  }
  function ve() {
    veEq(); veNhip(); veNhe(); $('taiNghe').value = cd.taiNghe; for (const k of ['nhip', 'deu', 'cao', 'lien']) $(k).setAttribute('aria-checked', cd[k]);
    $('coTai').querySelector(`[value=${cd.tai}]`).checked = true;
    $('noi').value = cd.noi; $('noi-o').textContent = cd.noi ? T`${cd.noi} giây` : T('tắt'); toDay($('noi'));
  }
  function veNhe() { $('nhe').value = cd.nhe; $('nheChu').textContent = cd.nhe === 'sieu' ? T('Tắt sân khấu, vòng bay, lớp kính và mọi hiệu ứng. Nhạc, 8D và lời vẫn chạy như thường.') : cd.nhe === 'tu' ? T`Máy này đang ${[T('chạy đủ hình'), T('giảm bớt hình'), T('ở mức nhẹ nhất')][qt.mucNhe()]}.` + (qt.pin ? ' ' + T('Đang dùng pin nên giảm thêm một mức.') : '') : ''; }
  $('nhe').onchange = e => { cd.nhe = e.target.value; cd.mucTu = -1; luu(); qt.datMuc(); };
  $('noiKhung').hidden = qt.laIOS;

  // Nghe thử cỡ tai: tiếng gõ đi một vòng quanh đầu, vừa nghe vừa đọc xem nó đang ở đâu
  let bo = null, thu = 0;
  const HUONG = [T('trước mặt'), T('chếch bên phải'), T('bên phải'), T('sau lưng, bên phải'), T('sau lưng'), T('sau lưng, bên trái'), T('bên trái'), T('chếch bên trái'), T('trước mặt')];
  $('thuTai').onclick = async () => {
    if (thu) return ngungThu(); const lan = thu = Math.random(); qt.dungNhac(); qt.banRon.add('tai'); $('thuTai').textContent = T('Dừng nghe thử'); await qt.moMay(); const { ctx } = qt; if (thu !== lan) return;
    if (!bo) { const ra = ctx.createGain(); ra.gain.value = .9; ra.connect(qt.may.volume); bo = new BoCham(ctx, 1, PHONG.phong, ra); }
    const n = 48000 * .16, b = ctx.createBuffer(1, n, 48000), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const t = i / 48000; d[i] = (Math.sin(2 * Math.PI * 820 * t) * .45 + Math.sin(2 * Math.PI * 2100 * t) * .25) * Math.exp(-t * 55) + (Math.random() - .5) * 1.3 * Math.exp(-t * 95); }
    for (let i = 0; i < HUONG.length && thu === lan; i++) {
      const a = i * Math.PI / 4; bo.dat(0, { p: { x: Math.sin(a) * 1.1, y: 0, z: -Math.cos(a) * 1.1 }, to: 1, rong: 0, nhay: true }); $('thuTaiChu').textContent = T`Tiếng gõ đang ở ${HUONG[i]}.`;
      for (let k = 0; k < 3 && thu === lan; k++) { const s = ctx.createBufferSource(); s.buffer = b; bo.noi(0, s); s.start(); await new Promise(f => setTimeout(f, k === 2 ? 420 : 190)); }
    }
    if (thu === lan) ngungThu();
  };
  function ngungThu() { if (!thu) return; thu = 0; qt.banRon.delete('tai'); qt.choNghi(); $('thuTai').textContent = T('Nghe thử'); $('thuTaiChu').textContent = ''; }
  $('luuFile').onclick = qt.luuDang;

  // ---- Riêng cho ứng dụng Windows ----
  if (app?.docUngDung) {
    let ud = {};
    const veUd = m => { ud = m || ud; $('moCung').setAttribute('aria-checked', !!ud.moCung); $('phimNong').setAttribute('aria-checked', !!ud.phimNong); $('phimHong').textContent = ud.hong?.length ? T`Phím ${ud.hong.join(', ')} đang có chương trình khác dùng.` : ''; };
    app.docUngDung().then(veUd); for (const k of ['moCung', 'phimNong']) $(k).onclick = async () => veUd(await app.datUngDung({ [k]: !ud[k] }));
    // Discord: công tắc, mã ứng dụng, và dòng cho biết đã nối được chưa
    const TT = { duoc: T('Đã nối. Bạn bè thấy bài bạn đang nghe trên hồ sơ của bạn.'), dangNoi: T('Đang nối với Discord.'), chuaMo: T('Chưa thấy Discord. Mở ứng dụng Discord trên máy này, Quanh tai tự nối lại.'), saiMa: T('Discord không nhận mã này. Bạn chép lại Application ID nhé.'), thieuMa: T('Dán Application ID vào ô trên để bắt đầu.') };
    const veDc = d => { const o = ud.discord = { ...ud.discord, ...d }; $('discordCai').setAttribute('aria-checked', !!o.bat); $('discordMaO').hidden = !o.bat || o.san; if (document.activeElement !== $('discordMa')) $('discordMa').value = o.ma || ''; $('discordChu').textContent = !o.bat ? '' : o.san && o.tt === 'saiMa' ? T('Discord chưa nhận Quanh tai. Tắt hẳn Discord, mở lại rồi bật lại công tắc này nhé.') : TT[o.tt] || ''; clearInterval(veDc.h); if (o.bat) veDc.h = setInterval(qt.baoBai, 5000); };
    app.docUngDung().then(u => { if (u.discord) veDc(u.discord); }); app.khiDiscord?.(tt => veDc({ tt })); const datDc = async d => { ud = await app.datUngDung({ discord: d }); veDc(ud.discord); qt.baoBai(); };
    $('discordCai').onclick = () => datDc({ bat: !ud.discord?.bat }); $('discordMa').onchange = () => { const m = $('discordMa').value.replace(/\D/g, ''); $('discordMa').blur(); if (m && !/^\d{17,20}$/.test(m)) return veDc({ tt: 'saiMa' }); datDc({ ma: m }); }; $('discordMa').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('discordMa').onchange(); } }; $('discordMo').onclick = () => app.moDiscord();
    // cửa sổ nhỏ: cùng một trang, giao-dien.css xếp lại theo lớp nho
    const nut = $('thuNho'); nut.hidden = false; nut.onclick = () => app.thuNho();
    app.khiThuNho(co => { document.documentElement.classList.toggle('nho', co); document.body.classList.remove('mo-rong'); const c = co ? T('Mở lại cửa sổ lớn') : T('Thu thành cửa sổ nhỏ'); nut.title = c; nut.setAttribute('aria-label', c); moMenu.dong?.(); qt.thuc(); });
  }

  $('moThem').onclick = () => { aside.classList.add('them'); ve(); aside.scrollTop = trang.scrollTop = 0; if (matchMedia('(max-width: 940px), (max-height: 620px)').matches) trang.scrollIntoView({ block: 'start' }); $('themXong').focus({ preventScroll: true }); };
  const dong = () => { if (!aside.classList.contains('them')) return; aside.classList.remove('them'); $('moThem').focus({ preventScroll: true }); };
  $('themXong').onclick = dong; trang.onkeydown = e => { if (e.key === 'Escape') dong(); };
  BoCham.doiTai(cd.tai); veEq();
  return { ve, veNhip, veNhe, dong, ngungThu };
}
