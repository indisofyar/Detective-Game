import { describe, expect, it } from 'vitest';
import { CLEAR, eyeHeight, fitCircle } from '../src/ui/portrait';

describe('portrait circle', () => {
  it('keeps the whole head clear of the edge, ears included', () => {
    // A round head with two tall ears, measured from between the eyes.
    const head: [number, number][] = [];
    for (let a = 0; a < 40; a++) head.push([Math.cos((a / 40) * 2 * Math.PI) * 90, 20 + Math.sin((a / 40) * 2 * Math.PI) * 70]);
    const ears: [number, number][] = [[-85, -140], [80, -135]];
    const { x, y, r } = fitCircle([...head, ...ears]);
    for (const p of [...head, ...ears]) expect(Math.hypot(p[0] - x, p[1] - y)).toBeLessThanOrEqual(r * CLEAR + 1);
  });
});

describe('tall portrait', () => {
  it('keeps every mood’s ragged hem below the screen', () => {
    const moods = [{ height: 600, eyes: 200, scale: 1 }, { height: 600, eyes: 255, scale: 1 }, { height: 540, eyes: 189, scale: 0.9 }];
    const up = eyeHeight(moods, 1.15);
    for (const m of moods) expect((m.height - m.eyes) * m.scale * 1.15).toBeGreaterThan(up + 40);
  });
});
