/* 詞窮必敗・角色台詞與技能音效播放（獨立檔，資料在 data/hero-voices.json）
   載入：<script src="hero-voice-player.js"></script>（放在 bgm.js 後面）
   用法：
     HX_VOICE.speak('h4','attack')  隨機挑一句台詞並念出來；event 是 skill 時會一起放技能音效
     HX_VOICE.sfx('h4')             只放技能音效
     HX_VOICE.line('h4','win')      只拿台詞文字，不出聲（給對話泡泡用）
     HX_VOICE.stop()                立刻安靜
     HX_VOICE.ready                 Promise，資料載入完成
   event：enter 登場、tap 點擊互動、attack 攻擊、skill 技能、hurt 受傷、correct 答對、wrong 答錯、win 勝利、lose 失敗（中文也可以）
   speak 回傳 { text, spoken, sfx, why }：靜音或不該出聲時 spoken 是 false，但 text 仍然有值。
   規則：
   - 靜音跟著 bgm.js 的小喇叭（BGM.muted()；沒有 BGM 就看 localStorage bgmMute）。
   - 正在念單字時，角色不搶話；只有勝利／失敗會排在單字後面。
   - 角色正在講話時，只有更重要的事件能插話，所以連擊不會疊在一起。
   - 技能音效同時只有一個：太快重複就略過，否則先淡出上一個。 */
(function () {
'use strict';
const URL_JSON = new URL('data/hero-voices.json', (document.currentScript && document.currentScript.src) || location.href).href;
const PRI = { enter: 3, tap: 1, attack: 2, skill: 4, hurt: 2, correct: 3, wrong: 3, win: 5, lose: 5 };   // 數字大的可以插話
const ALIAS = { 登場: 'enter', 點擊: 'tap', 點擊互動: 'tap', 攻擊: 'attack', 技能: 'skill', 技能發動: 'skill', 受傷: 'hurt', 答對: 'correct', 答對稱讚: 'correct', 答錯: 'wrong', 答錯鼓勵: 'wrong', 勝利: 'win', 失敗: 'lose' };
const REPEAT_MS = 400;                 // 這麼短時間內重複觸發技能音效就略過
/* 各角色音效的放大倍數：讓 13 個音效在手機喇叭上差不多大聲（改了 JSON 的 sfx 要重調） */
const LEVEL = { h0: 2.3, h1: 2.7, h2: 4.1, h3: 2.4, h4: 3.6, h5: 2.1, h6: 1.6, h7: 5.9, h8: 2.8, h9: 2.3, h10: 2, h11: 4.7, h12: 2.3 };
let data = null, ac = null, bus = null, now = null, cur = null, noise = null;
const last = {};                       // 上一句，避免連續兩次一樣

const ready = fetch(URL_JSON).then(r => { if (!r.ok) throw new Error('hero-voices.json ' + r.status); return r.json(); }).then(j => (data = j));
ready.catch(e => console.warn('HX_VOICE：', e.message));

const muted = () => { try { return window.BGM && BGM.muted ? !!BGM.muted() : localStorage.getItem('bgmMute') === '1'; } catch (e) { return false; } };
const hero = h => (data && Object.prototype.hasOwnProperty.call(data.heroes, h) ? data.heroes[h] : null);
const evt = e => ALIAS[e] || e;

function line(h, e) {
  const H = hero(h), L = H && H.lines[evt(e)]; if (!L || !L.length) return '';
  const k = h + evt(e), pool = L.length > 1 ? L.filter(t => t !== last[k]) : L;
  return (last[k] = pool[Math.floor(Math.random() * pool.length)]);
}

/* ---------- 技能音效（Web Audio） ---------- */
function ctx() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ac = new C(); bus = output(ac);
  }
  return ac;
}
/* 總輸出：壓縮器收住突然變大的聲音，再用柔性上限保證不超過 0.89，不會破音 */
function output(c) {
  const g = c.createGain(), k = c.createDynamicsCompressor(), w = c.createWaveShaper(), v = new Float32Array(2049); g.gain.value = .9;
  k.threshold.value = -14; k.ratio.value = 12; k.attack.value = .002; k.release.value = .12;
  for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); v[i] = a < .6 ? x : Math.sign(x) * (.6 + .35 * Math.tanh((a - .6) / .35)); }
  w.curve = v; g.connect(k); k.connect(w); w.connect(c.destination); return g;
}
function build(c, out, layers, t0) {
  const src = [];
  for (const l of layers) {
    const t = t0 + l.t, g = c.createGain(); let s, f;
    if (l.type === 'noise') {
      if (!noise || noise.sampleRate !== c.sampleRate) { noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      s = c.createBufferSource(); s.buffer = noise; s.loop = true;
      const q = c.createBiquadFilter(); q.type = l.filter; q.Q.value = l.q; f = q.frequency; s.connect(q); q.connect(g);
    } else { s = c.createOscillator(); s.type = l.type; f = s.frequency; s.connect(g); }
    f.setValueAtTime(l.f0, t); f.exponentialRampToValueAtTime(l.f1, t + l.d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(l.g, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + l.d);
    g.connect(out); s.start(t); s.stop(t + l.d + .02); src.push(s);
  }
  return src;
}
function fade(ms) {
  if (!now) return; const n = now, t = ac.currentTime, e = t + ms / 1000; now = null;
  try { n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(1, t); n.g.gain.linearRampToValueAtTime(0, e); n.src.forEach(s => s.stop(e)); } catch (er) {}
}
function sfx(h) {
  const H = hero(h); if (!H || muted() || document.hidden) return false;
  const c = ctx(); if (!c) return false;
  if (now && performance.now() - now.at < REPEAT_MS) return false;
  const asked = performance.now();
  const play = () => {
    if (muted() || c.state !== 'running' || performance.now() - asked > 400) return;  // 太晚才解鎖就不補播
    fade(20);
    const g = c.createGain(), v = c.createGain(), t0 = c.currentTime + .005; v.gain.value = LEVEL[h] || 1; g.connect(v); v.connect(bus);
    const n = now = { g, at: asked, src: build(c, g, H.sfx.layers, t0) }, len = Math.max(...H.sfx.layers.map(l => l.t + l.d));
    setTimeout(() => { v.disconnect(); if (now === n) now = null; }, (len + .1) * 1000);
  };
  if (c.state === 'running') { play(); return true; }
  Promise.resolve(c.resume()).then(play).catch(() => {}); return true;
}

/* ---------- 台詞（Web Speech） ---------- */
const S = () => (typeof SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null);
function voice() {
  let L = []; try { L = S().getVoices(); } catch (e) {}
  const tag = v => String(v.lang).replace(/_/g, '-');
  return L.find(v => /^(zh|cmn)-(Hant-)?TW/i.test(tag(v))) || L.find(v => /^(zh|cmn)/i.test(tag(v)) && !/HK|yue/i.test(tag(v))) || null;
}
function say(h, text, p) {
  const s = S(); if (!s) return '這個瀏覽器不支援語音';
  if (cur && cur.p >= p) return '角色正在講話';
  const other = !cur && (s.speaking || s.pending);
  if (other && p < 5) return '正在念單字';
  if (cur) { cur = null; s.cancel(); }
  const V = hero(h).voice, u = new SpeechSynthesisUtterance(text), v = voice();
  u.lang = v ? v.lang : data.lang; if (v) u.voice = v; u.pitch = V.pitch; u.rate = V.rate;
  const me = cur = { p, u }, end = () => { clearTimeout(me.w); if (cur === me) cur = null; };
  u.onend = u.onerror = end;
  me.w = setTimeout(end, 4000 + text.length * 500);   // 有些手機不會回報念完，時間到就當作結束
  try { s.resume(); s.speak(u); } catch (e) { end(); return '無法播放語音'; }
  return '';
}

function speak(h, e, opt) {
  e = evt(e); const r = { text: '', spoken: false, sfx: false, why: '' };
  if (!data) { r.why = '台詞還沒載入'; return r; }
  if (!hero(h) || !PRI[e]) { r.why = '沒有這個角色或事件'; return r; }
  r.text = line(h, e);
  if (muted()) { r.why = '已靜音'; return r; }
  if (document.hidden) { r.why = '頁面在背景'; return r; }
  if (e === 'skill' && !(opt && opt.sfx === false)) r.sfx = sfx(h);
  r.why = say(h, r.text, PRI[e]); r.spoken = !r.why; return r;
}
function stop() { if (ac) fade(20); if (cur) { cur = null; try { S().cancel(); } catch (e) {} } }

/* 手機要先點過畫面才准出聲；按下靜音時馬上停 */
const unlock = () => { if (ac && ac.state !== 'running') ac.resume().catch(() => {}); };
document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
document.addEventListener('click', () => setTimeout(() => { if (muted()) stop(); }, 0), true);
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
try { S() && S().getVoices(); } catch (e) {}

window.HX_VOICE = {
  ready, speak, sfx, line, stop, muted, events: Object.keys(PRI),
  heroes: () => (data ? Object.keys(data.heroes) : []), info: h => hero(h),
  voiceName: () => { const v = S() && voice(); return v ? v.name + '（' + v.lang + '）' : ''; },
  _render: { build, output, LEVEL }         // 只給自動檢查用
};
})();
