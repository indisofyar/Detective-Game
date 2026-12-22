import * as THREE from 'three';
import { characters } from '../content/characters';
import { getCachedImage } from '../engine/preloader';
import type { RoomMood, Scene, StoreEffect } from '../engine/types';
import { buildStore, type StoreKit, type StoreRoom } from './stores3d';
import {
  makeDoorwayLightTexture,
  makeLampConeLightTexture,
  makeLightPoolTexture,
  makeShadowBlobTexture,
  makeWindowLightTexture,
  makeWindowShaftTexture,
} from './textures';
import {
  DESK,
  makeDoodleNapkinTexture,
  makeFoldedNapkinTexture,
  makeKitchenDoorTexture,
  makeSecurityDeskTexture,
  makeStaffPhotoTexture,
  makeTiramisuTexture,
  makeWaterGlassTexture,
} from './placeholders';

export interface RoomTarget3D {
  key: string;
  /** Where Tabby stands in isometric room (u, v) coordinates [0..1]. */
  stand: [number, number];
  /** Stage-space anchor (x, y) where the floating prompt bubble hovers. */
  anchor: THREE.Vector3;
  /** Where its sparkle sits, in stage px, if not the middle of its tap area. Must be inside the tap area. */
  spark?: [number, number];
}

export interface RoomExit3D {
  to: string;
  side: 'left' | 'right';
  /** Trigger point in room (u, v) coordinates. */
  pos: [number, number];
  radius: number;
  anchor: THREE.Vector3;
}

/**
 * An arched window on the left wall that throws light into the room in some moods.
 * v0..v1 is where it sits along the wall (larger v is further left on screen),
 * sill and top are its heights above the floor in stage pixels.
 */
interface WindowLight {
  v0: number;
  v1: number;
  sill: number;
  top: number;
}

interface Mote {
  mesh: THREE.Mesh;
  /** Position inside the beam: a across, b down from window to floor. */
  a: number;
  b: number;
  speed: number;
  phase: number;
  beam: number;
}

interface ObstacleUV {
  u: number;
  v: number;
  ru: number;
  rv: number;
}

interface ClickRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  targetKey?: string;
  exitTo?: string;
  /** A piece of furniture: tapping it walks to this floor spot in front of it, not to the floor behind it. */
  walk?: [number, number];
}

interface SpriteEntity {
  group: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  idleTex: THREE.Texture;
  walkTex: THREE.Texture | null;
  walkFrames?: THREE.Texture[];
  walkBlinkFrames?: Map<number, THREE.Texture>;
  idleBlinkTex?: THREE.Texture | null;
  idleTailTex?: THREE.Texture | null;
  shadow?: THREE.Mesh;
  shadowMat?: THREE.MeshBasicMaterial;
  footPivot?: boolean;
  height: number;
  flipScale: number;
  facing: 1 | -1;
}

const STAGE_W = 1280;
const STAGE_H = 720;
const SPIN_SECONDS = 1.3;

// Mobile-first wider rectangular isometric floor diamond (widened 1.34x horizontally):
//   (u=0, v=0) -> back corner (640, 325)
//   (u=1, v=0) -> right corner (1133, 490)
//   (u=0, v=1) -> left corner (147, 490)
//   (u=1, v=1) -> front-bottom corner (640, 655)
const SCALE_X = 1.34;
const SCALE_Y = 1.02;
const ORIGIN_X = 640;
const ORIGIN_Y = 325;
const HALF_W = 493;
const HALF_H = 165;

const tx = (x: number) => Math.round(STAGE_W / 2 + (x - STAGE_W / 2) * SCALE_X);
const ty = (y: number) => Math.round(STAGE_H / 2 + (y - STAGE_H / 2) * SCALE_Y);

const PAPER_BG = 0xf4eddb;
const DINNER_BG = 0xf3dfb8;
const TRATTORIA_DARK_BG = 0x4f5571;

// Walkable floor bounds in (u, v), and the pathfinding grid step.
// The table Tabby wakes under, and where she crawls out. Stand points round it follow it.
const CLUE_TABLE: [number, number] = [0.62, 0.68];
const WAKE_SPOT: [number, number] = [0.78, 0.86];
const nearTable = (du: number, dv: number): [number, number] => [CLUE_TABLE[0] + du, CLUE_TABLE[1] + dv];

/** Smallest tap area, in stage px (about 9 mm on a phone). */
const MIN_TAP = 64;
const U_MIN = 0.1;
const U_MAX = 0.91;
const GRID = 0.02;
const NORMAL_TINT = new THREE.Color(0xffffff);
const DINNER_TINT = new THREE.Color(0xffe7be);
const TRATTORIA_DARK_TINT = new THREE.Color(0x525b84);
const DARK_TINT = new THREE.Color(0x3a4269);

// Night light through the trattoria windows: the mall's own after-hours lights,
// a cool pale silver-blue. Characters standing in it are lit to LIT_TINT.
const WINDOW_LIGHT = '#cfdcff';
const DINNER_WINDOW_LIGHT = '#ffd685';
const LAMP_LIGHT = '#ffd67a';
const DOOR_PINK_LIGHT = '#f092b4';
const LIT_TINT = new THREE.Color(0xb4bfe6);
// How far into the room the light reaches per pixel of window height, and how
// much it slants toward the front as it goes (room units).
const LIGHT_REACH = 0.0024;
const LIGHT_SLANT = 0.3;

/** Converts normalized room floor coords (u, v) in [0..1] to 1280x720 stage coords. */
function uvToStage(u: number, v: number): [number, number] {
  return [ORIGIN_X + (u - v) * HALF_W, ORIGIN_Y + (u + v) * HALF_H];
}

/** Converts 1280x720 stage coords back to room floor coords (u, v). */
function stageToUV(sx: number, sy: number): [number, number] {
  const dx = (sx - ORIGIN_X) / HALF_W;
  const dy = (sy - ORIGIN_Y) / HALF_H;
  return [(dx + dy) / 2, (dy - dx) / 2];
}

/**
 * 2.5D Illustrated Three.js Diorama Renderer.
 * Displays the genuine high-resolution B3 crayon & coloured-pencil cutaway rooms
 * with depth-sorted cutout furniture & paper-cutout character standees, isometric
 * floor collision, cardstock turning, and unified additive lighting layers
 * (warm dinner & cool night windows, corner floor lamp, doorway spill, flashlight, blackout, neon).
 */
export class Room3D {
  readonly domElement: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private roomGroup = new THREE.Group();

  private textures = new Map<string, THREE.Texture>();
  private shadowTex = makeShadowBlobTexture();
  private pinkGlowTex = makeLightPoolTexture(DOOR_PINK_LIGHT);
  private doorwaySpillTex = makeDoorwayLightTexture(DOOR_PINK_LIGHT);
  private lampConeTex = makeLampConeLightTexture(LAMP_LIGHT);
  private lampPoolTex = makeLightPoolTexture(LAMP_LIGHT);
  private amberGlowTex = makeLightPoolTexture(DINNER_WINDOW_LIGHT);
  private dustTex = makeLightPoolTexture('#ffffff');
  private coolPoolTex = makeLightPoolTexture(WINDOW_LIGHT);
  private windowLightTex = makeWindowLightTexture(WINDOW_LIGHT);
  private windowShaftTex = makeWindowShaftTexture(WINDOW_LIGHT);
  private dinnerWindowLightTex = makeWindowLightTexture(DINNER_WINDOW_LIGHT);
  private dinnerWindowShaftTex = makeWindowShaftTexture(DINNER_WINDOW_LIGHT);

  private tintableMats: THREE.MeshBasicMaterial[] = [];
  private boilObjects: { obj: THREE.Object3D; baseX: number; baseY: number }[] = [];
  private clickRects: ClickRect[] = [];
  private obstacles: ObstacleUV[] = [];
  private targets = new Map<string, RoomTarget3D>();
  private exits: RoomExit3D[] = [];

  private tabby!: SpriteEntity;
  private actors = new Map<string, SpriteEntity>();
  private dinnerActors: SpriteEntity[] = [];
  private dinnerOnlyObjs: THREE.Object3D[] = [];
  private emptyTableObj: THREE.Object3D | null = null;
  private warmGlows: { mesh: THREE.Mesh; baseOpacity: number }[] = [];
  private dinnerGlows: { mesh: THREE.Mesh; baseOpacity: number }[] = [];
  /** Window light shown only when the room is dark: glass, beams, floor pools and dust. */
  private nightLight: { objs: THREE.Mesh[]; pools: [number, number][][]; beams: [number, number][][]; motes: Mote[] } = {
    objs: [],
    pools: [],
    beams: [],
    motes: [],
  };
  /** Warm golden additive light shown only during the dinner cold open. */
  private dinnerLightObjs: THREE.Mesh[] = [];
  /** Corner floor lamp additive cone, shade glow, floor pool, and drifting motes in Mall Entrance. */
  private mallLamp: { objs: THREE.Mesh[]; beam: [number, number][] | null; motes: Mote[] } = {
    objs: [],
    beam: null,
    motes: [],
  };
  /** Perspective pink doorway light spill & glow (gentle normally, blazing/flickering during neon). */
  private neonGlowObjs: { mesh: THREE.Mesh; baseOpacity: number; neonOpacity: number }[] = [];
  private tabbyLit = 0;
  /** Gerald's computer screen: stays lit when the mall goes dark. */
  private screenGlow: THREE.Mesh | null = null;
  private blueGlowTex = makeLightPoolTexture('#7fc8ff');
  /** Drawings that belong to a hotspot and hide with it (the water glass once it's pushed). */
  private targetObjs = new Map<string, THREE.Object3D[]>();
  private hiddenTargets = new Set<string>();
  /** Things on the empty table that aren't there during the dinner cold open. */
  private tableDressing: THREE.Object3D[] = [];
  private mood: RoomMood = 'normal';
  private lightsOut = false;
  private neonActive = false;

  // Camera zoom & subtle breathing pan
  private camZoom = 1.0;
  private targetZoom = 1.0;
  private camOffsetX = 0;
  private camOffsetY = 0;

  private animTime = 0;

  /** The moving parts of a contained store, while Tabby is in one. */
  private store: StoreRoom | null = null;
  private spin: { path: [number, number][]; left: number; resolve: () => void } | null = null;

  // Player position in normalized room floor (u, v) coordinates [0.08 .. 0.92]
  pos = new THREE.Vector2(0.45, 0.55);
  private moving = false;
  private walkBlend = 0;
  private walkPhase = 0;
  private prevStagePos: [number, number] | null = null;
  private blinkTimer = 2.6;
  private blinkRemaining = 0;
  private pendingDoubleBlink = false;
  private tailTimer = 2.6;
  private tailRemaining = 0;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setSize(STAGE_W, STAGE_H, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(PAPER_BG, 1);
    this.domElement = this.renderer.domElement;
    this.domElement.className = 'room-canvas';

    // Exact 1280x720 orthographic camera (x: 0..1280, y: 0..720 where y=720 is top!)
    this.camera = new THREE.OrthographicCamera(0, STAGE_W, STAGE_H, 0, -200, 200);
    this.camera.position.set(0, 0, 100);
    this.scene.add(this.roomGroup);
  }

  /** The painted art for a key once it's in the art manifest, else a drawn placeholder. */
  private artOr(artKey: string, placeholder: () => THREE.Texture): THREE.Texture {
    return getCachedImage(artKey) ? this.getArtTexture(artKey) : placeholder();
  }

  private getArtTexture(artKey: string): THREE.Texture {
    const existing = this.textures.get(artKey);
    if (existing) return existing;
    const img = getCachedImage(artKey);
    const tex = img ? new THREE.Texture(img) : new THREE.Texture();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    this.textures.set(artKey, tex);
    return tex;
  }

  /** Builds the 2.5D illustrated diorama for the given scene id. */
  loadScene(sc: Scene, opts: { spawn?: [number, number]; lightsOut?: boolean; showGerald?: boolean; mood?: RoomMood } = {}): void {
    this.clearRoom();
    this.lightsOut = !!opts.lightsOut;
    this.neonActive = false;
    this.mood = opts.mood ?? (sc.id === 'trattoria' ? 'dark' : 'normal');

    this.store = sc.contained ? buildStore(sc.id, this.storeKit()) : null;
    if (this.store) {
      this.pos.set(...(opts.spawn ?? this.store.spawn));
    } else if (sc.id === 'trattoria') {
      this.buildTrattoria();
      this.pos.set(...(opts.spawn ?? WAKE_SPOT));
    } else {
      this.buildMallEntrance(opts.showGerald ?? true);
      this.pos.set(opts.spawn ? opts.spawn[0] : 0.36, opts.spawn ? opts.spawn[1] : 0.60);
    }

    // A stand point inside furniture can never be reached: move it to the nearest free spot.
    for (const t of this.targets.values()) t.stand = this.nearestFree(t.stand[0], t.stand[1]);
    for (const e of this.exits) e.pos = this.nearestFree(e.pos[0], e.pos[1]);
    if (!this.isFree(this.pos.x, this.pos.y)) this.pos.set(...this.nearestFree(this.pos.x, this.pos.y));

    // Genuine B3 Tabby paper-cutout standee (full-body with boots, varied 8-frame walk cycle + calm grounded idle)
    const tabbyDef = characters.tabby;
    const idleTex = this.getArtTexture(tabbyDef.sprite);
    const walkTex = tabbyDef.spriteWalk ? this.getArtTexture(tabbyDef.spriteWalk) : null;
    const walkFrames = tabbyDef.spriteWalkFrames?.map((k) => this.getArtTexture(k)) ?? (walkTex ? [walkTex] : []);
    const walkBlinkFrames = new Map<number, THREE.Texture>();
    for (const [idxStr, key] of Object.entries(tabbyDef.spriteWalkBlinkFrames ?? {})) {
      walkBlinkFrames.set(Number(idxStr), this.getArtTexture(key));
    }
    const idleBlinkTex = tabbyDef.spriteIdle?.blink ? this.getArtTexture(tabbyDef.spriteIdle.blink) : null;
    const idleTailTex = tabbyDef.spriteIdle?.tail ? this.getArtTexture(tabbyDef.spriteIdle.tail) : null;

    this.tabby = this.createSpriteEntity(idleTex, walkTex, 170, true, {
      footPivot: true,
      shadowWidth: 86,
      shadowHeight: 27,
      walkFrames,
      walkBlinkFrames,
      idleBlinkTex,
      idleTailTex,
    });
    this.walkBlend = 0;
    this.walkPhase = 0;
    this.prevStagePos = null;
    this.blinkTimer = 2.4;
    this.blinkRemaining = 0;
    this.pendingDoubleBlink = false;
    this.tailRemaining = 0;
    this.tailTimer = 2.4;

    if (this.mood === 'dinner' && sc.id === 'trattoria') {
      this.tabby.group.visible = false;
    }
    this.syncEntityTransform(this.tabby, this.pos.x, this.pos.y);
    this.roomGroup.add(this.tabby.group);

    this.applyLightingState();
  }

  setRoomMood(mood: RoomMood): void {
    this.mood = mood;
    const isDinner = mood === 'dinner';
    for (const obj of this.dinnerOnlyObjs) obj.visible = isDinner;
    if (this.emptyTableObj) this.emptyTableObj.visible = !isDinner;
    this.refreshPropVisibility();
    if (this.tabby) {
      this.tabby.group.visible = !isDinner;
      if (mood === 'dark') {
        this.pos.set(...WAKE_SPOT);
        this.tabby.facing = -1;
        this.tabby.flipScale = -1;
        this.prevStagePos = null;
      }
      this.syncEntityTransform(this.tabby, this.pos.x, this.pos.y);
    }
    this.applyLightingState();
  }

  spawnForScene(sceneId: string, fromSide?: 'left' | 'right'): [number, number] {
    if (sceneId === 'trattoria') {
      return fromSide === 'right' ? [0.84, 0.3] : WAKE_SPOT;
    }
    return [0.36, 0.60];
  }

  /** The middle of a thing's tap area, in stage px (before the camera), for its sparkle. */
  tapPoint(key: string): [number, number] | undefined {
    const spark = this.targets.get(key)?.spark;
    if (spark) return spark;
    const rects = this.clickRects.filter((r) => r.targetKey === key);
    if (!rects.length) return undefined;
    const r = rects.reduce((a, b) => ((a.x1 - a.x0) * (a.y1 - a.y0) <= (b.x1 - b.x0) * (b.y1 - b.y0) ? a : b));
    return [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
  }

  /** Shows or hides the drawings that belong to a hotspot. */
  setTargetVisible(key: string, visible: boolean): void {
    if (visible) this.hiddenTargets.delete(key);
    else this.hiddenTargets.add(key);
    this.refreshPropVisibility();
  }

  private refreshPropVisibility(): void {
    const dinner = this.mood === 'dinner';
    for (const o of this.tableDressing) o.visible = !dinner;
    for (const [key, objs] of this.targetObjs) {
      for (const o of objs) o.visible = !this.hiddenTargets.has(key) && !(dinner && this.tableDressing.includes(o));
    }
  }

  getTarget(key: string): RoomTarget3D | undefined {
    return this.targets.get(key);
  }

  allTargets(): RoomTarget3D[] {
    return [...this.targets.values()];
  }

  allExits(): RoomExit3D[] {
    return this.exits;
  }

  setZoom(zoom: number): void {
    this.targetZoom = zoom;
  }

  setLightsOut(out: boolean): void {
    this.lightsOut = out;
    this.applyLightingState();
  }

  setNeonFlicker(active: boolean): void {
    this.neonActive = active;
    this.applyLightingState();
  }

  /** Moves Tabby by a screen-space direction vector (dx right, dy down) with isometric collision sliding. */
  moveByScreenDir(screenDx: number, screenDy: number, speedUV: number, dt: number): void {
    const pxSpeed = speedUV * HALF_W * 1.45;
    const len = Math.hypot(screenDx, screenDy) || 1;
    const vx = (screenDx / len) * pxSpeed * dt;
    const vy = (screenDy / len) * pxSpeed * 0.72 * dt;
    const du = (vx / HALF_W + vy / HALF_H) / 2;
    const dv = (vy / HALF_H - vx / HALF_W) / 2;
    this.moveByWorldDelta(du, dv);
    if (Math.abs(screenDx) > 0.08) this.tabby.facing = screenDx < 0 ? -1 : 1;
  }

  moveByWorldDelta(du: number, dv: number): void {
    const nextU = clamp(this.pos.x + du, U_MIN, U_MAX);
    if (!this.collides(nextU, this.pos.y)) this.pos.x = nextU;
    const nextV = clamp(this.pos.y + dv, U_MIN, U_MAX);
    if (!this.collides(this.pos.x, nextV)) this.pos.y = nextV;
  }

  faceToward(targetU: number, targetV: number): void {
    const [tx] = uvToStage(targetU, targetV);
    this.faceStageX(tx);
  }

  faceStageX(stageX: number): void {
    const [px] = uvToStage(this.pos.x, this.pos.y);
    if (Math.abs(stageX - px) > 4) this.tabby.facing = stageX < px ? -1 : 1;
  }

  setMoving(isMoving: boolean, _dt: number): void {
    this.moving = isMoving;
  }

  /** Picks clicked hotspot, character, exit, or floor point in 1280×720 stage coordinates. */
  pickAtStage(stageX: number, stageY: number): { targetKey?: string; exitTo?: string; floor?: [number, number] } {
    // Account for camera zoom/pan
    const wx = STAGE_W / 2 + (stageX - STAGE_W / 2) / this.camZoom + this.camOffsetX;
    const wy = STAGE_H / 2 + (stageY - STAGE_H / 2) / this.camZoom + this.camOffsetY;

    // When tap areas overlap, the smallest wins (the phone on the table beats the
    // tablecloth and the podium behind it).
    const area = (r: ClickRect) => (r.x1 - r.x0) * (r.y1 - r.y0);
    // Fingers are blunt: every tap area is at least MIN_TAP px each way around its middle.
    const grown = (r: ClickRect) => {
      const cx = (r.x0 + r.x1) / 2;
      const cy = (r.y0 + r.y1) / 2;
      const hw = Math.max(r.x1 - r.x0, MIN_TAP) / 2;
      const hh = Math.max(r.y1 - r.y0, MIN_TAP) / 2;
      return { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
    };
    const hits = this.clickRects.filter((r) => {
      const g = grown(r);
      return wx >= g.x0 && wx <= g.x1 && wy >= g.y0 && wy <= g.y1 && !this.hiddenTargets.has(r.targetKey ?? '');
    });
    // A character's box counts as half its size, so they beat big things behind them
    // but not the small things on a desk in front of them.
    const weight = (r: ClickRect) => (this.hiddenTargets.has(r.targetKey ?? '') ? Infinity : area(r) * (r.targetKey?.startsWith('c:') ? 0.5 : 1));
    hits.sort((a, b) => weight(a) - weight(b));
    const hit = hits[0];
    if (hit?.exitTo) return { exitTo: hit.exitTo };
    if (hit?.targetKey) return { targetKey: hit.targetKey };
    if (hit?.walk) return { floor: hit.walk };

    const [u, v] = stageToUV(wx, wy);
    if (u >= -0.06 && u <= 1.06 && v >= -0.06 && v <= 1.06) {
      return { floor: [clamp(u, 0.1, 0.91), clamp(v, 0.1, 0.91)] };
    }
    return {};
  }

  /** Projects a stage-space anchor (stored in Vector3 x, y) through current camera zoom/pan. */
  projectToStage(v: THREE.Vector3): [number, number] {
    const sx = STAGE_W / 2 + (v.x - this.camOffsetX - STAGE_W / 2) * this.camZoom;
    const sy = STAGE_H / 2 + (v.y - this.camOffsetY - STAGE_H / 2) * this.camZoom;
    return [sx, sy];
  }

  render(dt: number, reducedMotion: boolean): void {
    this.animTime += dt;

    // Environment & props stay completely still (no left-right backdrop shift or jitter).

    // 2. Tabby paper-standee position, depth sort, natural walk cycle, grounded idle, and 3D cardstock flip
    if (this.tabby) {
      this.walkToSpin(dt);
      this.animateTabby(dt, reducedMotion);
      this.animateSpin(dt);
    }

    // 3. Gerald & dinner friends gentle idle sway
    if (!reducedMotion) {
      for (const actor of this.actors.values()) {
        if (!actor.group.visible) continue;
        actor.mesh.position.y = actor.height / 2 + Math.sin(this.animTime * 2.1 + 0.8) * 1.6;
        actor.mesh.rotation.z = Math.sin(this.animTime * 1.4) * 0.01;
      }
      for (let i = 0; i < this.dinnerActors.length; i++) {
        const actor = this.dinnerActors[i];
        if (!actor.group.visible) continue;
        actor.mesh.position.y = actor.height / 2 + Math.sin(this.animTime * 2.6 + i * 1.7) * 2.2;
        actor.mesh.rotation.z = Math.sin(this.animTime * 1.9 + i * 1.1) * 0.018;
      }
    }

    // 4. Organic warm lamp / candle glow pulse
    if (!this.lightsOut) {
      const pulse = reducedMotion ? 1 : 0.88 + Math.sin(this.animTime * 2.9) * 0.12 + Math.sin(this.animTime * 6.7) * 0.04;
      for (const g of this.warmGlows) {
        if (g.mesh.visible) (g.mesh.material as THREE.MeshBasicMaterial).opacity = g.baseOpacity * pulse;
      }
      for (const g of this.dinnerGlows) {
        if (g.mesh.visible) (g.mesh.material as THREE.MeshBasicMaterial).opacity = g.baseOpacity * pulse;
      }
    }

    // 5. Riso blush-pink neon doorway spill & glow (gentle normally, dramatic flickering at cliffhanger!)
    for (const n of this.neonGlowObjs) {
      const mat = n.mesh.material as THREE.MeshBasicMaterial;
      if (this.neonActive) {
        const flick = !reducedMotion && Math.sin(this.animTime * 19) * Math.sin(this.animTime * 7.3) > 0.65 ? 0.2 : 1.0;
        mat.opacity = n.neonOpacity * flick;
      } else if (this.lightsOut) {
        mat.opacity = 0;
      } else {
        const gentle = reducedMotion ? 1 : 0.9 + Math.sin(this.animTime * 2.2) * 0.1;
        mat.opacity = n.baseOpacity * gentle;
      }
    }

    this.store?.update(dt, this.animTime, reducedMotion, this.pos);

    // 5b. Window light & mall floor lamp light animation
    this.animateNightLight(dt, reducedMotion);

    // 6. Smooth camera zoom & subtle breathing follow
    const k = reducedMotion ? 1 : Math.min(1, dt * 6);
    this.camZoom += (this.targetZoom - this.camZoom) * k;
    const [px, py] = uvToStage(this.pos.x, this.pos.y);
    const desiredOffX = this.camZoom > 1.01 ? clamp((px - STAGE_W / 2) * 0.35, -140, 140) : 0;
    const desiredOffY = this.camZoom > 1.01 ? clamp((py - STAGE_H / 2) * 0.35, -80, 80) : 0;
    this.camOffsetX += (desiredOffX - this.camOffsetX) * k;
    this.camOffsetY += (desiredOffY - this.camOffsetY) * k;

    this.camera.zoom = this.camZoom;
    this.camera.position.x = this.camOffsetX;
    this.camera.position.y = -this.camOffsetY;
    this.camera.updateProjectionMatrix();

    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Drives Tabby's foot-anchored walk cycle and standing idle animation:
   * - Walking: stride-distance synced 8-frame double-stride cycle (two distinct L+R strides
   *   with varied tail flow, coat/scarf swing, passing silhouettes, and occasional mid-walk blinks),
   *   subtle passing lift, landing squash-and-stretch, slight forward lean, and dynamic shadow.
   * - Standing: boots stay planted on the floor (zero vertical float) with organic breathing,
   *   gentle ankle sway, randomized natural blinks (with occasional double-blinks), and subtle tail curls.
   */
  private animateTabby(dt: number, reducedMotion: boolean): void {
    const t = this.tabby;
    const [sx, sy] = this.syncEntityTransform(t, this.pos.x, this.pos.y);
    const distPx = this.prevStagePos ? Math.hypot(sx - this.prevStagePos[0], sy - this.prevStagePos[1]) : 0;
    this.prevStagePos = [sx, sy];

    const targetFlip = t.facing;
    t.flipScale += (targetFlip - t.flipScale) * (reducedMotion ? 1 : Math.min(1, dt * 14));
    if (Math.abs(t.flipScale) < 0.08) t.flipScale = targetFlip * 0.08;

    const walkFrames = t.walkFrames?.length ? t.walkFrames : t.walkTex ? [t.walkTex] : [];
    const baseY = t.footPivot ? 0 : t.height / 2;

    if (reducedMotion) {
      t.mesh.position.y = baseY;
      t.mesh.rotation.z = 0;
      t.mesh.scale.set(t.facing, 1, 1);
      if (t.shadow && t.shadowMat) {
        t.shadow.scale.set(1, 1, 1);
        t.shadowMat.opacity = 0.44;
      }
      const desired = this.moving && walkFrames.length ? walkFrames[0] : t.idleTex;
      if (t.mat.map !== desired) {
        t.mat.map = desired;
        t.mat.needsUpdate = true;
      }
      return;
    }

    // Number of 4-frame strides represented by walkFrames (2 for the 8-frame varied double-stride).
    const strideCount = Math.max(1, walkFrames.length / 4);

    // Smoothly blend between standing (0) and walking (1) so starts/stops never pop.
    if (this.moving) {
      if (this.walkBlend < 0.05) {
        // Alternate which stride variant starts next walk so repeated short walks feel varied!
        const nextStrideStart = Math.floor(this.walkPhase) % Math.max(1, Math.round(strideCount));
        this.walkPhase = ((nextStrideStart + 1) % strideCount) + 0.02;
      }
      this.walkBlend = Math.min(1, this.walkBlend + dt * 11);
      // Advance cycle proportionally to stage pixels traveled (~168 px per 2-step stride).
      this.walkPhase = (this.walkPhase + Math.max(distPx, 110 * dt) / 168) % strideCount;
      this.tailRemaining = 0;
    } else {
      this.walkBlend = Math.max(0, this.walkBlend - dt * 9);
    }

    const wb = this.walkBlend * this.walkBlend * (3 - 2 * this.walkBlend); // smoothstep

    // --- Walk kinematics (contact troughs at 0.125 / 0.625, passing peaks at 0.375 / 0.875) ---
    const stridePhase = this.walkPhase % 1;
    // Gentle organic modulation across the double-stride so consecutive steps never feel robotic
    const strideMod = 1 + Math.sin((this.walkPhase / strideCount) * Math.PI * 2) * 0.12;
    const stepWave = Math.cos((stridePhase - 0.375) * Math.PI * 4);
    const walkLift = Math.max(0, (stepWave + 1) * 0.5) * 2.8 * strideMod;
    const walkScaleY = 1 + stepWave * 0.02 * strideMod;
    const walkScaleX = 1 - stepWave * 0.014 * strideMod;
    const forwardLean = -0.026 * t.flipScale * (1 + (strideMod - 1) * 0.5);
    const walkSway = Math.sin(stridePhase * Math.PI * 2) * 0.021 * strideMod;
    const walkTilt = forwardLean + walkSway;

    // --- Grounded standing kinematics (boots stay anchored at y = 0) ---
    const rawBreath = Math.sin(this.animTime * 1.8) * 0.5 + 0.5;
    const breath = Math.pow(rawBreath, 1.35) - 0.45;
    const idleScaleY = 1 + breath * 0.022;
    const idleScaleX = 1 - breath * 0.014;
    const idleTilt = Math.sin(this.animTime * 0.92) * 0.008;

    const lift = walkLift * wb;
    const scaleY = idleScaleY * (1 - wb) + walkScaleY * wb;
    const scaleXMag = idleScaleX * (1 - wb) + walkScaleX * wb;
    const tilt = idleTilt * (1 - wb) + walkTilt * wb;

    t.mesh.position.y = baseY + lift;
    t.mesh.rotation.z = tilt;
    t.mesh.scale.set(t.flipScale * scaleXMag, scaleY, 1);

    // Subtle ground shadow response to stride lift and foot contact squash
    if (t.shadow && t.shadowMat) {
      const liftNorm = Math.min(1, lift / 2.8);
      const sxShadow = 1 - liftNorm * 0.12 + (1 - scaleY) * 1.1;
      const syShadow = 1 - liftNorm * 0.08;
      t.shadow.scale.set(sxShadow, syShadow, 1);
      t.shadowMat.opacity = 0.44 - liftNorm * 0.09;
    }

    // Natural randomized eye blinks run continuously (standing & occasional mid-walk blinks)
    if (this.blinkRemaining > 0) {
      this.blinkRemaining -= dt;
      if (this.blinkRemaining <= 0) {
        if (this.pendingDoubleBlink) {
          this.pendingDoubleBlink = false;
          this.blinkTimer = 0.14;
        } else {
          this.blinkTimer = 2.8 + Math.random() * 2.9;
        }
      }
    } else {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkRemaining = 0.14;
        if (!this.pendingDoubleBlink && !this.moving && Math.random() < 0.22) {
          this.pendingDoubleBlink = true;
        }
      }
    }

    // --- Frame selection ---
    let desiredTex = t.idleTex;
    if (this.walkBlend > 0.15 && walkFrames.length) {
      const frameIdx = Math.floor((this.walkPhase / strideCount) * walkFrames.length) % walkFrames.length;
      const walkBlink = this.blinkRemaining > 0 ? t.walkBlinkFrames?.get(frameIdx) : undefined;
      desiredTex = walkBlink ?? walkFrames[frameIdx];
    } else {
      // Gentle periodic cat-tail curl while standing still
      if (this.tailRemaining > 0) {
        this.tailRemaining -= dt;
        if (this.tailRemaining <= 0) {
          this.tailTimer = 2.8 + Math.random() * 3.0;
        }
      } else {
        this.tailTimer -= dt;
        if (this.tailTimer <= 0) {
          this.tailRemaining = 1.4 + Math.random() * 1.1;
        }
      }

      if (this.blinkRemaining > 0 && t.idleBlinkTex) {
        desiredTex = t.idleBlinkTex;
      } else if (this.tailRemaining > 0 && t.idleTailTex) {
        desiredTex = t.idleTailTex;
      }
    }

    if (t.mat.map !== desiredTex) {
      t.mat.map = desiredTex;
      t.mat.needsUpdate = true;
    }
  }

  private applyLightingState(): void {
    let tint = NORMAL_TINT;
    if (this.lightsOut) {
      tint = DARK_TINT;
      this.renderer.setClearColor(0x1f243b, 1);
      for (const g of this.warmGlows) g.mesh.visible = false;
      for (const g of this.dinnerGlows) g.mesh.visible = false;
    } else if (this.mood === 'dinner') {
      tint = DINNER_TINT;
      this.renderer.setClearColor(DINNER_BG, 1);
      for (const g of this.warmGlows) g.mesh.visible = true;
      for (const g of this.dinnerGlows) g.mesh.visible = true;
    } else if (this.mood === 'dark') {
      tint = TRATTORIA_DARK_TINT;
      this.renderer.setClearColor(TRATTORIA_DARK_BG, 1);
      for (const g of this.warmGlows) g.mesh.visible = false;
      for (const g of this.dinnerGlows) g.mesh.visible = false;
    } else {
      tint = NORMAL_TINT;
      this.renderer.setClearColor(PAPER_BG, 1);
      for (const g of this.warmGlows) g.mesh.visible = true;
      for (const g of this.dinnerGlows) g.mesh.visible = false;
    }
    for (const m of this.tintableMats) {
      m.color.copy(tint);
    }
    if (this.screenGlow) (this.screenGlow.material as THREE.MeshBasicMaterial).opacity = this.lightsOut ? 0.9 : 0.3;
    const night = this.mood === 'dark' && !this.lightsOut;
    for (const o of this.nightLight.objs) o.visible = night;
    for (const m of this.nightLight.motes) m.mesh.visible = night;

    const dinner = this.mood === 'dinner' && !this.lightsOut;
    for (const o of this.dinnerLightObjs) o.visible = dinner;

    const mallLampOn = !this.lightsOut && this.mood === 'normal';
    for (const o of this.mallLamp.objs) o.visible = mallLampOn;
    for (const m of this.mallLamp.motes) m.mesh.visible = mallLampOn;
  }

  /** The tint characters get from the room's mood alone. */
  private baseTint(): THREE.Color {
    if (this.lightsOut) return DARK_TINT;
    if (this.mood === 'dinner') return DINNER_TINT;
    if (this.mood === 'dark') return TRATTORIA_DARK_TINT;
    return NORMAL_TINT;
  }

  // =========================================================================
  // Window & Lamp Additive Light Layers
  // =========================================================================

  /** A quad through four stage points (top-left, top-right, bottom-right, bottom-left) that brightens what's under it. */
  private addLightQuad(
    tex: THREE.Texture,
    pts: [number, number][],
    z: number,
    opacity: number,
    targetList: THREE.Mesh[] = this.nightLight.objs,
  ): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([x, y]) => [x, STAGE_H - y, z]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    g.setIndex([0, 3, 1, 1, 3, 2]);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.userData.baseOpacity = opacity;
    this.roomGroup.add(mesh);
    targetList.push(mesh);
    return mesh;
  }

  /**
   * Light through windows on the left wall (u = 0): the glass glows, a beam slants
   * into the room, and a pane-shaped pool lands on the floor. A point at height h
   * on the window lands h * LIGHT_REACH into the room.
   */
  private addWindowLights(windows: WindowLight[]): void {
    const wall = (v: number, h: number): [number, number] => {
      const [x, y] = uvToStage(0, v);
      return [x, y - h];
    };
    const floor = (h: number, v: number): [number, number] => {
      const u = h * LIGHT_REACH;
      return [u, v + u * LIGHT_SLANT];
    };

    windows.forEach((w, i) => {
      // Window corners as the texture sees them: left is the larger v.
      const glass = [wall(w.v1, w.top), wall(w.v0, w.top), wall(w.v0, w.sill), wall(w.v1, w.sill)];
      const pool: [number, number][] = [floor(w.top, w.v1), floor(w.top, w.v0), floor(w.sill, w.v0), floor(w.sill, w.v1)];
      // The window's top lands furthest from the wall, so the arch points into the room.
      const poolStage = pool.map(([u, v]) => uvToStage(u, v));
      const beam = [glass[0], glass[1], poolStage[1], poolStage[0]];

      // Cool silver-blue window light layer (dark mood)
      this.addLightQuad(this.windowLightTex, glass, -1.2, 0.55, this.nightLight.objs);
      this.addLightQuad(this.windowLightTex, [poolStage[0], poolStage[1], poolStage[2], poolStage[3]], -1.1, 0.5, this.nightLight.objs);
      this.addLightQuad(this.windowShaftTex, beam, -1.0, 0.32, this.nightLight.objs);
      this.nightLight.pools.push(pool);
      this.nightLight.beams.push(beam);

      // Warm golden window light layer (dinner cold open mood)
      this.addLightQuad(this.dinnerWindowLightTex, glass, -1.2, 0.36, this.dinnerLightObjs);
      this.addLightQuad(this.dinnerWindowLightTex, [poolStage[0], poolStage[1], poolStage[2], poolStage[3]], -1.1, 0.28, this.dinnerLightObjs);
      this.addLightQuad(this.dinnerWindowShaftTex, beam, -1.0, 0.24, this.dinnerLightObjs);

      // Dust drifting down through the night window beam
      for (let k = 0; k < 9; k++) {
        const mat = new THREE.MeshBasicMaterial({
          map: this.dustTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const size = 3 + ((k * 7) % 4);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
        this.roomGroup.add(mesh);
        this.nightLight.motes.push({ mesh, a: ((k * 37) % 100) / 100, b: ((k * 61) % 100) / 100, speed: 0.025 + ((k * 13) % 10) / 400, phase: k * 1.3, beam: i });
      }
    });
  }

  /** A soft patch of window light on a tabletop, drawn just in front of that table. */
  private addTabletopLight(x: number, y: number, width: number, z: number): void {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, width * 0.36),
      new THREE.MeshBasicMaterial({ map: this.coolPoolTex, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    mesh.position.set(x, STAGE_H - y, z);
    mesh.rotation.z = 0.32; // along the room's slant
    mesh.userData.baseOpacity = 0.4;
    this.roomGroup.add(mesh);
    this.nightLight.objs.push(mesh);
  }

  /** Moves the dust, breathes the light, and lights Tabby when she stands in a pool. */
  private animateNightLight(dt: number, reducedMotion: boolean): void {
    const night = this.mood === 'dark' && !this.lightsOut;
    if (this.nightLight.objs.length) {
      if (night && !reducedMotion) {
        const breathe = 0.94 + Math.sin(this.animTime * 0.7) * 0.06;
        for (const o of this.nightLight.objs) (o.material as THREE.MeshBasicMaterial).opacity = o.userData.baseOpacity * breathe;
        for (const m of this.nightLight.motes) {
          m.b = (m.b + m.speed * dt) % 1;
          const [tl, tr, br, bl] = this.nightLight.beams[m.beam];
          const a = Math.min(1, Math.max(0, m.a + Math.sin(this.animTime * 0.6 + m.phase) * 0.05));
          const top = [tl[0] + (tr[0] - tl[0]) * a, tl[1] + (tr[1] - tl[1]) * a];
          const bot = [bl[0] + (br[0] - bl[0]) * a, bl[1] + (br[1] - bl[1]) * a];
          const x = top[0] + (bot[0] - top[0]) * m.b;
          const y = top[1] + (bot[1] - top[1]) * m.b;
          m.mesh.position.set(x, STAGE_H - y, -0.9);
          const fade = Math.sin(Math.PI * m.b);
          (m.mesh.material as THREE.MeshBasicMaterial).opacity = 0.5 * fade * (0.6 + 0.4 * Math.sin(this.animTime * 2.3 + m.phase));
        }
      }

      // Tabby brightens when her feet are in a pool of light
      if (this.tabby) {
        const inPool = night && this.nightLight.pools.some((p) => pointInQuad(this.pos.x, this.pos.y, p));
        const target = inPool ? 1 : 0;
        this.tabbyLit += (target - this.tabbyLit) * (reducedMotion ? 1 : Math.min(1, dt * 5));
        if (night) this.tabby.mat.color.copy(this.baseTint()).lerp(LIT_TINT, this.tabbyLit);
      }
    }

    // Subtle warm dust motes & breathing inside the Mall Entrance corner floor lamp cone
    const mallLampOn = !this.lightsOut && this.mood === 'normal';
    if (mallLampOn && this.mallLamp.beam && !reducedMotion) {
      const breathe = 0.93 + Math.sin(this.animTime * 1.4) * 0.07;
      for (const o of this.mallLamp.objs) (o.material as THREE.MeshBasicMaterial).opacity = o.userData.baseOpacity * breathe;
      const [tl, tr, br, bl] = this.mallLamp.beam;
      for (const m of this.mallLamp.motes) {
        m.b = (m.b + m.speed * dt) % 1;
        const a = Math.min(1, Math.max(0, m.a + Math.sin(this.animTime * 0.5 + m.phase) * 0.04));
        const top = [tl[0] + (tr[0] - tl[0]) * a, tl[1] + (tr[1] - tl[1]) * a];
        const bot = [bl[0] + (br[0] - bl[0]) * a, bl[1] + (br[1] - bl[1]) * a];
        const x = top[0] + (bot[0] - top[0]) * m.b;
        const y = top[1] + (bot[1] - top[1]) * m.b;
        m.mesh.position.set(x, STAGE_H - y, -0.85);
        const fade = Math.sin(Math.PI * m.b);
        (m.mesh.material as THREE.MeshBasicMaterial).opacity = 0.42 * fade * (0.6 + 0.4 * Math.sin(this.animTime * 2.1 + m.phase));
      }
    }
  }

  /** True if Tabby can stand at (u, v): inside the floor and clear of furniture. */
  isFree(u: number, v: number): boolean {
    return u >= U_MIN && u <= U_MAX && v >= U_MIN && v <= U_MAX && !this.collides(u, v);
  }

  /** The free spot nearest to (u, v), so a target whose stand point sits in furniture is still reachable. */
  nearestFree(u: number, v: number): [number, number] {
    if (this.isFree(u, v)) return [u, v];
    for (let r = GRID; r < 0.4; r += GRID) {
      let best: [number, number] | null = null;
      let bestD = Infinity;
      for (let a = 0; a < 32; a++) {
        const cu = u + Math.cos((a / 32) * Math.PI * 2) * r;
        const cv = v + Math.sin((a / 32) * Math.PI * 2) * r;
        if (!this.isFree(cu, cv)) continue;
        // Prefer spots Tabby can already walk to from where she stands.
        const d = Math.hypot(cu - this.pos.x, cv - this.pos.y);
        if (d < bestD) {
          bestD = d;
          best = [cu, cv];
        }
      }
      if (best) return best;
    }
    return [u, v];
  }

  /** True if a straight walk from a to b doesn't clip furniture. */
  private clearLine(a: [number, number], b: [number, number]): boolean {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (GRID / 2));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!this.isFree(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
    }
    return true;
  }

  /**
   * Waypoints from Tabby's position to (u, v) around furniture (A* on a small grid,
   * then smoothed to straight runs). Ends at the nearest free spot if (u, v) is blocked.
   * Returns [] if there's no way there.
   */
  findPath(u: number, v: number): [number, number][] {
    const start: [number, number] = [this.pos.x, this.pos.y];
    const goal = this.nearestFree(u, v);
    if (this.clearLine(start, goal)) return [goal];

    const n = Math.round((U_MAX - U_MIN) / GRID) + 1;
    const cell = (x: number) => Math.max(0, Math.min(n - 1, Math.round((x - U_MIN) / GRID)));
    const at = (i: number): [number, number] => [U_MIN + (i % n) * GRID, U_MIN + Math.floor(i / n) * GRID];
    const free = (i: number) => {
      const [cu, cv] = at(i);
      return this.isFree(cu, cv);
    };
    const s = cell(start[1]) * n + cell(start[0]);
    const g = cell(goal[1]) * n + cell(goal[0]);
    const h = (i: number) => Math.hypot(at(i)[0] - at(g)[0], at(i)[1] - at(g)[1]);
    const cost = new Map<number, number>([[s, 0]]);
    const from = new Map<number, number>();
    const open = new Set<number>([s]);
    let found = false;
    while (open.size) {
      let cur = -1;
      let curF = Infinity;
      for (const i of open) {
        const f = (cost.get(i) ?? Infinity) + h(i);
        if (f < curF) {
          curF = f;
          cur = i;
        }
      }
      if (cur === g) {
        found = true;
        break;
      }
      open.delete(cur);
      const cx = cur % n;
      const cy = Math.floor(cur / n);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
          const ni = ny * n + nx;
          if (ni !== g && !free(ni)) continue;
          const c = (cost.get(cur) ?? 0) + Math.hypot(dx, dy) * GRID;
          if (c < (cost.get(ni) ?? Infinity)) {
            cost.set(ni, c);
            from.set(ni, cur);
            open.add(ni);
          }
        }
      }
    }
    if (!found) return [];

    const cells: [number, number][] = [];
    for (let i: number | undefined = g; i !== undefined && i !== s; i = from.get(i)) cells.unshift(at(i));
    cells[cells.length - 1] = goal;
    // Keep only the corners: skip any waypoint Tabby can walk past in a straight line.
    const path: [number, number][] = [];
    let last = start;
    for (let i = 0; i < cells.length; i++) {
      const next = cells[i + 1];
      if (next && this.clearLine(last, next)) continue;
      path.push(cells[i]);
      last = cells[i];
    }
    return path;
  }

  private collides(u: number, v: number): boolean {
    const r = 0.045; // Tabby's own footprint
    for (const o of this.obstacles) {
      if (Math.abs(u - o.u) < o.ru + r && Math.abs(v - o.v) < o.rv + r) return true;
    }
    return false;
  }

  private clearRoom(): void {
    while (this.roomGroup.children.length) {
      this.roomGroup.remove(this.roomGroup.children[0]);
    }
    this.tintableMats = [];
    this.boilObjects = [];
    this.clickRects = [];
    this.obstacles = [];
    this.targets.clear();
    this.exits = [];
    this.actors.clear();
    this.dinnerActors = [];
    this.dinnerOnlyObjs = [];
    this.emptyTableObj = null;
    this.warmGlows = [];
    this.dinnerGlows = [];
    this.nightLight = { objs: [], pools: [], beams: [], motes: [] };
    this.dinnerLightObjs = [];
    this.mallLamp = { objs: [], beam: null, motes: [] };
    this.neonGlowObjs = [];
    this.screenGlow = null;
    this.targetObjs.clear();
    this.tableDressing = [];
  }

  // =========================================================================
  // 2.5D Illustrated Plane & Depth-Sorted Cutout Helpers
  // =========================================================================

  private addBackdrop(artKeyA: string, _artKeyB?: string): void {
    const texA = this.getArtTexture(artKeyA);
    const mat = new THREE.MeshBasicMaterial({ map: texA });
    this.tintableMats.push(mat);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(STAGE_W, STAGE_H), mat);
    mesh.position.set(STAGE_W / 2, STAGE_H / 2, -50);
    this.roomGroup.add(mesh);
  }

  private createSpriteEntity(
    idleTex: THREE.Texture,
    walkTex: THREE.Texture | null,
    height: number,
    withShadow: boolean,
    opts?: {
      footPivot?: boolean;
      shadowWidth?: number;
      shadowHeight?: number;
      walkFrames?: THREE.Texture[];
      walkBlinkFrames?: Map<number, THREE.Texture>;
      idleBlinkTex?: THREE.Texture | null;
      idleTailTex?: THREE.Texture | null;
    },
  ): SpriteEntity {
    const group = new THREE.Group();
    const aspect = aspectOf(idleTex) ?? 0.78;
    const width = height * aspect;

    let shadow: THREE.Mesh | undefined;
    let shadowMat: THREE.MeshBasicMaterial | undefined;
    if (withShadow) {
      shadowMat = new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.45, depthWrite: false });
      this.tintableMats.push(shadowMat);
      shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(opts?.shadowWidth ?? width * 0.76, opts?.shadowHeight ?? width * 0.24),
        shadowMat,
      );
      shadow.position.set(0, 4, -0.02);
      group.add(shadow);
    }

    const mat = new THREE.MeshBasicMaterial({
      map: idleTex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });
    this.tintableMats.push(mat);

    const geom = new THREE.PlaneGeometry(width, height);
    if (opts?.footPivot) {
      // Shift geometry upward so mesh origin (0, 0) sits right at the bottom of the boots.
      geom.translate(0, height / 2, 0);
    }
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(0, opts?.footPivot ? 0 : height / 2, 0);
    group.add(mesh);

    return {
      group,
      mesh,
      mat,
      idleTex,
      walkTex,
      walkFrames: opts?.walkFrames,
      walkBlinkFrames: opts?.walkBlinkFrames,
      idleBlinkTex: opts?.idleBlinkTex,
      idleTailTex: opts?.idleTailTex,
      shadow,
      shadowMat,
      footPivot: opts?.footPivot,
      height,
      flipScale: 1,
      facing: 1,
    };
  }

  /** Positions an entity's feet at room (u, v) and sets Z from stageY for automatic 2.5D depth sorting! */
  private syncEntityTransform(ent: SpriteEntity, u: number, v: number): [number, number] {
    const [sx, sy] = uvToStage(u, v);
    ent.group.position.set(sx, STAGE_H - sy, sy * 0.05);
    return [sx, sy];
  }

  /** Places a genuine B3 depth-sorted foreground prop cutout on the isometric floor. */
  private addForegroundProp(opts: {
    artKey: string;
    /** A drawn texture to use instead of the art key's picture. */
    tex?: THREE.Texture;
    u: number;
    v: number;
    height: number;
    scaleX?: number;
    obstacle?: [number, number];
    targetKey?: string;
    /** Tapping it walks Tabby to the floor in front of it. */
    walkTo?: boolean;
    boil?: boolean;
  }): [number, number] {
    const tex = opts.tex ?? this.getArtTexture(opts.artKey);
    const ent = this.createSpriteEntity(tex, null, opts.height, true);
    const sxScale = opts.scaleX ?? 1;
    if (sxScale !== 1) ent.group.scale.x = sxScale;
    const [sx, sy] = this.syncEntityTransform(ent, opts.u, opts.v);
    this.roomGroup.add(ent.group);

    if (opts.boil !== false) {
      this.boilObjects.push({ obj: ent.mesh, baseX: 0, baseY: opts.height / 2 });
    }
    if (opts.obstacle) {
      // A cutout stands on its front corner, so its footprint sits behind (up-screen of) its feet.
      const [ru, rv] = opts.obstacle;
      this.obstacles.push({ u: opts.u - ru, v: opts.v - rv, ru, rv });
    }
    if (opts.targetKey || opts.walkTo) {
      const w = opts.height * (aspectOf(tex) ?? 1.0) * sxScale;
      this.clickRects.push({
        x0: sx - w * 0.45,
        y0: sy - opts.height * 0.92,
        x1: sx + w * 0.45,
        y1: sy,
        targetKey: opts.targetKey,
        walk: opts.targetKey ? undefined : [clamp(opts.u + 0.05, U_MIN, U_MAX), clamp(opts.v + 0.05, U_MIN, U_MAX)],
      });
    }
    return [sx, sy];
  }

  /** A small upright drawing whose bottom centre sits at stage (x, y). */
  private addFlatSprite(tex: THREE.Texture, x: number, y: number, w: number, hgt: number, z: number): THREE.Mesh {
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, depthWrite: false });
    this.tintableMats.push(mat);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), mat);
    mesh.position.set(x, STAGE_H - y + hgt / 2, z);
    this.roomGroup.add(mesh);
    return mesh;
  }

  /**
   * A face-on drawing laid flat against the left wall (u = 0): it spans v0..v1
   * along the wall (v1 is the left edge on screen) and h0..h1 px above the floor.
   */
  private addLeftWallDecal(tex: THREE.Texture, v0: number, v1: number, h0: number, h1: number): THREE.Mesh {
    const at = (v: number, hgt: number): [number, number] => {
      const [x, y] = uvToStage(0, v);
      return [x, y - hgt];
    };
    const pts = [at(v1, h1), at(v0, h1), at(v0, h0), at(v1, h0)];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([x, y]) => [x, STAGE_H - y, -40]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    g.setIndex([0, 3, 1, 1, 3, 2]);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
    this.tintableMats.push(mat);
    const mesh = new THREE.Mesh(g, mat);
    this.roomGroup.add(mesh);
    return mesh;
  }

  private ownedBy(key: string, ...objs: THREE.Object3D[]): void {
    const list = this.targetObjs.get(key) ?? [];
    list.push(...objs);
    this.targetObjs.set(key, list);
  }

  // =========================================================================
  // Scene 1: La Dolce Notte (Real B3 Illustrated Trattoria + Depth-Sorted Tables!)
  // =========================================================================

  private buildTrattoria(): void {
    this.addBackdrop('bg.trattoria', 'bg.trattoria.b');

    // Window light layers: cool silver-blue in 'dark' mood, warm golden in 'dinner' mood (both additive!)
    this.addWindowLights([
      { v0: 0.616, v1: 0.827, sill: 44, top: 230 },
      { v0: 0.199, v1: 0.404, sill: 40, top: 225 },
    ]);

    // --- Three real B3 depth-sorted dining tables (aligned to the widened 18.5° isometric floor plane!) ---
    const ISO_SCALE_X = 1.315;
    // Center table (with candle, receipt & phone — Tabby woke up under this one!)
    const isDinner = this.mood === 'dinner';
    const [cTx, cTy] = this.addForegroundProp({
      artKey: 'prop.table-clues',
      u: CLUE_TABLE[0],
      v: CLUE_TABLE[1],
      height: 170,
      scaleX: ISO_SCALE_X,
      obstacle: [0.10, 0.10],
      targetKey: 'h:tablecloth',
    });
    // Grab the empty table group we just added so we can swap it cleanly for the 4-seat dinner table during cold open
    this.emptyTableObj = this.roomGroup.children[this.roomGroup.children.length - 1];
    this.emptyTableObj.visible = !isDinner;

    this.targets.set('h:tablecloth', {
      key: 'h:tablecloth',
      stand: nearTable(0.03, 0.12),
      // On the hanging cloth, clear of Tabby when she crawls out
      spark: [cTx - 72, cTy - 44],
      anchor: new THREE.Vector3(cTx, cTy - 174, 0),
    });

    // --- Unified grounded 4-seat Dinner Club table (visible ONLY during the warm 'dinner' cold open!) ---
    // Measured tabletop slope in table-dinner-occupied.png is ~0.354 vs floor slope 0.3347 -> scale.x = 1.06
    const dinnerTex = this.getArtTexture('prop.table-dinner-occupied');
    const dinnerEnt = this.createSpriteEntity(dinnerTex, null, 238, true);
    dinnerEnt.group.scale.x = 1.06;
    dinnerEnt.group.position.set(cTx + 16, STAGE_H - (cTy + 8), cTy * 0.05);
    dinnerEnt.group.visible = isDinner;
    this.roomGroup.add(dinnerEnt.group);
    this.dinnerOnlyObjs.push(dinnerEnt.group);
    this.boilObjects.push({ obj: dinnerEnt.mesh, baseX: 0, baseY: 238 / 2 });

    // Additive warm golden candlelight pool over the occupied dinner table & gentle room warmth
    const tableGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 320),
      new THREE.MeshBasicMaterial({
        map: this.amberGlowTex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    tableGlow.position.set(cTx, STAGE_H - (cTy - 95), cTy * 0.05 + 0.2);
    this.roomGroup.add(tableGlow);
    this.dinnerGlows.push({ mesh: tableGlow, baseOpacity: 0.28 });

    const roomWarmth = new THREE.Mesh(
      new THREE.PlaneGeometry(1080, 600),
      new THREE.MeshBasicMaterial({
        map: this.amberGlowTex,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    roomWarmth.position.set(STAGE_W / 2, STAGE_H / 2 + 20, -1.5);
    this.roomGroup.add(roomWarmth);
    this.dinnerGlows.push({ mesh: roomWarmth, baseOpacity: 0.14 });

    // On the table where the friends sat: Bea's folded napkin, Roz's doodled one,
    // Dot's untouched tiramisu, and a full glass of water right on the edge.
    const topZ = cTy * 0.05 + 0.02;
    const dressing = [
      this.addFlatSprite(this.artOr('prop.napkin-folded', makeFoldedNapkinTexture), cTx - 64, cTy - 104, 26, 13, topZ),
      this.addFlatSprite(this.artOr('prop.napkin-doodle', makeDoodleNapkinTexture), cTx - 40, cTy - 126, 30, 14, topZ),
      this.addFlatSprite(this.artOr('prop.tiramisu', makeTiramisuTexture), cTx + 28, cTy - 84, 28, 18, topZ + 0.01),
    ];
    const glass = this.addFlatSprite(this.artOr('prop.water-glass', makeWaterGlassTexture), cTx - 66, cTy - 80, 18, 28, topZ + 0.02);
    this.tableDressing.push(...dressing, glass);
    this.ownedBy('h:glass', glass);
    for (const o of [...dressing, glass]) o.visible = !isDinner;

    this.clickRects.push({ x0: cTx - 84, y0: cTy - 146, x1: cTx + 46, y1: cTy - 88, targetKey: 'h:seats' });
    this.targets.set('h:seats', {
      key: 'h:seats',
      stand: nearTable(-0.11, 0.14),
      anchor: new THREE.Vector3(cTx - 20, cTy - 156, 0),
    });
    this.clickRects.push({ x0: cTx - 80, y0: cTy - 112, x1: cTx - 52, y1: cTy - 76, targetKey: 'h:glass' });
    this.targets.set('h:glass', {
      key: 'h:glass',
      stand: nearTable(-0.11, 0.18),
      anchor: new THREE.Vector3(cTx - 66, cTy - 116, 0),
    });

    this.clickRects.push({ x0: cTx + 34, y0: cTy - 148, x1: cTx + 96, y1: cTy - 100, targetKey: 'h:phone' });
    this.targets.set('h:phone', {
      key: 'h:phone',
      stand: nearTable(0.14, 0.0),
      anchor: new THREE.Vector3(cTx + 56, cTy - 156, 0),
    });

    // Front-left dining table (candle) — balanced near the arched windows
    const [lTx, lTy] = this.addForegroundProp({
      artKey: 'prop.table-candle',
      u: 0.26,
      v: 0.72,
      height: 158,
      scaleX: ISO_SCALE_X,
      obstacle: [0.09, 0.09],
      walkTo: true,
    });

    // Window light also lands on the tops of the two tables nearest the windows
    this.addTabletopLight(cTx - 40, cTy - 170 * 0.6, 150, cTy * 0.05 + 0.01);
    this.addTabletopLight(lTx + 10, lTy - 158 * 0.6, 170, lTy * 0.05 + 0.01);

    // Right dining table (salt & pepper) — balanced opposite the left table, clear of EXIT doorway
    this.addForegroundProp({
      artKey: 'prop.table-shakers',
      u: 0.66,
      v: 0.3,
      height: 158,
      scaleX: ISO_SCALE_X,
      obstacle: [0.09, 0.09],
      walkTo: true,
    });

    // --- Background wall props baked cleanly into the widened B3 room plate ---
    // Host podium & closing checklist (back corner)
    this.obstacles.push({ u: 0.18, v: 0.18, ru: 0.06, rv: 0.06 });
    this.clickRects.push({ x0: tx(600), y0: ty(270), x1: tx(682), y1: ty(368), targetKey: 'h:checklist' });
    this.targets.set('h:checklist', {
      key: 'h:checklist',
      stand: [0.34, 0.25],
      anchor: new THREE.Vector3(tx(642), ty(265), 0),
    });

    // Wall clock (2:00)
    this.clickRects.push({ x0: tx(656), y0: ty(186), x1: tx(710), y1: ty(248), targetKey: 'h:clock' });
    this.targets.set('h:clock', {
      key: 'h:clock',
      stand: [0.32, 0.12],
      anchor: new THREE.Vector3(tx(682), ty(180), 0),
    });

    // Framed Italian paintings
    this.clickRects.push({ x0: tx(710), y0: ty(215), x1: tx(874), y1: ty(334), targetKey: 'h:paintings' });
    this.targets.set('h:paintings', {
      key: 'h:paintings',
      stand: [0.5, 0.12],
      anchor: new THREE.Vector3(tx(792), ty(210), 0),
    });

    // Arched glowing windows on back-left wall
    this.clickRects.push({ x0: tx(330), y0: ty(150), x1: tx(586), y1: ty(410), targetKey: 'h:windows' });
    this.targets.set('h:windows', {
      key: 'h:windows',
      spark: [285, 300],
      stand: [0.14, 0.42],
      anchor: new THREE.Vector3(tx(460), ty(210), 0),
    });

    // Staff photo of Ottavio, on the left wall by the podium
    this.addLeftWallDecal(this.artOr('prop.staff-photo', makeStaffPhotoTexture), 0.035, 0.135, 138, 214);
    const [sp0x, sp0y] = uvToStage(0, 0.135);
    const [sp1x, sp1y] = uvToStage(0, 0.035);
    this.clickRects.push({ x0: sp0x - 2, y0: sp1y - 218, x1: sp1x + 2, y1: sp0y - 134, targetKey: 'h:staff-photo' });
    this.targets.set('h:staff-photo', {
      key: 'h:staff-photo',
      stand: [0.14, 0.3],
      anchor: new THREE.Vector3((sp0x + sp1x) / 2, sp1y - 222, 0),
    });

    // Kitchen swing door, at the front end of the left wall
    this.addLeftWallDecal(this.artOr('prop.kitchen-door', makeKitchenDoorTexture), 0.855, 0.975, 0, 178);
    const [kd0x, kd0y] = uvToStage(0, 0.975);
    const [kd1x, kd1y] = uvToStage(0, 0.855);
    this.clickRects.push({ x0: kd0x, y0: kd1y - 180, x1: kd1x, y1: kd0y, targetKey: 'h:kitchen-door' });
    this.targets.set('h:kitchen-door', {
      key: 'h:kitchen-door',
      stand: [0.13, 0.88],
      anchor: new THREE.Vector3((kd0x + kd1x) / 2, kd1y - 186, 0),
    });

    // Exit doorway into Starlight Mall (far-right of back-right wall)
    this.clickRects.push({ x0: tx(882), y0: ty(260), x1: tx(985), y1: ty(470), exitTo: 'mall-entrance' });
    this.exits.push({
      to: 'mall-entrance',
      side: 'right',
      pos: [0.88, 0.14],
      radius: 0.12,
      anchor: new THREE.Vector3(tx(958), ty(222), 0),
    });
  }

  // =========================================================================
  // Scene 2: Starlight Mall Main Entrance (Widened B3 Reference Plate!)
  // =========================================================================

  private buildMallEntrance(showGerald: boolean): void {
    this.addBackdrop('bg.mall-entrance', 'bg.mall-entrance.b');

    // --- Corner Floor Lamp unified additive light layer (off during blackout!) ---
    // Measured directly from mall-entrance.jpg (1344x756 / 1.05 -> 1280x720 stage coords):
    // shade center (535, 202), shade bottom (492..580, 228), lamp base (535, 386)
    const shadeGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(132, 102),
      new THREE.MeshBasicMaterial({
        map: this.lampPoolTex,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    shadeGlow.position.set(535, STAGE_H - 202, -0.95);
    shadeGlow.userData.baseOpacity = 0.34;
    this.roomGroup.add(shadeGlow);
    this.mallLamp.objs.push(shadeGlow);

    const lampConePts: [number, number][] = [
      [490, 228],
      [580, 228],
      [662, 396],
      [408, 396],
    ];
    this.addLightQuad(this.lampConeTex, lampConePts, -1.0, 0.42, this.mallLamp.objs);
    this.mallLamp.beam = lampConePts;

    const lampFloorPool = new THREE.Mesh(
      new THREE.PlaneGeometry(290, 118),
      new THREE.MeshBasicMaterial({
        map: this.lampPoolTex,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    lampFloorPool.position.set(535, STAGE_H - 386, -1.1);
    lampFloorPool.userData.baseOpacity = 0.36;
    this.roomGroup.add(lampFloorPool);
    this.mallLamp.objs.push(lampFloorPool);

    for (let k = 0; k < 7; k++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.dustTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const size = 2.6 + ((k * 5) % 3.4);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      this.roomGroup.add(mesh);
      this.mallLamp.motes.push({
        mesh,
        a: 0.14 + ((k * 29) % 72) / 100,
        b: ((k * 53) % 100) / 100,
        speed: 0.03 + ((k * 11) % 8) / 360,
        phase: k * 1.4,
        beam: 0,
      });
    }

    // --- Dynamic blush-pink Trattoria doorway light spill (gentle normally, blazes & flickers at cliffhanger!) ---
    // Threshold spans u=0, v=0.55..0.77 on the left wall; projects cleanly out into the room to u=0.38
    const doorSpillPts: [number, number][] = [
      uvToStage(0, 0.77),
      uvToStage(0, 0.55),
      uvToStage(0.38, 0.55 + 0.04),
      uvToStage(0.38, 0.77 + 0.04),
    ];
    const doorSpill = this.addLightQuad(this.doorwaySpillTex, doorSpillPts, -1.1, 0.42, []);
    this.neonGlowObjs.push({ mesh: doorSpill, baseOpacity: 0.42, neonOpacity: 0.9 });

    const doorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(190, 240),
      new THREE.MeshBasicMaterial({
        map: this.pinkGlowTex,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    doorGlow.position.set(316, STAGE_H - 356, -1.2);
    this.roomGroup.add(doorGlow);
    this.neonGlowObjs.push({ mesh: doorGlow, baseOpacity: 0.24, neonOpacity: 0.78 });

    // --- Real B3 Depth-Sorted Foreground Cutout Props ---
    // Wooden mall bench aligned to the widened 18.5° isometric floor plane, neatly hugging the front-right edge
    this.addForegroundProp({
      artKey: 'prop.mall-bench',
      u: 0.89,
      v: 0.56,
      height: 124,
      scaleX: 1.315,
      obstacle: [0.08, 0.15],
      walkTo: true,
    });

    // Potted palm tucked cleanly beside the near end of the bench as a cohesive mall seating nook
    const [pX, pY] = this.addForegroundProp({
      artKey: 'prop.mall-palm',
      u: 0.88,
      v: 0.85,
      height: 100,
      obstacle: [0.06, 0.06],
      targetKey: 'h:palm',
    });
    // Also allow clicking the left potted palm baked against the left wall!
    this.clickRects.push({ x0: tx(274), y0: ty(332), x1: tx(392), y1: ty(505), targetKey: 'h:palm' });
    this.targets.set('h:palm', {
      key: 'h:palm',
      stand: [0.76, 0.82],
      anchor: new THREE.Vector3(pX, pY - 108, 0),
    });

    // --- Gerald (full-body B3 sleepy basset hound paper standee with boots + flashlight beam!) ---
    // Behind his desk, by the shutters
    const geraldU = 0.43;
    const geraldV = 0.2;
    const geraldTex = this.getArtTexture(characters.gerald.sprite);
    const gerald = this.createSpriteEntity(geraldTex, null, 198, true);
    const [gX, gY] = this.syncEntityTransform(gerald, geraldU, geraldV);
    gerald.group.visible = showGerald;
    this.roomGroup.add(gerald.group);
    this.actors.set('gerald', gerald);

    // The security desk, in front of Gerald: computer, sign-out sheet, a mug.
    const deskU = 0.5;
    const deskV = 0.34;
    const [dX, dY] = this.addForegroundProp({
      artKey: 'prop.security-desk',
      tex: this.artOr('prop.security-desk', makeSecurityDeskTexture),
      u: deskU,
      v: deskV,
      height: DESK.h * DESK.scale,
      obstacle: [0.11, 0.075],
    });
    const scrX = dX + DESK.screen[0] * DESK.scale;
    const scrY = dY + DESK.screen[1] * DESK.scale;
    this.screenGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(190, 150),
      new THREE.MeshBasicMaterial({ map: this.blueGlowTex, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.screenGlow.position.set(scrX, STAGE_H - scrY, dY * 0.05 + 0.5);
    this.roomGroup.add(this.screenGlow);

    this.clickRects.push({ x0: scrX - 32, y0: scrY - 30, x1: scrX + 32, y1: scrY + 26, targetKey: 'h:computer' });
    this.targets.set('h:computer', {
      key: 'h:computer',
      stand: [deskU - 0.14, deskV + 0.16],
      anchor: new THREE.Vector3(scrX, scrY - 28, 0),
    });
    const shX = dX + DESK.sheet[0] * DESK.scale;
    const shY = dY + DESK.sheet[1] * DESK.scale;
    this.clickRects.push({ x0: shX - 30, y0: shY - 18, x1: shX + 32, y1: shY + 18, targetKey: 'h:sign-out' });
    this.targets.set('h:sign-out', {
      key: 'h:sign-out',
      stand: [deskU + 0.06, deskV + 0.15],
      anchor: new THREE.Vector3(shX, shY - 22, 0),
    });

    this.obstacles.push({ u: geraldU - 0.03, v: geraldV - 0.03, ru: 0.05, rv: 0.05 });
    this.clickRects.push({ x0: gX - 58, y0: gY - 196, x1: gX + 64, y1: gY, targetKey: 'c:gerald' });
    this.targets.set('c:gerald', {
      key: 'c:gerald',
      stand: [deskU - 0.02, deskV + 0.19],
      anchor: new THREE.Vector3(gX, gY - 204, 0),
    });

    // --- Background Mall Wall Props ---
    // Corrugated security shutters + STARLIGHT MALL entrance
    this.clickRects.push({ x0: tx(694), y0: ty(210), x1: tx(936), y1: ty(452), targetKey: 'h:shutters' });
    this.targets.set('h:shutters', {
      key: 'h:shutters',
      stand: [0.64, 0.13],
      anchor: new THREE.Vector3(tx(815), ty(250), 0),
    });

    // Security keypad panel
    this.clickRects.push({ x0: tx(938), y0: ty(356), x1: tx(990), y1: ty(432), targetKey: 'h:panel' });
    this.targets.set('h:panel', {
      key: 'h:panel',
      stand: [0.82, 0.15],
      anchor: new THREE.Vector3(tx(962), ty(345), 0),
    });

    // Corner floor lamp obstacle so Tabby walks cleanly around the lamp base
    this.obstacles.push({ u: 0.14, v: 0.31, ru: 0.05, rv: 0.05 });

    // Exit back to La Dolce Notte (recessed blush-pink doorway on left wall)
    this.clickRects.push({ x0: tx(344), y0: ty(222), x1: tx(454), y1: ty(422), exitTo: 'trattoria' });
    this.exits.push({
      to: 'trattoria',
      side: 'left',
      pos: [0.14, 0.56],
      radius: 0.16,
      anchor: new THREE.Vector3(tx(398), ty(212), 0),
    });
  }

  // =========================================================================
  // Contained stores (Dead Cute, the sports store): built in stores3d.ts
  // =========================================================================

  private storeKit(): StoreKit {
    return {
      root: this.roomGroup,
      toStage: uvToStage,
      texture: (key) => this.getArtTexture(key),
      glowTexture: (hex) => {
        const key = `glow:${hex}`;
        const tex = this.textures.get(key) ?? makeLightPoolTexture(hex);
        this.textures.set(key, tex);
        return tex;
      },
      backdrop: (key) => this.addBackdrop(key),
      sprite: (tex, x, y, w, hgt, z) => this.addFlatSprite(tex, x, y, w, hgt, z),
      light: (tex, pts, z, opacity) => this.addLightQuad(tex, pts, z, opacity, []),
      actor: (id, x, y, height, z) => {
        const ent = this.createSpriteEntity(this.getArtTexture(characters[id].sprite), null, height, false);
        ent.group.position.set(x, STAGE_H - y, z);
        this.roomGroup.add(ent.group);
        this.actors.set(id, ent);
        return ent.group;
      },
      obstacle: ({ u, v }) =>
        this.obstacles.push({ u: (u[0] + u[1]) / 2, v: (v[0] + v[1]) / 2, ru: (u[1] - u[0]) / 2, rv: (v[1] - v[0]) / 2 }),
      tap: ([x0, y0, x1, y1], targetKey, walk) => this.clickRects.push({ x0, y0, x1, y1, targetKey, walk }),
      target: (key, stand, [x, y], spark) => this.targets.set(key, { key, stand, spark, anchor: new THREE.Vector3(x, y, 0) }),
    };
  }

  async playStoreEffect(effect: StoreEffect, reducedMotion: boolean): Promise<void> {
    if (effect === 'dance-spin') {
      // She may have been asked from a few steps away, so she walks onto the floor first.
      const [u, v] = this.targets.get('h:dance-floor')?.stand ?? [this.pos.x, this.pos.y];
      if (reducedMotion) this.pos.set(u, v);
      else await new Promise<void>((resolve) => (this.spin = { path: this.findPath(u, v), left: SPIN_SECONDS, resolve }));
      return;
    }
    await this.store?.play(effect, reducedMotion);
  }

  private walkToSpin(dt: number): void {
    const next = this.spin?.path[0];
    if (!this.spin || !next) return;
    const [du, dv] = [next[0] - this.pos.x, next[1] - this.pos.y];
    const dist = Math.hypot(du, dv);
    const step = Math.min(dist, 0.44 * dt);
    if (dist > 0.005) {
      this.faceToward(next[0], next[1]);
      this.pos.set(this.pos.x + (du / dist) * step, this.pos.y + (dv / dist) * step);
      this.moving = true;
    } else {
      this.spin.path.shift();
    }
    if (!this.spin.path.length) void this.store?.play('dance-spin', false);
  }

  /** Tabby's one very serious spin: the paper standee turns right round, twice. */
  private animateSpin(dt: number): void {
    if (!this.spin || this.spin.path.length) return;
    this.spin.left -= dt;
    if (this.spin.left <= 0) {
      this.spin.resolve();
      this.spin = null;
      return;
    }
    const k = 1 - this.spin.left / SPIN_SECONDS;
    const turn = Math.cos(k * k * (3 - 2 * k) * Math.PI * 4);
    this.tabby.mesh.scale.x *= Math.abs(turn) < 0.08 ? 0.08 : turn;
  }
}

/** True if (u, v) lies inside a convex quad given corner by corner. */
function pointInQuad(u: number, v: number, q: [number, number][]): boolean {
  let sign = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    const cross = (bx - ax) * (v - ay) - (by - ay) * (u - ax);
    if (cross !== 0) {
      if (sign && Math.sign(cross) !== sign) return false;
      sign = Math.sign(cross);
    }
  }
  return true;
}

/** Width over height of a texture's picture (an image or a canvas). */
function aspectOf(tex: THREE.Texture): number | undefined {
  const img = tex.image as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number } | undefined;
  const w = img?.naturalWidth || img?.width;
  const h = img?.naturalHeight || img?.height;
  return w && h ? w / h : undefined;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
