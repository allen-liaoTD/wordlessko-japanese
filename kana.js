/* 假名教室（「測驗關卡」的「あ 假名」分頁）：關卡（① 唸 ② 寫 ③ 考）、假名圖表、發音規則、自由練習
   - 紀錄在遊戲存檔 st.kana（跟著帳號同步，合併時每個數字取大的）：
       c:{あ:3} 每個假名答對幾次（平、片分開）、s:{h1:2} 關卡 ★ 數 1～3（h 平假名／k 片假名＋關卡編號）、n:{h1:2} 關卡過了幾次、b:{「範圍|題型|字體」:最高分}、paid:{h:1} 全 ★ 獎勵領過了
   - 畫面上的選擇（注音或羅馬拼音、字體…）只存這台裝置 localStorage「jaKana1」
   - 筆順資料在 kana-strokes.js；發音用 index.html 的 speak()（跟單字的 ▶ 發音同一套日文語音） */
(function () {
'use strict';
const A = () => window.HX_KAPI, SK = window.HX_KSTROKE || {}, e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NEED = 3, N = 10, PRIZE = 20;                      // 答對 3 次＝熟練；自由練習每回合 10 題；全 ★ 獎勵 💎20

/* ---------- 資料：[平假名, 羅馬拼音]；null＝空格 ---------- */
const row = (k, r) => { const K = k.split(' '), R = r.split(' '); return K.map((x, i) => x === '_' ? null : [x, R[i]]); };
const SEI = [row('あ い う え お', 'a i u e o'), row('か き く け こ', 'ka ki ku ke ko'), row('さ し す せ そ', 'sa shi su se so'), row('た ち つ て と', 'ta chi tsu te to'), row('な に ぬ ね の', 'na ni nu ne no'),
  row('は ひ ふ へ ほ', 'ha hi fu he ho'), row('ま み む め も', 'ma mi mu me mo'), row('や _ ゆ _ よ', 'ya _ yu _ yo'), row('ら り る れ ろ', 'ra ri ru re ro'), row('わ _ _ _ を', 'wa _ _ _ wo'), row('ん _ _ _ _', 'n _ _ _ _')];
const DAK = [row('が ぎ ぐ げ ご', 'ga gi gu ge go'), row('ざ じ ず ぜ ぞ', 'za ji zu ze zo'), row('だ ぢ づ で ど', 'da ji zu de do'), row('ば び ぶ べ ぼ', 'ba bi bu be bo'), row('ぱ ぴ ぷ ぺ ぽ', 'pa pi pu pe po')];
const YOO = [row('きゃ きゅ きょ', 'kya kyu kyo'), row('しゃ しゅ しょ', 'sha shu sho'), row('ちゃ ちゅ ちょ', 'cha chu cho'), row('にゃ にゅ にょ', 'nya nyu nyo'), row('ひゃ ひゅ ひょ', 'hya hyu hyo'), row('みゃ みゅ みょ', 'mya myu myo'), row('りゃ りゅ りょ', 'rya ryu ryo'),
  row('ぎゃ ぎゅ ぎょ', 'gya gyu gyo'), row('じゃ じゅ じょ', 'ja ju jo'), row('びゃ びゅ びょ', 'bya byu byo'), row('ぴゃ ぴゅ ぴょ', 'pya pyu pyo')];
/* 注音：接近的唸法，順序跟上面每一行相同 */
const ZY = new Map(); {
  const put = (L, s) => { const K = L.flat().filter(Boolean), Z = s.split(' '); if (K.length !== Z.length) throw Error('注音數量不對'); K.forEach((x, i) => ZY.set(x[0], Z[i])); };
  put(SEI, 'ㄚ ㄧ ㄨ ㄝ ㄛ ㄎㄚ ㄎㄧ ㄎㄨ ㄎㄝ ㄎㄛ ㄙㄚ ㄒㄧ ㄙ ㄙㄝ ㄙㄛ ㄊㄚ ㄑㄧ ㄘ ㄊㄝ ㄊㄛ ㄋㄚ ㄋㄧ ㄋㄨ ㄋㄝ ㄋㄛ ㄏㄚ ㄏㄧ ㄈㄨ ㄏㄝ ㄏㄛ ㄇㄚ ㄇㄧ ㄇㄨ ㄇㄝ ㄇㄛ ㄧㄚ ㄧㄨ ㄧㄛ ㄌㄚ ㄌㄧ ㄌㄨ ㄌㄝ ㄌㄛ ㄨㄚ ㄛ ㄣ');
  put(DAK, 'ㄍㄚ ㄍㄧ ㄍㄨ ㄍㄝ ㄍㄛ ㄗㄚ ㄐㄧ ㄗ ㄗㄝ ㄗㄛ ㄉㄚ ㄐㄧ ㄗ ㄉㄝ ㄉㄛ ㄅㄚ ㄅㄧ ㄅㄨ ㄅㄝ ㄅㄛ ㄆㄚ ㄆㄧ ㄆㄨ ㄆㄝ ㄆㄛ');
  put(YOO, 'ㄎ ㄒ ㄑ ㄋ ㄏ ㄇ ㄌ ㄍ ㄐ ㄅ ㄆ'.split(' ').map(c => `${c}ㄧㄚ ${c}ㄧㄨ ${c}ㄧㄛ`).join(' '));
}
const CAT = { sei: ['清音', SEI], dak: ['濁音・半濁音', DAK], yoo: ['拗音', YOO] };
const flat = L => L.flat().filter(Boolean), kata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96)), hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
const ROMA = new Map([...flat(SEI), ...flat(DAK), ...flat(YOO)]), ALL = [...ROMA.keys()];
const RANGE = { a: ['清音 あ～な行', flat(SEI.slice(0, 5))], b: ['清音 は～わ行', flat(SEI.slice(5))], s: ['全部清音', flat(SEI)], d: ['濁音・半濁音', flat(DAK)], y: ['拗音', flat(YOO)], x: ['綜合', [...flat(SEI), ...flat(DAK), ...flat(YOO)]] };
/* 關卡：前 10 關＝46 個清音（わ・を・ん 合成一關），後面是進階。編號寫進存檔，不要改順序 */
const LV = [...SEI.slice(0, 9), [...SEI[9], ...SEI[10]], ...DAK, ...YOO].map(r => r.filter(Boolean).map(x => x[0])), BASE = 10;
const TYPE = { kr: '看假名選讀音', rk: '看讀音選假名', hk: '平假名 ↔ 片假名', ls: '聽音選假名' }, FONT = { h: '平假名', k: '片假名', m: '混合' };
const snd = h => ROMA.get(h) === 'wo' ? 'o' : ROMA.get(h);   // を 跟 お 同音：選項不能同時出現
/* 單獨的「は」「へ」有些語音會唸成助詞 wa、e，一律用片假名送去唸 */
const say = h => A().speak(kata(h)), ch = (h, f) => f === 'k' ? kata(h) : h;

/* ---------- 紀錄 ---------- */
let P = null;                                            // 這台裝置的畫面選擇
const PK = () => 'jaKana1' + A().suffix, obj = x => x && typeof x === 'object' && !Array.isArray(x);
function loc() { if (P) return P; let o; try { o = JSON.parse(localStorage.getItem(PK()) || '{}'); } catch (x) {} P = obj(o) ? o : {}; if (!obj(P.p)) P.p = {}; return P; }
const keepP = () => { try { localStorage.setItem(PK(), JSON.stringify(loc())); } catch (x) {} };
function db() {
  const s = A().st(); if (!obj(s.kana)) s.kana = {}; const d = s.kana; for (const k of ['c', 's', 'n', 'b', 'paid']) if (!obj(d[k])) d[k] = {};
  /* 第一版的紀錄只存在裝置裡：搬進存檔一次，兩邊取大的 */
  const l = loc(); if (!l.mv) { for (const k of ['c', 'b']) if (obj(l[k])) for (const x in l[k]) d[k][x] = Math.max(+d[k][x] || 0, +l[k][x] || 0); l.mv = 1; keepP(); }
  return d;
}
const DEF = { rd: 'z', show: 'h', cat: 'sei', range: 'a', type: 'kr', font: 'h', sc: 'h' }, OKV = { rd: ['z', 'r'], show: ['h', 'k', 'b'], cat: Object.keys(CAT), range: Object.keys(RANGE), type: Object.keys(TYPE), font: Object.keys(FONT), sc: ['h', 'k'] };
const get = k => OKV[k].includes(loc().p[k]) ? loc().p[k] : DEF[k], set = (k, v) => { loc().p[k] = v; keepP(); };
const cnt = c => +db().c[c] || 0, star = (sc, n) => Math.min(3, +db().s[sc + n] || 0), stars = sc => LV.slice(0, BASE).filter((_, i) => star(sc, i + 1)).length;
/* 前 10 關逐關解鎖：前一關過了才開；以前就過關的照樣能玩。進階關卡（濁音、拗音）不鎖 */
const open = (sc, n) => n === 1 || n > BASE || !!star(sc, n) || !!star(sc, n - 1);
/* ★：這次的表現（全對 3、錯 1 個 2、其他 1），再加補星：過關 2 次至少 ★2、3 次以上 ★3。只會變多 */
function award(k, miss) { const d = db(), n = d.n[k] = (+d.n[k] || (d.s[k] ? 1 : 0)) + 1; d.s[k] = Math.max(+d.s[k] || 0, miss === 0 ? 3 : miss === 1 ? 2 : 1, Math.min(n, 3)); return d.s[k]; }
const st3 = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const rdOf = (h, m) => (m || get('rd')) === 'z' ? ZY.get(h) : ROMA.get(h);
/* 一回合練完（關卡或自由練習）：每日任務「假名練習」＋1 */
const round = () => { const d = A().day(); d.kana = (d.kana || 0) + 1; };
/* 平假名／片假名前 10 關全部過關：各送一次 💎20（登入中要等雲端存檔讀完，避免用舊存檔重複領） */
function prize() {
  if (!A().ready()) return; const d = db(); let n = 0;
  for (const [sc, t] of [['h', '平假名'], ['k', '片假名']]) if (!d.paid[sc] && stars(sc) === BASE) { d.paid[sc] = 1; A().st().dia = (+A().st().dia || 0) + PRIZE; n++; A().pop('💎', `${t}全部過關！`, `鑽石 +${PRIZE}`); }
  if (n) A().save();
}

/* ---------- 畫面 ---------- */
let sub = 'map', Q = null, L = null, W = null;           // sub 頁面；Q 測驗 {L,i,pick,ok,bad,lv}；L 關卡 {sc,n,K,step,i}；W 描寫 {k:寫好幾筆,on:開始寫了,free:[線]}
const sel = (k, O, lab) => `<select data-knsel="${k}" aria-label="${lab}">${O.map(([v, t]) => `<option value="${v}"${get(k) === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
const page = h => `<div class="kn">${h}</div>`, FN = { h: '平假名', k: '片假名' };
function view() {
  if (Q) return page(Q.i >= Q.L.length ? endH() : quizH()); if (L) return page(L.step === 1 ? readH() : writeH());
  if (sub === 'map') { setTimeout(prize, 0); return page(mapH()); }
  return page(`<div class="knTop"><button type="button" class="knBk" data-kn="map">‹ 回關卡</button>${rdBtn()}</div>${sub === 'chart' ? chartH() : sub === 'rule' ? ruleH() : menuH()}`);
}
const rdBtn = () => `<button type="button" class="knRd" data-kn="rd" aria-label="讀音改用${get('rd') === 'z' ? '羅馬拼音' : '注音'}">讀音：<b>${get('rd') === 'z' ? 'ㄅ 注音' : 'a 羅馬'}</b></button>`;
const curLv = sc => { const i = LV.findIndex((_, i) => !star(sc, i + 1)); return i < 0 ? 1 : i + 1; };
const lvName = (n, sc) => n === BASE ? ch('わ', sc) + '・' + ch('ん', sc) : ch(LV[n - 1][0], sc) + ' 行';
function mapH() {
  const sc = get('sc'), n = curLv(sc), K = LV[n - 1], tile = i => { const v = star(sc, i), ok = open(sc, i); return `<button type="button" class="knV${v ? ' ok' : ''}${i === n ? ' now' : ''}${ok ? '' : ' lk'}" data-kn="lv:${i}"${ok ? '' : ' disabled'} aria-label="第 ${i} 關 ${lvName(i, sc)}${v ? `，${v} 顆星` : ok ? '' : '，還沒解鎖'}"><b lang="ja">${ch(LV[i - 1][0], sc)}</b><i>${v ? st3(v) : ok ? i : '🔒'}</i></button>`; }, all = LV.map((_, i) => i + 1);
  return `<section class="knHero"><span>${FN[sc]}　第 ${n} 關</span><b lang="ja">${K.map(h => ch(h, sc)).join(' ')}</b><button type="button" class="pri" data-kn="lv:${n}">${star(sc, n) ? '再玩一次' : '開始'}</button></section>
  <p class="knP">過關 ${stars(sc)} / ${BASE}${db().paid[sc] ? '　全部完成！' : `　全部過關送 💎${PRIZE}`}</p>
  <div class="knM">${all.slice(0, BASE).map(tile).join('')}</div>
  <details class="knD"${loc().p.more ? ' open' : ''}><summary>更多</summary>
    <button type="button" data-kn="sc:${sc === 'h' ? 'k' : 'h'}">改學${FN[sc === 'h' ? 'k' : 'h']}</button><button type="button" data-kn="chart">假名圖表</button><button type="button" data-kn="rule">發音規則</button><button type="button" data-kn="quiz">自由練習</button>
    ${rdBtn()}<p class="note">進階關卡：濁音、拗音（不算在 10 關裡）</p><div class="knM">${all.slice(BASE).map(tile).join('')}</div><p class="note">筆順資料：KanjiVG（Ulrich Apel，CC BY-SA 3.0）</p></details>`;
}
function chartH() {
  const sh = get('show'), c = get('cat'), G = CAT[c][1];
  const cell = x => { if (!x) return '<span></span>'; const h = x[0], T = sh === 'b' ? [h, kata(h)] : [ch(h, sh)], ok = Math.min(...T.map(cnt)) >= NEED;
    return `<button type="button" class="knC${ok ? ' ok' : ''}" data-kns="${h}" aria-label="${T.join('、')}，${x[1]}${ok ? '，已熟練' : ''}"><b lang="ja">${T.map(t => `<span>${t}</span>`).join('')}</b><small>${rdOf(h)}</small>${ok ? '<i>★</i>' : ''}</button>`; };
  return `<div class="knSel">${sel('show', [['h', '平假名'], ['k', '片假名'], ['b', '平＋片 對照']], '顯示')}${sel('cat', Object.entries(CAT).map(([k, v]) => [k, v[0]]), '分類')}</div>
  <div class="knG${c === 'yoo' ? ' y' : ''}${sh === 'b' ? ' two' : ''}">${G.flat().map(cell).join('')}</div><p class="note">點一下聽發音。答對 ${NEED} 次會亮 ★。${get('rd') === 'z' ? '注音是接近的唸法，以聽到的為準。' : ''}</p>`;
}
/* 一串假名的讀音：っ＝停一拍、ー＝拉長 */
function read(s) {
  const T = hira(s).match(/[ぁ-ゖ][ゃゅょ]|[ぁ-ゖー ]/g) || [], z = get('rd') === 'z'; let o = '', dbl = 0;
  for (const t of T) { if (t === ' ') o += z ? '　' : ' '; else if (t === 'っ') { if (z) o += '（停）'; else dbl = 1; }
    else if (t === 'ー') o = z ? o.trimEnd() + 'ー ' : o.replace(/[aiueo]$/, c => ({ a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' }[c]));
    else { const r = rdOf(t); o += z ? r + ' ' : (dbl ? r[0] : '') + r; dbl = 0; } }
  return o.trim();
}
/* 規則：[標題, 說明, [[顯示, 讀音, 中文, 送去唸的字(可省略)]…]]。助詞句用漢字送去唸，語音才會讀對 */
const RULE = r => [
  ['母音', `最基本的 5 個音：あ ${r('あ')}、い ${r('い')}、う ${r('う')}、え ${r('え')}、お ${r('お')}。其他清音都是「子音＋母音」，每個字唸一樣長。`, [['あい', 'あい', '愛'], ['いえ', 'いえ', '家'], ['ねこ', 'ねこ', '貓']]],
  ['兩點 ゛ 和圓圈 ゜', `加兩點，聲音變重：か ${r('か')} → が ${r('が')}。加圓圈只有は行：は ${r('は')} → ぱ ${r('ぱ')}。<br><b>じ 和 ぢ 同音，ず 和 づ 同音</b>，平常幾乎都寫 じ、ず。`, [['かぎ', 'かぎ', '鑰匙'], ['はなぢ', 'はなぢ', '鼻血'], ['つづく', 'つづく', '繼續']]],
  ['小的 ゃ ゅ ょ', `跟前面的字合起來，只唸一拍：き＋小ゃ＝きゃ ${r('きゃ')}。寫成大的 や ゆ よ，就要分開唸。`, [['おちゃ', 'おちゃ', '茶'], ['びょういん', 'びょーいん', '醫院（ょ 小）'], ['びよういん', 'びよーいん', '美容院（よ 大）']]],
  ['小的 っ', '不發出聲音，停一拍，再唸後面的字。', [['きて', 'きて', '過來'], ['きって', 'きって', '郵票'], ['ベッド', 'べっど', '床']]],
  ['長音', '聲音拉長一拍，意思會不一樣。平假名在後面加母音：え段常加 い，お段常加 う。片假名用「ー」。', [['おばさん', 'おばさん', '阿姨'], ['おばあさん', 'おばーさん', '奶奶'], ['コーヒー', 'こーひー', '咖啡']]],
  ['ん', '自己唸一拍，聲音會跟著後面的字變。後面是 ま、ば、ぱ 行：嘴巴閉起來。後面是 か、が 行：像ㄥ。', [['さんぽ', 'さんぽ', '散步（閉嘴）'], ['ぎんこう', 'ぎんこー', '銀行（像ㄥ）'], ['みんな', 'みんな', '大家']]],
  ['助詞換讀音', `當助詞時，寫法不變，唸法會變：<b>は 唸 ${r('わ')}、へ 唸 ${r('え')}、を 唸 ${r('お')}</b>。`, [['わたしは がくせいです', 'わたしわ がくせーです', '我是學生', '私は学生です'], ['がっこうへ いきます', 'がっこーえ いきます', '去學校', '学校へ行きます'], ['みずを のみます', 'みずお のみます', '喝水', '水を飲みます']]]
];
const ruleH = () => RULE(h => rdOf(h)).map(([t, d, X], i) => `<details class="knR"${i ? '' : ' open'}><summary><span>${i + 1}</span>${t}</summary><p>${d}</p><div>${X.map(([w, y, z, s]) => `<button type="button" data-knw="${e(s || w)}"><b lang="ja">🔊 ${w}</b><small>${read(y)}</small><small>${z}</small></button>`).join('')}</div></details>`).join('');
const best = () => [get('range'), get('type'), get('type') === 'hk' ? 'm' : get('font')].join('|');
function menuH() {
  const b = db().b[best()];
  return `<div class="knSel col">${sel('range', Object.entries(RANGE).map(([k, v]) => [k, `${v[0]}（${v[1].length} 個）`]), '範圍')}${sel('type', Object.entries(TYPE), '題型')}${get('type') === 'hk' ? '' : sel('font', Object.entries(FONT), '字體')}</div>
  <button type="button" class="pri knGo" data-kn="go">開始 ${N} 題</button>${b != null ? `<p class="note">最高紀錄：答對 ${b} / ${N} 題</p>` : ''}`;
}

/* ---------- 關卡 ① 唸 ② 寫 ---------- */
const stepH = n => `<ol class="knSt">${['唸', '寫', '考'].map((t, i) => `<li class="${i + 1 === n ? 'on' : i + 1 < n ? 'ok' : ''}"${i + 1 === n ? ' aria-current="step"' : ''}>${i + 1 < n ? '✓' : i + 1} ${t}</li>`).join('')}</ol>`;
const headH = (t, n) => A().top(t, 'data-kn="quit"') + stepH(n), cur = () => L.K[L.i];
const sideH = h => `<button type="button" class="knSay" data-kn="hear" aria-label="再聽一次"><span>🔊</span><b>${rdOf(h)}</b><small>${rdOf(h, get('rd') === 'z' ? 'r' : 'z')}</small></button>`;
const nextT = () => L.i + 1 < L.K.length ? '下一個' : L.step === 1 ? '去寫寫看' : '去考試';
const topT = () => `第 ${L.n} 關　${L.i + 1} / ${L.K.length}`;
const readH = () => `${headH(topT(), 1)}<div class="knBig"><b lang="ja">${ch(cur(), L.sc)}</b>${sideH(cur())}</div><p class="knT">聽一次，跟著唸</p><button type="button" class="pri knGo" data-kn="step">${nextT()}</button>`;
/* 筆順：灰色底稿 → 動畫一筆一筆寫 → 手指照著描。速度跟筆畫長度有關 */
const lens = {}, mk = (d) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); return p; };
const len = d => lens[d] || (lens[d] = mk(d).getTotalLength()), num = d => { const [x, y] = d.match(/-?[\d.]+/g).map(Number); return [x, y]; };
function writeH() {
  const g = ch(cur(), L.sc), S = SK[g]; let t = .4;
  const body = S ? `<g class="gd">${S.map(d => `<path d="${d}"/>`).join('')}</g>${W.on ? `<g class="dn">${S.slice(0, W.k).map(d => `<path d="${d}"/>`).join('')}</g>${dotH(S)}`
    : `<g class="an">${S.map(d => { const u = Math.max(.45, len(d) / 85), h = `<path pathLength="1" d="${d}" style="animation-duration:${u.toFixed(2)}s;animation-delay:${t.toFixed(2)}s"/>`; t += u + .3; return h; }).join('')}</g>${S.map((d, i) => { const [x, y] = num(d); return `<text x="${Math.max(5, x - 7)}" y="${Math.max(8, y - 1)}">${i + 1}</text>`; }).join('')}`}`
    : `<text class="gt${g.length > 1 ? ' s' : ''}" x="54.5" y="${g.length > 1 ? 72 : 86}" lang="ja">${g}</text><g class="ink">${W.free.map(p => `<polyline points="${p}"/>`).join('')}</g>`;
  const fin = S && W.on && W.k >= S.length;
  return `${headH(topT(), 2)}<div class="knW"><svg viewBox="0 0 109 109" data-knw2 role="img" aria-label="${g} 的${S ? '筆順，共 ' + S.length + ' 筆' : '描寫練習'}"><path class="ln" d="M54.5 3V106M3 54.5H106"/>${body}<polyline class="me"/></svg></div>
  <p class="knT" aria-live="polite">${fin ? '✨ 寫得很好！' : S ? W.on ? `第 ${W.k + 1} 筆，從圓點開始` : '看完筆順，用手指描描看' : '用手指照著描（濁音、拗音的筆順動畫還沒做）'}</p>
  <div class="knF2"><button type="button" data-kn="again2">${S ? '▶ 看筆順' : '重寫'}</button><button type="button" class="pri" data-kn="step">${nextT()}</button></div>`;
}
const dotH = S => { if (W.k >= S.length) return ''; const [x, y] = num(S[W.k]); return `<circle class="dot" cx="${x}" cy="${y}" r="5"/>`; };
/* 描寫判定（寬鬆）：起點、終點要接近，而且大部分的筆畫都有描到 */
function traced(d, pts) {
  const p = mk(d), n = p.getTotalLength(), Z = Array.from({ length: 13 }, (_, i) => { const q = p.getPointAtLength(n * i / 12); return [q.x, q.y]; }), D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const hit = Z.filter(z => pts.some(q => D(z, q) < 14)).length, far = pts.filter(q => Math.min(...Z.map(z => D(z, q))) > 22).length;
  return D(pts[0], Z[0]) < 22 && D(pts[pts.length - 1], Z[12]) < 24 && hit >= 10 && far < pts.length * .2;
}
let pen = null;
const pt = ev => { const s = pen.svg, r = s.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * 109, (ev.clientY - r.top) / r.height * 109]; };
document.addEventListener('pointerdown', ev => { const s = ev.target.closest && ev.target.closest('svg[data-knw2]'); if (!s || !L || L.step !== 2 || pen) return; ev.preventDefault();
  /* 按下時只拿掉動畫，不重畫整頁：手指碰到的元素被換掉，iPhone 會收不到後面的移動 */
  if (!W.on && SK[ch(cur(), L.sc)]) { W.on = 1; W.k = 0; s.querySelectorAll('.an,text').forEach(x => x.remove()); }
  pen = { id: ev.pointerId, svg: s, p: [] }; pen.p.push(pt(ev)); });
document.addEventListener('pointermove', ev => { if (!pen || ev.pointerId !== pen.id) return; pen.p.push(pt(ev)); const l = pen.svg.querySelector('.me'); if (l) l.setAttribute('points', pen.p.map(q => q.map(v => v.toFixed(1)).join()).join(' ')); });
const penUp = ev => { if (!pen || ev.pointerId !== pen.id) return; const p = pen.p; pen = null; if (!L || L.step !== 2) return; const S = SK[ch(cur(), L.sc)];
  if (!S) { if (p.length > 1) W.free.push(p.map(q => q.map(v => v.toFixed(1)).join()).join(' ')); } else if (W.k < S.length && ev.type === 'pointerup' && traced(S[W.k], p)) { W.k++; }
  A().render(); };
document.addEventListener('pointerup', penUp); document.addEventListener('pointercancel', penUp);
const fresh = () => { W = { k: 0, on: 0, free: [] }; pen = null; };
function level(n) { const sc = get('sc'); if (!open(sc, n)) return; L = { sc, n, K: LV[n - 1], step: 1, i: 0 }; Q = null; fresh(); show(); }
function show() { A().render(); scrollTo(0, 0); if (L) say(cur()); }
function step() { if (++L.i < L.K.length) { fresh(); show(); return; } L.i = 0; fresh(); if (++L.step === 2) { show(); return; } exam(); }

/* ---------- ③ 考、自由練習 ---------- */
const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* 一題：h＝平假名（代表這個音）、t＝題型、q＝題目字體、a＝選項字體（h／k）、P＝選項來源 */
function make(h, t, f, P) {
  const q = f === 'm' || t === 'hk' ? (Math.random() < .5 ? 'h' : 'k') : f, a = t === 'hk' ? (q === 'h' ? 'k' : 'h') : q, used = new Set([snd(h)]), O = [h];
  /* 干擾選項：先出同類（拗音配拗音）、再偏好同子音或同母音的，不會一眼就看出來 */
  const r = ROMA.get(h), near = x => { const y = ROMA.get(x); return (x.length !== h.length ? 3 : 0) - (y[0] === r[0] ? .5 : 0) - (y.slice(-1) === r.slice(-1) ? .4 : 0) + Math.random(); };
  for (const x of P.map(x => [near(x), x]).sort((a, b) => a[0] - b[0]).map(x => x[1])) { if (O.length >= 4) break; if (used.has(snd(x))) continue; used.add(snd(x)); O.push(x); }
  return { h, t, q, a, P, O: mix(O) };
}
const txt = (q, h) => q.t === 'kr' ? rdOf(h) : ch(h, q.a);
const begin = o => { Q = { i: 0, pick: -1, ok: 0, bad: [], ...o }; A().render(); scrollTo(0, 0); hear(); };
/* 關卡考試：這關每個假名考一次，「聽＋看讀音選假名」和「看假名選讀音」輪流；選項只用學過的假名。答錯的排到最後再考 */
function exam() { const pool = LV.slice(0, L.n).flat(), off = Math.random() < .5 ? 1 : 0; begin({ lv: 1, n0: L.K.length, L: mix(L.K).map((h, i) => ({ ...make(h, (i + off) % 2 ? 'kr' : 'rk', L.sc, pool), hear: (i + off) % 2 ? 0 : 1 })) }); }
function start(re) {
  if (re) { const B = re.filter((q, i) => re.findIndex(x => x.h === q.h) === i); begin({ L: mix(B).map(q => ({ ...make(q.h, q.t, q.t === 'hk' ? 'm' : q.q, q.P), hear: q.hear })), re: 1 }); return; }
  const PL = RANGE[get('range')][1].map(x => x[0]), f = get('font'), w = h => Math.min(...(get('type') === 'hk' || f === 'm' ? [h, kata(h)] : [ch(h, f)]).map(cnt));
  begin({ L: PL.map(h => [Math.random() + Math.min(w(h), NEED) * .15, h]).sort((a, b) => a[0] - b[0]).slice(0, N).map(x => make(x[1], get('type'), f, PL)), key: best() });   // 還不熟的假名優先一點
}
const curQ = () => Q && Q.L[Q.i], hear = () => { const q = curQ(); if (q && (q.t === 'ls' || q.hear)) say(q.h); };
function pick(i) {
  const q = curQ(); if (!q || Q.pick >= 0 || !q.O[i]) return; Q.pick = i;
  if (q.O[i] === q.h) { Q.ok++; for (const c of q.t === 'hk' ? [q.h, kata(q.h)] : [ch(q.h, q.q)]) db().c[c] = cnt(c) + 1; }
  else { Q.bad.push({ ...q, my: q.O[i] }); if (Q.lv) Q.L.push({ ...q, O: mix(q.O) }); }
  A().render(); say(q.h);
}
function next() {
  if (!Q || Q.pick < 0) return; Q.i++; Q.pick = -1;
  if (Q.i >= Q.L.length) { const d = db(); if (Q.key) d.b[Q.key] = Math.max(d.b[Q.key] || 0, Q.ok); if (Q.lv) Q.st = award(L.sc + L.n, new Set(Q.bad.map(q => q.h)).size); if (Q.key || Q.lv) round(); A().save(); }
  A().render(); if (Q.i >= Q.L.length) { scrollTo(0, 0); if (Q.lv) prize(); } hear();
}
function quizH() {
  const q = curQ(), p = Q.pick, on = p >= 0, good = on && q.O[p] === q.h, ls = q.t === 'ls';
  const face = ls || q.hear ? `<button type="button" class="knL" data-kn="hear" aria-label="重播發音">🔊${ls ? '' : `<b>${rdOf(q.h)}</b>`}</button>` : `<b class="${q.t === 'rk' ? 'ro' : ''}"${q.t === 'rk' ? '' : ' lang="ja"'}>${q.t === 'rk' ? rdOf(q.h) : ch(q.h, q.q)}</b>`;
  return `${Q.lv ? headH(`第 ${L.n} 關　${Q.i + 1} / ${Q.L.length}`, 3) : A().top(`${Q.re ? '重練錯題' : '自由練習'}　${Q.i + 1} / ${Q.L.length}`, 'data-kn="quit"')}
  <div class="knQ">${face}<span class="note">${q.t === 'kr' ? '這個字怎麼唸？' : ls || q.hear ? '是哪一個字？' : q.t === 'rk' ? '是哪一個字？' : q.q === 'h' ? '找出一樣音的片假名' : '找出一樣音的平假名'}</span></div>
  <div class="knO">${q.O.map((h, i) => `<button type="button" data-knp="${i}" class="${q.t === 'kr' ? 'ro' : ''}${on ? h === q.h ? ' right' : i === p ? ' wrong' : ' dim' : ''}"${on ? ' disabled' : ''}${q.t === 'kr' ? '' : ' lang="ja"'}>${txt(q, h)}</button>`).join('')}</div>
  <div class="knF" aria-live="polite">${on ? `<p>${good ? '✅ 答對了！' : '❎ 正確答案'}　<b lang="ja">${q.t === 'hk' ? q.h + '・' + kata(q.h) : ch(q.h, q.q)}</b> ${rdOf(q.h)}<button type="button" data-kn="say" aria-label="聽發音">🔊</button></p><button type="button" class="pri knGo" data-kn="next">${Q.i + 1 >= Q.L.length ? '完成' : '下一題'}</button>` : ''}</div>`;
}
function endH() {
  const B = Q.bad.filter((q, i) => Q.bad.findIndex(x => x.h === q.h) === i), nx = L && L.n < LV.length, re = B.length ? `<button type="button"${Q.lv ? '' : ' class="pri"'} data-kn="again">重練錯題（${B.length}）</button>` : '';
  return `<div class="knEnd"><div class="big${Q.lv ? ' s3' : ''}">${Q.lv ? st3(Q.st) : B.length ? '💪' : '🎉'}</div><h2>${Q.lv ? `第 ${L.n} 關過關！` : B.length ? `答對 ${Q.ok} / ${Q.L.length} 題` : '全部答對！'}</h2>${Q.lv && Q.st < 3 ? `<p class="note">再過關 ${Math.max(1, Q.st + 1 - (+db().n[L.sc + L.n] || 1))} 次，至少 ${'★'.repeat(Q.st + 1)}</p>` : ''}
  ${Q.lv ? `<button type="button" class="pri" data-kn="${nx ? 'lv:' + (L.n + 1) : 'quit'}">${nx ? '下一關' : '回關卡'}</button>${re}` : `${re}<button type="button"${B.length ? '' : ' class="pri"'} data-kn="${Q.re && L ? 'quit' : 'go'}">${Q.re && L ? '回關卡' : `再來 ${N} 題`}</button>`}
  ${Q.re && L || Q.lv && !nx ? '' : `<button type="button" class="knLk" data-kn="quit">${Q.lv ? '回關卡' : '回選單'}</button>`}</div>
  ${B.length ? `<h3 class="knH">答錯的字</h3>${B.map(q => `<div class="knB"><button type="button" data-kns="${q.h}" aria-label="聽 ${q.h} 的發音">🔊</button><b lang="ja">${q.t === 'hk' ? q.h + '・' + kata(q.h) : ch(q.h, q.q)}</b><span>${rdOf(q.h)}</span><small>你選了 ${txt(q, q.my)}</small></div>`).join('')}` : ''}`;
}

/* ---------- 操作 ---------- */
const quit = () => { Q = L = null; fresh(); };
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-kn],[data-kns],[data-knw],[data-knp]'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.kns) { say(d.kns); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); return; }
  if (d.knw) { A().speak(d.knw); return; }
  if (d.knp) { pick(+d.knp); return; }
  const [k, v] = d.kn.split(':');
  if (k === 'lv') level(+v); else if (k === 'sc') { set('sc', v); loc().p.more = 0; keepP(); A().render(); scrollTo(0, 0); }
  else if (k === 'rd') { set('rd', get('rd') === 'z' ? 'r' : 'z'); A().render(); }
  else if (k === 'step') step(); else if (k === 'again2') { fresh(); A().render(); say(cur()); }
  else if (k === 'go') start(); else if (k === 'again') start(Q.bad); else if (k === 'next') next(); else if (k === 'hear' || k === 'say') say(Q ? curQ().h : cur());
  else if (k === 'quit') { quit(); A().render(); scrollTo(0, 0); } else { sub = k; A().render(); scrollTo(0, 0); }
});
document.addEventListener('change', ev => { const s = ev.target.closest && ev.target.closest('[data-knsel]'); if (s) { set(s.dataset.knsel, s.value); A().render(); } });
document.addEventListener('toggle', ev => { if (ev.target.classList && ev.target.classList.contains('knD')) { loc().p.more = ev.target.open ? 1 : 0; keepP(); } }, true);
document.addEventListener('keydown', ev => { if (!Q || !document.querySelector('.kn') || Q.i >= Q.L.length) return; if (/^[1-4]$/.test(ev.key)) pick(+ev.key - 1); else if (ev.key === 'Enter' && Q.pick >= 0) { ev.preventDefault(); next(); } });
fresh();
window.HX_KANA = { view, busy: () => !!(Q || L || sub !== 'map'), leave: () => { quit(); sub = 'map'; }, data: { SEI, DAK, YOO, RANGE, ROMA, ZY, LV, BASE, kata }, make, traced, stars };
})();
