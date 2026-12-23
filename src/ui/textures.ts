import * as THREE from 'three';

/**
 * High-craft B3 procedural crayon, coloured-pencil & terrazzo texture library.
 * Tuned directly against explore_b3_mall_crayon:
 * - Calm pale cream-stone terrazzo floor grid (NO busy blue checkerboard!)
 * - Rich saturated dusty cobalt-slate walls with heavy corner pencil shading
 * - Bold curved arched STARLIGHT MALL ribbon banner + deeply recessed shutters
 * - Perspective-aligned blush-pink doorway light shaft + dramatic golden crayon lamp cone
 * - Hand-torn cream cotton paper island silhouette with soft sketchbook drop shadow
 */

const INK = '#262e4a';
const CREAM = '#fbf5e8';
const OCHRE = '#eab54a';
const BLUSH = '#eb8aa8';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function toTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Rich diagonal coloured-pencil rubbing & waxy paper tooth. */
function addCrayonTooth(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  inkColor: string,
  density: number,
  seed: number,
  angle = -0.55,
): void {
  const rand = seededRand(seed);
  ctx.save();
  // Raw cotton paper grain peeking through pigment
  for (let i = 0; i < density * 12; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.4 ? 'rgba(251, 245, 232, 0.24)' : 'rgba(38, 46, 74, 0.09)';
    ctx.fillRect(x, y, 1.4 + rand() * 2.4, 1.3 + rand() * 2.2);
  }
  // Bold diagonal coloured-pencil shading strokes
  ctx.strokeStyle = inkColor;
  ctx.lineCap = 'round';
  for (let i = 0; i < density; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 30 + rand() * 76;
    const a = angle + (rand() - 0.5) * 0.2;
    ctx.globalAlpha = 0.08 + rand() * 0.12;
    ctx.lineWidth = 1.8 + rand() * 3.0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
}

export function makeCrayonWallTexture(opts: {
  base: string;
  shade: string;
  cornerSide: 'left' | 'right';
  wainscot?: string;
  seed?: number;
}): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(opts.seed ?? 11);

  ctx.fillStyle = opts.base;
  ctx.fillRect(0, 0, 512, 512);

  // Strong coloured-pencil corner shadow where the two walls meet (signature B3 depth!)
  const gx0 = opts.cornerSide === 'right' ? 512 : 0;
  const gx1 = opts.cornerSide === 'right' ? 160 : 352;
  const cornerGrad = ctx.createLinearGradient(gx0, 0, gx1, 240);
  cornerGrad.addColorStop(0, opts.shade);
  cornerGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.52;
  ctx.fillStyle = cornerGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle dark rubbing along the outer vertical edge too (like B3 left wall!)
  const ox0 = opts.cornerSide === 'right' ? 0 : 512;
  const ox1 = opts.cornerSide === 'right' ? 165 : 347;
  const outerGrad = ctx.createLinearGradient(ox0, 0, ox1, 180);
  outerGrad.addColorStop(0, opts.shade);
  outerGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = outerGrad;
  ctx.fillRect(0, 0, 512, 512);
  ctx.globalAlpha = 1;

  addCrayonTooth(ctx, 512, 512, opts.shade, 440, (opts.seed ?? 11) + 7, opts.cornerSide === 'right' ? -0.62 : 0.62);

  // Extra dense pencil cross-hatching tucked into the corner crease
  ctx.save();
  ctx.strokeStyle = opts.shade;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 160; i++) {
    const cx = opts.cornerSide === 'right' ? 512 - rand() * 140 : rand() * 140;
    const cy = rand() * 380;
    ctx.globalAlpha = 0.14 + rand() * 0.18;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + (rand() - 0.5) * 46, cy + 26 + rand() * 44);
    ctx.stroke();
  }
  ctx.restore();

  if (opts.wainscot) {
    const topY = 316;
    ctx.fillStyle = opts.wainscot;
    ctx.fillRect(0, topY, 512, 512 - topY);
    addCrayonTooth(ctx, 512, 512 - topY, INK, 200, (opts.seed ?? 11) + 33, Math.PI / 2);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.72;
    for (let x = 22; x < 512; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x + (rand() - 0.5) * 2, topY + 6);
      ctx.lineTo(x + (rand() - 0.5) * 2, 512);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = INK;
    ctx.fillRect(0, topY - 5, 512, 8);
    ctx.fillStyle = CREAM;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, topY + 3, 512, 5);
    ctx.globalAlpha = 1;
  } else {
    // Crisp B3 light-cream baseboard molding along the floor seam
    ctx.fillStyle = '#e7e1d4';
    ctx.fillRect(0, 476, 512, 36);
    ctx.fillStyle = INK;
    ctx.fillRect(0, 472, 512, 6);
    ctx.fillRect(0, 506, 512, 6);
  }

  // Bold hand-inked architectural borders around all 4 edges of the wall panel
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 502);

  return toTexture(c);
}

/**
 * Calm, luminous B3 terrazzo stone grid floor (matching explore_b3_mall_crayon!).
 * NO busy checkerboard — pale warm stone tiles with pencil grout lines, organic
 * chunky terrazzo flecks, and subtle indigo crayon edge shading so light beams &
 * characters POP immediately.
 */
export function makeTerrazzoFloorTexture(opts: {
  base?: string;
  warmTint?: string;
  grid?: number;
  terrazzo?: boolean;
  seed?: number;
}): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(768, 768);
  const rand = seededRand(opts.seed ?? 51);
  const grid = opts.grid ?? 6;
  const s = 768 / grid;

  // Base warm pale cream-stone paper
  ctx.fillStyle = opts.base ?? '#e8e2d5';
  ctx.fillRect(0, 0, 768, 768);

  // Subtle tile-to-tile tonal warmth variation (very gentle, never high-contrast!)
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const alt = (x + y) % 2 === 1;
      ctx.fillStyle = alt ? (opts.warmTint ?? '#dcd7cb') : (opts.base ?? '#ece6d9');
      ctx.fillRect(x * s, y * s, s, s);

      // Gentle pencil shading inside each stone slab
      ctx.save();
      ctx.beginPath();
      ctx.rect(x * s + 3, y * s + 3, s - 6, s - 6);
      ctx.clip();
      addCrayonTooth(ctx, 768, 768, '#5a6380', alt ? 14 : 8, (x + 1) * 31 + (y + 1) * 89, -0.5);
      ctx.restore();

      // Chunky organic terrazzo flecks (signature B3 Starlight Mall floor!)
      if (opts.terrazzo) {
        const count = 9 + Math.floor(rand() * 8);
        for (let k = 0; k < count; k++) {
          const px = x * s + 10 + rand() * (s - 20);
          const py = y * s + 10 + rand() * (s - 20);
          const rx = 2.4 + rand() * 5.8;
          const ry = 1.8 + rand() * 4.2;
          ctx.fillStyle =
            k % 5 === 0
              ? 'rgba(218, 166, 62, 0.62)'
              : k % 2 === 0
                ? 'rgba(54, 65, 99, 0.55)'
                : 'rgba(122, 134, 166, 0.42)';
          ctx.beginPath();
          ctx.ellipse(px, py, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Soft perimeter crayon shading along the front & wall edges (grounds the diorama!)
  const edgeGrad = ctx.createRadialGradient(384, 384, 210, 384, 384, 530);
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(62, 72, 108, 0.22)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, 768, 768);

  // Hand-drawn slightly sketchy indigo grout grid lines
  ctx.strokeStyle = 'rgba(46, 56, 88, 0.55)';
  ctx.lineWidth = 3.2;
  for (let i = 0; i <= grid; i++) {
    const p = i * s;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p + (rand() - 0.5) * 3, 768);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(768, p + (rand() - 0.5) * 3);
    ctx.stroke();
  }

  addCrayonTooth(ctx, 768, 768, INK, 160, (opts.seed ?? 51) + 99, 0.4);

  // Bold dark-indigo outer room edge framing
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 756, 756);

  return toTexture(c);
}

/** Bold, chunky curved arched "STARLIGHT MALL" banner (matching B3's huge prominent sign!). */
export function makeStarlightBannerTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(768, 280);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawRibbon = (dx: number, dy: number, inset: number) => {
    ctx.beginPath();
    ctx.moveTo(28 + dx + inset, 152 + dy - inset * 0.15);
    ctx.quadraticCurveTo(384 + dx, 8 + dy + inset * 1.15, 740 + dx - inset, 152 + dy - inset * 0.15);
    ctx.lineTo(724 + dx - inset, 248 + dy - inset * 0.7);
    ctx.quadraticCurveTo(384 + dx, 114 + dy + inset * 0.85, 44 + dx + inset, 248 + dy - inset * 0.7);
    ctx.closePath();
  };

  // 3D golden-ochre side thickness / drop shadow underneath ribbon
  drawRibbon(0, 12, 0);
  ctx.fillStyle = '#cf9634';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Main warm buttercup-cream ribbon face
  drawRibbon(0, 0, 0);
  const grad = ctx.createLinearGradient(0, 20, 0, 240);
  grad.addColorStop(0, '#fae4a6');
  grad.addColorStop(1, '#f0c462');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Inner pencil accent border
  drawRibbon(0, 0, 12);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(38, 46, 74, 0.35)';
  ctx.stroke();

  ctx.save();
  drawRibbon(0, 0, 10);
  ctx.clip();
  addCrayonTooth(ctx, 768, 280, '#b57f24', 110, 91, -0.35);
  ctx.restore();

  // Bold hand-lettered curved "STARLIGHT MALL" text!
  const text = 'STARLIGHT MALL';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const startX = 96;
  const endX = 672;
  for (let i = 0; i < text.length; i++) {
    const t = i / (text.length - 1);
    const x = startX + (endX - startX) * t;
    const u = (t - 0.5) * 2;
    const y = 118 + u * u * 68;
    const slope = u * 0.42;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(slope);
    ctx.fillText(text[i], 0, 0);
    ctx.restore();
  }

  return toTexture(c);
}

/** Deeply recessed Mall Entrance: transom glass + ribbed double corrugated shutters + handles. */
export function makeMallShuttersAssemblyTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(560, 420);
  ctx.lineJoin = 'round';

  // Thick cream doorframe surround
  ctx.fillStyle = '#e7e1d4';
  ctx.fillRect(0, 0, 560, 420);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 548, 408);

  // Transom glass panes across top
  ctx.fillStyle = '#c5cddf';
  ctx.fillRect(22, 22, 516, 82);
  ctx.strokeStyle = 'rgba(251, 245, 232, 0.65)';
  ctx.lineWidth = 10;
  for (let x = 44; x < 520; x += 86) {
    ctx.beginPath();
    ctx.moveTo(x, 96);
    ctx.lineTo(x + 40, 28);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.strokeRect(22, 22, 516, 82);
  for (const mx of [150, 280, 410]) {
    ctx.beginPath();
    ctx.moveTo(mx, 22);
    ctx.lineTo(mx, 104);
    ctx.stroke();
  }

  // Deep recessed shadow under transom bar
  const sy = 116;
  const sh = 288;
  ctx.fillStyle = '#a7b0c6';
  ctx.fillRect(22, sy, 516, sh);

  // Ribbed horizontal steel shutter slats
  for (let y = sy + 16; y < sy + sh; y += 20) {
    ctx.fillStyle = 'rgba(38, 46, 74, 0.32)';
    ctx.fillRect(22, y, 516, 6);
    ctx.fillStyle = 'rgba(251, 245, 232, 0.42)';
    ctx.fillRect(22, y + 6, 516, 4);
  }
  addCrayonTooth(ctx, 560, 420, INK, 160, 55, 0.08);

  // Inner frame shadows + center split + pull handles
  ctx.fillStyle = 'rgba(38, 46, 74, 0.22)';
  ctx.fillRect(22, sy, 516, 14);
  ctx.fillRect(22, sy, 14, sh);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.strokeRect(22, sy, 516, sh);
  ctx.beginPath();
  ctx.moveTo(280, sy);
  ctx.lineTo(280, sy + sh);
  ctx.stroke();

  ctx.fillStyle = CREAM;
  ctx.lineWidth = 5.5;
  ctx.fillRect(244, sy + 128, 17, 50);
  ctx.strokeRect(244, sy + 128, 17, 50);
  ctx.fillRect(299, sy + 128, 17, 50);
  ctx.strokeRect(299, sy + 128, 17, 50);

  return toTexture(c);
}

/** Recessed blush-pink Trattoria doorway with authentic jamb depth & dining tables inside! */
export function makePinkDoorwayTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(340, 480);
  ctx.lineJoin = 'round';

  // Thick cream doorframe casing
  ctx.fillStyle = '#ebe4d6';
  ctx.fillRect(0, 0, 340, 480);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 328, 468);

  // Blush-pink illuminated trattoria interior
  const grad = ctx.createLinearGradient(28, 28, 312, 468);
  grad.addColorStop(0, '#c27893');
  grad.addColorStop(0.5, '#e69ab3');
  grad.addColorStop(1, '#f5c2d1');
  ctx.fillStyle = grad;
  ctx.fillRect(26, 26, 288, 446);

  // Inner wall crease & far booth/tables peeking inside (straight from B3!)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(26, 240);
  ctx.lineTo(132, 200);
  ctx.lineTo(314, 246);
  ctx.stroke();

  // Back dining chair & table
  ctx.fillStyle = '#cf859f';
  ctx.beginPath();
  ctx.moveTo(106, 244);
  ctx.lineTo(222, 214);
  ctx.lineTo(280, 248);
  ctx.lineTo(164, 282);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Table legs
  ctx.beginPath();
  ctx.moveTo(130, 270);
  ctx.lineTo(130, 346);
  ctx.moveTo(176, 278);
  ctx.lineTo(176, 358);
  ctx.moveTo(256, 256);
  ctx.lineTo(256, 336);
  ctx.stroke();

  // Cozy wooden chair in foreground of doorway
  ctx.fillStyle = '#a86b84';
  ctx.fillRect(68, 224, 46, 98);
  ctx.strokeRect(68, 224, 46, 98);
  ctx.fillRect(184, 264, 48, 108);
  ctx.strokeRect(184, 264, 48, 108);

  addCrayonTooth(ctx, 340, 480, INK, 110, 79, -0.45);

  // Recessed cream side-jamb thickness on right side of opening
  ctx.fillStyle = '#dfd8ca';
  ctx.fillRect(284, 26, 30, 446);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.strokeRect(284, 26, 30, 446);
  ctx.strokeRect(26, 26, 288, 446);

  return toTexture(c);
}

/** Crisp rectangular perspective floor light shaft (for pink doorway & trattoria windows!). */
export function makeLightShaftTexture(hex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(320, 240);
  const rand = seededRand(131);

  const grad = ctx.createLinearGradient(0, 120, 320, 120);
  grad.addColorStop(0, hex + 'd8');
  grad.addColorStop(0.55, hex + '82');
  grad.addColorStop(1, hex + '00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 18, 320, 204);

  // Hand-rubbed crayon grain punched through the light shaft
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.1 + rand() * 0.34})`;
    ctx.fillRect(rand() * 320, rand() * 240, 2 + rand() * 3.5, 2 + rand() * 3);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

/** Tiny framed mall notice poster beside the trattoria doorway. */
export function makeWallNoticeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(140, 180);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 140, 180);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.strokeRect(4, 4, 132, 172);
  ctx.fillStyle = BLUSH;
  ctx.fillRect(22, 26, 46, 36);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 26, 46, 36);
  for (const y of [86, 106, 126, 148]) {
    ctx.beginPath();
    ctx.moveTo(22, y);
    ctx.lineTo(116, y);
    ctx.stroke();
  }
  return toTexture(c);
}

/** Arched glowing Italian restaurant window (rounded Roman arch + mullions). */
export function makeArchedWindowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(320, 440);
  ctx.lineJoin = 'round';

  const archPath = (inset: number) => {
    ctx.beginPath();
    ctx.moveTo(24 + inset, 412 - inset);
    ctx.lineTo(24 + inset, 166);
    ctx.arc(160, 166, 136 - inset, Math.PI, 0, false);
    ctx.lineTo(296 - inset, 412 - inset);
    ctx.closePath();
  };

  archPath(0);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 11;
  ctx.stroke();

  archPath(16);
  const grad = ctx.createLinearGradient(0, 40, 0, 400);
  grad.addColorStop(0, '#fae094');
  grad.addColorStop(0.55, '#eab54a');
  grad.addColorStop(1, '#f8e3b0');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  archPath(16);
  ctx.clip();
  addCrayonTooth(ctx, 320, 440, '#b57b22', 120, 44, -0.5);
  ctx.restore();

  archPath(16);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(160, 44);
  ctx.lineTo(160, 396);
  ctx.moveTo(40, 166);
  ctx.lineTo(280, 166);
  ctx.moveTo(40, 282);
  ctx.lineTo(280, 282);
  ctx.moveTo(160, 166);
  ctx.lineTo(74, 86);
  ctx.moveTo(160, 166);
  ctx.lineTo(246, 86);
  ctx.stroke();

  ctx.fillStyle = CREAM;
  ctx.fillRect(10, 402, 300, 30);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 402, 300, 30);

  return toTexture(c);
}

/** Wide, luminous, stippled golden-ochre crayon light cone descending from the mall floor lamp! */
export function makeLightConeTexture(hex = OCHRE): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(320, 380);
  const rand = seededRand(83);

  ctx.beginPath();
  ctx.moveTo(114, 6);
  ctx.lineTo(206, 6);
  ctx.lineTo(310, 344);
  ctx.quadraticCurveTo(160, 376, 10, 344);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 6, 0, 370);
  grad.addColorStop(0, hex + 'd6');
  grad.addColorStop(0.55, hex + '8e');
  grad.addColorStop(1, hex + '24');
  ctx.fillStyle = grad;
  ctx.fill();

  // Heavy stippled wax-crayon grain punched into the cone (iconic B3 texture!)
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.14 + rand() * 0.45})`;
    ctx.fillRect(rand() * 320, rand() * 380, 1.6 + rand() * 3.2, 1.6 + rand() * 3.2);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

/** Gerald's crisp golden crayon flashlight beam projecting toward the bench. */
export function makeTorchBeamTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(280, 160);
  const rand = seededRand(97);

  ctx.beginPath();
  ctx.moveTo(8, 80);
  ctx.lineTo(268, 12);
  ctx.quadraticCurveTo(280, 80, 268, 148);
  ctx.closePath();

  const grad = ctx.createLinearGradient(8, 80, 272, 80);
  grad.addColorStop(0, '#fbe39a');
  grad.addColorStop(0.55, '#eab54a9e');
  grad.addColorStop(1, '#eab54a00');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.12 + rand() * 0.36})`;
    ctx.fillRect(rand() * 280, rand() * 160, 2 + rand() * 2.8, 2 + rand() * 2.6);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

/**
 * Hand-torn hexagonal cream cotton paper island silhouette + soft drop shadow
 * drawn directly behind the isometric room (signature B3 framed-vignette look!).
 */
export function makeTornPaperBackdropTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);
  const rand = seededRand(777);

  // Hexagon vertices aligned to our 7.8 × 7.8 × 4.2 isometric cube with even torn margin
  const pts: [number, number][] = [
    [512, 42],   // top corner peak
    [958, 302],  // upper-right wall corner
    [958, 690],  // lower-right floor corner
    [512, 962],  // bottom floor tip
    [66, 690],   // lower-left floor corner
    [66, 302],   // upper-left wall corner
  ];

  // Subdivide each edge with subtle organic hand-torn paper irregularity!
  const torn: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const segs = 14;
    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      const jitter = s === 0 ? 0 : (rand() - 0.5) * 9;
      const nx = -(b[1] - a[1]);
      const ny = b[0] - a[0];
      const len = Math.hypot(nx, ny) || 1;
      torn.push([
        a[0] + (b[0] - a[0]) * t + (nx / len) * jitter,
        a[1] + (b[1] - a[1]) * t + (ny / len) * jitter,
      ]);
    }
  }

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(torn[0][0], torn[0][1]);
    for (let i = 1; i < torn.length; i++) ctx.lineTo(torn[i][0], torn[i][1]);
    ctx.closePath();
  };

  // Soft realistic drop shadow onto the sketchbook page
  ctx.save();
  ctx.shadowColor = 'rgba(38, 46, 74, 0.24)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 12;
  trace();
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.restore();

  // Subtle paper deckle edge line
  trace();
  ctx.strokeStyle = 'rgba(176, 164, 142, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();

  return toTexture(c);
}

export function makeGinghamTexture(stripeColor = '#d96342', base = CREAM): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  const step = 32;
  ctx.fillStyle = stripeColor;
  ctx.globalAlpha = 0.52;
  for (let x = 0; x < 256; x += step * 2) ctx.fillRect(x, 0, step, 256);
  for (let y = 0; y < 256; y += step * 2) ctx.fillRect(0, y, 256, step);
  ctx.globalAlpha = 1;

  addCrayonTooth(ctx, 256, 256, INK, 110, 108, -0.35);
  return toTexture(c, 1.35, 1.35);
}

export function makeWoodTexture(base = '#d4a65e', grain = INK, seed = 21): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = grain;
  for (let i = 0; i < 52; i++) {
    const y = rand() * 256;
    ctx.globalAlpha = 0.16 + rand() * 0.2;
    ctx.lineWidth = 1.6 + rand() * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (rand() - 0.5) * 10, 170, y + (rand() - 0.5) * 10, 256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  addCrayonTooth(ctx, 256, 256, grain, 95, seed + 5, 0.12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);
  return toTexture(c);
}

export function makeSignTexture(
  text: string,
  opts: { bg: string; ink: string; border?: string; font?: string; size?: number },
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = opts.bg;
  ctx.fillRect(0, 0, 512, 160);
  addCrayonTooth(ctx, 512, 160, opts.ink, 80, text.length * 13);

  ctx.strokeStyle = opts.border ?? opts.ink;
  ctx.lineWidth = 11;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = opts.ink;
  ctx.font = `700 ${opts.size ?? 54}px ${opts.font ?? 'Georgia, serif'}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 84);
  return toTexture(c);
}

export function makeClockTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 14;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82);
    ctx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
    ctx.lineWidth = i % 3 === 0 ? 8 : 4;
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 52);
  ctx.stroke();
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  const two = (2 / 12) * Math.PI * 2 - Math.PI / 2;
  ctx.lineTo(128 + Math.cos(two) * 62, 128 + Math.sin(two) * 62);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(128, 128, 10, 0, Math.PI * 2);
  ctx.fill();
  return toTexture(c);
}

export function makePaintingTexture(variant: 'hills' | 'tower' | 'pasta'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 256, 256);
  if (variant === 'hills') {
    ctx.fillStyle = OCHRE;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.arc(176, 82, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#6f7c9e';
    ctx.beginPath();
    ctx.moveTo(0, 200);
    ctx.quadraticCurveTo(90, 120, 190, 185);
    ctx.lineTo(256, 165);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.fill();
    ctx.fillStyle = '#d96342';
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(0, 225);
    ctx.quadraticCurveTo(130, 175, 256, 230);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.fill();
  } else if (variant === 'tower') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(128, 34);
    ctx.lineTo(86, 224);
    ctx.moveTo(128, 34);
    ctx.lineTo(170, 224);
    ctx.moveTo(98, 165);
    ctx.lineTo(158, 165);
    ctx.moveTo(108, 118);
    ctx.lineTo(148, 118);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#d96342';
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.arc(128, 134, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = OCHRE;
    ctx.beginPath();
    ctx.arc(128, 128, 40, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  addCrayonTooth(ctx, 256, 256, INK, 65, variant.length * 29);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 238, 238);
  return toTexture(c);
}

export function makeKeypadTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 192);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 182);
  ctx.fillStyle = BLUSH;
  ctx.fillRect(20, 22, 88, 36);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 22, 88, 36);
  ctx.fillStyle = '#6d7794';
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillRect(22 + col * 30, 74 + r * 26, 20, 16);
    }
  }
  return toTexture(c);
}

export function makeLightPoolTexture(hex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(77);
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, hex + 'e0');
  grad.addColorStop(0.6, hex + '95');
  grad.addColorStop(1, hex + '00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.12 + rand() * 0.36})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 3, 2 + rand() * 3);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

export function makeShadowBlobTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  grad.addColorStop(0, 'rgba(38, 46, 74, 0.38)');
  grad.addColorStop(0.7, 'rgba(38, 46, 74, 0.14)');
  grad.addColorStop(1, 'rgba(38, 46, 74, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(c);
}

/**
 * The light that falls through an arched window: a soft arch with the window's
 * bars left dark, rubbed with crayon grain. Used for the glowing glass and,
 * skewed onto the floor, for the pane-shaped pool of light it throws.
 */
export function makeWindowLightTexture(hex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 400);
  const rand = seededRand(57);
  const arch = (inset: number) => {
    ctx.beginPath();
    ctx.moveTo(8 + inset, 392 - inset);
    ctx.lineTo(8 + inset, 114);
    ctx.ellipse(128, 114, 120 - inset, 106 - inset, 0, Math.PI, 0, false);
    ctx.lineTo(248 - inset, 392 - inset);
    ctx.closePath();
  };

  // Soft-edged arch of light kept cleanly inside the frame
  ctx.save();
  ctx.shadowColor = hex;
  ctx.shadowBlur = 8;
  ctx.fillStyle = hex;
  arch(16);
  ctx.fill();
  ctx.restore();

  // The bars of the windows in trattoria-round.jpg: one down the middle, two across
  ctx.globalCompositeOperation = 'destination-out';
  ctx.strokeStyle = 'rgba(0,0,0,0.88)';
  ctx.shadowColor = 'rgba(0,0,0,1)';
  ctx.shadowBlur = 4;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(125, 8);
  ctx.lineTo(125, 392);
  ctx.moveTo(8, 138);
  ctx.lineTo(248, 138);
  ctx.moveTo(8, 260);
  ctx.lineTo(248, 260);
  ctx.stroke();

  // Crayon tooth
  ctx.shadowBlur = 0;
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.3})`;
    ctx.fillRect(rand() * 256, rand() * 400, 1.5 + rand() * 3, 1.5 + rand() * 2.5);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

/** A slanting beam of window light: rounded arch crown with soft top fade, fading smoothly to the floor. */
export function makeWindowShaftTexture(hex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(91);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, hex + '00');
  grad.addColorStop(0.16, hex + 'a8');
  grad.addColorStop(0.58, hex + '44');
  grad.addColorStop(1.0, hex + '00');

  // Rounded arch crown so no straight diagonal cutoff shows above or across the window arch
  ctx.save();
  ctx.shadowColor = hex;
  ctx.shadowBlur = 16;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(14, 256);
  ctx.lineTo(14, 70);
  ctx.ellipse(128, 70, 114, 70, 0, Math.PI, 0, false);
  ctx.lineTo(242, 256);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Soft side edges so the beam has no hard border
  ctx.globalCompositeOperation = 'destination-out';
  for (const [x0, x1] of [[0, 38], [256, 218]] as const) {
    const edge = ctx.createLinearGradient(x0, 0, x1, 0);
    edge.addColorStop(0, 'rgba(0,0,0,1)');
    edge.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = edge;
    ctx.fillRect(Math.min(x0, x1), 0, 38, 256);
  }
  // Faint rays, and crayon grain
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.12 + rand() * 0.2})`;
    ctx.fillRect(20 + rand() * 216, 0, 3 + rand() * 8, 256);
  }
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.28})`;
    ctx.fillRect(rand() * 256, rand() * 256, 1.5 + rand() * 3, 1.5 + rand() * 2.5);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

/**
 * Soft downward cone of light for an additive floor lamp layer.
 * Bright right under the shade (top), flaring smoothly toward the floor pool (bottom),
 * with feathered sides and chalky crayon grain.
 */
export function makeLampConeLightTexture(hex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 320);
  const rand = seededRand(143);

  const grad = ctx.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, hex + 'd8');
  grad.addColorStop(0.45, hex + '7a');
  grad.addColorStop(0.85, hex + '2a');
  grad.addColorStop(1, hex + '00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 320);

  // Soft side feather so the cone edges blend smoothly into the slate wall
  ctx.globalCompositeOperation = 'destination-out';
  for (const [x0, x1] of [[0, 44], [256, 212]] as const) {
    const edge = ctx.createLinearGradient(x0, 0, x1, 0);
    edge.addColorStop(0, 'rgba(0,0,0,1)');
    edge.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = edge;
    ctx.fillRect(Math.min(x0, x1), 0, 44, 320);
  }
  // Subtle vertical light streaks & chalky crayon tooth
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.1 + rand() * 0.16})`;
    ctx.fillRect(36 + rand() * 184, 0, 3 + rand() * 8, 320);
  }
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.3})`;
    ctx.fillRect(rand() * 256, rand() * 320, 1.5 + rand() * 3, 1.5 + rand() * 2.5);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

/**
 * Perspective doorway light spill for additive floor blending:
 * bright at the threshold edge (top of texture), fading cleanly into the room (bottom),
 * with soft side edges and crayon grain.
 */
export function makeDoorwayLightTexture(hex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(167);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, hex + 'dc');
  grad.addColorStop(0.5, hex + '74');
  grad.addColorStop(1, hex + '00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.globalCompositeOperation = 'destination-out';
  for (const [x0, x1] of [[0, 38], [256, 218]] as const) {
    const edge = ctx.createLinearGradient(x0, 0, x1, 0);
    edge.addColorStop(0, 'rgba(0,0,0,1)');
    edge.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = edge;
    ctx.fillRect(Math.min(x0, x1), 0, 38, 256);
  }
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.28})`;
    ctx.fillRect(rand() * 256, rand() * 256, 1.5 + rand() * 3, 1.5 + rand() * 2.5);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

/**
 * Soft additive flashlight cone projecting from left (x=0) to right (x=256),
 * feathered along its sides and far edge with crayon grain.
 */
export function makeTorchConeLightTexture(hex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 160);
  const rand = seededRand(193);

  ctx.beginPath();
  ctx.moveTo(0, 68);
  ctx.lineTo(252, 8);
  ctx.quadraticCurveTo(256, 80, 252, 152);
  ctx.lineTo(0, 92);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 80, 256, 80);
  grad.addColorStop(0, hex + 'e6');
  grad.addColorStop(0.55, hex + '80');
  grad.addColorStop(1, hex + '00');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.globalCompositeOperation = 'destination-out';
  // Soften top & bottom edges slightly
  for (const [y0, y1] of [[0, 24], [160, 136]] as const) {
    const edge = ctx.createLinearGradient(0, y0, 0, y1);
    edge.addColorStop(0, 'rgba(0,0,0,0.85)');
    edge.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, Math.min(y0, y1), 256, 24);
  }
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.28})`;
    ctx.fillRect(rand() * 256, rand() * 160, 1.5 + rand() * 2.8, 1.5 + rand() * 2.5);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

/** A small cream four-pointed star with a warm glow, for things worth a look. */
export function makeSparkleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 176; // 4 px for each stage px, so it stays crisp on phones
  const ctx = c.getContext('2d')!;
  const mid = 88;
  const tip = 29;
  const waist = 7;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? waist * Math.SQRT2 : tip;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    ctx.lineTo(mid + Math.cos(a) * r, mid + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#fff6c9';
  for (const [blur, colour] of [[48, 'rgba(234, 180, 69, 0.6)'], [20, 'rgba(255, 236, 160, 0.9)']] as const) {
    ctx.shadowBlur = blur;
    ctx.shadowColor = colour;
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
