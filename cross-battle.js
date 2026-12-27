/* 詞窮必敗：英日跨服對戰畫面（獨立模組；英文版、日文版用同一份檔案，要一起改）
   用法：const x = HX_CROSS.mount(容器, 設定)；x.destroy() 收掉。設定的說明和接進遊戲的程式碼在 docs/cross-battle-ui.md。
   配對有兩條路：
   1. 有給 o.gb（guest-battle.js 的 HX_GB）：走公開 Broadcast 頻道，訪客不用登入，兩版玩家在同一個大廳 wko-g:x:…。
   2. 沒給、或頻道連不上而玩家已登入：走資料庫房間，需要 supabase-leaderboard-cross.sql（battle_room_enter_cross）。

   怎麼共用同一局血條：雙方只交換「累計」數字（打出的傷害 dmg、答錯自傷 miss、補血 heal），兩邊用同一條 hpOf() 算血量。
   累計數字只會變大，所以訊息漏掉、重複或順序顛倒，下一則一到就會對齊。
   倒下由本人宣告（dead），另一方回覆已收到（ack）才定勝負；雙方同時倒下算平手。
   跨服不使用角色技能，每隻角色血量相同。分數由玩家端計算，不能當作防作弊的依據。 */
(function () {
'use strict';
const RULE = { hp: 100, atk: 10, combo: 2, comboMax: 6, miss: 5, heal: 15, heals: 3, healCd: 3000, low: 30, lowMul: .6 };
const POLL = 2500, BEAT = 4000, SLOW = 12000, LOST = 30000, ACK = 4000, LONELY = 30000, SAME = 8000, MEET = 12000;
const LANG = { en: ['英服', '英文版'], ja: ['日服', '日文版'] };
const LVN = { en: ['簡單', '普通', '困難', '極難', '地獄'], ja: ['N5', 'N4', 'N3', 'N2', 'N1'] };   // 難度等級 0～4 的名稱
const range = r => Array.isArray(r) && r.length === 2 && r.every(x => Number.isInteger(x) && x >= 0 && x <= 4) && r[0] <= r[1] ? [r[0], r[1]] : null;
const dfTxt = (l, r) => (r = range(r)) ? LVN[l][r[0]] + (r[1] > r[0] ? '～' + LVN[l][r[1]] : '') : '';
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
.xb h2{margin:0;font-size:22px;line-height:1.3}.xb p{margin:0}.xb .x-nt{font-size:14px;color:var(--sub)}
.xb h2{display:block;background:none;padding:0}.xb button,.xb input{font:inherit;margin:0;min-height:48px;border-radius:12px;border:2px solid var(--ink);background:#fff;color:var(--ink);padding:6px 14px}
.xb button{font-weight:700;cursor:pointer}.xb button:disabled{opacity:.5;cursor:default}
.xb button:focus-visible,.xb input:focus-visible{outline:3px solid #0b6fa4;outline-offset:2px}
.xb .x-go{background:var(--me);border-color:var(--me);color:#fff;font-size:18px;min-height:56px;width:100%}
.xb .x-col{display:grid;gap:14px}.xb .x-row{display:flex;gap:8px;flex-wrap:wrap}.xb .x-row>*{flex:1 1 0}
.xb .x-seg button{padding:6px 4px}.xb .x-seg button[aria-pressed=true]{background:var(--ink);color:#fff}
.xb .x-msg{background:#fff1c2;border-radius:10px;padding:8px 12px;font-size:15px}
.xb .x-tag{display:inline-block;border-radius:6px;padding:0 6px;font-size:13px;font-weight:700;line-height:1.6;color:#fff;background:var(--c)}
.xb .x-duo{display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:6px;background:linear-gradient(#ffe9c9,#ffd9a0);border-radius:16px;padding:14px 8px 8px;text-align:center}
.xb .x-duo b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.xb .x-duo .x-vs{align-self:center;font-size:26px;font-weight:900;color:var(--sub)}
.xb .x-art{height:132px}.xb .x-art svg{height:100%;width:100%;display:block}.xb .x-foe .x-art svg{transform:scaleX(-1)}
.xb .x-ghost svg{filter:brightness(0);opacity:.18}
.xb .x-code{font:800 34px/1.2 ui-monospace,monospace;letter-spacing:4px;text-align:center}
.xb .x-top{position:relative;display:flex;align-items:center;gap:8px;height:44px;margin-bottom:4px}.xb .x-top h2{font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.xb .x-top h2 span{font-size:14px;font-weight:400;color:var(--sub)}
.xb .x-bk{flex:none;width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center}
.xb .x-ask{position:absolute;z-index:6;left:0;right:0;top:48px;margin:auto;width:fit-content;max-width:100%;box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:6px 6px 6px 14px;border-radius:12px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25);font-size:15px;white-space:nowrap}.xb .x-ask button{min-height:44px;font-size:15px}
.xb .x-bars{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:6px}
.xb .x-who{display:flex;align-items:center;gap:6px;font-size:15px;height:22px}.xb .x-who b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.xb .x-foe .x-who{flex-direction:row-reverse}
.xb .x-bar{height:16px;border:2px solid var(--ink);border-radius:9px;background:#fff;overflow:hidden;margin-top:2px;display:flex}.xb .x-foe .x-bar{flex-direction:row-reverse}
.xb .x-bar{position:relative}.xb .x-bar i{position:relative;background:var(--c);transition:width .1s}.xb .x-bar u{position:absolute;top:0;bottom:0;left:0;background:#ffa98c;transition:width .3s ease-out .35s}.xb .x-bar.x-low i{background:#dc2626}
.xb .x-hp{font-size:14px;line-height:20px;height:20px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}.xb .x-foe .x-hp{text-align:right}
.xb .x-stage{position:relative;display:grid;grid-template-columns:1fr 1fr;background:linear-gradient(#ffe9c9,#ffd9a0);border-radius:16px;padding:16px 6px 4px;overflow:hidden}
.xb .x-art{transition:transform .15s}.xb .x-me .x-art[data-st=attack]{transform:translateX(10px)}.xb .x-foe .x-art[data-st=attack]{transform:translateX(-10px)}.xb .x-art[data-st=lose]{filter:grayscale(.8);opacity:.7}
.xb .x-df{display:inline-block;border-radius:999px;padding:0 8px;font-size:12px;font-weight:900;line-height:18px;white-space:nowrap;color:var(--ink);background:#fff1ad;box-shadow:0 1px 3px rgba(0,0,0,.25)}.xb .x-stage>.x-df{position:absolute;z-index:2;top:4px;font-size:11px;line-height:16px;pointer-events:none}.xb .x-dq{display:none}body.btOn.btR2 .xb .x-dq{display:block;flex:none}body.btOn.btR2 .xb .x-stage>.x-df{display:none}.xb .x-dl{left:6px}.xb .x-dr{right:46px}
.xb .x-fl{position:absolute;z-index:3;top:20px;font-weight:900;font-size:22px;text-shadow:0 0 3px #fff,0 0 3px #fff;animation:xbUp 1s ease-out both}.xb .x-fl.x-l{left:20%}.xb .x-fl.x-r{right:20%}
.xb .x-ft{display:flex;align-items:center;gap:8px;height:52px;margin-top:4px}.xb .x-fw{flex:1;font-size:14px;line-height:1.35;color:var(--sub);max-height:38px;overflow:hidden}.xb .x-pw{position:relative;flex:none}.xb .x-pw button{white-space:nowrap;font-size:15px}
.xb .x-hot{position:absolute;right:calc(100% + 4px);top:9px;height:30px;line-height:30px;padding:0 10px;border-radius:15px;background:#d92d20;color:#fff;font-size:14px;font-weight:800;white-space:nowrap;pointer-events:none;animation:xbHot .9s ease-in-out infinite}
.xb .x-q{position:relative;background:var(--card);border:2px solid var(--line);border-radius:16px;padding:10px 12px;margin-top:4px;text-align:center;height:328px}
.xb .x-q .x-w{height:44px;line-height:44px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:max(13px,min(30px,calc((82cqw - 96px) / var(--u,1))))}.xb .x-q .x-w,.xb .x-q .x-s{padding:0 48px}.xb .x-q .x-say{position:absolute;right:10px;top:16px;width:44px;height:44px;min-height:0;padding:0;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid var(--ai);background:var(--ai);color:#fff;touch-action:manipulation}.xb .x-q .x-say:active{transform:scale(.93)}.xb .x-q .x-say.playing{box-shadow:0 0 0 4px color-mix(in srgb,var(--ai) 35%,transparent)}
.xb .x-q .x-s{height:21px;font-size:14px;line-height:21px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xb .x-ops{display:grid;gap:8px;margin-top:7px;grid-template-rows:repeat(4,52px)}.xb .x-ops button{position:relative;width:100%;height:52px;min-height:0;padding:0 36px 0 14px;text-align:left;opacity:1;font-size:17px;line-height:1.15;overflow:hidden}.xb .x-ops span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;overflow-wrap:anywhere}
.xb .x-ops .x-ok{background:#15803d;border-color:#15803d;color:#fff}.xb .x-ops .x-no{background:#b91c1c;border-color:#b91c1c;color:#fff}.xb .x-ops .x-ok::after,.xb .x-ops .x-no::after{content:'✓';position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:18px}.xb .x-ops .x-no::after{content:'✗'}
#xbLow{position:fixed;inset:0;z-index:40;pointer-events:none;box-shadow:inset 0 0 46px 10px rgba(220,38,38,.5);animation:xbLow 1.8s ease-in-out infinite}
.xb .x-cd{position:absolute;inset:0;display:grid;place-items:center;font-size:72px;font-weight:900;color:var(--ink);background:rgba(255,233,201,.6)}
.xb .x-res{font-size:34px;font-weight:900;text-align:center;line-height:1.2}
.xb .x-hit{animation:xbHit .3s}
@keyframes xbLow{0%,100%{opacity:.35}50%{opacity:.85}}@keyframes xbHot{0%,100%{transform:translateX(-7px)}50%{transform:none}}
@keyframes xbUp{from{opacity:1}to{opacity:0;transform:translateY(-14px)}}@keyframes xbHit{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
@container (min-width:560px){.xb .x-ops{grid-template-columns:1fr 1fr;grid-template-rows:52px 52px}.xb .x-q{height:208px}.xb .x-art{height:170px}}
@media (max-height:700px){.xb .x-stage .x-art{height:96px}}
@media (max-height:620px) and (max-width:559px){.xb .x-stage{padding-top:12px}.xb .x-stage .x-art{height:62px}.xb .x-ops{gap:6px;margin-top:4px;grid-template-rows:repeat(4,45px)}.xb .x-ops button{height:45px}.xb .x-q{height:285px;padding-block:8px}}
/* 對戰中鎖在一頁（body.btOn 的 --o、--g 由 index.html 給）；角色圖吃剩下的高度 */
body.btOn #main>#xbBox,body.btOn .xb{width:100%}
.xb .x-h{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%)}
/* 版面 v2：上半場景、下半操作面板；高度變數和共用外觀在 index.html 的「對戰版面 v2」 */
body.btOn .xb .x-stage{grid-template-rows:auto minmax(0,1fr);gap:4px 10px;background:linear-gradient(#8fd0f7,#dff3ff 60%,#9fd38a 61%,#6fbf5c)}.xb .x-bgs{position:absolute;inset:0;z-index:-1;width:100%;height:100%}
body.btOn .xb .x-bars{grid-column:1/-1;gap:10px;margin:0}body.btOn .xb .x-bars>div{height:38px;padding:3px 9px 5px;border-radius:12px;background:rgba(255,255,255,.95);box-shadow:0 2px 8px rgba(0,0,0,.14);display:grid;grid-template-columns:minmax(0,1fr) auto;align-content:space-between;gap:0 6px}
body.btOn .xb .x-who,body.btOn .xb .x-foe .x-who{height:19px;flex-direction:row;font-size:13px;line-height:19px;gap:4px}body.btOn .xb .x-hp,body.btOn.btX .xb .x-hp,body.btOn .xb .x-foe .x-hp{position:static;margin:0;padding:0;height:19px;line-height:19px;font-size:13px;color:inherit;text-shadow:none;text-align:right}
.xb .x-who .x-tag{flex:none;white-space:nowrap;font-size:11px;line-height:15px;padding:0 4px}body.btOn .xb .x-bar,body.btOn .xb .x-foe .x-bar{grid-column:1/-1;grid-row:2;height:9px;margin:0;border:0;background:#e3d9cf;flex-direction:row}body.btOn .xb .x-bar i{background:#2f9e44;border-radius:9px}body.btOn .xb .x-bar.x-low i{background:#e03131}
body.btOn .xb .x-stage .x-art,body.btOn.btX .xb .x-stage .x-art{height:min(230px,calc(var(--ah) - var(--st) - 102px))}body.btOn .xb .x-stage>.x-me,body.btOn .xb .x-stage>.x-foe{align-self:end}
body.btOn .xb .x-stage>.x-df{top:calc(var(--st) + 9px);max-width:calc(50% - 65px);display:block}body.btOn .xb .x-stage>.x-dl{left:auto;right:calc(50% + 5px)}body.btOn .xb .x-stage>.x-dr{right:auto;left:calc(50% + 5px)}.xb .x-stage>.x-df{border:0}
body.btOn .xb .x-fl{top:40%;font-size:34px;-webkit-text-stroke:0}body.btOn .xb .x-cd{z-index:2;background:rgba(255,255,255,.35)}
body.btOn .xb .x-pan .x-q{grid-row:2/4;height:auto;margin:0;padding:0;border:0;border-radius:0;background:none;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:var(--q) auto;gap:6px}
.x-pan .x-wd{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 52px;min-width:0}body.btOn .xb .x-pan .x-w{height:auto;line-height:1.25;padding:0;max-width:100%;font-size:max(13px,min(36px,calc(var(--q)*.5),calc((100cqw - 130px)/var(--u,1))))}body.btOn .xb .x-pan .x-s{padding:0;height:auto;max-width:100%;font-size:13px;line-height:1.3;color:#7a4a26}
body.btOn .xb .x-pan .btSk{grid-row:1}body.btOn .xb .x-pan .x-pw{grid-row:4}.xb .btSk .x-tip.df{padding:0 9px;border-radius:99px;background:#2b7a3d;color:#fff;font-weight:700}
@media (prefers-reduced-motion:reduce){.xb .x-hit{animation:none}.xb .x-fl{animation-name:none}.xb .x-bar i,.xb .x-art{transition:none}.xb .x-hot,#xbLow{animation:none}#xbLow{opacity:.6}}`;

function mount(el, o) {
  if (!document.getElementById('xb-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'xb-css', textContent: CSS }));
  const foeLang = o.lang === 'ja' ? 'en' : 'ja', levels = o.levels || [];
  const root = document.createElement('div'); root.className = 'xb'; root.style.setProperty('--me', `var(--${o.lang})`); el.replaceChildren(root);
  const $ = s => root.querySelector(s), color = l => `--c:var(--${l})`, tag = l => `<span class="x-tag" style="${color(l)}">${LANG[l][0]}</span>`;
  const pic = (h, st, sk) => { const H = o.heroes, v = sk && window.HX_SHOW ? HX_SHOW.svg(H || null, h, sk, st) : ''; if (v) return v; if (H ? !Object.hasOwn(H, h) : !/^h\d{1,2}$/.test(h)) h = 'h0'; return (o.art ? o.art(h, st) : window.HX_POSE ? HX_POSE(H || null, h, st) : window.HX_ART ? HX_ART(H || null, 'l', st === 'hurt' ? 'def' : 'atk', H && H[h][3] && H[h][3].bot || 0, h) : '') || ''; };
  /* S：一局的全部狀態；gen 每次進房或離開加 1，舊的非同步結果就不會再影響畫面 */
  let S = null, gen = 0, stage = 'lobby', note = '', busy = false, level = levels.length ? levels[0][0] : null, codeIn = '', askT = 0, closing = Promise.resolve(), poseT = {}, dead = false;

  const myDf = () => range(o.range && o.range(level)), df = (l, r, c = '') => { const t = dfTxt(l, r); return t ? `<span class="x-df ${c}">${t}</span>` : ''; };
  const now = () => Date.now(), myHp = () => hpOf(S.me, S.foe), foeHp = () => hpOf(S.foe, S.me);
  const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[x % 31]).join('');
  const rpc = (n, a) => o.client().rpc(n, a);
  const why = e => { const m = String(e && (e.message || e.code) || ''); return /PGRST202|42883|could not find the function/i.test(m + (e && e.code)) ? '跨服對戰還沒啟用，請先執行跨服 SQL。' : /[\u4e00-\u9fff]/.test(m) ? m : '連線失敗，請檢查網路後再試一次。'; };

  /* ---------- 進房、配對 ---------- */
  const ask = s => { const p = Promise.resolve(rpc('battle_room_enter_cross', { p_room_code: s.mm ? null : s.code, p_matchmaking: s.mm, p_lang: o.lang, p_stage: !!o.stage })); s.pend = p.then(r => r && r.data && r.data[0] && r.data[0].room_id, () => null); return p; };
  async function enter(mm, code) {
    if (busy) return; note = '';
    const G = o.gb && o.gb();
    if (!o.client || !o.client()) { note = '目前連不到對戰伺服器，請檢查網路後再試。'; return paint(); }
    if (!G && o.loggedIn && !o.loggedIn()) { if (o.onLogin) o.onLogin(); note = '真人對戰要先登入。'; return paint(); }
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!mm && code.length < 4) { note = '房間代碼要 4～8 個英文字母或數字。'; return paint(); }
    const g = ++gen, s = { mm, code, t0: now(), me: side(), foe: side(), seen: 0, room: null, ch: null, on: false, timers: [] };
    S = s; stage = 'wait'; s.timers.push(setInterval(() => tick(s), 500)); paint(); await closing; if (g !== gen) return;
    if (G) open(s, G); else dbRoom(s, g);
  }
  /* 路線 1：公開頻道，不用登入。代號開頭 E／J 是版本，隨機配對前 8 秒只找另一個版本，之後同版本也可以 */
  const env = o.stage ? 'stg' : 'pub';
  function open(s, G) {
    const c = o.client(), L = o.lang === 'ja' ? 'J' : 'E', g = gen; s.G = G;
    s.find = G.find({ client: c, lang: 'x', env, code: s.mm ? '' : s.code, cid: L + rand(8),
      want: id => !s.mm || id[0] !== L || now() - s.t0 > SAME,
      ready: () => s === S && stage === 'wait' && !s.room,
      onPair: p => { if (s === S && !s.room) pair(s, G, p); },
      onState: ok => { if (s !== S || s.room) return; if (ok) { s.net = true; return paint(); }
        s.G = s.find = null; if (o.loggedIn && o.loggedIn()) return dbRoom(s, g);
        s.timers.forEach(clearInterval); gen++; S = null; stage = 'lobby'; note = '目前連不到真人對手，請晚點再試。'; paint(); } });
  }
  async function pair(s, G, p) {
    const c = o.client(); s.find = null; s.pairAt = now(); s.room = { room_id: '', room_code: s.code, role: p.role, status: 'playing' }; paint();
    try { const ch = await G.join(c, `wko-g:x:${env}:b:${p.room}`, x => wire(s, x), (st, x) => { if (s === S && s.ch === x) { s.on = st === 'SUBSCRIBED'; if (s.on) send(s); } });
      if (s !== S || s.done) return void G.drop(c, ch); s.ch = ch; s.on = true; send(s);
    } catch (e) { if (s === S) quit('對戰頻道連不上，請再配對一次。'); }
  }
  const drop = (s, ch) => s.G ? s.G.drop(o.client(), ch) : o.client().removeChannel(ch);
  /* 路線 2：資料庫房間，要登入 */
  async function dbRoom(s, g) {
    busy = true; let r; try { r = await ask(s); } catch (e) { r = { error: e }; }
    if (g !== gen) return;                                              // 等待中按了取消，quit() 會負責關房
    const room = r && r.data && r.data[0]; busy = false;
    if (!room) { s.timers.forEach(clearInterval); gen++; S = null; stage = 'lobby'; note = why(r && r.error); return paint(); }
    if (!s.mm && room.room_code !== s.code) note = '已回到你上一個還沒結束的房間。';
    attach(s, room); s.timers.push(setInterval(() => poll(s), POLL)); paint();
  }
  const close = id => { if (id) closing = Promise.resolve(rpc('battle_room_close', { p_room_id: id })).catch(() => {}); };
  const wire = (s, ch) => ch.on('broadcast', { event: 'x' }, m => s === S && ch === s.ch && recv(s, m && m.payload)).on('broadcast', { event: 'xleave' }, m => s === S && ch === s.ch && m && m.payload && m.payload.role !== s.room.role && gone(s));
  function attach(s, room) {
    const fresh = !s.room || s.room.room_id !== room.room_id; s.room = room; s.code = room.room_code;
    if (room.peer_lang) s.foe.lang = room.peer_lang;
    if (fresh) {
      const c = o.client(); if (s.ch) c.removeChannel(s.ch); s.on = false; s.start = 0; s.clk = false;
      const ch = s.ch = c.channel('hero-english:room:' + room.room_id, { config: { private: true } });
      wire(s, ch); ch.subscribe(st => { if (s !== S || ch !== s.ch) return; s.on = st === 'SUBSCRIBED'; if (s.on) send(s); });
    }
    if (room.status === 'playing') clock(s);
  }
  async function poll(s) {                                              // 還沒看到對手前，每 2.5 秒確認房間狀態
    if (s !== S || s.seen || s.polling) return; s.polling = true;
    try { const r = await ask(s), room = r.data && r.data[0]; if (s === S && !s.seen && room) { attach(s, room); send(s); paint(); } } catch (e) { /* 下一輪再試 */ }
    s.polling = false;
  }
  async function clock(s) {                                             // 用伺服器時間同時開始，手機時鐘不準也沒關係
    if (s.clk || !s.room.room_id) return; s.clk = true;
    try { const a = now(), r = await rpc('battle_room_clock', { p_room_id: s.room.room_id }), d = r.data && r.data[0], b = now();
      s.start = d && d.start_at_ms ? Math.min(Number(d.start_at_ms) - Number(d.server_now_ms) + (a + b) / 2, b + 6000) : b + 3000; } catch (e) { s.start = now() + 3000; }
  }

  /* ---------- 同步 ---------- */
  function send(s) {
    if (!s.ch || !s.on) return; const m = o.me(), y = s.me, f = s.foe; s.beat = now();
    const p = { v: 1, role: s.room.role, lang: o.lang, nm: text(m.n || '玩家', 12), h: m.h, sk: m.sk || '', lv: m.lv, df: myDf(), dmg: y.dmg, miss: y.miss, heal: y.heal, heals: y.heals, combo: y.combo, dead: y.dead, sq: y.sq, ack: f.sq, hi: s.seen ? 1 : 0, in: s.G && s.room.role === 'host' && s.start ? s.start - now() : null, w: s.q ? text(s.q.w, 24) : '', echo: s.seen ? [f.dmg, f.miss, f.heal, f.heals, f.sq] : null };
    Promise.resolve(s.ch.send({ type: 'broadcast', event: 'x', payload: p })).catch(() => {});
  }
  function recv(s, p) {
    if (!p || p.v !== 1 || p.role === s.room.role || !/^(host|guest)$/.test(p.role) || stage === 'end' && s.done) return;
    const f = s.foe, y = s.me, first = !s.seen, d0 = f.dmg, m0 = f.miss || 0, h0 = f.heal, q0 = f.sq; s.seen = now();
    for (const k of ['dmg', 'miss', 'heal']) f[k] = Math.max(f[k], int(p[k], 2000)); f.heal = Math.min(f.heal, RULE.heal * RULE.heals);
    f.heals = int(p.heals, RULE.heals); f.combo = int(p.combo, 999); f.sq = Math.max(f.sq, int(p.sq, 1e6)); f.ack = Math.max(f.ack || 0, int(p.ack, 1e6)); f.dead = f.dead || p.dead === true;
    f.n = text(p.nm || '對手', 12); f.h = String(p.h || 'h0'); f.sk = window.HX_SHOW ? HX_SHOW.clean(p.sk, f.h) : ''; f.lv = int(p.lv, 999) || 1; f.lang = LANG[p.lang] && Object.hasOwn(LANG, p.lang) ? p.lang : f.lang || foeLang; f.df = range(p.df); f.w = text(p.w, 24);
    /* 重新整理後回到同一局：用對手記得的數字接續 */
    if (first && !y.sq && Array.isArray(p.echo)) { const e = p.echo; y.dmg = int(e[0], 2000); y.miss = int(e[1], 2000); y.heal = int(e[2], RULE.heal * RULE.heals); y.heals = int(e[3], RULE.heals); y.sq = int(e[4], 1e6); }
    if (s.room.status !== 'playing') { s.room.status = 'playing'; clock(s); }
    /* 公開頻道沒有伺服器時間：房主決定開始時間，用「還剩幾毫秒」傳給對方，手機時鐘不準也沒關係 */
    if (s.G && !s.go) { if (s.room.role === 'host') s.start = s.start || now() + 4000; else if (Number.isFinite(p.in)) { const t = now() + Math.max(0, Math.min(6000, p.in)); s.start = s.start ? Math.min(s.start, t) : t; } }
    if (first || f.sq > q0 || !p.hi) send(s);
    if (first) { if (stage === 'wait') { stage = 'fight'; paint(); } return settle(s); }
    if (stage !== 'fight') return;
    if (f.dmg > d0) { pose('me', 'hurt'); pose('foe', 'attack'); float('l', '−' + (f.dmg - d0), '#b91c1c'); snd('hurt'); }
    if (f.heal > h0) { float('r', '+' + (f.heal - h0), '#15803d'); if (f.dmg <= d0) pose('foe', 'win'); }
    if (f.miss > m0) { float('r', '−' + (f.miss - m0), '#b91c1c'); if (f.dmg <= d0) pose('foe', 'hurt'); }   // 對手答錯，自己扣血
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
    if (s.done) return; s.done = r; s.why = msg || ''; send(s); stage = 'end'; s.timers.forEach(clearInterval); clearTimeout(s.nextT); clearTimeout(askT);
    setTimeout(() => { if (s.ch) { drop(s, s.ch); s.ch = null; } }, 1500); close(s.room.room_id); snd(r);
    if (o.onEnd) try { s.rew = o.onEnd({ r, right: s.right || 0, wrong: s.wrong || 0, hp: myHp(), foe: { n: s.foe.n, h: s.foe.h, lang: s.foe.lang }, words: s.words || [], roomId: s.room.room_id }); } catch (e) { console.warn('HX_CROSS onEnd', e); }
    paint();
  }
  /* 主動離開：對戰中離開算輸 */
  function quit(msg) {
    const s = S, fighting = stage === 'fight'; gen++; note = msg || '';
    if (s && !s.done) { s.timers.forEach(clearInterval); clearTimeout(s.nextT);
      if (s.find) s.find.stop();
      const ch = s.ch, old = s.room && s.room.room_id;
      /* 房間請求可能還在路上：等它回來再關，才不會留下沒人的空房讓別人配到 */
      if (ch || old || s.pend) closing = Promise.resolve(ch && s.on ? ch.send({ type: 'broadcast', event: 'xleave', payload: { role: s.room.role } }) : 0).catch(() => {}).then(() => s.pend).then(id => id || old ? rpc('battle_room_close', { p_room_id: id || old }) : 0).catch(() => {}).then(() => { if (ch) return drop(s, ch); });
      if (fighting && !msg && o.onEnd) try { o.onEnd({ r: 'lose', left: true, right: s.right || 0, wrong: s.wrong || 0, hp: 0, foe: { n: s.foe.n, h: s.foe.h, lang: s.foe.lang }, words: s.words || [], roomId: s.room.room_id }); } catch (e) { console.warn('HX_CROSS onEnd', e); } }
    S = null; busy = false; stage = 'lobby'; if (!dead) paint();
  }
  function tick(s) {
    if (s !== S || s.done) return;
    const gap = now() - (s.tk || now()); s.tk = now(); if (gap > 3000 && s.seen) s.seen += gap;   // 自己的手機剛從背景回來，先不算對手斷線
    if (s.G && s.on && !s.go) send(s);
    if (stage === 'wait' && s.pairAt && now() - s.pairAt > MEET) return quit('對手沒有連上，請再配對一次。');
    if (stage === 'wait') { const e = $('[data-sec]'); if (e) e.textContent = Math.floor((now() - s.t0) / 1000); if (!s.lonely && now() - s.t0 > LONELY) { s.lonely = true; paint(); } return; }
    if (now() - (s.beat || 0) > BEAT) send(s);
    const quiet = now() - s.seen; if (quiet > LOST) return finish(s, s.me.dead ? 'lose' : 'void', s.me.dead ? '' : '和對手斷線太久，這局不算勝負。');
    if (s.slow !== quiet > SLOW) { s.slow = quiet > SLOW; hud(); }
    settle(s); if (s.done || s.go) return;
    const left = s.start ? Math.min(3, Math.ceil((s.start - now()) / 1000)) : 3, cd = $('.x-cd');
    if (left > 0) { if (cd && cd.textContent !== String(left)) { cd.textContent = left; snd('count'); } } else { s.go = true; if (cd) cd.remove(); snd('go'); next(s); }
  }

  /* ---------- 作答 ---------- */
  function next(s) {
    if (s !== S || s.done) return; let q = null; try { q = o.question(level); } catch (e) { console.warn('HX_CROSS question', e); }
    s.q = q && Array.isArray(q.opts) && q.opts[q.ans] != null ? q : null; s.pick = null; if (s.q) (s.words = s.words || []).push(s.q.w); send(s); ques();
    if (s.q && o.speak) try { o.speak(s.q.w); } catch (e) { /* 沒有聲音也能玩 */ }
  }
  function pick(i) {
    const s = S; if (!s || !s.q || s.pick != null || s.done || s.me.dead || !s.go) return;
    const y = s.me, ok = i === s.q.ans; s.pick = i;
    if (ok) { y.combo++; s.right = (s.right || 0) + 1; const d = hitOf(y.combo, foeHp()); y.dmg += d; pose('me', 'attack'); pose('foe', 'hurt'); float('r', '−' + d, '#b91c1c'); }
    else { y.combo = 0; s.wrong = (s.wrong || 0) + 1; y.miss += RULE.miss; pose('me', 'hurt'); float('l', '−' + RULE.miss, '#b91c1c'); }
    y.sq++; snd(ok ? 'ok' : 'no'); if (o.onAnswer) try { o.onAnswer(s.q, ok); } catch (e) { console.warn('HX_CROSS onAnswer', e); }
    send(s); ques(); settle(s); if (s.done) return; hud(); s.nextT = setTimeout(() => next(s), ok ? 700 : 1600);
  }
  function drink() {
    const s = S, y = s && s.me; if (!s || s.done || !s.go || y.dead || y.heals >= RULE.heals || now() < (s.cd || 0)) return;
    const n = Math.min(RULE.heal, RULE.hp - myHp()); if (n <= 0) return;
    y.heal += n; y.heals++; y.sq++; s.cd = now() + RULE.healCd; float('l', '+' + n, '#15803d'); snd('heal'); send(s); hud(); setTimeout(() => s === S && hud(), RULE.healCd + 50);
  }

  /* ---------- 畫面 ---------- */
  const snd = k => { if (o.sound) try { o.sound(k); } catch (e) { /* 音效失敗不影響對戰 */ } };
  function pose(w, st) { const e = $(`.x-stage .x-${w} .x-art`); if (!e || stage !== 'fight') return; const h = w === 'me' ? o.me() : S.foe; e.innerHTML = pic(h.h, st, h.sk); e.dataset.st = st; e.classList.toggle('x-hit', st === 'hurt'); clearTimeout(poseT[w]); if (st !== 'idle') poseT[w] = setTimeout(() => pose(w, 'idle'), 650); }
  function float(c, t, col) { const e = $('.x-stage'); if (!e) return; const f = document.createElement('span'); f.className = 'x-fl x-' + c; f.style.color = col; f.textContent = t; e.appendChild(f); setTimeout(() => f.remove(), 1000); if (t[0] === '−' && window.HX_BX) HX_BX.xhit(e, c === 'l' ? 'me' : 'foe'); }
  const bar = (w, n, l) => `<div class="x-${w}" style="${color(l)}"><div class="x-who">${tag(l)}<b>${esc(n)}</b></div><div class="x-hp"></div><div class="x-bar"><u></u><i></i></div></div>`;
  function glow(on) { let e = document.getElementById('xbLow'); if (!on) { if (e) e.remove(); return; } if (!e) { e = document.createElement('div'); e.id = 'xbLow'; e.setAttribute('aria-hidden', 'true'); document.body.appendChild(e); } }
  const ARROW = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function ask2(on) { const a = $('.x-ask'), b = $('.x-bk'); if (!a) return; a.hidden = !on; b.setAttribute('aria-expanded', on); clearTimeout(askT); if (on) askT = setTimeout(() => ask2(false), 5000); }
  function hud() {
    if (stage !== 'fight' || !S) return;
    for (const [w, h] of [['me', myHp()], ['foe', foeHp()]]) { const b = $(`.x-bars .x-${w}`); b.querySelector('i').style.width = b.querySelector('u').style.width = h + '%'; b.querySelector('.x-bar').classList.toggle('x-low', h <= RULE.low); b.querySelector('.x-hp').textContent = `${h}/${RULE.hp}`; }
    const f = S.foe, n = RULE.heals - S.me.heals; $('.x-fw').textContent = S.slow ? '對手的連線不穩，正在等待…' : S.me.dead ? '正在確認結果…' : f.w ? `對手${f.combo > 1 ? `連對 ${f.combo}・` : ''}正在答：${f.w}` : '⚔️ 答對攻擊對手，答錯自己扣血';
    /* 技能列第二行：減傷與連對，只在生效時說明 */
    const tip = $('.x-tip'), lowMe = S.go && myHp() > 0 && myHp() <= RULE.low, cut = Math.round((1 - RULE.lowMul) * 100); tip.classList.toggle('df', lowMe);
    tip.textContent = lowMe ? `🛡️ ${RULE.low} 血以下：受傷減少 ${cut}%` : S.go && foeHp() <= RULE.low ? `🎯 對手血量低，也少受 ${cut}% 傷害` : S.me.combo > 1 ? `🔥 連對 ${S.me.combo}，下一擊 −${hitOf(S.me.combo + 1, foeHp())}` : '連續答對，傷害更高';
    const b = $('[data-x=heal]'); b.textContent = n <= 0 ? '藥水用完了' : now() < (S.cd || 0) ? `＋ 冷卻中（${n}）` : `＋ 回血 +${RULE.heal}（${n}）`; b.disabled = !S.go || n <= 0 || S.me.dead || myHp() >= RULE.hp || now() < (S.cd || 0);
    const hot = myHp() > 0 && myHp() < RULE.low && n > 0; $('.x-hot').hidden = !hot; glow(hot);
  }
  const wide = w => { let u = 0; for (const c of String(w)) u += c.charCodeAt(0) > 255 ? 1 : /[mw]/i.test(c) ? .95 : .62; return Math.max(1, u).toFixed(2); };   // 單字大約幾個全形字寬，用來縮字體
  const SPK = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.6 5.8a9 9 0 0 1 0 12.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  function ques() {
    const s = S, e = $('.x-q'); if (!e) return; const q = s.q;
    e.innerHTML = !s.go ? '<div class="x-wd"><p class="x-s">倒數結束就開始作答</p></div>' : !q ? '<div class="x-wd"><p class="x-s">這個難度沒有題目，請換一個難度</p></div>'
      : `<div class="x-wd">${o.speak ? `<button type="button" class="x-say" data-x="say" aria-label="重播單字發音" title="重播單字發音">${SPK}</button>` : ''}<div class="x-w" lang="${o.lang}" style="--u:${wide(q.w)}">${esc(q.w)}</div><div class="x-s">${esc(s.pick != null && q.after || q.sub || '')}</div></div><div class="x-ops">${q.opts.map((t, i) => `<button type="button" data-o="${i}"${s.pick != null ? ' disabled' : ''}${s.pick != null && i === q.ans ? ' class="x-ok"' : s.pick === i ? ' class="x-no"' : ''}><span>${esc(t)}</span></button>`).join('')}</div>`;
    if (o.fit) o.fit();
    hud();
  }
  const msg = () => note ? `<p class="x-msg" role="status">${esc(note)}</p>` : '';
  const duo = (foe) => { const m = o.me(); return `<div class="x-duo"><div class="x-me"><div class="x-art">${pic(m.h, 'idle', m.sk)}</div><b>${esc(text(m.n || '玩家', 12))}</b><span class="x-nt">${tag(o.lang)} ${df(o.lang, myDf())}</span></div><div class="x-vs">VS</div><div class="x-foe${foe ? '' : ' x-ghost'}"><div class="x-art">${pic(foeLang === 'ja' ? 'h5' : 'h1', 'idle')}</div><b>？</b><span class="x-nt">${tag('en')} 或 ${tag('ja')}</span></div></div>`; };
  function paint() {
    if (dead) return; const m = o.me(); if (stage !== 'fight') glow(false);
    if (stage === 'lobby') root.innerHTML = `<div class="x-col"><div class="x-top" style="margin:0">${o.onExit ? `<button type="button" class="x-bk" data-x="exit" aria-label="返回">${ARROW}</button>` : ''}<h2>英日跨服對戰</h2></div>${msg()}${duo()}
      <p class="x-nt">各答各的題目，打同一場。答對打對手 ${RULE.atk} 血，連對傷害更高；答錯自己扣 ${RULE.miss} 血。跨服不使用角色技能。只配真人，英服、日服都能一起打。${o.gb ? '不用登入就能玩。' : ''}</p>
      ${levels.length ? `<div class="x-row x-seg" role="group" aria-label="題目難度">${levels.map(([k, n]) => `<button type="button" data-lv="${esc(k)}" aria-pressed="${k === level}">${esc(n)}</button>`).join('')}</div>` : ''}
      <button type="button" class="x-go" data-x="mm">隨機配對</button>
      <div class="x-row"><button type="button" data-x="new">建立房間</button></div>
      <form class="x-row"><input name="code" aria-label="房間代碼" placeholder="輸入房間代碼" autocomplete="off" autocapitalize="characters" maxlength="8" value="${esc(codeIn)}"><button style="flex:none">加入</button></form></div>`;
    else if (stage === 'wait') root.innerHTML = `<div class="x-col"><h2>${S.pairAt ? '找到對手，連線中' : S.mm ? '正在找對手' : '等同學加入'}</h2>${msg()}${window.HX_LOAD ? HX_LOAD.html(S.pairAt ? '找到對手，連線中…' : S.mm ? '正在找對手…' : '等同學加入…') : duo()}
      ${S.mm ? '<p>只配真人。會先找另一個伺服器的玩家，沒有的話就配同伺服器。</p>' : `<p class="x-code">${esc(S.code)}</p><p class="x-nt" style="text-align:center">請同學在「英日跨服對戰」輸入這組代碼</p><button type="button" data-x="copy">複製代碼</button>`}
      <p class="x-nt" role="timer">已等待 <span data-sec>${Math.floor((now() - S.t0) / 1000)}</span> 秒</p>
      ${S.lonely ? '<p class="x-msg">現在可能沒有人在線上，可以繼續等，或晚點再試。</p>' : ''}
      <button type="button" data-x="quit">取消</button></div>`;
    else if (stage === 'fight') { const f = S.foe; root.innerHTML = `<i class="arena" hidden></i><h2 class="x-h">英日跨服對戰 <span>${S.mm ? '隨機配對' : '房間 ' + esc(S.code)}</span></h2>
      <div class="x-stage">${o.bg ? o.bg() : ''}<button type="button" class="x-bk" data-x="back" aria-label="離開對戰" aria-expanded="false">${ARROW}</button><div class="x-ask" role="alertdialog" aria-label="確定要離開對戰嗎？" hidden><b>離開算輸</b><button type="button" data-x="quit">離開</button><button type="button" data-x="stay">繼續</button></div>${df(o.lang, myDf(), 'x-dl')}${df(f.lang, f.df, 'x-dr')}
      <div class="x-bars">${bar('me', text(m.n || '玩家', 12), o.lang)}${bar('foe', f.n, f.lang)}</div><div class="x-me"><div class="x-art">${pic(m.h, 'idle', m.sk)}</div></div><div class="x-foe"><div class="x-art">${pic(f.h, 'idle', f.sk)}</div></div>${S.go ? '' : '<div class="x-cd" role="timer"></div>'}</div>
      <section class="x-pan" aria-label="作答區"><div class="btSk"><p class="x-fw" role="status"></p><p class="x-tip"></p></div><div class="x-q"></div><div class="x-pw"><span class="x-hot" aria-hidden="true" hidden>快補血 👉</span><button type="button" data-x="heal"></button></div></section>`; ques(); }
    else { const r = S.done, f = S.foe, W = { win: ['你贏了！', 'win', 'lose'], lose: ['你輸了', 'lose', 'win'], draw: ['平手！', 'lose', 'lose'], void: ['不算勝負', 'idle', 'idle'] }[r]; root.innerHTML = `<div class="x-col"><p class="x-res" role="status">${W[0]}</p>${S.why ? `<p class="x-msg">${esc(S.why)}</p>` : ''}
      <div class="x-duo"><div class="x-me"><div class="x-art" data-st="${W[1]}">${pic(m.h, W[1], m.sk)}</div><b>${esc(text(m.n || '玩家', 12))}</b><span class="x-nt">${tag(o.lang)} ${df(o.lang, myDf())}<br>剩 ${myHp()} 血</span></div><div class="x-vs">VS</div><div class="x-foe"><div class="x-art" data-st="${W[2]}">${pic(f.h, W[2], f.sk)}</div><b>${esc(f.n)}</b><span class="x-nt">${tag(f.lang)} ${df(f.lang, f.df)}<br>剩 ${foeHp()} 血</span></div></div>
      <p style="text-align:center">答對 ${S.right || 0} 題，答錯 ${S.wrong || 0} 題${S.rew ? `，${esc(S.rew)}` : ''}</p><button type="button" class="x-go" data-x="again">${S.mm ? '再配對一場' : '回到準備畫面'}</button>${S.mm ? '<button type="button" data-x="lobby">回到準備畫面</button>' : ''}${o.words ? o.words(S.words || []) : ''}</div>`; }
    if (o.onStage) o.onStage(stage);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.o != null) return pick(+d.o);
    if (d.lv != null) { level = levels.find(x => String(x[0]) === d.lv)[0]; paint(); return $(`[data-lv="${d.lv}"]`).focus(); }
    switch (d.x) {
      case 'mm': return enter(true);
      case 'new': return enter(false, rand(6));
      case 'heal': return drink();
      case 'say': if (S && S.q && !S.done && o.speak) try { o.speak(S.q.w); } catch (err) { /* 沒有聲音也能玩 */ } return;
      case 'back': return ask2($('.x-ask').hidden);
      case 'stay': return ask2(false);
      case 'quit': return quit();
      case 'again': { const mm = S.mm; S = null; stage = 'lobby'; return mm ? enter(true) : paint(); }
      case 'lobby': S = null; stage = 'lobby'; return paint();
      case 'exit': return o.onExit();
      case 'copy': return Promise.resolve(navigator.clipboard && navigator.clipboard.writeText(S.code)).then(() => { b.textContent = navigator.clipboard ? '已複製' : '請長按代碼複製'; }, () => { b.textContent = '請長按代碼複製'; });
    }
  });
  root.addEventListener('input', e => { if (e.target.name === 'code') codeIn = e.target.value; });
  root.addEventListener('submit', e => { e.preventDefault(); enter(false, codeIn); });
  /* 關掉網頁：馬上告訴對手。資料庫房間可以重新整理後接續，所以不送 */
  const bye = () => { if (S && S.G && S.ch && !S.done) try { S.ch.send({ type: 'broadcast', event: 'xleave', payload: { role: S.room.role } }); } catch (e) { /* 正在關頁 */ } };
  addEventListener('pagehide', bye); paint();
  return { redraw() { if (!dead && S && S.seen && stage === 'fight') pose('foe', 'idle'); }, destroy() { dead = true; quit(); glow(false); clearTimeout(askT); removeEventListener('pagehide', bye); el.replaceChildren(); }, leave: () => quit(), get stage() { return stage; }, get state() { return S && { start: S.start, mm: S.mm, code: S.code, me: { ...S.me, hp: myHp() }, foe: { ...S.foe, hp: foeHp() }, done: S.done || '', q: S.q, room: S.room }; } };
}
window.HX_CROSS = { mount, RULE, hpOf, hitOf };
})();
