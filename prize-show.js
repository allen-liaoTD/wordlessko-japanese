/* 詞窮必敗・中大獎特寫（英文版、日文版用同一份檔案，要一起改）
   拿到「原本沒有的」角色／造型時，一件一件全螢幕放大展示。HX_PRIZE.show([{art,name,rar,tag,sub,bag}])
   rar：epic 紫框／legend 金框／xmas；bag＝東西放進背包（多一顆「去背包」） */
(function () {
'use strict';
const Q = []; let el = null, total = 0;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const css = document.createElement('style');
css.textContent = `#pzShow{position:fixed;inset:0;z-index:1300;display:grid;place-items:center;padding:max(12px,env(safe-area-inset-top)) 16px max(12px,env(safe-area-inset-bottom));background:radial-gradient(circle at 50% 40%,rgba(88,28,135,.96),rgba(8,5,24,.97) 70%);overflow:auto}
#pzShow.legend,#pzShow.xmas{background:radial-gradient(circle at 50% 40%,rgba(146,90,14,.97),rgba(8,5,24,.97) 70%)}
#pzShow .pz{width:min(100%,360px);display:flex;flex-direction:column;align-items:center;gap:10px;color:#fff;text-align:center;animation:pz-in .45s cubic-bezier(.2,1.4,.4,1)}
#pzShow .pzTg{display:flex;gap:6px}#pzShow .pzTg b{padding:3px 12px;border-radius:99px;background:#fde68a;color:#451a03;font-size:15px}#pzShow .pzTg b+b{background:#fff}
#pzShow .pzArt{box-sizing:border-box;width:100%;height:min(52vh,340px);display:grid;place-items:center;padding:14px;border-radius:24px;border:5px solid #c084fc;background:rgba(255,255,255,.14);box-shadow:0 0 34px 8px rgba(192,132,252,.85);font-size:150px;line-height:1;overflow:hidden}
#pzShow.legend .pzArt,#pzShow.xmas .pzArt{border-color:#fde68a;box-shadow:0 0 38px 10px rgba(251,191,36,.9)}
#pzShow .pzArt svg{width:100%;height:100%;min-height:0;display:block}
#pzShow h3{margin:4px 0 0;font-size:26px;line-height:1.25}#pzShow p{margin:0;font-size:15px;opacity:.92}
#pzShow button{width:100%;min-height:52px;border:0;border-radius:99px;font:inherit;font-size:18px;font-weight:800;cursor:pointer;background:#fff;color:#1e1b4b}
#pzShow button.pzBag{background:#fbbf24;color:#451a03}
@keyframes pz-in{from{transform:scale(.4);opacity:0}}@media (prefers-reduced-motion:reduce){#pzShow .pz{animation:none}}`;
document.head.appendChild(css);
function close() { Q.length = 0; total = 0; if (el) { el.remove(); el = null; } }
function paint() {
  const x = Q[0]; if (!x) { close(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'pzShow'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el); }
  const more = Q.length - 1, n = total - more, rar = x.rar === 'legend' || x.rar === 'xmas' ? x.rar : 'epic';
  el.className = rar; el.setAttribute('aria-label', '獲得 ' + x.name);
  el.innerHTML = `<div class="pz"><div class="pzTg">${x.tag ? `<b>${esc(x.tag)}</b>` : ''}<b>${rar === 'epic' ? '史詩' : rar === 'xmas' ? '聖誕限定' : '傳說'}</b></div><div class="pzArt">${x.art || '🎁'}</div><h3>${esc(x.name)}</h3>${x.sub ? `<p>${esc(x.sub)}</p>` : ''}${x.bag ? '<p>🎒 已放入背包</p>' : ''}${total > 1 ? `<p>${n}／${total}</p>` : ''}<button type="button" class="pzOk">${more ? '下一個' : '確認'}</button>${x.bag ? '<button type="button" class="pzBag" data-v="bag">🎒 去背包</button>' : ''}</div>`;
  el.querySelector('.pzOk').focus();
}
/* 去背包：讓原本 data-v 的換頁處理先收到點擊，再收掉特寫和抽獎結果框 */
document.addEventListener('click', e => { if (!el || !e.target.closest) return;
  if (e.target.closest('#pzShow .pzOk')) { Q.shift(); paint(); return; }
  if (e.target.closest('#pzShow .pzBag')) setTimeout(() => { close(); const m = document.getElementById('gcModal'); if (m) m.hidden = true; }, 0); });
document.addEventListener('keydown', e => { if (el && e.key === 'Escape') { e.stopPropagation(); Q.shift(); paint(); } }, true);
window.HX_PRIZE = { show: L => { if (!L || !L.length) return; Q.push(...L); total += L.length; paint(); }, close };
})();
