/* 單字問題回報（英文版、日文版共用同一份）
   - 玩家按紅色三角形 → 選「單字問題／難度問題／其他」→ 送出
   - 送出後只有「回報的人自己」略過這個字：st.rpSkip = { 單字: 回報時間 }；恢復記在 st.rpBack（取較晚的一個，雲端合併不會互相蓋掉）
   - 作者修正這個字以後（word_overrides.updated_at 比回報時間晚）會自動恢復出題
   - 回報寫進 Supabase word_reports（只能透過 submit_word_report 函式）；送不出去先排隊在 localStorage，之後自動重送
   index.html 提供 window.HX_WAPI（讀寫存檔、目前的單字、換下一題）。 */
(function () {
'use strict';
const KINDS = [
  ['content', '單字問題', '釋義、讀音或例句有錯'],
  ['level', '難度問題', '分級不合理，太簡單或太難'],
  ['other', '其他', '自己寫說明']];
const NOTE_MAX = 200, RETRY_MS = 60000, MAX_TRY = 20;
const A = () => window.HX_WAPI;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4L20.6 19.4H3.4Z" fill="#fff" stroke="#fff" stroke-width="6.4" stroke-linejoin="round"/><path d="M12 4L20.6 19.4H3.4Z" fill="#e01e2f" stroke="#e01e2f" stroke-width="3" stroke-linejoin="round"/><path d="M12 8.6V13.4" stroke="#fff" stroke-width="2.7" stroke-linecap="round"/><circle cx="12" cy="17.5" r="1.6" fill="#fff"/></svg>';
const btn = w => `<button type="button" class="wrB" data-wr="${esc(w)}" aria-label="回報這個單字有問題" title="回報這個單字有問題">${ICON}</button>`;

/* ---------- 本機略過 ---------- */
const keyOf = x => String(x.k0 || x.w).toLowerCase();
function active(k, ov) {
  const st = A().st(), t = Number((st.rpSkip || {})[k]) || 0; if (!t) return false;
  const back = Number((st.rpBack || {})[k]) || 0, fix = ov && !ov.disabled ? Date.parse(ov.updated_at) || 0 : 0;
  return t > Math.max(back, fix);
}
/* 把略過的字從單字清單拿掉（直接改傳入的陣列） */
function filter(list, WOV) {
  const s = A() && A().st().rpSkip; if (!s || !Object.keys(s).length) return;
  for (let i = list.length - 1; i >= 0; i--) { const x = list[i]; if (x.own) continue; const k = keyOf(x); if (s[k] && active(k, WOV && WOV[k])) list.splice(i, 1); }
}
const skipped = () => Object.keys(A().st().rpSkip || {}).filter(k => active(k, (A().wov() || {})[k])).sort();
function skip(k) { const st = A().st(); st.rpSkip = { ...(st.rpSkip || {}), [k]: Date.now() }; A().save(); }
function restore(k) { const st = A().st(); st.rpBack = { ...(st.rpBack || {}), [k]: Date.now() }; A().save(); A().refresh(); }

/* ---------- 送出：先排隊再送，成功才移除 ---------- */
const qKey = () => 'hx_wr_q_' + A().lang;
const qGet = () => { try { const a = JSON.parse(localStorage.getItem(qKey()) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const qSet = a => { try { localStorage.setItem(qKey(), JSON.stringify(a.slice(-50))); } catch (e) {} };
let busy = null, last = 0;
function flush() {
  if (busy) return busy;
  const c = A().client(); if (!c || A().test) return Promise.resolve('wait');
  last = Date.now();
  busy = (async () => {
    let res = 'ok';
    for (const it of qGet()) {
      let done = false;
      try { const { data, error } = await c.rpc('submit_word_report', { p: it.p }); if (error) throw error; done = true; if (data && data.ok === false) res = data.reason || 'limit'; }
      catch (e) { res = 'wait'; }
      qSet(qGet().map(x => x.id !== it.id ? x : { ...x, n: (x.n || 0) + 1 }).filter(x => x.id !== it.id || (!done && x.n < MAX_TRY)));
      if (!done) break;
    }
    return res;
  })().finally(() => { busy = null; });
  return busy;
}

/* ---------- 彈窗 ---------- */
let dlg = null;
function close() { if (dlg) { const d = dlg; dlg = null; d.close(); d.remove(); } }
function open(w) {
  const x = A().word(w); if (!x) return; close();
  const d = dlg = document.createElement('dialog'); d.className = 'wrD'; d.setAttribute('aria-labelledby', 'wrT');
  d.innerHTML = `<form><h3 id="wrT">${ICON}<span>回報「${esc(A().title(x))}」</span></h3>
    <div role="radiogroup" aria-label="問題分類">${KINDS.map(([k, t, s]) => `<label class="wrO"><input type="radio" name="wrK" value="${k}"><span><b>${t}</b><small>${s}</small></span></label>`).join('')}</div>
    <div class="wrN" hidden><label for="wrN">說明</label><textarea id="wrN" maxlength="${NOTE_MAX}" rows="3" placeholder="哪裡有問題？"></textarea></div>
    <p class="wrP">送出後，你不會再抽到這個字；作者會檢查。想拿回來，到「單字本」恢復。</p>
    <div class="wrR"><button type="button" data-wrx>取消</button><button type="submit" class="pri" disabled>送出回報</button></div></form>`;
  document.body.appendChild(d);
  const f = d.querySelector('form'), N = d.querySelector('.wrN'), T = d.querySelector('textarea'), S = d.querySelector('[type=submit]');
  const kind = () => (f.querySelector('[name=wrK]:checked') || {}).value || '';
  const chk = () => { N.hidden = kind() !== 'other'; S.disabled = !kind() || (kind() === 'other' && !T.value.trim()); };
  f.addEventListener('change', () => { const h = N.hidden; chk(); if (h && !N.hidden) T.focus(); });
  T.addEventListener('input', chk);
  /* 遊戲用 1～4、空白、Enter 作答；彈窗打字時不能傳到遊戲 */
  for (const t of ['keydown', 'keyup', 'keypress']) d.addEventListener(t, e => e.stopPropagation());
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-wrx]')) close(); });
  d.addEventListener('cancel', e => { e.preventDefault(); close(); });
  f.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); chk(); if (S.disabled) return; send(x, kind(), kind() === 'other' ? T.value.trim().slice(0, NOTE_MAX) : ''); });
  d.showModal();
}
async function send(x, kind, note) {
  const k = keyOf(x), name = A().title(x), st = A().st();
  close();
  if (!A().test) qSet([...qGet(), { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), p: {
    lang: A().lang, w: k, w_show: String(x.w).slice(0, 60), zh: String(x.zh || '').slice(0, 60), pos: String(x.pos || '').slice(0, 40), lv: A().lv(x), kind, note, uid: String(st.uid || '').slice(0, 40) } }]);
  skip(k); A().after(x.w);
  if (A().test) { A().toast(`測試模式：已略過「${name}」，不會送出`); return; }
  if (busy) await busy; const r = await flush();
  A().toast(r === 'ok' ? `已回報並略過「${name}」，謝謝你` : r === 'limit' ? `已略過「${name}」；今天回報太多次，這筆沒有送出` : `已略過「${name}」，回報稍後會自動送出`);
}

/* ---------- 畫面：角色氣泡旁邊的圖示、單字本的略過清單 ---------- */
function paint() {
  if (!A()) return;
  if (qGet().length && Date.now() - last > RETRY_MS && A().client()) flush();
  document.querySelectorAll('.wrRow').forEach(e => { const q = e.querySelector('.sbq'); if (q) e.before(q); e.remove(); });
  const w = A().cur(), deck = document.querySelector('#main .deck'); if (!w || !deck) return;
  const sb = document.getElementById('sbud'), box = document.createElement('div'); box.className = 'wrRow'; box.innerHTML = btn(w);
  if (sb) { const q = sb.querySelector('.sbq'); if (q && sb.querySelector('.sbF')) box.prepend(q); sb.appendChild(box); } else { box.classList.add('solo'); deck.before(box); }
}
let openL = false;
function skipH() {
  const L = skipped(); if (!L.length) return '';
  return `<details class="wrL"${openL ? ' open' : ''}><summary>我回報後略過的單字（${L.length}）</summary><div class="list">${L.map(k => `<div class="it"><div class="row" style="justify-content:space-between;align-items:center"><b>${esc(k)}</b><button type="button" data-wrback="${esc(k)}">恢復出題</button></div></div>`).join('')}</div></details>`;
}
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('wrL')) openL = e.target.open; }, true);
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-wr],[data-wrback]'); if (!t || !A()) return;
  e.stopPropagation();
  if (t.dataset.wrback != null) { restore(t.dataset.wrback); A().toast('已恢復出題'); } else open(t.dataset.wr);
}, true);
const css = document.createElement('style'); css.textContent = `
.wrB{flex:none;width:44px;height:44px;min-height:44px;padding:10px;margin:0;border:0;background:none;box-shadow:none;cursor:pointer;line-height:0;-webkit-tap-highlight-color:transparent}
.wrB svg,.wrD h3 svg{width:24px;height:24px;display:block}
.wrB:focus-visible{outline:3px solid #2b5fd9;outline-offset:-4px;border-radius:12px}
.wrRow{display:flex;flex-direction:column;align-items:center;align-self:flex-end}
.wrRow.solo{align-items:flex-end;margin:0 0 -6px}
.sbud .wrRow .sbq{align-self:center}
.wrD{box-sizing:border-box;width:min(360px,calc(100vw - 32px));border:0;border-radius:18px;padding:18px;background:var(--card,#fff);color:var(--ink,#2b1d10);box-shadow:0 12px 40px rgba(0,0,0,.35)}
.wrD::backdrop{background:rgba(0,0,0,.5)}
.wrD form{margin:0}.wrD h3{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:18px}.wrD h3 svg{flex:none}.wrD h3 span{min-width:0;overflow-wrap:anywhere}
.wrO{display:flex;align-items:center;gap:10px;margin:0 0 8px;padding:10px 12px;border:1.5px solid rgba(128,110,90,.4);border-radius:12px;cursor:pointer}
.wrO:has(input:checked){border-color:#e01e2f;box-shadow:inset 0 0 0 1px #e01e2f}
.wrO input{flex:none;width:20px;height:20px;min-height:0;margin:0;accent-color:#e01e2f}
.wrO b,.wrO small{display:block}.wrO small{font-size:13px;opacity:.75}
.wrN label{display:block;font-weight:700;margin:4px 0}.wrN textarea{box-sizing:border-box;width:100%;font:inherit;font-size:16px;padding:8px 10px;border-radius:10px}
.wrP{font-size:13px;opacity:.8;margin:8px 0 12px}
.wrR{display:flex;gap:8px;justify-content:flex-end}.wrR button{min-height:46px}
.wrL{margin:10px 0}.wrL summary{cursor:pointer;font-weight:700;min-height:44px;display:list-item;line-height:44px}
.qwr{position:relative;padding:0 46px}.qwr>.wrB{position:absolute;right:0;top:50%;transform:translateY(-50%)}`;
document.head.appendChild(css);
window.HX_WR = { btn, filter, paint, skipH, open, close, flush, skipped };
})();
