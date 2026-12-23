// The layout of the mall's main hall, in stage px and floor units (see floor.ts).
// It is an eight-sided room. The stores line its three back walls, the painting
// and its fountain are in the middle, and the main entrance is at the front.
//
// The hall and the shopfronts on its walls are one painting, spliced from pieces
// and cut into a left and a right half so that neither is too big for a phone.

import { type FloorPlan, HALF_H, HALF_W, stageToUV, uvToStage } from './floor';

type UV = [number, number];
type XY = [number, number];

/** The hall's corners sit on a square this big, with its corners cut off. */
const N = 4.327;
const CUT = 2.008; // off the back and the front
const SIDE = 0.226; // off the left and the right

export const MALL_FLOOR: FloorPlan = {
  shape: 'poly',
  uMax: N,
  vMax: N,
  points: [[0, CUT], [CUT, 0], [N - SIDE, 0], [N, SIDE], [N, N - CUT], [N - CUT, N], [SIDE, N], [0, N - SIDE]],
  bounds: { x0: -1452, y0: 205, x1: 2732, y1: 1455 },
};
export const MALL_MIDDLE = 640; // where the painting's two halves meet

const WALLS: Record<'left' | 'back' | 'right', [UV, UV]> = {
  left: [[0, N - SIDE], [0, CUT]],
  back: [[0, CUT], [CUT, 0]],
  right: [[CUT, 0], [N - SIDE, 0]],
};

export interface MallDoor {
  /** The scene behind it. */
  to: string;
  side: 'left' | 'right';
  /** Where Tabby uses it, and where she appears when she comes back out. */
  pos: UV;
  spawn: UV;
  /** Its tap area. */
  box: [number, number, number, number];
  anchor: XY;
}

/** `along` runs from 0 at the wall's left end to 1 at its right; sizes are in floor units and stage px. */
function door(to: string, wall: keyof typeof WALLS, along: number, wide: number, tall: number, side: MallDoor['side']): MallDoor {
  const [a, b] = WALLS[wall];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const at = (t: number): UV => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const into = (d: number): UV => {
    const [u, v] = at(along);
    return [u - ((b[1] - a[1]) / len) * d, v + ((b[0] - a[0]) / len) * d];
  };
  const [x0, y0] = uvToStage(...at(along - wide / 2 / len));
  const [x1, y1] = uvToStage(...at(along + wide / 2 / len));
  return { to, side, pos: into(0.2), spawn: into(0.42), box: [x0, Math.min(y0, y1) - tall, x1, Math.max(y0, y1)], anchor: [(x0 + x1) / 2, (y0 + y1) / 2 + 34] };
}

const front = N - CUT / 2;

/**
 * Every way out. A store on the left half of the mall has its own door on its
 * right, and the other way round, so Tabby always walks in the way she was going.
 */
export const MALL_DOORS: MallDoor[] = [
  door('trattoria', 'left', 0.17, 0.59, 370, 'left'),
  door('dead-cute', 'left', 0.5, 0.59, 370, 'left'),
  door('sports-store', 'left', 0.83, 0.59, 370, 'left'),
  door('security-room', 'back', 0.075, 0.2, 230, 'left'),
  door('brush', 'back', 0.335, 0.59, 380, 'right'),
  door('janitor-closet', 'back', 0.56, 0.2, 230, 'right'),
  door('juce', 'back', 0.8, 0.59, 380, 'right'),
  door('techcrazee', 'right', 0.36, 0.59, 370, 'right'),
  door('luxe', 'right', 0.86, 0.19, 220, 'right'),
  {
    to: 'mall-entrance',
    side: 'right',
    pos: [front - 0.12, front - 0.12],
    spawn: [front - 0.34, front - 0.34],
    box: [440, 1350, 840, 1455],
    anchor: [640, 1372],
  },
];

/** The fountain with the painting on it: its middle on the floor, and its radius in floor units. */
export const FOUNTAIN = { at: [N / 2, N / 2] as UV, r: 0.67, wide: 950 };

export interface MallProp {
  art: string;
  /** The middle of its foot, in stage px. */
  at: XY;
  wide: number;
  /** Half its foot across and front to back, in stage px. */
  foot: XY;
  /** The hotspot it belongs to. */
  key?: string;
}

export const MALL_PROPS: MallProp[] = [
  { art: 'prop.mall-hall-palm', at: [45, 694], wide: 230, foot: [58, 19], key: 'h:palm' },
  { art: 'prop.mall-hall-palm', at: [1545, 706], wide: 230, foot: [58, 19] },
  { art: 'prop.mall-hall-palm', at: [-760, 1142], wide: 250, foot: [62, 20] },
  { art: 'prop.mall-hall-palm', at: [2040, 1142], wide: 250, foot: [62, 20] },
  { art: 'prop.mall-hall-bin', at: [905, 690], wide: 80, foot: [34, 11], key: 'h:bin' },
  { art: 'prop.mall-hall-bench', at: [-150, 1118], wide: 300, foot: [140, 16], key: 'h:bench' },
  { art: 'prop.mall-hall-bench', at: [1430, 1118], wide: 300, foot: [140, 16] },
  { art: 'prop.mall-hall-directory', at: [230, 1316], wide: 125, foot: [58, 16], key: 'h:directory' },
];

/** Round obstacles that cover a prop's foot, which may be long and lie across both floor directions. */
export function footprint(p: MallProp): { u: number; v: number; r: number }[] {
  const r = Math.max(p.foot[1] / (HALF_H * Math.SQRT2), Math.min(p.foot[0] / (HALF_W * Math.SQRT2), 0.05));
  const reach = Math.max(0, p.foot[0] - r * HALF_W * Math.SQRT2);
  const n = Math.max(1, Math.ceil(reach / (r * HALF_W)));
  const out: { u: number; v: number; r: number }[] = [];
  for (let i = -n; i <= n; i++) {
    const [u, v] = stageToUV(p.at[0] + (reach * i) / n, p.at[1]);
    out.push({ u, v, r });
  }
  return out;
}
