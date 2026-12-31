import { describe, expect, it } from 'vitest';
import { floorOutline, SCREEN_FLOOR, wallFootAt } from '../src/ui/floor';
import { mall } from '../src/content/mall';
import { scenes } from '../src/content/scenes';
import { roomMask } from '../src/ui/lighting';
import { roomLights } from '../src/ui/room-lights';
import { RESTAURANT_FLOOR } from '../src/ui/restaurant';
import { storeFloors } from '../src/ui/store-floors';

describe('room lighting', () => {
  it('lights every room', () => {
    expect(Object.keys(roomLights).sort()).toEqual(Object.keys(scenes).sort());
    expect(roomLights[mall.id]).toBeDefined();
  });

  it('finds where the back wall meets the floor', () => {
    const diamond = floorOutline(SCREEN_FLOOR);
    expect(wallFootAt(diamond, 640)).toBeCloseTo(325);
    expect(wallFootAt(diamond, 147)).toBeCloseTo(490);
    expect(wallFootAt(diamond, -500)).toBeCloseTo(490); // past the end
    expect(wallFootAt(floorOutline(RESTAURANT_FLOOR), 640)).toBeCloseTo(441, 0);
    for (const f of Object.values(storeFloors)) for (let x = f.bounds.x0; x < f.bounds.x1; x += 7) expect(wallFootAt(floorOutline(f), x)).toBeLessThan(f.bounds.y1);
  });

  it('tells a painted room from the paper round it', () => {
    const [w, h] = [40, 30];
    const inRoom = (x: number, y: number) => x > 9 && x < 30 && y > 7 && y < 24;
    const px = Array.from({ length: w * h }, (_, i) => (inRoom(i % w, Math.floor(i / w)) ? [60, 70, 110, 255] : [244, 237, 219, 255])).flat();
    // A cream thing inside the room is still room
    px.splice(4 * (15 * w + 20), 3, 244, 237, 219);
    const mask = roomMask(px, w, h);
    expect(mask[15 * w + 20]).toBe(255);
    expect(mask[2 * w + 3]).toBe(0);
    // The paper can be a colour, like the peach round Owlgilvy
    const peach = px.map((c, i) => (inRoom(Math.floor(i / 4) % w, Math.floor(i / 4 / w)) ? c : [230, 180, 151, 255][i % 4]));
    expect(roomMask(peach, w, h)[2 * w + 3]).toBe(0);
    expect(roomMask(peach, w, h)[15 * w + 20]).toBe(255);
    // A painting with no paper is all room
    expect(roomMask(new Array(w * h * 4).fill(90), w, h).every((v) => v === 255)).toBe(true);
  });
});
