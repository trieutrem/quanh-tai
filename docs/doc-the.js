'use strict';
/*
  Đọc tên bài, ca sĩ, ảnh bìa và lời nằm trong file nhạc: thẻ ID3v2 của MP3, thẻ của M4A và FLAC. Đọc luôn file lời .lrc.
*/
const docChu = (d, ma = 'utf-8') => new TextDecoder(ma).decode(d).replace(/^\uFEFF/, '');

async function docThe(f) {
  const d = new Uint8Array(await f.slice(0, 16).arrayBuffer()), chu = String.fromCharCode(...d);
  const kq = chu.startsWith('ID3') ? await docId3(f, d) : chu.startsWith('fLaC') ? await docFlac(f) : chu.slice(4, 8) === 'ftyp' ? await docMp4(f) : {};
  return kq;
}

async function docId3(f, dau) {
  const bv = dau[3], co = dau[5], n = dau[6] << 21 | dau[7] << 14 | dau[8] << 7 | dau[9];
  const goChen = d => { const r = new Uint8Array(d.length); let k = 0; for (let i = 0; i < d.length; i++) { r[k++] = d[i]; if (d[i] === 255 && d[i + 1] === 0) i++; } return r.subarray(0, k); };
  let d = new Uint8Array(await f.slice(10, 10 + Math.min(n, 2e7)).arrayBuffer()), i = 0; const kq = {};
  if (co & 128 && bv < 4) d = goChen(d);
  const so = (o, bay) => bay ? d[o] << 21 | d[o + 1] << 14 | d[o + 2] << 7 | d[o + 3] : (d[o] << 24 | d[o + 1] << 16 | d[o + 2] << 8 | d[o + 3]) >>> 0;
  if (co & 64 && bv > 2) i = bv === 4 ? so(0, true) : 4 + so(0);
  const MA = ['windows-1252', 'utf-16', 'utf-16be', 'utf-8'];
  // chữ kết thúc bằng số 0, bảng mã hai byte thì là hai số 0
  const het = (k, o, ma) => { if (ma === 1 || ma === 2) { while (o + 1 < k.length && (k[o] || k[o + 1])) o += 2; return [o, o + 2]; } while (o < k.length && k[o]) o++; return [o, o + 1]; };
  while (i + 10 < d.length && d[i]) {
    const l = bv === 2 ? 3 : 4, ma = String.fromCharCode(...d.subarray(i, i + l)), s = bv === 2 ? d[i + 3] << 16 | d[i + 4] << 8 | d[i + 5] : so(i + 4, bv === 4), co2 = bv === 2 ? 0 : d[i + 9];
    i += bv === 2 ? 6 : 10; if (s < 1 || i + s > d.length) break;
    let k = d.subarray(i, i + s); i += s;
    if (bv === 4 && co2 & 1) k = k.subarray(4); if (bv === 4 && co2 & 2) k = goChen(k);
    const bm = MA[k[0]] || 'utf-8', o = { TIT2: 'ten', TT2: 'ten', TPE1: 'caSi', TP1: 'caSi' }[ma];
    if (o) kq[o] = docChu(k.subarray(1), bm).replace(/\0+$/, '').replace(/\0+/g, ', ').trim();
    else if (ma === 'APIC' || ma === 'PIC') {
      if (kq.anh && k[0] === undefined) continue;
      let p = ma === 'PIC' ? 4 : het(k, 1, 0)[1]; const loai = k[p]; p = het(k, p + 1, k[0])[1];
      if (!kq.anh || loai === 3) kq.anh = new Blob([k.slice(p)]);
    } else if (ma === 'USLT' || ma === 'ULT') kq.loi ??= docChu(k.subarray(het(k, 4, k[0])[1]), bm).replace(/\0+$/, '').trim();
    else if (ma === 'SYLT' && k[4] === 2) {
      let p = het(k, 6, k[0])[1]; const dong = [];
      while (p < k.length - 4) { const [a, b] = het(k, p, k[0]); if (b + 4 > k.length) break; dong.push([(k[b] << 24 | k[b + 1] << 16 | k[b + 2] << 8 | k[b + 3]) >>> 0, docChu(k.subarray(p, a), bm)]); p = b + 4; }
      // có file ghi thời gian cho từng chữ, xuống dòng mới là một câu
      const cau = []; for (const [t, c] of dong) { if (/^[\r\n]/.test(c) || !cau.length || !dong.some(x => /[\r\n]/.test(x[1]))) cau.push([t, c.trim()]); else cau[cau.length - 1][1] += c.replace(/[\r\n]+$/, ''); }
      if (cau.length > 1) kq.loi = cau.map(([t, c]) => `[${Math.floor(t / 60000)}:${(t / 1000 % 60).toFixed(2).padStart(5, '0')}]${c}`).join('\n');
    }
  }
  return kq;
}

async function docFlac(f) {
  const kq = {}; let o = 4;
  for (;;) {
    const h = new Uint8Array(await f.slice(o, o + 4).arrayBuffer()); if (h.length < 4) break;
    const loai = h[0] & 127, n = h[1] << 16 | h[2] << 8 | h[3];
    if (loai === 4 || loai === 6) {
      const d = await f.slice(o + 4, o + 4 + n).arrayBuffer(), v = new DataView(d), lay = (i, l) => new Uint8Array(d, i, l);
      if (loai === 4) {
        let i = 4 + v.getUint32(0, true); const so = v.getUint32(i, true); i += 4;
        for (let k = 0; k < so && i + 4 <= n; k++) {
          const l = v.getUint32(i, true), c = docChu(lay(i + 4, l)), q = c.indexOf('='), t = c.slice(0, q).toUpperCase(), g = c.slice(q + 1).trim(); i += 4 + l;
          if (t === 'TITLE') kq.ten = g; else if (t === 'ARTIST') kq.caSi = kq.caSi ? `${kq.caSi}, ${g}` : g; else if (/^(SYNCED|UNSYNCED)?LYRICS$/.test(t)) kq.loi ??= g;
        }
      } else if (!kq.anh) { let i = 4; i += 4 + v.getUint32(i); i += 4 + v.getUint32(i) + 16; kq.anh = new Blob([lay(i + 4, v.getUint32(i))]); }
    }
    o += 4 + n; if (h[0] & 128) break;
  }
  return kq;
}

async function docMp4(f) {
  const kq = {}; let o = 0, moov = null;
  while (o + 8 <= f.size) {
    const v = new DataView(await f.slice(o, o + 16).arrayBuffer()); let n = v.getUint32(0); const t = String.fromCharCode(v.getUint8(4), v.getUint8(5), v.getUint8(6), v.getUint8(7));
    if (n === 1) n = Number(v.getBigUint64(8)); if (n === 0) n = f.size - o; if (n < 8) break;
    if (t === 'moov') { if (n < 3e7) moov = new Uint8Array(await f.slice(o + 8, o + n).arrayBuffer()); break; }
    o += n;
  }
  if (!moov) return kq;
  const con = (d, ten) => { for (let i = 0; i + 8 <= d.length;) { const n = (d[i] << 24 | d[i + 1] << 16 | d[i + 2] << 8 | d[i + 3]) >>> 0, t = String.fromCharCode(...d.subarray(i + 4, i + 8)); if (n < 8) return null; if (t === ten) return d.subarray(i + 8, i + n); i += n; } return null; };
  const udta = con(moov, 'udta'), meta = udta && con(udta, 'meta'), ilst = meta && con(meta.subarray(4), 'ilst'); if (!ilst) return kq;
  for (const [ten, khoa] of [['\xa9nam', 'ten'], ['\xa9ART', 'caSi'], ['\xa9lyr', 'loi']]) { const m = con(ilst, ten), d = m && con(m, 'data'); if (d) kq[khoa] = docChu(d.subarray(8)).trim(); }
  const c = con(ilst, 'covr'), d = c && con(c, 'data'); if (d) kq.anh = new Blob([d.slice(8)]);
  return kq;
}

// Thu ảnh bìa về cỡ vừa đủ xem, để kho không phình ra
async function thuNho(blob, c = 320) {
  const b = await createImageBitmap(blob), s = Math.min(b.width, b.height), cv = document.createElement('canvas'), n = cv.width = cv.height = Math.min(c, s);
  cv.getContext('2d').drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, n, n); b.close();
  return new Promise(ok => cv.toBlob(ok, 'image/jpeg', .85));
}

// Bỏ phần chú thích trong ngoặc vuông như [âm nhạc], [ca hát], [Chorus], chỉ giữ lời. Ngoặc tròn thì để, vì hay là câu hát bè.
const boNgoac = s => String(s).replace(/[[［【][^\]］】]*[\]］】]/g, ' ').replace(/[♪♫]+/g, ' ').replace(/\s+/g, ' ').trim();
// Như trên cho từng chữ kèm giờ: một chú thích có thể bị cắt ra mấy chữ
function boNgoacTu(tu) {
  let trong = false; return tu.map(([t, c]) => { let r = ''; for (const k of boNgoac(c)) if (/[[［【]/.test(k)) trong = true; else if (/[\]］】]/.test(k)) trong = false; else if (!trong) r += k; return [t, r.trim()]; }).filter(x => x[1]);
}

// Tên đặt tạm lúc bài chưa mở xong, theo cả hai thứ tiếng vì danh sách có thể được lưu lúc dùng tiếng kia
const TEN_TAM = new Set(['', 'Đang mở bài', 'Bài trên YouTube', T('Đang mở bài'), T('Bài trên YouTube'), 'YouTube', '- YouTube']), tenTam = t => TEN_TAM.has(String(t ?? '').trim());
function gopKem(ds) {
  const ra = []; let co = 0; for (const d of ds) { const c = ra[ra.length - 1]; if (c && c.chu && d.chu && Math.abs(c.t - d.t) < .011) { (c.kem ??= []).push(d.chu); if (c.kem.length === 1) co++; } else ra.push({ ...d }); }
  return co > ra.filter(d => d.chu).length * .4 ? ra : ds;               // chỉ vài câu trùng giờ thì đó là hai người hát chồng nhau, không phải lời dịch
}
// Lời có ghi giờ từng câu: [{ t, chu }], t tính bằng giây, có giờ từng chữ (<phút:giây>) thì thêm tu: [[t, chữ]]. Lời thường thì t là null.
// Lời song ngữ hay ghi câu gốc rồi tới phiên âm, lời dịch với cùng một giờ: các câu sau nằm trong kem của câu gốc.
function docLoi(s) {
  const dong = [], thuong = []; let lech = 0;
  for (const d of String(s || '').split(/\r\n|\r|\n/)) {
    const m = /^\s*\[offset:\s*([+-]?\d+)\s*\]/i.exec(d); if (m) { lech = +m[1] / 1000; continue; }
    if (/^\s*\[[a-z#]+:.*\]\s*$/i.test(d)) continue;
    const gio = [...d.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)], tho = d.replace(/\[\d+:\d+(?:[.:]\d+)?\]/g, '').replace(/<\d+:\d+(?:\.\d+)?>/g, ''), chu = boNgoac(tho);
    const tung = gio.length === 1 ? boNgoacTu([...d.matchAll(/<(\d+):(\d+(?:\.\d+)?)>([^<]*)/g)].map(m => [+m[1] * 60 + +m[2], m[3].trim()])) : [];
    if (!chu && tho.trim()) continue;
    if (gio.length) for (const g of gio) dong.push({ t: +g[1] * 60 + +g[2].replace(':', '.'), chu, ...(tung.length > 1 && { tu: tung }) }); else thuong.push({ t: null, chu });
  }
  if (dong.length > 1) return gopKem(dong.map(x => ({ ...x, t: Math.max(0, x.t - lech), ...(x.tu && lech && { tu: x.tu.map(([t, c]) => [Math.max(0, t - lech), c]) }) })).sort((a, b) => a.t - b.t));
  while (thuong.length && !thuong[0].chu) thuong.shift(); while (thuong.length && !thuong[thuong.length - 1].chu) thuong.pop();
  return thuong;
}
