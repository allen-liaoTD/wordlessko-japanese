/* 角色台詞的外語版＋主畫面口語教學、長按換角色。英文版、日文版用同一份檔案，要一起改；內容在各自的 data/hero-talk.json。
   HX_TALK.tr(中文)      找到對應的外語，沒有就回空字串
   HX_TALK.html(中文)    給對話泡泡用：外語＋中文小字；沒有翻譯就只顯示中文
   HX_TALK.home(角色,n)  主畫面第 n 次點擊要說的話：個性台詞 → 口語 → 進度提醒，三種輪流；輪到進度提醒時回 null */
(function () {
'use strict';
const BASE = (document.currentScript && document.currentScript.src) || location.href;
let D = null; const map = new Map(), bag = {};
const ready = fetch(new URL('data/hero-talk.json', BASE).href).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => {
  D = j; for (const h in j.lines) for (const e in j.lines[h]) for (const [f, z] of j.lines[h][e]) map.set(z, f);
}).catch(e => console.warn('hero-talk.json', e.message));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tr = z => map.get(z) || '';
const html = z => { const f = tr(z); return f ? `<span class="tkF" lang="${D.lang}">${esc(f)}</span><small class="tkZ">${esc(z)}</small>` : esc(z); };
/* 像洗牌：全部講過一輪才會重複 */
function draw(k, L) { if (!L || !L.length) return null; if (!bag[k] || !bag[k].length) bag[k] = L.map((_, i) => i).sort(() => Math.random() - .5); return L[bag[k].pop()]; }
function home(h, n) {
  if (!D || n % 3 === 0) return null;
  if (n % 3 === 2) { const s = draw('slang', D.slang); return s && { f: s[0], z: s[1], note: s[2] }; }
  const H = D.lines[h], e = n === 1 ? 'enter' : 'tap', l = H && draw(h + e, H[e]); return l && { f: l[0], z: l[1] };
}
document.head.appendChild(Object.assign(document.createElement('style'), { textContent: `
.tkF{display:block}.tkZ{display:block;font-size:.84em;font-weight:600;opacity:.82}
.bub .tkT{display:inline-block;margin-bottom:3px;padding:0 9px;border-radius:99px;background:#c2410c;color:#fff;font-size:12px;line-height:20px}.bub .tkN{margin-top:3px;padding-top:3px;border-top:1px dashed #e0c9a0;color:#7c2d12}
.herob{touch-action:manipulation;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}.herob.hold{transform:scale(.94);transition:transform .4s;animation:none}
.hpk{display:block;width:max-content;max-width:100%;min-height:32px;margin:2px auto 0;padding:0 11px;border:0;border-radius:99px;background:rgba(255,255,255,.92);color:#7c2d12;font-size:12px;font-weight:800;line-height:1.2;white-space:nowrap;pointer-events:auto;position:relative}.hpk::after{content:'';position:absolute;inset:-3px 0}
@media (max-height:700px),(max-width:340px){.hpk{min-height:22px;margin-top:-4px;padding:0 6px;font-size:11px}.hpk::after{inset:-8px 0 -2px}}
@media (max-height:560px){.hpk{margin-top:-9px}}
@media (prefers-reduced-motion:reduce){.herob.hold{transform:none}}` }));

/* ---------- 長按主畫面的角色＝換角色 ---------- */
let tm = 0, at = null, hit = false;
const off = () => { clearTimeout(tm); tm = 0; at = null; const b = document.getElementById('heroB'); if (b) b.classList.remove('hold'); };
document.addEventListener('pointerdown', e => {
  hit = false; off(); const b = e.target.closest && e.target.closest('#heroB'); if (!b || e.isPrimary === false || e.button) return;
  at = [e.clientX, e.clientY]; b.classList.add('hold');
  tm = setTimeout(() => { off(); hit = true; try { if (navigator.vibrate) navigator.vibrate(15); } catch (err) {} T.pick(); }, 480);
}, true);
document.addEventListener('pointermove', e => { if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 12) off(); }, true);
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, off, true);
addEventListener('scroll', off, true);
document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('#heroB')) e.preventDefault(); });
/* 長按放開時瀏覽器還會送一次 click：吃掉，不然會誤關選單或又說一句話 */
document.addEventListener('click', e => { if (hit) { hit = false; if (e.detail) { e.preventDefault(); e.stopPropagation(); return; } } if (e.target.closest && e.target.closest('[data-hpk]')) T.pick(); }, true);
/* 小螢幕：泡泡不要被上方資訊列、右上角的新手福利和鈴鐺蓋住 */
function fit(b) {
  b.style.transform = b.style.animation = b.style.maxWidth = ''; const h = document.querySelector('header'), top = (h ? h.getBoundingClientRect().bottom : 0) + 4;
  b.style.animation = 'none'; let r, y, x = 0; const box = () => { r = b.getBoundingClientRect(); y = Math.max(0, top - r.top); }; box();
  for (const e of document.querySelectorAll('.nbB,#floatHome,#bgmToggle')) { const q = e.getBoundingClientRect(); if (q.width && q.top < r.bottom + y && q.bottom > r.top + y && q.left < r.right) { if (r.width > q.left - 8) { b.style.maxWidth = q.left - 8 + 'px'; box(); } x = Math.max(x, r.right - q.left + 4); } }
  x = Math.min(x, Math.max(0, r.left - 4)); if (x || y) b.style.transform = `translate(calc(-50% - ${Math.round(x)}px),${Math.round(y)}px)`; else b.style.animation = '';
}
const T = window.HX_TALK = { fit, ready, tr, html, home, esc, pick: () => {}, btn: () => '<button type="button" class="hpk" data-hpk aria-label="換角色（也可以長按角色）">🔄 長按換角色</button>' };
})();
