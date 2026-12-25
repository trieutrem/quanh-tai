'use strict';
/*
  Nút Trở về, Đi tới cạnh nút Tải lại, và màn trang nhạc của ứng dụng Windows.
  Mỗi lần sang màn khác thì ghi lại, hai nút này đi qua lại giữa các màn đã ghi. Đang xem trang nhạc thì đi trong trang đó trước, hết trang mới ra màn khác.
  Trang nhạc do main.js đặt đè lên ô #choWeb, nên ô này nằm đâu, to cỡ nào thì báo cho nó biết.
*/
function cheDieuHuong(qt) {
  const { $, app } = qt, o = $('choWeb'); let lich = [], cho = -1, dangDi = false, web = false, w = { co: false, lui: false, toi: false }, ten = '', cheCu = false;
  const ke = d => { let i = cho + d; while (lich[i] === 'web' && !w.co) i += d; return lich[i] ? i : -1; };
  function ve() {
    $('lichLui').disabled = !(web && w.lui) && ke(-1) < 0; $('lichToi').disabled = !(web && w.toi) && ke(1) < 0;
    const t = web ? `Tải lại trang ${ten || 'này'}` : $('taiLai').classList.contains('moi') ? 'Có bản mới, bấm để tải lại' : 'Tải lại'; $('taiLai').title = t; $('taiLai').setAttribute('aria-label', web ? t : 'Tải lại, lấy bản mới nhất');
  }
  function ghi(k) { if (!dangDi && k !== lich[cho]) { lich = [...lich.slice(0, cho + 1), k].slice(-40); cho = lich.length - 1; } ve(); }
  function di(d) {
    if (web && (d < 0 ? w.lui : w.toi)) return app.diWeb(d < 0 ? 'lui' : 'toi');
    const i = ke(d); if (i < 0) return; cho = i; dangDi = true; const k = lich[i]; if (k === 'web') app.hienWeb(); else if (k === 'nguon') qt.nguon.mo(true); else qt.doiChe(k); dangDi = false; ve();
  }
  $('lichLui').onclick = () => di(-1); $('lichToi').onclick = () => di(1);

  // ---- Màn trang nhạc ----
  const bao = () => { if (!web) return; const r = o.getBoundingClientRect(); app.datO({ x: r.left, y: r.top, width: r.width, height: r.height }); };
  function dongWeb() { if (!web) return; web = false; delete document.body.dataset.web; o.hidden = true; o.style.backgroundImage = ''; $('layTab').removeAttribute('aria-current'); app.datO(null); ve(); }
  function xemChe() { const c = web && !!document.querySelector('dialog[open], .menu'); if (c !== cheCu) { cheCu = c; app.cheWeb(c); if (!c) setTimeout(() => { if (!cheCu) o.style.backgroundImage = ''; }, 300); } }
  if (app?.khiWebMo) {
    app.khiWebMo(t => {
      ten = t.ten || ten; if (!web) { qt.nguon.dong(); web = true; document.body.dataset.web = '1'; o.hidden = false; $('layTab').setAttribute('aria-current', 'true'); qt.boTab(); }
      $('choWebChu').textContent = ten ? `Đang mở ${ten}.` : 'Đang mở trang nhạc.'; ghi('web'); bao(); xemChe();
    });
    app.khiWebLui(t => { w = t; if ((!t.co || t.chieu) && web) { dongWeb(); qt.doiChe(qt.che); } ve(); });
    app.khiWebAnh(u => { if (cheCu) o.style.backgroundImage = `url("${u}")`; });
    app.khiLich(di);
    new ResizeObserver(bao).observe(o); addEventListener('resize', bao);
    const xem = new MutationObserver(xemChe); xem.observe(document.body, { childList: true }); for (const d of document.querySelectorAll('dialog')) xem.observe(d, { attributes: true, attributeFilter: ['open'], childList: true });
    addEventListener('keydown', e => { if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); di(e.key === 'ArrowLeft' ? -1 : 1); } });
  }
  return { ghi, ve, dongWeb, taiWeb() { if (web) app.diWeb('tai'); return web; }, get web() { return web; }, get coWeb() { return w.co; }, get ten() { return ten; } };
}
