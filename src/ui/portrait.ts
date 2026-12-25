import { artUrl } from '../content/art';
import { getCachedImage } from '../engine/preloader';

// The portraits of whoever is talking: from the waist up beside the box in a
// conversation (at the end of this file), and round ones in the captions anywhere else.
//
// The round ones: every mood of a character is drawn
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
  'portrait.tabby.neutral': { eyes: [203, 233], chin: 338 },
  'portrait.tabby.happy': { eyes: [203, 233], chin: 338 },
  'portrait.tabby.worried': { eyes: [267, 189], chin: 323, scale: 0.9 },
  'portrait.tabby.smug': { eyes: [203, 233], chin: 338 },
  'portrait.bea.neutral': { eyes: [147, 89], chin: 150 },
  'portrait.gerald.neutral': { eyes: [323, 213], chin: 450 },
  'portrait.gerald.sleepy': { eyes: [252, 227], chin: 450 },
  'portrait.gerald.nervous': { eyes: [249, 219], chin: 390 },
  'portrait.freya.neutral': { eyes: [242, 156], chin: 270 },
  'portrait.freya.startled': { eyes: [248, 185], chin: 353 },
  'portrait.freya.distressed': { eyes: [189, 216], chin: 390 },
  'portrait.zoe.neutral': { eyes: [203, 237], chin: 360 },
  'portrait.zoe.excited': { eyes: [206, 200], chin: 323 },
  'portrait.zoe.sheepish': { eyes: [200, 255], chin: 375 },
  'portrait.alvin.neutral': { eyes: [317, 101], chin: 338 },
  'portrait.alvin.dreamy': { eyes: [326, 83], chin: 353 },
  'portrait.alvin.worried': { eyes: [288, 111], chin: 353 },
  'portrait.alex.neutral': { eyes: [281, 143], chin: 398 },
  'portrait.alex.performing': { eyes: [258, 78], chin: 368 },
  'portrait.alex.worried': { eyes: [209, 140], chin: 413 },
  'portrait.marcus.neutral': { eyes: [266, 205], chin: 323 },
  'portrait.marcus.thrilled': { eyes: [280, 191], chin: 333 },
  'portrait.marcus.suspicious': { eyes: [277, 195], chin: 327 },
  'portrait.montegro.neutral': { eyes: [311, 226], chin: 405 },
  'portrait.montegro.surprised': { eyes: [304, 226], chin: 405 },
  'portrait.montegro.sad': { eyes: [308, 226], chin: 405 },
  // A tablet on a stand: the whole thing is its head
  'portrait.juce-robot.neutral': { eyes: [303, 158], chin: 450 },
  'portrait.juce-robot.delighted': { eyes: [303, 158], chin: 450 },
  'portrait.juce-robot.glitching': { eyes: [303, 158], chin: 450 },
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

/** Someone from the waist up, turned to one side. In the picture's px. */
interface Figure {
  /** How far across the picture their eyes are. */
  eyes: number;
  /** How far in front of the eyes a hand or a nose gets, down where the box is. */
  reach: number;
  /** The side they're turned to, if not right. The picture is flipped when the words are on the other one. */
  faces?: 'left';
}

// Cut straight across at the bottom of the screen, so all of them stand on its edge.
const FIGURES: Record<string, Figure> = {
  'figure.tabby.neutral': { eyes: 249, reach: 239, faces: 'left' },
  'figure.tabby.happy': { eyes: 400, reach: 350, faces: 'left' },
  'figure.tabby.smug': { eyes: 318, reach: 308, faces: 'left' },
  'figure.tabby.worried': { eyes: 350, reach: 340, faces: 'left' },
  'figure.zoe.neutral': { eyes: 420, reach: 242 },
  'figure.zoe.excited': { eyes: 548, reach: 335 },
  'figure.zoe.sheepish': { eyes: 428, reach: 229 },
  'figure.marcus.neutral': { eyes: 414, reach: 360 },
  'figure.marcus.thrilled': { eyes: 436, reach: 315 },
  'figure.marcus.suspicious': { eyes: 431, reach: 212 },
  'figure.alvin.neutral': { eyes: 455, reach: 407 },
  'figure.alvin.dreamy': { eyes: 417, reach: 446 },
  'figure.alvin.worried': { eyes: 604, reach: 256 },
  'figure.gerald.neutral': { eyes: 455, reach: 436 },
  'figure.gerald.sleepy': { eyes: 478, reach: 211 },
  'figure.gerald.nervous': { eyes: 403, reach: 423 },
  'figure.montegro.neutral': { eyes: 379, reach: 445 },
  'figure.montegro.surprised': { eyes: 324, reach: 495 },
  'figure.montegro.sad': { eyes: 440, reach: 183 },
  'figure.freya.neutral': { eyes: 375, reach: 361, faces: 'left' },
  'figure.freya.startled': { eyes: 341, reach: 632 },
  'figure.freya.distressed': { eyes: 616, reach: 231 },
  'figure.alex.neutral': { eyes: 436, reach: 317 },
  'figure.alex.performing': { eyes: 370, reach: 388 },
  'figure.alex.worried': { eyes: 472, reach: 273 },
  'figure.juce-robot.neutral': { eyes: 315, reach: 523 },
  'figure.juce-robot.delighted': { eyes: 315, reach: 395 },
  'figure.juce-robot.glitching': { eyes: 316, reach: 415 },
};

/** Figure px to stage px, so that everyone is about as tall as the rest. */
const SIZE_OF: Record<string, number> = {
  tabby: 0.73, zoe: 0.71, marcus: 0.63, alvin: 0.6, gerald: 0.58, montegro: 0.69, freya: 0.54, alex: 0.58, 'juce-robot': 0.78,
};

/** The key of the waist-up picture that goes with a portrait. */
export const figureKey = (portrait: string) => portrait.replace('portrait.', 'figure.');

/**
 * Whoever is talking, from the waist up, standing on the bottom of the screen.
 * It hangs off a point between the eyes, `look` is the side the words are on, and
 * `reach` is how far toward them it gets, in stage px, so that a hand can cross
 * the edge of the box without covering the words.
 */
export function figure(who: string, portrait: string, look: 'left' | 'right'): { img: HTMLImageElement; reach: number } {
  const key = figureKey(portrait);
  const { eyes, reach, faces = 'right' } = FIGURES[key];
  const k = SIZE_OF[who];
  const width = getCachedImage(key)?.naturalWidth ?? 0;
  const flip = faces !== look;
  const img = document.createElement('img');
  img.className = 'talk-figure';
  img.src = artUrl(key);
  img.alt = '';
  img.dataset.art = key;
  img.style.width = `${width * k}px`;
  img.style.left = `${-(flip ? width - eyes : eyes) * k}px`;
  if (flip) img.style.transform = 'scaleX(-1)';
  return { img, reach: reach * k };
}
