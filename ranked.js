/* 詞窮必敗・排位積分賽（英文版、日文版用同一份檔案，要一起改）
   - 規則：起始 1000 分、最低 1000 分；贏 +10、輸 -9
       同段位但對手分數較高：贏 +11、輸 -8；對手段位較高：贏 +12、輸 -7
   - 分數在存檔 st.rk = { p 積分, w 勝, l 敗, best 最高分, at 最後一場的時間 }，不登入也會記在這台裝置
   - 排位中離開、關網頁都算輸（用 localStorage 記「這場還沒打完」，下次打開時結算）
   - 對戰本身用 index.html 的引擎；只有 BT.rk 存在時才會呼叫這裡 */
(function () {
'use strict';
const BASE = 1000, HONOR = 3000, GOD = 10, GLORY = 100;
/* need：最低難度（0～4）；ai：沒有真人時的電腦強度，null＝只能跟真人打 */
const TIERS = [
  { n: '青銅', min: 1000, need: 0, ai: 'easy', c: '#8a5a34' },
  { n: '白銀', min: 1200, need: 1, ai: 'hard', c: '#5f6b7a' },
  { n: '黃金', min: 1500, need: 2, ai: 'hard', c: '#8f6500' },
  { n: '鉑金', min: 2000, need: 3, ai: 'xhard', c: '#0f6f78' },
  { n: '鑽石', min: 2500, need: 4, ai: 'hell', c: '#1f5fb8' },
  { n: '大師', min: 3000, need: 4, ai: null, c: '#7a35a8' }];
const ICON = ['🥉', '🥈', '🥇', '🔷', '💎', '👑'];
let o = null, honor = 0, asked = 0, waitTm = 0;

const clean = p => Math.max(BASE, Math.min(99999, Math.floor(Number(p)) || BASE));
const idx = p => { p = clean(p); let i = 0; while (i + 1 < TIERS.length && p >= TIERS[i + 1].min) i++; return i; };
const tier = p => TIERS[idx(p)];
const bonus = (me, foe) => idx(foe) > idx(me) ? 2 : idx(foe) === idx(me) && clean(foe) > clean(me) ? 1 : 0;
const delta = (win, me, foe) => win ? 10 + bonus(me, foe) : -(9 - bonus(me, foe));
const next = (win, me, foe) => clean(clean(me) + delta(win, me, foe));

const rec = () => { const r = o.st().rk || {}; return { ...r, p: clean(r.p), w: Math.max(0, +r.w || 0), l: Math.max(0, +r.l || 0), at: +r.at || 0 }; };
const pts = () => rec().p, played = () => { const r = rec(); return r.w + r.l > 0; };
const merge = (a, b) => { const x = a || b, y = b || a; if (!x) return undefined; const n = (+y.at || 0) >= (+x.at || 0) ? y : x; return { ...n, best: Math.max(+x.best || 0, +y.best || 0, clean(n.p)) }; };
const stars = s => Object.values((s && s.dg || {}).s || {}).reduce((a, t) => a + [...String(t)].reduce((n, c) => n + Math.min(3, +c || 0), 0), 0);

/* 段位徽章；h＝大師排行名次（同一版 3000 分以上的第幾名） */
function badge(p, h) {
  const i = idx(p), hn = i === 5 && h > 0 ? h <= GOD ? ['🌟', '天神', '#b3261e'] : h <= GLORY ? ['🏵️', '榮耀', '#a8480c'] : null : null;
  return `<span class="rkB" style="--rk:${hn ? hn[2] : TIERS[i].c}">${hn ? hn[0] : ICON[i]} ${hn ? hn[1] : TIERS[i].n}</span>`;
}

/* ---------- 準備頁 ---------- */
const lvn = i => o.lv()[i];
const short = () => o.hi() < tier(pts()).need;
function card() {
  const r = rec(), i = idx(r.p), t = TIERS[i], nx = TIERS[i + 1], pc = nx ? Math.round((r.p - t.min) * 100 / (nx.min - t.min)) : 100;
  return `<section class="rkC" id="rkC" aria-label="排位積分賽"><div class="rkT"><b>🏆 排位積分賽</b>${badge(r.p, honor)}</div>
  <div class="rkP"><b>${r.p}</b> 分<span class="note">${r.w + r.l ? `${r.w} 勝 ${r.l} 敗` : '還沒打過'}${nx ? `・再 ${nx.min - r.p} 分升${nx.n}` : ''}</span></div>
  <div class="rkBar" aria-hidden="true"><i style="width:${pc}%"></i></div>
  ${short() ? `<p class="rkN">${t.n}段位最低要「${lvn(t.need)}」，你現在設定到「${lvn(o.hi())}」，要先調高難度才能開始。</p><button type="button" class="pri" data-rk="up">把難度調高到「${lvn(t.need)}」</button>`
    : `<button type="button" class="pri" data-rk="go">開始排位</button><p class="note">${t.ai ? '先找真人，18 秒沒有人就跟電腦打。' : '大師段位只能跟真人打。'}${t.need ? `題目只出「${lvn(t.need)}」以上的字。` : ''}中途離開算輸。</p>`}
  <details><summary>段位與加減分 ▾</summary><table>${TIERS.map((x, k) => `<tr><td>${badge(x.min)}</td><td>${x.min}${TIERS[k + 1] ? '–' + (TIERS[k + 1].min - 1) : '+'}</td><td>${x.ai ? '最低「' + lvn(x.need) + '」' : '只限真人'}</td></tr>`).join('')}
  <tr><td>${badge(HONOR, 100)}</td><td colspan="2">大師排行前 100 名</td></tr><tr><td>${badge(HONOR, 1)}</td><td colspan="2">大師排行前 10 名，送鑽石稱號</td></tr></table>
  <p class="note">贏 +10、輸 −9，最低 1000 分。對手分數比你高：贏多 1 分、輸少 1 分；對手段位比你高：贏多 2 分、輸少 2 分。</p></details></section>`;
}
/* 不能開始的原因；可以開始時回傳空字串 */
const block = () => short() ? `${tier(pts()).n}段位最低要「${lvn(tier(pts()).need)}」，請先調高難度` : '';
/* 電腦對手：強度照段位，分數在你上下 60 分 */
function foe() { const p = pts(); return { k: tier(p).ai, p: clean(p - 60 + Math.floor(Math.random() * 121)) }; }

/* ---------- 結算 ---------- */
const KEY = () => o.key + '_rk';
const unlock = () => { try { localStorage.removeItem(KEY()); } catch (e) {} };
const foeP = g => clean(g.rk.ai ? g.rk.foe : g.opp && g.opp.rp);
function write(win, foe, r) {
  const p = next(win, r.p, foe), d = p - r.p;
  o.st().rk = { ...r, p, w: r.w + (win ? 1 : 0), l: r.l + (win ? 0 : 1), best: Math.max(+r.best || 0, p), at: Date.now() };
  return { d, p, foe, b: bonus(r.p, foe), was: r.p };
}
/* 同一場只算一次；兩邊同時倒下改判時，先還原再重算 */
function settle(g, r) {
  if (!g || !g.rk || r !== 'win' && r !== 'lose') return;
  if (g.rk.res) { if (g.rk.r === r) return; } else g.rk.prev = rec();
  g.rk.r = r; g.rk.res = write(r === 'win', foeP(g), g.rk.prev); unlock(); o.save();
  const a = idx(g.rk.res.was), b = idx(g.rk.res.p);
  if (b > a) o.pop('🏆', `升上${TIERS[b].n}段位！`, TIERS[b].ai ? `最低難度：${lvn(TIERS[b].need)}` : '從現在起只能跟真人對戰');
  clearTimeout(waitTm); waitTm = setTimeout(check, 7000);
}
function resH(g) {
  const x = g.rk && g.rk.res; if (!x) return '';
  const why = x.b === 2 ? '對手段位較高' : x.b === 1 ? '對手分數較高' : '', d = x.d;
  return `<div class="rkR"><div>${badge(x.p, honor)} <b style="color:${g.over === 'win' ? '#2f855a' : '#c53030'}">${d >= 0 ? '+' + d : '−' + -d}</b> → <b>${x.p}</b> 分</div><p class="note">對手 ${x.foe} 分${why ? '・' + why + (g.over === 'win' ? `，多 ${x.b} 分` : `，少扣 ${x.b} 分`) : ''}${g.over !== 'win' && x.p === BASE ? '・最低 1000 分，不會再往下掉' : ''}</p></div>`;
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
  const r = write(false, x.foe, rec()); o.save(); o.render(); o.toast(`上一場排位沒打完，算輸：${r.d ? '−' + -r.d + ' 分，' : ''}現在 ${r.p} 分`);
}

/* ---------- 大師排行名次（榮耀、天神） ---------- */
/* 名次由伺服器算；前 10 名解鎖鑽石稱號「天神」，拿到後不會收回 */
function rank(n) {
  honor = n > 0 && pts() >= HONOR ? n : 0; if (!honor || honor > GOD || (o.st().ach || {}).god) return;
  o.st().ach = { ...o.st().ach, god: 1 }; o.save(); o.ach();
}
async function check() {
  const c = o.cloud(); if (!c || pts() < HONOR || Date.now() - asked < 5000) return; asked = Date.now();
  try { const r = await c.rpc('hero_leaderboard_board', { p_kind: 'rank', p_lang: o.lang, p_limit: 1 }); if (!r.error) { const m = (r.data || []).find(x => x.is_me); rank(m ? +m.honor || 0 : 0); } } catch (e) {}
}

/* ---------- 上傳欄位：SQL 還沒執行時先不送，一小時後再試 ---------- */
const NOK = 'wko_rkcol';
const colOk = () => { try { return Date.now() - (+localStorage.getItem(NOK) || 0) > 3600000; } catch (e) { return true; } };
const colNo = () => { try { localStorage.setItem(NOK, Date.now()); } catch (e) {} };
const colYes = () => { try { localStorage.removeItem(NOK); } catch (e) {} };
const cols = () => colOk() ? { rank_pts: played() ? pts() : null, total_stars: Math.min(99999, stars(o.st())) } : null;

document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-rk]'); if (!b || !o) return; if (b.dataset.rk === 'up') o.raise(tier(pts()).need); else if (block()) o.toast(block()); else o.go(); });
function init(x) { o = x; setTimeout(resume, 1500); setTimeout(function f() { if (o.wait()) setTimeout(f, 4000); else check(); }, 6000); }
window.HX_RK = { init, TIERS, tier, idx, delta, next, pts, merge, stars, badge, card, block, foe, settle, resH, drop, rank, cols, colNo, colYes, minLv: () => tier(pts()).need, human: () => !tier(pts()).ai };
})();
