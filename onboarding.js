/* 新手引導「撞頭忘名字」正式版：5 段劇情，每段演完就玩一小段。日文版主角是亞瑟，劇本和題目在 data/onboarding.json（日文台詞帶《注音》），劇情畫面用 vn-dialogue.js
   HX_OB.start({ ed:'en'｜'ja' 主角和外語, name:目前名字, onName(名字) 玩家取好名字, reward(段)→{dia,tk} 這次真的發了什麼（領過就回 null）,
                 heroes, zoom:字型倍數, muted()→是否靜音, onMute() 切換靜音, speak(單字), done(怎麼結束) skip 跳過／home 回主畫面／dungeon 去打第 1 關 })
   HX_OB.on＝正在進行；HX_OB.close()＝直接關掉（不算看完）。
   預留：之後要教「離開／靜音／點角色」，在 data/onboarding.json 的 bubbles 加一句，再到對應的 aN() 裡呼叫 bubble('代號')。 */
(function () {
'use strict';
const NM = { zh: { h0: '梅拉', h1: '亞瑟', h2: '安娜', h7: '波波' }, en: { h0: 'Mera', h1: 'Arthur', h2: 'Anna', h7: 'Bobo' }, ja: { h0: 'メラ', h1: 'アーサー', h2: 'アンナ', h7: 'ボボ' } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ic = p => `<svg class="ob-i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${p}</svg>`, SPK = ic('<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>'), OFF = ic('<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/>');
let O = null, D = null, R = null, ed = 'en', hero = '', node = 0, tk = 0, last = null, bt = 0, G = null;
const $ = i => R.querySelector('#ob_' + i), on = (id, f) => { $(id).onclick = f; };
const L = () => HX_VN.pref(ed), Z = () => L() === ed ? ed : 'zh', ME = () => D[ed].me, defH = l => NM[l][ME()], LS = () => ['zh', ed, 'mix'];
const fig = (k, x, pose) => HX_EXPR(k, x, { H: O.heroes, pose }), later = (ms, f) => { const t = tk; setTimeout(() => { if (R && t === tk) f(); }, ms); };
const fill = (t, l = Z()) => t.replace(/\{HERO\}/g, () => HX_VN.heroName(hero, defH(l)));

async function start(o) {
  if (O) return; O = o; ed = o.ed || 'en'; hero = /^Player\d{4}$/.test(o.name || '') ? '' : o.name || '';
  try { if (!D) { const r = await fetch('data/onboarding.json'); if (!r.ok) throw new Error(r.status); D = await r.json(); } if (!window.HX_VN || !window.HX_EXPR) throw new Error('劇情模組沒載入'); } catch (e) { console.warn('新手引導', e); O = null; if (o.fail) o.fail(); return; }
  if (O !== o) return;
  R = document.createElement('div'); R.className = 'ob'; R.setAttribute('role', 'dialog'); R.setAttribute('aria-modal', 'true'); R.setAttribute('aria-label', '新手教學'); R.style.setProperty('--z', o.zoom || 1);
  R.innerHTML = `<div class="ob-bg">${window.HX_DGBG ? HX_DGBG.full('c1') : ''}</div><div id="ob_top"></div><div class="ob-b" id="ob_bub" role="status"><span></span><p></p></div><div class="ob-sp" id="ob_sp"></div><section class="ob-p" id="ob_pan"></section>`;
  R.addEventListener('click', e => e.stopPropagation()); R.addEventListener('keydown', e => e.stopPropagation());   // 不觸發遊戲本身的按鈕和快捷鍵
  document.documentElement.appendChild(R); document.documentElement.classList.add('vnOn'); document.body.inert = true; go(1);
}
function close() { if (!O) return; tk++; clearTimeout(bt); O = null; HX_VN.close(); if (window.HX_SBGM) HX_SBGM.stop(); if (R) R.remove(); R = null; document.documentElement.classList.remove('vnOn'); document.body.inert = false; }
function finish(how) { const o = O; if (!o) return; close(); o.done(how); }

/* 上方列（劇情和操作畫面共用）：進度、聲音、跳過 */
function bar() {
  const d = document.createElement('div'); d.className = 'ob-t';
  d.innerHTML = `<span role="img" aria-label="新手教學，第 ${node} 段，共 5 段">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= node ? 'on' : ''}"></i>`).join('')}${node}／5</span><button type="button" class="ob-mu"></button><button type="button" class="ob-sk">跳過教學</button>`;
  const m = d.querySelector('.ob-mu'), p = () => { const q = O.muted(); m.innerHTML = q ? OFF : SPK; m.setAttribute('aria-label', q ? '開啟聲音' : '關閉聲音'); }; p();
  m.onclick = () => { O.onMute(); if (O.muted() && window.speechSynthesis) speechSynthesis.cancel(); p(); }; d.querySelector('.ob-sk').onclick = () => finish('skip'); return d;
}
/* 道具：門（第 1 段的字還看不懂，第 5 段看得懂了，最後打開）、史萊姆 */
function prop(k) {
  if (k === 'slime') return '<div class="slime">' + HX_DG.mobSvg('slime', '#4caf50', '#b9f6ca') + '</div>';
  const ja = ed === 'ja', known = k === 'door', T = (x, y, t, z, c) => `<text x="${x}" y="${y}" font-size="${z}" font-weight="900" text-anchor="middle" fill="${c}" lang="${ed}">${t}</text>`, blot = (x, y) => `<path d="M${x - 15} ${y}q4-9 8 0t8 0 8 0 7-3M${x - 11} ${y + 7}q5-6 10 0t12-2" stroke="#6b4a3a" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 130 210" aria-hidden="true"><path d="M8 210V34q0-22 57-26 57 4 57 26v176z" fill="#8d99a8" stroke="#4d5868" stroke-width="3"/><path class="in0" d="M22 210V44h86v166z" fill="#2b2140"/><path class="in" d="M22 210V44h86v166z" fill="#ffe9a8"/>
  <g class="leaf"><path d="M22 210V44h86v166z" fill="#b97a45" stroke="#6b3f1d" stroke-width="3"/><path d="M51 46v164M80 46v164" stroke="#8a5528" stroke-width="2"/><path d="M22 96h86M22 186h86" stroke="#5b616c" stroke-width="7"/><circle cx="96" cy="132" r="5" fill="#ffd34d" stroke="#8a5b00" stroke-width="2"/><rect x="34" y="48" width="62" height="32" rx="4" fill="#fff6df" stroke="#6b3f1d" stroke-width="2"/>${known ? T(65, 72, ja ? '引く' : 'Pull', 23, '#3b1d00') : blot(65, 61)}</g>
  ${ja ? `<rect x="27" y="17" width="76" height="22" rx="4" fill="#ffd34d" stroke="#8a5b00" stroke-width="2"/>${known ? T(65, 34, '頭上注意', 16, '#3b1d00') : blot(65, 26)}` : ''}</svg>`;
}

/* ---------- 劇情 → 操作 ---------- */
function go(n) {
  tk++; node = n; clearTimeout(bt); $('bub').classList.remove('on'); $('sp').innerHTML = $('pan').innerHTML = ''; $('pan').hidden = true; $('top').replaceChildren(bar());
  const s = D[ed].scenes['ob-' + n];
  HX_VN.play({ ...s, id: 'ob-' + n, ch: `${s.ch} ${n}／5` }, { ui: { top: bar() }, card: 1100, zoom: O.zoom, langs: LS(), lang: L(), onLang: l => HX_VN.pref(ed, l), prop, cue: k => { if (n === 1 && k === 'scene') HX_BLIP.sfx('steps'); if (k === 'shake') HX_BLIP.sfx('bang'); }, muted: () => !O || O.muted(), hero: () => hero, heroDef: l => defH(l), name: (k, l) => k === ME() ? '{HERO}' : NM[l][k], bg: HX_DGBG.full, art: (w, pose, e) => fig(w, e, pose), done: () => { if (R) act(n); } });
}
/* 操作時的小氣泡：打字＋滴滴聲，不擋畫面 */
function bubble(k, still) {
  const [w, x, zh, tr, md] = D[ed].bubbles[k], raw = Z() === 'zh' ? zh : tr, C = [...fill(HX_VN.plain(raw))], mix = L() === 'mix' ? tr : '', b = $('bub'), p = b.querySelector('p'); clearTimeout(bt); last = k;
  b.dataset.k = k; if (!still) { b.querySelector('span').innerHTML = fig(w, x); b.classList.remove('on'); void b.offsetWidth; } b.classList.add('on'); p.lang = { zh: 'zh-Hant', en: 'en', ja: 'ja' }[Z()]; p.innerHTML = `<b></b><span></span><u></u><small class="rb" lang="${ed}"></small>`; if (mix) HX_VN.ruby(p.children[3], mix, x => fill(x, ed)); p.children[0].textContent = w !== ME() ? NM[Z()][w] : k === 'noname' ? '？？？' : HX_VN.heroName(hero, defH(Z())); const [, a, u] = p.children; let i = still ? C.length : 0;
  const U = raw !== HX_VN.plain(raw) ? HX_VN.ruby(a, raw, x => fill(x)) : null; a.className = U ? 'rb' : '';
  const draw = () => { if (U) { U.forEach((e, j) => e.forEach(x => x.classList.toggle('h', j >= i))); return; } a.textContent = C.slice(0, i).join(''); u.textContent = C.slice(i).join(''); }, step = () => { if (!R) return; i++; draw(); if (!O.muted()) HX_BLIP.char(w, C[i - 1], i - 1, false, md); if (i < C.length) bt = setTimeout(step, { fast: 25, low: 42 }[md] || 34); }; draw(); if (!still) step();
}
const sample = () => { const l = D[ed].scenes['ob-5'], T = Z() === 'zh' ? l.lines[4][1] : l[ed][4]; return `${NM[Z()].h2}：${fill(HX_VN.plain(T))}`; };
const pill = () => LS().map(x => `<i class="${x === L() ? 'on' : ''}">${{ zh: '中', en: 'EN', ja: 'JP', mix: '雙語' }[x]}</i>`).join('');
function pan(h, t = '') {
  const P = $('pan'); P.hidden = false; P.innerHTML = h + `<div class="ob-ft"><span>${t}</span><button type="button" class="ob-lg" aria-label="切換台詞語言">${pill()}</button></div>`;
  P.querySelector('.ob-lg').onclick = e => { const l = LS(); HX_VN.pref(ed, l[(l.indexOf(L()) + 1) % 3]); e.currentTarget.innerHTML = pill(); if (last && $('bub').classList.contains('on')) bubble(last, true); if ($('pv')) $('pv').textContent = sample(); };
}
const hpH = (n, v, m) => `<div class="ob-hp${v <= m * .6 && m > 50 ? ' low' : ''}"><span>${n}</span><span>${v}</span><i><b style="width:${v / m * 100}%"></b></i></div>`;
const cast = (a, z) => { $('sp').innerHTML = `<div class="ob-w a">${a}</div>${z ? `<div class="ob-w z">${z}</div>` : ''}`; };
const word = () => { if (!O.muted()) try { O.speak(G.q[0]); } catch (e) {} };   // 只念單字，角色台詞不用語音
const field = (x = 'normal', pose = 'idle') => cast(hpH(esc(HX_VN.heroName(hero, defH('zh'))), G.hp, 100) + fig(ME(), x, pose), hpH('史萊姆', G.foe, 50) + HX_DG.mobSvg('slime', '#4caf50', '#b9f6ca'));
const anim = (s, c) => { const e = $('sp').querySelector(s); if (!e) return; e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
function quiz(q, o) {
  G.q = q; let miss = 0, ok = false; const idle = tk;
  pan(`${o.t || ''}<button type="button" class="ob-wd" id="ob_wd" aria-label="再唸一次 ${q[0]}"><span lang="${ed}">${q[0]}</span>${SPK}</button><div class="ob-op${o.tip ? ' tip' : ''}">${q[2].map(x => `<button type="button" class="ob-k" data-oba="${x}"${o.lock ? ' disabled' : ''}>${x}</button>`).join('')}</div>${o.x || ''}`);
  on('wd', word); if (!o.lock) word(); if (o.glow) $('wd').classList.add('ob-gl');
  $('pan').querySelectorAll('[data-oba]').forEach(b => { b.onclick = () => { if (ok) return; if (b.dataset.oba !== q[1]) { miss++; b.classList.add('no'); b.disabled = true; if (o.miss) o.miss(); return; } ok = true; b.classList.add('ok'); o.ok(miss); }; });
  if (o.slow) later(8000, () => { if (idle === tk && !ok && G.q === q) bubble('slow'); });
}
function shoot(x = 'happy') { G.foe -= 10; field(x, 'attack'); anim('.a', 'atk'); anim('.z', 'hit'); later(650, () => { if (G.foe > 0) field(x); }); }
const k = (id, t, c = ' go') => `<button type="button" class="ob-k${c}" id="ob_${id}">${t}</button>`;
/* 一段完成：發獎勵（每人一次），沒有獎勵可領就只顯示完成 */
const RW = r => r ? [r.dia ? '💎 +' + r.dia : '', r.tk ? '🎟️ +' + r.tk : ''].filter(Boolean).join('　') : '';
const clear = (t, n) => { const r = RW(O.reward(n)); pan(`<h2>${t}${r ? '<br>' + r : ''}</h2>${n < 5 ? k('nx', '下一段') : ''}`); if (n < 5) on('nx', () => go(n + 1)); };

function act(n) { tk++; $('bub').classList.remove('on'); last = null; [null, a1, a2, a3, a4, a5][n](); }
function a1() {
  const W = D[ed].bubbles; cast(fig(ME(), 'confused'), fig(W.name[0], 'normal'));
  pan(`<label for="ob_nn">你叫什麼名字？</label><input id="ob_nn" maxlength="12" placeholder="例如：小明" autocomplete="off"><p id="ob_pv"></p>${k('ok', '就叫這個！')}${k('sk', '先跳過', '')}`);
  const I = $('nn'), pv = () => { $('pv').textContent = sample(); }; I.value = hero; pv(); I.oninput = () => { hero = I.value.replace(/\s+/g, ' ').trim().slice(0, 12); pv(); };
  const done = (b, t) => { cast(fig(ME(), 'happy', 'win'), fig(W[b][0], 'happy')); bubble(b); clear(t, 1); };
  const ok = () => { if (!hero) { bubble('noname'); I.focus(); return; } O.onName(hero); done('name', '名字記住了！'); }; on('ok', ok); I.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) ok(); };
  on('sk', () => { hero = /^Player\d{4}$/.test(O.name || '') ? '' : O.name || ''; done('skip', '先用這個名字出發'); });
}
function a2() {
  G = { hp: 100, foe: 50 }; field('brave'); let i = 0; const Q = D[ed].quiz;
  const ask = () => { quiz(Q[i], { tip: i === 0, glow: i === 1, slow: 1, miss: () => anim('.a', 'hit'), ok: () => { i++; shoot(); if (i === 1) bubble('hit1'); if (i === 3) { bubble('combo'); later(1100, () => clear('答對 3 題！', 2)); } else later(i === 1 ? 1900 : 900, ask); } }); if (i === 0) bubble('q1'); if (i === 1) bubble('q2'); };
  ask();
}
function a3() {
  G = { hp: 60, foe: 20 }; field('scared'); let i = 3; const Q = D[ed].quiz, [N, V] = D[ed].potion, HB = (n, c) => `<button type="button" class="ob-k ob-heal" id="ob_hl"${n === N ? '' : ' disabled'}>${c ? `冷卻中 ${c}` : `＋回血 +${V}（${n}）`}</button>`;
  const ask = left => quiz(Q[i], { x: HB(N - 1, left), slow: 1, miss: () => anim('.a', 'hit'), ok: () => { i++; shoot(); if (i < 5) later(1000, () => ask(0)); else { later(500, () => { const z = $('sp').querySelector('.z'); if (z) z.classList.add('dead'); }); bubble('win'); later(1300, () => clear('打倒史萊姆！', 3)); } } });
  quiz(Q[i], { lock: 1, x: HB(N) }); $('wd').disabled = true; $('hl').classList.add('ob-gl'); bubble('heal');
  on('hl', () => { G.hp += V; field('happy', 'win'); bubble('healed'); ask(3); [2, 1, 0].forEach((s, j) => later((j + 1) * 1000, () => { if ($('hl')) $('hl').textContent = s ? `冷卻中 ${s}` : `＋回血 +${V}（${N - 1}）`; })); later(1700, () => { if (last === 'healed') bubble('cool'); }); });
}
function a4() {
  G = {}; const W = D[ed].bubbles; cast(fig(ME(), 'shy'), fig('h2', 'normal')); bubble('book');
  quiz(D[ed].fix, { t: '<h2>📒 錯題本</h2>', miss: () => { cast(fig(ME(), 'happy'), fig(W.again[0], 'happy')); bubble('again'); }, ok: miss => { cast(fig(ME(), 'surprised'), fig('h7', 'surprised')); bubble(miss ? 'fixed2' : 'fixed'); later(1900, () => { cast(fig(ME(), 'happy', 'win'), fig(W.gem[0], 'happy')); bubble('gem'); clear('訂正完成！', 4); }); } });
}
function a5() {
  cast(fig(ME(), 'happy'), fig('h2', 'normal')); const W = D[ed].bubbles, S = ['💎', '草莓藥水', '洗碗券', '💎', '草莓藥水', '洗碗券'], C = ['#ffd34d', '#ff8fab', '#b8c4d8'];
  const pie = S.map((t, i) => { const a = (i * 60 - 120) * Math.PI / 180, b = a + Math.PI / 3; return `<path d="M50 50L${50 + 48 * Math.cos(a)} ${50 + 48 * Math.sin(a)}A48 48 0 0 1 ${50 + 48 * Math.cos(b)} ${50 + 48 * Math.sin(b)}z" fill="${C[i % 3]}" stroke="#fff" stroke-width="1.5"/><text x="50" y="${t.length > 2 ? 20 : 24}" font-size="${t.length > 2 ? 7.5 : 14}" font-weight="700" fill="#3b1d00" text-anchor="middle" transform="rotate(${i * 60} 50 50)">${t}</text>`; }).join('');
  pan(`<h2>抽獎練習</h2><div class="ob-wh"><svg viewBox="0 0 100 100" id="ob_wh" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#3b1d00"/>${pie}<circle cx="50" cy="50" r="6" fill="#fff"/></svg></div>${k('sn', '轉一次（練習不用抽獎券）')}`);
  on('sn', () => { $('sn').disabled = true; cast(fig(ME(), 'scared'), fig(W.spin[0] === ME() ? 'h2' : W.spin[0], 'scared')); bubble('spin'); $('wh').style.transform = 'rotate(1452deg)'; later(2700, () => {
    cast(fig(ME(), 'happy', 'win'), fig('h2', 'happy')); bubble('prize'); clear('教學完成！', 5); $('pan').querySelector('h2').insertAdjacentHTML('afterend', `${k('dg', '出發！打第 1 關')}${k('hm', '回主畫面', '')}`); on('dg', () => leave('dungeon')); on('hm', () => leave('home')); }); });
}
function leave(how) { cast(fig(ME(), 'brave'), fig(ME() === 'h0' ? 'h1' : 'h0', 'happy')); bubble('go'); $('dg').disabled = $('hm').disabled = true; later(1500, () => finish(how)); }
window.HX_OB = { start, close, get on() { return !!O; } };
})();
