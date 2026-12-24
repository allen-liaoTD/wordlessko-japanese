/* 詞窮必敗・角色勝率與克制統計（獨立模組）
   - hero-stats.html：頁面上有 #heroStats 時自動顯示統計表
   - index.html：對戰結束時呼叫 HX_HERO_STATS.report(...) 累積資料（安裝方式見 docs/social-and-stats.md）
   資料存在 Supabase 的 hero_matchup_stats（supabase-hero-stats.sql），只有角色代號、勝場、場數，沒有玩家資料。 */
(function () {
'use strict';
const EDITION = 'ja';            // 英文版 en、日文版 ja（兩個 repo 只有這一行不同）
const MIN_GAMES = 10;            // 出場少於這個數字顯示「累積中」
const MIN_PAIR = 5;              // 單一對手至少打過幾場，才列入「最克制／最怕」
const URL_ = 'https://rhlgufsaeymadzdczmns.supabase.co/rest/v1/';
const KEY = 'sb_publishable_WEitiM-WiYmw72wULbiUjA_dnVGbsXN';

/* ---------- 遊戲端：回報一場結果。失敗一律安靜略過，不影響對戰 ---------- */
async function report(client, g) {
  try {
    if (!client || !g || (!g.roomId && !g.ai)) return false;   // 練習機器人固定是 h7，不計入，避免扭曲克制關係
    const { data, error } = await client.rpc('hero_stat_report', {
      p_hero: g.hero, p_opp: g.opp, p_win: !!g.win, p_room_id: g.ai ? null : g.roomId, p_edition: EDITION });
    return !error && data === true;
  } catch (e) { return false; }
}

/* ---------- 計算 ---------- */
// rows：[{mode,hero_id,opp_id,wins,games}] → 每隻角色的勝率、出場率、對各對手的成績
function compute(rows, ids, withAI) {
  const H = {}; let total = 0;
  for (const id of ids) H[id] = { id, w: 0, g: 0, vs: {} };
  for (const r of rows) {
    const h = H[r.hero_id], w = Number(r.wins) || 0, g = Number(r.games) || 0;
    if (!h || (r.mode !== 'pvp' && !withAI)) continue;
    h.w += w; h.g += g; total += g;
    if (H[r.opp_id] && r.opp_id !== r.hero_id) {
      const v = h.vs[r.opp_id] || (h.vs[r.opp_id] = { id: r.opp_id, w: 0, g: 0 }); v.w += w; v.g += g;
    }
  }
  return Object.values(H).map(h => {
    const ok = h.g >= MIN_GAMES;
    // 排序用「加 4 場五五波」的平滑勝率，避免 5 戰全勝排在 40 勝 5 敗前面；畫面仍顯示真實勝率
    const L = ok ? Object.values(h.vs).filter(v => v.g >= MIN_PAIR).map(v => ({ ...v, r: v.w / v.g, s: (v.w + 2) / (v.g + 4) })) : [];
    return { id: h.id, g: h.g, ok, win: h.g ? h.w / h.g : 0, pick: total ? h.g / total : 0,
      best: L.filter(v => v.r > .5).sort((a, b) => b.s - a.s).slice(0, 2),
      worst: L.filter(v => v.r < .5).sort((a, b) => a.s - b.s).slice(0, 2) };
  });
}

/* ---------- 讀資料 ---------- */
async function getRows(path) {
  const r = await fetch(URL_ + path, { headers: { apikey: KEY }, cache: 'no-store' });
  if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
  return r.json();
}
// 角色資料和遊戲一致：heroes.json → 後台 hero_overrides（改名、下架）；heroes.json 還沒收錄 h12，這裡補上
async function loadHeroes() {
  const H = { h12: { name: '洛倫', style: { c1: '#be123c', c2: '#fde68a', hair: '#2b1a2f', cape: '#7f1d1d', em: '#fbbf24', acc: 'rose' } } };
  const [base, ov] = await Promise.all([
    fetch('data/heroes.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('heroes.json ' + r.status); return r.json(); }),
    getRows('hero_overrides?select=id,enabled,stage_only,data').catch(() => []) ]);
  for (const k in base) H[k] = { name: base[k].name, style: base[k].style || {} };
  for (const o of Array.isArray(ov) ? ov : []) {
    if (o.enabled === false || o.stage_only) { if (o.id !== 'h0') delete H[o.id]; continue; }
    const d = o.data || {}; if (!H[o.id]) continue;
    if (d.name) H[o.id].name = String(d.name).slice(0, 12);
    if (d.style && typeof d.style === 'object') H[o.id].style = { ...H[o.id].style, ...d.style };
  }
  return H;
}

/* ---------- 畫面 ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = x => (x * 100).toFixed(1) + '%';
function mount(el) {
  let heroes = null, rows = [], ai = false, sort = 'win', open = '', err = '';
  const art = id => { const o = {}; for (const k in heroes) o[k] = [heroes[k].name, 0, '', heroes[k].style];
    return window.HX_ART ? window.HX_ART(o, 'l', 'atk', 0, id) : ''; };
  const chips = (L, none) => L.length
    ? L.map(v => `<span class="hs-vs"><span class="hs-pic">${art(v.id)}</span><span><b>${esc(heroes[v.id].name)}</b><small>${pct(v.r)}・${v.g} 場</small></span></span>`).join('')
    : `<span class="hs-none">${none}</span>`;
  const detail = s => {
    const none = s.ok ? '還沒有明顯的對手' : `累積中（再 ${MIN_GAMES - s.g} 場）`;
    return `<tr class="hs-det" id="hs-d-${s.id}"><td colspan="3"><h3>😎 最克制（對上他的勝率）</h3><div class="hs-row">${chips(s.best, none)}</div><h3>😰 最怕對手（對上他的勝率）</h3><div class="hs-row">${chips(s.worst, none)}</div></td></tr>`;
  };
  function render() {
    const tab = (v, t) => `<button type="button" data-ai="${v}" aria-pressed="${ai === !!v}">${t}</button>`;
    let h = `<div class="hs-seg" role="group" aria-label="統計範圍">${tab(0, '真人')}${tab(1, '含 AI')}</div>`;
    if (err) h += `<div class="hs-msg" role="alert"><p>${err}</p><button type="button" data-retry>重新載入</button></div>`;
    else if (!heroes) h += window.HX_LOAD ? HX_LOAD.html('讀取勝率資料…', { small: 1 }) : '<p class="hs-msg">讀取中…</p>';
    else {
      const L = compute(rows, Object.keys(heroes), ai), num = s => Number(s.id.slice(1));
      L.sort((a, b) => sort === 'win' ? (b.ok - a.ok || (a.ok ? b.win - a.win : 0) || b.g - a.g || num(a) - num(b)) : (b.g - a.g || num(a) - num(b)));
      const th = (k, t) => `<th scope="col" aria-sort="${sort === k ? 'descending' : 'none'}"><button type="button" data-sort="${k}">${t}<i aria-hidden="true">${sort === k ? '▼' : ''}</i></button></th>`;
      h += `<table><thead><tr><th scope="col">角色</th>${th('win', '勝率')}${th('pick', '出場率')}</tr></thead><tbody>` + L.map(s => {
        const on = open === s.id;
        return `<tr class="hs-hero${on ? ' on' : ''}" data-h="${s.id}"><th scope="row"><button type="button" aria-expanded="${on}"${on ? ` aria-controls="hs-d-${s.id}"` : ''}><span class="hs-pic">${art(s.id)}</span><span class="hs-nm">${esc(heroes[s.id].name)}<small>${s.g} 場</small></span></button></th>` +
          (s.ok ? `<td><b>${pct(s.win)}</b><span class="hs-bar" aria-hidden="true"><i style="width:${(s.win * 100).toFixed(1)}%"></i></span></td><td>${pct(s.pick)}</td>` : '<td colspan="2" class="hs-wait">累積中</td>') +
          '</tr>' + (on ? detail(s) : '');
      }).join('') + '</tbody></table>';
      h += `<p class="hs-note">點角色看克制關係。出場率＝這隻角色占所有出場次數的比例；真人對戰一場算雙方各出場 1 次。出場滿 ${MIN_GAMES} 場才公布；克制關係要和同一個對手打滿 ${MIN_PAIR} 場。${ai ? '「含 AI」加上隨機配對遇到的 AI 對手，不含練習機器人。' : ''}只統計登入玩家打完的對戰。</p>`;
    }
    el.innerHTML = h;
  }
  async function load() {
    err = ''; render();
    try {
      const [H, R] = await Promise.all([loadHeroes(), getRows('hero_matchup_stats?select=mode,hero_id,opp_id,wins,games&edition=eq.' + EDITION)]);
      heroes = H; rows = R;
    } catch (e) { console.warn('hero-stats', e); err = e.status === 404 ? '統計功能還沒啟用。' : '讀取失敗，請檢查網路後再試一次。'; }
    render();
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('button,tr.hs-hero'); if (!b) return; let back = '';
    if (b.dataset.retry != null) return load();
    if (b.dataset.ai != null) { ai = b.dataset.ai === '1'; back = `[data-ai="${b.dataset.ai}"]`; }
    else if (b.dataset.sort) { sort = b.dataset.sort; back = `[data-sort="${sort}"]`; }
    else { const id = b.closest('tr.hs-hero').dataset.h; open = open === id ? '' : id; back = `tr[data-h="${id}"] button`; }
    render(); const f = el.querySelector(back); if (f) f.focus({ preventScroll: true });
  });
  load();
}
window.HX_HERO_STATS = { report, compute, mount };
const root = document.getElementById('heroStats'); if (root) mount(root);
})();
