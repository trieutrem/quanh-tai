'use strict';
/*
  Mở sẵn bài kế. YouTube bắt chờ có khi hơn 10 giây mới chịu phát, nên trong lúc nghe bài này thì tải trước bài sau ở một trang ẩn (main.js, phần "Trang dự bị").
  Ở đây chỉ quyết định tải bài nào và tải lúc nào. Điện thoại nghe qua máy tính thì nhắn máy tính tải hộ.
  Máy đang ở chế độ nhẹ hoặc ít bộ nhớ: chỉ tải khi bài này còn dưới 45 giây, chuyển bài xong thì đóng bớt một trang.
*/
function choMoSan(qt) {
  const { app, cd } = qt; let daGui = '', xin = null, dangHoi = false;
  const it = () => qt.mucNhe() === 2 || navigator.deviceMemory <= 4;     // giữ sẵn hai trang tốn thêm chừng 400 MB
  const gui = b => { const k = b ? b.id : ''; if (k === daGui) return; daGui = k; app ? app.sanKe(b && { ...b, giu: !it() }) : qt.yt().guiSan(b); };
  const cua = b => b?.yt ? { id: b.yt, ten: /^(Bài trên YouTube|-? ?YouTube)?$/.test(b.ten) ? '' : b.ten, caSi: b.caSi || '' } : /^[\w-]{11}$/.test(b?.id) ? { id: b.id, ten: b.ten, caSi: b.kenh || '' } : null;
  async function ke() {                                    // bài sẽ phát sau bài này, chỉ lấy bài YouTube
    const d = qt.dang, x = qt.xaDang, t = qt.tiep;
    if (t.toiLuot()) { await t.nap(d); return cua(t.ke(d)); }
    if (x?.tuThich && t.bat() && t.cuoiThich(x.goc)) { const b = t.gia({ ...x, id: x.goc }); await t.nap(b); return cua(t.ke(b)); }
    if (x) return x.cuaDs ? cua(qt.baiKe()) : x.tuThich ? cua(qt.yt().bang.ke(x.goc, 1)) : null;
    if (!d) return qt.tab ? xin : null;                      // điện thoại đang nghe nhờ máy này, bài kế do điện thoại báo
    if (d.yt && qt.hangDoi.length === 0) { if (d.tam === 'sp') return cua(await qt.sp.ke()); if (d.tam === 'thich') return cua(qt.yt().bang.ke(d.yt, 1)); if (d.tam) return null; }
    return cua(qt.baiKe());
  }
  async function xem() {
    if (dangHoi) return; const x = qt.xaDang, w = qt.webTin, d = qt.dang;
    if (!cd.moSan || qt.khach() || x?.thang || !x && !d && !(qt.tab && xin)) return gui(null);
    const chay = x ? x.chay && !x.dangMo : d && !d.yt ? !qt.au.paused : !!w?.chay, luc = x ? qt.yt().luc() : d && !d.yt ? qt.au.currentTime : w?.luc || 0, dai = x ? x.dai : d && !d.yt ? qt.au.duration : w?.dai || 0;
    if (!chay || luc < (qt.mucNhe() ? 15 : 8) || d?.yt && w && w.id !== d.yt) return;                        // bài này phải chạy êm đã rồi mới lo bài sau
    if (cd.lap === 'mot') return gui(null);
    if (it() && !(dai - luc < 45)) return;
    dangHoi = true; try { const b = await ke(), dangNghe = x?.goc || d?.yt || w?.id; if (qt.dang === d && qt.xaDang === x) gui(b && b.id !== dangNghe ? b : null); } catch { /* lần sau xem lại */ } finally { dangHoi = false; }
  }
  if (app && !app.sanKe) return { xin() {} };
  app?.khiSanDung(() => { daGui = ''; });                  // trang dự bị vừa được dùng hoặc đã đóng
  setInterval(xem, 1500);
  return { xin(b) { xin = b; } };
}
