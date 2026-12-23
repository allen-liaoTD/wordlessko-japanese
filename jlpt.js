/* Wordless KO 日文版・JLPT 完整模擬卷（獨立檔，index.html 用 HX_JLPT(api) 接上）
   - 題庫：data/jlpt/index.json（目錄）＋ data/jlpt/n1/set_01.json…（做到哪一回才下載哪一回）
   - 兩種玩法：整回練習（可中途離開再繼續、可只做一個科目）、依題型練習（勾選題型）
   - 聽力：瀏覽器 speechSynthesis（ja-JP），M／F／N 用不同聲音或音高；作答前不顯示逐字稿
   - 紀錄：作答 st.exA、錯題 st.exW、最高分 st.exBest（跟著存檔同步）；做到一半的位置存在這台裝置 localStorage「jlptResume」 */
window.HX_JLPT = function (A) {
'use strict';
const SEC = { moji_goi: '文字・語彙', bunpo: '文法', dokkai: '讀解', choukai: '聽解' };
const LET = 'ABCD', NUM = ['いち', 'に', 'さん', 'よん'], WHO = { M: '男', F: '女', N: '旁白' };
const HIDEQ = { listen_gist: 1, listen_integrated: 1, listen_utterance: 1 };   // 題目用念的，作答前不顯示
const HINT = {
  kanji_read: '選出劃底線的字的讀音', kanji_write: '選出劃底線的假名的漢字寫法', word_form: '選出可以組成正確詞語的部分',
  context: '選出最適合填入空格的詞', paraphrase: '選出和劃底線部分意思最接近的', usage: '選出這個詞用得正確的句子',
  grammar_form: '選出最適合填入空格的說法', sentence_order: '把四個選項排成正確的句子，選出 ★ 位置的那一個',
  text_grammar: '選出最適合文章空格的說法', listen_task: '先看問題，再聽對話', listen_point: '先看問題，再聽對話',
  listen_gist: '聽完內容後才會念問題和選項', listen_utterance: '聽情境，選出最適合說的話', listen_quick: '聽一句話，選出最自然的回應',
  listen_integrated: '聽完較長的內容後才會念問題'
};
const esc = A.esc, st = () => A.st(), $ = id => document.getElementById(id);
let IDX = null, err = '', S = null, busy = '', SETD = {}, ITEM = {}, PAS = {}, count = 10;
const RK = 'jlptResume';
const resume = () => { try { return JSON.parse(localStorage.getItem(RK) || '{}') || {}; } catch (e) { return {}; } };
const setResume = (k, v) => { const r = resume(); if (v) r[k] = v; else delete r[k]; try { localStorage.setItem(RK, JSON.stringify(r)); } catch (e) {} };

/* ---------- 載入 ---------- */
async function get(f) { const r = await fetch(A.rel(f)); if (!r.ok) throw new Error(r.status); return r.json(); }
async function init() { try { IDX = await get('data/jlpt/index.json'); err = ''; } catch (e) { err = '完整模擬卷載入失敗，請確認網路後重新整理。'; } if (['exam', 'wrong'].includes(A.view()) && !S) A.render(); }
const sets = lv => (IDX && IDX.levels[lv]) || [];
const ref = id => { for (const l in IDX.levels) for (const s of IDX.levels[l]) if (s.id === id) return s; return null; };
async function load(id) {
  if (SETD[id]) return SETD[id]; const r = ref(id); if (!r) throw new Error('no set');
  const d = await get(r.file); for (const p of d.passages) PAS[p.id] = p; for (const i of d.items) ITEM[i.id] = i; return SETD[id] = d;
}
async function need(ids, msg) {
  const miss = ids.filter(i => !SETD[i]); if (!miss.length) return true;
  busy = msg || '題目下載中…'; A.render();
  try { await Promise.all(miss.map(load)); busy = ''; return true; } catch (e) { busy = ''; A.render(); A.toast('題目下載失敗，請確認網路再試一次'); return false; }
}
const setOf = id => (/^n\d-s\d\d(?=-)/.exec(id) || [''])[0];

/* ---------- 開始 ---------- */
function begin(o) { stop(); A.pickClear(); S = Object.assign({ i: 0, pick: null, right: 0, xp: 0, done: false, open: true, sec: {} }, o); A.show(S.mode === 'wrong' ? 'wrong' : 'exam'); }
async function startSet(id, sec, cont) {
  if (busy || !(await need([id]))) return; const key = id + (sec ? ':' + sec : ''), L = SETD[id].items.filter(i => !sec || i.section === sec), r = cont && resume()[key];
  if (!cont) setResume(key, null);
  begin({ mode: 'set', id, part: sec || '', key, L, i: r ? Math.min(r.i, L.length - 1) : 0, right: r ? r.right : 0, xp: r ? r.xp : 0, sec: r ? r.sec : {} });
}
const F = () => { const f = A.exF(); return { lv: f.ex, sub: String(f.jt || '').split(',').filter(x => IDX && IDX.subtypes[x]) }; };
const levelSubs = lv => { const c = {}; for (const s of sets(lv)) for (const k in s.sub) c[k] = (c[k] || 0) + s.sub[k]; return Object.keys(IDX.subtypes).filter(k => c[k]).map(k => ({ k, n: c[k] })); };
async function startType() {
  const f = F(), all = levelSubs(f.lv).map(x => x.k), subs = f.sub.filter(x => all.includes(x)); if (!subs.length) { A.toast('先勾選至少一種題型'); return; }
  if (busy || !(await need(sets(f.lv).map(s => s.id)))) return;
  /* 同一篇文章、同一段對話的題目綁在一起；先出沒做過的，各題型輪流出 */
  const by = {}; for (const s of sets(f.lv)) { let last = null; for (const it of SETD[s.id].items) { if (!subs.includes(it.subtype)) continue;
    const g = it.passage || (it.subtype === 'listen_integrated' ? it.set + JSON.stringify(it.dialogue) : it.id); if (last && last.g === g) last.L.push(it); else { last = { g, L: [it] }; (by[it.subtype] = by[it.subtype] || []).push(last); } } }
  const seen = u => u.L.every(i => st().exA[i.id] != null), Q = A.shuffle(Object.values(by)).map(U => { U = A.shuffle(U); return [...U.filter(u => !seen(u)), ...U.filter(seen)]; });
  const out = []; let go = true; while (out.length < count && go) { go = false; for (const q of Q) { if (out.length >= count) break; const u = q.shift(); if (u) { out.push(u); go = true; let n = 0; for (const x of out) n += x.L.length; if (n >= count) { go = false; break; } } } }
  const ord = Object.keys(IDX.subtypes); out.sort((a, b) => ord.indexOf(a.L[0].subtype) - ord.indexOf(b.L[0].subtype));
  begin({ mode: 'type', L: out.flatMap(u => u.L) });
}
const isWrong = id => ITEM[id] || A.oldItem(id);
const wrongIds = () => Object.keys(st().exW || {});
async function loadWrong() { if (!IDX) return false; const ids = [...new Set(wrongIds().map(setOf))].filter(x => x && ref(x)); return need(ids, '錯題下載中…'); }
async function startWrong() {
  if (busy) return; await loadWrong(); const ids = wrongIds().filter(isWrong); if (!ids.length) { A.toast('目前沒有試題錯題'); return; }
  const L = A.shuffle(ids).slice(0, 10).map(isWrong); L.sort((a, b) => a.passage && a.passage === b.passage ? a.no - b.no : 0); begin({ mode: 'wrong', L });
}

/* ---------- 作答 ---------- */
function answer(i) {
  if (!S || S.done || S.pick != null) return; const it = S.L[S.i], ok = i === it.answer, d = A.day(), s = st(), w = (s.exW || {})[it.id]; stop(); S.pick = i;
  s.exA = Object.assign({}, s.exA, { [it.id]: ok ? 1 : 0 });
  const c = S.sec[it.subtype] = S.sec[it.subtype] || [0, 0]; c[1]++; if (ok) { c[0]++; S.right++; d.exok = (d.exok || 0) + 1; }
  if (ok && w) { const W = Object.assign({}, s.exW); if (w.ok + 1 >= 2) { delete W[it.id]; s.exFixed = (s.exFixed || 0) + 1; A.fixed(it.id); A.toast('試題錯題克服！'); } else W[it.id] = Object.assign({}, w, { ok: w.ok + 1, u: Date.now() }); s.exW = W; }
  if (!ok) { const o = w || { n: 0, ok: 0, t: A.today() }; s.exW = Object.assign({}, s.exW, { [it.id]: Object.assign({}, o, { n: o.n + 1, ok: 0, u: Date.now() }) }); }
  const g = ok ? 3 : 1; S.xp += g; d.exxp = (d.exxp || 0) + g; A.gain(g);
  if (S.mode === 'set' && S.i < S.L.length - 1) setResume(S.key, { i: S.i + 1, right: S.right, xp: S.xp, sec: S.sec });
  A.save(); A.render();
}
function next() {
  if (!S || S.pick == null) return; stop(); A.pickClear();
  if (S.i < S.L.length - 1) { const p = S.L[S.i].passage; S.i++; S.pick = null; if (S.L[S.i].passage !== p) S.open = true; A.render(); window.scrollTo(0, 0); return; }
  S.done = true; const d = A.day(), s = st(); d.exr = (d.exr || 0) + 1;
  if (S.mode === 'set') { setResume(S.key, null); const sc = score(); s.exBest = Object.assign({}, s.exBest, { [S.key]: Math.max((s.exBest || {})[S.key] || 0, sc) }); if (!S.part) { S.xp += 20; d.exxp = (d.exxp || 0) + 20; A.gain(20); } }
  A.save(); A.render(); window.scrollTo(0, 0);
}
const score = () => S.L.length ? Math.round(S.right / S.L.length * 100) : 0;
function leave() { stop(); A.pickClear(); S = null; }

/* ---------- 聽力播放器 ---------- */
let run = 0, U = [], wd = 0, playing = false, speed = 1, failMsg = '', line = '';
try { speed = localStorage.getItem('jlptSpeed') === '0.8' ? 0.8 : 1; } catch (e) {}
const BASE = { N5: .85, N4: .9, N3: .95, N2: 1, N1: 1 };
function voices() { const L = A.voices(), f = L.find(v => A.FEM.test(v.name)), m = L.find(v => !A.FEM.test(v.name) && A.MALE.test(v.name)) || (f ? L.find(v => v !== f && !A.FEM.test(v.name)) : null); return { f: f || L[0] || null, m: m || null, any: L[0] || null }; }
/* 男聲：裝置有男聲就用男聲，沒有就把同一個聲音壓低；女聲略高；旁白用原本音高、稍慢 */
function tone(who, V) { if (who[1] === '2') { const t = tone(who[0], V); return Object.assign({}, t, { p: who[0] === 'M' ? t.p * .78 : t.p * 1.22, r: t.r * 1.05 }); } if (who === 'M') return V.m ? { v: V.m, p: .95, r: 1 } : { v: V.any, p: .6, r: .97 }; if (who === 'F') return { v: V.f, p: V.m ? 1.05 : 1.25, r: 1.02 }; return { v: V.f || V.any, p: V.m && V.f ? .92 : .95, r: .93 }; }
function script(it, part) {
  const D = it.dialogue.map(x => [x.speaker + (x.voice || ''), x.text]), o = it.options.map((t, i) => [NUM[i] + '。' + t]), last = D[D.length - 1][0][0], sp = it.spoken_options, q = it.q;
  const opt = who => o.map(x => ['!' + who, x[0]]);
  if (it.subtype === 'listen_quick') return [...(part ? [] : D), ...opt(last === 'M' ? 'F' : 'M')];
  if (it.subtype === 'listen_utterance') return [...(part ? [] : D), ['N', q], ...opt('F')];
  if (it.subtype === 'listen_task' || it.subtype === 'listen_point') return part ? [['N', q]] : [...(D[0][0] === 'N' ? [D[0], ['!N', q], ...D.slice(1)] : [['N', q], ...D]), ['!N', q]];
  return [...(part ? [] : D), ['!N', q], ...(sp ? opt('N') : [])];
}
function stop() { run++; playing = false; line = ''; clearTimeout(wd); U = []; try { speechSynthesis.cancel(); } catch (e) {} ui(); }
function play(seq) {
  A.stopSay(); stop(); failMsg = ''; const me = run, s = window.speechSynthesis, it = S && S.L[S.i], base = it && BASE[it.level] || 1;
  if (!s || typeof SpeechSynthesisUtterance !== 'function') { fail('這個瀏覽器不支援語音播放'); return; }
  const V = voices(), Q = []; seq.forEach(([w, t], n) => { const parts = t.match(/[^。！？\n]+[。！？」]*/g) || [t]; parts.forEach((x, k) => Q.push({ w: w.replace('!', ''), t: x.trim(), n, gap: k ? 120 : w[0] === '!' ? 900 : 380 })); });
  playing = true; let i = 0, started = false;
  const step = () => {
    if (me !== run) return; if (i >= Q.length) { playing = false; line = '播放完畢'; ui(); return; }
    const q = Q[i++]; if (!q.t) { step(); return; } line = `播放中 ${q.n + 1} / ${seq.length}`; ui();
    const u = new SpeechSynthesisUtterance(q.t), T = tone(q.w, V); u.lang = 'ja-JP'; if (T.v) { try { u.voice = T.v; u.lang = T.v.lang; } catch (e) {} } u.pitch = T.p; u.rate = Math.max(.5, T.r * base * speed);
    let end = false; const fin = () => { if (end || me !== run) return; end = true; clearTimeout(wd); const nx = Q[i]; wd = setTimeout(step, nx ? nx.gap : 0); };
    u.onstart = () => { started = true; }; u.onend = fin;
    u.onerror = e => { if (me !== run || end) return; const c = e && e.error; if (c === 'interrupted' || c === 'canceled') { end = true; stop(); return; } end = true; fail(V.any ? '這台裝置的日文語音沒有出聲' : '這台裝置沒有日文語音'); };
    U.push(u); clearTimeout(wd);   /* 留住物件，避免有些瀏覽器回收後不觸發 onend */
    const wait = () => { wd = setTimeout(() => { if (me !== run || end) return; if (!started && !s.speaking) { end = true; fail(V.any ? '這台裝置的日文語音沒有出聲' : '這台裝置沒有日文語音'); return; } if (s.speaking) { wait(); return; } fin(); }, 4000 + q.t.length * 60); }; wait();
    try { s.resume(); s.speak(u); } catch (e) { fail('無法播放'); }
  };
  ui(); wd = setTimeout(step, 80);
}
function fail(m) { stop(); failMsg = m; ui(); }
function ui() {
  const b = $('jpPlay'); if (!b) return; b.textContent = playing ? '■ 停止' : '▶ 播放'; b.setAttribute('aria-pressed', playing); const l = $('jpLine'); if (l) l.textContent = playing || line ? line : '';
  const f = $('jpFail'); if (f) { f.hidden = !failMsg; const t = $('jpFailT'); if (t) t.textContent = failMsg; }
}
function playerH(it) {
  const sp = v => `<button type="button" data-jsp="${v}" class="${speed === v ? 'on' : ''}" aria-pressed="${speed === v}">${v.toFixed(1)}x</button>`;
  return `<div class="jplay"><div class="row" style="gap:8px;align-items:center"><button type="button" class="pri" id="jpPlay" style="flex:1 1 120px;min-height:52px">${playing ? '■ 停止' : '▶ 播放'}</button><button type="button" id="jpRe" style="min-height:52px">↻ 重播</button><div class="seg" role="group" aria-label="語速">${sp(.8)}${sp(1)}</div></div>
   <div class="row" style="gap:8px;align-items:center;margin-top:8px"><button type="button" id="jpQ" class="mini-say">${it.subtype === 'listen_task' || it.subtype === 'listen_point' ? '只聽問題' : it.spoken_options ? '只聽' + (it.subtype === 'listen_quick' ? '選項' : '問題和選項') : '只聽問題'}</button><span class="note" id="jpLine" aria-live="polite">${esc(line)}</span></div>
   <div id="jpFail"${failMsg ? '' : ' hidden'}><p class="note" style="margin:8px 0 4px;color:var(--bad)"><b id="jpFailT">${esc(failMsg)}</b>。可以檢查聲音設定，或這題改看文字作答。</p><div class="row" style="gap:6px"><button type="button" id="sndGo">🔊 聲音檢查</button><button type="button" id="jpTxt">改看文字作答</button></div></div></div>`;
}
function transH(it, done) {
  const rows = it.dialogue.map((x, i) => `<div class="jl ${x.speaker}"><span class="who">${WHO[x.speaker]}${x.voice || ''}</span><div><div class="en">${esc(x.text)} <button type="button" class="mini-say" data-jl="${i}" aria-label="播放這一句">▶</button></div>${done ? `<div class="exz">${esc(x.zh || '')}</div>` : ''}</div></div>`).join('');
  return `<div class="jtr"><b>逐字稿</b>${rows}</div>`;
}

/* ---------- 畫面 ---------- */
const stem = t => esc(t).replace(/\[([^\]]+)\]/g, '<u class="exu">$1</u>').replace(/（[　\s]+）/g, '<span class="blk">（　　）</span>').replace(/＿★＿/g, '<span class="blk cur">★</span>').replace(/＿＿＿/g, '<span class="blk">　</span>').replace(/\n/g, '<br>');
const para = t => t.split('\n').map(l => `<p>${esc(l) || '&nbsp;'}</p>`).join('');
const tags = it => `<span class="pill">${esc(it.level)} ${it.old ? '小考' : ''}第 ${it.set} 回</span><span class="pill">${esc(it.old ? it.tag : IDX.subtypes[it.subtype].zh)}</span><span class="note">第 ${it.no} 題</span>`;
function pasH(it) {
  const p = PAS[it.passage] || A.oldPas(it.passage); if (!p) return ''; const cur = it.subtype === 'text_grammar' ? it.q : '';
  const body = para(p.text).replace(/【(\d+)】/g, m => `<span class="blk${m === cur ? ' cur' : ''}">${m.slice(1, -1)}</span>`);
  return `<details class="pas jpas"${S.open ? ' open' : ''}><summary>文章（點這裡收起／展開）</summary><div class="en ptxt">${body}</div></details>${S.pick != null && p.zh ? `<details class="pas"><summary>文章翻譯</summary><div class="ptxt">${para(p.zh)}</div></details>` : ''}`;
}
function qH() {
  const it = S.L[S.i], p = S.pick, done = p != null, lis = it.section === 'choukai', hide = lis && !done && !S.txt, words = done ? A.words({ q: lis ? it.dialogue.map(x => x.text).join('') : it.q, o: it.options }) : [];
  const head = S.mode === 'set' ? `${it.level} 模擬卷 第 ${it.set} 回${S.part ? '・' + SEC[S.part] : ''}` : S.mode === 'wrong' ? `試題錯題・還剩 <b>${wrongIds().length}</b> 題` : `${it.level} 題型練習`;
  const spoken = hide && it.spoken_options, showQ = it.q && !(hide && HIDEQ[it.subtype]);
  const optT = (o, i) => spoken ? `<span class="note">聽選項 ${i + 1}</span>` : `${esc(o)}${done && it.options_zh ? `<br><small class="note">${esc(it.options_zh[i])}</small>` : ''}`;
  return `<div class="jq"><div class="row" style="justify-content:space-between;align-items:center"><span class="note">${head}・${S.i + 1} / ${S.L.length}・答對 ${S.right}</span><button type="button" id="jpX">${S.mode === 'set' ? '離開' : '結束'}</button></div>
  <div class="goal"><i style="width:${Math.round((S.i + (done ? 1 : 0)) / S.L.length * 100)}%"></i></div>
  ${it.passage ? pasH(it) : ''}
  <div class="exq"><div class="row" style="gap:6px;align-items:center">${tags(it)}${(st().exW || {})[it.id] ? '<span class="pill s0">錯題</span>' : ''}</div>
  ${it.subtype === 'text_grammar' ? `<p class="note" style="margin:8px 0 0">選出最適合文章空格 <b>${esc(it.q)}</b> 的說法</p>` : `${showQ ? `<div class="stem en">${stem(it.q)}</div>` : ''}${HINT[it.subtype] ? `<p class="note" style="margin:4px 0 0">${HINT[it.subtype]}</p>` : ''}`}
  ${lis ? playerH(it) : ''}</div>
  ${lis && S.txt && !done ? transH(it, false) : ''}
  <div class="opts">${it.options.map((o, i) => `<button type="button" data-jo="${i}" class="en ${done ? (i === it.answer ? 'right' : i === p ? 'wrong' : '') : ''}"${done ? ' disabled' : ''}><b>${lis ? i + 1 : LET[i]}</b><span>${optT(o, i)}</span></button>`).join('')}</div>
  ${done ? `<p class="nt" style="margin-top:10px">${p === it.answer ? '✓ 答對 +3 XP' : `✗ 答錯，正確答案是 ${lis ? it.answer + 1 : LET[it.answer]}，已收進「試題錯題」`}</p>
   <div class="row" style="margin-top:6px"><button type="button" class="pri" id="jpN" style="flex:1 1 220px;min-height:52px">${S.i < S.L.length - 1 ? '下一題' : '看結果'}</button></div>
   ${lis ? transH(it, true) : ''}
   <div class="expl">${it.options_zh ? '' : `<p><b>翻譯</b>　${esc(it.zh)}</p>`}<p><b>詳解</b>　${esc(it.explanation)}</p></div>${A.wordsH(words)}` : ''}</div>`;
}
function endH() {
  const n = S.L.length, rows = Object.keys(S.sec), nm = k => IDX && IDX.subtypes[k] ? IDX.subtypes[k].zh : k === 'old' ? '小考' : k;
  return `<div class="empty"><div class="big">${S.mode === 'set' ? `${S.L[0].level} 第 ${S.L[0].set} 回${S.part ? ' ' + SEC[S.part] : ''} 完成` : '練習完成'}</div><p>${S.right} / ${n} 題答對・<b>${score()}</b> 分，+${S.xp} XP。</p>
  <div class="list" style="text-align:start">${rows.map(k => { const [r, t] = S.sec[k], pc = Math.round(r / t * 100); return `<div class="it"><div class="row" style="justify-content:space-between"><span>${esc(nm(k))}</span><b style="color:${pc < 60 ? 'var(--bad)' : 'inherit'}">${r} / ${t}</b></div><div class="goal" style="margin:4px 0 0"><i style="width:${pc}%"></i></div></div>`; }).join('')}</div>
  <p class="note">答錯的題目都在「錯題本 → 試題錯題」，連續答對 2 次就會移除。分數是答對率，不是日檢的量尺分數。</p>
  <div class="row" style="justify-content:center">${S.mode === 'type' ? '<button type="button" class="pri" data-jt="go">再來一輪</button>' : ''}<button type="button" id="jpX">回上一頁</button>${wrongIds().length ? '<button type="button" data-jw="1">練習試題錯題</button>' : ''}</div></div>`;
}
const wait = () => `<h2>📝 試題專區</h2><div class="empty"><div class="big">⏳</div><p>${esc(busy)}</p></div>`;
/* 試題專區首頁：上半部＝完整模擬卷；opt.quick 是原本的 15 題小考 */
function home(lvBar) {
  if (busy) return wait(); if (!IDX) return `${lvBar}<p class="note">${err || '完整模擬卷載入中…'}</p>`;
  const f = F(), lv = f.lv, s = st(), R = resume(), Lsub = levelSubs(lv), sel = f.sub.filter(x => Lsub.some(y => y.k === x));
  const doneIn = {}; for (const id in s.exA) { const k = setOf(id); if (k) doneIn[k] = (doneIn[k] || 0) + 1; }
  const setH = sets(lv).map(x => { const sc = {}; for (const k in x.sub) { const a = IDX.subtypes[k].section; sc[a] = (sc[a] || 0) + x.sub[k]; }
    const b = (s.exBest || {})[x.id], r = R[x.id];
    return `<div class="it"><div class="row" style="justify-content:space-between;align-items:center"><span><b>第 ${x.set} 回</b> <span class="note">${x.count} 題・做過 ${doneIn[x.id] || 0}${b != null ? `・最高 ${b} 分` : ''}</span></span><span class="row" style="gap:6px;flex-wrap:nowrap">${r ? `<button type="button" class="pri" data-js="${x.id}::1">繼續（第 ${r.i + 1} 題）</button><button type="button" data-js="${x.id}">重來</button>` : `<button type="button" class="pri" data-js="${x.id}">整回開始</button>`}</span></div>
     <div class="chips">${Object.keys(SEC).filter(a => sc[a]).map(a => { const k = x.id + ':' + a, bb = (s.exBest || {})[k], rr = R[k]; return `<button type="button" data-js="${x.id}:${a}${rr ? ':1' : ''}">${SEC[a]}<small>${rr ? `繼續第 ${rr.i + 1} 題` : bb != null ? `最高 ${bb} 分` : sc[a] + ' 題'}</small></button>`; }).join('')}</div></div>`; }).join('');
  const typeH = Object.keys(SEC).map(a => { const L = Lsub.filter(x => IDX.subtypes[x.k].section === a); if (!L.length) return ''; const all = L.every(x => sel.includes(x.k));
    return `<div class="jts"><div class="row" style="justify-content:space-between;align-items:center"><b>${SEC[a]}</b><button type="button" class="mini-say" data-jt="sec:${a}">${all ? '取消全選' : '全選'}</button></div><div class="chips">${L.map(x => { const on = sel.includes(x.k); return `<button type="button" role="checkbox" data-jt="t:${x.k}" class="${on ? 'on' : ''}" aria-checked="${on}">${on ? '✓ ' : ''}${IDX.subtypes[x.k].zh}<small>${x.n} 題</small></button>`; }).join('')}</div></div>`; }).join('');
  const pool = Lsub.filter(x => sel.includes(x.k)).reduce((a, x) => a + x.n, 0), W = wrongIds().length;
  return `${lvBar}<h3>${lv} 整回練習（正式題數・含聽解）</h3><p class="note">可以整回做，也可以只做一個科目。中途離開會記住做到第幾題（存在這台裝置）。</p><div class="list">${setH || '<div class="empty">這一級還沒有試卷。</div>'}</div>
  <h3>${lv} 依題型練習</h3><p class="note">勾選想練的題型，可以複選。會先出沒做過的題目。</p>${typeH}
  <div class="row" style="align-items:center;gap:8px;margin-top:10px"><span class="note">題數</span><div class="seg" role="group" aria-label="題數">${[5, 10, 20, 30].map(n => `<button type="button" data-jt="n:${n}" class="${count === n ? 'on' : ''}" aria-pressed="${count === n}">${n}</button>`).join('')}</div></div>
  <div class="row" style="margin-top:10px"><button type="button" class="pri" data-jt="go" style="flex:1 1 220px;min-height:56px;font-size:18px"${pool ? '' : ' disabled'}>${pool ? `開始練習（題庫 ${pool} 題）` : '先勾選題型'}</button>${W ? `<button type="button" class="shu" data-jw="1" style="flex:1 1 160px">試題錯題（${W}）</button>` : ''}</div>`;
}
let tried = '';
function wrongH() {
  if (S && S.mode === 'wrong') return S.done ? endH() : qH(); if (busy) return `<p class="note">⏳ ${esc(busy)}</p>`;
  const ids = wrongIds(), miss = [...new Set(ids.filter(i => !isWrong(i)).map(setOf))].filter(x => x && IDX && ref(x)).join();
  if (miss && tried !== miss) { tried = miss; setTimeout(() => loadWrong().then(ok => { if (ok && !S) A.render(); }), 0); }
  const W = st().exW || {}, L = ids.filter(isWrong).sort((a, b) => (W[b].n || 0) - (W[a].n || 0));
  return `<p>試題專區裡答錯的題目。同一題<b>連續答對 2 次</b>才會自動消失，不能手動移除，也不佔單字錯題本的格子。</p>
  <div class="stat"><div><b>${ids.length}</b>待克服</div><div><b>${st().exFixed || 0}</b>已克服</div></div>
  <div class="row"><button type="button" class="shu" data-jw="1"${ids.length ? '' : ' disabled'} style="flex:1 1 200px;min-height:52px">試題錯題練習（最多 10 題）</button><button type="button" data-v="exam" style="flex:1 1 160px">去試題專區</button></div>
  <div class="list">${L.slice(0, 60).map(id => { const it = isWrong(id), w = W[id]; return `<div class="it"><div class="row" style="gap:6px;align-items:center">${tags(it)}<span class="pill s0">錯 ${w.n} 次</span>${w.ok ? `<span class="pill s2">連對 ${w.ok}</span>` : ''}</div><div class="en" style="margin-top:4px">${it.section === 'choukai' ? '🎧 聽解題' : it.subtype === 'text_grammar' ? '文章空格 ' + esc(it.q) : esc(it.q.replace(/[\[\]]/g, '').replace(/\n/g, ' ').slice(0, 140))}</div></div>`; }).join('') || (miss ? '' : '<div class="empty">目前沒有試題錯題。</div>')}</div>${L.length > 60 ? `<p class="note">還有 ${L.length - 60} 題沒列出來。</p>` : ''}`;
}

/* ---------- 事件 ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.js) { const [id, sec, c] = d.js.split(':'); startSet(id, sec, !!c); return; }
  if (d.jw) { startWrong(); return; }
  if (d.jt) {
    const [k, v] = d.jt.split(':'); if (k === 'go') { startType(); return; } if (k === 'n') { count = +v; A.render(); return; }
    const f = F(); let L = f.sub; if (k === 't') L = L.includes(v) ? L.filter(x => x !== v) : [...L, v];
    if (k === 'sec') { const a = levelSubs(f.lv).map(x => x.k).filter(x => IDX.subtypes[x].section === v); L = a.every(x => L.includes(x)) ? L.filter(x => !a.includes(x)) : [...new Set([...L, ...a])]; }
    A.setF({ jt: L.join(',') || '-' }); A.render(); return;
  }
  if (!S) return; const it = S.L[S.i];
  if (d.jo != null) { S.txt = S.txt; answer(+d.jo); return; }
  if (b.id === 'jpN') { next(); return; }
  if (b.id === 'jpX') { leave(); A.render(); window.scrollTo(0, 0); return; }
  if (b.id === 'jpPlay') { if (playing) { stop(); } else play(script(it)); return; }
  if (b.id === 'jpRe') { play(script(it)); return; }
  if (b.id === 'jpQ') { play(script(it, 1)); return; }
  if (b.id === 'jpTxt') { S.txt = 1; A.render(); return; }
  if (d.jsp) { speed = +d.jsp; try { localStorage.setItem('jlptSpeed', String(speed)); } catch (er) {} const was = playing; for (const x of document.querySelectorAll('[data-jsp]')) { const on = +x.dataset.jsp === speed; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); } if (was) play(script(it)); return; }
  if (d.jl != null) { const x = it.dialogue[+d.jl]; play([[x.speaker + (x.voice || ''), x.text]]); }
});
document.addEventListener('toggle', e => { if (S && e.target.classList && e.target.classList.contains('jpas')) S.open = e.target.open; }, true);
document.addEventListener('keydown', e => {
  if (!S || S.done || !['exam', 'wrong'].includes(A.view()) || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return;
  if (S.pick == null) { const n = /^[1-4]$/.test(e.key) ? +e.key - 1 : e.key.length === 1 ? 'ABCD'.indexOf(e.key.toUpperCase()) : -1; if (n >= 0 && n < S.L[S.i].options.length) answer(n); }
  else if (e.key === 'Enter' && !(document.activeElement && document.activeElement.closest('button,summary,a'))) { e.preventDefault(); next(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) stop(); });
return { init, home, wrongH, leave, active: () => !!S, inWrong: () => !!S && S.mode === 'wrong', main: () => S ? (S.done ? endH() : qH()) : '', startWrong, startSet, startType, state: () => S, script };
};
