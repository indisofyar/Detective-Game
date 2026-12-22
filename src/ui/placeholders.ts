import * as THREE from 'three';
import { getCachedImage } from '../engine/preloader';
import type { DinnerTable } from '../engine/types';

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

/** Framed staff photo: Ottavio the heron in a waistcoat, holding a battered cookbook. Drawn face-on, 50 x 72. */
export function makeStaffPhotoTexture(): THREE.CanvasTexture {
  const [c, ctx] = canvas(50, 72);
  poly(ctx, [[1, 1], [49, 1], [49, 71], [1, 71]], '#c79a52', 13, 1.6); // gilt frame
  poly(ctx, [[5, 5], [45, 5], [45, 58], [5, 58]], '#f3e6cc', 14, 1); // mat
  poly(ctx, [[8, 8], [42, 8], [42, 55], [8, 55]], '#e9b9a8', 15, 0.8); // photo, blush wall
  // Heron: long neck, white head, yellow beak, plum waistcoat
  ctx.fillStyle = '#e8ecf2';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(25, 44, 9, 10, 0, 0, Math.PI * 2); // body
  ctx.fill();
  ctx.stroke();
  poly(ctx, [[22, 36], [25, 20], [28, 20], [28, 36]], '#e8ecf2', 16, 0.9); // neck
  ctx.beginPath();
  ctx.ellipse(26.5, 18, 4.2, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  poly(ctx, [[30, 17], [38, 18.5], [30, 19.6]], '#eab54a', 17, 0.7); // beak
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(27.6, 17.2, 0.8, 0, Math.PI * 2);
  ctx.fill();
  poly(ctx, [[18, 38], [32, 38], [33, 50], [17, 50]], '#7d4a6a', 18, 0.9); // waistcoat
  poly(ctx, [[27, 42], [36, 40], [37, 49], [28, 51]], '#9a6b45', 19, 0.9); // the recipe book
  ctx.strokeStyle = '#eab54a';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(29, 44);
  ctx.lineTo(35, 42.5);
  ctx.stroke();
  poly(ctx, [[15, 61], [35, 61], [35, 67], [15, 67]], '#e5c27a', 20, 0.8); // brass plaque
  ctx.fillStyle = INK;
  ctx.font = 'bold 4px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('OTTAVIO', 25, 65.6);
  grain(ctx, 50, 72, 21);
  return tex(c);
}

/** The kitchen's swing door with a porthole and a CUCINA sign. Face-on, 60 x 180. */
export function makeKitchenDoorTexture(): THREE.CanvasTexture {
  const [c, ctx] = canvas(60, 180);
  poly(ctx, [[2, 18], [58, 18], [58, 179], [2, 179]], '#5d5a7a', 23, 1.6); // frame
  poly(ctx, [[7, 22], [53, 22], [53, 178], [7, 178]], '#86a7a0', 24, 1.2); // sage door
  poly(ctx, [[11, 120], [49, 120], [49, 172], [11, 172]], '#7a9a93', 25, 0.8); // kick panel
  poly(ctx, [[24, 92], [36, 92], [36, 106], [24, 106]], '#c9ccd8', 26, 0.9); // push plate
  ctx.fillStyle = '#2c3150';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(30, 56, 13, 0, Math.PI * 2); // porthole
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(207,220,255,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(30, 56, 9, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
  poly(ctx, [[8, 2], [52, 2], [52, 14], [8, 14]], '#fbf5e8', 27, 1); // sign
  ctx.fillStyle = '#d96342';
  ctx.font = 'bold 8px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('CUCINA', 30, 11);
  // a thin line of warm light under the door
  ctx.fillStyle = 'rgba(234,181,74,0.8)';
  ctx.fillRect(8, 176.5, 44, 1.6);
  grain(ctx, 60, 180, 28);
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
