/* 故事配樂（劇情對話 vn-dialogue.js 和新手引導 onboarding.js 共用）
   5 種情境：ominous 懸疑陰森、daily 輕鬆日常、tension 緊張危機、warm 溫馨感動、hope 熱血希望
   - 換成正式音樂：把 MP3 放到 assets/bgm/story-情境.mp3（例如 story-ominous.mp3，直接蓋掉舊檔），不用改程式；每首自動調成一樣大聲。
     檔案載不到或壞掉時，改播這裡用 Web Audio 合成的柔和氛圍音
   - 哪一段用哪一首：寫在劇情資料的 bgm。整段同一首 "bgm":"warm"；中途換 "bgm":{"0":"ominous","8":"tension"}（從第幾句開始，第一句是 0）
   HX_SBGM.play(情境) 開始或換曲（同一首不會重來）、HX_SBGM.stop() 結束；遊戲的主畫面音樂（bgm.js）會自動先淡出、結束後再淡回來
   HX_SBGM.now＝現在的情境、HX_SBGM.src＝mp3／synth（佔位）／''（靜音或還沒開始） */
(function () {
'use strict';
const MOODS = ['ominous', 'daily', 'tension', 'warm', 'hope'], BASE = /測試版/.test(document.title) ? '../' : '', IN = 1.2, OUT = .9;
const url = m => `${BASE}assets/bgm/story-${m}.mp3`;
let mood = '', cur = null, tok = 0, timer = 0, quiet = null, own = null;
const muted = () => { try { return window.HX_BLIP ? !!HX_BLIP.muted() : !!(window.BGM && BGM.muted()); } catch (e) { return false; } };
const ctx = () => { if (window.BGM && BGM.ctx) return BGM.ctx(); try { if (!own) own = new (window.AudioContext || window.webkitAudioContext)(); if (own.state === 'suspended') own.resume().catch(() => {}); } catch (e) {} return own; };

/* 下載 MP3（一首只下載一次）；沒有檔案、空白檔回傳 null，網路失敗下次再試 */
const got = {};
const bytes = m => got[m] || (got[m] = fetch(url(m)).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && b.byteLength > 5000 ? b : null).catch(() => { delete got[m]; return null; }));
/* 接點：結尾淡出的部分和下一輪開頭重疊幾秒，剛好是整數拍，聽起來不會停一下也不會掉拍。換新曲子後不合再改這裡 */
const LAP = { ominous: 1.02, daily: .48, tension: .98, warm: .69, hope: .67 }, LOUD = .03;   // LOUD＝目標響度，比主畫面音樂（約 .041）小 2.7 dB，不蓋過角色的滴滴聲。要再調大小只改這個數字
const keep = new Map();   // 最近兩首解碼好的留著，取消靜音、切回來時馬上接上；更多會佔手機記憶體
function load(m) {
  let f = keep.get(m); keep.delete(m); if (!f) f = decode(m).catch(() => null).then(r => { if (!r) keep.delete(m); return r; });
  keep.set(m, f); while (keep.size > 2) keep.delete(keep.keys().next().value); return f;
}
async function decode(m) {
  const b = await bytes(m), c = ctx(); if (!b || !c) return null; let s; try { s = await c.decodeAudioData(b.slice(0)); } catch (e) { return null; }
  const sr = s.sampleRate, D = [...Array(s.numberOfChannels)].map((_, i) => s.getChannelData(i)), quietAt = i => D.every(d => Math.abs(d[i]) < .002); let a = 0, z = s.length; while (a < z && quietAt(a)) a++; while (z > a && quietAt(z - 1)) z--;
  if (z - a < sr * 3) return null; z = Math.min(s.length, Math.max(z, s.length - Math.round(sr * .03))); a = Math.min(a, Math.round(sr * .06));   // 只切掉編碼補的空白，不動曲子本身
  const lap = Math.round(sr * LAP[m]), n = z - a - lap, o = c.createBuffer(D.length, n, sr); let q = 0;
  D.forEach((d, j) => { const x = o.getChannelData(j); for (let i = 0; i < n; i++) { let v = d[a + i]; if (i < lap) v = v * Math.min(1, i / (sr * .004)) + d[a + n + i] * Math.min(1, (lap - i) / (sr * .02)); x[i] = v; q += v * v; } });
  return { buf: o, gain: Math.min(1, LOUD / Math.sqrt(q / n / D.length)) };
}
function play(m) {
  if (!MOODS.includes(m)) m = 'daily'; if (window.BGM && BGM.hold) BGM.hold(true); if (m === mood) return;
  mood = m; swap(OUT); if (!timer) timer = setInterval(look, 200);
}
function stop() { if (!mood) return; mood = ''; clearInterval(timer); timer = 0; swap(OUT); if (window.BGM && BGM.hold) BGM.hold(false); }
/* 靜音、切到背景：馬上停；恢復時再淡入 */
function look() { const q = muted() || document.hidden; if (q !== quiet) swap(.12); }
document.addEventListener('visibilitychange', () => { if (mood) look(); });
function swap(out) {
  const t = ++tok, m = mood; if (cur) { cur.stop(out); cur = null; } quiet = muted() || document.hidden; if (!m || quiet) return;
  load(m).then(f => { if (t === tok) cur = f ? file(f) : synth(m); });
}
/* 淡入、淡出後拆掉 */
function fader(c, to) { const g = c.createGain(), n = c.currentTime; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(to, n + IN); g.connect(c.destination); return { g, end(s) { const n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + s); setTimeout(() => g.disconnect(), s * 1000 + 300); } }; }
function file(f) {
  const c = ctx(), F = fader(c, f.gain), s = c.createBufferSource(); s.buffer = f.buf; s.loop = true; s.connect(F.g); s.start();
  return { src: 'mp3', stop(x) { F.end(x); s.stop(c.currentTime + x + .1); } };
}
/* 瀏覽器要先點一下才能出聲 */
for (const e of ['pointerdown', 'keydown']) document.addEventListener(e, () => { if (!mood) return; const c = ctx(); if (c && c.state !== 'running') c.resume().catch(() => {}); }, true);

/* ---------- 佔位氛圍音 ---------- */
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
function kit(c, out) {
  const d = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter(), send = c.createGain(); d.delayTime.value = .36; fb.gain.value = .34; lp.type = 'lowpass'; lp.frequency.value = 1800; send.gain.value = .4; send.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(out);
  const node = (type, f, t, end, dt) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; if (dt) o.detune.value = dt; o.start(t); o.stop(end); return o; };
  return {
    /* 長音鋪底：慢慢進、慢慢出，前後兩個和弦會疊在一起 */
    pad(t, n, len, v, cut = 900, vib) { const g = c.createGain(), f = c.createBiquadFilter(), e = t + len * 1.35; f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = .3; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .4); g.gain.setValueAtTime(v, t + len * .85); g.gain.linearRampToValueAtTime(0, e); f.connect(g); g.connect(out); for (const [ty, dt] of [['triangle', -5], ['triangle', 6], ['sine', 0]]) node(ty, hz(n), t, e, dt + (vib || 0)).connect(f); },
    /* 撥弦／音樂盒 */
    pluck(t, n, v, len = 1, type = 'triangle', wet = true) { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); node(type, hz(n), t, t + len).connect(g); if (type === 'sine') { const h = c.createGain(); h.gain.value = .18; node('sine', hz(n) * 3, t, t + len * .5).connect(h); h.connect(g); } g.connect(out); if (wet) g.connect(send); },
    /* 低音脈動 */
    beat(t, f, v, len = .22) { const g = c.createGain(), o = node('triangle', f, t, t + len); o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + .05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(out); }
  };
}
const at = (L, i) => L[((i % L.length) + L.length) % L.length];
/* 每首：dur＝一步幾秒，go(工具, 第幾步, 時間, 一步的秒數) */
const SONG = {
  /* D 小調，低音長鳴＋半音摩擦，偶爾一聲遠遠的鐘 */
  ominous: { dur: 1, go(k, i, t) { if (i % 8 === 0) { const C = at([[50, 57, 62, 65], [50, 56, 62, 65], [46, 53, 58, 63], [49, 55, 58, 64]], i / 8); C.forEach((n, j) => k.pad(t, n, 8, j ? .052 : .1, 620, j === 3 ? 9 : 0)); k.pad(t, 38, 8, .11, 400); } const b = { 3: 74, 11: 75, 14: 69, 22: 77, 29: 73 }[i % 32]; if (b) k.pluck(t, b, .05, 3.2, 'sine'); } },
  /* C 大調，木琴一樣的跳跳撥弦 */
  daily: { dur: .3, go(k, i, t) { const C = at([[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], Math.floor(i / 8)), s = i % 8; if (s === 0 || s === 4) k.pluck(t, C[0] - 12 + (s ? 7 : 0), .13, .7, 'triangle', false); if (s === 2 || s === 6) for (const n of C) k.pluck(t, n, .04, .35, 'triangle', false); const m = at([[79, , 76, , 72, , 74, 76], [76, , 72, , 69, , , 72], [77, , 72, , 69, 72, 74, ], [74, , 79, , 71, , 74, ]], Math.floor(i / 8))[s]; if (m && !(Math.floor(i / 32) % 2 && s > 5)) k.pluck(t, m, .075, .6, 'sine'); if (s === 0) for (const n of C) k.pad(t, n, 2.4, .014, 1000); } },
  /* A 小調，穩定的低音心跳＋半音上推 */
  tension: { dur: .25, go(k, i, t) { const b = Math.floor(i / 16), C = at([[57, 60, 64], [57, 60, 65], [58, 62, 65], [56, 59, 64]], b), s = i % 16; if (s === 0) { C.forEach(n => k.pad(t, n, 4, .055, 900)); k.pad(t, C[0] - 12, 4, .075, 600); } if (s % 2 === 0) k.beat(t, hz(C[0] - 12), s % 8 === 0 ? .2 : .105); if (s % 8 === 6 || s % 8 === 7) k.beat(t, hz(C[0] - 5), .07, .14); if (s === 4 || s === 12) k.pluck(t, C[2] + 12, .032, .5, 'triangle'); } },
  /* F 大調，慢慢的音樂盒分散和弦 */
  warm: { dur: .5, go(k, i, t) { const b = Math.floor(i / 8), C = at([[53, 60, 64, 69], [52, 60, 62, 67], [50, 57, 60, 65], [46, 58, 62, 65]], b), s = i % 8; if (s === 0) { C.forEach((n, j) => k.pad(t, n, 4, j ? .038 : .07, 1100)); } k.pluck(t, at([C[1], C[2], C[3], C[2] + 12, C[3], C[2], C[1] + 12, C[3]], s) + 12, s === 0 ? .062 : .04, 1.7, 'sine'); } },
  /* D 大調，往上爬的分散和弦＋行進的低音 */
  hope: { dur: .28, go(k, i, t) { const b = Math.floor(i / 8), C = at([[50, 57, 62, 66], [45, 57, 61, 64], [47, 59, 62, 66], [43, 55, 59, 62]], b), s = i % 8; if (s === 0) { C.forEach((n, j) => k.pad(t, n + (j ? 0 : 12), 2.24, .042, 1700)); } if (s % 2 === 0) k.beat(t, hz(C[0]), s === 0 ? .17 : .1, .3); k.pluck(t, C[1 + s % 3] + (s > 2 ? 12 : 0), .045, .5, 'triangle'); const m = at([[74, 0, 0, 0, 76, 0, 78, 0], [76, 0, 0, 0, 73, 0, 0, 0], [78, 0, 0, 0, 79, 0, 81, 0], [79, 0, 78, 0, 76, 0, 74, 0]], b)[s]; if (m) k.pluck(t, m, .075, 1.1, 'sine'); } }
};
const GAIN = { ominous: .22, daily: .88, tension: .26, warm: .32, hope: .31 };   // 佔位音，和 MP3 差不多大聲
function synth(m) {
  const c = ctx(); if (!c) return null; const F = fader(c, GAIN[m]), k = kit(c, F.g), S = SONG[m];
  let i = 0, t = c.currentTime + .08; const run = () => { if (t < c.currentTime) t = c.currentTime + .05; while (t < c.currentTime + .8) { S.go(k, i++, t); t += S.dur; } }, iv = setInterval(run, 200); run();
  return { src: 'synth', stop(s) { clearInterval(iv); F.end(s); } };
}
/* 檢查音量用：把佔位音畫到離線音軌 */
const draft = (m, c, sec) => { const g = c.createGain(), k = kit(c, g); g.gain.value = GAIN[m]; g.connect(c.destination); for (let i = 0, t = 0; t < sec; i++, t += SONG[m].dur) SONG[m].go(k, i, t); };
/* 劇情第 i 句該用哪一首；沒標的用 daily */
const of = (b, i) => { if (!b || typeof b === 'string') return b || 'daily'; let m = 'daily'; for (const n of Object.keys(b).map(Number).sort((x, y) => x - y)) if (n <= i) m = b[n]; return m; };
/* 先把這段劇情會用到的曲子下載好，換曲時不用等 */
const ready = b => { for (const m of typeof b === 'object' && b ? Object.values(b) : [b]) if (MOODS.includes(m)) bytes(m); };
window.HX_SBGM = { play, stop, of, ready, load, moods: MOODS, draft, get now() { return mood; }, get src() { return cur ? cur.src : ''; } };
})();
