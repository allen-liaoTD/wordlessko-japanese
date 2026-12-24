/* 詞窮必敗・免登入真人對戰（英文版、日文版共用同一份）
   1. HX_GB.client：用「另一個」Supabase 連線做匿名登入。遊戲的帳號狀態不變，所以訪客不會寫雲端存檔、排行榜或角色統計。
      專案沒開匿名登入、或人數超過上限時回傳 null，由 2 接手。
   2. HX_GB.find：公開 Broadcast 頻道配對，不需要帳號。已登入的人等待時也會同時聽，所以訪客和同學配得到。
   3. HX_GB.join：開頻道。先試私有頻道（執行過 supabase-guest-battle.sql 才能用），被拒絕再試公開頻道。
   頻道名稱：wko-g:<en|ja|x>:<pub|stg>:mm（隨機配對大廳）、…:r:<代碼>（房間代碼）、…:b:<亂數>（配對成功後的對戰頻道） */
(function () {
'use strict';
const rnd = n => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => A[x % 32]).join(''); };
const limit = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('連線逾時')), ms))]);

/* ---------- 連線紀錄：印在 console，也給對戰頁最下面顯示，方便除錯 ---------- */
const log = [];
function trace(m) { const d = new Date(), t = [d.getHours(), d.getMinutes(), d.getSeconds()].map(x => String(x).padStart(2, '0')).join(':'); log.push(t + ' ' + m); if (log.length > 30) log.shift(); try { console.info('[對戰連線] ' + m); } catch (e) {} }

/* ---------- 匿名登入 ---------- */
let anon = null, busy = null, retryAt = 0;
function client(url, key) {
  if (anon) return Promise.resolve(anon);
  if (Date.now() < retryAt) return Promise.resolve(null);
  if (busy) return busy;
  return busy = (async () => {
    try {
      const c = window.supabase.createClient(url, key, { auth: { storageKey: 'wko-guest-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
      let { data } = await limit(c.auth.getSession(), 5000), s = data && data.session;
      if (!s) { const r = await limit(c.auth.signInAnonymously(), 5000); if (r.error) throw r.error; s = r.data && r.data.session; }
      if (!s) throw new Error('沒有匿名登入資料');
      try { await c.realtime.setAuth(); } catch (e) {}
      trace('匿名登入成功，可以用資料庫房間'); return anon = c;
    } catch (e) { trace('匿名登入不能用（' + (e && e.message || e) + '），只走 Broadcast'); retryAt = Date.now() + 300000; return null; } finally { busy = null; }
  })();
}

/* ---------- 開頻道 ---------- */
let mode = '';                                   // 記住上次成功的方式，下次不用重試
const closing = new Map();                       // supabase-js 對同名頻道會回傳舊的那一條，所以要等舊的關好才能重開
function drop(c, ch) {
  if (!ch) return; const k = ch.topic || ch;
  const p = limit(Promise.resolve().then(() => c.removeChannel(ch)), 3000).catch(() => {}).then(() => { if (closing.get(k) === p) closing.delete(k); });
  closing.set(k, p); return p;
}
async function once(c, topic, setup, priv, onStatus) {
  await closing.get('realtime:' + topic);
  return new Promise((yes, no) => {
    let done = false; const ch = c.channel(topic, { config: { private: priv, broadcast: { self: false } } }); setup(ch);
    const fail = m => { if (done) return; done = true; clearTimeout(t); Promise.resolve(drop(c, ch)).then(() => no(new Error(m))); };
    const t = setTimeout(() => fail('連線逾時'), 6000);
    ch.subscribe((s, e) => { if (s === 'SUBSCRIBED' && !done) { done = true; clearTimeout(t); yes(ch); } else if (s !== 'SUBSCRIBED' && !done) return fail(s === 'CHANNEL_ERROR' && e && e.message || s); if (onStatus) onStatus(s, ch); });
  });
}
/* 順序兩支手機都一樣（先私有、後公開），才會進到同一條。逾時只代表網路慢，先用同一種方式再試一次，不急著換 */
async function join(c, topic, setup, onStatus) {
  const L = mode === 'pub' ? [false, true] : [true, false]; let err;
  for (const p of L) for (let n = 0; n < 2; n++) try {
    const ch = await once(c, topic, setup, p, onStatus); mode = p ? 'priv' : 'pub'; trace(`Broadcast ${p ? '私有' : '公開'}頻道連上：${topic}`); return ch;
  } catch (e) { err = e; trace(`Broadcast ${p ? '私有' : '公開'}頻道失敗（${e.message}）：${topic}`); if (!/逾時|TIMED_OUT/.test(e.message)) break; }
  throw err;
}

/* ---------- 配對 ----------
   大家每 1.2 秒喊一次 hi；代號小的人向代號大的人提出 offer → 對方 accept → go，兩邊才算配對成功。
   回覆中的人會回 no，所以很多人同時配對也不會兩個人搶到同一個對手。 */
function find(o) {
  const me = o.cid + rnd(4), topic = `wko-g:${o.lang}:${o.env}:` + (o.code ? 'r:' + o.code : 'mm'), seen = new Map();
  let ch = null, pend = null, end = false, stopped = false, tk = null;
  const h = { cid: me, on: null, stop };
  const say = (k, x) => { if (ch) try { Promise.resolve(ch.send({ type: 'broadcast', event: 'mm', payload: { k, from: me, ...x } })).catch(() => {}); } catch (e) {} };
  const free = () => !end && !stopped && (!pend || Date.now() > pend.until), want = id => !o.want || o.want(id);   // o.want：可不可以跟這個代號配對（跨服用來優先找另一個版本）
  function close() { clearInterval(tk); const c = ch; ch = null; drop(o.client, c); }
  function stop() { if (stopped) return; stopped = true; if (!end) close(); }
  function win(role) { if (end || stopped) return; end = true; clearInterval(tk); const p = pend; say('bye');
    if (role === 'host') { const g = () => say('go', { to: p.peer, room: p.room }); g(); setTimeout(g, 400); setTimeout(g, 1000); }
    setTimeout(close, role === 'host' ? 1500 : 0); trace('配對成功，角色：' + (role === 'host' ? '房主' : '加入者')); o.onPair({ room: p.room, role, cid: me }); }
  function hear(m) {
    const d = m && (m.payload || m); if (!d || typeof d.from !== 'string' || d.from === me || end || stopped) return;
    const f = d.from.slice(0, 20), now = Date.now();
    if (d.k === 'hi') { seen.set(f, now); return; }
    if (d.k === 'bye') { seen.delete(f); return; }
    if (d.to !== me || !/^[A-Z0-9]{12}$/.test(d.room || '')) return;
    if (d.k === 'offer') { if (!o.ready() || !free() || !want(f)) { say('no', { to: f, room: d.room }); return; } pend = { peer: f, room: d.room, until: now + 3500 }; say('accept', { to: f, room: d.room }); }
    else if (!pend || pend.peer !== f || pend.room !== d.room) return;
    else if (d.k === 'no') { if (pend.mine) { pend = null; setTimeout(tick, 150 + Math.random() * 250); } }
    else if (d.k === 'accept') { if (pend.mine && now < pend.until && o.ready()) win('host'); }
    else if (d.k === 'go' && !pend.mine) win('guest');
  }
  function tick() {
    if (end || stopped || !o.ready()) return;
    say('hi'); if (!free()) return;
    const now = Date.now(), L = [...seen].filter(([c, t]) => now - t < 3600 && me < c && want(c)).map(x => x[0]); if (!L.length) return;
    pend = { peer: L[Math.floor(Math.random() * L.length)], room: rnd(12), until: now + 2500, mine: 1 }; say('offer', { to: pend.peer, room: pend.room });
  }
  join(o.client, topic, c => c.on('broadcast', { event: 'mm' }, hear)).then(c => {
    if (stopped) { drop(o.client, c); return; }
    ch = c; h.on = true; tick(); tk = setInterval(tick, 1200); if (o.onState) o.onState(true);
  }, () => { h.on = false; if (!stopped && o.onState) o.onState(false); });
  return h;
}
window.HX_GB = { client, join, find, drop, trace, log, mode: () => mode };
})();
