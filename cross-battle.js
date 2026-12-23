/* 詞窮必敗：英日跨服對戰畫面（獨立模組；英文版、日文版用同一份檔案，要一起改）
   用法：const x = HX_CROSS.mount(容器, 設定)；x.destroy() 收掉。設定的說明和接進遊戲的程式碼在 docs/cross-battle-ui.md。
   資料庫需要 supabase-leaderboard-cross.sql（battle_room_enter_cross、host_lang／guest_lang）。

   怎麼共用同一局血條：雙方只交換「累計」數字（打出的傷害 dmg、答錯自傷 miss、補血 heal），兩邊用同一條 hpOf() 算血量。
   累計數字只會變大，所以訊息漏掉、重複或順序顛倒，下一則一到就會對齊。
   倒下由本人宣告（dead），另一方回覆已收到（ack）才定勝負；雙方同時倒下算平手。
   跨服不使用角色技能，每隻角色血量相同。分數由玩家端計算，不能當作防作弊的依據。 */
(function () {
'use strict';
const RULE = { hp: 100, atk: 10, combo: 2, comboMax: 6, miss: 5, heal: 15, heals: 3, healCd: 3000, low: 30, lowMul: .6 };
const POLL = 2500, BEAT = 4000, SLOW = 12000, LOST = 30000, ACK = 4000, LONELY = 45000;
const LANG = { en: ['英', '英文版'], ja: ['日', '日文版'] };
const hpOf = (mine, foe) => mine.dead ? 0 : Math.max(0, Math.min(RULE.hp, RULE.hp - foe.dmg - mine.miss + mine.heal));
const hitOf = (combo, foeHp) => Math.round((RULE.atk + Math.min(RULE.comboMax, Math.max(0, combo - 1) * RULE.combo)) * (foeHp <= RULE.low ? RULE.lowMul : 1));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const int = (v, max) => { v = Math.floor(Number(v)); return v > 0 ? Math.min(v, max) : 0; };
const text = (v, n) => [...String(v == null ? '' : v)].slice(0, n).join('');
const side = () => ({ dmg: 0, miss: 0, heal: 0, heals: 0, combo: 0, dead: false, sq: 0 });

const CSS = `
.xb{--en:#c2410c;--ja:#1d4ed8;--ink:#2b1408;--sub:#6b4a35;--card:#fffaf2;--line:#e6cfae;container-type:inline-size;color:var(--ink);font:16px/1.5 "Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif}
.xb *{box-sizing:border-box;min-width:0}.xb [hidden]{display:none!important}
.xb .hx-eH,.xb .hx-eW,.xb .hx-mo,.xb .hx-ml,.xb .hx-ms{display:none}
.xb h2{margin:0;font-size:22px;line-height:1.3}.xb p{margin:0}.xb .nt{font-size:14px;color:var(--sub)}
.xb button,.xb input{font:inherit;min-height:48px;border-radius:12px;border:2px solid var(--ink);background:#fff;color:var(--ink);padding:6px 14px}
.xb button{font-weight:700;cursor:pointer}.xb button:disabled{opacity:.5;cursor:default}
.xb button:focus-visible,.xb input:focus-visible{outline:3px solid #0b6fa4;outline-offset:2px}
.xb .go{background:var(--me);border-color:var(--me);color:#fff;font-size:18px;min-height:56px;width:100%}
.xb .col{display:grid;gap:14px}.xb .row{display:flex;gap:8px;flex-wrap:wrap}.xb .row>*{flex:1 1 0}
.xb .seg button[aria-pressed=true]{background:var(--ink);color:#fff}
.xb .msg{background:#fff1c2;border-radius:10px;padding:8px 12px;font-size:15px}
.xb .tag{display:inline-block;border-radius:6px;padding:0 6px;font-size:13px;font-weight:700;line-height:1.6;color:#fff;background:var(--c)}
.xb .duo{display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:6px;background:linear-gradient(#ffe9c9,#ffd9a0);border-radius:16px;padding:14px 8px 8px;text-align:center}
.xb .duo b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.xb .duo .vs{align-self:center;font-size:26px;font-weight:900;color:var(--sub)}
.xb .art{height:132px}.xb .art svg{height:100%;width:100%;display:block}.xb .foe .art svg{transform:scaleX(-1)}
.xb .ghost svg{filter:brightness(0);opacity:.18}
.xb .code{font:800 34px/1.2 ui-monospace,monospace;letter-spacing:4px;text-align:center}
.xb .bars{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:8px}
.xb .who{display:flex;align-items:center;gap:6px;font-size:15px}.xb .who b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.xb .foe .who{flex-direction:row-reverse}
.xb .bar{height:18px;border:2px solid var(--ink);border-radius:9px;background:#fff;overflow:hidden;margin-top:4px;display:flex}.xb .foe .bar{flex-direction:row-reverse}
.xb .bar i{background:var(--c);transition:width .25s}.xb .bar.low i{background:#dc2626}
.xb .hp{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums}.xb .foe .hp{text-align:right}
.xb .stage{position:relative;display:grid;grid-template-columns:1fr 1fr;background:linear-gradient(#ffe9c9,#ffd9a0);border-radius:16px;padding:22px 6px 4px;overflow:hidden}
.xb .fl{position:absolute;top:4px;font-weight:900;font-size:22px;text-shadow:0 0 3px #fff,0 0 3px #fff;animation:xbUp 1s ease-out both}.xb .fl.l{left:20%}.xb .fl.r{right:20%}
.xb .fw{margin-top:8px;text-align:center;min-height:21px;font-size:14px;color:var(--sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.xb .q{background:var(--card);border:2px solid var(--line);border-radius:16px;padding:12px;margin-top:8px;text-align:center}
.xb .q .w{font-size:30px;font-weight:800;line-height:1.3;overflow-wrap:anywhere}.xb .q .s{min-height:21px;font-size:14px;color:var(--sub)}
.xb .ops{display:grid;gap:8px;margin-top:10px}.xb .ops button{width:100%;text-align:left;overflow-wrap:anywhere;opacity:1}
.xb .ops .ok{background:#15803d;border-color:#15803d;color:#fff}.xb .ops .no{background:#b91c1c;border-color:#b91c1c;color:#fff}
.xb .ft{display:flex;gap:8px;margin-top:10px}.xb .ft button{flex:1}
.xb .cd{position:absolute;inset:0;display:grid;place-items:center;font-size:72px;font-weight:900;color:var(--ink);background:rgba(255,233,201,.6)}
.xb .res{font-size:34px;font-weight:900;text-align:center;line-height:1.2}
.xb .hit{animation:xbHit .3s}
@keyframes xbUp{from{opacity:1}to{opacity:0;transform:translateY(-14px)}}@keyframes xbHit{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
@container (min-width:560px){.xb .ops{grid-template-columns:1fr 1fr}.xb .art{height:170px}}
@media (prefers-reduced-motion:reduce){.xb .hit{animation:none}.xb .fl{animation-name:none}.xb .bar i{transition:none}}`;

function mount(el, o) {
  if (!document.getElementById('xb-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'xb-css', textContent: CSS }));
  const foeLang = o.lang === 'ja' ? 'en' : 'ja', levels = o.levels || [];
  const root = document.createElement('div'); root.className = 'xb'; root.style.setProperty('--me', `var(--${o.lang})`); el.replaceChildren(root);
  const $ = s => root.querySelector(s), color = l => `--c:var(--${l})`, tag = l => `<span class="tag" style="${color(l)}">${LANG[l][0]}</span>`;
  const pic = (h, st) => { h = /^h\d{1,2}$/.test(h) ? h : 'h0'; return (o.art ? o.art(h, st) : window.HX_POSE ? HX_POSE(o.heroes || null, h, st) : window.HX_ART ? HX_ART(o.heroes || null, 'l', st === 'hurt' ? 'def' : 'atk', 0, h) : '') || ''; };
  /* S：一局的全部狀態；gen 每次進房或離開加 1，舊的非同步結果就不會再影響畫面 */
  let S = null, gen = 0, stage = 'lobby', note = '', busy = false, level = levels.length ? levels[Math.min(1, levels.length - 1)][0] : null, codeIn = '', closing = Promise.resolve(), poseT = {}, dead = false;

  const now = () => Date.now(), myHp = () => hpOf(S.me, S.foe), foeHp = () => hpOf(S.foe, S.me);
  const rpc = (n, a) => o.client().rpc(n, a);
  const why = e => { const m = String(e && (e.message || e.code) || ''); return /PGRST202|42883|could not find the function/i.test(m + (e && e.code)) ? '跨服對戰還沒啟用，請先執行跨服 SQL。' : /[\u4e00-\u9fff]/.test(m) ? m : '連線失敗，請檢查網路後再試一次。'; };

  /* ---------- 進房、配對 ---------- */
  const ask = s => { const p = Promise.resolve(rpc('battle_room_enter_cross', { p_room_code: s.mm ? null : s.code, p_matchmaking: s.mm, p_lang: o.lang, p_stage: !!o.stage })); s.pend = p.then(r => r && r.data && r.data[0] && r.data[0].room_id, () => null); return p; };
  async function enter(mm, code) {
    if (busy) return; note = '';
    if (!o.client || !o.client() || o.loggedIn && !o.loggedIn()) { if (o.onLogin) o.onLogin(); note = '真人對戰要先登入。'; return paint(); }
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!mm && code.length < 4) { note = '房間代碼要 4～8 個英文字母或數字。'; return paint(); }
    const g = ++gen, s = { mm, code, t0: now(), me: side(), foe: side(), seen: 0, room: null, ch: null, on: false, timers: [] };
    busy = true; S = s; stage = 'wait'; paint(); await closing; if (g !== gen) return;
    let r; try { r = await ask(s); } catch (e) { r = { error: e }; }
    if (g !== gen) return;                                              // 等待中按了取消，quit() 會負責關房
    const room = r && r.data && r.data[0]; busy = false;
    if (!room) { gen++; S = null; stage = 'lobby'; note = why(r && r.error); return paint(); }
    if (!mm && room.room_code !== code) note = '已回到你上一個還沒結束的房間。';
    attach(s, room); s.timers.push(setInterval(() => tick(s), 500), setInterval(() => poll(s), POLL)); paint();
  }
  const close = id => { closing = Promise.resolve(rpc('battle_room_close', { p_room_id: id })).catch(() => {}); return closing; };
  function attach(s, room) {
    const fresh = !s.room || s.room.room_id !== room.room_id; s.room = room; s.code = room.room_code;
    if (room.peer_lang) s.foe.lang = room.peer_lang;
    if (fresh) {
      const c = o.client(); if (s.ch) c.removeChannel(s.ch); s.on = false; s.start = 0; s.clk = false;
      const ch = s.ch = c.channel('hero-english:room:' + room.room_id, { config: { private: true } });
      ch.on('broadcast', { event: 'x' }, m => s === S && ch === s.ch && recv(s, m && m.payload)).on('broadcast', { event: 'xleave' }, m => s === S && ch === s.ch && m && m.payload && m.payload.role !== s.room.role && gone(s))
        .subscribe(st => { if (s !== S || ch !== s.ch) return; s.on = st === 'SUBSCRIBED'; if (s.on) send(s); });
    }
    if (room.status === 'playing') clock(s);
  }
  async function poll(s) {                                              // 還沒看到對手前，每 2.5 秒確認房間狀態
    if (s !== S || s.seen || s.polling) return; s.polling = true;
    try { const r = await ask(s), room = r.data && r.data[0]; if (s === S && !s.seen && room) { attach(s, room); send(s); paint(); } } catch (e) { /* 下一輪再試 */ }
    s.polling = false;
  }
  async function clock(s) {                                             // 用伺服器時間同時開始，手機時鐘不準也沒關係
    if (s.clk) return; s.clk = true;
    try { const a = now(), r = await rpc('battle_room_clock', { p_room_id: s.room.room_id }), d = r.data && r.data[0], b = now();
      s.start = d && d.start_at_ms ? Math.min(Number(d.start_at_ms) - Number(d.server_now_ms) + (a + b) / 2, b + 6000) : b + 3000; } catch (e) { s.start = now() + 3000; }
  }

  /* ---------- 同步 ---------- */
  function send(s) {
    if (!s.ch || !s.on) return; const m = o.me(), y = s.me, f = s.foe; s.beat = now();
    const p = { v: 1, role: s.room.role, lang: o.lang, nm: text(m.n || '玩家', 12), h: m.h, lv: m.lv, dmg: y.dmg, miss: y.miss, heal: y.heal, heals: y.heals, combo: y.combo, dead: y.dead, sq: y.sq, ack: f.sq, hi: s.seen ? 1 : 0, w: s.q ? text(s.q.w, 24) : '', echo: s.seen ? [f.dmg, f.miss, f.heal, f.heals, f.sq] : null };
    Promise.resolve(s.ch.send({ type: 'broadcast', event: 'x', payload: p })).catch(() => {});
  }
  function recv(s, p) {
    if (!p || p.v !== 1 || p.role === s.room.role || !/^(host|guest)$/.test(p.role) || stage === 'end' && s.done) return;
    const f = s.foe, y = s.me, first = !s.seen, d0 = f.dmg, h0 = f.heal, q0 = f.sq; s.seen = now();
    for (const k of ['dmg', 'miss', 'heal']) f[k] = Math.max(f[k], int(p[k], 2000)); f.heal = Math.min(f.heal, RULE.heal * RULE.heals);
    f.heals = int(p.heals, RULE.heals); f.combo = int(p.combo, 999); f.sq = Math.max(f.sq, int(p.sq, 1e6)); f.ack = Math.max(f.ack || 0, int(p.ack, 1e6)); f.dead = f.dead || p.dead === true;
    f.n = text(p.nm || '對手', 12); f.h = String(p.h || 'h0'); f.lv = int(p.lv, 999) || 1; f.lang = LANG[p.lang] && Object.hasOwn(LANG, p.lang) ? p.lang : f.lang || foeLang; f.w = text(p.w, 24);
    /* 重新整理後回到同一局：用對手記得的數字接續 */
    if (first && !y.sq && Array.isArray(p.echo)) { const e = p.echo; y.dmg = int(e[0], 2000); y.miss = int(e[1], 2000); y.heal = int(e[2], RULE.heal * RULE.heals); y.heals = int(e[3], RULE.heals); y.sq = int(e[4], 1e6); }
    if (s.room.status !== 'playing') { s.room.status = 'playing'; clock(s); }
    if (first || f.sq > q0 || !p.hi) send(s);
    if (first) { if (stage === 'wait') { stage = 'fight'; paint(); } return settle(s); }
    if (stage !== 'fight') return;
    if (f.dmg > d0) { pose('me', 'hurt'); pose('foe', 'attack'); float('l', '−' + (f.dmg - d0), '#b91c1c'); snd('hurt'); }
    if (f.heal > h0) float('r', '+' + (f.heal - h0), '#15803d');
    settle(s); hud();
  }
  function settle(s) {
    const y = s.me, f = s.foe; if (s.done) return;
    if (!y.dead && myHp() <= 0) { y.dead = true; y.sq++; s.deadAt = now(); send(s); }
    if (f.dead) return finish(s, y.dead ? 'draw' : 'win');
    if (y.dead && ((f.ack || 0) >= y.sq || now() - s.deadAt > ACK)) finish(s, 'lose');
  }
  function gone(s) { if (s.done) return; if (stage === 'fight') return finish(s, s.me.dead ? 'lose' : 'win', '對手離開了對戰。'); quit('對手離開了，請重新配對。'); }
  function finish(s, r, msg) {
    if (s.done) return; s.done = r; s.why = msg || ''; send(s); stage = 'end'; s.timers.forEach(clearInterval); clearTimeout(s.nextT);
    setTimeout(() => { if (s.ch) { o.client().removeChannel(s.ch); s.ch = null; } }, 1500); close(s.room.room_id); snd(r); paint();
    if (o.onEnd) try { o.onEnd({ r, right: s.right || 0, wrong: s.wrong || 0, hp: myHp(), foe: { n: s.foe.n, h: s.foe.h, lang: s.foe.lang }, roomId: s.room.room_id }); } catch (e) { console.warn('HX_CROSS onEnd', e); }
  }
  /* 主動離開：對戰中離開算輸 */
  function quit(msg) {
    const s = S, fighting = stage === 'fight'; gen++; note = msg || '';
    if (s && !s.done) { s.timers.forEach(clearInterval); clearTimeout(s.nextT);
      const c = o.client(), ch = s.ch, old = s.room && s.room.room_id;
      /* 房間請求可能還在路上：等它回來再關，才不會留下沒人的空房讓別人配到 */
      if (old || s.pend) closing = Promise.resolve(ch && s.on ? ch.send({ type: 'broadcast', event: 'xleave', payload: { role: s.room.role } }) : 0).catch(() => {}).then(() => s.pend).then(id => id || old ? rpc('battle_room_close', { p_room_id: id || old }) : 0).catch(() => {}).then(() => { if (ch) c.removeChannel(ch); });
      if (fighting && !msg && o.onEnd) try { o.onEnd({ r: 'lose', left: true, right: s.right || 0, wrong: s.wrong || 0, hp: 0, foe: { n: s.foe.n, h: s.foe.h, lang: s.foe.lang }, roomId: s.room.room_id }); } catch (e) { console.warn('HX_CROSS onEnd', e); } }
    S = null; busy = false; stage = 'lobby'; if (!dead) paint();
  }
  function tick(s) {
    if (s !== S || s.done) return;
    if (stage === 'wait') { const e = $('[data-sec]'); if (e) e.textContent = Math.floor((now() - s.t0) / 1000); if (!s.lonely && now() - s.t0 > LONELY) { s.lonely = true; paint(); } return; }
    if (now() - (s.beat || 0) > BEAT) send(s);
    const quiet = now() - s.seen; if (quiet > LOST) return finish(s, s.me.dead ? 'lose' : 'void', s.me.dead ? '' : '和對手斷線太久，這局不算勝負。');
    if (s.slow !== quiet > SLOW) { s.slow = quiet > SLOW; hud(); }
    settle(s); if (s.done || s.go) return;
    const left = s.start ? Math.ceil((s.start - now()) / 1000) : 3, cd = $('.cd');
    if (left > 0) { if (cd && cd.textContent !== String(left)) { cd.textContent = left; snd('count'); } } else { s.go = true; if (cd) cd.remove(); next(s); }
  }

  /* ---------- 作答 ---------- */
  function next(s) {
    if (s !== S || s.done) return; let q = null; try { q = o.question(level); } catch (e) { console.warn('HX_CROSS question', e); }
    s.q = q && Array.isArray(q.opts) && q.opts[q.ans] != null ? q : null; s.pick = null; s.t = now(); send(s); ques();
    if (s.q && o.speak) try { o.speak(s.q.w); } catch (e) { /* 沒有聲音也能玩 */ }
  }
  function pick(i) {
    const s = S; if (!s || !s.q || s.pick != null || s.done || s.me.dead || !s.go) return;
    const y = s.me, ok = i === s.q.ans; s.pick = i;
    if (ok) { y.combo++; s.right = (s.right || 0) + 1; const d = hitOf(y.combo, foeHp()); y.dmg += d; pose('me', 'attack'); pose('foe', 'hurt'); float('r', '−' + d, '#b91c1c'); }
    else { y.combo = 0; s.wrong = (s.wrong || 0) + 1; y.miss += RULE.miss; pose('me', 'hurt'); float('l', '−' + RULE.miss, '#b91c1c'); }
    y.sq++; snd(ok ? 'ok' : 'no'); send(s); ques(); settle(s); if (s.done) return; hud(); s.nextT = setTimeout(() => next(s), ok ? 700 : 1600);
  }
  function drink() {
    const s = S, y = s && s.me; if (!s || s.done || !s.go || y.dead || y.heals >= RULE.heals || now() < (s.cd || 0)) return;
    const n = Math.min(RULE.heal, RULE.hp - myHp()); if (n <= 0) return;
    y.heal += n; y.heals++; y.sq++; s.cd = now() + RULE.healCd; float('l', '+' + n, '#15803d'); snd('heal'); send(s); hud(); setTimeout(() => s === S && hud(), RULE.healCd + 50);
  }

  /* ---------- 畫面 ---------- */
  const snd = k => { if (o.sound) try { o.sound(k); } catch (e) { /* 音效失敗不影響對戰 */ } };
  function pose(w, st) { const e = $(`.stage .${w} .art`); if (!e || stage !== 'fight') return; const h = w === 'me' ? o.me().h : S.foe.h; e.innerHTML = pic(h, st); e.classList.toggle('hit', st === 'hurt'); clearTimeout(poseT[w]); if (st !== 'idle') poseT[w] = setTimeout(() => pose(w, 'idle'), 650); }
  function float(c, t, col) { const e = $('.stage'); if (!e) return; const f = document.createElement('span'); f.className = 'fl ' + c; f.style.color = col; f.textContent = t; e.appendChild(f); setTimeout(() => f.remove(), 1000); }
  const bar = (w, n, l) => `<div class="${w}" style="${color(l)}"><div class="who">${tag(l)}<b>${esc(n)}</b></div><div class="bar"><i></i></div><div class="hp"></div></div>`;
  function hud() {
    if (stage !== 'fight' || !S) return;
    for (const [w, h] of [['me', myHp()], ['foe', foeHp()]]) { const b = $(`.bars .${w}`); b.querySelector('i').style.width = h + '%'; b.querySelector('.bar').classList.toggle('low', h <= RULE.low); const c = (w === 'me' ? S.me : S.foe).combo; b.querySelector('.hp').textContent = `${h} / ${RULE.hp}${c > 1 ? `・連對 ${c}` : ''}`; }
    const f = S.foe, n = RULE.heals - S.me.heals; $('.fw').textContent = S.slow ? '對手的連線不穩，正在等待…' : S.me.dead ? '正在確認結果…' : f.w ? `${f.n} 正在答：${f.w}` : '';
    const b = $('[data-x=heal]'); b.textContent = `回血藥水 ×${n}`; b.disabled = !S.go || n <= 0 || S.me.dead || myHp() >= RULE.hp || now() < (S.cd || 0);
  }
  function ques() {
    const s = S, e = $('.q'); if (!e) return; const q = s.q;
    e.innerHTML = !s.go ? '<p class="s">倒數結束就開始作答</p>' : !q ? '<p>這個難度沒有題目，請離開後換一個難度。</p>'
      : `<div class="w" lang="${o.lang}">${esc(q.w)}</div><div class="s">${esc(s.pick != null && q.after || q.sub || '')}</div><div class="ops">${q.opts.map((t, i) => `<button type="button" data-o="${i}"${s.pick != null ? ' disabled' : ''}${s.pick != null && i === q.ans ? ' class="ok"' : s.pick === i ? ' class="no"' : ''}>${s.pick != null && i === q.ans ? '✓ ' : s.pick === i ? '✗ ' : ''}${esc(t)}</button>`).join('')}</div>`;
    hud();
  }
  const msg = () => note ? `<p class="msg" role="status">${esc(note)}</p>` : '';
  const duo = (foe) => { const m = o.me(); return `<div class="duo"><div class="me"><div class="art">${pic(m.h, 'idle')}</div><b>${esc(text(m.n || '玩家', 12))}</b><span class="nt">${tag(o.lang)} 答${o.lang === 'ja' ? '日' : '英'}文題</span></div><div class="vs">VS</div><div class="foe${foe ? '' : ' ghost'}"><div class="art">${pic(foeLang === 'ja' ? 'h5' : 'h1', 'idle')}</div><b>？</b><span class="nt">${tag(foeLang)} 答${foeLang === 'ja' ? '日' : '英'}文題</span></div></div>`; };
  function paint() {
    if (dead) return; const m = o.me();
    if (stage === 'lobby') root.innerHTML = `<div class="col"><h2>英日跨服對戰</h2>${msg()}${duo()}
      <p class="nt">各答各的題目，打同一場。答對打對手 ${RULE.atk} 血，連對傷害更高；答錯自己扣 ${RULE.miss} 血。跨服不使用角色技能。</p>
      ${levels.length ? `<div class="row seg" role="group" aria-label="題目難度">${levels.map(([k, n]) => `<button type="button" data-lv="${esc(k)}" aria-pressed="${k === level}">${esc(n)}</button>`).join('')}</div>` : ''}
      <button type="button" class="go" data-x="mm">隨機配對</button>
      <div class="row"><button type="button" data-x="new">建立房間</button></div>
      <form class="row"><input name="code" aria-label="房間代碼" placeholder="輸入房間代碼" autocomplete="off" autocapitalize="characters" maxlength="8" value="${esc(codeIn)}"><button style="flex:none">加入</button></form>
      ${o.onExit ? '<button type="button" data-x="exit">返回</button>' : ''}</div>`;
    else if (stage === 'wait') root.innerHTML = `<div class="col"><h2>${S.mm ? '正在找對手' : '等同學加入'}</h2>${msg()}${duo()}
      ${S.mm ? '<p>會先找另一個版本的玩家，沒有的話就配同版本。</p>' : `<p class="code">${esc(S.code)}</p><p class="nt" style="text-align:center">請同學在自己的版本輸入這組代碼</p><button type="button" data-x="copy">複製代碼</button>`}
      <p class="nt" role="timer">已等待 <span data-sec>${Math.floor((now() - S.t0) / 1000)}</span> 秒</p>
      ${S.lonely ? '<p class="msg">現在可能沒有人在線上，可以繼續等，或晚點再試。</p>' : ''}
      ${S.lonely && o.onPractice ? '<button type="button" data-x="bot">先和機器人練習</button>' : ''}<button type="button" data-x="quit">取消</button></div>`;
    else if (stage === 'fight') { const f = S.foe; root.innerHTML = `<div class="bars">${bar('me', text(m.n || '玩家', 12), o.lang)}${bar('foe', f.n, f.lang)}</div>
      <div class="stage"><div class="me"><div class="art">${pic(m.h, 'idle')}</div></div><div class="foe"><div class="art">${pic(f.h, 'idle')}</div></div>${S.go ? '' : '<div class="cd" role="timer"></div>'}</div>
      <p class="fw" role="status"></p><div class="q"></div><div class="ft"><button type="button" data-x="heal"></button><button type="button" data-x="quit">離開（算輸）</button></div>`; ques(); }
    else { const r = S.done, f = S.foe, W = { win: ['你贏了！', 'win', 'lose'], lose: ['你輸了', 'lose', 'win'], draw: ['平手！', 'lose', 'lose'], void: ['不算勝負', 'idle', 'idle'] }[r]; root.innerHTML = `<div class="col"><p class="res" role="status">${W[0]}</p>${S.why ? `<p class="msg">${esc(S.why)}</p>` : ''}
      <div class="duo"><div class="me"><div class="art">${pic(m.h, W[1])}</div><b>${esc(text(m.n || '玩家', 12))}</b><span class="nt">${tag(o.lang)} 剩 ${myHp()} 血</span></div><div class="vs">VS</div><div class="foe"><div class="art">${pic(f.h, W[2])}</div><b>${esc(f.n)}</b><span class="nt">${tag(f.lang)} 剩 ${foeHp()} 血</span></div></div>
      <p style="text-align:center">答對 ${S.right || 0} 題，答錯 ${S.wrong || 0} 題</p><button type="button" class="go" data-x="again">${S.mm ? '再配對一場' : '回到準備畫面'}</button>${S.mm ? '<button type="button" data-x="lobby">回到準備畫面</button>' : ''}</div>`; }
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.o != null) return pick(+d.o);
    if (d.lv != null) { level = levels.find(x => String(x[0]) === d.lv)[0]; paint(); return $(`[data-lv="${d.lv}"]`).focus(); }
    switch (d.x) {
      case 'mm': return enter(true);
      case 'new': return enter(false, Array.from(crypto.getRandomValues(new Uint8Array(6)), n => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]).join(''));
      case 'heal': return drink();
      case 'quit':
        if (stage === 'fight' && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = '再按一次離開'; return void setTimeout(() => { delete b.dataset.sure; b.textContent = '離開（算輸）'; }, 3000); }
        return quit();
      case 'again': { const mm = S.mm; S = null; stage = 'lobby'; return mm ? enter(true) : paint(); }
      case 'lobby': S = null; stage = 'lobby'; return paint();
      case 'bot': quit(); return o.onPractice();
      case 'exit': return o.onExit();
      case 'copy': return Promise.resolve(navigator.clipboard && navigator.clipboard.writeText(S.code)).then(() => { b.textContent = navigator.clipboard ? '已複製' : '請長按代碼複製'; }, () => { b.textContent = '請長按代碼複製'; });
    }
  });
  root.addEventListener('input', e => { if (e.target.name === 'code') codeIn = e.target.value; });
  root.addEventListener('submit', e => { e.preventDefault(); enter(false, codeIn); });
  paint();
  return { destroy() { dead = true; quit(); el.replaceChildren(); }, leave: () => quit(), get stage() { return stage; }, get state() { return S && { me: { ...S.me, hp: myHp() }, foe: { ...S.foe, hp: foeHp() }, done: S.done || '', q: S.q, room: S.room }; } };
}
window.HX_CROSS = { mount, RULE, hpOf, hitOf };
})();
