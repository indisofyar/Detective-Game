// The layout of the mall's main hall, in stage px and floor units (see floor.ts).
// It is an eight-sided room. The stores line its three back walls, the painting
// and its fountain are in the middle, and the main entrance is at the front.
//
// The hall is one painting, spliced from a floor and three long walls of shopfronts,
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
  bounds: { x0: -1452, y0: 170, x1: 2732, y1: 1455 },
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
  door('trattoria', 'left', 0.177, 0.55, 330, 'left'),
  door('dead-cute', 'left', 0.499, 0.55, 330, 'left'),
  door('sports-store', 'left', 0.822, 0.55, 330, 'left'),
  door('security-room', 'back', 0.083, 0.2, 240, 'left'),
  door('brush', 'back', 0.297, 0.68, 320, 'right'),
  door('janitor-closet', 'back', 0.511, 0.2, 240, 'right'),
  door('juce', 'back', 0.726, 0.68, 320, 'right'),
  door('techcrazee', 'right', 0.177, 0.55, 330, 'right'),
  door('library', 'right', 0.499, 0.5, 300, 'right'),
  door('luxe-hallway', 'right', 0.822, 0.19, 240, 'right'),
  {
    to: 'mall-entrance',
    side: 'right',
    pos: [front - 0.12, front - 0.12],
    spawn: [front - 0.34, front - 0.34],
    box: [440, 1350, 840, 1455],
    anchor: [640, 1372],
  },
];

/**
 * The fountain: a round pool with a platform in the middle for the painting, and
 * steps up to it from the back, front, left and right that cross the water.
 * Sizes are in floor units from its middle, measured straight across and straight
 * up the screen. `wide` and `front` place its drawing, in stage px.
 */
export const FOUNTAIN = {
  at: [N / 2, N / 2] as UV,
  r: 0.99,
  arm: 0.2,
  platform: 0.42,
  /** Each step's outer edge, and how high it is in stage px. The last one is level with the platform. */
  steps: [[1, 14], [0.82, 28], [0.64, 42]] as XY[],
  wide: 1394,
  front: 233,
};
/** The painting on the platform: its size in stage px, and half its plinth across and front to back in floor units. */
export const PAINTING = { wide: 330, foot: [0.24, 0.08] as XY };

/** (u, v) as floor units right of and in front of the fountain's middle, as seen on the screen. */
function fromFountain(u: number, v: number): XY {
  const [du, dv] = [u - FOUNTAIN.at[0], v - FOUNTAIN.at[1]];
  return [(du - dv) / Math.SQRT2, (du + dv) / Math.SQRT2];
}

/** The floor spot this far right of and in front of the fountain's middle, as seen on the screen. */
export function besideFountain(right: number, front: number): UV {
  return [FOUNTAIN.at[0] + (front + right) / Math.SQRT2, FOUNTAIN.at[1] + (front - right) / Math.SQRT2];
}

/** How far the floor is raised at (u, v), in stage px: up the fountain's steps. */
export function mallHeight(u: number, v: number): number {
  const [x, y] = fromFountain(u, v).map(Math.abs);
  const { arm, platform, steps } = FOUNTAIN;
  if (x <= platform && y <= platform) return steps[steps.length - 1][1];
  if (Math.min(x, y) > arm) return 0;
  return steps.reduce((h, [edge, high]) => (Math.max(x, y) <= edge ? high : h), 0);
}

/** True if the water or the painting stops somebody with a footprint this wide from standing at (u, v). */
export function mallBlocks(u: number, v: number, r: number): boolean {
  const [x, y] = fromFountain(u, v).map(Math.abs);
  if (x < PAINTING.foot[0] + r && y < PAINTING.foot[1] + r) return true;
  if (Math.hypot(x, y) >= FOUNTAIN.r + r) return false;
  const edge = FOUNTAIN.platform - r;
  return Math.min(x, y) > FOUNTAIN.arm - r && !(x < edge && y < edge);
}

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
  { art: 'prop.mall-hall-palm', at: [-64, 694], wide: 215, foot: [54, 18], key: 'h:palm' },
  { art: 'prop.mall-hall-palm', at: [-760, 1142], wide: 250, foot: [62, 20] },
  { art: 'prop.mall-hall-palm', at: [2040, 1142], wide: 250, foot: [62, 20] },
  { art: 'prop.mall-hall-bin', at: [785, 690], wide: 80, foot: [34, 11], key: 'h:bin' },
  { art: 'prop.mall-hall-bench', at: [-430, 1118], wide: 300, foot: [140, 16], key: 'h:bench' },
  { art: 'prop.mall-hall-bench', at: [1710, 1118], wide: 300, foot: [140, 16] },
  { art: 'prop.mall-hall-directory', at: [120, 1322], wide: 125, foot: [58, 16], key: 'h:directory' },
  { art: 'prop.mop-bucket', at: [1490, 1245], wide: 92, foot: [36, 12], key: 'h:mop-bucket' },
];

const [FX, FY] = uvToStage(...FOUNTAIN.at);

/** The string of flags along the balcony: its middle, its bottom and how wide it is, and the part of it to tap. */
export const BUNTING: [number, number, number] = [640, 342, 1400];
export const BUNTING_TAP: [number, number, number, number] = [180, 236, 420, 330];
/** Things on the hall's floor, in stage px. */
export const FOOTPRINTS: XY = [470, 1302];
export const VACUUM: XY = [880, 1316];
export const CHARGER: XY = [880, 1318];

/** A person in the hall: where their feet are in stage px, and how tall they are. */
interface Person {
  who: string;
  /** Their id in the scene, if one character is in more than one place. */
  id?: string;
  at: XY;
  /** How far the floor under them is raised. */
  up?: number;
  /** Where Tabby talks to them, for the ones who have something to say. */
  stand?: UV;
  height: number;
  /** A drawing of them for this place, instead of their usual one. */
  art?: string;
  /** Mirrors their picture, so they face the other way. */
  flip?: boolean;
}

/** On the fountain's platform, this far to the right of the painting. */
const onPlatform = (right: number): Pick<Person, 'at' | 'up'> => ({ at: [FX + right * Math.SQRT2 * HALF_W, FY + 0.1 * Math.SQRT2 * HALF_H], up: 42 });

/** Everyone when the case is found empty: in a curve round the front of the fountain, turned in toward the painting. */
const gathering: Person[] = [
  { who: 'montegro', ...onPlatform(-0.33), height: 182, flip: true },
  { who: 'zoe', at: [-25, 1195], height: 178, flip: true },
  { who: 'freya', at: [262, 1274], height: 205, flip: true },
  { who: 'marcus', at: [430, 1312], height: 165 },
  { who: 'alex', at: [850, 1312], height: 176 },
  { who: 'alvin', at: [1050, 1268], height: 205 },
  { who: 'gerald', at: [1245, 1195], height: 198, flip: true },
];

/** Everyone round the case for the reveal. */
const crowd: Person[] = [
  { who: 'montegro', ...onPlatform(-0.33), height: 182 },
  { who: 'zoe', at: [250, 1290], height: 178 },
  { who: 'freya', at: [380, 1318], height: 205 },
  { who: 'marcus', at: [510, 1330], height: 165 },
  { who: 'alex', at: [770, 1330], height: 176 },
  { who: 'alvin', at: [900, 1318], height: 205 },
  { who: 'gerald', at: [1030, 1290], height: 198 },
];

export const MALL_PEOPLE: Person[] = [
  { who: 'alex', at: [1395, 1215], stand: stageToUV(1290, 1235), height: 176 },
  { who: 'gerald', ...onPlatform(0.33), stand: besideFountain(0.24, 0.34), height: 198 },
  ...gathering.map((p) => ({ ...p, id: `${p.who}@gathering` })),
  ...crowd.map((p) => ({ ...p, id: `${p.who}@reveal` })),
  { who: 'montegro', id: 'montegro@no-boat', ...onPlatform(-0.33), height: 182, art: 'sprite.montegro-no-boat' },
  { who: 'officers', at: [1180, 1310], height: 200 },
  { who: 'bea', at: [545, 1345], height: 160 },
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
