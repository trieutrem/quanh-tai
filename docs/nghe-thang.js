'use strict';
/*
  Nghe thẳng ở trang web, không cần máy tính: YouTube, Spotify, SoundCloud mở bằng khung phát chính chủ của họ, nằm ngay trong trang.
  Khung phát là của trang khác nên Quanh tai không lấy được tiếng ra: kiểu nghe này không có 8D, quảng cáo do bên họ, khóa máy thì YouTube dừng.
  Muốn 8D, không quảng cáo, khóa máy vẫn nghe thì nối với máy tính (nghe-youtube.js).

  Danh sách nhạc lấy từ các bảng xếp hạng của YouTube, tên bài hỏi YouTube từng bài rồi nhớ lại. Tìm theo tên: đang nối máy tính thì nhờ máy tính tìm.
  Không có máy tính thì YouTube đòi khóa, chủ trang điền vào khoa-youtube.json ở trang web, khuôn { "khoa": "...", "dang_nhap": "...apps.googleusercontent.com" }.
  khoa để tìm bài, dang_nhap để người nghe đăng nhập nick của họ (xem playlist, bài đã thích, kênh theo dõi). Chưa điền thì tìm trong các bảng nhạc đã có, hoặc mở YouTube tìm rồi dán link.
*/
const laSoundCloud = s => /^(https?:\/\/)?((www|m|on)\.)?soundcloud\.com\//i.test(String(s).trim());

function ngheThang(qt, { bang, sangMay, doi }) {
  const { $, bao } = qt, man = $('thang'), duoc = window.top === window && /^https?:$/.test(location.protocol), nghi = ms => new Promise(f => setTimeout(f, ms));
  const BANG = { viet: [T('Nhạc Việt'), 'PL4fGSI1pDJn4bRKr6tjRWaGlqRg_zY_is'], mv: [T('MV hôm nay'), 'PL4fGSI1pDJn57DkisEwlIpcs9FAt5yudJ'], the: [T('Quốc tế'), 'PL4fGSI1pDJn6puJdseH2Rt9sMvt9E2M4i'], lofi: ['Lofi', 'PL6NdkXsPL07KN01gH2vucrHCEyyNmVEx4'] };
  const NHA = {
    yt: { ten: 'YouTube', go: T('Tên bài hoặc link'), tim: c => `https://www.youtube.com/results?search_query=${encodeURIComponent(c)}` },
    sp: { ten: 'Spotify', go: T('Dán link Spotify'), tim: c => `https://open.spotify.com/search/${encodeURIComponent(c)}`, trang: 'https://open.spotify.com/', san: [['37i9dQZEVXbLdGSmz6xilI', 'Top 50 - Vietnam'], ['37i9dQZF1DX0F4i7Q9pshJ', 'Hot Hits Vietnam'], ['37i9dQZF1DX4g8Gs5nUhpp', T('V-Pop Không Thể Thiếu')], ['37i9dQZF1DXcBWIGoYBM5M', 'Today’s Top Hits'], ['37i9dQZEVXbMDoHDwVN2tF', 'Top 50 - Global'], ['37i9dQZF1DWWQRwui0ExPn', 'lofi beats']].map(([id, ten]) => ({ uri: `spotify:playlist:${id}`, link: `https://open.spotify.com/playlist/${id}`, ten, loai: T('Danh sách') })) },
    sc: { ten: 'SoundCloud', go: T('Dán link SoundCloud'), tim: c => `https://soundcloud.com/search?q=${encodeURIComponent(c)}`, trang: 'https://soundcloud.com/', san: [{ uri: 'https://api.soundcloud.com/playlists/1782750867', link: 'https://soundcloud.com/lofi_girl/sets/peaceful-piano-music-to-focus', ten: 'Peaceful Piano', loai: 'Lofi Girl' }] },
  };
  const NICK = { tl: T('Đã thích'), pl: T('Playlist của tôi'), dk: T('Kênh theo dõi') };          // các mục chỉ có khi đăng nhập
  const LOAI = { track: T('Bài hát'), album: 'Album', playlist: T('Danh sách'), artist: T('Nghệ sĩ'), episode: T('Tập podcast'), show: 'Podcast' };

  let nho = { ten: {}, ds: {}, tim: [], sp: [], sc: [], anh: {}, nick: {}, chan: [] }, henLuu = 0;
  try { const c = JSON.parse(localStorage.getItem('quanhtai.thang')); for (const k in nho) if (c?.[k] && Array.isArray(c[k]) === Array.isArray(nho[k])) nho[k] = c[k]; } catch { /* bỏ qua */ }
  const luu = () => { clearTimeout(henLuu); henLuu = setTimeout(() => {
    const t = Object.entries(nho.ten); if (t.length > 1500) nho.ten = Object.fromEntries(t.slice(-1200));
    try { localStorage.setItem('quanhtai.thang', JSON.stringify(nho)); } catch { /* bỏ qua */ }
  }, 600); };

  // x: bài YouTube đang nghe, cùng khuôn với bài nghe qua máy tính. nh: khung Spotify hay SoundCloud đang mở. che: '' là đóng, 'to' là cả màn hình, 'nho' là thu xuống đáy.
  // x và nh có phong: true là đang nghe theo chủ phòng (nghe-chung.js).
  let lenhLuc = 0, tk = null, nickDs = null, pl = null, plCho = null, choCue = null, x = null, nh = null, che = '', nguon = 'yt', muc = 'viet', hang = [], dan = null, kq = null, chuLoc = '', chuKq = '', lan = 0, henNhac = 0, lienHong = 0, khoaDs = '', vuaRaNgoai = false;
  const hongBai = new Set();

  // ================= Khung YouTube =================
  const nap = src => nap[src] ??= new Promise((ok, hong) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete nap[src]; s.remove(); hong(new Error(src)); }; document.head.append(s); });
  function layPl() {
    return plCho ??= (async () => {
      await nap('https://www.youtube.com/iframe_api'); for (let i = 0; !window.YT?.Player && i < 100; i++) await nghi(100);
      $('thHinh').innerHTML = '<div id="thYt"></div>';
      return pl = await new Promise((ok, hong) => {
        const p = new YT.Player('thYt', { width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, hl: 'vi', origin: location.origin }, events: { onReady: () => { p.setVolume?.(Math.round(qt.cd.volume * 100)); ok(p); }, onStateChange: e => trangThai(e.data), onError: e => loi(e.data) } });
        setTimeout(hong, 15000, new Error('cham'));
      });
    })().catch(() => { plCho = null; chuKq = T('Chưa mở được YouTube. Kiểm tra mạng rồi bấm lại.'); veChu(); return null; });
  }
  function trangThai(s) {
    if (s === 5) return choCue?.(); const v = pl?.getVideoData?.() || {};
    if (s === 1) {
      if (toc !== 1) pl.setPlaybackRate?.(toc); clearTimeout(henNhac); $('thNhac').hidden = true; lienHong = 0;
      if (x?.dangMo && v.video_id === x.truoc && x.truoc !== x.id) return;
      if (!x || v.video_id && v.video_id !== x.id) {      // người nghe bấm thẳng trong khung của YouTube
        if (qt.khach()) { pl.pauseVideo(); return x || bao(T('Đang nghe chung thì bài do chủ phòng chọn. Bấm vào một bài trong danh sách để xin chủ phòng phát.')); } if (x?.cuaDs) qt.boTheo(); if (!x) hang = dsNay();
        x = moiX({ id: v.video_id, ten: v.title, kenh: v.author });
      }
      if (v.title && CHUA(x.ten)) { x.ten = v.title; x.caSi = v.author || x.caSi; }
      if (v.title && !nho.ten[x.id]) { nho.ten[x.id] = [v.title, v.author || '']; luu(); }
      x.chay = true; x.dangMo = false; qt.dungMayNay(); dungNhung();
    } else if (!x) return;
    else if (s === 2) { if (x.phong && x.chay && !x.dangMo && !document.hidden && performance.now() - lenhLuc > 1500) qt.chung().khachDung(); x.chay = x.dangMo; }
    else if (s === 0) { if (x.dangMo) return; x.chay = false; ve(); return x.phong ? undefined : hetBai(); }
    ve();
  }
  const CHUA = tenTam, moiX = (b, them) => ({ id: b.id, goc: b.id, ten: b.ten || T('Đang mở bài'), caSi: b.kenh || 'YouTube', anh: biaSp(b.anh), chay: true, dangMo: true, luc: 0, dai: 0, moc: performance.now(), tin: null, thang: true, cuaDs: false, ...them });
  const moNgoai = id => window.open(`https://www.youtube.com/watch?v=${id}`, '_blank', 'noopener');
  function loi(ma) {
    if (choCue) return choCue('hong'); if (!x) return;
    const { id, cuaDs, tuChay, phong } = x; hongBai.add(id); x.chay = x.dangMo = false; clearTimeout(henNhac); $('thNhac').hidden = true; ve();
    if (phong) return bao(T('YouTube không cho phát bài này ở đây. Bạn chờ bài sau nhé.'));
    if (cuaDs ? qt.hongYt() : tuChay && ++lienHong < 4) return cuaDs || sang(1);
    if ((ma === 101 || ma === 150) && !nho.chan.includes(id)) { nho.chan = [...nho.chan, id].slice(-200); luu(); }      // lần sau khỏi bày bài này ra
    bao(ma === 101 || ma === 150 ? T('Chủ bài này không cho phát ở trang khác.') : ma === 100 ? T('Bài này đã bị gỡ khỏi YouTube.') : T('YouTube chưa mở được bài này.'), T('Mở ở YouTube'), () => moNgoai(id), 9000);
  }
  function hetBai() {
    if (x.cuaDs) return qt.keTiep(true); if (qt.hen().hetBai()) return qt.hen().xong();
    if (qt.cd.lap === 'mot') { tua(0); return lam('chay'); } sang(1);
  }
  function sang(d) {
    let i = hang.findIndex(b => b.id === x?.id) + d; while (hang[i] && (hongBai.has(hang[i].id) || nho.ten[hang[i].id] === 0)) i += d;
    if (hang[i]) return phat(hang[i], hang, false, true); if (d < 0) return tua(0); const n = x;
    (n && !n.phong && qt.tiep.bat() ? qt.tiep.tu(n, () => x === n) : Promise.resolve(false)).then(co => co || x !== n || bao(T('Hết danh sách rồi.')));
  }
  // h: phát theo danh sách nào ở đây. cuaDs: theo danh sách phát của mình, ung-dung.js lo bài kế.
  // o.phong: chủ phòng đang phát bài này. o.luc: vào ngay giây đó.
  async function phat(b, h, cuaDs = false, tuChay = false, o = {}) {
    if (!b?.id) return; if (qt.khach() && !o.phong) return qt.chung().xinYt(b.ten ? b : { ...bai(b.id), ...b, ten: nho.ten[b.id]?.[0] || '' });
    if (!o.phong && !cuaDs && !tuChay && sangMay.co()) { const t = nho.ten[b.id]; if (che) $('thTat').click(); return sangMay.tiep({ id: b.id, ten: b.ten || t?.[0], caSi: b.kenh || t?.[1] }, o.luc || 0); }   // đang nối máy tính thì máy tính phát: 8D, không quảng cáo
    qt.dungMayNay(); sangMay.dung(); dungNhung(); if (!cuaDs) qt.boTheo(); hang = h || [b];
    const n = x = moiX(b, { cuaDs, tuChay, truoc: x?.id, phong: !!o.phong }), t = nho.ten[b.id]; if (t && CHUA(n.ten)) [n.ten, n.caSi] = t;
    if (nguon !== 'yt') datNguon('yt'); hien(o.phong && che !== 'to' || !che && cuaDs ? 'nho' : che || 'to'); $('thNhac').hidden = true; ve();
    const p = await layPl(); if (!p) { if (x === n) thoi(); return; } if (x !== n) return;
    p.loadVideoById({ videoId: b.id, startSeconds: Math.max(0, o.luc || 0) }); clearTimeout(henNhac);
    henNhac = setTimeout(() => { if (x === n && n.dangMo) $('thNhac').hidden = false; }, 4000);      // iPhone đòi chạm vào khung một lần đầu mới cho ra tiếng. Lúc chạy quảng cáo cũng rơi vào đây.
  }
  // Khung YouTube chỉ nhận vài mức tốc độ, mức nó không có thì nó tự lấy mức gần nhất
  let toc = 1; const datToc = v => { if (v !== toc) { toc = v; pl?.setPlaybackRate?.(v); } };
  function lam(viec) {
    lenhLuc = performance.now(); if (!x) return lamNh(viec); if (viec === 'nexttrack') return sang(1); if (viec === 'previoustrack') return x.luc > 4 ? tua(0) : sang(-1);
    if (!pl || !x.dai && hongBai.has(x.id)) return; viec === 'chay' ? pl.playVideo() : pl.pauseVideo();
  }
  function tua(s) { lenhLuc = performance.now(); if (!x && nh?.dk) { nh.luc = s; nh.moc = performance.now(); nh.loai === 'sp' ? nh.dk.seek(s) : nh.dk.seekTo(s * 1000); return qt.veLuc(); } if (!x || !pl) return; pl.seekTo(s, true); x.luc = s; x.moc = performance.now(); qt.veLuc(); }
  function thoi() { clearTimeout(henNhac); $('thNhac').hidden = true; if (!x) return; x = null; pl?.stopVideo?.(); if (che === 'nho' && !nh?.chay) hien(''); ve(); }
  setInterval(() => {
    if (!x) { if (nh?.chay && che === 'nho') qt.veLuc(); return; } if (x.dangMo || !pl) return; const dai = pl.getDuration?.() || 0, moi = !x.dai !== !dai;
    x.luc = pl.getCurrentTime?.() || 0; x.dai = dai; x.moc = performance.now(); moi ? qt.veThanh() : che === 'nho' && qt.veLuc();
    if (x.chay && !x.cuaDs && !x.phong && dai && dai - x.luc < 60 && hang.at(-1)?.id === x.id && qt.tiep.bat()) qt.tiep.nap(qt.tiep.gia(x));      // sắp hết bài cuối: lấy sẵn bài cùng kiểu
    if (x.chay && x.luc > 3 && dai && x.daNho !== x.id) { x.daNho = x.id; bang.nhoQua(x); if (x.cuaDs) qt.nhoDai(x.id, dai); if (muc === 'qua') veDs(); }
  }, 500);

  // ================= Danh sách và tên bài =================
  const hopLe = id => /^[\w-]{11}$/.test(id), bai = id => ({ id, ten: nho.ten[id]?.[0] || '', kenh: nho.ten[id]?.[1] || '', dai: '' });
  // Khung YouTube trả danh sách chậm một nhịp, phải gọi hai lần mới ra đúng danh sách vừa xin. Chỉ đọc lúc không có bài nào đang mở.
  let hangDoc = Promise.resolve();
  const docDs = ma => hangDoc = hangDoc.then(async () => {
    const p = await layPl(); if (!p || x) return null; let hong = false;
    for (let i = 0; i < 2; i++) { await new Promise(ok => { const h = setTimeout(ok, 5000); choCue = k => { clearTimeout(h); hong ||= k === 'hong'; ok(); }; p.cuePlaylist({ list: ma, listType: 'playlist' }); }); choCue = null; if (x || hong) return null; }
    await nghi(60); const d = p.getPlaylist?.(); return Array.isArray(d) && d.length ? d.filter(hopLe) : null;
  }).catch(() => null);
  // Dãy bài YouTube ghép cho bài id, đọc bằng một khung riêng để không động vào bài đang phát. Dãy này lẫn bài khác tiếng nên đưa bài cùng thứ chữ lên trước.
  const chuViet = s => /[\u3131-\u318e\uac00-\ud7a3]/.test(s) ? 'han' : /[\u3040-\u30ff]/.test(s) ? 'nhat' : /[\u4e00-\u9fff]/.test(s) ? 'trung' : /[\u0e00-\u0e7f]/.test(s) ? 'thai' : /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(s.normalize('NFC')) ? 'viet' : '';
  async function giong(id) {
    if (!await layPl()) return null; const o = document.createElement('div'); o.className = 'khung-doc'; o.setAttribute('aria-hidden', 'true'); o.append(document.createElement('div')); document.body.append(o); let p, ids = [];
    try {
      let xong = null; p = await new Promise((ok, hong) => { const p = new YT.Player(o.firstChild, { width: 200, height: 200, playerVars: { playsinline: 1, origin: location.origin }, events: { onReady: () => ok(p), onStateChange: e => e.data === 5 && xong?.(), onError: () => xong?.() } }); setTimeout(hong, 12000, new Error('cham')); });
      for (let i = 0; i < 2; i++) { await new Promise(ok => { xong = ok; setTimeout(ok, 5000); p.cuePlaylist({ list: `RD${id}`, listType: 'playlist' }); }); await nghi(500); }
      ids = (p.getPlaylist?.() || []).filter(i => hopLe(i) && i !== id && !nho.chan.includes(i)).slice(0, 30);
    } catch { return null; } finally { try { p?.destroy(); } catch { /* khung chưa kịp mở */ } o.remove(); }
    const ten = i => nho.ten[i] ? nho.ten[i] : nho.ten[i] === 0 ? null : fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${i}`)}`, { signal: AbortSignal.timeout?.(8000) }).then(r => r.ok ? r.json() : null).then(j => j && (nho.ten[i] = [String(j.title), String(j.author_name || '')])).catch(() => null);
    const [goc, ...cac] = await Promise.all([id, ...ids].map(ten)), k = chuViet((goc || [x?.ten || '']).join(' ')); luu();
    const ds = ids.map((i, n) => cac[n] && { id: i, ten: cac[n][0], kenh: cac[n][1], dai: '' }).filter(Boolean), cung = b => chuViet(`${b.ten} ${b.kenh}`) === k; return [...ds.filter(cung), ...ds.filter(b => !cung(b))].slice(0, 20);
  }
  // Trang có khóa thì hỏi thẳng YouTube: ra ngay cả tên bài, và bỏ được những bài mà chủ không cho phát ở trang khác
  async function docApi(ma) {
    if (!(await layKhoa()).khoa) return null;
    const d = await hoiYt('playlistItems', { part: 'snippet', playlistId: ma, maxResults: '50' }), ds = (d.items || []).map(i => i.snippet).filter(s => hopLe(s?.resourceId?.videoId) && s.videoOwnerChannelTitle).map(s => [s.resourceId.videoId, s.title, s.videoOwnerChannelTitle.replace(/ - Topic$/, '')]); if (!ds.length) return null;
    const v = await hoiYt('videos', { part: 'status', id: ds.map(b => b[0]).join() }).catch(() => null), cam = new Set((v?.items || []).filter(i => i.status?.embeddable === false).map(i => i.id));
    return ds.filter(b => !cam.has(b[0])).map(([id, ten, kenh]) => { nho.ten[id] = [ten, kenh]; return id; });
  }
  let dangDoc = false;
  async function docBang() {
    const moi = k => Date.now() - nho.ds[k]?.luc < 12 * 36e5, k0 = muc;
    if (BANG[k0] && !moi(k0)) { const ids = await docApi(BANG[k0][1]).catch(() => null); if (ids?.length) { nho.ds[k0] = { luc: Date.now(), ids }; luu(); if (muc === k0) { veChu(); veDs(); } } }
    if ((await layKhoa()).khoa && moi(k0)) { if (muc === k0 && !x && nguon === 'yt') { const p = await layPl(), dau = dsNay()[0]; if (p && !x && dau && !p.getVideoData?.()?.video_id) p.cueVideoById(dau.id); } return; }      // mục khác thì bấm tới mới hỏi
    if (dangDoc || x) return; dangDoc = true; let coMoi = false;
    for (const k of [muc, ...Object.keys(BANG)]) if (BANG[k] && !(Date.now() - nho.ds[k]?.luc < 12 * 36e5)) {
      const ids = await docDs(BANG[k][1]); if (ids) { nho.ds[k] = { luc: Date.now(), ids }; coMoi = true; luu(); if (muc === k) veDs(); } else if (x || !pl) break;
    }
    dangDoc = false; veChu(); if (!x && pl && (coMoi || !pl.getVideoData?.()?.video_id)) { const dau = dsNay().find(b => nho.ten[b.id] !== 0); if (dau && nguon === 'yt') pl.cueVideoById(dau.id); }
  }
  const choTen = new Set(); let dangTen = 0, henVe = 0;
  const xinTen = id => { if (nho.ten[id] === undefined) { choTen.add(id); hoiTen(); } };
  function hoiTen() {
    while (dangTen < 6 && choTen.size) {
      const [id] = choTen; choTen.delete(id); dangTen++;
      fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`).then(r => r.ok ? r.json() : [400, 401, 403, 404].includes(r.status) ? 0 : Promise.reject(r.status)).then(j => {
        nho.ten[id] = j ? [String(j.title), String(j.author_name || '')] : 0; luu(); vaDong(id); if (x?.id === id && CHUA(x.ten) && j) { [x.ten, x.caSi] = nho.ten[id]; ve(); }
        if (chuLoc) { clearTimeout(henVe); henVe = setTimeout(loc, 250); }
      }).catch(() => {}).finally(() => { dangTen--; hoiTen(); });
    }
  }
  const nhin = new IntersectionObserver(ds => { for (const e of ds) if (e.isIntersecting) { nhin.unobserve(e.target); xinTen(e.target.dataset.id); } }, { root: $('thCuon'), rootMargin: '500px' });
  function vaDong(id) {
    for (const li of $('thDs').children) if (li.dataset.id === id) { const t = nho.ten[id]; if (!t) { li.hidden = true; continue; } const m = li.firstChild; if (!m.querySelector('b').textContent) { const b = bai(id); m.querySelector('b').textContent = b.ten; m.querySelector('small').textContent = b.kenh; Object.assign(li.bai, b); } }
  }
  const dsNay = () => NICK[muc] ? nickDs?.[muc]?.bai || [] : muc === 'thich' || muc === 'qua' ? bang.kho()[muc] : muc === 'kq' ? kq || [] : muc === 'dan' ? (dan?.ids || []).map(bai) : (nho.ds[muc]?.ids || []).filter(id => !nho.chan.includes(id)).map(bai);
  function veDs() {
    if (!che) return; const o = $('thDs');
    if (nguon !== 'yt') { const ds = [...nho[nguon], ...NHA[nguon].san.filter(m => !nho[nguon].some(n => n.uri === m.uri))], khoa = nguon + JSON.stringify(ds.map(m => m.uri)); if (khoa !== khoaDs) { khoaDs = khoa; o.replaceChildren(...ds.map(dongNhung)); } for (const li of o.children) li.classList.toggle('dang', li.dataset.uri === nh?.uri); return; }
    if (NICK[muc] && nickDs?.[muc]?.muc) { const ds = nickDs[muc].muc, khoa = muc + ds.map(m => m.ma).join(); if (khoa !== khoaDs) { khoaDs = khoa; o.replaceChildren(...ds.map(dongMuc)); } return; }
    const ds = dsNay(), khoa = muc + JSON.stringify(ds.map(b => b.id));
    if (khoa !== khoaDs) {
      khoaDs = khoa; nhin.disconnect();
      o.replaceChildren(...ds.map(b => { const li = bang.dong(b, () => x?.id === b.id ? lam(x.chay && !x.dangMo ? 'dung' : 'chay') : phat(b, dsNay())); li.bai = b; li.hidden = nho.ten[b.id] === 0; if (!b.ten) nhin.observe(li); return li; }));
    }
    for (const li of o.children) { const co = li.dataset.id === x?.id; li.classList.toggle('dang', co); co ? li.firstChild.setAttribute('aria-current', 'true') : li.firstChild.removeAttribute('aria-current'); }
  }

  // ================= Tìm bài, dán link =================
  let khoaCho = null;
  const layKhoa = () => khoaCho ??= fetch('khoa-youtube.json', { cache: 'no-cache', signal: AbortSignal.timeout?.(5000) }).then(r => r.ok ? r.json() : null).then(j => ({ khoa: /^[\w-]{20,80}$/.test(j?.khoa || '') ? j.khoa : '', nick: /^[\w-]{10,90}\.apps\.googleusercontent\.com$/.test(j?.dang_nhap || '') ? j.dang_nhap : '' })).catch(() => { khoaCho = null; return { khoa: '', nick: '' }; });
  const coTk = () => !!tk && tk.het > Date.now() + 30000;
  // Đã đăng nhập thì hỏi bằng quyền của người nghe, chưa thì bằng khóa của trang
  async function hoiYt(viec, t) {
    const { khoa } = await layKhoa(), n = coTk() ? tk : null, r = await fetch(`https://www.googleapis.com/youtube/v3/${viec}?${new URLSearchParams(n ? t : { ...t, key: khoa })}`, n ? { headers: { Authorization: `Bearer ${n.ma}` } } : {});
    if (r.ok) return r.json(); if (r.status === 401 && n === tk) { tk = null; veNick(); }
    throw (await r.json().catch(() => null))?.error?.errors?.[0]?.reason || String(r.status);
  }
  const giai = s => new DOMParser().parseFromString(String(s || ''), 'text/html').body.textContent;
  async function timKhoa(chu) {
    const cu = nho.tim.find(t => t[0] === chu.toLowerCase() && Date.now() - t[1] < 3 * 864e5); if (cu) return cu[2];
    const hoi = hoiYt, d = await hoi('search', { part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '25', regionCode: 'VN', relevanceLanguage: 'vi', q: chu });
    const ds = (d.items || []).filter(i => hopLe(i.id?.videoId)).map(i => ({ id: i.id.videoId, ten: giai(i.snippet.title), kenh: giai(i.snippet.channelTitle), dai: '' }));
    const v = ds.length ? await hoi('videos', { part: 'contentDetails', id: ds.map(b => b.id).join() }).catch(() => null) : null;
    for (const i of v?.items || []) { const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(i.contentDetails?.duration || ''), b = ds.find(b => b.id === i.id); if (m && b) b.dai = qt.gio((+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)); }
    nho.tim = [[chu.toLowerCase(), Date.now(), ds], ...nho.tim.filter(t => t[0] !== chu.toLowerCase())].slice(0, 30); luu(); return ds;
  }
  const tron = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
  // Chưa có khóa thì tìm trong các bảng nhạc, Yêu thích, Đã nghe và các bài YouTube đã cất
  function loc() {
    if (!chuLoc || muc !== 'kq') return; const tu = tron(chuLoc).split(/\s+/).filter(Boolean), co = new Map();
    for (const b of [...bang.kho().thich, ...bang.kho().qua, ...qt.ds.filter(b => b.yt).map(b => ({ id: b.yt, ten: b.ten, kenh: b.caSi, dai: b.dai ? qt.gio(b.dai) : '' })), ...Object.keys(nho.ten).map(bai)]) if (b.ten && !co.has(b.id) && tu.every(t => tron(`${b.ten} ${b.kenh}`).includes(t))) co.set(b.id, b);
    kq = [...co.values()].slice(0, 60); chuKq = kq.length ? T('Đây là các bài khớp trong những bảng nhạc có sẵn.') : choTen.size || dangTen ? T('Đang tìm trong các bảng nhạc.') : T('Các bảng nhạc ở đây chưa có bài này.'); veChu(); veDs();
  }
  async function tim() {
    const chu = $('thTim').value.trim(); if (!chu) return $('thTim').focus(); $('thTim').blur();
    if (docLinkYT(chu) || laSpotify(chu) || laSoundCloud(chu) || /https?:\/\//.test(chu)) { $('thTim').value = ''; return moLink(chu); }
    if (nguon !== 'yt' && sangMay.co()) datNguon('yt');      // máy tính tìm được theo tên và phát đủ bài
    if (nguon !== 'yt') { chuKq = ''; $('thNgoai').href = NHA[nguon].tim(chu); $('thNgoai').textContent = T`Tìm “${chu}” trên ${NHA[nguon].ten}`; $('thNgoai').hidden = false; return veChu(); }
    const l = ++lan; muc = 'kq'; kq = null; chuLoc = ''; chuKq = T('Đang tìm.'); $('thNgoai').hidden = true; veMuc(); $('thCuon').scrollTop = 0;
    let vi = ''; const pc = await sangMay.tim(chu); if (l !== lan) return;                     // đang nối máy tính thì máy tính tìm hộ, không tốn lượt nào
    if (pc) { kq = pc; chuKq = pc.length ? '' : T('Không thấy bài nào. Thử gõ tên khác xem.'); return veMuc(); }
    const { khoa } = await layKhoa(); if (l !== lan) return;
    if (khoa || coTk()) try { const d = await timKhoa(chu); if (l !== lan) return; kq = d; chuKq = d.length ? '' : T('Không thấy bài nào. Thử gõ tên khác xem.'); return veMuc(); } catch (e) { if (l !== lan) return; vi = /quota|rateLimit|429/i.test(e) ? T('Hôm nay trang đã dùng hết lượt tìm. ') : ''; }
    $('thNgoai').href = NHA.yt.tim(chu); $('thNgoai').textContent = T`Tìm “${chu}” trên YouTube`; $('thNgoai').hidden = false;
    chuLoc = chu; for (const k in BANG) nho.ds[k]?.ids.forEach(xinTen); loc(); if (vi) { chuKq = vi + chuKq; veChu(); }
  }
  async function moLink(s) {
    const l = (/(https?:\/\/[^\s<>"]+|spotify:\w+:\w+)/i.exec(s) || [s])[0].trim(), y = docLinkYT(l); vuaRaNgoai = false; $('thDan').classList.remove('chinh'); $('thDan').classList.add('phu');
    if (y?.id || y?.ds) {
      if (qt.khach()) { if (!y.id) return bao(T('Đang nghe chung thì xin từng bài thôi, chưa xin cả danh sách được.')); return phat({ id: y.id }); }
      if (nguon !== 'yt') datNguon('yt'); hien('to'); let ids = null;
      if (y.ds && !/^(WL|LL)/.test(y.ds)) { thoi(); chuKq = T('Đang mở danh sách.'); veChu(); ids = await docDs(y.ds); chuKq = ''; if (ids) { dan = { ids }; muc = 'dan'; veMuc(); } else if (!y.id) { veChu(); return bao(T('Chưa mở được danh sách này. Danh sách riêng tư thì không mở được ở đây.')); } }
      return phat(bai(y.id || ids[0]), ids ? ids.map(bai) : null);
    }
    if (laSpotify(l) || laSoundCloud(l)) {
      if (qt.khach()) return bao(T('Đang nghe chung thì chỉ xin được bài YouTube. Bài Spotify, SoundCloud do chủ phòng mở.'));
      datNguon(laSpotify(l) ? 'sp' : 'sc'); hien('to'); chuKq = T('Đang mở link.'); veChu(); const m = await docNhung(l); chuKq = ''; veChu();
      if (!m) return bao(T`Chưa mở được link này. Xem lại link, hoặc bài đang để riêng tư trên ${NHA[nguon].ten}.`);
      nho[nguon] = [m, ...nho[nguon].filter(n => n.uri !== m.uri)].slice(0, 30); luu(); return moNhung(m);
    }
    bao(T('Đây chưa phải link YouTube, Spotify hay SoundCloud.'));
  }
  $('thDan').onclick = async () => {
    let s = ''; try { s = await navigator.clipboard.readText(); } catch { $('thTim').focus(); return bao(T('Giữ ngón tay vào ô tìm rồi chọn Dán nhé.')); }
    s.trim() ? moLink(s) : bao(T('Chưa chép link nào. Ở YouTube hay Spotify, bấm Chia sẻ rồi chọn Sao chép liên kết.'));
  };

  // ================= Đăng nhập YouTube =================
  // Cửa sổ đăng nhập là của Google, trang này không thấy mật khẩu. Google trả về giấy phép chỉ xem, dùng được một giờ, chỉ nằm trong bộ nhớ của trang này.
  const QUYEN = 'https://www.googleapis.com/auth/youtube.readonly'; let oDang = null;
  async function sanDangNhap() {
    const { nick } = await layKhoa(); if (!nick || oDang) return;
    try {
      await nap('https://accounts.google.com/gsi/client');
      oDang = google.accounts.oauth2.initTokenClient({ client_id: nick, scope: QUYEN, callback: coNick, error_callback: e => e?.type !== 'popup_closed' && bao(T('Chưa mở được cửa sổ đăng nhập. Cho phép trang này mở cửa sổ mới rồi thử lại.')) });
    } catch { /* mạng chặn thì thôi, vẫn nghe được */ } veNick();
  }
  async function coNick(t) {
    if (!t?.access_token || google.accounts.oauth2.hasGrantedAllScopes && !google.accounts.oauth2.hasGrantedAllScopes(t, QUYEN)) return bao(T('Chưa đăng nhập được. Lúc Google hỏi, bạn để dấu chọn ở dòng xem tài khoản YouTube nhé.'));
    tk = { ma: t.access_token, het: Date.now() + (+t.expires_in || 3600) * 1000 }; nickDs = {};
    try { nho.nick = { ten: String((await hoiYt('channels', { part: 'snippet', mine: 'true' })).items?.[0]?.snippet?.title || 'YouTube').slice(0, 60) }; } catch (e) { return loiNick(e); }
    luu(); muc = 'tl'; veNick(); veMuc(); docNick('tl'); bao(T`Đã đăng nhập ${nho.nick.ten}.`);
  }
  const loiNick = e => { bao(/accessNotConfigured|insufficient|forbidden/i.test(e) ? T('Google chưa cho trang này xem danh sách YouTube của bạn.') : /quota|rateLimit/i.test(e) ? T('Hôm nay trang đã dùng hết lượt hỏi YouTube.') : T('Chưa lấy được danh sách từ YouTube. Thử lại sau nhé.')); veNick(); };
  const doiDai = s => { const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s || ''); return m ? qt.gio((+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)) : ''; };
  async function docNick(k) {
    const n = nickDs; if (!coTk() || !n || n[k]) return; const g = n[k] = { cho: true }; veChu();
    try {
      if (k === 'tl') g.bai = ((await hoiYt('videos', { part: 'snippet,contentDetails', myRating: 'like', maxResults: '50' })).items || []).filter(i => hopLe(i.id)).map(i => ({ id: i.id, ten: i.snippet.title, kenh: i.snippet.channelTitle, dai: doiDai(i.contentDetails?.duration) }));
      else if (k === 'pl') g.muc = ((await hoiYt('playlists', { part: 'snippet,contentDetails', mine: 'true', maxResults: '50' })).items || []).map(i => ({ ma: i.id, ten: i.snippet.title, phu: T`${i.contentDetails?.itemCount ?? 0} bài`, anh: i.snippet.thumbnails?.medium?.url }));
      else g.muc = ((await hoiYt('subscriptions', { part: 'snippet', mine: 'true', maxResults: '50', order: 'alphabetical' })).items || []).map(i => ({ ma: `UU${String(i.snippet.resourceId?.channelId).slice(2)}`, ten: i.snippet.title, phu: T('Bài mới của kênh'), anh: i.snippet.thumbnails?.default?.url }));
    } catch (e) { delete n[k]; loiNick(e); }
    g.cho = false; if (muc === k) { veChu(); veDs(); }
  }
  // Mở một playlist hay một kênh thành danh sách bài
  async function moMuc(m) {
    const l = ++lan; chuKq = T('Đang mở danh sách.'); veChu();
    try {
      const d = await hoiYt('playlistItems', { part: 'snippet', playlistId: m.ma, maxResults: '50' }), ids = []; if (l !== lan) return;
      for (const { snippet: s } of d.items || []) { const id = s?.resourceId?.videoId; if (hopLe(id) && s.videoOwnerChannelTitle) { ids.push(id); nho.ten[id] = [s.title, s.videoOwnerChannelTitle.replace(/ - Topic$/, '')]; } }
      luu(); chuKq = ids.length ? '' : T('Danh sách này chưa có bài nào mở được.'); if (ids.length) { dan = { ids, ten: m.ten.slice(0, 24) }; muc = 'dan'; veMuc(); $('thCuon').scrollTop = 0; } else veChu();
    } catch (e) { if (l === lan) { chuKq = ''; veChu(); loiNick(e); } }
  }
  function dongMuc(m) {
    const li = document.createElement('li'), nut = document.createElement('button'), anh = new Image(), ten = document.createElement('b'), phu = document.createElement('small');
    anh.alt = ''; anh.loading = 'lazy'; anh.referrerPolicy = 'no-referrer'; if (/^https:\/\//.test(m.anh || '')) anh.src = m.anh; ten.textContent = m.ten; phu.textContent = m.phu; nut.className = 'mo vuong'; nut.append(anh, ten, phu); nut.onclick = () => moMuc(m); li.append(nut); return li;
  }
  function veNick() {
    const co = coTk(), cu = nho.nick.ten; $('thNick').hidden = nguon !== 'yt' || !oDang; $('thNick').textContent = co ? `Nick ${cu}` : cu ? T`Đăng nhập lại ${cu}` : T('Đăng nhập YouTube'); co ? $('thNick').setAttribute('aria-haspopup', 'menu') : $('thNick').removeAttribute('aria-haspopup');
    if (!co && NICK[muc]) { muc = 'viet'; if (che) veMuc(); }
  }
  $('thNick').onclick = () => !coTk() ? oDang?.requestAccessToken({ prompt: '' }) : moMenu($('thNick'), [
    { chu: T('Đổi sang nick khác'), lam: () => oDang.requestAccessToken({ prompt: 'select_account' }) },
    { chu: T('Đăng xuất'), ke: true, lam: () => { try { google.accounts.oauth2.revoke(tk.ma, () => {}); } catch { /* bỏ qua */ } tk = nickDs = null; nho.nick = {}; luu(); veNick(); veMuc(); bao(T('Đã đăng xuất.')); } },
  ], 'Nick YouTube');

  // ================= Spotify, SoundCloud =================
  async function docNhung(s) {
    const sp = laSpotify(s), goc = sp ? s.trim().replace(/^spotify:(\w+):(\w+)$/i, 'https://open.spotify.com/$1/$2').replace(/[?#].*$/, '') : s.trim().replace(/[?#].*$/, ''), link = /^https?:/i.test(goc) ? goc : `https://${goc}`;
    const r = await fetch(`https://${sp ? 'open.spotify.com' : 'soundcloud.com'}/oembed?format=json&url=${encodeURIComponent(link)}`).then(r => r.ok ? r.json() : null).catch(() => null); if (!r) return null;
    const src = new DOMParser().parseFromString(String(r.html || ''), 'text/html').querySelector('iframe')?.getAttribute('src') || '', anh = /^https:\/\/[\w.-]+\.(spotifycdn\.com|scdn\.co|sndcdn\.com)\//.test(r.thumbnail_url || '') ? r.thumbnail_url : '';
    if (sp) { const k = new RegExp(`/(${Object.keys(LOAI).join('|')})/(\\w{10,40})`).exec(`${src} ${link}`); return k ? { uri: `spotify:${k[1]}:${k[2]}`, link: `https://open.spotify.com/${k[1]}/${k[2]}`, ten: String(r.title || 'Spotify'), loai: LOAI[k[1]], anh } : null; }
    let uri = ''; try { uri = new URL(src).searchParams.get('url') || ''; } catch { /* bỏ qua */ }
    return /^https:\/\/api\.soundcloud\.com\//.test(uri) ? { uri, link, ten: String(r.title || 'SoundCloud').replace(/ by [^]*$/, ''), loai: String(r.author_name || 'SoundCloud'), anh } : null;
  }
  const nhungChay = co => {
    if (!nh) return; const doi = nh.chay !== co; if (nh.phong && !co && nh.chay && !document.hidden && performance.now() - lenhLuc > 1500 && !(nh.dai && nh.luc > nh.dai - 1.5)) qt.chung().khachDung(); nh.chay = co; nh.moc = performance.now();
    if (co) { nh.dangMo = false; if (qt.khach() && !nh.phong) return dungNhung(); qt.dungMayNay(); sangMay.dung(); if (x) { x = null; pl?.stopVideo?.(); } } if (doi) ve();
  };
  // Đang phát bài nào trong danh sách đang mở. Phòng nghe chung cần biết từng bài để bạn bè mở đúng bài đó.
  const baiSp = new Map();
  function baiNh(b) { if (!nh || nh.bai?.uri === b.uri) return; nh.bai = b; ve(); }
  function tinSp(d) {
    if (nh?.loai !== 'sp' || !d) return; const uri = d.playingURI || '', coDai = !nh.dai; nh.luc = (d.position || 0) / 1000; nh.dai = (d.duration || 0) / 1000; nh.moc = performance.now();
    if (/^spotify:(track|episode):\w+$/.test(uri) && nh.bai?.uri !== uri) {
      const link = `https://open.spotify.com/${uri.slice(8).replace(':', '/')}`, cu = baiSp.get(uri); baiNh(cu || { uri, link, ten: '', caSi: '' });
      if (!cu) docNhung(link).then(r => { if (!r) return; const b = { uri, link, ten: r.ten, caSi: '', anh: r.anh }; baiSp.set(uri, b); if (nh?.bai?.uri === uri) { nh.bai = b; ve(); } });
    }
    const chay = !d.isPaused && !(d.isBuffering && !d.position); if (chay !== nh.chay) nhungChay(chay); else if (coDai && nh.dai) qt.veThanh(); else if (che === 'nho') qt.veLuc();
  }
  const tinSc = w => w.getCurrentSound(s => { if (nh?.dk === w && s?.uri) { nh.dai = (s.duration || 0) / 1000; baiNh({ uri: s.uri, link: s.permalink_url || '', ten: String(s.title || ''), caSi: String(s.user?.username || ''), anh: s.artwork_url || '' }); qt.veThanh(); } });
  function lamNh(viec) {
    const k = nh?.dk; if (!k) return; const sc = nh.loai === 'sc';
    if (viec === 'nexttrack' || viec === 'previoustrack') return sc ? viec === 'nexttrack' ? k.next() : k.prev() : bao(T('Chuyển bài thì bấm ngay trong khung Spotify nhé.'));
    if (viec === 'chay') { if (!che) hien('nho'); sc ? k.play() : k.resume(); } else k.pause();
  }
  // Thanh phát đọc bài Spotify, SoundCloud theo cùng khuôn với bài YouTube
  const cua = () => x || nh && { id: '', ten: nh.bai?.ten || nh.ten, caSi: nh.bai?.caSi || NHA[nh.loai].ten, chay: nh.chay, dangMo: nh.dangMo, luc: nh.luc, dai: nh.dai, moc: nh.moc, thang: true, cuaDs: false, nhung: nh.loai, anh: nh.bai?.anh || nh.anh || '' };
  const luc = () => { const c = cua(); return !c ? 0 : Math.min(c.dai || Infinity, c.luc + (c.chay && !c.dangMo ? Math.min(c.nhung ? 1.2 : .7, (performance.now() - c.moc) / 1000) * (c.nhung ? 1 : pl?.getPlaybackRate?.() || 1) : 0)); };
  let spApi = null, scKhung = null;
  async function moNhung(m, o2 = {}) {
    if (!o2.phong && !qt.khach() && sangMay.ghep()) { const l = ++lan; chuKq = T('Đang tìm máy tính của bạn.'); veChu(); const co = await sangMay.doi(); if (l !== lan) return; chuKq = ''; veChu(); if (!co) bao(T`Chưa thấy máy tính của bạn nên ${m.uri.startsWith('spotify:') ? T('Spotify chỉ phát thử khoảng 30 giây mỗi bài') : T('bài này chưa có 8D')}.`); }
    if (!o2.phong && !qt.khach() && /soundcloud\.com\/tracks\//.test(m.uri) && sangMay.co()) {      // một bài SoundCloud: máy tính có bản khớp thì phát luôn ở đó
      const l = ++lan; chuKq = T('Máy tính đang tìm bài này.'); veChu(); const caSi = m.loai === 'SoundCloud' ? '' : m.loai, b = chonBan(await sangMay.tim(`${m.ten} ${caSi}`.trim()) || [], { ten: m.ten, caSi, dai: 0 }); if (l !== lan) return; chuKq = ''; veChu();
      if (b) { if (che) $('thTat').click(); return void sangMay.tiep({ id: b.id, ten: b.ten, caSi: b.kenh || caSi }, 0); }
    }
    if (qt.khach() && !o2.phong) return bao(T('Đang nghe chung thì chỉ xin được bài YouTube. Bài Spotify, SoundCloud do chủ phòng mở.'));
    if (!o2.phong && m.uri.startsWith('spotify:') && sangMay.co() && !/^spotify:(episode|show)/.test(m.uri)) { if (che === 'to') $('thTat').click(); return qt.danhSach().themSpotify({ link: m.link }); }   // có máy tính thì nghe đủ bài, có 8D, khỏi qua khung 30 giây
    qt.dungMayNay(); sangMay.dung(); thoi(); const loai = m.uri.startsWith('spotify:') ? 'sp' : 'sc', o = $('thNhung'), cu = nh?.loai === loai ? nh : null; if (!cu) dungNhung();
    lenhLuc = performance.now(); const n = nh = { ...m, kieu: m.loai, loai, chay: false, dangMo: true, luc: 0, dai: 0, moc: performance.now(), bai: null, phong: !!o2.phong, dk: cu?.dk }; if (nguon !== loai) datNguon(loai); hien(o2.phong && che !== 'to' ? 'nho' : 'to'); ve(); $('thCuon').scrollTop = 0;
    try {
      if (n.dk) return loai === 'sp' ? (n.dk.loadUri(m.uri), n.dk.play()) : n.dk.load(m.uri, { auto_play: true, show_comments: false, hide_related: true });
      o.innerHTML = '<div></div>';
      if (loai === 'sp') {
        spApi ??= new Promise((ok, hong) => { window.onSpotifyIframeApiReady = ok; nap('https://open.spotify.com/embed/iframe-api/v1').catch(hong); setTimeout(hong, 15000, new Error('cham')); });
        const A = await spApi; if (nh !== n) return;
        A.createController(o.firstChild, { uri: m.uri, width: '100%', height: '100%' }, c => { n.dk = c; if (nh !== n) return nh?.loai === 'sp' && !nh.dk ? (nh.dk = c, c.loadUri(nh.uri)) : c.destroy(); c.addListener('ready', () => { try { c.play(); } catch { /* máy đòi tự bấm */ } }); c.addListener('playback_update', e => tinSp(e.data)); });
      } else {
        const f = document.createElement('iframe'); f.allow = 'autoplay; encrypted-media'; f.title = 'SoundCloud'; f.src = `https://w.soundcloud.com/player/?${new URLSearchParams({ url: m.uri, auto_play: 'true', visual: 'false', show_comments: 'false', hide_related: 'true', color: '713369' })}`; o.replaceChildren(f);
        await nap('https://w.soundcloud.com/player/api.js'); if (nh !== n) return; const w = n.dk = SC.Widget(f); const E = SC.Widget.Events; w.bind(E.PLAY, () => { nhungChay(true); tinSc(w); }); w.bind(E.PAUSE, () => nhungChay(false)); w.bind(E.FINISH, () => nhungChay(false)); w.bind(E.PLAY_PROGRESS, e => { if (nh?.dk !== w) return; nh.luc = (e.currentPosition || 0) / 1000; nh.moc = performance.now(); });
      }
    } catch { spApi = null; if (nh === n) { nh = null; o.innerHTML = ''; ve(); bao(T`Chưa mở được ${NHA[loai].ten}. Kiểm tra mạng rồi thử lại.`); } }
  }
  function dungNhung() { if (!nh) return; const k = nh; nh = null; try { k.dk?.destroy?.(); } catch { /* đã gỡ */ } $('thNhung').innerHTML = ''; ve(); }
  function dongNhung(m) {
    const li = document.createElement('li'), nut = document.createElement('button'), anh = new Image(), ten = document.createElement('b'), loai = document.createElement('small');
    li.dataset.uri = m.uri; anh.alt = ''; anh.loading = 'lazy'; anh.referrerPolicy = 'no-referrer'; const co = m.anh || nho.anh[m.uri]; if (co) anh.src = co; else docNhung(m.link).then(r => { if (r?.anh) { anh.src = nho.anh[m.uri] = r.anh; luu(); } });
    ten.textContent = m.ten; loai.textContent = m.loai; nut.className = 'mo vuong'; nut.append(anh, ten, loai); nut.onclick = () => moNhung(m); li.append(nut);
    if (nho[nguon].includes(m)) { const bo = document.createElement('button'), n = nguon; bo.className = 'nhieu'; bo.title = T('Bỏ'); bo.setAttribute('aria-label', T`Bỏ ${m.ten}`); bo.innerHTML = '<svg aria-hidden="true"><use href="#i-bo"/></svg>'; bo.onclick = () => { const i = nho[n].indexOf(m); nho[n].splice(i, 1); luu(); veDs(); bao(T`Đã bỏ ${m.ten}.`, T('Hoàn tác'), () => { nho[n].splice(i, 0, m); luu(); veDs(); }); }; li.append(bo); }
    return li;
  }

  // ================= Màn hình =================
  function hien(c) {
    if (c === che) return; const cu = che; che = c; man.hidden = !c; man.classList.toggle('nho', c === 'nho'); document.body.classList.toggle('co-man', c === 'to'); document.body.classList.toggle('co-nho', c === 'nho');
    if (c === 'to') { if (!history.state?.thang) history.pushState({ thang: 1 }, ''); $('thThu').focus({ preventScroll: true }); veDs(); }
    if (cu === 'to' && c !== 'to') $('thTim').blur();
  }
  const thuNho = () => { if (!x && nh && !nh.chay && !nh.phong) dungNhung(); hien(x || nh ? 'nho' : ''); };
  addEventListener('popstate', () => { if (che === 'to') thuNho(); });      // nút lùi của điện thoại cũng thu xuống
  $('thThu').onclick = () => che === 'nho' ? hien('to') : history.state?.thang ? history.back() : thuNho();
  $('thTat').onclick = () => { const to = che === 'to'; if (x?.phong || nh?.phong) qt.chung().khachTat(); dungNhung(); thoi(); hien(''); if (to && history.state?.thang) history.back(); };
  $('thTruoc').onclick = () => x?.cuaDs ? $('truoc').click() : lam('previoustrack'); $('thSau').onclick = () => x?.cuaDs ? $('sau').click() : lam('nexttrack');
  $('thPhat').onclick = () => { if (qt.khach()) return qt.chung().doiPhat(); if (x) return lam(x.chay && !x.dangMo ? 'dung' : 'chay'); const d = dsNay().find(b => nho.ten[b.id] !== 0); if (d) phat(d, dsNay()); };
  $('thYeu').onclick = () => { if (x) { bang.thich({ id: x.id, ten: x.ten, kenh: x.caSi, dai: x.dai ? qt.gio(x.dai) : '' }); ve(); } };
  $('thTimNut').onclick = tim; $('thTim').onkeydown = e => { if (e.key === 'Enter') tim(); }; $('thNgoai').onclick = () => { vuaRaNgoai = true; };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && vuaRaNgoai && che) { $('thDan').classList.add('chinh'); $('thDan').classList.remove('phu'); } });
  // Bài SoundCloud thì máy tính tìm bản trên YouTube, bài Spotify thì cả danh sách được đưa về mục Nghe nhạc
  $('thQua').onclick = async () => {
    const n = nh; if (!n) return; if (n.loai === 'sp') { $('thTat').click(); return qt.danhSach().themSpotify({ link: n.link }); }
    const ten = n.bai?.ten || n.ten, caSi = n.bai?.caSi || ''; bao(T('Máy tính đang tìm bài này.')); const b = chonBan(await sangMay.tim(`${ten} ${caSi}`.trim()) || [], { ten, caSi, dai: 0 });
    if (nh !== n) return; if (!b) return bao(T('Không tìm thấy bản nào khớp trên YouTube.')); $('thTat').click(); sangMay.tiep({ id: b.id, ten: b.ten, caSi: b.kenh || caSi }, 0);
  };
  $('thDan').hidden = !navigator.clipboard?.readText; $('thMay').onclick = () => { const b = x, l = luc(); $('thTat').click(); sangMay.xem(b, l); };
  $('thNguon').onclick = () => qt.nguon.mo();
  $('thMuc').onchange = e => { muc = e.target.value; lan++; if (muc !== 'kq') { chuKq = ''; chuLoc = ''; $('thNgoai').hidden = true; } veMuc(); $('thCuon').scrollTop = 0; if (BANG[muc] && !nho.ds[muc]) docBang(); if (NICK[muc]) docNick(muc); };
  let mucCu = '';
  function veMuc() {
    const m = [kq || muc === 'kq' ? ['kq', T('Tìm thấy')] : 0, dan ? ['dan', dan.ten || T('Vừa dán')] : 0, ...coTk() ? Object.entries(NICK) : [], ...Object.entries(BANG).map(([k, v]) => [k, v[0]]), ['thich', T('Yêu thích')], ['qua', T('Đã nghe')]].filter(Boolean), k = m.join();
    if (k !== mucCu) { mucCu = k; $('thMuc').innerHTML = m.map(([v]) => `<label><input type="radio" name="thMuc" value="${v}"><span></span></label>`).join(''); m.forEach(([, c], i) => { $('thMuc').children[i].lastChild.textContent = c; }); }
    const o = $('thMuc').querySelector(`[value=${muc}]`); if (o && !o.checked) o.checked = true; o?.parentElement.scrollIntoView({ block: 'nearest', inline: 'nearest' }); veChu(); veDs();
  }
  function veChu() {
    const g = NICK[muc] && nickDs?.[muc], trong = nguon !== 'yt' ? '' : NICK[muc] ? !g || g.cho ? T('Đang lấy danh sách của bạn.') : (g.bai || g.muc || []).length ? '' : T('Nick này chưa có gì ở mục này.') : muc === 'thich' && !bang.kho().thich.length ? T('Bấm hình trái tim cạnh một bài để cất vào đây.') : muc === 'qua' && !bang.kho().qua.length ? T('Các bài đã nghe sẽ hiện ở đây.') : BANG[muc] && !nho.ds[muc] ? (x ? T('Danh sách này hiện ra khi bạn tắt bài đang nghe.') : T('Đang lấy danh sách.')) : '';
    $('thTT').textContent = chuKq || trong; $('thTT').hidden = !(chuKq || trong);
  }
  function datNguon(k) {
    nguon = k; $('thTua').textContent = NHA[k].ten; man.dataset.nguon = k; veNick();  $('thMuc').hidden = k !== 'yt'; $('thThem').hidden = k === 'yt'; chuKq = ''; $('thNgoai').hidden = true;
    if (k !== 'yt') { $('thMo').href = NHA[k].trang; $('thMo').textContent = T`Mở ${NHA[k].ten}`; }
    ve(); k === 'yt' ? veMuc() : (veChu(), veDs());
  }
  // Chỉ dẫn đổi theo đang nối máy tính hay không
  function veDan() {
    const k = nguon, co = sangMay.co() && !qt.khach(), go = co && k !== 'yt' ? T`Tên bài hoặc link ${NHA[k].ten}` : NHA[k].go; if ($('thTim').placeholder !== go) { $('thTim').placeholder = go; $('thTim').setAttribute('aria-label', go); }
    if (k !== 'yt') $('thThemChu').textContent = co ? k === 'sp' ? T('Đã nối máy tính, nghe đủ bài 8D.') : T('Đã nối máy tính, nghe được 8D.') : k === 'sp' ? T('Mỗi bài nghe thử khoảng 30 giây.') : T('Dán link bài hát từ SoundCloud.'); $('thHoi').dataset.hoi = k === 'sc' ? 'sc' : co ? 'spnoi' : 'sp';
  }
  function ve() {
    veDan();
    // Cái gì đang phát thì khung của nó luôn hiện, kể cả khi người nghe lật sang mục khác xem
    const n = nh && (nguon !== 'yt' || nh.chay) ? nh : null, khungYt = !n && (nguon === 'yt' || !!x?.chay), ten = n ? n.bai?.ten || n.ten : x && khungYt ? x.ten : nguon === 'yt' ? T('Chọn bài để nghe') : T('Chọn danh sách để nghe');
    $('thTen').textContent = ten; $('thCaSi').textContent = n ? n.bai?.caSi || (n.bai?.ten && n.bai.ten !== n.ten ? n.ten : n.kieu) : x && khungYt ? (x.dangMo ? T('Đang mở trên YouTube') : x.caSi) : '';
    $('thHinh').hidden = $('thNut').hidden = !khungYt; $('thNhung').hidden = !n; man.dataset.khung = n ? 'nhung' : 'yt'; const chay = !!x?.chay;
    $('thPhat').innerHTML = `<svg aria-hidden="true"><use href="#i-${chay ? 'dung' : 'phat'}"/></svg>`; $('thPhat').setAttribute('aria-label', chay ? T('Tạm dừng') : T('Phát'));
    $('thYeu').hidden = !x || !khungYt; $('thKem').hidden = nguon !== 'yt' || qt.khach() || sangMay.co(); $('thKemChu').textContent = sangMay.dangTim() ? T('Đang tìm máy tính của bạn, thấy thì tự chuyển sang 8D.') : sangMay.ghep() ? T('Chưa thấy máy tính của bạn. Mở Quanh tai trên máy tính là tự chuyển sang 8D.') : T('Có quảng cáo, chưa có 8D.'); $('thMay').hidden = sangMay.ghep(); $('thYeu').setAttribute('aria-pressed', !!x && bang.coThich(x.id)); $('thTruoc').disabled = $('thSau').disabled = !x || !!x.phong; $('thNguon').hidden = qt.khach();
    $('thQua').hidden = !(n && nguon === n.loai && sangMay.co());
    if (n && nguon !== 'yt') { $('thMo').href = n.link; $('thMo').textContent = T`Mở trong ${NHA[nguon].ten}`; }
    if (muc === 'thich' || muc === 'qua') veChu(); veDs(); qt.veThanh(); qt.veDs(); doi();
  }
  function mo(k = nguon) {
    if (!duoc) return; if (qt.khach()) { k = 'yt'; bao(T('Tìm bài rồi bấm vào để xin chủ phòng phát.')); }
    hien('to'); if (k !== nguon || !man.dataset.nguon) datNguon(k); else k === 'yt' ? veMuc() : veDs();
    if (k === 'yt') { layPl(); sanDangNhap(); docBang(); }
  }

  // ================= Khóa máy, sang ứng dụng khác =================
  // YouTube tự dừng khung phát khi trang bị che. Đang nối máy tính thì chuyển bài sang đó nghe tiếp, không thì lúc quay lại phát tiếp đúng chỗ.
  let dangNgheLucAn = null, daNhac = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { dangNgheLucAn = x?.chay || x?.dangMo ? x : null; if (dangNgheLucAn && sangMay.tiep(x, luc())) dangNgheLucAn = null; return; }
    const n = dangNgheLucAn; dangNgheLucAn = null; if (!n || n !== x) return;
    setTimeout(() => {
      if (x !== n || n.chay || n.phong) return; lam('chay');
      if (!daNhac && !sangMay.co()) { daNhac = true; bao(T('YouTube không cho nghe tiếp khi khóa máy, trừ khi có YouTube Premium. Nghe qua máy tính của bạn thì khóa máy vẫn nghe.'), T('Nối máy tính'), () => { $('thTat').click(); sangMay.xem(); }, 12000); }
    }, 500);
  });

  return {
    duoc, mo, giong, phat, thoi() { dungNhung(); thoi(); }, lam, tua, moLink, veDs, ve, luc, xa: cua, dangMo: () => !!che, toMan: () => che === 'to', nho: (b, l) => sangMay.tiep(b, l), quaMay: () => !!x && (x.chay || x.dangMo) && !document.hidden && sangMay.tiep(x, luc()), dong() { if (che) $('thTat').click(); }, datToc, datVolume(v) { pl?.setVolume?.(Math.round(v * 100)); },
    // Đang nghe bài gì, để chủ phòng nghe chung báo cho bạn bè
    timBai: async chu => (await layKhoa()).khoa || coTk() ? timKhoa(chu) : null,
    ngoai: () => x ? { loai: 'yt', id: x.id, ten: CHUA(x.ten) ? '' : x.ten, caSi: x.caSi, anh: x.anh || '', chay: x.chay && !x.dangMo, luc: luc(), dai: x.dai } : nh?.bai ? { loai: nh.loai, id: nh.bai.uri, link: nh.bai.link, ten: nh.bai.ten, caSi: nh.bai.caSi, anh: nh.bai.anh, chay: nh.chay && !nh.dangMo, luc: luc(), dai: nh.dai } : null,
    theoPhong(m, l) { m.loai === 'yt' ? phat({ id: m.id, ten: m.ten, kenh: m.caSi, anh: m.anh }, null, false, false, { phong: true, luc: l }) : moNhung({ uri: m.id, link: m.link, ten: m.ten || NHA[m.loai].ten, loai: m.caSi || NHA[m.loai].ten, anh: m.anh }, { phong: true }); },
    giuPhong() { if (x) x.phong = false; if (nh) nh.phong = false; ve(); return !!(x || nh); },      // từ khách thành chủ phòng: bài đang mở thành bài của mình
    viPhong: () => x?.phong || nh?.phong ? { dangMo: cua().dangMo, chay: cua().chay, luc: luc(), dai: cua().dai, nguong: x ? .8 : 1.2 } : null,
    ke(b) { if (!x || x.cuaDs) return false; const i = hang.findIndex(c => c.id === x.id); hang = [...hang.slice(0, i + 1), b, ...hang.slice(i + 1)]; return true; },      // chủ phòng nhận lời xin: xếp ngay sau bài này
  };
}
