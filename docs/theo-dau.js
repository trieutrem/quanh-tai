'use strict';
/*
  8D theo hướng đầu: webcam cho biết đầu đang quay về đâu, tiếng xoay ngược lại đúng chừng ấy nên nghe như đứng yên trong phòng.
  Mỗi lần mở Quanh tai phải tự tay bật. Hình thu nhỏ rồi xem ngay trong máy bằng một luồng riêng (nhin-dau.js), không cất, không gửi đi đâu.
*/
function cheTheoDau(qt) {
  const { $, bao } = qt, LECH = 2.2, nay = () => performance.now(); let bat = false, lan = 0, tho = null, day = null, hinh = null, hen = 0, giua = null, mau = [], x = 0, v = 0, lucTin = 0, cho = 0, ban = 0, lucChay = 0, ngu = false, tt = '', doGoc = 0, dem = 0;
  const co = !!navigator.mediaDevices?.getUserMedia && !!window.Worker && !!window.DecompressionStream && matchMedia('(any-pointer: fine)').matches && !qt.laIOS;
  const dangChay = () => qt.xaDang ? qt.xaDang.chay : qt.tab ? !qt.app || !!qt.webTin?.chay : !qt.au.paused, gui = r => qt.may?.gui?.({ dau: r });
  function ve(chu) {
    if (chu !== undefined) tt = chu; $('dauCai').setAttribute('aria-checked', bat); $('dauChu').textContent = bat ? tt : ''; $('dauKhung').hidden = $('dauNut').hidden = !bat; $('dauGiua').disabled = giua === null;
  }
  const veGoc = () => { for (const o of [$('dauHinh'), $('dauNut').querySelector('svg')]) o.style.transform = `rotate(${doGoc.toFixed(1)}deg)`; };

  // Lọc rung: ngồi yên thì giữ thật êm, quay nhanh thì bám sát ngay
  function loc(m, dt) {
    const k = f => { const r = 2 * Math.PI * f * dt; return r / (r + 1); }, v0 = (m - x) / dt; v += (v0 - v) * k(1.2); x += (m - x) * k(.9 + .09 * Math.abs(v)); return x;
  }
  function nhan(t) {
    ban = 0; const n = nay(); cho = Math.max([50, 80, 120][qt.mucNhe()], t.mat * 4); if (!bat) return;                       // máy nào cũng chỉ tốn nhiều nhất một phần tư một nhân
    if (!t.goc) { if (n - lucTin > 1600 && doGoc) { doGoc *= .8; if (Math.abs(doGoc) < .5) doGoc = 0; gui(doGoc * Math.PI / 180); veGoc(); } if (n - lucTin > 2500) ve(T('Chưa thấy mặt bạn. Ngồi vào giữa khung webcam, chỗ có đủ sáng nhé.')); return; }
    const dt = Math.min(.5, Math.max(.02, (n - lucTin) / 1000)); if (n - lucTin > 2500) { x = t.goc.ngang; v = 0; } lucTin = n;
    if (giua === null) { mau.push(t.goc.ngang); dem++; const s = mau.slice(-10).sort((a, b) => a - b); if (s.length < 10 || s[9] - s[0] > 6 && dem < 90) return ve(T('Nhìn thẳng vào màn hình một chút.'));      // đang quay đầu thì đợi ngồi yên rồi mới lấy làm phía trước
      giua = s[s.length >> 1]; x = giua; v = 0; mau = []; bao(T('Xong. Quay đầu thử, tiếng vẫn đứng yên chỗ cũ.')); }
    const g = loc(t.goc.ngang, dt); if (Math.abs(g - giua) < 14) giua += (g - giua) * Math.min(1, dt / 45);                  // ngồi lệch đi dần dần thì phía trước cũng dời theo, chậm nên không nghe ra
    const d = g - giua; doGoc = Math.abs(d) < LECH ? d * Math.abs(d) / LECH : d; gui(doGoc * Math.PI / 180); veGoc(); ve(T('Đang theo hướng đầu bạn.'));
  }
  async function vong(l) {
    if (l !== lan || !bat) return; const n = nay(); if (dangChay()) lucChay = n;
    if (n - lucChay > 120000) { if (!ngu) { ngu = true; day?.getTracks().forEach(t => t.stop()); hinh.srcObject = null; day = null; gui(doGoc = 0); veGoc(); ve(T('Nhạc dừng lâu nên webcam đã tắt. Phát nhạc là tự bật lại.')); } }
    else if (ngu) { ngu = false; try { await moMay(l); } catch (e) { return tat(loi(e)); } if (l !== lan) return; lucTin = nay(); }
    else if (!ban && hinh.readyState >= 2) { ban = n; try { const b = await createImageBitmap(hinh, { resizeWidth: 192, resizeHeight: 144 }); if (l !== lan) return b.close(); tho.postMessage({ hinh: b, luc: n }, [b]); } catch { ban = 0; } } else if (ban && n - ban > 8000) return tat(T('Phần nhìn hướng đầu bị đứng nên đã tắt. Bạn bật lại thử nhé.'));
    hen = setTimeout(vong, ngu ? 1000 : dangChay() || giua === null ? cho : 400, l);
  }
  async function moMay(l) {
    const d = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 30, max: 30 }, facingMode: 'user' } }); if (l !== lan) return d.getTracks().forEach(t => t.stop());
    day = d; d.getVideoTracks()[0].onended = () => { if (day === d && bat) tat(T('Webcam đã ngắt nên phần theo hướng đầu tắt.')); }; hinh ??= Object.assign(document.createElement('video'), { muted: true, playsInline: true }); hinh.srcObject = d; await hinh.play().catch(() => {});
  }
  const loi = e => e?.name === 'NotAllowedError' ? window.top === window ? T('Chưa được phép dùng webcam. Cho phép trong phần quyền của trình duyệt hay của Windows rồi bật lại nhé.') : T('Trang nhúng không được dùng webcam. Mở trang web Quanh tai hoặc ứng dụng nhé.') : e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError' ? T('Máy này chưa có webcam.') : e?.name === 'NotReadableError' ? T('Webcam đang có chương trình khác dùng.') : T('Chưa bật được. Kiểm tra mạng rồi thử lại nhé.');
  async function mo() {
    if (bat) return; const l = ++lan; bat = true; ngu = false; giua = null; mau = []; dem = 0; ban = 0; cho = 60; doGoc = 0; lucTin = lucChay = nay(); ve(T('Đang mở webcam.')); veGoc();
    try {
      await moMay(l); if (l !== lan) return; ve(T('Đang tải phần nhận khuôn mặt, chỉ tải lần đầu.'));
      const k = tho = new Worker('nhin-dau.js'); await new Promise((ok, hong) => { k.onmessage = e => e.data.san ? ok() : hong(new Error(e.data.hong)); k.onerror = e => hong(new Error(e.message)); k.postMessage({ nap: 1 }); }); if (l !== lan) return k.terminate();
      k.onmessage = e => { if (l === lan && e.data.mat !== undefined) nhan(e.data); }; lucTin = lucChay = nay(); vong(l);
    } catch (e) { if (l === lan) tat(loi(e)); }
  }
  function tat(chu) { if (!bat) return; lan++; bat = false; clearTimeout(hen); day?.getTracks().forEach(t => t.stop()); day = null; if (hinh) hinh.srcObject = null; tho?.terminate(); tho = null; doGoc = 0; gui(0); veGoc(); ve(''); if (chu) bao(chu, '', null, 9000); }
  const datGiua = () => { giua = null; mau = []; dem = 0; ve(T('Nhìn thẳng vào màn hình một chút.')); };
  $('dauDong').hidden = !co; $('dauCai').onclick = () => bat ? tat() : mo(); $('dauGiua').onclick = datGiua;
  $('dauNut').onclick = e => moMenu(e.currentTarget, [{ chu: T('Đặt lại phía trước'), lam: datGiua }, { chu: T('Tắt webcam'), lam: () => tat() }], T('8D theo hướng đầu'));
  return { mo, tat, dang: () => bat, goc: () => doGoc, trong: () => ({ giua, x, cho, ngu, tt, co }) };
}
