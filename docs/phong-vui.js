'use strict';
/*
  Các cuộc vui trong phòng nghe chung: bỏ phiếu bài kế, lần lượt làm DJ, hàng chờ lên hát, song ca, thi hát, đoán tên bài, hát tiếp lời, vòng quay, kiểu sân khấu.
  Chủ phòng giữ trạng thái và quyết mọi việc, máy khác chỉ xin và vẽ lại:
    khách bấm gì thì gửi { k: 'viec', v: tên việc, ... }, chủ phòng xử lý ở xuLy() rồi báo cả phòng { k: 'vui', p: phần, d: trạng thái }. Việc của riêng một người thì gửi { k: 'rieng', v, ... }.
  Chủ phòng cũng bấm qua lam() như mọi người, nên mỗi việc chỉ có một chỗ xử lý. Tin tới từ máy khác đều lọc lại ở SACH trước khi dùng, chữ chỉ đặt bằng textContent.
*/
function cheVuiPhong(qt, K) {
  const { $, cd } = qt, S = {}, chuNgan = K.chuNgan, LA = T('Khách chưa đặt tên'); let R = moiR(), nhipVui = 0, henCanh = 0, veCu = {};
  function moiR() { return { phieu: new Map(), cho: new Map(), dem: 0, trongTu: 0, saptoi: null, cham: null, motBai: new Set(), chon: new Map(), thach: new Map(), xinDoan: new Map() }; }
  const chu = () => !!K.xem()?.chu, trong = () => { const p = K.xem(); return !!p && (p.chu ? !!p.san : !!p.mo) && K.b30(); }, toi = () => K.toi(), laChu = i => i === K.soChu(), ten = i => K.nguoi().find(n => n.i === i)?.ten || LA, nay = () => performance.now();
  const e = (the, lop = '', chuTrong) => { const o = document.createElement(the); if (lop) o.className = lop; if (chuTrong !== undefined) o.textContent = chuTrong; return o; }, nut = (chuNut, lop, lam) => { const n = e('button', lop, chuNut); n.type = 'button'; n.onclick = lam; return n; };
  const mang = (a, n) => (Array.isArray(a) ? a : []).slice(0, n), so = (v, a = 0, b = 1e9) => Math.max(a, Math.min(b, Math.round(+v) || 0)), dsSo = a => mang(a, 12).filter(i => Number.isInteger(i) && i >= 0 && i < 256), c = (s, n) => chuNgan(s, n);

  // Lọc tin chủ phòng gửi tới
  const SACH = {
    phieu: d => ({ ds: mang(d.ds, 12).map(x => ({ id: so(x?.id), ten: c(x?.ten, 80), ca: c(x?.ca, 60), cua: so(x?.cua, 0, 255), ai: dsSo(x?.ai) })) }),
    dj: d => ({ i: so(d.i, 0, 255), con: so(d.con, 0, 5), moi: so(d.moi, 1, 5) }),
    cho: d => ({ ds: mang(d.ds, 12).map(x => ({ id: so(x?.id), i: so(x?.i, 0, 255), ten: c(x?.ten, 24), bai: c(x?.bai, 80), ca: c(x?.ca, 60) })), goi: d.goi && typeof d.goi === 'object' ? { id: so(d.goi.id), i: so(d.goi.i, 0, 255) } : null }),
    thi: d => ({ kq: mang(d.kq, 12).map(x => ({ ai: dsSo(x?.ai).slice(0, 2), ten: c(x?.ten, 54), bai: c(x?.bai, 80), may: x?.may == null ? null : so(x.may, 0, 100), sao: Math.max(0, Math.min(5, +x?.sao || 0)), so: so(x?.so, 0, 12), diem: so(x?.diem, 0, 100) })), cham: d.cham && typeof d.cham === 'object' ? { ten: c(d.cham.ten, 54), ai: dsSo(d.cham.ai), da: dsSo(d.cham.da) } : null, cup: !!d.cup }),
    doan: d => ({ vong: so(d.vong, 1, 20), tong: so(d.tong, 1, 20), moc: ['cho', 'nghe', 'dap', 'het'].includes(d.moc) ? d.moc : 'cho', diem: mang(d.diem, 12).map(x => ({ i: so(x?.i, 0, 255), ten: c(x?.ten, 24), d: so(x?.d, 0, 99) })), goi: c(d.goi, 160), dap: d.dap && typeof d.dap === 'object' ? { ten: c(d.dap.ten, 100), ca: c(d.dap.ca, 60), ai: d.dap.ai == null ? null : so(d.dap.ai, 0, 255), tenAi: c(d.dap.tenAi, 24) } : null }),
    tiep: d => ({ i: so(d.i, 0, 255), ten: c(d.ten, 24), tu: Math.max(0, +d.tu || 0), den: Math.max(0, Math.min((+d.tu || 0) + 25, +d.den || 0)), khoa: String(d.khoa ?? '').slice(0, 300), dung: dsSo(d.dung), sai: dsSo(d.sai), xong: !!d.xong }),
    quay: d => ({ lan: so(d.lan), ds: mang(d.ds, 12).map(x => ({ i: so(x?.i, 0, 255), ten: c(x?.ten, 24) })), k: so(d.k, 0, 11), moc: ['quay', 'chon', 'de', 'thach', 'xong'].includes(d.moc) ? d.moc : 'quay', viec: c(d.viec, 10), thach: c(d.thach, 120), cua: c(d.cua, 24), da: dsSo(d.da) }),
    canh: d => ({ c: SAN_KIEU.includes(d.c) ? d.c : 'san' }),
    bang: d => BANG_PHONG.sach(d, chuNgan),
  };
  const PHAN = Object.keys(SACH);
  const bao = p => { K.gui30({ k: 'vui', p, d: S[p] || null }); doi(p); if (p === 'phieu' || p === 'cho') K.doiKeThua(); }, lam = (v, d = {}) => { if (!K.xem()) return; chu() ? xuLy(toi(), { ...d, v }) : K.gui({ ...d, k: 'viec', v }); };
  const rieng = (i, m) => laChu(i) ? nhanRieng(m) : K.so(i)?.b30 && K.so(i).day.gui({ ...m, k: 'rieng' });
  const giay = () => { const d = qt.daiNghe(), t = qt.lucBai(); return d > 0 ? d - t : Infinity; }, dangChay = () => { const x = qt.xaDang, w = qt.webTin; return x ? !!x.chay && !x.dangMo : qt.tab ? !!w?.chay : !!qt.dang && !qt.au.paused; }, khoaBai = b => b.yt ? `yt${b.yt}` : b.id;

  // ================= Chủ phòng xử lý từng việc =================
  // i: số của người bấm
  function xuLy(i, t) {
    const p = K.xem(), la = laChu(i), k = la ? null : K.so(i); if (!p || !la && !k) return;
    const f = {
      // ---- Bỏ phiếu bài kế ----
      deCu() {
        if (!S.phieu) return; const r = K.docBai(k, t.b); if (!r) return; const cu = S.phieu.ds.find(x => x.cua === i); if (cu) boPhieu(cu.id); if (S.phieu.ds.length > 11) return;
        for (const x of S.phieu.ds) x.ai = x.ai.filter(y => y !== i); const id = ++R.dem; S.phieu.ds.push({ id, ten: r.chu, ca: r.ca, cua: i, ai: [i] }); R.phieu.set(id, { i, b: r.b }); bao('phieu');
      },
      bau() { const x = S.phieu?.ds.find(x => x.id === t.id); if (!x) return; const co = x.ai.includes(i); for (const y of S.phieu.ds) y.ai = y.ai.filter(z => z !== i); if (!co) x.ai.push(i); bao('phieu'); },
      rut() { const x = S.phieu?.ds.find(x => x.id === t.id); if (x && (la || x.cua === i)) { boPhieu(x.id); bao('phieu'); } },
      batPhieu() { if (!la) return; S.phieu = S.phieu ? null : { ds: [] }; R.phieu.clear(); if (S.phieu) K.he(T('Chủ phòng mở bỏ phiếu chọn bài kế. Mỗi người đề xuất một bài.')); bao('phieu'); },
      chotPhieu() { if (la) chotPhieu(true); },
      // ---- Lần lượt làm DJ ----
      batDj() { if (!la) return; if (S.dj) { S.dj = null; K.he(T('Hết giờ làm DJ, chủ phòng lại mở nhạc.')); } else { S.dj = { i: nguoiKe(-1), moi: so(t.n, 1, 3), con: so(t.n, 1, 3) }; R.djKhoa = K.khoa(); baoDj(); } bao('dj'); K.baoNguoi(); },
      djKe() { if (S.dj && (la || S.dj.i === i)) djKe(); },
      djBai() { if (!S.dj || S.dj.i !== i || !S.dj.con) return; const r = K.docBai(k, t.b); if (r) K.layBai(k, r.b).then(b => { if (b && S.dj?.i === i && S.dj.con) djNhan(i, b, r.chu); }); },
      motBai() { if (!R.motBai.has(i)) return; const r = K.docBai(k, t.b); if (!r) return; R.motBai.delete(i); K.baoNguoi(); K.he(T`${ten(i)} chọn bài ${K.gonTen(r.chu)}.`); K.layBai(k, r.b).then(b => { if (b) { ghiChon(i, b, r.chu); qt.phatBai(b); } }); if (S.quay) { S.quay = null; bao('quay'); } },
      // ---- Hàng chờ lên hát ----
      ghiTen() {
        if (!cd.choHat && !la) return rieng(i, { v: 'chu', c: T('Chủ phòng đang tắt phần hát cho cả phòng.') }); const r = t.nay ? { b: null, chu: K.chuNgan(baiNay(), 80) || T('Bài đang mở'), ca: '' } : K.docBai(k, t.b); if (!r) return; S.cho ??= { ds: [], goi: null };
        const cu = S.cho.ds.find(x => x.i === i); if (cu && S.cho.goi?.id !== cu.id) boCho(cu.id); if (S.cho.ds.length > 11 || S.cho.ds.some(x => x.i === i)) return; const id = ++R.dem, x = { id, i, ten: ten(i), bai: r.chu, ca: r.ca || '' }, truoc = R.uuTien === i; if (truoc) { R.uuTien = null; S.cho.ds.unshift(x); } else S.cho.ds.push(x);
        R.cho.set(id, { i, b: r.b }); K.he(T`${ten(i)} ghi tên hát bài ${K.gonTen(r.chu)}.`); if (truoc && !p.sanHat) { S.cho.goi = { id, i }; nhanLuot(i); } else bao('cho'); if (S.quay && truoc) { S.quay = null; bao('quay'); }
      },
      boTen() { const x = S.cho?.ds.find(x => x.id === t.id); if (x && (la || x.i === i)) { boCho(x.id); bao('cho'); } },
      len1() { const n = S.cho?.ds.findIndex(x => x.id === t.id); if (la && n > 0) { S.cho.ds.unshift(S.cho.ds.splice(n, 1)[0]); bao('cho'); } },
      goiKe() { if (la) { if (p.sanHat) return qt.bao(T`${K.tenSan(p.sanHat)} đang hát. Hết bài rồi gọi người kế nhé.`); goiKe(); } },
      nhanLuot() { nhanLuot(i); }, nhuong() { if (S.cho?.goi?.i === i) { boCho(S.cho.goi.id); K.he(T`${ten(i)} nhường lượt hát.`); R.trongTu = nay(); bao('cho'); } },
      // ---- Song ca ----
      moiCa() { const s = p.sanHat, j = +t.i; if (!s || s.i !== i || s.i2 !== undefined || j === i || !laChu(j) && !K.so(j)?.b30 || K.so(j)?.cam) return; p.ca = { i: j, den: nay() + 40000 }; rieng(j, { v: 'moiCa', ten: ten(i) }); },
      nhanCa() { if (p.ca?.i !== i || !p.sanHat) return rieng(i, { v: 'chu', c: T('Lời rủ song ca đã hết hạn.') }); p.ca.den = nay() + 60000; rieng(i, { v: 'vaoCa' }); },
      khongCa() { if (p.ca?.i !== i) return; p.ca = null; if (p.sanHat) rieng(p.sanHat.i, { v: 'chu', c: T`${ten(i)} chưa hát cùng được.` }); },
      xinCa() { const s = p.sanHat; if (!s || s.i2 !== undefined || s.i === i || !cd.choHat && !la) return; (R.xinCa ??= new Map()).set(i, nay()); rieng(s.i, { v: 'xinCa', i, ten: ten(i) }); },
      choCa() { const j = +t.i; if (p.sanHat?.i !== i || p.sanHat.i2 !== undefined || !(nay() - R.xinCa?.get(j) < 60000)) return; p.ca = { i: j, den: nay() + 60000 }; rieng(j, { v: 'vaoCa' }); },
      khongChoCa() { const j = +t.i; if (p.sanHat?.i !== i || !R.xinCa?.delete(j)) return; rieng(j, { v: 'chu', c: T`${ten(i)} chưa hát cùng được.` }); },
      thoiCa() { const s = p.sanHat; if (!s || s.i !== i || s.i2 === undefined) return; const j = s.i2; if (!laChu(j)) K.so(j)?.day.gui({ k: 'moiXuong', het: 1 }); else qt.kara.dong(); K.xuongSan(j); },
      // ---- Thi hát ----
      batThi() { if (!la) return; clearTimeout(R.cham?.h); R.cham = null; S.thi = S.thi ? null : { kq: [], cham: null, cup: false }; K.he(S.thi ? T('Cuộc thi hát bắt đầu. Ai muốn thi thì ghi tên trong mục Vui chơi.') : T('Cuộc thi hát đã kết thúc.')); bao('thi'); },
      cham() { const r = R.cham; if (!r || !S.thi?.cham || r.ai.includes(i)) return; r.phieu.set(i, so(t.s, 1, 5)); S.thi.cham.da = [...r.phieu.keys()]; bao('thi'); if (K.nguoi().filter(n => !r.ai.includes(n.i) && (laChu(n.i) || K.so(n.i)?.b30)).every(n => r.phieu.has(n.i))) chotCham(); },
      traoCup() { if (!la || !S.thi?.kq.length) return; if (S.thi.cham) chotCham(); S.thi.cup = true; if (S.bang) { S.bang.cup = { ten: S.thi.kq[0].ten, d: S.thi.kq[0].diem }; baoBang(); } K.he(T`${S.thi.kq[0].ten} đoạt cúp với ${S.thi.kq[0].diem} điểm.`); bao('thi'); },
      // ---- Đoán tên bài ----
      batDoan() { const n = so(t.n, 0, 999); if (n < 4) return; if (la) return batDoan(i, so(t.vong, 3, 10)); R.xinDoan.set(i, nay()); qt.bao(T`${ten(i)} muốn mở trò Đoán tên bài bằng nhạc của mình.`, T('Cho chơi'), () => batDoan(i, 5), 15000); },
      doanKhuc() { const d = R.doan; if (!d || S.doan?.moc !== 'cho' || d.nguon !== i || t.n !== S.doan.vong) return; const m = so(t.m, 1, 8), j = so(t.j, 0, 7); if (typeof t.d !== 'string' || t.d.length > 7e4 || !/^[\w+/=]*$/.test(t.d)) return; if (!j) { d.ten = c(t.ten, 120); d.ca = c(t.ca, 80); d.khuc = []; } d.khuc[j] = t.d; if (d.khuc.filter(Boolean).length >= m) phatDoan(); },
      doanTra() { nghe(i, ten(i), String(t.t ?? '')); },
      thoiDoan() { if (la) dongDoan(); },
      // ---- Hát tiếp lời ----
      batTiep() { if (la) batTiep(Number.isInteger(t.i) ? t.i : null); },
      tiepCham() { const x = S.tiep; if (!x || x.xong || i === x.i || qt.lucBai() < x.den - 1) return; x.dung = x.dung.filter(y => y !== i); x.sai = x.sai.filter(y => y !== i); (t.d ? x.dung : x.sai).push(i); bao('tiep'); if (x.dung.length + x.sai.length >= K.nguoi().filter(n => n.i !== x.i && (laChu(n.i) || K.so(n.i)?.b30)).length) chotTiep(); },
      thoiTiep() { if (la && S.tiep) { S.tiep = null; bao('tiep'); } },
      // ---- Vòng quay ----
      batQuay() { if (la) batQuay(); }, thoiQuay() { if (la && S.quay) { clearTimeout(R.henQuay); S.quay = null; R.uuTien = null; bao('quay'); } },
      chonQuay() {
        const q = S.quay; if (!q || q.moc !== 'chon' || q.ds[q.k]?.i !== i && !la) return; const j = q.ds[q.k].i; q.viec = ['hat', 'bai', 'thach'].includes(t.c) ? t.c : 'hat'; if (q.viec === 'hat') { R.uuTien = j; q.moc = 'xong'; rieng(j, { v: 'quayHat' }); } else if (q.viec === 'bai') { R.motBai.add(j); q.moc = 'xong'; K.baoNguoi(); rieng(j, { v: 'quayBai' }); }
        else { q.moc = 'de'; q.da = []; R.thach.clear(); clearTimeout(R.henQuay); R.henQuay = setTimeout(chotThach, 25000); } bao('quay');
      },
      deThach() { const q = S.quay, s = c(t.t, 120); if (q?.moc !== 'de' || i === q.ds[q.k].i || !s) return; R.thach.set(i, s); q.da = [...R.thach.keys()]; bao('quay'); if (R.thach.size >= q.ds.length - 1) chotThach(); },
      // ---- Kiểu sân khấu ----
      canh() { if (!la) return; S.canh = { c: cd.sanKhau }; bao('canh'); },
    }; if (Object.hasOwn(f, t.v)) f[t.v]();
  }
  const boPhieu = id => { S.phieu.ds = S.phieu.ds.filter(x => x.id !== id); R.phieu.delete(id); }, boCho = id => { S.cho.ds = S.cho.ds.filter(x => x.id !== id); R.cho.delete(id); if (S.cho.goi?.id === id) S.cho.goi = null; };
  const baiNay = () => qt.xaDang?.ten || qt.webTin?.ten || qt.dang?.ten || '', nguoiKe = i => { const ds = K.nguoi().map(n => n.i).filter(j => laChu(j) || K.so(j)?.b30).sort((a, b) => a - b); return ds.find(j => j > i) ?? ds[0]; };

  // ---- Bảng thành tích: ai chọn bài nào, bài đó được mấy người thích ----
  let henBang = 0; const baoBang = () => { henBang ||= setTimeout(() => { henBang = 0; if (chu() && S.bang) bao('bang'); }, 900); };       // gom lại, mưa tim cũng chỉ báo mỗi giây một lần
  function ghiChon(i, b, bai) { const k = khoaBai(b); R.chon.delete(k); R.chon.set(k, { i, ten: ten(i), bai: chuNgan(bai || b.ten, 80) }); if (R.chon.size > 60) R.chon.delete(R.chon.keys().next().value); }
  // Có người thả tim, vỗ tay lúc nhạc đang chạy. Mỗi người tính một lần cho một bài, tự thích bài mình chọn thì không tính. Đang có người hát thì đó là khen người hát.
  function thich(i) {
    const p = K.xem(), k = K.khoa(); if (!S.bang || !p?.chu || p.sanHat || !k || !dangChay()) return; const r = R.chon.get(k) || { i: K.soChu(), ten: ten(K.soChu()), bai: chuNgan(baiNay(), 80) }; if (r.i === i || !r.bai) return;
    let x = S.bang.chon.find(y => y.i === r.i && y.bai === r.bai); if (x?.ai.includes(i)) return; if (!x) { if (S.bang.chon.length > 11) S.bang.chon.pop(); S.bang.chon.push(x = { i: r.i, ten: r.ten, bai: r.bai, ai: [] }); } x.ai.push(i); S.bang.chon.sort((a, b) => b.ai.length - a.ai.length); baoBang();
  }
  // ---- Bỏ phiếu ----
  async function chotPhieu(ngay) {
    const ds = S.phieu?.ds; if (!ds?.length || R.dangChot) return; const x = ds.reduce((a, b) => b.ai.length > a.ai.length ? b : a), r = R.phieu.get(x.id); R.dangChot = true; boPhieu(x.id); bao('phieu'); K.he(T`Bài được chọn: ${K.gonTen(x.ten)}, ${x.ai.length} phiếu.`);
    const b = await K.layBai(laChu(r.i) ? null : K.so(r.i), r.b).catch(() => null); R.dangChot = false; if (!chu()) return; if (!b) return K.he(T`Chưa lấy được bài ${K.gonTen(x.ten)} từ máy của ${ten(r.i)}.`); ghiChon(r.i, b, x.ten); ngay ? qt.phatBai(b) : K.xepKe(b, x.ten);
  }
  // ---- DJ ----
  function baoDj() { K.he(T`Tới lượt ${ten(S.dj.i)} làm DJ.`); rieng(S.dj.i, { v: 'dj', n: S.dj.moi }); }
  function djKe() { const j = nguoiKe(S.dj.i); S.dj.i = j; S.dj.con = S.dj.moi; R.djBai = null; R.djKhoa = K.khoa(); baoDj(); bao('dj'); K.baoNguoi(); }
  function djNhan(i, b, tenBai) { ghiChon(i, b, tenBai); S.dj.con--; R.djBai = S.dj.con ? null : khoaBai(b); K.he(T`${ten(i)} chọn bài ${K.gonTen(tenBai)}.`); if (dangChay()) K.xepKe(b, tenBai); else qt.phatBai(b); bao('dj'); if (!S.dj.con) K.baoNguoi(); }
  // ---- Hàng chờ ----
  function goiKe() { const x = S.cho?.ds[0]; if (!x || S.cho.goi || R.saptoi > nay()) return; S.cho.goi = { id: x.id, i: x.i }; R.goiDen = nay() + 30000; rieng(x.i, { v: 'toiLuot', bai: x.bai }); bao('cho'); }
  async function nhanLuot(i) {
    const g = S.cho?.goi, r = g && R.cho.get(g.id), p = K.xem(); if (!g || g.i !== i || !r || p.sanHat) return; const x = S.cho.ds.find(y => y.id === g.id); boCho(g.id); R.saptoi = nay() + 60000; bao('cho'); K.he(T`Mời ${ten(i)} lên hát bài ${K.gonTen(x.bai)}.`);
    const b = r.b && await K.layBai(laChu(i) ? null : K.so(i), r.b).catch(() => null); if (!chu()) return; if (r.b && !b) { R.saptoi = 0; return K.he(T`Chưa lấy được bài ${K.gonTen(x.bai)} từ máy của ${ten(i)}.`); }
    if (b) { ghiChon(i, b, x.bai); qt.phatBai(b); } else { qt.datLuc(0); if (!dangChay()) qt.doiPhat(); } rieng(i, { v: 'lenDi', khoa: b ? khoaBai(b) : '' });
  }
  // Hát xong: đang thi thì cho chấm, còn người chờ thì mời ca sĩ xuống
  function hatXong(s, tb) {
    if (S.bang && tb !== null) { for (const i of [s.i, s.i2]) if (i !== undefined) { const cu = S.bang.hat.find(x => x.i === i); if (cu && cu.d >= tb) continue; const x = { i, ten: ten(i), bai: chuNgan(baiNay(), 80), d: Math.round(tb) }; S.bang.hat = [...S.bang.hat.filter(y => y !== cu), x].sort((a, b) => b.d - a.d).slice(0, 12); } baoBang(); }
    if (S.thi && !S.thi.cup) { clearTimeout(R.cham?.h); const ai = [s.i, s.i2].filter(x => x !== undefined); R.cham = { ai, ten: K.tenSan(s), may: tb, bai: chuNgan(baiNay(), 80), phieu: new Map(), h: setTimeout(chotCham, 25000) }; S.thi.cham = { ten: R.cham.ten, ai, da: [] }; bao('thi'); }
    if (S.cho?.ds.length || S.thi) setTimeout(() => { const p = K.xem(); if (!p?.chu || p.sanHat !== s) return; for (const j of [s.i2, s.i]) if (j !== undefined) { if (!laChu(j)) { K.so(j)?.day.gui({ k: 'moiXuong', het: 1 }); K.xuongSan(j); } else { qt.kara.dong(); K.xuongSan(j); const luu = qt.kara.banThu(); if (luu) qt.bao(T('Cảm ơn bạn đã hát.'), T('Lưu bài vừa hát'), luu, 20000); } } R.trongTu = nay(); }, 10000);
  }
  function chotCham() {
    const r = R.cham; if (!r || !S.thi) return; clearTimeout(r.h); R.cham = null; const v = [...r.phieu.values()], sao = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0, diem = v.length ? r.may === null ? Math.round(sao * 20) : Math.round(r.may / 2 + sao * 10) : r.may ?? 0;
    const x = { ai: r.ai, ten: r.ten, bai: r.bai, may: r.may, sao: Math.round(sao * 10) / 10, so: v.length, diem }, khoa = r.ai.join(), cu = S.thi.kq.find(y => y.ai.join() === khoa); if (!cu || cu.diem < diem) S.thi.kq = [...S.thi.kq.filter(y => y !== cu), x]; S.thi.kq.sort((a, b) => b.diem - a.diem); S.thi.cham = null; K.he(T`${r.ten} được ${diem} điểm trong cuộc thi.`); bao('thi');
  }

  // ---- Đoán tên bài: máy ra đề tự chọn bài và cắt 12 giây gửi cả phòng, trên màn hình không hiện tên nên người ra đề cũng đoán được ----
  const tron = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  function dapAn(tenBai, ca) {                               // tên file hay có thêm ca sĩ, "official mv"... nên tách ra rồi so từng phần
    const bo = tenBai.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[([{【][^)\]}】]*[)\]}】]/g, ' ').replace(/\b(official|music|video|lyrics?|audio|mv|hd|4k|karaoke|remix|cover|live|8d)\b/gi, ' '), ds = bo.split(/\s[-–|]\s|\s*[|｜]\s*/).map(tron).filter(x => x.length > 1), caS = tron(ca || ''), khac = ds.filter(x => x !== caS && !(caS && caS.includes(x)));
    return khac.length ? khac : [tron(bo) || tron(tenBai)];
  }
  function gan(a, b) { const n = a.length, m = b.length; if (Math.abs(n - m) > 4) return 9; let d = Array.from({ length: m + 1 }, (_, j) => j); for (let i = 1; i <= n; i++) { const g = [i]; for (let j = 1; j <= m; j++) g[j] = Math.min(d[j] + 1, g[j - 1] + 1, d[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); d = g; } return d[m]; }
  const dungTen = (tra, dap) => { const t = tron(tra); return t.length > 1 && dap.some(d => t === d || t.length < 90 && ` ${t} `.includes(` ${d} `) || d.length > 4 && gan(t, d) <= Math.floor(d.length / 6)); };
  const fileCo = () => qt.ds.filter(b => b.blob && b !== qt.BAI_MAU && b.dai > 30 && b.dai < 900);
  function batDoan(nguon, tong) { if (S.doan && S.doan.moc !== 'het') return; if (K.xem().sanHat) return qt.bao(T('Đang có người hát. Hết bài rồi chơi nhé.')); if (dangChay()) qt.doiPhat(); S.doan = { vong: 0, tong, diem: [], goi: '', dap: null, moc: 'cho' }; R.doan = { nguon, daRa: [] }; K.he(T('Trò Đoán tên bài bắt đầu. Ai gõ đúng tên trước thì được điểm.')); vongMoi(); }
  function vongMoi() { const d = S.doan; if (!d || !R.doan) return; clearTimeout(R.doan.h); if (d.vong >= d.tong) { d.moc = 'het'; const x = d.diem[0]; if (x && S.bang) { const y = S.bang.doan.find(y => y.i === x.i); if (y) { y.n++; y.ten = x.ten; } else S.bang.doan.push({ i: x.i, ten: x.ten, n: 1 }); S.bang.doan.sort((a, b) => b.n - a.n); baoBang(); } K.he(x ? T`${x.ten} thắng trò Đoán tên bài với ${x.d} điểm.` : T('Hết trò Đoán tên bài, chưa ai được điểm.')); return bao('doan'); } d.vong++; d.moc = 'cho'; d.goi = ''; d.dap = null; bao('doan'); R.doan.khuc = []; R.doan.h = setTimeout(dongDoan, 25000); rieng(R.doan.nguon, { v: 'catDoan', n: d.vong }); }
  function phatDoan() { const d = R.doan; clearTimeout(d.h); d.dap = dapAn(d.ten, d.ca); d.khuc.forEach((x, j) => { const m = { v: 'khuc', n: S.doan.vong, j, m: d.khuc.length, d: x }; for (const n of K.nguoi()) rieng(n.i, m); }); S.doan.moc = 'nghe'; bao('doan'); d.h = setTimeout(goiY, 13000); }
  function goiY() { const d = R.doan; if (S.doan?.moc !== 'nghe') return; const goc = d.dap[0].split(' '); S.doan.goi = goc.map(w => `${w[0].toUpperCase()}${'_'.repeat(w.length - 1)}`).join(' '); bao('doan'); d.h = setTimeout(() => chotVong(null), 17000); }
  function nghe(i, tenAi, tra) { if (S.doan?.moc !== 'nghe' || !R.doan?.dap || !dungTen(tra, R.doan.dap)) return false; chotVong(i, tenAi); return true; }
  function chotVong(i, tenAi) {
    const d = S.doan; if (!d || d.moc !== 'nghe') return; clearTimeout(R.doan.h); if (i !== null) { const x = d.diem.find(y => y.i === i); x ? x.d++ : d.diem.push({ i, ten: tenAi, d: 1 }); d.diem.sort((a, b) => b.d - a.d); K.he(T`${tenAi} đoán đúng: ${K.gonTen(R.doan.ten)}.`); }
    d.moc = 'dap'; d.dap = { ten: R.doan.ten, ca: R.doan.ca, ai: i, tenAi: tenAi || '' }; bao('doan'); R.doan.h = setTimeout(vongMoi, 6000);
  }
  function dongDoan() { if (!S.doan) return; clearTimeout(R.doan?.h); const hong = S.doan.moc === 'cho' && R.doan; S.doan = null; R.doan = null; if (hong) K.he(T('Trò Đoán tên bài đã dừng.')); bao('doan'); }
  // Máy ra đề: cắt 12 giây ở quãng giữa bài, nén như tiếng nói trong phòng
  let daRa = new Set();
  async function catDoan(n) {
    if (n === 1) daRa = new Set(); const ds = fileCo().filter(b => !daRa.has(b.id)), b = ds[Math.random() * ds.length | 0] || fileCo()[0]; if (!b) return; daRa.add(b.id);
    try {
      const m = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await b.blob.arrayBuffer()), N = 281, tu = Math.floor(m.duration * (.25 + Math.random() * .35) * 48000), L = m.getChannelData(0), P = m.numberOfChannels > 1 ? m.getChannelData(1) : L, s = {}, ra = new Uint8Array(N * TiengPhong.CO), v = new Float32Array(2048); let dinh = .05; for (let i = 0; i < N * 2048; i += 7) dinh = Math.max(dinh, Math.abs(L[tu + i] || 0)); const g = Math.min(4, .8 / dinh);
      for (let q = 0; q < N; q++) { for (let i = 0; i < 2048; i++) { const x = tu + q * 2048 + i; v[i] = ((L[x] || 0) + (P[x] || 0)) / 2 * g; } ra.set(new Uint8Array(TiengPhong.nen(v, s, 1, q, 0, 0)), q * TiengPhong.CO); }
      let chuoi = ''; for (let i = 0; i < ra.length; i += 32768) chuoi += String.fromCharCode(...ra.subarray(i, i + 32768)); const m64 = btoa(chuoi), KH = 6e4, tong = Math.ceil(m64.length / KH); for (let j = 0; j < tong; j++) lam('doanKhuc', { n, j, m: tong, d: m64.slice(j * KH, (j + 1) * KH), ...j ? {} : { ten: b.ten, ca: b.caSi } });
    } catch (loi) { console.warn('Cắt bài để đố:', loi); if (ds.length > 1) catDoan(n); }
  }
  let khucDo = null, tiengDo = null;
  function nhanKhuc(t) { const n = so(t.n, 1, 20), m = so(t.m, 1, 8), j = so(t.j, 0, 7); if (typeof t.d !== 'string' || t.d.length > 7e4) return; if (khucDo?.n !== n) khucDo = { n, ds: [] }; khucDo.ds[j] = t.d; if (khucDo.ds.filter(Boolean).length < m) return; let d; try { d = Uint8Array.from(atob(khucDo.ds.join('')), x => x.charCodeAt(0)); } catch { return; } khucDo = null; phatDo(d); }
  function dungDo() { if (!tiengDo) return; try { tiengDo.s.stop(); } catch { /* xong rồi */ } tiengDo = null; }
  async function phatDo(d) {
    dungDo(); await qt.moMay(); const { ctx } = qt, N = Math.floor(d.length / TiengPhong.CO), b = ctx.createBuffer(1, N * 2048, 48000), m = {}; if (!N) return; for (let i = 0; i < N; i++) { const g = TiengPhong.doc(d.buffer.slice(i * TiengPhong.CO, (i + 1) * TiengPhong.CO)); if (g) b.copyToChannel(TiengPhong.moRa(g, m), 0, i * 2048); }
    const s = new AudioBufferSourceNode(ctx, { buffer: b, loop: true }), g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(cd.volume ** 1.3, ctx.currentTime, .15); s.connect(g).connect(ctx.destination); s.start(); tiengDo = { s, g, tu: ctx.currentTime }; qt.banRon.add('phong'); s.onended = () => { g.disconnect(); if (!dangChay() && !K.mic) { qt.banRon.delete('phong'); qt.choNghi(); } };
  }

  // ---- Hát tiếp lời: tới câu đã chọn thì mọi máy cùng tắt nhạc, giấu lời, người được gọi hát tiếp ----
  function batTiep(j) {
    if (S.tiep && !S.tiep.xong) return; const p = K.xem(); if (p.sanHat) return qt.bao(T('Đang có người hát. Hết bài rồi chơi nhé.')); if (!dangChay()) return qt.bao(T('Mở một bài có lời trước đã.')); const ds = qt.loi().ban().dong, t = qt.lucBai();
    const co = ds.map((d, k) => ({ d, k })).filter(({ d, k }) => d.t > t + 9 && d.t < t + 40 && d.chu.split(/\s+/).length > 2 && ds[k + 1]?.t - d.t > 1.2 && ds[k + 1].t - d.t < 14); if (!co.length) return qt.bao(ds.length ? T('Đoạn này không có câu nào để đố. Đợi tới lúc bài có lời rồi bấm lại nhé.') : T('Bài này chưa có lời chạy theo nhạc nên chưa chơi được.'));
    const { d, k } = co[Math.random() * co.length | 0]; let het = ds[k + 1].t, q = k + 1; while (het - d.t < 5 && ds[q + 1] && ds[q].chu && ds[q + 1].t - d.t < 11) het = ds[++q].t; const nguoi = K.nguoi().filter(n => laChu(n.i) || K.so(n.i)?.b30 && !n.cam), x = nguoi.find(n => n.i === j) || nguoi[Math.random() * nguoi.length | 0];
    S.tiep = { i: x.i, ten: x.ten, tu: d.t, den: het, khoa: K.khoa(), dung: [], sai: [], xong: false }; K.he(T`${x.ten} được gọi hát tiếp lời.`); bao('tiep');
  }
  function chotTiep() { const x = S.tiep; if (!x || x.xong) return; x.xong = true; const n = x.dung.length + x.sai.length; K.he(!n ? T`${x.ten} hát tiếp lời xong rồi.` : x.dung.length >= x.sai.length ? T`Cả phòng chấm ${x.ten} hát đúng lời, ${x.dung.length} trên ${n} phiếu.` : T`Cả phòng chấm ${x.ten} hát chưa đúng lời, ${x.sai.length} trên ${n} phiếu.`); bao('tiep'); setTimeout(() => { if (S.tiep === x) { S.tiep = null; bao('tiep'); } }, 5000); }
  let imDang = false, tiepCu = '';
  function imNhac(co) { if (imDang === co) return; imDang = co; const v = cd.volume; if (!qt.banRon.has('tat')) { qt.may?.volume?.gain.setTargetAtTime(co ? 0 : v * v, qt.ctx.currentTime, co ? .04 : .1); if (qt.xaDang?.thang) qt.yt().datVolume(co ? 0 : v); } }
  function nhipTiep() {                                      // mười lần mỗi giây, chỉ khi đang chơi
    const x = S.tiep, o = $('vuiNoi'), hop = document.querySelector('dialog:modal') || document.body, t = qt.lucBai() + .05, dung = x && K.khoa() === x.khoa;
    if (!x || !dung || x.xong) { if (imDang) imNhac(false); document.body.classList.remove('giau-loi'); if (tiepCu) { tiepCu = ''; o.hidden = true; } if (!x) { clearInterval(henCanh); henCanh = 0; } else if (chu() && !dung && !x.xong) { S.tiep = null; bao('tiep'); } return; }
    const minh = x.i === toi(), trongDoan = t >= x.tu - .12 && t < x.den - .1, sap = x.tu - t; imNhac(trongDoan); document.body.classList.toggle('giau-loi', t > x.tu - 6 && t < x.den);
    const moc = t < x.tu - 4 ? 'dau' : t < x.tu ? `d${Math.ceil(sap)}` : t < x.den ? 'hat' : `cham${x.dung.length}-${x.sai.length}${x.dung.includes(toi()) || x.sai.includes(toi())}`, khoa = `${moc}${minh}${K.mic}${hop.id}`; if (chu() && t > x.den + 14) return chotTiep(); if (khoa === tiepCu) return; tiepCu = khoa;
    if (o.parentElement !== hop) hop.append(o); o.hidden = false; const b = e('b'), s = e('span'), nuts = []; b.textContent = moc === 'dau' ? minh ? T('Bạn được gọi hát tiếp lời') : T`${x.ten} sắp hát tiếp lời` : moc[0] === 'd' ? moc.slice(1) : moc === 'hat' ? minh ? T('Hát tiếp đi!') : T`${x.ten} hát tiếp đi!` : minh ? T('Cả phòng đang chấm bạn') : T`${x.ten} hát đúng lời không?`;
    s.textContent = moc === 'dau' ? minh ? K.mic ? T('Nhạc và lời sắp tắt. Bạn hát tiếp câu đó nhé.') : T('Bật micro lên, nhạc và lời sắp tắt.') : T('Tới câu đố thì nhạc và lời cùng tắt.') : moc.startsWith('cham') ? x.dung.length + x.sai.length ? T`${x.dung.length} đúng, ${x.sai.length} sai` : '' : '';
    if (minh && !K.mic && !moc.startsWith('cham')) nuts.push(nut(T('Bật micro'), 'chinh', () => K.micBat())); if (moc.startsWith('cham') && !minh) nuts.push(nut(T('Đúng'), 'chinh', () => lam('tiepCham', { d: 1 })), nut(T('Chưa đúng'), 'phu', () => lam('tiepCham', { d: 0 }))); o.className = moc[0] === 'd' && moc !== 'dau' ? 'dem' : ''; const h = e('div', 'hang'); h.append(...nuts); o.replaceChildren(b, s, ...nuts.length ? [h] : []);
  }

  // ---- Vòng quay ----
  const THACH = [T('Kể một chuyện vui trong tuần này'), T('Hát một câu bằng giọng em bé'), T('Nói ba điều bạn thích ở người ngồi cạnh trong danh sách'), T('Bắt chước tiếng một con vật cho cả phòng đoán'), T('Đọc tên bài đang mở bằng giọng phát thanh viên'), T('Hát một câu bất kỳ có chữ "yêu"'), T('Ngân một nốt thật dài, cả phòng đếm giây')];
  function batQuay() { if (S.quay && S.quay.moc === 'quay') return; const ds = K.nguoi().filter(n => laChu(n.i) || K.so(n.i)?.b30).map(n => ({ i: n.i, ten: n.ten })); if (ds.length < 2) return qt.bao(T('Phòng có từ hai người thì quay mới vui.')); clearTimeout(R.henQuay); S.quay = { lan: ++R.dem, ds, k: Math.random() * ds.length | 0, moc: 'quay', viec: '', thach: '', cua: '', da: [] }; bao('quay'); const q = S.quay; R.henQuay = setTimeout(() => { if (S.quay === q) { q.moc = 'chon'; K.he(T`Vòng quay trúng ${q.ds[q.k].ten}.`); bao('quay'); } }, 5600); }
  function chotThach() { const q = S.quay; if (q?.moc !== 'de') return; clearTimeout(R.henQuay); const ds = [...R.thach], x = ds[Math.random() * ds.length | 0]; q.moc = 'thach'; q.thach = x ? x[1] : THACH[Math.random() * THACH.length | 0]; q.cua = x ? ten(x[0]) : ''; K.he(T`Thử thách cho ${q.ds[q.k].ten}: ${q.thach}`); bao('quay'); }

  // ================= Mỗi giây chủ phòng xem có gì tới lượt =================
  function nhip() {
    const p = K.xem(); if (!p?.chu || !p.san) return; const t = nay(), khoa = K.khoa(), con = giay(), chay = dangChay();
    if (S.phieu?.ds.length && !p.sanHat && khoa && chay && con < 20 && R.chotKhoa !== khoa) { R.chotKhoa = khoa; chotPhieu(false); }
    if (S.dj) { if (laChu(S.dj.i) && S.dj.con && khoa && khoa !== R.djKhoa) { R.djKhoa = khoa; if (--S.dj.con) bao('dj'); else djKe(); } else if (R.djBai && khoa === R.djBai) djKe(); else if (khoa) R.djKhoa = khoa; }
    if (p.sanHat) { R.trongTu = 0; R.saptoi = 0; } else R.trongTu ||= t; if (S.cho?.goi && t > R.goiDen) { K.he(T`${ten(S.cho.goi.i)} chưa trả lời nên nhường lượt.`); boCho(S.cho.goi.id); bao('cho'); }
    if (S.cho?.ds.length && !S.cho.goi && !p.sanHat && !S.doan && !(S.tiep && !S.tiep.xong) && !R.cham && t - R.trongTu > 3000 && !(R.saptoi > t) && (!chay || con < 12 || R.trongTu > (R.hatLuc || 1e18))) goiKe(); if (p.sanHat) R.hatLuc = t;
  }

  // ================= Tin dành riêng cho mình =================
  function nhanRieng(t) {
    const p = K.xem(); if (!p) return;
    if (t.v === 'chu') qt.bao(c(t.c, 160));
    else if (t.v === 'dj') qt.bao(T`Tới lượt bạn làm DJ, chọn ${so(t.n, 1, 5)} bài nhé.`, T('Chọn bài'), djChonBai, 20000);
    else if (t.v === 'toiLuot') qt.bao(T`Tới lượt bạn hát bài ${K.gonTen(c(t.bai, 80))}.`, T('Lên sân khấu'), () => lam('nhanLuot'), 29000);
    else if (t.v === 'lenDi') lenDi(String(t.khoa ?? ''));
    else if (t.v === 'moiCa') qt.bao(T`${c(t.ten, 24)} rủ bạn song ca.`, T('Hát cùng'), () => lam('nhanCa'), 35000, () => lam('khongCa'));
    else if (t.v === 'xinCa') { const i = +t.i; qt.bao(T`${c(t.ten, 24)} xin hát cùng bạn.`, T('Cho lên'), () => lam('choCa', { i }), 30000, () => lam('khongChoCa', { i })); }
    else if (t.v === 'vaoCa') { p.duocCa = nay() + 60000; K.lenHat(); }
    else if (t.v === 'quayHat') chonBai(T('Bạn hát bài nào?'), true).then(b => b && lam('ghiTen', b.nay ? { nay: 1 } : { b }));
    else if (t.v === 'quayBai') chonBai(T('Chọn một bài cho cả phòng')).then(b => b && lam('motBai', { b }));
    else if (t.v === 'catDoan') catDoan(so(t.n, 1, 20)); else if (t.v === 'khuc') nhanKhuc(t);
  }
  const djChonBai = () => chonBai(T('Chọn bài cho cả phòng')).then(b => b && lam('djBai', { b }));
  function lenDi(khoa) { const het = nay() + 40000, p = K.xem(), h = setInterval(() => { if (K.xem() !== p || nay() > het) return clearInterval(h); if (khoa && K.khoa() !== khoa || !qt.loi().dangCo() || p.sanHat) return; clearInterval(h); setTimeout(() => K.xem() === p && K.lenHat(), 400); }, 250); }

  // ================= Bảng chọn bài =================
  // Trả về bài theo khuôn mà docBai() bên chủ phòng đọc được, hoặc null
  let chonXong = null, chonNay = false, kqYt = null, lanTim = 0;
  function chonBai(tua, coNay = false) { chonXong?.(null); $('baiTua').textContent = tua; $('baiTim').value = ''; kqYt = null; lanTim++; chonNay = coNay && !!baiNay(); veBai(); const h = $('hopBai'); if (!h.open) h.showModal(); return new Promise(ok => { chonXong = v => { chonXong = null; if (h.open) h.close(); ok(v); }; }); }
  $('hopBai').addEventListener('close', () => chonXong?.(null));
  function goiBai(b) { if (chu()) return { id: b.id, chu: b.ten }; if (b.yt) return { yt: b.yt, chu: b.ten, kenh: b.caSi }; if (!b.blob) return null; if (b.blob.size > K.fileTo) { qt.bao(T('Bài này nặng quá 90 MB nên không gửi sang phòng được.')); return null; } K.ghiGui(b); return { f: { id: b.id, ten: b.ten, caSi: b.caSi, dai: b.dai || 0, co: b.blob.size, kieu: b.blob.type, ...typeof b.loi === 'string' && b.loi && b.loi.length < 6e4 ? { loi: b.loi } : {} }, chu: b.ten }; }
  function veBai() {
    const chuTim = c($('baiTim').value, 80), tu = tron(chuTim).split(' ').filter(Boolean), khop = (a, b) => { const s = tron(`${a} ${b}`); return tu.every(x => s.includes(x)); }, ra = [], hang = (tenBai, phu, lay) => { const li = e('li'), n = nut('', '', () => { const v = lay(); if (v) chonXong?.(v); }), t = e('b', '', tenBai), m = e('small', '', phu); n.append(t, m); li.append(n); return li; }, dau = s => e('li', 'dau-nhom', s);
    if (chonNay && !tu.length) ra.push(hang(T`Bài đang mở: ${K.gonTen(baiNay())}`, T('Phát lại từ đầu lúc bạn lên hát'), () => ({ nay: 1 })));
    const cua = qt.ds.filter(b => (b.yt || b.blob) && b !== qt.BAI_MAU && khop(b.ten, b.caSi)).slice(0, 80), chuP = chu() ? [] : mang(K.dsChu(), 300).filter(b => khop(b.ten, b.caSi)).slice(0, 80);
    if (kqYt) ra.push(dau('YouTube'), ...kqYt.length ? kqYt.slice(0, 20).map(b => hang(b.ten, [b.kenh, b.dai].filter(Boolean).join(', '), () => ({ yt: b.id, chu: b.ten, kenh: b.kenh }))) : [e('li', 'mo-ta', T('Không thấy bài nào. Thử gõ tên khác xem.'))]); else if (chuTim.length > 1 && qt.yt().timBai) { const li = hang(T`Tìm “${chuTim}” trên YouTube`, '', () => { timYt(chuTim); return null; }); li.className = 'tim-yt'; ra.push(li); }
    if (cua.length) ra.push(dau(T('Nhạc của bạn')), ...cua.map(b => hang(b.ten, b.caSi || (b.yt ? 'YouTube' : ''), () => goiBai(b)))); if (chuP.length) ra.push(dau(T('Danh sách của chủ phòng')), ...chuP.map(b => hang(b.ten, b.caSi, () => ({ id: b.id, chu: b.ten })))); if (!ra.length) ra.push(e('li', 'mo-ta', chuTim ? T('Không có bài nào khớp.') : T('Gõ tên bài để tìm trên YouTube.'))); $('baiDs').replaceChildren(...ra);
  }
  async function timYt(chuTim) { const l = ++lanTim; $('baiDs').querySelector('.tim-yt b').textContent = T('Đang tìm.'); const ds = await qt.yt().timBai(chuTim).catch(() => null); if (l !== lanTim) return; if (!ds) { $('baiDs').querySelector('.tim-yt b').textContent = T('Chưa tìm được trên YouTube. Thử lại sau nhé.'); return; } kqYt = ds.filter(b => /^[\w-]{11}$/.test(b?.id)); veBai(); $('baiDs').scrollTop = 0; }
  $('baiTim').oninput = () => { kqYt = null; lanTim++; veBai(); }; $('baiTim').onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); $('baiDs').querySelector('.tim-yt button, button')?.click(); } };

  // ================= Vẽ =================
  function doi(p) {
    if (p === 'bang') { if (S.bang) qt.bangPhong.luu(S.bang, K.nguoi().length); return K.xem() && ve(); }
    const p0 = K.xem(), xem = !document.hidden && (qt.che === 'chung' || qt.kara?.dang), hopKhac = [...document.querySelectorAll('dialog:modal')].some(h => h.id !== 'hopTro' && h.id !== 'hopCup');
    if (p === 'tiep' && S.tiep && !henCanh) henCanh = setInterval(nhipTiep, 100); if (p === 'doan' && S.doan?.moc !== 'nghe') dungDo();
    const tro = p === 'doan' ? S.doan : p === 'quay' ? S.quay : null, moi = tro && R[`thay${p}`] !== (p === 'doan' ? 1 : S.quay.lan); if (tro) R[`thay${p}`] = p === 'doan' ? 1 : S.quay.lan; else if (p === 'doan') R.thaydoan = 0;
    if (moi) { if (xem && !hopKhac) moTro(p); else qt.bao(p === 'doan' ? T('Cả phòng đang chơi Đoán tên bài.') : T('Vòng quay đang quay.'), T('Vào chơi'), () => { qt.kara?.dong(); moTro(p); }, 12000); }
    if (p === 'thi' && !S.thi?.cham) R.daGoi = 0; else if (p === 'thi' && !R.daGoi) { R.daGoi = 1; if (!S.thi.cham.ai.includes(toi()) && !qt.kara?.dang) qt.bao(T`${S.thi.cham.ten} hát xong rồi.`, T('Chấm điểm'), () => { qt.veChe('chung'); K.muc('vui'); }, 20000); }
    if (p === 'thi') { if (S.thi?.cup && !R.daCup) { R.daCup = true; if (xem) moCup(); else qt.bao(T('Cuộc thi hát trao cúp rồi.'), T('Xem trao cúp'), moCup, 15000); } else if (!S.thi?.cup) R.daCup = false; } if (p === 'canh') qt.thuc(3000); if (p0) ve(); veTro(); qt.kara?.veVai();
  }
  // Chỉ vẽ lại phần nào có đổi, vì vePhong() gọi vào đây rất thường xuyên
  const moiVe = (k, ...v) => { const s = JSON.stringify(v); if (veCu[k] === s) return false; veCu[k] = s; return true; };
  function ve() {
    const t = trong(), la = chu(), i = toi(), n = K.nguoi(); $('vuiSo').textContent = S.cho?.ds.length || ''; $('vuiSo').hidden = !S.cho?.ds.length; if (!t) { $('phieuKhung').hidden = $('djKhung').hidden = true; return; }
    if (moiVe('phieu', S.phieu, la, i, n.map(x => x.ten))) {
      const d = S.phieu, minh = d?.ds.find(x => x.cua === i), nhieu = Math.max(1, ...(d?.ds || []).map(x => x.ai.length)); $('phieuKhung').hidden = !d && !la; $('phieuBat').hidden = !la; $('phieuBat').setAttribute('aria-checked', !!d); $('phieuTrong').hidden = !d; $('phieuDe').hidden = !d; $('phieuDe').textContent = minh ? T('Đổi bài đề xuất') : T('Đề xuất một bài'); $('phieuChot').hidden = !la || !d?.ds.length; $('phieuChu').textContent = !d ? '' : d.ds.length ? T('Bấm vào bài bạn muốn nghe. Gần hết bài đang mở thì bài nhiều phiếu nhất được phát tiếp.') : T('Chưa ai đề xuất bài nào.');
      $('phieuDs').replaceChildren(...(d?.ds || []).map(x => { const li = e('li'), b = nut('', '', () => lam('bau', { id: x.id })), tb = e('b', '', x.ten), m = e('small', '', [x.ca, T`${ten(x.cua)} đề xuất`].filter(Boolean).join(', ')), s = e('span', 'so', String(x.ai.length)); b.setAttribute('aria-pressed', x.ai.includes(i)); b.style.setProperty('--p', x.ai.length / nhieu); b.append(tb, m, s); li.append(b); if (la || x.cua === i) { const q = nut('', 'tron-nut', () => lam('rut', { id: x.id })); q.title = T('Bỏ bài này'); q.setAttribute('aria-label', T`Bỏ bài ${x.ten}`); q.innerHTML = '<svg aria-hidden="true"><use href="#i-bo"/></svg>'; li.append(q); } return li; }));
    }
    if (moiVe('dj', S.dj, la, i, n.map(x => x.ten))) { const d = S.dj, minh = d?.i === i; $('djKhung').hidden = !d && !la; $('djBat').hidden = !la; $('djBat').setAttribute('aria-checked', !!d); $('djNua').hidden = !d; $('djChu').textContent = !d ? '' : minh ? d.con ? T`Bạn đang làm DJ, còn chọn được ${d.con} bài.` : T('Bài bạn chọn sắp phát, rồi tới người kế.') : T`${ten(d.i)} đang làm DJ.`; $('djChon').hidden = !minh || !d.con; $('djKeNut').hidden = !d || !la && !minh; $('djKeNut').textContent = minh ? T('Nhường lượt') : T('Chuyển người kế'); }
    if (moiVe('cho', S.cho, la, i, n.map(x => x.ten), K.xem()?.sanHat)) {
      const d = S.cho, minh = d?.ds.find(x => x.i === i); $('choTrong').hidden = !!d?.ds.length; $('choGhi').textContent = minh ? T('Đổi bài sẽ hát') : T('Ghi tên lên hát'); $('choGoi').hidden = !la || !d?.ds.length || !!d.goi || !!K.xem()?.sanHat; $('choLen').hidden = d?.goi?.i !== i;
      $('choDs').replaceChildren(...(d?.ds || []).map((x, k) => { const li = e('li'), o = n.find(y => y.i === x.i), s = e('span', 'giua'), h = K.hinh(o || { ten: x.ten, i: x.i }, x.i); s.append(e('b', '', x.ten), e('small', '', d.goi?.id === x.id ? T`${x.bai}, đang mời lên` : x.bai)); li.append(h, s); if (la || x.i === i) { const q = nut('', 'tron-nut', ev => la ? moMenu(ev.currentTarget, [k > 0 && { chu: T('Cho hát trước'), lam: () => lam('len1', { id: x.id }) }, { chu: T('Bỏ khỏi hàng chờ'), lam: () => lam('boTen', { id: x.id }) }], x.ten) : lam('boTen', { id: x.id })); q.title = la ? T('Sửa lượt này') : T('Bỏ tên khỏi hàng chờ'); q.setAttribute('aria-label', q.title); q.innerHTML = `<svg aria-hidden="true"><use href="#${la ? 'i-nhieu' : 'i-bo'}"/></svg>`; li.append(q); } return li; }));
    }
    if (moiVe('thi', S.thi, la, i)) { const d = S.thi; $('thiKhung').hidden = !d && !la; $('thiChu').textContent = !d ? T('Mỗi người hát một bài. Máy chấm một nửa, khán giả chấm sao một nửa.') : d.cham ? T`Đang chấm ${d.cham.ten}.` : d.kq.length ? '' : T('Cuộc thi đang mở. Ghi tên lên hát để dự thi.'); veSao($('thiSao')); $('thiDs').replaceChildren(...(d?.kq || []).map(x => { const li = e('li'), s = e('span', 'giua'); s.append(e('b', '', x.ten), e('small', '', [x.bai, x.so ? T`${thapPhan(x.sao)} sao` : '', x.may !== null ? T`máy chấm ${x.may}` : ''].filter(Boolean).join(', '))); li.append(s, e('strong', '', String(x.diem))); return li; })); $('thiBat').hidden = !la; $('thiBat').textContent = d ? T('Đóng cuộc thi') : T('Mở cuộc thi hát'); $('thiBat').className = d ? 'chu' : 'phu'; $('thiCup').hidden = !d?.kq.length || !la && !d.cup; $('thiCup').textContent = d?.cup ? T('Xem lại lễ trao cúp') : T('Trao cúp'); }
    if (moiVe('tro', S.doan?.moc, S.quay?.moc, S.tiep && !S.tiep.xong, la)) { for (const [id, co] of [['troTiep', la], ['troQuay', la]]) $(id).disabled = !co; $('troChu').textContent = la ? '' : T('Hát tiếp lời và Vòng quay do chủ phòng mở. Đoán tên bài thì ai có từ 4 file nhạc cũng xin mở được.'); $('troVao').hidden = !S.doan && !S.quay; }
    if (moiVe('bang', S.bang)) { const b = S.bang, co = BANG_PHONG.co(b); $('bangKhung').hidden = !b; $('bangXem').hidden = !co; if (b) { const h = b.hat[0], x = b.chon[0], d = b.doan[0]; $('bangTom').textContent = co ? [h && T`${h.ten} hát cao nhất, ${h.d} điểm.`, x && T`Bài ${K.gonTen(x.bai)} do ${x.ten} chọn được ${x.ai.length} người thích.`, d && T`${d.ten} thắng Đoán tên bài ${d.n} lần.`].filter(Boolean).join(' ') : T('Hát được chấm điểm, bài được thả tim hay thắng trò chơi thì hiện ở đây.'); } }
    if (moiVe('canh', S.canh, la, cd.sanKhau)) for (const b of $('canhDs').querySelectorAll('button')) { b.setAttribute('aria-checked', b.dataset.canh === kieuSan()); b.disabled = !la; } $('canhDs').parentElement.hidden = !la;
  }
  // Năm ngôi sao để chấm, dùng ở mục Vui chơi và trên màn sân khấu
  function veSao(o) { const d = S.thi?.cham, i = toi(), duoc = d && !d.ai.includes(i), da = duoc && d.da.includes(i); o.hidden = !duoc; if (!duoc || o.dataset.khoa === `${d.ten}${da}`) return; o.dataset.khoa = `${d.ten}${da}`; if (da) return o.replaceChildren(e('span', '', T('Đã gửi điểm của bạn.'))); o.replaceChildren(e('span', '', T`Chấm ${d.ten} mấy sao?`), ...[1, 2, 3, 4, 5].map(k => { const n = nut('★', 'sao', () => lam('cham', { s: k })); n.setAttribute('aria-label', T`${k} sao`); n.onpointerenter = n.onfocus = () => { for (const x of o.querySelectorAll('.sao')) x.classList.toggle('sang', +x.dataset.k <= k); }; n.dataset.k = k; return n; })); }
  const kieuSan = () => chu() || !K.xem() || !S.canh ? cd.sanKhau : S.canh.c;

  // ---- Hộp trò chơi ----
  let troDang = '', quayVe = 0;
  function moTro(k) { troDang = k; const h = $('hopTro'); if (!h.open) h.showModal(); veCu.hop = ''; veTro(); }
  $('hopTro').addEventListener('close', () => { cancelAnimationFrame(quayVe); quayVe = 0; dungDo(); });
  function veTro() {
    const h = $('hopTro'), d = troDang === 'doan' ? S.doan : S.quay; if (!h.open) return; if (!d) { h.close(); return; } if (!moiVe('hop', troDang, d, chu())) return; const o = $('troThan'), la = chu(); $('troTua').textContent = troDang === 'doan' ? T('Đoán tên bài') : T('Vòng quay'); if (troDang === 'doan') return veDoan(o, d, la); veQuay(o, d, la);
  }
  function veDoan(o, d, la) {
    const cu = o.querySelector('.doan-o'), giuChu = cu?.value || '', focus = document.activeElement === cu, ra = [], dia = e('div', `doan-dia ${d.moc}`); dia.append(...Array.from({ length: 7 }, () => e('i'))); dia.setAttribute('aria-hidden', 'true');
    const chuMoc = d.moc === 'het' ? d.diem[0] ? T`${d.diem[0].ten} thắng rồi!` : T('Chưa ai được điểm.') : d.moc === 'cho' ? T`Đang lấy bài số ${d.vong}.` : d.moc === 'nghe' ? T`Bài ${d.vong} trên ${d.tong}. Đây là bài gì?` : d.dap?.ai != null ? T`${d.dap.tenAi} đoán đúng!` : T('Hết giờ, chưa ai đoán được.'); ra.push(dia, e('p', 'doan-moc', chuMoc)); if (d.dap) { const p = e('p', 'doan-dap'); p.append(e('b', '', d.dap.ten), e('small', '', d.dap.ca)); ra.push(p); } else if (d.goi) ra.push(e('p', 'doan-goi', d.goi));
    if (d.moc === 'nghe') { const f = e('form', 'chat-go'), i = e('input', 'o doan-o'), n = e('button', 'chinh', T('Đoán')), s = e('p', 'mo-ta'); i.value = giuChu; i.placeholder = T('Gõ tên bài'); i.setAttribute('aria-label', T('Tên bài bạn đoán')); i.autocomplete = 'off'; i.maxLength = 100; s.setAttribute('role', 'status'); f.onsubmit = ev => { ev.preventDefault(); ev.stopPropagation(); const v = i.value.trim(); if (!v) return; i.value = ''; s.textContent = ''; lam('doanTra', { t: v }); setTimeout(() => { if (s.isConnected) s.textContent = T`“${v}” chưa đúng, đoán tiếp đi.`; }, 700); }; f.append(i, n); ra.push(f, s); setTimeout(() => (focus || matchMedia('(pointer: fine)').matches) && i.isConnected && i.focus(), 30); }
    if (d.diem.length) { const ol = e('ol', 'doan-diem'); for (const x of d.diem) { const li = e('li'); li.append(K.hinh(K.nguoi().find(n => n.i === x.i) || x, x.i), e('b', '', x.ten), e('strong', '', String(x.d))); ol.append(li); } ra.push(ol); }
    if (la) { const h = e('div', 'hang'); if (d.moc === 'het') h.append(nut(T('Chơi ván nữa'), 'chinh', () => { S.doan = null; bao('doan'); batDoan(R.doan?.nguon ?? 0, 5); }), nut(T('Đóng trò chơi'), 'phu', () => lam('thoiDoan'))); else h.append(nut(T('Dừng trò chơi'), 'chu', () => lam('thoiDoan'))); ra.push(h); } o.replaceChildren(...ra);
  }
  function veQuay(o, d, la) {
    const nguoi = d.ds[d.k], minh = nguoi?.i === toi(), ra = []; let cv = o.querySelector('canvas'); if (!cv || cv.dataset.lan !== String(d.lan)) { cv = e('canvas'); cv.width = cv.height = 520; cv.dataset.lan = d.lan; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', T('Vòng quay')); quayLen(cv, d); } const kh = e('div', 'quay-khung'); kh.append(cv, e('i', 'quay-kim')); ra.push(kh);
    const p = e('p', 'doan-moc'); p.setAttribute('role', 'status'); p.textContent = d.moc === 'quay' ? T('Đang quay.') : d.moc === 'chon' ? minh ? T('Trúng bạn rồi! Chọn một việc.') : T`Trúng ${nguoi.ten}! Đang chọn việc.` : d.moc === 'de' ? minh ? T('Cả phòng đang nghĩ thử thách cho bạn.') : T`Đặt thử thách cho ${nguoi.ten}` : d.moc === 'thach' ? T`Thử thách cho ${nguoi.ten}` : d.viec === 'hat' ? T`${nguoi.ten} đang chọn bài để hát.` : T`${nguoi.ten} đang chọn bài cho cả phòng.`; ra.push(p);
    if (d.moc === 'thach') { const q = e('p', 'quay-thach', d.thach); ra.push(q); if (d.cua) ra.push(e('p', 'mo-ta', T`${d.cua} đặt ra`)); } const h = e('div', 'hang'); if (d.moc === 'chon' && minh) h.append(...[['hat', T('Hát một bài')], ['bai', T('Chọn bài')], ['thach', T('Nhận thử thách')]].map(([k, s], n) => nut(s, n ? 'phu' : 'chinh', () => lam('chonQuay', { c: k }))));
    if (d.moc === 'de' && !minh) { if (d.da.includes(toi())) ra.push(e('p', 'mo-ta', T('Đã gửi. Máy bốc ngẫu nhiên một thử thách.'))); else { const f = e('form', 'chat-go'), i = e('input', 'o'); i.maxLength = 120; i.placeholder = T('Viết một thử thách vui'); i.setAttribute('aria-label', i.placeholder); i.autocomplete = 'off'; f.append(i, e('button', 'chinh', T('Gửi'))); f.onsubmit = ev => { ev.preventDefault(); ev.stopPropagation(); if (i.value.trim()) lam('deThach', { t: i.value }); }; ra.push(f); } }
    if (la && d.moc !== 'quay') h.append(nut(T('Quay lại lần nữa'), d.moc === 'chon' ? 'chu' : 'phu', () => batQuay()), nut(T('Đóng'), 'chu', () => lam('thoiQuay'))); if (h.children.length) ra.push(h); o.replaceChildren(...ra);
  }
  function quayLen(cv, d) {
    const g = cv.getContext('2d'), n = d.ds.length, m = Math.PI * 2 / n, R0 = 246, dich = Math.PI * 2 * 6 - (d.k + .5) * m - Math.PI / 2, tu = nay(), lau = qt.itChuyenDong.matches ? 1 : 5000, xong = d.moc !== 'quay'; cancelAnimationFrame(quayVe);
    const khung = () => { const k = xong ? 1 : Math.min(1, (nay() - tu) / lau), goc = dich * (1 - (1 - k) ** 4); g.setTransform(1, 0, 0, 1, 260, 260); g.clearRect(-260, -260, 520, 520); for (let i = 0; i < n; i++) { const a = goc + i * m; g.fillStyle = K.mau(d.ds[i].i); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R0, a, a + m); g.fill(); g.strokeStyle = 'rgb(30 8 28 / .35)'; g.lineWidth = 3; g.stroke(); g.save(); g.rotate(a + m / 2); g.fillStyle = '#2a0d24'; g.font = `600 ${n > 6 ? 22 : 27}px Signika, "Segoe UI", sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle'; let s = d.ds[i].ten; while (s.length > 3 && g.measureText(s).width > 136) s = `${s.slice(0, -2)}…`; g.fillText(s, R0 - 48, 0); g.restore(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill(); g.fillStyle = '#2a0d24'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); if (k < 1 && cv.isConnected | nay() - tu < 200) quayVe = requestAnimationFrame(khung); }; khung();
  }

  // ---- Trao cúp ----
  let henCup = 0; function moCup() { const h = $('hopCup'), x = S.thi?.kq || []; if (!x.length) return; qt.kara?.dong(); if (!h.open) h.showModal(); $('cupTen').textContent = T`${x[0].ten} đoạt cúp`; $('cupChu').textContent = x.slice(0, 3).map((y, k) => T`Hạng ${k + 1}: ${y.ten}, ${y.diem} điểm`).join('. '); const nv = x.slice(0, 3).map(y => ({ ten: y.ten, diem: y.diem, nv: K.nguoi().find(n => n.i === y.ai[0])?.nv || NHAN_VAT.sach(null, y.ten) })); cancelAnimationFrame(henCup); let phao = 0; const khung = () => { if (!h.open) return; henCup = requestAnimationFrame(khung); if (nay() > phao) { phao = nay() + 2600; qt.san.noCup(); } qt.san.veCup($('cupNen'), nv); }; khung(); }

  // ================= Nút =================
  $('phieuBat').onclick = () => lam('batPhieu'); $('phieuChot').onclick = () => lam('chotPhieu'); $('phieuDe').onclick = () => chonBai(T('Đề xuất bài nào?')).then(b => b && lam('deCu', { b })); $('djBat').onclick = ev => { if (S.dj) return lam('batDj'); moMenu(ev.currentTarget, [1, 2, 3].map(n => ({ chu: T`Mỗi người chọn ${n} bài`, lam: () => lam('batDj', { n }) })), T('Lần lượt làm DJ')); }; $('djChon').onclick = djChonBai; $('djKeNut').onclick = () => lam('djKe');
  $('choGhi').onclick = () => chonBai(T('Bạn hát bài nào?'), true).then(b => b && lam('ghiTen', b.nay ? { nay: 1 } : { b })); $('choGoi').onclick = () => lam('goiKe'); $('choLen').onclick = () => lam('nhanLuot'); $('thiBat').onclick = async () => { if (S.thi?.kq.length && !S.thi.cup && !await hoiChac(T('Đóng cuộc thi hát?'), T('Bảng xếp hạng sẽ mất.'), T('Đóng cuộc thi'))) return; lam('batThi'); }; $('thiCup').onclick = () => S.thi?.cup ? moCup() : lam('traoCup');
  $('troDoan').onclick = () => { if (S.doan) return moTro('doan'); const n = fileCo().length; if (n < 4) return qt.bao(T`Trò này cần ít nhất 4 file nhạc trong danh sách của bạn, đang có ${n}. Bài YouTube không cắt đoạn gửi sang phòng được.`, '', null, 9000); lam('batDoan', { n, vong: 5 }); if (!chu()) qt.bao(T('Đã hỏi chủ phòng cho mở trò chơi.')); };
  $('troTiep').onclick = ev => moMenu(ev.currentTarget, [{ chu: T('Bốc ngẫu nhiên một người'), lam: () => lam('batTiep') }, ...K.nguoi().filter(n => laChu(n.i) || K.so(n.i)?.b30).map((n, k) => ({ chu: n.ten, ke: !k, lam: () => lam('batTiep', { i: n.i }) }))], T('Hát tiếp lời')); $('troQuay').onclick = () => lam('batQuay'); $('troVao').onclick = () => moTro(S.doan ? 'doan' : 'quay');
  $('bangXem').onclick = () => qt.bangPhong.mo(S.bang?.tu);
  $('canhDs').replaceChildren(...SAN_KIEU.map(k => { const n = nut(SAN_TEN[k], '', () => { cd.sanKhau = k; qt.luu(); lam('canh'); ve(); qt.thuc(3000); }); n.dataset.canh = k; n.setAttribute('role', 'radio'); n.setAttribute('aria-checked', false); return n; }));

  return {
    S, lam, ve, veSao, ghiChon, thich, nghe, hatXong, xuLy, kieuSan, moTro, chonBai, get im() { return imDang; },
    batDau() { S.canh = { c: cd.sanKhau }; S.bang = BANG_PHONG.moi(); doi('bang'); clearInterval(nhipVui); nhipVui = setInterval(nhip, 1000); }, doiCanh() { if (chu()) lam('canh'); },
    // Đổi chủ phòng. cat: gói các bài trong hàng chờ đưa người giữ phòng thay cất trước. tep: file của máy này mà hàng chờ còn cần. tiepQuan: nhận phòng, trò đang chơi dở thì bỏ, hàng chờ và bảng điểm vẫn giữ.
    cat: () => Object.fromEntries(['phieu', 'cho'].map(p => [p, [...R[p]].map(([id, { i, b }]) => ({ id, i, b: K.goiBai(i, b) }))])), tep: () => new Map([...R.phieu.values(), ...R.cho.values()].filter(x => x.b?.blob).map(x => [x.b.id, x.b])),
    tiepQuan(gd) {
      R = moiR(); S.bang ??= BANG_PHONG.moi(); for (const p of ['doan', 'tiep', 'quay']) { S[p] = null; doi(p); } S.canh ??= { c: cd.sanKhau }; if (S.thi) S.thi.cham = null; if (S.cho) S.cho.goi = null;
      for (const p of ['phieu', 'cho']) { for (const x of mang(gd?.[p], 12)) if (Number.isInteger(x?.id) && Number.isInteger(x.i)) { const b = K.moBai(x.b); if (b || p === 'cho' && x.b === null) R[p].set(x.id, { i: x.i, b }); } if (S[p]) { S[p].ds = S[p].ds.filter(x => R[p].has(x.id)); R.dem = Math.max(R.dem, ...S[p].ds.map(x => x.id)); } }
      if (S.dj) R.djKhoa = K.khoa(); clearInterval(nhipVui); nhipVui = setInterval(nhip, 1000); for (const p of PHAN) doi(p);
    },
    guiHet(k) { for (const p of PHAN) if (S[p]) k.day.gui({ k: 'vui', p, d: S[p] }); },
    dat(p, d) { if (!PHAN.includes(p) || d !== null && typeof d !== 'object') return; S[p] = d ? SACH[p](d) : null; doi(p); }, rieng: nhanRieng,
    quyen: i => R.motBai.has(i) ? true : S.dj ? S.dj.i === i && S.dj.con > 0 : undefined,
    djChon(k, b, tenBai) { if (R.motBai.delete(k.so)) { ghiChon(k.so, b, tenBai); K.baoNguoi(); K.he(T`${ten(k.so)} chọn bài ${K.gonTen(tenBai)}.`); qt.phatBai(b); return true; } if (!S.dj) return false; if (S.dj.i === k.so && S.dj.con) djNhan(k.so, b, tenBai); return true; },
    doiSan() { const p = K.xem(); if (p?.sanHat) { R.saptoi = 0; } else if (p?.chu) R.trongTu = nay(); ve(); },
    roi(i) {
      if (S.phieu) { for (const x of S.phieu.ds.filter(x => x.cua === i)) boPhieu(x.id); for (const x of S.phieu.ds) x.ai = x.ai.filter(y => y !== i); bao('phieu'); } if (S.cho?.ds.some(x => x.i === i)) { for (const x of S.cho.ds.filter(x => x.i === i)) boCho(x.id); bao('cho'); } if (S.dj?.i === i) djKe(); R.motBai.delete(i); if (K.xem()?.ca?.i === i) K.xem().ca = null;
      if (S.doan && R.doan?.nguon === i) dongDoan(); if (S.tiep?.i === i) { S.tiep = null; bao('tiep'); } if (S.quay && S.quay.ds[S.quay.k]?.i === i) { clearTimeout(R.henQuay); S.quay = null; bao('quay'); }
    },
    dong() { const b = S.bang; clearTimeout(henBang); henBang = 0; if (BANG_PHONG.co(b)) { qt.bangPhong.luu(b, 1); setTimeout(() => { if (!K.xem()) qt.bao(T('Buổi vừa rồi có bảng thành tích.'), T('Xem lại'), () => qt.bangPhong.mo(b.tu), 15000); }, 4500); } clearInterval(nhipVui); clearTimeout(R.doan?.h); clearTimeout(R.cham?.h); clearTimeout(R.henQuay); for (const p of PHAN) S[p] = null; nhipTiep(); R = moiR(); veCu = {}; dungDo(); for (const h of ['hopTro', 'hopCup', 'hopBai']) if ($(h).open) $(h).close(); $('vuiSo').hidden = true; },
  };
}
