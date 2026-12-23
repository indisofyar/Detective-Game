import * as THREE from 'three';
import type { Effect } from '../engine/types';

// The two contained stores: Dead Cute (Zoe) and the sports store (Freya).
// Room3D hands over a small kit of its own helpers; each builder places the
// store's pictures and returns the parts that move.
//
// Every prop fills its picture edge to edge, so it is placed by its footprint on
// the floor (u0..u1, v0..v1) and any picture with the same proportions fits.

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
  glowTexture(hex: string): THREE.Texture;
  backdrop(artKey: string): void;
  /** An upright picture, bottom centre at stage (x, y). */
  sprite(tex: THREE.Texture, x: number, y: number, w: number, h: number, z: number): THREE.Mesh;
  /** A brightening quad through four stage points. */
  light(tex: THREE.Texture, pts: XY[], z: number, opacity: number): THREE.Mesh;
  /** A character standee, feet at stage (x, y); it sways gently by itself. */
  actor(id: string, x: number, y: number, height: number, z: number): THREE.Group;
  obstacle(f: Footprint): void;
  /** A tap area in stage px. Without `key` it walks Tabby to `walk`. */
  tap(rect: [number, number, number, number], key?: string, walk?: UV): void;
  /** `spark` and `depth` place its sparkle: see RoomTarget3D. */
  target(key: string, stand: UV, anchor: XY, spark?: XY, depth?: () => number): void;
}

export interface StoreRoom {
  spawn: UV;
  /** The side its door to the mall is on, once it has one. */
  doorSide?: 'left' | 'right';
  /** Where Tabby uses the door, if not the usual spot by the back corner of a square room. */
  door?: UV;
  /** Runs every frame. `tabby` is where she stands. */
  update(dt: number, time: number, reducedMotion: boolean, tabby: { x: number; y: number }): void;
  /** Plays one of the store's own effects and resolves when it is over. */
  play(effect: Effect, reducedMotion: boolean): Promise<void>;
}

const STAGE_H = 720;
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

/** Props with a long footprint: which side of one Tabby is on decides who is drawn in front. */
class Props {
  private list: { mesh: THREE.Mesh; f: Footprint; z: number }[] = [];
  constructor(private kit: StoreKit) {}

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

  /** The current depth of the nth prop added. */
  zOf(i: number): number {
    return this.list[i].mesh.position.z;
  }

  sort(tabby: { x: number; y: number }, tabbyZ: number): void {
    for (const p of this.list) {
      const inFront = tabby.x > p.f.u[1] || tabby.y > p.f.v[1];
      p.mesh.position.z = inFront ? Math.min(p.z, tabbyZ - 0.1) : Math.max(p.z, tabbyZ + 0.1);
    }
  }
}

export function buildStore(id: string, kit: StoreKit): StoreRoom | null {
  if (id === 'dead-cute') return buildDeadCute(kit);
  if (id === 'sports-store') return buildSportsStore(kit);
  return null;
}

// =========================================================================
// Dead Cute: Zoe behind her decks, a lit dance floor, racks of black clothes
// =========================================================================

function buildDeadCute(kit: StoreKit): StoreRoom {
  kit.backdrop('bg.dead-cute');
  const props = new Props(kit);
  const S = kit.toStage;

  // The dance floor lies flat, so Tabby walks over it. Each square has its own light.
  const floor: Footprint = { u: [0.1, 0.46], v: [0.42, 0.78] };
  const fl = kit.texture('prop.dance-floor');
  const [fx0] = S(floor.u[0], floor.v[1]);
  const [fx1] = S(floor.u[1], floor.v[0]);
  const [, fy0] = S(floor.u[0], floor.v[0]);
  const [, fy1] = S(floor.u[1], floor.v[1]);
  kit.sprite(fl, (fx0 + fx1) / 2, fy1, fx1 - fx0, fy1 - fy0, -20);

  const N = 4;
  const violet = kit.glowTexture('#b06bff');
  const pink = kit.glowTexture('#ff7fb0');
  const squares: { mat: THREE.MeshBasicMaterial; phase: number }[] = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const g = (floor.u[1] - floor.u[0]) / N;
      const u = floor.u[0] + i * g;
      const v = floor.v[0] + j * g;
      const pad = g * 0.32; // the glow fades out toward its edge, so let it spill over
      const quad = [S(u - pad, v - pad), S(u + g + pad, v - pad), S(u + g + pad, v + g + pad), S(u - pad, v + g + pad)];
      const mesh = kit.light((i + j) % 2 ? pink : violet, quad, -19, 0.3);
      squares.push({ mat: mesh.material as THREE.MeshBasicMaterial, phase: (i * 5 + j * 3) % 7 });
    }
  }
  const [cx, cy] = S(0.28, 0.6);
  kit.tap([cx - 120, cy - 42, cx + 120, cy + 42], 'h:dance-floor');
  kit.target('h:dance-floor', [0.28, 0.6], [cx, cy - 178], [cx, cy]);

  // Purple light: off the neon sign, and washing up from the dance floor
  const neon = kit.light(violet, [[670, 62], [955, 128], [955, 250], [670, 184]], -18, 0.5);
  const wash = kit.light(violet, [[fx0 - 60, fy0 - 170], [fx1 + 60, fy0 - 170], [fx1 + 60, fy1 + 30], [fx0 - 60, fy1 + 30]], -17, 0.1);

  // Zoe behind the deck
  const [zx, zy] = S(0.26, 0.13);
  kit.actor('zoe', zx, zy, 178, depth(zy));
  const deck = props.add('prop.dj-deck', { u: [0.13, 0.45], v: [0.2, 0.32] });
  kit.obstacle({ u: [0.1, 0.45], v: [0.05, 0.2] }); // nobody squeezes in behind the deck with her
  kit.tap([zx - 62, zy - 176, zx + 62, deck[1] + 26], 'c:zoe');
  kit.target('c:zoe', [0.52, 0.3], [zx, zy - 186]);
  kit.tap([deck[0], deck[1] + 26, deck[2], deck[3]], 'h:dj-deck');
  kit.target('h:dj-deck', [0.36, 0.4], [(deck[0] + deck[2]) / 2, deck[1] + 10], [(deck[0] + deck[2]) / 2 + 30, deck[1] + 96], () => props.zOf(0));

  // One rack along the right wall, and its mirror image along the front-right edge
  const rackA = props.add('prop.clothes-rack', { u: [0.53, 0.79], v: [0.1, 0.2] });
  const rackB = props.add('prop.clothes-rack', { u: [0.82, 0.92], v: [0.52, 0.78] }, { mirror: true });
  kit.tap(rackA, 'h:clothes-racks');
  kit.tap(rackB, 'h:clothes-racks');
  kit.target('h:clothes-racks', [0.7, 0.34], [(rackA[0] + rackA[2]) / 2, rackA[1] - 6], [(rackA[0] + rackA[2]) / 2, (rackA[1] + rackA[3]) / 2], () => props.zOf(1));

  // Dial spun: the whole floor swells purple, twice, slowly enough to be easy on the eyes.
  let flash = 0;
  const flashClip = new Clip((k) => (flash = k < 1 ? Math.sin(k * Math.PI * 2) ** 2 : 0));

  return {
    spawn: [0.8, 0.36],
    update(dt, time, reduced, tabby) {
      flashClip.update(dt);
      for (const s of squares) {
        const beat = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(time * 1.9 + s.phase * 0.9);
        s.mat.opacity = 0.12 + beat * 0.42 + flash * 0.5;
      }
      (neon.material as THREE.MeshBasicMaterial).opacity = reduced ? 0.42 : 0.4 + Math.sin(time * 2.2) * 0.05;
      (wash.material as THREE.MeshBasicMaterial).opacity = 0.1 + flash * 0.45;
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
// The sports store: a perfect pyramid, and Freya halfway up a ladder
// =========================================================================

/** How far up the ladder Freya's feet are, in stage px. */
const FREYA_STEP = 99;
const FREYA_HEIGHT = 205;

function buildSportsStore(kit: StoreKit): StoreRoom {
  kit.backdrop('bg.sports-store');
  const props = new Props(kit);
  const S = kit.toStage;

  // The pyramid, with the top box as its own picture so it can be nudged
  const base: Footprint = { u: [0.16, 0.46], v: [0.34, 0.64] };
  const pyr = props.add('prop.shoe-pyramid', base);
  const boxTex = kit.texture('prop.shoe-box');
  const boxImg = boxTex.image as { width: number; height: number };
  const [bx, byFloor] = S((base.u[0] + base.u[1]) / 2 + 0.03, (base.v[0] + base.v[1]) / 2 + 0.03);
  const boxW = 0.12 * 493;
  const boxH = (boxW * boxImg.height) / boxImg.width;
  const boxY = byFloor - 84;
  const topBox = kit.sprite(boxTex, bx, boxY, boxW, boxH, 0);
  const home = topBox.position.clone();
  let nudged = 0;

  // Two separate areas (the wide base, the narrow top) so the wall behind the slopes isn't part of it
  const midY = (pyr[1] + pyr[3]) / 2;
  kit.tap([pyr[0] + 20, midY - 14, pyr[2] - 20, pyr[3]], 'h:shoe-pyramid');
  kit.tap([bx - 70, boxY - boxH, bx + 70, midY - 14], 'h:shoe-pyramid');
  kit.target('h:shoe-pyramid', [0.4, 0.73], [bx, boxY - boxH - 8], [bx, midY + 6], () => props.zOf(0));

  // The ladder stands against the shelves; its picture is upright, not on a footprint
  const [lx, ly] = S(0.55, 0.16);
  const ladderTex = kit.texture('prop.store-ladder');
  const ladderImg = ladderTex.image as { width: number; height: number };
  const ladderH = 222;
  const ladderW = (ladderH * ladderImg.width) / ladderImg.height;
  kit.sprite(ladderTex, lx, ly + 7, ladderW, ladderH, depth(ly - 6));
  kit.obstacle({ u: [0.47, 0.63], v: [0.06, 0.19] });
  const perch: XY = [lx - 24, ly - FREYA_STEP];
  const freya = kit.actor('freya', perch[0], perch[1], FREYA_HEIGHT, depth(ly));
  kit.tap([lx - 62, perch[1] - FREYA_HEIGHT, lx + 62, perch[1]], 'c:freya');
  kit.target('c:freya', [0.6, 0.3], [perch[0], perch[1] - FREYA_HEIGHT + 4]);
  kit.tap([lx - ladderW / 2, perch[1] + 2, lx + ladderW / 2, ly + 8], 'h:ladder');
  kit.target('h:ladder', [0.52, 0.28], [lx, perch[1] - 6], [lx, ly - 34], () => depth(ly - 6));

  const baskets = props.add('prop.ball-baskets', { u: [0.79, 0.92], v: [0.5, 0.8] });
  kit.tap(baskets, undefined, [0.72, 0.66]);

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
    spawn: [0.8, 0.34],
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
