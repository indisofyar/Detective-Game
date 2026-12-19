import { art, artUrl } from '../content/art';

const imageCache = new Map<string, HTMLImageElement>();
const stickerCache = new Map<string, HTMLCanvasElement>();
let preloadPromise: Promise<void> | null = null;

/**
 * Loads and decodes every image in the art manifest upfront so no scene,
 * portrait, or Polaroid ever flashes empty during play.
 */
export function preloadAllArt(onProgress?: (loaded: number, total: number) => void): Promise<void> {
  if (preloadPromise) {
    const total = Object.keys(art).length;
    onProgress?.(total, total);
    return preloadPromise;
  }

  const keys = Object.keys(art);
  let loaded = 0;
  onProgress?.(0, keys.length);

  preloadPromise = Promise.all(
    keys.map(
      (key) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.decoding = 'async';
          const finish = () => {
            imageCache.set(key, img);
            loaded += 1;
            onProgress?.(loaded, keys.length);
            resolve();
          };
          img.onload = () => {
            if (typeof img.decode === 'function') {
              img.decode().then(finish, finish);
            } else {
              finish();
            }
          };
          img.onerror = () => {
            loaded += 1;
            onProgress?.(loaded, keys.length);
            resolve();
          };
          img.src = artUrl(key);
        }),
    ),
  ).then(() => {});

  return preloadPromise;
}

export function getCachedImage(key: string): HTMLImageElement | undefined {
  return imageCache.get(key);
}

/**
 * Wraps a transparent character sprite PNG in a crisp, hand-cut B3 cream paper
 * sticker border so every character reads as a cohesive 2D paper standee in
 * the Three.js diorama.
 */
export function getStickerCanvas(key: string): HTMLCanvasElement | null {
  const cached = stickerCache.get(key);
  if (cached) return cached;

  const img = imageCache.get(key);
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;

  const pad = 28;
  const w = img.naturalWidth + pad * 2;
  const h = img.naturalHeight + pad * 2;

  // Step 1: build an opaque cream silhouette copy
  const sil = document.createElement('canvas');
  sil.width = w;
  sil.height = h;
  const sctx = sil.getContext('2d')!;
  sctx.drawImage(img, pad, pad);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = '#fbf5e8';
  sctx.fillRect(0, 0, w, h);

  // Step 2: build a subtle darker paper-edge silhouette for depth
  const edge = document.createElement('canvas');
  edge.width = w;
  edge.height = h;
  const ectx = edge.getContext('2d')!;
  ectx.drawImage(img, pad, pad);
  ectx.globalCompositeOperation = 'source-in';
  ectx.fillStyle = '#312a42';
  ectx.fillRect(0, 0, w, h);

  // Step 3: composite dilated outer ink edge -> dilated cream sticker -> sprite
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;

  const outerRadius = 15;
  const steps = 16;
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.drawImage(edge, Math.cos(a) * outerRadius, Math.sin(a) * outerRadius);
  }

  ctx.globalAlpha = 1;
  const creamRadius = 12;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.drawImage(sil, Math.cos(a) * creamRadius, Math.sin(a) * creamRadius);
  }
  ctx.drawImage(sil, 0, 0);

  // Draw the character sprite itself on top, slightly softened to harmonize with B3
  ctx.save();
  ctx.filter = 'saturate(0.92) contrast(0.98)';
  ctx.drawImage(img, pad, pad);
  ctx.restore();

  stickerCache.set(key, out);
  return out;
}
