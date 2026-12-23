import * as THREE from 'three';
import { getCachedImage } from '../engine/preloader';
import type { DinnerTable } from '../engine/types';
import * as room from './restaurant';

/**
 * Placeholder props for the new script, drawn in code so the slice plays before
 * the real art lands (see the Gemini prompts in the project files). Each is a
 * flat crayon-ish drawing: soft pastel fills, a wobbly plum ink outline and
 * paper grain, to sit quietly beside the painted rooms.
 *
 * Sizes are in stage px; every canvas is drawn at S times that for crispness.
 */

const S = 3;
const INK = '#3a3352';

type Pt = [number, number];

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.round(w * S);
  c.height = Math.round(h * S);
  const ctx = c.getContext('2d')!;
  ctx.scale(S, S);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return [c, ctx];
}

function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function tex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

/** A filled polygon with a slightly wobbly crayon outline. */
function poly(ctx: CanvasRenderingContext2D, pts: Pt[], fill: string | CanvasGradient | null, seed = 1, line = 1.4): void {
  const r = rand(seed);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (line > 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const j: Pt = [x + (r() - 0.5) * 0.7, y + (r() - 0.5) * 0.7];
      if (i) ctx.lineTo(...j);
      else ctx.moveTo(...j);
    });
    ctx.closePath();
    ctx.stroke();
  }
}

/** Waxy grain over whatever is already drawn (only where it is opaque). */
function grain(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, amount = 0.6): void {
  const r = rand(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < w * h * 0.12 * amount; i++) {
    ctx.fillStyle = r() < 0.5 ? `rgba(255,250,240,${0.1 + r() * 0.18})` : `rgba(40,30,60,${0.05 + r() * 0.1})`;
    ctx.fillRect(r() * w, r() * h, 0.5 + r() * 1.1, 0.4 + r() * 0.8);
  }
  ctx.restore();
}

const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];

// ---------------------------------------------------------------- trattoria

/** A full tumbler of water. 18 x 28 stage px. */
export function makeWaterGlassTexture(): THREE.CanvasTexture {
  const [c, ctx] = canvas(18, 28);
  poly(ctx, [[2, 2], [16, 2], [14.5, 26], [3.5, 26]], 'rgba(214,232,246,0.92)', 3);
  poly(ctx, [[2.6, 8], [15.4, 8], [14.5, 26], [3.5, 26]], 'rgba(150,196,232,0.95)', 4, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(5, 5);
  ctx.lineTo(5.8, 22);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(9, 8, 6.4, 1.3, 0, 0, Math.PI * 2);
  ctx.stroke();
  return tex(c);
}

/** A small gold hoop, lying on the floor with a glint on it. 16 x 16. */
export function makeEarringTexture(): THREE.CanvasTexture {
  const [c, ctx] = canvas(16, 16);
  for (const [style, width] of [[INK, 4], ['#f2c14e', 2.4]] as const) {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(8, 10, 5, 3.4, -0.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#fffdf0';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(12, 2);
  ctx.lineTo(12, 7);
  ctx.moveTo(9.5, 4.5);
  ctx.lineTo(14.5, 4.5);
  ctx.stroke();
  return tex(c);
}

/**
 * The dinner table in the cold open, put together from the empty table and the
 * portraits until the paintings (prop.dinner-both, -tabby, -under) land.
 * Same frame as those paintings: 588 x 480, the table's front leg at the bottom.
 */
export function makeDinnerTableTexture(who: DinnerTable): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 588;
  c.height = 480;
  const ctx = c.getContext('2d')!;
  const draw = (key: string, x: number, y: number, h: number, scaleX = 1) => {
    const img = getCachedImage(key);
    if (!img) return;
    const w = (h * img.naturalWidth) / img.naturalHeight;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scaleX, 1);
    ctx.drawImage(img, -w / 2, 0, w, h);
    ctx.restore();
  };
  // Behind the table: Bea along the back right edge, Tabby along the back left.
  if (who === 'both') draw('portrait.bea.neutral', 372, 62, 170, -1);
  if (who !== 'under') draw(who === 'both' ? 'portrait.tabby.neutral' : 'portrait.tabby.worried', 176, 74, 170);
  draw('prop.table-clues', 280, 120, 360, 1.24); // as wide as the same table after dark
  // The spaghetti
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillStyle = '#fbf5e8';
  ctx.beginPath();
  ctx.ellipse(232, 246, 44, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e9b04a';
  ctx.beginPath();
  ctx.ellipse(232, 240, 33, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d96342';
  ctx.beginPath();
  ctx.ellipse(232, 235, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (who === 'under') {
    // Only her tail shows, poking out from under the cloth.
    ctx.lineCap = 'round';
    for (const [style, width] of [['#fbf5e8', 26], ['#28263f', 18]] as const) {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(196, 424);
      ctx.bezierCurveTo(140, 446, 92, 420, 112, 370);
      ctx.stroke();
    }
  }
  return tex(c);
}

/**
 * The empty round restaurant until its painting (bg.trattoria-round) lands:
 * flat brushy shapes at the exact places the game uses. 1920 x 1080.
 */
export function makeRestaurantTexture(): THREE.CanvasTexture {
  const { x0, y0, x1, y1 } = room.RESTAURANT_FLOOR.bounds;
  const c = document.createElement('canvas');
  c.width = x1 - x0;
  c.height = y1 - y0;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4eddb';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.translate(-x0, -y0); // draw in stage px
  ctx.lineCap = 'round';
  const { cx, cy, rx, ry } = room.FLOOR_ELLIPSE;
  const r = rand(77);

  // Dry brush strokes over whatever shape is set as the clip
  const strokes = (n: number, colors: string[], len: number, box: room.Box) => {
    for (let i = 0; i < n; i++) {
      const x = box[0] + r() * (box[2] - box[0]);
      const y = box[1] + r() * (box[3] - box[1]);
      ctx.strokeStyle = colors[Math.floor(r() * colors.length)];
      ctx.lineWidth = 4 + r() * 16;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len / 2, y + (r() - 0.5) * 14, x + len * (0.6 + r() * 0.5), y + (r() - 0.5) * 24);
      ctx.stroke();
    }
  };
  /** The curved back wall between two heights above the floor (or up to its top edge). */
  const wallTop = (x: number) => 226 - 195 * Math.sqrt(Math.max(0, 1 - ((x - cx) / (rx + 34)) ** 2));
  const band = (lo: (x: number) => number, hi: (x: number) => number, grow = 0) => {
    ctx.beginPath();
    for (let x = cx - rx - grow; x <= cx + rx + grow; x += 9) ctx.lineTo(x, hi(x));
    for (let x = cx + rx + grow; x >= cx - rx - grow; x -= 9) ctx.lineTo(x, lo(x));
    ctx.closePath();
  };
  const foot = (x: number) => room.wallFoot(x) + 2;
  const fillBrushed = (fill: string, colors: string[], n: number, box: room.Box, len = 90) => {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.clip();
    strokes(n, colors, len, box);
    ctx.restore();
  };
  const all: room.Box = [x0, y0, x1, y1];

  // Floor
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  fillBrushed('#cf8663', ['rgba(221,152,116,0.35)', 'rgba(184,108,80,0.3)', 'rgba(240,190,150,0.18)'], 420, all, 150);

  // Wall: cut edge, blue plaster, wooden panelling
  band(foot, (x) => wallTop(x) - 16, 30);
  ctx.fillStyle = '#cfc2a8';
  ctx.fill();
  band(foot, wallTop);
  fillBrushed('#7f9bab', ['rgba(150,178,190,0.3)', 'rgba(98,126,144,0.28)'], 360, all, 120);
  band(foot, (x) => foot(x) - 104);
  fillBrushed('#8f6748', ['rgba(120,82,56,0.4)', 'rgba(170,126,88,0.3)'], 260, all, 26);
  ctx.strokeStyle = '#6d4c35';
  ctx.lineWidth = 3;
  for (let x = cx - rx + 14; x < cx + rx; x += 26 * Math.max(0.35, Math.sqrt(1 - ((x - cx) / rx) ** 2))) {
    ctx.beginPath();
    ctx.moveTo(x, foot(x) - 100);
    ctx.lineTo(x, foot(x));
    ctx.stroke();
  }
  ctx.lineWidth = 9;
  ctx.beginPath();
  for (let x = cx - rx; x <= cx + rx; x += 9) ctx.lineTo(x, foot(x) - 104);
  ctx.stroke();

  /** A flat panel on the wall, leaning with its curve. */
  const panel = ([bx0, by0, bx1, by1]: room.Box, fill: string, inset = 0): Pt[] => {
    const lean = (room.wallFoot(bx1) - room.wallFoot(bx0)) / 2;
    const at = (x: number, y: number): Pt => [x, y + lean * ((2 * (x - bx0)) / (bx1 - bx0) - 1)];
    const top = by0 + Math.abs(lean);
    const bottom = by1 - Math.abs(lean);
    const pts = [at(bx0 + inset, top + inset), at(bx1 - inset, top + inset), at(bx1 - inset, bottom - inset), at(bx0 + inset, bottom - inset)];
    poly(ctx, pts, fill, 1, 0);
    return pts;
  };
  /** Stretches a picture over a panel's corners (its sides stay upright). */
  const picture = (box: room.Box, frame: string, paint: (w: number, h: number) => void) => {
    panel(box, frame);
    const [a, b, , d] = panel(box, '#e9d9bb', 9);
    ctx.save();
    ctx.transform((b[0] - a[0]) / 100, (b[1] - a[1]) / 100, 0, (d[1] - a[1]) / 100, a[0], a[1]);
    paint(100, 100);
    ctx.restore();
  };
  const blob = (color: string, ...pts: Pt[]) => poly(ctx, pts, color, 1, 0);

  // Windows
  for (const [bx0, by0, bx1, by1] of room.WINDOWS) {
    const w = bx1 - bx0;
    const arch = (inset: number) => {
      ctx.beginPath();
      ctx.moveTo(bx0 + inset, by1 - inset);
      ctx.lineTo(bx0 + inset, by0 + w / 2);
      ctx.arc((bx0 + bx1) / 2, by0 + w / 2, w / 2 - inset, Math.PI, 0);
      ctx.lineTo(bx1 - inset, by1 - inset);
      ctx.closePath();
    };
    ctx.fillStyle = '#8a5d3c';
    arch(0);
    ctx.fill();
    ctx.fillStyle = '#2f456c';
    arch(11);
    ctx.fill();
    ctx.fillStyle = '#8a5d3c';
    ctx.fillRect((bx0 + bx1) / 2 - 4, by0 + 6, 8, by1 - by0 - 12);
    for (const k of [0.38, 0.68]) ctx.fillRect(bx0 + 6, by0 + (by1 - by0) * k, w - 12, 8);
  }

  // Pictures: Vesuvius, a gondola, and Ottavio
  picture(room.VOLCANO, '#c79a52', () => {
    blob('#9cc7d8', [0, 0], [100, 0], [100, 62], [0, 62]);
    blob('#7a5a58', [14, 64], [42, 20], [56, 20], [88, 64]);
    blob('#d96342', [42, 20], [56, 20], [52, 34], [46, 30]);
    blob('#3f86a8', [0, 62], [100, 62], [100, 100], [0, 100]);
  });
  picture(room.GONDOLA, '#8a5d3c', () => {
    blob('#f0c795', [0, 0], [100, 0], [100, 50], [0, 50]);
    blob('#d98f63', [0, 14], [26, 14], [26, 52], [0, 52]);
    blob('#5fa3a0', [0, 50], [100, 50], [100, 100], [0, 100]);
    blob('#2b2b3a', [12, 54], [28, 68], [74, 68], [90, 52], [78, 80], [26, 80]);
  });
  picture(room.OTTAVIO, '#c79a52', (w, hgt) => {
    const img = getCachedImage('prop.staff-photo');
    if (img) ctx.drawImage(img, img.naturalWidth * 0.09, img.naturalHeight * 0.07, img.naturalWidth * 0.82, img.naturalHeight * 0.86, 0, 0, w, hgt);
  });

  // Garlic, chillies and salami on a rail
  const rail = (x: number) => 62 + (x - 900) * 0.17;
  ctx.strokeStyle = '#7b5236';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(890, rail(890));
  ctx.lineTo(1290, rail(1290));
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const x = 940 + i * 62;
    const kind = i > 3 ? 2 : i % 2;
    ctx.fillStyle = ['#f2ead6', '#c8372d', '#94423a'][kind];
    for (let j = 0; j < 5; j++) {
      ctx.beginPath();
      if (kind === 2) ctx.ellipse(x, rail(x) + 24 + j * 14, 11, 14, 0, 0, Math.PI * 2);
      else ctx.ellipse(x + (j % 2 ? 6 : -6), rail(x) + 22 + j * 13, kind ? 6 : 9, kind ? 13 : 9, kind ? 0.5 : 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Kitchen door and the way out
  panel(room.KITCHEN_DOOR, '#8a5d3c');
  const kd = panel(room.KITCHEN_DOOR, '#7fa184', 12);
  ctx.fillStyle = '#2f456c';
  ctx.strokeStyle = '#cfd3d6';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse((kd[0][0] + kd[1][0]) / 2, kd[0][1] + 52, 21, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  panel(room.EXIT, '#8a5d3c');
  panel(room.EXIT, '#232b40', 14);

  // Pizza oven under a striped awning, behind a curved brick counter
  const [ox0, oy0, ox1, oy1] = room.OVEN;
  const [mx, my] = room.OVEN_MOUTH;
  ctx.fillStyle = '#a5523c';
  ctx.beginPath();
  ctx.ellipse(mx - 30, my + 90, 118, 190, 0, Math.PI, 0);
  ctx.lineTo(mx + 88, oy1 - 110);
  ctx.lineTo(mx - 148, oy1 - 110);
  ctx.closePath();
  fillBrushed('#a5523c', ['rgba(196,108,80,0.45)', 'rgba(120,56,44,0.35)'], 160, [mx - 160, my - 110, mx + 90, oy1 - 100], 24);
  ctx.fillStyle = '#c0684c';
  ctx.beginPath();
  ctx.ellipse(mx, my + 34, 58, 72, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#33222a';
  ctx.beginPath();
  ctx.ellipse(mx, my + 34, 40, 52, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#e2703a'; // embers
  ctx.beginPath();
  ctx.ellipse(mx, my + 30, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const counter = (lift: number) => {
    ctx.beginPath();
    ctx.moveTo(ox0 + 24, oy1 - 118 - lift);
    ctx.bezierCurveTo(ox0 + 180, oy1 - 122 - lift, ox1 - 30, oy1 - 160 - lift, ox1, oy1 - 232 - lift);
  };
  counter(0);
  ctx.lineTo(ox1, oy1 - 146);
  ctx.bezierCurveTo(ox1 - 20, oy1 - 60, ox0 + 200, oy1, ox0 + 24, oy1 - 4);
  ctx.closePath();
  fillBrushed('#a34f3a', ['rgba(190,104,80,0.5)', 'rgba(116,52,42,0.35)'], 170, [ox0, oy1 - 240, ox1, oy1], 30);
  ctx.strokeStyle = '#cbb491';
  ctx.lineWidth = 34;
  counter(4);
  ctx.stroke();
  const stripes = ['#3f7d4d', '#f2ead6', '#c8372d', '#f2ead6'];
  const slant = (x: number) => (ox1 - x) * 0.3;
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = ox0 + 10 + ((ox1 - ox0) * i) / n;
    const b = ox0 + 10 + ((ox1 - ox0) * (i + 1)) / n;
    ctx.fillStyle = stripes[i % 4];
    ctx.beginPath();
    ctx.moveTo(a - 6, oy0 + 6 + slant(a) * 0.9);
    ctx.lineTo(b - 6, oy0 + 6 + slant(b) * 0.9);
    ctx.lineTo(b, oy0 + 128 + slant(b));
    ctx.arc((a + b) / 2, oy0 + 128 + (slant(a) + slant(b)) / 2, (b - a) / 2, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  }

  // Host podium with the closing checklist
  const [px0, py0, px1, py1] = room.PODIUM;
  blob('#8f6748', [px0 + 8, py0 + 44], [px0 + 58, py0 + 62], [px0 + 58, py1], [px0 + 8, py1 - 18]);
  blob('#765138', [px0 + 58, py0 + 62], [px1 - 6, py0 + 46], [px1 - 6, py1 - 16], [px0 + 58, py1]);
  blob('#a77a54', [px0, py0 + 34], [px0 + 40, py0 + 6], [px1, py0 + 26], [px0 + 60, py0 + 62]);
  blob('#fbf5e8', [px0 + 26, py0 + 33], [px0 + 46, py0 + 17], [px0 + 76, py0 + 26], [px0 + 58, py0 + 45]);
  return tex(c);
}

// ---------------------------------------------------------------- mall

/** Size of the security desk drawing, and where its screen sits (for the glow). */
export const DESK = { w: 160, h: 160, screen: [-30, -114] as Pt, scale: 1.35 };

/**
 * Gerald's security desk, drawn in the room's isometric angle. Its front
 * corner is the bottom centre of the image. On top: a chunky computer with a
 * blue Wordwheel screen (Wally the wheel), a sticky note and a clipboard.
 */
export function makeSecurityDeskTexture(): THREE.CanvasTexture {
  const W = DESK.w;
  const H = DESK.h;
  const [c, ctx] = canvas(W, H);
  const o: Pt = [W / 2, H - 1];
  const P = (x: number, y: number): Pt => [o[0] + x, o[1] + y];
  const U: Pt = [79, 26]; // desk length along the room's u axis
  const V: Pt = [44, -15]; // desk depth, toward the back wall
  const TALL = 62;
  const F = P(0, 0);
  const Lc = P(-U[0], -U[1]);
  const Rc = P(V[0], V[1]);
  const up = (p: Pt, h = TALL): Pt => [p[0], p[1] - h];
  const B = P(-U[0] + V[0], -U[1] + V[1]);

  // Body
  poly(ctx, [Lc, F, up(F), up(Lc)], '#a9b4cf', 31, 1.5); // front-left face (slate panel)
  poly(ctx, [F, Rc, up(Rc), up(F)], '#8f9abb', 32, 1.5); // front-right face
  poly(ctx, [up(Lc), up(F), up(Rc), up(B)], '#e3d6bc', 33, 1.5); // top
  // A SECURITY strip on the front
  const s0 = up(lerp(Lc, F, 0.16), 40);
  const s1 = up(lerp(Lc, F, 0.84), 40);
  poly(ctx, [s0, s1, add(s1, [0, 9]), add(s0, [0, 9])], '#fbf5e8', 35, 0.9);
  ctx.save();
  ctx.translate(...lerp(s0, add(s1, [0, 9]), 0.5));
  ctx.rotate(Math.atan2(U[1], U[0]));
  ctx.fillStyle = '#3a4a7a';
  ctx.font = 'bold 5.4px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SECURITY', 0, 2);
  ctx.restore();

  // Top-face point: a along the length (0 left, 1 front corner), b toward the back
  const T = (a: number, b: number): Pt => add(up(lerp(Lc, F, a)), [V[0] * b, V[1] * b]);
  const uDir: Pt = [U[0] / Math.hypot(...U), U[1] / Math.hypot(...U)];
  const along = (p: Pt, d: number, hgt: number): Pt => [p[0] + uDir[0] * d, p[1] + uDir[1] * d - hgt];

  // Clipboard, flat on the top
  const q = (a: number, b: number) => T(a, b);
  poly(ctx, [q(0.6, 0.78), q(0.9, 0.78), q(0.9, 0.18), q(0.6, 0.18)], '#9a6b45', 36, 1);
  poly(ctx, [q(0.63, 0.72), q(0.87, 0.72), q(0.87, 0.24), q(0.63, 0.24)], '#fbf5e8', 37, 0.8);
  ctx.strokeStyle = 'rgba(58,51,82,0.6)';
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 4; i++) {
    const b = 0.64 - i * 0.11;
    ctx.beginPath();
    ctx.moveTo(...q(0.66, b));
    ctx.lineTo(...q(0.84, b));
    ctx.stroke();
  }

  // Computer: a chunky monitor facing the room
  const base = T(0.32, 0.55);
  const half = 20;
  const bl = along(base, -half, 8);
  const br = along(base, half, 8);
  const tl = along(base, -half, 44);
  const tr = along(base, half, 44);
  const back: Pt = [V[0] * 0.22, V[1] * 0.22];
  poly(ctx, [add(bl, [0, 0]), add(br, [0, 0]), add(br, back), add(tr, back), add(tl, back), tl], '#c9ccd8', 38, 1.2); // casing depth
  poly(ctx, [base, add(base, [4, -1]), add(base, [4, -9]), add(base, [0, -8])], '#8f9abb', 39, 0.8); // stand
  poly(ctx, [bl, br, tr, tl], '#dcdde6', 40, 1.4); // bezel
  const sbl = along(base, -half + 3, 11);
  const sbr = along(base, half - 3, 11);
  const stl = along(base, -half + 3, 41);
  const str = along(base, half - 3, 41);
  const g = ctx.createLinearGradient(stl[0], stl[1], sbr[0], sbr[1]);
  g.addColorStop(0, '#9fe0ff');
  g.addColorStop(1, '#3f7fd8');
  poly(ctx, [sbl, sbr, str, stl], g, 41, 0.9);
  // Wally the wheel
  const wc = lerp(lerp(stl, sbr, 0.5), lerp(str, sbl, 0.5), 0.5);
  ctx.fillStyle = '#f6d36a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(wc[0], wc[1] - 2, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(wc[0], wc[1] - 2);
    ctx.lineTo(wc[0] + Math.cos(a) * 6.5, wc[1] - 2 + Math.sin(a) * 6.5);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 3.6px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STUCK?', wc[0], wc[1] + 10.5);
  // DO NOT BREAK THE CHAIN
  poly(ctx, [add(tr, [-3, -4]), add(tr, [6, -1]), add(tr, [6, 8]), add(tr, [-3, 5])], '#f6e27a', 42, 0.7);
  // A mug
  const m = T(0.08, 0.45);
  poly(ctx, [add(m, [-4, 0]), add(m, [4, 0]), add(m, [4, -9]), add(m, [-4, -9])], '#eb8aa8', 43, 0.9);

  grain(ctx, W, H, 44, 0.5);
  return tex(c);
}
