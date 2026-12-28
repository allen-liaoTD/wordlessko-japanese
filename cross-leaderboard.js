/* 詞窮必敗：英日跨服排行榜（英文版、日文版用同一份檔案，要一起改）
   index.html 用 HX_XLB({...}) 建立一次，再把 html() 放進「世界」排行頁。需要 supabase-leaderboard-cross.sql。
   - 三個分頁：英文版／日文版／全部（同一個帳號的兩版經驗值加總）
   - 即時更新：自己換稱號馬上顯示；別人換稱號靠 Realtime 通知重讀；經驗值每 30 秒讀一次。離開頁面就停止
   - 上面一排選排行種類：經驗值／集星（闖關總星數）／排位（積分）。後兩種要先執行 supabase-ranked-stars.sql
   - 稱號一律用金／銀／銅框（xmas.css 的 title-t1～t4） */
(function () {
'use strict';
const TABS = [['en', '英文版'], ['ja', '日文版'], ['all', '全部（跨服）']], KINDS = [['xp', '經驗值'], ['stars', '⭐ 集星'], ['rank', '🏆 排位']], POLL = 30000;
/* 兩版名稱不同的稱號：看到另一版的玩家時用。改 data/titles.json 或 TT 時這裡要一起改 */
const NAMES = {
  en: { t5: '英文翻身王', pvp_1: '英文翻身者', pvp_2: '英文翻身王', exam_1: '統測先鋒', exam_2: '多益王', exam_3: '雅思霸主', exam_4: '托福霸主', dgc_1: '新手村畢業生', dgs_1: '新手村三星勇者', dgc_2: '港灣通關者', dgs_2: '港灣三星勇者', dgc_3: '櫻花山通關者', dgs_3: '櫻花滿星霸主', dgc_4: '雷雲塔通關者', dgs_4: '雷雲滿星霸主', dgc_5: '深淵通關者', dgs_5: '深淵滿星霸主' },
  ja: { t5: '日文翻身王', pvp_1: '日文翻身者', pvp_2: '日文翻身王', exam_1: 'N5 合格者', exam_2: 'N3 突破者', exam_3: 'N2 霸主', exam_4: 'N1 霸主', dgc_1: '草原通關者', dgs_1: '草原三星勇者', dgc_2: '森林通關者', dgs_2: '森林三星勇者', dgc_3: '古城通關者', dgs_3: '古城滿星霸主', dgc_4: '熔岩通關者', dgs_4: '熔岩滿星霸主', dgc_5: '魔城通關者', dgs_5: '魔城滿星霸主' } };
const SHOP = { t1: 1, t2: 1, t3: 1, t4: 2, t5: 2, t6: 3, t7: 3 };   // 商店稱號依售價分級

/* o：lang 自己是哪一版、client() Supabase 連線、visible() 排行頁開著嗎、level(xp)、titleCss(t)、titleName(t,xp)、frame(f)、avatar(k,n)、joined()、
   me() 自己目前的外觀 {n,avatar_key,f,t}（沒登入或沒參加回傳 null） */
window.HX_XLB = function (o) {
  let kind = 'xp', noBoard = false, tab = o.lang, seq = 0, timer = 0, ch = null, soon = 0, last = 0, noRpc = false, stale = false;
  const D = {}, ERR = {}, key = () => kind + ':' + tab;
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), num = n => Number(n || 0).toLocaleString('en-US');
  const tier = (t, xp) => o.titleCss(t) || 'title-t' + (SHOP[t] || (l => l >= 12 ? 3 : l >= 5 ? 2 : 1)(o.level(xp || 0)));
  const name = (t, xp, lang) => { const s = o.titleName(t, xp); return !lang || lang === o.lang ? s : NAMES[lang][t] || (t === 'auto' ? s.replace(/英文|日文/, lang === 'ja' ? '日文' : '英文') : s); };
  const title = (t, xp, lang) => `<span class="${tier(t, xp)}">${esc(name(t, xp, lang))}</span>`;
  const row = (r, i, lang) => ({ place: Number(r.place) || i + 1, lang: r.lang === 'ja' || r.lang === 'en' ? r.lang : lang, n: String(r.nickname || '玩家').slice(0, 12), avatar_key: String(r.avatar_key || 'a0'),
    f: r.frame_key, t: String(r.title_key || 'auto'), xp: Math.max(0, Number(r.score) || 0), en: Number(r.score_en) || 0, ja: Number(r.score_ja) || 0, me: r.is_me === true, v: Number(r.value) || 0, ven: Number(r.value_en) || 0, vja: Number(r.value_ja) || 0, h: Number(r.honor) || 0 });

  async function load() {
    const c = o.client(), id = ++seq, k = tab, kd = kind, K = key(); if (!c) return;
    last = Date.now(); stale = false;
    try {
      if (kd !== 'xp') {
        const no = '排行資料還在準備中，先顯示你自己的成績。';
        if (noBoard) { ERR[K] = no; if (id === seq) draw(); return; }
        const b = await c.rpc('hero_leaderboard_board', { p_kind: kd, p_lang: k, p_limit: 200 });
        if (b.error && /PGRST202|42883|could not find the function/i.test(b.error.code + ' ' + b.error.message)) { noBoard = true; ERR[K] = no; if (id === seq) draw(); return; }
        if (b.error) throw b.error;
        if (window.HX_RK) HX_RK.colYes();
        D[K] = (b.data || []).map((x, i) => row(x, i, k)); ERR[K] = '';
        if (kd === 'rank' && k === o.lang && o.rank) { const m = D[K].find(x => x.me); o.rank(m ? m.h : 0); }
        if (id === seq) draw(); return;
      }
      let r = noRpc ? null : await c.rpc('hero_leaderboard_top', { p_lang: k, p_limit: 200 });
      if (r && r.error && /PGRST202|42883|could not find the function/i.test(r.error.code + ' ' + r.error.message)) { noRpc = true; r = null; }
      if (!r) {                          // SQL 還沒執行：英、日分頁先用舊的公開檢視表
        if (k === 'all') { ERR[K] = '「全部（跨服）」還沒啟用，請先看英文版或日文版。'; if (id === seq) draw(); return; }
        r = await c.from(k === 'ja' ? 'hero_leaderboard_public_ja' : 'hero_leaderboard_public').select('*').order('score', { ascending: false }).limit(200);
      }
      if (r.error) throw r.error;
      D[K] = (r.data || []).map((x, i) => row(x, i, k)); ERR[K] = '';
    } catch (e) { ERR[K] = '讀不到排行榜：' + (e && e.message || '請稍後再試'); }
    if (id === seq) draw();
  }
  /* 通知可能連續進來，最快 1.5 秒重讀一次 */
  function reload() { if (!o.visible()) { stale = true; return; } if (soon) return; soon = setTimeout(() => { soon = 0; load(); }, Math.max(150, 1500 - (Date.now() - last))); }
  function stop() { clearInterval(timer); timer = 0; clearTimeout(soon); soon = 0; const c = o.client(); if (ch && c) c.removeChannel(ch); ch = null; }
  function start() {
    const c = o.client(); if (!c) return; if (timer) { if (stale) load(); return; }
    if (Date.now() - last > 3000) load();
    timer = setInterval(() => { if (!o.visible()) return stop(); if (!document.hidden) load(); }, POLL);
    try { ch = c.channel('hero-leaderboard', { config: { private: true } }).on('broadcast', { event: 'look' }, reload).subscribe(); } catch (e) { ch = null; }
  }

  function list() {
    const L = D[key()], err = ERR[key()] ? `<div class="banner">${esc(ERR[key()])}${kind !== 'xp' && noBoard && window.HX_RK ? `<br>你目前：<b>${HX_RK.mine(kind)}</b>` : ''}</div>` : '';
    if (!L) return err || (window.HX_LOAD ? HX_LOAD.html('讀取雲端排行中…', { small: 1 }) : '<p class="note">讀取雲端排行中…</p>');
    const mine = L.find(r => r.me), look = mine && mine.lang === o.lang && o.me();
    if (look) Object.assign(mine, look);   // 自己剛換的稱號不用等伺服器
    return err + `<p class="note">${mine ? `你是第 <b>${mine.place}</b> 名。` : o.joined() ? o.hint && o.hint() || ({ xp: '登入並取得經驗值後就會上榜。', stars: '登入並拿到闖關的星星後就會上榜。', rank: '登入並在本賽季打過一場排位後就會上榜。' })[kind] : '你目前沒有參加。'}頭像、暱稱與分數會公開顯示。${tab !== 'all' ? '' : kind === 'rank' ? '英、日文版積分分開算，這裡取比較高的。' : `同一個帳號的英、日文版${kind === 'xp' ? '經驗值' : '星數'}會加總。`}${kind === 'rank' ? '3000 分以上前 100 名是榮耀、前 10 名是天神（各版分開排）。' + (window.HX_RK ? `本賽季到 ${HX_RK.seasonEnd(HX_RK.season())}，新賽季重新計分。` : '') : ''}</p>`
      + (L.length ? `<table>${L.map(r => `<tr${r.me ? ' class="meRow"' : ''}><td style="width:2.4em;font-weight:800">${['🥇', '🥈', '🥉'][r.place - 1] || r.place}</td><td style="width:52px"><span class="mini ${o.frame(r.f)}">${o.avatar(r.avatar_key, r.n)}</span></td><td style="min-width:0"><b>${esc(r.n)}</b>${r.me ? '（我）' : ''}<span class="lbm"><span class="lbl">Lv.${o.level(r.xp)}</span>${title(r.t, r.xp, r.lang)}</span></td><td class="n">${kind === 'stars' ? '⭐ ' + num(r.v) : kind === 'rank' ? (window.HX_RK ? HX_RK.badge(r.v, r.h) + '<br>' : '') + num(r.v) + ' 分' : num(r.xp) + ' XP'}${tab === 'all' ? `<br><span class="note">${(kind === 'xp' ? [r.en && '英 ' + num(r.en), r.ja && '日 ' + num(r.ja)] : [r.ven && '英 ' + num(r.ven), r.vja && '日 ' + num(r.vja)]).filter(Boolean).join('・')}</span>` : ''}</td></tr>`).join('')}</table>` : `<p class="note">還沒有人上榜，${{ xp: '背幾個字', stars: '闖關拿星星', rank: '打一場排位' }[kind]}你就是第一名！</p>`);
  }
  const inner = () => `<div class="seg" role="group" aria-label="排行榜種類" style="margin-bottom:8px">${KINDS.map(([k, n]) => `<button type="button" data-xlk="${k}" aria-pressed="${k === kind}"${k === kind ? ' class="on"' : ''}>${n}</button>`).join('')}</div><div class="seg" role="group" aria-label="排行榜版本">${TABS.map(([k, n]) => `<button type="button" data-xlb="${k}" aria-pressed="${k === tab}"${k === tab ? ' class="on"' : ''}>${n}</button>`).join('')}</div>${list()}`;
  function draw() {
    const el = document.getElementById('xlb'); if (!el || !o.visible()) return;
    const a = document.activeElement, k = a && el.contains(a) && a.dataset.xlb, t = a && el.contains(a) && a.dataset.xlk; el.innerHTML = inner();
    if (k) el.querySelector(`[data-xlb="${k}"]`).focus({ preventScroll: true });
    if (t) el.querySelector(`[data-xlk="${t}"]`).focus({ preventScroll: true });
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-xlb]'); if (!b || b.dataset.xlb === tab) return; tab = b.dataset.xlb; ERR[key()] = ''; draw(); load(); });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-xlk]'); if (!b || b.dataset.xlk === kind) return; kind = b.dataset.xlk; ERR[key()] = ''; draw(); load(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && timer && o.visible()) load(); });
  return { html: () => { setTimeout(start, 0); return `<div id="xlb">${inner()}</div>`; }, title, reload, draw };
};
})();
