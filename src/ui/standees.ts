import * as THREE from 'three';

/**
 * Hand-drawn B3 crayon & ink paper-cutout standees (Tabby, Gerald, Potted Palms).
 * Every cutout is drawn at high resolution with sketchy indigo ink lines,
 * warm wax-crayon shading tooth, and a hand-snipped cream cotton paper border
 * matching the B3 art direction.
 */

const INK = '#2b314d';
const CREAM = '#fbf5e8';
const OCHRE = '#eab445';
const OCHRE_SHADE = '#cf9430';
const TERRACOTTA = '#d96342';
const SLATE = '#6e7ca1';
const SLATE_DARK = '#4d5a7d';
const SLATE_LIGHT = '#95a1bf';
const FUR_DARK = '#2c2a3e';
const EAR_TAN = '#d99e57';

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Overlays dry wax-crayon texture onto whatever is currently painted on the canvas. */
function applyCrayonGrain(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rand = seeded(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  // Tiny paper tooth specks letting cream peek through pigment
  for (let i = 0; i < 1100; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(251, 245, 232, 0.24)' : 'rgba(43, 49, 77, 0.1)';
    ctx.fillRect(x, y, 1.8 + rand() * 2.4, 1.5 + rand() * 2.2);
  }
  // Diagonal coloured-pencil strokes
  ctx.strokeStyle = 'rgba(43, 49, 77, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 14 + rand() * 18, y - 10 - rand() * 14);
    ctx.stroke();
  }
  ctx.restore();
}

/** Wraps an illustration canvas in a hand-cut cream sticker backing with subtle indigo edge shadow. */
function wrapAsSticker(art: HTMLCanvasElement, radius = 14): THREE.CanvasTexture {
  const pad = radius + 12;
  const w = art.width + pad * 2;
  const h = art.height + pad * 2;

  const sil = document.createElement('canvas');
  sil.width = w;
  sil.height = h;
  const sctx = sil.getContext('2d')!;
  sctx.drawImage(art, pad, pad);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = CREAM;
  sctx.fillRect(0, 0, w, h);

  const edge = document.createElement('canvas');
  edge.width = w;
  edge.height = h;
  const ectx = edge.getContext('2d')!;
  ectx.drawImage(art, pad, pad);
  ectx.globalCompositeOperation = 'source-in';
  ectx.fillStyle = INK;
  ectx.fillRect(0, 0, w, h);

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;

  const steps = 18;
  // Subtle hand-cut paper edge shadow
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.drawImage(edge, Math.cos(a) * (radius + 3), Math.sin(a) * (radius + 3) + 2);
  }
  // Thick warm cream cutout margin
  ctx.globalAlpha = 1;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.drawImage(sil, Math.cos(a) * radius, Math.sin(a) * radius);
  }
  ctx.drawImage(sil, 0, 0);
  ctx.drawImage(art, pad, pad);

  const tex = new THREE.CanvasTexture(out);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Draws chunky-expressive B3 Tabby Moretti (tuxedo cat, mustard coat, plaid scarf, notebook). */
export function makeTabbyStandeeTexture(pose: 'idle' | 'walk'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 460;
  const ctx = c.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const cx = 190;

  // Curvy expressive tail
  ctx.strokeStyle = FUR_DARK;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(cx - 46, 330);
  if (pose === 'idle') {
    ctx.bezierCurveTo(cx - 118, 326, cx - 134, 272, cx - 104, 240);
  } else {
    ctx.bezierCurveTo(cx - 122, 310, cx - 132, 250, cx - 94, 224);
  }
  ctx.stroke();

  // Legs + little white paws
  const drawLeg = (x: number, yTop: number, yBot: number, tilt: number) => {
    ctx.save();
    ctx.translate(x, yTop);
    ctx.rotate(tilt);
    ctx.fillStyle = FUR_DARK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-18, 0, 36, yBot - yTop, 14);
    ctx.fill();
    ctx.stroke();
    // Little cream paw
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.ellipse(3, yBot - yTop - 4, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  if (pose === 'idle') {
    drawLeg(cx - 26, 344, 424, 0.03);
    drawLeg(cx + 26, 344, 424, -0.03);
  } else {
    drawLeg(cx - 28, 344, 420, 0.24);
    drawLeg(cx + 24, 344, 420, -0.26);
  }

  // Mustard-ochre detective trench coat (A-line silhouette like B3!)
  ctx.fillStyle = OCHRE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 56, 208);
  ctx.quadraticCurveTo(cx - 76, 290, cx - 70, 362);
  ctx.quadraticCurveTo(cx, 374, cx + 68, 362);
  ctx.quadraticCurveTo(cx + 76, 290, cx + 56, 208);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Coat shading on left side + lapel + pockets + buttons
  ctx.fillStyle = OCHRE_SHADE;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(cx - 54, 214);
  ctx.quadraticCurveTo(cx - 70, 290, cx - 64, 358);
  ctx.lineTo(cx - 24, 362);
  ctx.lineTo(cx - 26, 214);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Center coat seam & lapel
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx + 2, 224);
  ctx.lineTo(cx + 2, 364);
  ctx.stroke();

  // Cute buttons
  ctx.fillStyle = INK;
  for (const by of [266, 300, 334]) {
    ctx.beginPath();
    ctx.arc(cx + 16, by, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Side pocket flap
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.roundRect(cx - 48, 306, 34, 28, 6);
  ctx.stroke();

  // Plaid vermilion scarf peeking at collar
  ctx.fillStyle = TERRACOTTA;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(cx - 52, 194, 104, 28, 12);
  ctx.fill();
  ctx.stroke();
  // Sketchy scarf plaid marks
  ctx.strokeStyle = OCHRE;
  ctx.lineWidth = 3;
  for (const sx of [-28, -4, 20]) {
    ctx.beginPath();
    ctx.moveTo(cx + sx, 198);
    ctx.lineTo(cx + sx, 218);
    ctx.stroke();
  }

  // Front arm holding tiny spiral detective notebook (iconic B3 touch!)
  ctx.fillStyle = OCHRE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cx + 58, 272, 22, 38, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cream notebook in paw
  ctx.save();
  ctx.translate(cx + 72, 278);
  ctx.rotate(0.18);
  ctx.fillStyle = CREAM;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(-22, -26, 44, 52, 5);
  ctx.fill();
  ctx.stroke();
  // Ruled scribble lines on notebook
  ctx.strokeStyle = SLATE;
  ctx.lineWidth = 3;
  for (const ly of [-12, -2, 8, 17]) {
    ctx.beginPath();
    ctx.moveTo(-13, ly);
    ctx.lineTo(13, ly);
    ctx.stroke();
  }
  ctx.restore();

  // Expressive chunky tuxedo cat head!
  ctx.fillStyle = FUR_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  // Left ear
  ctx.moveTo(cx - 64, 134);
  ctx.lineTo(cx - 58, 56);
  ctx.lineTo(cx - 16, 94);
  // Top of head
  ctx.quadraticCurveTo(cx, 88, cx + 16, 94);
  // Right ear
  ctx.lineTo(cx + 58, 56);
  ctx.lineTo(cx + 64, 134);
  // Plump cheeks
  ctx.bezierCurveTo(cx + 80, 176, cx + 52, 210, cx, 208);
  ctx.bezierCurveTo(cx - 52, 210, cx - 80, 176, cx - 64, 134);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner ear hints
  ctx.fillStyle = TERRACOTTA;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(cx - 50, 114);
  ctx.lineTo(cx - 48, 76);
  ctx.lineTo(cx - 26, 100);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 50, 114);
  ctx.lineTo(cx + 48, 76);
  ctx.lineTo(cx + 26, 100);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Classic tuxedo white muzzle + forehead blaze
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.moveTo(cx, 112);
  ctx.quadraticCurveTo(cx + 12, 152, cx + 46, 168);
  ctx.quadraticCurveTo(cx + 40, 204, cx, 204);
  ctx.quadraticCurveTo(cx - 40, 204, cx - 46, 168);
  ctx.quadraticCurveTo(cx - 12, 152, cx, 112);
  ctx.closePath();
  ctx.fill();

  // Big observant round detective eyes (straight out of inspo #3 & B3!)
  for (const ex of [cx - 28, cx + 28]) {
    ctx.fillStyle = CREAM;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(ex, 146, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = FUR_DARK;
    ctx.beginPath();
    ctx.arc(ex + 3, 147, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Little catchlight
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(ex + 6, 143, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny coral triangle nose & wry cat mouth
  ctx.fillStyle = TERRACOTTA;
  ctx.beginPath();
  ctx.moveTo(cx - 6, 166);
  ctx.lineTo(cx + 6, 166);
  ctx.lineTo(cx, 173);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, 173);
  ctx.lineTo(cx, 180);
  ctx.moveTo(cx - 10, 183);
  ctx.quadraticCurveTo(cx - 5, 186, cx, 180);
  ctx.quadraticCurveTo(cx + 5, 186, cx + 10, 183);
  ctx.stroke();

  // Expressive whiskers
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * 52, 164);
    ctx.lineTo(cx + side * 82, 158);
    ctx.moveTo(cx + side * 54, 176);
    ctx.lineTo(cx + side * 84, 178);
    ctx.stroke();
  }

  applyCrayonGrain(ctx, c.width, c.height, pose === 'idle' ? 101 : 202);
  return wrapAsSticker(c, 16);
}

/** Draws endearing sleepy basset hound night guard Gerald in matching B3 crayon style. */
export function makeGeraldStandeeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 400;
  c.height = 480;
  const ctx = c.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const cx = 205;

  // Short sturdy legs & boots
  ctx.fillStyle = SLATE_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  for (const lx of [cx - 32, cx + 24]) {
    ctx.beginPath();
    ctx.roundRect(lx - 20, 356, 40, 74, 12);
    ctx.fill();
    ctx.stroke();
    // Dark shoes
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(lx - 4, 434, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = SLATE_DARK;
  }

  // Torso — rumpled slate-indigo security uniform jacket
  ctx.fillStyle = SLATE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(cx - 64, 214, 128, 156, 28);
  ctx.fill();
  ctx.stroke();

  // Shirt tie, belt & brass badge
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(cx - 10, 224);
  ctx.lineTo(cx + 10, 224);
  ctx.lineTo(cx + 12, 294);
  ctx.lineTo(cx, 310);
  ctx.lineTo(cx - 12, 294);
  ctx.closePath();
  ctx.fill();

  // Belt
  ctx.fillStyle = INK;
  ctx.fillRect(cx - 62, 326, 124, 18);
  ctx.fillStyle = OCHRE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(cx - 14, 323, 28, 24);
  ctx.strokeRect(cx - 14, 323, 28, 24);

  // Badge on chest
  ctx.fillStyle = OCHRE;
  ctx.beginPath();
  ctx.arc(cx + 34, 260, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arm holding vintage flashlight (pointing left toward Tabby!)
  ctx.fillStyle = SLATE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(cx - 72, 286, 22, 42, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Vintage metal flashlight
  ctx.save();
  ctx.translate(cx - 98, 312);
  ctx.rotate(0.28);
  ctx.fillStyle = SLATE_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(-24, -12, 54, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = OCHRE;
  ctx.beginPath();
  ctx.ellipse(-26, 0, 10, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Back long droopy basset ear
  ctx.fillStyle = EAR_TAN;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(cx - 56, 176, 24, 58, 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Basset hound head & droopy cream muzzle
  ctx.fillStyle = EAR_TAN;
  ctx.beginPath();
  ctx.roundRect(cx - 54, 96, 106, 126, 44);
  ctx.fill();
  ctx.stroke();

  // Soft cream snout / jowls
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(cx - 12, 182, 46, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Big endearing dark hound nose
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(cx - 30, 170, 17, 12, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Sleepy half-lidded eyes with gentle bags under them
  for (const ex of [cx - 26, cx + 16]) {
    ctx.fillStyle = CREAM;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ex, 140, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ex - 2, 143, 6, 0, Math.PI * 2);
    ctx.fill();

    // Heavy droopy eyelid
    ctx.fillStyle = EAR_TAN;
    ctx.beginPath();
    ctx.arc(ex, 139, 13.5, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Front long droopy basset ear
  ctx.fillStyle = EAR_TAN;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(cx + 46, 182, 25, 62, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Security guard cap perched on head
  ctx.fillStyle = SLATE_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(cx, 88, 60, 28, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Cap brim
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(cx - 28, 108, 42, 11, -0.14, 0, Math.PI * 2);
  ctx.fill();
  // Tiny ochre cap badge
  ctx.fillStyle = OCHRE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx - 2, 82, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  applyCrayonGrain(ctx, c.width, c.height, 303);
  return wrapAsSticker(c, 16);
}

/** Draws a delicate B3 crayon-and-ink potted indoor palm as a 2D paper cutout. */
export function makePalmCutoutTexture(seed = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 380;
  const ctx = c.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const cx = 160;
  // Graceful arching palm fronds in dusty slate-indigo crayon (matching B3!)
  const fronds = [
    { angle: -1.15, len: 122, bend: -26 },
    { angle: -0.68, len: 138, bend: -18 },
    { angle: -0.22, len: 146, bend: -10 },
    { angle: 0.25, len: 144, bend: 12 },
    { angle: 0.72, len: 136, bend: 20 },
    { angle: 1.18, len: 118, bend: 26 },
  ];

  for (const f of fronds) {
    ctx.save();
    ctx.translate(cx, 250);
    ctx.rotate(f.angle);
    // Main stem
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(f.bend, -f.len * 0.55, f.bend * 1.4, -f.len);
    ctx.stroke();

    // Delicate feather leaflets along each side
    for (let i = 1; i <= 7; i++) {
      const t = i / 8;
      const sx = f.bend * t * 1.1;
      const sy = -f.len * t;
      const leafLen = 28 * Math.sin(t * Math.PI) + 10;
      for (const side of [-1, 1]) {
        ctx.fillStyle = i % 2 === 0 ? SLATE : SLATE_LIGHT;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + side * leafLen * 0.7, sy - 6, sx + side * leafLen, sy - 14);
        ctx.quadraticCurveTo(sx + side * leafLen * 0.5, sy + 5, sx, sy);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Ceramic cream & slate striped planter pot
  ctx.fillStyle = CREAM;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - 56, 252);
  ctx.lineTo(cx + 56, 252);
  ctx.lineTo(cx + 42, 344);
  ctx.quadraticCurveTo(cx, 358, cx - 42, 344);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Indigo stripe around pot
  ctx.fillStyle = SLATE;
  ctx.beginPath();
  ctx.moveTo(cx - 50, 286);
  ctx.lineTo(cx + 50, 286);
  ctx.lineTo(cx + 46, 312);
  ctx.lineTo(cx - 46, 312);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pot rim
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(cx, 252, 58, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  applyCrayonGrain(ctx, c.width, c.height, 404 + seed * 17);
  return wrapAsSticker(c, 10);
}
