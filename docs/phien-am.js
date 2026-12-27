'use strict';
/*
  Phiên âm lời hát Hàn, Nhật, Trung ra chữ cái Latinh để hát theo được, và nhận ra lời đang ở tiếng nào.
  Hàn: tính theo quy tắc nối âm, đọc sao ghi vậy. Nhật: chữ kana đọc được hết, chữ Hán thì để nguyên vì mỗi chữ có nhiều cách đọc, muốn đúng phải có từ điển.
  Trung: tra bảng chu-han.js (53 KB, chỉ tải khi gặp lời tiếng Trung), kèm vài chục cụm từ có chữ nhiều âm hay gặp trong bài hát.
*/
const PhienAm = (() => {
  const HAN = /[\uac00-\ud7a3]/, KANA = /[\u3041-\u3096\u30a1-\u30fa]/, CHU = /[\u4e00-\u9fff]/;
  // Lời viết bằng tiếng nào. Bài Nhật có cả chữ Hán nên phải xem kana trước.
  function tieng(ds) {
    let ko = 0, ja = 0, zh = 0; for (const s of ds) for (const c of s) if (HAN.test(c)) ko++; else if (KANA.test(c)) ja++; else if (CHU.test(c)) zh++;
    return ko + ja + zh < 6 ? '' : ko >= ja && ko * 2 >= zh ? 'ko' : ja * 12 > zh ? 'ja' : 'zh';
  }

  // ---- Hàn ----
  const DAU = 'g kk n d tt r m b pp s ss  j jj ch k t p h'.split(' '), GIUA = 'a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i'.split(' ');
  //            không  ㄱ  ㄲ  ㄳ  ㄴ  ㄵ  ㄶ ㄷ ㄹ ㄺ  ㄻ  ㄼ  ㄽ  ㄾ ㄿ ㅀ ㅁ ㅂ  ㅄ  ㅅ ㅆ  ㅇ   ㅈ  ㅊ  ㅋ ㅌ  ㅍ ㅎ
  const CUOI = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
  const NOI = ['', 'g', 'kk', 'ks', 'n', 'nj', 'n', 'd', 'r', 'lg', 'lm', 'lb', 'ls', 'lt', 'lp', 'r', 'm', 'b', 'ps', 's', 'ss', 'ng', 'j', 'ch', 'k', 't', 'p', ''];
  function han(tu) {
    const J = [...tu].map(c => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? { d: Math.floor(n / 588), g: Math.floor(n % 588 / 28), c: n % 28 } : null; }), chu = [...tu]; let ra = '', dau = null;
    J.forEach((j, i) => {
      if (!j) { ra += chu[i]; dau = null; return; }
      let d = dau ?? DAU[j.d], c = CUOI[j.c]; dau = null; const s = J[i + 1];
      if (s && j.c) {
        const h = j.c === 27 || j.c === 6 || j.c === 15, D = DAU[s.d];
        if (s.d === 11) { c = NOI[j.c]; if (s.g === 20 && j.c === 7) c = 'j'; if (s.g === 20 && (j.c === 25 || j.c === 13)) c = j.c === 13 ? 'lch' : 'ch'; }      // chữ sau mở đầu bằng nguyên âm thì phụ âm cuối dồn sang
        else if (h) { if (j.c === 27) c = ''; if (s.d === 0) dau = 'k'; else if (s.d === 3) dau = 't'; else if (s.d === 12) dau = 'ch'; else if (s.d === 2 && j.c === 27) c = 'n'; else if (s.d === 5 && j.c === 27) c = 'n'; if (s.d === 2 && j.c === 15) dau = 'l'; }
        else if (s.d === 18) { if (c === 'k') { c = ''; dau = 'k'; } else if (c === 'p') { c = ''; dau = 'p'; } else if (c === 't') { c = ''; dau = [22, 23, 5].includes(j.c) ? 'ch' : 't'; } }
        else if (s.d === 2 || s.d === 6) { c = { k: 'ng', t: 'n', p: 'm' }[c] || c; if (c === 'l' && s.d === 2) dau = 'l'; }
        else if (s.d === 5) { if (c === 'n' || c === 'l') { c = 'l'; dau = 'l'; } else { c = { k: 'ng', t: 'n', p: 'm' }[c] || c; dau = 'n'; } }
      }
      ra += d + GIUA[j.g] + c;
    });
    return ra;
  }

  // ---- Nhật ----
  const KA = {}; for (const h of ['あa いi うu えe おo かka きki くku けke こko がga ぎgi ぐgu げge ごgo さsa しshi すsu せse そso ざza じji ずzu ぜze ぞzo たta ちchi つtsu てte とto だda ぢji づzu でde どdo なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa ゐi ゑe をo んn ゔvu ぁa ぃi ぅu ぇe ぉo ゃya ゅyu ょyo ゎwa']) for (const x of h.split(' ')) KA[x[0]] = x.slice(1);
  const NHO = { 'ゃ': 'a', 'ゅ': 'u', 'ょ': 'o', 'ぁ': 'a', 'ぃ': 'i', 'ぅ': 'u', 'ぇ': 'e', 'ぉ': 'o' }, TRO = { 'は': 'wa', 'へ': 'e', 'を': 'o', 'こんにちは': 'konnichiwa', 'こんばんは': 'konbanwa', 'では': 'dewa', 'には': 'niwa', 'とは': 'towa' };
  const tach = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
  function kana(s) {
    const k = [...s].map(c => { const n = c.charCodeAt(0); return n >= 0x30a1 && n <= 0x30f6 ? String.fromCharCode(n - 0x60) : c; }); let ra = '', doi = false;
    for (let i = 0; i < k.length; i++) {
      const c = k[i]; if (c === 'っ') { doi = true; continue; } if (c === 'ー') { ra += /[aeiou]$/.test(ra) ? ra.at(-1) : ''; continue; }
      let v = KA[c]; if (!v) { ra += c; doi = false; continue; }
      const n = NHO[k[i + 1]]; if (n && !NHO[c]) { const y = 'ゃゅょ'.includes(k[i + 1]); v = y ? /^(sh|ch|j)/.test(v) ? v.slice(0, -1) + n : v.slice(0, -1) + 'y' + n : /^(f|v|ts|sh|ch|j|t|d)/.test(v) ? v.replace(/[aeiou]$/, '') + n : v === 'u' ? 'w' + n : v + n; i++; }
      if (doi) { v = (v.startsWith('ch') ? 't' : v[0]) + v; doi = false; } ra += v;
    } return ra;
  }
  function nhat(s) {
    const tu = tach ? [...tach.segment(s)].map(x => x.segment) : [s], ra = []; let dinh = false;
    for (const t of tu) {
      if (/^\s+$/.test(t)) { dinh = false; continue; } const co = KANA.test(t) || t === 'ー', r = TRO[t] || (co ? kana(t) : t); if (dinh && /^[っッ]/.test(t) && KANA.test(ra.cu)) { ra[ra.length - 1] = kana(ra.cu + t); ra.cu += t; continue; }
      if (dinh && ra.length && /[っッ]$/.test(ra.cu || '')) ra[ra.length - 1] = ra.at(-1).replace(/$/, r[0] === 'c' ? 't' : r[0]) + r; else if (dinh && ra.length && /^っ/.test(t)) ra[ra.length - 1] += r; else ra.push(r); ra.cu = t; dinh = true;
    }
    return ra.join(' ').replace(/ ([、。,.!?！？」』）)…]+)/g, '$1');
  }

  // ---- Trung ----
  const CUM = {}; for (const x of '音乐yīn yuè|音樂yīn yuè|乐队yuè duì|樂隊yuè duì|乐章yuè zhāng|睡觉shuì jiào|睡覺shuì jiào|银行yín háng|銀行yín háng|一行行yì háng háng|两行liǎng háng|兩行liǎng háng|长大zhǎng dà|長大zhǎng dà|成长chéng zhǎng|成長chéng zhǎng|生长shēng zhǎng|生長shēng zhǎng|得到dé dào|获得huò dé|獲得huò dé|难得nán dé|難得nán dé|取得qǔ dé|得失dé shī|不得不bù dé bù|只得zhǐ dé|还给huán gěi|還給huán gěi|归还guī huán|歸還guī huán|重新chóng xīn|重来chóng lái|重來chóng lái|重复chóng fù|重複chóng fù|重逢chóng féng|重叠chóng dié|重疊chóng dié|重演chóng yǎn|重温chóng wēn|重溫chóng wēn|以为yǐ wéi|以為yǐ wéi|成为chéng wéi|成為chéng wéi|作为zuò wéi|作為zuò wéi|认为rèn wéi|認為rèn wéi|真相zhēn xiàng|照相zhào xiàng|相片xiàng piàn|空白kòng bái|淹没yān mò|淹沒yān mò|沉没chén mò|沉沒chén mò|数着shǔ zhe|數著shǔ zhe|放假fàng jià|假期jià qī|朝阳zhāo yáng|朝陽zhāo yáng|少年shào nián|少女shào nǚ|年少nián shào|回应huí yìng|回應huí yìng|反应fǎn yìng|反應fǎn yìng|干净gān jìng|干杯gān bēi|干枯gān kū|旋转xuán zhuàn|旋轉xuán zhuàn|转圈zhuàn quān|轉圈zhuàn quān|西藏xī zàng|子弹zǐ dàn|子彈zǐ dàn|勉强miǎn qiǎng|勉強miǎn qiǎng|倔强jué jiàng|倔強jué jiàng|相处xiāng chǔ|相處xiāng chǔ|处理chǔ lǐ|兴奋xīng fèn|興奮xīng fèn|睡着shuì zháo|睡著shuì zháo|着急zháo jí|著急zháo jí|首都shǒu dū|都市dū shì|爱好ài hào|愛好ài hào|便宜pián yi|什么shén me|什麼shén me|怎么zěn me|怎麼zěn me|了解liǎo jiě|受不了shòu bù liǎo|忘不了wàng bù liǎo|了不起liǎo bù qǐ|到不了dào bù liǎo|曲折qū zhé|弯曲wān qū|薄荷bò he|调皮tiáo pí|頭髮tóu fà|头发tóu fa|发丝fà sī|髮絲fà sī'.split('|')) { const i = x.search(/[^\u4e00-\u9fff]/); CUM[x.slice(0, i)] = x.slice(i); }
  const RIENG = { '的': 'de', '了': 'le', '着': 'zhe', '著': 'zhe', '得': 'de', '长': 'cháng', '長': 'cháng', '吗': 'ma', '嗎': 'ma', '么': 'me', '麼': 'me', '们': 'men', '們': 'men', '吧': 'ba', '呢': 'ne', '啊': 'a', '啦': 'la', '还': 'hái', '還': 'hái', '都': 'dōu', '重': 'zhòng', '行': 'xíng', '少': 'shǎo', '好': 'hǎo', '没': 'méi', '沒': 'méi', '为': 'wèi', '為': 'wèi', '空': 'kōng', '谁': 'shéi', '誰': 'shéi', '地': 'dì', '那': 'nà', '哪': 'nǎ', '乐': 'lè', '樂': 'lè', '觉': 'jué', '覺': 'jué' };
  let bang = null, cho = null;
  const nap = () => cho ??= new Promise((ok, loi) => { const s = document.createElement('script'); s.src = 'chu-han.js'; s.onload = () => { bang = new Map(); for (const g of CHU_HAN.split(' ')) { const i = g.search(/[\u4e00-\u9fff]/), p = g.slice(0, i); for (const c of g.slice(i)) bang.set(c, p); } ok(); }; s.onerror = () => { cho = null; s.remove(); loi(new Error('chu-han')); }; document.head.append(s); });
  function trung(s) {
    if (!bang) return ''; const ra = [], k = [...s];
    for (let i = 0; i < k.length;) {
      const cum = [3, 2].map(n => k.slice(i, i + n).join('')).find(x => CUM[x]); if (cum) { ra.push(CUM[cum]); i += [...cum].length; continue; }
      const c = k[i], p = c === '地' && i > 1 && k[i - 1] === k[i - 2] ? 'de' : RIENG[c] || bang.get(c); i++;                         // 慢慢地, 静静地: đọc là de
      if (p) ra.push(p); else if (/\s/.test(c)) continue; else if (/[\p{L}\p{N}']/u.test(c)) { let t = c; while (i < k.length && /[\p{L}\p{N}']/u.test(k[i]) && !CHU.test(k[i])) t += k[i++]; ra.push(t); } else if (ra.length) ra[ra.length - 1] += c;
    } return ra.join(' ');
  }

  // Phiên âm một câu. Câu không có chữ nào cần phiên âm, hoặc chưa tải xong bảng chữ, thì trả về chuỗi trống.
  function cau(chu, t) {
    if (t === 'ko') return HAN.test(chu) ? chu.replace(/[\uac00-\ud7a3]+/g, han) : '';
    if (t === 'ja') return KANA.test(chu) ? nhat(chu) : ''; if (t === 'zh') return CHU.test(chu) ? trung(chu) : ''; return '';
  }
  // Một câu Latinh đi kèm câu gốc là lời dịch hay phiên âm: có dấu tiếng Việt hoặc nhiều từ tiếng Anh thông dụng thì là lời dịch
  const VIET = /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i, ANH = /\b(the|you|your|and|to|is|are|my|me|i'm|i|it|of|in|that|we|this|don't|for|with|be|all|love|so|on)\b/gi;
  function loai(ds) {
    const s = ds.join(' '), tu = s.split(/\s+/).length; if (HAN.test(s) || KANA.test(s) || CHU.test(s)) return tieng(ds) || 'khac';
    return ds.filter(d => VIET.test(d)).length > ds.length * .25 ? 'vi' : (s.match(ANH) || []).length > tu * .12 ? 'en' : 'latinh';
  }
  // Lời có câu phụ đi kèm (docLoi để trong kem): cột nào là phiên âm, cột nào là lời dịch
  function cot(ds) {
    const goc = tieng(ds.map(d => d.chu)), n = Math.max(0, ...ds.map(d => d.kem?.length || 0)); let pa = -1, dich = -1, ngon = '';
    for (let i = 0; i < n; i++) { const l = loai(ds.map(d => d.kem?.[i]).filter(Boolean)); if (goc && l === 'latinh' && pa < 0) pa = i; else if (dich < 0 || l === TIENG && ngon !== TIENG) { dich = i; ngon = l; } }
    return { goc, pa, dich, ngon };
  }
  return { tieng, cau, nap, loai, cot, san: t => t !== 'zh' || !!bang };
})();
