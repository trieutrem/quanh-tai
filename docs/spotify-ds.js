'use strict';
/*
  Danh sách từ Spotify. Ứng dụng đọc tên các bài trên trang Spotify (dong-goi/spotify.js), ở đây tìm bản khớp nhất trên YouTube cho từng bài
  rồi xếp thành một danh sách phát. Tìm hai bài một lúc (máy yếu thì một), được bài nào thêm ngay bài đó nên nghe được liền, không phải chờ hết.
  Điện thoại dán link thì máy tính làm hết phần này rồi gửi kết quả sang (nghe-youtube.js).
*/
const laSpotify = s => /^(spotify:|(https?:\/\/)?(open\.spotify\.com|spotify\.link)\/)/i.test(String(s).trim());

// Chấm từng kết quả tìm được: tên giống, có ca sĩ, độ dài sát nhau. Bản hát lại, bản sống, bản kéo chậm thì trừ điểm, trừ khi bài gốc đúng là bản đó.
function chonBan(kq, { ten, caSi, dai }) {
  const tron = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase(), tu = s => tron(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const KHAC = ['live', 'cover', 'remix', 'karaoke', 'instrumental', 'sped', 'slowed', 'reverb', 'nightcore', '8d', 'reaction', 'tutorial', 'beat', 'mashup'], goc = new Set(tu(ten)), chinh = tu(ten.replace(/\s*[([].*$|\s+-\s.*$/g, '')), nguoi = caSi.split(/,\s*/).map(tron).filter(Boolean);
  const giay = d => typeof d === 'number' ? d : String(d || '').split(':').reduce((s, v) => s * 60 + (+v || 0), 0);
  let hay = null, diem = -Infinity;
  kq.forEach((b, i) => {
    const t = new Set(tu(b.ten)), k = tron(`${b.kenh} ${b.ten}`), g = giay(b.dai); let d = -i * .18;
    d += 4 * (chinh.length ? chinh.filter(x => t.has(x)).length / chinh.length : 0); d += nguoi[0] && k.includes(nguoi[0]) ? 2 : nguoi.some(n => k.includes(n)) ? 1 : nguoi.length ? -1.5 : 0;
    d -= 2.2 * KHAC.filter(x => t.has(x) && !goc.has(x)).length; if (/ - topic$/i.test(b.kenh)) d += .8;
    if (dai && g) { const l = Math.abs(g - dai); d += l <= 4 ? 3 : l <= 12 ? 2 : l <= 30 ? .5 : l > 90 ? -4 : -1; } else if (g > 900 || !g) d -= 3;      // video dài cả tiếng, phát trực tiếp: gần như chắc không phải bài lẻ
    if (d > diem) { diem = d; hay = b; }
  });
  return diem > 1.5 ? hay : null;
}

// khi.dau(tên, số bài), khi.bai(bài YouTube, thứ tự trong danh sách gốc), khi.xong(số tìm được, số bài), khi.dung(): người nghe đã bấm Dừng, khi.nhe(): máy đang phải làm nhẹ
async function timSpotify(app, nguon, khi) {
  const d = nguon.bai ? nguon : await app.docSpotify(nguon.link); if (!d) return khi.hong?.();
  khi.dau(d.ten, d.bai.length); let i = 0, duoc = 0, hongLien = 0; const co = new Set();
  const lam = async () => {
    while (i < d.bai.length && !khi.dung?.() && hongLien < 6) {
      const n = i++, b = d.bai[n], kq = await app.timYt(`${b.ten} ${b.caSi.split(',')[0]}`.slice(0, 120)); if (!kq) { hongLien++; continue; } hongLien = 0;
      const y = chonBan(kq, b); if (khi.dung?.()) return; khi.xem?.(n + 1);
      if (y && !co.has(y.id)) { co.add(y.id); duoc++; await khi.bai({ id: y.id, ten: b.ten, kenh: b.caSi || y.kenh, dai: y.dai, anh: b.anh }, n); }
    }
  };
  await Promise.all(khi.nhe?.() ? [lam()] : [lam(), lam()]); khi.xong(duoc, d.bai.length);
}

// Ảnh bìa lấy từ Spotify. Bài nào có thì mọi chỗ hiện bìa đó, không hiện ảnh của video.
const biaSp = s => /^https:\/\/i\.scdn\.co\/image\/[0-9a-f]{40}$/.test(s || '') ? s : '';

// Bấm bài ngay trên trang Spotify: phát bài đó, hết bài thì sang bài kế trong danh sách đang hiện ở trang. Không cất gì vào Tất cả bài.
function choSpotify(qt) {
  const { app, cd, bao } = qt; let ds = [], i = -1, lan = 0, keTron = null; const nho = new Map();
  if (!app?.khiChonSp) return { sang() {}, xem() {}, ke: () => null };
  const tim = b => { const k = b.ma || `${b.ten}|${b.caSi}`; if (!nho.has(k)) { if (nho.size > 300) nho.clear(); nho.set(k, app.timYt(`${b.ten} ${b.caSi.split(',')[0]}`.slice(0, 120)).then(kq => { if (!kq) nho.delete(k); return chonBan(kq || [], b); }).catch(() => { nho.delete(k); return null; })); } return nho.get(k); };
  const baiO = k => ds[k] && qt.dang?.tam === 'sp' && qt.dang.ma === ds[k].ma;
  async function phat(k, buoc = 0, thu = 0) {
    const l = ++lan, b = ds[k]; if (!b) return; app.baoSp({ ma: b.ma, viec: 'tim' }); const y = await tim(b); if (l !== lan) return;
    if (!y) { if (buoc && thu < 5 && ds[k + buoc]) return phat(k + buoc, buoc, thu + 1); app.baoSp({ viec: 'hong' }); return bao(T`Chưa tìm được ${b.ten} để phát.`); }
    i = k; await qt.phatBai({ id: `tam-${y.id}`, yt: y.id, ten: b.ten, caSi: b.caSi || y.kenh, dai: 0, anh: biaSp(b.anh), ma: b.ma, tam: 'sp' }); app.baoSp({ ma: b.ma, viec: 'phat' });
    const ke = ds[k + 1]; if (ke) tim(ke);                  // tìm sẵn bài kế để chuyển bài không phải chờ
  }
  app.khiChonSp(t => {
    if (qt.khach()) return bao(T('Đang nghe chung thì chủ phòng chọn bài. Rời phòng rồi mở nhạc của mình nhé.')), app.baoSp({ viec: '' });
    if (t.link) { const l = ++lan; return void app.docSpotify(t.link).then(d => { if (l !== lan) return; if (!d) return bao(T('Chưa đọc được danh sách này.')); ds = d.bai.map(b => ({ ma: '', ...b })); phat(0, 1); }); }
    const cu = ds; ds = t.ds; if (cu[i]?.ma && cu[i].ma === t.ds[t.i].ma && (i = t.i, baiO(i))) { lan++; app.baoSp({ ma: ds[i].ma, viec: 'phat' }); return qt.doiPhat(); }      // bấm lại đúng bài đang phát là dừng hoặc phát tiếp
    phat(t.i);
  });
  // Bài kế, bài trước. Hết danh sách thì dừng, trừ khi đang bật lặp lại.
  function chon(d) {                                       // -1: hết danh sách. Trộn bài thì chọn một lần rồi giữ, để còn mở sẵn được
    if (ds.length < 2) return -1; let k = i + d;
    if (cd.tron && d > 0) { if (keTron?.ds !== ds || keTron.i !== i) { do k = Math.floor(Math.random() * ds.length); while (k === i); keTron = { ds, i, k }; } return keTron.k; }
    if (k >= ds.length || k < 0) { if (d > 0 && (cd.lap === 'khong' || cd.lap === 'tiep')) return -1; k = (k + ds.length) % ds.length; } return k;
  }
  function sang(d) { const k = chon(d); if (k >= 0) phat(k, d); }
  const ke = async () => { const b = ds[chon(1)], y = b && await tim(b); return y ? { id: y.id, ten: b.ten, kenh: b.caSi || y.kenh } : null; };
  // Trang Spotify viền bài đang phát. Đổi sang bài ở chỗ khác thì bỏ viền.
  let maCu = ''; const xem = () => { const m = qt.dang?.tam === 'sp' ? qt.dang.ma : ''; if (m !== maCu) app.baoSp({ ma: maCu = m, viec: 'phat' }); };
  return { sang, xem, ke, chon, dau: () => phat(0, 1) };
}
