/* 詞窮必敗・聖誕永久造型（v2.25 起正式版載入）
   沿用 hero-art.js 的 Q 版比例：viewBox 0 0 120 140、頭在 (60,46) 半徑 27、右手在 (88,94)。
   用法：window.HX_XSKIN(skinId, state)
   - skinId：'xmas_h11'（火焰老爺 聖誕）或 'xmas_h12'（洛倫 聖誕）
   - state：'idle' 待機、'attack' 攻擊、'hurt' 防禦／受傷、'win' 勝利、'lose' 失敗 */
(function () {
'use strict';
const SK=['#ffe3c4','#f6c39a'];
let uid=0;
/* ---------- 共用零件 ---------- */
const holly=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0q-7-6-12-2q3 1 2 4q4-1 4 3q4-4 6-5z" fill="#15803d"/><path d="M0 0q7-6 12-2q-3 1-2 4q-4-1-4 3q-4-4-6-5z" fill="#16a34a"/><circle cx="-2" cy="1" r="2.3" fill="#dc2626"/><circle cx="2.4" cy="0" r="2.3" fill="#ef4444"/><circle cx="0" cy="3.6" r="2.3" fill="#b91c1c"/></g>`;
const bell=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-3.5 2q0-6 3.5-6t3.5 6l1 1h-9z" fill="#fbbf24" stroke="#92400e" stroke-width=".8"/><circle cy="3.6" r="1.2" fill="#92400e"/></g>`;
const fur='#fff7ed',furS='#e7d9c4';
/* 表情：依狀態換眼睛、眉毛、嘴巴 */
function face(st,o){const br=o.brow||'#2a1a12',bw=o.browW||2.4;let eyes,brow='',mouth,extra='';
  if(st==='attack'){eyes=`<ellipse cx="49" cy="51" rx="4.5" ry="5" fill="#2a1a12"/><ellipse cx="71" cy="51" rx="4.5" ry="5" fill="#2a1a12"/><circle cx="50.5" cy="49" r="1.6" fill="#fff"/><circle cx="72.5" cy="49" r="1.6" fill="#fff"/>`;brow=`<path d="M42 40l12 5M78 40l-12 5" stroke="${br}" stroke-width="${bw+.6}" stroke-linecap="round"/>`;mouth=`<path d="M53 ${o.my}h14q-1 8-7 8t-7-8z" fill="#7a2b1f"/><path d="M55 ${o.my+.5}h10v2h-10z" fill="#fff"/>`}
  else if(st==='hurt'){eyes=`<path d="M44 46l8 4.5-8 4.5M76 46l-8 4.5 8 4.5" stroke="#2a1a12" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;brow=`<path d="M43 41l10 2M77 41l-10 2" stroke="${br}" stroke-width="${bw}" stroke-linecap="round"/>`;mouth=`<path d="M52 ${o.my+3}q2-3 4 0t4 0t4 0t4 0" stroke="#7a2b1f" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;extra=`<path d="M90 30q-4 6 0 9q4-3 0-9z" fill="#7dd3fc" stroke="#0284c7" stroke-width=".8"/>`}
  else if(st==='win'){eyes=`<path d="M44 52q5-7 10 0M66 52q5-7 10 0" stroke="#2a1a12" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;brow=`<path d="M43 40q5-3 10 0M67 40q5-3 10 0" stroke="${br}" stroke-width="${bw}" fill="none" stroke-linecap="round"/>`;mouth=`<path d="M52 ${o.my-1}h16q-1 11-8 11t-8-11z" fill="#7a2b1f"/><ellipse cx="60" cy="${o.my+7}" rx="4" ry="2.2" fill="#ff8a80"/>`}
  else if(st==='lose'){eyes=`<path d="M44 51q5 3 10 0M66 51q5 3 10 0" stroke="#2a1a12" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;brow=`<path d="M43 44l10-4M77 44l-10-4" stroke="${br}" stroke-width="${bw}" stroke-linecap="round"/>`;mouth=`<path d="M54 ${o.my+4}q6-6 12 0" stroke="#7a2b1f" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;extra=`<path d="M47 55q-3 6 0 8q3-2 0-8z" fill="#7dd3fc"/><path d="M73 55q-3 6 0 8q3-2 0-8z" fill="#7dd3fc"/>`}
  else{eyes=`<ellipse cx="49" cy="50" rx="4.5" ry="6" fill="#2a1a12"/><ellipse cx="71" cy="50" rx="4.5" ry="6" fill="#2a1a12"/><circle cx="50.5" cy="47.5" r="1.8" fill="#fff"/><circle cx="72.5" cy="47.5" r="1.8" fill="#fff"/>`;brow=`<path d="M43 41q5-3 10 0M67 41q5-3 10 0" stroke="${br}" stroke-width="${bw}" fill="none" stroke-linecap="round"/>`;mouth=`<path d="M54 ${o.my}q6 5 12 0" stroke="#7a2b1f" stroke-width="2.2" fill="none" stroke-linecap="round"/>`}
  return {eyes,brow,mouth,extra}}
/* 特效 */
function fx(st,hk){if(st==='attack')return `<g stroke="#fde68a" stroke-width="3" stroke-linecap="round" opacity=".9"><path d="M4 58h16M2 70h20M6 82h14"/></g>`+(hk==='h11'?`<g transform="translate(112 44)"><circle r="9" fill="#ff7b00" opacity=".35"/><path d="M0-8q8 5 4 11q-2 4-4 4t-4-4q-2-5 4-11z" fill="#ff7b00"/><path d="M0-2q3 3 1.5 6h-3q-1.5-3 1.5-6z" fill="#ffd166"/></g>`:`<path d="M100 18l14-10" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><path d="M104 26l12-4" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>`);
  if(st==='hurt')return `<g transform="translate(16 40)"><path d="M0-10l3 7 7 0-6 5 2 8-6-5-6 5 2-8-6-5 7 0z" fill="#fde047" stroke="#ca8a04" stroke-width="1"/></g><path d="M8 66l10 4M10 78l9-1" stroke="#f87171" stroke-width="2.5" stroke-linecap="round"/>`;
  if(st==='win')return [[14,24,1],[104,14,.8],[110,60,.7],[10,70,.6]].map(([x,y,s])=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-9l2.4 6.6 6.6 2.4-6.6 2.4-2.4 6.6-2.4-6.6-6.6-2.4 6.6-2.4z" fill="#fde68a" stroke="#f59e0b" stroke-width=".8"/></g>`).join('')+`<circle cx="24" cy="12" r="2" fill="#ef4444"/><circle cx="96" cy="34" r="2" fill="#22c55e"/><rect x="18" y="46" width="4" height="4" fill="#3b82f6" transform="rotate(20 20 48)"/>`;
  if(st==='lose')return `<g fill="#94a3b8" opacity=".75"><circle cx="86" cy="16" r="3"/><circle cx="94" cy="10" r="4"/><circle cx="102" cy="4" r="5"/></g>`;
  return ''}
/* 姿勢：整個身體、武器手、左手 */
const POSE={idle:{body:'',wpn:'',lh:[32,96],legs:'stand'},attack:{body:'rotate(5 60 130) translate(3 0)',wpn:'rotate(42 88 94)',lh:[36,88],legs:'step'},hurt:{body:'rotate(-5 60 130) translate(-2 1)',wpn:'translate(6 10) rotate(24 88 94)',lh:[30,90],legs:'stand',shield:1},win:{body:'translate(0 -3)',wpn:'translate(-2 -14) rotate(-6 88 94)',lh:[30,70],legs:'stand'},lose:{body:'translate(0 10)',wpn:'',lh:[38,104],legs:'sit'}};
function legs(kind,c){if(kind==='sit')return `<ellipse cx="44" cy="126" rx="11" ry="6" fill="${c}"/><ellipse cx="76" cy="126" rx="11" ry="6" fill="${c}"/><ellipse cx="34" cy="125" rx="5" ry="6" fill="#3d2b1f"/><ellipse cx="86" cy="125" rx="5" ry="6" fill="#3d2b1f"/>`;
  if(kind==='step')return `<rect x="38" y="110" width="15" height="20" rx="6" fill="${c}" transform="rotate(10 45 112)"/><rect x="66" y="112" width="15" height="18" rx="6" fill="${c}"/><rect x="34" y="124" width="18" height="7" rx="3.5" fill="#3d2b1f" transform="rotate(10 45 112)"/><rect x="64" y="125" width="18" height="7" rx="3.5" fill="#3d2b1f"/>`;
  return `<rect x="40" y="110" width="15" height="18" rx="6" fill="${c}"/><rect x="65" y="110" width="15" height="18" rx="6" fill="${c}"/><rect x="38" y="124" width="18" height="7" rx="3.5" fill="#3d2b1f"/><rect x="64" y="124" width="18" height="7" rx="3.5" fill="#3d2b1f"/>`}
const cuff=(x,y)=>`<ellipse cx="${x-2}" cy="${y-6}" rx="7" ry="4.5" fill="${fur}" stroke="${furS}" stroke-width="1"/>`;
/* 防禦盾牌：沿用 hero-art.js 盾牌外形，換成聖誕紅金配色，拿在左手 */
const shield=(x,y)=>`<g transform="translate(${x-90} ${y-92})"><path d="M90 70q20 4 20 4v20q0 18-20 26q-20-8-20-26v-20q0 0 20-4z" fill="#b91c1c" stroke="#fbbf24" stroke-width="3"/><path d="M90 76q14 3 14 3v15q0 13-14 19q-14-6-14-19v-15q0 0 14-3z" fill="none" stroke="#fde68a" stroke-width="1.2" opacity=".8"/><path d="M90 84l3 6.5 7 .6-5.3 4.6 1.6 7-6.3-3.7-6.3 3.7 1.6-7-5.3-4.6 7-.6z" fill="#fde047" stroke="#ca8a04" stroke-width=".8"/><circle cx="82" cy="106" r="2" fill="#16a34a"/><circle cx="98" cy="106" r="2" fill="#16a34a"/></g>`;
const hand=(x,y,id)=>`<circle cx="${x}" cy="${y}" r="7" fill="url(#sk${id})" stroke="rgba(0,0,0,.2)"/>`;

/* ---------- 火焰老爺 聖誕造型 ---------- */
const TORCH=`<path d="M95 108l-1-64q-3-6 0-12" stroke="#6b3e1f" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M89 36h11" stroke="#4a2a12" stroke-width="3" stroke-linecap="round"/><circle cx="94" cy="24" r="17" fill="#ff7b00" opacity=".25"/><path d="M94 6q13 10 9 21q-2 9-9 9t-9-9q-2-8 4-13q0 6 5 6q-5-8 0-14z" fill="#ff7b00"/><path d="M94 20q7 5 3.5 12q-1 3-3.5 3t-3.5-3q-1-6 3.5-12z" fill="#ffd166"/>`;
function h11(st,id){const P=POSE[st],F=face(st,{my:68,brow:'#fff',browW:4}),W=st==='lose'?'':`<g transform="${P.wpn}">${TORCH}${cuff(88,94)}${hand(88,94,id)}</g>`;
  const drop=st==='lose'?`<g transform="translate(112 131) rotate(-90) scale(.6) translate(-95 -108)">${TORCH.replace(/opacity=".25"/,'opacity=".12"')}</g>`:'';
  return `${drop}<g transform="${P.body}">
  <path d="M34 72q-10 40 4 56h44q14-16 4-56z" fill="#5c1420"/>
  ${legs(P.legs,'#3d2b1f')}
  <path d="M36 74q24-12 48 0l5 34q-29 12-58 0z" fill="#8b1e2d" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/>
  <path d="M51 78h18l1.5 24h-21z" fill="#e8892f"/><path d="M52 80h16" stroke="#f6b26b" stroke-width="1.5"/>
  <path d="M50 77q-2 16 0 30M70 77q2 16 0 30" stroke="${fur}" stroke-width="5" stroke-linecap="round"/>
  <path d="M33 106q27 11 54 0" stroke="${fur}" stroke-width="6" stroke-linecap="round" fill="none"/>
  <rect x="36" y="98" width="48" height="7" rx="3" fill="#5b3a1a"/><rect x="54" y="96.5" width="12" height="10" rx="2" fill="none" stroke="#fbbf24" stroke-width="2.4"/>
  ${cuff(P.lh[0]+2,P.lh[1])}${hand(P.lh[0],P.lh[1],id)}
  <circle cx="60" cy="46" r="27" fill="url(#sk${id})"/>
  <path d="M33 44q-7 10-3 22l6-5zM87 44q7 10 3 22l-6-5z" fill="#f2f2f2"/>
  ${F.eyes}<ellipse cx="42" cy="59" rx="5" ry="3" fill="#ff8a80" opacity=".55"/><ellipse cx="78" cy="59" rx="5" ry="3" fill="#ff8a80" opacity=".55"/>
  <path d="M37 57q4 38 23 47q19-9 23-47q-9 9-23 9t-23-9z" fill="#f7f7f7" stroke="#cfd4da" stroke-width="1.5"/>
  ${F.mouth}
  <path d="M44 61q8-6 16 0q8-6 16 0q-7 6-16 1q-9 5-16-1z" fill="#fff" stroke="#d6dbe0" stroke-width="1"/>
  <ellipse cx="60" cy="58.5" rx="3.6" ry="3" fill="#f4a58a"/>
  ${F.brow}
  <path d="M27 31Q40 -4 70 0q22 4 22 26q-6-11-14-11q6 9 6 16z" fill="#8b1e2d"/><path d="M50 8q12-6 24-2" stroke="#b33a4c" stroke-width="2" fill="none" opacity=".7"/>
  <g transform="translate(90 26)"><path d="M0-10q8 6 4 12q-2 3-4 3t-4-3q-2-6 4-12z" fill="#ff7b00"/><path d="M0-3q3 3 1.5 5h-3q-1.5-2 1.5-5z" fill="#ffd166"/></g>
  <rect x="25" y="27" width="70" height="12" rx="6" fill="${fur}" stroke="${furS}" stroke-width="1.2"/><path d="M30 33h60" stroke="${furS}" stroke-width="1" stroke-dasharray="2 3" opacity=".8"/>
  ${holly(74,27)}
  ${F.extra}${P.shield?shield(P.lh[0]+2,P.lh[1]):''}${W}</g>`}

/* ---------- 洛倫 聖誕造型 ---------- */
function rapier(){return `<g transform="rotate(16 92 96)"><path d="M90.4 92L92 16l1.6 76z" fill="#e5e9ef" stroke="#64748b" stroke-width="1"/><path d="M92 22v66" stroke="#fff" stroke-width=".8" opacity=".9"/><path d="M80 92q12 10 24 0q-3 9-12 9t-12-9z" fill="#fbbf24" stroke="#92400e" stroke-width="1.6"/><path d="M84 92q-2-9 8-11q10 2 8 11" stroke="#fbbf24" stroke-width="2.4" fill="none"/><rect x="89.5" y="99" width="5" height="12" rx="2" fill="#7f1d1d"/><circle cx="92" cy="113" r="3.4" fill="#fbbf24" stroke="#92400e"/><g transform="translate(83 103)"><path d="M0 0l-7-4v8zM0 0l7-4v8z" fill="#dc2626"/><path d="M0 0l-4 9M0 0l4 9" stroke="#15803d" stroke-width="2.2" stroke-linecap="round"/><circle r="2" fill="#b91c1c"/></g></g>`}
function h12(st,id){const P=POSE[st],F=face(st,{my:62,brow:'#3b2416'}),hair='#3b2416',W=st==='lose'?'':`<g transform="${P.wpn}">${rapier()}${cuff(88,94)}${hand(88,94,id)}</g>`;
  const drop=st==='lose'?`<g transform="translate(114 131) rotate(-90) scale(.62) translate(-92 -113)">${rapier()}</g>`:'';
  return `${drop}<g transform="${P.body}">
  <path d="M33 72q-9 38 3 54l6-6 6 6h24l6-6 6 6q12-16 3-54z" fill="#7f1d1d"/><path d="M36 120l6-6 6 6M72 120l6-6 6 6" stroke="#fbbf24" stroke-width="1.6" fill="none"/>
  ${legs(P.legs,'#5c1a26')}
  <path d="M37 74q23-12 46 0l4 32q-27 12-54 0z" fill="#b91c1c" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/>
  <path d="M60 78l-9 30M60 78l9 30" stroke="#fbbf24" stroke-width="2.4"/>
  <path d="M34 104q26 11 52 0" stroke="${fur}" stroke-width="6" stroke-linecap="round" fill="none"/>
  <rect x="35" y="96" width="50" height="7" rx="3" fill="#5b3a1a"/><rect x="54" y="94.5" width="12" height="10" rx="2" fill="none" stroke="#fbbf24" stroke-width="2.4"/>
  <path d="M38 73l10-6 12 8 12-8 10 6-5 9-17-5-17 5z" fill="${fur}" stroke="${furS}" stroke-width="1.2"/>
  <path d="M53 76q7 4 14 0l-2 8q-5 3-10 0z" fill="#fff" stroke="#e5e7eb"/><path d="M54 84q6 3 12 0l-1 5q-5 2-10 0z" fill="#fff" stroke="#e5e7eb"/>
  <g transform="translate(46 88)"><circle r="4.5" fill="#e11d48"/><path d="M-2.5-1q2.5-3 5 0q-1 3-2.5 1.5q-1.5 1.5-2.5-1.5z" fill="#9f1239"/><path d="M-2 4l-4 4 5-1z" fill="#15803d"/></g>
  ${holly(74,86,.75)}
  ${cuff(P.lh[0]+2,P.lh[1])}${hand(P.lh[0],P.lh[1],id)}
  <circle cx="60" cy="46" r="27" fill="url(#sk${id})"/>
  <path d="M32 48q-4-30 26-33q32-1 31 30q-6-12-16-14q-4 7-12 8q-10 0-15-7q-9 3-14 16z" fill="${hair}"/>
  <path d="M34 44q-8 8-4 22l6-5q-4-8-2-17zM86 44q8 8 4 22l-6-5q4-8 2-17z" fill="${hair}"/>
  <path d="M36 30q10-14 26-12q16 0 24 12q-10-6-16-4q-6 6-14 5q-8 0-12-5q-5 0-8 4z" fill="${hair}"/><path d="M44 20q4 8 14 9q-8-6-6-12zM62 18q6 8 16 6q-8-2-10-9z" fill="#5a3824"/>
  ${F.eyes}${F.brow}<ellipse cx="42" cy="58" rx="5" ry="3" fill="#ff8a80" opacity=".55"/><ellipse cx="78" cy="58" rx="5" ry="3" fill="#ff8a80" opacity=".55"/>${F.mouth}
  <g transform="translate(1 -2) rotate(5 64 22)"><path d="M40 22q8-20 30-16q14 4 20 18q-4-2-8-1q-6-10-18-10q-14 0-24 9z" fill="#c81e3a"/>
  <path d="M88 23q8 2 9 12" stroke="#c81e3a" stroke-width="6" stroke-linecap="round" fill="none"/>
  <circle cx="97" cy="37" r="5.5" fill="${fur}" stroke="${furS}" stroke-width="1"/>
  <path d="M37 24q24-12 52-1l-1 8q-26-10-50 1z" fill="${fur}" stroke="${furS}" stroke-width="1.2"/>
  ${holly(48,22,.7)}${bell(52,27)}</g>
  ${F.extra}${P.shield?shield(P.lh[0]+2,P.lh[1]):''}${W}</g>`}

window.HX_XSKIN=function(skin,state){const st=POSE[state]?state:'idle',id='xs'+(++uid),hk=skin==='xmas_h11'?'h11':'h12';
  try{return `<svg viewBox="0 0 120 140" aria-hidden="true"><defs><linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SK[0]}"/><stop offset="1" stop-color="${SK[1]}"/></linearGradient></defs>
  <ellipse cx="60" cy="${st==='lose'?134:133}" rx="${st==='lose'?40:34}" ry="6" fill="rgba(0,0,0,.22)"/>${fx(st,hk)}${hk==='h11'?h11(st,id):h12(st,id)}</svg>`}catch(e){console.warn('HX_XSKIN',e);return ''}};
window.HX_XSKIN.states=[['idle','待機'],['attack','攻擊'],['hurt','防禦／受傷'],['win','勝利'],['lose','失敗']];
})();
