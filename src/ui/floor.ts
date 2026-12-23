// The shape and size of each room's floor, and the camera that follows Tabby
// round it. No three.js or DOM here, so it can be tested on its own.
//
// Floor positions are (u, v) from the back corner (0, 0): u runs down to the
// right, v down to the left. One unit is always the same distance, so a bigger
// room simply has a bigger uMax and vMax and Tabby still walks at one speed.
// "Stage px" are the same scale as the 1280 x 720 screen, with the back corner
// at (640, 325); in a big room they run past the edges of the screen.

export const STAGE_W = 1280;
export const STAGE_H = 720;
const ORIGIN_X = 640;
const ORIGIN_Y = 325;
export const HALF_W = 493;
export const HALF_H = 165;

/** How close to a wall Tabby can stand. */
export const EDGE = 0.1;
const FAR_EDGE = 0.09;

export interface FloorPlan {
  shape: 'rect' | 'round';
  uMax: number;
  vMax: number;
  /** Everything the room painting covers, in stage px. The camera never shows past it. */
  bounds: { x0: number; y0: number; x1: number; y1: number };
}

/** A room that fits the screen exactly: the camera stays still. */
export const SCREEN_FLOOR: FloorPlan = { shape: 'rect', uMax: 1, vMax: 1, bounds: { x0: 0, y0: 0, x1: STAGE_W, y1: STAGE_H } };

/** Tabby's one walking speed, in stage px a second whichever way she goes. */
export const WALK_SPEED = 215;

/** How far to move in floor units to walk for dt seconds in the direction (du, dv). */
export function walkStep(du: number, dv: number, dt: number): number {
  const len = Math.hypot(du, dv);
  if (!len) return 0;
  const px = Math.hypot((du - dv) * HALF_W, (du + dv) * HALF_H) / len; // stage px in one floor unit that way
  return (WALK_SPEED * dt) / px;
}

/** Floor (u, v) to stage px. */
export function uvToStage(u: number, v: number): [number, number] {
  return [ORIGIN_X + (u - v) * HALF_W, ORIGIN_Y + (u + v) * HALF_H];
}

/** Stage px to floor (u, v). */
export function stageToUV(sx: number, sy: number): [number, number] {
  const dx = (sx - ORIGIN_X) / HALF_W;
  const dy = (sy - ORIGIN_Y) / HALF_H;
  return [(dx + dy) / 2, (dy - dx) / 2];
}

/** True if (u, v) is far enough inside the walls to stand on. A round floor is the ellipse that fills uMax by vMax. */
export function onFloor(f: FloorPlan, u: number, v: number): boolean {
  if (f.shape === 'round') return roundness(f, u, v) <= 1 + 1e-9;
  return u >= EDGE && u <= f.uMax - FAR_EDGE && v >= EDGE && v <= f.vMax - FAR_EDGE;
}

/** The nearest standable point to (u, v), ignoring furniture. */
export function clampToFloor(f: FloorPlan, u: number, v: number): [number, number] {
  if (f.shape === 'round') {
    const k = roundness(f, u, v);
    if (k <= 1) return [u, v];
    return [f.uMax / 2 + (u - f.uMax / 2) / k, f.vMax / 2 + (v - f.vMax / 2) / k];
  }
  return [clamp(u, EDGE, f.uMax - FAR_EDGE), clamp(v, EDGE, f.vMax - FAR_EDGE)];
}

/** 0 at the middle of a round floor, 1 as near the wall as Tabby can stand. */
function roundness(f: FloorPlan, u: number, v: number): number {
  return Math.hypot((u - f.uMax / 2) / (f.uMax / 2 - EDGE), (v - f.vMax / 2) / (f.vMax / 2 - EDGE));
}

/**
 * How far the camera should move from its resting place to keep Tabby (feet at
 * stage px x, y) in view, without showing anything past the room painting.
 */
export function cameraOffset(f: FloorPlan, x: number, y: number, zoom: number): [number, number] {
  if (f === SCREEN_FLOOR) {
    // Only leans toward her when zoomed in.
    if (zoom <= 1.01) return [0, 0];
    return [clamp((x - STAGE_W / 2) * 0.35, -140, 140), clamp((y - STAGE_H / 2) * 0.35, -80, 80)];
  }
  const axis = (p: number, lo: number, hi: number, screen: number) => {
    const half = screen / 2 / zoom;
    // Smaller than the view that way: sit in the middle of the painting.
    const centre = hi - lo <= half * 2 ? (lo + hi) / 2 : clamp(p, lo + half, hi - half);
    return centre - screen / 2;
  };
  const { x0, y0, x1, y1 } = f.bounds;
  return [axis(x, x0, x1, STAGE_W), axis(y - 160, y0, y1, STAGE_H)]; // above her feet, to show the walls
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
