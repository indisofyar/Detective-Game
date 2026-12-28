// Where everything is in the round restaurant, in stage px (see floor.ts).
// The room painting is 1920 x 1080 and covers RESTAURANT_FLOOR.bounds, so
// painting px = stage px + (320, 20). Furniture is given by its front foot.

import { type FloorPlan, stageToUV, uvToStage } from './floor';

export type Pt = [number, number];
export type Box = [x0: number, y0: number, x1: number, y1: number];

export const RESTAURANT_FLOOR: FloorPlan = {
  shape: 'round',
  uMax: 2.4,
  vMax: 2.4,
  bounds: { x0: -320, y0: -20, x1: 1600, y1: 1060 },
};

/** The floor's ellipse on screen. */
const [CX, CY] = uvToStage(RESTAURANT_FLOOR.uMax / 2, RESTAURANT_FLOOR.vMax / 2);
export const FLOOR_ELLIPSE = { cx: CX, cy: CY, rx: (uvToStage(RESTAURANT_FLOOR.uMax, 0)[0] - 640) / Math.SQRT2, ry: (CY - 325) / Math.SQRT2 };

/** Where the back wall meets the floor at stage x. */
export function wallFoot(x: number): number {
  const t = (x - FLOOR_ELLIPSE.cx) / FLOOR_ELLIPSE.rx;
  return FLOOR_ELLIPSE.cy - FLOOR_ELLIPSE.ry * Math.sqrt(Math.max(0, 1 - t * t));
}

/** The size each table picture is drawn at, chairs and candle included. */
const TABLE_SCALE = 1.2;
export const TABLE = { w: 164 * TABLE_SCALE, h: 154 * TABLE_SCALE };
/** Half a table's footprint, in floor (u, v). */
export const TABLE_FOOT: [number, number] = [0.085 * TABLE_SCALE, 0.085 * TABLE_SCALE];
/** The table Tabby wakes under. */
export const CLUE_TABLE: Pt = [772, 517];
/** The other tables, back row first. */
export const TABLES: Pt[] = [[482, 520], [1069, 582], [133, 885], [816, 967], [1170, 877]];

export const WINDOWS: Box[] = [[396, 126, 521, 321], [605, 118, 731, 311]];
export const KITCHEN_DOOR: Box = [178, 219, 324, 511];
/** The oven itself, not the counter in front of it. */
export const OVEN: Box = [-170, 360, 75, 590];
export const OVEN_MOUTH: Pt = [5, 468];
export const VOLCANO: Box = [794, 209, 915, 304];
export const GONDOLA: Box = [961, 235, 1073, 342];
/** The staff rota, pinned up beside the kitchen door. */
export const ROTA: Box = [338, 250, 382, 314];
/** The garlic, chillies and salami on their rail. */
export const GARLIC: Box = [912, 100, 1245, 262];
export const EXIT: Box = [1274, 292, 1426, 611];
export const PODIUM: Box = [1345, 556, 1449, 721];

/** Where Tabby stands, in floor (u, v). */
export const STAND = {
  wake: stageToUV(645, 560),
  tablecloth: stageToUV(759, 595),
  glass: stageToUV(636, 556),
  phone: stageToUV(889, 565),
  windows: stageToUV(645, 500),
  rota: stageToUV(352, 560),
  podium: stageToUV(1330, 740),
  oven: stageToUV(225, 640),
  kitchenDoor: stageToUV(262, 545),
  volcano: stageToUV(930, 545),
  gondola: stageToUV(960, 560),
  exit: stageToUV(1353, 610),
  fromMall: stageToUV(1290, 690),
};

/** Solid things painted into the room, as floor rectangles [u0, v0, u1, v1]. */
export const SOLID: [number, number, number, number][] = [
  // the curved oven counter
  [0, 1.15, 0.25, 1.3],
  [0, 1.3, 0.35, 1.5],
  [0, 1.5, 0.41, 1.9],
  [0, 1.9, 0.36, 2.1],
  // the host podium
  [1.84, 0.3, 1.96, 0.42],
];

/** Things painted into the room that Tabby can look at: hotspot, tap area, stand point. */
export const PAINTED: [string, Box, [number, number]][] = [
  ['h:oven', OVEN, STAND.oven],
  ['h:kitchen-door', KITCHEN_DOOR, STAND.kitchenDoor],
  ['h:garlic', GARLIC, STAND.gondola],
  ['h:volcano', VOLCANO, STAND.volcano],
  ['h:gondola', GONDOLA, STAND.gondola],
];

/** Pictures hung over the small painted ones: corners clockwise from top left. */
export const PICTURES: { key?: string; art: string; corners: Pt[] }[] = [
  { key: 'h:volcano', art: 'wall.volcano', corners: [[791, 203], [917, 212], [914, 308], [789, 296]] },
  { key: 'h:gondola', art: 'wall.gondola', corners: [[959, 231], [1079, 252], [1074, 346], [956, 327]] },
  { key: 'h:rota', art: 'wall.rota', corners: [[338, 258], [380, 250], [380, 304], [338, 314]] },
  { art: 'wall.ottavio', corners: [[1112, 256], [1212, 274], [1206, 392], [1107, 371]] },
];

/** Furniture with a story: front foot, height in px, and half its footprint in floor (u, v). */
export const PROPS: { key: string; art: string; at: Pt; h: number; foot: [number, number]; stand?: Pt }[] = [
  { key: 'h:wine-rack', art: 'prop.wine-rack', at: [921, 493], h: 104, foot: [0.05, 0.05] },
  { key: 'h:dessert-trolley', art: 'prop.dessert-trolley', at: [628, 745], h: 118, foot: [0.07, 0.07] },
  { key: 'h:coat-stand', art: 'prop.coat-stand', at: [1226, 598], h: 165, foot: [0.03, 0.03] },
  { key: 'h:table-meal', art: 'prop.table-meal', at: [494, 971], h: TABLE.h, foot: TABLE_FOOT, stand: [604, 940] }, // beside it, not in front of the plate
];
