import { getCachedImage } from '../engine/preloader';

// The round portraits in the dialogue card. The painted busts stop in a ragged
// edge above the bottom of the circle, so each is placed with its head near the
// top and its shoulders carried on down and out until they leave the circle.

const SIZE = 330; // three times its size on the stage
const cache = new Map<string, HTMLCanvasElement>();

export function roundPortrait(key: string): HTMLCanvasElement {
  let pic = cache.get(key);
  if (!pic) {
    pic = draw(key);
    if (getCachedImage(key)) cache.set(key, pic);
  }
  pic.className = 'say-portrait';
  pic.setAttribute('aria-hidden', 'true');
  pic.dataset.art = key;
  return pic;
}

function draw(key: string): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = out.height = SIZE;
  const img = getCachedImage(key);
  if (!img) return out;
  const w = img.naturalWidth;
  const hgt = img.naturalHeight;
  const src = document.createElement('canvas');
  src.width = w;
  src.height = hgt;
  const sctx = src.getContext('2d', { willReadFrequently: true })!;
  sctx.drawImage(img, 0, 0);
  const { data } = sctx.getImageData(0, 0, w, hgt);
  const solid = (x: number, y: number) => data[(y * w + x) * 4 + 3] > 128;
  /** The first and last painted pixel in a row. */
  const span = (y: number): [number, number] | null => {
    let a = 0;
    let b = w - 1;
    while (a < w && !solid(a, y)) a++;
    while (b > a && !solid(b, y)) b--;
    return a < b ? [a, b] : null;
  };
  let top = 0;
  let bottom = hgt - 1;
  while (top < bottom && !span(top)) top++;
  while (bottom > top && !span(bottom)) bottom--;
  const tall = bottom - top;

  // The ragged hem is the last few rows; the strip above it is stretched to the edge.
  const hem = Math.round(bottom - tall * 0.08);
  const from = Math.round(hem - tall * 0.12);
  const shoulders = span(hem) ?? [0, w];
  const all = [...Array(tall).keys()].map((i) => span(top + i)).filter((s) => s !== null);
  const left = Math.min(...all.map((s) => s[0]));
  const right = Math.max(...all.map((s) => s[1]));

  // The circle, in the picture's own pixels
  const cx = (left + right) / 2;
  const base = Math.max((right - left) * 0.5, tall * 0.47);
  let r = base;
  // Widen it until the ears, beak and hat fit, give or take a whisker.
  const cutOff = () => {
    let n = 0;
    let head = 0;
    for (let y = top; y < top + tall * 0.55; y += 3) {
      for (let x = left; x <= right; x += 3) {
        if (!solid(x, y)) continue;
        head++;
        if (Math.hypot(x - cx, y - (top + r * 0.97)) > r) n++;
      }
    }
    return n / head;
  };
  while (r < base * 1.16 && cutOff() > 0.008) r *= 1.02;
  const cy = top + r * 0.97;
  const k = SIZE / (2 * r);
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(k, 0, 0, k, SIZE / 2 - cx * k, SIZE / 2 - cy * k);
  const end = cy + r;
  if (end <= hem) {
    ctx.drawImage(src, 0, 0);
    return out;
  }
  ctx.drawImage(src, 0, 0, w, from, 0, 0, w, from);
  const mid = (shoulders[0] + shoulders[1]) / 2;
  const step = 1 / k;
  for (let y = from; y < end; y += step) {
    const t = (y - from) / (end - from);
    const wide = 1 + 0.7 * t * t;
    ctx.drawImage(src, 0, from + (hem - from) * t, w, 1, mid - mid * wide, y, w * wide, step * 1.6);
  }
  return out;
}
