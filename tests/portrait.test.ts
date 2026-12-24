import { describe, expect, it } from 'vitest';
import { art } from '../src/content/art';
import { characters } from '../src/content/characters';
import { conversations } from '../src/content/conversations';
import { CLEAR, figureKey, fitCircle } from '../src/ui/portrait';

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

describe('waist-up figures', () => {
  it('has one for every mood of everyone who has a conversation', () => {
    for (const who of ['tabby', ...Object.values(conversations).map((c) => c.character)]) {
      for (const portrait of Object.values(characters[who].portraits)) expect(art).toHaveProperty([figureKey(portrait)]);
    }
  });
});
