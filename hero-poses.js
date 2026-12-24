/* 詞窮必敗・角色 5 種動作。要先載入 hero-art.js，再載入這個檔。
   用法：window.HX_POSE(HEROES, hk, state, styleOverride)
   - HEROES：遊戲的角色表（傳 null 就用下面的預覽備援表 HX_POSE.heroes）
   - hk：'h0'～'h12'（作者後台新增的角色也能用，會套預設的長劍動作）
   - state：'idle' 待機、'attack' 攻擊、'hurt' 防禦舉盾、'win' 勝利、'lose' 失敗

   做法：不重畫角色。把 HX_ART 畫好的 SVG 依「一行一個零件」拆開（披風／腳／身體／頭／配件／武器），
   再用同一套動作組合起來。所以改 hero-art.js 或 heroes.json 的配色，5 個動作會自動跟著變。
   做新造型用 HX_POSE.build(H, hk, state, {ov, meta, mod})，範例在 theme-cny.js。 */
(function () {
'use strict';
const BASE = window.HX_ART;
const STATES = [['idle', '待機'], ['attack', '攻擊'], ['hurt', '防禦舉盾'], ['win', '勝利'], ['lose', '失敗']];
let uid = 0;

/* ---------- 每隻角色的設定：a＝武器本身的傾斜角度、atk＝攻擊姿勢、fx＝攻擊特效、em＝盾牌徽章、lady＝攻擊時用細眉柔和的表情（值是嘴型 LADY，造型會自動沿用） ---------- */
const META = {
  h0: { a: -18, atk: 'swing', fx: 'slash', em: 'star' },
  h1: { a: -18, atk: 'swing', fx: 'slash', em: 'cross' },
  h2: { a: 0, atk: 'bow', fx: 'arrow', em: 'leaf', lady: 'cool' },
  h3: { a: -14, atk: 'cast', fx: 'stars', em: 'spark', lady: 'fang' },
  h4: { a: 0, atk: 'throw', fx: 'shuriken', em: 'paw', small: 1 },
  h5: { a: 8, atk: 'cast', fx: 'petals', em: 'sakura', lady: 'cheer' },
  h6: { a: 0, atk: 'cast', fx: 'snow', em: 'snow', lady: 'proud' },
  h7: { a: 0, atk: 'swing', fx: 'bolt', em: 'bolt' },
  h8: { a: 0, atk: 'cast', fx: 'royal', em: 'crown' },
  h9: { a: 0, atk: 'thrust', fx: 'water', em: 'shell', bare: 1, lady: 'sing' },
  h10: { a: -10, atk: 'cast', fx: 'clock', em: 'clock' },
  h11: { a: 0, atk: 'cast', fx: 'fire', em: 'flame', my: 70, brow: '#fff', browW: 4 },
  h12: { a: 16, atk: 'thrust', fx: 'pierce', em: 'rose' }
};
/* 動作表：body＝整個身體、head＝頭（繞脖子轉）、lh＝後手、rh＝前手（武器手）、n＝武器角度、s＝武器縮放。
   武器、手、盾牌都在 120×140 的框內，不會被切掉。 */
const POSE = {
  attack: { body: 'translate(-10 0) rotate(5 60 130)', head: 'rotate(2 60 76)', lh: [24, 88], legs: 'step' },
  hurt: { body: 'translate(-3 1) rotate(-3 60 130)', head: 'rotate(-3 60 76)', lh: [19, 98], rh: [73, 98], n: -3, s: .74, legs: 'stand', shield: [92, 94] },
  win: { body: 'translate(-3 2) translate(60 132) scale(.95) translate(-60 -132)', head: 'rotate(-3 60 76)', lh: [20, 66], rh: [96, 68], n: 11, s: .68, legs: 'stand' },
  lose: { body: 'translate(0 9)', head: 'translate(0 3) rotate(5 60 76)', lh: [36, 104], rh: [84, 104], legs: 'sit' }
};
const ATK = { swing: { rh: [58, 101], n: 60, s: .8 }, thrust: { rh: [50, 99], n: 79, s: .8 }, cast: { rh: [82, 92], n: 24, s: .76 }, bow: { rh: [98, 86] }, throw: { rh: [96, 84] } };

/* ---------- 共用零件 ---------- */
const T = (x, y, s, r) => `transform="translate(${x} ${y})${r ? ` rotate(${r})` : ''}${s && s !== 1 ? ` scale(${s})` : ''}"`;
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i * 360 / n, i)).join('');
const flower = (x, y, s = 1, c = '#fbb6ce', d = '#d53f8c') => `<g ${T(x, y, s)}>${ring(5, a => `<ellipse rx="2.6" ry="4" cy="-4" fill="${c}" transform="rotate(${a})"/>`)}<circle r="1.6" fill="${d}"/></g>`;
const spark = (x, y, s = 1, c = '#fde68a', k = '#f59e0b') => `<path ${T(x, y, s)} d="M0-9l2.4 6.6 6.6 2.4-6.6 2.4-2.4 6.6-2.4-6.6-6.6-2.4 6.6-2.4z" fill="${c}" stroke="${k}" stroke-width=".8"/>`;
const flake = (x, y, s = 1, c = '#fff') => `<g ${T(x, y, s)} stroke="${c}" stroke-width="2" stroke-linecap="round">${ring(3, a => `<path transform="rotate(${a / 2})" d="M0-9V9M-3-7l3 3 3-3M-3 7l3-3 3 3" fill="none"/>`)}</g>`;
const flame = (x, y, s = 1) => `<g ${T(x, y, s)}><path d="M0-12q11 8 7 16q-2 6-7 6t-7-6q-2-6 4-10q0 5 3 5q-3-6 0-11z" fill="#ff7b00"/><path d="M0-3q5 4 2.5 9q-1 2-2.5 2t-2.5-2q-1-4 2.5-9z" fill="#ffd166"/></g>`;
const shuriken = (x, y, s = 1, r = 0) => `<g ${T(x, y, s, r)}><path d="M0-13l3.5 9.5 9.5 3.5-9.5 3.5-3.5 9.5-3.5-9.5-9.5-3.5 9.5-3.5z" fill="#cbd5e0" stroke="#4a5568" stroke-width="1.6"/><circle r="2.6" fill="#4a5568"/></g>`;
const speed = (c = '#fde68a') => `<g stroke="${c}" stroke-width="3" stroke-linecap="round" opacity=".9"><path d="M3 58h12M1 72h14M5 86h10"/></g>`;
const hand = (x, y, id) => `<circle cx="${x}" cy="${y}" r="7" fill="url(#sk${id})" stroke="rgba(0,0,0,.2)"/>`;
const arm = (a, b, c) => `<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="rgba(0,0,0,.22)" stroke-width="11.5" stroke-linecap="round"/><path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`;

/* 盾牌：外形沿用 hero-art.js 的盾牌，盾面用角色主色漸層、邊框用角色亮色，中間是角色專屬徽章 */
const EMB = {
  star: '<path d="M0-11l3.4 7 7.6 1-5.6 5.2 1.5 7.6L0 6.2l-6.9 3.6 1.5-7.6L-11-3l7.6-1z"/>',
  cross: '<path d="M-3-11h6v8h8v6h-8v8h-6v-8h-8v-6h8z"/>',
  leaf: '<path d="M0-12q12 9 6 18q-3 4-6 4t-6-4q-6-9 6-18z"/><path d="M0-5V14M0 1l4-4M0 5l-4-4" fill="none"/>',
  spark: '<path d="M0-13l3.4 9.6L13 0l-9.6 3.4L0 13l-3.4-9.6L-13 0l9.6-3.4z"/>',
  paw: '<ellipse cy="4" rx="6.5" ry="5.5"/><circle cx="-8" cy="-2" r="2.8"/><circle cx="-3" cy="-7" r="3"/><circle cx="3" cy="-7" r="3"/><circle cx="8" cy="-2" r="2.8"/>',
  sakura: ring(5, a => `<path transform="rotate(${a})" d="M0-1q-6-5-3-11l3 2 3-2q3 6-3 11z"/>`) + '<circle r="2" fill="#fde047"/>',
  snow: ring(3, a => `<path transform="rotate(${a / 2})" d="M0-12V12M-4-9l4 4 4-4M-4 9l4-4 4 4" fill="none" stroke-width="2.4"/>`),
  bolt: '<path d="M3-13L-8 2h6l-3 11L8-3H1z"/>',
  crown: '<path d="M-11 7l-2-14 7 5L0-11 6-2l7-5-2 14z"/><circle cy="2" r="2" fill="#e53e3e"/>',
  shell: '<path d="M0 10q-14-6-11-15q3-7 11-7t11 7q3 9-11 15z"/><path d="M0 9V-11M-1 8L-8-8M1 8L8-8" fill="none"/>',
  clock: '<circle r="11"/><circle r="8" fill="#fff8e1"/><path d="M0 0v-6M0 0l4 2" fill="none" stroke-width="2"/>',
  flame: '<path d="M0-13q12 9 8 18q-2 7-8 7t-8-7q-2-7 4-11q0 5 4 5q-4-7 0-12z"/>',
  rose: '<path d="M0 12q-9-2-11-9 6-1 11 9q5-10 11-9q-2 7-11 9z" fill="#22a35a"/><path d="M-9-4q0-9 9-9t9 9q0 9-9 10q-9-1-9-10z"/><path d="M-9-4q5 7 9 1q4 6 9-1M-4-6q4-5 8 0q-1 4-4 3q-3 1-4-3z" fill="none"/>',
  gold: '<path d="M-13-3q3 12 13 12t13-12q-5 4-8 1q-1-7-5-7t-5 7q-3 3-8-1z"/><path d="M-5-2q5 4 10 0" fill="none"/>'
};
function shield(x, y, P, id, em) {
  /* 徽章顏色跟盾面太接近（例如白盾白徽章）時，深色描邊會把它框出來 */
  const line = P.shLine || (em === 'snow' ? P.em : 'rgba(40,20,0,.65)');
  return `<g ${T(x, y)}><path d="M0-24q20 4 20 4V0q0 18-20 26q-20-8-20-26v-20q0 0 20-4z" fill="url(#ar${id})" stroke="#3a2400" stroke-width="4.5"/><path d="M0-24q20 4 20 4V0q0 18-20 26q-20-8-20-26v-20q0 0 20-4z" fill="url(#ar${id})" stroke="${P.em}" stroke-width="2.4"/><path d="M-15-16Q-8-18 0-19V19q-15-7-15-20z" fill="#fff" opacity=".16"/><g transform="scale(.92)" fill="${P.em}" stroke="${line}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${EMB[em] || EMB.star}</g></g>`;
}

/* 攻擊時的優雅表情：細眉往外微微上揚、上睫毛線帶眼尾、雙亮點；嘴型依個性不同（以嘴巴中心 60,0 為準，再往下移到 my） */
const LADY = {
  cool: '<path d="M54.5 3q5 3.4 11-1.6" stroke="#7a2b1f" stroke-width="2.1" fill="none" stroke-linecap="round"/>',
  fang: '<path d="M54 0q6 2 12 0q-.6 7-6 7t-6-7z" fill="#7a2b1f"/><path d="M62 .8l2.6-.4-1 3z" fill="#fff"/><ellipse cx="60" cy="5.3" rx="2.7" ry="1.3" fill="#ff8a80"/>',
  cheer: '<path d="M53.5-.4q6.5 2 13 0q-.8 8-6.5 8t-6.5-8z" fill="#7a2b1f"/><path d="M55.3 .5q4.7 1.1 9.4 0l-.4 1.7q-4.3 .9-8.6 0z" fill="#fff"/><ellipse cx="60" cy="5.8" rx="3.2" ry="1.5" fill="#ff8a80"/>',
  proud: '<path d="M55 2.3q5 3.2 10 0" stroke="#7a2b1f" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M58.4 6h3.2" stroke="#d98a7a" stroke-width="1.2" stroke-linecap="round"/>',
  sing: '<path d="M55.5 0q4.5 1.6 9 0q.4 7.4-4.5 7.4t-4.5-7.4z" fill="#7a2b1f"/><ellipse cx="60" cy="5.3" rx="2.4" ry="1.3" fill="#ff8a80"/>'
};
function ladyAtk(my, kind) {
  const K = '#2a1a12', one = x => `<ellipse cx="${x}" cy="51.4" rx="4.4" ry="5.6" fill="${K}"/><circle cx="${x + 1.5}" cy="49" r="1.8" fill="#fff"/><circle cx="${x - 1.5}" cy="54" r=".9" fill="#fff" opacity=".85"/>`;
  return { eyes: one(49) + one(71) + `<path d="M54 46.6q-6-2.6-10 1.4l-2.4-1.6M66 46.6q6-2.6 10 1.4l2.4-1.6" stroke="${K}" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    brow: '<path d="M54.5 42.2q-5.5-3.9-12-2.7M65.5 42.2q5.5-3.9 12-2.7" stroke="#4a2f22" stroke-width="1.5" fill="none" stroke-linecap="round"/>',
    mouth: `<g transform="translate(0 ${my})">${LADY[kind] || LADY.cheer}</g>`, top: '' };
}
/* 表情（跟聖誕造型同一套畫法） */
function face(st, o) {
  const my = o.my || 62, br = o.brow || '#2a1a12', bw = o.browW || 2.4, K = '#2a1a12', M = '#7a2b1f';
  const eye = (x, ry, y) => `<ellipse cx="${x}" cy="${y}" rx="4.5" ry="${ry}" fill="${K}"/><circle cx="${x + 1.5}" cy="${y - 2.2}" r="1.7" fill="#fff"/>`;
  const L = (d, c, w) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (st === 'attack' && o.lady) return ladyAtk(my, o.lady);
  if (st === 'attack') return { eyes: eye(49, 5, 51) + eye(71, 5, 51), brow: L('M42 40l12 5M78 40l-12 5', br, bw + .6), mouth: `<path d="M53 ${my}h14q-1 8-7 8t-7-8z" fill="${M}"/><path d="M55 ${my + .5}h10v2h-10z" fill="#fff"/>`, top: '' };
  if (st === 'hurt') return { eyes: L('M44 46l8 4.5-8 4.5M76 46l-8 4.5 8 4.5', K, 2.8), brow: L('M43 41l10 2M77 41l-10 2', br, bw), mouth: L(`M52 ${my + 3}q2-3 4 0t4 0t4 0t4 0`, M, 2.2), top: '<path d="M32 56q-4 6 0 9q4-3 0-9z" fill="#7dd3fc" stroke="#0284c7" stroke-width=".8"/>' };
  if (st === 'win') return { eyes: L('M44 52q5-7 10 0M66 52q5-7 10 0', K, 2.8), brow: L('M43 41q5-3 10 0M67 41q5-3 10 0', br, bw), mouth: `<path d="M52 ${my - 1}h16q-1 11-8 11t-8-11z" fill="${M}"/><ellipse cx="60" cy="${my + 7}" rx="4" ry="2.2" fill="#ff8a80"/>`, top: '' };
  return { eyes: L('M44 51q5 3 10 0M66 51q5 3 10 0', K, 2.6), brow: L('M43 44l10-4M77 44l-10-4', br, bw), mouth: L(`M54 ${my + 4}q6-6 12 0`, M, 2.2), top: '<path d="M47 55q-3 6 0 8q3-2 0-8zM73 55q-3 6 0 8q3-2 0-8z" fill="#7dd3fc" stroke="#38bdf8" stroke-width=".6"/>' };
}
/* 機器人的 LED 表情 */
function botFace(st) {
  const C = '#4dd0e1', L = d => `<path d="${d}" stroke="${C}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (st === 'attack') return L('M44 39l10 4M76 39l-10 4') + `<circle cx="50" cy="47" r="4" fill="#ff5252"/><circle cx="70" cy="47" r="4" fill="#ff5252"/><rect x="51" y="58" width="18" height="6" rx="2" fill="#162033"/><path d="M55 58v6M60 58v6M65 58v6" stroke="${C}"/>`;
  if (st === 'hurt') return L('M46 40l7 4-7 4M74 40l-7 4 7 4M53 61l3.5-2.5L60 61l3.5-2.5L67 61');
  if (st === 'win') return L('M45 46q5-7 10 0M65 46q5-7 10 0') + '<path d="M51 57h18q-1 8-9 8t-9-8z" fill="#162033"/><rect x="55" y="62" width="10" height="2" rx="1" fill="#4dd0e1"/>';
  return L('M45 44h10M65 44h10M54 63q6-5 12 0') + '<path d="M48 48v5M72 48v5" stroke="#7dd3fc" stroke-width="2.6" stroke-linecap="round"/>';
}

/* 攻擊特效（角色各自不同） */
const FX = {
  slash: P => speed() + `<path d="M62 22Q116 34 116 92Q100 50 62 22z" fill="${P.em}" opacity=".85"/><path d="M74 25Q113 42 116 88" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  pierce: P => speed('#fecdd3') + `<path d="M82 60l34 14M84 108l32-12" stroke="${P.em}" stroke-width="2.4" stroke-linecap="round"/>${spark(111, 86, .9, '#fff', P.em)}<path d="M96 48q6-6 10 0q-4 6-10 0zM100 114q5-7 10-1q-4 6-10 1z" fill="#fb7185"/>`,
  arrow: () => speed('#d9f99d'),
  stars: P => speed('#e9d5ff') + `<circle cx="104" cy="38" r="15" fill="${P.em}" opacity=".3"/>` + spark(110, 66, .75, P.em, '#a37b00') + spark(100, 14, .6, '#fff', '#c4b5fd') + spark(113, 88, .5, '#fff', '#c4b5fd'),
  shuriken: () => `<path d="M88 50l12-6M84 62l12-4" stroke="#cbd5e0" stroke-width="2.6" stroke-linecap="round"/>` + speed('#cbd5e0'),
  petals: () => speed('#fbcfe8') + [[106, 22, 1, 0], [112, 70, .9, 40], [97, 12, .7, 80], [113, 92, .8, 10], [100, 112, .7, 60]].map(([x, y, s, r]) => `<path ${T(x, y, s, r)} d="M-7 0q7-8 14 0q-7 7-14 0z" fill="#fb9dbb"/>`).join('') + flower(112, 48, 1.1),
  snow: () => speed('#bae6fd') + `<circle cx="102" cy="36" r="16" fill="#bae6fd" opacity=".35"/>` + flake(110, 68, .75, '#7cc7f5') + flake(98, 12, .55, '#a5dcfb') + flake(112, 96, .5, '#a5dcfb'),
  bolt: () => speed('#67e8f9') + '<path d="M106 34l-10 14h7l-5 12 14-17h-7l5-9z" fill="#fde047" stroke="#ca8a04" stroke-width="1"/>',
  royal: () => speed() + `<g stroke="#fde047" stroke-width="2.6" stroke-linecap="round" opacity=".95">${[-60, -20, 20].map(a => `<path ${T(107, 40, 1, a)} d="M0-14v-6"/>`).join('')}</g><circle cx="107" cy="40" r="13" fill="#fef08a" opacity=".45"/>` + spark(110, 74, .8),
  water: () => speed('#a5f3fc') + '<g fill="#38bdf8" stroke="#0284c7" stroke-width=".8"><path d="M100 60q-5 8 0 11q5-3 0-11zM111 66q-4 7 0 9q4-2 0-9zM108 104q-4 7 0 9q4-2 0-9z"/></g><path d="M86 112q8-8 14 0t14 0" stroke="#38bdf8" stroke-width="3" fill="none" stroke-linecap="round"/>',
  clock: P => speed('#bfdbfe') + `<circle cx="102" cy="42" r="16" fill="none" stroke="${P.em}" stroke-width="1.6" stroke-dasharray="3 4"/><circle cx="102" cy="42" r="12" fill="#90cdf4" opacity=".35"/>` + spark(111, 72, .7, '#fff', P.em) + spark(94, 14, .5, '#fff', P.em),
  fire: () => speed('#fdba74') + flame(110, 66, .85) + flame(113, 92, .6) + '<circle cx="101" cy="38" r="17" fill="#ff7b00" opacity=".25"/>',
  gold: () => speed() + [[111, 62, 1], [104, 14, .8], [113, 86, .75]].map(([x, y, s]) => `<g ${T(x, y, s)}><circle r="6" fill="#fbbf24" stroke="#92400e" stroke-width="1.2"/><rect x="-2" y="-2" width="4" height="4" fill="#92400e"/></g>`).join('')
};
function fx(st, P, meta) {
  if (st === 'attack') return (FX[meta.fx] || FX.slash)(P);
  if (st === 'hurt') return `<path ${T(107, 57)} d="M0-10l3 7 7 0-6 5 2 8-6-5-6 5 2-8-6-5 7 0z" fill="#fde047" stroke="#ca8a04"/><path d="M102 40l5-8M112 74l4 1M93 44l0-8" stroke="#f87171" stroke-width="2.5" stroke-linecap="round"/>`;
  if (st === 'win') return spark(12, 28) + spark(110, 92, .8) + spark(8, 96, .6) + `<circle cx="26" cy="14" r="2.2" fill="#ef4444"/><circle cx="88" cy="12" r="2.2" fill="#22c55e"/><rect x="8" y="46" width="4" height="4" fill="#3b82f6" transform="rotate(20 10 48)"/><rect x="108" y="112" width="4" height="4" fill="#f472b6" transform="rotate(35 110 114)"/>`;
  if (st === 'lose') return '<g fill="#94a3b8" opacity=".75"><circle cx="93" cy="34" r="3"/><circle cx="101" cy="26" r="4"/><circle cx="110" cy="16" r="5.5"/></g>';
  return '';
}

/* 腳：站立用原本那一行，跨步和坐下另外畫（裙子、人魚尾巴、機器人各有自己的版本） */
function legs(kind, p, P) {
  if (kind === 'stand' || !kind) return p.legs;
  if (p.bot) return kind === 'step' ? `<g transform="translate(-4 0) rotate(8 47 114)"><rect x="40" y="114" width="14" height="14" rx="4" fill="#5b6b7a"/></g><rect x="69" y="114" width="14" height="14" rx="4" fill="#5b6b7a"/>` : `<rect x="28" y="110" width="20" height="13" rx="5" fill="#5b6b7a"/><rect x="72" y="110" width="20" height="13" rx="5" fill="#5b6b7a"/>`;
  if (P.tail) return `<g transform="${kind === 'step' ? 'rotate(9 60 104)' : 'translate(0 42) scale(1 .6)'}">${p.legs}</g>`;
  const boot = P.skirt ? '#2d1b12' : P.boot || '#3d2b1f', leg = P.skirt ? '#f7fafc' : boot;
  const skirt = P.skirt ? p.legs.slice(p.legs.indexOf('<path')) : '';
  if (kind === 'step') return `<g transform="translate(-4 0) rotate(12 46 112)"><rect x="40" y="110" width="14" height="20" rx="6" fill="${leg}"/><rect x="38" y="124" width="17" height="7" rx="3.5" fill="${boot}"/></g><rect x="68" y="111" width="14" height="19" rx="6" fill="${leg}"/><rect x="67" y="124" width="18" height="7" rx="3.5" fill="${boot}"/>${skirt}`;
  return `<ellipse cx="44" cy="117" rx="13" ry="6.5" fill="${leg}"/><ellipse cx="76" cy="117" rx="13" ry="6.5" fill="${leg}"/><ellipse cx="32" cy="116" rx="5.5" ry="7" fill="${boot}"/><ellipse cx="88" cy="116" rx="5.5" ry="7" fill="${boot}"/>${skirt ? `<g transform="translate(0 40) scale(1 .6)">${skirt}</g>` : ''}`;
}

/* ---------- 把 HX_ART 的輸出拆成零件（一般角色至少 20 行、機器人 6 行；格式對不上就回傳 null，改用原圖） ---------- */
function split(H, hk, P, ov) {
  const s = BASE(H, 'l', 'atk', P.bot, hk, ov || {}), L = s.replace(/<\/svg>\s*$/, '').split('\n');
  if (P.bot) {
    if (L.length !== 6) return null;
    const cut = L[2].indexOf('<g class="hx-eN">');
    return cut < 0 ? null : { bot: 1, defs: L[0], shadow: L[1].match(/<ellipse[^>]*>/)[0], back: '', ant: L[1].replace(/<ellipse[^>]*>/, ''), head: L[2].slice(0, cut), idle: L[2].slice(cut), torso: L[3], legs: L[4], acc: '', wpn: L[5], raw: s };
  }
  /* 節日配件（聖誕帽、圍巾）會接在「配件」那一行後面，可能多出幾行：前 17 行和最後 2 行位置固定，中間全部算配件 */
  if (L.length < 20 || !/class="hx-eN"/.test(L[9]) || !/class="hx-ms"/.test(L[16])) return null;
  return { defs: L[0], shadow: L[1], back: L[2], legs: L[3], torso: L[4] + L[5], head: L[6] + L[7] + L[8], idle: L.slice(9, 17).join(''), cheeks: L[12], acc: L.slice(17, -2).join(''), wpn: L[L.length - 2], raw: s };
}

/* ---------- 組合：所有角色、所有動作都走這裡 ---------- */
function build(H, hk, state, o) {
  o = o || {}; H = H || HEROES;
  if (!BASE) return '';
  const st = POSE[state] ? state : 'idle', own = H[hk] && H[hk][3] || {};
  const P = Object.assign({ c1: '#e8590c', c2: '#ffb84d', hair: '#3b2314', cape: '#c2410c', em: '#ffd84d' }, own.bot ? { bot: 1, c1: '#8a99a8', c2: '#dfe7ef', em: '#ffd84d' } : own, o.ov || {});
  const meta = Object.assign({}, META[hk] || META.h0, o.meta || {}), p = split(H, hk, P, o.ov);
  if (!p) return BASE(H, 'l', st === 'hurt' ? 'def' : 'atk', P.bot, hk, o.ov || {});
  if (o.mod) o.mod(p, P, st);
  const id = 'l' + hk, u = '_p' + (++uid), sleeve = P.bot ? '#8a99a8' : meta.bare ? '#f6c39a' : P.c1;
  const gear = P.bot ? `<linearGradient id="ar${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe7ef"/><stop offset="1" stop-color="#64748b"/></linearGradient><linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe7ef"/><stop offset="1" stop-color="#8a99a8"/></linearGradient></defs>` : '</defs>';
  const wpn = (x, y, n, s) => `<g transform="translate(${x} ${y}) rotate(${n - meta.a}) scale(${s}) translate(${meta.small ? (st === 'win' ? '-101 -106' : '-103 -102') : '-95 -93'})">${p.wpn}</g>`;
  const open = p.defs.replace('</defs>', gear);
  let out;
  if (st === 'idle') {
    /* 待機＝原圖加上後手；保留 hx-eN／hx-mo 這些表情零件，主畫面的眨眼、說話照樣能用 */
    out = p.shadow + (p.ant || '') + p.back + p.legs + arm([40, 82], [33, 95], sleeve) + p.torso + hand(32, 97, id) + p.head + p.idle + p.acc + p.wpn + hand(88, 94, id);
  } else {
    const S = POSE[st], A = st === 'attack' ? ATK[meta.atk] : S, F = P.bot ? null : face(st, meta);
    const acc = meta.brow ? p.acc.replace(/<path d="M42 42q7-5 13 0M65 42[^>]*>/, '') : p.acc;
    const headG = P.bot ? `<g transform="${S.head}">${st === 'lose' ? '<path d="M60 24q0-10 9-9" stroke="#555" stroke-width="3" fill="none"/><circle cx="71" cy="16" r="5" fill="#94a3b8"/>' : p.ant}${p.head}${botFace(st)}</g>`
      : `<g transform="${S.head}">${p.head}${F.eyes}${meta.brow ? '' : F.brow}${p.cheeks}${meta.my > 65 ? '' : F.mouth}${acc}${meta.brow ? F.brow : ''}${meta.my > 65 ? F.mouth : ''}${F.top}</g>`;
    const bodyG = `<g transform="${S.body}">${p.back}${legs(S.legs, p, P)}${p.torso}</g>`, headW = `<g transform="${S.body}">${headG}</g>`;
    const sh = p.shadow.replace(/rx="34"/, st === 'lose' ? 'rx="42"' : 'rx="36"');
    const la = arm(st === 'win' ? [36, 84] : st === 'lose' ? [40, 92] : [32, 82], S.lh, sleeve), lh = hand(S.lh[0], S.lh[1], id);
    if (st === 'attack' && meta.atk === 'bow') {
      out = sh + fx(st, P, meta) + bodyG + headW + arm([72, 86], A.rh, sleeve) + `<path d="M92 42q22 42 0 84" stroke="#7a4a1a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M92 42L52 86L92 126" stroke="#f5f5f5" stroke-width="1.5" fill="none"/><path d="M50 86h60" stroke="#7a4a1a" stroke-width="2.6"/><path d="M118 86l-10-5.5v11z" fill="#9e9e9e" stroke="#5b6470" stroke-width=".8"/><path d="M52 86l-5-4M52 86l-5 4M57 86l-5-4M57 86l-5 4" stroke="${P.em}" stroke-width="2"/>` + hand(101, 87, id) + arm([34, 86], [48, 89], sleeve) + hand(52, 88, id);
    } else if (st === 'attack' && meta.atk === 'throw') {
      out = sh + fx(st, P, meta) + la + lh + bodyG + headW + arm([72, 86], A.rh, sleeve) + hand(A.rh[0], A.rh[1], id) + shuriken(107, 42, .85, 25) + shuriken(111, 68, .55, 10);
    } else if (st === 'attack') {
      const front = meta.atk === 'cast';
      out = sh + fx(st, P, meta) + la + lh + bodyG + headW + arm(front ? [70, 86] : [74, 86], A.rh, sleeve) + wpn(A.rh[0], A.rh[1], A.n, A.s) + hand(A.rh[0], A.rh[1], id);
    } else if (st === 'hurt') {
      out = sh + wpn(S.lh[0], S.lh[1], S.n, S.s) + la + lh + bodyG + headW + shield(S.shield[0], S.shield[1], P, id, meta.em) + hand(S.rh[0], S.rh[1], id) + fx(st, P, meta);
    } else if (st === 'win') {
      out = sh + fx(st, P, meta) + la + arm([76, 84], S.rh, sleeve) + bodyG + headW + lh + wpn(S.rh[0], S.rh[1], S.n, S.s) + hand(S.rh[0], S.rh[1], id);
    } else {
      /* 失敗：坐在地上，武器掉在腳前面（壓扁一點，看起來是躺平的） */
      out = sh + bodyG + arm([40, 92], S.lh, sleeve) + arm([80, 92], S.rh, sleeve) + headW + hand(S.lh[0], S.lh[1], id) + hand(S.rh[0], S.rh[1], id) + (meta.small ? `<g transform="translate(104 131) scale(.8 .5)">${shuriken(0, 0)}</g>` : `<g transform="translate(35 131) scale(1 .5) rotate(${90 - meta.a}) scale(.82) translate(-95 -93)">${p.wpn}</g>`) + fx(st, P, meta);
    }
  }
  /* 漸層 id 每張圖都不同，避免前一張被隱藏時後面的顏色不見 */
  return (open + out + '</svg>').replace(/(id="|url\(#)((?:sk|ar|bl|bm)l[\w-]*)/g, `$1$2${u}`);
}

/* 預覽用的角色表（遊戲裡請傳入真正的 HEROES） */
const HEROES = {
  h0: ['梅拉', 0, '', { c1: '#e8590c', c2: '#ffb84d', hair: '#3b2314', cape: '#c2410c', em: '#ffd84d' }],
  h1: ['亞瑟', 0, '', { c1: '#2b5fd9', c2: '#8fb3ff', hair: '#1d2340', cape: '#1e3a8a', em: '#9be7ff', acc: 'helm' }],
  h2: ['安娜', 0, '', { c1: '#2f855a', c2: '#9ae6b4', hair: '#7b4a1e', cape: '#22543d', em: '#f6e05e', acc: 'hood' }],
  h3: ['依娜', 0, '', { c1: '#6b46c1', c2: '#d6bcfa', hair: '#f1e9ff', cape: '#44337a', em: '#fbd38d', acc: 'wizard' }],
  h4: ['喵丸', 0, '', { c1: '#2d3748', c2: '#718096', hair: '#1a202c', cape: '#c53030', em: '#fc8181', acc: 'cat' }],
  h5: ['愛子', 0, '', { c1: '#1e2a5a', c2: '#f7fafc', hair: '#2a1a12', cape: '#1e2a5a', em: '#e53e3e', acc: 'school', long: 1, skirt: 1, nocape: 1 }],
  h6: ['芙蕾', 0, '', { c1: '#3182ce', c2: '#bee3f8', hair: '#e2e8f0', cape: '#90cdf4', em: '#ffffff', acc: 'tiara', long: 1, sk: ['#fff0e6', '#f3d1bd'] }],
  h7: ['波波', 0, '', { bot: 1 }],
  h8: ['亞歷山大', 0, '', { c1: '#b7791f', c2: '#faf089', hair: '#744210', cape: '#9b2c2c', em: '#fefcbf', acc: 'crown' }],
  h9: ['瑪莉亞', 0, '', { c1: '#0f9b8e', c2: '#81e6d9', hair: '#d53f8c', cape: '#0b7285', em: '#ffd6e8', acc: 'shell', long: 1, tail: 1, nocape: 1 }],
  h10: ['克洛', 0, '', { c1: '#1e3a8a', c2: '#90cdf4', hair: '#eef1f7', cape: '#1a2a6c', em: '#f6c453', acc: 'clock', long: 1 }],
  h11: ['福德', 0, '', { c1: '#9b2c2c', c2: '#f6ad55', hair: '#f2f2f2', cape: '#742a2a', em: '#ffb703', acc: 'flame' }],
  h12: ['洛倫 洛倫', 0, '', { c1: '#be123c', c2: '#fde68a', hair: '#2b1a2f', cape: '#7f1d1d', em: '#fbbf24', acc: 'rose' }]
};

window.HX_POSE = function (H, hk, state, ov) { try { return build(H, hk, state, { ov }); } catch (e) { console.warn('HX_POSE', e); return BASE ? BASE(H || HEROES, 'l', 'atk', 0, hk) : ''; } };
Object.assign(window.HX_POSE, { states: STATES, heroes: HEROES, meta: META, build, kit: { face, fx, FX, legs, shield, EMB, hand, arm, flower, spark, flake, flame, T, ring } });
})();
