'use strict';
/*
  Lưu bài đang nghe thành file 8D, mở bằng máy nào cũng nghe được. Dựng từng khúc bằng dung-san.js nên bài dài cũng không tốn bộ nhớ.
  File M4A (AAC) do trình duyệt nén, phần đóng gói MP4 viết ở đây. Máy không nén được AAC thì còn file WAV.
*/
const AAC = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 };

// Đóng các khung AAC vào hộp MP4. asc: 2 đến 5 byte mô tả bộ nén. co: số byte từng khung.
function dongM4a({ asc, co, du, ten, caSi, anh }) {
  const b32 = (...a) => { const v = new DataView(new ArrayBuffer(a.length * 4)); a.forEach((x, i) => v.setUint32(i * 4, x)); return new Uint8Array(v.buffer); }, chu = s => Uint8Array.from(s, c => c.charCodeAt(0)), utf = s => new TextEncoder().encode(s);
  const gop = ds => { const r = new Uint8Array(ds.reduce((a, d) => a + d.length, 0)); let o = 0; for (const d of ds) { r.set(d, o); o += d.length; } return r; };
  const hop = (t, ...p) => { const d = gop(p); return gop([b32(d.length + 8), chu(t), d]); }, byte = (...a) => Uint8Array.from(a);
  const n = co.length, dai = n * 1024, ms = Math.round(dai / 48), MA = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000], mo = (t, d) => byte(t, d.length, ...d);   // độ dài luôn dưới 128 nên một byte là đủ
  const dcd = mo(4, [0x40, 0x15, 0, 0, 0, ...b32(AAC.bitrate, AAC.bitrate), ...mo(5, [...asc])]), esds = hop('esds', b32(0), mo(3, [0, 1, 0, ...dcd, ...mo(6, [2])]));
  const mp4a = hop('mp4a', b32(0, 1, 0, 0), byte(0, 2, 0, 16, 0, 0, 0, 0), b32(48000 * 65536), esds);
  const ghi = (t, loai, d) => hop(t, hop('data', b32(loai, 0), d)), nhan = [ghi('\xa9nam', 1, utf(ten)), ...caSi ? [ghi('\xa9ART', 1, utf(caSi))] : [], ...anh ? [ghi('covr', 13, anh)] : []];
  const moov = dau => hop('moov', hop('mvhd', b32(0, 0, 0, 1000, ms, 0x10000, 0x1000000, 0, 0, ...MA, 0, 0, 0, 0, 0, 0, 2)),
    hop('trak', hop('tkhd', b32(7, 0, 0, 1, 0, ms, 0, 0, 0, 0x1000000, ...MA, 0, 0)), hop('mdia', hop('mdhd', b32(0, 0, 0, 48000, dai), byte(0x55, 0xc4, 0, 0)), hop('hdlr', b32(0, 0), chu('soun'), b32(0, 0, 0), chu('Quanh tai\0')),
      hop('minf', hop('smhd', b32(0, 0)), hop('dinf', hop('dref', b32(0, 1), hop('url ', b32(1)))),
        hop('stbl', hop('stsd', b32(0, 1), mp4a), hop('stts', b32(0, 1, n, 1024)), hop('stsc', b32(0, 1, 1, n, 1)), hop('stsz', b32(0, 0, n), b32(...co)), hop('stco', b32(0, 1, dau)))))),
    hop('udta', hop('meta', b32(0), hop('hdlr', b32(0, 0), chu('mdirappl'), b32(0, 0), byte(0)), hop('ilst', ...nhan))));
  const ftyp = hop('ftyp', chu('M4A '), b32(0), chu('M4A mp42isom')), dau = ftyp.length + moov(0).length + 8;
  return new Blob([ftyp, moov(dau), b32(du.reduce((a, d) => a + d.byteLength, 0) + 8), chu('mdat'), ...du], { type: 'audio/mp4' });
}

class XuatFile {
  static nenDuoc() { return typeof AudioEncoder === 'undefined' ? Promise.resolve(false) : AudioEncoder.isConfigSupported(AAC).then(k => k.supported, () => false); }
  constructor() { this.tho = new DungSan(Math.min(4, (navigator.hardwareConcurrency || 2) >> 1)); this.thoi = false; }
  huy() { this.thoi = true; this.tho.huy(); }
  // tu: như dung-san.js. tron(so, tuMau): được sửa từng khúc mẫu trước khi ghi, dùng để chép giọng hát vào.
  async chay({ blob, dai, cd, tu = {}, tong, kieu, ten, caSi, anh, tron, tien }) {
    const KHUC = 256, nguon = await NguonNhac.mo(blob, dai); if (tong) await nguon.doiTong(tong); if (this.thoi) throw new DOMException(T('Đã thôi'), 'AbortError');
    const dau = tu.dau || 0, het = Math.min(tu.den ?? Infinity, nguon.dai), den = tu.den ? het : het + 1.5;   // thêm chút cho tiếng vang tắt hẳn
    const kiem = () => { if (this.thoi) throw new DOMException(T('Đã thôi'), 'AbortError'); }, pcm = [], co = [], du = []; let nen = null, asc = null, hong = null, mau = 0;
    if (kieu === 'm4a') {
      nen = new AudioEncoder({ output: (k, m) => { const d = new Uint8Array(k.byteLength); k.copyTo(d); co.push(d.length); du.push(d); if (m?.decoderConfig?.description) { const s = m.decoderConfig.description; asc = new Uint8Array(ArrayBuffer.isView(s) ? s.buffer.slice(s.byteOffset, s.byteOffset + s.byteLength) : s.slice(0)); } }, error: e => { hong = e; } });
      nen.configure(AAC);
    }
    try {
      for (let a = dau; a < den; a += KHUC) {
        const b = Math.min(den, a + KHUC), kq = await this.tho.pcm(nguon, cd, { ...tu, dau: a, den: b }, p => tien?.((a - dau + p * (b - a)) / (den - dau))); kiem();
        for (const so of kq.so) {
          tron?.(so, mau);
          if (nen) for (let i = 0; i < so.length; i += 96000) {
            const d = so.subarray(i, i + 96000), k = new AudioData({ format: 's16', sampleRate: 48000, numberOfFrames: d.length / 2, numberOfChannels: 2, timestamp: Math.round((mau + i / 2) / .048), data: d });
            nen.encode(k); k.close(); while (nen.encodeQueueSize > 8) await new Promise(f => setTimeout(f, 5)); kiem(); if (hong) throw hong;
          } else pcm.push(so);
          mau += so.length / 2;
        }
      }
      if (nen) { await nen.flush(); if (hong) throw hong; return dongM4a({ asc: asc || Uint8Array.of(0x11, 0x90), co, du, ten, caSi, anh: anh && new Uint8Array(await anh.arrayBuffer()) }); }
      const h = new DataView(new ArrayBuffer(44)); dauWav(h, mau, 2, 48000); return new Blob([h, ...pcm], { type: 'audio/wav' });
    } finally { if (nen && nen.state !== 'closed') nen.close(); }
  }
}

// Hỏi loại file, dựng, rồi đưa cho người nghe lưu
function cheXuat(qt) {
  const { $, bao, laIOS } = qt; let viec = null;
  const mb = n => n < 1e7 ? `${thapPhan((n / 1e6).toFixed(1))} MB` : `${Math.round(n / 1e6)} MB`;
  const tenFile = (b, duoi, them) => `${b.ten.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 100) || T('Bài hát')} (${them}).${duoi}`;
  function dua(blob, ten) {                                 // iPhone lưu file qua bảng Chia sẻ, bảng này chỉ mở được ngay sau một lần chạm
    const f = new File([blob], ten, { type: blob.type });
    if (laIOS && navigator.canShare?.({ files: [f] })) return bao(T`Xong ${ten}.`, T('Lưu file'), () => navigator.share({ files: [f] }).catch(() => {}), 60000);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = ten; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 600000);
    if (!qt.app) bao(T`Đã lưu ${ten}.`);
  }
  // chon: { dai, cd, tu, tron, chu, them }. chu: câu giải thích trong hộp hỏi. them: chữ ghi trong ngoặc ở tên file.
  async function lam(b, { dai, cd, tu, tong, tron, chu, them = '8D' }) {
    if (viec) return bao(T('Đang lưu một file khác, đợi xong rồi lưu tiếp nhé.'));
    const nen = await XuatFile.nenDuoc(), h = $('hopXuat'); $('xuatTen').textContent = b.ten; $('xuatChu').textContent = chu;
    $('xuatM4a').hidden = !nen; $('xuatM4a').textContent = T`M4A, khoảng ${mb(dai * 24200)}`; $('xuatWav').textContent = T`WAV, khoảng ${mb(dai * 192000)}`;
    const kieu = await new Promise(ok => { h.returnValue = ''; h.onclose = () => ok(h.returnValue); h.showModal(); }); if (!kieu) return;
    const x = viec = new XuatFile(); $('luuDang').hidden = false; const tien = p => { if (viec === x) $('luuChu').textContent = T`Đang làm file cho ${b.ten}, ${Math.round(p * 100)}%.`; }; tien(0);
    try { dua(await x.chay({ blob: b.blob, dai: b.dai, cd, tu, tong, kieu, ten: b.ten, caSi: b === qt.BAI_MAU ? 'Quanh tai' : b.caSi, anh: b.anh, tron, tien }), tenFile(b, kieu, them)); }
    catch (e) { if (e.name !== 'AbortError') { console.warn('Lưu file:', e); bao(T('Máy không làm được file này. Đóng bớt chương trình khác rồi thử lại, hoặc chọn loại file kia.')); } }
    finally { if (viec === x) { viec = null; $('luuDang').hidden = true; } }
  }
  qt.app?.khiDaLuu?.(({ ten, duoc }) => document.getElementById('hopCai').open ? qt.caiDat.bao(duoc ? T`Đã lưu ${ten}.` : T('Chưa lưu được file. Xem ổ đĩa còn chỗ trống không rồi thử lại.')) : duoc ? bao(T`Đã lưu ${ten}.`, T('Mở thư mục'), () => qt.app.moChoLuu(), 12000) : bao(T('Chưa lưu được file. Xem ổ đĩa còn chỗ trống không rồi thử lại.')));
  $('luuThoi').onclick = () => { viec?.huy(); viec = null; $('luuDang').hidden = true; };
  addEventListener('beforeunload', e => { if (viec) e.preventDefault(); });
  return { lam, dua, tenFile, moi(b) { if (!b.blob) return bao(T('Bài này chưa sẵn sàng, thử lại sau vài giây.')); return lam(b, { ...qt.banDung(b), dai: b.dai, chu: T('File sẽ có cách bay, không gian và âm sắc như đang chỉnh. Đeo tai nghe mở ở máy nào cũng nghe được 8D.') }); } };
}
