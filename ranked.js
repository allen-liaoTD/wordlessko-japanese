/* 詞窮必敗・排位積分賽（英文版、日文版用同一份檔案，要一起改）
   - 規則：起始 1000 分；贏 +10、輸 -9
       同段位但對手分數較高：贏 +11、輸 -8；對手段位較高：贏 +12、輸 -7
       段位保底：升上新段位後，不會低於那個段位的最低分
       出題範圍跟著段位（TIERS 的 hi），不看玩家自己設定的難度
   - 賽季：兩個月一季，偶數月最後一天（台灣時間）結束；新賽季從 1000 分開始。代號 s＝結束的年月，例如 202702
   - 分數在存檔 st.rk = { s 賽季, p 積分, w 勝, l 敗, best 本季最高分, m 本季領到哪個百分檔, last 上一季, at 最後一場的時間 }，不登入也會記在這台裝置
   - 復活卡在存檔 st.rv = { g 累計獲得, u 累計用掉 }，剩下張數＝g−u；兩個數字只會變大，所以兩台裝置合併時各取大的就對。
       別的地方（例如抽獎）要送卡：呼叫 HX_RK.addCard(張數)，再存檔
   - 排位中離開、關網頁都算輸（用 localStorage 記「這場還沒打完」，下次打開時結算）
   - 對戰本身用 index.html 的引擎；只有 BT.rk 存在時才會呼叫這裡 */
(function () {
'use strict';
const BASE = 1000, HONOR = 3000, GOD = 10, GLORY = 100;
/* hi：出題最高難度（0～4，一律從 0 開始）；ai：1＝沒有真人時換電腦（難度在 0～hi 隨機），null＝只能跟真人打 */
const AIK = ['easy', 'normal', 'hard', 'xhard', 'hell'];
const TIERS = [
  { n: '青銅', min: 1000, hi: 0, ai: 1, c: '#8a5a34' },
  { n: '白銀', min: 1200, hi: 1, ai: 1, c: '#5f6b7a' },
  { n: '黃金', min: 1500, hi: 2, ai: 1, c: '#8f6500' },
  { n: '鉑金', min: 2000, hi: 3, ai: 1, c: '#0f6f78' },
  { n: '鑽石', min: 2500, hi: 4, ai: 1, c: '#1f5fb8' },
  { n: '大師', min: 3000, hi: 4, ai: null, c: '#7a35a8' }];
const ICON = ['🥉', '🥈', '🥇', '🔷', '💎', '👑'];
let o = null, honor = 0, asked = 0, waitTm = 0;

const clean = p => Math.max(BASE, Math.min(99999, Math.floor(Number(p)) || BASE));
const idx = p => { p = clean(p); let i = 0; while (i + 1 < TIERS.length && p >= TIERS[i + 1].min) i++; return i; };
const tier = p => TIERS[idx(p)];
const bonus = (me, foe) => idx(foe) > idx(me) ? 2 : idx(foe) === idx(me) && clean(foe) > clean(me) ? 1 : 0;
const delta = (win, me, foe) => win ? 10 + bonus(me, foe) : -(9 - bonus(me, foe));
const next = (win, me, foe) => Math.max(tier(me).min, clean(clean(me) + delta(win, me, foe)));   // 段位保底
const range = p => [0, tier(p).hi];

/* ---------- 賽季 ---------- */
const FIRST = 202702;                                    // 第一季：到 2027-02-28
const seasonOf = t => { const d = new Date(t + 288e5), m = d.getUTCMonth() + 1; return Math.max(FIRST, d.getUTCFullYear() * 100 + m + m % 2); };
const season = () => seasonOf(Date.now());
const seasonEnd = id => new Date(Date.UTC(Math.floor(id / 100), id % 100, 0)).toISOString().slice(0, 10);

const rec = () => {
  const r = o.st().rk || {}, s = season(), rs = +r.s || FIRST;
  if (rs !== s) return { s, p: BASE, w: 0, l: 0, best: BASE, at: 0, ...(r.at ? { last: { s: rs, p: clean(r.p) } } : r.last ? { last: r.last } : {}) };
  return { ...r, s, p: Math.max(clean(r.p), tier(r.best).min), w: Math.max(0, +r.w || 0), l: Math.max(0, +r.l || 0), at: +r.at || 0 };
};
const pts = () => rec().p, played = () => { const r = rec(); return r.w + r.l > 0; };
const merge = (a, b) => {
  const x = a || b, y = b || a; if (!x) return undefined; const sx = +x.s || FIRST, sy = +y.s || FIRST;
  if (sx !== sy) return { ...(sy > sx ? y : x) };
  const n = (+y.at || 0) >= (+x.at || 0) ? y : x; return { ...n, best: Math.max(+x.best || 0, +y.best || 0, clean(n.p)), m: Math.max(+x.m || BASE, +y.m || BASE) };
};
/* ---------- 復活卡 ---------- */
const rv = () => { const v = o.st().rv || {}; return { g: Math.max(0, Math.floor(+v.g) || 0), u: Math.max(0, Math.floor(+v.u) || 0) }; };
const cards = () => { const v = rv(); return Math.max(0, v.g - v.u); };
const addCard = n => { const v = rv(); o.st().rv = { ...v, g: v.g + Math.max(0, Math.floor(+n) || 0) }; return cards(); };
/* 每滿 100 分送 1 張，同一季同一檔只送一次；回傳這次送幾張 */
function claim() {
  const r = rec(); let m = +r.m || BASE, n = 0; while (m + 100 <= r.p) { m += 100; n++; }
  if (n) { o.st().rk = { ...r, m }; addCard(n); } return n;
}
const stars = s => Object.values((s && s.dg || {}).s || {}).reduce((a, t) => a + [...String(t)].reduce((n, c) => n + Math.min(3, +c || 0), 0), 0);

/* 段位徽章；h＝大師排行名次（同一版 3000 分以上的第幾名） */
function badge(p, h) {
  const i = idx(p), hn = i === 5 && h > 0 ? h <= GOD ? ['🌟', '天神', '#b3261e'] : h <= GLORY ? ['🏵️', '榮耀', '#a8480c'] : null : null;
  return `<span class="rkB" style="--rk:${hn ? hn[2] : TIERS[i].c}">${hn ? hn[0] : ICON[i]} ${hn ? hn[1] : TIERS[i].n}</span>`;
}

/* ---------- 準備頁 ---------- */
const lvn = i => o.lv()[i], rgT = t => t.hi ? `${lvn(0)}～${lvn(t.hi)}` : lvn(0);
function card() {
  const r = rec(), i = idx(r.p), t = TIERS[i], nx = TIERS[i + 1], pc = nx ? Math.round((r.p - t.min) * 100 / (nx.min - t.min)) : 100;
  return `<section class="rkC" id="rkC" aria-label="排位積分賽"><div class="rkT"><b>🏆 排位積分賽</b>${badge(r.p, honor)}</div>
  <div class="rkP"><b>${r.p}</b> 分<span class="note">${r.w + r.l ? `${r.w} 勝 ${r.l} 敗` : '本季還沒打過'}${nx ? `・再 ${nx.min - r.p} 分升${nx.n}` : ''}</span></div>
  <div class="rkBar" aria-hidden="true"><i style="width:${pc}%"></i></div>
  <p class="note">🛡️ 復活卡 <b>${cards()}</b> 張・本賽季到 ${seasonEnd(r.s)}${r.last ? `<br>上一季結束時 ${r.last.p} 分` : ''}</p>
  <button type="button" class="pri" data-rk="go">開始排位</button><p class="note">這個段位出「${rgT(t)}」的題目，每個難度機率一樣，不用自己調。${t.ai ? '先找真人，18 秒沒有人就跟電腦打，電腦的難度也在這個範圍內隨機。' : '大師段位只能跟真人打。'}中途離開算輸。</p>
  <details><summary>段位、加減分和復活卡 ▾</summary><table>${TIERS.map((x, k) => `<tr><td>${badge(x.min)}</td><td>${x.min}${TIERS[k + 1] ? '–' + (TIERS[k + 1].min - 1) : '+'}</td><td>${x.ai ? '出「' + rgT(x) + '」' : '只限真人'}</td></tr>`).join('')}
  <tr><td>${badge(HONOR, 100)}</td><td colspan="2">大師排行前 100 名</td></tr><tr><td>${badge(HONOR, 1)}</td><td colspan="2">大師排行前 10 名，送鑽石稱號（換季後再保留 2 季）</td></tr></table>
  <p class="note">贏 +10、輸 −9。對手分數比你高：贏多 1 分、輸少 1 分；對手段位比你高：贏多 2 分、輸少 2 分。<br>升上新段位就保底，不會再掉回去。<br>🛡️ 復活卡：輸的時候可以用 1 張，這場不扣分。每提升 100 分送 1 張（同一季每一檔送一次）。<br>賽季：每 2 個月一季，新賽季從 1000 分重新開始，復活卡會保留。</p></details></section>`;
}
/* 電腦對手：難度在段位開放的範圍內隨機（每個機率一樣），分數在你上下 60 分 */
function foe() { const p = pts(); return { k: AIK[Math.floor(Math.random() * (tier(p).hi + 1))], p: clean(p - 60 + Math.floor(Math.random() * 121)) }; }

/* ---------- 結算 ---------- */
const KEY = () => o.key + '_rk';
const unlock = () => { try { localStorage.removeItem(KEY()); } catch (e) {} };
const foeP = g => clean(g.rk.ai ? g.rk.foe : g.opp && g.opp.rp);
function write(win, foe, r) {
  const p = next(win, r.p, foe), d = p - r.p;
  const st = o.st().rk = { ...r, p, w: r.w + (win ? 1 : 0), l: r.l + (win ? 0 : 1), best: Math.max(+r.best || 0, p), at: Date.now() };
  return { d, p, foe, b: bonus(r.p, foe), was: r.p, at: st.at };
}
/* 同一場只算一次；兩邊同時倒下改判時，先還原再重算 */
function settle(g, r) {
  if (!g || !g.rk || r !== 'win' && r !== 'lose') return;
  if (g.rk.res) { if (g.rk.r === r) return; if (g.rk.res.saved) { const v = rv(); o.st().rv = { ...v, g: v.g + 1 }; } /* 改判獲勝：把用掉的卡還回去 */ closeAsk(); } else g.rk.prev = rec();
  g.rk.r = r; const x = g.rk.res = write(r === 'win', foeP(g), g.rk.prev); if (r === 'win') x.cards = claim(); unlock(); o.save();
  if (r === 'lose') setTimeout(() => ask(x, g), 500);
  const a = idx(g.rk.res.was), b = idx(g.rk.res.p);
  if (b > a) o.pop('🏆', `升上${TIERS[b].n}段位！`, `不會再掉回${TIERS[b - 1].n}。` + (TIERS[b].ai ? `題目改出「${rgT(TIERS[b])}」` : '從現在起只能跟真人對戰'));
  clearTimeout(waitTm); waitTm = setTimeout(check, 7000);
}
/* 輸了：問要不要用復活卡。先扣分再問，用了才把分數還回來，關掉網頁也不會漏算 */
let dlg = null;
function closeAsk() { if (dlg) { const d = dlg; dlg = null; d.remove(); } }
function ask(x, g) {
  if (!x || x.d >= 0 || x.saved || !cards() || g && g.rk.r !== 'lose' || (o.st().rk || {}).at !== x.at) return;
  closeAsk(); const d = dlg = document.createElement('dialog'); d.id = 'rkAsk'; d.setAttribute('aria-labelledby', 'rkAskT');
  d.innerHTML = `<b id="rkAskT">🛡️ 要使用復活卡嗎？</b><p>這場排位輸了，扣 ${-x.d} 分（${x.was} → ${x.p}）。<br>用 1 張復活卡，這場就不扣分。</p><p class="note">你有 ${cards()} 張</p><div><button type="button" class="pri" data-rv="1">使用 1 張</button><button type="button" data-rv="0">不用，照常扣分</button></div>`;
  d.addEventListener('click', e => { const b = e.target.closest('[data-rv]'); if (!b) return; closeAsk(); if (b.dataset.rv === '1') revive(x, g); });
  d.addEventListener('cancel', e => { e.preventDefault(); closeAsk(); }); document.body.appendChild(d); d.showModal();
}
function revive(x, g) {
  const r = o.st().rk || {}; if (x.saved || !cards() || r.at !== x.at) { o.toast('這場已經不能使用復活卡了'); return; }
  const v = rv(); x.saved = 1; o.st().rv = { ...v, u: v.u + 1 }; o.st().rk = { ...r, p: x.was, at: x.at = Date.now() };
  if (g && g.hist) g.hist.rk = 0; o.save(); o.paint(); o.toast(`🛡️ 已使用復活卡，積分維持 ${x.was} 分，還剩 ${cards()} 張`);
}
function resH(g) {
  const x = g.rk && g.rk.res; if (!x) return '';
  if (x.saved) return `<div class="rkR"><div>${badge(x.was, honor)} <b>不扣分</b> → <b>${x.was}</b> 分</div><p class="note">🛡️ 已使用 1 張復活卡，還剩 ${cards()} 張</p></div>`;
  const why = x.b === 2 ? '對手段位較高' : x.b === 1 ? '對手分數較高' : '', d = x.d;
  return `<div class="rkR"><div>${badge(x.p, honor)} <b style="color:${g.over === 'win' ? '#2f855a' : '#c53030'}">${d > 0 ? '+' + d : d ? '−' + -d : '不扣分'}</b> → <b>${x.p}</b> 分</div><p class="note">對手 ${x.foe} 分${why ? '・' + why + (g.over === 'win' ? `，多 ${x.b} 分` : `，少扣 ${x.b} 分`) : ''}${g.over !== 'win' && x.p === tier(x.p).min ? `・${tier(x.p).n}保底 ${x.p} 分，不會再往下掉` : ''}${x.cards ? `<br>🛡️ 得到 ${x.cards} 張復活卡！` : ''}</p></div>`;
}
/* 真人對手中途不見了：自己還連著＝對手離開，算贏；自己斷線＝算輸 */
const drop = g => navigator.onLine !== false && g.connected ? 'win' : 'lose';
/* 對戰中每秒記一次「還沒打完」；超過 6 秒沒更新，下次打開就是中途離開 */
setInterval(() => {
  if (!o) return; const g = o.bt();
  if (g && g.rk && g.roomStarted && !g.over && !g.rk.res) try { localStorage.setItem(KEY(), JSON.stringify({ t: Date.now(), foe: foeP(g), u: o.st().uid || '' })); } catch (e) {}
}, 1000);
function resume() {
  let x; try { x = JSON.parse(localStorage.getItem(KEY()) || 'null'); } catch (e) { unlock(); }
  if (!x) return;
  if (o.wait() || Date.now() - x.t < 6000) { setTimeout(resume, 2500); return; }
  unlock(); if (x.u !== (o.st().uid || '')) return;
  const r = write(false, x.foe, rec()); o.save(); o.render(); o.toast(`上一場排位沒打完，算輸：${r.d ? '−' + -r.d + ' 分，' : ''}現在 ${r.p} 分`); setTimeout(() => ask(r), 500);
}
/* 以前就超過 1100 分的人，補送這一季的復活卡 */
function boot() { if (o.wait()) { setTimeout(boot, 2500); return; } resume(); o.ach(); const n = claim(); if (n) { o.save(); o.toast(`🛡️ 排位積分獎勵：得到 ${n} 張復活卡`); } }

/* ---------- 大師排行名次（榮耀、天神） ---------- */
/* 名次由伺服器算；前 10 名解鎖鑽石稱號「天神」，保留期見 godOk */
const sIdx = s => Math.floor(s / 100) * 6 + s % 100 / 2;
/* st.ach.god＝最近一次打進前 10 名的賽季；那一季結束後再保留 2 個賽季 */
const godOk = a => { if (!a && !o) return false; const g = +(a || o.st().ach || {}).god || 0; return !!g && sIdx(season()) - sIdx(g > 1 ? g : FIRST) <= 2; };
function rank(n) {
  honor = n > 0 && pts() >= HONOR ? n : 0; if (!honor || honor > GOD || (o.st().ach || {}).god === season()) return;
  o.st().ach = { ...o.st().ach, god: season() }; o.save(); o.ach();
}
async function check() {
  const c = o.cloud(); if (!c || pts() < HONOR || Date.now() - asked < 5000) return; asked = Date.now();
  try { const r = await c.rpc('hero_leaderboard_board', { p_kind: 'rank', p_lang: o.lang, p_limit: 1 }); if (!r.error) { const m = (r.data || []).find(x => x.is_me); rank(m ? +m.honor || 0 : 0); } } catch (e) {}
}

/* ---------- 上傳欄位：SQL 還沒執行時先不送，一小時後再試 ---------- */
const NOK = 'wko_rkcol2';
const colOk = () => { try { return Date.now() - (+localStorage.getItem(NOK) || 0) > 3600000; } catch (e) { return true; } };
const colNo = () => { try { localStorage.setItem(NOK, Date.now()); } catch (e) {} };
/* 排行榜讀得到了＝SQL 已經執行：馬上補傳自己的成績 */
const colYes = () => { if (colOk()) return; try { localStorage.removeItem(NOK); } catch (e) {} o.push(); };
const cols = () => colOk() ? { rank_season: played() ? season() : null, rank_pts: played() ? pts() : null, total_stars: Math.min(99999, stars(o.st())) } : null;

document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-rk]'); if (!b || !o) return; o.go(); });
function init(x) { o = x; setTimeout(boot, 1500); setTimeout(function f() { if (o.wait()) setTimeout(f, 4000); else check(); }, 6000); }
window.HX_RK = { init, TIERS, tier, idx, delta, next, pts, merge, stars, badge, card, godOk, range, season, seasonOf, seasonEnd, cards, addCard, foe, settle, resH, drop, rank, cols, colNo, colYes, mine: k => k === 'stars' ? '⭐ ' + stars(o.st()) : badge(pts(), honor) + ' ' + pts() + ' 分', human: () => !tier(pts()).ai };
})();
