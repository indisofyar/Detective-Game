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
  shape: 'rect' | 'round' | 'poly';
  uMax: number;
  vMax: number;
  /** Where the floor starts, for a room that reaches past the back corner. 0 if left out. */
  uMin?: number;
  vMin?: number;
  /** The corners of a 'poly' floor in order, within uMin..uMax and vMin..vMax. Dents are fine. */
  points?: [number, number][];
  /** Everything the room painting covers, in stage px. The camera never shows past it. */
  bounds: { x0: number; y0: number; x1: number; y1: number };
}

/** A room that fits the screen exactly: the camera stays still. */
export const SCREEN_FLOOR: FloorPlan = { shape: 'rect', uMax: 1, vMax: 1, bounds: { x0: 0, y0: 0, x1: STAGE_W, y1: STAGE_H } };

/** Tabby's one walking speed, in stage px a second whichever way she goes. */
export const WALK_SPEED = new URLSearchParams(globalThis.location?.search ?? '').get('walk') === 'stroll' ? 200 : 250;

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
  if (f.shape === 'poly') return inPoly(f.points!, u, v) && polyEdges(f.points!, u, v).every((e) => e.d >= EDGE - 1e-9);
  return u >= EDGE && u <= f.uMax - FAR_EDGE && v >= EDGE && v <= f.vMax - FAR_EDGE;
}

/** The nearest standable point to (u, v), ignoring furniture. */
export function clampToFloor(f: FloorPlan, u: number, v: number): [number, number] {
  if (f.shape === 'round') {
    const k = roundness(f, u, v);
    if (k <= 1) return [u, v];
    return [f.uMax / 2 + (u - f.uMax / 2) / k, f.vMax / 2 + (v - f.vMax / 2) / k];
  }
  if (f.shape === 'poly') return onFloor(f, u, v) ? [u, v] : nearestInPoly(f, u, v);
  return [clamp(u, EDGE, f.uMax - FAR_EDGE), clamp(v, EDGE, f.vMax - FAR_EDGE)];
}

/** The floor's outline in stage px, going round the edge. */
export function floorOutline(f: FloorPlan): [number, number][] {
  if (f.shape === 'poly') return f.points!.map(([u, v]) => uvToStage(u, v));
  const { uMin = 0, vMin = 0, uMax, vMax } = f;
  if (f.shape === 'rect') return [uvToStage(uMin, vMin), uvToStage(uMax, vMin), uvToStage(uMax, vMax), uvToStage(uMin, vMax)];
  return Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    return uvToStage((uMax / 2) * (1 + Math.cos(a)), (vMax / 2) * (1 + Math.sin(a)));
  });
}

/** Where the back wall meets the floor at stage x: the top of the outline there. Past either end, the height of that end. */
export function wallFootAt(outline: [number, number][], x: number): number {
  const xs = outline.map((p) => p[0]);
  const at = clamp(x, Math.min(...xs), Math.max(...xs));
  let top = Infinity;
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    if (at < Math.min(ax, bx) || at > Math.max(ax, bx)) return;
    top = Math.min(top, ax === bx ? Math.min(ay, by) : ay + ((by - ay) * (at - ax)) / (bx - ax));
  });
  return top;
}

function inPoly(pts: [number, number][], u: number, v: number): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [au, av] = pts[i];
    const [bu, bv] = pts[j];
    if (av > v !== bv > v && u < ((bu - au) * (v - av)) / (bv - av) + au) inside = !inside;
  }
  return inside;
}

/** The nearest point of every wall to (u, v), and how far off it is. */
function polyEdges(pts: [number, number][], u: number, v: number): { d: number; at: [number, number]; n: [number, number] }[] {
  return pts.map(([au, av], i) => {
    const [bu, bv] = pts[(i + 1) % pts.length];
    const len = Math.hypot(bu - au, bv - av);
    const t = clamp(((u - au) * (bu - au) + (v - av) * (bv - av)) / (len * len), 0, 1);
    const at: [number, number] = [au + (bu - au) * t, av + (bv - av) * t];
    return { d: Math.hypot(u - at[0], v - at[1]), at, n: [-(bv - av) / len, (bu - au) / len] };
  });
}

/** The nearest spot to stand: just inside a wall, in a corner between two, or round the tip of a dent. */
function nearestInPoly(f: FloorPlan, u: number, v: number): [number, number] {
  const pts = f.points!;
  const spots: [number, number][] = [];
  const gap = EDGE + 1e-6;
  const edges = polyEdges(pts, u, v);
  for (const { at, n } of edges) {
    spots.push([at[0] + n[0] * gap, at[1] + n[1] * gap], [at[0] - n[0] * gap, at[1] - n[1] * gap]);
    const d = Math.hypot(u - at[0], v - at[1]);
    if (d > 1e-9) spots.push([at[0] + ((u - at[0]) / d) * gap, at[1] + ((v - at[1]) / d) * gap]);
  }
  // Where the lines just inside any two walls cross
  for (const side of [1, -1]) {
    const lines = edges.map(({ n }, i) => ({ n, c: n[0] * pts[i][0] + n[1] * pts[i][1] + side * gap }));
    lines.forEach((a, i) => {
      for (const b of lines.slice(i + 1)) {
        const det = a.n[0] * b.n[1] - a.n[1] * b.n[0];
        if (Math.abs(det) > 1e-6) spots.push([(a.c * b.n[1] - b.c * a.n[1]) / det, (a.n[0] * b.c - b.n[0] * a.c) / det]);
      }
    });
  }
  let best: [number, number] = [((f.uMin ?? 0) + f.uMax) / 2, ((f.vMin ?? 0) + f.vMax) / 2];
  let bestD = Infinity;
  for (const p of spots) {
    const d = Math.hypot(p[0] - u, p[1] - v);
    if (d < bestD && onFloor(f, ...p)) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

/** True if the room is no bigger than the screen, so the camera has nowhere to go. */
export function fitsScreen({ bounds: { x0, y0, x1, y1 } }: FloorPlan): boolean {
  return x1 - x0 <= STAGE_W && y1 - y0 <= STAGE_H;
}

/** 0 at the middle of a round floor, 1 as near the wall as Tabby can stand. */
function roundness(f: FloorPlan, u: number, v: number): number {
  return Math.hypot((u - f.uMax / 2) / (f.uMax / 2 - EDGE), (v - f.vMax / 2) / (f.vMax / 2 - EDGE));
}

/**
 * How far the camera should move from its resting place to keep Tabby (feet at
 * stage px x, y) in view, without showing anything past the room painting. The
 * screen shows `viewW` by `viewH` stage px at a zoom of 1.
 */
export function cameraOffset(f: FloorPlan, x: number, y: number, zoom: number, viewW = STAGE_W, viewH = STAGE_H): [number, number] {
  if (fitsScreen(f)) {
    // Only leans toward her when zoomed in.
    if (zoom <= 1.01) return [0, 0];
    return [clamp((x - STAGE_W / 2) * 0.35, -140, 140), clamp((y - STAGE_H / 2) * 0.35, -80, 80)];
  }
  const axis = (p: number, lo: number, hi: number, screen: number, shown: number) => {
    const half = shown / 2 / zoom;
    // Smaller than the view that way: sit in the middle of the painting.
    const centre = hi - lo <= half * 2 ? (lo + hi) / 2 : clamp(p, lo + half, hi - half);
    return centre - screen / 2;
  };
  const { x0, y0, x1, y1 } = f.bounds;
  return [axis(x, x0, x1, STAGE_W, viewW), axis(y - 160, y0, y1, STAGE_H, viewH)]; // above her feet, to show the walls
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
