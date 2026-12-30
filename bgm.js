/* 詞窮必敗・背景音樂與音效（獨立檔，index.html 只用一行 <script src="bgm.js"></script> 載入）
   - 主畫面與一般頁面：bgm/bgm_home_xmas.mp3；對戰畫面：bgm/bgm_battle_xmas.mp3；抽獎／聖誕活動頁：bgm/bgm_bonus_xmas.mp3
   - 用到哪首才建立／載入哪首（lazy loading），音量 0.35、循環播放
   - 對戰畫面先安靜，等倒數歸零呼叫 BGM.go() 才開始播戰鬥音樂
   - 瀏覽器擋自動播放時，等使用者第一次點畫面再播
   - 右上角鈴鐺開關（一般頁在信箱下面、跟著標題列捲走，不會蓋到內文；對戰時在標題列右邊），狀態存在 localStorage「bgmMute」；也控制倒數提示音
   - 劇情和新手引導：story-bgm.js 呼叫 BGM.hold(true)，這裡馬上淡出；結束時 hold(false)，再淡回當下畫面該播的音樂
   對外：BGM.go()、BGM.beep(頻率,秒數,音量)、BGM.muted()（倒數只用提示音，不用語音） */
(function () {
'use strict';
const BASE = /測試版/.test(document.title) ? '../' : '';   // 測試版頁面在 staging/ 底下
const SRC = { home: BASE + 'bgm/bgm_home_xmas.mp3', battle: BASE + 'bgm/bgm_battle_xmas.mp3', bonus: BASE + 'bgm/bgm_bonus_xmas.mp3', ny: BASE + 'bgm/newyear-101.mp3' };   // ny＝元旦活動，newyear.js 開了才會用
const VOL = 0.35, KEY = 'bgmMute';
const tracks = {};            // 只在第一次需要時建立
let want = '', cur = '', battleGo = false, unlocked = false, btn = null, ac = null;
let held = false, relT = 0;   // 劇情配樂（story-bgm.js）播放中，主畫面音樂先讓開
let muted = false; try { muted = localStorage.getItem(KEY) === '1'; } catch (e) {}

function track(k) {
  if (!tracks[k]) { const a = new Audio(); a.loop = true; a.volume = VOL; a.preload = 'auto'; a.src = SRC[k]; tracks[k] = a; }
  return tracks[k];
}
function stopAll(except) { for (const k in tracks) if (k !== except) { try { tracks[k].pause(); } catch (e) {} } }
/* 淡入淡出；不能調音量的手機（iPhone）淡出就是直接停 */
function fade(a, to, ms, end) {
  clearInterval(a._f); const from = a.volume, t0 = Date.now(); a.volume = from > .1 ? from - .05 : from + .05; const can = a.volume !== from; a.volume = from; if (!can) { if (end) end(); return; }
  a._f = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / ms); a.volume = Math.max(0, Math.min(1, from + (to - from) * p)); if (p >= 1) { clearInterval(a._f); if (end) end(); } }, 40);
}
function hold(on) {
  clearTimeout(relT); if (on) { if (held) return; held = true; for (const k in tracks) { const a = tracks[k]; if (!a.paused) fade(a, 0, 600, () => a.pause()); } cur = ''; return; }
  /* 等一下再放：劇情後面常常直接接對戰或下一段劇情，避免主畫面音樂冒出來一下 */
  relT = setTimeout(() => { held = false; scene(); if (muted || !want || document.hidden) return; const a = track(want); if (a.paused) a.volume = 0; apply(); fade(a, VOL, 1200); }, 500);
}
function apply() {
  if (held) { stopAll(''); cur = ''; return; }
  if (muted || !want) { stopAll(''); cur = ''; return; }
  stopAll(want);
  const a = track(want);
  if (cur !== want) { cur = want; }
  if (a.paused) { const p = a.play(); if (p && p.catch) p.catch(() => { unlocked = false; }); }
}
/* 依畫面決定要哪首：有 .arena 就是對戰（倒數期間安靜） */
function scene() {
  const inBattle = !!document.querySelector('.arena');
  if (!inBattle) battleGo = false;
  const next = inBattle ? (battleGo ? 'battle' : '') : document.querySelector('.jq') ? '' : document.querySelector('.gc') ? 'bonus' : window.HX_NY && HX_NY.music() ? 'ny' : 'home';   // 抽獎／聖誕活動頁（測試版）換活動音樂
  if (next !== want) { want = next; if (!held) { if (want && tracks[want]) { clearInterval(tracks[want]._f); tracks[want].volume = VOL; } apply(); } }
}
function onFirstTap() {
  unlocked = true;
  try { if (ac && ac.state === 'suspended') ac.resume(); } catch (e) {}
  if (want && !muted && !held) { const a = track(want); if (a.paused) a.play().catch(() => {}); }
}
const BELL = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.2a1.4 1.4 0 0 1 1.4 1.4v.5A5.6 5.6 0 0 1 17.6 10.6c0 4 1.7 5.6 1.7 5.6H4.700s1.700-1.600 1.700-5.600A5.600 5.600 0 0 1 10.600 5.100v-.5A1.400 1.400 0 0 1 12 3.200z" fill="currentColor"/><path d="M9.800 18.800a2.300 2.300 0 0 0 4.400 0" stroke="currentColor" stroke-width="2"/>';
const RING = '<path d="M2.600 9.500c.2-2.200 1-4 2.300-5.400M21.400 9.500c-.2-2.200-1-4-2.300-5.400" stroke="currentColor" stroke-width="1.800"/>';
const SLASH = '<path d="M4 3.500l16.500 17" stroke="#fff" stroke-width="5"/><path d="M4 3.500l16.500 17" stroke="#d92d20" stroke-width="2.800"/>';
const CSS = `#bgmToggle{position:absolute;z-index:21;top:calc(74px + env(safe-area-inset-top));right:max(5vw,16px,calc((100vw - 880px) / 2));width:46px;height:46px;min-height:0;padding:0;border-radius:50%;border:2px solid #fff;background:#ffd84d;color:#5a2a00;box-shadow:0 2px 8px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
#bgmToggle.off{background:#eef1f5;color:#6b7280}#bgmToggle:focus-visible{outline:3px solid #2b5fd9;outline-offset:2px}
body.homev #bgmToggle{position:fixed;top:calc(96px + env(safe-area-inset-top));right:12px}
body.fhOn #bgmToggle{display:none}
body.btOn #bgmToggle,body.lvOn #bgmToggle{top:max(8px,env(safe-area-inset-top));width:44px;height:44px;box-shadow:none}`;
function draw() {
  if (!btn) return;
  btn.innerHTML = BELL + (muted ? SLASH : RING) + '</svg>'; btn.classList.toggle('off', muted); btn.setAttribute('aria-pressed', String(muted));
  btn.setAttribute('aria-label', muted ? '開啟音樂與音效' : '關閉音樂與音效');
  btn.title = btn.getAttribute('aria-label');
}
function mountBtn() {
  if (btn || !document.body) return;
  btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'bgmToggle';
const cs = document.createElement('style'); cs.textContent = CSS; document.head.appendChild(cs);
  btn.addEventListener('click', e => {
    e.stopPropagation();
    muted = !muted; try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (er) {}
    draw(); apply();
  });
  document.body.appendChild(btn); draw();
}
function audioCtx() {
  if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); }
  if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
  return ac;
}
const BGM = {
  muted: () => muted, hold, ctx: audioCtx,
  get now() { return cur; },
  go() { battleGo = true; scene(); if (want === 'battle') apply(); },
  beep(freq, dur, vol) {
    if (muted) return; const c = audioCtx(); if (!c) return;
    try {
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(freq || 880, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.15));
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + (dur || 0.15) + 0.02);
    } catch (e) {}
  }
};
window.BGM = BGM;
function start() {
  mountBtn(); scene();
  new MutationObserver(scene).observe(document.body, { childList: true, subtree: true });
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, onFirstTap, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(''); else if (want && !muted) apply(); });
}
if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
