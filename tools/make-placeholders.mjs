// Draws the few pictures that don't have generated art yet, in the same
// rough-grain style (flat grainy shapes, warm offset outline, night palette).
//
// To replace one, drop a new file at the same path (or point its key at a
// new file in src/content/art.ts). This script overwrites only these files.
//
// Run: npm run art:placeholders

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'art');

const C = {
  ink: '#2a1d16', rim: '#e0762b', paper: '#efe2c4', saucer: '#d9d2bf', phone: '#1c1714',
  screen: '#f0a646', fur: '#a8774d', fur2: '#7a5536', night: '#1f3b3d',
};

const defs = `
<defs>
  <filter id="r" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="5"/>
    <feDisplacementMap in="SourceGraphic" scale="3"/>
  </filter>
  <filter id="n"><feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="1" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="discrete" tableValues="0 1"/></feComponentTransfer></filter>
  <filter id="g" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="8"/></filter>
</defs>`;

const svg = (w, h, body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
${defs}
${bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ''}
<g filter="url(#r)">${body}</g>
<rect width="${w}" height="${h}" filter="url(#n)" opacity="0.12" style="mix-blend-mode:overlay"/>
</svg>
`;
// A flat shape with the rough orange offset outline of the Tabby designs.
const shape = (d, fill) =>
  `<path d="${d}" fill="none" stroke="${C.rim}" stroke-width="3" opacity="0.7" transform="translate(2 1.5)"/>` +
  `<path d="${d}" fill="${fill}" stroke="${C.ink}" stroke-width="2"/>`;

// Props sit on the table in the Trattoria background (about 90x50 px in game).
const propBill = () => svg(180, 100, `
  ${shape('M10 70 Q90 50 170 70 Q90 96 10 70 Z', C.saucer)}
  ${shape('M50 18 L126 10 L134 64 L58 72 Z', C.paper)}
  <path d="M64 30 L118 25 M66 40 L120 35 M68 50 L106 46" stroke="${C.ink}" stroke-width="2" opacity="0.6"/>
`);
const propPhone = () => svg(140, 80, `
  <ellipse cx="70" cy="42" rx="60" ry="24" fill="${C.screen}" opacity="0.5" filter="url(#g)"/>
  ${shape('M18 30 L112 18 L122 48 L28 62 Z', C.phone)}
  <path d="M30 34 L106 24 L113 45 L37 56 Z" fill="${C.screen}" opacity="0.9"/>
`);

// Flash photo of Gerald's cheek, keyboard keys pressed into it (480x400).
const photoGeraldCheek = () => svg(480, 400, `
  <ellipse cx="240" cy="210" rx="230" ry="220" fill="${C.fur}"/>
  ${Array.from({ length: 3 }, (_, r) => Array.from({ length: 6 }, (_, c) =>
    `<rect x="${100 + c * 48 + r * 12}" y="${130 + r * 48}" width="40" height="40" rx="6" fill="none" stroke="${C.fur2}" stroke-width="4"/>`).join('')).join('')}
  <text x="120" y="160" fill="${C.fur2}" font-family="Courier New, monospace" font-size="20">Q</text>
  <text x="168" y="160" fill="${C.fur2}" font-family="Courier New, monospace" font-size="20">W</text>
  <text x="216" y="160" fill="${C.fur2}" font-family="Courier New, monospace" font-size="20">E</text>
  <rect width="480" height="400" fill="#fff7e6" opacity="0.18"/>
`, C.night);

const files = {
  'props/bill.svg': propBill(),
  'props/phone.svg': propPhone(),
  'photos/gerald-cheek.svg': photoGeraldCheek(),
};
for (const [rel, content] of Object.entries(files)) {
  const out = join(root, rel);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, content);
}
console.log(`wrote ${Object.keys(files).length} placeholder files to public/art/`);
