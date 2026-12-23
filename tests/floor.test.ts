import { describe, expect, it } from 'vitest';
import { cameraOffset, clampToFloor, onFloor, SCREEN_FLOOR, STAGE_H, STAGE_W, stageToUV, uvToStage, type FloorPlan } from '../src/ui/floor';

const bounds = { x0: -300, y0: -20, x1: 1900, y1: 1000 };
const big: FloorPlan[] = [
  { shape: 'rect', uMax: 2, vMax: 1.3, bounds },
  { shape: 'round', uMax: 1.8, vMax: 1.8, bounds },
];

describe('room floors', () => {
  it('turns floor positions into stage px and back', () => {
    const [u, v] = stageToUV(...uvToStage(1.7, 0.4));
    expect(u).toBeCloseTo(1.7);
    expect(v).toBeCloseTo(0.4);
  });
  it('keeps every tap on the floor', () => {
    for (const f of [SCREEN_FLOOR, ...big]) {
      for (let u = -1; u < 3; u += 0.13) for (let v = -1; v < 3; v += 0.13) {
        const [cu, cv] = clampToFloor(f, u, v);
        expect(onFloor(f, cu, cv), `${f.shape} ${u},${v}`).toBe(true);
      }
    }
  });
  it('a round floor has no corners', () => {
    expect(onFloor(big[1], 0.15, 0.15)).toBe(false);
    expect(onFloor(big[1], 0.9, 0.9)).toBe(true);
  });
});

describe('the camera', () => {
  it('stays still in a room that fits the screen', () => {
    expect(cameraOffset(SCREEN_FLOOR, 1000, 600, 1)).toEqual([0, 0]);
  });
  it('keeps Tabby on screen and never shows past the painting', () => {
    for (const f of big) for (const zoom of [1, 1.08, 1.14]) {
      for (let u = 0; u < 2; u += 0.1) for (let v = 0; v < 2; v += 0.1) {
        const [cu, cv] = clampToFloor(f, u, v);
        const [x, y] = uvToStage(cu, cv);
        const [ox, oy] = cameraOffset(f, x, y, zoom);
        const halfW = STAGE_W / 2 / zoom;
        const halfH = STAGE_H / 2 / zoom;
        const [cx, cy] = [STAGE_W / 2 + ox, STAGE_H / 2 + oy];
        expect(cx - halfW).toBeGreaterThanOrEqual(bounds.x0 - 1e-6);
        expect(cx + halfW).toBeLessThanOrEqual(bounds.x1 + 1e-6);
        expect(cy - halfH).toBeGreaterThanOrEqual(bounds.y0 - 1e-6);
        expect(cy + halfH).toBeLessThanOrEqual(bounds.y1 + 1e-6);
        expect(Math.abs(x - cx)).toBeLessThan(halfW);
        expect(Math.abs(y - cy)).toBeLessThan(halfH);
      }
    }
  });
});
