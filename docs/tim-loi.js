'use strict';
/*
  Tìm lời cho bài đang phát. Thứ tự: phụ đề của chính video (chỉ ứng dụng Windows đọc được), kho lời mở lrclib.net, phụ đề YouTube tự nghe ra, phụ đề tiếng khác.
  Lời trong kho lrclib ghi giờ theo bản thu, còn MV hay có đoạn mở đầu nên bị lệch. Có phụ đề tự nghe thì dò hai bên để biết lệch bao nhiêu.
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

// Phụ đề tự nghe ghi giờ từng chữ. Câu hát nào thấy ở cả hai bên thì cho một phiếu về độ lệch, độ lệch nhiều phiếu nhất là đúng.
function doLech(dong, tu) {
  const nghe = tu.flatMap(([t, c]) => tronChu(c).split(' ').filter(Boolean).map(c => [t, c])), cho = new Map(), phieu = [];
  nghe.forEach(([, c], i) => cho.has(c) ? cho.get(c).push(i) : cho.set(c, [i]));
  let tinh = 0;
  for (const d of dong) {
    const c = tronChu(d.chu).split(' ').filter(Boolean); if (c.length < 3) continue; tinh++;
    for (const k of [0, 1]) for (const i of cho.get(c[k]) || []) {
      let j = i, dung = 1; for (let n = k + 1; n < c.length; n++) for (let m = j + 1; m < j + 4 && m < nghe.length; m++) if (nghe[m][1] === c[n]) { j = m; dung++; break; }
      if (dung / c.length >= .6) phieu.push([nghe[i][0] - d.t, d]);
    }
  }
  let hay = null;
  for (const [l] of phieu) { const gan = phieu.filter(p => Math.abs(p[0] - l) < .9), n = new Set(gan.map(p => p[1])).size; if (!hay || n > hay.n) hay = { n, lech: gan.map(p => p[0]).sort((a, b) => a - b)[gan.length >> 1] }; }
  return hay && hay.n >= Math.max(4, tinh * .15) ? hay : null;
}

function cheTimLoi(qt) {
  const { cd, app } = qt, KHO = 'quanhtai.loi', nghi = ms => new Promise(f => setTimeout(f, ms)), khac = new Map(), dang = new Map(), truot = new Map();
  let kho = {}, nghiToi = 0; try { const c = JSON.parse(localStorage.getItem(KHO)); if (c && typeof c === 'object' && !Array.isArray(c)) kho = c; } catch { /* bỏ qua */ }
  const luu = () => {
    const ds = Object.entries(kho); if (ds.length > 80) for (const [k] of ds.filter(e => e[1].n !== 'tay').sort((a, b) => a[1].g - b[1].g).slice(0, ds.length - 60)) delete kho[k];
    try { localStorage.setItem(KHO, JSON.stringify(kho)); } catch { /* đầy chỗ thì chỉ nhớ tới lúc đóng trang */ }
  };
  const TAM = [T('Đang mở bài'), T('Bài trên YouTube'), 'Đang mở bài', 'Bài trên YouTube', ''];      // tên đặt tạm lúc bài chưa mở xong
  const khoa = b => b?.yt || (b ? `${tronChu(b.ten)}|${tronChu(b.caSi)}` : '');
  // l: lời, n: nguồn (video, kho, may, dich, tay), le: lệch mấy giây, ck: chưa khớp giờ với bản đang nghe
  const dat = (b, m) => { const k = khoa(b); kho[k] = { le: 0, ...m, g: Date.now() }; truot.delete(k); luu(); qt.loi().doiBai(); };
  const guiLai = b => { const m = kho[khoa(b)]; if (m && b.yt) qt.yt()?.guiLoi?.({ id: b.yt, l: m.l, n: m.n, le: m.le, ck: !!m.ck }); };

  // ---- Phụ đề của video, main.js nhờ trang YouTube đưa ----
  let doi = null;
  app?.khiWebChu?.(t => { if (doi && t?.id === doi.id) { doi.ok(t); doi = null; } });
  const hoiChu = id => !app?.xinChu || qt.webTin?.id !== id ? null : new Promise(ok => { doi?.ok(null); const n = doi = { id, ok }; setTimeout(() => { if (doi === n) doi = null; ok(null); }, 14000); app.xinChu(id); });
  const gio = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`, raLrc = d => d.map(([t, c]) => `[${gio(t)}]${c}`).join('\n');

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

  async function timMoi(b, tay) {
    const yt = b.yt, pd = yt ? await hoiChu(yt) : null, ds = [];
    if (pd?.loai === 'goc') ds.push({ l: raLrc(pd.dong), n: 'video' });
    if (!ds.length || tay) {
      let hong = false; const kq = !b.dai || b.dai <= 900 ? await hoiKho(b).catch(() => { hong = true; return []; }) : [];
      const nghe = pd?.loai === 'may' && pd.tu?.length > 20 ? pd.tu : null, cham = kq.map(c => { const k = nghe && c.gio ? doLech(docLoi(c.l), nghe) : null; return { l: c.l, n: 'kho', le: k ? k.lech : 0, ck: c.gio && !k && c.lech > 4, phieu: k?.n || 0, gio: c.gio }; });
      if (nghe) cham.sort((a, c) => c.phieu - a.phieu || c.gio - a.gio);
      ds.push(...cham.map(({ l, n, le, ck }) => ({ l, n, le, ck })));
      if (pd?.loai === 'may' && pd.dong.length > 5) ds.push({ l: raLrc(pd.dong), n: 'may' }); if (pd?.loai === 'dich') ds.push({ l: raLrc(pd.dong), n: 'dich' });
      if (!ds.length && hong) return 'hong';
    }
    return ds;
  }
  // tay: người nghe bấm nút tìm, nên tìm cả bài mà bình thường không tự tìm
  async function tim(b, tay = false) {
    const k = khoa(b); if (!k || TAM.includes(String(b.ten).trim()) || dang.has(k) || !tay && (kho[k] || !cd.timLoi || b === qt.BAI_MAU || b.loi || !b.dai || !b.yt && !b.tam && !b.caSi || Date.now() < (truot.get(k) || 0))) return dang.get(k);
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
    tim, khac: doi1, cua: b => kho[khoa(b)] || null, dangTim: b => dang.has(khoa(b)), guiLai,
    khop(b, le) { const m = kho[khoa(b)]; if (m) dat(b, { ...m, le: Math.round(le * 100) / 100, ck: false, tu: true }); },
    datTay(b, l) { dat(b, { l, n: 'tay' }); },          // l trống là người nghe bỏ lời, nhớ lại để lần sau khỏi tự tìm
    nhan(t) {                                              // máy tính gửi lời sang điện thoại. Lời người nghe đã tự sửa, tự khớp ở điện thoại thì giữ.
      if (!/^[\w-]{11}$/.test(t?.id) || typeof t.l !== 'string' || t.l.length > 40000 || !['video', 'kho', 'may', 'dich', 'tay'].includes(t.n)) return;
      const cu = kho[t.id]; if (cu && (cu.n === 'tay' || cu.tu)) return; kho[t.id] = { l: t.l, n: t.n, le: Number.isFinite(t.le) ? t.le : 0, ck: !!t.ck, g: Date.now() }; luu(); qt.loi().doiBai();
    },
    xoa() { kho = {}; khac.clear(); truot.clear(); try { localStorage.removeItem(KHO); } catch { /* bỏ qua */ } qt.loi().doiBai(); },
  };
}
