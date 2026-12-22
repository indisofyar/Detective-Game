// Draws stand-in art for the two contained stores (Dead Cute and the sports
// store) at the exact paths and pixel sizes the game loads, so both rooms can be
// played before their paintings land. A painting replaces one of these by being
// saved over it: same path, same size, no code change.
//
//   node tools/make-store-placeholders.mjs            draws only the missing files
//   node tools/make-store-placeholders.mjs --force    redraws all, OVER ANY PAINTINGS
//   node tools/make-store-placeholders.mjs --list     prints every path and size
//
// Needs Playwright, like the browser tests.

import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

const C = {
  ink: '#312a42', cream: '#fbf5e8', paper: '#f5ecdc', slate: '#6f7c9e', mustard: '#eab445',
  terra: '#d96342', blush: '#eb8aa8', plum: '#4a3f63', night: '#2b2539', violet: '#9a6fd0', lilac: '#cbb2ee',
  sage: '#9dbdb2', wood: '#c08a55',
};

// ---------------------------------------------------------------- geometry
// Same floor as src/ui/room3d.ts: (u, v) in 0..1 to 1280x720 stage px.
const HW = 493;
const HH = 165;
const SLOPE = HH / HW;
const at = (u, v, h = 0) => [640 + (u - v) * HW, 325 + (u + v) * HH - h];
const pts = (...p) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const poly = (p, fill, sw = 2, stroke = C.ink) => `<polygon points="${pts(...p)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const line = (a, b, stroke = C.ink, sw = 2) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>`;
const path = (d, fill = 'none', sw = 3, stroke = C.ink) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
const ell = (x, y, rx, ry, fill, sw = 3, stroke = C.ink) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const text = (x, y, size, s, fill, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" ${extra}>${s}</text>`;
/** Draws face-on content on a wall; its origin is the floor line at u (right wall) or v (left wall). y goes up as negative. */
const onRight = (u, body) => `<g transform="matrix(1 ${SLOPE} 0 1 ${at(u, 0).join(' ')})">${body}</g>`;
const onLeft = (v, body) => `<g transform="matrix(1 ${-SLOPE} 0 1 ${at(0, v).join(' ')})">${body}</g>`;
const rect = (x, y, w, h, fill, sw = 2, stroke = C.ink) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;

/** An upright box on the footprint u0..u1, v0..v1, from height h0 to h1. */
function box(u0, u1, v0, v1, h0, h1, [front, side, top], sw = 2) {
  return (
    poly([at(u0, v1, h0), at(u1, v1, h0), at(u1, v1, h1), at(u0, v1, h1)], front, sw) +
    poly([at(u1, v1, h0), at(u1, v0, h0), at(u1, v0, h1), at(u1, v1, h1)], side, sw) +
    poly([at(u0, v1, h1), at(u1, v1, h1), at(u1, v0, h1), at(u0, v0, h1)], top, sw)
  );
}

// ---------------------------------------------------------------- room plates
const WALL = 262;

function plate({ left, right, skirt, floor, tile, trim, edge }, body) {
  let s = `<rect width="1280" height="720" fill="${C.paper}"/>`;
  s += poly([at(0, 1.02, -14), at(1, 1, -14), at(1.02, 0, -14), at(1.02, 0, WALL + 8), at(0, 0, WALL + 14), at(0, 1.02, WALL + 8)], edge, 3);
  s += poly([at(0, 0), at(0, 1), at(0, 1, WALL), at(0, 0, WALL)], left);
  s += poly([at(0, 0), at(1, 0), at(1, 0, WALL), at(0, 0, WALL)], right);
  s += poly([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], floor);
  for (let i = 1; i < 6; i++) s += line(at(i / 6, 0), at(i / 6, 1), tile, 1.6) + line(at(0, i / 6), at(1, i / 6), tile, 1.6);
  s += poly([at(0, 0), at(0, 1), at(0, 1, 16), at(0, 0, 16)], skirt, 1.6) + poly([at(0, 0), at(1, 0), at(1, 0, 16), at(0, 0, 16)], skirt, 1.6);
  s += line(at(0, 1, WALL), at(0, 0, WALL), trim, 9) + line(at(0, 0, WALL), at(1, 0, WALL), trim, 9);
  return s + body;
}

/** The way out to the mall: in the same place on the right wall in both stores. */
const doorway = (frame) => onRight(0.8, rect(-6, -170, 88, 170, frame) + rect(3, -160, 70, 160, '#23203a') + path('M3 0 L30 -26 L73 -26', 'none', 1.5, '#4a5580'));

function deadCute() {
  let s = '';
  // Neon sign
  s += onRight(0.24, rect(0, -238, 250, 62, C.night, 3) + text(125, -193, 40, 'DEAD CUTE', C.lilac, `stroke="${C.violet}" stroke-width="1.6" letter-spacing="2"`));
  // Pegboard of studded belts and stripy arm warmers, then gig posters
  let peg = rect(0, -190, 148, 122, C.plum, 2.5);
  for (let i = 0; i < 3; i++) {
    const x = 18 + i * 22;
    peg += rect(x, -178, 10, 98, '#191522', 1.6);
    for (let k = 0; k < 6; k++) peg += `<circle cx="${x + 5}" cy="${-170 + k * 16}" r="2.4" fill="${C.cream}"/>`;
  }
  for (let i = 0; i < 2; i++) {
    const x = 88 + i * 28;
    peg += rect(x, -176, 18, 86, C.night, 1.6);
    for (let k = 0; k < 5; k++) peg += rect(x, -170 + k * 17, 18, 8, i ? C.blush : C.violet, 0.8);
  }
  s += onLeft(0.86, peg);
  s += onLeft(0.5, rect(0, -196, 62, 88, C.violet) + ell(31, -158, 17, 15, C.cream, 2) + ell(25, -160, 4, 5, C.ink, 0) + ell(37, -160, 4, 5, C.ink, 0) + rect(12, -132, 38, 10, C.ink, 0));
  s += onLeft(0.33, rect(0, -206, 58, 82, C.blush) + path('M29 -142 C-4 -166 14 -196 29 -178 C44 -196 62 -166 29 -142Z', C.night, 2) + path('M29 -178 L23 -166 L34 -160 L27 -148', 'none', 2, C.blush));
  s += doorway(C.slate);
  return plate({ left: '#3c3452', right: '#453c5e', skirt: '#241f33', floor: '#8c84a3', tile: '#6b6385', trim: C.slate, edge: '#241f33' }, s);
}

function sportsStore() {
  let s = '';
// On the left wall: Freya and her ladder stand in front of the right one
  s += onLeft(0.6, rect(0, -244, 250, 46, C.mustard, 3) + text(125, -210, 34, 'SPORTS', C.cream, `stroke="${C.ink}" stroke-width="1" letter-spacing="8"`));
  // Shelves of identical shoe boxes, one perfect row after another
  const cols = [C.terra, C.sage, C.mustard];
  let sh = '';
  for (let r = 0; r < 3; r++) {
    const y = -170 + r * 50;
    for (let i = 0; i < 9; i++) sh += rect(4 + i * 30, y + 10, 27, 26, cols[r], 1.6) + rect(4 + i * 30, y + 10, 27, 7, C.cream, 1.4);
    sh += rect(0, y + 36, 274, 7, C.wood, 1.8);
  }
  s += onRight(0.17, sh);
  // Left wall: rackets, bats and a framed "tidy" pitch diagram
  let gear = rect(0, -200, 170, 128, '#e3ecea', 2.5);
  for (let i = 0; i < 3; i++) gear += ell(30 + i * 40, -164, 15, 20, C.cream, 3, C.terra) + rect(27 + i * 40, -144, 6, 46, C.wood, 1.6);
  for (let i = 0; i < 2; i++) gear += rect(138 + i * 14, -186, 8, 90, C.wood, 1.6);
  s += onLeft(0.96, gear);
  s += onLeft(0.4, `<g transform="translate(0 38)">` + rect(0, -196, 104, 76, C.sage, 3) + ell(52, -158, 14, 14, 'none', 2, C.cream) + line([52, -196], [52, -120], C.cream, 2) + rect(0, -172, 14, 28, 'none', 2, C.cream) + rect(90, -172, 14, 28, 'none', 2, C.cream) + '</g>');
  s += doorway(C.slate);
  return plate({ left: '#cfe0df', right: '#dbe8e4', skirt: C.cream, floor: '#f1e6cf', tile: '#d8c7a6', trim: C.cream, edge: C.slate }, s);
}

// ---------------------------------------------------------------- props
// Each prop fills its image edge to edge: the footprint's left corner touches the
// left edge, its right corner the right edge, its front corner the bottom edge.
const PX = 3; // image px per stage px

function prop(du, dv, tall, body) {
  const w = (du + dv) * HW;
  const h = (du + dv) * HH + tall;
  const [lx] = at(0, dv);
  const [, by] = at(du, dv);
  return { w: Math.round(w * PX), h: Math.round(h * PX), art: `<g transform="scale(${PX}) translate(${-lx} ${h - by})">${body}</g>` };
}

function djDeck() {
  const [u, v] = [0.32, 0.12];
  let s = box(0, u, 0, v, 0, 62, ['#372f4c', '#2b2539', C.plum]);
  // Front panel: a row of lights and a heart
  for (let i = 0; i < 6; i++) {
    const [x, y] = at(0.03 + i * 0.052, v, 46);
    s += ell(x, y, 5, 5, [C.violet, C.blush, C.mustard][i % 3], 1.4);
  }
  const [hx, hy] = at(u / 2, v, 24);
  s += path(`M${hx} ${hy + 10} c-22 -15 -10 -29 0 -17 c10 -12 22 2 0 17Z`, C.blush, 1.6);
  for (const cu of [0.07, 0.25]) {
    const [x, y] = at(cu, v / 2, 66);
    s += ell(x, y, 25, 11, C.night, 1.8) + ell(x, y, 8, 3.6, C.violet, 1.2) + line([x + 20, y - 9], [x + 7, y - 1], C.cream, 2);
  }
  s += box(0.135, 0.185, 0.02, 0.1, 62, 70, [C.slate, '#56618a', C.cream], 1.4);
  return prop(u, v, 63, s);
}

function rack() {
  const [u, v] = [0.26, 0.1];
  const m = v / 2;
  let s = '';
  for (const e of [0.012, u - 0.012]) s += line(at(e, 0), at(e, v), C.slate, 4) + line(at(e, m), at(e, m, 112), C.slate, 4);
  s += line(at(0, m, 112), at(u, m, 112), C.slate, 5);
  const cols = [C.night, '#3a3352', '#241f33', C.plum];
  for (let i = 0; i < 9; i++) {
    const c = 0.03 + i * 0.024;
    const [x, y] = at(c, m, 108);
    s += path(`M${x - 11} ${y + 7} L${x} ${y} L${x + 13} ${y + 11} L${x + 14} ${y + 74} L${x - 11} ${y + 66} Z`, cols[i % 4], 1.6);
  }
  const [x, y] = at(0.222, m, 62);
  s += path(`M${x} ${y + 12} c-13 -9 -6 -18 0 -10 c6 -8 13 1 0 10Z`, C.violet, 1.2);
  return prop(u, v, 106.5, s);
}

function danceFloor() {
  const d = 0.36;
  let s = '';
  const cols = [C.violet, C.plum, C.blush, '#5a4d80'];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const [a, b, g] = [(i * d) / 4, (j * d) / 4, d / 4];
    s += poly([at(a, b), at(a + g, b), at(a + g, b + g), at(a, b + g)], cols[(i * 2 + j) % 4], 2.2);
  }
  return prop(d, d, 0, s);
}

const BOX = ['#d96342', '#b9502f', '#e88a68'];
const LID = [C.cream, '#e2d6bd', '#fffaf0'];
const shoeBoxAt = (u, v, h, su = 0.056, sv = 0.056, bh = 19) => box(u, u + su, v, v + sv, h, h + bh - 6, BOX, 1.3) + box(u - 0.002, u + su + 0.002, v - 0.002, v + sv + 0.002, h + bh - 6, h + bh, LID, 1.3);

function pyramid() {
  // Four square layers; the single box on top is its own picture (prop.shoe-box) so it can be nudged.
  const d = 0.3;
  let s = '';
  for (let k = 0; k < 4; k++) {
    const n = 5 - k;
    const off = (d - n * 0.06) / 2;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += shoeBoxAt(off + i * 0.06 + 0.002, off + j * 0.06 + 0.002, k * 21, 0.056, 0.056, 21);
  }
  return prop(d, d, 55, s);
}

const shoeBox = () => prop(0.06, 0.06, 21, shoeBoxAt(0.002, 0.002, 0, 0.056, 0.056, 21));

function baskets() {
  const [u, v] = [0.13, 0.3];
  let s = '';
  const ball = (x, y, k) => ell(x, y, 13, 13, [C.terra, C.cream][k], 1.6) + (k ? path(`M${x - 5} ${y - 3} L${x} ${y - 7} L${x + 5} ${y - 3} L${x + 3} ${y + 4} L${x - 3} ${y + 4}Z`, C.ink, 0.8) : path(`M${x - 13} ${y} H${x + 13} M${x} ${y - 13} V${y + 13}`, 'none', 1.2));
  for (let k = 0; k < 2; k++) {
    const v0 = k * 0.16;
    const v1 = v0 + 0.14;
    s += box(0, u, v0, v1, 0, 44, ['#8fa3c6', '#7488ae', C.plum], 1.8);
    for (const [bu, bv] of [[0.035, 0.035], [0.09, 0.035], [0.035, 0.095], [0.09, 0.095]]) s += ball(...at(bu, v0 + bv, 52), k);
    for (let i = 1; i < 5; i++) s += line(at((i * u) / 5, v1, 2), at((i * u) / 5, v1, 42), C.cream, 1.3) + line(at(u, v0 + (i * 0.14) / 5, 2), at(u, v0 + (i * 0.14) / 5, 42), C.cream, 1.3);
  }
  return prop(u, v, 54.5, s);
}

function ladder() {
  // A wooden stepladder. Freya's feet land on the third step up (see FREYA_STEP in src/ui/stores3d.ts).
  let s = line([74, 204], [58, 14], '#8d6238', 6) + line([34, 196], [40, 14], '#8d6238', 6);
  s += line([12, 214], [32, 10], C.ink, 9) + line([12, 214], [32, 10], C.wood, 6) + line([92, 222], [66, 14], C.ink, 9) + line([92, 222], [66, 14], C.wood, 6);
  for (let i = 0; i < 6; i++) {
    const k = i / 6;
    const y = 186 - k * 172;
    s += poly([[14 + k * 18, y], [88 - k * 21, y + 6], [90 - k * 21, y + 13], [13 + k * 18, y + 7]], '#d9a66f', 1.6);
  }
  // Spirit level, ruler and the little notebook of measurements, on the lower steps
  s += rect(26, 146, 44, 8, C.mustard, 1.4) + ell(48, 150, 5, 2.4, '#bfe6c8', 1);
  s += poly([[30, 166], [54, 168], [56, 184], [31, 182]], C.cream, 1.4) + line([35, 172], [50, 173], C.slate, 1.2) + line([35, 177], [48, 178], C.slate, 1.2);
  s += poly([[60, 168], [84, 170], [84, 175], [60, 173]], C.terra, 1.2);
  return { w: 90 * PX, h: 222 * PX, art: `<g transform="scale(${PX}) translate(-7 -5)">${s}</g>` };
}

// ---------------------------------------------------------------- characters
const eye = (x, y, r, look = 0) => ell(x, y, r, r * 1.08, '#fffdf6', 2) + `<circle cx="${x + look}" cy="${y + 1}" r="${r * 0.56}" fill="${C.ink}"/><circle cx="${x + look - r * 0.2}" cy="${y - r * 0.25}" r="${r * 0.17}" fill="#fff"/>`;

/** Zoe the echidna. Head centred on 0,0, about 150 across with the spines. */
function zoeHead(mood) {
  let s = '';
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 15; i++) {
    const a = Math.PI * (0.93 + (i / 14) * 1.14);
    const r1 = ring ? 72 : 84;
    const w = 0.13;
    const p = (ang, r) => [Math.cos(ang) * r, Math.sin(ang) * r];
    s += poly([p(a - w, 48), p(a + (ring ? 0.05 : 0), r1), p(a + w, 48)], ring ? '#8a6348' : '#e6cfa4', 1.8);
  }
  s += ell(0, 4, 56, 50, '#a87d5c', 3);
  s += ell(0, 18, 36, 28, '#d9b48c', 0);
  // Beak: long and thin, off to the left
  s += path('M-4 12 C-34 12 -62 22 -80 34 C-64 42 -34 40 -6 32 C6 28 6 14 -4 12 Z', '#8a6348', 2.6) + ell(-72, 33, 2.4, 1.8, C.ink, 0);
  s += eye(-20, -4, 11, mood === 'sheepish' ? 3 : -2);
  if (mood === 'excited') s += path('M-26 44 C-14 62 14 60 20 40 Z', '#7c2f3f', 2.6);
  else if (mood === 'sheepish') s += path('M-16 46 C-8 42 2 50 12 44', 'none', 3);
  else s += path('M-20 42 C-8 54 10 52 18 40', 'none', 3);
  // The fringe: one big sweep over the right eye, clearly cut in the dark
  s += path('M-42 -30 C-30 -62 34 -66 54 -22 C60 2 58 22 50 34 L44 20 L38 36 L30 18 L22 28 C20 4 4 -14 -14 -18 L-20 -26 L-28 -18 Z', '#241f33', 2.6);
  s += path('M4 -48 C28 -44 42 -20 44 8', 'none', 7, C.violet);
  s += ell(38, 30, 8, 5, C.blush, 0) + ell(-40, 14, 7, 4, C.blush, 0);
  if (mood === 'sheepish') s += path('M-32 -20 L-14 -25', 'none', 3);
  else s += path(mood === 'excited' ? 'M-34 -23 Q-22 -34 -10 -26' : 'M-32 -20 Q-22 -27 -11 -21', 'none', 3);
  return s;
}
const phones = `${path('M-34 0 C-40 26 40 26 34 0', 'none', 9)}${path('M-34 0 C-40 26 40 26 34 0', 'none', 5, C.violet)}${ell(-35, 0, 9, 13, C.night, 2.4)}${ell(35, 0, 9, 13, C.night, 2.4)}`;

function zoeSprite() {
  let s = '';
  for (let i = 0; i < 6; i++) s += poly([[176, 210 + i * 14], [214 - i * 3, 212 + i * 17], [172, 226 + i * 14]], i % 2 ? '#e6cfa4' : '#8a6348', 1.8);
  s += rect(98, 300, 26, 50, '#241f33', 2.6) + rect(140, 300, 26, 50, '#241f33', 2.6);
  s += path('M90 366 V344 H126 V366 Z', C.plum, 2.6) + path('M138 366 V344 H174 V366 Z', C.plum, 2.6);
  s += path('M88 192 C104 180 160 180 176 192 L182 272 H82 Z', C.night, 3);
  s += path('M80 268 H184 L194 314 H70 Z', C.plum, 3) + rect(80, 264, 104, 12, '#191522', 2);
  for (let i = 0; i < 8; i++) s += `<circle cx="${88 + i * 13}" cy="270" r="2.8" fill="${C.cream}"/>`;
  s += path('M132 240 c-22 -15 -10 -28 0 -16 c10 -12 22 1 0 16Z', C.blush, 1.8);
  // Arms up over the decks, in stripy arm warmers
  for (const m of [1, -1]) {
    s += `<g transform="translate(132 0) scale(${m} 1)">${path('M42 200 C66 214 72 232 66 252', 'none', 25)}${path('M42 200 C66 214 72 232 66 252', 'none', 20, C.night)}${path('M42 200 C66 214 72 232 66 252', 'none', 20, C.violet).replace('/>', ' stroke-dasharray="7 9"/>').replace('stroke-linecap="round"', 'stroke-linecap="butt"')}${ell(65, 258, 11, 10, '#d9b48c', 2.4)}</g>`;
  }
  s += `<g transform="translate(132 126)">${zoeHead('neutral')}</g><g transform="translate(132 190)">${phones}</g>`;
  return { w: 264, h: 380, sticker: true, art: s };
}

function zoePortrait(mood) {
  const s = path('M34 360 C40 290 84 262 135 262 C186 262 230 290 236 360 Z', C.night, 3.4) + path('M135 346 c-24 -16 -11 -31 0 -18 c11 -13 24 2 0 18Z', C.blush, 2) +
    `<g transform="translate(138 172) scale(1.46)">${zoeHead(mood)}</g><g transform="translate(135 270) scale(1.5)">${phones}</g>`;
  return { w: 270, h: 360, art: s };
}

/** Freya the heron. Head centred on 0,0; beak to the left. */
function freyaHead(mood) {
  let s = path('M14 -20 C40 -34 62 -26 84 -8 C62 -12 46 -8 26 -2 Z', '#4a5a7c', 2.4); // crest
  s += ell(0, 0, 32, 27, '#e9edf3', 2.8);
  s += path('M-16 -22 C0 -32 26 -26 32 -6 C16 -14 0 -16 -20 -12 Z', '#4a5a7c', 2);
  if (mood === 'startled') s += path('M-26 -4 L-94 -6 L-28 6 Z', C.mustard, 2.4) + path('M-27 8 L-84 18 L-22 16 Z', '#d99a34', 2.4);
  else s += path('M-26 -4 C-52 -4 -80 4 -98 12 C-74 14 -46 16 -24 13 Z', C.mustard, 2.4) + path(mood === 'distressed' ? 'M-90 11 C-62 5 -44 7 -26 9' : 'M-90 11 C-62 9 -44 7 -26 3', 'none', 1.8);
  s += eye(-10, -1, mood === 'startled' ? 9.5 : 7.5, mood === 'neutral' ? -1.5 : 0);
  if (mood === 'distressed') s += path('M-20 -10 L-4 -16', 'none', 2.6);
  else if (mood === 'startled') s += path('M-20 -15 Q-10 -21 0 -16', 'none', 2.6);
  else s += path('M-18 -8 Q-9 -13 1 -8', 'none', 2.6) + path('M1 -3 L6 -6', 'none', 1.8);
  s += ell(8, 11, 6, 3.6, C.blush, 0);
  return s;
}
const scarf = (k = 1) => `<g transform="scale(${k})">${path('M-30 -8 C-14 4 18 4 32 -8 L36 12 C16 26 -16 26 -34 12 Z', C.blush, 2.6)}${path('M14 14 L38 58 L20 62 L6 20 Z', C.blush, 2.6)}${path('M-20 6 L-14 14 M0 10 L4 18 M20 4 L24 12 M20 34 L28 32 M24 48 L32 46', 'none', 2.4, C.cream)}</g>`;

function freyaSprite() {
  let s = '';
  for (const x of [98, 128]) s += path(`M${x} 318 V396`, 'none', 9) + path(`M${x} 318 V396`, 'none', 5, C.mustard) + path(`M${x - 22} 402 L${x} 392 L${x + 14} 402 Z`, C.mustard, 2.4);
  s += path('M74 210 C94 190 134 190 150 214 L160 300 C130 312 92 312 66 300 Z', C.cream, 3); // polo
  s += path('M64 290 C96 304 130 304 162 290 L172 334 C132 346 94 346 54 334 Z', '#5d7ea6', 3) + path('M90 300 L84 340 M112 302 V343 M136 300 L143 340', 'none', 1.8);
  s += path('M150 216 C184 236 186 286 166 322 C156 300 146 268 144 232 Z', '#9fb0c9', 3) + path('M164 250 L168 300 M156 244 L158 290', 'none', 1.8);
  s += path('M100 206 C92 170 128 140 116 92 L92 92 C100 134 70 168 80 206 Z', '#e9edf3', 3); // neck
  // Wing out front, holding the ruler
  s += poly([[8, 226], [66, 208], [69, 218], [11, 237]], C.mustard, 2.2);
  for (let i = 0; i < 6; i++) s += line([16 + i * 9, 226 - i * 2.8], [17.5 + i * 9, 231 - i * 2.8], C.ink, 1.3);
  s += path('M84 220 C66 244 54 236 44 218 L38 228 C42 262 70 272 94 252 Z', '#9fb0c9', 2.8);
  s += `<g transform="translate(110 70)">${freyaHead('neutral')}</g><g transform="translate(98 198) scale(0.8)">${scarf()}</g>`;
  s += rect(120, 232, 20, 13, C.terra, 1.8);
  return { w: 220, h: 410, sticker: true, art: s };
}

function freyaPortrait(mood) {
  const s = path('M46 360 C54 306 100 284 146 284 C196 284 240 306 250 360 Z', C.cream, 3.4) + path('M196 292 C240 306 262 330 262 360 L214 360 Z', '#9fb0c9', 3) +
    path('M122 292 C112 236 146 196 142 130 L198 130 C202 196 176 240 184 292 Z', '#e9edf3', 3.4) +
    `<g transform="translate(168 104) scale(1.58)">${freyaHead(mood)}</g><g transform="translate(152 286) scale(1.35)">${scarf()}</g>`;
  return { w: 310, h: 360, art: s };
}

// ---------------------------------------------------------------- output
const bg = (body) => ({ w: 1344, h: 756, art: `<g transform="scale(1.05)">${body}</g>` });

const files = {
  'art/backgrounds/dead-cute.jpg': () => bg(deadCute()),
  'art/backgrounds/sports-store.jpg': () => bg(sportsStore()),
  'art/b3/dj-deck.png': djDeck,
  'art/b3/dance-floor.png': danceFloor,
  'art/b3/clothes-rack.png': rack,
  'art/b3/shoe-pyramid.png': pyramid,
  'art/b3/shoe-box.png': shoeBox,
  'art/b3/store-ladder.png': ladder,
  'art/b3/ball-baskets.png': baskets,
  'art/characters/zoe.png': zoeSprite,
  'art/characters/zoe-neutral.png': () => zoePortrait('neutral'),
  'art/characters/zoe-excited.png': () => zoePortrait('excited'),
  'art/characters/zoe-sheepish.png': () => zoePortrait('sheepish'),
  'art/characters/freya.png': freyaSprite,
  'art/characters/freya-neutral.png': () => freyaPortrait('neutral'),
  'art/characters/freya-startled.png': () => freyaPortrait('startled'),
  'art/characters/freya-distressed.png': () => freyaPortrait('distressed'),
};

if (process.argv.includes('--list')) {
  for (const [file, make] of Object.entries(files)) {
    const { w, h } = make();
    console.log(`public/${file}  ${w} x ${h}`);
  }
  process.exit(0);
}

const svg = ({ w, h, art, sticker }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="display:block">
<defs>
  <filter id="rough" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse">
    <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="5" result="t"/>
    <feDisplacementMap in="SourceGraphic" in2="t" scale="3.5" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="9"/>
    <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 0.97  0 0 0 0 0.9  0.9 0 0 0 -0.5"/>
    <feComposite in2="d" operator="in" result="tooth"/>
    <feMerge><feMergeNode in="d"/><feMergeNode in="tooth"/></feMerge>
  </filter>
  <filter id="sticker" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse">
    <feMorphology in="SourceAlpha" operator="dilate" radius="6"/><feGaussianBlur stdDeviation="1.6"/>
    <feComponentTransfer result="o"><feFuncA type="linear" slope="4" intercept="-1.2"/></feComponentTransfer>
    <feFlood flood-color="${C.cream}"/><feComposite in2="o" operator="in" result="c"/>
    <feMerge><feMergeNode in="c"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
</defs>
<g ${sticker ? 'filter="url(#sticker)"' : ''}><g filter="url(#rough)">${art}</g></g></svg>`;

const force = process.argv.includes('--force');
const todo = Object.entries(files).filter(([file]) => force || !existsSync(join(root, file)));
if (!todo.length) {
  console.log('Every file is already there. Use --force to draw over them.');
  process.exit(0);
}
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, make] of todo) {
  const pic = make();
  const out = join(root, file);
  mkdirSync(dirname(out), { recursive: true });
  await page.setViewportSize({ width: pic.w, height: pic.h });
  await page.setContent(`<body style="margin:0;background:${file.endsWith(".jpg") ? C.paper : "transparent"}">${svg(pic)}</body>`);
  const jpg = file.endsWith('.jpg');
  await page.screenshot({ path: out, omitBackground: !jpg, type: jpg ? 'jpeg' : 'png', ...(jpg ? { quality: 88 } : {}) });
  console.log(`public/${file}  ${pic.w} x ${pic.h}`);
}
await browser.close();
