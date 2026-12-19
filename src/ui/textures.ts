import * as THREE from 'three';

/**
 * Procedural B3 mixed-media texture generator.
 * Produces pure-pigment wax-crayon, coloured-pencil, terrazzo, gingham,
 * arched windows, curved banners, recessed pink doorways, and stippled
 * crayon light cones matching explore_b3_mall_crayon.
 */

const INK = '#2b314d';
const CREAM = '#fbf5e8';
const OCHRE = '#eab445';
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

/** Layered coloured-pencil hatching & toothy cotton paper speckles. */
function addCrayonTooth(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  inkColor: string,
  density: number,
  seed: number,
  angle = -0.45,
): void {
  const rand = seededRand(seed);
  ctx.save();
  // Raw cotton paper flecks letting cream show through wax pigment
  for (let i = 0; i < density * 11; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.4 ? 'rgba(251, 245, 232, 0.28)' : 'rgba(43, 49, 77, 0.08)';
    ctx.fillRect(x, y, 1.2 + rand() * 2.4, 1.2 + rand() * 2.2);
  }
  // Visible diagonal wax-crayon / coloured-pencil strokes
  ctx.strokeStyle = inkColor;
  ctx.lineCap = 'round';
  for (let i = 0; i < density; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 22 + rand() * 58;
    const a = angle + (rand() - 0.5) * 0.24;
    ctx.globalAlpha = 0.06 + rand() * 0.1;
    ctx.lineWidth = 1.4 + rand() * 2.6;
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

  // Hand-shaded darker crayon corner (interior corner where walls meet!)
  const gx0 = opts.cornerSide === 'right' ? 512 : 0;
  const gx1 = opts.cornerSide === 'right' ? 200 : 312;
  const cornerGrad = ctx.createLinearGradient(gx0, 0, gx1, 260);
  cornerGrad.addColorStop(0, opts.shade);
  cornerGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.36;
  ctx.fillStyle = cornerGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle top vignette shading
  const topGrad = ctx.createLinearGradient(0, 0, 0, 220);
  topGrad.addColorStop(0, opts.shade);
  topGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, 512, 512);
  ctx.globalAlpha = 1;

  // Heavy coloured-pencil diagonal shading across the wall
  addCrayonTooth(ctx, 512, 512, opts.shade, 340, (opts.seed ?? 11) + 7, opts.cornerSide === 'right' ? -0.6 : 0.6);

  // Extra cross-hatching tucked into the interior corner (signature B3 look!)
  ctx.save();
  ctx.strokeStyle = opts.shade;
  ctx.lineWidth = 2;
  for (let i = 0; i < 110; i++) {
    const cx = opts.cornerSide === 'right' ? 512 - rand() * 145 : rand() * 145;
    const cy = rand() * 340;
    ctx.globalAlpha = 0.1 + rand() * 0.14;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + (rand() - 0.5) * 44, cy + 20 + rand() * 36);
    ctx.stroke();
  }
  ctx.restore();

  // Optional wood wainscoting (Trattoria) or clean baseboard (Mall)
  if (opts.wainscot) {
    const topY = 318;
    ctx.fillStyle = opts.wainscot;
    ctx.fillRect(0, topY, 512, 512 - topY);
    addCrayonTooth(ctx, 512, 512 - topY, INK, 160, (opts.seed ?? 11) + 33, Math.PI / 2);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = 0.65;
    for (let x = 22; x < 512; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x + (rand() - 0.5) * 2, topY + 6);
      ctx.lineTo(x + (rand() - 0.5) * 2, 512);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = INK;
    ctx.fillRect(0, topY - 4, 512, 7);
    ctx.fillStyle = CREAM;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(0, topY + 3, 512, 4);
    ctx.globalAlpha = 1;
  } else {
    // Crisp B3 cream-and-indigo baseboard molding along bottom
    ctx.fillStyle = CREAM;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(0, 480, 512, 32);
    ctx.globalAlpha = 1;
    ctx.fillStyle = INK;
    ctx.fillRect(0, 476, 512, 5);
  }

  // Sketchy ink framing along top rim
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, 512, 5);

  return toTexture(c);
}

export function makeCheckeredFloorTexture(opts: {
  light: string;
  dark: string;
  accent?: string;
  terrazzo?: boolean;
  tiles?: number;
  seed?: number;
}): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(opts.seed ?? 42);
  const n = opts.tiles ?? 4;
  const s = 512 / n;

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const isDark = (x + y) % 2 === 1;
      let fill = opts.light;
      if (isDark) {
        fill = opts.accent && (x + y * 2) % 5 === 1 ? opts.accent : opts.dark;
      }
      ctx.fillStyle = fill;
      ctx.fillRect(x * s, y * s, s, s);

      // Hand-shaded coloured-pencil strokes inside each tile
      ctx.save();
      ctx.beginPath();
      ctx.rect(x * s + 2, y * s + 2, s - 4, s - 4);
      ctx.clip();
      addCrayonTooth(ctx, 512, 512, isDark ? INK : '#79728a', isDark ? 24 : 10, (x + 1) * 19 + (y + 1) * 71, -0.55);
      ctx.restore();

      // Terrazzo speckles (signature B3 Starlight Mall floor!)
      if (opts.terrazzo) {
        for (let k = 0; k < 16; k++) {
          const px = x * s + 8 + rand() * (s - 16);
          const py = y * s + 8 + rand() * (s - 16);
          const r = 2 + rand() * 4.5;
          ctx.fillStyle =
            k % 5 === 0
              ? 'rgba(234, 180, 69, 0.72)'
              : k % 2 === 0
                ? 'rgba(43, 49, 77, 0.34)'
                : 'rgba(130, 144, 178, 0.45)';
          ctx.beginPath();
          ctx.ellipse(px, py, r, r * 0.65, rand() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Sketchy pencil grout lines
      ctx.strokeStyle = 'rgba(43, 49, 77, 0.46)';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(x * s + 1, y * s + 1, s - 2, s - 2);
    }
  }

  addCrayonTooth(ctx, 512, 512, INK, 110, (opts.seed ?? 42) + 99, 0.35);
  return toTexture(c, 2.5, 2.0);
}

/** Curved arched "STARLIGHT MALL" banner (alpha cutout matching B3!). */
export function makeStarlightBannerTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(640, 220);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Curved ribbon path
  const drawRibbon = (inset: number) => {
    ctx.beginPath();
    ctx.moveTo(32 + inset, 142 - inset * 0.2);
    ctx.quadraticCurveTo(320, 16 + inset * 1.1, 608 - inset, 142 - inset * 0.2);
    ctx.lineTo(596 - inset, 202 - inset * 0.7);
    ctx.quadraticCurveTo(320, 82 + inset * 0.8, 44 + inset, 202 - inset * 0.7);
    ctx.closePath();
  };

  // Cream outer border + honey-ochre ribbon fill
  drawRibbon(0);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = INK;
  ctx.stroke();

  drawRibbon(12);
  ctx.fillStyle = '#f5d27a';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Subtle crayon shading inside banner
  ctx.save();
  drawRibbon(12);
  ctx.clip();
  addCrayonTooth(ctx, 640, 220, '#b57f24', 90, 91, -0.3);
  ctx.restore();

  // Arched hand-lettered "STARLIGHT MALL" text following the curve!
  const text = 'STARLIGHT MALL';
  ctx.font = '700 38px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const startX = 104;
  const endX = 536;
  for (let i = 0; i < text.length; i++) {
    const t = i / (text.length - 1);
    const x = startX + (endX - startX) * t;
    // Parabolic arch matching ribbon center
    const u = (t - 0.5) * 2;
    const y = 106 + u * u * 48;
    const slope = u * 0.4;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(slope);
    ctx.fillText(text[i], 0, 0);
    ctx.restore();
  }

  return toTexture(c);
}

/** Recessed Mall Entrance: transom glass panes + double corrugated security shutters + handles. */
export function makeMallShuttersAssemblyTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 384);
  ctx.lineJoin = 'round';

  // Outer cream doorframe trim
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 374);

  // Top transom window panes (pale dusty blue glass with diagonal sheen)
  ctx.fillStyle = '#b4bfd6';
  ctx.fillRect(20, 20, 472, 72);
  ctx.strokeStyle = 'rgba(251, 245, 232, 0.55)';
  ctx.lineWidth = 8;
  for (let x = 40; x < 480; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 86);
    ctx.lineTo(x + 36, 26);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 472, 72);
  for (const mx of [138, 256, 374]) {
    ctx.beginPath();
    ctx.moveTo(mx, 20);
    ctx.lineTo(mx, 92);
    ctx.stroke();
  }

  // Corrugated steel shutter doors below
  const sy = 104;
  const sh = 264;
  ctx.fillStyle = '#929db8';
  ctx.fillRect(20, sy, 472, sh);
  for (let y = sy + 14; y < sy + sh; y += 18) {
    ctx.fillStyle = 'rgba(43, 49, 77, 0.24)';
    ctx.fillRect(20, y, 472, 5);
    ctx.fillStyle = 'rgba(251, 245, 232, 0.34)';
    ctx.fillRect(20, y + 5, 472, 4);
  }
  addCrayonTooth(ctx, 512, 384, INK, 140, 55, 0.06);

  // Center double-door divider & handles
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.strokeRect(20, sy, 472, sh);
  ctx.beginPath();
  ctx.moveTo(256, sy);
  ctx.lineTo(256, sy + sh);
  ctx.stroke();

  // Twin vertical pull handles
  ctx.fillStyle = CREAM;
  ctx.lineWidth = 5;
  ctx.fillRect(222, sy + 116, 16, 46);
  ctx.strokeRect(222, sy + 116, 16, 46);
  ctx.fillRect(274, sy + 116, 16, 46);
  ctx.strokeRect(274, sy + 116, 16, 46);

  return toTexture(c);
}

/** Recessed blush-pink Trattoria doorway showing a cozy peek of tables inside (straight from B3!). */
export function makePinkDoorwayTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(320, 460);
  ctx.lineJoin = 'round';

  // Outer cream jamb frame
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 320, 460);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 310, 450);

  // Glowing blush-pink trattoria interior gradient
  const grad = ctx.createLinearGradient(24, 24, 296, 450);
  grad.addColorStop(0, '#c8728f');
  grad.addColorStop(0.45, '#ee9bb6');
  grad.addColorStop(1, '#f7c2d0');
  ctx.fillStyle = grad;
  ctx.fillRect(24, 24, 272, 430);

  // Sketchy trattoria corner & table/chairs peeking inside!
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.fillStyle = '#cf7c98';
  // Far wall line
  ctx.beginPath();
  ctx.moveTo(24, 280);
  ctx.lineTo(150, 235);
  ctx.lineTo(296, 268);
  ctx.stroke();

  // Dining table inside doorway
  ctx.fillStyle = '#e592ae';
  ctx.beginPath();
  ctx.moveTo(118, 250);
  ctx.lineTo(235, 224);
  ctx.lineTo(278, 260);
  ctx.lineTo(160, 292);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tablecloth drape & chair legs
  ctx.fillStyle = '#d47c99';
  ctx.beginPath();
  ctx.moveTo(118, 250);
  ctx.lineTo(160, 292);
  ctx.lineTo(160, 355);
  ctx.lineTo(118, 315);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chair silhouette
  ctx.fillStyle = '#8b5c77';
  ctx.fillRect(72, 236, 42, 92);
  ctx.strokeRect(72, 236, 42, 92);
  ctx.fillRect(184, 274, 46, 98);
  ctx.strokeRect(184, 274, 46, 98);

  addCrayonTooth(ctx, 320, 460, INK, 95, 79, -0.4);

  // Inner doorframe shadow
  ctx.fillStyle = 'rgba(43, 49, 77, 0.25)';
  ctx.fillRect(24, 24, 22, 430);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, 272, 430);

  return toTexture(c);
}

/** Tiny framed mall notice poster mounted next to the trattoria doorway (B3 detail!). */
export function makeWallNoticeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(140, 180);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 140, 180);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 132, 172);
  ctx.fillStyle = BLUSH;
  ctx.fillRect(22, 26, 44, 34);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 26, 44, 34);
  for (const y of [84, 104, 124, 146]) {
    ctx.beginPath();
    ctx.moveTo(22, y);
    ctx.lineTo(114, y);
    ctx.stroke();
  }
  return toTexture(c);
}

/** Arched glowing Italian restaurant window (alpha cutout with rounded arch + mullions!). */
export function makeArchedWindowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(320, 440);
  ctx.lineJoin = 'round';

  const archPath = (inset: number) => {
    ctx.beginPath();
    ctx.moveTo(26 + inset, 412 - inset);
    ctx.lineTo(26 + inset, 166);
    ctx.arc(160, 166, 134 - inset, Math.PI, 0, false);
    ctx.lineTo(294 - inset, 412 - inset);
    ctx.closePath();
  };

  // Cream outer arch frame
  archPath(0);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.stroke();

  // Warm honey-buttercup crayon glass inside
  archPath(16);
  const grad = ctx.createLinearGradient(0, 40, 0, 400);
  grad.addColorStop(0, '#f5d27a');
  grad.addColorStop(0.55, '#eab445');
  grad.addColorStop(1, '#f7dfb0');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  archPath(16);
  ctx.clip();
  addCrayonTooth(ctx, 320, 440, '#b57b22', 110, 44, -0.5);
  ctx.restore();

  archPath(16);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.stroke();

  // Wooden arch mullions + sunburst rays in top arch
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(160, 46);
  ctx.lineTo(160, 396);
  ctx.moveTo(42, 166);
  ctx.lineTo(278, 166);
  ctx.moveTo(42, 282);
  ctx.lineTo(278, 282);
  // Radial arch mullions
  ctx.moveTo(160, 166);
  ctx.lineTo(74, 86);
  ctx.moveTo(160, 166);
  ctx.lineTo(246, 86);
  ctx.stroke();

  // Thick cream sill along bottom
  ctx.fillStyle = CREAM;
  ctx.fillRect(10, 402, 300, 28);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.strokeRect(10, 402, 300, 28);

  return toTexture(c);
}

/** Stippled triangular crayon cone of light descending from a floor lamp (signature B3 look!). */
export function makeLightConeTexture(hex = OCHRE): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 320);
  const rand = seededRand(83);

  ctx.beginPath();
  ctx.moveTo(96, 8);
  ctx.lineTo(160, 8);
  ctx.lineTo(246, 304);
  ctx.quadraticCurveTo(128, 324, 10, 304);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 8, 0, 315);
  grad.addColorStop(0, hex + 'bb');
  grad.addColorStop(0.55, hex + '70');
  grad.addColorStop(1, hex + '18');
  ctx.fillStyle = grad;
  ctx.fill();

  // Stippled crayon paper tooth punched out for airy hand-shaded light rays!
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.12 + rand() * 0.42})`;
    ctx.fillRect(rand() * 256, rand() * 320, 1.5 + rand() * 3, 1.5 + rand() * 3);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

/** Gerald's soft triangular stippled crayon torch beam on the floor. */
export function makeTorchBeamTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 160);
  const rand = seededRand(97);

  ctx.beginPath();
  ctx.moveTo(12, 80);
  ctx.lineTo(244, 14);
  ctx.quadraticCurveTo(256, 80, 244, 146);
  ctx.closePath();

  const grad = ctx.createLinearGradient(12, 80, 248, 80);
  grad.addColorStop(0, '#f7d87c');
  grad.addColorStop(0.65, '#eab44588');
  grad.addColorStop(1, '#eab44500');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.1 + rand() * 0.35})`;
    ctx.fillRect(rand() * 256, rand() * 160, 2 + rand() * 2.5, 2 + rand() * 2.5);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

export function makeGinghamTexture(stripeColor = '#d96342', base = CREAM): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  const step = 32;
  ctx.fillStyle = stripeColor;
  ctx.globalAlpha = 0.48;
  for (let x = 0; x < 256; x += step * 2) ctx.fillRect(x, 0, step, 256);
  for (let y = 0; y < 256; y += step * 2) ctx.fillRect(0, y, 256, step);
  ctx.globalAlpha = 1;

  addCrayonTooth(ctx, 256, 256, INK, 95, 108, -0.35);
  return toTexture(c, 1.4, 1.4);
}

export function makeWoodTexture(base = '#c49a5d', grain = INK, seed = 21): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = grain;
  for (let i = 0; i < 48; i++) {
    const y = rand() * 256;
    ctx.globalAlpha = 0.14 + rand() * 0.18;
    ctx.lineWidth = 1.4 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (rand() - 0.5) * 10, 170, y + (rand() - 0.5) * 10, 256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  addCrayonTooth(ctx, 256, 256, grain, 85, seed + 5, 0.12);
  return toTexture(c);
}

export function makeSignTexture(
  text: string,
  opts: { bg: string; ink: string; border?: string; font?: string; size?: number },
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = opts.bg;
  ctx.fillRect(0, 0, 512, 160);
  addCrayonTooth(ctx, 512, 160, opts.ink, 75, text.length * 13);

  ctx.strokeStyle = opts.border ?? opts.ink;
  ctx.lineWidth = 10;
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
  ctx.lineWidth = 12;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84);
    ctx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
    ctx.lineWidth = i % 3 === 0 ? 7 : 3.5;
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 54);
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  const two = (2 / 12) * Math.PI * 2 - Math.PI / 2;
  ctx.lineTo(128 + Math.cos(two) * 62, 128 + Math.sin(two) * 62);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(128, 128, 9, 0, Math.PI * 2);
  ctx.fill();
  return toTexture(c);
}

export function makePaintingTexture(variant: 'hills' | 'tower' | 'pasta'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 256, 256);
  if (variant === 'hills') {
    ctx.fillStyle = OCHRE;
    ctx.globalAlpha = 0.72;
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
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, 225);
    ctx.quadraticCurveTo(130, 175, 256, 230);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.fill();
  } else if (variant === 'tower') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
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
    ctx.globalAlpha = 0.75;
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
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, 240, 240);
  return toTexture(c);
}

export function makeKeypadTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 192);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.strokeRect(5, 5, 118, 182);
  ctx.fillStyle = '#eb8aa8';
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
  grad.addColorStop(0, hex + 'cc');
  grad.addColorStop(0.62, hex + '88');
  grad.addColorStop(1, hex + '00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.12 + rand() * 0.34})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 3, 2 + rand() * 3);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

export function makeShadowBlobTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  grad.addColorStop(0, 'rgba(43, 49, 77, 0.36)');
  grad.addColorStop(0.7, 'rgba(43, 49, 77, 0.14)');
  grad.addColorStop(1, 'rgba(43, 49, 77, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(c);
}
