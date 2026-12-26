'use strict';
/*
  Nút Nghe từ: bấm vào hiện ra các chỗ lấy nhạc. Máy tính là bảng giữa màn hình, điện thoại là tấm kéo lên từ đáy. Và nút Tải lại: lấy bản mới nhất của trang rồi mở lại.
*/
const HINH_NGUON = {
  yt: '<rect x="2.500" y="5" width="19" height="14" rx="4" class="net"/><path d="M10 9.200v5.600l5-2.800z"/>',
  sp: '<circle cx="12" cy="12" r="9.200" class="net"/><path d="M7.200 9.700c3.300-1 7-.7 9.900.9M7.900 12.700c2.700-.8 5.600-.5 8 .8M8.500 15.500c2.100-.5 4.300-.3 6.200.7" class="net"/>',
  sc: '<path d="M3 13.500v2.500M6 11v5.500M9 8.500v8M12 7.200v9.300h6.200a3.100 3.100 0 0 0 .3-6.200A5.300 5.300 0 0 0 12 7.200" class="net"/>',
  file: '<path d="M9 17.500V6l10-2v11.500" class="net"/><circle cx="6.600" cy="17.500" r="2.400" class="net"/><circle cx="16.600" cy="15.500" r="2.400" class="net"/>',
  pc: '<rect x="3" y="4.500" width="18" height="12" rx="2" class="net"/><path d="M9 20h6M12 16.500V20" class="net"/>',
  web: '<circle cx="12" cy="12" r="9" class="net"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" class="net"/>',
  dt: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.500" class="net"/><path d="M10.500 18.500h3" class="net"/>',
  dung: '<circle cx="12" cy="12" r="9" class="net"/><rect x="8.500" y="8.500" width="7" height="7" rx="1"/>',
  tab: '<rect x="3" y="4.500" width="18" height="15" rx="2.500" class="net"/><path d="M3 9.500h18M9 4.500v5" class="net"/>',
};
const hinhTrang = ten => /youtube/i.test(ten) ? 'yt' : /spotify/i.test(ten) ? 'sp' : /soundcloud/i.test(ten) ? 'sc' : 'web', svgNguon = hinh => `<svg viewBox="0 0 24 24" aria-hidden="true">${HINH_NGUON[hinh]}</svg>`;
function cheNguon(qt) {
  const { $, app, bao } = qt, dt = matchMedia('(pointer: coarse)').matches;
  // Ghi thẳng cách nghe nào khóa máy vẫn chạy, để người nghe biết trước khi chọn
  const cacNguon = () => {
    if (app) return [
      ...qt.dh.coWeb && !qt.dh.web ? [[hinhTrang(qt.dh.ten), T`Trở lại ${qt.dh.ten || T('trang nhạc')}`, T('Trang này đang mở'), () => app.hienWeb()]] : [], ...qt.dh.coWeb ? [['dung', T`Đóng ${qt.dh.ten || T('trang nhạc')}`, T('Nhạc ở trang này cũng dừng'), () => { app.dongSp?.(); qt.tab ? qt.ngungTab() : app.dongWeb(); }]] : [],
      ['yt', 'YouTube', T('8D, không quảng cáo'), () => app.chonWeb(0)], ['yt', 'YouTube Music', T('8D, không quảng cáo'), () => app.chonWeb(1)], ['sp', 'Spotify', T('Bấm bài nào phát bài đó, có 8D'), () => app.chonWeb(2)],
      ['sc', 'SoundCloud', T('Nghe 8D'), () => app.chonWeb(3)], ['tab', 'Zing MP3', T('Nghe 8D'), () => app.chonWeb(4)], ['tab', 'NhacCuaTui', T('Nghe 8D'), () => app.chonWeb(5)], ['web', T('Nghe từ web'), T('Trang bất kỳ, nghe 8D'), hoiWeb], ['file', T('Nhạc trong máy'), T('Chọn file MP3, M4A, FLAC'), () => { if (qt.dh.web) qt.doiChe(qt.che); $('file').click(); }],
      ['dt', T('Nghe trên điện thoại'), T('Đủ bài, 8D, khóa máy vẫn nghe'), () => qt.yt().choDt()],
    ];
    const may = qt.yt().may();
    if (qt.khach()) return [['yt', 'YouTube', T('Tìm bài rồi xin chủ phòng phát'), () => qt.yt().moThang('yt')]];
    const qua = ['pc', dt && !may ? T('Nghe 8D, không quảng cáo') : T('Máy tính của bạn'), may === 'noi' ? T('Đang nối') : may ? T('Đã ghép, bấm để nối lại') : dt ? T('Nối với máy tính một lần') : T('Nghe YouTube 8D, không quảng cáo'), () => qt.veChe('yt')];
    return [
      ['yt', 'YouTube', may === 'noi' ? T('8D, không quảng cáo') : dt ? T('Mở ngay, có quảng cáo') : T('Nghe ngay ở đây'), () => qt.yt().moYt()],
      ['sp', 'Spotify', may === 'noi' ? T('Đủ bài, 8D') : dt ? T('Mở ngay, mỗi bài khoảng 30 giây') : T('Có Premium thì nghe đủ bài'), () => qt.yt().moThang('sp')],
      ['sc', 'SoundCloud', may === 'noi' && dt ? T('Nghe 8D') : T('Nghe ngay ở đây'), () => qt.yt().moThang('sc')],
      qua,
      ['file', T('Nhạc trong máy'), T('8D đầy đủ'), () => $('file').click()],
      qt.coTab ? ['web', T('Nghe từ web'), T('Lấy tiếng từ một thẻ khác'), () => qt.layTab()] : qt.yt().moLink && ['web', T('Nghe từ web'), T('Dán link bài hát'), hoiWeb],
    ].filter(Boolean);
  };
  const h = $('hopNguon'), ds = h.querySelector('.nguon-ds');
  function mo() {
    veBang(false); ds.replaceChildren(...cacNguon().map(([hinh, ten, phu, lam]) => {
      const li = document.createElement('li'), n = document.createElement('button'), i = document.createElement('span'), t = document.createElement('b'), p = document.createElement('small');
      n.type = 'button'; i.className = 'o-hinh'; i.innerHTML = svgNguon(hinh); t.textContent = ten; p.textContent = phu; n.append(i, t, p); n.onclick = () => { if (lam !== hoiWeb) h.close(); lam(); }; li.append(n); return li;
    })); if (!h.open) h.showModal();
  }
  // Nghe từ web: ứng dụng thì mở được trang bất kỳ, trang web trên điện thoại thì chỉ nhận link của ba nơi có khung phát
  function veBang(web) { ds.hidden = web; $('nguonWeb').hidden = !web; $('nguonTua').textContent = web ? T('Nghe từ web') : T('Nghe từ'); }
  function hoiWeb() { veBang(true); $('nwChu').textContent = app ? T('Gõ địa chỉ trang nhạc, dán link, hoặc gõ thứ cần tìm.') : T('Dán link YouTube, Spotify hoặc SoundCloud.'); $('nwO').placeholder = app ? 'nhac.vn' : 'https://'; $('nwO').value = ''; $('nwO').focus(); }
  function moWeb() { const c = $('nwO').value.trim(); if (!c) return $('nwO').focus(); h.close(); app ? app.moDiaChi(c) : qt.yt().moLink(c); }
  $('nwMo').onclick = moWeb; $('nwO').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); moWeb(); } }; $('nwLui').onclick = () => { veBang(false); ds.querySelector('button')?.focus(); };
  $('hopNguon').addEventListener('click', e => { if (e.target === $('hopNguon')) $('hopNguon').close(); }); $('hopNguoi').addEventListener('click', e => { if (e.target === $('hopNguoi')) $('hopNguoi').close(); });

  // ---- Tải lại ----
  // GitHub cho trình duyệt giữ file cũ tới mười phút, nên phải xin lại từng file rồi mới mở lại trang
  let dangTai = false;
  async function taiLai() {
    if (dangTai) return; dangTai = true; $('taiLai').classList.add('quay'); bao(T('Đang lấy bản mới nhất.'));
    if (app) { setTimeout(() => app.taiLai ? app.taiLai() : location.reload(), 300); return; }
    const lay = (async () => {
      const chu = await (await fetch('./', { cache: 'reload' })).text(), tep = ['index.html', 'giao-dien.css', ...Array.from(chu.matchAll(/<script src="([\w-]+\.js)"/g), m => m[1])];
      navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {}); await Promise.all(tep.map(t => fetch(t, { cache: 'reload' })));
    })().catch(() => {});
    await Promise.race([lay, new Promise(ok => setTimeout(ok, 8000))]); location.reload();
  }
  $('taiLai').onclick = () => qt.dh.taiWeb() ? undefined : qt.chung().xem() ? bao(qt.khach() ? T('Tải lại thì bạn rời phòng, phải nhập mã vào lại.') : T('Tải lại thì phòng đóng, mọi người phải vào lại bằng mã mới.'), T('Tải lại'), taiLai) : taiLai();
  // Trang web có bản mới thì nút Tải lại hiện chấm. Ứng dụng Windows có dòng báo cập nhật riêng.
  const BAN = document.querySelector('meta[name=ban]')?.content; let lucXem = Date.now();
  async function xemMoi() {
    if (Date.now() - lucXem < 6e5 || document.hidden) return; lucXem = Date.now();
    const m = /<meta name="ban" content="([\d.]+)"/.exec(await fetch('index.html', { cache: 'no-cache' }).then(r => r.ok ? r.text() : '').catch(() => ''))?.[1];
    if (m && m !== BAN && !$('taiLai').classList.contains('moi')) { $('taiLai').classList.add('moi'); $('taiLai').title = T('Có bản mới, bấm để tải lại'); bao(T('Quanh tai có bản mới.'), T('Tải lại'), $('taiLai').onclick, 12000); }
  }
  if (!app && window.top === window && /^https?:$/.test(location.protocol)) { document.addEventListener('visibilitychange', xemMoi); setInterval(xemMoi, 6e5 + 5000); }
  return { mo };
}
