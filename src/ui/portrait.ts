import { getCachedImage } from '../engine/preloader';

// The round portraits in the dialogue card. Every mood of a character is drawn
// at one size with the eyes in one place, so only the face changes between
// lines. The whole head stays clear of the circle's edge, and the shoulders,
// which stop in a ragged edge in the paintings, are carried on until they leave it.

const SIZE = 330; // three times its size on the stage

interface Face {
  /** Midway between the eyes (or the near eye, side-on), in the picture's px. */
  eyes: [number, number];
  /** How far down the head reaches, ears, beak and all. */
  chin: number;
  /** Brings this mood's eyes to the same size as the others'. */
  scale?: number;
}

const FACES: Record<string, Face> = {
  'portrait.tabby.neutral': { eyes: [135, 155], chin: 225 },
  'portrait.tabby.happy': { eyes: [135, 155], chin: 225 },
  'portrait.tabby.worried': { eyes: [178, 126], chin: 215, scale: 0.9 },
  'portrait.tabby.smug': { eyes: [135, 155], chin: 225 },
  'portrait.bea.neutral': { eyes: [147, 89], chin: 150 },
  'portrait.gerald.neutral': { eyes: [215, 142], chin: 300 },
  'portrait.gerald.sleepy': { eyes: [168, 151], chin: 300 },
  'portrait.gerald.nervous': { eyes: [166, 146], chin: 260 },
  'portrait.freya.neutral': { eyes: [161, 104], chin: 180 },
  'portrait.freya.startled': { eyes: [165, 123], chin: 235 },
  'portrait.freya.distressed': { eyes: [126, 144], chin: 260 },
  'portrait.zoe.neutral': { eyes: [135, 158], chin: 240 },
  'portrait.zoe.excited': { eyes: [137, 133], chin: 215 },
  'portrait.zoe.sheepish': { eyes: [133, 170], chin: 250 },
  'portrait.alvin.neutral': { eyes: [211, 67], chin: 225 },
  'portrait.alvin.dreamy': { eyes: [217, 55], chin: 235 },
  'portrait.alvin.worried': { eyes: [192, 74], chin: 235 },
  'portrait.alex.neutral': { eyes: [187, 95], chin: 265 },
  'portrait.alex.performing': { eyes: [172, 52], chin: 245 },
  'portrait.alex.worried': { eyes: [139, 93], chin: 275 },
  'portrait.marcus.neutral': { eyes: [218, 152], chin: 260 },
  'portrait.marcus.thrilled': { eyes: [155, 105], chin: 250 },
  'portrait.marcus.suspicious': { eyes: [160, 160], chin: 270 },
  'portrait.montegro.neutral': { eyes: [200, 129], chin: 230 },
  'portrait.montegro.surprised': { eyes: [147, 129], chin: 225 },
  'portrait.montegro.sad': { eyes: [140, 152], chin: 240 },
  'portrait.juce-robot.neutral': { eyes: [222, 129], chin: 230 },
  'portrait.juce-robot.glitching': { eyes: [179, 136], chin: 230 },
  // Its hands are up beside its head: measured from the head alone, so they don't shrink its other moods
  'portrait.juce-robot.delighted': { eyes: [186, 122], chin: 45 },
};

/** The circle, measured from the eyes. */
interface Frame {
  x: number;
  y: number;
  r: number;
}

const frames = new Map<string, Frame>();
const pictures = new Map<string, HTMLCanvasElement>();

export function roundPortrait(key: string): HTMLCanvasElement {
  let pic = pictures.get(key);
  if (!pic) {
    pic = draw(key);
    if (getCachedImage(key)) pictures.set(key, pic);
  }
  pic.className = 'say-portrait';
  pic.setAttribute('aria-hidden', 'true');
  pic.dataset.art = key;
  return pic;
}

function faceOf(key: string, img: HTMLImageElement): Face {
  return FACES[key] ?? { eyes: [img.naturalWidth / 2, img.naturalHeight * 0.4], chin: img.naturalHeight * 0.6 };
}

function pixels(img: HTMLImageElement) {
  const src = document.createElement('canvas');
  const w = (src.width = img.naturalWidth);
  const h = (src.height = img.naturalHeight);
  const ctx = src.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, w, h);
  /** The first and last painted pixel in a row. */
  const span = (y: number): [number, number] | null => {
    const solid = (x: number) => data[(y * w + x) * 4 + 3] > 128;
    let a = 0;
    let b = w - 1;
    while (a < w && !solid(a)) a++;
    while (b > a && !solid(b)) b--;
    return a < b ? [a, b] : null;
  };
  return { src, w, h, span };
}

/** One circle that holds the head in every mood this character has. */
function frameFor(key: string): Frame {
  const who = key.slice(0, key.lastIndexOf('.') + 1);
  const known = frames.get(who);
  if (known) return known;
  const edge: [number, number][] = [];
  for (const k of new Set([key, ...Object.keys(FACES).filter((f) => f.startsWith(who))])) {
    const img = getCachedImage(k);
    if (!img) continue;
    const { eyes, chin, scale = 1 } = faceOf(k, img);
    const { span } = pixels(img);
    for (let y = 0; y < Math.min(chin, img.naturalHeight); y += 2) {
      for (const x of span(y) ?? []) edge.push([(x - eyes[0]) * scale, (y - eyes[1]) * scale]);
    }
  }
  const frame = fitCircle(edge);
  frames.set(who, frame);
  return frame;
}

/**
 * The circle round a head: the smallest that holds it, plus room for the
 * shoulders, set as low as it can go with a clear gap round the head.
 */
export function fitCircle(edge: [number, number][]): Frame {
  const reach = (x: number, y: number) => Math.max(0, ...edge.map((p) => Math.hypot(p[0] - x, p[1] - y)));
  // Walk toward the middle of the smallest circle.
  let x = 0;
  let y = 0;
  for (let step = 40; step > 0.5; step /= 2) {
    for (let moved = true; moved; ) {
      moved = false;
      for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
        if (reach(x + dx, y + dy) < reach(x, y) - 1e-6) {
          x += dx;
          y += dy;
          moved = true;
        }
      }
    }
  }
  const r = reach(x, y) * HEADROOM;
  while (reach(x, y + 1) < r * CLEAR) y++;
  return { x, y, r };
}
const HEADROOM = 1.16;
/** Nothing on the head goes further out than this share of the circle. */
export const CLEAR = 0.94;

function draw(key: string): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = out.height = SIZE;
  const img = getCachedImage(key);
  if (!img) return out;
  const { src, w, h, span } = pixels(img);
  const { eyes, scale = 1 } = faceOf(key, img);
  const frame = frameFor(key);
  const k = (SIZE / (2 * frame.r)) * scale; // picture px to portrait px
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(k, 0, 0, k, SIZE / 2 - eyes[0] * k - (frame.x * k) / scale, SIZE / 2 - eyes[1] * k - (frame.y * k) / scale);
  const end = eyes[1] + (frame.y + frame.r) / scale; // the bottom of the circle

  let top = 0;
  let bottom = h - 1;
  while (top < bottom && !span(top)) top++;
  while (bottom > top && !span(bottom)) bottom--;
  // The ragged hem is the last few rows; the strip above it is stretched to the edge.
  const hem = Math.round(bottom - (bottom - top) * 0.08);
  const from = Math.round(hem - (bottom - top) * 0.12);
  if (end <= hem) {
    ctx.drawImage(src, 0, 0);
    return out;
  }
  ctx.drawImage(src, 0, 0, w, from, 0, 0, w, from);
  const [a, b] = span(hem) ?? [0, w];
  const mid = (a + b) / 2;
  const step = 1 / k;
  for (let y = from; y < end; y += step) {
    const t = (y - from) / (end - from);
    const wide = 1 + 0.7 * t * t;
    ctx.drawImage(src, 0, from + (hem - from) * t, w, 1, mid - mid * wide, y, w * wide, step * 1.6);
  }
  return out;
}
