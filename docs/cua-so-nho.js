'use strict';
/*
  Cửa sổ nhỏ ở trang web (ứng dụng Windows có cửa sổ nhỏ riêng, xem dong-goi/main.js).
  Trình duyệt chỉ cho đưa một thẻ video ra ngoài, nên ở đây vẽ bài đang nghe lên một tấm hình, biến nó thành video rồi đưa ra.
  Trang YouTube chiếu từ máy tính đã là video sẵn thì đưa thẳng. Nút phát, dừng, đổi bài trong cửa sổ nhỏ do mediaSession ở ung-dung.js lo.
*/
function cuaSoNho(qt) {
  const { $ } = qt, v = document.createElement('video'), cv = document.createElement('canvas'), R = 640, C = 360, IOS = 'picture-in-picture', nghe = [];
  const kieuIOS = !document.pictureInPictureEnabled && !!v.webkitSupportsPresentationMode?.(IOS), duoc = window.top === window && (!!document.pictureInPictureEnabled || kieuIOS) && !!cv.captureStream;
  const dang = o => document.pictureInPictureElement === o || o.webkitPresentationMode === IOS;
  cv.width = R; cv.height = C; v.muted = true; v.playsInline = true; let g = null, hen = 0, anh = null, anhU = '';

  function xuong(chu, w, toiDa) {                          // ngắt chữ thành nhiều dòng cho vừa bề ngang
    const ds = ['']; for (const t of chu.split(/\s+/)) { const c = `${ds.at(-1)} ${t}`.trim(); if (g.measureText(c).width <= w || !ds.at(-1)) ds[ds.length - 1] = c; else if (ds.length < toiDa) ds.push(t); else { ds[ds.length - 1] += '…'; break; } }
    return ds;
  }
  // Đĩa nhạc đeo tai nghe: bên trái xanh, bên phải đỏ, chấm sáng là nơi tiếng đang bay tới
  function ve() {
    const u = $('bia').hidden ? '' : $('bia').dataset.u || '', url = /^(https:|blob:)/.test(u) ? u : ''; if (url !== anhU) { anhU = url; anh = null; if (url) { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => { if (anhU === url) anh = i; }; i.src = url; } }
    const x = 176, y = 172, r = 82, V = 128, p = qt.may?.viTri?.()[0] || { x: 0, z: -1 }, dai = +$('tua').max || 1, luc = qt.lucBai(), co = !$('tua').disabled || dai > 1;
    g.fillStyle = '#43163f'; g.fillRect(0, 0, R, C); g.lineCap = 'round';
    g.lineWidth = 3; g.strokeStyle = '#8b5784'; g.beginPath(); g.arc(x, y, V, 0, 7); g.stroke();
    g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#713369'; g.fill(); g.clip(); if (anh) { const k = Math.max(2 * r / anh.width, 2 * r / anh.height), w = anh.width * k, h = anh.height * k; g.drawImage(anh, x - w / 2, y - h / 2, w, h); } g.restore();
    if (!anh) { g.fillStyle = '#fbeaf0'; g.font = '700 74px Signika, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText([...$('ten').textContent][0] || 'Q', x, y + 5); }
    g.lineWidth = 10; g.strokeStyle = '#fbeaf0'; g.beginPath(); g.arc(x, y, r + 9, Math.PI * 1.14, Math.PI * 1.86); g.stroke();
    for (const [b, m] of [[-1, '#6fc3ff'], [1, '#ff6b5e']]) { g.fillStyle = m; g.beginPath(); g.roundRect(x + b * (r + 8) - 13, y - 32, 26, 64, 12); g.fill(); }
    if (qt.cd.bat && !qt.xaDang?.thang) { const X = x + p.x * V, Y = y + p.z * V; g.fillStyle = '#43163f'; g.beginPath(); g.arc(X, Y, 21, 0, 7); g.fill(); g.fillStyle = '#fbeaf0'; g.beginPath(); g.arc(X, Y, 15, 0, 7); g.fill(); }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fbeaf0'; g.font = '700 38px Signika, "Segoe UI", sans-serif';
    const d = xuong($('ten').textContent, 268, 3); let Y = 150 - (d.length - 1) * 22; for (const t of d) { g.fillText(t, 344, Y, 272); Y += 44; }
    g.fillStyle = '#e6c6de'; g.font = '500 27px Signika, "Segoe UI", sans-serif'; const cs = $('caSi').textContent; if (cs) g.fillText(xuong(cs, 268, 1)[0], 344, Y, 272);
    if (co) { g.fillStyle = '#7d4a77'; g.beginPath(); g.roundRect(0, C - 12, R, 12, 0); g.fill(); g.fillStyle = '#fbeaf0'; g.fillRect(0, C - 12, R * Math.min(1, luc / dai), 12); }
  }
  function tat() { clearInterval(hen); hen = 0; v.srcObject?.getTracks().forEach(t => t.stop()); v.srcObject = null; }
  let san = null;
  const sua = () => hen ? san : san = (async () => {        // dựng sẵn từ lúc chạm vào nút, để lúc bấm xong là mở được ngay
    g ??= cv.getContext('2d'); ve(); v.srcObject = cv.captureStream(); hen = setInterval(ve, 120);
    const co = v.readyState ? null : new Promise(ok => { v.addEventListener('loadedmetadata', ok, { once: true }); setTimeout(ok, 2500); }); ve(); v.play().catch(() => {}); await co;   // chưa có khung hình đầu tiên thì trình duyệt chưa cho mở
  })();
  const doi = () => { if (!dang(v)) tat(); for (const f of nghe) f(); };
  const theo = o => { if (o.dataset.pip) return; o.dataset.pip = 1; for (const k of ['enterpictureinpicture', 'leavepictureinpicture', 'webkitpresentationmodechanged']) o.addEventListener(k, doi); };
  async function mo(o = v) {
    theo(o); if (dang(o)) return thoi();
    try { if (o === v) await sua(); if (kieuIOS) o.webkitSetPresentationMode(IOS); else await o.requestPictureInPicture(); }
    catch (e) { if (o === v) tat(); qt.bao(e?.name === 'NotAllowedError' ? 'Điện thoại đang chặn cửa sổ nhỏ. Vào cài đặt của trình duyệt, bật Hình trong hình rồi thử lại.' : 'Chưa mở được cửa sổ nhỏ. Phát nhạc rồi bấm lại nhé.'); }
  }
  function thoi() { if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {}); else if (v.webkitPresentationMode === IOS) v.webkitSetPresentationMode('inline'); }
  const nut = $('thuNho'); nut.hidden = !duoc; nut.onpointerdown = () => { if (!dang(v)) sua(); }; nut.onclick = () => mo();
  nut.onpointerleave = () => setTimeout(() => { if (!dang(v)) tat(); }, 4000);
  return { duoc, dang, mo, thoi, khiDoi: f => nghe.push(f) };
}
