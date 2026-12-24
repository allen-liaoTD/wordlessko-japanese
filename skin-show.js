/* 詞窮必敗・對手造型（英文版、日文版用同一份檔案，要一起改）
   對戰訊息只傳造型代號（狀態欄位 sk），這裡負責檢查代號、把圖畫出來；畫不出來就回傳空字串，由呼叫的地方改用原版角色圖。
   用法：
     HX_SHOW.clean(sk, hk)            代號不認得、或不是這隻角色能穿的 → ''
     HX_SHOW.svg(HEROES, hk, sk, st)  st：idle／attack／hurt／win／lose；還沒載入或畫不出來 → ''
     HX_SHOW.load(cb)                 沒有造型檔的版本（日文版）進跨服對戰時才下載 skins-pack1／2.js，載好後呼叫 cb
   代號：共用主題 dark／star／gold／ocean、專屬造型 h6_empress 這類、聖誕永久造型 xmas_h11／xmas_h12 */
(function () {
'use strict';
const BASE = new URL('.', (document.currentScript && document.currentScript.src) || location.href).href;
let wait = null;
function clean(sk, hk) {
  if (typeof sk !== 'string' || typeof hk !== 'string' || !/^h\d{1,2}$/.test(hk)) return '';
  return /^(dark|star|gold|ocean)$/.test(sk) || sk === 'xmas_' + hk && /^h1[12]$/.test(hk) || /^h\d{1,2}_[a-z]{2,20}$/.test(sk) && sk.startsWith(hk + '_') ? sk : ''; }
function svg(H, hk, sk, st) {
  sk = clean(sk, hk); if (!sk) return ''; const old = window.__HXSK; let v = '';
  try { window.__HXSK = 1;                         // 造型有自己的帽子，不再加聖誕帽
    v = /^xmas_/.test(sk) ? (window.HX_XSKIN ? HX_XSKIN(sk, st || 'idle') : '') : window.HX_SKIN ? HX_SKIN(sk, hk, st || 'idle', H) : '';
  } catch (e) { v = ''; } finally { window.__HXSK = old; }
  return typeof v === 'string' && v.startsWith('<svg') ? v : ''; }
function load(cb) {
  const add = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = BASE + f; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(f)); }; document.head.appendChild(s); });
  if (window.HX_SKIN) return;                      // 英文版一開始就有
  if (!wait) wait = add('skins-pack1.js').then(() => add('skins-pack2.js')).catch(() => { wait = null; });   // 失敗就用原版圖，下次進場再試
  if (cb) wait.then(() => { if (window.HX_SKIN) try { cb(); } catch (e) {} }); }
window.HX_SHOW = { clean, svg, load };
})();
