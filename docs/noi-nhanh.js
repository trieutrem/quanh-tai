'use strict';
/*
  Đường nói nhanh trong phòng nghe chung: ai bật micro thì máy người đó nối thẳng tới từng máy trong phòng, như một cuộc gọi, không vòng qua máy chủ phòng.
  Hai máy hẹn nhau qua đường tin nhắn sẵn có của phòng (nghe-chung.js). Trong lúc chưa nối xong, hoặc bên kia dùng bản cũ, tiếng vẫn đi đường gửi từng khúc ở tieng-phong.js.
  Mỗi cặp máy có một đường nối, dùng chung cho cả hai chiều và giữ tới lúc rời phòng, nên lần sau bật micro là nói được ngay.

  File này cũng được nạp vào luồng âm thanh (hàm congTieng ở cuối), nên ngoài các hàm đừng gọi gì của trang.
*/
// Tiếng nói một kênh, gửi đều cả lúc im lặng: thử qua mạng xa thì gói 10 ms và kiểu nghỉ gửi lúc im làm máy nghe phải để dành nhiều hơn, thành ra trễ hơn
const tiengNoi = sdp => {
  const so = (/a=rtpmap:(\d+) opus\/48000/i.exec(sdp) || [])[1];
  return so ? sdp.replace(/a=ptime:\d+\r\n/g, '').replace(new RegExp(`(a=fmtp:${so} )([^\\r\\n]*)\\r\\n`), (d, dau, t) => `${dau}${t.split(';').filter(x => x && !/stereo|maxaverage|usedtx/.test(x)).concat('stereo=0', 'maxaveragebitrate=40000').join(';')}\r\na=ptime:20\r\n`) : sdp;
};

// K: toi() số của mình, nguoi() danh sách người, gui(số, tin) nhờ phòng chuyển, tieng(số, luồng) có tiếng tới, het(số) mất đường nối
function noiNhanh(K) {
  const day = new Map(), hong = new Map(); let mic = null, hen = 0;
  const dong = i => { const x = day.get(i); if (!x) return; day.delete(i); clearTimeout(x.hen); x.pc.onconnectionstatechange = x.pc.ontrack = x.pc.onicecandidate = null; x.pc.close(); K.het(i); };
  function vo(i, x) { if (day.get(i) !== x) return; dong(i); const h = hong.get(i) || { n: 0 }; h.n++; h.toi = performance.now() + Math.min(60, 2 * 3 ** h.n) * 1000; hong.set(i, h); }
  function mo(i, chu, ma) {
    dong(i); const pc = new RTCPeerConnection({ iceServers: MAY_NOI.ds(), bundlePolicy: 'max-bundle' }), x = { pc, chu, ma, cho: [], gui: null, thu: null, rtp: 0, luc: -1e9 }; day.set(i, x);
    pc.onicecandidate = e => { if (e.candidate?.candidate) K.gui(i, { m: ma, c: { candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex } }); };
    pc.ontrack = e => { x.thu = e.receiver; try { e.receiver.jitterBufferTarget = 0; } catch { /* trình duyệt cũ tự lo */ } K.tieng(i, new MediaStream([e.track])); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'connected') { clearTimeout(x.hen); hong.delete(i); uuTien(x); } else if (pc.connectionState === 'failed') vo(i, x); };
    x.hen = setTimeout(() => vo(i, x), 15000); return x;
  }
  function uuTien(x) { try { const t = x.gui.getParameters(); if (!t.encodings?.length) return; Object.assign(t.encodings[0], { maxBitrate: 40000, priority: 'high', networkPriority: 'high' }); x.gui.setParameters(t).catch(() => {}); } catch { /* không đổi được thì để mặc định */ } }
  const datMoTa = async (x, m) => { await x.pc.setLocalDescription({ type: m.type, sdp: tiengNoi(m.sdp) }); return x.pc.localDescription.sdp; };
  async function goi(i) {
    const x = mo(i, true, Math.random().toString(36).slice(2, 12));
    try { x.gui = x.pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; await x.gui.replaceTrack(mic); const o = await datMoTa(x, await x.pc.createOffer()); if (day.get(i) === x) K.gui(i, { m: x.ma, o }); } catch (e) { console.warn('Nối tiếng nói:', e); vo(i, x); }
  }
  async function nhan(i, t) {
    let x = day.get(i);
    try {
      if (t.o) {
        if (x?.chu && !x.pc.remoteDescription && K.toi() < i) return;      // hai bên cùng gọi nhau: giữ cuộc gọi của người có số nhỏ hơn
        x = mo(i, false, t.m); await x.pc.setRemoteDescription({ type: 'offer', sdp: t.o }); const v = x.pc.getTransceivers()[0]; v.direction = 'sendrecv'; x.gui = v.sender; await x.gui.replaceTrack(mic);
        const a = await datMoTa(x, await x.pc.createAnswer()); if (day.get(i) === x) K.gui(i, { m: x.ma, a });
      } else if (!x || x.ma !== t.m) return;
      else if (t.a) await x.pc.setRemoteDescription({ type: 'answer', sdp: t.a });
      else if (t.c) { if (x.pc.remoteDescription) await x.pc.addIceCandidate(t.c); else x.cho.push(t.c); return; }
      for (const c of x.cho.splice(0)) await x.pc.addIceCandidate(c);
    } catch (e) { console.warn('Nối tiếng nói:', e); if (x && t.o) vo(i, x); }
  }
  // Ai mới vào, ai vừa đi, đường nào hỏng tới lúc thử lại
  function soat() {
    const ds = K.nguoi().filter(n => !n.toi && n.nhanh), co = new Set(ds.map(n => n.i)); if (K.toi() >= 0) for (const i of [...day.keys()]) if (!co.has(i)) { dong(i); hong.delete(i); }      // đang vào lại phòng thì chưa biết ai còn ai đi, cứ giữ
    if (mic && K.toi() >= 0) for (const n of ds) if (!n.vang && !day.has(n.i) && !(performance.now() < hong.get(n.i)?.toi)) goi(n.i);
    clearInterval(hen); hen = mic ? setInterval(soat, 2000) : 0;
  }
  const phu = i => { const x = day.get(i); return !!mic && x?.pc.connectionState === 'connected' && x.gui?.track === mic; };
  return {
    nhan, soat, phu,
    // Người kia (hoặc mình) vừa rớt mạng rồi vào lại: đường nào đứt thì bỏ, nối đường mới luôn, khỏi đợi trình duyệt tự nhận ra
    lamLai(i) { for (const [k, x] of [...day]) if ((i === undefined || k === i) && x.pc.connectionState !== 'connected') dong(k); i === undefined ? hong.clear() : hong.delete(i); soat(); },
    // Tiếng của người này đang trễ chừng bao nhiêu giây: nửa vòng đường mạng cộng phần máy này để dành. Chưa nối thì null.
    async tre(i) {
      const x = day.get(i); if (x?.pc.connectionState !== 'connected') return null; let vong = null, dem = 0; for (const s of (await x.pc.getStats()).values()) { if (s.type === 'candidate-pair' && s.nominated && s.currentRoundTripTime !== undefined) vong = s.currentRoundTripTime; if (s.type === 'inbound-rtp' && s.jitterBufferEmittedCount) { const [a, b] = x.dem || [0, 0]; x.dem = [s.jitterBufferDelay, s.jitterBufferEmittedCount]; if (s.jitterBufferEmittedCount > b) dem = (s.jitterBufferDelay - a) / (s.jitterBufferEmittedCount - b); } } return vong === null ? null : vong / 2 + dem;
    }, datMic(t) { mic = t; for (const x of day.values()) x.gui?.replaceTrack(t).catch(() => {}); soat(); },
    phuHet: () => K.nguoi().every(n => n.toi || n.vang || phu(n.i)),
    // Tiếng của người này có đang tới bằng đường nhanh không
    dangToi(i) { const x = day.get(i); if (!x?.thu || x.pc.connectionState !== 'connected') return false; const r = x.thu.getSynchronizationSources?.()[0]?.rtpTimestamp, nay = performance.now(); if (r !== undefined && r !== x.rtp) { x.rtp = r; x.luc = nay; } return nay - x.luc < 1200; },
    dong() { mic = null; clearInterval(hen); hen = 0; for (const i of [...day.keys()]) dong(i); hong.clear(); }, thu: () => [...day].map(([i, x]) => [i, x.pc.connectionState, !!x.gui?.track]), day,
  };
}

function congTieng() {
  // Ngớt tiếng thì hạ nhỏ tiếng ồn của phòng bên kia, có tiếng nói thì mở ra ngay, không giữ tiếng lại chút nào. Kèm báo độ to.
  class Cong extends AudioWorkletProcessor {
    constructor() { super(); this.on = .004; this.con = 0; this.g = .3; this.to = 0; this.n = 0; }
    process([a], [b]) {
      const v = a[0]; let r = 0; if (v) for (let i = 0; i < 128; i++) r += v[i] * v[i]; r = Math.sqrt(r / 128); if (r > 1e-5) this.on += (r - this.on) * (r < this.on ? .03 : .0002);
      if (r > Math.max(.004, this.on * 2.2)) this.con = 110; else if (this.con) this.con--; const dich = this.con ? 1 : .3, moi = this.g + (dich - this.g) * (dich > this.g ? .6 : .03);
      if (v) for (const k of b) for (let i = 0; i < 128; i++) k[i] = v[i] * (this.g + (moi - this.g) * i / 128); this.g = moi; if (r > this.to) this.to = r;
      if (++this.n === 24) { this.port.postMessage(this.con ? this.to : 0); this.n = 0; this.to = 0; } return true;
    }
  }
  registerProcessor('cong-tieng', Cong);
  class ThuNoi extends AudioWorkletProcessor {
    constructor() { super(); this.d = new Float32Array(2048); this.n = 0; this.chay = true; this.port.onmessage = () => { this.chay = false; }; }
    process([a]) { if (a[0]) this.d.set(a[0], this.n); else this.d.fill(0, this.n, this.n + 128); this.n += 128; if (this.n === 2048) { this.port.postMessage(this.d); this.n = 0; } return this.chay; }
  }
  registerProcessor('thu-noi', ThuNoi);
}
if (typeof registerProcessor === 'function') congTieng();
