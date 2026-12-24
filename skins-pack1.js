/* 詞窮必敗・造型擴充包 1（購買、換裝在 index.html 的「造型」區）。載入順序：hero-art.js → hero-poses.js → 這個檔。
   用法：window.HX_SKIN(skinId, hk, state, HEROES)
   - skinId：共用主題 'dark'｜'star'｜'gold'｜'ocean'（任何角色都能套），或專屬造型 'h12_academy' 這類 id
   - hk：'h0'～'h12'；專屬造型只給自己的角色用，傳錯角色會回傳 ''
   - state：idle／attack／hurt／win／lose；HEROES 可省略（省略時用 hero-poses.js 的預覽角色表）
   清單：HX_SKIN.themes、HX_SKIN.skins、HX_SKIN.listFor(hk)

   做法：動作、表情、盾牌外形全部沿用 hero-poses.js，這裡只換零件（畫布 120×140、頭心 60,46 半徑 27、武器握點 95,93）。
   p.shadow 地面（最底層）、p.back 背後、p.legs 腳、p.torso 身體、p.head 頭髮和臉、p.acc 頭飾、p.wpn 武器 */
(function () {
'use strict';
if (!window.HX_POSE) return;
const K = HX_POSE.kit, { T, ring, spark, flake, flower } = K;

/* ---------- 小工具 ---------- */
const rgb = h => { h = h.slice(1); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
/* 把一段 SVG 的所有顏色依明暗換成主題的「深、中、淺」，造型不變只換材質（武器用） */
const duo = (s, ramp) => { const R = ramp.map(rgb);
  return s.replace(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi, h => { const c = rgb(h), l = (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255 * 2, i = l < 1 ? 0 : 1, t = Math.min(1, l - i);
    return '#' + R[i].map((v, k) => Math.round(v + (R[i + 1][k] - v) * t).toString(16).padStart(2, '0')).join(''); }); };
const swap = (s, m) => { for (const k in m) s = s.split(k).join(m[k]); return s; };
const lines = c => `<g stroke="${c}" stroke-width="3" stroke-linecap="round" opacity=".9"><path d="M4 58h11M3 72h12M6 86h9"/></g>`;
const dot = (x, y, r, c, o) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${o ? ` opacity="${o}"` : ''}/>`;
const star = (x, y, s, c) => `<path ${T(x, y, s)} d="M0-6l1.7 3.8 4.3.5-3.2 2.8.9 4.2L0 3.2l-3.7 2.1.9-4.2L-6-1.7l4.3-.5z" fill="${c}"/>`;
const pearl = (x, y, r = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fffaf5" stroke="#d8b4c8" stroke-width=".8"/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .3}" fill="#fff"/>`;
const bubble = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e0fbff" fill-opacity=".45" stroke="#38bdf8" stroke-width="1"/><circle cx="${x - r * .35}" cy="${y - r * .35}" r="${r * .22}" fill="#fff"/>`;
const fish = (x, y, s) => `<g ${T(x, y, 1)}><g transform="scale(${s} ${Math.abs(s)})"><path d="M-6 0l-7-5v10z" fill="#f97316"/><ellipse rx="8" ry="5.5" fill="#fb923c" stroke="#9a3412" stroke-width=".8"/><path d="M-1-5.3q3 5 0 10.6h3q3-5.3 0-10.6z" fill="#fff"/><circle cx="5" cy="-1" r="1.1" fill="#1c1917"/></g></g>`;
const boots = (c, trim, sole) => [40, 65].map(x => `<rect x="${x}" y="111" width="15" height="18" rx="6" fill="${c}"/><rect x="${x - 2}" y="124" width="18" height="7" rx="3.5" fill="${sole || c}"/><rect x="${x}" y="112" width="15" height="4" rx="2" fill="${trim}"/>`).join('');
/* 長袍外形：蓋到腳踝，w 是下襬往外張開的寬度 */
const robe = (fill, w = 7, extra = '') => `<path d="M38 74q22-12 44 0l${w} 43q-${22 + w} 13-${44 + w * 2} 0z" fill="${fill}" stroke="rgba(0,0,0,.28)" stroke-width="1.5"/>${extra}`;
const vest = (fill, extra = '') => `<path d="M38 74q22-12 44 0l4 30q-26 14-52 0z" fill="${fill}" stroke="rgba(0,0,0,.28)" stroke-width="1.5"/>${extra}`;
/* 交領（和服、漢服）：左右衣襟交叉 */
const cross = (c, e, y = 104) => `<path d="M47 71L68 96L66 ${y}M73 71L52 94" stroke="${e}" stroke-width="7" fill="none"/><path d="M47 71L68 96L66 ${y}M73 71L52 94" stroke="${c}" stroke-width="4.4" fill="none"/>`;
const beard = (c, e) => `<path d="M37 57q4 36 23 46q19-10 23-46q-9 7-23 7t-23-7z" fill="${c}" stroke="${e}" stroke-width="1.5"/><path d="M45 60q8-6 15 0q7-6 15 0q-7 5-15 1q-8 4-15-1z" fill="#fff" stroke="${e}" stroke-width="1"/><path d="M50 76q3 10 8 17M70 76q-3 10-8 17" stroke="${e}" stroke-width="1.2" fill="none"/>`;
/* 這條眉毛的寫法要和 hero-art.js 一樣，hero-poses.js 換表情時才會把它拿掉 */
const BROW = '<path d="M42 42q7-5 13 0M65 42q6-5 13 0" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>';

/* ---------- 盾牌徽章（畫在 ±13 內）與攻擊特效 ---------- */
Object.assign(K.EMB, {
  sk_dark: '<path d="M0-6q3-6 13-5q-5 4-4 10q-4-2-6 1q-1 5-3 9q-2-4-3-9q-2-3-6-1q1-6-4-10q10-1 13 5z"/>',
  sk_star: '<path d="M5-11A12 12 0 1 0 11 5A10 10 0 0 1 5-11z"/><path d="M7-6l1.5 3.5 3.5 1.5-3.5 1.5L7 4 5.5.5 2-1l3.5-1.5z"/>',
  sk_gold: '<path d="M0 12Q-14 8-12-9M0 12Q14 8 12-9" fill="none" stroke-width="2"/><path d="M0-10l2.6 5.6 6 .7-4.4 4 1.2 6L0 3.3-5.4 6.3l1.2-6-4.4-4 6-.7z"/>',
  sk_ocean: '<path d="M-12-2q6-8 12 0t12 0v4q-6 8-12 0t-12 0z"/><path d="M-12 8q6-6 12 0t12 0" fill="none"/><circle cy="-10" r="2"/>',
  sk_book: '<path d="M0-6q-6-5-12-2v14q6-3 12 2q6-5 12-2v-14q-6-3-12 2z"/><path d="M0-6V8M-9-3q4-1 6 1M-9 1q4-1 6 1M9-3q-4-1-6 1M9 1q-4-1-6 1" fill="none"/>',
  sk_taiji: '<circle r="12" fill="#fff"/><path d="M0-12a12 12 0 0 1 0 24a6 6 0 0 1 0-12a6 6 0 0 0 0-12z"/><circle cy="-6" r="1.8"/><circle cy="6" r="1.8" fill="#fff"/>',
  sk_gourd: '<circle cy="5" r="8"/><circle cy="-6" r="5"/><path d="M0-11q0-3 3-3M-5-1h10" fill="none"/>',
  sk_planet: '<circle r="7.5"/><ellipse rx="13" ry="4" transform="rotate(-20)" fill="none" stroke-width="2.2"/>',
  sk_plum: ring(5, a => `<circle cy="-7" r="4.6" transform="rotate(${a})"/>`) + '<circle r="3" fill="#fff"/>',
  sk_gem: '<path d="M0-13L9-4L0 13L-9-4z"/><path d="M-9-4H9M0-13L-3-4L0 13L3-4z" fill="none"/>',
  sk_pearl: '<path d="M-13 1q3 11 13 11T13 1q-6 3-13 3T-13 1z"/><circle cy="-3" r="6.5" fill="#fffaf5"/>',
  sk_jelly: '<path d="M-11 0q0-12 11-12T11 0q-4 3-7 0-4 3-8 0-4 3-7 0z"/><path d="M-7 3q-3 4 0 9M0 3q3 5 0 10M7 3q3 4 0 9" fill="none" stroke-width="2"/>',
  sk_dragon: '<path d="M-12 7q-2-10 6-9q7 2 3 7q8 1 8-6q0-7-8-8q6-5 12 0q5 6 2 13q-5 9-15 8q-6-1-8-5z"/><circle cx="8" cy="-10" r="2.6" fill="#dc2626"/>',
  sk_lion: ring(10, a => `<path d="M-3.5-7L0-13L3.5-7z" transform="rotate(${a})"/>`) + '<circle r="8"/><path d="M-3-1v-1M3-1v-1M-2 3h4L0 5zM0 5v2" fill="none"/>'
});
const petalFx = (c, L) => L.map(([x, y, s, r]) => `<path ${T(x, y, s, r)} d="M-7 0q7-8 14 0q-7 7-14 0z" fill="${c}"/>`).join('');
Object.assign(K.FX, {
  sk_dark: () => lines('#a78bfa') + '<path d="M70 20Q116 34 114 96Q98 52 70 20z" fill="#7c3aed" opacity=".75"/><path d="M80 25Q111 44 113 90" stroke="#e9d5ff" stroke-width="2" fill="none" stroke-linecap="round"/>' + spark(108, 108, .6, '#c4b5fd', '#5b21b6'),
  sk_star: () => lines('#bfdbfe') + '<path d="M72 16Q112 30 112 70" stroke="#fde68a" stroke-width="2.2" stroke-dasharray="1 6" stroke-linecap="round" fill="none"/>' + spark(108, 78, .8) + spark(94, 14, .7, '#fff', '#93c5fd') + spark(111, 104, .5, '#fff', '#93c5fd') + spark(112, 40, .5),
  sk_gold: () => lines('#fcd34d') + '<path d="M66 20Q115 34 115 92Q99 50 66 20z" fill="#fcd34d" opacity=".85"/><path d="M78 24Q112 42 115 88" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>' + spark(108, 106, .7) + spark(98, 14, .5),
  sk_ocean: () => lines('#67e8f9') + '<path d="M70 26Q114 28 114 84Q104 62 92 60Q100 44 70 26z" fill="#38bdf8" opacity=".75"/><path d="M80 30Q108 38 113 74" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>' + bubble(108, 100, 5) + bubble(97, 16, 4) + bubble(113, 114, 3),
  sk_ink: () => lines('#93c5fd') + `<path d="M88 66q12-6 20 2t8 4" stroke="#1e3a8a" stroke-width="3" fill="none" stroke-linecap="round"/>${dot(112, 100, 3, '#1e3a8a')}${dot(104, 112, 2, '#1e3a8a')}<g ${T(104, 44, 1, 14)}><rect x="-7" y="-9" width="14" height="18" rx="1.5" fill="#fffbeb" stroke="#a16207"/><path d="M-4-5h8M-4-1h8M-4 3h5" stroke="#64748b" stroke-width="1.3"/></g>`,
  sk_qi: () => lines('#fecaca') + '<path d="M84 44Q118 62 108 116Q104 78 84 44z" fill="#ef4444" opacity=".8"/><path d="M92 52Q114 72 109 106" stroke="#fff" stroke-width="1.8" fill="none"/><path d="M100 30q8-6 14-2q-6 6-14 2zM104 20q3-8 9-9q0 7-9 9z" fill="#4ade80" stroke="#15803d" stroke-width=".8"/>',
  sk_foxfire: () => lines('#99f6e4') + [[108, 70, 1], [110, 100, .7], [96, 18, .6]].map(([x, y, s]) => `<g ${T(x, y, s)}><path d="M0-12q10 9 7 16q-2 6-7 6t-7-6q-3-7 7-16z" fill="#2dd4bf"/><path d="M0-2q5 5 2.5 8h-5q-2.5-3 2.5-8z" fill="#ecfeff"/></g>`).join(''),
  sk_planet: () => lines('#c4b5fd') + `<circle cx="106" cy="76" r="7" fill="#fb923c"/><ellipse cx="106" cy="76" rx="11" ry="3.5" transform="rotate(-20 106 76)" fill="none" stroke="#fde68a" stroke-width="2"/><circle cx="110" cy="106" r="4" fill="#60a5fa"/>` + spark(92, 14, .6) + spark(112, 50, .5, '#fff', '#a78bfa'),
  sk_snowpetal: () => lines('#bae6fd') + petalFx('#f9a8d4', [[110, 60, .7, 20], [104, 112, .7, 60], [94, 14, .6, 80]]) + flake(109, 84, .7, '#5fb4ee') + flake(112, 34, .5, '#5fb4ee'),
  sk_ice: () => lines('#bae6fd') + [[106, 66, 70], [108, 90, 95], [100, 112, 120]].map(([x, y, r]) => `<path ${T(x, y, .8, r)} d="M0-13L5 0L0 13L-5 0z" fill="#bae6fd" stroke="#2563eb" stroke-width="1.2"/>`).join('') + flake(94, 13, .5, '#5fb4ee'),
  sk_pearl: () => lines('#fbcfe8') + '<path d="M86 114q8-8 14 0t14 0" stroke="#7dd3fc" stroke-width="3" fill="none" stroke-linecap="round"/>' + pearl(108, 66, 5) + pearl(112, 88, 3.5) + pearl(98, 52, 3) + bubble(110, 48, 3.5),
  sk_glow: () => lines('#a5f3fc') + `<circle cx="104" cy="66" r="12" fill="#f0abfc" opacity=".35"/><g ${T(106, 68, .7)} fill="#f0abfc" stroke="#86198f" stroke-width="1.2">${K.EMB.sk_jelly}</g>` + dot(112, 98, 3.5, '#67e8f9') + dot(98, 112, 2.5, '#f0abfc') + dot(92, 14, 2.5, '#67e8f9'),
  sk_dragon: () => lines('#fcd34d') + '<path d="M84 108q14 8 22-2t0-18q-8-4-10 3M108 60q8 6 5 14" stroke="#fbbf24" stroke-width="4" fill="none" stroke-linecap="round"/>' + `<circle cx="107" cy="54" r="5.5" fill="#dc2626" stroke="#fde68a" stroke-width="1.6"/>` + spark(94, 14, .6),
  sk_lion: () => lines('#bfdbfe') + '<path d="M62 22Q116 34 116 92Q100 50 62 22z" fill="#60a5fa" opacity=".85"/><path d="M74 25Q113 42 116 88" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>' + spark(106, 108, .7)
});

/* ---------- 共用主題造型：任何角色都能套。保留角色自己的帽子和武器外形，換材質並加上主題配件 ---------- */
const THEMES = {
  dark: { name: '暗黑系', icon: '🦇', ov: { c1: '#2a1b3d', c2: '#7c3aed', cape: '#170f24', em: '#c084fc', boot: '#4a3470' }, ramp: ['#160c24', '#6d28d9', '#e9d5ff'], led: '#e879f9', emb: 'sk_dark',
    ground: '<path d="M22 134q-5-9 2-16q0 6 4 8q0-9 6-13q-1 9 5 14zM98 134q6-8 0-15q-1 6-5 8q1-8-5-12q0 8-5 13z" fill="#7c3aed" opacity=".45"/>',
    back: '<path d="M40 76Q24 58 13 64Q20 74 15 86Q22 82 25 92Q31 86 40 98zM80 76Q96 58 107 64Q100 74 105 86Q98 82 95 92Q89 86 80 98z" fill="#24143a" stroke="#a78bfa" stroke-width="1.4" stroke-linejoin="round"/><path d="M39 80L16 66M39 86L25 90M81 80L104 66M81 86L95 90" stroke="#a78bfa" stroke-width="1"/>',
    halo: '<path d="M37 34Q18 30 19 9Q26 21 42 22zM83 34Q102 30 101 9Q94 21 78 22z" fill="#3b2459" stroke="#c084fc" stroke-width="1.4" stroke-linejoin="round"/><path d="M23 21l5-3M29 28l5-5M97 21l-5-3M91 28l-5-5" stroke="#c084fc" stroke-width="1.2"/>',
    chest: '<path d="M33 78l-3-9 7 4 3-7 5 8q-6 1-8 7zM87 78l3-9-7 4-3-7-5 8q6 1 8 7z" fill="#4c1d95" stroke="#c084fc" stroke-width="1.1" stroke-linejoin="round"/>', side: '' },
  star: { name: '星光系', icon: '🌟', ov: { c1: '#26348b', c2: '#8ea6ff', cape: '#141d57', em: '#fde68a', boot: '#3a4fb5' }, ramp: ['#1a2468', '#6f8cf5', '#fff7d6'], led: '#fde68a', emb: 'sk_star',
    ground: '<ellipse cx="60" cy="131" rx="46" ry="7" fill="none" stroke="#a5b4fc" stroke-width="1.6" stroke-dasharray="5 3"/>' + star(16, 126, .8, '#fde68a') + star(104, 126, .8, '#fde68a'),
    back: '', halo: `<path d="M21 46A39 39 0 0 1 99 46z" fill="#1b2668" stroke="#fde68a" stroke-width="2"/>${[[28, 32, .6], [37, 18, .7], [52, 11, .5], [70, 11, .5], [83, 18, .7], [92, 32, .6]].map(([x, y, s]) => star(x, y, s, '#fff3c4')).join('')}`,
    chest: `<path d="M37 74q23 14 46 0l2 6q-25 14-50 0z" fill="#fde68a" stroke="#b98a14" stroke-width=".9"/>${star(39, 80, .8, '#fff')}${star(81, 80, .8, '#fff')}${dot(42, 95, 1, '#fff')}${dot(76, 91, 1.2, '#fff')}${dot(50, 98, .9, '#fde68a')}`,
    side: '<path d="M88 27A8 8 0 1 0 95 37A7 7 0 0 1 88 27z" fill="#fde68a" stroke="#b98a14" stroke-width="1"/>' },
  gold: { name: '黃金榮耀', icon: '🏆', ov: { c1: '#d99a0b', c2: '#fff0a8', cape: '#a01c22', em: '#fff7d1', boot: '#7a4a08' }, ramp: ['#7a4a08', '#f0b323', '#fffbe0'], led: '#ffd84d', emb: 'sk_gold',
    ground: spark(15, 122, .6) + spark(106, 124, .6) + '<ellipse cx="60" cy="132" rx="44" ry="6" fill="#fcd34d" opacity=".45"/>',
    back: '', halo: `<g fill="#fcd34d" stroke="#b7791f" stroke-width=".8">${[-80, -60, -40, -20, 0, 20, 40, 60, 80].map((a, i) => `<path transform="translate(60 45) rotate(${a})" d="M-4.5-28L0-${i % 2 ? 37 : 41}L4.5-28z"/>`).join('')}</g>`,
    chest: `<path d="M44 73L76 103l-5 4L38 78z" fill="#b91c1c" stroke="#fde68a" stroke-width="1"/><g stroke="#92400e" stroke-width="1"><path d="M30 82q-1-11 12-11q3 6-2 11q-5 3-10 0zM90 82q1-11-12-11q-3 6 2 11q5 3 10 0z" fill="#fcd34d"/></g>`,
    side: [[1, 0], [-1, 120]].map(([f, x]) => `<g transform="translate(${x} 0) scale(${f} 1)" fill="#4d9a3a" stroke="#fde68a" stroke-width=".9">${[[32, 55, -10], [29, 46, 5], [31, 37, 25], [36, 29, 45]].map(([a, b, r]) => `<path transform="translate(${a} ${b}) rotate(${r})" d="M0 5q-6-5 0-12q6 7 0 12z"/>`).join('')}</g>`).join('') },
  ocean: { name: '海洋水族館', icon: '🐠', ov: { c1: '#0b7fab', c2: '#8bf0e6', cape: '#0a4f86', em: '#ffb4a2', boot: '#1390ad' }, ramp: ['#0a3f66', '#22b8cf', '#eafffb'], led: '#5eead4', emb: 'sk_ocean',
    ground: `<path d="M13 134q-5-8 0-15t0-15M20 134q5-7 0-13t1-12M107 134q5-8 0-14t0-13" stroke="#22a06b" stroke-width="3.4" fill="none" stroke-linecap="round"/>${fish(103, 113, -.75)}`,
    back: '<path d="M39 78Q22 72 15 82L24 88L17 97Q28 100 39 96zM81 78Q98 72 105 82L96 88L103 97Q92 100 81 96z" fill="#5eead4" fill-opacity=".8" stroke="#0e7490" stroke-width="1.3" stroke-linejoin="round"/>',
    halo: '<path d="M37 30Q30 22 24 21M31 24Q30 15 25 10M38 26Q38 14 34 7M83 30Q90 22 96 21M89 24Q90 15 95 10M82 26Q82 14 86 7" stroke="#e0567a" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M37 30Q30 22 24 21M31 24Q30 15 25 10M38 26Q38 14 34 7M83 30Q90 22 96 21M89 24Q90 15 95 10M82 26Q82 14 86 7" stroke="#ff8fa3" stroke-width="3" fill="none" stroke-linecap="round"/>',
    chest: `<path d="M38 88q5.5 6 11 0q5.5 6 11 0q5.5 6 11 0q5.5 6 11 0M36 96q6 6 12 0q6 6 12 0q6 6 12 0q6 6 12 0" stroke="#fff" stroke-width="1.3" opacity=".65" fill="none"/>${[40, 47, 54, 60, 66, 73, 80].map((x, i) => pearl(x, 76 + [0, 3, 5, 5.5, 5, 3, 0][i], 2.4)).join('')}`,
    side: `<g ${T(84, 32, 1.25, 12)}><path d="M0-7l2.1 4.6 5 .6-3.7 3.4 1 5L0 4.1-4.4 6.6l1-5-3.7-3.4 5-.6z" fill="#ff9f68" stroke="#c2410c" stroke-width="1" stroke-linejoin="round"/>${dot(0, 0, .8, '#fff')}${dot(0, -3.5, .6, '#fff')}</g>${bubble(33, 34, 3.2)}${bubble(28, 42, 2)}` }
};
function themeSkin(id, hk) {
  const t = THEMES[id], m = t.ramp;
  return { hk, ov: t.ov, meta: { fx: 'sk_' + id, em: t.emb },
    mod(p, P, st) {
      const metal = { '#3d2b1f': P.boot, '#2d1b12': P.boot, '#5b3a1a': m[0] };
      p.shadow += t.ground; p.back = t.back + p.back; p.legs = swap(p.legs, metal); p.torso = swap(p.torso, metal);
      p.wpn = duo(p.wpn, m).replace(/url\(#bl[\w-]*\)/g, m[2]).replace(/r="(?:19|14|15|17)"( fill="[^"]*" opacity)/g, 'r="12"$1');  // 武器光暈縮小，舉高時才不會超出畫布
      if (st === 'lose') p.wpn = p.wpn.replace(/<circle[^>]*opacity="[^>]*\/>/g, '');  // 掉在地上就不發光
      if (P.bot) {                       // 機器人：金屬外殼換色，LED 顏色在 render() 一起換
        const shell = s => duo(s, [m[0], P.c1, m[2]]);
        p.defs = p.defs.replace('#dfe7ef', P.c2).replace('#8a99a8', P.c1); p.ant = t.halo + p.ant; p.legs = shell(p.legs);
        p.torso = swap(p.torso, { '#4a5866': m[0], '#ffd84d': P.em, '#a37b00': m[0] }) + t.chest; p.head += t.side;
      } else { p.torso += t.chest; p.head = t.halo + p.head; p.acc = swap(p.acc, { '#c9d2dc': P.c2, '#56606b': m[0], '#f6e05e': P.em, '#975a16': m[0] }) + t.side; }
    },
    post: s => swap(s, { ...(hk === 'h7' ? { '#dfe7ef': t.ov.c2, '#8a99a8': t.ov.c1, '#64748b': t.ov.c1, '#5b6b7a': t.ov.boot } : {}), '#7a4a1a': m[1], '#4dd0e1': t.led, '#cbd5e0': m[2], '#4a5568': m[1] }) };
}

/* ---------- 專屬造型 ---------- */
const G = '#fbbf24', GD = '#92400e';
const SKINS = {
  /* 1 洛倫・魔法學院首席：學士帽、單片眼鏡、藏青西裝外套＋條紋領帶，武器是巨大鋼筆 */
  h12_academy: { hk: 'h12', name: '魔法學院首席', style: '學院風', ov: { c1: '#1f2f6b', c2: '#5b74c9', cape: '#7f1d1d', em: G, acc: '' }, meta: { a: 0, atk: 'thrust', fx: 'sk_ink', em: 'sk_book' },
    mod(p) {
      p.back = `<path d="M34 72q-13 40 0 57h52q13-17 0-57z" fill="#17204a"/><path d="M37 76q-9 36 1 52h7q-6-26-1-52zM83 76q9 36-1 52h-7q6-26 1-52z" fill="#b91c1c"/>`;
      p.legs = boots('#475569', '#334155', '#3b2416');
      p.torso = vest('#1f2f6b', `<path d="M49 70h22l-3 20-8 16-8-16z" fill="#fff"/><path d="M57 75h6l1.5 4-1.5 3 2 14-5 6-5-6 2-14-1.5-3z" fill="#b91c1c"/><path d="M56 88l8-4M55.5 94l9-4.5M57 99l7-4" stroke="${G}" stroke-width="1.8"/><path d="M49 70l-8 5 5 9-3 3 14 20 3-6zM71 70l8 5-5 9 3 3-14 20-3-6z" fill="#2b3f8c" stroke="${G}" stroke-width="1.2" stroke-linejoin="round"/>${dot(56, 106, 1.5, G)}${dot(64, 106, 1.5, G)}<path d="M36 102q24 11 48 0" stroke="${G}" stroke-width="1.6" fill="none"/><path d="M71 91h9v5q0 4-4.5 6q-4.5-2-4.5-6z" fill="${G}" stroke="${GD}" stroke-width=".9"/><path d="M73 94l2.5 2 2.5-2" stroke="${GD}" stroke-width="1" fill="none"/>`);
      p.acc = `<path d="M37 27q23-11 46 0v-7H37z" fill="#17204a"/><path d="M60 3L98 15L60 28L22 15z" fill="#1f2f6b" stroke="${G}" stroke-width="1.6" stroke-linejoin="round"/><path d="M60 15L89 20V32" stroke="${G}" stroke-width="1.8" fill="none"/><path d="M86.5 31h5l1.5 10h-8z" fill="${G}" stroke="${GD}" stroke-width=".8"/>${dot(60, 15, 2, G)}<circle cx="71" cy="50" r="8.5" fill="#e0f2fe" fill-opacity=".25" stroke="${G}" stroke-width="1.8"/><path d="M79 54q5 8 2 18" stroke="${G}" stroke-width="1.2" fill="none"/>`;
      p.wpn = `<path d="M95 12l6 18-2 12h-8l-2-12z" fill="${G}" stroke="${GD}" stroke-width="1.3" stroke-linejoin="round"/><path d="M95 14v16" stroke="${GD}" stroke-width="1.2"/>${dot(95, 31, 1.8, GD)}<rect x="89.5" y="41" width="11" height="60" rx="4" fill="#1f2f6b" stroke="#0f172a" stroke-width="1.3"/><path d="M92.5 46v48" stroke="#8ea6ff" stroke-width="2" stroke-linecap="round"/><rect x="88.5" y="78" width="13" height="5" rx="1.5" fill="${G}" stroke="${GD}" stroke-width=".9"/><rect x="88.5" y="42" width="13" height="4" rx="1.5" fill="${G}" stroke="${GD}" stroke-width=".9"/><rect x="90.5" y="100" width="9" height="10" rx="3.5" fill="${G}" stroke="${GD}" stroke-width="1"/>`;
    } },
  /* 2 洛倫・赤霄劍俠：高束髮＋髮冠紅飄帶、白底紅邊漢服、腰掛玉佩，武器是漢劍 */
  h12_wuxia: { hk: 'h12', name: '赤霄劍俠', style: '武俠', ov: { c1: '#f1ede6', c2: '#ffffff', cape: '#b91c1c', em: '#dc2626', acc: '', shLine: '#7f1d1d' }, meta: { a: 0, atk: 'thrust', fx: 'sk_qi', em: 'sk_taiji' },
    mod(p) {
      p.back = `<path d="M34 72q-13 36-4 56l9-5 8 7h26l8-7 9 5q9-20-4-56z" fill="#a31621"/><path d="M36 46q-6 34 3 54h42q9-20 3-54z" fill="#2b1a2f"/>`;
      p.legs = boots('#292524', '#b91c1c');
      p.torso = robe('#faf7f2', 4, `<path d="M55 104L50 121M66 104L72 121" stroke="#d6cfc4" stroke-width="1.5"/><path d="M34.5 113q25.5 13 51 0l.7 4q-26 13-52.4 0z" fill="#b91c1c"/>` + cross('#b91c1c', '#7f1d1d', 98) + `<path d="M36 95q24 9 48 0l1 9q-25 9-50 0z" fill="#7f1d1d"/><path d="M36 99.5q24 9 48.5 0" stroke="${G}" stroke-width="1.4" fill="none"/><path d="M47 103v7" stroke="${G}" stroke-width="1.4"/><circle cx="47" cy="112" r="3.6" fill="none" stroke="#34d399" stroke-width="2.4"/><path d="M47 116v6" stroke="#dc2626" stroke-width="2.4" stroke-linecap="round"/>`);
      p.head = `<path d="M62 16Q84 10 99 22Q93 24 95 31Q80 20 62 22z" fill="#dc2626"/><path d="M62 18Q82 22 92 38Q86 37 85 43Q76 28 62 24z" fill="#b91c1c"/>` + p.head;
      p.acc = `<path d="M50 20q-5-14 10-16q15 2 10 16z" fill="#2b1a2f"/><path d="M55 8q4-3 8-1" stroke="#6b4a72" stroke-width="1.6" fill="none"/><path d="M48 21l2-9 5 4 5-8 5 8 5-4 2 9q-12 5-24 0z" fill="#e5e9ef" stroke="#64748b" stroke-width="1.2" stroke-linejoin="round"/>${dot(60, 17, 2.4, '#dc2626')}<path d="M40 30q-8 14-5 36q5-9 5-20zM80 30q8 14 5 36q-5-9-5-20z" fill="#2b1a2f"/><path d="M57 34q3 4 6 0l-3 5z" fill="#dc2626"/>`;
      p.wpn = `<path d="M91 82V24l4-13 4 13v58z" fill="#eef2f7" stroke="#64748b" stroke-width="1.3" stroke-linejoin="round"/><path d="M95 14v68" stroke="#94a3b8" stroke-width="1.4"/><path d="M93 30v44" stroke="#fff" stroke-width="1.2"/><path d="M84 82q5 2 11-2q6 4 11 2q-1 7-11 7t-11-7z" fill="${G}" stroke="${GD}" stroke-width="1.2"/><rect x="92" y="88" width="6" height="16" rx="2" fill="#7f1d1d"/><path d="M92 92h6M92 96h6M92 100h6" stroke="${G}" stroke-width="1"/><circle cx="95" cy="106" r="3.5" fill="${G}" stroke="${GD}"/><path d="M95 109q5 3 3 8" stroke="#dc2626" stroke-width="1.6" fill="none"/><path d="M96 116h5l1 10h-7z" fill="#dc2626"/>`;
    } },
  /* 3 福德・煉丹仙翁：白髮髻＋蓮花冠、羽衣披肩、八卦道袍，桃木杖掛著冒青火的葫蘆 */
  h11_immortal: { hk: 'h11', name: '煉丹仙翁', style: '仙俠', ov: { c1: '#0f8a7e', c2: '#a7f3e4', cape: '#e6fbf6', em: '#fde68a', hair: '#f4f7f7', acc: '' }, meta: { a: 0, atk: 'cast', fx: 'sk_foxfire', em: 'sk_gourd', my: 70, brow: '#fff', browW: 4 },
    mod(p) {
      p.back = `<path d="M33 72q-16 36-7 55l8-6 7 8 9-6 10 7 10-7 9 6 7-8 8 6q9-19-7-55z" fill="#f0fdfa" stroke="#5eead4" stroke-width="1.5"/><path d="M27 108l5 8M36 112l4 10M93 108l-5 8M84 112l-4 10" stroke="#0f766e" stroke-width="2.4" stroke-linecap="round"/>`;
      p.legs = boots('#134e4a', '#f0fdfa', '#292524');
      p.torso = robe('#0f8a7e', 5, `<path d="M33 112q27 14 54 0l.8 5q-27.8 14-55.6 0z" fill="#134e4a"/>` + cross('#f0fdfa', '#134e4a', 98) + `<path d="M35 98q25 9 50 0l.7 6q-25.7 9-51.4 0z" fill="#134e4a"/><path d="M50 106v12M70 106v12" stroke="#fde68a" stroke-width="2.4" stroke-linecap="round"/>`) + `<g ${T(76, 87, .52)} fill="#134e4a" stroke="#134e4a">${K.EMB.sk_taiji}</g>`;
      p.acc = beard('#fbfdfd', '#c3d3d2') + BROW + `<path d="M46 21q-3-11 14-13q17 2 14 13z" fill="#f4f7f7" stroke="#c3d3d2" stroke-width="1.2"/><path d="M42 14L78 11" stroke="#0f766e" stroke-width="3" stroke-linecap="round"/>${dot(79, 11, 3, '#34d399')}<path d="M43 24q-2-7 4-9q3 2 4 5q1-7 9-9q8 2 9 9q1-3 4-5q6 2 4 9q-17 6-34 0z" fill="#fde68a" stroke="#b7791f" stroke-width="1.2" stroke-linejoin="round"/><path d="M53 24q0-8 7-11q7 3 7 11" fill="none" stroke="#b7791f" stroke-width="1"/>${dot(60, 32, 2.6, '#ef4444')}`;
      p.wpn = `<path d="M95 112q-3-24 0-44t-2-34q-1-12 8-14q8 1 7 9" stroke="#5b3a1a" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M95 112q-3-24 0-44t-2-34q-1-12 8-14q8 1 7 9" stroke="#a9743c" stroke-width="3.8" fill="none" stroke-linecap="round"/><path d="M89 58q-6-1-7-7q7 0 8 5z" fill="#4ade80" stroke="#15803d" stroke-width=".9"/><path d="M107 29v6" stroke="#dc2626" stroke-width="1.8"/><path d="M103 29q-1-9 4-13q0 4 3 6t0 8z" fill="#2dd4bf"/><path d="M106 29q0-4 2-6q2 3 1 6z" fill="#ecfeff"/><circle cx="107" cy="40" r="4.5" fill="#d97706" stroke="#7c2d12" stroke-width="1.1"/><circle cx="107" cy="50" r="7" fill="#ea8a1a" stroke="#7c2d12" stroke-width="1.1"/><path d="M102.5 44h9" stroke="#dc2626" stroke-width="2.4"/><path d="M103 49q1-3 4-3.5" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
    } },
  /* 4 福德・星界大法師：新月寬簷帽、星座長袍與金色尖角披肩，渾天儀法杖 */
  h11_astral: { hk: 'h11', name: '星界大法師', style: '星界法師', ov: { c1: '#3b2a8c', c2: '#a78bfa', cape: '#1a1446', em: '#fde047', hair: '#dfe4ff', acc: '' }, meta: { a: 0, atk: 'cast', fx: 'sk_planet', em: 'sk_planet', my: 70, brow: '#fff', browW: 4 },
    mod(p) {
      p.back = `<path d="M33 72q-16 38-4 57h62q12-19-4-57z" fill="#1a1446" stroke="#7c6be0" stroke-width="1.4"/>${[[27, 104], [33, 118], [91, 100], [88, 117], [30, 90]].map(([x, y], i) => star(x, y, i % 2 ? .4 : .6, '#fde68a')).join('')}`;
      p.legs = boots('#1a1446', '#fde047');
      p.torso = robe('#33247c', 6, `<path d="M60 76v44" stroke="#fde047" stroke-width="1.6"/><path d="M32 112q28 14 56 0l.9 5q-29 14-57.8 0z" fill="#fde047" opacity=".95"/><path d="M42 98l6 7 5-5M67 111l7-6 6 3" stroke="#c4b5fd" stroke-width="1" fill="none"/>${[[42, 98], [48, 105], [53, 100], [67, 111], [74, 105], [80, 108]].map(([x, y]) => dot(x, y, 1.5, '#fff')).join('')}`) + `<path d="M36 72q24-10 48 0l5 14-10-2-4 9-8-6-7 9-7-9-8 6-4-9-10 2z" fill="#5b45c9" stroke="#fde047" stroke-width="1.5" stroke-linejoin="round"/>`;
      p.head = `<path d="M35 42q-9 14-5 32l8-8zM85 42q9 14 5 32l-8-8z" fill="#dfe4ff"/>` + p.head;
      p.acc = beard('#eef1ff', '#b9c0ea') + BROW + `<path d="M31 29Q44 24 50 8Q58 1 74 5Q68 8 70 13Q80 18 89 29z" fill="#33247c" stroke="#1a1446" stroke-width="1.2"/><ellipse cx="60" cy="30" rx="43" ry="7" fill="#46349f" stroke="#fde047" stroke-width="1.5"/><path d="M36 26q24 7 48 0l-2-5q-22 6-43 0z" fill="#fde047"/><path d="M63 9A8 8 0 1 0 69 20A7.5 7.5 0 0 1 63 9z" fill="#fef3c7" stroke="#b98a14" stroke-width="1"/>${star(47, 18, .45, '#fff')}<path d="M72 6q6 0 9 5" stroke="#fde047" stroke-width="1.2" fill="none"/>${star(82, 13, .7, '#fde047')}`;
      p.wpn = `<rect x="92" y="42" width="6" height="66" rx="3" fill="#46349f" stroke="#fde047" stroke-width="1.2"/><path d="M95 108l-4-4h8z" fill="#fde047"/><path d="M85 42q10 9 20 0l-4 7H89z" fill="#fde047" stroke="#a16207" stroke-width="1"/><circle cx="95" cy="28" r="14" fill="#a78bfa" fill-opacity=".25" stroke="#fde047" stroke-width="1.8"/><ellipse cx="95" cy="28" rx="14" ry="5" fill="none" stroke="#fde68a" stroke-width="1.5" transform="rotate(-25 95 28)"/><ellipse cx="95" cy="28" rx="5" ry="14" fill="none" stroke="#fde68a" stroke-width="1.5" transform="rotate(-25 95 28)"/><circle cx="95" cy="28" r="5" fill="#fb923c" stroke="#c2410c" stroke-width="1"/>${dot(106, 21, 2.2, '#60a5fa')}${dot(85, 35, 2, '#f472b6')}`;
    } },
  /* 5 冰女・雪見和服：盤髮＋雪花髮簪、淡藍和服與大蝴蝶結腰帶、木屐，武器是紙傘 */
  h6_kimono: { hk: 'h6', name: '雪見和服', style: '和風', ov: { c1: '#8ec5f0', c2: '#e8f5ff', cape: '#2f4b8f', em: '#f9a8d4', acc: '', long: 0, nocape: 1, boot: '#f1f5f9', shLine: '#9d3b6b' }, meta: { a: 0, atk: 'cast', fx: 'sk_snowpetal', em: 'sk_plum' },
    mod(p) {
      p.back = `<path d="M60 92Q30 74 21 86Q18 98 24 106Q42 110 60 98Q78 110 96 106Q102 98 99 86Q90 74 60 92z" fill="#2f4b8f" stroke="#1e2f60" stroke-width="1.4"/><path d="M28 90q12 4 24 5M92 90q-12 4-24 5" stroke="#8fb0ea" stroke-width="1.6" fill="none"/>`;
      p.legs = [42, 65].map(x => `<rect x="${x}" y="114" width="13" height="13" rx="5" fill="#fff" stroke="#cbd5e0"/><rect x="${x - 3}" y="126" width="19" height="4" rx="1.5" fill="#7a4a24"/><path d="M${x} 130v2M${x + 12} 130v2" stroke="#5b3416" stroke-width="3"/><path d="M${x + 2} 126q4.5-6 9 0" stroke="#dc2626" stroke-width="1.6" fill="none"/>`).join('');
      p.torso = robe('#a9d6f7', 2, `<path d="M58 104L54 122" stroke="#6ea8d8" stroke-width="1.6"/>` + flower(43, 113, .9, '#fff', '#f472b6') + flower(75, 114, 1, '#fbcfe8', '#db2777') + flower(64, 119, .6, '#fff', '#f472b6') + cross('#fff', '#5b8fc4', 90) + `<path d="M36.5 88q23.5 8 47 0l1.5 16q-25 9-50 0z" fill="#2f4b8f" stroke="#1e2f60" stroke-width="1"/><path d="M36 96q24 9 48.5 0" stroke="#f9a8d4" stroke-width="2.8" fill="none"/>${flower(60, 100, .8, '#fff', '#f472b6')}`);
      p.acc = `<circle cx="60" cy="13" r="10" fill="#e2e8f0" stroke="#b6c3d6" stroke-width="1"/><path d="M52 12q8-7 16 0M54 17q6-4 12 0" stroke="#b6c3d6" stroke-width="1.4" fill="none"/><path d="M34 32q-6 14-3 38l8-1q-2-18 1-31zM86 32q6 14 3 38l-8-1q2-18-1-31z" fill="#e2e8f0" stroke="#b6c3d6" stroke-width=".9"/><path d="M37 34q9-13 23-13t23 13q-6-3-10-2-2 5-13 5t-13-5q-4-1-10 2z" fill="#edf2f7"/><path d="M42 21L82 8" stroke="${G}" stroke-width="2.4" stroke-linecap="round"/>${flake(86, 13, .6, '#4aa3e0')}<path d="M88 20v14M93 18v11" stroke="${G}" stroke-width="1"/>${dot(88, 35, 2.2, '#f9a8d4')}${dot(93, 30, 2, '#7cc7f5')}${flower(38, 24, 1.2, '#f9a8d4', '#db2777')}${flower(45, 17, .8, '#fff', '#f472b6')}`;
      p.wpn = `<rect x="93.2" y="60" width="3.6" height="50" rx="1.8" fill="#7a4a24"/><path d="M91 108h8v4h-8z" fill="#dc2626"/><path d="M95 14L105 66q-3 5-5 1-2.5 4-5 0-2.5 4-5 0-2 4-5-1z" fill="#f9c6dc" stroke="#9d3b6b" stroke-width="1.3" stroke-linejoin="round"/><path d="M95 16L100 66M95 16V67M95 16L90 66" stroke="#d9779f" stroke-width="1"/><path d="M90.5 38h9l1.5 8H89z" fill="#fff" stroke="#d9779f" stroke-width=".8"/><circle cx="95" cy="13" r="2.6" fill="${G}" stroke="${GD}" stroke-width=".8"/>${flower(95, 56, .6, '#fff', '#db2777')}`;
    } },
  /* 6 冰女・冰晶女皇：冰柱高領與高冠、白毛披肩、三層蓬裙禮服，巨型冰晶權杖 */
  h6_empress: { hk: 'h6', name: '冰晶女皇', style: '皇家禮服', ov: { c1: '#3f5fd0', c2: '#c7dbff', cape: '#23357f', em: '#e0f2fe', acc: '', boot: '#dbeafe', shLine: '#1e3a8a' }, meta: { a: 0, atk: 'cast', fx: 'sk_ice', em: 'sk_gem' },
    mod(p) {
      p.back = `<path d="M33 72q-18 34-9 52h72q9-18-9-52z" fill="#23357f"/><path d="M25 122q35 6 70 0" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>` + p.back.slice(p.back.lastIndexOf('<path'));
      p.legs = [44, 63].map(x => `<rect x="${x}" y="112" width="13" height="17" rx="5" fill="#dbeafe" stroke="#93b4ea"/>`).join('');
      p.torso = `<path d="M41 92Q28 104 25 119q35 14 70 0Q92 104 79 92z" fill="#dbeafe" stroke="#93b4ea" stroke-width="1.4"/><path d="M42 91Q32 100 30 111q8 5 15 0q8 6 15 1q7 5 15-1q7 5 15 0Q88 100 78 91z" fill="#7ea3f2" stroke="#4b6fd8" stroke-width="1.2"/><path d="M43 90Q37 96 36 102q12 6 24 1q12 5 24-1Q83 96 77 90z" fill="#3f5fd0"/><path d="M40 74q20-10 40 0l-3 19q-17 6-34 0z" fill="#3f5fd0" stroke="rgba(0,0,0,.28)" stroke-width="1.4"/><path d="M60 78L54 94M60 78l6 16" stroke="#e0f2fe" stroke-width="1.4"/><path d="M42 91q18 6 36 0" stroke="#e0f2fe" stroke-width="2.6" fill="none"/>${[[36, 115], [60, 119], [84, 115]].map(([x, y]) => flake(x, y, .4, '#5b84e6')).join('')}<path d="M33 78q3-10 27-10t27 10q1 7-6 7-2 3-6 0-3 4-7 0-4 3-8 0-4 3-8 0-4 4-7 0-4 3-6 0-7 0-6-7z" fill="#fff" stroke="#c4d3ea" stroke-width="1.2"/><path d="M60 78l5 6-5 8-5-8z" fill="#7dd3fc" stroke="#1d4ed8" stroke-width="1.2"/>`;
      p.head = `<g fill="#bfe3ff" stroke="#5b9be6" stroke-width="1.2" stroke-linejoin="round">${[[-64, 38], [-84, 36], [-104, 34], [64, 38], [84, 36], [104, 34]].map(([a, l]) => `<path transform="translate(60 52) rotate(${a})" d="M-6-22L0-${l}L6-22z"/>`).join('')}</g>` + p.head;
      p.acc = `<path d="M36 28L33 14L43 20L46 7L54 17L60 2L66 17L74 7L77 20L87 14L84 28q-24-9-48 0z" fill="#d6efff" stroke="#4b8fe0" stroke-width="1.5" stroke-linejoin="round"/><path d="M60 5l4 13-4 6-4-6z" fill="#7dd3fc" stroke="#1d4ed8" stroke-width="1"/><path d="M46 11l3 9-3 3M74 11l-3 9 3 3" stroke="#fff" stroke-width="1.4" fill="none"/><path d="M36 28q24-9 48 0" stroke="#fff" stroke-width="2.6" fill="none"/><path d="M34 60v7M86 60v7" stroke="#93b4ea" stroke-width="1"/><path d="M34 65l2.5 4-2.5 5-2.5-5zM86 65l2.5 4-2.5 5-2.5-5z" fill="#7dd3fc" stroke="#1d4ed8" stroke-width=".9"/>`;
      p.wpn = `<rect x="92.5" y="46" width="5" height="62" rx="2.5" fill="#e8f3ff" stroke="#4b6fd8" stroke-width="1.3"/><path d="M95 106l4 4-4 5-4-5z" fill="#7dd3fc" stroke="#1d4ed8" stroke-width="1"/><path d="M95 48L83 38L87 30L93 40zM95 48L107 38L103 30L97 40z" fill="#93c5fd" stroke="#1d4ed8" stroke-width="1.2" stroke-linejoin="round"/><path d="M95 9L103 25L95 45L87 25z" fill="#bae6fd" stroke="#1d4ed8" stroke-width="1.5" stroke-linejoin="round"/><path d="M95 9L92 25L95 45M87 25h16" stroke="#fff" stroke-width="1.3" fill="none"/><path d="M89 52h12" stroke="#7dd3fc" stroke-width="3" stroke-linecap="round"/>`;
    } },
  /* 7 人魚・珍珠皇女：珍珠冠與珠鍊、貝殼披領、層層薄紗魚尾，珍珠金三叉戟 */
  h9_pearl: { hk: 'h9', name: '珍珠皇女', style: '皇家禮服', ov: { c1: '#a978e0', c2: '#fbd0e8', cape: '#7c3aed', em: '#fff1f8', hair: '#f3b65c', acc: '', shLine: '#86508f' }, meta: { a: 0, atk: 'thrust', fx: 'sk_pearl', em: 'sk_pearl', bare: 1 },
    mod(p) {
      p.back += `<path d="M32 60q-7 20 1 36M88 60q7 20-1 36" stroke="#d99333" stroke-width="2" fill="none" opacity=".7"/>`;
      p.legs = `<path d="M42 100q-4 16 11 23q-9 2-19 8q14 2 26-5q12 7 26 5q-10-6-19-8q15-7 11-23z" fill="#a978e0" stroke="#6d3fa8" stroke-width="1.4"/><path d="M42 125q-5 2-7 6q10 1 18-4zM78 125q5 2 7 6q-10 1-18-4z" fill="#fbd0e8" opacity=".9"/><path d="M47 113q4 4 8 0M56 118q4 4 8 0M65 113q4 4 8 0" stroke="#f5d0fe" stroke-width="1.6" fill="none"/>`;
      p.torso = `<path d="M37 99Q30 104 28 114q8 4 14-2q9 7 18 1q9 6 18-1q6 6 14 2Q90 104 83 99z" fill="#fde7f3" fill-opacity=".92" stroke="#e39ac4" stroke-width="1.2"/><path d="M41 74q19-10 38 0l4 27q-23 11-46 0z" fill="#c79bf0" stroke="rgba(0,0,0,.25)" stroke-width="1.4"/><path d="M60 80v24M50 81l2 24M70 81l-2 24" stroke="#f5e6ff" stroke-width="1.2"/><path d="M34 82q-1-13 26-13t26 13q-5 5-9 0-4 6-9 1-4 6-8 0-4 6-8 0-5 5-9-1-4 5-9 0z" fill="#fff3f9" stroke="#e39ac4" stroke-width="1.3" stroke-linejoin="round"/><path d="M42 74l-2 8M51 71l0 11M69 71l0 11M78 74l2 8" stroke="#f0b6d4" stroke-width="1.1"/>${[38, 46, 53, 60, 67, 74, 82].map((x, i) => pearl(x, 100 + [0, 2, 3, 3.4, 3, 2, 0][i], 2.3)).join('')}${pearl(60, 82, 4)}`;
      p.acc = `<path d="M38 26q22-15 44 0l-3 5q-19-11-38 0z" fill="${G}" stroke="${GD}" stroke-width="1.1"/><path d="M60 5q9 4 9 12-4 5-9 5t-9-5q0-8 9-12z" fill="#ffd9ea" stroke="#d1699b" stroke-width="1.2"/><path d="M60 8v13M55 11l3 10M65 11l-3 10" stroke="#e39ac4" stroke-width="1"/>${pearl(60, 18, 4)}${pearl(46, 20, 3)}${pearl(74, 20, 3)}${pearl(39, 25, 2.3)}${pearl(81, 25, 2.3)}<path d="M33 40q-4 14-1 26M87 40q4 14 1 26" stroke="#f1d5e4" stroke-width="1" fill="none"/>${[[32, 44], [31, 51], [31, 58], [32, 65], [88, 44], [89, 51], [89, 58], [88, 65]].map(([x, y]) => pearl(x, y, 2)).join('')}`;
      p.wpn = `<g transform="translate(95 93) scale(.94) translate(-95 -93)"><rect x="93" y="32" width="4.4" height="78" rx="2.2" fill="${G}" stroke="${GD}" stroke-width="1"/><path d="M84 32Q81 22 85 12Q87 22 90 27M106 32Q109 22 105 12Q103 22 100 27M95.2 34V9" stroke="${GD}" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M84 32Q81 22 85 13M106 32Q109 22 105 13M95.2 34V10M84 32q11 9 22 0" stroke="${G}" stroke-width="3.3" fill="none" stroke-linecap="round"/>${pearl(95.2, 38, 5)}<path d="M96 45q9 4 6 12q5 4 2 11" stroke="#f472b6" stroke-width="2.6" fill="none" stroke-linecap="round"/>${pearl(95.2, 110, 3)}</g>`;
    } },
  /* 8 人魚・水母占星師：會發光的水母帽、半透明薄紗披肩、深海星紋魚尾，鮟鱇魚燈杖 */
  h9_jelly: { hk: 'h9', name: '水母占星師', style: '星界法師', ov: { c1: '#3b34a8', c2: '#67e8f9', cape: '#312e81', em: '#f5b8ff', hair: '#8fe3f5', acc: '', shLine: '#701a75' }, meta: { a: 0, atk: 'cast', fx: 'sk_glow', em: 'sk_jelly' },
    mod(p) {
      p.legs = `<path d="M42 100q-4 16 11 23q-9 1-18 7q13 3 25-4q12 7 25 4q-9-6-18-7q15-7 11-23z" fill="#2c2684" stroke="#67e8f9" stroke-width="1.4"/>${[[50, 112], [58, 118], [68, 112], [60, 109], [45, 129], [76, 129]].map(([x, y], i) => dot(x, y, i % 2 ? 1.2 : 1.8, i % 3 ? '#67e8f9' : '#f5b8ff')).join('')}`;
      p.torso = vest('#3b34a8', `<path d="M36 103q5-7 10 0 5-7 9.5 0 5-7 9.5 0 5-7 9.5 0 5-7 10 0l1 5q-25 12-50 0z" fill="#67e8f9" fill-opacity=".8"/><path d="M60 82L52 96h16z" fill="none" stroke="#fde68a" stroke-width="1.4"/>${dot(60, 82, 2, '#fde68a')}${dot(52, 96, 1.7, '#fff')}${dot(68, 96, 1.7, '#fff')}`) + `<path d="M31 88q0-19 29-19t29 19q-5 5-9 0-4 5-9 0-5 5-11 0-6 5-11 0-5 5-9 0-4 5-9 0z" fill="#d8b4fe" fill-opacity=".72" stroke="#f0abfc" stroke-width="1.3"/><path d="M42 74l-4 12M52 71l-2 16M68 71l2 16M78 74l4 12" stroke="#fff" stroke-width="1" opacity=".7"/>${dot(60, 76, 3.6, '#67e8f9')}`;
      p.head = `<path d="M33 30Q22 44 27 58T22 80M87 30Q98 44 93 58T98 80" stroke="#f0abfc" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M38 30Q30 46 34 62T30 84M82 30Q90 46 86 62T90 84" stroke="#67e8f9" stroke-width="2.6" fill="none" stroke-linecap="round"/>` + p.head;
      p.acc = `<path d="M24 32Q24 4 60 3Q96 4 96 32q-5 6-10 0-6 6-13 0-6 6-13 0-6 6-13 0-6 6-13 0-5 6-10 0z" fill="#c084fc" fill-opacity=".93" stroke="#7e22ce" stroke-width="1.5" stroke-linejoin="round"/><path d="M34 27Q36 12 60 11Q84 12 86 27" stroke="#f5d0fe" stroke-width="1.6" fill="none"/><path d="M33 19Q40 8 53 6.5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".85"/>${[[46, 20, 2.6], [60, 17, 3.4], [74, 20, 2.6], [53, 27, 1.7], [67, 27, 1.7], [84, 24, 1.6], [36, 25, 1.6]].map(([x, y, r]) => dot(x, y, r, '#a5f3fc')).join('')}`;
      p.wpn = `<path d="M95 112V34Q95 16 105 17Q111 18 109 26" stroke="#1e1b4b" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M95 112V34Q95 16 105 17Q111 18 109 26" stroke="#5b54d6" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="107" cy="35" r="11" fill="#fef08a" opacity=".35"/><circle cx="107" cy="35" r="6.5" fill="#fef08a" stroke="#ca8a04" stroke-width="1.2"/>${dot(105, 33, 2, '#fff')}<path d="M95 60q-9-2-10-9q8-1 10 5zM95 74q8-1 9-8q-8-1-9 4z" fill="#67e8f9" stroke="#155e75" stroke-width=".9"/><path d="M91 46h8M91 82h8" stroke="#f5b8ff" stroke-width="2.6" stroke-linecap="round"/>${dot(95, 111, 3.6, '#f5b8ff')}`;
    } },
  /* 9 國王・東方龍帝：十二旒冕冠、玄衣金龍紋與玉帶、短鬚，龍頭權杖 */
  h8_dragon: { hk: 'h8', name: '東方龍帝', style: '東方皇袍', ov: { c1: '#26211f', c2: '#a3262c', cape: '#8f1420', em: G, hair: '#1c1512', acc: '' }, meta: { a: 0, atk: 'cast', fx: 'sk_dragon', em: 'sk_dragon', my: 65.5 },
    mod(p) {
      p.back = `<path d="M33 72q-17 38-7 57h68q10-19-7-57z" fill="#8f1420" stroke="${G}" stroke-width="1.8"/><path d="M29 120q31 9 62 0" stroke="${G}" stroke-width="1.6" fill="none"/>`;
      p.legs = boots('#1c1512', G);
      p.torso = robe('#26211f', 6, `<path d="M32 111q28 14 56 0l1 6q-29 14-58 0z" fill="#a3262c"/><path d="M33 111q27 13 54 0" stroke="${G}" stroke-width="1.6" fill="none"/>`) + `<path d="M46 71l14 16 14-16" stroke="${G}" stroke-width="7.5" fill="none"/><path d="M46 71l14 16 14-16" stroke="#a3262c" stroke-width="5" fill="none"/><g ${T(60, 95, .72)} fill="${G}" stroke="#7a4a08" stroke-width=".9">${K.EMB.sk_dragon}</g><path d="M35 104q25 9 50 0l.7 5q-25.7 9-51.4 0z" fill="#14532d"/>${[42, 51, 60, 69, 78].map((x, i) => `<rect x="${x - 2.5}" y="${105.5 + [0, 1.7, 2.2, 1.7, 0][i]}" width="5" height="4" rx="1" fill="#6ee7b7" stroke="${G}" stroke-width=".9"/>`).join('')}<path d="M34 77q3-6 10-6l-2 9zM86 77q-3-6-10-6l2 9z" fill="${G}" stroke="${GD}" stroke-width=".9"/>`;
      p.acc = `<path d="M50 60q5-4 10 0q5-4 10 0q-5 4-10 1q-5 3-10-1z" fill="#1c1512"/><path d="M54 72q6 3 12 0q0 9-6 14q-6-5-6-14z" fill="#1c1512"/><path d="M40 28V17h40v11q-20-7-40 0z" fill="#26211f" stroke="${G}" stroke-width="1.5"/><circle cx="60" cy="20" r="3.2" fill="#dc2626" stroke="${G}" stroke-width="1.2"/><path d="M29 6h62l5 8H24z" fill="#26211f" stroke="${G}" stroke-width="1.8" stroke-linejoin="round"/>${[30, 38, 46, 54, 66, 74, 82, 90].map((x, i) => { const n = [6, 5, 4, 3, 3, 4, 5, 6][i]; return `<path d="M${x} 14v${n * 4}" stroke="${G}" stroke-width=".9"/>` + Array.from({ length: n }, (_, k) => dot(x, 17 + k * 4, 1.5, ['#fff', '#6ee7b7', '#ef4444'][k % 3])).join(''); }).join('')}<path d="M35 22v44M85 22v44" stroke="#dc2626" stroke-width="1.6"/>${dot(35, 68, 2.8, '#6ee7b7')}${dot(85, 68, 2.8, '#6ee7b7')}`;
      p.wpn = `<rect x="92" y="40" width="6" height="70" rx="3" fill="${G}" stroke="${GD}" stroke-width="1.3"/><path d="M92 52l6 5M92 62l6 5M92 72l6 5M92 82l6 5" stroke="${GD}" stroke-width="1.2"/><path d="M88 42q-6-12 2-20l-5-9 8 5q3-3 7-2l4-6q2 5 0 8q8 3 9 10l-9 2 4 4q-6 4-11 2 0 6-9 6z" fill="${G}" stroke="${GD}" stroke-width="1.4" stroke-linejoin="round"/><path d="M87 26q-4 6-1 13" stroke="#dc2626" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="100" cy="23.5" r="2" fill="#7f1d1d"/><path d="M109 29q5 2 4 7" stroke="${GD}" stroke-width="1.2" fill="none"/><circle cx="105" cy="37" r="3.8" fill="#dc2626" stroke="#fde68a" stroke-width="1.2"/><circle cx="95" cy="111" r="3.6" fill="#6ee7b7" stroke="${GD}"/>`;
    } },
  /* 10 國王・獅心騎士王：獅鬃披領、銀色板甲＋藍色罩袍、金鬍子，寶石巨劍 */
  h8_lion: { hk: 'h8', name: '獅心騎士王', style: '皇家騎士', ov: { c1: '#2447b8', c2: '#bcd0ff', cape: '#a3161f', em: G, hair: '#c9822b', acc: '' }, meta: { a: 0, atk: 'swing', fx: 'sk_lion', em: 'sk_lion', my: 65.5 },
    mod(p, P, st) {
      p.back = `<path d="M33 72q-17 34-6 52h66q11-18-6-52z" fill="#a3161f"/><path d="M27 122q33 6 66 0" stroke="#fff7ed" stroke-width="6" stroke-linecap="round" fill="none"/>${[36, 48, 60, 72, 84].map(x => dot(x, 124, 1.2, '#3f2a1a')).join('')}`;
      p.legs = boots('#a8b5c6', G, '#64748b');
      p.torso = vest('#c5d0de', `<path d="M42 100l-3 18q21 9 42 0l-3-18z" fill="#2447b8" stroke="#16307f" stroke-width="1.2"/><path d="M40 114q20 8 40 0" stroke="${G}" stroke-width="2" fill="none"/><path d="M49 72h22l3 32q-14 6-28 0z" fill="#2447b8" stroke="${G}" stroke-width="1.4"/><path d="M38 86h9M37 94h9M82 86h-9M83 94h-9" stroke="#7d8ca0" stroke-width="1.3"/><path d="M35 101q25 9 50 0l.6 5q-25.6 9-51.2 0z" fill="#5b3a1a"/><rect x="55" y="101.5" width="10" height="8" rx="1.5" fill="${G}" stroke="${GD}"/>`) + `<g ${T(60, 93, .62)} fill="${G}" stroke="${GD}" stroke-width="1.2">${K.EMB.sk_lion}</g>${[[1, 0], [-1, 120]].map(([f, x]) => `<g transform="translate(${x} 0) scale(${f} 1)"><path d="M28 87q-1-14 12-15q5 6 2 14q-7 5-14 1z" fill="#dbe4ee" stroke="#64748b" stroke-width="1.3"/><path d="M29.5 83q6 3 12-1" stroke="${G}" stroke-width="1.6" fill="none"/></g>`).join('')}<path d="M34 74l-3 7 8-1-1 7 7-4 2 7 6-6 7 7 7-7 6 6 2-7 7 4-1-7 8 1-3-7q-26-14-52 0z" fill="#d99a3a" stroke="#8a5210" stroke-width="1.3" stroke-linejoin="round"/><path d="M44 74l3 8M54 73l2 9M66 73l-2 9M76 74l-3 8" stroke="#8a5210" stroke-width="1.1"/>`;
      p.head = `<g fill="#b9741f">${[[31, 40, 20], [29, 52, 0], [33, 64, -25], [89, 40, -20], [91, 52, 0], [87, 64, 25]].map(([x, y, r]) => `<ellipse ${T(x, y, 1, r)} rx="6" ry="9"/>`).join('')}</g>` + p.head;
      p.acc = `<path d="M37 58q2 22 23 25q21-3 23-25l-7 5q-2-5-7-5-5 0-9 2-4-2-9-2-5 0-7 5z" fill="#c9822b" stroke="#8a5210" stroke-width="1.2" stroke-linejoin="round"/><path d="M52 63h16q0 7-8 7t-8-7z" fill="#f6c39a"/>${st === 'idle' ? '<path d="M54 62q6 5 12 0" stroke="#7a3b1f" stroke-width="2.2" fill="none" stroke-linecap="round"/>' : ''}<path d="M38 24q-2-15 22-17q24 2 22 17z" fill="#2447b8"/><path d="M35 28L32 11L44 18L51 7L60 16L69 7L76 18L88 11L85 28q-25-8-50 0z" fill="${G}" stroke="${GD}" stroke-width="1.6" stroke-linejoin="round"/>${dot(32, 11, 2.6, '#fde68a')}${dot(88, 11, 2.6, '#fde68a')}${dot(51, 7, 2.6, '#fde68a')}${dot(69, 7, 2.6, '#fde68a')}<path d="M60 17l4 4-4 4-4-4z" fill="#dc2626" stroke="#7f1d1d" stroke-width=".9"/>${dot(47, 23, 2, '#3b82f6')}${dot(73, 23, 2, '#3b82f6')}`;
      p.wpn = `<path d="M88 82V26l7-15 7 15v56z" fill="#dfe7f0" stroke="#56606b" stroke-width="1.5" stroke-linejoin="round"/><path d="M95 16v64" stroke="#8d99a6" stroke-width="3.4"/><path d="M90.5 29v50" stroke="#fff" stroke-width="1.4"/><path d="M95 32l2.5 4-2.5 4-2.5-4zM95 48l2.5 4-2.5 4-2.5-4z" fill="#60a5fa"/><path d="M81 80q6 3 14 0q8 3 14 0l1 6q-7 5-15 3-8 2-15-3z" fill="${G}" stroke="${GD}" stroke-width="1.3" stroke-linejoin="round"/><circle cx="95" cy="84" r="3.6" fill="#dc2626" stroke="${GD}"/><rect x="92" y="88" width="6" height="17" rx="2" fill="#16307f"/><path d="M92 93h6M92 98h6" stroke="${G}" stroke-width="1.2"/><circle cx="95" cy="108" r="4.2" fill="${G}" stroke="${GD}" stroke-width="1.2"/>`;
    } }
};

/* ---------- 對外介面 ---------- */
window.HX_SKIN = function (id, hk, state, H) {
  try {
    const own = Object.prototype.hasOwnProperty, s = own.call(THEMES, id) ? themeSkin(id, hk) : own.call(SKINS, id) ? SKINS[id] : null;
    if (!s || s.hk !== hk) return '';
    const svg = HX_POSE.build(H, hk, state, s); return s.post ? s.post(svg) : svg;
  } catch (e) { console.warn('HX_SKIN', e); return ''; }
};
Object.assign(window.HX_SKIN, { themes: THEMES, skins: SKINS,
  kit: { swap, lines, dot, star, pearl, bubble, boots, robe, vest, cross },   // 給 skins-pack2.js 共用
  listFor: hk => Object.keys(THEMES).map(id => ({ id, name: THEMES[id].name, shared: true })).concat(Object.keys(SKINS).filter(id => SKINS[id].hk === hk).map(id => ({ id, name: SKINS[id].name, style: SKINS[id].style, shared: false }))) });
})();
