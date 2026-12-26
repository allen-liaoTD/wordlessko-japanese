/* 詞窮必敗・造型拉霸機（抽獎頁的「👗 造型拉霸」分頁）
   - 獎池＝「傳說專屬造型」（rar==='legend'）＋「共用系列」（rar==='shared'，海洋水族館／星光／暗黑／黃金榮耀，抽到 1 套＝全部角色都能穿；也可以用鑽石直購）；季節限定不在這裡
   - 停格：大獎（整套）3 格相同、中獎（史詩／稀有：碎片 ×5、×2、體驗卡、頭像外框、補給包）2 格相同、小獎 1 格主圖案＋2 格不同；抽的當下就決定好，重畫也不會變
   - 存檔都在 st.gacha：sf＝{造型代號:碎片數}、sw＝[心願造型，最多 3 套]、slot＝{hard} 大保底計數。不需要 SQL
   - 整套造型、體驗卡、補給包、頭像／外框先放進勇者背包（hero-bag.js），按「使用」才生效；碎片、抽獎券、鑽石直接入帳
   - 畫面外框、跳過動畫、結果彈窗沿用 gacha.js；要在 gacha.js、hero-bag.js 後面載入 */
(function () {
'use strict';
const CFG = {
  dia: 30,                                     // 一抽的鑽石價；抽獎券是 1 張一抽
  /* 千分比（整數，加總一定要剛好 1000＝100.0%） */
  items: [
    { id: 'full', p: 5, rar: 'legend', name: '整套造型（傳說專屬或共用系列）' },
    { id: 's5', p: 25, n: 5, rar: 'epic', name: '傳說碎片 ×5' },
    { id: 's2', p: 90, n: 2, rar: 'rare', name: '傳說碎片 ×2' },
    { id: 's1', p: 320, n: 1, rar: 'common', name: '傳說碎片 ×1' },
    { id: 'trial', p: 150, rar: 'epic', name: '傳說造型 1 日體驗卡' },
    { id: 'cos', p: 120, rar: 'rare', name: '頭像／外框（一般池）' },
    { id: 'ticket', p: 140, rar: 'common', name: '一般抽獎券 ×1' },
    { id: 'pack', p: 100, rar: 'rare', name: '戰鬥補給包（打電腦用）' },
    { id: 'dia', p: 50, rar: 'common', name: '鑽石小紅包（💎20～50）' }],
  hard: 100,                                   // 大保底：100 抽內必得 1 套沒擁有的整套，優先給心願
  wish: .5, wishMax: 3,                        // 出整套或碎片時，有一半機率先從心願裡挑
  dup: 30,                                     // 已擁有的整套 → 換成幾片碎片
  back: 3                                      // 沒有造型可以放的碎片，每片換多少鑽石
};
if (CFG.items.reduce((s, x) => s + x.p, 0) !== 1000) console.error('造型拉霸機率加總不是 100%');
const A = () => window.HX_GAPI, K = () => A().skin, C = () => window.HX_GACHA && HX_GACHA.core, B = () => window.HX_BAG, $ = i => document.getElementById(i);
const RN = { common: '一般', rare: '稀有', epic: '史詩', legend: '傳說' }, pickOf = a => a[Math.floor(Math.random() * a.length)];
const still = () => C().skip() || matchMedia('(prefers-reduced-motion:reduce)').matches;
let busy = false, end = null, last = null;

function G() { const g = C().G(); if (!g.sf || typeof g.sf !== 'object') g.sf = {}; if (!Array.isArray(g.sw)) g.sw = []; if (!g.slot || typeof g.slot.hard !== 'number') g.slot = { hard: 0 }; return g; }   // slot 不能每次複製，不然歸零會寫到舊的那份
const need = () => K().need, have = id => Number(G().sf[id]) || 0;
const pool = () => { const I = K().items(); return Object.keys(I).filter(k => I[k].rar === 'legend' || I[k].rar === 'shared'); };
const isAll = id => !!(K().items()[id] || {}).shared;   // 共用系列：1 套全部角色都能穿
const has = id => K().own(id) || B().has(id);                      // 已擁有，或整套已經在背包裡
const wishes = () => G().sw.filter(k => pool().includes(k) && !has(k)).slice(0, CFG.wishMax);
const favor = L => { const w = wishes().filter(k => L.includes(k)); return w.length && Math.random() < CFG.wish ? pickOf(w) : pickOf(L); };
const face = (id, s) => K().svg(K().items()[id].hk || K().cur(), id, s || 'idle');
const addDia = n => { const s = A().st(); s.dia = (s.dia || 0) + n; };

/* 發 n 片碎片：放進還沒集滿的造型，滿了換下一套；都沒地方放才換鑽石 */
function shards(n) { const got = {}; let d = 0;
  while (n > 0) { const L = pool().filter(k => !has(k) && have(k) < need()); if (!L.length) { d = n * CFG.back; addDia(d); break; }
    const id = favor(L), put = Math.min(n, need() - have(id)); G().sf = { ...G().sf, [id]: have(id) + put }; got[id] = (got[id] || 0) + put; n -= put; }
  return { got, dia: d, text: [...Object.entries(got).map(([k, v]) => `${K().name(k)}碎片 ×${v}`), ...(d ? [`💎 ${d}`] : [])].join('、') }; }
/* 背包裡使用整套造型：已擁有 → 30 片碎片；沒擁有 → 永久擁有，原本集到一半的碎片分給其他造型 */
function useSkin(id) {
  if (K().own(id)) return { dup: 1, text: `已經擁有「${K().name(id)}」→ ${shards(CFG.dup).text}` };
  const left = have(id); K().grant(id); if (!left) return { text: '' };
  const f = { ...G().sf }; delete f[id]; G().sf = f; return { text: `原本的 ${left} 片碎片 → ${shards(left).text}` }; }

function one() {
  const g = G(), P = g.slot, un = pool().filter(k => !has(k)); P.hard++;
  let it, tag = '', id = '';
  if (P.hard >= CFG.hard && un.length) { const w = wishes(); id = pickOf(w.length ? w : un); it = CFG.items[0]; tag = '大保底'; }
  else { let r = Math.random() * 1000; it = CFG.items.find(x => (r -= x.p) < 0) || CFG.items[3]; if (it.id === 'full') id = favor(pool()); }
  const o = { it, tag, rar: it.rar, kind: it.id };
  if (it.id === 'full') { const dup = has(id); if (!dup) P.hard = 0; B().add({ k: 'skin', id }); return Object.assign(o, { id, bag: 1, nm: K().name(id) + (isAll(id) ? '（全角色）' : ''), dup: dup ? `重複：使用時換 ${CFG.dup} 片碎片` : isAll(id) ? '🎁 買 1 送全角色：全部角色都能穿' : '' }); }
  if (it.n) { const s = shards(it.n), k = Object.keys(s.got)[0]; return Object.assign(o, { id: k, n: k ? s.got[k] : s.dia, nm: s.text, ic: k ? '' : '💎' }); }
  if (it.id === 'trial') { B().add({ k: 'trial' }); return Object.assign(o, { bag: 1, nm: '1 日體驗卡', ic: '🎫' }); }
  if (it.id === 'pack') { const t = pickOf(['xp', 'pot']); B().add({ k: t }); return Object.assign(o, { nm: B().name({ k: t }), ic: B().icon({ k: t }), dup: '⚡ 打電腦時自動生效' }); }
  if (it.id === 'ticket') { g.ticket++; return Object.assign(o, { nm: '抽獎券 ×1', ic: C().icon('ticket') }); }
  if (it.id === 'dia') { const n = 20 + Math.floor(Math.random() * 31); addDia(n); return Object.assign(o, { nm: `鑽石 ×${n}`, ic: '💎' }); }
  const c = pickOf(C().baseCos()); if (!c || C().owns(c[0]) || B().has(c[0])) { const s = shards(1); return Object.assign(o, { nm: c ? c[1] : '頭像／外框', ic: c ? c[2] : '🖼️', dup: `已擁有 → ${s.text}` }); }
  B().add({ k: 'cos', id: c[0] }); return Object.assign(o, { bag: 1, nm: c[1], ic: c[2] }); }

const big = x => `<i class="sl-pz">${x}</i>`;
/* 停格的 3 格：大獎 3 格相同、中獎 2 格相同＋1 格不同、小獎 1 格主圖案＋2 格各不相同 */
const tier = o => o.kind === 'full' ? 3 : o.rar === 'epic' || o.rar === 'rare' ? 2 : 1, TN = ['', '🙂 小獎・1 格', '✨ 中獎・2 格相同', '🎉 大獎・3 格相同'];
const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function cells(o) { const m = o.kind === 'full' || o.id ? face(o.id) : big(o.ic), n = tier(o);
  const F = mix([...new Set([...mix(pool().filter(k => k !== o.id)).slice(0, 4).map(k => face(k)), big('🎫'), big('💎'), big('🧪'), big('🍀')])].filter(x => x !== m));
  return mix(n === 3 ? [m, m, m] : n === 2 ? [m, m, F[0]] : [m, F[0], F[1]]); }

function pull(n, by) {
  const g = G(), s = A().st(), c = n * CFG.dia; if (busy || !(n === 1 || n === 10)) return;
  if (by === 'd') { if ((s.dia || 0) < c) { A().toast(`鑽石不夠，還差 ${c - (s.dia || 0)} 顆`); return; } s.dia -= c; }
  else { if (g.ticket < n) { A().toast(`抽獎券不夠，還差 ${n - g.ticket} 張`); return; } g.ticket -= n; }
  g.pulls = (g.pulls || 0) + n; const res = []; for (let i = 0; i < n; i++) res.push(one());
  C().commit();                                                      // 先存檔再播動畫：中途離開也不會少東西
  const O = ['common', 'rare', 'epic', 'legend'], top = res.reduce((a, b) => O.indexOf(b.rar) > O.indexOf(a.rar) ? b : a);
  top.cells = cells(top); last = top; busy = true; C().spin(true);
  const done = () => { if (!end) return; end = null; busy = false; C().spin(false); C().draw(); show(res, n, top); };
  end = done; if (still()) { done(); return; }
  C().draw(); spin(top.cells, done); }

function spin(fin, done) {
  const I = pool().sort(() => Math.random() - .5).slice(0, 5).map(k => face(k)).concat(big('🎫'), big('💎')), R = [...document.querySelectorAll('#slot .sl-r')]; if (!R.length) { done(); return; }
  R.forEach((r, i) => { const n = 12 + i * 5, L = Array.from({ length: n }, (_, k) => I[(k + i * 2) % I.length]); L.push(fin[i]);
    r.innerHTML = `<div class="sl-s">${L.map(x => `<span>${x}</span>`).join('')}</div>`; const s = r.firstChild; void s.offsetWidth;
    s.style.transition = `transform ${1.1 + i * .55}s cubic-bezier(.3,.1,.25,1)`; s.style.transform = `translateY(-${n / (n + 1) * 100}%)`; });
  const t = setInterval(() => { if (end !== done) { clearInterval(t); return; } C().sfx.tick(); }, 110); setTimeout(() => clearInterval(t), 1900);
  setTimeout(() => { if (end === done) done(); }, 2450); }

function show(res, n, top) {
  const b = $('gcBox'), m = $('gcModal'); if (!b || !m) return; const e = C().esc; C().sfx[top.rar]();
  b.className = 'gc-box ' + top.rar;
  const ready = [...new Set(res.map(o => o.id).filter(k => k && !has(k) && have(k) >= need()))];
  b.innerHTML = `<h3>${n > 1 ? '十連抽結果' : top.kind === 'full' ? '整套造型！' : '恭喜獲得！'}</h3><div class="gc-grid${n === 1 ? ' one' : ''}">${res.map((o, i) => `<div class="gc-card r-${o.rar}" style="animation-delay:${still() ? 0 : i * .06}s"><span class="ic">${o.id ? face(o.id) : o.ic}</span><span class="nm">${e(o.nm)}</span>${o.tag ? `<span class="rt">${o.tag}</span>` : ''}${o.dup ? `<span class="dp">${e(o.dup)}</span>` : ''}${o.bag ? '<span class="dp">🎒 放進背包</span>' : ''}</div>`).join('')}</div>${ready.length ? `<p class="sl-ready">✨ ${ready.map(k => e(K().name(k))).join('、')} 碎片集滿了，可以合成！</p>` : ''}${C().bagBtn(res.some(o => o.bag))}<button type="button" class="gc-ok" id="gcOk">好耶！</button>`;
  m.hidden = false; $('gcOk').focus(); }

function craft(id) {
  if (!pool().includes(id) || K().own(id) || have(id) < need()) return;
  const f = { ...G().sf }; delete f[id]; G().sf = f; G().sw = G().sw.filter(x => x !== id); K().grant(id); C().commit(); return true; }
function wish(id, on) { const g = G(), L = wishes(); if (!pool().includes(id) || has(id)) return;
  if (L.includes(id)) { if (!on) g.sw = L.filter(x => x !== id); }
  else if (L.length >= CFG.wishMax) { A().toast(`心願最多 ${CFG.wishMax} 套，先取消一套再選`); }
  else g.sw = [...L, id]; }

function html() {
  const g = G(), s = A().st(), I = K().items(), e = C().esc, W = wishes(), d = s.dia || 0, H = Math.min(g.slot.hard, CFG.hard - 1), P = pool(), un = P.some(k => !has(k));
  const ord = k => (has(k) ? 1e4 : 0) - (have(k) >= need() ? 5e3 : 0) - (W.includes(k) ? 1e3 : 0) - have(k), L = P.sort((a, b) => ord(a) - ord(b));
  const f = last && (last.id ? I[last.id] : 1) ? last.cells || (last.cells = cells(last)) : L.slice(0, 3).map(k => face(k)), off = c => busy || c ? ' disabled' : '';
  return `<div class="gc-bar"><span class="gc-chip">${C().icon('ticket')} ${g.ticket}</span><span class="gc-chip">💎 ${d}</span>${C().bagChip()}</div>
  <div class="sl-ws">${[0, 1, 2].map(i => W[i] ? `<button type="button" data-slw="${W[i]}" aria-label="取消心願 ${e(I[W[i]].name)}"${off(0)}><span class="ic">${face(W[i])}</span><b>${e(I[W[i]].name)}</b><small>✕ 取消</small></button>` : `<button type="button" class="no" data-sl="pick"${off(!un)}><span class="ic">＋</span><b>選心願</b><small>${i + 1} / ${CFG.wishMax}</small></button>`).join('')}</div>
  <div id="slot" class="sl${busy ? ' go' : ''}"><div class="sl-w">${f.map(x => `<div class="sl-r"><div class="sl-s"><span>${x}</span></div></div>`).join('')}</div>
  <button type="button" class="sl-skip" data-sl="skip" aria-pressed="${C().skip()}">${busy ? '⏩ 跳過' : `⏩ 跳過動畫：${C().skip() ? '開' : '關'}`}</button></div>${last && !busy ? `<p class="sl-tier t${tier(last)}" id="slTier">${TN[tier(last)]}</p>` : ''}
  <div class="gc-btns">${[1, 10].map(n => `<button type="button" class="gc-btn${n > 1 ? ' ten' : ''}" data-slp="${n}:t"${off(g.ticket < n)}>${n > 1 ? '十連抽' : '單抽'}<small>${C().icon('ticket')}×${n}</small></button>`).join('')}</div>
  <div class="gc-btns sl-d">${[1, 10].map(n => `<button type="button" class="gc-tg" data-slp="${n}:d"${off(d < n * CFG.dia)}>${n > 1 ? '十連' : '單抽'} 💎 ${n * CFG.dia}</button>`).join('')}</div>
  <div class="gc-pity"><div>${un ? `再 ${CFG.hard - H} 抽內必得${W.length ? '心願整套' : '一套新造型'}` : '造型全部到手了！'}<div class="gc-pbar"><i style="width:${un ? H / CFG.hard * 100 : 100}%"></i></div></div></div>
  <h3 class="sl-h" id="slList">🧩 造型碎片（傳說專屬＋共用系列）</h3><p class="gc-sub" style="opacity:1">點一下加入心願（最多 ${CFG.wishMax} 套），出碎片和整套時更容易是它們</p>
  <div class="sl-g">${L.map(k => { const o = K().own(k), b = !o && B().has(k), h = Math.min(have(k), need()), ok = !o && !b && h >= need(), w = W.includes(k);
    return `<button type="button" class="sl-c${w ? ' w' : ''}" ${ok ? `data-slc="${k}"` : b ? 'data-v="bag"' : `data-slw="${k}" aria-pressed="${w}"`}${o ? ' disabled' : ''}><span class="ic">${face(k)}</span><b>${w ? '⭐ ' : ''}${e(I[k].name)}</b><small>${I[k].shared ? '🎁 買 1 送全角色' : e(K().who(I[k].hk)) + (K().hero(I[k].hk) ? '' : '（未擁有）')}</small>${o ? '<em class="own">✓ 已擁有</em>' : b ? '<em class="ok">🎒 在背包，去使用</em>' : ok ? '<em class="ok">✨ 點我合成</em>' : `<span class="skf"><i style="width:${h / need() * 100}%"></i></span><em>${h} / ${need()}</em>`}</button>`; }).join('')}</div>
  <p class="gc-sub" style="opacity:1">專屬造型要先擁有那隻角色才能穿。</p>
  <details class="gc-rates"><summary>機率與規則 ▾</summary><table>${CFG.items.map(x => `<tr><td>${e(x.name)}</td><td>${(x.p / 10).toFixed(1)}%</td></tr>`).join('')}<tr><td><b>總和</b></td><td><b>${(CFG.items.reduce((a, x) => a + x.p, 0) / 10).toFixed(1)}%</b></td></tr></table>
  <p style="margin:6px 0 0">・${CFG.hard} 抽內必得 1 套沒擁有的整套造型，有選心願就一定從心願裡出；拿到新的整套後重新計算<br>・出整套或碎片時，有 ${CFG.wish * 100}% 機率先從心願裡挑，其餘平均分配<br>・每套集滿 ${need()} 片可以合成<br>・抽到已擁有的整套：使用時換成 ${CFG.dup} 片碎片，給其他造型<br>・抽到已擁有的頭像／外框：換成 1 片碎片<br>・全部集滿後，多的碎片每片換 💎${CFG.back}<br>・整套造型、體驗卡、補給包、頭像／外框會先放進 🎒 勇者背包</p></details>`; }

document.addEventListener('click', ev => { const t = ev.target.closest && ev.target.closest('[data-sl],[data-slp],[data-slw],[data-slc],#slot.go'); if (!t || !C()) return; const D = t.dataset;
  if (busy) { if (end && (D.sl === 'skip' || t.id === 'slot')) end(); return; }
  if (D.sl === 'skip') { C().setSkip(!C().skip()); C().draw(); }
  else if (D.sl === 'pick') { const x = $('slList'); if (x) window.scrollBy({ top: x.getBoundingClientRect().top - 12, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  else if (D.slp) { const [n, by] = D.slp.split(':'); pull(+n, by); }
  else if (D.slw) { wish(D.slw); C().commit(); C().draw(); }
  else if (D.slc && craft(D.slc)) { C().draw(); C().ok('合成成功！', face(D.slc), `${K().name(D.slc)}（到「造型」換上）`); } });

window.HX_SLOT = { html, craft, have, wish: id => wish(id, true), useSkin, pool, CFG };
})();
