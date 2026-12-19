import * as THREE from 'three';

/**
 * Procedural B3 mixed-media texture generator.
 * Produces tactile wax-crayon, coloured-pencil, terrazzo, gingham, and
 * hand-lettered textures on raw cotton paper so every 3D surface in the
 * diorama feels hand-illustrated rather than smooth CG.
 */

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

/** Adds subtle toothy cotton paper specks and wax-crayon dry strokes. */
function addCrayonTooth(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  inkColor: string,
  density: number,
  seed: number,
  angle = -0.35,
): void {
  const rand = seededRand(seed);
  ctx.save();
  // Fine paper fibers
  for (let i = 0; i < density * 9; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(255,250,238,0.22)' : 'rgba(49,42,66,0.06)';
    ctx.fillRect(x, y, 1 + rand() * 2, 1 + rand() * 2);
  }
  // Crayon pencil strokes
  ctx.strokeStyle = inkColor;
  ctx.lineCap = 'round';
  for (let i = 0; i < density; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 14 + rand() * 44;
    const a = angle + (rand() - 0.5) * 0.28;
    ctx.globalAlpha = 0.04 + rand() * 0.08;
    ctx.lineWidth = 1.2 + rand() * 2.2;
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
  wainscot?: string;
  wainscotRatio?: number;
  seed?: number;
}): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = seededRand(opts.seed ?? 11);

  ctx.fillStyle = opts.base;
  ctx.fillRect(0, 0, 512, 512);

  // Soft uneven crayon wash near the top & corners
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, opts.shade);
  grad.addColorStop(0.55, 'rgba(0,0,0,0)');
  grad.addColorStop(1, opts.shade);
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  ctx.globalAlpha = 1;

  addCrayonTooth(ctx, 512, 512, opts.shade, 220, (opts.seed ?? 11) + 7, -0.45);

  // Optional wainscoting along lower wall
  if (opts.wainscot) {
    const ratio = opts.wainscotRatio ?? 0.38;
    const topY = Math.round(512 * (1 - ratio));
    ctx.fillStyle = opts.wainscot;
    ctx.fillRect(0, topY, 512, 512 - topY);
    addCrayonTooth(ctx, 512, 512 - topY, '#262135', 140, (opts.seed ?? 11) + 33, Math.PI / 2);

    // Sketchy vertical wood slats
    ctx.strokeStyle = '#312a42';
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.55;
    for (let x = 24; x < 512; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x + (rand() - 0.5) * 2, topY + 6);
      ctx.lineTo(x + (rand() - 0.5) * 2, 512);
      ctx.stroke();
    }
    // Chair rail molding
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#312a42';
    ctx.fillRect(0, topY - 4, 512, 6);
    ctx.fillStyle = '#f5ecdc';
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, topY + 2, 512, 3);
    ctx.globalAlpha = 1;
  }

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
        fill = opts.accent && rand() < 0.28 ? opts.accent : opts.dark;
      }
      ctx.fillStyle = fill;
      ctx.fillRect(x * s, y * s, s, s);

      // Hand-shaded crayon strokes inside dark tiles
      if (isDark) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x * s + 3, y * s + 3, s - 6, s - 6);
        ctx.clip();
        addCrayonTooth(ctx, 512, 512, '#2a2438', 18, (x + 1) * 19 + (y + 1) * 71, -0.5);
        ctx.restore();
      }

      // Terrazzo speckles (B3 Starlight Mall!)
      if (opts.terrazzo) {
        for (let k = 0; k < 14; k++) {
          const px = x * s + 6 + rand() * (s - 12);
          const py = y * s + 6 + rand() * (s - 12);
          const r = 1.6 + rand() * 3.4;
          ctx.fillStyle =
            k % 5 === 0
              ? 'rgba(234, 180, 69, 0.55)'
              : k % 3 === 0
                ? 'rgba(49, 42, 66, 0.25)'
                : 'rgba(247, 239, 224, 0.45)';
          ctx.beginPath();
          ctx.ellipse(px, py, r, r * 0.7, rand() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Imperfect sketchy tile borders
      ctx.strokeStyle = 'rgba(49, 42, 66, 0.34)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * s + 1, y * s + 1, s - 2, s - 2);
    }
  }

  addCrayonTooth(ctx, 512, 512, '#312a42', 120, (opts.seed ?? 42) + 99, 0.35);
  return toTexture(c, 3, 2.5);
}

export function makeGinghamTexture(stripeColor = '#d96342', base = '#fbf5e8'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  const step = 32;
  ctx.fillStyle = stripeColor;
  ctx.globalAlpha = 0.42;
  for (let x = 0; x < 256; x += step * 2) ctx.fillRect(x, 0, step, 256);
  for (let y = 0; y < 256; y += step * 2) ctx.fillRect(0, y, 256, step);
  ctx.globalAlpha = 1;

  addCrayonTooth(ctx, 256, 256, '#312a42', 75, 108, -0.3);
  return toTexture(c, 1.5, 1.5);
}

export function makeWoodTexture(base = '#8f7968', grain = '#312a42', seed = 21): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = grain;
  for (let i = 0; i < 42; i++) {
    const y = rand() * 256;
    ctx.globalAlpha = 0.1 + rand() * 0.16;
    ctx.lineWidth = 1.2 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (rand() - 0.5) * 10, 170, y + (rand() - 0.5) * 10, 256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  addCrayonTooth(ctx, 256, 256, grain, 60, seed + 5, 0.1);
  return toTexture(c);
}

export function makeShutterTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#7c86a3';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = 'rgba(49, 42, 66, 0.25)';
    ctx.fillRect(0, y, 256, 5);
    ctx.fillStyle = 'rgba(251, 245, 232, 0.22)';
    ctx.fillRect(0, y + 5, 256, 3);
  }
  addCrayonTooth(ctx, 256, 256, '#2f3659', 90, 55, 0.05);
  return toTexture(c);
}

export function makeSignTexture(
  text: string,
  opts: { bg: string; ink: string; border?: string; font?: string; size?: number } ,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = opts.bg;
  ctx.fillRect(0, 0, 512, 160);
  addCrayonTooth(ctx, 512, 160, opts.ink, 55, text.length * 13);

  ctx.strokeStyle = opts.border ?? opts.ink;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = opts.ink;
  ctx.font = `700 ${opts.size ?? 54}px ${opts.font ?? 'Georgia, serif'}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 84);
  return toTexture(c);
}

export function makeClockTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#fbf5e8';
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#312a42';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Hour ticks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
    ctx.lineWidth = i % 3 === 0 ? 6 : 3;
    ctx.stroke();
  }
  // Hands set to 2:00
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 56); // 12
  ctx.stroke();
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  const two = (2 / 12) * Math.PI * 2 - Math.PI / 2;
  ctx.lineTo(128 + Math.cos(two) * 62, 128 + Math.sin(two) * 62);
  ctx.stroke();

  ctx.fillStyle = '#312a42';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();
  return toTexture(c);
}

export function makePaintingTexture(variant: 'hills' | 'tower' | 'pasta'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f6efe0';
  ctx.fillRect(0, 0, 256, 256);
  if (variant === 'hills') {
    ctx.fillStyle = '#eab445';
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(175, 80, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#6f7c9e';
    ctx.beginPath();
    ctx.moveTo(0, 200);
    ctx.quadraticCurveTo(90, 120, 190, 185);
    ctx.lineTo(256, 165);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.fill();
    ctx.fillStyle = '#d96342';
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(0, 225);
    ctx.quadraticCurveTo(130, 175, 256, 230);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.fill();
  } else if (variant === 'tower') {
    // Leaning Tower / Eiffel joke sketch
    ctx.strokeStyle = '#312a42';
    ctx.lineWidth = 7;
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
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(128, 134, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eab445';
    ctx.beginPath();
    ctx.arc(128, 128, 40, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  addCrayonTooth(ctx, 256, 256, '#312a42', 55, variant.length * 29);
  ctx.strokeStyle = '#312a42';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);
  return toTexture(c);
}

export function makeKeypadTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 192);
  ctx.fillStyle = '#fbf5e8';
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = '#312a42';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 116, 180);
  // Screen
  ctx.fillStyle = '#312a42';
  ctx.fillRect(20, 22, 62, 32);
  // Blinking LED
  ctx.fillStyle = '#eb8aa8';
  ctx.beginPath();
  ctx.arc(98, 38, 10, 0, Math.PI * 2);
  ctx.fill();
  // Buttons
  ctx.fillStyle = '#6d7794';
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillRect(22 + col * 30, 70 + r * 26, 20, 16);
    }
  }
  return toTexture(c);
}

export function makeLightPoolTexture(hex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(77);
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
  grad.addColorStop(0, hex);
  grad.addColorStop(0.65, hex + '88');
  grad.addColorStop(1, hex + '00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Stippled crayon texture punched into the light pool
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.25})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 3, 2 + rand() * 3);
  }
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c);
}

export function makeShadowBlobTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  grad.addColorStop(0, 'rgba(49, 42, 66, 0.42)');
  grad.addColorStop(0.7, 'rgba(49, 42, 66, 0.16)');
  grad.addColorStop(1, 'rgba(49, 42, 66, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(c);
}
