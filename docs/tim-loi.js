'use strict';
/*
  Tìm lời cho bài đang phát. Thứ tự: phụ đề của chính video (chỉ ứng dụng Windows đọc được), kho lời mở lrclib.net, phụ đề YouTube tự nghe ra, phụ đề tiếng khác.
  Lời trong kho lrclib ghi giờ theo bản thu, còn MV hay có đoạn mở đầu nên bị lệch. Có phụ đề tự nghe thì khop-loi.js dò từng chữ rồi đặt lại giờ.
  Không dò được thì chưa cho chạy, người nghe bấm vào câu đang hát là khớp (loi-bai.js).
  Chỉ gửi đi tên bài và ca sĩ. File trong máy mà không ghi tên ca sĩ thì không tự tìm, vì có thể là file ghi âm riêng.
*/
const tronChu = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// Tên video thường kèm đủ thứ: "TÊN BÀI | OFFICIAL MUSIC VIDEO | CA SĨ". Bỏ phần thừa, giữ tên bài và ca sĩ.
const CHU_THUA = /\b(official|mv|m v|music|video|clip|lyrics?|audio|visuali[sz]er|karaoke|hd|hq|4k|full|teaser|trailer|performance|loi bai hat|nhac|chinh thuc|out now)\b/g;
function tachTen(ten, kenh) {
  const thua = s => !tronChu(s).replace(CHU_THUA, '').replace(/\b\d+\b/g, '').trim();
  const phan = String(ten).replace(/[([【「][^)\]】」]*[)\]】」]/g, ' ').split(/\s*[|｜•~]\s*|\s+[-–—l]\s+|\s*\/\/\s*/).map(s => s.replace(/\s(ft|feat|prod)\b.*$/i, ' ').replace(/\b(official|music video|lyrics? video|lyrics?|m\/v|mv|audio)\b/gi, ' ').replace(/#\S+/g, ' ').replace(/\s+/g, ' ').trim()).filter(s => s && !thua(s));
  const cua = String(kenh ?? '').replace(/\s*-\s*Topic$|VEVO$|\b(official|channel|music|entertainment)\b/gi, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
  return { phan, kenh: /^(www\.)?[\w-]+\.(com|net|vn)$/i.test(cua) ? '' : cua };
}

// Chữ YouTube nghe ra, xếp lại thành câu theo đúng câu trong phụ đề, kèm giờ từng chữ
function tuNgheRa(cau, tu) {
  const ra = cau.map(d => ({ ...d, tu: [] })); let i = 0;
  for (const x of tu) { while (i + 1 < ra.length && ra[i + 1].t <= x[0] + .001) i++; ra[i]?.tu.push(x); }
  return nghiGiua(ra.map(d => d.tu.length ? { ...d, chu: d.tu.map(x => x[1]).join(' ') } : d));
}

function cheTimLoi(qt) {
  const { cd, app } = qt, KHO = 'quanhtai.loi', nghi = ms => new Promise(f => setTimeout(f, ms)), khac = new Map(), dang = new Map(), truot = new Map();
  let kho = {}, nghiToi = 0; try { const c = JSON.parse(localStorage.getItem(KHO)); if (c && typeof c === 'object' && !Array.isArray(c)) kho = c; } catch { /* bỏ qua */ }
  if (app) for (const [k, m] of Object.entries(kho)) if (/^[\w-]{11}$/.test(k) && !m.v && !m.tu && m.n !== 'tay') delete kho[k];      // lời tìm từ bản 2.12.0 chưa khớp từng chữ, tìm lại
  const luu = () => {
    const ds = Object.entries(kho); if (ds.length > 80) for (const [k] of ds.filter(e => e[1].n !== 'tay').sort((a, b) => a[1].g - b[1].g).slice(0, ds.length - 60)) delete kho[k];
    try { localStorage.setItem(KHO, JSON.stringify(kho)); } catch { /* đầy chỗ thì chỉ nhớ tới lúc đóng trang */ }
  };
  const khoa = b => b?.yt || (b ? `${tronChu(b.ten)}|${tronChu(b.caSi)}` : '');
  // l: lời, n: nguồn (video, kho, may, dich, tay), le: lệch mấy giây, ck: chưa khớp giờ với bản đang nghe
  const dat = (b, m) => { const k = khoa(b); kho[k] = { le: 0, v: 2, ...m, g: Date.now() }; truot.delete(k); luu(); qt.loi().doiBai(); };
  // Sửa tên bài: lời người nghe tự đặt thì mang theo, lời máy tìm thì bỏ để tìm lại bằng tên mới
  const doiTen = (cu, b) => { const k = khoa(b), m = kho[cu]; if (k === cu || !m) return; delete kho[cu]; if (m.n === 'tay' && !kho[k]) kho[k] = m; truot.delete(k); luu(); };
  const guiLai = b => { const m = kho[khoa(b)]; if (m && b.yt) qt.yt()?.guiLoi?.({ id: b.yt, l: m.l, n: m.n, le: m.le, ck: !!m.ck }); };

  // ---- Phụ đề của video, main.js nhờ trang YouTube đưa ----
  let doi = null;
  app?.khiWebChu?.(t => { if (doi && t?.id === doi.id && !!t.dich === !!doi.dich) { doi.ok(t); doi = null; } });
  const hoiChu = (id, dich) => !app?.xinChu || qt.webTin?.id !== id ? null : new Promise(ok => { doi?.ok(null); const n = doi = { id, ok, dich }; setTimeout(() => { if (doi === n) doi = null; ok(null); }, 27000); app.xinChu(id, dich); });
  const gio = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`, raLrc = d => { const tung = d.reduce((n, x) => n + (x.tu?.length || 0), 0) < 2500; return d.map(x => `[${gio(x.t)}]${tung && x.tu?.length > 1 ? x.tu.map(([t, c]) => `<${gio(t)}>${c}`).join(' ') : x.chu}${(x.kem || []).map(c => `\n[${gio(x.t)}]${c}`).join('')}`).join('\n'); };
  const GIO = ds => ds.filter(d => d.chu && d.t !== null);

  // ---- Kho lời mở ----
  async function hoiKho(b) {
    const { phan, kenh } = tachTen(b.ten, b.caSi), hay = ` ${tronChu(`${b.ten} ${b.caSi}`)} `, LOAI = /\b(remix|speed up|sped up|slowed|live|cover|acoustic|lofi|lo fi|piano|instrumental|beat|nightcore|dj)\b/g, loai = new Set(hay.match(LOAI));
    const hoi = [...new Set([phan.slice(0, 3).join(' '), `${phan[0] || ''} ${kenh}`.trim(), phan[0]].filter(s => tronChu(s).length > 2))].slice(0, 3), co = new Map(); if (!hoi.length) return [];
    for (const [i, q] of hoi.entries()) try {
      if (i) await nghi(500); if (Date.now() < nghiToi) throw new Error('nghi');
      const r = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q.slice(0, 160))}`, { signal: AbortSignal.timeout?.(12000), referrerPolicy: 'no-referrer' });
      if (r.status === 429) { nghiToi = Date.now() + (+r.headers.get('retry-after') || 60) * 1300; throw new Error('nghi'); } if (!r.ok) throw new Error(r.status);
      for (const x of await r.json()) {
        const l = x.syncedLyrics || x.plainLyrics; if (!l || co.has(l)) continue;
        const tenBai = tronChu(String(x.trackName).replace(/[([].*$/, '')) || tronChu(x.trackName), ca = String(x.artistName).split(/[,;/&•]| feat\.? | ft\.? | x | và /i).map(tronChu).filter(c => c.length > 1);
        const dungTen = !!tenBai && hay.includes(` ${tenBai} `), dungCa = ca.some(c => hay.includes(` ${c} `) || hay.replace(/ /g, '').includes(c.replace(/ /g, ''))), lech = b.dai ? Math.abs(x.duration - b.dai) : 20;
        if (!dungTen || !dungCa && !(lech <= 2 && tenBai.split(' ').length > 2)) continue;
        const la = new Set(tronChu(`${x.trackName} ${x.albumName}`).match(LOAI)), saiLoai = [...la].some(v => !loai.has(v)) || [...loai].some(v => !la.has(v));
        co.set(l, { l, gio: !!x.syncedLyrics, lech, diem: (x.syncedLyrics ? 4 : 0) + (dungCa ? 2 : 0) - Math.min(lech, 40) / 5 - (saiLoai ? 3 : 0) });
      }
      if ([...co.values()].some(c => c.gio && c.lech <= 4)) break;
    } catch (e) { if (!co.size) throw e; break; }
    return [...co.values()].sort((a, c) => c.diem - a.diem).slice(0, 8);
  }

  // Kho hay có riêng bản phiên âm và bản dịch của cùng bài hát, ghi giờ giống bản gốc: ghép vào làm câu phụ
  function ghepBan(l, ds) {
    const a = docLoi(l), g = GIO(a), tieng = PhienAm.tieng(g.map(d => d.chu)); if (!tieng || g.some(d => d.kem)) return l; let pa = null, dich = null;
    for (const c of ds) {
      if (c.l === l || !c.gio) continue; const x = GIO(docLoi(c.l)), loai = PhienAm.loai(x.map(d => d.chu)); if (loai !== 'latinh' && loai !== TIENG || (loai === 'latinh' ? pa : dich)) continue;
      const kem = g.map(d => x.find(y => Math.abs(y.t - d.t) < .4)?.chu || ''); if (kem.filter(Boolean).length < g.length * .7) continue; if (loai === 'latinh') pa = kem; else dich = kem;
    }
    if (!pa && !dich) return l; g.forEach((d, i) => { const k = [pa && (pa[i] || PhienAm.cau(d.chu, tieng) || '-'), dich && (dich[i] || '-')].filter(Boolean); if (k.length) d.kem = k; }); return raLrc(a);
  }
  // Lời dịch từ phụ đề của video. Phụ đề có thể ngắt câu khác lời, nên gom các câu nằm trong khoảng của mỗi câu hát.
  const thuDich = new Map();
  async function dich(b) {
    const k = khoa(b), m = kho[k]; if (!app?.xinChu || !cd.loiDich || !b.yt || !m?.l || m.ck || m.dx || m.n === 'tay' || dang.has(k) || doi || qt.webTin?.id !== b.yt || Date.now() < (thuDich.get(k) || 0)) return;
    const a = docLoi(m.l), g = GIO(a), c = PhienAm.cot(g), xong = them => { if (kho[k] === m) { kho[k] = { ...m, ...them, dx: 1 }; luu(); if (them) qt.loi().doiBai(); } };
    if (g.length < 4 || c.dich >= 0 && c.ngon === TIENG || PhienAm.loai(g.map(d => d.chu)) === TIENG) return xong();
    thuDich.set(k, Date.now() + 120000); const kq = await hoiChu(b.yt, TIENG); if (!kq) return; const ds = (kq.dong || []).map(([t, chu]) => ({ t: t - (m.le || 0), chu: boNgoac(chu) })).filter(d => d.chu); if (ds.length < 3) return xong();
    let co = 0; g.forEach((d, i) => { const s = Math.min(g[i + 1]?.t ?? Infinity, d.t + 14) - .7, x = ds.filter(y => y.t >= d.t - .7 && y.t < s).map(y => y.chu).join(' '); if (x) co++; d.kem = [...(c.pa >= 0 ? [d.kem?.[c.pa] || '-'] : []), x || '-']; });
    xong(co > g.length * .3 ? { l: raLrc(a), dm: kq.may ? 1 : 0 } : null);
  }

  async function timMoi(b, tay) {
    const yt = b.yt, pd = yt ? await hoiChu(yt) : null, ds = [];
    const cau = (pd?.dong || []).map(([t, chu]) => ({ t, chu: boNgoac(chu) })).filter(d => d.chu), tu = boNgoacTu(pd?.tu || []), nghe = tu.length > 20 ? tu : null;
    if (pd?.loai === 'goc') ds.push({ l: raLrc(nghe && khopTu(cau, nghe, { giuGio: true })?.dong || cau), n: 'video' });
    if (!ds.length || tay) {
      let hong = false; const kq = !b.dai || b.dai <= 900 ? await hoiKho(b).catch(() => { hong = true; return []; }) : [];
      const cham = [], kieu = kq.map(c => PhienAm.tieng(docLoi(c.l).map(d => d.chu))); const cu = [...kq]; if (kieu.some(Boolean)) kq.sort((x, y) => !kieu[cu.indexOf(x)] - !kieu[cu.indexOf(y)]); for (const c of kq) { c.l = ghepBan(c.l, kq); const d = docLoi(c.l), k = nghe && khopTu(d, nghe); if (nghe) await nghi(0); cham.push(k ? { l: raLrc(k.dong), n: 'kho', duoc: k.duoc } : { l: c.l, n: 'kho', ck: c.gio && (!!nghe || c.lech > 4), duoc: 0 }); }
      if (nghe) cham.sort((a, c) => c.duoc - a.duoc);
      const dung = cham.filter(c => !nghe || c.duoc), con = cham.filter(c => !dung.includes(c)), tuNghe = pd?.loai === 'may' && nghe ? [{ l: raLrc(tuNgheRa(cau, nghe)), n: 'may' }] : [];
      ds.push(...[...dung, ...tuNghe, ...con].map(({ duoc, ...m }) => m));      // lời chép tay không khớp nổi với tiếng hát thì xếp sau chữ YouTube nghe ra
 if (pd?.loai === 'dich' && cau.length) ds.push({ l: raLrc(cau), n: 'dich' });
      if (!ds.length && hong) return 'hong';
    }
    return ds;
  }
  // tay: người nghe bấm nút tìm, nên tìm cả bài mà bình thường không tự tìm
  async function tim(b, tay = false) {
    const k = khoa(b); if (!k || tenTam(b.ten) || dang.has(k) || !tay && (kho[k] || !cd.timLoi || b === qt.BAI_MAU || b.loi || !b.dai || !b.yt && !b.tam && !b.caSi || Date.now() < (truot.get(k) || 0))) return dang.get(k);
    const viec = (async () => {
      if (b.cho) { await nghi(6000); if (kho[k]) return; }                      // điện thoại đang nghe qua máy tính: đợi máy tính gửi lời sang đã
      const ds = await timMoi(b, tay).catch(() => 'hong'); if (ds === 'hong') return void truot.set(k, Date.now() + 90000), 'hong';
      if (!ds.length) return void truot.set(k, Date.now() + 36e5); khac.set(k, { ds, i: 0 }); if (!kho[k] || tay) dat(b, ds[0]);
    })();
    dang.set(k, viec); qt.loi().doiBai(); const kq = await viec; dang.delete(k); qt.loi().doiBai(); return kq;
  }
  // Lời khác: đi lần lượt qua các bản tìm được
  async function doi1(b) {
    const k = khoa(b); if (!khac.has(k) || khac.get(k).ds.length < 2) { khac.delete(k); await tim(b, true); const c = khac.get(k); if (!c || c.ds.length < 2) return false; const cu = kho[k]?.l; c.i = Math.max(0, c.ds.findIndex(d => d.l === cu)); }
    const c = khac.get(k); c.i = (c.i + 1) % c.ds.length; dat(b, c.ds[c.i]); return true;
  }
  return {
    doiTen,
    tim, khac: doi1, cua: b => kho[khoa(b)] || null, dangTim: b => dang.has(khoa(b)), guiLai, dich,
    khop(b, le) { const m = kho[khoa(b)]; if (m) dat(b, { ...m, le: Math.round(le * 100) / 100, ck: false, tu: true }); },
    datTay(b, l) { dat(b, { l, n: 'tay' }); },          // l trống là người nghe bỏ lời, nhớ lại để lần sau khỏi tự tìm
    nhan(t) {                                              // máy tính gửi lời sang điện thoại. Lời người nghe đã tự sửa, tự khớp ở điện thoại thì giữ.
      if (!/^[\w-]{11}$/.test(t?.id) || typeof t.l !== 'string' || t.l.length > 60000 || !['video', 'kho', 'may', 'dich', 'tay'].includes(t.n)) return;
      const cu = kho[t.id]; if (cu && (cu.n === 'tay' || cu.tu)) return; kho[t.id] = { l: t.l, n: t.n, le: Number.isFinite(t.le) ? t.le : 0, ck: !!t.ck, v: 2, g: Date.now() }; luu(); qt.loi().doiBai();
    },
    xoa() { kho = {}; khac.clear(); truot.clear(); try { localStorage.removeItem(KHO); } catch { /* bỏ qua */ } qt.loi().doiBai(); },
  };
}
