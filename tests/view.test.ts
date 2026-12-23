import { afterEach, describe, expect, it } from 'vitest';
import { cameraOffset, clampToFloor, SCREEN_FLOOR, STAGE_H, STAGE_W, uvToStage } from '../src/ui/floor';
import { MALL_FLOOR } from '../src/ui/mall';
import { RESTAURANT_FLOOR } from '../src/ui/restaurant';
import { storeFloors } from '../src/ui/store-floors';
import { fitView, pageSize, view } from '../src/ui/view';

/** Long and short side: iPhone, iPhone in Safari on its side, small iPhone, iPad. */
const screens: [number, number][] = [[874, 402], [750, 340], [667, 375], [1024, 768]];

afterEach(() => void fitView(STAGE_W, STAGE_H, true));

describe('filling the screen', () => {
  it('covers the whole screen on phones and tablets', () => {
    for (const [long, short] of screens) {
      const scale = fitView(long, short, true);
      expect(view.w * scale).toBeCloseTo(long);
      expect(view.h * scale).toBeCloseTo(short);
    }
  });
  it('keeps the plain stage on a computer', () => {
    fitView(2000, 720, false);
    expect(view).toEqual({ w: STAGE_W, h: STAGE_H, bleedX: 0, bleedY: 0, scale: 1 });
  });
  it('shows all of a painting smaller than the screen, never past a bigger one, and keeps Tabby in view', () => {
    for (const [long, short] of screens) {
      fitView(long, short, true);
      for (const f of [SCREEN_FLOOR, RESTAURANT_FLOOR, MALL_FLOOR, ...Object.values(storeFloors)]) {
        const { x0, y0, x1, y1 } = f.bounds;
        for (let u = 0; u < f.uMax; u += 0.2) for (let v = 0; v < f.vMax; v += 0.2) {
          const [x, y] = uvToStage(...clampToFloor(f, u, v));
          const [ox, oy] = cameraOffset(f, x, y, 1, view.w, view.h);
          for (const [at, off, screen, size, lo, hi] of [[x, ox, STAGE_W, view.w, x0, x1], [y, oy, STAGE_H, view.h, y0, y1]]) {
            const [from, to] = [screen / 2 + off - size / 2, screen / 2 + off + size / 2];
            expect(from >= lo - 1e-6 && to <= hi + 1e-6 || from <= lo + 1e-6 && to >= hi - 1e-6).toBe(true);
            expect(at > from && at < to).toBe(true);
          }
        }
      }
    }
  });
});

describe('the page size on an iPhone home screen', () => {
  it('adds back the status bar iOS leaves out', () => {
    expect(pageSize([402, 812], [402, 874], true)).toEqual([402, 874]);
  });
  it('leaves a right size, a browser tab and a much shorter page alone', () => {
    expect(pageSize([874, 402], [402, 874], true)).toEqual([874, 402]);
    expect(pageSize([402, 812], [402, 874], false)).toEqual([402, 812]);
    expect(pageSize([402, 500], [402, 874], true)).toEqual([402, 500]);
  });
});
