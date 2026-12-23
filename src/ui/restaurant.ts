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

/** The size each table picture is drawn at, chairs included. */
export const TABLE = { w: 200, h: 134 };
/** The table Tabby wakes under. */
export const CLUE_TABLE: Pt = [813, 517];
/** The other tables, back row first. */
export const TABLES: Pt[] = [[482, 520], [1069, 582], [133, 885], [494, 971], [816, 967], [1170, 877]];

export const WINDOWS: Box[] = [[403, 115, 524, 308], [612, 110, 732, 303]];
export const KITCHEN_DOOR: Box = [184, 207, 327, 500];
export const OVEN: Box = [-215, 98, 177, 707];
export const OVEN_MOUTH: Pt = [-10, 455];
export const VOLCANO: Box = [782, 152, 890, 236];
export const GONDOLA: Box = [950, 222, 1062, 322];
export const OTTAVIO: Box = [1106, 240, 1200, 372];
export const EXIT: Box = [1282, 281, 1425, 594];
export const PODIUM: Box = [1349, 553, 1448, 716];

/** Where Tabby stands, in floor (u, v). */
export const STAND = {
  wake: stageToUV(905, 610),
  tablecloth: stageToUV(800, 590),
  glass: stageToUV(700, 560),
  phone: stageToUV(930, 560),
  windows: stageToUV(645, 500),
  ottavio: stageToUV(1200, 640),
  podium: stageToUV(1330, 740),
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
