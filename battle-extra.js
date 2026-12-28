/* 對戰小功能：禮包碼兌換、點角色看技能、第一次對戰的規則卡、扣血殘影和打擊反饋。
   英文版、日文版用同一份檔案，要一起改。需要 index.html 的 HX_DAPI（A().x 是給這支檔案用的欄位）。 */
(function () {
'use strict';
const A = () => window.HX_DAPI, X = () => A().x, e = s => A().esc(s), $ = s => document.querySelector(s);
const calm = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (err) { return false; } };
document.head.appendChild(Object.assign(document.createElement('style'), { textContent: `
.bxD{position:fixed;inset:0;z-index:1000;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:12px}
.bxD .bxB{position:relative;box-sizing:border-box;width:min(100%,380px);max-height:100%;overflow:auto;background:#fffdf8;color:#24180f;border-radius:18px;padding:16px;box-shadow:0 10px 30px rgba(0,0,0,.3)}
.bxD h3{margin:0 40px 10px 0;font-size:20px;color:#24180f}.bxD .bxX{position:absolute;right:8px;top:8px;width:44px;height:44px;min-height:0;padding:0;border-radius:50%}
.bxD input{width:100%;box-sizing:border-box;min-height:48px;font-size:18px;font-weight:700;letter-spacing:1px;text-transform:uppercase}.bxD .pri{width:100%;min-height:48px;margin-top:10px;font-size:17px}
.bxM{min-height:44px;margin:8px 0 0;font-size:15px;line-height:1.45}.bxM.ok{color:#15803d;font-weight:700}.bxM.no{color:#b91c1c;font-weight:700}
.bxR{display:grid;gap:6px}.bxR>div{display:grid;grid-template-columns:64px 1fr;align-items:center;gap:10px;background:#fff3dc;border-radius:12px;padding:5px 10px 5px 5px;font-size:15px;line-height:1.35}.bxR b{display:block;font-size:16px}
.bxR i{display:flex;align-items:center;justify-content:center;height:62px;font-style:normal;position:relative}.bxR svg{width:100%;height:100%}.bxR em{position:absolute;right:-2px;top:2px;font:900 15px/1 system-ui;color:#dc2626;-webkit-text-stroke:3px #fff;paint-order:stroke fill}
.bxR .bxP{padding:8px 6px;border-radius:10px;background:#2b7a3d;color:#fff;font-size:12px;font-weight:800;line-height:1.2;text-align:center}
.bxQ{width:44px;height:44px;min-height:0;padding:0;border-radius:50%;font-size:20px;font-weight:900;vertical-align:middle;margin-left:6px}
.bxG{min-height:44px}
#bxI{position:fixed;z-index:39;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;padding:8px 12px;border-radius:14px;background:rgba(24,16,10,.9);color:#fff;font-size:13px;line-height:1.4;text-align:left;box-shadow:0 4px 18px rgba(0,0,0,.4);cursor:pointer}
#bxI p{margin:3px 0 0}#bxI .t{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;font-size:16px;font-weight:800}#bxI .t span{border-radius:99px;padding:0 8px;font-size:12px;line-height:19px;background:#fff1ad;color:#4a2a00}#bxI .t .e{background:#c2410c;color:#fff}#bxI .t .j{background:#1d4ed8;color:#fff}
#bxI p b{color:#ffd66b}#bxI small{display:block;margin-top:3px;font-size:12px;opacity:.8}
.btArena .ft .fig{cursor:pointer}.btArena .ft .hpb{position:relative;isolation:isolate}.btArena .ft .hpb i{position:relative;z-index:1}.hpg{position:absolute;left:0;top:0;height:100%;background:#ffa98c}` }));

/* ---------- 視窗共用 ---------- */
function dlg(id, label, html) { shut(id); const d = document.createElement('div'); d.id = id; d.className = 'bxD'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', label); d.innerHTML = `<div class="bxB">${html}</div>`; document.body.appendChild(d); return d; }
function shut(id) { const d = document.getElementById(id); if (d) d.remove(); }

/* ---------- 1. 禮包碼：data/gift-codes.json；每次兌換都重新讀，改完檔案不用等玩家重新整理 ---------- */
const clean = v => String(v == null ? '' : v).normalize('NFKC').replace(/\s+/g, '').toUpperCase();
const num = (v, max) => { v = Math.floor(Number(v)); return v > 0 ? Math.min(v, max) : 0; };
/* 到期時間都當成台灣時間；沒填＝不會到期；格式寫錯當成已到期，避免誤發 */
function until(v) { v = String(v == null ? '' : v).trim(); if (!v) return Infinity; const m = v.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?$/); return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4] || '23'}:${m[5] || '59'}:59+08:00`) || 0 : 0; }
const reward = c => [num(c.dia, 1000) ? `💎${num(c.dia, 1000)}` : '', num(c.ticket, 100) ? `🎟️${num(c.ticket, 100)}` : ''].filter(Boolean).join('＋');
let busy = false;
async function redeem(raw) {
  const k = clean(raw), no = m => ({ ok: 0, m }); if (!k) return no('請先輸入禮包碼。'); if (busy) return no('正在兌換，請稍等。');
  const has = () => !!(A().st().codes && Object.prototype.hasOwnProperty.call(A().st().codes, k));
  const wait = () => X().wait() || !window.HX_GACHA || !A().st().gacha;
  if (wait()) return no('正在讀取你的存檔，請過幾秒再試。'); if (has()) return no('這組禮包碼你已經兌換過了。');
  busy = true;
  try {
    const r = await fetch(X().rel + 'data/gift-codes.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0;
    const L = (await r.json()).codes, now = Date.parse(r.headers.get('date') || '') || Date.now(), c = (Array.isArray(L) ? L : []).find(x => x && clean(x.code) === k);
    if (!c || c.on === false || !reward(c)) return no('找不到這組禮包碼，請檢查有沒有打錯。');
    if (now > until(c.until)) return no('這組禮包碼已經過期了。');
    if (wait()) return no('正在讀取你的存檔，請過幾秒再試。'); if (has()) return no('這組禮包碼你已經兌換過了。');
    /* 記錄和獎勵同一步寫入再存檔；不經過 gem()、free()，所以不算每日上限 */
    const s = A().st(); s.codes = { ...(s.codes || {}), [k]: Math.round(now / 1000) }; s.dia = (Number(s.dia) || 0) + num(c.dia, 1000); s.gacha.ticket = (Number(s.gacha.ticket) || 0) + num(c.ticket, 100);
    A().save(); A().render(); return { ok: 1, m: `兌換成功！獲得 ${reward(c)}` };
  } catch (err) { return no('讀不到禮包碼資料，請檢查網路後再試。'); } finally { busy = false; }
}
function giftOpen() {
  const d = dlg('bxGift', '禮包碼兌換', `<button type="button" class="bxX" data-bxx="bxGift" aria-label="關閉">✕</button><h3>🎁 禮包碼兌換</h3><form id="bxF"><input id="bxC" maxlength="30" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="禮包碼" placeholder="輸入禮包碼"><button class="pri">兌換</button></form><p class="bxM" id="bxM" role="status">不分大小寫。每組碼每人只能兌換一次，獎勵不算進每日上限。</p>`);
  d.querySelector('input').focus();
}
const giftBtn = () => '<button type="button" class="bxG" data-bxgift>🎁 禮包碼兌換</button>';
document.addEventListener('submit', async ev => { if (ev.target.id !== 'bxF') return; ev.preventDefault(); const b = ev.target.querySelector('button'), i = $('#bxC'); if (b.disabled) return; b.disabled = true; const r = await redeem(i.value); b.disabled = false; const m = $('#bxM'); if (m) { m.className = 'bxM ' + (r.ok ? 'ok' : 'no'); m.textContent = r.m; } if (r.ok && i) i.value = ''; });

/* ---------- 3. 規則卡：第一次進對戰頁自動跳出，「？」可以重看 ---------- */
const TIP = 'bxTip';
function tipOpen() {
  const h = X().hero(), H = A().heroes(), pic = s => { try { return window.HX_POSE && HX_POSE(H, h, s) || X().art(h); } catch (err) { return X().art(h); } };
  dlg(TIP, '單字對戰怎麼玩', `<button type="button" class="bxX" data-bxx="${TIP}" aria-label="關閉">✕</button><h3>⚔️ 單字對戰怎麼玩</h3><div class="bxR">
  <div><i>${pic('attack')}</i><span><b>答對</b>出招攻擊對手，先把對手打到 0 就贏</span></div>
  <div><i>${pic('hurt')}<em>-5</em></i><span><b>答錯</b>自己扣血</span></div>
  <div><i><span class="bxP">＋ 回血</span></i><span><b>血量低</b>按「回血」喝藥水，很多角色會同時放技能</span></div>
  <div><i>${pic('idle')}<em style="color:#1d4ed8">👆</em></i><span><b>點角色</b>可以看技能介紹，雙方都能點</span></div></div><button type="button" class="pri" data-bxx="${TIP}">知道了，開始對戰</button>`);
}
/* 只在對戰準備頁或找對手時跳出，不會蓋住已經開始的對戰；打過對戰的玩家不自動跳 */
function tipAuto() {
  const s = A().st(), g = A().bt(), lobby = X().view() === 'battle' && !X().xb() && (!g || !g.opp && !g.over), t = $('#tut');
  if (!lobby) { if (document.getElementById(TIP)) shut(TIP); return; }
  if (s.btTip || !s.nick || (s.btHist || []).length || t && !t.hidden || document.getElementById(TIP)) return; tipOpen();
}
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-bxgift],[data-bxtip],[data-bxx]'); if (!b) return;
  if (b.hasAttribute('data-bxgift')) return giftOpen(); if (b.hasAttribute('data-bxtip')) return tipOpen();
  if (b.dataset.bxx === TIP) { A().st().btTip = 1; A().save(); } shut(b.dataset.bxx);
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { shut('bxGift'); infoOff(); } });

/* ---------- 2. 對戰中點角色看技能 ---------- */
/* 從角色說明拆出被動和主動：喝藥水才發動的算主動。說明改了（包含雲端覆寫）這裡會跟著變 */
function skills(h) {
  const H = A().heroes()[h]; if (!H) return ['', '']; const d = String(H[2] || ''), i = d.search(/被動|覺醒/), P = [], Q = []; let act = false;
  for (let t of (i < 0 ? d : d.slice(i)).split(/[；。]/)) { t = t.trim().replace(/^被動[：:]/, ''); if (!t) continue; if (/^(喝|藥水[：:]|被動「[^」]*」[：:]喝)/.test(t)) act = true; else if (/^被動/.test(t)) act = false; (act ? Q : P).push(t.replace(/^被動(?=「)/, '').replace(/^藥水[：:]/, '喝藥水')); }
  const cb = X().combo(h); if (cb && !/被動/.test(d)) { P.unshift(`連續答對，傷害加倍：${cb.v} 起跳，最多 ${cb.max}；連對 ${cb.n} 題就覺醒；答錯傷害重置，並定身 ${cb.stun} 秒`); Q.push(`喝藥水補 ${X().heal(h)} 血，並立刻覺醒`); }
  const base = X().immortal(h) ? '免死時按藥水鈕，可以延長免死時間' : Q.length ? '' : `按「回血」喝藥水，每瓶補 ${X().heal(h)} 血`;
  return [P.join('；') || '沒有常駐效果，技能在喝藥水時發動', [...Q, base].filter(Boolean).join('；')];
}
let info = null;
function infoOff() { const d = document.getElementById('bxI'); if (d) d.remove(); if (info) clearInterval(info.tm); info = null; }
const srv = l => `<span class="${l === 'ja' ? 'j' : 'e'}">${l === 'ja' ? '日服' : '英服'}</span>`;
function infoH(w) {
  const xb = X().xb(), g = A().bt(), me = w === 'me', H = A().heroes(); let h, lv = '', tags, extra = '', nm = '';
  if (xb) { const s = xb.state, q = $(me ? '.xb .x-dl' : '.xb .x-dr'); if (!s) return ''; h = me ? X().hero() : s.foe.h; lv = q ? q.textContent : ''; tags = srv(me ? X().lang : s.foe.lang); extra = '<small>跨服對戰不使用角色技能，雙方條件相同。</small>'; nm = me ? A().st().nick : s.foe.n; }
  else {
    const o = g.opp, q = $(me ? '#ftMe .btDiff' : '#ftOpp .btDiff'); lv = q ? q.textContent : ''; h = me ? X().hero() : o.h || (g.bot ? '' : 'h0'); tags = srv(X().lang); nm = me ? A().st().nick : o.n;
    if (!me && g.dg) { const f = g.dg.f, c = A().data('dungeon.json') || {}, L = (f.aff || []).map(k => (c.affixes || {})[k]).filter(Boolean);
      return `<div class="t">${e(o.n)}${lv && !f.T.name.includes(lv) ? `<span>${e(lv)}</span>` : ''}<span class="e">${e(f.T.name)}</span></div>${L.length ? L.map(a => `<p><b>${a.icon} ${e(a.name)}</b>　${e(a.desc)}</p>`).join('') : '<p><b>特殊效果</b>　沒有</p>'}<p><b>過關條件</b>　${f.k === 'mob' ? '答完 10 題，答對一半以上' : '打倒 Boss，答對一半以上'}</p>`; }
    if (!h) return `<div class="t">${e(o.n)}${lv ? `<span>${e(lv)}</span>` : ''}</div><p><b>被動</b>　沒有角色技能</p><p><b>特色</b>　難度越高，答題越快</p>`;
  }
  if (!Object.prototype.hasOwnProperty.call(H, h)) h = 'h0'; const [p, a] = skills(h);
  return `<div class="t">${e(H[h][0])}${lv ? `<span>${e(lv)}</span>` : ''}${tags}</div><p><b>被動</b>　${e(p)}</p><p><b>主動</b>　${e(a)}</p>${extra || `<small>${e(nm)}</small>`}`;
}
function infoOn(w) {
  infoOff(); const xb = !!X().xb(), key = xb ? X().xb() : A().bt(), html = infoH(w); if (!html) return;
  const d = document.createElement('div'); d.id = 'bxI'; d.setAttribute('role', 'status'); d.innerHTML = html; d.style.cssText = 'left:0;top:0;width:100px'; document.body.appendChild(d);
  /* 字體放大時座標會跟著縮放：先量倍率再換算。貼在單字上方，最高到離開鈕下面，不碰單字和選項 */
  const z = d.getBoundingClientRect().width / 100 || 1, a = $(xb ? '.xb .x-stage' : '.btArena').getBoundingClientRect(), q = $(xb ? '.xb .x-wd' : '.btPan .qwr,.btPan .btq').getBoundingClientRect(), k = $(xb ? '.xb .x-bk' : '#btBack'), min = k ? k.getBoundingClientRect().bottom + 4 : a.top;
  const max = q.top - 4 - min; d.style.left = (a.left + 8) / z + 'px'; d.style.width = (a.width - 16) / z + 'px'; d.style.maxHeight = max / z + 'px';
  for (let f = 13; f > 11 && d.scrollHeight > d.clientHeight + 1;) d.style.fontSize = --f + 'px'; d.style.top = (q.top - 4 - d.getBoundingClientRect().height) / z + 'px';
  info = { w, tm: setInterval(() => { if (!live() || (X().xb() || A().bt()) !== key) infoOff(); }, 200) };
}
const live = () => { const x = X().xb(), g = A().bt(); return x ? x.stage === 'fight' : !!(g && g.opp && !g.over && X().view() === 'battle' && $('.btArena')); };
/* 對戰畫面每 0.5 秒會重畫，用座標判斷點到誰，才不會漏掉；拖曳不算。選項照常用自己的 click */
let down = null;
addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; }, true);
addEventListener('pointerup', ev => {
  if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 10 || !A() || !live()) return; const t = document.elementFromPoint(ev.clientX, ev.clientY), was = info && info.w; if (!t) return;
  const f = t.closest('.btArena #ftMe,.btArena #ftOpp,.xb .x-stage .x-me,.xb .x-stage .x-foe'), w = f ? f.id === 'ftMe' || f.classList.contains('x-me') ? 'me' : 'opp' : '';
  if (info) infoOff(); if (w && w !== was) infoOn(w);
}, true);

/* ---------- 4. 扣血殘影、震動、閃白 ---------- */
const HOLD = 350, FALL = 300; let G = { bt: null }, shk = null;
const ghost = (g, now) => { const t = now - g.t; return !g.t || t >= HOLD + FALL ? g.v : t <= HOLD ? g.from : g.from + (g.v - g.from) * (t - HOLD) / FALL; };
function bars() {
  const bt = A().bt(); if (!bt || X().view() !== 'battle') return; if (G.bt !== bt) G = { bt }; const now = performance.now();
  for (const id of ['ftMe', 'ftOpp']) {
    const i = $(`.btArena #${id} .hpb i`); if (!i) continue; const v = parseFloat(i.style.width) || 0, g = G[id] || (G[id] = { v, from: v, t: 0 });
    if (v < g.v - .01) { const c = ghost(g, now); g.v = v; g.from = c; g.t = now; } else if (v > g.v) { g.v = v; g.t = 0; }
    if (g.t && now - g.t < HOLD + FALL) { const b = document.createElement('b'); b.className = 'hpg'; b.style.width = v + '%'; i.parentNode.insertBefore(b, i); if (b.animate) b.animate([{ width: g.from + '%', offset: 0 }, { width: g.from + '%', offset: HOLD / (HOLD + FALL), easing: 'ease-out' }, { width: v + '%', offset: 1 }], { duration: HOLD + FALL, fill: 'both' }).currentTime = now - g.t; }
  }
}
/* 只震角色區：單字和選項不動，才不會按錯 */
const SH = [0, -4, 4, -2, 0].map((x, i) => ({ transform: `translate(${x}px,${i % 2 ? 1 : 0}px)` })), FL = [{ filter: 'brightness(1)' }, { filter: 'brightness(2.1) saturate(.4)', offset: .25 }, { filter: 'brightness(1)' }];
function play(area, fig, at) { if (area && area.animate) area.animate(SH, { duration: 240 }).currentTime = at; if (fig && fig.animate) fig.animate(FL, { duration: 220 }).currentTime = at; }
function shake() { if (!shk) return; const t = performance.now() - shk.t; if (t > 240 || shk.bt !== A().bt()) { shk = null; return; } play($('.btArena'), $(`.btArena #${shk.id} .fig`), t); }
const hit = who => { if (calm()) return; shk = { t: performance.now(), bt: A().bt(), id: who === 'me' ? 'ftMe' : 'ftOpp' }; shake(); };
const xhit = (stage, who) => { if (!calm() && stage) play(stage, stage.querySelector(`.x-${who} .x-art`), 0); };
function after() { try { bars(); shake(); tipAuto(); } catch (err) { console.warn('battle-extra', err); } }
window.HX_BX = { after, hit, xhit, giftBtn, tipBtn: () => '<button type="button" class="bxQ" data-bxtip aria-label="單字對戰怎麼玩" title="單字對戰怎麼玩">？</button>', redeem, skills, until };
})();
