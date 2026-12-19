// Generates the placeholder art in public/art/ in the "Night film" style
// (teal shadows, sodium-orange light, red halation, grain, rough hand-drawn lines).
//
// These are stand-ins. To replace one, drop a new file at the same path
// (or point its key at a new path in src/content/art.ts). Nothing in the game
// code depends on what is inside these files.
//
// Run: npm run art:placeholders   (overwrites public/art/**/*.svg)

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'art');

const C = {
  night: '#0c1214', shadow: '#15282b', wall: '#1c2b2a', wall2: '#22393b', fountain: '#2f6f73',
  sodium: '#ffb347', lamp: '#ff9a4d', exit: '#ff3b2f', paper: '#efe3cf', line: '#e9dcc4',
  wine: '#6b1f22', wine2: '#8a3236', dress: '#a3202a', fur: '#c98b55', hair: '#1b1210',
  deep: '#081012', olive: '#0b3b2c', neon: '#ff5fa2', navy: '#1d2c44', mole: '#3a302c',
  pink: '#e7a1a0', basset: '#a8774d', basset2: '#e2cfae', palm: '#203c2c', pastel: '#2c3a46',
};

const defs = (seed = 4) => `
<defs>
  <filter id="r" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="${seed}"/>
    <feDisplacementMap in="SourceGraphic" scale="4"/>
  </filter>
  <filter id="g" x="-60%" y="-60%" width="220%" height="220%">
    <feGaussianBlur stdDeviation="14" result="b"/>
    <feColorMatrix in="b" type="matrix" values="1.2 0 0 0 0.15  0 0.5 0 0 0  0 0 0.4 0 0  0 0 0 1.4 0" result="h"/>
    <feMerge><feMergeNode in="h"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
  <filter id="blur"><feGaussianBlur stdDeviation="7"/></filter>
  <radialGradient id="v" cx="50%" cy="50%" r="72%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.8"/></radialGradient>
  <pattern id="chk" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="${C.wine}"/><rect width="14" height="14" fill="${C.wine2}"/><rect x="14" y="14" width="14" height="14" fill="${C.wine2}"/></pattern>
</defs>`;

const svg = (w, h, body, { bg = C.night, frame = true, seed = 4 } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
${defs(seed)}
${bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ''}
${body}
${frame ? `<rect width="${w}" height="${h}" fill="url(#v)"/><rect width="${w}" height="${h}" filter="url(#n)" opacity="0.18" style="mix-blend-mode:screen"/>` : ''}
</svg>
`;

const fill = (color, inner, extra = '') => `<g filter="url(#r)" fill="${color}" ${extra}>${inner}</g>`;
const glow = (color, inner, op = 0.9) => `<g fill="${color}" filter="url(#g)" opacity="${op}">${inner}</g>`;
const ink = (inner, w = 2.4, color = C.line) =>
  `<g filter="url(#r)" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
const text = (x, y, s, size, { color = C.line, anchor = 'middle', family = 'Special Elite, Courier New, monospace', extra = '' } = {}) =>
  `<text x="${x}" y="${y}" fill="${color}" font-family="${family}" font-size="${size}" text-anchor="${anchor}" ${extra}>${s}</text>`;
const hand = (x, y, s, size, color = C.sodium, anchor = 'middle', rot = 0) =>
  text(x, y, s, size, { color, anchor, family: 'Permanent Marker, Comic Sans MS, cursive', extra: rot ? `transform="rotate(${rot} ${x} ${y})"` : '' });

// ---------------------------------------------------------------- backgrounds

function trattoria() {
  return svg(1280, 720, `
  ${fill(C.shadow, '<rect width="1280" height="470"/>')}
  ${fill(C.wall, '<path d="M0 470 L1280 470 L1280 720 L0 720 Z"/>')}
  <!-- arched windows onto the mall -->
  ${glow(C.lamp, '<path d="M60 430 L60 190 Q140 80 220 190 L220 430 Z"/><path d="M270 430 L270 190 Q350 80 430 190 L430 430 Z"/>', 0.8)}
  ${ink('<path d="M60 430 L60 190 Q140 80 220 190 L220 430 Z M140 110 L140 430 M60 300 L220 300 M270 430 L270 190 Q350 80 430 190 L430 430 Z M350 110 L350 430 M270 300 L430 300"/>')}
  <!-- doorway to the mall, right -->
  ${fill(C.deep, '<rect x="1010" y="150" width="190" height="320"/>')}
  ${glow(C.sodium, '<rect x="1030" y="170" width="150" height="300"/>', 0.35)}
  ${ink('<path d="M1010 150 L1200 150 L1200 470 M1010 150 L1010 470 M1105 150 L1105 470 M1080 320 L1092 320 M1118 320 L1130 320"/>')}
  ${glow(C.exit, '<rect x="1060" y="96" width="92" height="34"/>')}
  ${text(1106, 121, 'EXIT', 22, { color: C.paper, extra: 'font-weight="700" letter-spacing="3"' })}
  <!-- unlit neon sign -->
  ${ink('<path d="M520 60 Q560 30 600 60 T680 60 T760 60"/>', 3, '#5a3445')}
  ${text(640, 110, 'La Dolce Notte', 46, { color: '#5a3445', family: 'Permanent Marker, cursive' })}
  <!-- wall clock -->
  ${fill(C.paper, '<circle cx="880" cy="140" r="46"/>', 'opacity="0.85"')}
  ${ink('<circle cx="880" cy="140" r="46"/><path d="M880 140 L880 106 M880 140 L904 156"/>', 3, C.hair)}
  <!-- maître d' podium with closing checklist -->
  ${fill('#3b2a22', '<path d="M500 300 L610 300 L600 520 L510 520 Z"/>')}
  ${fill(C.paper, '<path d="M520 286 L592 280 L596 316 L524 320 Z"/>')}
  ${ink('<path d="M500 300 L610 300 L600 520 L510 520 Z M530 294 L580 290 M530 304 L586 300"/>')}
  <!-- pendant lamps -->
  ${fill('#3a3a33', '<path d="M600 190 L680 190 L696 216 L584 216 Z"/>')}
  ${ink('<path d="M640 0 L640 190 M600 190 L680 190 L696 216 L584 216 Z"/>')}
  <!-- the table -->
  ${fill('url(#chk)', '<path d="M420 520 L860 520 L920 640 L360 640 Z"/>')}
  ${fill(C.wine, '<path d="M360 640 L920 640 L910 700 L370 700 Z"/>')}
  ${ink('<path d="M420 520 L860 520 L920 640 L360 640 Z M360 640 L370 700 M920 640 L910 700 M370 700 Q640 716 910 700"/>')}
  <!-- bottles, glasses, candle stubs -->
  ${fill(C.olive, '<path d="M560 460 L560 500 Q552 508 552 518 L552 540 L576 540 L576 518 Q576 508 568 500 L568 460 Z"/><path d="M740 470 L740 500 Q732 508 732 518 L732 540 L756 540 L756 518 Q756 508 748 500 L748 470 Z"/>')}
  ${ink('<path d="M620 520 L612 488 L640 488 L632 520 Z M690 530 L682 498 L710 498 L702 530 Z M500 540 L700 600 M820 548 L790 520"/>', 2)}
  ${fill(C.paper, '<rect x="600" y="540" width="18" height="16"/><rect x="664" y="546" width="18" height="12"/>')}
  <!-- the bill (on a saucer) and phone -->
  ${fill(C.paper, '<path d="M470 560 L540 552 L548 610 L476 618 Z"/>', 'opacity="0.95"')}
  ${fill(C.deep, '<rect x="770" y="566" width="46" height="74" rx="6" transform="rotate(-12 793 603)"/>')}
  ${glow(C.sodium, '<rect x="776" y="574" width="34" height="56" rx="4" transform="rotate(-12 793 603)"/>', 0.55)}
  <!-- tipped chairs -->
  ${ink('<path d="M150 520 L230 560 L220 680 M150 520 L140 640 M230 560 L280 530 M160 600 L224 620"/><path d="M1000 540 L1080 500 L1100 640 M1000 540 L1012 660 M1010 600 L1090 580"/>')}
  <!-- tablecloth hanging edge -->
  ${ink('<path d="M380 700 Q420 690 460 706 Q520 690 580 704"/>', 2, C.paper)}
  `, { seed: 7 });
}

function mallEntrance(dark = false) {
  const lit = dark ? 0.15 : 1;
  return svg(1280, 720, `
  ${fill(dark ? '#0a1416' : '#1d3a4a', '<path d="M120 0 L1160 0 L1040 90 L240 90 Z"/>')}
  ${fill(dark ? '#0b1517' : C.shadow, '<rect y="90" width="1280" height="420"/><path d="M0 0 L120 0 L240 90 L0 90 Z M1160 0 L1280 0 L1280 90 L1040 90 Z"/>')}
  <!-- skylight stars -->
  ${dark ? '' : glow(C.sodium, '<circle cx="400" cy="40" r="6"/><circle cx="640" cy="30" r="8"/><circle cx="880" cy="46" r="6"/>', 0.8)}
  <!-- mall sign -->
  ${text(640, 150, 'STARLIGHT MALL', 44, { color: dark ? '#2c3b3a' : C.paper, extra: 'letter-spacing="10"' })}
  ${dark ? '' : glow(C.neon, '<path d="M380 120 L392 140 L414 142 L396 156 L402 178 L380 166 L358 178 L364 156 L346 142 L368 140 Z"/><path d="M900 120 L912 140 L934 142 L916 156 L922 178 L900 166 L878 178 L884 156 L866 142 L888 140 Z"/>', 0.85)}
  <!-- the glass doors with shutters down -->
  ${fill(dark ? '#101c1e' : C.wall2, '<rect x="340" y="200" width="600" height="310"/>')}
  ${ink(`<path d="M340 200 L940 200 L940 510 L340 510 Z ${Array.from({ length: 12 }, (_, i) => `M340 ${222 + i * 24} L940 ${222 + i * 24}`).join(' ')} M640 200 L640 510"/>`, 2.2)}
  ${fill(C.paper, '<rect x="560" y="330" width="160" height="56" transform="rotate(-3 640 358)"/>', `opacity="${dark ? 0.25 : 0.95}"`)}
  ${text(640, 356, 'CLOSING 10 PM', 20, { color: C.hair, extra: 'transform="rotate(-3 640 358)"' })}
  ${text(640, 378, 'see you tomorrow!', 14, { color: C.wine, extra: 'transform="rotate(-3 640 358)"' })}
  <!-- security panel -->
  ${fill(C.deep, '<rect x="1010" y="270" width="110" height="150" rx="6"/>')}
  ${glow(C.exit, '<circle cx="1065" cy="300" r="10"/>', dark ? 0.15 : 1)}
  ${fill('#3c5a4f', '<rect x="1024" y="324" width="82" height="46"/>', `opacity="${lit}"`)}
  ${ink('<rect x="1010" y="270" width="110" height="150" rx="6"/><path d="M1030 392 L1100 392 M1030 404 L1080 404"/>')}
  <!-- floor tiles -->
  ${fill(dark ? '#0d1617' : C.pastel, '<path d="M0 510 L1280 510 L1280 720 L0 720 Z"/>')}
  ${ink('<path d="M0 560 L1280 560 M0 630 L1280 630 M640 510 L640 720 M440 510 L300 720 M840 510 L980 720 M240 510 L-40 720 M1040 510 L1320 720"/>', 1.6, dark ? '#24302f' : C.line)}
  <!-- palm -->
  ${fill(C.palm, '<path d="M180 470 Q120 380 60 370 Q140 400 168 470 Z M190 470 Q200 360 250 320 Q220 400 200 476 Z M196 470 Q260 420 320 420 Q260 440 206 480 Z"/>')}
  ${fill('#3b2a22', '<path d="M150 470 L230 470 L220 540 L160 540 Z"/>')}
  ${ink('<path d="M150 470 L230 470 L220 540 L160 540 Z"/>')}
  ${dark ? `
  <!-- far off, the Trattoria neon has switched itself back on -->
  ${glow(C.neon, '<rect x="40" y="250" width="220" height="60" rx="10"/>', 0.55)}
  ${text(150, 292, 'La Dolce Notte', 30, { color: '#ffd0e4', family: 'Permanent Marker, cursive' })}
  ` : ''}
  `, { seed: dark ? 11 : 9 });
}

function foodCourt() {
  const counter = (x, label, color) => `
  ${fill(C.wall2, `<rect x="${x}" y="190" width="250" height="250"/>`)}
  ${ink(`<path d="M${x} 190 L${x + 250} 190 L${x + 250} 440 L${x} 440 Z ${Array.from({ length: 8 }, (_, i) => `M${x} ${240 + i * 24} L${x + 250} ${240 + i * 24}`).join(' ')}"/>`, 2)}
  ${glow(color, `<rect x="${x + 30}" y="150" width="190" height="40" rx="6"/>`, 0.7)}
  ${text(x + 125, 180, label, 26, { color: C.paper, extra: 'letter-spacing="4"' })}`;
  return svg(1280, 720, `
  ${fill(C.shadow, '<rect width="1280" height="440"/>')}
  ${counter(60, 'PIZZA', C.exit)}
  ${counter(350, 'WOK 88', C.sodium)}
  ${counter(640, 'FROYO', C.neon)}
  <!-- loading dock door -->
  ${fill(C.deep, '<rect x="1000" y="170" width="200" height="270"/>')}
  ${ink('<path d="M1000 170 L1200 170 L1200 440 L1000 440 Z M1010 200 L1190 200"/>')}
  ${text(1100, 192, 'LOADING DOCK', 18, { color: C.sodium, extra: 'letter-spacing="2"' })}
  ${text(1100, 320, 'STAFF ONLY', 16, { color: '#7d8a86' })}
  <!-- humming freezer -->
  ${fill('#2b4a4c', '<rect x="920" y="300" width="70" height="140"/>')}
  ${glow('#9fe0e8', '<rect x="928" y="310" width="54" height="40"/>', 0.5)}
  <!-- waxed floor, still shining -->
  ${fill(C.wall, '<path d="M0 440 L1280 440 L1280 720 L0 720 Z"/>')}
  ${glow('#4d8f93', '<path d="M100 520 Q640 470 1200 520 Q640 560 100 520 Z"/>', 0.35)}
  ${ink('<path d="M0 500 L1280 500 M0 580 L1280 580 M0 660 L1280 660"/>', 1.4)}
  <!-- tables and stools -->
  ${fill('#3b2a22', '<ellipse cx="220" cy="560" rx="90" ry="22"/><ellipse cx="520" cy="610" rx="90" ry="22"/>')}
  ${ink('<ellipse cx="220" cy="560" rx="90" ry="22"/><path d="M220 582 L220 660 M190 662 L250 662"/><ellipse cx="520" cy="610" rx="90" ry="22"/><path d="M520 632 L520 706 M490 708 L550 708"/>')}
  <!-- wet floor sign -->
  ${fill(C.sodium, '<path d="M760 520 L800 520 L824 640 L736 640 Z"/>')}
  ${text(780, 590, 'WET', 16, { color: C.hair, extra: 'font-weight="700"' })}
  ${text(780, 610, 'FLOOR', 12, { color: C.hair, extra: 'font-weight="700"' })}
  <!-- footprints in the fresh wax, long and thin, leading to the dock -->
  <g opacity="0.55">${Array.from({ length: 7 }, (_, i) => {
    const x = 880 + i * 46, y = 690 - i * 34;
    return `<ellipse cx="${x + (i % 2 ? 14 : 0)}" cy="${y}" rx="7" ry="22" transform="rotate(${-40} ${x} ${y})" fill="#7fb7ba"/>`;
  }).join('')}</g>
  `, { seed: 13 });
}

// ---------------------------------------------------------------- characters
// Full-body sprites (transparent, 420x640) and dialogue portraits (400x400) per mood.

const brows = {
  neutral: (lx, rx, y) => `M${lx - 14} ${y} L${lx + 14} ${y} M${rx - 14} ${y} L${rx + 14} ${y}`,
  worried: (lx, rx, y) => `M${lx - 14} ${y} L${lx + 14} ${y - 8} M${rx - 14} ${y - 8} L${rx + 14} ${y}`,
  smug: (lx, rx, y) => `M${lx - 14} ${y - 6} L${lx + 14} ${y} M${rx - 14} ${y} L${rx + 14} ${y - 10}`,
  sleepy: (lx, rx, y) => `M${lx - 14} ${y + 2} L${lx + 14} ${y + 2} M${rx - 14} ${y + 2} L${rx + 14} ${y + 2}`,
  nervous: (lx, rx, y) => `M${lx - 14} ${y - 2} L${lx + 14} ${y - 10} M${rx - 14} ${y - 10} L${rx + 14} ${y - 2}`,
  proud: (lx, rx, y) => `M${lx - 14} ${y - 4} Q${lx} ${y - 14} ${lx + 14} ${y - 4} M${rx - 14} ${y - 4} Q${rx} ${y - 14} ${rx + 14} ${y - 4}`,
};
const mouths = {
  neutral: (x, y) => `M${x - 14} ${y} L${x + 14} ${y}`,
  worried: (x, y) => `M${x - 14} ${y + 4} Q${x} ${y - 8} ${x + 14} ${y + 4}`,
  smug: (x, y) => `M${x - 16} ${y} Q${x + 2} ${y + 10} ${x + 18} ${y - 6}`,
  sleepy: (x, y) => `M${x - 10} ${y} Q${x} ${y + 6} ${x + 10} ${y} M${x + 14} ${y + 2} L${x + 16} ${y + 16}`,
  nervous: (x, y) => `M${x - 16} ${y} L${x - 8} ${y - 4} L${x} ${y} L${x + 8} ${y - 4} L${x + 16} ${y}`,
  proud: (x, y) => `M${x - 16} ${y - 2} Q${x} ${y + 14} ${x + 16} ${y - 2}`,
};
const eyes = (mood, lx, rx, y) =>
  mood === 'sleepy'
    ? `M${lx - 10} ${y} Q${lx} ${y + 6} ${lx + 10} ${y} M${rx - 10} ${y} Q${rx} ${y + 6} ${rx + 10} ${y}`
    : `M${lx - 10} ${y} Q${lx} ${y - 8} ${lx + 10} ${y} Q${lx} ${y + 6} ${lx - 10} ${y} M${rx - 10} ${y} Q${rx} ${y - 8} ${rx + 10} ${y} Q${rx} ${y + 6} ${rx - 10} ${y}`;

// Tabby: ginger cat, black bob, red dress from the night out.
function tabbyHead(mood, cx, cy) {
  return `
  ${fill(C.fur, `<path d="M${cx - 62} ${cy - 30} L${cx - 50} ${cy - 110} L${cx - 10} ${cy - 62} Z"/><path d="M${cx + 10} ${cy - 62} L${cx + 50} ${cy - 110} L${cx + 62} ${cy - 30} Z"/><ellipse cx="${cx}" cy="${cy}" rx="72" ry="64"/>`)}
  ${fill(C.hair, `<path d="M${cx - 76} ${cy - 6} Q${cx - 82} ${cy - 76} ${cx} ${cy - 70} Q${cx + 82} ${cy - 76} ${cx + 76} ${cy - 6} Q${cx + 80} ${cy + 50} ${cx + 56} ${cy + 64} L${cx + 52} ${cy - 22} Q${cx + 30} ${cy - 50} ${cx} ${cy - 44} Q${cx - 30} ${cy - 50} ${cx - 52} ${cy - 22} L${cx - 56} ${cy + 64} Q${cx - 80} ${cy + 50} ${cx - 76} ${cy - 6} Z"/>`)}
  ${ink(`<path d="M${cx - 62} ${cy - 30} L${cx - 50} ${cy - 110} L${cx - 10} ${cy - 62} M${cx + 10} ${cy - 62} L${cx + 50} ${cy - 110} L${cx + 62} ${cy - 30}"/><ellipse cx="${cx}" cy="${cy}" rx="72" ry="64"/>
    <path d="${eyes(mood, cx - 28, cx + 28, cy)}"/><path d="${brows[mood](cx - 28, cx + 28, cy - 20)}"/>
    <path d="M${cx - 7} ${cy + 18} L${cx} ${cy + 25} L${cx + 7} ${cy + 18} Z"/><path d="${mouths[mood](cx, cy + 38)}"/>
    <path d="M${cx - 40} ${cy + 22} L${cx - 96} ${cy + 14} M${cx - 40} ${cy + 32} L${cx - 92} ${cy + 40} M${cx + 40} ${cy + 22} L${cx + 96} ${cy + 14} M${cx + 40} ${cy + 32} L${cx + 92} ${cy + 40}"/>`)}
  ${fill(C.sodium, `<ellipse cx="${cx - 28}" cy="${cy}" rx="4" ry="${mood === 'sleepy' ? 0 : 5}"/><ellipse cx="${cx + 28}" cy="${cy}" rx="4" ry="${mood === 'sleepy' ? 0 : 5}"/>`)}
  `;
}
function tabbyPortrait(mood) {
  return svg(400, 400, `
  ${fill(C.dress, '<path d="M90 400 Q110 300 200 290 Q290 300 310 400 Z"/>')}
  ${fill(C.fur, '<path d="M176 250 L176 300 L224 300 L224 250 Z"/>')}
  ${tabbyHead(mood, 200, 200)}
  ${ink('<path d="M90 400 Q110 300 200 290 Q290 300 310 400 M176 250 L176 296 M224 250 L224 296"/>')}
  `, { bg: C.shadow, seed: 3 });
}

// Gerald: basset hound night guard, two weeks from retirement.
function geraldHead(mood, cx, cy) {
  return `
  ${fill(C.basset, `<ellipse cx="${cx}" cy="${cy}" rx="66" ry="72"/><path d="M${cx - 60} ${cy - 30} Q${cx - 110} ${cy + 20} ${cx - 92} ${cy + 120} Q${cx - 70} ${cy + 130} ${cx - 58} ${cy + 40} Z"/><path d="M${cx + 60} ${cy - 30} Q${cx + 110} ${cy + 20} ${cx + 92} ${cy + 120} Q${cx + 70} ${cy + 130} ${cx + 58} ${cy + 40} Z"/>`)}
  ${fill(C.basset2, `<ellipse cx="${cx}" cy="${cy + 40}" rx="40" ry="34"/>`)}
  ${fill(C.navy, `<path d="M${cx - 70} ${cy - 48} Q${cx} ${cy - 120} ${cx + 70} ${cy - 48} Z"/><path d="M${cx - 80} ${cy - 48} L${cx + 84} ${cy - 48} L${cx + 96} ${cy - 34} L${cx - 76} ${cy - 36} Z"/>`)}
  ${fill(C.sodium, `<path d="M${cx - 10} ${cy - 80} L${cx + 10} ${cy - 80} L${cx + 8} ${cy - 62} L${cx - 8} ${cy - 62} Z"/>`)}
  ${ink(`<ellipse cx="${cx}" cy="${cy}" rx="66" ry="72"/><path d="M${cx - 60} ${cy - 30} Q${cx - 110} ${cy + 20} ${cx - 92} ${cy + 120} Q${cx - 70} ${cy + 130} ${cx - 58} ${cy + 40} M${cx + 60} ${cy - 30} Q${cx + 110} ${cy + 20} ${cx + 92} ${cy + 120} Q${cx + 70} ${cy + 130} ${cx + 58} ${cy + 40}"/>
    <path d="M${cx - 70} ${cy - 48} Q${cx} ${cy - 120} ${cx + 70} ${cy - 48} M${cx - 80} ${cy - 48} L${cx + 84} ${cy - 48} L${cx + 96} ${cy - 34} L${cx - 76} ${cy - 36} Z"/>
    <path d="${eyes(mood === 'neutral' ? 'sleepy' : mood, cx - 26, cx + 26, cy - 4)}"/><path d="M${cx - 38} ${cy + 8} Q${cx - 26} ${cy + 16} ${cx - 14} ${cy + 8} M${cx + 14} ${cy + 8} Q${cx + 26} ${cy + 16} ${cx + 38} ${cy + 8}"/>
    <path d="${brows[mood](cx - 26, cx + 26, cy - 24)}"/>
    <ellipse cx="${cx}" cy="${cy + 28}" rx="16" ry="10"/><path d="${mouths[mood](cx, cy + 56)}"/>`)}
  ${fill(C.hair, `<ellipse cx="${cx}" cy="${cy + 28}" rx="15" ry="9"/>`)}
  `;
}
function geraldPortrait(mood) {
  return svg(400, 400, `
  ${fill(C.navy, '<path d="M70 400 Q90 300 200 290 Q310 300 330 400 Z"/>')}
  ${fill(C.sodium, '<path d="M250 330 L270 326 L272 346 L252 350 Z"/>')}
  ${ink('<path d="M70 400 Q90 300 200 290 Q310 300 330 400 M200 292 L200 400 M250 330 L270 326 L272 346 L252 350 Z"/>')}
  ${geraldHead(mood, 200, 200)}
  `, { bg: C.shadow, seed: 5 });
}

// Mortimer: mole night janitor, recognises everyone by their shoes.
function mortimerHead(mood, cx, cy) {
  return `
  ${fill(C.mole, `<ellipse cx="${cx}" cy="${cy}" rx="78" ry="70"/>`)}
  ${fill(C.pink, `<path d="M${cx - 18} ${cy + 18} Q${cx} ${cy + 6} ${cx + 18} ${cy + 18} Q${cx + 22} ${cy + 40} ${cx} ${cy + 44} Q${cx - 22} ${cy + 40} ${cx - 18} ${cy + 18} Z"/>`)}
  ${ink(`<ellipse cx="${cx}" cy="${cy}" rx="78" ry="70"/><circle cx="${cx - 30}" cy="${cy - 10}" r="18"/><circle cx="${cx + 30}" cy="${cy - 10}" r="18"/><path d="M${cx - 12} ${cy - 10} L${cx + 12} ${cy - 10}"/>
    <path d="${brows[mood](cx - 30, cx + 30, cy - 36)}"/><path d="${mouths[mood](cx, cy + 58)}"/>
    <path d="M${cx - 50} ${cy + 26} L${cx - 96} ${cy + 20} M${cx + 50} ${cy + 26} L${cx + 96} ${cy + 20}"/>`)}
  ${fill(C.line, `<circle cx="${cx - 30}" cy="${cy - 10}" r="${mood === 'sleepy' ? 1 : 3}"/><circle cx="${cx + 30}" cy="${cy - 10}" r="${mood === 'sleepy' ? 1 : 3}"/>`)}
  `;
}
function mortimerPortrait(mood) {
  return svg(400, 400, `
  ${fill('#2c5a5c', '<path d="M70 400 Q90 300 200 290 Q310 300 330 400 Z"/>')}
  ${ink('<path d="M70 400 Q90 300 200 290 Q310 300 330 400 M140 330 L140 400 M260 330 L260 400 M140 340 L260 340"/>')}
  ${text(200, 372, 'M.', 26, { color: C.paper, family: 'Permanent Marker, cursive' })}
  ${mortimerHead(mood, 200, 210)}
  `, { bg: C.shadow, seed: 6 });
}

const sprite = (body) => svg(420, 640, `${body}<ellipse cx="210" cy="630" rx="120" ry="10" fill="${C.deep}" opacity="0.8"/>`, { bg: null, frame: false });

function geraldSprite() {
  return sprite(`
  ${fill(C.navy, '<path d="M120 300 Q130 250 210 244 Q290 250 300 300 L320 520 L100 520 Z"/><path d="M130 520 L136 620 L196 620 L200 520 Z M220 520 L224 620 L284 620 L290 520 Z"/>')}
  ${fill(C.basset, '<path d="M100 320 Q70 420 100 480 L124 470 Q110 410 130 330 Z M320 320 Q350 420 320 480 L296 470 Q310 410 290 330 Z"/>')}
  ${fill(C.sodium, '<path d="M250 300 L272 296 L274 318 L252 322 Z"/>')}
  ${fill('#e8e2c0', '<rect x="300" y="430" width="30" height="60" rx="4"/>')}
  ${glow(C.sodium, '<path d="M330 440 L400 400 L400 520 L330 480 Z"/>', 0.4)}
  ${ink('<path d="M120 300 Q130 250 210 244 Q290 250 300 300 L320 520 L100 520 Z M210 250 L210 520 M100 520 L320 520 M130 520 L136 620 L196 620 L200 520 M220 520 L224 620 L284 620 L290 520"/><path d="M100 320 Q70 420 100 480 M320 320 Q350 420 320 480"/>')}
  ${geraldHead('neutral', 210, 170)}
  `);
}
function mortimerSprite() {
  return sprite(`
  ${fill('#2c5a5c', '<path d="M110 300 Q130 260 210 254 Q290 260 310 300 L320 560 L100 560 Z"/>')}
  ${fill(C.mole, '<path d="M120 560 L130 620 L190 620 L196 560 Z M224 560 L230 620 L290 620 L300 560 Z"/>')}
  ${fill(C.pink, '<ellipse cx="96" cy="430" rx="26" ry="20"/><ellipse cx="324" cy="430" rx="26" ry="20"/>')}
  ${ink('<path d="M110 300 Q130 260 210 254 Q290 260 310 300 L320 560 L100 560 Z M150 340 L150 560 M270 340 L270 560 M150 360 L270 360 M100 300 Q80 380 96 420 M320 300 Q340 380 324 420"/>')}
  ${text(210, 420, 'M.', 34, { color: C.paper, family: 'Permanent Marker, cursive' })}
  <!-- floor buffer -->
  ${ink('<path d="M340 420 L380 600"/>', 5, '#9aa6a2')}
  ${fill('#59625f', '<ellipse cx="384" cy="610" rx="40" ry="14"/>')}
  ${mortimerHead('neutral', 210, 190)}
  `);
}

// ---------------------------------------------------------------- photos (flash shots, 480x400)

const photo = (body, seed = 2) => svg(480, 400, body, { bg: '#1a2426', seed });

function photoBill() {
  return photo(`
  ${fill(C.wine, '<rect width="480" height="400"/>')}
  ${fill(C.paper, '<path d="M110 30 L370 20 L380 380 L120 390 Z"/>')}
  ${text(245, 70, 'LA DOLCE NOTTE', 22, { color: C.hair, extra: 'letter-spacing="2"' })}
  ${text(245, 96, 'TABLE 7 · 4 COVERS', 16, { color: C.hair })}
  ${text(140, 140, '4x NEGRONI ....... 48.00', 15, { color: C.hair, anchor: 'start' })}
  ${text(140, 166, '3x LINGUINE ...... 54.00', 15, { color: C.hair, anchor: 'start' })}
  ${text(140, 192, '4x LIMONCELLO .... 24.00', 15, { color: C.hair, anchor: 'start' })}
  ${text(140, 218, '1x TIRAMISU ....... 9.00', 15, { color: C.hair, anchor: 'start' })}
  ${text(140, 256, 'PAID · CARD · B. BULWORTH', 15, { color: C.hair, anchor: 'start' })}
  ${text(140, 282, '23:40', 15, { color: C.hair, anchor: 'start' })}
  ${hand(270, 340, 'grazie! - O.', 26, C.wine, 'middle', -4)}
  `);
}
function photoPhone() {
  return photo(`
  ${fill(C.hair, '<rect x="120" y="10" width="240" height="380" rx="26"/>')}
  ${fill('#20343a', '<rect x="136" y="40" width="208" height="320" rx="8"/>')}
  ${text(240, 66, '3%   02:41', 15, { color: C.exit })}
  ${fill('#3b6b70', '<rect x="150" y="90" width="180" height="70" rx="12"/>')}
  ${text(160, 112, 'Bea · Dinner Club', 13, { color: C.paper, anchor: 'start' })}
  ${text(160, 136, 'glad u got home', 15, { color: C.paper, anchor: 'start' })}
  ${text(160, 154, 'safe!! 🚕 x', 15, { color: C.paper, anchor: 'start' })}
  ${fill('#6b4a3c', '<rect x="150" y="186" width="180" height="70" rx="12"/>')}
  ${text(160, 208, 'Dot · 02:14', 13, { color: C.paper, anchor: 'start' })}
  ${text(160, 232, "ur door's still", 15, { color: C.paper, anchor: 'start' })}
  ${text(160, 250, 'open?? u ok??', 15, { color: C.paper, anchor: 'start' })}
  ${text(240, 300, '2 missed calls: Dot', 13, { color: '#9fb0aa' })}
  `);
}
function photoClock() {
  return photo(`
  ${fill(C.shadow, '<rect width="480" height="400"/>')}
  ${fill(C.paper, '<circle cx="240" cy="200" r="150"/>')}
  ${ink('<circle cx="240" cy="200" r="150"/><path d="M240 200 L240 90 M240 200 L300 236"/>', 6, C.hair)}
  ${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<circle cx="${240 + Math.sin(a) * 130}" cy="${200 - Math.cos(a) * 130}" r="5" fill="${C.hair}"/>`; }).join('')}
  ${hand(240, 380, '2:41 am. opens at 9.', 26, C.sodium)}
  `);
}
function photoChecklist() {
  return photo(`
  ${fill('#3b2a22', '<rect width="480" height="400"/>')}
  ${fill(C.paper, '<path d="M90 20 L400 30 L390 390 L80 380 Z"/>')}
  ${text(240, 64, 'CLOSING CHECKLIST', 20, { color: C.hair, extra: 'letter-spacing="2"' })}
  ${['Candles out', 'Ovens off', 'Till counted', 'All guests out', 'Lights off'].map((s, i) =>
    `${text(150, 120 + i * 50, s, 18, { color: C.hair, anchor: 'start' })}<rect x="112" y="${102 + i * 50}" width="22" height="22" fill="none" stroke="${C.hair}" stroke-width="2"/>`).join('')}
  ${[0, 2, 3].map((i) => `<path d="M114 ${112 + i * 50} L124 ${122 + i * 50} L142 ${96 + i * 50}" fill="none" stroke="${C.wine}" stroke-width="4" stroke-linecap="round"/>`).join('')}
  ${hand(330, 300, '(with a flourish)', 16, C.wine, 'middle', -6)}
  ${hand(240, 370, 'signed: O.', 26, C.wine)}
  `);
}
function photoTablecloth() {
  return photo(`
  ${fill('url(#chk)', '<rect width="480" height="400"/>')}
  ${fill(C.deep, '<path d="M0 260 Q240 220 480 270 L480 400 L0 400 Z"/>', 'opacity="0.8"')}
  ${fill(C.fur, Array.from({ length: 40 }, (_, i) => `<ellipse cx="${30 + (i * 53) % 420}" cy="${290 + (i * 17) % 60}" rx="9" ry="2.5" transform="rotate(${(i * 37) % 180} ${30 + (i * 53) % 420} ${290 + (i * 17) % 60})"/>`).join(''))}
  ${hand(240, 380, 'my fur. lots of it. underneath.', 24, C.sodium)}
  `);
}
function photoMortimer() {
  return photo(`
  ${fill('#2c5a5c', '<rect width="480" height="400"/>')}
  ${fill(C.paper, '<path d="M200 220 L300 210 L310 330 L210 340 Z"/>')}
  ${fill(C.wine, '<path d="M196 216 L210 214 L220 344 L206 346 Z"/>')}
  ${hand(258, 270, 'Dear', 20, C.wine, 'middle', -6)}
  ${hand(258, 296, 'Diary...', 20, C.wine, 'middle', -6)}
  ${ink('<path d="M150 200 L350 190 L360 360 L160 370 Z"/>', 3)}
  ${hand(240, 50, 'stuffed in his apron pocket', 24, C.sodium)}
  `);
}
function photoGerald() {
  return photo(`
  ${fill(C.basset, '<ellipse cx="240" cy="220" rx="200" ry="200"/>')}
  ${Array.from({ length: 3 }, (_, r) => Array.from({ length: 6 }, (_, c) => `<rect x="${110 + c * 46 + r * 10}" y="${150 + r * 46}" width="38" height="38" rx="5" fill="none" stroke="#7a5536" stroke-width="3"/>`).join('')).join('')}
  ${text(140, 182, 'Q', 18, { color: '#7a5536' })}${text(186, 182, 'W', 18, { color: '#7a5536' })}${text(232, 182, 'E', 18, { color: '#7a5536' })}
  ${hand(240, 380, 'a keyboard, printed on his cheek', 24, C.sodium)}
  `);
}

function photoFootprints() {
  return photo(`
  ${fill('#24484a', '<rect width="480" height="400"/>')}
  ${glow('#9fe0e8', '<ellipse cx="240" cy="200" rx="260" ry="120"/>', 0.18)}
  ${Array.from({ length: 6 }, (_, i) => { const x = 60 + i * 70, y = 340 - i * 56; return `<ellipse cx="${x + (i % 2 ? 22 : 0)}" cy="${y}" rx="11" ry="40" transform="rotate(48 ${x} ${y})" fill="${C.paper}" opacity="0.8"/>`; }).join('')}
  ${hand(300, 380, 'long. thin. towards the loading dock.', 22, C.sodium)}
  `);
}

// Cold-open photos from the dinner: blurry, overexposed, warm.
function dinnerPhoto(n) {
  const people = [
    `<ellipse cx="140" cy="200" rx="60" ry="64" fill="#8c7a6b"/><ellipse cx="340" cy="190" rx="54" ry="60" fill="#d9cfc6"/>`,
    `<ellipse cx="240" cy="190" rx="70" ry="66" fill="${C.fur}"/><path d="M180 140 L200 80 L230 130 Z M250 130 L280 80 L300 140 Z" fill="${C.fur}"/>`,
    `<ellipse cx="160" cy="210" rx="56" ry="56" fill="#6e5a48"/><ellipse cx="320" cy="200" rx="60" ry="64" fill="#8c7a6b"/>`,
  ][n];
  return photo(`
  ${fill('#4a2a20', '<rect width="480" height="400"/>')}
  ${glow(C.lamp, '<circle cx="380" cy="80" r="40"/><circle cx="90" cy="70" r="24"/>', 0.9)}
  <g filter="url(#blur)">${people}
  <path d="M120 300 L360 300 L400 400 L80 400 Z" fill="${C.wine2}"/>
  <path d="M200 260 L210 300 M280 250 L272 300" stroke="${C.paper}" stroke-width="8"/></g>
  ${glow('#fff3dc', '<rect width="480" height="400"/>', 0.12)}
  `, 20 + n);
}

// ---------------------------------------------------------------- write

const files = {
  'backgrounds/trattoria.svg': trattoria(),
  'backgrounds/mall-entrance.svg': mallEntrance(false),
  'backgrounds/mall-entrance-dark.svg': mallEntrance(true),
  'backgrounds/food-court.svg': foodCourt(),
  'characters/gerald.svg': geraldSprite(),
  'characters/mortimer.svg': mortimerSprite(),
  'photos/bill.svg': photoBill(),
  'photos/phone.svg': photoPhone(),
  'photos/clock.svg': photoClock(),
  'photos/checklist.svg': photoChecklist(),
  'photos/tablecloth.svg': photoTablecloth(),
  'photos/mortimer-apron.svg': photoMortimer(),
  'photos/gerald-cheek.svg': photoGerald(),
  'photos/footprints.svg': photoFootprints(),
  'photos/dinner-1.svg': dinnerPhoto(0),
  'photos/dinner-2.svg': dinnerPhoto(1),
  'photos/dinner-3.svg': dinnerPhoto(2),
};
for (const mood of ['neutral', 'worried', 'smug']) files[`characters/tabby-${mood}.svg`] = tabbyPortrait(mood);
for (const mood of ['neutral', 'sleepy', 'nervous']) files[`characters/gerald-${mood}.svg`] = geraldPortrait(mood);
for (const mood of ['neutral', 'nervous', 'proud']) files[`characters/mortimer-${mood}.svg`] = mortimerPortrait(mood);

for (const [rel, content] of Object.entries(files)) {
  const out = join(root, rel);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, content);
}
console.log(`wrote ${Object.keys(files).length} placeholder files to public/art/`);
