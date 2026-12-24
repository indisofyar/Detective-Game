import { artUrl } from '../content/art';
import { characters } from '../content/characters';
import { getCachedImage } from '../engine/preloader';

// The portraits of whoever is talking: tall ones beside the box in a conversation
// (at the end of this file), and round ones in the captions anywhere else. In both,
// the eyes stay in one place when the mood changes.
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
  /** Which way they look, if not straight out. The big portrait is flipped to look at the words. */
  faces?: 'left' | 'right';
}

const FACES: Record<string, Face> = {
  'portrait.tabby.neutral': { eyes: [203, 233], chin: 338 },
  'portrait.tabby.happy': { eyes: [203, 233], chin: 338 },
  'portrait.tabby.worried': { eyes: [267, 189], chin: 323, scale: 0.9 },
  'portrait.tabby.smug': { eyes: [203, 233], chin: 338 },
  'portrait.bea.neutral': { eyes: [147, 89], chin: 150 },
  'portrait.gerald.neutral': { eyes: [323, 213], chin: 450, faces: 'right' },
  'portrait.gerald.sleepy': { eyes: [252, 227], chin: 450, faces: 'left' },
  'portrait.gerald.nervous': { eyes: [249, 219], chin: 390, faces: 'left' },
  'portrait.freya.neutral': { eyes: [242, 156], chin: 270, faces: 'left' },
  'portrait.freya.startled': { eyes: [248, 185], chin: 353, faces: 'left' },
  'portrait.freya.distressed': { eyes: [189, 216], chin: 390, faces: 'left' },
  'portrait.zoe.neutral': { eyes: [203, 237], chin: 360, faces: 'left' },
  'portrait.zoe.excited': { eyes: [206, 200], chin: 323, faces: 'left' },
  'portrait.zoe.sheepish': { eyes: [200, 255], chin: 375, faces: 'left' },
  'portrait.alvin.neutral': { eyes: [317, 101], chin: 338, faces: 'left' },
  'portrait.alvin.dreamy': { eyes: [326, 83], chin: 353, faces: 'left' },
  'portrait.alvin.worried': { eyes: [288, 111], chin: 353, faces: 'left' },
  'portrait.alex.neutral': { eyes: [281, 143], chin: 398, faces: 'right' },
  'portrait.alex.performing': { eyes: [258, 78], chin: 368, faces: 'left' },
  'portrait.alex.worried': { eyes: [209, 140], chin: 413, faces: 'left' },
  'portrait.marcus.neutral': { eyes: [327, 228], chin: 390 },
  'portrait.marcus.thrilled': { eyes: [233, 158], chin: 375 },
  'portrait.marcus.suspicious': { eyes: [240, 240], chin: 405 },
  'portrait.montegro.neutral': { eyes: [311, 226], chin: 405, faces: 'right' },
  'portrait.montegro.surprised': { eyes: [304, 226], chin: 405, faces: 'right' },
  'portrait.montegro.sad': { eyes: [308, 226], chin: 405, faces: 'right' },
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

/** Someone shown from the waist up in a conversation, turned to one side. */
interface Figure {
  /** How far across the picture their eyes are, in its px. */
  eyes: number;
  /** The side they're turned to. The picture is flipped when the words are on the other one. */
  faces: 'left' | 'right';
}

/**
 * The waist-up paintings. They're cut straight across at the bottom of the screen,
 * and already sized so that every mood's eyes are at one height, so they only need
 * placing across. Anyone who isn't here yet gets their head and shoulders instead.
 */
const FIGURES: Record<string, Figure> = {
};
/** Figure px to stage px: they're kept larger, for sharp screens. */
const FIGURE = 1 / 1.6;

/** Picture px to stage px in a conversation. */
const TALL = 1.15;
/** Some are drawn wider than a head and shoulders, so they're shown smaller. */
const SMALLER: Record<string, number> = { 'juce-robot': 0.72, montegro: 0.86 };
/** The ragged edge the paintings end in, in picture px, which stays below the screen. */
const HEM = 39;
/** Alvin's jumper starts to fray higher up, and Montegro's coat curves up at the sides. */
const DEEPER_HEM: Record<string, number> = { alvin: 90, montegro: 62 };

/** How far above the bottom of the screen the eyes go, so that no mood shows its ragged hem. */
export function eyeHeight(moods: { height: number; eyes: number; scale: number }[], size: number, hem = HEM): number {
  return size * Math.min(...moods.map((m) => (m.height - m.eyes) * m.scale - hem));
}

/**
 * Whoever is talking, from the waist up, or head and shoulders if that's all there is, standing on the bottom of the screen.
 * It hangs off a point between the eyes, so its parent only sets where that is
 * across the screen. `look` is the side the words are on.
 */
export function tallPortrait(who: string, key: string, look: 'left' | 'right'): HTMLImageElement {
  const img = document.createElement('img');
  img.className = 'talk-portrait';
  img.src = artUrl(key);
  img.alt = '';
  img.dataset.art = key;
  const figureKey = key.replace('portrait.', 'figure.');
  const figure = FIGURES[figureKey];
  const painted = figure && getCachedImage(figureKey);
  if (painted) {
    const flip = figure.faces !== look;
    img.src = artUrl(figureKey);
    img.dataset.art = figureKey;
    img.style.width = `${painted.naturalWidth * FIGURE}px`;
    img.style.left = `${-(flip ? painted.naturalWidth - figure.eyes : figure.eyes) * FIGURE}px`;
    img.style.bottom = '-6px';
    if (flip) img.style.transform = 'scaleX(-1)';
    return img;
  }
  const pic = getCachedImage(key);
  if (!pic) return img;
  const size = TALL * (SMALLER[who] ?? 1);
  const { eyes, scale = 1, faces } = faceOf(key, pic);
  const moods = Object.values(characters[who].portraits).flatMap((k) => {
    const mood = getCachedImage(k);
    const face = mood && faceOf(k, mood);
    return face ? [{ height: mood.naturalHeight, eyes: face.eyes[1], scale: face.scale ?? 1 }] : [];
  });
  const k = size * scale;
  const flip = !!faces && faces !== look;
  img.style.width = `${pic.naturalWidth * k}px`;
  img.style.left = `${-(flip ? pic.naturalWidth - eyes[0] : eyes[0]) * k}px`;
  img.style.bottom = `${eyeHeight(moods, size, DEEPER_HEM[who]) - (pic.naturalHeight - eyes[1]) * k}px`;
  if (flip) img.style.transform = 'scaleX(-1)';
  return img;
}
