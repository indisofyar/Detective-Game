import * as THREE from 'three';

/**
 * High-craft B3 hand-drawn crayon & ink illustrations:
 * - Tabby & Gerald: expressive 3/4 storybook paper-cutout standees WITH hand-snipped
 *   cream cotton sticker borders (the ONLY elements with white sticker borders, matching B3!).
 * - Potted Palms & Corner Floor Lamp: lush hand-drawn mixed-media room props drawn
 *   DIRECTLY into the diorama without white sticker halos (matching B3!).
 */

const INK = '#262e4a';
const CREAM = '#fbf5e8';
const OCHRE = '#eab54a';
const OCHRE_LIGHT = '#f6d77e';
const OCHRE_SHADE = '#c78d2e';
const TERRACOTTA = '#d96342';
const SLATE = '#69799e';
const SLATE_DARK = '#455275';
const FUR_DARK = '#2a2b3d';
const EAR_TAN = '#d99c52';
const EAR_SHADE = '#ba7e38';

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Applies authentic dry wax-crayon & coloured-pencil texture over painted shapes. */
function applyCrayonTooth(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, strength = 1): void {
  const rand = seeded(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < Math.round(1400 * strength); i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.42 ? 'rgba(251, 245, 232, 0.28)' : 'rgba(38, 46, 74, 0.13)';
    ctx.fillRect(x, y, 1.8 + rand() * 2.6, 1.6 + rand() * 2.4);
  }
  ctx.strokeStyle = 'rgba(38, 46, 74, 0.11)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < Math.round(190 * strength); i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 14 + rand() * 20, y - 10 - rand() * 14);
    ctx.stroke();
  }
  ctx.restore();
}

function toTex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Wraps a character illustration in a crisp B3 hand-cut cream sticker margin + subtle drop edge. */
function wrapAsSticker(art: HTMLCanvasElement, radius = 15): THREE.CanvasTexture {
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

  const steps = 20;
  // Soft paper edge shadow
  ctx.globalAlpha = 0.34;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.drawImage(edge, Math.cos(a) * (radius + 2.5) + 1.5, Math.sin(a) * (radius + 2.5) + 3);
  }
  // Crisp hand-cut cream sticker backing
  ctx.globalAlpha = 1;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.drawImage(sil, Math.cos(a) * radius, Math.sin(a) * radius);
  }
  ctx.drawImage(sil, 0, 0);
  ctx.drawImage(art, pad, pad);
  return toTex(out);
}

/**
 * Draws B3 Tabby Moretti in a warm 3/4 storybook pose:
 * chunky mustard detective coat, expressive big eyes, curvy tail, tiny tilted notebook.
 */
export function makeTabbyStandeeTexture(pose: 'idle' | 'walk'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 400;
  c.height = 480;
  const ctx = c.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const cx = 212;

  // Curvy expressive tuxedo tail sweeping out left (iconic B3 silhouette!)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(cx - 48, 344);
  if (pose === 'idle') {
    ctx.bezierCurveTo(cx - 126, 338, cx - 150, 274, cx - 122, 238);
  } else {
    ctx.bezierCurveTo(cx - 134, 316, cx - 148, 252, cx - 108, 224);
  }
  ctx.stroke();
  ctx.strokeStyle = FUR_DARK;
  ctx.lineWidth = 18;
  ctx.stroke();

  // Legs + cute cream paws
  const drawLeg = (x: number, yTop: number, yBot: number, tilt: number) => {
    ctx.save();
    ctx.translate(x, yTop);
    ctx.rotate(tilt);
    ctx.fillStyle = FUR_DARK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(-18, 0, 36, yBot - yTop, 14);
    ctx.fill();
    ctx.stroke();
    // Little white paw
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.ellipse(6, yBot - yTop - 4, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  if (pose === 'idle') {
    drawLeg(cx - 22, 354, 438, 0.04);
    drawLeg(cx + 28, 354, 438, -0.02);
  } else {
    drawLeg(cx - 26, 354, 434, 0.26);
    drawLeg(cx + 28, 354, 434, -0.28);
  }

  // Chunky mustard trench coat (slightly turned 3/4 right!)
  ctx.fillStyle = OCHRE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx - 58, 212);
  ctx.bezierCurveTo(cx - 86, 286, cx - 80, 344, cx - 68, 376);
  ctx.quadraticCurveTo(cx + 2, 390, cx + 70, 372);
  ctx.bezierCurveTo(cx + 80, 336, cx + 72, 274, cx + 52, 212);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm shaded coat fold on left side
  ctx.fillStyle = OCHRE_SHADE;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(cx - 56, 218);
  ctx.bezierCurveTo(cx - 78, 286, cx - 72, 342, cx - 62, 372);
  ctx.lineTo(cx - 18, 376);
  ctx.lineTo(cx - 20, 220);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Coat collar lapels + front placket + buttons + pocket
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(cx + 12, 228);
  ctx.lineTo(cx + 14, 378);
  ctx.stroke();
  // Collar flaps
  ctx.fillStyle = OCHRE_LIGHT;
  ctx.beginPath();
  ctx.moveTo(cx - 48, 206);
  ctx.lineTo(cx - 6, 232);
  ctx.lineTo(cx - 32, 246);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 46, 206);
  ctx.lineTo(cx + 14, 232);
  ctx.lineTo(cx + 40, 244);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Buttons & side pocket
  ctx.fillStyle = INK;
  for (const by of [270, 306, 340]) {
    ctx.beginPath();
    ctx.arc(cx - 4, by, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(cx - 54, 314, 36, 30, 6);
  ctx.stroke();

  // Subtle vermilion scarf tucked under collar
  ctx.fillStyle = TERRACOTTA;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(cx - 46, 194, 96, 22, 10);
  ctx.fill();
  ctx.stroke();

  // Paws & tilted detective notebook held in front (classic B3 pose!)
  ctx.fillStyle = OCHRE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(cx + 52, 274, 22, 34, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(cx + 68, 286);
  ctx.rotate(0.2);
  ctx.fillStyle = CREAM;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.roundRect(-24, -30, 48, 58, 6);
  ctx.fill();
  ctx.stroke();
  // Spiral rings at top
  for (const rx of [-14, -5, 4, 13]) {
    ctx.beginPath();
    ctx.arc(rx, -30, 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Scribble clues inside notebook
  ctx.strokeStyle = SLATE_DARK;
  ctx.lineWidth = 3.5;
  for (const ly of [-12, -1, 10, 20]) {
    ctx.beginPath();
    ctx.moveTo(-14, ly);
    ctx.lineTo(14, ly);
    ctx.stroke();
  }
  ctx.restore();

  // Expressive chunky 3/4 tuxedo cat head
  ctx.fillStyle = FUR_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  // Left ear
  ctx.moveTo(cx - 66, 134);
  ctx.lineTo(cx - 64, 48);
  ctx.lineTo(cx - 18, 90);
  // Crown
  ctx.quadraticCurveTo(cx + 2, 84, cx + 22, 90);
  // Right ear
  ctx.lineTo(cx + 62, 50);
  ctx.lineTo(cx + 68, 134);
  // Round rosy cheeks
  ctx.bezierCurveTo(cx + 86, 180, cx + 54, 212, cx + 4, 210);
  ctx.bezierCurveTo(cx - 52, 212, cx - 84, 180, cx - 66, 134);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm cream ear insides
  ctx.fillStyle = CREAM;
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.moveTo(cx - 54, 110);
  ctx.lineTo(cx - 54, 70);
  ctx.lineTo(cx - 30, 96);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 54, 110);
  ctx.lineTo(cx + 54, 70);
  ctx.lineTo(cx + 32, 96);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Classic tuxedo white muzzle + forehead stripe
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.moveTo(cx + 6, 106);
  ctx.quadraticCurveTo(cx + 18, 152, cx + 54, 168);
  ctx.quadraticCurveTo(cx + 46, 206, cx + 4, 206);
  ctx.quadraticCurveTo(cx - 42, 206, cx - 48, 168);
  ctx.quadraticCurveTo(cx - 8, 152, cx + 6, 106);
  ctx.closePath();
  ctx.fill();

  // Big bright curious round eyes (looking slightly right in 3/4!)
  for (const [ex, r] of [
    [cx - 22, 18],
    [cx + 34, 17],
  ] as const) {
    ctx.fillStyle = CREAM;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(ex, 148, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = FUR_DARK;
    ctx.beginPath();
    ctx.arc(ex + 4, 148, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(ex + 7, 143, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny dark nose & wry mouth
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(cx + 2, 168);
  ctx.lineTo(cx + 14, 168);
  ctx.lineTo(cx + 8, 175);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx + 8, 175);
  ctx.lineTo(cx + 8, 182);
  ctx.moveTo(cx - 3, 185);
  ctx.quadraticCurveTo(cx + 3, 188, cx + 8, 182);
  ctx.quadraticCurveTo(cx + 14, 188, cx + 19, 184);
  ctx.stroke();

  // Expressive whiskers
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(cx - 54, 164);
  ctx.lineTo(cx - 88, 158);
  ctx.moveTo(cx - 56, 178);
  ctx.lineTo(cx - 88, 180);
  ctx.moveTo(cx + 60, 164);
  ctx.lineTo(cx + 90, 158);
  ctx.moveTo(cx + 60, 176);
  ctx.lineTo(cx + 90, 178);
  ctx.stroke();

  applyCrayonTooth(ctx, c.width, c.height, pose === 'idle' ? 101 : 202);
  return wrapAsSticker(c, 16);
}

/**
 * Draws B3 Gerald (endearing sleepy basset hound night guard in 3/4 pose,
 * pointing his vintage flashlight down-right toward the bench, matching B3!).
 */
export function makeGeraldStandeeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 430;
  c.height = 500;
  const ctx = c.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const cx = 198;

  // Sturdy trousers & dark boots
  ctx.fillStyle = SLATE_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  for (const lx of [cx - 28, cx + 28]) {
    ctx.beginPath();
    ctx.roundRect(lx - 21, 366, 42, 78, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(lx + 4, 448, 25, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = SLATE_DARK;
  }

  // Uniform jacket torso (dusty slate-indigo with pockets, tie, belt & brass badge)
  ctx.fillStyle = SLATE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(cx - 64, 218, 128, 164, 28);
  ctx.fill();
  ctx.stroke();

  // Left arm tucked casually
  ctx.fillStyle = SLATE;
  ctx.beginPath();
  ctx.ellipse(cx - 66, 294, 20, 46, 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Right arm extending down-right holding vintage flashlight (exact B3 angle!)
  ctx.fillStyle = SLATE;
  ctx.beginPath();
  ctx.ellipse(cx + 76, 300, 22, 46, -0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Vintage flashlight pointing down-right
  ctx.save();
  ctx.translate(cx + 114, 326);
  ctx.rotate(0.45);
  ctx.fillStyle = SLATE_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-24, -13, 56, 26, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = OCHRE_LIGHT;
  ctx.beginPath();
  ctx.ellipse(34, 0, 10, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Tie, chest pocket, badge & belt
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(cx + 2, 228);
  ctx.lineTo(cx + 20, 228);
  ctx.lineTo(cx + 22, 302);
  ctx.lineTo(cx + 11, 318);
  ctx.lineTo(cx, 302);
  ctx.closePath();
  ctx.fill();

  // Chest pockets
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.strokeRect(cx - 46, 256, 32, 26);
  ctx.fillStyle = OCHRE;
  ctx.beginPath();
  ctx.arc(cx - 30, 246, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belt & brass buckle
  ctx.fillStyle = INK;
  ctx.fillRect(cx - 62, 336, 124, 18);
  ctx.fillStyle = OCHRE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.fillRect(cx - 6, 333, 28, 24);
  ctx.strokeRect(cx - 6, 333, 28, 24);

  // Far long droopy basset ear
  ctx.fillStyle = EAR_SHADE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(cx + 58, 186, 23, 62, -0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Basset head
  ctx.fillStyle = EAR_TAN;
  ctx.beginPath();
  ctx.roundRect(cx - 52, 98, 108, 130, 46);
  ctx.fill();
  ctx.stroke();

  // Cream muzzle & droopy basset jowls (3/4 turned right!)
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(cx + 22, 186, 48, 40, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Big glossy dark hound nose at tip of muzzle
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(cx + 46, 174, 17, 13, 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Sleepy half-lidded eyes with endearing tired bags
  for (const ex of [cx - 4, cx + 38]) {
    ctx.fillStyle = CREAM;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(ex, 144, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ex + 2, 148, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Heavy droopy eyelid
    ctx.fillStyle = EAR_TAN;
    ctx.beginPath();
    ctx.arc(ex, 143, 13.5, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Front long droopy honey-tan ear (classic basset silhouette!)
  ctx.fillStyle = EAR_TAN;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(cx - 46, 190, 26, 68, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Security guard cap
  ctx.fillStyle = SLATE_DARK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(cx + 4, 88, 62, 30, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Cap visor brim angled right
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(cx + 34, 108, 44, 12, 0.14, 0, Math.PI * 2);
  ctx.fill();
  // Brass cap badge
  ctx.fillStyle = OCHRE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx + 12, 82, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  applyCrayonTooth(ctx, c.width, c.height, 303);
  return wrapAsSticker(c, 16);
}

/**
 * Draws a lush, bold B3 botanical potted palm DIRECTLY into the scene
 * (NO white sticker halo — matching B3 where only Tabby & Gerald are paper cutouts!).
 */
export function makePalmPropTexture(seed = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 420;
  const ctx = c.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const cx = 180;
  const fronds = [
    { angle: -1.18, len: 145, bend: -32 },
    { angle: -0.74, len: 162, bend: -24 },
    { angle: -0.32, len: 170, bend: -12 },
    { angle: 0.16, len: 168, bend: 12 },
    { angle: 0.62, len: 160, bend: 24 },
    { angle: 1.08, len: 142, bend: 32 },
  ];

  // Draw bold, full slate-indigo palm fronds
  for (const f of fronds) {
    ctx.save();
    ctx.translate(cx, 266);
    ctx.rotate(f.angle);

    // Leaflets (overlapping chunky botanical blades!)
    for (let i = 1; i <= 8; i++) {
      const t = i / 9;
      const sx = f.bend * t * 1.15;
      const sy = -f.len * t;
      const leafLen = 34 * Math.sin(t * Math.PI) + 12;
      for (const side of [-1, 1]) {
        ctx.fillStyle = i % 2 === 0 ? SLATE_DARK : SLATE;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + side * leafLen * 0.72, sy - 8, sx + side * leafLen, sy - 16);
        ctx.quadraticCurveTo(sx + side * leafLen * 0.48, sy + 7, sx, sy + 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Center dark stem
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(f.bend, -f.len * 0.55, f.bend * 1.35, -f.len);
    ctx.stroke();
    ctx.restore();
  }

  // Shaded ceramic planter pot (cream + dusty slate-indigo band, thick ink outline!)
  ctx.fillStyle = '#ddd6c7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 64, 266);
  ctx.lineTo(cx + 64, 266);
  ctx.lineTo(cx + 48, 376);
  ctx.quadraticCurveTo(cx, 396, cx - 48, 376);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Slate-indigo band around pot
  ctx.fillStyle = SLATE;
  ctx.beginPath();
  ctx.moveTo(cx - 58, 304);
  ctx.lineTo(cx + 58, 304);
  ctx.lineTo(cx + 54, 336);
  ctx.lineTo(cx - 54, 336);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark pot soil & rim
  ctx.fillStyle = SLATE_DARK;
  ctx.beginPath();
  ctx.ellipse(cx, 266, 64, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  applyCrayonTooth(ctx, c.width, c.height, 404 + seed * 19, 0.9);
  return toTex(c);
}

/**
 * Draws the iconic B3 Mall Corner Floor Lamp (warm creamy-buttercup fabric shade
 * with soft radiant glow halo, slender pole, hanging pull-chain, round base).
 */
export function makeFloorLampPropTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 280;
  c.height = 540;
  const ctx = c.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const cx = 140;

  // Soft warm radiant glow halo around the lampshade (signature B3 glow!)
  const halo = ctx.createRadialGradient(cx, 124, 24, cx, 124, 125);
  halo.addColorStop(0, 'rgba(246, 215, 126, 0.65)');
  halo.addColorStop(0.6, 'rgba(234, 181, 74, 0.22)');
  halo.addColorStop(1, 'rgba(234, 181, 74, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 280, 260);

  // Round metal base at bottom
  ctx.fillStyle = '#c8b48a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cx, 496, 56, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Slender double-lined vertical stand pole
  ctx.fillStyle = '#d4bd8d';
  ctx.fillRect(cx - 6, 174, 12, 322);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.strokeRect(cx - 6, 174, 12, 322);

  // Cute hanging pull-chain with little bead
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx + 26, 174);
  ctx.lineTo(cx + 26, 232);
  ctx.stroke();
  ctx.fillStyle = OCHRE;
  ctx.beginPath();
  ctx.arc(cx + 26, 236, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Classic curved tapered fabric lampshade (bright buttercup-cream inside!)
  const shadeGrad = ctx.createLinearGradient(cx - 62, 68, cx + 62, 178);
  shadeGrad.addColorStop(0, '#f4c762');
  shadeGrad.addColorStop(0.55, '#f9e39e');
  shadeGrad.addColorStop(1, '#e6ae44');
  ctx.fillStyle = shadeGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 38, 68);
  ctx.quadraticCurveTo(cx, 58, cx + 38, 68);
  ctx.lineTo(cx + 66, 168);
  ctx.quadraticCurveTo(cx, 184, cx - 66, 168);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle vertical shade seam & crayon tooth
  ctx.strokeStyle = 'rgba(38, 46, 74, 0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, 64);
  ctx.lineTo(cx, 175);
  ctx.stroke();

  applyCrayonTooth(ctx, c.width, c.height, 512, 0.7);
  return toTex(c);
}
