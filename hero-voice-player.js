/* 詞窮必敗・角色台詞與技能音效播放（獨立檔，台詞在 data/hero-voices.json）
   角色聲音只播預錄 MP3，不用瀏覽器的語音合成。單字發音（喇叭鈕）是遊戲自己的功能，這裡完全不碰。
   音檔放 assets/voices/{en|ja}/{角色}_{情境}_{第幾句}.mp3，例如 assets/voices/en/h9_attack_1.mp3＝瑪莉亞攻擊台詞第 1 句（順序照 JSON，從 1 開始）
     技能短名＝{角色}_name_1.mp3。怎麼開啟看 assets/voices/README.md
   沒有音檔時：只顯示對話氣泡＋音效（技能＝角色技能音效，登場／點擊＝一聲輕響），不會有任何語音，也不會去抓不存在的檔案。
   載入：<script src="hero-voice-player.js"></script>（放在 bgm.js 後面）
   用法：
     HX_VOICE.speak('h4','attack')  隨機挑一句台詞，有 MP3 就播；event 是 skill 時會一起放技能音效
     HX_VOICE.skill('h4')           對戰放技能：音效＋短技能名 MP3（等單字念完才報，等太久就不報）
     HX_VOICE.sfx('h4')             只放技能音效
     HX_VOICE.busy = () => true     遊戲可以換成自己的判斷：正在念單字時回傳 true
     HX_VOICE.line('h4','win')      只拿台詞文字，不出聲（給對話泡泡用）
     HX_VOICE.stop()                立刻安靜
     HX_VOICE.ready                 Promise，資料載入完成
   event：enter 登場、tap 點擊互動、study 陪練、attack 攻擊、skill 技能、hurt 受傷、correct 答對、wrong 答錯、win 勝利、lose 失敗（中文也可以）
   speak 第三個參數 { cut:true }：同一隻角色重複點擊時，新台詞換掉舊台詞。
   speak 回傳 { text, spoken, sfx, why }：沒有音檔、靜音或不該出聲時 spoken 是 false，但 text 仍然有值。
   規則：
   - 靜音跟著 bgm.js 的鈴鐺（BGM.muted()；沒有 BGM 就看 localStorage bgmMute）。
   - 正在念單字時，角色不搶話；只有勝利／失敗會排在單字後面。
   - 角色正在講話時，只有更重要的事件能插話，所以連擊不會疊在一起。
   - 技能音效同時只有一個：太快重複就略過，否則先淡出上一個。 */
(function () {
'use strict';
const BASE = (document.currentScript && document.currentScript.src) || location.href, at = p => new URL(p, BASE).href, URL_JSON = at('data/hero-voices.json');
const PRI = { enter: 3, tap: 1, study: 1, attack: 2, skill: 4, hurt: 2, correct: 3, wrong: 3, win: 5, lose: 5 };   // 數字大的可以插話
const ALIAS = { 登場: 'enter', 點擊: 'tap', 點擊互動: 'tap', 陪練: 'study', 攻擊: 'attack', 技能: 'skill', 技能發動: 'skill', 受傷: 'hurt', 答對: 'correct', 答對稱讚: 'correct', 答錯: 'wrong', 答錯鼓勵: 'wrong', 勝利: 'win', 失敗: 'lose' };
/* 短技能名（2～4 字），對戰放技能時播報 */
const SKILL = { h0: '勇氣湧現', h1: '鐵壁守護', h2: '疾風一箭', h3: '星光封印', h4: '替身忍術', h5: '櫻花吹雪', h6: '極冰封印', h7: '難度駭入', h8: '王權制裁', h9: '不朽之歌', h10: '時間倒流', h11: '烈焰灼燒', h12: '劍意覺醒' };
const REPEAT_MS = 400;                 // 這麼短時間內重複觸發技能音效就略過
/* 各角色音效的放大倍數：讓 13 個音效在手機喇叭上差不多大聲（改了 JSON 的 sfx 要重調） */
const LEVEL = { h0: 2.3, h1: 2.7, h2: 4.1, h3: 2.4, h4: 3.6, h5: 2.1, h6: 1.6, h7: 5.9, h8: 2.8, h9: 2.3, h10: 2, h11: 4.7, h12: 2.3 };
let wait = 0, data = null, ac = null, bus = null, now = null, cur = null, noise = null;
const last = {}, bag = {};             // 上一句、這一輪還沒講的句子
let files = {}; const dead = new Set(); // 哪些音檔可以播（assets/voices/voices.json）；播放失敗過的不再重試

const ready = fetch(URL_JSON).then(r => { if (!r.ok) throw new Error('hero-voices.json ' + r.status); return r.json(); }).then(j => (data = j));
ready.catch(e => console.warn('HX_VOICE：', e.message));
fetch(at('assets/voices/voices.json')).then(r => (r.ok ? r.json() : {})).then(j => { files = j || {}; }).catch(() => {});

const muted = () => { try { return window.BGM && BGM.muted ? !!BGM.muted() : localStorage.getItem('bgmMute') === '1'; } catch (e) { return false; } };
const hero = h => (data && Object.prototype.hasOwnProperty.call(data.heroes, h) ? data.heroes[h] : null);
const evt = e => ALIAS[e] || e;

function line(h, e) {
  const H = hero(h), L = H && H.lines[evt(e)]; if (!L || !L.length) return '';
  /* 像洗牌：全部講過一輪才重來，新一輪的第一句也不會和上一句相同 */
  const k = h + evt(e); if (!bag[k] || !bag[k].length) bag[k] = [...L];
  const pool = bag[k].length > 1 ? bag[k].filter(t => t !== last[k]) : bag[k], t = pool[Math.floor(Math.random() * pool.length)];
  bag[k].splice(bag[k].indexOf(t), 1); return (last[k] = t);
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

/* 沒有音檔時的輕響：兩個短音，音高跟著角色 */
function chime(h) {
  if (muted() || document.hidden || wordOn()) return false; const c = ctx(); if (!c) return false;
  const go = () => { if (c.state !== 'running' || muted()) return; const p = 620 * hero(h).voice.pitch; build(c, bus, [{ type: 'triangle', f0: p, f1: p, t: 0, d: .09, g: .16 }, { type: 'triangle', f0: p * 1.5, f1: p * 1.5, t: .07, d: .14, g: .14 }], c.currentTime + .005); };
  if (c.state === 'running') go(); else Promise.resolve(c.resume()).then(go).catch(() => {}); return true;
}

/* ---------- 台詞（預錄 MP3） ---------- */
const lang = () => { let l = ''; try { l = window.HX_WAPI && HX_WAPI.lang; } catch (e) {} return l === 'ja' ? 'ja' : 'en'; };
/* voices.json 的值：true＝整個資料夾都試、["h9","h0_win"]＝只有這些角色／情境有音檔、false 或沒寫＝還沒有 */
function src(h, e, i) {
  const f = files[lang()], k = `${h}_${e}_${i}`; if (!f || i < 1 || dead.has(lang() + k)) return '';
  return f === true || Array.isArray(f) && f.some(x => k === x || k.startsWith(x + '_')) ? k : '';
}
/* 正在念單字嗎？單字一開口，角色就要讓它（也同步停掉角色的聲音） */
const wordOn = () => { let b = false; try { b = !!window.HX_VOICE.busy(); } catch (e) {} if (b) hush(); return b; };
function hush() { if (!cur) return; const a = cur.a; clearInterval(cur.w); cur = null; try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) {} }
/* 等單字念完再講；超過 ms 還輪不到就放棄 */
function later(k, p, first, ms) {
  clearTimeout(wait); const end = performance.now() + ms;
  const go = () => { if (muted() || document.hidden) return; if (wordOn()) { if (performance.now() < end) wait = setTimeout(go, 120); return; } say(k, p); };
  wait = setTimeout(go, first);
}
function say(k, p, cut) {
  if (!k) return '還沒有這句的音檔';
  if (cur && (cut ? cur.p > p : cur.p >= p)) return '角色正在講話';
  if (wordOn()) { if (p < 5) return '正在念單字'; later(k, p, 120, 6000); return ''; }
  hush(); const a = new Audio(), L = lang(), me = cur = { p, a }, end = () => { clearInterval(me.w); if (cur === me) cur = null; };
  a.onended = end; a.onerror = () => { if (cur === me) dead.add(L + k); end(); };   // 檔案不在：安靜略過，這一次造訪不再試
  me.w = setInterval(() => { if (cur !== me) clearInterval(me.w); else if (muted() || document.hidden) hush(); else wordOn(); }, 100);
  a.src = at(`assets/voices/${L}/${k}.mp3`);
  const q = a.play(); if (q && q.catch) q.catch(end); return '';
}

function speak(h, e, opt) {
  e = evt(e); const r = { text: '', spoken: false, sfx: false, why: '' };
  if (!data) { r.why = '台詞還沒載入'; return r; }
  if (!hero(h) || !PRI[e]) { r.why = '沒有這個角色或事件'; return r; }
  r.text = line(h, e);
  if (muted()) { r.why = '已靜音'; return r; }
  if (document.hidden) { r.why = '頁面在背景'; return r; }
  if (e === 'skill' && !(opt && opt.sfx === false)) r.sfx = sfx(h);
  if (PRI[e] === 5) clearTimeout(wait);
  r.why = say(src(h, e, hero(h).lines[e].indexOf(r.text) + 1), PRI[e], opt && opt.cut); r.spoken = !r.why;
  if (!r.spoken && !cur && /^(enter|tap|study)$/.test(e)) chime(h);
  return r;
}
function skill(h, name) {
  if (!hero(h) || muted() || document.hidden) return false;
  const ok = sfx(h), k = src(h, 'name', name && name !== SKILL[h] ? 2 : 1); if (ok && k) later(k, PRI.skill, 250, 1800);   // name_2＝亞歷山大復活的「王者歸來」
  return ok;                           // 太快重複時，音效和技能名一起略過
}
function stop() { clearTimeout(wait); if (ac) fade(20); hush(); }

/* 手機要先點過畫面才准出聲；按下靜音時馬上停 */
const unlock = () => { if (ac && ac.state !== 'running') ac.resume().catch(() => {}); };
document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
document.addEventListener('click', () => setTimeout(() => { if (muted()) stop(); }, 0), true);
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

window.HX_VOICE = {
  ready, speak, skill, sfx, busy: () => false, skillName: h => SKILL[h] || '', line, stop, muted, events: Object.keys(PRI),
  heroes: () => (data ? Object.keys(data.heroes) : []), info: h => hero(h),
  hasFile: (h, e, i) => !!src(h, evt(e), i || 1),   // 這一句有沒有開放音檔
  _render: { build, output, LEVEL }         // 只給自動檢查用
};
})();
