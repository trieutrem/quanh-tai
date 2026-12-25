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
      if (y && !co.has(y.id)) { co.add(y.id); duoc++; await khi.bai({ id: y.id, ten: b.ten, kenh: b.caSi || y.kenh, dai: y.dai }, n); }
    }
  };
  await Promise.all(khi.nhe?.() ? [lam()] : [lam(), lam()]); khi.xong(duoc, d.bai.length);
}
