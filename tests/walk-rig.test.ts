import { describe, expect, it } from 'vitest';
import { WalkRig } from '../src/ui/walk-rig';

const WIDTH = 148;
const HEIGHT = 170;
const STRIDE_FRAMES = 32;

function places(rig: WalkRig): number[] {
  return [...rig.geometry.getAttribute('position').array];
}

/** Walks for this many strides, and calls back after each frame. */
function walk(rig: WalkRig, strides: number, each: (phase: number) => void): void {
  for (let i = 0; i < strides * STRIDE_FRAMES; i++) {
    const phase = (i / STRIDE_FRAMES) % 1;
    rig.bend(phase, 1, 1 / 60);
    each(phase);
  }
}

describe("the variation in Tabby's walk", () => {
  it('leaves the soles of her boots where they are drawn', () => {
    const rig = new WalkRig(WIDTH, HEIGHT);
    const flat = places(rig);
    const soles = flat.flatMap((_, i) => (i % 3 === 1 && flat[i] < HEIGHT * 0.05 ? [i - 1, i] : []));
    expect(soles.length).toBeGreaterThan(0);
    walk(rig, 20, () => {
      const now = places(rig);
      expect(Math.max(...soles.map((i) => Math.abs(now[i] - flat[i])))).toBeLessThan(0.01);
    });
  });

  it('moves the rest only a little, and never the same way twice', () => {
    const rig = new WalkRig(WIDTH, HEIGHT);
    const flat = places(rig);
    // The left tenth of the picture is empty, and swings with her tail.
    const drawn = flat.flatMap((x, i) => (i % 3 === 0 && x >= -0.4 * WIDTH ? [i, i + 1] : []));
    const landings = new Set<string>();
    let most = 0;
    walk(rig, 20, (phase) => {
      const now = places(rig);
      most = Math.max(most, ...drawn.map((i) => Math.abs(now[i] - flat[i])));
      if (phase === 0) landings.add(now.map((v) => v.toFixed(2)).join());
    });
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThan(HEIGHT * 0.08);
    expect(landings.size).toBe(20);
  });

  it('lands her feet on the beat and shows the pictures in order', () => {
    const rig = new WalkRig(WIDTH, HEIGHT);
    let last = 0;
    walk(rig, 20, (phase) => {
      const now = rig.picture(phase, 8);
      if (phase % 0.5 === 0) expect(now).toBe(phase * 8);
      expect([last, (last + 1) % 8]).toContain(now);
      last = now;
    });
  });

  it('goes flat when she stands still', () => {
    const rig = new WalkRig(WIDTH, HEIGHT);
    const flat = places(rig);
    walk(rig, 1, () => {});
    expect(places(rig)).not.toEqual(flat);
    rig.rest();
    expect(places(rig)).toEqual(flat);
  });
});
