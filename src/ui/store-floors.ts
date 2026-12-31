import { HALF_H, HALF_W, STAGE_H, STAGE_W, stageToUV, type FloorPlan } from './floor';

// The shape of each room's floor, traced from its painting in stage px (the same
// px as the 1280 x 720 screen), going round the edge. See the mall's floor plan.
// The hallway, the office and the library are bigger than the screen, so the camera follows Tabby.

const HALLWAY_LONG = 1680;

/** What the paintings cover of the rooms that are bigger than the screen. */
const BIGGER: Record<string, FloorPlan['bounds']> = {
  'luxe-hallway': { x0: 0, y0: 0, x1: HALLWAY_LONG, y1: STAGE_H },
  // Big enough for the widest phone and the tallest iPad, so its edges never show.
  owlgilvy: { x0: -320, y0: -20, x1: 1600, y1: 1260 },
  // The carpet goes on below where Tabby can walk, because the camera looks lower while people talk.
  library: { x0: -320, y0: -20, x1: 1600, y1: 1260 },
};

const outlines: Record<string, [number, number][]> = {
  // A loft, bigger than the screen and painted past every edge of it. The back of the floor
  // runs along the front of the furniture that is painted against the walls.
  owlgilvy: [
    [-320, 872], [-242, 800], [-190, 790], [-95, 790], [82, 675], [95, 628], [158, 638], [230, 658], [292, 658],
    [362, 640], [398, 604], [443, 588], [620, 588], [632, 567], [748, 567], [757, 595], [992, 595], [1002, 566],
    [1180, 566], [1210, 598], [1285, 598], [1300, 582], [1365, 632], [1405, 668], [1412, 757], [1465, 798],
    [1555, 790], [1600, 812], [1600, 985], [-320, 985],
  ],
  // Round at the back, and painted past every edge of the screen like the office. The way out is
  // on the left, and the meeting room's door on the right.
  library: [
    [-320, 815], [-238, 772], [-100, 706], [-46, 712], [35, 722], [178, 658], [202, 612], [235, 622], [322, 630],
    [376, 622], [396, 592], [484, 586], [500, 575], [780, 575], [796, 586], [925, 594], [1048, 615], [1082, 608],
    [1210, 634], [1345, 666], [1356, 712], [1386, 762], [1465, 798], [1520, 808], [1580, 808], [1600, 800],
    [1600, 985], [-320, 985],
  ],
  // A blob of paint
  brush: [
    [75, 509], [86, 453], [140, 400], [232, 355], [356, 320], [502, 299], [659, 293], [814, 303], [956, 328],
    [1073, 365], [1156, 413], [1199, 467], [1198, 523], [1141, 575], [1005, 605], [848, 606], [761, 629],
    [657, 675], [505, 688], [357, 670], [232, 636], [140, 590], [86, 537],
  ],
  // A diamond with a bite out of the back
  techcrazee: [
    [75, 499], [446, 375], [640, 439], [834, 375], [1205, 499], [640, 688],
  ],
  // Half an orange, flat side to the mall
  juce: [
    [75, 592], [918, 310], [1073, 376], [1173, 449], [1205, 522], [1168, 589], [1066, 641], [908, 676],
    [709, 688], [490, 677], [271, 644],
  ],
  // A squeezed-in wedge
  'janitor-closet': [
    [260, 593], [583, 485], [811, 485], [1020, 554], [545, 688],
  ],
  // A long six-sided room
  luxe: [
    [75, 562], [452, 436], [828, 436], [1205, 562], [828, 688], [452, 688],
  ],
  // Long and narrow, from the mall to the grand doors
  'luxe-hallway': [
    [60, 607], [440, 480], [1240, 480], [1620, 607], [1520, 640], [160, 640],
  ],
  // A fan, with the screens round its curve
  'security-room': [
    [130, 517], [190, 499], [256, 484], [327, 470], [402, 460], [480, 453], [559, 448], [640, 447],
    [721, 448], [800, 453], [878, 460], [953, 470], [1024, 484], [1090, 499], [1150, 517], [640, 688],
  ],
  // A lopsided six-sided room
  'dead-cute': [
    [75, 383], [292, 310], [727, 339], [1205, 586], [901, 688], [162, 528],
  ],
  // A running track
  'sports-store': [
    [75, 422], [131, 369], [251, 328], [411, 310], [579, 316], [723, 346], [1149, 493], [1205, 547],
    [1186, 604], [1096, 652], [953, 682], [784, 688], [624, 669], [184, 527], [94, 479],
  ],
};

function floorOf(id: string, outline: [number, number][]): FloorPlan {
  const points = outline.map(([x, y]) => stageToUV(x, y));
  const us = points.map((p) => p[0]);
  const vs = points.map((p) => p[1]);
  return {
    shape: 'poly',
    points,
    uMin: Math.min(...us),
    vMin: Math.min(...vs),
    uMax: Math.max(...us),
    vMax: Math.max(...vs),
    bounds: BIGGER[id] ?? { x0: 0, y0: 0, x1: STAGE_W, y1: STAGE_H },
  };
}

/** The main entrance is a long rectangle: how much longer than it is deep, in floor units, and how far that moves things on its right in stage px. */
const FOYER_EXTRA = 4 / 7;
export const FOYER_SHIFT = { u: FOYER_EXTRA, x: FOYER_EXTRA * HALF_W, y: FOYER_EXTRA * HALF_H };

export const storeFloors: Record<string, FloorPlan> = {
  ...Object.fromEntries(Object.entries(outlines).map(([id, o]) => [id, floorOf(id, o)])),
  'mall-entrance': { shape: 'rect', uMax: 1 + FOYER_EXTRA, vMax: 1, bounds: { x0: 0, y0: 0, x1: 1562, y1: 814 } },
};
