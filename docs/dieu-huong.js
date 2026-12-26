'use strict';
/*
  Nút Trở về, Đi tới cạnh nút Tải lại, và màn trang nhạc của ứng dụng Windows.
  Trang nhạc còn mở mà đang ở màn khác thì hiện thêm nút nhỏ giữa phía dưới (#veLai) để quay về đó.
  Mỗi lần sang màn khác thì ghi lại, hai nút này đi qua lại giữa các màn đã ghi. Đang xem trang nhạc thì đi trong trang đó trước, hết trang mới ra màn khác.
  Trang nhạc do main.js đặt đè lên ô #choWeb, nên ô này nằm đâu, to cỡ nào thì báo cho nó biết.
*/
function cheDieuHuong(qt) {
  const { $, app } = qt, o = $('choWeb'); let lich = [], cho = -1, dangDi = false, web = false, w = { co: false, lui: false, toi: false }, ten = '', cheCu = false, rieng = null, daXem = false;   // rieng: { ten, con(), lam } trang YouTube máy tính chiếu sang điện thoại, nghe-youtube.js đặt
  const ke = d => { let i = cho + d; while (lich[i] === 'web' && !w.co) i += d; return lich[i] ? i : -1; };
  function veLui() {
    const r = web ? null : w.co && daXem && !w.chieu ? { ten, lam: () => app.hienWeb() } : rieng?.con() ? rieng : null, n = $('veLai'), chu = r ? T`Trở lại ${r.ten || T('trang nhạc')}` : '';
    if (r && n.lastChild.textContent !== chu) { n.firstChild.innerHTML = svgNguon(hinhTrang(r.ten)); n.lastChild.textContent = chu; } n.onclick = r && (() => r.lam()); n.hidden = !r; document.body.classList.toggle('co-lui', !!r);
  }
  function ve() {
    veLui();
    $('lichLui').disabled = !(web && w.lui) && ke(-1) < 0; $('lichToi').disabled = !(web && w.toi) && ke(1) < 0;
    const t = web ? T`Tải lại trang ${ten || T('này')}` : $('taiLai').classList.contains('moi') ? T('Có bản mới, bấm để tải lại') : T('Tải lại'); $('taiLai').title = t; $('taiLai').setAttribute('aria-label', web ? t : T('Tải lại, lấy bản mới nhất'));
  }
  function ghi(k) { if (!dangDi && k !== lich[cho]) { lich = [...lich.slice(0, cho + 1), k].slice(-40); cho = lich.length - 1; } ve(); }
  function di(d) {
    if (web && (d < 0 ? w.lui : w.toi)) return app.diWeb(d < 0 ? 'lui' : 'toi');
    const i = ke(d); if (i < 0) return; cho = i; dangDi = true; const k = lich[i]; k === 'web' ? app.hienWeb() : qt.doiChe(k); dangDi = false; ve();
  }
  $('lichLui').onclick = () => di(-1); $('lichToi').onclick = () => di(1);

  // ---- Màn trang nhạc ----
  const bao = () => { if (!web) return; const r = o.getBoundingClientRect(); app.datO({ x: r.left, y: r.top, width: r.width, height: r.height }); };
  function dongWeb() { if (!web) return; web = false; delete document.body.dataset.web; o.hidden = true; o.style.backgroundImage = ''; $('layTab').removeAttribute('aria-current'); app.datO(null); ve(); }
  function xemChe() { const c = web && !!document.querySelector('dialog[open], .menu'); if (c !== cheCu) { cheCu = c; app.cheWeb(c); if (!c) setTimeout(() => { if (!cheCu) o.style.backgroundImage = ''; }, 300); } }
  if (app?.khiWebMo) {
    app.khiWebMo(t => {
      ten = t.ten || ten; daXem = true; if (!web) { web = true; document.body.dataset.web = '1'; o.hidden = false; $('layTab').setAttribute('aria-current', 'true'); qt.boTab(); }
      $('choWebChu').textContent = ten ? T`Đang mở ${ten}.` : T('Đang mở trang nhạc.'); ghi('web'); bao(); xemChe();
    });
    app.khiWebLui(t => { w = t; if (!t.co) daXem = false; else if (t.ten && !t.chieu) ten = t.ten; if ((!t.co || t.chieu) && web) { dongWeb(); qt.doiChe(qt.che); } ve(); });
    app.khiWebAnh(u => { if (cheCu) o.style.backgroundImage = `url("${u}")`; });
    app.khiLich(di);
    new ResizeObserver(bao).observe(o); addEventListener('resize', bao);
    const xem = new MutationObserver(xemChe); xem.observe(document.body, { childList: true }); for (const d of document.querySelectorAll('dialog')) xem.observe(d, { attributes: true, attributeFilter: ['open'], childList: true });
    addEventListener('keydown', e => { if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); di(e.key === 'ArrowLeft' ? -1 : 1); } });
  }
  return { ghi, ve, dongWeb, datLui(r) { rieng = r; ve(); }, taiWeb() { if (web) app.diWeb('tai'); return web; }, get web() { return web; }, get coWeb() { return w.co; }, get ten() { return ten; } };
}
