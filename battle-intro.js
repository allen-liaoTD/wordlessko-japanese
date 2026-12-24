/* 詞窮必敗・Boss 關進場動畫（英文版、日文版用同一份檔案，要一起改）
   只是蓋在倒數時間上面的一層畫面：不決定何時開打、不延長倒數，時間一到就淡出；檔案沒載到，對戰照常。
   HX_INTRO.open({key, end, alive, me, foe, bg, tag, count, onQuit})
     key    這場對戰的物件；同一場再呼叫只會更新結束時間，不會重播
     end    開打時間（本機毫秒）；進度條剛好在這時跑到 100%
     alive  回傳 false（離開、對手斷線）就立刻收掉
     me／foe {h 角色名, n 暱稱, art SVG 字串, cls 角色框的 class, title 稱號, css 稱號外框 class, tags [[文字, 種類]…], ai AI 難度文字}
             除了 h 都可以不給，沒有值的欄位不會留空框
     bg 背景 SVG 字串    tag 最上面的文字，沒有就空字串
     onQuit 有給就在左上角放離開箭頭
   HX_INTRO.close()  立刻收掉 */
(function () {
'use strict';
const CSS = `.vsI{position:fixed;inset:0;z-index:59;overflow:hidden;background:#24140a;color:#fff;transition:opacity .22s;touch-action:none}
.vsI.out{opacity:0;pointer-events:none}
.vsI>.vsI-bg{position:absolute;inset:0;z-index:0}.vsI-bg svg{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:1}
.vsI:after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(10,8,30,.5),rgba(10,8,30,.08) 35%,rgba(10,8,30,.12) 55%,rgba(10,8,30,.82) 82%);z-index:0}
.vsI>*{z-index:1}
.vsI-tag{position:absolute;left:56px;right:56px;top:calc(14px + env(safe-area-inset-top));text-align:center;font-weight:900;font-size:clamp(15px,4.4vw,21px);line-height:1.35;text-shadow:0 2px 4px #000a;animation:vsDn .4s both}
.vsI-x{position:absolute;left:8px;top:calc(8px + env(safe-area-inset-top));width:44px;height:44px;min-height:44px;padding:0;border:0;border-radius:50%;background:rgba(10,8,30,.5);color:#fff;display:grid;place-items:center;z-index:3}
.vsI-st{position:absolute;left:0;right:0;bottom:calc(max(92px,17vh) + env(safe-area-inset-bottom));display:flex;justify-content:center;align-items:flex-start;gap:min(8vw,90px)}
.vsI-f{width:min(41vw,30vh,230px);text-align:center;min-width:0}
.vsI-f .a{aspect-ratio:120/140;filter:drop-shadow(0 8px 6px #0007)}.vsI-f .a svg{width:100%;height:100%;display:block;overflow:visible}
.vsI-f b,.vsI-f span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-shadow:0 1px 3px #000}
.vsI-f b{font-size:clamp(18px,5.4vw,26px);line-height:1.3}.vsI-f span{font-size:14px;line-height:1.4}
.vsI-f.r .a svg{transform:scaleX(-1)}
.vsI-f.l{animation:vsL .55s cubic-bezier(.15,1.25,.4,1) both}.vsI-f.r{animation:vsR .55s cubic-bezier(.15,1.25,.4,1) both}
.vsI-m{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;margin-top:3px}.vsI-m em{font-style:normal;max-width:100%;box-sizing:border-box;white-space:normal;border-radius:14px;font-size:13px;line-height:1.5}.vsI-m .g{padding:1px 10px;border-radius:99px;font-weight:800;background:#4b5563;border:1px solid #fff8}.vsI-m .boss{background:#7f1d1d}.vsI-m .elite{background:#6d28d9}.vsI-f .vsI-ai{margin-top:3px;font-weight:700}
.vsI-f .a.fig{width:auto;height:auto;margin:0;padding:0;background:none}
.vsI-v{position:absolute;left:50%;top:min(20vw,14vh,110px);margin:0 0 0 -1em;width:2em;text-align:center;font-size:clamp(38px,12vw,64px);font-weight:900;font-style:italic;line-height:1;color:#ffd84d;-webkit-text-stroke:6px #7f1d1d;paint-order:stroke fill;animation:vsV .4s .42s cubic-bezier(.2,1.6,.4,1) both;z-index:2}
.vsI-p{position:absolute;left:24px;right:24px;bottom:calc(max(34px,6vh) + env(safe-area-inset-bottom));max-width:460px;margin:auto}
.vsI-p div{height:14px;border-radius:99px;background:rgba(10,8,30,.6);border:2px solid #fff;overflow:hidden}
.vsI-p i{display:block;height:100%;background:linear-gradient(90deg,#fb923c,#ffd84d);transform:scaleX(0);transform-origin:0 50%;will-change:transform}
.vsI-p small{display:flex;justify-content:space-between;font-size:14px;font-weight:700;margin-bottom:5px;text-shadow:0 1px 3px #000}
.vsI-p em{font-style:normal;font-variant-numeric:tabular-nums}
@keyframes vsL{from{transform:translateX(-70vw)}}@keyframes vsR{from{transform:translateX(70vw)}}
@keyframes vsV{from{opacity:0;transform:scale(2.6)}}@keyframes vsDn{from{opacity:0;transform:translateY(-16px)}}
@media (prefers-reduced-motion:reduce){.vsI-f.l,.vsI-f.r,.vsI-v,.vsI-tag{animation:none}}`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const now = () => Date.now();
let C = null, shut = null;   // shut＝這場已經被玩家收掉，不再重播
function close(fade) {
  const c = C; if (!c) return; C = null; clearInterval(c.tm); cancelAnimationFrame(c.raf);
  if (!fade) { c.el.remove(); return; }
  c.el.classList.add('out'); setTimeout(() => c.el.remove(), 240);
}
/* 進度只會往前：開打時間改了，就從目前的進度平滑接到新的結束時間 */
function paint(c) {
  const t = now(), p = Math.min(1, Math.max(c.p, c.p0 + (1 - c.p0) * (t - c.t0) / Math.max(1, c.end - c.t0)));
  c.p = p; c.bar.style.transform = `scaleX(${p.toFixed(4)})`; const n = Math.floor(p * 100) + '%'; if (c.num.textContent !== n) c.num.textContent = n;
}
function tick(c) {
  if (C !== c) return; let ok = true; try { ok = c.o.alive(); } catch (e) { ok = false; }
  if (!ok) return close(false);
  paint(c); if (now() >= c.end) return close(true);
}
function open(o) {
  if (C && C.o.key === o.key) { if (C.end !== o.end) { paint(C); C.p0 = C.p; C.t0 = now(); C.end = o.end; } return; }
  if (o.key === shut) return;
  close(false); if (!(o.end - now() > 500)) return;
  if (!document.getElementById('vsICss')) { const s = document.createElement('style'); s.id = 'vsICss'; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement('div'); el.className = 'vsI'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `${o.me.h} 對 ${o.foe.h}，準備開打`);
  const f = (x, s) => `<div class="vsI-f ${s}"><div class="a ${esc(x.cls || '')}" aria-hidden="true">${x.art || ''}</div><b>${esc(x.h)}</b>${x.n ? `<span>${esc(x.n)}</span>` : ''}${x.title ? `<div class="vsI-m"><em class="${esc(x.css || 'title-t1')}">${esc(x.title)}</em></div>` : ''}${(x.tags || []).length ? `<div class="vsI-m">${x.tags.map(([t, k]) => `<em class="g ${esc(k || '')}">${esc(t)}</em>`).join('')}</div>` : ''}${x.ai ? `<span class="vsI-ai">AI 難度：${esc(x.ai)}</span>` : ''}</div>`;
  el.innerHTML = `<div class="vsI-bg" aria-hidden="true">${o.bg || ''}</div>${o.onQuit ? '<button type="button" class="vsI-x" aria-label="離開對戰"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : ''}${o.tag ? `<div class="vsI-tag">${esc(o.tag)}</div>` : ''}
<div class="vsI-st">${f(o.me, 'l')}${f(o.foe, 'r')}<div class="vsI-v" aria-hidden="true">VS</div></div><div class="vsI-p"><small><span>準備開打</span><em>0%</em></small><div><i></i></div></div>`;
  document.body.appendChild(el);
  const c = C = { o, el, end: o.end, t0: now(), p0: 0, p: 0, bar: el.querySelector('.vsI-p i'), num: el.querySelector('.vsI-p em') };
  const x = el.querySelector('.vsI-x'); if (x) x.onclick = () => { shut = o.key; close(false); o.onQuit(); };
  const loop = () => { if (C !== c) return; tick(c); c.raf = requestAnimationFrame(loop); }; loop();
  if (C === c) c.tm = setInterval(() => tick(c), 200);   // 分頁在背景時 rAF 會停，靠這個收尾
}
window.HX_INTRO = { open, close: () => close(false), get on() { return !!C; } };
})();
