'use strict';
/*
  Nút Nghe từ: bấm vào hiện ra các chỗ lấy nhạc. Máy tính thì hiện ngay ở cột bên phải, điện thoại thì là tấm kéo lên từ đáy. Và nút Tải lại: lấy bản mới nhất của trang rồi mở lại.
*/
const HINH_NGUON = {
  yt: '<rect x="2.500" y="5" width="19" height="14" rx="4" class="net"/><path d="M10 9.200v5.600l5-2.800z"/>',
  sp: '<circle cx="12" cy="12" r="9.200" class="net"/><path d="M7.200 9.700c3.300-1 7-.7 9.900.9M7.900 12.700c2.700-.8 5.600-.5 8 .8M8.500 15.500c2.100-.5 4.300-.3 6.200.7" class="net"/>',
  sc: '<path d="M3 13.500v2.500M6 11v5.500M9 8.500v8M12 7.200v9.300h6.200a3.100 3.100 0 0 0 .3-6.200A5.300 5.300 0 0 0 12 7.200" class="net"/>',
  file: '<path d="M9 17.500V6l10-2v11.500" class="net"/><circle cx="6.600" cy="17.500" r="2.400" class="net"/><circle cx="16.600" cy="15.500" r="2.400" class="net"/>',
  pc: '<rect x="3" y="4.500" width="18" height="12" rx="2" class="net"/><path d="M9 20h6M12 16.500V20" class="net"/>',
  dung: '<circle cx="12" cy="12" r="9" class="net"/><rect x="8.500" y="8.500" width="7" height="7" rx="1"/>',
  tab: '<rect x="3" y="4.500" width="18" height="15" rx="2.500" class="net"/><path d="M3 9.500h18M9 4.500v5" class="net"/>',
};
function cheNguon(qt) {
  const { $, app, bao } = qt, dt = matchMedia('(pointer: coarse)').matches, nha = 'Máy tính mở bài giúp';
  // Ghi thẳng cách nghe nào khóa máy vẫn chạy, để người nghe biết trước khi chọn
  const cacNguon = () => {
    if (app) return [
      ...qt.dh.coWeb ? [['tab', `Trở lại ${qt.dh.ten || 'trang nhạc'}`, 'Trang này đang mở', () => app.hienWeb()], ['dung', `Đóng ${qt.dh.ten || 'trang nhạc'}`, 'Nhạc ở trang này cũng dừng', () => qt.tab ? qt.ngungTab() : app.dongWeb()]] : [],
      ['yt', 'YouTube', '8D, không quảng cáo', () => app.chonWeb(0)], ['yt', 'YouTube Music', '8D, không quảng cáo', () => app.chonWeb(1)], ['sp', 'Spotify', 'Nghe 8D, hoặc đưa cả danh sách về đây', () => app.chonWeb(2)],
      ['sc', 'SoundCloud', 'Nghe 8D', () => app.chonWeb(3)], ['tab', 'Zing MP3', 'Nghe 8D', () => app.chonWeb(4)], ['tab', 'NhacCuaTui', 'Nghe 8D', () => app.chonWeb(5)], ['file', 'Nhạc trong máy', 'Chọn file MP3, M4A, FLAC', () => $('file').click()],
    ];
    const may = qt.yt().may(), khoa = dt ? ', khóa máy vẫn nghe' : '';
    if (qt.khach()) return [['yt', 'YouTube', 'Tìm bài rồi xin chủ phòng phát', () => qt.yt().moThang('yt')]];
    const qua = ['pc', dt && !may ? 'Nghe 8D, không quảng cáo' : 'Máy tính của bạn', may === 'noi' ? 'Đang nối' : may ? 'Đã ghép, bấm để nối lại' : dt ? 'Nối với máy tính một lần, khóa máy vẫn nghe' : 'Nghe YouTube 8D, không quảng cáo', () => qt.veChe('yt')];
    return [
      dt && !may && qua,
      ['yt', 'YouTube', may ? `${nha}: 8D, không quảng cáo${khoa}` : dt ? 'Nghe ngay ở đây, có quảng cáo, khóa máy thì dừng' : 'Nghe ngay ở đây', () => qt.yt().moYt()],
      ['sp', 'Spotify', may === 'noi' ? `${nha}: đủ bài, 8D${khoa}` : dt ? 'Mỗi bài nghe được khoảng 30 giây' : 'Đăng nhập Spotify Premium thì nghe đủ bài', () => qt.yt().moThang('sp')],
      ['sc', 'SoundCloud', 'Nghe ngay ở đây', () => qt.yt().moThang('sc')],
      ['file', 'Nhạc trong máy', `8D đầy đủ${khoa}`, () => $('file').click()],
      !(dt && !may) && qua,
      qt.coTab && ['tab', 'Thẻ khác của trình duyệt', 'Lấy tiếng từ trang đang mở, nghe 8D', () => qt.layTab()],
    ].filter(Boolean);
  };
  const cot = document.querySelector('aside'), h = $('hopNguon');
  function dong() { if (!cot.classList.contains('nguon')) return false; cot.classList.remove('nguon'); document.body.classList.remove('co-nguon'); return true; }
  // coDinh: mở lại từ nút Trở về, Đi tới, nên không được đóng khi đang mở sẵn
  function mo(coDinh) {
    if (!dt && coDinh !== true && dong()) return qt.doiChe(qt.che);       // bấm lần nữa thì đóng
    (dt ? h : cot).querySelector('.nguon-ds').replaceChildren(...cacNguon().map(([hinh, ten, phu, lam]) => {
      const li = document.createElement('li'), n = document.createElement('button'), i = document.createElement('span'), t = document.createElement('b'), p = document.createElement('small');
      n.type = 'button'; i.className = 'o-hinh'; i.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${HINH_NGUON[hinh]}</svg>`; t.textContent = ten; p.textContent = phu; n.append(i, t, p); n.onclick = () => { if (dt) h.close(); else if (dong()) qt.doiChe(qt.che); lam(); }; li.append(n); return li;
    })); if (dt) { if (!h.open) h.showModal(); return; }
    if (document.body.classList.contains('co-man')) $('thThu')?.click();
    qt.dh.dongWeb(); qt.dongThem(); cot.classList.add('nguon'); document.body.classList.add('co-nguon'); qt.boTab(); if (!app) $('che-yt').setAttribute('aria-current', 'true'); qt.dh.ghi('nguon'); cot.scrollTop = 0; $('bnTua').focus({ preventScroll: true });
  }
  $('bnDong').onclick = () => { dong(); qt.doiChe(qt.che); }; $('bangNguon').onkeydown = e => { if (e.key === 'Escape') $('bnDong').click(); };
  $('hopNguon').addEventListener('click', e => { if (e.target === $('hopNguon')) $('hopNguon').close(); }); $('hopNguoi').addEventListener('click', e => { if (e.target === $('hopNguoi')) $('hopNguoi').close(); });

  // ---- Tải lại ----
  // GitHub cho trình duyệt giữ file cũ tới mười phút, nên phải xin lại từng file rồi mới mở lại trang
  let dangTai = false;
  async function taiLai() {
    if (dangTai) return; dangTai = true; $('taiLai').classList.add('quay'); bao('Đang lấy bản mới nhất.');
    if (app) { setTimeout(() => app.taiLai ? app.taiLai() : location.reload(), 300); return; }
    const lay = (async () => {
      const chu = await (await fetch('./', { cache: 'reload' })).text(), tep = ['index.html', 'giao-dien.css', ...Array.from(chu.matchAll(/<script src="([\w-]+\.js)"/g), m => m[1])];
      navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {}); await Promise.all(tep.map(t => fetch(t, { cache: 'reload' })));
    })().catch(() => {});
    await Promise.race([lay, new Promise(ok => setTimeout(ok, 8000))]); location.reload();
  }
  $('taiLai').onclick = () => qt.dh.taiWeb() ? undefined : qt.chung().xem() ? bao(qt.khach() ? 'Tải lại thì bạn rời phòng, phải nhập mã vào lại.' : 'Tải lại thì phòng đóng, mọi người phải vào lại bằng mã mới.', 'Tải lại', taiLai) : taiLai();
  // Trang web có bản mới thì nút Tải lại hiện chấm. Ứng dụng Windows có dòng báo cập nhật riêng.
  const BAN = document.querySelector('meta[name=ban]')?.content; let lucXem = Date.now();
  async function xemMoi() {
    if (Date.now() - lucXem < 6e5 || document.hidden) return; lucXem = Date.now();
    const m = /<meta name="ban" content="([\d.]+)"/.exec(await fetch('index.html', { cache: 'no-cache' }).then(r => r.ok ? r.text() : '').catch(() => ''))?.[1];
    if (m && m !== BAN && !$('taiLai').classList.contains('moi')) { $('taiLai').classList.add('moi'); $('taiLai').title = 'Có bản mới, bấm để tải lại'; bao('Quanh tai có bản mới.', 'Tải lại', $('taiLai').onclick, 12000); }
  }
  if (!app && window.top === window && /^https?:$/.test(location.protocol)) { document.addEventListener('visibilitychange', xemMoi); setInterval(xemMoi, 6e5 + 5000); }
  return { mo, dong };
}
