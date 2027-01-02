/* 詞窮必敗・幸運拉霸（抽獎頁的主抽獎池「🎰 幸運拉霸」；原本的「一般轉盤」和「造型拉霸」合併成這一個，聖誕限定轉盤另外保留到 12/30）
   - 獎池 10 列（千分比，加總一定是 1000＝100.0%）：傳說造型、傳說角色、史詩角色都「優先給還沒擁有的」
   - 造型＝「傳說專屬造型」（rar==='legend'）＋「共用系列」（rar==='shared'，抽到 1 套＝全部角色都能穿）；季節限定不在這裡
   - 大保底：每 100 抽必出 1 個「沒擁有的」整套造型或傳說角色（拿到新的就重新計算）；心願單已取消（st.gacha.sw 舊資料留著不動）
   - 不重複：整套造型、角色都先從沒擁有的裡面挑；全部拿齊才算重複，直接換鑽石（造型 💎300、傳說角色 💎200、史詩角色 💎80）
   - 停格（從左到右連排）：小獎 [A][B][C] 各不相同、稀有 [A][A][B] 左邊 2 格相同、史詩 [7][7][獎品]、傳說 [7][7][7] 金色 Lucky 7（7 只會從左邊開始）；抽的當下就決定好，重畫也不會變
   - 史詩、傳說：先出現發光的驚喜禮包，連點 3 下（史詩）／5 下（傳說）爆開才看到結果；跳過動畫或系統「減少動態」時直接顯示
   - 存檔都在 st.gacha：sf＝{造型代號:碎片數}、slot＝{hard} 大保底計數。不需要 SQL
   - 整套造型、角色、體驗卡、補給包、頭像／外框先放進勇者背包（hero-bag.js）；碎片、抽獎券、鑽石直接入帳
   - 畫面外框、跳過動畫、結果彈窗沿用 gacha.js；要在 gacha.js、hero-bag.js 後面載入 */
(function () {
'use strict';
const CFG = {
  dia: 30,                                     // 一抽的鑽石價；抽獎券是 1 張一抽
  /* 千分比（整數，加總一定要剛好 1000＝100.0%） */
  items: [
    { id: 'lskin', p: 8, rar: 'legend', name: '傳說造型（優先未擁有）' },
    { id: 'lhero', p: 4, rar: 'legend', name: '傳說角色（優先未擁有）' },
    { id: 'ehero', p: 15, rar: 'epic', name: '史詩角色（優先未擁有）' },
    { id: 'e5', p: 50, rar: 'epic', name: '史詩體驗卡／造型碎片 ×5' },
    { id: 'sf', p: 293, rar: 'common', name: '造型碎片 ×2／×1' },
    { id: 'rv', p: 30, rar: 'rare', name: '復活卡（排位賽輸了免扣分）' },   // 3.0% 從造型碎片扣；發卡交給排位那邊（HX_RK.addCard）
    { id: 'hf', p: 120, rar: 'rare', name: '角色碎片（傳說 ×3／史詩 ×5）' },
    { id: 'ticket', p: 150, rar: 'common', name: '抽獎券 ×1～×2' },
    { id: 'pack', p: 150, rar: 'rare', name: 'PvE 補給包（經驗／藥水）' },
    { id: 'cos', p: 110, rar: 'rare', name: '頭像／外框' },
    { id: 'dia', p: 70, rar: 'common', name: '鑽石 20～50' }],
  sf2: .25,                                    // 造型碎片：25% 是 ×2（稀有），其餘 ×1
  hard: 100,                                   // 大保底：100 抽內必得 1 個沒擁有的整套造型或傳說角色
  dupDia: { lskin: 300, lhero: 200, ehero: 80 }, // 全部拿齊後再抽到：直接換鑽石
  dup: 30,                                     // 背包裡已擁有的整套 → 換成幾片碎片（舊的背包物品用）
  back: 3,                                     // 沒有造型可以放的碎片，每片換多少鑽石
  taps: { epic: 3, legend: 5 },                // 驚喜禮包要連點幾下
  tease: { one: .3 }                           // 一般獎停格第 1 格放 7 的機率（只影響畫面，不影響獎項）
};
if (CFG.items.reduce((s, x) => s + x.p, 0) !== 1000) console.error('幸運拉霸機率加總不是 100%');
const A = () => window.HX_GAPI, K = () => A().skin, C = () => window.HX_GACHA && HX_GACHA.core, B = () => window.HX_BAG, $ = i => document.getElementById(i);
const pickOf = a => a[Math.floor(Math.random() * a.length)];
const still = () => C().skip() || matchMedia('(prefers-reduced-motion:reduce)').matches;
let busy = false, end = null, last = null, op = null;

function G() { const g = C().G(); if (!g.sf || typeof g.sf !== 'object') g.sf = {}; if (!g.slot || typeof g.slot.hard !== 'number') g.slot = { hard: 0 }; return g; }   // slot 不能每次複製，不然歸零會寫到舊的那份
const need = () => K().need, have = id => Number(G().sf[id]) || 0;
const pool = () => { const I = K().items(); return Object.keys(I).filter(k => I[k].rar === 'legend' || I[k].rar === 'shared'); };
const isAll = id => !!(K().items()[id] || {}).shared;   // 共用系列：1 套全部角色都能穿
const has = id => (/^h\d+$/.test(id) ? C().owns(id) : K().own(id)) || B().has(id);   // 已擁有，或已經在背包裡
const heroes = t => (HX_GACHA.tier(t) || []).filter(h => C().heroName(h) !== h);
const face = (id, s) => K().svg(K().items()[id].hk || K().cur(), id, s || 'idle');
const addDia = n => { const s = A().st(); s.dia = (s.dia || 0) + n; };
/* 復活卡：存在排位賽的 st.rv = { g 累計獲得, u 累計用掉 }（ranked.js），這裡只呼叫它的 HX_RK.addCard(張數)，之後照平常存檔 */
const REVIVE = () => window.HX_RK && typeof HX_RK.addCard === 'function' ? HX_RK.addCard : null;

/* 發 n 片碎片：放進還沒集滿的造型，滿了換下一套；都沒地方放才換鑽石 */
function shards(n) { const got = {}; let d = 0;
  while (n > 0) { const L = pool().filter(k => !has(k) && have(k) < need()); if (!L.length) { d = n * CFG.back; addDia(d); break; }
    const id = pickOf(L), put = Math.min(n, need() - have(id)); G().sf = { ...G().sf, [id]: have(id) + put }; got[id] = (got[id] || 0) + put; n -= put; }
  return { got, dia: d, text: [...Object.entries(got).map(([k, v]) => `${K().name(k)}碎片 ×${v}`), ...(d ? [`💎 ${d}`] : [])].join('、') }; }
/* 背包裡使用整套造型：已擁有 → 30 片碎片；沒擁有 → 永久擁有，原本集到一半的碎片分給其他造型 */
function useSkin(id) {
  if (K().own(id)) return { dup: 1, text: `已經擁有「${K().name(id)}」→ ${shards(CFG.dup).text}` };
  const left = have(id); K().grant(id); if (!left) return { text: '' };
  const f = { ...G().sf }; delete f[id]; G().sf = f; return { text: `原本的 ${left} 片碎片 → ${shards(left).text}` }; }

/* 整套造型／角色：先從沒擁有的挑；全部拿齊 → 直接換鑽石 */
function skinOf(o, newOnly) { const un = pool().filter(k => !has(k));
  if (!un.length) { const id = pickOf(pool()); addDia(CFG.dupDia.lskin); return Object.assign(o, { sid: id, art: face(id), nm: '造型全收集！', dup: `已經全部擁有 → 💎 ${CFG.dupDia.lskin}` }); }
  const id = pickOf(un); B().add({ k: 'skin', id }); G().slot.hard = 0;
  return Object.assign(o, { sid: id, art: face(id), bag: 1, isNew: 1, nm: K().name(id) + (isAll(id) ? '（全角色）' : ''), dup: isAll(id) ? '🎁 買 1 送全角色：全部角色都能穿' : '' }); }
function heroOf(o, t) { const L = heroes(t), un = L.filter(h => !has(h)), k = t === 'legend' ? 'lhero' : 'ehero';
  if (!un.length) { const h = pickOf(L); addDia(CFG.dupDia[k]); return Object.assign(o, { art: C().heroArt(h), nm: C().heroName(h), dup: `已經全部擁有 → 💎 ${CFG.dupDia[k]}` }); }
  const h = pickOf(un); B().add({ k: 'hero', id: h, dup: { diamond: CFG.dupDia[k] } }); if (t === 'legend') G().slot.hard = 0;
  return Object.assign(o, { art: C().heroArt(h), bag: 1, isNew: 1, nm: C().heroName(h), dup: `${t === 'legend' ? '傳說' : '史詩'}角色加入！` }); }

function one() {
  const g = G(), P = g.slot; P.hard++;
  const unS = pool().filter(k => !has(k)), unH = heroes('legend').filter(h => !has(h));
  if (P.hard >= CFG.hard && (unS.length || unH.length)) {          // 大保底：造型和傳說角色都有沒擁有的 → 各一半
    const sk = unS.length && (!unH.length || Math.random() < .5), it = CFG.items[sk ? 0 : 1], o = { it, rar: 'legend', kind: it.id, tag: '大保底' };
    return sk ? skinOf(o) : heroOf(o, 'legend'); }
  let r = Math.random() * 1000; const it = CFG.items.find(x => (r -= x.p) < 0) || CFG.items[4], o = { it, rar: it.rar, kind: it.id, tag: '' };
  if (it.id === 'lskin') return skinOf(o);
  if (it.id === 'lhero') return heroOf(o, 'legend');
  if (it.id === 'ehero') return heroOf(o, 'epic');
  if (it.id === 'e5' && Math.random() < .5) { B().add({ k: 'trial' }); return Object.assign(o, { bag: 1, nm: '傳說造型 1 日體驗卡', art: big('🎫') }); }
  if (it.id === 'rv' && REVIVE()) { REVIVE()(1); return Object.assign(o, { nm: '復活卡 ×1', art: big('🪽'), dup: '排位賽輸了可以免扣分' }); }
  if (it.id === 'rv') o.rar = 'common';
  if (it.id === 'e5' || it.id === 'sf' || it.id === 'rv') { const n = it.id === 'e5' ? 5 : Math.random() < CFG.sf2 ? 2 : 1; if (it.id !== 'e5' && n === 2) o.rar = 'rare';
    const s = shards(n), k = Object.keys(s.got)[0]; return Object.assign(o, { sid: k, art: k ? face(k) : big('💎'), nm: s.text }); }
  if (it.id === 'hf') { const L = Math.random() < .5, d = L ? { frag_legend: 3 } : { frag_epic: 5 }; C().addDup(d); return Object.assign(o, { art: big(C().icon(L ? 'frag_legend' : 'frag_epic')), nm: C().dupText(d) }); }
  if (it.id === 'pack') { const t = pickOf(['xp', 'pot']); B().add({ k: t }); return Object.assign(o, { nm: B().name({ k: t }), art: big(B().icon({ k: t })), dup: '⚡ 打電腦時自動生效' }); }
  if (it.id === 'ticket') { const n = Math.random() < .3 ? 2 : 1; g.ticket += n; return Object.assign(o, { nm: `抽獎券 ×${n}`, art: big(C().icon('ticket')) }); }
  if (it.id === 'dia') { const n = 20 + Math.floor(Math.random() * 31); addDia(n); return Object.assign(o, { nm: `鑽石 ×${n}`, art: big('💎') }); }
  const c = pickOf(C().baseCos()); if (!c || C().owns(c[0]) || B().has(c[0])) { const s = shards(1); return Object.assign(o, { nm: c ? c[1] : '頭像／外框', art: big(c ? c[2] : '🖼️'), dup: `已擁有 → ${s.text}` }); }
  B().add({ k: 'cos', id: c[0] }); return Object.assign(o, { bag: 1, nm: c[1], art: big(c[2]) }); }

function big(x) { return `<i class="sl-pz">${x}</i>`; }
const SEVEN = '<i class="sl-pz sl-7"><svg viewBox="0 0 60 80" aria-label="7"><defs><linearGradient id="sl7g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7c2"/><stop offset=".45" stop-color="#fbbf24"/><stop offset="1" stop-color="#b45309"/></linearGradient></defs><path d="M8 8h44v11L30 74H15l21-52H8z" fill="url(#sl7g)" stroke="#78350f" stroke-width="3.5" stroke-linejoin="round"/><path d="M13 12h33" stroke="#fffbeb" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg></i>';
/* 停格（7 只能從左邊開始）：傳說 [7][7][7]、史詩 [7][7][獎品]、稀有 [A][A][B]、一般 [X][Y][Z]（有時 [7][獎品][Y]） */
const tier = o => o.rar === 'legend' ? 3 : o.rar === 'epic' || o.rar === 'rare' ? 2 : 1, TN = ['', '🙂 小獎・3 格不同', '✨ 中獎・左邊 2 格相同', '🎰 大獎・Lucky 7 連線！'];
const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function cells(o) { const m = o.art, n = tier(o); if (n === 3) return [SEVEN, SEVEN, SEVEN];
  const F = mix([...new Set([...mix(pool().filter(k => k !== o.sid)).slice(0, 4).map(k => face(k)), big('🎫'), big('💎'), big('🧪'), big('🍀')])].filter(x => x !== m));
  if (o.rar === 'epic') return [SEVEN, SEVEN, m];                        // 兩個 7 一定是史詩獎
  if (n === 2) return [m, m, F[0]];                                      // 稀有：不放 7
  return Math.random() < CFG.tease.one ? [SEVEN, m, F[0]] : [m, F[0], F[1]]; }
const label = o => o.rar === 'epic' ? '🎉 史詩獎・兩個 7！' : TN[tier(o)];

function pull(n, by) {
  const g = G(), s = A().st(), c = n * CFG.dia; if (busy || !(n === 1 || n === 10)) return;
  if (by === 'd') { if ((s.dia || 0) < c) { A().toast(`鑽石不夠，還差 ${c - (s.dia || 0)} 顆`); return; } s.dia -= c; }
  else { if (g.ticket < n) { A().toast(`抽獎券不夠，還差 ${n - g.ticket} 張`); return; } g.ticket -= n; }
  g.pulls = (g.pulls || 0) + n; const res = []; for (let i = 0; i < n; i++) res.push(one());
  C().commit();                                                      // 先存檔再播動畫：中途離開也不會少東西
  const O = ['common', 'rare', 'epic', 'legend'], top = res.reduce((a, b) => O.indexOf(b.rar) > O.indexOf(a.rar) ? b : a);
  top.cells = cells(top); last = top; busy = true; C().spin(true);
  const fin = () => { busy = false; C().spin(false); C().draw(); show(res, n, top); };
  const done = () => { if (!end) return; end = null; if (CFG.taps[top.rar] && !still()) { busy = false; C().spin(false); C().draw(); surprise(top, () => show(res, n, top)); } else fin(); };
  end = done; if (still()) { done(); return; }
  C().draw(); spin(top.cells, done); }

function spin(fin, done) {
  const I = pool().sort(() => Math.random() - .5).slice(0, 5).map(k => face(k)).concat(big('🎫'), big('💎'), SEVEN), R = [...document.querySelectorAll('#slot .sl-r')]; if (!R.length) { done(); return; }
  const slow = fin[0] === SEVEN && fin[1] === SEVEN ? 1.1 : 0;          // 前兩格是 7 → 第 3 格慢一點停
  R.forEach((r, i) => { const n = 12 + i * 5, L = Array.from({ length: n }, (_, k) => I[(k + i * 2) % I.length]); L.push(fin[i]);
    r.innerHTML = `<div class="sl-s">${L.map(x => `<span>${x}</span>`).join('')}</div>`; const s = r.firstChild; void s.offsetWidth;
    s.style.transition = `transform ${1.1 + i * .55 + (i === 2 ? slow : 0)}s cubic-bezier(.3,.1,.25,1)`; s.style.transform = `translateY(-${n / (n + 1) * 100}%)`; });
  const t = setInterval(() => { if (end !== done) { clearInterval(t); return; } C().sfx.tick(); }, 110); setTimeout(() => clearInterval(t), 1900 + slow * 1000);
  setTimeout(() => { if (end === done) done(); }, 2450 + slow * 1000); }

/* 驚喜禮包：每點一下震動、旋轉、變大、光暈升級；點滿就爆開 */
const ORB = '<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="slOrbG" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="var(--oc1)"/><stop offset="1" stop-color="var(--oc2)"/></radialGradient></defs><path d="M50 4l11.8 28.6L93 35.4 69 55.6l7.4 30.4L50 69.6 23.6 86l7.4-30.4L7 35.4l31.2-2.8z" fill="url(#slOrbG)" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><circle cx="40" cy="36" r="6" fill="#fff" opacity=".85"/></svg>';
function surprise(top, then) {
  const b = $('gcBox'), m = $('gcModal'); if (!b || !m) { then(); return; }
  const N = CFG.taps[top.rar]; op = { n: 0, N, then, top };
  b.className = 'gc-box sl-ob ' + top.rar;
  b.innerHTML = `<button type="button" class="sl-open r-${top.rar}" id="slOpen" data-slo="1" aria-label="驚喜禮包，連點 ${N} 下打開"><span class="sl-glow"></span><span class="sl-orb" id="slOrb" style="--s:1">${ORB}</span><b>${top.rar === 'legend' ? '傳說級驚喜！' : '史詩級驚喜！'}</b><em>連點螢幕！</em><small id="slLeft">還要 ${N} 下</small></button>`;
  m.hidden = false; C().sfx.rare(); $('slOpen').focus(); }
function tap() { if (!op || op.boom) return; const o = op, el = $('slOrb'), bt = $('slOpen'); o.n++;
  if (el) { el.style.setProperty('--s', (1 + o.n * .13).toFixed(2)); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
  if (bt) bt.dataset.lv = Math.min(5, o.n);
  try { C().sfx.tick(); if (navigator.vibrate) navigator.vibrate(18 + o.n * 8); } catch (e) {}
  const L = $('slLeft'); if (L) L.textContent = o.n < o.N ? `還要 ${o.N - o.n} 下` : '打開了！';
  if (o.n < o.N) return;
  o.boom = 1; if (bt) bt.classList.add('boom'); setTimeout(() => { if (op !== o) return; op = null; o.then(); }, 480); }

function show(res, n, top) {
  const b = $('gcBox'), m = $('gcModal'); if (!b || !m) return; const e = C().esc; C().sfx[top.rar]();
  b.className = 'gc-box ' + top.rar;
  const ready = [...new Set(res.map(o => o.sid).filter(k => k && !has(k) && have(k) >= need()))];
  b.innerHTML = `<h3>${n > 1 ? '十連抽結果' : top.rar === 'legend' ? '大獎！Lucky 7！' : '恭喜獲得！'}</h3><div class="gc-grid${n === 1 ? ' one' : ''}">${res.map((o, i) => `<div class="gc-card r-${o.rar}" style="animation-delay:${still() ? 0 : i * .06}s"><span class="ic">${o.art}</span><span class="nm">${e(o.nm)}</span>${o.tag ? `<span class="rt">${o.tag}</span>` : ''}${o.dup ? `<span class="dp">${e(o.dup)}</span>` : ''}${o.bag ? '<span class="dp">🎒 放進背包</span>' : ''}</div>`).join('')}</div>${ready.length ? `<p class="sl-ready">✨ ${ready.map(k => e(K().name(k))).join('、')} 碎片集滿了，可以合成！</p>` : ''}${C().bagBtn(res.some(o => o.bag))}<button type="button" class="gc-ok" id="gcOk">好耶！</button>`;
  m.hidden = false; $('gcOk').focus();
  if (window.HX_PRIZE) HX_PRIZE.show(res.filter(o => o.isNew).map(o => ({ art: o.sid ? K().svg(K().items()[o.sid].hk || K().cur(), o.sid, 'win') : o.art, name: o.nm, rar: o.rar, tag: o.tag || '新獲得', bag: 1 }))); }

function craft(id) {
  if (!pool().includes(id) || K().own(id) || have(id) < need()) return;
  const f = { ...G().sf }; delete f[id]; G().sf = f; K().grant(id); C().commit();
  if (window.HX_PRIZE) HX_PRIZE.show([{ art: K().svg(K().items()[id].hk || K().cur(), id, 'win'), name: K().name(id), rar: 'legend', tag: '新獲得', sub: '碎片合成完成，已經是你的了' }]); return true; }

function html() {
  const g = G(), s = A().st(), I = K().items(), e = C().esc, d = s.dia || 0, H = Math.min(g.slot.hard, CFG.hard - 1), P = pool(), un = P.some(k => !has(k)) || heroes('legend').some(h => !has(h)), fr = HX_GACHA.frag() || {};
  const ord = k => (has(k) ? 1e4 : 0) - (have(k) >= need() ? 5e3 : 0) - have(k), L = P.sort((a, b) => ord(a) - ord(b));
  const f = last ? last.cells || (last.cells = cells(last)) : L.slice(0, 3).map(k => face(k)), off = c => busy || c ? ' disabled' : '', tot = CFG.items.reduce((a, x) => a + x.p, 0);
  return `<div class="gc-bar"><span class="gc-chip" title="抽獎券">${C().icon('ticket')} ${g.ticket}</span><span class="gc-chip" title="鑽石">💎 ${d}</span><span class="gc-chip" title="傳說通用碎片">${C().icon('frag_legend')} ${fr.legend || 0}</span><span class="gc-chip" title="史詩通用碎片">${C().icon('frag_epic')} ${fr.epic || 0}</span>${C().bagChip()}</div>
  <p class="gc-sub" style="opacity:1">角色、造型、碎片、補給包都在這一池・史詩和傳說要連點打開</p>
  <div id="slot" class="sl${busy ? ' go' : ''}"><div class="sl-w">${f.map(x => `<div class="sl-r"><div class="sl-s"><span>${x}</span></div></div>`).join('')}</div>
  <button type="button" class="sl-skip" data-sl="skip" aria-pressed="${C().skip()}">${busy ? '⏩ 跳過' : `⏩ 跳過動畫：${C().skip() ? '開' : '關'}`}</button></div>${last && !busy ? `<p class="sl-tier t${tier(last)}" id="slTier">${label(last)}</p>` : ''}
  <div class="gc-btns">${[1, 10].map(n => `<button type="button" class="gc-btn${n > 1 ? ' ten' : ''}" data-slp="${n}:t"${off(g.ticket < n)}>${n > 1 ? '十連抽' : '單抽'}<small>${C().icon('ticket')}×${n}</small></button>`).join('')}</div>
  <div class="gc-btns sl-d">${[1, 10].map(n => `<button type="button" class="gc-tg" data-slp="${n}:d"${off(d < n * CFG.dia)}>${n > 1 ? '十連' : '單抽'} 💎 ${n * CFG.dia}</button>`).join('')}</div>
  <div class="gc-pity"><div>${un ? `再 ${CFG.hard - H} 抽內必得 1 個沒擁有的整套造型或傳說角色` : '傳說造型和傳說角色全部到手了！'}<div class="gc-pbar"><i style="width:${un ? H / CFG.hard * 100 : 100}%"></i></div></div></div>
  <h3 class="sl-h" id="slList">🧩 造型碎片（傳說專屬＋共用系列）</h3><p class="gc-sub" style="opacity:1">抽到的造型碎片會放進還沒擁有的造型，每套集滿 ${need()} 片就能合成</p>
  <div class="sl-g">${L.map(k => { const o = K().own(k), b = !o && B().has(k), h = Math.min(have(k), need()), ok = !o && !b && h >= need();
    return `<button type="button" class="sl-c" ${ok ? `data-slc="${k}"` : b ? 'data-v="bag"' : 'aria-disabled="true"'}${o ? ' disabled' : ''}><span class="ic">${face(k)}</span><b>${e(I[k].name)}</b><small>${I[k].shared ? '🎁 買 1 送全角色' : e(K().who(I[k].hk)) + (K().hero(I[k].hk) ? '' : '（未擁有）')}</small>${o ? '<em class="own">✓ 已擁有</em>' : b ? '<em class="ok">🎒 在背包，去使用</em>' : ok ? '<em class="ok">✨ 點我合成</em>' : `<span class="skf"><i style="width:${h / need() * 100}%"></i></span><em>${h} / ${need()}</em>`}</button>`; }).join('')}</div>
  <p class="gc-sub" style="opacity:1">專屬造型要先擁有那隻角色才能穿。</p>
  <details class="gc-rates"><summary>機率與規則 ▾</summary><table>${CFG.items.map(x => `<tr><td>${e(x.name)}</td><td>${(x.p / 10).toFixed(1)}%</td></tr>`).join('')}<tr><td><b>總和</b></td><td><b>${(tot / 10).toFixed(1)}%</b></td></tr></table>
  <p style="margin:6px 0 0">・每 ${CFG.hard} 抽內必得 1 個沒擁有的整套造型或傳說角色；拿到新的就重新計算<br>・傳說造型、傳說角色、史詩角色都先從沒擁有的裡面出；全部拿齊才會重複，直接換成 💎（造型 ${CFG.dupDia.lskin}、傳說角色 ${CFG.dupDia.lhero}、史詩角色 ${CFG.dupDia.ehero}）<br>・造型碎片 ×2 佔這一列的 ${CFG.sf2 * 100}%；史詩體驗卡和造型碎片 ×5 各一半；角色碎片傳說 ×3、史詩 ×5 各一半；抽獎券 ×2 佔 30%<br>・復活卡：排位賽輸了用掉 1 張就不扣分<br>・每套造型集滿 ${need()} 片可以合成；全部集滿後，多的碎片每片換 💎${CFG.back}<br>・抽到已擁有的頭像／外框：換成 1 片造型碎片<br>・停格：傳說 [7][7][7]、史詩 [7][7][獎品]、稀有左邊 2 格相同、一般 3 格不同（有時第 1 格停出 1 個 7，只是效果）<br>・整套造型、角色、體驗卡、補給包、頭像／外框會先放進 🎒 勇者背包</p></details>`; }

document.addEventListener('click', ev => { if (op && ev.target.closest && ev.target.closest('#gcModal')) { tap(); return; }
  const t = ev.target.closest && ev.target.closest('[data-sl],[data-slp],[data-slc],#slot.go'); if (!t || !C()) return; const D = t.dataset;
  if (busy) { if (end && (D.sl === 'skip' || t.id === 'slot')) end(); return; }
  if (D.sl === 'skip') { C().setSkip(!C().skip()); C().draw(); }
  else if (D.slp) { const [n, by] = D.slp.split(':'); pull(+n, by); }
  else if (D.slc && craft(D.slc)) { C().draw(); C().ok('合成成功！', face(D.slc), `${K().name(D.slc)}（到「造型」換上）`); } }, true);
/* 開禮包時按 Esc／Enter：直接打開（不會因為關掉彈窗就看不到結果） */
document.addEventListener('keydown', ev => { if (!op) return; if (ev.key === 'Escape') { ev.stopImmediatePropagation(); ev.preventDefault(); const o = op; op = null; o.then(); } }, true);

window.HX_SLOT = { html, craft, have, wish: () => {}, useSkin, pool, CFG };
})();
