import { h } from './dom';
import type { Character } from '../engine/types';

// The paper box people talk in, and the dark name plate on its corner. The edges
// are hand-cut: each side is a line of points a little out of true, always the same way.

type Point = [number, number];

/** A cut-paper shape that stretches to fill whatever it's in. `corners` are percentages of it. */
function sheet(name: string, corners: Point[], seed: number): string {
  const wobble = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - 0.5;
  };
  const cut = (amount: number) =>
    corners
      .flatMap(([x, y], i) => {
        const [x2, y2] = corners[(i + 1) % corners.length];
        const flat = Math.abs(x2 - x) > Math.abs(y2 - y);
        return [0, 0.2, 0.45, 0.7, 0.9].map((t) => {
          const px = x + (x2 - x) * t + (flat ? 0 : wobble() * amount * 0.3);
          const py = y + (y2 - y) * t + (flat ? wobble() * amount : 0);
          return `${px.toFixed(2)},${py.toFixed(2)}`;
        });
      })
      .join(' ');
  return (
    `<svg class="sheet ${name}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">` +
    `<polygon points="${cut(1.6)}"/><polygon class="second-line" points="${cut(3)}"/></svg>`
  );
}

const BOX = sheet('sheet-box', [[1.5, 5], [100, 0], [98.6, 100], [0, 96]], 3);
const PLATE = sheet('sheet-plate', [[2, 4], [100, 0], [97, 97], [0, 100]], 7);

const shape = (svg: string) => {
  const el = h('span', { class: 'sheet-holder' });
  el.innerHTML = svg;
  return el;
};

export const paperSheet = () => shape(BOX);

/** Their name, and under it what they do. */
export function namePlate(ch: Character): HTMLElement {
  return h('div', { class: 'plate' },
    shape(PLATE),
    h('div', { class: 'say-name' }, ch.name),
    h('div', { class: 'plate-role', style: `color:${ch.color}` }, ch.role),
  );
}
