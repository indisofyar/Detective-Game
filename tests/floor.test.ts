import { mall } from '../src/content/mall';
import { besideFountain, footprint, MALL_DOORS, MALL_FLOOR, MALL_PROPS, mallBlocks, mallHeight } from '../src/ui/mall';
import { scenes } from '../src/content/scenes';
import { describe, expect, it } from 'vitest';
import { cameraOffset, clampToFloor, onFloor, SCREEN_FLOOR, STAGE_H, STAGE_W, stageToUV, uvToStage, WALK_SPEED, walkStep, type FloorPlan } from '../src/ui/floor';
import { storeFloors } from '../src/ui/store-floors';
import { CLUE_TABLE, EXIT, FLOOR_ELLIPSE, GONDOLA, KITCHEN_DOOR, OVEN, PODIUM, RESTAURANT_FLOOR, ROTA, STAND, TABLES, VOLCANO, WINDOWS } from '../src/ui/restaurant';

const bounds = { x0: -300, y0: -20, x1: 1900, y1: 1000 };
const big: FloorPlan[] = [
  { shape: 'rect', uMax: 2, vMax: 1.3, bounds },
  { shape: 'round', uMax: 1.8, vMax: 1.8, bounds },
  { shape: 'poly', uMax: 1.8, vMax: 1.8, points: [[0, 0.6], [0.6, 0], [1.8, 0], [1.8, 1.8], [1, 1.8], [1, 1], [0, 1]], bounds }, // a cut corner and a dent
];

describe('room floors', () => {
  it('turns floor positions into stage px and back', () => {
    const [u, v] = stageToUV(...uvToStage(1.7, 0.4));
    expect(u).toBeCloseTo(1.7);
    expect(v).toBeCloseTo(0.4);
  });
  it('keeps every tap on the floor', () => {
    for (const f of [SCREEN_FLOOR, ...big, ...Object.values(storeFloors)]) {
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

describe('the mall', () => {
  it('has every door on the floor, clear of everything in the hall, with room to come out of it', () => {
    for (const d of MALL_DOORS) {
      for (const [u, v] of [d.pos, d.spawn]) {
        expect(onFloor(MALL_FLOOR, u, v), d.to).toBe(true);
        expect(mallBlocks(u, v, 0.1), d.to).toBe(false);
        for (const o of MALL_PROPS.flatMap(footprint)) {
          expect(Math.hypot(u - o.u, v - o.v), d.to).toBeGreaterThan(o.r + 0.05);
        }
      }
      expect(Math.hypot(d.pos[0] - d.spawn[0], d.pos[1] - d.spawn[1]), d.to).toBeGreaterThan(0.15);
    }
  });
  it('lets Tabby climb to the painting from all four sides, but not through the water', () => {
    for (const [x, y] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      let high = 0;
      for (let d = 1.2; d > 0.3; d -= 0.02) {
        const at = besideFountain(x * d, y * d);
        expect(mallBlocks(...at, 0.045), `${x},${y} at ${d}`).toBe(false);
        expect(mallHeight(...at)).toBeGreaterThanOrEqual(high);
        high = mallHeight(...at);
      }
      expect(high).toBe(42);
    }
    for (const [x, y] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5], [0, 0]]) expect(mallBlocks(...besideFountain(x, y), 0.045)).toBe(true);
  });
  it('keeps benches, palms and the rest out of the fountain', () => {
    for (const { u, v, r } of MALL_PROPS.flatMap(footprint)) expect(mallBlocks(u, v, r)).toBe(false);
  });
  it('has a door in the hall for each of its exits', () => {
    expect(Object.fromEntries(MALL_DOORS.map((d) => [d.to, d.side]))).toEqual(Object.fromEntries(mall.exits.map((e) => [e.to, e.side])));
  });
});

describe('the rooms off the mall', () => {
  it('have a floor each, inside what their painting covers', () => {
    expect(Object.keys(storeFloors).sort()).toEqual([...Object.values(scenes).filter((s) => s.contained).map((s) => s.id), 'luxe-hallway', 'mall-entrance', 'owlgilvy', 'library'].sort());
    for (const [id, f] of Object.entries(storeFloors)) {
      if (!f.points) continue; // the main entrance is a plain rectangle
      for (const [x, y] of f.points.map(([u, v]) => uvToStage(u, v))) expect(x >= f.bounds.x0 - 1e-6 && y >= f.bounds.y0 && x <= f.bounds.x1 + 1e-6 && y <= f.bounds.y1, id).toBe(true);
    }
  });
});

describe('the camera', () => {
  it('stays still in a room that fits the screen', () => {
    for (const f of [SCREEN_FLOOR, ...Object.values(storeFloors).filter((f) => f.bounds.x1 === STAGE_W && f.bounds.y1 === STAGE_H)]) expect(cameraOffset(f, 1000, 600, 1)).toEqual([0, 0]);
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

describe('the round restaurant', () => {
  it('has every table and stand point on the floor', () => {
    for (const [name, [u, v]] of Object.entries(STAND)) {
      const [cu, cv] = clampToFloor(RESTAURANT_FLOOR, u, v);
      expect(Math.hypot(cu - u, cv - v), name).toBeLessThan(0.05);
    }
    for (const [x, y] of [CLUE_TABLE, ...TABLES]) {
      expect(Math.hypot((x - FLOOR_ELLIPSE.cx) / FLOOR_ELLIPSE.rx, (y - FLOOR_ELLIPSE.cy) / FLOOR_ELLIPSE.ry)).toBeLessThan(1);
    }
  });
  it('keeps everything inside the painting', () => {
    const b = RESTAURANT_FLOOR.bounds;
    for (const [x0, y0, x1, y1] of [...WINDOWS, KITCHEN_DOOR, OVEN, VOLCANO, GONDOLA, ROTA, EXIT, PODIUM]) {
      expect(x0 >= b.x0 && y0 >= b.y0 && x1 <= b.x1 && y1 <= b.y1).toBe(true);
    }
  });
});

describe('walking', () => {
  it('goes at one speed on screen in every direction', () => {
    for (let a = 0; a < 16; a++) {
      const [du, dv] = [Math.cos((a / 8) * Math.PI), Math.sin((a / 8) * Math.PI)];
      const step = walkStep(du, dv, 1);
      const [x0, y0] = uvToStage(0, 0);
      const [x1, y1] = uvToStage(du * step, dv * step);
      expect(Math.hypot(x1 - x0, y1 - y0)).toBeCloseTo(WALK_SPEED, 3);
    }
  });
});
