'use strict';
/*
  Mấy thứ nhỏ dùng chung: bảng chọn bật ra cạnh nút, hộp hỏi một dòng chữ, và hẹn giờ tắt.
*/

// muc: [{ chu, lam, chon, tat, ke }]. chon: có dấu đang chọn. ke: kẻ vạch phía trên. lam trả về một danh sách mục khác thì mở tiếp bảng đó.
function moMenu(nut, muc, ten = '') {
  moMenu.dong?.();
  const o = document.createElement('div'), noi = nut.closest('dialog') || document.body; o.className = 'menu'; o.setAttribute('role', 'menu'); if (ten) o.setAttribute('aria-label', ten);
  const ve = ds => {
    o.replaceChildren(...ds.filter(Boolean).map(m => {
      const b = document.createElement('button'); b.setAttribute('role', m.chon === undefined ? 'menuitem' : 'menuitemradio'); if (m.chon !== undefined) b.setAttribute('aria-checked', !!m.chon);
      b.textContent = m.chu; b.disabled = !!m.tat; if (m.ke) b.className = 'ke'; b.tabIndex = -1;
      b.onclick = () => { const kq = m.lam?.(); if (Array.isArray(kq)) return ve(kq); dong(); };
      return b;
    }));
    const r = nut.getBoundingClientRect(), w = o.offsetWidth, h = o.offsetHeight, R = document.documentElement.clientWidth, C = innerHeight;
    o.style.left = `${Math.max(8, Math.min(R - w - 8, r.right - w))}px`; o.style.top = `${r.bottom + h + 12 < C ? r.bottom + 4 : Math.max(8, r.top - h - 4)}px`;
    (o.querySelector('[aria-checked=true]') || o.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  };
  const ngoai = e => { if (e.type === 'scroll' && !e.target.contains?.(nut)) return; if (!o.contains(e.target)) dong(e.type !== 'pointerdown'); };
  const dong = tra => { if (moMenu.dong !== dong) return; moMenu.dong = null; removeEventListener('pointerdown', ngoai, true); removeEventListener('scroll', ngoai, true); removeEventListener('resize', dong); o.remove(); nut.setAttribute('aria-expanded', 'false'); if (tra !== false && document.activeElement === document.body) nut.focus({ preventScroll: true }); };
  o.onkeydown = e => {
    const ds = [...o.querySelectorAll('button:not(:disabled)')], i = ds.indexOf(document.activeElement), d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key === 'Escape' || e.key === 'Tab') dong(); else if (d) ds[(i + d + ds.length) % ds.length]?.focus(); else return;
    e.preventDefault(); e.stopPropagation();
  };
  noi.append(o); if (noi !== document.body && o.showPopover) { o.popover = 'manual'; o.showPopover(); }      // trong hộp kính mờ thì vị trí bị tính theo hộp và bị cắt mép, nên đưa lên lớp trên cùng
  nut.setAttribute('aria-expanded', 'true'); moMenu.dong = dong; ve(muc);
  addEventListener('pointerdown', ngoai, true); addEventListener('scroll', ngoai, true); addEventListener('resize', dong);
}

// Hỏi một dòng chữ, trả về null nếu người dùng thôi
function hoiChu(tieuDe, giaTri = '', nut = T('Lưu')) {
  const h = document.getElementById('hopHoi'), o = document.getElementById('hoiO');
  document.getElementById('hoiChu').textContent = tieuDe; document.getElementById('hoiNut').textContent = nut; o.value = giaTri;
  return new Promise(ok => { h.returnValue = ''; h.onclose = () => ok(h.returnValue === 'co' && o.value.trim() ? o.value.trim().slice(0, 60) : null); h.showModal(); o.select(); });
}

// Hỏi cho chắc trước khi làm một việc khó quay lại
function hoiChac(tua, chu, nut) {
  const h = document.getElementById('hopChac'); for (const [k, c] of [['chacTua', tua], ['chacChu', chu], ['chacNut', nut]]) document.getElementById(k).textContent = c;
  return new Promise(ok => { h.returnValue = ''; h.onclose = () => ok(h.returnValue === 'co'); h.showModal(); });
}

// ================= Hẹn giờ tắt =================
// Nhỏ dần trong 10 giây rồi dừng cả nhạc lẫn tiếng nền
function cheHen(qt) {
  const { $ } = qt, PHUT = [15, 30, 45, 60, 90]; let den = 0, bai = false, hen;
  function dat(phut, hetBai = false) { clearInterval(hen); den = phut ? Date.now() + phut * 60000 : 0; bai = hetBai; if (den) hen = setInterval(xem, 1000); ve(); }
  function xem() { if (Date.now() >= den) { dat(0); qt.nhoDan(10); setTimeout(() => qt.nhacNen().tatHet(), 8500); } else ve(); }
  function ve() {
    const con = den ? Math.max(1, Math.ceil((den - Date.now()) / 60000)) : 0, chu = bai ? T('Hết bài này thì tắt') : con ? T`Tắt sau ${con} phút` : T('Hẹn giờ tắt');
    if ($('henGio').title === chu) return;
    $('henGio').title = chu; $('henGio').setAttribute('aria-label', chu); $('henGio').classList.toggle('co', !!con || bai); $('henSo').textContent = con || ''; $('henNen').textContent = chu;
  }
  const mo = nut => moMenu(nut, [
    ...PHUT.map(p => ({ chu: T`Tắt sau ${p} phút`, lam: () => { dat(p); qt.bao(T`${p} phút nữa nhạc nhỏ dần rồi tắt.`); } })),
    { chu: T('Hết bài này thì tắt'), tat: !qt.dang || !qt.cuaDs && !/^(thich|sp)$/.test(qt.dang.tam) || qt.khach(), chon: bai, lam: () => dat(0, true) },
    (den || bai) && { chu: T('Thôi hẹn giờ'), ke: true, lam: () => dat(0) },
    qt.baoThuc?.duoc && { chu: qt.baoThuc.chu(), ke: true, lam: () => { setTimeout(qt.baoThuc.mo); } },
  ], T('Hẹn giờ tắt'));
  for (const k of ['henGio', 'henNen']) $(k).onclick = () => mo($(k));
  return { hetBai: () => bai, xong() { dat(0); qt.nhacNen().tatHet(); qt.choNghi(); }, dat, thoi: () => dat(0), con: () => den };
}
