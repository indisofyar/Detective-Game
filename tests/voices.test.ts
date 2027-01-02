import { describe, expect, it } from 'vitest';
import type { Line } from '../src/engine/types';
import { scenes } from '../src/content/scenes';
import { sounds } from '../src/content/sounds';
import { VOICED_SCENES, voiceFor } from '../src/content/voices';

function linesIn(node: unknown, out: Line[] = []): Line[] {
  if (Array.isArray(node)) node.forEach((n) => linesIn(n, out));
  else if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>;
    if (typeof o.who === 'string' && typeof o.text === 'string') out.push(o as unknown as Line);
    Object.values(o).forEach((n) => linesIn(n, out));
  }
  return out;
}

describe('spoken lines', () => {
  const lines = VOICED_SCENES.flatMap((id) => linesIn(scenes[id])).filter((l) => l.who !== 'narrator');

  it('every line of Bea’s and Terrence’s has a clip, except Bea’s text message', () => {
    const others = lines.filter((l) => l.who !== 'tabby');
    expect(others.length).toBeGreaterThan(5);
    expect(others.filter((l) => !voiceFor(l)).map((l) => l.sfx)).toEqual(['phone.message']);
    expect(others.filter((l) => voiceFor(l) && !(voiceFor(l)! in sounds))).toEqual([]);
  });

  it('Tabby is silent', () => {
    expect(lines.filter((l) => l.who === 'tabby' && voiceFor(l))).toEqual([]);
  });
});
