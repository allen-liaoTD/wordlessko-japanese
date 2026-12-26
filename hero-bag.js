/* 詞窮必敗・勇者背包：抽到的角色、造型、體驗卡、補給包、頭像外框先放這裡，按「使用」才生效
   存檔 st.bag（本機＋雲端同一份 JSON，不需要 SQL）：
     it＝{編號:{k,id,t,dup}} 還沒用的物品；used＝{編號:時間} 已使用的記號
     on＝{編號:'xp'|'pot'} 已啟動、等下一場的補給包；off＝{編號:時間} 用掉的補給包
   雲端合併時這幾個表都取聯集，再用 used／off 扣掉，所以兩台裝置抽的都在，用過的也不會跑回來。
   st.sktr＝{造型代號:到期時間}：1 日體驗卡
   種類 k：hero 角色、skin 傳說造型、xskin 聖誕永久造型、cos 頭像／外框／背景、trial 體驗卡、xp 經驗補給、pot 藥水補給 */
(function () {
'use strict';
const A = () => window.HX_GAPI, C = () => HX_GACHA.core, K = () => A().skin, $ = i => document.getElementById(i), esc = s => C().esc(s);
const KEEP = 90 * 864e5, DAY = 864e5;
let pick = '', msg = null;
function S() { const s = A().st(); if (!s.bag || typeof s.bag !== 'object') s.bag = {}; const b = s.bag; for (const k of ['it', 'used', 'on', 'off']) if (!b[k] || typeof b[k] !== 'object') b[k] = {};
  for (const u in b.used) { if (b.it[u]) delete b.it[u]; if (Date.now() - b.used[u] > KEEP) delete b.used[u]; }
  for (const u in b.off) { if (b.on[u]) delete b.on[u]; if (Date.now() - b.off[u] > KEEP) delete b.off[u]; } return b; }
const list = () => Object.entries(S().it).map(([u, x]) => ({ u, ...x })).sort((a, b) => (b.t || 0) - (a.t || 0));
const add = x => { const u = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); S().it[u] = { ...x, t: Date.now() }; return u; };
const has = id => Object.values(S().it).some(x => x.id === id);
const buff = k => Object.keys(S().on).find(u => S().on[u] === k) || '';
const PACK = { xp: ['經驗補給包', '📘', '打電腦時自動生效：那場 XP ×1.5'], pot: ['藥水補給包', '🧪', '打電腦時自動生效：那場多 1 瓶回血藥水'] };
const cosOf = id => { const c = C().cos(id); return c || { name: id, icon: '🖼️' }; };
const name = x => x.k === 'hero' ? C().heroName(x.id) : x.k === 'skin' ? K().name(x.id) : x.k === 'trial' ? '傳說造型 1 日體驗卡' : PACK[x.k] ? PACK[x.k][0] : cosOf(x.id).name;
const icon = x => x.k === 'hero' ? C().heroArt(x.id) : x.k === 'skin' ? K().svg(K().items()[x.id].hk || K().cur(), x.id, 'idle') : x.k === 'xskin' ? C().skinArt(x.id, 'idle') : x.k === 'trial' ? '🎫' : PACK[x.k] ? PACK[x.k][1] : cosOf(x.id).icon;
const owned = x => x.k === 'skin' ? K().own(x.id) : x.id ? C().owns(x.id) : false;
const dupT = x => x.k === 'skin' ? `${HX_SLOT.CFG.dup} 片傳說碎片` : C().dupText(x.dup);
const desc = x => x.k === 'trial' ? '選一套傳說造型試穿 24 小時' : PACK[x.k] ? PACK[x.k][2] : owned(x) ? `已擁有，使用後換成 ${dupT(x)}` : x.k === 'hero' ? '使用後永久擁有這隻角色' : x.k === 'cos' ? '使用後可以在個人造型換上' : x.k === 'skin' && (K().items()[x.id] || {}).shared ? '使用後全部角色都能穿（買 1 送全角色）' : '使用後永久擁有這套造型';
const valid = x => x.k === 'trial' || !!PACK[x.k] || !!x.id && (x.k !== 'skin' || !!K().items()[x.id]);

function use(u, arg) {
  const x = S().it[u]; if (!x) return; let t = '', ic = icon(x), h = '使用成功！';
  if (PACK[x.k]) { if (buff(x.k)) { A().toast(`已經有一個${PACK[x.k][0]}在等下一場了`); return; } S().on[u] = x.k; h = '已啟動！'; t = PACK[x.k][2]; }
  else if (x.k === 'trial') { if (!arg) { pick = u; paint(); return; }
    const st = A().st(), it = K().items()[arg]; if (!it || it.rar !== 'legend' || K().own(arg) || !K().can(it.hk)) return;
    st.sktr = { ...(st.sktr || {}), [arg]: Math.max(Date.now(), Number((st.sktr || {})[arg]) || 0) + DAY }; pick = ''; K().wear(it.hk, arg); ic = K().svg(it.hk, arg, 'win'); h = '開始試穿！'; t = `${K().name(arg)}：24 小時內都能穿，已經幫你換上`; }
  else if (x.k === 'skin') { const r = HX_SLOT.useSkin(x.id); h = r.dup ? '重複了，換成碎片' : '永久擁有！'; const sh = !!K().items()[x.id].shared, hk = K().items()[x.id].hk || K().cur(); t = r.dup ? r.text : `${name(x)}${sh ? '：全部角色都能穿' : ''}${K().can(hk) ? (K().wear(hk, x.id), '，已經幫你換上') : '（要先擁有角色才能穿）'}${r.text ? `。${r.text}` : ''}`; }
  else if (owned(x)) { C().addDup(x.dup); h = '重複了，換成獎勵'; t = `已經擁有「${name(x)}」→ ${dupT(x)}`; }
  else { C().grant(x.id); h = x.k === 'hero' ? '新角色加入！' : '永久擁有！'; t = name(x) + (x.k === 'hero' ? '，到「商店 → 角色」就能出戰' : x.k === 'cos' ? '，到「個人造型」換上' : ''); }
  S().used[u] = Date.now(); delete S().it[u]; C().commit(); C().sfx.epic(); msg = { h, t, ic }; paint(); }

const left = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)); return m >= 60 ? `${Math.floor(m / 60)} 小時 ${m % 60} 分` : `${m} 分`; };
function html() {
  const L = list().filter(valid), G = new Map();                      // 一樣的物品疊在一起
  for (const x of L) { const k = x.k + '|' + (x.id || ''); if (G.has(k)) G.get(k).n++; else G.set(k, { ...x, n: 1 }); }
  const T = Object.entries(A().st().sktr || {}).filter(([k, t]) => t > Date.now() && K().items()[k] && !K().own(k)), on = [...T.map(([k, t]) => `👗 ${esc(K().name(k))} 試穿中，剩 ${left(t - Date.now())}`), ...Object.keys(PACK).filter(buff).map(k => `${PACK[k][1]} ${PACK[k][2]}`)];
  const sec = [['角色', ['hero']], ['造型', ['skin', 'xskin']], ['體驗卡・補給包', ['trial', 'xp', 'pot']], ['頭像・外框・背景', ['cos']]];
  return `<h2>🎒 勇者背包</h2><p class="note" style="margin:0 0 8px">抽到的獎勵會先放在這裡，按「使用」才會生效。不會過期，會跟著帳號存檔。</p>
  ${on.length ? `<div class="banner bagon" style="margin:0 0 8px"><b>進行中</b><br>${on.join('<br>')}</div>` : ''}
  ${L.length ? sec.map(([t, ks]) => { const X = [...G.values()].filter(x => ks.includes(x.k)); return X.length ? `<h3>${t}</h3><div class="goods bagg">${X.map(x => `<div class="good"><span class="bagi">${icon(x)}${x.n > 1 ? `<i>×${x.n}</i>` : ''}</span><span class="nm">${esc(name(x))}</span><span class="note">${esc(desc(x))}</span>${PACK[x.k] ? '<button type="button" class="skb" disabled>⚡ 打電腦時自動生效</button>' : `<button type="button" class="skb slot" data-bag="${x.u}">使用</button>`}</div>`).join('')}</div>` : ''; }).join('') : '<div class="empty"><div class="big">🎒 背包是空的</div><p>去抽獎，獎勵就會放進來。</p></div>'}
  <div class="row" style="justify-content:center;margin-top:14px"><button type="button" data-v="gacha">🎰 去抽獎</button></div>${pick ? pickH() : msg ? msgH() : ''}`; }
function pickH() { const I = K().items(), free = K().free();
  return `<div class="hdet" id="bagDlg" role="dialog" aria-modal="true" aria-label="選一套試穿"><div class="hdb"><button type="button" class="hdx" data-bagx aria-label="關閉">✕</button><h3>選一套試穿 24 小時</h3>${free ? `<p class="note">現在所有造型都限免到 ${free}，建議先留著，活動結束後再用。</p>` : ''}
  <div class="bagp">${HX_SLOT.pool().filter(k => I[k].rar === 'legend' && !K().own(k)).sort((a, b) => K().can(I[b].hk) - K().can(I[a].hk)).map(k => { const ok = K().can(I[k].hk); return `<button type="button" data-bagt="${k}"${ok ? '' : ' disabled'}><span>${K().svg(I[k].hk, k, 'idle')}</span><b>${esc(I[k].name)}</b><small>${ok ? esc(K().who(I[k].hk)) : '🔒 先擁有角色'}</small></button>`; }).join('')}</div></div></div>`; }
const msgH = () => `<div class="hdet" id="bagDlg" role="dialog" aria-modal="true" aria-label="${esc(msg.h)}"><div class="hdb"><div class="hdp">${/^<svg/.test(msg.ic) ? msg.ic : `<span class="bagm">${msg.ic}</span>`}</div><h3>${esc(msg.h)}</h3><p>${esc(msg.t)}</p><button type="button" class="skb own" data-bagx>好</button></div></div>`;
const paint = () => { A().render(); const x = document.querySelector('#bagDlg [data-bagx]'); if (x) x.focus(); };
const close = () => { pick = ''; msg = null; paint(); };
document.addEventListener('click', e => { if (!e.target.closest) return; if (e.target.id === 'bagDlg') { close(); return; } const t = e.target.closest('[data-bag],[data-bagx],[data-bagt]'); if (!t) return;
  if (t.dataset.bagx != null) close(); else if (t.dataset.bagt) use(pick, t.dataset.bagt); else use(t.dataset.bag); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && (pick || msg) && $('bagDlg')) close(); });

/* 補給包：只給打電腦（練習、隨機配對的電腦對手）用；不用進背包按，開戰時自動生效，打完一場才算用掉 */
function arm() { const L = list(), on = [];
  for (const k of Object.keys(PACK)) { if (!buff(k)) { const x = L.find(y => y.k === k); if (!x) continue; S().on[x.u] = k; S().used[x.u] = Date.now(); delete S().it[x.u]; } on.push(`${PACK[k][1]} ${PACK[k][0]}生效：${k === 'xp' ? '這場 XP ×1.5' : '這場多 1 瓶藥水'}`); }
  if (on.length) { C().commit(); A().toast(on.join('・')); } return on.length; }
function spend(k) { const u = buff(k); if (!u) return false; S().off[u] = Date.now(); delete S().on[u]; return true; }
window.HX_BAG = { add, has, list, use, html, name, icon, buff, spend, count: () => list().filter(x => valid(x) && !PACK[x.k]).length, arm, leave: () => { pick = ''; msg = null; } };
try { if (A() && A().home()) A().render(); } catch (e) {}
})();
