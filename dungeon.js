/* 詞窮必敗 日文版・主線地城（闖關模式）
   - 五區（N5～N1）各自從第 1 關開始；單字用固定排序切片，每關 10 個，同一關是同一組字（管理員改難度時才會換區替補）
   - 戰鬥直接用 index.html 的 AI 對戰引擎；引擎裡只有 BT.dg 存在時才會呼叫這裡（next／answer／hit／miss／settle）
   - 設定在 data/dungeon.json；進度在存檔 st.dg（跟著 localStorage 和雲端存檔走，不用 SQL）：
       st.dg = { s:{n5:"3210…" 每關最高星數}, b:{n5:{L:[祝福…], u:時間, q:還沒選祝福的關卡}}, t:{"n5-30":1 還沒發的券｜2 已發}, z:目前區域 } */
(function () {
'use strict';
const ART0 = window.HX_ART;                      // 沒有聖誕裝飾的原始角色圖
const A = () => window.HX_DAPI;
let CFG = null, Z = {}, sel = 0, page = -1;
const cfg = () => { if (!CFG) { CFG = A().data('dungeon.json'); if (CFG && !Array.isArray(CFG.zones)) CFG = null; } return CFG; };
const zone = id => cfg().zones.find(z => z.id === id) || cfg().zones[0];
const bg = id => zone(id).bg || 'c1';           // 這一區的背景（dungeon-bg.js），設定在 data/dungeon.json
const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
const lerp = (r, t) => r[0] + (r[1] - r[0]) * t;
const e = t => A().esc(t);

/* ---------- 單字切片 ---------- */
/* 固定排序：依「種子＋單字」的雜湊值，跟裝置、時間、玩家設定都無關；同一關不放同音字，撞到就順延到下一關 */
const ord = (id, L) => L.map(w => [hash(cfg().seed + '|' + id + '|' + w), w]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).map(x => x[1]);
let RZ = null, Z0 = {}, ZV = null;
/* 原始字庫各區的字（依 JLPT 標籤） */
function rawZ() { if (!RZ) { RZ = {}; for (const z of cfg().zones) { const t = 'JLPT ' + z.label; RZ[z.id] = A().raw().filter(r => (r.tags || []).includes(t)).map(r => r.w); } } return RZ; }
/* 原始關卡（還沒套用難度修改；最後一關可能不足 10 個） */
function floors0(id) {
  if (Z0[id]) return Z0[id];
  const z = zone(id), raw = rawZ()[z.id], out = [], P = cfg().perFloor;
  let q = [...ord(id, raw.slice(0, z.base)), ...ord(id, raw.slice(z.base))];
  while (q.length) {
    const F = [], k = new Set(), rest = [];
    for (let i = 0; i < q.length; i++) { const w = q[i], y = A().key0(w); if (F.length < P && !k.has(y)) { k.add(y); F.push(w); } else { rest.push(w); if (F.length >= P) { for (let j = i + 1; j < q.length; j++) rest.push(q[j]); break; } } }
    out.push(F); q = rest;
  }
  return Z0[id] = out;
}
/* 管理員改過難度的字（word_overrides_ja.lv）換區。結果只看「目前的難度覆寫」，跟修改先後、裝置、玩家設定都無關：
   1. 從原本那一關拿掉，空位用同區第 50 關之後的字補：從最後一個字往前拿，影響最少關
   2. 50 關之後拿完了，才從前 50 關的最後面往前拿
   3. 移進來的字放在第 50 關之後第一個有空位的地方，前 50 關不動
   關卡數只會變多、不會變少，玩家的星數（st.dg.s，照關卡號碼記）不受影響 */
function floors(id) {
  const V = A().ov(); if (ZV !== V) { ZV = V; Z = {}; }
  if (Z[id]) return Z[id];
  const c = cfg(), P = c.perFloor, K = A().key0, o = w => (V || {})[w.toLowerCase()] || {}, z = zone(id), MAIN = 50;
  const to = (w, lv) => { const l = o(w).lv; return Number.isInteger(l) && c.zones.some(x => x.lv === l) ? l : lv; };   // 這個字現在屬於哪個難度
  const out = floors0(id).map(F => F.map(w => to(w, z.lv) === z.lv ? w : null));
  const gaps = []; out.forEach((F, f) => F.forEach((w, i) => { if (w == null) gaps.push([f, i]); }));
  for (const [f, i] of gaps) {
    const k = new Set(out[f].filter(Boolean).map(K));
    find: for (let g = out.length - 1; g > f; g--) for (let j = out[g].length - 1; j >= 0; j--) { const w = out[g][j]; if (w && !o(w).disabled && !k.has(K(w))) { out[f][i] = w; out[g][j] = null; break find; } }
  }
  const R = out.map(F => F.filter(Boolean)), add = [];
  for (const y of c.zones) if (y.id !== z.id) for (const w of rawZ()[y.id]) if (to(w, y.lv) === z.lv) add.push(w);
  for (const w of ord(id, add)) { let f = Math.min(MAIN, R.length - 1); while (R[f] && (R[f].length >= P || R[f].some(x => K(x) === K(w)))) f++; (R[f] = R[f] || []).push(w); }
  /* 不足 10 個的關卡：用同一區前面關卡的字補滿 */
  R.forEach((F, n) => { const k = new Set(F.map(K)); for (let f = n - 1; F.length < P && f >= 0; f--) for (const w of R[f]) { if (F.length >= P) break; const y = K(w); if (!k.has(y)) { k.add(y); F.push(w); } } });
  return Z[id] = R;
}
/* 目前字庫裡的字；被作者下架或自己回報隱藏的字，用同區後面關卡的字代替（固定順序） */
function words(id, n) {
  const F = floors(id), M = dict(), k = new Set(), out = [];
  for (const w of F[n - 1]) { const x = M.get(w); if (x && !k.has(A().key(x.w))) { k.add(A().key(x.w)); out.push(x); } }
  for (let d = 1; out.length < cfg().perFloor && d < F.length; d++) for (const w of F[(n - 1 + d) % F.length]) { if (out.length >= cfg().perFloor) break; const x = M.get(w); if (x && !k.has(A().key(x.w))) { k.add(A().key(x.w)); out.push(x); } }
  return out;
}
let dictA = null, dictM = null, poolC = {};
function dict() { const L = A().allRef(); if (dictM && dictA === L) return dictM; dictA = L; poolC = {}; dictM = new Map(); for (const x of L) dictM.set(x.k0 || x.w, x); return dictM; }
function pool(id) { const M = dict(); if (!poolC[id]) { poolC[id] = []; for (const F of floors(id)) for (const w of F) { const x = M.get(w); if (x) poolC[id].push(x); } } return poolC[id]; }

/* ---------- 關卡 ---------- */
const tier = n => n % 30 === 0 ? 'hell' : n % 10 === 0 ? 'xhard' : n % 5 === 0 ? 'hard' : 'mob';
/* 黑化 Boss 的名字（定案新名）；沒列到的角色用角色表原名 */
const BOSS_NAME = { h0: '梅拉', h1: '亞瑟', h2: '安娜', h3: '依娜', h4: '喵丸', h5: '愛子', h6: '芙蕾', h7: '波波', h8: '亞歷山大', h9: '瑪莉亞', h10: '克洛', h11: '福德', h12: '洛倫' };
/* 第 50 關＝每章完結 Boss：首通獎勵另外設定（data/dungeon.json 的 finale），強度不變 */
const fin = n => { const f = cfg().finale; return f && f.floor === n ? f : null; };
const finTtl = id => ((A().data('titles.json') || []).find(t => t.req && t.req.type === 'dg_clear' && t.req.zone === id) || {}).name || '';
function foe(id, n) {
  const c = cfg(), k = tier(n), T = fin(n) ? { ...c.tiers[k], ...fin(n) } : c.tiers[k], N = floors(id).length, t = N > 1 ? (n - 1) / (N - 1) : 0, zi = c.zones.findIndex(z => z.id === id);
  const o = { k, T, ms: Math.round(lerp(T.ms, t)), dmg: lerp(T.dmg, t), hp: T.hp, aff: [] };
  if (k === 'mob') { const i = n - Math.floor(n / 5) - 1 + zi * 5, m = c.mobs[i % c.mobs.length], q = c.tints[Math.floor(i / c.mobs.length + zi) % c.tints.length]; return { ...o, mob: m[0], c1: q[1], c2: q[2], name: q[0] + m[1] }; }
  const H = A().heroes(), B = c.bosses.filter(h => H[h]), b = n / 5 - 1 + zi * 3, K = Object.keys(c.affixes);
  o.h = B[b % B.length] || 'h0'; o.name = T.prefix + (BOSS_NAME[o.h] || H[o.h][0]);
  for (let i = 0; i < (T.affix || 0); i++) o.aff.push(K[(Math.floor(n / 10) + zi + i) % K.length]);
  return o;
}
const foeArt = (f, side, st) => f.mob ? mobSvg(f.mob, f.c1, f.c2, st) : bossArt(f.h, side, st);
/* 發亮的眼睛要跟著頭一起動，數值和 hero-poses.js 的動作表相同 */
const EYEMV = { attack: 'translate(-10 0) rotate(5 60 130) rotate(2 60 76)', hurt: 'translate(-3 1) rotate(-3 60 130) rotate(-3 60 76)', win: 'translate(-3 2) translate(60 132) scale(.95) translate(-60 -132) rotate(-3 60 76)', lose: 'translate(0 9) translate(0 3) rotate(5 60 76)' };
function bossArt(h, side, st) {
  const H = A().heroes(), bot = H[h] && H[h][3] && H[h][3].bot, y = bot ? 44 : 50, x = bot ? [50, 70] : [49, 71];
  const mv = EYEMV[st], sk = { sk: ['#b9a5ee', '#7b66bd'] }, old = window.__HXSK; let body = '';
  if (mv && window.HX_POSE) try { window.__HXSK = 1; body = HX_POSE(H, h, st, sk); } finally { window.__HXSK = old; }   // Boss 不戴聖誕帽，和待機圖一致
  return `${body || ART0(H, side || 'r', 'atk', bot, h, sk)}<svg class="dkE" viewBox="0 0 120 140" aria-hidden="true"><g${body ? ` transform="${mv}"` : ''}>${x.map(v => `<ellipse cx="${v}" cy="${y}" rx="9" ry="8" fill="#ff1744" opacity=".35"/><ellipse cx="${v}" cy="${y}" rx="5" ry="4.6" fill="#ff1744"/><circle cx="${v}" cy="${y}" r="1.9" fill="#fff3c4"/>`).join('')}<path d="M${x[0] - 8} ${y - 10}l14 5M${x[1] + 8} ${y - 10}l-14 5" stroke="#1a0010" stroke-width="3.4" stroke-linecap="round"/></g></svg>`;
}

/* ---------- 存檔 ---------- */
function sv() { const s = A().st(); if (!s.dg || typeof s.dg !== 'object') s.dg = {}; const d = s.dg; d.s = d.s || {}; d.b = d.b || {}; d.t = d.t || {}; d.p = d.p || {}; return d; }
const star = (id, n) => +(((sv().s[id] || '')[n - 1]) || 0);
const cleared = id => { const s = sv().s[id] || ''; let n = 0; while (n < s.length && +s[n] > 0) n++; return n; };
const next1 = id => Math.min(cleared(id) + 1, floors(id).length);
const setStar = (id, n, v) => { const a = (sv().s[id] || '').padEnd(n, '0').split(''); a[n - 1] = String(Math.max(+a[n - 1], v)); sv().s[id] = a.join(''); };
const bl = id => { const b = sv().b; if (!b[id] || !Array.isArray(b[id].L)) b[id] = { L: [], u: 0, q: 0 }; return b[id]; };
const cnt = (id, k) => bl(id).L.filter(x => x === k).length;
/* 兩台裝置合併：每關取較高星數；祝福取最後改的那一邊；券只要有一邊發過就算發過 */
function merge(a, b) {
  a = a || {}; b = b || {}; const o = { ...a, ...b, s: {}, b: {}, t: {}, p: { ...a.p, ...b.p } }, ks = (x, y) => new Set([...Object.keys(x || {}), ...Object.keys(y || {})]);
  for (const k of ks(a.s, b.s)) { const x = String((a.s || {})[k] || ''), y = String((b.s || {})[k] || ''); let r = ''; for (let i = 0; i < Math.max(x.length, y.length); i++) r += Math.max(+x[i] || 0, +y[i] || 0); o.s[k] = r; }
  for (const k of ks(a.b, b.b)) { const x = (a.b || {})[k], y = (b.b || {})[k]; o.b[k] = JSON.parse(JSON.stringify(!x ? y : !y ? x : (y.u || 0) >= (x.u || 0) ? y : x)); }
  for (const k of ks(a.t, b.t)) o.t[k] = Math.max((a.t || {})[k] || 0, (b.t || {})[k] || 0);
  return o;
}
/* 地獄 Boss 首通的抽獎券：算進每日免費 50 張上限；當天已滿就先記著，之後打開地城時補發 */
function payTicket() {
  const t = sv().t, G = window.HX_GACHA; if (!G || !G.give) return 0; let n = 0;
  for (const k in t) if (t[k] === 1) { if (G.give(1) < 1) break; t[k] = 2; n++; }
  if (n) A().save(); return n;
}

/* ---------- 視覺小說式劇情（畫面在 vn-dialogue.js，背景在 dungeon-bg.js；做法跟英文版一樣，劇本各自獨立） ----------
   op＝第一次打開關卡地圖的序幕；n5-3a／n5-3b＝N5 第 3 關開場／戰後，台詞都在 data/vn-scenes.json。目前有序幕＋N5 第 1～5 關，其他關卡沒有劇情就直接開打。
   主角是亞瑟（h1），就是玩家：台詞的 {HERO} 和名牌顯示玩家的名字，沒取名才是亞瑟。s0／s1＝亞瑟的影子。
   看過或跳過就記在 st.dg.p，不會再自動播；過關後可以在地圖上按「重播劇情」重看，還沒打過的關卡鎖住。 */
const JA_NAME = { h0: 'メラ', h1: 'アーサー', h2: 'アンナ', h3: 'イナ', h4: 'ネコマル', h5: 'アイコ', h6: 'フレイヤ', h7: 'ボボ', h8: 'アレクサンダー', h9: 'マリヤ', h10: 'クロノス', h11: 'フク爺', h12: 'ローレン' };
const nameOf = h => BOSS_NAME[h] || (A().heroes()[h] || ['夥伴'])[0];
let VNS = null, re = false;
const scenes = () => VNS || (VNS = (A().data('vn-scenes.json') || {}).scenes || {});
function sc(k) { const v = scenes()[k]; if (!v) return null; const z = zone(v.zone); return { ...v, id: k, ch: v.ch || `${z.icon} ${z.label} 第 ${v.n} 關・${v.when}` }; }
const after = (id, n) => [`${id}-${n}b`, `${id}-${n}c`];   // 第 n 關打贏後要播的
const todo = ks => ks.filter(k => !sv().p[k]).map(sc).filter(Boolean);
/* __HXSK＝這張圖不加聖誕帽和圍巾：劇情裡黑化前後要是同一個樣子，剪影也才認得出來 */
const vnArt = (w, p, x) => { const old = window.__HXSK; window.__HXSK = 1; try { return vnArt0(w, p, x); } finally { window.__HXSK = old; } };
const vnArt0 = (w, p, x) => { const k = w.replace(/[!?]$/, ''), s = /^s\d$/.test(k), h = s ? 'h1' : k, v = window.HX_EXPR ? HX_EXPR(h, x, { H: A().heroes(), pose: p, dark: /!$/.test(w) }) : HX_POSE(A().heroes(), h, p); return s ? v.replace('<svg', '<svg style="filter:brightness(.62) sepia(1) saturate(3.2) hue-rotate(178deg)"') : v; };   // 影子＝亞瑟的圖加藍色濾鏡
/* 播放劇情；沒有劇情、對話系統沒載入或播放出錯時直接往下走，不會擋住遊戲 */
function tell(L, then) {
  const end = () => { if (then) then(); }; if (!L.length || !window.HX_VN) return end();
  try { if (window.HX_VOICE) HX_VOICE.stop(); } catch (err) {}
  try { HX_VN.play(L, { art: vnArt, name: (k, l) => k === 'h1' || k === 's1' ? '{HERO}' : k === 's0' ? '？？？' : l === 'ja' && JA_NAME[k] || nameOf(k), langs: ['zh', 'ja', 'mix'], lang: HX_VN.pref('ja'), onLang: l => HX_VN.pref('ja', l), hero: () => A().st().nick, heroDef: l => l === 'ja' ? 'アーサー' : '亞瑟', muted: () => !!(window.BGM && BGM.muted()), bg: id => window.HX_DGBG ? HX_DGBG.full(id) : '', zoom: +A().st().zoom || 1, sfx: h => window.HX_VOICE && HX_VOICE.sfx(/^s/.test(h) ? 'h1' : h), done: M => { let n = 0; for (const x of M) if (!sv().p[x.id]) { sv().p[x.id] = 1; n++; } if (n) A().save(); end(); } }); } catch (err) { console.warn('劇情', err); HX_VN.close(); end(); }
}
/* 打開地圖時：先播總序幕，再播這一區的序幕。新手教學進行中先不播 */
function opening(id) {
  const go = () => { const T = document.getElementById('tut'); if (!window.HX_VN || HX_VN.on || window.HX_OB && HX_OB.on || !document.querySelector('.dgG') || T && !T.hidden || zone(sv().z).id !== id) return; tell(todo(['op', id])); };
  if (todo(['op', id]).length) setTimeout(go, 200);
}
/* 重播清單：[顯示文字, 要播的劇情, 鎖住]。每一關的開場和戰後劇情一起重播，還沒通關的鎖住、也不顯示標題（避免爆雷） */
function reList(id) {
  const L = (id === cfg().zones[0].id ? ['op'] : [id]).filter(k => sc(k)).map(k => ['序幕　' + sc(k).title, [k], false]);
  for (let n = 1; scenes()[`${id}-${n}a`]; n++) { const a = `${id}-${n}a`, won = star(id, n) > 0; L.push([won ? `第 ${n} 關　${scenes()[a].title}` : `第 ${n} 關　通關後可以重播`, [a, ...after(id, n).filter(k => scenes()[k])], !won]); }
  return L;
}
function reH(id) {
  if (!re) return ''; const L = reList(id);
  return `<div class="dgPr" role="dialog" aria-modal="true" aria-label="重播劇情"><div class="dgPc"><h3>重播劇情<small>${e(zone(id).label)}・通關的關卡才能重播</small></h3><div class="dgRe">${L.map(([t, , lk], i) => `<button type="button" data-dgre="${i}"${lk ? ' disabled' : ''}>${lk ? '🔒' : '▶'} ${e(t)}</button>`).join('')}</div><div class="row"><button type="button" data-dgre="x">關閉</button></div></div></div>`;
}
const reB = id => reList(id).length ? '<button type="button" class="dgRp" data-dgre="r">📜 重播劇情</button>' : '';

/* ---------- 對戰 ---------- */
function start(id, n) {
  if (!cfg()) return; if (A().wFull()) { A().toast('錯題本滿了，先克服錯題才能闖關'); A().go('dungeon'); return; }
  if (bl(id).q) { A().toast('先選一個祝福再出發'); A().go('dungeon'); return; }
  n = Math.max(1, Math.min(n, next1(id))); sv().z = id; sel = 0;
  /* 上一關的戰後劇情如果還沒看到（按太快、重新整理）先補播，再播這一關的開場；播完才開打，不佔答題時間 */
  tell(todo([...(star(id, n - 1) ? after(id, n - 1) : []), `${id}-${n}a`]), () => preview(id, n));
}
/* 考前單字預覽：只有一般關（非 Boss）開打前出現；Boss 關本來就是複習，直接開打。預覽期間還沒建立對戰，不計時 */
let pv = null;
const pvShut = () => { pv = null; const x = document.getElementById('dgPv'); if (x) x.remove(); };
function preview(id, n) {
  pvShut(); if (foe(id, n).k !== 'mob') return fight(id, n);
  const W = words(id, n), d = document.createElement('div'); pv = { id, n, W };
  d.id = 'dgPv'; d.className = 'dgPr'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', '考前單字預覽');
  d.innerHTML = `<div class="dgPc"><div class="dgPvH"><h3>考前單字預覽<small>${e(zone(id).label)} 第 ${n} 關・這次考的 ${W.length} 個字（點一下聽發音）</small></h3><button type="button" data-dgpv="x" aria-label="回地圖">✕</button></div><div class="dgPb">${W.map((x, i) => `<button type="button" class="dgPvW" data-dgpv="${i}"><b>${e(A().full(x.w))}</b><small>${e(A().pos(x.pos))}</small><span>${e(x.zh)}${A().ar?' '+A().ar(x):''}</span><i aria-hidden="true">🔊</i></button>`).join('')}</div><div class="row"><button type="button" data-dgpv="skip">跳過</button><button type="button" class="pri" data-dgpv="go">開始挑戰</button></div></div>`;
  document.body.append(d); d.querySelector('[data-dgpv="go"]').focus({ preventScroll: true });
}
function fight(id, n) {
  const f = foe(id, n), own = words(id, n); let deck = own;
  if (f.k !== 'mob') { /* Boss：本關 10 個字＋前幾關的字 20 個 */
    const k = new Set(own.map(x => A().key(x.w))), old = []; for (let i = Math.max(1, n - f.T.span + 1); i < n; i++) old.push(...words(id, i));
    deck = own.slice(); for (const x of A().shuffle(old)) { if (deck.length >= 30) break; const y = A().key(x.w); if (!k.has(y)) { k.add(y); deck.push(x); } }
  }
  const hp0 = A().hmx();
  const dg = { id, n, f, k: f.k, deck: A().shuffle(deck), all: deck, pos: 0, x: null, tot: 0, ok: 0, bad: new Map(), fin: 0, ms: f.ms, acc: f.T.acc, carry: 0,
    hpx: Math.round(hp0 * cfg().bless.hp.v / 100 * cnt(id, 'hp')), pot: cfg().bless.pot.v * cnt(id, 'pot') };
  const lv = zone(id).lv;
  A().start(dg, { n: f.name, h: f.h || '', f: 'fr0', ai: 1, lv: n, diff: lv, hp: f.hp, mx: f.hp, mode: 'atk', ef: {}, pn: f.T.potions, fl: f.k === 'mob' ? 1 : 0, sh: f.aff.includes('shield') ? pick2(cfg().affixes.shield.layers, f) : 0, art: foeArt(f, 'r'), artF: st => foeArt(f, 'r', st), cls: f.h ? ' dk dk-' + f.k : ' mob' }, cfg().bless.shield.v * cnt(id, 'shield'));
}
const pick2 = (a, f) => a[f.T.strong ? 1 : 0];
/* 中文意思拆開比對：選項裡不放跟正解同義的字（例如「那麼」和「那麼（口語）」） */
const senseM = new Map();
function sense(x) { let v = senseM.get(x.zh); if (!v) { v = String(x.zh || '').replace(/[（(][^）)]*[）)]/g, '').split(/[；;，,、／/…]+/).map(t => t.trim()).filter(Boolean); if (!v.length) v = [x.zh]; senseM.set(x.zh, v); } return v; }
/* 出題：小怪關 10 個字各一次；Boss 一輪出完就重洗，本場答錯過的字排前面 */
function next(g) {
  const d = g.dg, again = g.q && g.picked == null && d.x;   // 技能要求換題時，地城維持同一題，避免漏字
  if (!again) {
    if (d.pos >= d.deck.length) { if (d.k === 'mob') { d.fin = 1; return; } const last = d.x && d.x.w, B = A().shuffle(d.all.filter(x => d.bad.has(x.w))), R = A().shuffle(d.all.filter(x => !d.bad.has(x.w))); d.deck = [...B, ...R]; if (d.deck.length > 1 && d.deck[0].w === last) d.deck.push(d.deck.shift()); d.pos = 0; d.round = (d.round || 1) + 1; }
    d.x = d.deck[d.pos++];
  }
  const x = d.x, E = g.ef; const no = sense(x); g.q = { ...A().makeQ(x, pool(d.id).filter(y => !sense(y).some(t => no.includes(t)))), pos: x.pos }; const W = g.words || (g.words = []); if (!W.includes(x.w)) W.push(x.w); g.picked = null;
  let fog = 0; if (E.hell) { E.hell = 0; fog = 1500; }
  const a = cfg().affixes.fog; if (!again && d.f.aff.includes('fog') && d.tot && d.tot % pick2(a.every, d.f) === 0) fog = pick2(a.ms, d.f);
  if (fog && !A().immune()) { E.cov = Math.max(E.cov || 0, Date.now() + fog); log(g, `🌫️ 黑霧遮住單字 ${fog / 1000} 秒`); }
  if (g.easyN || g.elimNext) { g.easyN = 0; g.elimNext = 0; A().elim(); }
  const q = g.q; setTimeout(() => { try { if (A().bt() === g && g.q === q && !g.over && g.picked == null) A().speak(q.w); } catch (err) {} }, Math.max(150, (E.cov || 0) - Date.now()));
}
const log = (g, t) => { g.log.unshift(t); g.log = g.log.slice(0, 6); };
function answer(g, ok) {
  const d = g.dg, o = g.opp, f = d.f; d.tot++; if (ok) d.ok++; else d.bad.set(g.q.w, (d.bad.get(g.q.w) || 0) + 1);
  const c = cnt(d.id, 'combo'); if (ok && c && g.combo % 3 === 0 && g.hp > 0 && g.hp < A().mxMe()) { const h = Math.min(cfg().bless.combo.v * c, A().mxMe() - g.hp); g.hp += h; log(g, `🔥 連對 ${g.combo} 題，回 ${h} 血`); A().fx('heal', 'me'); }
  if (o.hp > 0) {
    const R = cfg().affixes.regen, S = cfg().affixes.shield;
    if (f.aff.includes('regen') && d.tot % pick2(R.every, f) === 0 && o.hp < o.mx) { const h = Math.min(pick2(R.heal, f), o.mx - o.hp); o.hp += h; log(g, `💚 ${o.n} 再生 +${h}`); A().fx('heal', 'opp'); }
    if (f.aff.includes('shield') && d.tot % pick2(S.every, f) === 0 && !(o.sh > 0)) { o.sh = 1; log(g, `🛡️ ${o.n} 重新張開護盾`); }
  }
  if (d.k === 'mob' && d.tot >= cfg().perFloor) d.fin = 1;
}
/* 敵人打我的傷害；單次最多 1.5 倍基礎傷害，避免特殊角色一擊爆量 */
const hit = (g, d) => Math.max(1, Math.round(Math.min(d, 15) * g.dg.f.dmg));
const atk = (g, d) => Math.round(d * (1 + cfg().bless.atk.v / 100 * cnt(g.dg.id, 'atk')));
/* 答錯自傷 5 × 減傷，小數累積到下一次，長期剛好是標示的比例 */
const miss = (g, d) => { const v = d * (1 - cfg().bless.miss.v / 100 * cnt(g.dg.id, 'miss')) + g.dg.carry, n = Math.floor(v + 1e-9); g.dg.carry = v - n; return n; };
const starsOf = (alive, ok, tot) => { if (!alive || !tot) return 0; const p = ok / tot; return ok === tot ? 3 : p >= .7 ? 2 : p >= .5 ? 1 : 0; };
function settle(g, r) {
  const d = g.dg, id = d.id, n = d.n, s = starsOf(r === 'win' && g.hp > 0, d.ok, d.tot), old = star(id, n), R = d.res = { s, old, dia: 0, tk: 0, dead: g.hp <= 0, kill: g.opp.hp <= 0 };
  if (s && d.k === 'mob') { g.opp.fl = 0; g.opp.hp = 0; }
  if (s) {
    if (!old) { /* 首通 */
      R.dia = d.f.T.dia; R.got = A().gem(R.dia); if (fin(n)) R.ttl = finTtl(id);
      if (d.f.T.ticket) { const K = Array.from({ length: d.f.T.ticket }, (_, i) => id + '-' + n + (i ? '-' + (i + 1) : '')), t = sv().t; for (const k of K) if (!t[k]) t[k] = 1; R.tk = K.length; payTicket(); R.tkN = K.filter(k => t[k] === 2).length; }   // 一張券一個鍵，合併存檔時不會重複發
      if (n % 5 === 0) { const b = bl(id); if (offers(id, n).length) { b.q = n; b.u = Date.now(); } }
    }
    setStar(id, n, s); A().save();
    const L = todo(after(id, n)); if (L.length) setTimeout(() => { if (A().bt() === g && g.over && window.HX_VN && !HX_VN.on) tell(L); }, 900);   // 先看到通關畫面，再接戰後劇情
  }
  return s ? 'win' : 'lose';
}
/* 三選一：依區域、關卡固定抽選；已達上限的祝福不會出現 */
function offers(id, n) { const B = cfg().bless; return Object.keys(B).filter(k => cnt(id, k) < B[k].cap).sort((a, b) => hash(id + n + a) - hash(id + n + b)).slice(0, 3); }
function choose(id, k) { const b = bl(id); if (!b.q || (k && !offers(id, b.q).includes(k))) return; if (k) { b.L.push(k); if (b.L.length > cfg().blessMax) b.L.shift(); } b.q = 0; b.u = Date.now(); A().save(); if (k) A().toast(`獲得祝福「${cfg().bless[k].name}」`); A().render(); }

/* ---------- 畫面 ---------- */
const st3 = n => `<span class="dgS" role="img" aria-label="${n} 顆星">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
const affH = f => f.aff.map(k => { const a = cfg().affixes[k]; return `<span class="dgA">${a.icon} ${a.name}${f.T.strong ? '・強' : ''}</span>`; }).join('');
function blessH(id) {
  const b = bl(id), B = cfg().bless, ks = Object.keys(B).filter(k => cnt(id, k));
  if (b.q) { const full = b.L.length >= cfg().blessMax; return `<div class="dgB"><b>✨ 選一個祝福（第 ${b.q} 關獎勵）</b><div class="dgO">${offers(id, b.q).map(k => `<button type="button" data-dgbl="${k}"><span class="i">${B[k].icon}</span><b>${B[k].name}</b><span>${B[k].desc}</span><small>${cnt(id, k)} / ${B[k].cap} 層</small></button>`).join('')}</div>${full ? `<p class="note">祝福已滿 ${cfg().blessMax} 個，選新的會換掉最早拿到的「${B[b.L[0]].name}」。<button type="button" data-dgbl="">維持現狀</button></p>` : ''}</div>`; }
  return `<p class="note dgBl">✨ 本區祝福（${b.L.length} / ${cfg().blessMax}）：${ks.length ? ks.map(k => `<span class="dgA">${B[k].icon} ${B[k].desc}${cnt(id, k) > 1 ? ` ×${cnt(id, k)}` : ''}</span>`).join('') : '還沒有，每 5 關打贏 Boss 可以選 1 個'}</p>`;
}
/* 前一章第 50 關還沒打通就點下一章：提醒可能有劇情爆雷，不鎖關卡；同一章每次開網頁只提醒一次 */
let warn = '', warned = new Set();
const needWarn = id => { const Z = cfg().zones, i = Z.findIndex(z => z.id === id), f = cfg().finale; return f && i > 0 && !warned.has(id) && !star(Z[i - 1].id, f.floor); };
function warnH() {
  if (!warn) return ''; const Z = cfg().zones, i = Z.findIndex(z => z.id === warn);
  return `<div class="dgPr" role="dialog" aria-modal="true" aria-label="小提醒"><div class="dgPc"><h3>小提醒</h3><p>可能包含前一章劇情爆雷。</p><p class="note">你還沒打通「${Z[i - 1].label}」第 ${cfg().finale.floor} 關，還是可以先玩「${Z[i].label}」。</p><div class="row"><button type="button" data-dgw="x">先不看</button><button type="button" class="pri" data-dgw="go">繼續前往</button></div></div></div>`;
}
function view() {
  if (!cfg()) return '<h2>🏰 主線闖關</h2><div class="banner err">關卡資料讀取失敗，請重新整理。</div>';
  opening(zone(sv().z).id); const got = payTicket(); if (got) setTimeout(() => A().pop('🎟️', `Boss 獎勵補發：抽獎券 +${got}`, ''), 0);
  const c = cfg(), id = zone(sv().z).id, z = zone(id), F = floors(id), N = F.length, cl = cleared(id), nx = next1(id), cur = Math.min(sel || nx, nx), f = foe(id, cur), T = f.T, P = 30, pg = page < 0 ? Math.floor((cur - 1) / P) : page, all3 = (sv().s[id] || '').split('').reduce((a, x) => a + (+x || 0), 0), s = star(id, cur), s50 = (sv().s[id] || '').slice(0, 50).split('').reduce((a, x) => a + (+x || 0), 0);
  const cells = []; for (let n = pg * P + 1; n <= Math.min(N, pg * P + P); n++) { const k = tier(n), lock = n > nx; cells.push(`<button type="button" class="dgC ${k}${n === cur ? ' on' : ''}${lock ? ' lk' : ''}" data-dgf="${n}"${lock ? ' disabled' : ''} aria-label="第 ${n} 關・${fin(n) ? fin(n).name : c.tiers[k].name}${lock ? '・未解鎖' : star(id, n) ? `・${star(id, n)} 顆星` : ''}"><b>${n}</b><span>${lock ? '🔒' : star(id, n) ? st3(star(id, n)) : k === 'mob' ? '挑戰' : fin(n) ? '🏁' : { hard: '😈', xhard: '👹', hell: '👑' }[k]}</span></button>`); }
  return `<div class="dg" style="--zc:${z.color}"><h2>🏰 主線闖關</h2>
  <div class="dgZ" role="group" aria-label="選擇區域">${c.zones.map(x => `<button type="button" data-dgz="${x.id}" class="${x.id === id ? 'on' : ''}" style="--zc:${x.color}" aria-pressed="${x.id === id}"><span>${x.icon}</span><b>${x.label}</b><small>${cleared(x.id)}/${floors(x.id).length}</small></button>`).join('')}</div>
  ${A().wFull() ? A().wBlock('闖關') : ''}
  <div class="dgP"><div class="dgF"><div class="fig${f.h ? ' dk dk-' + f.k : ' mob'}">${window.HX_DGBG ? HX_DGBG.arena(bg(id)) : ''}${foeArt(f, 'l')}</div></div><div class="dgI"><small>${z.icon} ${z.name}・共 ${N} 關</small><b class="t">第 ${cur} 關　${e(f.name)}</b><span><span class="dgA k-${f.k}">${T.name}</span>${affH(f)}</span><span class="note">${f.k === 'mob' ? '固定 10 題，答完就結算' : '打倒 Boss 為止，會複習前幾關的字'}</span><span class="note">${s ? `最佳 ${st3(s)}（首通獎勵已領）` : `首通：💎 ${T.dia}${T.ticket ? `＋🎟️ ${T.ticket}` : ''}${fin(cur) && finTtl(id) ? `＋🏅「${e(finTtl(id))}」` : ''}`}</span></div></div>
  ${blessH(id)}
  <button type="button" class="pri dgGo" data-dggo="${cur}"${bl(id).q || A().wFull() ? ' disabled' : ''}>${bl(id).q ? '先選祝福' : s ? `再挑戰第 ${cur} 關` : `挑戰第 ${cur} 關`}</button>
  ${reB(id)}
  <div class="dgN"><button type="button" data-dgpg="${pg - 1}"${pg < 1 ? ' disabled' : ''}>◀ 上一頁</button><b>${pg * P + 1}–${Math.min(N, pg * P + P)} 關</b><button type="button" data-dgpg="${pg + 1}"${(pg + 1) * P >= N ? ' disabled' : ''}>下一頁 ▶</button></div>
  <div class="dgG">${cells.join('')}</div>
  <p class="note">本區通關 ${cl} / ${N}・${all3} 顆星（前 50 關 ${s50} / 150）。★★★ 全對，★★ 答對 7 成以上，★ 答對 5 成以上；血量歸零或答對不到 5 成就算失敗。進度存在這台裝置，登入帳號後會跟著雲端存檔。</p>${A().kjH()}</div>${warnH() || reH(id)}`;
}
function result(g) {
  const d = g.dg, R = d.res, z = zone(d.id), N = floors(d.id).length, p = d.tot ? Math.round(d.ok / d.tot * 100) : 0, M = dict(), bad = [...d.bad.keys()].map(w => A().word(w)).filter(Boolean);
  const why = R.s ? '' : R.dead ? '血量歸零了' : R.kill ? `打倒了 Boss，但正確率 ${p}% 不到 50%` : `正確率 ${p}% 不到 50%`;
  return `<div class="dg" style="--zc:${z.color}"><h2>🏰 ${z.label} 第 ${d.n} 關 <span class="note">${e(d.f.name)}</span></h2>
  <div class="empty dgR"><div class="big">${R.s ? '🏆 通關！' : '💀 闖關失敗'}</div><div class="dgBig">${st3(R.s)}</div><p>答對 <b>${d.ok} / ${d.tot}</b> 題・正確率 <b>${p}%</b>・剩餘血量 ${Math.max(0, g.hp)}</p>${why ? `<p>${why}，同一關的單字不會變，再試一次！</p>` : ''}
  <p>${R.dia ? `首通獎勵 💎 +${R.dia}${R.tk ? R.tkN >= R.tk ? `・🎟️ +${R.tk}` : `・🎟️ ${R.tk} 張（今日免費上限已滿，還沒領到的之後打開闖關頁會補發）` : ''}${R.ttl ? `・🏅 稱號「${e(R.ttl)}」` : ''}${R.got < R.dia ? `<br>今日免費鑽石已達 1,000 上限，其中 ${R.dia - R.got} 顆明天起補發` : ''}` : R.s ? `重複挑戰（首通獎勵已領過）${R.s > R.old ? '・刷新最高星數！' : ''}` : ''}　+${g.rew} XP</p></div>
  ${bl(d.id).q ? blessH(d.id) : ''}
  <div class="row dgRb">${R.s && d.n < N ? `<button type="button" class="pri" data-dggo="${d.n + 1}"${bl(d.id).q ? ' disabled' : ''}>${bl(d.id).q ? '先選祝福' : `下一關（${d.n + 1}）▶`}</button>` : ''}<button type="button"${R.s ? '' : ' class="pri"'} data-dggo="${d.n}"${bl(d.id).q ? ' disabled' : ''}>再打一次</button><button type="button" data-dgmap="1">回地圖</button></div>
  ${bad.length ? `<h3>📕 這場答錯的字（${bad.length}）</h3><div class="list">${bad.map(x => `<div class="it"><b>${e(A().full(x.w))}</b> <span class="note">${e(A().pos(x.pos))}</span> ${e(x.zh)}</div>`).join('')}</div>` : ''}${A().overW()}</div>`;
}
const title = g => `🏰 ${zone(g.dg.id).label} 第 ${g.dg.n} 關 <span class="note">${g.dg.f.T.name}${g.dg.f.aff.map(k => ' ' + cfg().affixes[k].icon).join('')}</span>`;
const bar = g => { const d = g.dg; return d.k === 'mob' ? `第 ${Math.min(d.tot + (g.picked == null ? 1 : 0), 10)} / 10 題・答對 ${d.ok}` : `⚔️ 打倒 Boss 為止・答對 ${d.ok} / ${d.tot}`; };
/* 主畫面入口：圓形選單下方一整條 */
function entry() {
  if (!cfg()) return ''; const z = zone(sv().z), c = cleared(z.id), N = floors(z.id).length;
  return `<button type="button" class="dgE" data-dgmap="1"><span class="i">🏰</span><span class="x"><b>主線闖關</b><small>${z.label} ${z.name}・${c >= N ? '全部通關' : `第 ${c + 1} 關`}</small></span>${bl(z.id).q ? '<span class="nw">選祝福</span>' : ''}<span class="go">出發 ▶</span></button>`;
}
const zoneTo = id => { sv().z = id; sel = 0; page = -1; re = false; A().save(); A().render(); };
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-dgz],[data-dgf],[data-dggo],[data-dgpg],[data-dgbl],[data-dgmap],[data-dgw],[data-dgre],[data-dgpv]'); if (!b || b.disabled) return; const D = b.dataset;
  if (D.dgpv != null) { const p = pv; if (!p) return pvShut(); if (D.dgpv === 'go' || D.dgpv === 'skip') { pvShut(); fight(p.id, p.n); } else if (D.dgpv === 'x') { pvShut(); A().leave(); A().go('dungeon'); } else A().speak(p.W[+D.dgpv].w); return; }
  if (D.dgre) { const L = reList(zone(sv().z).id), one = D.dgre === 'r' && L.length === 1 && !L[0][2] ? L[0] : L[D.dgre]; if (one && one[2]) return; re = D.dgre === 'r' && !one; A().render(); if (one) tell(one[1].map(sc).filter(Boolean)); return; }
  if (D.dgmap) { warn = ''; sel = 0; page = -1; A().leave(); A().go('dungeon'); return; }
  if (D.dgw) { const id = warn; warn = ''; if (D.dgw === 'go' && id) { warned.add(id); zoneTo(id); } else A().render(); return; }
  if (D.dgz) { if (D.dgz !== zone(sv().z).id && needWarn(D.dgz)) { warn = D.dgz; A().render(); return; } zoneTo(D.dgz); return; }
  if (D.dgf) { sel = +D.dgf; page = Math.floor((sel - 1) / 30); A().render(); return; }
  if (D.dgpg != null) { page = Math.max(0, +D.dgpg); A().render(); return; }
  if (D.dgbl != null) { const g = A().bt(); choose(g && g.dg ? g.dg.id : zone(sv().z).id, D.dgbl); return; }
  if (D.dggo) { const g = A().bt(), id = g && g.dg ? g.dg.id : zone(sv().z).id; page = -1; start(id, +D.dggo); }
});

/* ---------- 小怪（18 種原創 SVG，換色使用） ---------- */
/* 怪物的眼睛：受傷瞇眼、攻擊生氣、輸了打叉（mobSt 由 mobSvg 設定） */
let mobSt = 'idle';
const EY = (x, y, r = 5) => mobSt === 'hurt' ? `<path d="M${x - r} ${y - r * .8}L${x + r * .7} ${y}L${x - r} ${y + r * .8}" stroke="#1b1b2f" stroke-width="${Math.max(2, r * .45)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : mobSt === 'lose' ? `<path d="M${x - r * .8} ${y - r * .8}L${x + r * .8} ${y + r * .8}M${x + r * .8} ${y - r * .8}L${x - r * .8} ${y + r * .8}" stroke="#1b1b2f" stroke-width="${Math.max(2, r * .45)}" stroke-linecap="round"/>` : mobSt === 'win' ? `<path d="M${x - r} ${y + r * .4}q${r} ${-r * 1.5} ${r * 2} 0" stroke="#1b1b2f" stroke-width="${Math.max(2, r * .45)}" fill="none" stroke-linecap="round"/>` : (mobSt === 'attack' ? `<circle cx="${x}" cy="${y}" r="${r * 1.35}" fill="#ff5252" opacity=".55"/>` : '') + `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x}" cy="${y + 1}" r="${r * .55}" fill="#1b1b2f"/>`;
const TH = (x, y, n, w = 6) => Array.from({ length: n }, (_, i) => `<path d="M${x + i * w} ${y}h${w}l-${w / 2} 7z" fill="#fff"/>`).join('');
const MOB = {
  slime: (a, b) => `<path d="M18 126q-6-62 42-66q48 4 42 66z" fill="${a}"/><path d="M34 88q4-16 18-18" stroke="${b}" stroke-width="6" fill="none" stroke-linecap="round"/>${EY(46, 96, 7)}${EY(74, 96, 7)}<path d="M50 112q10 8 20 0" stroke="#1b1b2f" stroke-width="3" fill="none"/>`,
  bat: (a, b) => `<path d="M46 74q-22-26-42-14q12 8 10 24q12-6 16 6q8-8 16 0zM74 74q22-26 42-14q-12 8-10 24q-12-6-16 6q-8-8-16 0z" fill="${a}"/><path d="M44 58l4-16 10 12h4l10-12 4 16z" fill="${a}"/><ellipse cx="60" cy="78" rx="22" ry="26" fill="${a}"/><ellipse cx="60" cy="88" rx="12" ry="13" fill="${b}"/>${EY(51, 70)}${EY(69, 70)}${TH(54, 80, 2)}`,
  ghost: (a, b) => `<path d="M26 124V70q2-34 34-36q32 2 34 36v54l-11-9-12 9-11-9-11 9-12-9z" fill="${b}"/><path d="M26 124V70q2-34 34-36q-22 12-20 44v36z" fill="${a}" opacity=".45"/>${EY(49, 74, 7)}${EY(73, 74, 7)}<ellipse cx="61" cy="94" rx="6" ry="8" fill="#1b1b2f"/>`,
  shroom: (a, b) => `<path d="M42 80h36l4 40q-22 12-44 0z" fill="#fff3e0"/><path d="M12 82q4-46 48-48q44 2 48 48q-48 14-96 0z" fill="${a}"/><circle cx="38" cy="60" r="8" fill="${b}"/><circle cx="64" cy="50" r="7" fill="${b}"/><circle cx="86" cy="66" r="8" fill="${b}"/>${EY(51, 98)}${EY(69, 98)}<path d="M53 110q7-5 14 0" stroke="#1b1b2f" stroke-width="3" fill="none"/>`,
  eye: (a, b) => `<path d="M38 112l-8 14M60 118v12M82 112l8 14" stroke="${a}" stroke-width="7" stroke-linecap="round"/><circle cx="60" cy="78" r="40" fill="${a}"/><circle cx="60" cy="78" r="28" fill="#fff"/><circle cx="60" cy="80" r="15" fill="${b}"/><circle cx="60" cy="80" r="8" fill="#1b1b2f"/><path d="M24 58q36-24 72 0" stroke="#1b1b2f" stroke-width="5" fill="none"/>`,
  bones: (a, b) => `<path d="M60 88v28M44 96h32M46 106h28M52 118l-8 12M68 118l8 12" stroke="#eceff1" stroke-width="6" stroke-linecap="round"/><path d="M30 62q0-32 30-32q30 0 30 32q0 14-10 18v8H40v-8q-10-4-10-18z" fill="#eceff1"/><circle cx="48" cy="62" r="8" fill="#1b1b2f"/><circle cx="72" cy="62" r="8" fill="#1b1b2f"/><circle cx="48" cy="62" r="3" fill="${a}"/><circle cx="72" cy="62" r="3" fill="${a}"/><path d="M50 80v8M60 80v8M70 80v8" stroke="#1b1b2f" stroke-width="2"/><path d="M28 50q32-34 64 0l-6-20q-26-16-52 0z" fill="${a}"/><circle cx="60" cy="28" r="4" fill="${b}"/>`,
  golem: (a, b) => `<rect x="8" y="70" width="22" height="42" rx="8" fill="${a}"/><rect x="90" y="70" width="22" height="42" rx="8" fill="${a}"/><rect x="28" y="58" width="64" height="54" rx="10" fill="${a}"/><rect x="38" y="28" width="44" height="36" rx="8" fill="${a}"/><path d="M36 74l14 10-6 14M82 70l-8 12" stroke="${b}" stroke-width="4" fill="none"/><rect x="34" y="110" width="20" height="18" rx="5" fill="${a}"/><rect x="66" y="110" width="20" height="18" rx="5" fill="${a}"/><rect x="46" y="42" width="10" height="7" fill="${b}"/><rect x="64" y="42" width="10" height="7" fill="${b}"/>`,
  plant: (a, b) => `<path d="M60 128q-8-24 0-46" stroke="#2e7d32" stroke-width="8" fill="none"/><path d="M58 118q-26 4-32-16q24-4 32 16zM60 112q24 2 32-16q-24-6-32 16z" fill="#43a047"/><path d="M22 60q4-32 38-32t38 32l-20-4-18 8-18-8z" fill="${a}"/><path d="M22 62l20 0 18 8 18-8 20 0q-6 28-38 28t-38-28z" fill="${a}"/>${TH(32, 60, 9)}<circle cx="42" cy="44" r="5" fill="${b}"/><circle cx="62" cy="38" r="5" fill="${b}"/><circle cx="80" cy="46" r="4" fill="${b}"/>`,
  spider: (a, b) => `<path d="M34 84L8 66M34 94L6 96M38 104l-24 20M86 84l26-18M86 94l28 2M82 104l24 20" stroke="${a}" stroke-width="6" stroke-linecap="round"/><path d="M60 18v36" stroke="#cfd8dc" stroke-width="2"/><ellipse cx="60" cy="88" rx="32" ry="34" fill="${a}"/><path d="M60 58l8 10-8 10-8-10z" fill="${b}"/>${EY(50, 92, 6)}${EY(70, 92, 6)}${EY(41, 84, 3.5)}${EY(79, 84, 3.5)}${TH(54, 106, 2)}`,
  crab: (a, b) => `<path d="M30 92L12 76M90 92l18-16M36 116l-14 12M84 116l14 12" stroke="${a}" stroke-width="7" stroke-linecap="round"/><path d="M2 66q0-20 20-18l-8 12 12 2q-6 16-24 4zM118 66q0-20-20-18l8 12-12 2q6 16 24 4z" fill="${a}"/><ellipse cx="60" cy="100" rx="36" ry="24" fill="${a}"/><path d="M32 96q28-18 56 0" stroke="${b}" stroke-width="5" fill="none"/><path d="M48 80V66M72 80V66" stroke="${a}" stroke-width="5"/>${EY(48, 62, 7)}${EY(72, 62, 7)}<path d="M50 110q10 6 20 0" stroke="#1b1b2f" stroke-width="3" fill="none"/>`,
  snail: (a, b) => `<path d="M10 124q0-16 18-18l64 0q18 0 20 18z" fill="${b}"/><path d="M26 112q-10-20-10-40M34 110q0-20 6-36" stroke="${b}" stroke-width="6" fill="none"/>${EY(16, 68, 7)}${EY(40, 70, 7)}<circle cx="74" cy="80" r="34" fill="${a}"/><path d="M74 80q0-10 10-10t12 14-20 18-26-22 26-26" stroke="${b}" stroke-width="5" fill="none"/><path d="M18 116q6 4 12 0" stroke="#1b1b2f" stroke-width="3" fill="none"/>`,
  book: (a, b) => `<path d="M14 44q24-12 46 2q22-14 46-2v66q-24-10-46 4q-22-14-46-4z" fill="${a}"/><path d="M22 50q20-8 38 4q18-12 38-4v24q-20-8-38 4q-18-12-38-4z" fill="#fffde7"/><path d="M22 104q20-8 38 4q18-12 38-4V92q-20-8-38 4q-18-12-38-4z" fill="#fffde7"/><path d="M24 78q18-6 36 4q18-10 36-4l0 10q-18-6-36 6q-18-12-36-6z" fill="#7f0000"/>${EY(42, 62, 6)}${EY(78, 62, 6)}<circle cx="60" cy="122" r="5" fill="${b}"/>`,
  umbrella: (a, b) => `<path d="M60 92v26" stroke="#8d6e63" stroke-width="8"/><path d="M50 128h22" stroke="#5d4037" stroke-width="7" stroke-linecap="round"/><path d="M60 14l42 80q-10-8-20 0q-11-8-22 0q-11-8-22 0q-10-8-20 0z" fill="${a}"/><path d="M60 14l-10 78M60 14l12 78" stroke="${b}" stroke-width="3"/>${EY(60, 58, 11)}<path d="M50 78h20q0 22-10 22t-10-22z" fill="#ff5252"/>`,
  lantern: (a, b) => `<rect x="42" y="22" width="36" height="8" rx="3" fill="#3e2723"/><path d="M36 30h48q18 42 0 84H36q-18-42 0-84z" fill="${b}"/><path d="M31 44h58M27 58h66M27 88h66M31 102h58" stroke="${a}" stroke-width="3"/><rect x="42" y="114" width="36" height="8" rx="3" fill="#3e2723"/>${EY(47, 66, 7)}${EY(73, 66, 7)}<path d="M40 80h40q-4 18-20 18t-20-18z" fill="#7f0000"/><path d="M54 88h14v20q-7 8-14 0z" fill="#ff5252"/>`,
  daruma: (a, b) => `<path d="M60 30q42 0 44 52q0 46-44 46t-44-46q2-52 44-52z" fill="${a}"/><ellipse cx="60" cy="74" rx="30" ry="24" fill="#ffe0b2"/><path d="M34 62l20 6M86 62l-20 6" stroke="#1b1b2f" stroke-width="6" stroke-linecap="round"/>${EY(47, 76, 6)}${EY(73, 76, 6)}<path d="M50 92q10-8 20 0" stroke="#1b1b2f" stroke-width="3" fill="none"/><path d="M44 106q16 14 32 0" stroke="${b}" stroke-width="5" fill="none"/>`,
  flame: (a, b) => `<path d="M60 12q8 24 28 38q18 20 10 48q-10 28-38 30q-28-2-38-30q-6-22 12-40q2 12 10 14q-2-34 16-60z" fill="${a}"/><path d="M60 62q22 18 20 42q-4 18-20 18t-20-18q0-18 20-42z" fill="${b}"/>${EY(50, 94, 6)}${EY(70, 94, 6)}<path d="M54 108q6 5 12 0" stroke="#1b1b2f" stroke-width="3" fill="none"/>`,
  snake: (a, b) => `<path d="M22 118q38 14 76 0t-10-26-50-4 6-26 26-24" stroke="${a}" stroke-width="17" fill="none" stroke-linecap="round"/><path d="M26 119q34 10 68 0" stroke="${b}" stroke-width="4" fill="none" stroke-dasharray="6 7"/><ellipse cx="66" cy="38" rx="25" ry="18" fill="${a}"/>${EY(56, 33, 5)}${EY(76, 33, 5)}<path d="M66 52v12l-5 6M66 64l5 6" stroke="#ff1744" stroke-width="3" fill="none"/>`,
  chest: (a, b) => `<path d="M16 66q0-30 26-32h36q26 2 26 32z" fill="${a}"/><path d="M18 88h84v38H18z" fill="${a}"/><path d="M20 66h80v22H20z" fill="#3b0a0a"/>${TH(22, 66, 12, 6.3)}<path d="M52 82q8-4 16 0l4 26q-12 10-24 0z" fill="#ff5252"/><path d="M36 34v32M84 34v32M36 90v36M84 90v36" stroke="${b}" stroke-width="6"/>${EY(50, 50, 6)}${EY(70, 50, 6)}`
};
const mobSvg = (k, a, b, st) => { mobSt = st || 'idle'; try { return mobDraw(k, a, b); } finally { mobSt = 'idle'; } };
const mobDraw = (k, a, b) => `<svg viewBox="0 0 120 140" aria-hidden="true"><ellipse cx="60" cy="131" rx="36" ry="6" fill="rgba(0,0,0,.25)"/>${(MOB[k] || MOB.slime)(a, b)}</svg>`;

/* Boss 關進場動畫用的標籤：種類（小怪／精英／魔王）、詞綴、AI 難度 */
function vs(d) { const f = d.f, z = zone(d.id), c = cfg().affixes; const lab = { mob: '小怪', hard: '精英', xhard: '魔王', hell: '大魔王' }[f.k];
  return { tag: `${z.icon} ${z.label}・第 ${d.n} 關`, ai: { mob: '簡單', hard: '困難', xhard: '極難', hell: '地獄' }[f.k] || '', tags: [[lab, f.k === 'hard' ? 'elite' : f.k === 'mob' ? '' : 'boss'], ...f.aff.map(k => [`${c[k].icon} ${c[k].name}`, ''])] }; }
window.HX_DG = { payTicket, next, vs, answer, hit, atk, miss, settle, merge, view, result, title, bar, bg, entry, start, floors, words, foe, tier, starsOf, choose, offers, mobSvg, mobs: Object.keys(MOB) };
})();
