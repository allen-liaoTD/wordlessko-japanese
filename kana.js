/* 平假名／片假名練習（「測驗關卡」的「あ 假名」分頁）：假名圖表、發音規則、練習題
   - 紀錄只存在這台裝置：localStorage「jaKana1」（測試模式另外一份），不進遊戲存檔、不給經驗和鑽石
       { c:{あ:3} 每個假名答對幾次（平、片分開算）, p:{上次的選擇}, b:{「範圍|題型|字體」:最高答對題數} }
   - 發音用 index.html 的 speak()（跟單字的 ▶ 發音同一套日文語音） */
(function () {
'use strict';
const A = () => window.HX_KAPI, e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NEED = 3, N = 10;                                 // 答對 3 次＝熟練；每回合 10 題

/* ---------- 資料：[平假名, 羅馬拼音]；null＝空格 ---------- */
const row = (k, r) => { const K = k.split(' '), R = r.split(' '); return K.map((x, i) => x === '_' ? null : [x, R[i]]); };
const SEI = [row('あ い う え お', 'a i u e o'), row('か き く け こ', 'ka ki ku ke ko'), row('さ し す せ そ', 'sa shi su se so'), row('た ち つ て と', 'ta chi tsu te to'), row('な に ぬ ね の', 'na ni nu ne no'),
  row('は ひ ふ へ ほ', 'ha hi fu he ho'), row('ま み む め も', 'ma mi mu me mo'), row('や _ ゆ _ よ', 'ya _ yu _ yo'), row('ら り る れ ろ', 'ra ri ru re ro'), row('わ _ _ _ を', 'wa _ _ _ wo'), row('ん _ _ _ _', 'n _ _ _ _')];
const DAK = [row('が ぎ ぐ げ ご', 'ga gi gu ge go'), row('ざ じ ず ぜ ぞ', 'za ji zu ze zo'), row('だ ぢ づ で ど', 'da ji zu de do'), row('ば び ぶ べ ぼ', 'ba bi bu be bo'), row('ぱ ぴ ぷ ぺ ぽ', 'pa pi pu pe po')];
const YOO = [row('きゃ きゅ きょ', 'kya kyu kyo'), row('しゃ しゅ しょ', 'sha shu sho'), row('ちゃ ちゅ ちょ', 'cha chu cho'), row('にゃ にゅ にょ', 'nya nyu nyo'), row('ひゃ ひゅ ひょ', 'hya hyu hyo'), row('みゃ みゅ みょ', 'mya myu myo'), row('りゃ りゅ りょ', 'rya ryu ryo'),
  row('ぎゃ ぎゅ ぎょ', 'gya gyu gyo'), row('じゃ じゅ じょ', 'ja ju jo'), row('びゃ びゅ びょ', 'bya byu byo'), row('ぴゃ ぴゅ ぴょ', 'pya pyu pyo')];
const CAT = { sei: ['清音', SEI], dak: ['濁音・半濁音', DAK], yoo: ['拗音', YOO] };
const flat = L => L.flat().filter(Boolean), kata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96));
const ROMA = new Map([...flat(SEI), ...flat(DAK), ...flat(YOO)]), ALL = [...ROMA.keys()];
const RANGE = { a: ['清音 あ～な行', flat(SEI.slice(0, 5))], b: ['清音 は～わ行', flat(SEI.slice(5))], s: ['全部清音', flat(SEI)], d: ['濁音・半濁音', flat(DAK)], y: ['拗音', flat(YOO)], x: ['綜合', [...flat(SEI), ...flat(DAK), ...flat(YOO)]] };
const TYPE = { kr: ['看假名選拼音', 'あ → a'], rk: ['看拼音選假名', 'a → あ'], hk: ['平片互認', 'あ ↔ ア'], ls: ['聽音辨字', '🔊 → あ'] };
const FONT = { h: '平假名', k: '片假名', m: '混合' };
const snd = h => ROMA.get(h) === 'wo' ? 'o' : ROMA.get(h);   // を 跟 お 同音：選項不能同時出現
/* 單獨的「は」「へ」有些語音會唸成助詞 wa、e，一律用片假名送去唸 */
const say = h => A().speak(kata(h));

/* ---------- 紀錄（只在這台裝置） ---------- */
let D = null;
const K = () => 'jaKana1' + A().suffix;
function db() { if (D) return D; try { D = JSON.parse(localStorage.getItem(K()) || '{}'); } catch (x) {} if (!D || typeof D !== 'object' || Array.isArray(D)) D = {}; for (const k of ['c', 'p', 'b']) if (!D[k] || typeof D[k] !== 'object') D[k] = {}; return D; }
const keep = () => { try { localStorage.setItem(K(), JSON.stringify(db())); } catch (x) {} };
const DEF = { sub: 'chart', show: 'h', cat: 'sei', range: 'a', type: 'kr', font: 'h' }, OKV = { sub: ['chart', 'rule', 'quiz'], show: ['h', 'k', 'b'], cat: Object.keys(CAT), range: Object.keys(RANGE), type: Object.keys(TYPE), font: Object.keys(FONT) };
const get = k => OKV[k].includes(db().p[k]) ? db().p[k] : DEF[k];
const cnt = ch => +db().c[ch] || 0, done = ch => cnt(ch) >= NEED;

/* ---------- 畫面 ---------- */
let Q = null;                                            // 進行中的回合 {L,i,pick,ok,bad,re}
const seg = (k, L, cls) => `<div class="knS ${cls || ''}" role="group">${L.map(([v, t]) => `<button type="button" data-kn="${k}:${v}" class="${get(k) === v ? 'on' : ''}" aria-pressed="${get(k) === v}">${t}</button>`).join('')}</div>`;
function view() {
  if (Q) return Q.i >= Q.L.length ? endH() : quizH();
  const s = get('sub'); return `<div class="kn">${seg('sub', [['chart', '假名圖表'], ['rule', '發音規則'], ['quiz', '練習題']], 'top')}${s === 'chart' ? chartH() : s === 'rule' ? ruleH() : menuH()}</div>`;
}
const dots = n => n >= NEED ? '<i class="ok">★</i>' : `<i>${'●'.repeat(n)}</i>`;
function chartH() {
  const sh = get('show'), c = get('cat'), G = CAT[c][1], num = f => ALL.filter(x => done(f(x))).length;
  const cell = x => { if (!x) return '<span></span>'; const h = x[0], k = kata(h), L = sh === 'b' ? [h, k] : [sh === 'h' ? h : k], n = Math.min(...L.map(cnt));
    return `<button type="button" class="knC${n >= NEED ? ' ok' : ''}" data-kns="${h}" aria-label="${L.join('、')}，${x[1]}${n >= NEED ? '，已熟練' : ''}"><b>${L.map(t => `<span>${t}</span>`).join('')}</b><small>${x[1]}</small>${dots(Math.min(n, NEED))}</button>`; };
  return `${seg('show', [['h', '平假名'], ['k', '片假名'], ['b', '對照']])}${seg('cat', Object.entries(CAT).map(([k, v]) => [k, v[0]]))}
  <div class="knG${c === 'yoo' ? ' y' : ''}${sh === 'b' ? ' two' : ''}" lang="ja">${G.flat().map(cell).join('')}</div>
  <p class="note">點一下聽發音。在練習題答對 ${NEED} 次，就會亮起 ★。<br>已熟練：平假名 ${num(x => x)} / ${ALL.length}・片假名 ${num(kata)} / ${ALL.length}</p>`;
}
/* 規則：[標題, 說明, [[顯示, 中文或拼音, 送去唸的字(可省略)]…]]。助詞句用漢字送去唸，語音才會讀對 */
const RULE = [
  ['母音和清音', '日文只有 5 個母音：a、i、u、e、o。其他清音大多是「子音＋母音」，例如 k＋a＝か。每個假名都唸一樣長。し 唸 shi、ち 唸 chi、つ 唸 tsu、ふ 唸 fu。', [['あい', '愛'], ['いえ', '家'], ['ねこ', '貓']]],
  ['濁音 ゛・半濁音 ゜', '右上加兩點，聲音變重：か→が、さ→ざ、た→だ、は→ば。加小圓圈只有は行：は→ぱ。<br><b>じ 和 ぢ 同音，ず 和 づ 同音</b>，平常幾乎都寫 じ、ず。', [['かぎ', '鑰匙'], ['はなぢ', '鼻血（少數用 ぢ）'], ['つづく', '繼續（少數用 づ）']]],
  ['拗音（小的 ゃ ゅ ょ）', 'い段的假名加上小的 ゃ、ゅ、ょ，兩個字合起來只唸一拍：き＋ゃ＝きゃ（kya）。寫成大的 や、ゆ、よ，就要分開唸。', [['おちゃ', '茶'], ['びょういん', '醫院（ょ 小）'], ['びよういん', '美容院（よ 大）']]],
  ['促音（小的 っ ッ）', '不發出聲音，停一拍再唸後面的字。拼音要重複後面的子音：きって＝kitte。', [['きて', '來（請過來）'], ['きって', '郵票'], ['ベッド', '床']]],
  ['長音', '母音拉長一拍，長短不同，意思也不同。<br>平假名：後面加母音。え段常寫 い（せんせい 唸 sensē），お段常寫 う（おとうさん 唸 otōsan）。<br>片假名：一律用「ー」。', [['おばさん', '阿姨'], ['おばあさん', '奶奶'], ['コーヒー', '咖啡']]],
  ['撥音（ん ン）', '單獨佔一拍，聲音會跟著後面的字變。後面是 ま、ば、ぱ 行，唸像 m；後面是 か、が 行，唸像 ng；後面是 た、だ、な 行，唸 n。', [['さんぽ', '散步（像 m）'], ['ぎんこう', '銀行（像 ng）'], ['みんな', '大家（n）']]],
  ['助詞的特別讀音', '這三個字當助詞時，寫法不變，唸法會變：<b>は 唸 wa、へ 唸 e、を 唸 o</b>。', [['わたしは がくせいです', '我是學生（は＝wa）', '私は学生です'], ['がっこうへ いきます', '去學校（へ＝e）', '学校へ行きます'], ['みずを のみます', '喝水（を＝o）', '水を飲みます']]]
];
const ruleH = () => RULE.map(([t, d, X], i) => `<section class="knR"><h3><span>${i + 1}</span>${t}</h3><p>${d}</p><div>${X.map(([w, z, s]) => `<button type="button" data-knw="${e(s || w)}"><b lang="ja">🔊 ${w}</b><small>${z}</small></button>`).join('')}</div></section>`).join('');
const best = () => [get('range'), get('type'), get('type') === 'hk' ? 'm' : get('font')].join('|');
function menuH() {
  const b = db().b[best()];
  return `<h3 class="knH">1. 範圍</h3>${seg('range', Object.entries(RANGE).map(([k, v]) => [k, `${v[0]}<small>${v[1].length} 個</small>`]), 'grid')}
  <h3 class="knH">2. 題型</h3>${seg('type', Object.entries(TYPE).map(([k, v]) => [k, `${v[0]}<small>${v[1]}</small>`]), 'grid')}
  ${get('type') === 'hk' ? '' : `<h3 class="knH">3. 字體</h3>${seg('font', Object.entries(FONT))}`}
  <button type="button" class="pri knGo" data-kn="go">開始練習（${N} 題）</button>
  <p class="note">${b != null ? `這個組合最高紀錄：答對 ${b} / ${N} 題。` : '這個組合還沒練過。'}練習紀錄只存在這台裝置，不會影響經驗、鑽石和其他關卡。</p>`;
}

/* ---------- 練習題 ---------- */
const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* 一題：h＝平假名（代表這個音）、t＝題型、q＝題目字體、a＝選項字體（h／k） */
function make(h, t, f, P) {
  const q = f === 'm' || t === 'hk' ? (Math.random() < .5 ? 'h' : 'k') : f, a = t === 'hk' ? (q === 'h' ? 'k' : 'h') : q, used = new Set([snd(h)]), O = [h];
  /* 干擾選項：先出同類（拗音配拗音）、再偏好同子音或同母音的，不會一眼就看出來 */
  const r = ROMA.get(h), near = x => { const y = ROMA.get(x); return (x.length !== h.length ? 3 : 0) - (y[0] === r[0] ? .5 : 0) - (y.slice(-1) === r.slice(-1) ? .4 : 0) + Math.random(); };
  for (const x of P.map(x => [near(x), x]).sort((a, b) => a[0] - b[0]).map(x => x[1])) { if (O.length >= 4) break; if (used.has(snd(x))) continue; used.add(snd(x)); O.push(x); }
  return { h, t, q, a, P, O: mix(O) };
}
const ch = (h, f) => f === 'k' ? kata(h) : h, txt = (q, h) => q.t === 'kr' ? ROMA.get(h) : ch(h, q.a);
function start(re) {
  if (re) Q = { L: mix(re).map(q => make(q.h, q.t, q.t === 'hk' ? 'm' : q.q, q.P)), re: 1 };
  else { const P = RANGE[get('range')][1].map(x => x[0]), f = get('font'), w = h => Math.min(...(get('type') === 'hk' || f === 'm' ? [h, kata(h)] : [ch(h, f)]).map(cnt));
    /* 還不熟的假名優先一點 */
    Q = { L: P.map(h => [Math.random() + Math.min(w(h), NEED) * .15, h]).sort((a, b) => a[0] - b[0]).slice(0, N).map(x => make(x[1], get('type'), f, P)), key: best() }; }
  Object.assign(Q, { i: 0, pick: -1, ok: 0, bad: [] }); A().render(); scrollTo(0, 0); hear();
}
const cur = () => Q && Q.L[Q.i], hear = () => { const q = cur(); if (q && q.t === 'ls') say(q.h); };
function pick(i) {
  const q = cur(); if (!q || Q.pick >= 0 || !q.O[i]) return; Q.pick = i; const good = q.O[i] === q.h;
  if (good) { Q.ok++; for (const c of q.t === 'hk' ? [q.h, kata(q.h)] : [ch(q.h, q.q)]) db().c[c] = cnt(c) + 1; keep(); } else Q.bad.push({ ...q, my: q.O[i] });
  A().render(); say(q.h);
}
function next() {
  if (!Q || Q.pick < 0) return; Q.i++; Q.pick = -1;
  if (Q.i >= Q.L.length && Q.key) { const b = db().b; b[Q.key] = Math.max(b[Q.key] || 0, Q.ok); keep(); }
  A().render(); if (Q.i >= Q.L.length) scrollTo(0, 0); hear();
}
function quizH() {
  const q = cur(), p = Q.pick, on = p >= 0, good = on && q.O[p] === q.h, r = ROMA.get(q.h);
  const face = q.t === 'ls' ? `<button type="button" class="pri knL" data-kn="hear" aria-label="重播發音">🔊<small>再聽一次</small></button>` : `<b class="${q.t === 'rk' ? 'ro' : ''}"${q.t === 'rk' ? '' : ' lang="ja"'}>${q.t === 'rk' ? r : ch(q.h, q.q)}</b>`;
  return `<div class="kn">${A().top(`${Q.re ? '重練錯題' : '假名練習'}　第 ${Q.i + 1} / ${Q.L.length} 題・答對 ${Q.ok}`, 'data-kn="quit"')}
  <div class="knQ"><span class="note">${q.t === 'kr' ? '這個假名怎麼唸？' : q.t === 'rk' ? '選出這個讀音的假名' : q.t === 'ls' ? '聽到的是哪一個？' : q.q === 'h' ? '選出同音的片假名' : '選出同音的平假名'}</span>${face}</div>
  <div class="knO">${q.O.map((h, i) => `<button type="button" data-knp="${i}" class="${q.t === 'kr' ? 'ro' : ''}${on ? h === q.h ? ' right' : i === p ? ' wrong' : ' dim' : ''}"${on ? ' disabled' : ''}${q.t === 'kr' ? '' : ' lang="ja"'}>${txt(q, h)}</button>`).join('')}</div>
  <div class="knF" aria-live="polite">${on ? `<p><span>${good ? '✅ 答對了！' : '❎ 答錯了'}</span><b lang="ja">${q.h}・${kata(q.h)}</b> ＝ ${r}</p><div class="row"><button type="button" data-kn="say">🔊 發音</button><button type="button" class="pri" data-kn="next">${Q.i + 1 >= Q.L.length ? '看成績' : '下一題'}</button></div>` : ''}</div></div>`;
}
function endH() {
  const n = Q.L.length, B = Q.bad;
  return `<div class="kn"><div class="empty"><div class="big">${B.length ? (Q.ok / n >= .7 ? '👍 很不錯！' : '💪 再練一次！') : '🎉 全部答對！'}</div><p class="knN"><b>${Q.ok}</b> / ${n} 題</p></div>
  <div class="row knE">${B.length ? `<button type="button" class="pri" data-kn="again">重練錯題（${B.length}）</button>` : ''}<button type="button"${B.length ? '' : ' class="pri"'} data-kn="go">再來 ${N} 題</button><button type="button" data-kn="menu">回選單</button></div>
  ${B.length ? `<h3 class="knH">答錯的假名</h3>${B.map(q => `<div class="knB"><button type="button" data-kns="${q.h}" aria-label="聽 ${q.h} 的發音">🔊</button><b lang="ja">${q.h}・${kata(q.h)}</b><span>${ROMA.get(q.h)}</span><small>你選了 ${txt(q, q.my)}</small></div>`).join('')}` : ''}</div>`;
}

/* ---------- 操作 ---------- */
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-kn],[data-kns],[data-knw],[data-knp]'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.kns) { say(d.kns); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); return; }
  if (d.knw) { A().speak(d.knw); return; }
  if (d.knp) { pick(+d.knp); return; }
  const [k, v] = d.kn.split(':');
  if (v) { db().p[k] = v; keep(); A().render(); }
  else if (k === 'go') start(); else if (k === 'again') start(Q.bad); else if (k === 'next') next(); else if (k === 'hear' || k === 'say') say(cur().h);
  else if (k === 'quit' || k === 'menu') { Q = null; A().render(); }
});
document.addEventListener('keydown', ev => { if (!Q || !document.querySelector('.kn') || Q.i >= Q.L.length) return; if (/^[1-4]$/.test(ev.key)) pick(+ev.key - 1); else if (ev.key === 'Enter' && Q.pick >= 0) { ev.preventDefault(); next(); } });
window.HX_KANA = { view, busy: () => !!Q, leave: () => { Q = null; }, data: { SEI, DAK, YOO, RANGE, ROMA, RULE, kata }, make };
})();
