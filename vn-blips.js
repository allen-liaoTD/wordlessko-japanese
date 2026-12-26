/* 詞窮必敗・角色「文字滴滴聲」：打字機每跳幾個字就響一聲，每隻角色的音色、音高、節奏都不同。
   全部用 Web Audio 即時合成，沒有任何音檔。vn-dialogue.js 會自動使用；單獨用法：
     HX_BLIP.char('h0', '早', 0)   打字時每出現一個字呼叫一次（第 0 個字開始），該響的時候才會響
     第 5 格＝語氣：bright 清脆（高）、soft 輕柔（小聲）、fast 急促、low 低沉、shaky 顫抖（音高抖動、偶爾漏一聲）、mute 無聲；旁白不受影響
     HX_BLIP.demo('h0')            試聽一小段；HX_BLIP.stop() 停止試聽
     HX_BLIP.muted = () => true    換成自己的靜音判斷（預設看遊戲的鈴鐺 BGM.muted()）
     HX_BLIP.info                  { h0:{ n:'音色名稱', d:'聽起來像什麼' }, … }
   調音：下面 V 表。f＝基本音高 Hz、ev＝幾個字響一聲、sc＝會跳到的音（半音）、go＝音色。 */
(function () {
'use strict';
let ac = null, bus = null, noise = null, demoT = 0;
/* 合成零件：o 振盪器（可滑音、抖音）、n 雜訊短音。t＝開始秒數，g＝音量，d＝長度 */
function env(c, out, t, g, d, a) { const v = c.createGain(); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(.0001, t + d); v.connect(out); return v; }
function osc(c, out, t, type, f, d, g, x = {}) {
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (x.to) o.frequency.exponentialRampToValueAtTime(f * x.to, t + d * (x.at || .8)); if (x.back) o.frequency.exponentialRampToValueAtTime(f * x.back, t + d);
  if (x.vib) { const l = c.createOscillator(), m = c.createGain(); l.frequency.value = x.vib; m.gain.value = f * .035; l.connect(m); m.connect(o.frequency); l.start(t); l.stop(t + d); }
  let dst = env(c, out, t, g, d, x.a || .004); if (x.lp || x.bp) { const q = c.createBiquadFilter(); q.type = x.lp ? 'lowpass' : 'bandpass'; q.frequency.value = x.lp || x.bp; q.Q.value = x.q || 1; q.connect(dst); dst = q; } o.connect(dst); o.start(t); o.stop(t + d + .02);
}
function nz(c, out, t, f, d, g, q = 3) {
  if (!noise || noise.sampleRate !== c.sampleRate) { noise = c.createBuffer(1, c.sampleRate / 4, c.sampleRate); const x = noise.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(env(c, out, t, g, d, .002)); s.start(t); s.stop(t + d + .01);
}
const V = {
  h0: { n: '明亮跳跳方波', d: '像紅白機，每一聲都往上彈', f: 587, ev: 2, sc: [0, 4, 7, 12, 9], go: (c, o, t, f) => osc(c, o, t, 'square', f, .06, .16, { to: 1.35, lp: 3200 }) },
  h1: { n: '穩重木琴低音', d: '低沉平穩，一步一步', f: 247, ev: 3, sc: [0, 0, 2, 0], go: (c, o, t, f) => { osc(c, o, t, 'triangle', f, .11, .28); osc(c, o, t, 'sine', f * 3, .05, .1); } },
  h2: { n: '撥弦', d: '像拉弓放開，乾脆俐落', f: 392, ev: 2, sc: [0, 3, 0, -2], go: (c, o, t, f) => { osc(c, o, t, 'sawtooth', f, .075, .28, { lp: 1500, a: .002 }); nz(c, o, t, 3600, .012, .1); } },
  h3: { n: '魔法星塵', d: '高音往上灑開，帶閃爍', f: 1175, ev: 3, sc: [0, 2, 6, 8, 12], go: (c, o, t, f) => { osc(c, o, t, 'sine', f, .16, .13, { to: 1.5, vib: 24 }); osc(c, o, t + .045, 'sine', f * 2, .11, .05, { to: 1.5 }); } },
  h4: { n: '小貓喵聲', d: '音高先上再下，軟軟的', f: 430, ev: 3, sc: [0, 3, 5, 1], go: (c, o, t, f) => osc(c, o, t, 'sawtooth', f, .15, .5, { to: 1.8, at: .35, back: .8, bp: 1000, q: 1.8, a: .025 }) },
  h5: { n: '柔和鐘琴', d: '像音樂盒，尾音輕輕留著', f: 784, ev: 3, sc: [0, 2, 4, 7, 9], go: (c, o, t, f) => { osc(c, o, t, 'sine', f, .3, .15); osc(c, o, t, 'sine', f * 2.76, .12, .045); osc(c, o, t, 'sine', f * 5.4, .05, .025); } },
  h6: { n: '冰晶玻璃', d: '又高又透明，間隔很開', f: 1397, ev: 4, sc: [0, 7, 5, -2], go: (c, o, t, f) => { osc(c, o, t, 'sine', f, .4, .09, { a: .012 }); osc(c, o, t, 'sine', f * 1.498, .34, .06, { a: .02 }); } },
  h7: { n: '電子 bip-boop', d: '高低兩個音輪流，很機械', f: 1245, ev: 2, sc: [0, -9], fixed: 1, go: (c, o, t, f) => osc(c, o, t, 'square', f, .042, .14) },
  h8: { n: '王者銅管', d: '厚實的兩個音疊在一起', f: 294, ev: 4, sc: [0, 5, 0, 7], go: (c, o, t, f) => { osc(c, o, t, 'sawtooth', f, .2, .17, { lp: 2600, a: .045 }); osc(c, o, t, 'sawtooth', f * 1.5, .19, .12, { lp: 2600, a: .05 }); } },
  h9: { n: '人魚哼唱', d: '像在唱歌，音會抖動', f: 523, ev: 3, sc: [0, 4, 7, 11, 7, 2], fixed: 1, go: (c, o, t, f) => osc(c, o, t, 'sine', f, .23, .17, { a: .03, vib: 8, to: 1.06 }) },
  h10: { n: '時鐘嘀嗒', d: '嘀、嗒輪流，規律得很準', f: 415, ev: 3, sc: [0, -5], fixed: 1, go: (c, o, t, f, i) => { nz(c, o, t, i % 2 ? 1700 : 2900, .026, 1.1, 5); osc(c, o, t, 'triangle', f, .055, .18); } },
  h11: { n: '低沉慢板', d: '最低最慢，往下沉的爺爺聲', f: 98, ev: 5, sc: [0, -2, 1], go: (c, o, t, f) => osc(c, o, t, 'sawtooth', f, .26, .34, { to: .75, lp: 900, a: .03, vib: 27 }) },
  h12: { n: '大鍵琴雙音', d: '華麗的兩連音，有點冷', f: 330, ev: 4, sc: [0, 3, 7, -4], go: (c, o, t, f) => { osc(c, o, t, 'sawtooth', f, .1, .17, { a: .002, lp: 4500 }); osc(c, o, t + .05, 'sawtooth', f * 1.189, .12, .17, { a: .002, lp: 4500 }); } },
  mob: { n: '怪物', d: '咕嚕咕嚕', f: 150, ev: 3, sc: [0, 5, -3], go: (c, o, t, f) => osc(c, o, t, 'square', f, .1, .12, { to: 1.6, lp: 900 }) },
  '': { n: '旁白', d: '很輕的打字聲', f: 1100, ev: 3, sc: [0], go: (c, o, t, f) => osc(c, o, t, 'triangle', f, .022, .03) }
};
const pick = h => V[/^s\d$/.test(h) ? 'h1' : h] || (/^h\d/.test(h) ? V.h0 : h ? V.mob : V['']);
/* 發一聲。dark＝黑化：音高降低、疊一個走音的低音。用字的編碼決定音高，同一句話每次都一樣 */
const MOOD = { bright: [1.25, 1], soft: [1, .6], fast: [1.1, 1.1], low: [.75, 1], shaky: [1.06, .85] };   // 語氣：[音高倍數, 音量倍數]
function tone(c, out, h, ch, n, t, dark, mood) {
  const v = pick(h), m = h && MOOD[mood] || [1, 1], k = v.fixed ? n : ch.codePointAt(0) + n, f = v.f * Math.pow(2, v.sc[k % v.sc.length] / 12) * (dark ? .62 : 1) * m[0] * (mood === 'shaky' ? 1 + .09 * (n % 2 ? 1 : -1) : 1);
  if (m[1] !== 1) { const g = c.createGain(); g.gain.value = m[1]; g.connect(out); out = g; }
  v.go(c, out, t, f, n); if (dark) osc(c, out, t, 'sawtooth', Math.max(90, f * .53), .16, .12, { lp: 700, a: .01 });
}
const muted = () => { try { return window.BGM && BGM.muted ? BGM.muted() : localStorage.getItem('bgmMute') === '1'; } catch (e) { return false; } };
/* 手機要先點一下才能出聲 */
function unlock() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); bus = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .62; bus.connect(g); g.connect(ac.destination); } if (ac.state !== 'running') ac.resume().catch(() => {}); } catch (e) {} }
for (const e of ['pointerdown', 'keydown']) document.addEventListener(e, unlock, true);
const API = window.HX_BLIP = {
  muted, info: V, count: 0,
  char(h, ch, i, dark, mood) {
    if (!/[\p{L}\p{N}]/u.test(ch)) return false; const v = pick(h), ev = Math.round(v.ev * (/[\u0020-\u024f]/.test(ch) ? 1.5 : 1)); if (i % ev || h && (mood === 'mute' || mood === 'shaky' && i / ev % 5 === 3)) return false;
    if (API.muted() || !ac || ac.state !== 'running') return false; API.count++; API.last = h; API.mood = mood || ''; tone(ac, bus, h, ch, i / ev, ac.currentTime + .005, dark, mood); return true;
  },
  /* 撞門那一段的音效：steps 越跑越快的腳步聲、bang 砰 */
  sfx(k) {
    if (API.muted() || !ac || ac.state !== 'running') return; const t = ac.currentTime + .02;
    if (k === 'steps') { let x = 0; for (let i = 0; i < 7; i++) { nz(ac, bus, t + x, i % 2 ? 260 : 340, .06, .5, 2); x += .24 - i * .025; } }
    if (k === 'bang') { osc(ac, bus, t, 'sine', 120, .3, .6, { to: .4 }); nz(ac, bus, t, 500, .16, .7, 1); }
  },
  demo(h, s = '你好呀我們一起去冒險吧出發囉', dark) { API.stop(); unlock(); const C = [...s]; let i = 0; const go = () => { if (i >= C.length) return; API.char(h, C[i], i, dark); i++; demoT = setTimeout(go, 45); }; demoT = setTimeout(go, 40); },
  stop() { clearTimeout(demoT); }, tone
};
})();
