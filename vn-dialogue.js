/* 詞窮必敗・劇情對話（視覺小說式）。樣式在 vn-dialogue.css
   用法：HX_VN.play(劇情 或 [劇情, 劇情…], 選項)
     劇情＝{ ch:'第一章', title:'招牌上沒有字', bg:'c1', lines:[ [誰, 台詞, 動作, 位置, 演出], … ], tone:'dusk'（黃昏）, fog:1（一開始就有霧） }
       誰：角色代號 h0～h12；後面加「!」＝黑化、加「?」＝剪影（名牌顯示 ？？？）；fog＝詞窮之霧；空字串＝旁白
       動作：idle 待機、attack 攻擊、hurt 舉盾、win 舉手歡呼、lose 坐倒；旁白可以寫 shake（畫面震動）
             後面加「/表情」指定臉，例如 idle/scared；沒寫就是 normal，黑化是 corrupted。表情清單在 hero-expr.js
       位置：l／r，可以不寫（已經在場就留在原位，否則站到空的或沒在說話的那一邊）
       演出：可以寫好幾個，用空白隔開。fog 暗霧湧上來、clear 霧散、red 紅光閃一下＋紅眼發亮、white 白光、lights 王城燈火熄滅、dim 畫面變暗、
             night／dusk 寫在 tone；hit 白光斬擊、outl／outr 左／右的人退場、petal 玫瑰花瓣飄落、eyes 紅眼慢慢亮起、l=表情／r=表情 換左／右那個人的臉（沒說話的人也能有反應）
     選項＝{ art(誰, 動作, 表情)→SVG, name(誰)→名字, bg(代號)→SVG, zoom:字型倍數, sfx(誰), done(看完的劇情, 是否跳過),
             以下選填：ui:{ top, bottom } 自己的控制列（會取代「跳過劇情」）、card:毫秒 段落標題卡、cue(種類) 音效時機、scene(第幾段)、auto(開或關) }
     語言（選填）：劇情加上 en:[…] 或 ja:[…]（和 lines 一句對一句），選項給 langs:['zh','en','mix']、lang:'zh'，對話框左下角就會出現切換膠囊；換語言時呼叫 onLang(語言)。name(誰, 語言)
       mix＝雙語：上面中文、下面外語小一號。記住選擇用 HX_VN.pref('en') 讀、HX_VN.pref('en', 語言) 存（這台裝置，所有頁面共用）
     名牌：劇情寫 anon:'h0'，這個人的名牌會顯示「？？？」，臉照常看得到（取名字之前用；和剪影 ? 不同）
     語氣：劇情加上 mood:[…]（和 lines 一句對一句），滴滴聲和打字速度會跟著變：bright 清脆、soft 輕柔、fast 急促、low 低沉、shaky 顫抖、mute 無聲。沒寫就看表情決定
     注音：日文台詞在漢字後面寫《讀音》，例如 靴《くつ》ひも，會變成字上方的小假名。HX_VN.plain(台詞) 拿掉注音、HX_VN.ruby(元素, 台詞, 換名字的函式) 自己畫
     道具：劇情寫 prop:'名稱'，選項給 prop(名稱)→SVG，會站在兩個人中間；演出 open＝道具打開、dizzy＝說話的人頭上轉星星（到這一段結束）
     玩家名字：台詞寫 {HERO}，選項給 hero:()=>暱稱、heroDef:'梅拉'。沒取名（空白或 Player1234）用 heroDef，太長自動截短。改名後呼叫 HX_VN.refresh() 立刻更新
     配樂：劇情寫 bgm:'ominous'（懸疑）／daily（日常）／tension（緊張）／warm（溫馨）／hope（希望），中途換曲寫 {"0":"ominous","8":"tension"}（從第幾句開始）；播放在 story-bgm.js。選項 keepBgm:true＝這段演完先不停
     聲音：有載入 vn-blips.js 就會播角色滴滴聲；muted:()=>true 靜音。voice({id, n, who, lang})→音檔網址或 ''：有 MP3 就播 MP3、不播滴滴聲，播不出來會自動改回滴滴聲
   HX_VN.auto(true)＝自動播放（每句停 1.8～3 秒）；HX_VN.to(n)＝跳到第 n 段。HX_VN.on＝正在播放；HX_VN.close()＝直接關掉，不算看完。
   操作：點畫面＝先補完這一句，再點換下一句；右上角「跳過劇情」；鍵盤 Enter／空白鍵下一句、Esc 跳過。 */
(function () {
'use strict';
const MS = 32, PAUSE = { '，': 110, '、': 90, '。': 170, '！': 170, '？': 170, '…': 90, '—': 60 };
/* 名牌的發光顏色 */
const COL = { h0: '#ff9f43', h1: '#6fb1ff', h2: '#6fdc8c', h3: '#c79bff', h4: '#a7b4c8', h5: '#ff9ec7', h6: '#8fe3ff', h7: '#7fe0d0', h8: '#ffd34d', h9: '#7cc8ff', h10: '#d8c08a', h11: '#ff8a5c', h12: '#ff7d9d', s0: '#8fc0ff', s1: '#8fc0ff', fog: '#b8c4d8' };
const DARK = '#ff5470', $c = (t, c) => { const x = document.createElement(t); x.className = c; return x; };
let S = null;

function play(list, o) {
  close(); list = (Array.isArray(list) ? list : [list]).filter(x => x && x.lines && x.lines.length); if (!list.length) { o.done([], false); return; }
  const r = $c('div', 'vn'); r.setAttribute('role', 'dialog'); r.setAttribute('aria-modal', 'true'); r.setAttribute('aria-label', '劇情對話'); r.tabIndex = -1; r.style.setProperty('--z', o.zoom || 1);
  r.innerHTML = '<div class="vnBg"></div><div class="vnTone"></div><div class="vnFog"><i></i><i></i><i></i></div><div class="vnTop"><div class="vnCh"><b></b><span></span></div><button type="button" class="vnSkip">跳過劇情 <i aria-hidden="true">▶▶</i></button></div><div class="vnSt"><div class="vnProp" aria-hidden="true"></div><div class="vnC l"></div><div class="vnC r"></div></div><div class="vnBox"><b class="vnN"></b><p class="vnT" aria-hidden="true"><span></span><i></i></p><p class="vnM" aria-hidden="true"></p><p class="vnA" aria-live="polite"></p><button type="button" class="vnLg" hidden></button><u class="vnV" aria-hidden="true"></u></div><div class="vnPetal"></div><div class="vnFx"></div><div class="vnCard" aria-hidden="true"><b></b><span></span></div>';
  S = { r, o, list, si: -1, i: 0, L: null, R: null, who: {}, tm: 0, am: 0, auto: false, full: true, back: document.activeElement, q: s => r.querySelector(s) };
  if (o.ui) { r.classList.add('ui'); const t = r.querySelector('.vnTop'); t.querySelector('.vnSkip').remove(); if (o.ui.top) t.prepend(o.ui.top); if (o.ui.bottom) r.querySelector('.vnBox').after(o.ui.bottom); for (const x of [o.ui.top, o.ui.bottom]) if (x) x.classList.add('vnUi'); }
  const lg = r.querySelector('.vnLg'); S.lang = o.lang || 'zh'; if ((o.langs || []).length > 1) { lg.hidden = false; r.classList.add('hasLg'); lg.classList.add('vnUi'); lg.onclick = () => lang(o.langs[(o.langs.indexOf(S.lang) + 1) % o.langs.length]); }
  /* 掛在 <html> 底下：頁面重畫、放大字型都不會影響到它 */
  document.documentElement.appendChild(r); document.documentElement.classList.add('vnOn');
  r.addEventListener('click', e => { e.stopPropagation(); if (e.composedPath().some(x => x.classList && x.classList.contains('vnUi'))) return;   // 按鈕換圖示後 e.target 已經不在畫面上，所以看路徑
     if (e.target.closest('.vnSkip')) end(true); else next(); });
  document.addEventListener('keydown', key, true); pill(); scene(); r.focus({ preventScroll: true });
}
function key(e) {
  if (!S || e.target.closest && e.target.closest('dialog,input')) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(true); return; }
  if (e.key === 'Tab') { if (S.o.ui) return; e.preventDefault(); S.q('.vnSkip').focus(); return; }
  if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.stopPropagation(); const a = document.activeElement; if (a && a.tagName === 'BUTTON' && S.r.contains(a) && e.key !== 'ArrowRight') return; e.preventDefault(); if (!e.repeat) next(); }
}
function scene() {
  const c = S.list[++S.si], r = S.r; S.i = -1; S.L = S.R = S.last = null; clearTimeout(S.tm); clearTimeout(S.am); hush(); S.cardOn = 0;
  for (const x of ['foggy', 'dim', 'lights', 'eyes', 'shake', 'done', 'dusk', 'night', 'open']) r.classList.remove(x); S.dz = ''; if (c.tone) r.classList.add(c.tone); if (c.fog) r.classList.add('foggy'); S.q('.vnFx').className = 'vnFx'; S.q('.vnPetal').className = 'vnPetal'; S.q('.vnC.l').innerHTML = S.q('.vnC.r').innerHTML = '';
  S.q('.vnBg').innerHTML = S.o.bg(c.bg); S.q('.vnProp').innerHTML = c.prop && S.o.prop ? S.o.prop(c.prop) : ''; S.q('.vnCh b').textContent = c.ch || ''; S.q('.vnCh span').textContent = c.title || '';
  song(0); if (window.HX_SBGM) HX_SBGM.ready(c.bgm); cue('scene'); if (S.o.scene) S.o.scene(S.si); again(r, 'cut'); if (!S.o.card) return line();
  /* 段落標題卡：先黑畫面顯示標題，再淡入；點一下可以直接開始 */
  S.q('.vnCard b').textContent = c.ch || ''; S.q('.vnCard span').textContent = c.title || ''; const ms = c.card || S.o.card; r.style.setProperty('--card', ms + 'ms'); again(r, 'card');
  S.q('.vnN').hidden = true; const [a, b] = S.q('.vnT').children; a.textContent = b.textContent = S.q('.vnM').textContent = ''; S.cardOn = 1; S.tm = wait(ms * .8, () => { S.cardOn = 0; line(); });
}
/* 計時器：換段、關閉、跳到別段之後，舊的一律不算數；手機切到背景時先等著 */
function wait(ms, f) { const me = S, n = S.si; return setTimeout(function go() { if (S !== me || S.si !== n) return; if (document.hidden) { me.am = setTimeout(go, 400); return; } f(); }, ms); }
const song = i => { if (window.HX_SBGM) HX_SBGM.play(HX_SBGM.of(S.list[S.si].bgm, i)); };
const again = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const cue = k => { if (S.o.cue) try { S.o.cue(k); } catch (e) {} };
const TOG = { fog: 'foggy', dim: 'dim', lights: 'lights', eyes: 'eyes', open: 'open' };
function fx(list) {
  const r = S.r, F = S.q('.vnFx'); r.classList.remove('dim');
  for (const k of list) {
    const m = k.match(/^([lr])=(\w+)$/); if (m) { react(m[1], m[2]); continue; }
    if (TOG[k]) { r.classList.add(TOG[k]); }
    if (k === 'clear') r.classList.remove('foggy');
    if (k === 'red' || k === 'white' || k === 'hit') { F.className = 'vnFx'; again(F, k); }
    if (k === 'petal') again(S.q('.vnPetal'), 'go');
    if (k === 'outl' || k === 'outr') { const x = k.slice(-1); S.q('.vnC.' + x).classList.add('out'); S[x.toUpperCase()] = null; }
    if (k === 'dizzy') { S.dz = S.who0; S.q('.vnC.' + S.last).classList.add('dz'); }
    cue(k);
  }
}
/* 換掉場上某個人的表情，身體動作不變 */
const pic = (w, p, x) => { try { return S.o.art(w, p, x); } catch (e) { return ''; } };
function react(s, x) { const w = S.who[s], el = S.q(`.vnC.${s} .fig`); if (!w || !S[s.toUpperCase()] || !el) return; el.innerHTML = pic(w[0], w[1], x); el.style.animation = 'none'; el.parentNode.className = el.parentNode.className.replace(/ x-\w+/, '') + ' x-' + x; void el.offsetWidth; el.style.animation = ''; }
/* ---------- 語言、玩家名字、語音 ---------- */
const LG = { zh: '中', en: 'EN', ja: 'JP', mix: '雙語' }, DK = { zh: '墮落・', en: 'Fallen ', ja: '闇落ち・' };
/* 名字最多約 8 個中文字寬（英數字算半格、大寫寬一點），超過就截短加 …，不會撐爆對話框 */
function heroName(v, def) {
  const n = String(v || '').replace(/\s+/g, ' ').trim(); if (!n || /^Player\d{4}$/.test(n)) return def || '梅拉';
  let w = 0, s = ''; for (const c of (window.Intl && Intl.Segmenter ? Array.from(new Intl.Segmenter().segment(n), x => x.segment) : n)) { w += /^[MW@%]$/.test(c) ? 1.05 : /^[A-Z&]$/.test(c) ? .75 : /^[\u0020-\u024f]$/.test(c) ? .55 : 1; if (w > 8) return s.trim() + '…'; s += c; } return s;
}
const fill = (t, l = S.lang === 'mix' ? 'zh' : S.lang) => String(t).replace(/\{HERO\}/g, () => heroName(S.o.hero ? S.o.hero() : '', typeof S.o.heroDef === 'function' ? S.o.heroDef(l) : S.o.heroDef));
/* 漢字注音。每個字包一層，逐字顯示時只切換透明度，字和注音的位置都不會動；回傳每個字的元素 */
const RB = /([\u4e00-\u9fff々]+)《([^》]+)》/, plain = s => String(s).replace(new RegExp(RB, 'g'), '$1');
function ruby(el, raw, f) {
  el.textContent = ''; const U = [], put = (box, s) => { for (const c of s) { const x = document.createElement('span'); x.textContent = c; box.append(x); U.push([x]); } };
  String(raw).split(new RegExp(RB, 'g')).forEach((s, i, A) => { if (i % 3 === 0) put(el, f(s)); else if (i % 3 === 1) { const r = document.createElement('ruby'), t = document.createElement('rt'), n = U.length; put(r, s); t.textContent = A[i + 1]; r.append(t); el.append(r); U[n].push(t); } });
  return U;
}
const foreign = L => (L || []).find(x => x !== 'zh' && x !== 'mix') || 'en';
/* 台詞語言的記憶：zh 中文、x 外語、mix 雙語（舊版存過 en，當成外語） */
function pref(f, v) { try { if (v) localStorage.setItem('vnLang', v === 'zh' || v === 'mix' ? v : 'x'); const x = localStorage.getItem('vnLang') || 'zh'; return x === 'zh' || x === 'mix' ? x : f; } catch (e) { return v || 'zh'; } }
/* 把目前這句依語言寫上名牌和台詞；沒有翻譯的句子退回中文 */
function text() {
  const c = S.list[S.si], [w, t] = c.lines[S.i], k = base(w), mix = S.lang === 'mix', f = mix ? foreign(S.o.langs) : S.lang, F = f !== 'zh' && c[f] && c[f][S.i], T = !mix && F, l = T ? f : 'zh', n = S.q('.vnN');
  const nm = !w ? '' : /\?$/.test(w) || c.anon === k ? '？？？' : (/!$/.test(w) ? DK[l] : '') + fill(S.o.name(k, l)), raw = T || t, s = fill(plain(raw)); S.rb = RB.test(raw) ? raw : ''; S.q('.vnT').classList.toggle('rb', !!S.rb);
  n.textContent = nm; S.q('.vnA').textContent = (nm ? nm + '：' : '') + s; S.q('.vnT').lang = S.q('.vnA').lang = { zh: 'zh-Hant', en: 'en', ja: 'ja' }[l]; S.q('.vnBox').classList.toggle('la', l !== 'zh'); S.r.classList.toggle('mix', mix);
  const m = S.q('.vnM'); m.lang = f; const mt = mix && F ? fill(plain(F), f) : '', mr = mt && RB.test(F); m.classList.toggle('rb', !!mr); if (mr) ruby(m, F, x => fill(x, f)); else m.textContent = mt; S.more = [...mt].length; S.str = s; return s;
}
function pill() { const b = S.q('.vnLg'), L = S.o.langs || []; if (L.length < 2) return; b.innerHTML = L.map(x => `<i class="${x === S.lang ? 'on' : ''}">${LG[x] || x}</i>`).join(''); b.setAttribute('aria-label', '切換台詞語言，目前是' + ({ zh: '中文', en: '英文', ja: '日文', mix: '雙語' })[S.lang]); }
function lang(x) { if (!S || S.lang === x) return; S.lang = x; pill(); if (S.o.onLang) S.o.onLang(x); refresh(true); }
/* 重寫目前這一句（換語言、改名字）：重新念出來，已經顯示完的直接整句換掉 */
function refresh(sound) { if (!S || S.i < 0 || S.cardOn) return; const was = S.full, s = text(); if (sound) say(); type(s); if (was) S.fill(); }
function hush() { if (S && S.mp3) { S.mp3.onended = S.mp3.onerror = null; S.mp3.pause(); S.mp3 = null; } }
function say() {
  hush(); if (!S.o.voice || S.o.muted && S.o.muted()) return; const c = S.list[S.si], w = c.lines[S.i][0]; let u = ''; try { u = S.o.voice({ id: c.id, n: S.i + 1, who: w, lang: S.lang === 'mix' ? 'zh' : S.lang }); } catch (e) {} if (!u) return;
  const me = S, a = S.mp3 = new Audio(u), off = () => { if (S !== me || S.mp3 !== a) return; S.mp3 = null; if (S.full) hold([...S.str].length); }; a.onended = a.onerror = off; const p = a.play(); if (p && p.catch) p.catch(off);
}
const base = w => w.replace(/[!?]$/, '');
function line() {
  const c = S.list[S.si], L = c.lines[++S.i]; if (!L) { if (S.si + 1 < S.list.length) scene(); else end(false); return; }
  song(S.i);
  clearTimeout(S.am); const [w, t, act, at, ef] = L, [p, ex] = (act || '').split('/'), dark = /!$/.test(w), sil = /\?$/.test(w), k = base(w);
  let side = ''; S.who0 = k;
  if (w) {
    side = at || (S.L === k ? 'l' : S.R === k ? 'r' : !S.L ? 'l' : !S.R ? 'r' : S.last === 'l' ? 'r' : 'l');
    const o = side === 'l' ? 'R' : 'L'; if (S[o] === k) { S[o] = null; S.q('.vnC.' + o.toLowerCase()).innerHTML = ''; }
    const el = S.q('.vnC.' + side), fresh = S[side.toUpperCase()] !== k; S[side.toUpperCase()] = k; S.last = side;
    const x = ex || (dark ? 'corrupted' : 'normal'), po = p && p !== 'shake' ? p : 'idle', a = pic(w, po, x); S.who[side] = [w, po];
    el.innerHTML = `<i class="vnDz" aria-hidden="true"><b>★</b><b>★</b><b>★</b></i><div class="${dark ? 'fig dk dk-hard' : 'fig'}">${a}</div>`; el.className = `vnC ${side}${sil ? ' sil' : ''}${dark ? ' dark' : ''}${fresh ? ' in' : ''}${p && p !== 'idle' ? ' p-' + p : ''}${S.dz === k ? ' dz' : ''} x-${x}`;
    if (p === 'attack' && !sil && S.o.sfx) try { S.o.sfx(k); } catch (e) {}
  }
  for (const x of ['l', 'r']) S.q('.vnC.' + x).classList.toggle('say', x === side);
  S.r.classList.remove('shake'); if (p === 'shake' || dark && p === 'attack') { void S.r.offsetWidth; S.r.classList.add('shake'); }
  if (p === 'shake') cue('shake'); else if (p && p !== 'idle') cue(p); fx(ef ? ef.split(' ') : []);
  const n = S.q('.vnN'); n.hidden = !w; n.className = 'vnN ' + side; n.style.setProperty('--c', dark ? DARK : sil ? '#cfd3e6' : COL[k] || '#ffd34d');
  S.q('.vnBox').classList.toggle('nar', !w); S.dark = dark; S.mood = !w ? '' : (c.mood && c.mood[S.i]) || MOOD[ex || (dark ? 'corrupted' : 'normal')] || ''; const s = text(); say(); type(s);
}
/* 沒寫語氣時，看表情決定 */
const MOOD = { happy: 'bright', smug: 'bright', angry: 'fast', brave: 'fast', surprised: 'fast', scared: 'shaky', cry: 'shaky', shy: 'soft', confused: 'soft', sad: 'low', tired: 'low', serious: 'low', hollow: 'low', corrupted: 'low' }, RATE = { fast: .72, low: 1.25, mute: 1.9 };
/* 逐字顯示：還沒出現的字先用透明的占好位置，換行不會跳動 */
function type(t) {
  const [a, b] = S.q('.vnT').children, C = [...t]; let i = 0; S.full = false; S.r.classList.remove('done'); clearTimeout(S.tm);
  const U = S.rb ? ruby(a, S.rb, x => fill(x)) : null; if (U) b.textContent = '';
  const put = n => { if (U) { U.forEach((e, j) => e.forEach(x => x.classList.toggle('h', j >= n))); return; } a.textContent = C.slice(0, n).join(''); b.textContent = C.slice(n).join(''); };
  const me = S, step = () => { if (S !== me) return; put(++i); if (!S.mp3 && window.HX_BLIP) HX_BLIP.char(S.who0, C[i - 1], i - 1, S.dark, S.mood); else if (!S.mp3 && i % 3 === 1) cue('key'); if (i >= C.length) { S.fill(); return; } S.tm = setTimeout(step, (S.q('.vnBox').classList.contains('la') && /[\u0020-\u024f]/.test(C[i - 1]) ? 22 : MS) * (RATE[S.mood] || 1) + (PAUSE[C[i - 1]] || 0)); };
  S.fill = () => { clearTimeout(S.tm); put(C.length); S.full = true; S.r.classList.add('done'); hold(C.length); }; put(0); S.tm = setTimeout(step, 60);
}
/* 自動播放：字越多停越久，1.8～3 秒；雙語再多留一點時間看外語 */
function hold(n) { clearTimeout(S.am); if (S.auto && !S.mp3) S.am = wait(Math.max(1800, Math.min(3000, 1300 + n * 75)) + (S.more || 0) * 22, line); }
function auto(on) { if (!S) return; S.auto = !!on; S.r.classList.toggle('auto', S.auto); clearTimeout(S.am); if (S.auto && S.full && !S.cardOn) hold([...S.str].length); if (S.o.auto) S.o.auto(S.auto); }
function to(n) { if (!S || !S.list[n]) return; S.si = n - 1; scene(); }
function next() { if (!S) return; if (S.cardOn) { clearTimeout(S.tm); S.cardOn = 0; S.r.classList.remove('card'); line(); return; } cue('tap'); if (!S.full) S.fill(); else line(); }
function end(skip) { const s = S; if (!s) return; close(); s.o.done(s.list, !!skip); }
function close() {
  if (!S) return; hush(); const s = S; S = null; clearTimeout(s.tm); clearTimeout(s.am); document.removeEventListener('keydown', key, true); s.r.remove(); document.documentElement.classList.remove('vnOn'); if (window.HX_SBGM && !s.o.keepBgm && !(window.HX_OB && HX_OB.on)) HX_SBGM.stop();
  if (s.back && s.back.isConnected && s.back.focus) try { s.back.focus({ preventScroll: true }); } catch (e) {}
}
window.HX_VN = { play, close, lang, pref, refresh: () => refresh(false), heroName, plain, ruby, get cur() { return S && S.lang; }, auto, to, get at() { return S ? [S.si, S.i] : null; }, get isAuto() { return !!(S && S.auto); }, get on() { return !!S; } };
})();
