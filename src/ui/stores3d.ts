import * as THREE from 'three';
import type { Effect } from '../engine/types';
import { HALF_H, HALF_W, stageToUV } from './floor';

// The rooms off the mall: the stores, the janitor's closet, Montegro's office and
// the security room. Room3D hands over a small kit of its own helpers; each builder
// places the room's pictures and returns the parts that move. The shape of each
// floor is in store-floors.ts.
//
// Every prop fills its picture edge to edge. It is placed by its footprint on the
// floor (u0..u1, v0..v1), or by where its picture stands on the stage.

type UV = [number, number];
type XY = [number, number];

/** A prop's footprint on the floor. */
export interface Footprint {
  u: UV;
  v: UV;
}

export interface StoreKit {
  root: THREE.Group;
  toStage(u: number, v: number): XY;
  texture(artKey: string): THREE.Texture;
  backdrop(artKey: string): void;
  /** An upright picture, bottom centre at stage (x, y). */
  sprite(tex: THREE.Texture, x: number, y: number, w: number, h: number, z: number): THREE.Mesh;
  /** A character standee, feet at stage (x, y); it sways gently by itself. */
  actor(id: string, x: number, y: number, height: number, z: number): THREE.Group;
  /** With a key, it's only in the way while the thing with that key is there. */
  obstacle(f: Footprint, key?: string): void;
  /** Drawings that hide with a hotspot or a character, and shake when it's nudged. */
  own(key: string, ...objs: THREE.Object3D[]): void;
  /** How far the story has got: 0 before the theft, 1 the investigation, 2 the night. */
  phase: number;
  /** A tap area in stage px. Without `key` it walks Tabby to `walk`. */
  tap(rect: [number, number, number, number], key?: string, walk?: UV): void;
  /** `spark` and `depth` place its sparkle: see RoomTarget3D. */
  target(key: string, stand: UV, anchor: XY, spark?: XY, depth?: () => number): void;
}

export interface StoreRoom {
  spawn: UV;
  /** The side its doorway is on: the side Tabby comes in from. */
  doorSide?: 'left' | 'right';
  /** Where Tabby uses the doorway. */
  door?: UV;
  /** The middle of its drawing in stage px, if not over the spot where she uses it. */
  doorX?: number;
  /** 0 to 1: how far its floor is flashing (see room-lights.ts). */
  flash?(): number;
  /** Runs every frame. `tabby` is where she stands. */
  update(dt: number, time: number, reducedMotion: boolean, tabby: { x: number; y: number }): void;
  /** Plays one of the store's own effects and resolves when it is over. */
  play(effect: Effect, reducedMotion: boolean): Promise<void>;
}

const STAGE_H = 720;
const WALL_Z = -21; // behind every light and shadow
const depth = (stageY: number) => stageY * 0.05;
const ease = (k: number) => k * k * (3 - 2 * k);

/** Counts a one-off animation from 0 to 1, driven by the room's frame loop. */
class Clip {
  private k = 1;
  private dur = 1;
  private done: (() => void) | null = null;
  constructor(private apply: (k: number) => void) {}
  get playing(): boolean {
    return this.k < 1;
  }
  play(seconds: number): Promise<void> {
    this.done?.();
    if (seconds <= 0) {
      this.k = 1;
      this.apply(1);
      return Promise.resolve();
    }
    this.k = 0;
    this.dur = seconds;
    return new Promise((resolve) => (this.done = resolve));
  }
  update(dt: number): void {
    if (this.k >= 1) return;
    this.k = Math.min(1, this.k + dt / this.dur);
    this.apply(this.k);
    if (this.k >= 1) {
      this.done?.();
      this.done = null;
    }
  }
}

interface Placed {
  rect: [number, number, number, number];
  z: () => number;
  /** Which prop it is. */
  i: number;
}

/** Props with a long footprint: which side of one Tabby is on decides who is drawn in front. */
class Props {
  private list: { mesh: THREE.Mesh; f: Footprint; z: number; straight?: boolean }[] = [];
  /** Small things that stand on one of these props, and go wherever it goes in depth. */
  private riders: { mesh: THREE.Mesh; on: number; dz: number }[] = [];
  constructor(private kit: StoreKit) {}

  /** Puts a small thing on the nth prop added, its bottom middle at stage (x, y). */
  ride(artKey: string, on: number, x: number, y: number, w: number): Placed & { mesh: THREE.Mesh } {
    const tex = this.kit.texture(artKey);
    const img = tex.image as { width: number; height: number };
    const h = (w * img.height) / img.width;
    const mesh = this.kit.sprite(tex, x, y, w, h, this.zOf(on) + 0.02);
    mesh.userData.foot = this.footOf(on);
    this.riders.push({ mesh, on, dz: 0.02 + this.riders.length * 0.002 });
    return { rect: [x - w / 2, y - h, x + w / 2, y], z: () => mesh.position.z, i: on, mesh };
  }

  /** Stands a picture on its footprint and returns its stage rectangle [x0, y0, x1, y1]. */
  add(artKey: string, f: Footprint, opts: { solid?: boolean; mirror?: boolean } = {}): [number, number, number, number] {
    const { kit } = this;
    const tex = kit.texture(artKey);
    const [x0] = kit.toStage(f.u[0], f.v[1]);
    const [x1] = kit.toStage(f.u[1], f.v[0]);
    const [, y1] = kit.toStage(f.u[1], f.v[1]);
    const img = tex.image as { width: number; height: number };
    const w = x1 - x0;
    const h = (w * img.height) / img.width;
    const z = depth(kit.toStage((f.u[0] + f.u[1]) / 2, (f.v[0] + f.v[1]) / 2)[1]);
    const mesh = kit.sprite(tex, (x0 + x1) / 2, y1, w, h, z);
    mesh.userData.foot = z / 0.05; // sort() moves it in depth, but it stands where it stands
    if (opts.mirror) {
      mesh.scale.x = -1;
      (mesh.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
    }
    if (opts.solid !== false) {
      kit.obstacle(f);
      this.list.push({ mesh, f, z });
    }
    return [x0, y1 - h, x1, y1];
  }

  /**
   * Stands a picture with its bottom middle at stage (x, y), `w` wide. `corner` is how
   * far along the picture its front corner is (0 left, 1 right), which gives the
   * footprint. Returns its stage rectangle and what's needed to use it.
   */
  place(artKey: string, x: number, y: number, w: number, corner = 0.5): Placed {
    const { kit } = this;
    const tex = kit.texture(artKey);
    const img = tex.image as { width: number; height: number };
    const h = (w * img.height) / img.width;
    const [u1, v1] = stageToUV(x + (corner - 0.5) * w, y);
    const f: Footprint = { u: [u1 - (corner * w) / HALF_W, u1], v: [v1 - ((1 - corner) * w) / HALF_W, v1] };
    const z = depth(kit.toStage((f.u[0] + f.u[1]) / 2, (f.v[0] + f.v[1]) / 2)[1]);
    const mesh = kit.sprite(tex, x, y, w, h, z);
    mesh.userData.foot = z / 0.05;
    kit.obstacle(f);
    const entry = { mesh, f, z };
    this.list.push(entry);
    return { rect: [x - w / 2, y - h, x + w / 2, y], z: () => entry.mesh.position.z, i: this.list.length - 1 };
  }

  /**
   * Stands a picture that is drawn straight on, not from a corner, with its bottom middle at
   * stage (x, y), `w` wide. It stands on a strip of floor as wide as it is and `deep` px deep.
   */
  straight(artKey: string, x: number, y: number, w: number, deep: number): Placed {
    const { kit } = this;
    const tex = kit.texture(artKey);
    const img = tex.image as { width: number; height: number };
    const h = (w * img.height) / img.width;
    const mid = y - deep / 2;
    const z = depth(mid);
    const mesh = kit.sprite(tex, x, y, w, h, z);
    mesh.userData.foot = mid;
    // A row of small footprints that overlap, because each one is a diamond on screen
    const r = deep / 2 / (2 * HALF_H);
    const half = r * 2 * HALF_W;
    const n = Math.max(1, Math.ceil((w - half * 2) / half) + 1);
    const at = (i: number): Footprint => {
      const [u, v] = stageToUV(n === 1 ? x : x - w / 2 + half + ((w - half * 2) * i) / (n - 1), mid);
      return { u: [u - r, u + r], v: [v - r, v + r] };
    };
    for (let i = 0; i < n; i++) kit.obstacle(at(i));
    this.list.push({ mesh, f: at(0), z, straight: true });
    return { rect: [x - w / 2, y - h, x + w / 2, y], z: () => z, i: this.list.length - 1 };
  }

  /** Hangs a picture on the back wall, its bottom middle at stage (x, y). Everything in the room stands in front of it. */
  hang(artKey: string, x: number, y: number, w: number): THREE.Mesh {
    const tex = this.kit.texture(artKey);
    const img = tex.image as { width: number; height: number };
    return this.kit.sprite(tex, x, y, w, (w * img.height) / img.width, WALL_Z);
  }

  /** The current depth of the nth prop added. */
  zOf(i: number): number {
    return this.list[i].mesh.position.z;
  }

  /** Where the nth prop added stands: the stage y of the middle of its footprint. */
  footOf(i: number): number {
    return this.list[i].z / 0.05;
  }

  sort(tabby: { x: number; y: number }, tabbyZ: number): void {
    for (const p of this.list) {
      if (p.straight) continue; // its depth is already right
      const inFront = tabby.x > p.f.u[1] || tabby.y > p.f.v[1];
      p.mesh.position.z = inFront ? Math.min(p.z, tabbyZ - 0.1) : Math.max(p.z, tabbyZ + 0.1);
    }
    for (const r of this.riders) r.mesh.position.z = this.list[r.on].mesh.position.z + r.dz;
  }
}

export function buildStore(id: string, kit: StoreKit): StoreRoom | null {
  return builders[id]?.(kit) ?? null;
}

const builders: Record<string, (kit: StoreKit) => StoreRoom> = {
  owlgilvy: buildOwlgilvy,
  library: buildLibrary,
  'dead-cute': buildDeadCute,
  'sports-store': buildSportsStore,
  brush: buildBrush,
  techcrazee: buildTechCrazee,
  juce: buildJuce,
  'janitor-closet': buildCloset,
  luxe: buildLuxe,
  'luxe-hallway': buildHallway,
  'security-room': buildSecurityRoom,
};

// =========================================================================
// Dead Cute: Zoe behind her decks, a lit dance floor, racks of black clothes
// =========================================================================

function buildDeadCute(kit: StoreKit): StoreRoom {
  kit.backdrop('bg.dead-cute');
  const props = new Props(kit);
  const S = kit.toStage;

  // The dance floor lies flat, so Tabby walks over it. Its panels cover four by three of
  // the painted tiles, corner to corner. What lights them is in room-lights.ts.
  const [fx0, fy0, fx1, fy1] = [386, 380, 816, 540];
  kit.sprite(kit.texture('prop.dance-floor'), (fx0 + fx1) / 2, fy1, fx1 - fx0, fy1 - fy0, -20);
  const [cx, cy] = [600, 460];
  kit.tap([cx - 150, cy - 55, cx + 150, cy + 55], 'h:dance-floor');
  kit.target('h:dance-floor', stageToUV(cx, cy + 8), [cx, cy - 178], [cx, cy]);

  // Zoe behind the deck
  const [zx, zy] = S(-0.17, 0.5);
  kit.actor('zoe', zx, zy, 178, depth(zy));
  const deck = props.add('prop.dj-deck', { u: [-0.3, 0.02], v: [0.57, 0.69] });
  kit.obstacle({ u: [-0.35, 0.02], v: [0.4, 0.57] }); // nobody squeezes in behind the deck with her
  kit.tap([zx - 62, zy - 176, zx + 62, deck[1] + 26], 'c:zoe');
  kit.target('c:zoe', [0.13, 0.5], [zx, zy - 186]);
  kit.tap([deck[0], deck[1] + 26, deck[2], deck[3]], 'h:dj-deck');
  kit.target('h:dj-deck', [-0.06, 0.8], [(deck[0] + deck[2]) / 2, deck[1] + 10], [(deck[0] + deck[2]) / 2 + 30, deck[1] + 96], () => props.zOf(0));

  // Her phone, face up beside the mixer
  const phone = props.ride('prop.phone-lying', 0, deck[0] + (deck[2] - deck[0]) * 0.72, deck[1] + 40, 40);
  kit.tap(phone.rect, 'h:zoe-phone');
  kit.target('h:zoe-phone', [0.13, 0.6], [phone.rect[0] + 20, phone.rect[1] - 6], undefined, phone.z);

  // One rack along the back wall, and one along the front edge
  const rackA = props.add('prop.clothes-rack', { u: [0.0, 0.26], v: [0.0, 0.1] });
  const rackB = props.add('prop.clothes-rack', { u: [0.94, 1.2], v: [0.6, 0.7] });
  kit.tap(rackA, 'h:clothes-racks');
  kit.tap(rackB, 'h:clothes-racks');
  kit.target('h:clothes-racks', [0.14, 0.22], [(rackA[0] + rackA[2]) / 2, rackA[1] - 6], [(rackA[0] + rackA[2]) / 2, (rackA[1] + rackA[3]) / 2], () => props.zOf(1));

  // Stock: boots and band tees on the back wall, a stand of belts under them, folded tees by the deck
  props.hang('wall.cute-tees', 385, 180, 158);
  props.hang('wall.cute-shelf', 482, 276, 165);
  props.place('prop.cute-table', 300, 520, 132);
  props.place('prop.cute-stand', 432, 380, 50);

  // Dial spun: the whole floor swells purple, twice, slowly enough to be easy on the eyes.
  let flash = 0;
  const flashClip = new Clip((k) => (flash = k < 1 ? Math.sin(k * Math.PI * 2) ** 2 : 0));

  return {
    doorSide: 'right',
    door: stageToUV(1015, 515),
    spawn: stageToUV(975, 565),
    flash: () => flash,
    update(dt, _time, _reduced, tabby) {
      flashClip.update(dt);
      props.sort(tabby, depth(S(tabby.x, tabby.y)[1]));
    },
    async play(effect, reduced) {
      // Someone dancing sets the floor off too, without holding up the dance.
      if (effect === 'dance-flash') await flashClip.play(reduced ? 0 : 1.6);
      else if (effect === 'dance-spin') void flashClip.play(reduced ? 0 : 1.6);
    },
  };
}

// =========================================================================
// DeKittyLon: a perfect pyramid, and Freya halfway up a ladder
// =========================================================================

/** How far up the ladder Freya's feet are, in stage px. */
const FREYA_STEP = 99;
const FREYA_HEIGHT = 205;

function buildSportsStore(kit: StoreKit): StoreRoom {
  kit.backdrop('bg.sports-store');
  const props = new Props(kit);
  const S = kit.toStage;

  // The pyramid, with the top box as its own picture so it can be nudged
  const base: Footprint = { u: [0.3, 0.6], v: [0.33, 0.63] };
  const pyr = props.add('prop.shoe-pyramid', base);
  const boxTex = kit.texture('prop.shoe-box');
  const boxImg = boxTex.image as { width: number; height: number };
  const [bx, byFloor] = S((base.u[0] + base.u[1]) / 2 + 0.03, (base.v[0] + base.v[1]) / 2 + 0.03);
  const boxW = 0.12 * 493;
  const boxH = (boxW * boxImg.height) / boxImg.width;
  const boxY = byFloor - 84;
  const topBox = kit.sprite(boxTex, bx, boxY, boxW, boxH, 0);
  topBox.userData.foot = props.footOf(0);
  const home = topBox.position.clone();
  let nudged = 0;

  // Two separate areas (the wide base, the narrow top) so the wall behind the slopes isn't part of it
  const midY = (pyr[1] + pyr[3]) / 2;
  kit.tap([pyr[0] + 20, midY - 14, pyr[2] - 20, pyr[3]], 'h:shoe-pyramid');
  kit.tap([bx - 70, boxY - boxH, bx + 70, midY - 14], 'h:shoe-pyramid');
  kit.target('h:shoe-pyramid', [0.52, 0.73], [bx, boxY - boxH - 8], [bx, midY + 6], () => props.zOf(0));

  // The ladder stands against the wall by the shoe shelf; its picture is upright, not on a footprint
  const [lx, ly] = [805, 408];
  const [lu, lv] = stageToUV(lx, ly);
  const ladderTex = kit.texture('prop.store-ladder');
  const ladderImg = ladderTex.image as { width: number; height: number };
  const ladderH = 222;
  const ladderW = (ladderH * ladderImg.width) / ladderImg.height;
  kit.sprite(ladderTex, lx, ly + 7, ladderW, ladderH, depth(ly - 6));
  kit.obstacle({ u: [lu - 0.08, lu + 0.08], v: [lv - 0.1, lv + 0.03] });
  const perch: XY = [lx - 24, ly - FREYA_STEP];
  const freya = kit.actor('freya', perch[0], perch[1], FREYA_HEIGHT, depth(ly));
  kit.tap([lx - 62, perch[1] - FREYA_HEIGHT, lx + 62, perch[1]], 'c:freya');
  kit.target('c:freya', [lu + 0.05, lv + 0.17], [perch[0], perch[1] - FREYA_HEIGHT + 4]);
  kit.tap([perch[0] - 22, perch[1] - 146, perch[0] + 22, perch[1] - 112], 'h:scarf');
  kit.target('h:scarf', [lu + 0.05, lv + 0.17], [perch[0], perch[1] - 152], undefined, () => depth(ly));
  kit.tap([lx - ladderW / 2, perch[1] + 2, lx + ladderW / 2, ly + 8], 'h:ladder');
  kit.target('h:ladder', [lu - 0.03, lv + 0.15], [lx, perch[1] - 6], [lx, ly - 34], () => depth(ly - 6));

  const baskets = props.add('prop.ball-baskets', { u: [-0.11, 0.02], v: [0.6, 0.9] });
  kit.tap(baskets, undefined, [0.14, 0.78]);

  // Stock: team shirts and trophies on the wall, a rail of tracksuits under them, a bin of bats and rackets
  props.hang('wall.sport-jerseys', 485, 190, 146);
  props.hang('wall.sport-shelf', 645, 208, 126);
  props.place('prop.sport-rail', 402, 426, 106, 0.28);
  props.place('prop.sport-bin', 1075, 585, 74);

  const placeBox = () => {
    topBox.position.set(home.x + nudged * 13, home.y - nudged * 2, topBox.position.z);
    topBox.rotation.z = -nudged * 0.16;
  };
  const nudgeClip = new Clip((k) => {
    nudged = ease(k);
    placeBox();
  });

  // Freya flies in an arc from her step to just right of the top box, and back.
  const beside: XY = [bx + 108, boxY + 34];
  const fly = (from: XY, to: XY) => (k: number) => {
    const e = ease(k);
    const x = from[0] + (to[0] - from[0]) * e;
    const y = from[1] + (to[1] - from[1]) * e - Math.sin(Math.PI * e) * 46;
    freya.position.x = x;
    freya.position.y = STAGE_H - y;
    freya.rotation.z = Math.sin(Math.PI * e) * (to[0] < from[0] ? 0.12 : -0.12);
  };
  const down = new Clip(fly(perch, beside));
  const back = new Clip(fly(beside, perch));
  const fix = new Clip((k) => {
    nudged = 1 - ease(k);
    placeBox();
  });
  const clips = [nudgeClip, down, fix, back];

  return {
    doorSide: 'right',
    door: stageToUV(985, 480),
    spawn: stageToUV(925, 545),
    update(dt, _time, _reduced, tabby) {
      for (const c of clips) c.update(dt);
      const tz = depth(S(tabby.x, tabby.y)[1]);
      props.sort(tabby, tz);
      // The top box and a flying Freya go with the pyramid, just in front of it.
      const away = down.playing || fix.playing || back.playing;
      const pz = props.zOf(0);
      topBox.position.z = pz + 0.02;
      freya.position.z = away ? Math.max(depth(ly), pz + 0.04) : depth(ly);
    },
    async play(effect, reduced) {
      const t = (s: number) => (reduced ? 0 : s);
      if (effect === 'nudge-box') await nudgeClip.play(t(0.35));
      else if (effect === 'straighten-box') {
        await down.play(t(0.8));
        await fix.play(t(0.5));
        await back.play(t(0.9));
      }
    },
  };
}

// =========================================================================
// The rooms where only the people move
// =========================================================================

/** The parts these rooms share: a backdrop, props that sort, people and things painted on the walls. */
function room(kit: StoreKit, id: string) {
  kit.backdrop(`bg.${id}`);
  const props = new Props(kit);
  const at = ([x, y]: XY): UV => stageToUV(x, y);
  return {
    props,
    /** Someone with their feet at stage (x, y). Tabby talks to them from `stand`. Their tap area ends at `bottom`, the top of anything in front of them. */
    person(who: string, x: number, y: number, height: number, stand: XY, bottom = y): void {
      kit.actor(who, x, y, height, depth(y));
      const [u, v] = at([x, y]);
      kit.obstacle({ u: [u - 0.06, u + 0.06], v: [v - 0.06, v + 0.06] }, `c:${who}`);
      kit.tap([x - height * 0.33, y - height, x + height * 0.33, bottom], `c:${who}`);
      kit.target(`c:${who}`, at(stand), [x, y - height - 8]);
    },
    /** A thing to look at that stands in the room. `part` narrows its tap area to part of the picture. */
    thing(key: string, p: Placed, stand: XY, part: [number, number, number, number] = [0, 0, 1, 1]): void {
      const [x0, y0, x1, y1] = p.rect;
      const [w, h] = [x1 - x0, y1 - y0];
      const r: [number, number, number, number] = [x0 + part[0] * w, y0 + part[1] * h, x0 + part[2] * w, y0 + part[3] * h];
      kit.tap(r, `h:${key}`);
      kit.target(`h:${key}`, at(stand), [(r[0] + r[2]) / 2, r[1] - 6], [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], p.z);
    },
    /** A thing to look at that is part of the room's painting. */
    painted(key: string, r: [number, number, number, number], stand: XY): void {
      kit.tap(r, `h:${key}`);
      kit.target(`h:${key}`, at(stand), [(r[0] + r[2]) / 2, r[1] - 6]);
    },
    /** A picture hung on the wall that can be looked at, and shakes when it's nudged. */
    hung(key: string, artKey: string, x: number, y: number, w: number, stand: XY): void {
      const mesh = props.hang(artKey, x, y, w);
      const { height } = (mesh.geometry as THREE.PlaneGeometry).parameters;
      kit.own(`h:${key}`, mesh);
      this.painted(key, [x - w / 2, y - height, x + w / 2, y], stand);
    },
    /** What every one of these rooms returns. */
    done(doorSide: 'left' | 'right', door: XY, spawn: XY, update: StoreRoom['update'] = () => {}): StoreRoom {
      return {
        spawn: at(spawn),
        doorSide,
        door: at(door),
        update(dt, time, reduced, tabby) {
          props.sort(tabby, depth(kit.toStage(tabby.x, tabby.y)[1]));
          update(dt, time, reduced, tabby);
        },
        play: async () => {},
      };
    },
  };
}

function buildBrush(kit: StoreKit): StoreRoom {
  const r = room(kit, 'brush');
  const easel = r.props.place('prop.easel', 470, 425, 108);
  r.person('alvin', 640, 420, 205, [600, 500]);
  const counter = r.props.place('prop.art-counter', 935, 490, 290, 0.22);
  r.thing('easel', easel, [480, 480]);
  r.thing('alvin-computer', counter, [800, 530], [0, 0.1, 0.55, 0.6]);
  r.painted('paint-shelf', [905, 135, 1090, 310], [1085, 470]);
  // His phone on the counter, and his jacket over a chair
  const phone = r.props.ride('prop.phone-lying', counter.i, 990, 346, 36);
  r.thing('alvin-phone', phone, [960, 545]);
  const jacket = r.props.place('prop.chair-jacket', 770, 545, 74);
  r.thing('alvin-jacket', jacket, [700, 570]);
  // Stock: a shelf of brushes on the wall, sketchbooks and canvases on the floor
  r.props.hang('wall.art-shelf', 1150, 372, 72);
  r.props.hang('wall.art-frame-2', 1146, 276, 50);
  r.props.place('prop.art-table', 520, 618, 146, 0.33);
  r.props.place('prop.art-crate', 1085, 560, 98, 0.42);
  // Poems pinned up where a customer would have to walk past them
  r.hung('poems', 'wall.poems', 690, 196, 96, [560, 470]);
  return r.done('left', [235, 440], [320, 510]);
}

function buildTechCrazee(kit: StoreKit): StoreRoom {
  const r = room(kit, 'techcrazee');
  r.person('marcus', 760, 480, 165, [690, 545]);
  const bench = r.props.place('prop.tech-bench', 945, 585, 260, 0.6);
  r.thing('workbench', bench, [790, 580]);
  {
    // Its sparkle sits at the end without the toaster, so the two are easy to tell apart.
    const [x0, y0, x1, y1] = bench.rect;
    kit.target('h:workbench', stageToUV(790, 580), [(x0 + x1) / 2, y0 - 6], [x0 + 0.72 * (x1 - x0), (y0 + y1) / 2], bench.z);
  }
  const toaster = r.props.ride('prop.toaster', bench.i, 900, 480, 58);
  kit.own('h:toaster', toaster.mesh);
  r.thing('toaster', toaster, [830, 590]);
  r.painted('old-tvs', [830, 262, 1130, 405], [1030, 490]);
  const till = r.props.place('prop.till-ticket', 520, 560, 92);
  r.thing('repair-ticket', till, [600, 580]);
  return r.done('left', [255, 480], [310, 535]);
}

function buildJuce(kit: StoreKit): StoreRoom {
  const r = room(kit, 'juce');
  // The arm that makes the smoothies is bolted down behind the bar
  const [ax, ay] = [770, 455];
  const armW = 208;
  const armTex = kit.texture('prop.juice-arm');
  const armImg = armTex.image as { width: number; height: number };
  kit.sprite(armTex, ax, ay, armW, (armW * armImg.height) / armImg.width, depth(ay));
  const [au, av] = stageToUV(ax - 20, ay - 10);
  kit.obstacle({ u: [au - 0.12, au + 0.12], v: [av - 0.12, av + 0.12] });

  const bar = r.props.place('prop.smoothie-bar', 800, 545, 330);
  // The tablet that takes the orders stands on the bar, facing the customers
  r.thing('ipad', r.props.ride('prop.juce-ipad', bar.i, 822, 452, 72), [700, 600]);
  r.thing('blenders', bar, [650, 590], [0.12, 0, 0.4, 0.45]);
  r.painted('fruit-jars', [965, 212, 1085, 320], [1010, 440]);
  r.props.place('prop.bar-stool', 850, 612, 62);
  r.props.place('prop.bar-stool', 960, 585, 62);
  r.thing('chalkboard', r.props.place('prop.juce-chalkboard', 640, 440, 74), [610, 480]);
  // Where Zoe and Alvin sat. It's one thing to look at with nothing to put on it, and another with a juice.
  const table = r.props.place('prop.juce-table', 500, 640, 128);
  for (const key of ['table-empty', 'table']) r.thing(key, table, [590, 620]);
  return r.done('left', [420, 520], [470, 565]);
}

function buildCloset(kit: StoreKit): StoreRoom {
  const r = room(kit, 'janitor-closet');
  const bucket = r.props.place('prop.mop-bucket', 610, 560, 92);
  const boxes = r.props.place('prop.box-stack', 890, 585, 92);
  r.painted('smudge', [672, 290, 762, 390], [715, 535]);
  r.thing('mop-bucket', bucket, [660, 600]);
  r.thing('boxes', boxes, [800, 590]);
  r.painted('closet-floor', [640, 612, 750, 654], [600, 640]);
  return r.done('left', [410, 580], [480, 602]);
}

function buildLuxe(kit: StoreKit): StoreRoom {
  const r = room(kit, 'luxe');
  r.person('montegro', 640, 492, 182, [545, 560], 430);
  const desk = r.props.place('prop.luxe-desk', 745, 615, 300, 0.32);
  const chair = r.props.place('prop.luxe-armchair', 1010, 595, 165, 0.45);
  r.thing('luxe-desk', desk, [600, 630], [0, 0.35, 1, 1]);
  r.thing('armchair', chair, [930, 630]);
  r.painted('model-boats', [850, 262, 1095, 395], [900, 495]);
  r.painted('round-window', [500, 130, 750, 345], [520, 480]);
  // The galleon in his wings. Its label goes over his head, clear of his face.
  kit.tap([600, 372, 660, 420], 'h:model-boat');
  kit.target('h:model-boat', stageToUV(545, 560), [640, 302], [630, 396], () => depth(492));
  return r.done('left', [270, 530], [345, 590]);
}

/** The hallway's two doors, one at each end: where Tabby uses each, where she comes in by it, and its drawing's middle in stage px. */
export const HALLWAY_DOORS: Record<string, { side: 'left' | 'right'; at: UV; spawn: UV; x: number }> = {
  mall: { side: 'left', at: stageToUV(314, 564), spawn: stageToUV(410, 585), x: 250 },
  luxe: { side: 'right', at: stageToUV(1366, 564), spawn: stageToUV(1270, 585), x: 1430 },
};

function buildHallway(kit: StoreKit): StoreRoom {
  const r = room(kit, 'luxe-hallway');
  r.hung('boat-cases', 'wall.boat-case', 536, 334, 128, [540, 515]);
  r.props.hang('wall.boat-case', 911, 326, 122);
  // A bit of wallpaper that doesn't quite sit straight
  r.hung('crooked-panel', 'wall.crooked-panel', 728, 484, 106, [728, 515]);
  r.painted('owl-portrait', [1047, 196, 1179, 337], [1113, 515]);
  return { spawn: HALLWAY_DOORS.mall.spawn, update: () => {}, play: async () => {} };
}

function buildSecurityRoom(kit: StoreKit): StoreRoom {
  const r = room(kit, 'security-room');
  const desk = r.props.place('prop.guard-desk', 470, 585, 280, 0.66);
  const chair = r.props.place('prop.guard-chair', 670, 535, 100);
  r.painted('screens', [160, 150, 740, 400], [600, 500]);
  r.thing('guard-desk', desk, [560, 610]);
  r.thing('guard-chair', chair, [740, 570]);
  r.painted('cork-board', [775, 222, 915, 338], [840, 495]);
  return r.done('right', [985, 520], [900, 560]);
}

// =========================================================================
// Owlgilvy: the office where the story starts, late in the afternoon
// =========================================================================

function buildOwlgilvy(kit: StoreKit): StoreRoom {
  const r = room(kit, 'owlgilvy');
  r.painted('bus-timetable', [236, 310, 406, 428], [420, 670]);
  r.painted('bookshelf', [443, 278, 622, 588], [530, 640]);
  r.painted('calendar', [660, 323, 735, 445], [695, 630]);
  r.painted('newspaper', [876, 450, 972, 506], [920, 645]);
  r.props.straight('prop.owl-drawing-table', 1130, 765, 205, 56);
  // Tabby's own desk, with her chair pushed in
  const desk = r.props.straight('prop.owl-desk', 880, 915, 300, 84);
  r.thing('lanyard', desk, [672, 882], [0.04, 0, 0.32, 0.26]);
  r.thing('client-folder', desk, [1088, 882], [0.66, 0.23, 0.86, 0.4]);
  const camera = r.props.ride('prop.owl-camera', desk.i, 820, 757, 58);
  kit.own('h:camera', camera.mesh);
  r.thing('camera', camera, [672, 882]);
  return { ...r.done('right', [1335, 690], [560, 780]), doorX: 1420 };
}

// =========================================================================
// The library: everyone together for the accusation, then asleep
// =========================================================================

function buildLibrary(kit: StoreKit): StoreRoom {
  const r = room(kit, 'library');
  r.props.straight('prop.library-table', 120, 900, 300, 60);
  const stands = (who: string, x: number, y: number, height: number) => {
    kit.actor(who, x, y, height, depth(y));
    const [u, v] = stageToUV(x, y);
    kit.obstacle({ u: [u - 0.06, u + 0.06], v: [v - 0.06, v + 0.06] }, `c:${who}`);
  };
  if (kit.phase < 2) {
    // Round the rug, with Gerald and Alvin in the middle of it
    stands('gerald', 560, 730, 198);
    stands('alvin', 735, 725, 205);
    stands('zoe', 285, 775, 178);
    stands('freya', 410, 735, 205);
    stands('marcus', 885, 750, 165);
    stands('alex', 1000, 730, 176);
    stands('montegro', 1115, 780, 182);
  } else {
    // The night: the others on beanbags round the rug, and Gerald on guard by the meeting room door
    const asleep = [
      ['zoe', 325, 768],
      ['freya', 482, 718],
      ['montegro', 645, 700],
      ['marcus', 808, 718],
      ['alex', 965, 768],
    ] as const;
    for (const [who, x, y] of asleep) {
      const { rect } = r.props.straight(`prop.asleep-${who}`, x, y, 165, 64);
      kit.tap(rect, 'h:sleepers');
      kit.target('h:sleepers', stageToUV(640, 765), [640, 510]);
    }
    r.thing('gerald-asleep', r.props.place('sprite.gerald.asleep', 1235, 770, 160), [1110, 800]);
  }
  return { ...r.done('left', [-130, 795], kit.phase < 2 ? [645, 850] : [650, 868]), doorX: -170 };
}
