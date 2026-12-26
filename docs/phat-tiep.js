'use strict';
/*
  Hết danh sách thì phát tiếp bài cùng kiểu (nút Lặp lại để ở mức 'tiep').
  Dãy bài lấy từ dãy YouTube tự ghép cho từng bài: ứng dụng Windows đọc thẳng, điện thoại nối máy tính thì nhờ máy tính, điện thoại nghe thẳng thì hỏi khung phát (nghe-thang.js).
  Bài trong dãy không nằm trong danh sách của người nghe, mang tam: 'tiep'. Không lấy được dãy thì quay lại đầu danh sách như mức lặp cả danh sách.
*/
function choPhatTiep(qt) {
  const { $, cd, bao } = qt; let hang = [], goc = '', dangNap = null, dangSang = null; const hong = new Map(), da = new Set(), nhoId = new Map();
  const khoa = b => b?.yt || b?.id || '', viTri = b => b?.tam === 'tiep' ? hang.findIndex(x => x.yt === b.yt) : -1;
  const conLai = b => { const i = viTri(b); return i >= 0 ? hang.slice(i + 1) : b && goc === khoa(b) ? hang : []; };
  const giay = s => String(s || '').split(':').reduce((t, v) => t * 60 + (+v || 0), 0);
  // Tên bỏ các chữ thừa để nhận ra cùng một bài đăng nhiều lần: bản lời, bản âm thanh, bản MV
  const tu = s => new Set(String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(t => t && !/^(official|music|video|mv|m|v|lyrics?|audio|visualizer|hd|4k|ft|feat|prod)$/.test(t)));
  const trung = (a, b) => { const [n, l] = a.size < b.size ? [a, b] : [b, a]; return n.size > 1 && [...n].every(t => l.has(t)); };

  // Máy này lấy được dãy cho bài b không. File nhạc trong máy thì phải tìm ra bài đó trên YouTube trước, chỉ máy tính làm được.
  const duoc = b => { const n = qt.yt().giongDuoc?.(); return !!b && b !== qt.BAI_MAU && (n === 'may' || n === 'thang' && !!b.yt); };
  const bat = () => cd.lap === 'tiep' && !qt.khach();
  const cuoiThich = id => { const t = qt.yt().bang.kho().thich; return !!t.length && t.at(-1).id === id; };
  function toiLuot() {                                     // bài đang phát là bài cuối, sau nó tới lượt phát tiếp
    const b = qt.dang; if (!bat() || qt.hangDoi.length || !duoc(b)) return false;
    if (b.tam === 'tiep') return true; if (b.tam === 'sp') return qt.sp.chon(1) < 0; if (b.tam === 'thich') return cuoiThich(b.yt);
    return !b.tam && !b.xin && qt.hetHang();
  }

  async function idCua(b) {
    if (b.yt) return b.yt; if (nhoId.has(b.id)) return nhoId.get(b.id);
    const y = chonBan(await qt.yt().timTen(`${b.ten} ${b.caSi || ''}`.trim().slice(0, 120)) || [], { ten: b.ten, caSi: b.caSi || '', dai: b.dai || 0 }); if (y) nhoId.set(b.id, y.id); return y?.id;
  }
  function loc(ds, b, id) {
    const co = new Set([id, b.yt, ...hang.map(x => x.yt)]), nghe = new Set([...da, ...qt.hangPhat().map(x => x.yt), ...qt.yt().bang.kho().qua.slice(0, 30).map(x => x.id)]), ten = [tu(b.ten), ...hang.map(x => tu(x.ten))], ra = { moi: [], cu: [] };
    for (const m of ds) {
      const g = giay(m.dai), t = tu(m.ten); if (!/^[\w-]{11}$/.test(m.id) || co.has(m.id) || g && (g < 60 || g > 720) || ten.some(x => trung(x, t))) continue;
      co.add(m.id); ten.push(t); (nghe.has(m.id) ? ra.cu : ra.moi).push({ id: `tam-${m.id}`, yt: m.id, ten: String(m.ten).slice(0, 200), caSi: String(m.kenh || '').replace(/ - Topic$/, '').slice(0, 200), dai: 0, daiChu: String(m.dai || '').slice(0, 12), tam: 'tiep' });
    }
    return ra.moi.length > 2 ? ra.moi : [...ra.moi, ...ra.cu];
  }
  async function napThat(b) {
    if (Date.now() < (hong.get(khoa(b)) || 0)) return;
    const h = hang, cu = conLai(b); let moi = [];
    try { const id = cu.at(-1)?.yt || await idCua(b), ds = id && await qt.yt().giong(id); if (ds) moi = loc(ds, b, id); } catch { /* coi như không lấy được */ }
    if (hang !== h) return; if (!moi.length) { hong.set(khoa(b), Date.now() + 60000); return; }
    if (cu.length || viTri(b) >= 0) hang = [...hang, ...moi]; else { goc = khoa(b); hang = moi; }
    ve();
  }
  // Còn từ ba bài trở lên thì thôi. Đang lấy cho đúng bài này thì chờ chung.
  function nap(b) {
    if (conLai(b).length > 2) return Promise.resolve(); if (dangNap?.k === khoa(b)) return dangNap.p;
    const n = dangNap = { k: khoa(b), p: napThat(b).finally(() => { if (dangNap === n) dangNap = null; }) }; return n.p;
  }
  // Chọn bài sau bài b rồi phát. con: trong lúc chờ người nghe còn ở bài b không.
  async function tuBai(b, con, vaoDau) {
    if (dangSang && dangSang === khoa(b)) return true; dangSang = khoa(b);
    try {
      if (!conLai(b).length) { const h = setTimeout(() => con() && bao(T('Đang tìm bài cùng kiểu.')), 700); await nap(b); clearTimeout(h); if (!con()) return true; }
      const k = conLai(b)[0]; if (!k) return false;
      if (vaoDau) { const h = qt.hangPhat(); h.length && !b.tam ? bao(T('Hết danh sách rồi, mình phát tiếp bài cùng kiểu.'), T('Lặp lại danh sách'), () => { qt.datLap('het'); qt.phatBai(h[0]); }) : bao(T('Hết danh sách rồi, mình phát tiếp bài cùng kiểu.')); }
      qt.phatBai(k).catch(() => {}); return true;
    } finally { dangSang = null; }
  }
  async function sang() {
    const d = qt.dang; if (await tuBai(d, () => qt.dang === d, d.tam !== 'tiep')) return; if (qt.dang !== d) return;
    if (d.tam === 'sp') return qt.sp.dau(); if (d.tam === 'thich') return qt.yt().sang(1);
    const h = qt.hangPhat(); if (d.tam && qt.app) { qt.boTheo(); qt.app.thoiTheo(); return qt.app.lamWeb('nexttrack'); }      // để YouTube tự chọn
    if (h.length) return qt.phatBai(h[0]).catch(() => {}); bao(T('Chưa tìm được bài cùng kiểu.'));
  }
  // Đang nghe ngoài danh sách của mình (Yêu thích, bảng xếp hạng trên điện thoại): b là { id, ten, caSi }
  const gia = b => ({ yt: b.id, ten: b.ten, caSi: b.caSi, tam: 'tiep' });
  function lui() { const i = viTri(qt.dang); if (i > 0) { qt.phatBai(hang[i - 1]).catch(() => {}); return true; } return false; }

  function ve() {
    const d = qt.dang, o = $('tiepDs'), ds = d && toiLuot() ? conLai(d).slice(0, 5) : [], k = ds.map(b => b.yt).join(); $('tiep').hidden = !ds.length; if (o.dataset.k === k) return; o.dataset.k = k;
    o.replaceChildren(...ds.map(b => qt.yt().bang.dong({ id: b.yt, ten: b.ten, kenh: b.caSi, dai: b.daiChu }, () => qt.phatBai(b).catch(() => {}))));
  }
  setInterval(() => {
    const d = qt.dang; if (d?.yt) { da.add(d.yt); if (da.size > 100) da.delete(da.values().next().value); }
    if (toiLuot() && (qt.xaDang ? qt.yt().luc() : qt.lucBai()) > 8 && (qt.yt().giongDuoc() === 'may' || qt.sapHet())) nap(d);
    ve();
  }, 2000);
  return { toiLuot, sang, lui, ve, nap, bat, cuoiThich, duoc, gia, ke: b => conLai(b)[0] || null, tu: (b, con) => tuBai(gia(b), con, true) };
}
