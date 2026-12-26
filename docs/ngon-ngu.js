'use strict';
/*
  Ngôn ngữ. Chữ trong mã viết bằng tiếng Việt và đi qua T: T('Phát') hoặc T`Đã bỏ ${ten}.`. Chọn tiếng Anh thì T tra câu đó trong tieng-anh.js.
  Khóa của câu có chỗ điền là câu gốc với {0}, {1}... thay cho từng chỗ. Bên tiếng Anh, {0|song|songs} là chọn từ theo số ở chỗ 0.
  Câu nào chưa có trong từ điển thì hiện tiếng Việt. Đổi ngôn ngữ thì tải lại trang, vì nhiều câu được đặt sẵn từ lúc mở.
*/
const TIENG = (() => { try { return JSON.parse(localStorage.getItem('quanhtai.caidat') || '{}').tieng === 'en' ? 'en' : 'vi'; } catch { return 'vi'; } })();
const T = (() => {
  const co = s => Object.hasOwn(TIENG_ANH, s), tra = s => { if (TIENG !== 'en') return s; if (co(s)) return TIENG_ANH[s]; const g = s.trim(); return co(g) ? s.replace(g, () => TIENG_ANH[g]) : s; };
  return (s, ...dien) => {
    if (typeof s === 'string') return tra(s);
    if (TIENG === 'vi') return String.raw({ raw: s }, ...dien);
    return tra(s.reduce((a, c, i) => `${a}{${i - 1}}${c}`)).replace(/\{(\d+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, mot, nhieu) => mot === undefined ? dien[i] : +dien[i] === 1 ? mot : nhieu);
  };
})();
const thapPhan = s => TIENG === 'vi' ? String(s).replace('.', ',') : String(s);
document.documentElement.lang = TIENG; document.documentElement.dataset.tieng = TIENG;

// Chữ viết thẳng trong index.html: giup.js gọi một lần, lúc thân trang vừa đọc xong
function dichTrang(goc = document.body) {
  if (TIENG === 'en') {
    const di = document.createTreeWalker(goc, NodeFilter.SHOW_TEXT);
    while (di.nextNode()) { const n = di.currentNode, s = n.data.replace(/\s+/g, ' ').trim(); if (s && n.parentNode.nodeName !== 'SCRIPT') { const m = T(s); if (m !== s) n.data = n.data.replace(/\S[^]*\S|\S/, () => m); } }
    for (const k of ['title', 'aria-label', 'placeholder', 'aria-valuetext']) for (const e of goc.querySelectorAll(`[${k}]`)) e.setAttribute(k, T(e.getAttribute(k)));
  }
  document.documentElement.classList.add('dich-xong');
}
