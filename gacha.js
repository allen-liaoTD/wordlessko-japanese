/* 詞窮必敗・抽獎轉盤＋兌換商店（v2.25 起正式版啟用；作者測試模式 ?stage=1 管理員每次打開鑽石補到 100000）
   - 設定：data/gacha.json（機率、保底、兌換、抽獎券規則）
   - 存檔：全部放在 st.gacha（抽獎券、碎片、保底計數、聖誕造型、聖誕外觀）；
     抽中角色寫進 st.own.h、常駐頭像／外框寫進 st.own.a／st.own.f、鑽石加減 st.dia，其他舊資料都不動
   - index.html 只提供 window.HX_GAPI（讀 st、save、render、pop、toast、商店表），這裡用它讀寫
   - 對外：HX_GACHA.view()、HX_GACHA.draw()、HX_GACHA.tick()、HX_GACHA.icon(kind) */
(function () {
'use strict';
const API = () => window.HX_GAPI;
const STG = /測試版/.test(document.title);
const BASE = STG ? '../' : '';                                     // 測試版頁面在 staging/ 底下
let CFG = null;
try { const x = new XMLHttpRequest(); x.open('GET', BASE + 'data/gacha.json', false); x.send(); if (x.status === 200) CFG = JSON.parse(x.responseText); } catch (e) {}
if (!CFG || !CFG.pools) { console.warn('gacha.json 讀不到，抽獎不啟用'); return; }

const RN = { common: '一般', rare: '稀有', epic: '史詩', legend: '傳說', xmas: '聖誕限定' }, RK = { common: 0, rare: 1, epic: 2, legend: 3, xmas: 3 };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = a => a[Math.floor(Math.random() * a.length)];
const $ = id => document.getElementById(id);
const xmasOn = () => { const p = CFG.pools.xmas; return !p.endAt || Date.now() < Date.parse(p.endAt); };

/* ---------- 圖示（精緻小 SVG） ---------- */
// 抽獎券：聖誕期間＝票券裡嵌一根拐杖糖；12/30 後自動換回紅色票券
const TIX_SHAPE = 'M3 3h30a2 2 0 0 1 2 2v4a3 3 0 0 0 0 6v4a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2v-4a3 3 0 0 0 0-6V5a2 2 0 0 1 2-2z';
const TIX_XMAS = `<svg class="gc-tico" viewBox="0 0 36 24" aria-hidden="true"><path d="${TIX_SHAPE}" fill="#fffbeb" stroke="#b91c1c" stroke-width="1.6"/><path d="M4.5 6h20v12h-20z" fill="#fee2e2" opacity=".55"/><path d="M26 4.5v15" stroke="#dc2626" stroke-width="1.1" stroke-dasharray="1.6 1.4"/><path d="M11 19.5V10a4 4 0 0 1 8 0v1.2" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><path d="M11 19V10a4 4 0 0 1 8 0v1" fill="none" stroke="#dc2626" stroke-width="3.6" stroke-dasharray="1.9 1.7"/><path d="M11 19.5V10a4 4 0 0 1 8 0v1.2" fill="none" stroke="#7f1d1d" stroke-width="4.4" stroke-linecap="round" opacity=".18"/><g transform="translate(30.5 12)"><path d="M0 0q-3-3-5-1q1.4.4 1 1.8q1.8-.4 1.8 1.4z" fill="#16a34a"/><path d="M0 0q3-3 5-1q-1.4.4-1 1.8q-1.8-.4-1.8 1.4z" fill="#15803d"/><circle cx="-.8" cy=".6" r="1.1" fill="#ef4444"/><circle cx=".9" cy=".2" r="1.1" fill="#dc2626"/></g></svg>`;
const TIX_RED = `<svg class="gc-tico" viewBox="0 0 36 24" aria-hidden="true"><path d="${TIX_SHAPE}" fill="#ef4444" stroke="#991b1b" stroke-width="1.6"/><path d="M26 4.5v15" stroke="#fecaca" stroke-width="1.1" stroke-dasharray="1.6 1.4"/><path d="M14.5 6.5l1.6 3.4 3.7.4-2.8 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.8-2.5 3.7-.4z" fill="#fde68a" stroke="#fff7ed" stroke-width=".6"/><path d="M28.5 9h3M28.5 12h3M28.5 15h3" stroke="#fee2e2" stroke-width="1.2" stroke-linecap="round"/></svg>`;
const tXmas = () => { const t = (CFG.currency || {}).ticket || {}; return !!t.xmasIconUntil && Date.now() < Date.parse(t.xmasIconUntil); };
const tIco = () => tXmas() ? TIX_XMAS : TIX_RED;
// 通用碎片：拼圖塊（史詩＝紫、傳說＝金）
const PUZ = 'M4 8h5.2a3.2 3.2 0 1 1 5.6 0H20v5.2a3.2 3.2 0 1 1 0 5.6V22H4v-3.2a3.2 3.2 0 1 0 0-5.6z';
const puzzle = (a, b, edge, gid) => `<svg class="gc-ico" viewBox="0 0 26 26" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path d="${PUZ}" fill="url(#${gid})" stroke="${edge}" stroke-width="1.3" stroke-linejoin="round"/><path d="M6.5 10.5h3.6M6.5 10.5v3" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".75"/><circle cx="17" cy="19" r="1.1" fill="#fff" opacity=".5"/></svg>`;
const ICO = {
  frag_epic: puzzle('#d8b4fe', '#7e22ce', '#581c87', 'gcPzE'),
  frag_legend: puzzle('#fef08a', '#f59e0b', '#92400e', 'gcPzL'),
  frag_rare: puzzle('#bfdbfe', '#2563eb', '#1e3a8a', 'gcPzR'),                                 // 稀有造型碎片（skin-slot.js）
  frag_xmas: '🎄'
};
const fragIco = k => ICO[k] || '🎄';
const fragName = k => k === 'frag_legend' ? '傳說通用碎片' : k === 'frag_epic' ? '史詩通用碎片' : '聖誕造型碎片';
const itemIco = x => { const g = x.give || {}; if (g.frag_legend) return ICO.frag_legend; if (g.frag_epic) return ICO.frag_epic; if (g.oneOf) return `<span class="gc-duo">${ICO.frag_epic}${ICO.frag_legend}</span>`; return x.icon; };

/* ---------- 存檔（st.gacha） ---------- */
const TEST_DIA = 100000, TOPPED = new WeakSet();                                           // 作者測試模式：一次補足大量鑽石，方便測轉盤與造型
const st = () => API().st();
function G() {
  const s = st();
  if (!s.gacha) s.gacha = {};
  const g = s.gacha;
  if (typeof g.ticket !== 'number') g.ticket = 0;
  if (typeof g.fixAt !== 'number') g.fixAt = g.pulls || 0;   // 12/23～12/25 轉盤沒發獎的錯誤：修好當下已經抽過的次數（補償計算用）
  g.frag = Object.assign({ legend: 0, epic: 0, xmas: 0 }, g.frag);
  g.pity = Object.assign({ normal: { soft: 0, hard: 0 }, xmas: { soft: 0, hard: 0 } }, g.pity);
  if (!Array.isArray(g.skins)) g.skins = [];
  if (!g.skinOn) g.skinOn = {};
  if (!Array.isArray(g.cos)) g.cos = [];
  if (window.HX_GTEST && !TOPPED.has(s)) { TOPPED.add(s); s.dia = Math.max(s.dia || 0, TEST_DIA); }   // 每次打開（每次載入存檔）都補滿
  return g;
}
const ownList = k => ((st().own || {})[k]) || [];
function addOwn(k, id) { const s = st(); const L = ownList(k); if (!L.includes(id)) s.own = { ...(s.own || {}), [k]: [...L, id] }; }
const HN = () => API().heroes();
const heroName = h => (HN()[h] || [h])[0];
function owns(id) {
  if (/^h\d+$/.test(id)) return ownList('h').includes(id);
  if (/^xmas_h1[12]$/.test(id)) return G().skins.includes(id);
  if (CFG.cosmetics[id]) return G().cos.includes(id);
  if (/^av\d/.test(id)) return ownList('a').includes(id);
  if (/^fr\d/.test(id)) return ownList('f').includes(id);
  return false;
}
function grant(id) {
  if (/^h\d+$/.test(id)) addOwn('h', id);
  else if (/^xmas_h1[12]$/.test(id)) { const g = G(); if (!g.skins.includes(id)) g.skins.push(id); g.skinOn[id.slice(5)] = true; }
  else if (CFG.cosmetics[id]) { const g = G(); if (!g.cos.includes(id)) g.cos.push(id); regCos(); }
  else if (/^av\d/.test(id)) addOwn('a', id);
  else if (/^fr\d/.test(id)) addOwn('f', id);
}
/* 聖誕節雪花背景：雪夜城堡（xmas-art.js 的 HX_XMAS.bg），包一層 .xbg 讓燈泡、聖誕老人動畫照常跑 */
const xbgArt = () => { const X = window.HX_XMAS && HX_XMAS.bg; if (!X) return ''; return X.replace('<svg class="bg xbg"', '<svg class="bg" data-xs="1"').replace(/(<svg[^>]*>)/, '$1<g class="xbg">').replace(/<\/svg>\s*$/, '</g></svg>'); };
// 常駐頭像／外框：商店裡要用鑽石買的那些
function baseCos() { const A = API().shop('a'), F = API().shop('f'), L = [];
  for (const [k, v] of Object.entries(A)) if (/^av\d/.test(k) && v[1] > 0) L.push([k, v[0] + '頭像', v[3] || '🙂']);
  for (const [k, v] of Object.entries(F)) if (v[1] > 0) L.push([k, v[0] + '頭像框', '🖼️']);
  return L; }
// 抽到的聖誕頭像／外框：加進商店表，個人造型就能換上（只加已擁有的，沒抽到的不會出現）
function regCos() { const a = API(); if (!a || !a.avbuy) return;
  for (const id of G().cos) { const c = CFG.cosmetics[id]; if (!c) continue;
    if (c.kind === 'avatar' && !a.avbuy[id]) { a.avbuy[id] = [c.name.replace(/頭像$/, ''), 9999, '聖誕抽獎限定', c.icon, c.bg || '#fee2e2,#fca5a5']; addOwn('a', id); }
    if (c.kind === 'frame' && !a.fr[id]) { a.fr[id] = [c.name.replace(/頭像框$/, ''), 9999]; addOwn('f', id); }
    if (c.kind === 'background' && a.bgs) { if (!a.bgs[id]) a.bgs[id] = ['聖誕雪夜', 0, '聖誕抽獎限定・永久擁有', xbgArt]; addOwn('b', id); } } }

/* ---------- 音效（Web Audio，跟遊戲的靜音開關一起） ---------- */
let AC = null;
const muted = () => !!(window.BGM && BGM.muted && BGM.muted());
function ac() { if (muted()) return null; if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); } if (AC.state === 'suspended') AC.resume(); return AC; }
function tone(f, d, o = {}) { const a = ac(); if (!a) return; const t = a.currentTime + (o.at || 0), g = a.createGain(), os = a.createOscillator(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || .15, t + .008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); os.connect(g).connect(a.destination); os.start(t); os.stop(t + d + .02); }
const SFX = {
  click() { tone(1100, .05, { type: 'square', vol: .06 }); tone(1650, .04, { vol: .05, at: .01 }); },
  tick() { tone(2200 + Math.random() * 300, .022, { type: 'triangle', vol: .09 }); tone(140, .03, { type: 'square', vol: .03 }); },
  common() { tone(784, .12, { type: 'triangle', vol: .12 }); tone(1047, .16, { type: 'triangle', vol: .1, at: .08 }); },
  rare() { [784, 988, 1175].forEach((f, i) => tone(f, .16, { type: 'triangle', vol: .11, at: i * .07 })); },
  epic() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, { type: 'triangle', vol: .12, at: i * .08 })); tone(1047, .5, { vol: .08, at: .32, to: 1568 }); },
  legend() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, .3, { type: 'triangle', vol: .12, at: i * .07 })); [1047, 1319, 1568].forEach(f => tone(f, 1.1, { vol: .06, at: .45 }));
    for (let i = 0; i < 14; i++) tone(2200 + Math.random() * 1800, .12, { vol: .035, at: .5 + i * .06 }); }
};
SFX.xmas = SFX.legend;

/* ---------- 抽一次（含保底） ---------- */
function roll(pool) { const it = pool.items, tot = it.reduce((s, x) => s + x.pct, 0); let r = Math.random() * tot; for (const x of it) { if ((r -= x.pct) < 0) return x; } return it[it.length - 1]; }
const has = id => owns(id) || !!(window.HX_BAG && HX_BAG.has(id));                                 // 已擁有，或已經在勇者背包裡
function unownedOf(g) { if (g.type === 'hero') return CFG.heroTier[g.tier].filter(h => !has(h)); if (g.type === 'skin') return g.from.filter(k => !has(k)); return []; }
const dupText = d => { const k = Object.keys(d || {})[0]; return !k ? '' : k === 'diamond' ? '💎 ' + d[k] : fragName(k) + ' ×' + d[k]; };
const addDup = d => { const k = Object.keys(d || {})[0]; if (k) addFrag(k, d[k]); };
function pullOne(key) { const pool = CFG.pools[key], P = G().pity[key], soft = pool.pity.find(p => p.kind === 'soft'), hard = pool.pity.find(p => p.kind === 'hard');
  P.soft++; P.hard++; let item = null, tag = '';
  if (hard && P.hard >= hard.every) { const h = pool.items.find(x => x.id === hard.item); if (!hard.unownedOnly || unownedOf(h.give).length) { item = h; tag = '大保底'; } }
  if (!item) { item = roll(pool); if (soft && P.soft >= soft.every && !soft.minItems.includes(item.id)) { item = pool.items.find(x => x.id === soft.fallback); tag = '小保底'; } }
  if (soft && soft.minItems.includes(item.id)) P.soft = 0;
  if (hard && item.id === hard.item) P.hard = 0;
  return { ...give(item, tag === '大保底'), item, tag }; }
const skinArt = (id, s) => window.HX_XSKIN && /^xmas_h1[12]$/.test(id) ? HX_XSKIN(id, s || 'win') : '';
const heroArt = h => { try { const H = HN(); return window.HX_ART ? HX_ART(H, 'l', 'atk', H[h] && H[h][3] && H[h][3].bot, h) : ''; } catch (e) { return ''; } };
function addFrag(k, n) { const s = st(), g = G(); if (k === 'diamond') s.dia = (s.dia || 0) + n; else g.frag[k.slice(5)] += n; }
function give(item, forceNew) { const g = item.give; let nm = item.name, ic = itemIco(item), dup = '', bag = 0, got = null;
  if (g.diamond) addFrag('diamond', g.diamond);
  for (const k of ['legend', 'epic', 'xmas']) if (g['frag_' + k]) addFrag('frag_' + k, g['frag_' + k]);
  if (g.oneOf) { const o = rnd(g.oneOf), k = Object.keys(o)[0]; addFrag(k, o[k]); nm = fragName(k) + ' ×' + o[k]; ic = fragIco(k); }
  if (g.type === 'hero' || g.type === 'skin' || g.type === 'cosmetic') {
    const B = g.type === 'cosmetic' && g.from[0] === 'avatar' ? baseCos() : null;
    const list = g.type === 'hero' ? CFG.heroTier[g.tier] : B ? B.map(x => x[0]) : g.from;
    const un = list.filter(k => !has(k)), id = (forceNew || g.preferUnowned || g.type === 'hero') && un.length ? rnd(un) : rnd(list);
    if (g.type !== 'cosmetic' && !has(id) && !(window.HX_BAG && HX_BAG.has(id))) got = { k: g.type, id };
    const c = CFG.cosmetics[id], b = B && B.find(x => x[0] === id);
    nm = g.type === 'hero' ? heroName(id) : c ? c.name : b ? b[1] : id;
    ic = g.type === 'skin' ? skinArt(id) : g.type === 'hero' ? heroArt(id) || item.icon : c ? c.icon : b ? b[2] : ic;
    if (window.HX_BAG && (g.type !== 'cosmetic' || !has(id))) { if (has(id)) dup = `重複：使用時換 ${dupText(item.dup)}`; HX_BAG.add({ k: g.type === 'hero' ? 'hero' : g.type === 'skin' ? 'xskin' : 'cos', id, dup: item.dup || {} }); bag = 1; }   // 先放進勇者背包，按「使用」才生效
    else if (has(id)) { const d = item.dup || {}, k = Object.keys(d)[0]; if (k) addFrag(k, d[k]); dup = `已擁有 → ${k === 'diamond' ? '💎 ' + d[k] : fragName(k) + ' ×' + d[k]}`; }
    else grant(id); }
  return { nm, ic, dup, bag, got }; }
const prize = (k, id, x) => ({ art: k === 'hero' ? heroArt(id) : skinArt(id, 'win'), name: k === 'hero' ? heroName(id) : (CFG.cosmetics[id] || {}).name || (x && x.name) || id, rar: (x && x.rar) || 'legend', tag: (x && x.tag) || '新獲得', bag: x && x.bag });
const showNew = L => { if (window.HX_PRIZE) HX_PRIZE.show(L); };

/* ---------- 畫面 ---------- */
let tab = 'normal', spinning = false, rot = { normal: 0, xmas: 0 }, pick = '';
const skip = () => { try { return localStorage.getItem('gcSkip') === '1'; } catch (e) { return false; } };
function segColors(n, C) { const out = []; for (let i = 0; i < n; i++) { const ban = [out[i - 1], i === n - 1 ? out[0] : null]; out.push(C.find(c => !ban.includes(c)) || C[i % C.length]); } return out; }
const short = n => n.replace('（洛倫／福德）', '').replace('常駐頭像／頭像框', '頭像／框').replace('通用碎片', '碎片').replace('史詩／傳說', '通用').replace('聖誕造型碎片', '聖誕碎片').replace('聖誕永久造型', '聖誕造型').replace('聖誕限定外觀', '聖誕外觀');
function wheelH(key) { const it = CFG.pools[key].items, n = it.length, seg = 360 / n, X = key === 'xmas';
  const col = segColors(n, X ? ['#b91c1c', '#15803d', '#d97706', '#7f1d1d'] : ['#fde68a', '#c4b5fd', '#a5f3fc', '#fbcfe8']);
  const bg = it.map((x, i) => `${col[i]} ${i * seg}deg ${(i + 1) * seg}deg`).join(',');
  return `<div class="gc-sw"><div class="gc-stage"><div class="gc-ring"></div><div class="gc-wheel${rot[key] ? '' : ' gc-nospin'}" id="gcWheel" style="background:conic-gradient(${bg});transform:rotate(${rot[key]}deg)">${it.map((x, i) => `<i class="gc-sep" style="transform:rotate(${i * seg}deg)"></i>`).join('')}${it.map((x, i) => { const a = i * seg + seg / 2; return `<div class="gc-seg${a > 90 && a < 270 ? ' flip' : ''}" style="transform:rotate(${a}deg)"><span><b>${itemIco(x)}</b>${esc(short(x.name))}</span></div>`; }).join('')}</div><div class="gc-hub gc-hubT" id="gcHub">${tIco()}</div><div class="gc-ptr"></div><button type="button" class="gc-skipb${skip() ? ' on' : ''}" id="gcSkip" aria-pressed="${skip()}" aria-label="跳過動畫：${skip() ? '開' : '關'}" title="跳過動畫：${skip() ? '開' : '關'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6l8 6-8 6zM12 6l8 6-8 6z" fill="currentColor"/><path d="M21 5v14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></div></div>`; }
/* 勇者背包入口：資產列的小按鈕（有東西就有紅點）、抽獎結果下面的按鈕 */
const bagChip = () => { if (!window.HX_BAG) return ''; const n = HX_BAG.count(); return `<button type="button" class="gc-chip gc-bagc" data-v="bag" aria-label="勇者背包${n ? `，${n} 件還沒使用` : ''}">🎒 背包${n ? `<i>${n > 99 ? '99+' : n}</i>` : ''}</button>`; };
const bagBtn = on => on ? '<button type="button" class="gc-tobag" data-v="bag">🎒 去背包使用</button>' : '';
function barH() { const g = G(), s = st();
  return `<div class="gc-bar"><span class="gc-chip" title="抽獎券">${tIco()} ${g.ticket}</span><span class="gc-chip" title="鑽石">💎 ${s.dia || 0}</span><span class="gc-chip" title="傳說通用碎片">${ICO.frag_legend} ${g.frag.legend}</span><span class="gc-chip" title="史詩通用碎片">${ICO.frag_epic} ${g.frag.epic}</span><span class="gc-chip" title="聖誕造型碎片">🎄 ${g.frag.xmas}</span>${bagChip()}</div>
  <div class="gc-tools"><button type="button" class="gc-tg" data-v="home">← 回主畫面</button></div>`; }
function cdText() { const e = Date.parse(CFG.pools.xmas.endAt), d = e - Date.now(); if (d <= 0) return '活動已結束'; const D = Math.floor(d / 864e5), H = Math.floor(d / 36e5) % 24, M = Math.floor(d / 6e4) % 60, S = Math.floor(d / 1e3) % 60; return `⏳ 剩 ${D} 天 ${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}:${String(S).padStart(2, '0')}（至 12/30）`; }
/* 聖誕主視覺橫幅：圖上沒有字，標題用網頁文字疊上去（英、日兩版共用同一張圖）。活動結束就不顯示；圖載入失敗自動收掉 */
const showH = () => xmasOn() ? `<div class="gc-show"><img src="${BASE}assets/xmas/showdown-landscape.jpg" width="1920" height="1080" decoding="sync" alt="洛倫與福德在聖誕雪夜對決，夥伴們在後面應援" onerror="this.parentNode.remove()"><p><b>詞窮必敗</b><span lang="ja">クリスマス対決</span></p></div>` : '';
function poolH(key) { const pool = CFG.pools[key], P = G().pity[key], soft = pool.pity.find(p => p.kind === 'soft'), hard = pool.pity.find(p => p.kind === 'hard'), on = key !== 'xmas' || xmasOn(), t = G().ticket;
  return `${key === 'xmas' ? showH() + `<p class="gc-sub gc-cdl" style="opacity:1"><span class="gc-cd" id="gcCd">${cdText()}</span></p>` : '<p class="gc-sub">常駐獎池・角色、碎片、鑽石、頭像框</p>'}
  ${wheelH(key)}
  <div class="gc-btns"><button type="button" class="gc-btn" data-pull="1"${!on || spinning || t < 1 ? ' disabled' : ''}>單抽<small>${tIco()}×1</small></button><button type="button" class="gc-btn ten" data-pull="10"${!on || spinning || t < 10 ? ' disabled' : ''}>十連抽<small>${tIco()}×10</small></button></div>
  ${t < 1 ? `<p class="gc-sub" style="opacity:1">抽獎券不夠：到「🏪 兌換商店」用 💎 ${CFG.tickets.buy_with_diamond.price} 換 1 張，或去完成每日任務</p>` : ''}
  <div class="gc-pity"><div>小保底 ${Math.max(0, soft.every - P.soft)} 抽內<div class="gc-pbar"><i style="width:${P.soft / soft.every * 100}%"></i></div></div><div>大保底 ${Math.max(0, hard.every - P.hard)} 抽內<div class="gc-pbar"><i style="width:${P.hard / hard.every * 100}%"></i></div></div></div>
  ${key === 'xmas' ? skinsH() : ''}
  <details class="gc-rates"><summary>機率與保底說明 ▾</summary><table>${pool.items.map(x => `<tr><td><span class="gc-ri">${itemIco(x)}</span> ${esc(x.name)}${x.dup ? `<br><small style="opacity:.7">重複：${Object.entries(x.dup).map(([k, v]) => k === 'diamond' ? '💎 ' + v : fragName(k) + ' ×' + v).join('')}</small>` : ''}</td><td>${RN[x.rarity]}</td><td>${x.pct}%</td></tr>`).join('')}</table><p style="margin:6px 0 0">${pool.pity.map(p => '・' + esc(p.note)).join('<br>')}</p></details>`; }
// 已擁有的聖誕造型：換上／卸下（對戰與主畫面的角色會改用聖誕造型）
function skinsH() { const g = G(); if (!g.skins.length) return '';
  return `<div class="gc-note"><b>我的聖誕永久造型</b><div class="gc-skins">${g.skins.map(id => { const h = id.slice(5), on = !!g.skinOn[h];
    return `<button type="button" class="gc-item" data-skin="${id}"><span class="ic">${skinArt(id, 'idle')}</span><span class="nm">${esc(CFG.cosmetics[id].name)}</span><span class="pr">${on ? '✓ 使用中・點一下卸下' : '點一下換上'}${ownList('h').includes(h) ? '' : '<br>（要先擁有角色）'}</span></button>`; }).join('')}</div></div>`; }
function shopH() { const s = st(), g = G(), tp = CFG.tickets.buy_with_diamond.price;
  if (pick) { const x = CFG.exchange.find(e => e.id === pick), un = CFG.heroTier[x.give.tier].filter(h => !owns(h));
    return `<p class="gc-sub" style="opacity:1">選 1 隻${x.give.tier === 'legend' ? '傳說' : '史詩'}角色</p><div class="gc-shop">${un.map(h => `<button type="button" class="gc-item" data-pickh="${h}"><span class="ic">${heroArt(h)}</span><span class="nm">${esc(heroName(h))}</span></button>`).join('') || '<p class="gc-sub">這一級的角色你都有了</p>'}</div><div class="gc-btns"><button type="button" class="gc-tg" data-pickh="">← 返回</button></div>`; }
  return `<p class="gc-sub">用碎片或鑽石換獎品</p>${ticketBuyH()}<div class="gc-shop">${CFG.exchange.filter(x => !x.give.ticket).map(x => { const [k, v] = Object.entries(x.cost)[0], have = k === 'diamond' ? (s.dia || 0) : g.frag[k.slice(5)], ok = have >= v,
    done = x.give.type === 'skin' ? owns(x.give.id) : x.give.type === 'hero' ? !CFG.heroTier[x.give.tier].some(h => !owns(h)) : false,
    art = x.give.type === 'skin' ? skinArt(x.give.id) : x.give.ticket ? tIco() : x.give.type === 'hero' ? fragIco('frag_' + x.give.tier) : '';
    return `<button type="button" class="gc-item" data-ex="${x.id}"${ok && !done ? '' : ' disabled'}><span class="ic">${art || x.icon}</span><span class="nm">${esc(x.name)}</span><span class="pr${ok ? '' : ' no'}">${done ? '✓ 已擁有' : k === 'diamond' ? `💎 ${v} 換 1 張` : `${fragIco(k)} ${have}/${v}`}</span></button>`; }).join('')}</div>
  ${rulesH()}<div class="gc-note" hidden><b>抽獎券怎麼拿</b><br>・每日任務每完成 1 項：必得 1 張<br>・對戰、測驗關卡、錯題關卡、背單字 10 個：每完成 1 場 20% 掉 1 張（沒有每日上限）<br>・💎 ${tp} 鑽石換 1 張</div>`; }
// 抽獎券：×1／×10 一次買（鑽石不夠就反灰並顯示還差多少）
function rulesH() { const td = API().today(), used = freeUsed(td), mx = FREE_MAX(), T = CFG.tickets, L = T.login_streak || {};
  return `<div class="gc-note gc-rules"><b>🎟️ 抽獎券怎麼拿</b>
  <div class="gc-free"><span>今日免費抽獎券：<b>${Math.min(used, mx)} / ${mx}</b> 張</span><div class="gc-pbar"><i style="width:${Math.min(100, used / mx * 100)}%"></i></div></div>
  <ol><li><b>遊玩掉落</b>：對戰、測驗關卡、錯題關卡、背單字 10 個，每完成 1 次有 ${Math.round(T.drop_on_finish.chance * 100)}% 機率掉 1 張</li>
  <li><b>每日任務</b>：每完成 1 項得 ${T.daily_quest.per || 2} 張</li>
  <li><b>連續登入</b>（7 天一輪）：第 1、3、5 天 ${L.odd || 5} 張；第 2、4、6 天 ${L.even || 10} 張；第 7 天 ${L.day7 || 20} 張</li>
  <li><b>好友送禮</b>：每位好友每天可以送你 1 張，每天最多收 10 張</li>
  <li><b>鑽石購買</b>：💎 ${T.buy_with_diamond.price} 換 1 張</li></ol>
  <p>前四種每天最多 <b>${mx} 張</b>（00:00 重置），超過的不會發（好友送的會排隊，隔天自動補發）；<b>鑽石購買不算在上限裡</b>，也不會被擋。</p></div>`; }
function ticketBuyH() { const s = st(), tp = CFG.tickets.buy_with_diamond.price, d = s.dia || 0;
  return `<div class="gc-tbuy"><span class="ic">${tIco()}</span><div class="gc-tbt"><b>抽獎券</b><small>擁有 ${G().ticket} 張・💎 ${d}</small></div>${[1, 10].map(n => { const c = tp * n, ok = d >= c;
    return `<button type="button" class="gc-btn${n > 1 ? ' ten' : ''}" data-tbuy="${n}"${ok ? '' : ' disabled'} aria-label="用 ${c} 鑽石買 ${n} 張抽獎券">×${n}<small>💎 ${c}</small>${ok ? '' : `<em>還差 ${c - d}</em>`}</button>`; }).join('')}</div>`; }
function buyTickets(n) { const s = st(), g = G(), c = CFG.tickets.buy_with_diamond.price * n;
  if (!(n === 1 || n === 10) || (s.dia || 0) < c) { try { API().toast(`鑽石不夠，還差 ${c - (s.dia || 0)} 顆`); } catch (e) {} draw(); return; }
  s.dia -= c; g.ticket += n;                                         // 扣鑽石和加券在同一步完成，再一起存檔
  commit(); draw(); okBox('購買成功', tIco(), `抽獎券 ×${n}（💎 -${c}）`); }
function view() { return `<div class="gc" id="gc"><div class="gc-snow" aria-hidden="true"></div><div id="gcBody"></div></div><div class="gc-modal" id="gcModal" hidden role="dialog" aria-modal="true" aria-label="抽獎結果"><div class="gc-box" id="gcBox"></div></div>`; }
function draw() { const g = $('gc'); if (!g) return; g.classList.toggle('gc-xmas', tab === 'xmas'); g.classList.toggle('spinning', spinning);
  if (tab === 'xmas' && !xmasOn()) tab = window.HX_SLOT ? 'skin' : 'normal';   // 聖誕活動結束：分頁收掉
  if (window.HX_SLOT && tab === 'normal') tab = 'skin';            // 一般轉盤已併進幸運拉霸（skin-slot.js）
  $('gcBody').innerHTML = `<div class="gc-tabs" role="tablist">${[...(window.HX_SLOT ? [['skin', '🎰 幸運拉霸']] : [['normal', '🎡 一般抽獎']]), ...(xmasOn() ? [['xmas', '🎄 聖誕限定']] : []), ['shop', '🏪 兌換商店']].map(([k, t]) => `<button type="button" role="tab" class="gc-tab${tab === k ? ' on' : ''}" data-t="${k}" aria-selected="${tab === k}">${t}</button>`).join('')}</div>${tab === 'skin' && window.HX_SLOT ? HX_SLOT.html() : barH() + (tab === 'shop' ? shopH() : poolH(tab === 'skin' ? 'normal' : tab))}`; }
setInterval(() => { const c = $('gcCd'); if (c) c.textContent = cdText(); }, 1000);
function commit() { try { API().save(); API().header(); } catch (e) {} }

/* ---------- 轉動：加速→減速停在結果扇形；喀噠聲跟著實際轉速 ---------- */
function angleOf(el) { const m = getComputedStyle(el).transform; if (!m || m === 'none') return 0; const v = m.match(/matrix\(([^)]+)\)/); if (!v) return 0; const [a, b] = v[1].split(',').map(Number); return (Math.atan2(b, a) * 180 / Math.PI + 360) % 360; }
function spinTo(key, itemId, done) { const it = CFG.pools[key].items, n = it.length, seg = 360 / n, i = it.findIndex(x => x.id === itemId), w = $('gcWheel');
  const jitter = (Math.random() - .5) * seg * .6, target = 360 - (i * seg + seg / 2) - jitter, cur = rot[key], base = cur - (cur % 360);
  rot[key] = base + 360 * 6 + ((target % 360) + 360) % 360;
  if (!w || skip()) { if (w) { w.classList.add('gc-nospin'); w.style.transform = `rotate(${rot[key]}deg)`; } done(); return; }
  w.classList.remove('gc-nospin'); void w.offsetWidth; w.style.transform = `rotate(${rot[key]}deg)`;
  let fin = false, last = angleOf(w), acc = 0, lastSeg = 0, lastT = 0;
  const loop = t => { if (fin) return; const a = angleOf(w); let d = a - last; if (d < -180) d += 360; if (d > 180) d -= 360; if (d > 0) acc += d; last = a; const s = Math.floor(acc / seg); if (s !== lastSeg && t - lastT > 28) { lastSeg = s; lastT = t; SFX.tick(); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  const end = () => { if (fin) return; fin = true; done(); }; w.addEventListener('transitionend', end, { once: true }); setTimeout(end, 5200); }
function pull(n) { const key = tab, g = G(); if (spinning || g.ticket < n || (key === 'xmas' && !xmasOn())) return;
  g.ticket -= n; g.pulls = (g.pulls || 0) + n; const res = []; for (let i = 0; i < n; i++) res.push(pullOne(key)); commit();
  const top = res.reduce((a, b) => RK[b.item.rarity] > RK[a.item.rarity] ? b : a); spinning = true; draw();
  const hub = $('gcHub'); if (hub) hub.classList.add('go');
  spinTo(key, top.item.id, () => { spinning = false; draw(); showRes(res, n); }); }
function sparks() { let h = ''; for (let i = 0; i < 10; i++) { const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 50; h += `<i class="gc-spark" style="left:${30 + Math.random() * 40}%;top:${30 + Math.random() * 40}%;--dx:${(Math.cos(a) * d).toFixed(0)}px;--dy:${(Math.sin(a) * d).toFixed(0)}px;animation-delay:${(Math.random() * 1.4).toFixed(2)}s"></i>`; } return h; }
function showRes(res, n) { const top = res.reduce((a, b) => RK[b.item.rarity] > RK[a.item.rarity] ? b : a).item.rarity, cls = ['common', 'rare', 'epic', 'legend'][RK[top]];
  (SFX[top] || SFX.common)();
  $('gcBox').className = 'gc-box ' + cls;
  $('gcBox').innerHTML = `<h3>${n > 1 ? '十連抽結果' : '恭喜獲得！'}</h3><div class="gc-grid${n === 1 ? ' one' : ''}">${res.map((r, i) => `<div class="gc-card r-${r.item.rarity}" style="animation-delay:${skip() ? 0 : i * .07}s"><span class="ic">${r.ic}</span><span class="nm">${esc(r.nm)}</span><span class="rt">${RN[r.item.rarity]}${r.tag ? '・' + r.tag : ''}</span>${r.dup ? `<span class="dp">${esc(r.dup)}</span>` : ''}${r.bag ? '<span class="dp">🎒 放進背包</span>' : ''}${RK[r.item.rarity] >= 3 ? sparks() : ''}</div>`).join('')}</div>${bagBtn(res.some(r => r.bag))}<button type="button" class="gc-ok" id="gcOk">好耶！</button>`;
  $('gcModal').hidden = false; $('gcOk').focus();
  showNew(res.filter(r => r.got).map(r => prize(r.got.k, r.got.id, { name: r.nm, rar: r.item.rarity, tag: r.tag, bag: r.bag }))); }
function okBox(title, ic, nm) { SFX.rare(); $('gcBox').className = 'gc-box epic'; $('gcBox').innerHTML = `<h3>${esc(title)}</h3><div class="gc-grid one"><div class="gc-card r-epic"><span class="ic">${ic}</span><span class="nm">${esc(nm)}</span></div></div><button type="button" class="gc-ok" id="gcOk">好</button>`; $('gcModal').hidden = false; }
function exchange(id) { const x = CFG.exchange.find(e => e.id === id); if (!x) return; const [k, v] = Object.entries(x.cost)[0], s = st(), g = G();
  const have = k === 'diamond' ? (s.dia || 0) : g.frag[k.slice(5)]; if (have < v) return;
  if (x.give.type === 'hero') { pick = id; draw(); return; }
  if (x.give.type === 'skin' && owns(x.give.id)) return;
  if (k === 'diamond') s.dia -= v; else g.frag[k.slice(5)] -= v;
  let ic = x.icon; if (x.give.ticket) { g.ticket += x.give.ticket; ic = tIco(); }
  if (x.give.type === 'skin') { grant(x.give.id); ic = skinArt(x.give.id); }
  commit(); draw(); okBox('兌換成功', ic, x.name);
  if (x.give.type === 'skin') showNew([prize('skin', x.give.id, { name: x.name })]); }
function pickHero(h) { const x = CFG.exchange.find(e => e.id === pick); pick = ''; if (!h || !x) { draw(); return; }
  const [k, v] = Object.entries(x.cost)[0], g = G(); if (owns(h) || g.frag[k.slice(5)] < v) { draw(); return; }
  g.frag[k.slice(5)] -= v; grant(h); commit(); draw(); okBox('兌換成功', heroArt(h), heroName(h)); showNew([prize('hero', h)]); }

document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#gc button,#gcModal button'); if (!t) return;
  SFX.click();
  if (t.dataset.t && !spinning) { tab = t.dataset.t; pick = ''; draw(); return; }
  if (t.dataset.pull) { pull(+t.dataset.pull); return; }
  if (t.dataset.ex) { exchange(t.dataset.ex); return; }
  if (t.dataset.tbuy) { buyTickets(+t.dataset.tbuy); return; }
  if (t.dataset.pickh != null) { pickHero(t.dataset.pickh); return; }
  if (t.dataset.skin) { const h = t.dataset.skin.slice(5), g = G(); g.skinOn[h] = !g.skinOn[h]; commit(); draw(); return; }
  if (t.id === 'gcSkip') { try { localStorage.setItem('gcSkip', skip() ? '0' : '1'); } catch (er) {} draw(); return; }
  if (t.id === 'gcOk') { $('gcModal').hidden = true; draw(); return; } });
document.addEventListener('keydown', e => { const m = $('gcModal'); if (e.key === 'Escape' && m && !m.hidden) { m.hidden = true; draw(); } });

/* ---------- 抽獎券掉落：比對今天的完成次數（每日任務、對戰、測驗關卡、錯題關卡、每背 10 個字） ---------- */
/* ---------- 每日免費抽獎券上限：遊玩掉落＋每日任務＋登入獎勵＋好友送禮，每天最多 50 張（跨日重置）；鑽石購買不算 ---------- */
const FREE_MAX = () => ((CFG.tickets.daily_free_cap || {}).max) || 50;
function freeUsed(td) { const g = G(); if (!g.free || g.free.d !== td) g.free = { d: td, n: 0 }; return g.free.n; }
function freeGive(n, td) { const g = G(), used = freeUsed(td), give = Math.max(0, Math.min(n, FREE_MAX() - used)); g.free.n += give; g.ticket += give; return give; }
function giftTicket(n) { const a = API(); if (!a || !a.st()) return 0; return freeGive(Math.max(0, Math.floor(Number(n) || 0)), a.today()); }   // 好友送禮用（HX_GACHA.give）：同樣算進每日免費上限。名字不能叫 give，會蓋掉上面抽獎發獎用的 give()
function loginTickets(c) { const L = CFG.tickets.login_streak || { odd: 5, even: 10, day7: 20 }; return c === 7 ? L.day7 : c % 2 ? L.odd : L.even; }
/* ---------- 一次性補發：12/23 13:44～12/25 轉盤只扣券沒發獎（發獎函式被同名函式蓋掉），每抽退 1 張券 ----------
   g.fixAt＝修好當下累計抽過幾次（G() 第一次載入新版時記下）；g.fixPaid＝已補張數。兩個都跟券一起放在 st.gacha，雲端合併時整份一起走，所以不會重複發。
   登入中要等雲端存檔讀完；對戰、劇情、新手引導、轉盤轉動中先不跳。補發不算進每日免費 50 張上限 */
let fixT = 0;
function payFix() { const a = API(), X = (window.HX_DAPI || {}).x, g0 = a && a.st() && a.st().gacha; if (!X || $('gcFix')) return;
  if (X.wait() || X.view() === 'battle' || X.xb() || spinning || (window.HX_OB && HX_OB.on) || (window.HX_VN && HX_VN.on) || ($('gcModal') && !$('gcModal').hidden)) {
    if (g0 && g0.fixPaid == null && (g0.fixAt == null ? g0.pulls : g0.fixAt) > 0 || X.wait()) { clearTimeout(fixT); fixT = setTimeout(payFix, 1500); } return; }   // 還不能跳就等一下再看；雲端讀完不一定會重畫，所以自己檢查
  const g = G(), n = Math.floor(Number(g.fixAt) || 0); if (g.fixPaid != null || n < 1) return;
  g.fixPaid = n; g.ticket += n; commit();
  const m = document.createElement('div'); m.className = 'gc-modal'; m.id = 'gcFix'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'gcFixT');
  m.innerHTML = `<div class="gc-box epic"><h3 id="gcFixT">抽獎券補發</h3><div class="gc-grid one"><div class="gc-card r-epic"><span class="ic">${tIco()}</span><span class="nm">抽獎券 +${n}</span></div></div><p style="margin:12px 4px 0;font-size:15px;line-height:1.7">12/23～12/25 轉盤出錯，抽了卻沒拿到獎品，很抱歉！<br>你抽過的 <b>${n}</b> 次已全部退回抽獎券，<b>已經放進你的帳號</b>。</p><button type="button" class="gc-ok">收下</button></div>`;
  const close = () => { m.remove(); document.removeEventListener('keydown', key, true); if (a.render) a.render(); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  m.querySelector('.gc-ok').onclick = close; document.addEventListener('keydown', key, true); document.body.append(m); m.querySelector('.gc-ok').focus(); }
function tick() { const a = API(); if (!a || !a.st()) return; const s = st(); if (!s.nick && !(a.nick && a.nick())) return;
  payFix();
  const d = a.day() || {}, td = a.today(), g = G(), qd = s.qDia && s.qDia.d === td ? (s.qDia.got || []).length : 0;
  const now = { quest: qd, battle: d.battle || 0, qzc: d.qzc || 0, wqz: d.wqz || 0, w10: Math.floor(((d.new || 0) + (d.rev || 0)) / 10) };
  const first = !g.seen; if (first || g.seen.d !== td) g.seen = { d: td, quest: 0, battle: 0, qzc: 0, wqz: 0, w10: 0, ...(first ? now : {}) };
  let quest = 0, drops = 0, login = 0; const ch = CFG.tickets.drop_on_finish.chance;
  if (now.quest > g.seen.quest) quest = (now.quest - g.seen.quest) * (CFG.tickets.daily_quest.per || 2);
  for (const k of ['battle', 'qzc', 'wqz', 'w10']) for (let i = g.seen[k]; i < now[k]; i++) if (Math.random() < ch) drops++;
  const L = s.login || {}, c = L.last === td && L.n ? (L.n - 1) % 7 + 1 : 0;
  if (c && g.lgD !== td) { g.lgD = td; login = loginTickets(c); }
  const changed = Object.keys(now).some(k => now[k] !== g.seen[k]);
  if (!changed && !login) return;
  Object.assign(g.seen, now);
  const want = login + quest + drops, gl = freeGive(login, td), gq = freeGive(quest, td), gd = freeGive(drops, td), capped = gl + gq + gd < want;
  if (want) setTimeout(() => { try {
    if (gl) a.pop('🎟️', `抽獎券 +${gl}`, `連續登入第 ${c} 天${c === 7 ? '・一輪完成！' : ''}`);
    if (gq) a.pop('🎟️', `抽獎券 +${gq}`, '完成每日任務');
    if (gd) a.pop('🎟️', `幸運掉落！抽獎券 +${gd}`, '完成一場遊玩，抽獎券掉出來了');
    if (capped) a.pop('🎟️', `今日免費抽獎券已達上限 ${FREE_MAX()} 張`, '明天 00:00 重置；用鑽石購買不受限制');
  } catch (e) {} }, 1200);
  a.save(); }

/* ---------- 聖誕造型套進角色圖：只換自己目前裝備的角色（對手、機器人不換） ---------- */
const A0 = window.HX_ART;
if (A0 && window.HX_XSKIN) window.HX_ART = function (H, kind, mode, bot, hk, ov) {
  try { const a = API(), s = a && a.st(); if (s && s.gacha && hk && !ov && kind === 'l' && s.eq && s.eq.h === hk && s.gacha.skinOn && s.gacha.skinOn[hk] && s.gacha.skins.includes('xmas_' + hk)) { const v = HX_XSKIN('xmas_' + hk, (a.anim && a.anim()) || 'idle'); if (v) return v; } } catch (e) {}
  return A0.apply(this, arguments); };

const setSkip = v => { try { localStorage.setItem('gcSkip', v ? '1' : '0'); } catch (e) {} };
/* core：給 skin-slot.js、hero-bag.js 共用的零件 */
window.HX_GACHA = { xmasOn, core: { owns, grant, baseCos, addDup, dupText, heroName, heroArt, skinArt, bagChip, bagBtn, cos: id => { const c = CFG.cosmetics[id]; if (c) return c; const b = baseCos().find(x => x[0] === id); return b ? { name: b[1], icon: b[2] } : null; }, G, commit, draw, skip, setSkip, esc, sfx: SFX, ok: okBox, spin: v => { spinning = v; }, icon: k => k === 'ticket' ? tIco() : fragIco(k) }, give: giftTicket, freeMax: FREE_MAX, free: n => freeGive(Math.max(0, n | 0), API().today()), freeLeft: () => Math.max(0, FREE_MAX() - freeUsed(API().today())), open: t => { tab = t; pick = ''; }, tier: t => (CFG.heroTier[t] || []).slice(), frag: () => G().frag, view, draw, tick, icon: k => k === 'ticket' ? tIco() : fragIco(k), regCos };
try { if (API()) { regCos(); if (typeof render === 'function') render(); } } catch (e) {}
/* 網址的 #xmas 不再自動打開轉盤：一律先進原本的登入／新手／主畫面，要從「抽獎 → 聖誕限定」進去 */
})();
