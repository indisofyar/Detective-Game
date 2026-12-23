// How much of the picture the screen shows. The game is laid out on a 1280x720
// stage, but phones are wider than that and iPads taller, so on them the room is
// drawn past the stage's sides, right to the edges of the screen.

import { STAGE_H, STAGE_W } from './floor';

/** What the screen shows, in stage px: `w` by `h`, reaching `bleedX` and `bleedY` past each side of the stage. `scale` is the size of a stage px on screen. */
export const view = { w: STAGE_W, h: STAGE_H, bleedX: 0, bleedY: 0, scale: 1 };

/** The most iOS leaves out of the page's height (its status bar). A bigger difference is a keyboard or a split screen. */
const MAX_MISSING = 100;

/**
 * The size of the screen the game can fill. Opened from the home screen, iOS
 * draws the page under the status bar but still takes the bar off its height,
 * which would leave an empty strip along the bottom.
 */
export function pageSize(win: [number, number], screen: [number, number], homeScreenApp: boolean): [number, number] {
  const [w, h] = win;
  if (!homeScreenApp) return [w, h];
  // iOS gives the screen's upright size whichever way it's held.
  const full = w > h ? Math.min(...screen) : Math.max(...screen);
  return [w, full > h && full - h <= MAX_MISSING ? full : h];
}

/** Sizes `view` for a screen `long` by `short`, and returns the stage's scale. With `fill` off, the stage keeps bars. */
export function fitView(long: number, short: number, fill: boolean): number {
  const scale = Math.min(long / STAGE_W, short / STAGE_H);
  view.scale = scale;
  view.w = fill ? Math.max(STAGE_W, long / scale) : STAGE_W;
  view.h = fill ? Math.max(STAGE_H, short / scale) : STAGE_H;
  view.bleedX = (view.w - STAGE_W) / 2;
  view.bleedY = (view.h - STAGE_H) / 2;
  return scale;
}
