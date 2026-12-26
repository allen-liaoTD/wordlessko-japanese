/* 詞窮必敗・五大副本背景（純 SVG，沒有外部圖片；動畫在 dungeon-bg.css）
   用法：HX_DGBG.arena('c1')  對戰畫面（寬 400×高 230）
         HX_DGBG.full('c1')   劇情對話的直式全螢幕（同一張圖，往上多畫天空、往下多畫地面）
   區域：c1 新手村、c2 港灣城、c3 櫻花山、c4 雷雲塔、c5 深淵殿，另有 castle（序幕的王城夜晚）
   座標：地平線大約在 y＝150～170；對戰畫面看到 y 0～230，全螢幕看到 y -290～570。
   對戰畫面每次重畫都會換掉整張 SVG，所以動畫用「目前時間」當起點，重畫時不會跳回開頭。 */
(function () {
'use strict';
let uid = 0;
/* c＝動畫名稱、s＝一輪秒數、o＝錯開秒數 */
const an = (c, s, o = 0) => `class="db-${c}" style="animation-duration:${s}s;animation-delay:-${((Date.now() / 1000 + o) % s).toFixed(2)}s"`;
const sky = (id, st) => [`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="-120" x2="0" y2="170">${st.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`, `<rect x="-400" y="-900" width="1200" height="1900" fill="url(#${id})"/>`];
const cloud = (x, y, s, c = '#fff', o = .9) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}" opacity="${o}"><ellipse rx="34" ry="11"/><ellipse cx="-12" cy="-8" rx="15" ry="12"/><ellipse cx="9" cy="-12" rx="18" ry="16"/></g>`;
const glow = (x, y, rx, ry, c, o) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}"/>`;
/* 角色腳下的亮光，讓暗色背景裡的角色也看得清楚 */
const spots = (c, o) => [90, 310].map(x => glow(x, 118, 62, 70, c, o * .5) + glow(x, 150, 74, 26, c, o)).join('');

const Z = {
  /* 新手村：晴空、遠山城堡、草坡、破曉薄霧 */
  c1(k) {
    const [d, r] = sky(k + 's', [[0, '#3fa9ee'], [.6, '#a9defb'], [.88, '#fff3cf'], [1, '#ffe2ae']]);
    return [d, `${r}${glow(300, 140, 90, 60, '#fff6d2', .7)}<g ${an('drift', 60)}>${cloud(70, 34, 1)}${cloud(330, 18, .8)}${cloud(200, -70, 1.4)}${cloud(60, -170, 1.7)}${cloud(330, -210, 1.3)}</g>
    <path d="M-400 165V130L-60 100 0 118 46 74 96 122 150 86 214 130 268 84 318 124 372 92 440 128 800 110V165z" fill="#8fb8de"/><path d="M46 74l14 14-12 6-12-8zM150 86l14 12-14 4-10-6zM268 84l14 12-13 5-12-7z" fill="#f4fbff"/>
    <path d="M100 160q96-58 196 0z" fill="#79b86a"/><g fill="#e9e3f5"><path d="M168 132V96h10v6h8v-6h8v6h12v-6h8v6h8v-6h10v36z"/><path d="M158 134V88h16v46zM224 134V88h16v46zM190 100V74h18v26z"/></g><g fill="#d2533c"><path d="M155 88l11-20 11 20zM221 88l11-20 11 20zM187 74l12-22 12 22z"/></g><path d="M192 134v-14q7-9 14 0v14z" fill="#6b4a3a"/><path d="M199 52V40l12 4-12 4" fill="#ffd84d" stroke="#8a5a00"/>
    <path d="M-400 175q240-50 520-14 180-34 680 6V1000H-400z" fill="#69b84f"/><path d="M-400 205q300-40 560-12 220-26 640 14V1000H-400z" fill="#4e9f3e"/>
    <g><path d="M22 176h34v-20H22z" fill="#fff1d6"/><path d="M16 158l23-20 23 20z" fill="#c8562f"/><path d="M34 176v-11h9v11z" fill="#6b4a3a"/><path d="M64 178v-16M58 154h22v9H58z" stroke="#7a5230" stroke-width="2" fill="#fffdf2"/></g>
    <g fill="#2f7d3b"><circle cx="362" cy="150" r="16"/><circle cx="380" cy="160" r="13"/><path d="M360 160h5v22h-5z" fill="#7a5230"/></g>
    <path d="M176 570q-10-170 14-300 8-50 6-72h12q-4 26 10 74 34 130 40 298z" fill="#e9cf9a"/><g fill="#fff">${[[60, 214], [120, 222], [300, 216], [352, 224], [80, 300], [330, 330], [50, 390], [120, 350], [300, 420]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3"/><circle cx="${x}" cy="${y}" r="1.2" fill="#ffc107"/>`).join('')}</g>
    <g ${an('mist', 26)}>${glow(80, 168, 130, 9, '#fff', .55)}${glow(330, 160, 120, 8, '#fff', .5)}${glow(210, 180, 150, 7, '#fff', .4)}</g><g ${an('mist', 34, 11)}>${glow(260, 172, 150, 8, '#fff8e6', .5)}${glow(20, 184, 110, 7, '#fff', .35)}</g>`];
  },
  /* 港灣城：海面、燈塔、海鷗、木碼頭 */
  c2(k) {
    const [d, r] = sky(k + 's', [[0, '#2f9be0'], [.6, '#9fe0f7'], [1, '#e9fbff']]);
    const gull = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-14-5q8-7 14 3 6-10 14-3-9-1-14 6-5-7-14-6z" fill="#23495e"/>`;
    return [d + `<linearGradient id="${k}w" gradientUnits="userSpaceOnUse" x1="0" y1="112" x2="0" y2="400"><stop offset="0" stop-color="#35b6cf"/><stop offset=".3" stop-color="#1286ab"/><stop offset="1" stop-color="#0a4f78"/></linearGradient>`, `${r}<g ${an('drift', 70)}>${cloud(110, 26, 1)}${cloud(300, -60, 1.5)}${cloud(80, -160, 1.6)}</g>
    <g ${an('gull', 14)}>${gull(140, 40, .9)}${gull(172, 54, .65)}${gull(110, -110, 1.2)}${gull(250, 30, .6)}${gull(290, -180, 1)}</g>
    <path d="M-400 114V104q90-14 200-6 60-16 130 4 60-8 100 4v8z" fill="#7fb7a6"/><rect x="-400" y="112" width="1200" height="900" fill="url(#${k}w)"/>
    <g transform="translate(352 0)"><path d="M-46 132q12-22 44-22t56 24z" fill="#5c6b73"/><path d="M-11 114l4-66H9l4 66z" fill="#fff"/><path d="M-10 98l1.300-17h19.400L12 98zM-8 64l1-16H9l1 16z" fill="#e0483e"/><path d="M-11 48h24v-4h-24z" fill="#37474f"/><path d="M-6 44V31H8v13z" fill="#ffe680"/><path d="M-9 31L1 20l10 11z" fill="#b3261e"/><path ${an('beam', 7)} d="M-4 37L-190 8v52z" fill="#fff7c2"/></g>
    <g ${an('bob', 5)}><path d="M58 124h52l-9 13H68z" fill="#7a4a2a"/><path d="M83 122V84l25 34z" fill="#fff"/><path d="M80 122V92l-17 27z" fill="#ffe0b2"/></g>
    <g stroke="#c9f3fb" stroke-width="2" stroke-linecap="round" fill="none" opacity=".75"><g ${an('wave', 6)}><path d="M20 146q8-5 16 0t16 0M210 136q8-5 16 0t16 0M300 154q8-5 16 0t16 0M130 158q8-5 16 0t16 0"/></g><g ${an('wave', 8, 3)}><path d="M150 128q7-4 14 0t14 0M-10 168q8-5 16 0t16 0M250 166q8-5 16 0t16 0"/></g></g>
    <path d="M-400 182H800V1000H-400z" fill="#a9713f"/><path d="M-400 182H800v7H-400z" fill="#c98f58"/><g stroke="#7d4d27" stroke-width="2.500" opacity=".75"><path d="M-400 206H800M-400 232H800M-400 264H800M-400 304H800M-400 352H800M-400 412H800M-400 484H800"/><path d="M60 189v17M180 189v17M320 189v17M120 206v26M250 206v26M370 206v26M30 232v32M200 232v32M340 232v32M110 264v40M290 264v40M190 304v48M60 352v60M320 352v60M200 412v72"/></g>
    <g fill="#6b3f1f"><rect x="6" y="152" width="13" height="42" rx="3"/><rect x="384" y="152" width="13" height="42" rx="3"/></g><path d="M12 162q90 32 188 24t190-24" stroke="#f0dcae" stroke-width="4" fill="none"/>`];
  },
  /* 櫻花山：夕照、朱紅鳥居、石階、花瓣 */
  c3(k) {
    const [d, r] = sky(k + 's', [[0, '#7d5fb2'], [.45, '#f08a9b'], [.8, '#ffc08a'], [1, '#ffe3b0']]);
    const tree = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s} ${Math.abs(s)})"><path d="M-6 70Q0 30-12 6M-4 40Q8 22 24 14" stroke="#5a3428" stroke-width="9" fill="none" stroke-linecap="round"/><g fill="#f79ac0"><circle cx="-22" cy="0" r="24"/><circle cx="8" cy="-16" r="28"/><circle cx="34" cy="6" r="22"/></g><g fill="#ffc9de"><circle cx="-26" cy="-7" r="13"/><circle cx="4" cy="-25" r="15"/><circle cx="34" cy="-2" r="11"/></g></g>`;
    const pet = [[30, 9, 0], [90, 11, 3], [150, 13, 7], [205, 10, 5], [262, 12, 1], [318, 9.5, 6], [370, 14, 9], [60, 15, 11], [235, 16, 8], [340, 12, 4]];
    return [d, `${r}<circle cx="200" cy="96" r="44" fill="#fff0c2" opacity=".95"/>${glow(200, 100, 130, 80, '#ffe9b0', .35)}${cloud(60, -60, 1.5, '#ffd9d0', .7)}${cloud(330, -120, 1.7, '#ffd9d0', .6)}
    <path d="M-400 170V120L-40 96 30 124 92 82 160 134 240 134 306 80 366 126 440 92 800 116V170z" fill="#a56a94"/><path d="M-400 180q200-46 480-30 120-14 240 0 200-14 480 26V1000H-400z" fill="#6d8f56"/>
    <path d="M168 150h64l110 420H58z" fill="#b9b0a8"/><g stroke="#8a8078" stroke-width="2.500">${[158, 168, 180, 194, 211, 232, 258, 290, 330, 380, 440, 510].map(y => { const w = 32 + (y - 150) * .262; return `<path d="M${(200 - w).toFixed(1)} ${y}H${(200 + w).toFixed(1)}"/>`; }).join('')}</g>
    <g fill="#d8331f"><path d="M136 62h11l-3 108h-12zM253 62h11l4 108h-12z"/><path d="M122 74h156v9H122z"/><path d="M106 44q94 14 188 0l-5 15q-89 9-178 0z"/></g><path d="M103 38q97 15 194 0l-3 8q-94 12-188 0z" fill="#3a2430"/><path d="M191 58h18v18h-18z" fill="#3a2430"/>
    ${tree(26, 108, 1)}${tree(376, 104, -1.05)}<g opacity=".95">${tree(-6, 250, 2)}${tree(410, 260, -2)}</g>
    <g fill="#ffd3e4">${pet.map(([x, s, o]) => `<g ${an('petal', s, o)}><path d="M${x} -40q6-7 11 0-4 9-11 0z"/></g><g ${an('petal', s + 3, o + 5)}><path d="M${x + 24} -220q7-8 13 0-5 11-13 0z"/></g>`).join('')}</g>`];
  },
  /* 雷雲塔：紫暗天空、浮島與塔、雲海、遠方雷光 */
  c4(k) {
    const [d, r] = sky(k + 's', [[0, '#15103a'], [.55, '#3a2c7c'], [1, '#7d63bf']]);
    const isle = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-46 0h92l-16 20-13 8-12 22-14-16-16-6z" fill="#3b2f63"/><path d="M-50-4q50-14 100 0l-6 9q-44 7-88 0z" fill="#6f7fc4"/></g>`;
    const sea = (y, c, o) => `<path d="M-400 ${y}${'q20-26 40 0'.repeat(32)}V1000H-400z" fill="${c}" opacity="${o}"/>`;
    return [d, `${r}<g fill="#fff" opacity=".8">${[[40, 20], [96, -40], [150, 14], [260, -90], [330, 10], [380, -30], [70, -150], [210, -200], [310, -220]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.500"/>`).join('')}</g>
    <g ${an('bolt', 9)}>${glow(300, 40, 120, 80, '#b9a7ff', .45)}<path d="M306-30l-22 52h15l-20 50 44-62h-17l20-40z" fill="#fff6b0"/></g><g ${an('bolt', 13, 6)}>${glow(80, -60, 110, 90, '#b9a7ff', .4)}<path d="M92-150l-20 50h13l-16 46 38-58h-15l16-38z" fill="#fff6b0"/></g>
    ${cloud(70, 14, 1.6, '#2a2060', .85)}${cloud(330, 2, 1.9, '#2a2060', .85)}${cloud(200, -100, 2.600, '#241b56', .8)}${cloud(60, -210, 2.400, '#1d1649', .8)}
    <g ${an('float', 9)}>${isle(200, 122, 1.150)}<path d="M178 118l5-72h34l5 72z" fill="#4c4287"/><path d="M178 46h44l-22-34z" fill="#9b7bff"/><path d="M193 118v-16q7-8 14 0v16z" fill="#1d1649"/><circle cx="200" cy="66" r="9" fill="#ffe680"/><path d="M200 60v6l4 3" stroke="#4a3a10" stroke-width="2" fill="none"/></g>
    <g ${an('float', 11, 4)}>${isle(56, 98, .62)}</g><g ${an('float', 13, 7)}>${isle(346, 104, .7)}${isle(320, -130, .9)}</g>
    <g ${an('sea', 24)}>${sea(150, '#8c79cf', .75)}</g><g ${an('seaR', 19)}>${sea(168, '#6a58b0', .9)}</g>${spots('#d9ceff', .3)}<g ${an('sea', 15, 5)}>${sea(204, '#54449a', 1)}</g><g ${an('seaR', 21, 5)}>${sea(262, '#443687', 1)}</g>${sea(340, '#372a72', 1)}`];
  },
  /* 深淵殿：暗紫裂隙、書架、殘破書頁、結界陣 */
  c5(k) {
    const [d, r] = sky(k + 's', [[0, '#0d0418'], [.6, '#2a0f4a'], [1, '#4b1f78']]);
    const shelf = (x, f) => `<g transform="translate(${x} 0) scale(${f} 1)"><path d="M-300-900H70V176H-300z" fill="#1c0b33"/>${[-240, -180, -120, -60, 0, 60, 120].map((y, j) => `<path d="M0 ${y + 48}h64v5H0z" fill="#5a3a7e"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${3 + i * 10}" y="${y + 12 + (i * 7 + j * 5) % 14}" width="7" height="${36 - (i * 7 + j * 5) % 14}" fill="${['#6b3fa0', '#8a4f9e', '#3f5aa8', '#a0527c', '#50408f'][(i + j) % 5]}"/>`).join('')}`).join('')}</g>`;
    const page = (x, y, a, s, o) => `<g ${an('float', s, o)}><g transform="translate(${x} ${y}) rotate(${a})"><path d="M-12-15l20-2 5 6-1 12-4 3 3 9-21 3-4-10 3-6z" fill="#f3e6c8"/><path d="M-8-9h14M-8-4h15M-8 1h9M-8 6h12" stroke="#7a5c86" stroke-width="1.600"/></g></g>`;
    const ring = (y, s) => `<g transform="translate(200 ${y}) scale(${s} ${s * .3})" fill="none" stroke="#c9a4ff"><g ${an('spin', 40)}><circle r="100" stroke-width="4"/><circle r="84" stroke-width="2"/><path d="M0-84L73 42H-73zM0 84L73-42H-73z" stroke-width="3"/><circle r="34" stroke-width="3"/>${[0, 60, 120, 180, 240, 300].map(a => `<path transform="rotate(${a})" d="M-5-95l5 6 5-6" stroke-width="3"/>`).join('')}</g></g>`;
    return [d, `${r}${glow(200, 30, 110, 150, '#7b2ff7', .28)}<g ${an('pulse', 6)}><path d="M196-260l18 70-26 62 30 58-24 50 22 46-14 60 6 50-16-46 8-62-24-44 26-52-30-56 26-66z" fill="#d9a6ff"/><path d="M198-220l8 44-18 54 24 54-20 52 18 46-10 50 2-52-18-44 24-52-26-54 20-54z" fill="#fff"/><path d="M212-70l34-16M190 24l-40-20M214 66l32-8M188-128l-34 6" stroke="#d9a6ff" stroke-width="3" fill="none"/></g>
    ${shelf(0, 1)}${shelf(400, -1)}<path d="M-400 156H800V1000H-400z" fill="#2b1350"/><path d="M-400 156H800v5H-400z" fill="#7d55b5"/><g stroke="#4a2a7c" stroke-width="2"><path d="M200 160L-60 570M200 160L460 570M200 160L90 570M200 160L310 570M-400 196H800M-400 250H800M-400 330H800M-400 440H800"/></g>
    ${spots('#d8bcff', .3)}<g ${an('pulse', 5, 2)}>${ring(188, 1.550)}${ring(410, 1.900)}</g>
    ${page(112, 44, -14, 7, 0)}${page(286, 28, 18, 8, 2)}${page(152, 104, 24, 9, 5)}${page(262, 108, -20, 6.500, 3)}${page(110, -70, 12, 8, 1)}${page(290, -110, -16, 9, 6)}${page(130, -190, -30, 7, 4)}${page(280, 260, 14, 8, 3)}`];
  },
  /* 序幕：被霧包住的王城夜晚 */
  castle(k) {
    const [d, r] = sky(k + 's', [[0, '#0f1733'], [.6, '#2c3a68'], [1, '#6a6f97']]);
    const win = (x, y) => `<path d="M${x} ${y}q4-6 8 0v10h-8z" fill="#ffd98a"/>`;
    return [d, `${r}<circle cx="300" cy="-130" r="34" fill="#f6efcf"/>${glow(300, -130, 70, 70, '#f6efcf', .15)}<g fill="#fff" opacity=".7">${[[50, -40], [110, -120], [170, -60], [230, -200], [350, -30], [70, -220], [370, -200]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.500"/>`).join('')}</g>
    <g fill="#1d2447"><path d="M60 170V40h14V28h14v12h14V28h14v12h20V170zM264 170V40h20V28h14v12h14V28h14v12h14V170z"/><path d="M136 170V-20h128V170z"/><path d="M128-20l72-84 72 84zM52 40l43-52 45 52zM260 40l45-52 43 52z" fill="#39305f"/></g>${win(196, -6)}${win(166, 40)}${win(226, 40)}${win(90, 70)}${win(302, 70)}<path d="M176 170v-46q24-30 48 0v46z" fill="#0c1024"/>
    <path d="M-400 166H800V1000H-400z" fill="#343b5e"/><path d="M160 166h80l120 420H40z" fill="#4a5278"/><g stroke="#2b3152" stroke-width="2.500"><path d="M150 200h100M138 246h124M122 306h156M102 380h196M80 460h240"/></g>
    <g ${an('mist', 18)}>${glow(60, 168, 170, 20, '#aeb6d6', .5)}${glow(330, 176, 170, 22, '#aeb6d6', .5)}${glow(200, 300, 260, 26, '#9aa3c8', .28)}</g><g ${an('mist', 25, 9)}>${glow(230, 150, 190, 16, '#cfd5ec', .35)}${glow(90, 360, 210, 24, '#9aa3c8', .3)}</g>`];
  }
};
function svg(id, full) {
  const k = 'db' + (++uid) + '_', [defs, body] = (Object.prototype.hasOwnProperty.call(Z, id) ? Z[id] : Z.c1)(k);
  return `<svg class="abg dbg dbg-${id}" viewBox="${full ? '0 -290 400 860' : '0 0 400 230'}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs>${defs}</defs>${body}</svg>`;
}
window.HX_DGBG = { arena: id => svg(id), full: id => svg(id, true), ids: Object.keys(Z), has: id => Object.prototype.hasOwnProperty.call(Z, id) };
})();
