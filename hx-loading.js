/* 詞窮必敗・通用載入動畫（英文版、日文版用同一份檔案，要一起改）
   聖誕期間是雪夜城堡，平常是玩家自己的背景；中間是目前的出戰角色。只在真的要等的地方顯示，不會為了播動畫而多等。
     HX_LOAD.html(文字, {small})  回傳一塊載入畫面的 HTML（配對、讀取資料用）
     HX_LOAD.done()               收掉開啟網頁時的全螢幕載入畫面
     HX_LOAD.bg／art              由 index.html 填：平常的背景、角色圖（回傳 SVG 字串）
   要放在 xmas-art.js 後面、其他程式前面：載入到這一行就先蓋上全螢幕畫面，遊戲準備好才收掉 */
(function () {
'use strict';
const CSS = `.hxL{position:relative;height:clamp(170px,32vh,270px);margin:8px 0 12px;border-radius:18px;overflow:hidden;background:linear-gradient(#141a45,#3a2d75);color:#fff;isolation:isolate}
.hxL.sm{height:132px}.hxL.full{position:fixed;inset:0;z-index:200;height:auto;margin:0;border-radius:0;transition:opacity .2s}.hxL.full.out{opacity:0;pointer-events:none}
.hxL>.b,.hxL>.b svg{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:1}
.hxL::after{content:"";position:absolute;inset:0;background:linear-gradient(transparent 40%,rgba(10,8,30,.8) 78%)}
.hxL .s{position:absolute;left:0;right:0;top:-100%;height:200%;background-image:radial-gradient(2px 2px at 20% 30%,#fff 50%,transparent 51%),radial-gradient(2px 2px at 70% 10%,#fff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 45% 70%,#fff 50%,transparent 51%);background-size:120px 120px;animation:hxSn 9s linear infinite;will-change:transform}
.hxL .c{position:absolute;z-index:1;left:50%;bottom:56px;height:46%;max-height:190px;aspect-ratio:120/140;transform:translateX(-50%)}.hxL.sm .c{bottom:44px;height:58px}.hxL .c svg{width:100%;height:100%;display:block;overflow:visible;animation:hxHop .7s ease-in-out infinite alternate}
.hxL .t{position:absolute;z-index:2;left:16px;right:16px;bottom:12px;text-align:center;font-weight:800;font-size:16px;line-height:1.35;text-shadow:0 1px 3px #000}.hxL.full .t{bottom:calc(12vh + env(safe-area-inset-bottom));font-size:18px}
.hxL .t i{display:block;height:8px;max-width:260px;margin:6px auto 0;border-radius:9px;background:rgba(255,255,255,.28);overflow:hidden}.hxL .t i::before{content:"";display:block;width:40%;height:100%;border-radius:9px;background:linear-gradient(90deg,#fb923c,#ffd84d);animation:hxBar 1.3s ease-in-out infinite;animation-delay:inherit}
@keyframes hxSn{to{transform:translateY(50%)}}@keyframes hxHop{to{transform:translateY(-9%)}}@keyframes hxBar{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
@media (prefers-reduced-motion:reduce){.hxL .s,.hxL .c svg{animation:none}.hxL .t i::before{animation-duration:4s}}`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const L = window.HX_LOAD = { bg: null, art: null, html, done };
const get = f => { try { return f && f() || ''; } catch (e) { return ''; } };
const xmas = () => !!(window.HX_XMAS && HX_XMAS.bg && (HX_XMAS.season() || window.HX_GACHA && HX_GACHA.xmasOn()));
/* 畫面重畫時動畫接著播，不從頭跳一次 */
const at = s => `animation-delay:-${((Date.now() / 1000) % s).toFixed(2)}s`;
function html(text, o = {}) {
  const x = xmas(), a = get(L.art);
  return `<div class="hxL${o.small ? ' sm' : ''}${o.full ? ' full' : ''}" role="status"><div class="b" aria-hidden="true">${x ? HX_XMAS.bg : get(L.bg)}</div>${x ? `<div class="s" style="${at(9)}" aria-hidden="true"></div>` : ''}${a ? `<div class="c" aria-hidden="true">${a}</div>` : ''}<div class="t">${esc(text)}<i style="${at(1.3)}" aria-hidden="true"></i></div></div>`;
}
const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
let boot = null;
function done() { const e = boot; if (!e) return; boot = null; e.classList.add('out'); setTimeout(() => e.remove(), 220); }
if (document.body && !document.getElementById('main')) {
  document.body.insertAdjacentHTML('beforeend', html('載入中…', { full: 1 })); boot = document.body.lastElementChild;
  addEventListener('load', done); setTimeout(done, 15000);   // 就算中途有錯，也一定會收掉
}
})();
