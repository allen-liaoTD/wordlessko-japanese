/* 詞窮必敗・角色表情。載入順序：hero-art.js → hero-poses.js → 這個檔。預覽頁：expr-preview.html
   用法：HX_EXPR(角色代號, 表情, { pose, H, ov }) → SVG 字串
     - 表情：normal 普通、happy 開心、angry 生氣、sad 難過、surprised 驚訝、shy 害羞、smug 得意、scared 害怕、tired 無奈、confused 困惑
       劇情另外用到：brave 堅定、serious 嚴肅、cry 大哭（只有這個會流淚）、hollow 失神、corrupted 紅眼黑化
     - pose：身體動作 idle／attack／hurt／win／lose（預設 idle）；H：遊戲的角色表（可省略）；ov：配色覆蓋
   做法：hero-poses.js 組好的角色，先把原本的眼睛、眉毛、腮紅、嘴巴「整層拿掉」，再畫一組新的。
   原圖裡疊著好幾組眼睛和嘴巴、要靠 CSS 藏起來（.hx-eH 等），這裡完全不留，所以頁面有沒有那段 CSS 都不會疊眼睛。
   黑化（corrupted）回傳兩張疊在一起的 SVG：身體＋發光的紅眼（.dkE，樣式在 dungeon.css），外層請用 class="fig dk dk-hard"。 */
(function () {
'use strict';
const P0 = window.HX_POSE; if (!P0) return;
const LIST = [['normal', '普通'], ['happy', '開心'], ['angry', '生氣'], ['sad', '難過'], ['surprised', '驚訝'], ['shy', '害羞'], ['smug', '得意'], ['scared', '害怕'], ['tired', '無奈'], ['confused', '困惑']];
const EXTRA = [['brave', '堅定'], ['serious', '嚴肅'], ['cry', '大哭'], ['hollow', '失神'], ['corrupted', '紅眼黑化']];
const LADY = { h2: 1, h3: 1, h5: 1, h6: 1, h9: 1 };                        // 眉毛要細、顏色要柔的角色
const K = '#2a1a12', M = '#7a2b1f', TONGUE = '#ff8a80';
const L = (d, w, c) => `<path d="${d}" stroke="${c || K}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const el = (x, y, rx, ry, c, a) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"${a ? ` opacity="${a}"` : ''}/>`;
const two = f => f(49, -1) + f(71, 1);                                       // 左眼中心 49、右眼中心 71
const iris = (x, y, rx, ry, dx = 1.5) => el(x, y, rx, ry, K) + el(x + dx, y - ry * .42, 1.8, 1.8, '#fff');
const open = (x, y, rx, ry, pr, dx = 0, dy = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" stroke="${K}" stroke-width="1.5"/>` + el(x + dx, y + dy, pr, pr * 1.15, K) + el(x + dx + pr * .35, y + dy - pr * .45, pr * .38, pr * .38, '#fff');
const half = (x, y, dx = 0) => `<path d="M${x - 5} ${y}h10q-.4 6-5 6t-5-6z" fill="#fff"/><path d="M${x - 2.8 + dx} ${y}h5.6q-.2 4.6-2.8 4.600t-2.8-4.600z" fill="${K}"/>` + L(`M${x - 5.6} ${y}h11.2`, 2.3);
const drop = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-5q-4.2 6 0 9q4.2-3 0-9z" fill="#7dd3fc" stroke="#0284c7" stroke-width=".8"/>`;
/* 眉毛：每側兩個端點 [外側高度, 內側高度, 弧度]，左右可以不同 */
const brow = (a, b = a) => [`M43 ${a[0]}Q48.5 ${(a[0] + a[1]) / 2 - (a[2] || 0)} 54 ${a[1]}`, `M77 ${b[0]}Q71.5 ${(b[0] + b[1]) / 2 - (b[2] || 0)} 66 ${b[1]}`].join('');

/* 每種表情：e 眼睛、b 眉毛、m 嘴巴（以嘴巴中心 60,0 為準）、t 汗滴等小東西、ck 腮紅、tilt 歪頭 */
const FACE = {
  normal: () => ({ e: two(x => iris(x, 50, 4.5, 6)), b: brow([41, 40.5, 1.5]), m: L('M54.5 0q5.5 4.6 11 0', 2.2, M) }),
  happy: () => ({ e: L('M44 52q5-7 10 0M66 52q5-7 10 0', 2.8), b: brow([40.5, 40, 2.5]), m: `<path d="M53-1h14q-.8 9.5-7 9.500t-7-9.500z" fill="${M}"/>` + el(60, 5.8, 3.6, 2, TONGUE) }),
  angry: () => ({ e: two(x => el(x, 51, 4.6, 5, K) + el(x + 1.4, 49.4, 1.5, 1.5, '#fff')) , b: brow([39, 44.5]), m: `<path d="M53.5 7.500q-.4-8.5 6.5-8.500t6.5 8.500q-6.5-2-13 0z" fill="${M}"/><path d="M56 1.300q4-1.7 8 0v1.900h-8z" fill="#fff"/>` }),
  sad: () => ({ e: two((x, s) => el(x, 51.5, 4.4, 4.8, K) + el(x - 1.3, 49.8, 1.7, 1.7, '#fff') + el(x + 1.5, 53.8, 1, 1, '#fff', .8) + L(`M${x + s * 5.6} 49.500q${-s * 5.6}-3.7 ${-s * 10.4}-3.2`, 1.7)), b: brow([44, 39.5]), m: L('M55 4q5-4.4 10 0', 2.2, M) }),
  surprised: () => ({ e: two(x => open(x, 50, 6, 7, 3.3)), b: brow([38.5, 38, 2.5]), m: el(60, 4, 3.2, 4, M) + el(60, 6, 1.8, 1.2, TONGUE) }),
  shy: () => ({ e: two(x => el(x, 51, 4.3, 5, K) + el(x + 2, 49.6, 1.6, 1.6, '#fff') + el(x + 1.7, 53.2, 1, 1, '#fff', .85)), b: brow([42.5, 40, 1]), m: L('M56 2q2-2 4 0t4 0', 2, M), ck: 1 }),
  smug: () => ({ e: two(x => `<path d="M${x - 4.6} 49h9.200q.2 7.5-4.6 7.500t-4.6-7.500z" fill="${K}"/>` + el(x + 1.5, 51.2, 1.5, 1.5, '#fff') + L(`M${x - 5.6} 49h11.2`, 2)), b: brow([42.5, 43.5], [36.5, 40.5, 2]), m: L('M54.5 2.500q6.5 3 11.5-2.5', 2.2, M) + L('M66.3-1.300l1.2 1.7', 1.5, M) }),
  scared: () => ({ e: two(x => open(x, 50.5, 5.8, 6.5, 1.7)), b: brow([43, 38.5]), m: L('M53.5 3l2.6-2.2 2.6 2.2 2.6-2.2 2.6 2.2 2.6-2.2', 2, M), t: drop(81, 45) + '<path d="M54 33.500v3.500M58 32.500v5M62 32.500v5M66 33.500v3.5" stroke="#5b7fb8" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>', pale: 1 }),
  tired: () => ({ e: two(x => half(x, 49.5)), b: brow([42.5, 41.5]), m: L('M55.5 3h9', 2.2, M), t: drop(81, 46, .95) }),
  confused: () => ({ e: open(49, 50, 5.8, 6.8, 3, 1.7, -1.2) + open(71, 51, 4.7, 4.7, 2.5, 1.3, -.8), b: brow([39, 36.5, 2], [43, 44]), m: L('M54.5 3q2.7-3.4 5.5-.6t5.5-1', 2.2, M), q: 1, tilt: 6 }),
  brave: () => ({ e: two(x => iris(x, 50.5, 4.6, 5.5)), b: brow([39.5, 43]), m: L('M55 2q5.5 3 10-.8', 2.2, M) }),
  serious: () => ({ e: two(x => el(x, 51, 4.4, 4.8, K) + el(x + 1.3, 49.5, 1.4, 1.4, '#fff') + L(`M${x - 5} 46.800h10`, 1.5)), b: brow([41.5, 43]), m: L('M55.5 3.200q4.5-1.8 9 0', 2.2, M) }),
  cry: () => ({ e: L('M44 51q5 3.5 10 0M66 51q5 3.5 10 0', 2.6), b: brow([44, 39.5]), m: `<path d="M54.5 7q0-7 5.5-7t5.5 7q-5.5-2-11 0z" fill="${M}"/>`, t: drop(47, 59) + drop(73, 59) }),
  hollow: () => ({ e: two(x => el(x, 50.5, 4.5, 5.6, '#241a38') + L(`M${x - 5} 46.500h10`, 1.6)), b: '', m: L('M56 3h8', 2, M) }),
  corrupted: () => ({ e: '', b: '', m: L('M55 4q5-3.6 10 0', 2.2, M) })
};
/* 機器人的 LED 表情（畫在螢幕 38～82 × 32～56 裡） */
const C = '#4dd0e1', R = '#ff5252', bm = '<rect x="50" y="58" width="20" height="4" rx="2" fill="#4a5866"/>', bl = (d, c, w = 3) => L(d, w, c || C), dots = (r = 5, c = C, y = 44) => two((x, s) => el(60 + s * 10, y, r, r, c));
const mo = (d, c) => `<rect x="50" y="57" width="20" height="8.5" rx="3" fill="#162033"/>${bl(d, c, 1.8)}`;
const BOT = {
  normal: () => ({ e: dots(), m: bm }), happy: () => ({ e: bl('M45 46q5-6 10 0M65 46q5-6 10 0'), m: mo('M54 59.500q6 5 12 0') }),
  angry: () => ({ e: dots(3.8, R, 48), b: bl('M44 38l11 4.500M76 38l-11 4.5', R), m: mo('M53.5 61.500l3-2 3 2 3-2 3 2', R) }), sad: () => ({ e: dots(3.8, C, 47), b: bl('M44 42l9-4M76 42l-9-4', '', 2.4), m: mo('M54 62.500q6-4 12 0') }),
  surprised: () => ({ e: two((x, s) => `<circle cx="${60 + s * 10}" cy="44" r="6" fill="none" stroke="${C}" stroke-width="2.4"/>` + el(60 + s * 10, 44, 1.8, 1.8, C)), m: `<rect x="50" y="57" width="20" height="8.5" rx="3" fill="#162033"/><circle cx="60" cy="61.2" r="2.6" fill="none" stroke="${C}" stroke-width="1.6"/>` }),
  shy: () => ({ e: bl('M46 41v5M66 41v5', '', 4), t: bl('M42 52l2-3M46 52l2-3M72 52l2-3M76 52l2-3', '#ff8ab5', 1.8), m: mo('M55 61.500q2.5-2 5 0t5 0') }), smug: () => ({ e: bl('M45 42h10M65 42h10') + bl('M48 46.500h6M68 46.500h6', '', 4), m: mo('M54 62q8 .5 12-3') }),
  scared: () => ({ e: dots(2), b: bl('M44 41l8-4M76 41l-8-4', '', 2.2), m: mo('M53.5 61.500l2.6-2 2.6 2 2.6-2 2.6 2 2.6-2'), t: drop(78, 41, .8) }), tired: () => ({ e: bl('M45 44h10M65 44h10'), m: mo('M55 61h10'), t: drop(78, 39, .8) }),
  confused: () => ({ e: el(50, 44, 5.5, 5.5, C) + el(70, 45, 3, 3, C), m: mo('M54 61.500q3-3 6 0t6-1'), q: 1 }), brave: () => ({ e: dots(4.2, C, 46), b: bl('M44 38l10 3M76 38l-10 3', '', 2.6), m: mo('M55 61.500q5 2 10-.500') }),
  serious: () => ({ e: `<rect x="45" y="42" width="10" height="5" rx="2" fill="${C}"/><rect x="65" y="42" width="10" height="5" rx="2" fill="${C}"/>`, m: bm }), cry: () => ({ e: bl('M45 41h10M65 41h10M48 45v6M72 45v6'), m: mo('M54 62.500q6-4 12 0') }), hollow: () => ({ e: dots(4, '#3b5563'), m: bm }), corrupted: () => ({ e: '', m: bm })
};
const Q = '<g transform="translate(91 21) rotate(10)"><path d="M-5-5q0-6 5.5-6t5.5 5.500q0 3.5-3.5 5q-2 1-2 3.5" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-5-5q0-6 5.5-6t5.5 5.500q0 3.5-3.5 5q-2 1-2 3.5" stroke="#2563eb" stroke-width="3.4" fill="none" stroke-linecap="round"/><circle cx=".5" cy="8.5" r="2.3" fill="#2563eb" stroke="#fff" stroke-width="1.2"/></g>';
const RED = (x, y) => x.map(v => el(v, y, 9, 8, '#ff1744', .35) + el(v, y, 5, 4.6, '#ff1744') + el(v, y, 1.9, 1.9, '#fff3c4')).join('') + `<path d="M${x[0] - 8} ${y - 10}l14 5M${x[1] + 8} ${y - 10}l-14 5" stroke="#1a0010" stroke-width="${3}" stroke-linecap="round"/>`;

const g = (c, s) => s ? `<g class="${c}">${s}</g>` : '';
function draw(hk, expr, o) {
  o = o || {}; const H = o.H || P0.heroes, bot = !!(H[hk] && H[hk][3] && H[hk][3].bot), meta = P0.meta[hk] || {}, x = FACE[expr] ? expr : 'normal', dark = x === 'corrupted' || x === 'hollow' || o.dark;
  const F = (bot ? BOT : FACE)[x](), my = meta.my || 62, lady = LADY[hk], old = !!meta.brow;                // old＝福德：白眉毛、嘴巴在鬍子上面
  const bw = lady ? 1.6 : old ? 3.6 : 2.4, bc = lady ? '#4a2f22' : old ? '#fff' : K;
  const brows = F.b ? g('hx-brow', bot ? F.b : L(F.b, bw, bc)) : '', eyes = g('hx-eyes', F.e), mouth = g('hx-mouth', bot ? F.m : `<g transform="translate(0 ${my})">${F.m}</g>`), top = g('hx-top', F.t);
  const cheeks = bot ? '' : g('hx-cheek', F.ck ? [42, 78].map(c => el(c, 57.5, 6.8, 4.2, '#ff5f6d', .62) + L(`M${c - 3.5} 59.500l1.6-3.600M${c - .5} 59.500l1.6-3.600M${c + 2.5} 59.500l1.6-3.6`, 1.1, '#d6304a')).join('') : F.pale ? '' : el(42, 59, 5, 3, TONGUE, .55) + el(78, 59, 5, 3, TONGUE, .55));
  /* 福德的眉毛、嘴巴、腮紅要蓋在鬍子上面，其他人畫在配件下面（帽子才不會被蓋到） */
  const under = old ? eyes + (F.ck ? '' : cheeks) : eyes + brows + cheeks + mouth + (bot ? top : ''), over = old ? brows + (F.ck ? cheeks : '') + mouth + top : bot ? '' : top;
  const tilt = F.tilt ? `<g transform="rotate(${F.tilt} 60 76)">` : '', end = tilt ? '</g>' : '';
  let s = P0.build(H, hk, o.pose || 'idle', { ov: dark ? Object.assign({ sk: ['#b9a5ee', '#7b66bd'] }, o.ov) : o.ov, mod: p => {
    p.head = '<!--h-->' + tilt + p.head + '<!--H-->'; p.idle = ''; p.cheeks = '';
    if ((o.pose || 'idle') === 'idle' && meta.a < 0) p.wpn = `<g transform="rotate(${8 - meta.a} 95 93)">${p.wpn}</g>`;   // 往內斜的劍和法杖會擋住右眼，站著時轉到外側
    if (!p.bot) p.acc = '<!--A-->' + p.acc.replace(/<path d="M42 42q7-5 13 0M65 42[^>]*>/, '') + '<!--B-->';
  } });
  if (!s.includes('<!--H-->')) return s;                                                                  // 作者自訂、拆不開的角色：用原圖
  const idle = (o.pose || 'idle') === 'idle', pose = s.match(/<g transform="([^"]*)"><g transform="([^"]*)">(?:\s*<(?:path|circle|line)[^>]*>)*\s*<!--h-->/), face = x => `<g class="hx-face" data-expr="${expr}">${x}</g>`;
  /* 其他動作自帶的表情在 H～A 之間、B 之後（到頭部群組結束），一起清掉 */
  if (bot) s = idle ? s.replace('<!--H-->', () => face(under) + end) : s.replace(/<!--H-->.*?<\/g>/s, () => face(under) + end + '</g>');
  else { s = s.replace(/<!--H-->.*?<!--A-->/s, () => face(under)); s = idle ? s.replace('<!--B-->', () => over + end) : s.replace(/<!--B-->.*?<\/g>/s, () => over + end + '</g>'); }
  s = s.replace('<!--h-->', ''); if (F.q) s = s.replace(/<\/svg>\s*$/, () => g('hx-top', Q) + '</svg>');
  if (x !== 'corrupted') return s;
  const e = RED(bot ? [50, 70] : [49, 71], bot ? 44 : 50);
  return s + `<svg class="dkE" viewBox="0 0 120 140" aria-hidden="true">${pose ? `<g transform="${pose[1]}"><g transform="${pose[2]}">${g('hx-eyes', e)}</g></g>` : g('hx-eyes', e)}</svg>`;
}
window.HX_EXPR = (hk, expr, o) => { try { return draw(hk, expr, o); } catch (e) { console.warn('HX_EXPR', e); return P0((o || {}).H, hk, (o || {}).pose || 'idle'); } };
Object.assign(window.HX_EXPR, { list: LIST, extra: EXTRA });
})();
