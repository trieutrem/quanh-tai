'use strict';
/*
  Tự vẽ đường bay: vẽ một nét quanh cái đầu trên hình, tiếng sẽ bay theo nét đó. Lưu được bốn đường.
*/
const SO_DIEM = 64;
// Đường tự vẽ là một bảng điểm cách đều nhau. Bộ dự phòng không đọc được bảng, nên tính thêm vài sóng sin gần giống nhất.
function taoDuongVe(id, ten, x, z) {
  const song = d => { const n = d.length, h = (f, k) => 2 / n * d.reduce((a, v, i) => a + v * f(2 * Math.PI * k * i / n), 0); return { k: d.reduce((a, v) => a + v, 0) / n, s1: h(Math.sin, 1), c1: h(Math.cos, 1), s2: h(Math.sin, 2), c2: h(Math.cos, 2) }; };
  return { ten, bang: { so: id, x, z }, x: song(x), y: {}, z: song(z), turn: false };
}
const duongHopLe = d => d && [d.x, d.z].every(a => Array.isArray(a) && a.length === SO_DIEM && a.every(v => Number.isFinite(v) && Math.abs(v) <= 1.01));
function napDuongVe(cd) {
  if (!Array.isArray(cd.duongVe)) cd.duongVe = [];
  cd.duongVe = cd.duongVe.filter(d => duongHopLe(d) && /^ve\d+$/.test(d.id)).slice(0, 4);
  for (const k of Object.keys(KIEU_BAY)) if (/^ve\d+$/.test(k)) delete KIEU_BAY[k];
  cd.duongVe.forEach((d, i) => { KIEU_BAY[d.id] = taoDuongVe(d.id, `Vẽ ${i + 1}`, d.x, d.z); });
}

function cheTuVe(qt) {
  const { $, cd, bao, hinh } = qt; let dang = false, net = null;
  const CHU = 'Vẽ một nét quanh đầu rồi nhấc tay ra. Tiếng sẽ bay theo nét đó.';
  function bat() {
    if (cd.duongVe.length >= 4) return bao('Đã đủ bốn đường. Chọn một đường cũ rồi bấm Xóa đường này để vẽ thêm.');
    dang = true; hinh.classList.add('ve'); $('veMoi').textContent = 'Thôi vẽ'; $('veChu').textContent = CHU; $('veChu').hidden = false; $('meo').classList.add('an'); hinh.scrollIntoView({ block: 'nearest' }); qt.thuc();
  }
  function thoi() { if (!dang) return; dang = false; net = null; hinh.onpointermove = null; hinh.classList.remove('ve'); $('veMoi').textContent = 'Tự vẽ'; $('veChu').hidden = true; $('meo').classList.remove('an'); qt.thuc(); }
  const lay = e => { const p = qt.duaDiem(e), d = Math.hypot(p.x, p.z); return d > 1 ? { x: p.x / d, z: p.z / d } : p; };
  function bam(e) {
    if (e.button || net) return; e.preventDefault(); net = [lay(e)]; hinh.setPointerCapture(e.pointerId);
    hinh.onpointermove = e => { for (const k of e.getCoalescedEvents?.() || [e]) { const p = lay(k), c = net[net.length - 1]; if (Math.hypot(p.x - c.x, p.z - c.z) > .015) net.push(p); } };
    const xong = () => { hinh.removeEventListener('pointerup', xong); hinh.removeEventListener('pointercancel', xong); hinh.onpointermove = null; const n = net; net = null; luu(n); };
    hinh.addEventListener('pointerup', xong); hinh.addEventListener('pointercancel', xong);
  }
  // Nối đầu với cuối, chia thành các điểm cách đều rồi vuốt cho mượt
  function chia(n, so) {
    const v = [...n, n[0]], d = [0]; for (let i = 1; i < v.length; i++) d.push(d[i - 1] + Math.hypot(v[i].x - v[i - 1].x, v[i].z - v[i - 1].z));
    const dai = d[d.length - 1], ra = []; for (let i = 0, j = 1; i < so; i++) { const t = dai * i / so; while (d[j] < t) j++; const f = (t - d[j - 1]) / (d[j] - d[j - 1] || 1), a = v[j - 1], b = v[j]; ra.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f }); }
    return { ra, dai };
  }
  function luu(n) {
    const { ra, dai } = chia(n, 256); if (n.length < 8 || dai < 1) return bao('Nét này ngắn quá. Vẽ dài hơn một chút, vòng quanh đầu càng nghe rõ.');
    let p = ra; for (let l = 0; l < 3; l++) p = p.map((_, i) => { let x = 0, z = 0; for (let k = -5; k <= 5; k++) { const q = p[(i + k + 256) % 256]; x += q.x / 11; z += q.z / 11; } return { x, z }; });
    p = chia(p, SO_DIEM).ra; const tron = v => Math.round(Math.max(-1, Math.min(1, v)) * 1000) / 1000, id = `ve${Date.now()}`;
    cd.duongVe = [...cd.duongVe, { id, x: p.map(q => tron(q.x)), z: p.map(q => tron(q.z)) }]; napDuongVe(cd); thoi(); qt.doiDuongVe(id); bao('Đã lưu đường bay mới.');
  }
  $('veMoi').onclick = () => dang ? thoi() : bat();
  $('boVe').onclick = () => { const id = cd.kieu, i = cd.duongVe.findIndex(d => d.id === id), d = cd.duongVe[i]; if (!d) return; cd.duongVe = cd.duongVe.filter(x => x !== d); napDuongVe(cd); qt.doiDuongVe(); bao('Đã xóa đường bay này.', 'Hoàn tác', () => { cd.duongVe = [...cd.duongVe.slice(0, i), d, ...cd.duongVe.slice(i)].slice(0, 4); napDuongVe(cd); qt.doiDuongVe(id); }); };
  return { dang: () => dang, bam, thoi, ve(g, { cx, cy, P }) {
    g.beginPath(); g.arc(cx, cy, P, 0, 7); g.lineWidth = 1.5; g.strokeStyle = '#8b5784'; g.setLineDash([5, 7]); g.stroke(); g.setLineDash([]);
  }, veNet(g, { cx, cy, P }) {                                // nét đang vẽ nằm trên cái đầu, nối bằng đường cong cho mượt
    if (!net) return; const x = i => cx + net[i].x * P, y = i => cy + net[i].z * P, n = net.length - 1;
    g.beginPath(); g.moveTo(x(0), y(0)); for (let i = 1; i < n; i++) g.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2); g.lineTo(x(n), y(n)); g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fbeaf0'; g.stroke();
  } };
}
