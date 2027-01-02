import * as THREE from 'three';
import { characters } from '../content/characters';
import { getCachedImage } from '../engine/preloader';
import type { DinnerTable, Moment, RoomMood, Scene, StoreEffect } from '../engine/types';
import {
  cameraOffset,
  clampToFloor,
  EDGE,
  type FloorPlan,
  HALF_H,
  HALF_W,
  fitsScreen,
  onFloor,
  SCREEN_FLOOR,
  STAGE_H,
  STAGE_W,
  stageToUV,
  uvToStage,
  WALK_SPEED,
  walkStep,
} from './floor';
import { Lighting } from './lighting';
import { view } from './view';
import * as hall from './mall';
import { FOYER_SHIFT, storeFloors } from './store-floors';
import { Cutouts, type RoomLabel } from './cutouts';
import { buildStore, HALLWAY_DOORS, type StoreKit, type StoreRoom } from './stores3d';
import {
  makeLightPoolTexture,
  makeShadowBlobTexture,
  makeSparkleTexture,
  makeWindowLightTexture,
  makeWindowShaftTexture,
} from './textures';
import * as layout from './restaurant';
import { WalkRig } from './walk-rig';

export interface RoomTarget3D {
  key: string;
  /** Where Tabby stands in isometric room (u, v) coordinates [0..1]. */
  stand: [number, number];
  /** Stage-space anchor (x, y) where the floating prompt bubble hovers. */
  anchor: THREE.Vector3;
  /** Where its sparkle sits, in stage px, if not the middle of its tap area. Must be inside the tap area. */
  spark?: [number, number];
  /** Depth of the drawing its sparkle sits on. Left out for things painted into the backdrop. */
  depth?: () => number;
}

export interface RoomExit3D {
  to: string;
  side: 'left' | 'right';
  /** Trigger point in room (u, v) coordinates. */
  pos: [number, number];
  radius: number;
  anchor: THREE.Vector3;
  /** Its label only shows when Tabby is this close, in floor units: a painted sign already names it. */
  labelWithin?: number;
}

interface ObstacleUV {
  /** The thing it belongs to: it's not in the way while that is hidden. */
  key?: string;
  u: number;
  v: number;
  ru: number;
  rv: number;
}

/** A round obstacle: its middle and radius in floor units. */
interface RoundUV {
  key?: string;
  u: number;
  v: number;
  r: number;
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

/** How tall Tabby stands, in stage px. Smaller in the restaurant, to match her seated at dinner. */
const TABBY_H = 170;
const TABBY_IN_RESTAURANT = 136;

/** How far one full stride (a step with each leg) takes Tabby at that height, in stage px. */
const STRIDE = 122;

/** Things below this are hidden by the dialogue card, in stage px. */
const CAPTION_TOP = 470;

/** Height of the dinner pictures: 600 px of table and chairs, and room above for Tabby's ears. */
const DINNER_PX = 624;

/** How close the camera is during dinner. */
const DINNER_ZOOM = 1.9;
/** How long the camera takes to move in on the table or back out. */
const VIEW_SECONDS = 3.2;
/** The quicker move in to the water glass, and back. */
const GLASS_VIEW_SECONDS = 1;
/** The camera's move to somewhere else in the room. */
const LOOK_SECONDS = 1.4;
/** Close enough to see who's talking, with their neighbours still in the picture. */
const SPEAKER_ZOOM = 1.6;
const SPEAKER_SECONDS = 0.8;

const SPIN_SECONDS = 1.3;

/** Sparkle picture size in stage px (the star is 18 of it, the rest is glow), and how far it sits in front of its thing. */
const SPARKLE_SIZE = 58;
const SPARKLE_LIFT = 0.03;
/** How close to a sparkle's middle counts as on it, in stage px on screen. */
const SPARKLE_REACH = 22;

// Mobile-first wider rectangular isometric floor diamond (widened 1.34x horizontally):
//   (u=0, v=0) -> back corner (640, 325)
//   (u=1, v=0) -> right corner (1133, 490)
//   (u=0, v=1) -> left corner (147, 490)
//   (u=1, v=1) -> front-bottom corner (640, 655)

/** Gerald's desk: how tall it is drawn, how much wider than its picture, and the screen's middle from its front foot. */
const DESK = { h: 132, scaleX: 1.107, screen: [-42, -111] };

const PAPER_BG = 0xe6b497; // --paper in theme.css
/** The paper behind a room painting, in stage px: more than any screen shows. */
const PAPER_SIZE = 8000;
const DINNER_BG = 0xe6a370; // the same in the dinner light
const TRATTORIA_DARK_BG = 0x4f5571;

/** Smallest tap area, in stage px (about 9 mm on a phone). */
const MIN_TAP = 64;
const GRID = 0.02;
const NORMAL_TINT = new THREE.Color(0xffffff);
const DINNER_TINT = new THREE.Color(0xffe7be);
const TRATTORIA_DARK_TINT = new THREE.Color(0x525b84);
const DARK_TINT = new THREE.Color(0x3a4269);

// Night light through the trattoria windows: the mall's own after-hours lights,
// a cool pale silver-blue. Characters standing in it are lit to LIT_TINT.
const WINDOW_LIGHT = '#cfdcff';
const DINNER_LIGHT = '#ffd685';
const LIT_TINT = new THREE.Color(0xb4bfe6);

/**
 * 2.5D Illustrated Three.js Diorama Renderer.
 * Displays the genuine high-resolution B3 crayon & coloured-pencil cutaway rooms
 * with depth-sorted cutout furniture & paper-cutout character standees, isometric
 * floor collision, cardstock turning, and window & dinner light layers.
 * Every room's own lights are in lighting.ts and room-lights.ts.
 */
export class Room3D {
  readonly domElement: HTMLCanvasElement;
  /** The characters again, to lie over the labels. */
  readonly cutouts = new Cutouts();
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private lighting: Lighting;
  /** If the room was lit when its colours were last set. */
  private wasLit = false;
  private roomGroup = new THREE.Group();
  /** Little glints on the things Tabby can look at, sorted by depth so characters walk in front of them. */
  private sparkleGroup = new THREE.Group();
  private sparkles = new Map<string, THREE.Mesh>();
  private sparkleGeom = new THREE.PlaneGeometry(SPARKLE_SIZE, SPARKLE_SIZE);
  private sparkleMat = new THREE.MeshBasicMaterial({ map: makeSparkleTexture(), transparent: true, depthWrite: false });
  private sparkleSeenMat = new THREE.MeshBasicMaterial({ map: this.sparkleMat.map, transparent: true, depthWrite: false, opacity: 0.45 });

  private textures = new Map<string, THREE.Texture>();
  private shadowTex = makeShadowBlobTexture();
  private embers: THREE.Mesh | null = null;
  private amberGlowTex = makeLightPoolTexture(DINNER_LIGHT, false);
  private coolPoolTex = makeLightPoolTexture(WINDOW_LIGHT, false);
  private windowLightTex = makeWindowLightTexture(WINDOW_LIGHT);
  private windowShaftTex = makeWindowShaftTexture(WINDOW_LIGHT);

  private tintableMats: THREE.MeshBasicMaterial[] = [];
  private boilObjects: { obj: THREE.Object3D; baseX: number; baseY: number }[] = [];
  private clickRects: ClickRect[] = [];
  private obstacles: ObstacleUV[] = [];
  private rounds: RoundUV[] = [];
  /** Where a floor has raised parts, how high it is there in stage px, and where Tabby can't stand on or beside them. */
  private heightAt: ((u: number, v: number) => number) | null = null;
  private blocked: ((u: number, v: number, r: number) => boolean) | null = null;
  /** How high Tabby is now: she takes a moment to climb a step. */
  private climb: number | null = null;
  /** Big things that turn see-through while Tabby is behind them, with the stage box that hides her. */
  private screens: { mesh: THREE.Mesh; y: number; box: [number, number, number, number] }[] = [];
  private targets = new Map<string, RoomTarget3D>();
  private exits: RoomExit3D[] = [];

  private tabby!: SpriteEntity;
  private actors = new Map<string, SpriteEntity>();
  private dinnerActors: SpriteEntity[] = [];
  private dinnerOnlyObjs: THREE.Object3D[] = [];
  /** The dinner table, whose picture is swapped by setDinnerTable, and the table left there after closing. */
  private dinner: SpriteEntity | null = null;
  private emptyTableObj: THREE.Object3D | null = null;
  /** Running animations (see tween) and what they do to Tabby on top of her own. */
  private tweens: { t: number; seconds: number; step: (k: number) => void; done: () => void }[] = [];
  /** Tabby in one drawn pose instead of standing or walking; `squash` softens the change to it. */
  private pose: { art: string | null; squash: number; lean: number; behind: boolean } = { art: null, squash: 1, lean: 0, behind: false };
  /** The dialogue card is up, covering the bottom of the screen. */
  captioned = false;
  /** Where the camera looks instead of following Tabby, in stage px. */
  private focus: [number, number] | null = null;
  /** That spot is the middle of the screen exactly, even if it shows some of what's past the painting. */
  private framed = false;
  private lookingAtGlass = false;
  /** The water glass while it falls. */
  private glass: { mesh: THREE.Mesh; lands: layout.Pt; puddle: THREE.Mesh } | null = null;
  private dinnerGlows: { mesh: THREE.Mesh; baseOpacity: number }[] = [];
  /** Window light shown only when the room is dark: the glass, and a soft pool on the floor below. */
  private nightLight: { objs: THREE.Mesh[]; pools: [number, number][][] } = { objs: [], pools: [] };
  private tabbyLit = 0;
  /** Drawings that belong to a hotspot and hide with it (the water glass once it's pushed). */
  private targetObjs = new Map<string, THREE.Object3D[]>();
  private hiddenTargets = new Set<string>();
  /** Things on the empty table that aren't there during the dinner cold open. */
  private tableDressing: THREE.Object3D[] = [];
  private mood: RoomMood = 'normal';
  /** This room's painting, in one or more parts: its picture and the stage x it covers. */
  /** The restaurant's painting: at dinner it is on the daytime paper, and by night on the plain one, which the lights darken. */
  private dinnerBackdrop: THREE.MeshBasicMaterial | null = null;
  private paintings: { image: CanvasImageSource; x0: number; x1: number }[] = [];
  private lightsOut = false;
  private neonActive = false;

  /** This room's floor shape and size (src/ui/floor.ts). */
  private floor: FloorPlan = SCREEN_FLOOR;

  // Camera zoom & pan. It follows Tabby in rooms bigger than the screen.
  private camSnap = true;
  private camZoom = 1.0;
  private targetZoom = 1.0;
  /** Little animations that run every frame while the room is up. */
  private movers: ((dt: number, reducedMotion: boolean) => void)[] = [];
  /** The robo vacuum in the main hall, on its way out. */
  private zoomAway: (() => Promise<void>) | null = null;
  /** How far the story has got: 0 before the theft, 1 the investigation, 2 the night. */
  private phase = 0;
  /** A slow move under way: where it began, and how far along it is (0 to 1). */
  private camMove: { zoom: number; x: number; y: number; k: number } | null = null;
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
  private walkRig!: WalkRig;
  private prevStagePos: [number, number] | null = null;
  private blinkTimer = 2.6;
  private blinkRemaining = 0;
  private pendingDoubleBlink = false;
  private tailTimer = 2.6;
  private tailRemaining = 0;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setSize(STAGE_W, STAGE_H, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(PAPER_BG, 1);
    this.renderer.localClippingEnabled = true; // Tabby slides down behind the table's edge
    this.domElement = this.renderer.domElement;
    this.domElement.className = 'room-canvas';

    // Orthographic camera on the 1280x720 stage (x: 0..1280, y: 0..720 where y=720 is top!).
    // fitToScreen widens it to what the screen shows.
    this.camera = new THREE.OrthographicCamera(0, STAGE_W, STAGE_H, 0, -200, 200);
    this.camera.position.set(0, 0, 100);
    this.scene.add(this.roomGroup, this.sparkleGroup);
    this.lighting = new Lighting(this.renderer, this.shadowTex, matchMedia('(pointer: coarse)').matches);
  }

  /** Draws as much of the room as the screen shows. */
  private fitToScreen(): void {
    const { w, h, bleedX, bleedY, scale } = view;
    // As sharp as the screen, but never more than two pixels for each stage px.
    const sharpness = Math.min(2, Math.max(1, (window.devicePixelRatio || 1) * scale));
    if (this.renderer.getPixelRatio() !== sharpness) this.renderer.setPixelRatio(sharpness);
    if (this.camera.right - this.camera.left === w && this.camera.top - this.camera.bottom === h) return;
    this.renderer.setSize(w, h, false);
    this.camera.left = -bleedX;
    this.camera.right = STAGE_W + bleedX;
    this.camera.top = STAGE_H + bleedY;
    this.camera.bottom = -bleedY;
  }

  /** The floor of a scene's room. */
  static floorFor(sceneId: string): FloorPlan {
    if (sceneId === 'trattoria') return layout.RESTAURANT_FLOOR;
    if (sceneId === 'mall') return hall.MALL_FLOOR;
    return storeFloors[sceneId] ?? SCREEN_FLOOR;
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
  loadScene(sc: Scene, opts: { spawn?: [number, number]; mood?: RoomMood; phase?: number } = {}): void {
    this.clearRoom();
    this.floor = Room3D.floorFor(sc.id);
    this.camSnap = true;
    this.lightsOut = false;
    this.phase = opts.phase ?? 0;
    this.neonActive = false;
    this.mood = opts.mood ?? (sc.id === 'trattoria' ? 'dark' : 'normal');

    this.store = buildStore(sc.id, this.storeKit());
    if (this.store) {
      const { doorSide, door } = this.store;
      if (sc.id === 'luxe-hallway') for (const [to, d] of Object.entries(HALLWAY_DOORS)) this.addStoreDoor(to, d.side, d.at, d.x);
      else if (doorSide && door) this.addStoreDoor(sc.exits[0]?.to ?? 'mall', doorSide, door, this.store.doorX, 60);
      this.pos.set(...(opts.spawn ?? this.store.spawn));
    } else if (sc.id === 'mall') {
      this.buildMall();
      // She first comes in from the restaurant, and after that from the main entrance.
      this.pos.set(...(opts.spawn ?? hall.MALL_DOORS.at(this.phase ? -1 : 0)!.spawn));
    } else if (sc.id === 'trattoria') {
      this.buildTrattoria();
      this.pos.set(...(opts.spawn ?? layout.STAND.wake));
    } else {
      this.buildMallEntrance();
      this.pos.set(opts.spawn ? opts.spawn[0] : 0.36, opts.spawn ? opts.spawn[1] : 0.60);
    }

    // A stand point inside furniture can never be reached: move it to the nearest free spot.
    for (const t of this.targets.values()) t.stand = this.nearestFree(t.stand[0], t.stand[1]);
    for (const e of this.exits) e.pos = this.nearestFree(e.pos[0], e.pos[1]);
    if (!this.isFree(this.pos.x, this.pos.y)) this.pos.set(...this.nearestFree(this.pos.x, this.pos.y));

    // Genuine B3 Tabby paper-cutout standee (full-body with boots, smooth walk cycle + calm grounded idle)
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

    const size = (sc.id === 'trattoria' ? TABBY_IN_RESTAURANT : TABBY_H) / TABBY_H;
    this.tabby = this.createSpriteEntity(idleTex, walkTex, sc.id === 'trattoria' ? TABBY_IN_RESTAURANT : TABBY_H, true, {
      footPivot: true,
      shadowWidth: 86 * size,
      shadowHeight: 27 * size,
      walkFrames,
      walkBlinkFrames,
      idleBlinkTex,
      idleTailTex,
    });
    const { width, height } = (this.tabby.mesh.geometry as THREE.PlaneGeometry).parameters;
    this.tabby.mesh.geometry.dispose();
    this.walkRig = new WalkRig(width, height);
    this.tabby.mesh.geometry = this.walkRig.geometry;
    // On the graphics card before she sets off, so that her first steps don't stutter.
    for (const tex of [...walkFrames, ...walkBlinkFrames.values()]) this.renderer.initTexture(tex);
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
    this.tabby.mesh.userData.isTabby = true;
    this.roomGroup.add(this.tabby.group);

    this.lighting.setRoom(sc.id, this.floor, this.paintings);
    this.applyLightingState();
  }

  /** True while the room is lit for the night: the labels turn dark to match. */
  get dark(): boolean {
    return this.lit && !this.lighting.day;
  }

  /** True while the room's own lights are on (room-lights.ts). At dinner it is lit by its warm glow alone. */
  get lit(): boolean {
    return this.lighting.ready && this.mood !== 'dinner' && this.mood !== 'morning' && !this.lightsOut;
  }

  setRoomMood(mood: RoomMood): void {
    const wasDinner = this.mood === 'dinner';
    this.mood = mood;
    const isDinner = mood === 'dinner';
    for (const obj of this.dinnerOnlyObjs) obj.visible = isDinner;
    if (this.emptyTableObj) this.emptyTableObj.visible = !isDinner;
    this.refreshPropVisibility();
    if (this.tabby) {
      this.tabby.group.visible = !isDinner && !wasDinner; // after dinner she is still under the table: see crawlOut
      if (mood === 'dark') {
        this.pos.set(...layout.STAND.wake);
        this.camSnap = true;
        this.tabby.facing = -1;
        this.tabby.flipScale = -1;
        this.prevStagePos = null;
      }
      this.syncEntityTransform(this.tabby, this.pos.x, this.pos.y);
    }
    this.applyLightingState();
  }

  /** Changes who is at the table during the cold open, with a quick fade between the pictures. */
  setDinnerTable(who: DinnerTable): void {
    if (!this.dinner) return;
    const { group, mesh, mat } = this.dinner;
    const next = this.dinnerTexture(who);
    if (mat.map === next) return;
    const old = new THREE.Mesh(mesh.geometry, mat.clone());
    old.position.set(mesh.position.x, mesh.position.y, 0.01);
    mat.map = next;
    mat.needsUpdate = true;
    if (!group.visible) return;
    group.add(old);
    void this.tween(0.3, (k) => (old.material.opacity = 1 - k)).then(() => group.remove(old));
  }

  private dinnerTexture(who: DinnerTable): THREE.Texture {
    return this.getArtTexture(`prop.dinner-${who}`);
  }

  // ------------------------------------------------------------------ moments
  // Small animations that show what happens, so no caption has to say it.

  /** Calls step with 0..1 over some seconds. With reduced motion it goes straight to the end. */
  private tween(seconds: number, step: (k: number) => void): Promise<void> {
    step(0);
    return new Promise((done) => this.tweens.push({ t: 0, seconds, step, done }));
  }

  private runTweens(dt: number, reducedMotion: boolean): void {
    for (const t of [...this.tweens]) {
      t.t += dt;
      const k = reducedMotion ? 1 : Math.min(1, t.t / t.seconds);
      t.step(k);
      if (k < 1) continue;
      this.tweens.splice(this.tweens.indexOf(t), 1);
      t.done();
    }
  }

  /** Close on the dinner table or its water glass, or back out to the room (following Tabby), in one slow camera move. */
  setView(view: 'table' | 'glass' | 'room'): void {
    const [x, y] = layout.CLUE_TABLE;
    // The camera looks 160 above this: at the faces, or from the glass down to the floor, with the caption below.
    const seconds = view === 'glass' || this.lookingAtGlass ? GLASS_VIEW_SECONDS : VIEW_SECONDS;
    this.lookingAtGlass = view === 'glass';
    const at: [number, number] | null = view === 'room' ? null : view === 'table' ? [x, y + 110] : [x - 70, y + 140];
    this.moveCamera(at, view === 'room' ? 1 : DINNER_ZOOM, seconds);
  }

  /** Looks at a spot in the room, given in stage px, or goes back to following Tabby. */
  lookAt(at: [number, number] | null, zoom = 1): void {
    this.moveCamera(at, at ? zoom : 1, LOOK_SECONDS);
    this.framed = !!at;
  }

  /** Somebody who's in the room now, whichever of their places they're standing in. */
  private person(who: string): { key: string; at: [number, number]; height: number } | null {
    if (who === 'tabby') return { key: 'tabby', at: uvToStage(this.pos.x, this.pos.y), height: TABBY_H };
    for (const [key, { group, height }] of this.actors) {
      if (group.visible && key.replace(/^c:/, '').split('@')[0] === who) return { key, at: [group.position.x, STAGE_H - group.position.y], height };
    }
    return null;
  }

  /** Moves in on somebody, high enough to clear the dialogue card. The narrator, or anyone who isn't here, leaves the camera where it is. */
  lookAtPerson(who: string, zoom = SPEAKER_ZOOM): void {
    const p = this.person(who);
    if (!p) return;
    this.moveCamera([p.at[0], p.at[1] - p.height / 2 + 100 / zoom], zoom, SPEAKER_SECONDS);
    this.framed = true;
  }

  /** People walk across the room, with their shadows. */
  async walkPeople(walks: { who: string; to: [number, number]; leaves?: boolean }[]): Promise<void> {
    await Promise.all(walks.map(async ({ who, to, leaves }) => {
      const p = this.person(who);
      if (!p) return;
      const objs = (this.targetObjs.get(p.key) ?? []).map((o) => ({ o, x: o.position.x, y: o.position.y, z: o.position.z }));
      const body = this.actors.get(p.key)!.group;
      const mats = objs.flatMap(({ o }) => {
        const found: { m: THREE.Material; opacity: number }[] = [];
        o.traverse((c) => { if (c instanceof THREE.Mesh) found.push({ m: c.material, opacity: c.material.opacity }); });
        return found;
      });
      const [dx, dy] = [to[0] - p.at[0], to[1] - p.at[1]];
      const seconds = Math.max(0.6, Math.hypot(dx, dy) / 190);
      const steps = Math.round(seconds * 2.6);
      await this.tween(seconds, (k) => {
        for (const { o, x, y, z } of objs) {
          const hop = o === body ? Math.abs(Math.sin(k * Math.PI * steps)) * 7 : 0;
          o.position.set(x + dx * k, y - dy * k + hop, z + dy * k * 0.05);
        }
        body.traverse((o) => (o.userData.foot = p.at[1] + dy * k));
        if (leaves) for (const { m, opacity } of mats) {
          m.transparent = true;
          m.opacity = opacity * Math.min(1, (1 - k) * 4);
        }
      });
    }));
  }

  private moveCamera(at: [number, number] | null, zoom: number, seconds: number): void {
    const same = String(at) === String(this.focus);
    this.focus = at;
    this.framed = false;
    this.targetZoom = zoom;
    if (same) return;
    const move = { zoom: this.camZoom, x: this.camOffsetX, y: this.camOffsetY, k: 0 };
    this.camMove = move;
    void this.tween(seconds, (k) => (move.k = k * k * (3 - 2 * k))).then(() => {
      if (this.camMove === move) this.camMove = null;
    });
  }

  async play(moment: Moment): Promise<void> {
    if (moment === 'earring-drop') await this.dropEarring();
    else if (moment === 'duck') await this.duckUnder();
    else if (moment === 'cloth-twitch') await this.stir();
    else if (moment === 'crawl-out') await this.crawlOut();
    else if (moment === 'stretch') await this.stretch();
    else if (moment === 'glass-tip') await this.tipGlass();
    else if (moment === 'glass-smash') await this.smashGlass();
    else if (moment === 'vacuum-zoom') await this.zoomAway?.();
    else if (moment === 'neon-buzz') {
      this.setNeonFlicker(true);
      await this.tween(2, () => {});
      this.setNeonFlicker(false);
    }
  }

  /** The thing Tabby is looking at gives a little shake; the oven's embers flare. */
  nudge(key: string): void {
    if (key === 'h:oven' && this.embers) {
      const mat = this.embers.material as THREE.MeshBasicMaterial;
      void this.tween(2.4, (k) => (mat.opacity = Math.sin(Math.PI * Math.sqrt(k)) * (0.75 + 0.15 * Math.sin(k * 40))));
    }
    for (const o of this.targetObjs.get(key) ?? []) {
      const wide = ((o as THREE.Mesh).geometry as THREE.PlaneGeometry)?.parameters?.width ?? 100;
      const far = Math.min(0.05, 12 / wide); // a long string of flags only sways
      void this.tween(1.1, (k) => (o.rotation.z = Math.sin(k * Math.PI * 6) * far * (1 - k)));
    }
  }

  private tableMesh(): THREE.Mesh {
    return this.emptyTableObj!.children[this.emptyTableObj!.children.length - 1] as THREE.Mesh;
  }

  /** Plays drawn pictures of a table one after another, like a flip book: [picture, seconds it stays up]. */
  private async flip(mesh: THREE.Mesh, pictures: [art: string, seconds: number][]): Promise<void> {
    const mat = mesh.material as THREE.MeshBasicMaterial;
    for (const [art, seconds] of pictures) {
      mat.map = this.getArtTexture(art);
      await this.tween(seconds, () => {});
    }
  }

  /** It slips off her ear, bounces on the table, drops to the floor and rolls under the cloth. */
  private async dropEarring(): Promise<void> {
    if (!this.dinner) return;
    const { group, height } = this.dinner;
    // Points in px of the dinner picture, whose floor is its bottom edge.
    const k = height / DINNER_PX;
    const earring = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 6),
      new THREE.MeshBasicMaterial({ map: this.getArtTexture('prop.earring'), transparent: true, depthWrite: false }),
    );
    group.add(earring);
    const hop = (seconds: number, [x0, y0]: layout.Pt, [x1, y1]: layout.Pt, up: number) =>
      this.tween(seconds, (t) => {
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t * t - up * 4 * t * (1 - t);
        earring.position.set((x - 320) * k, (DINNER_PX - y) * k, 0.03);
        earring.rotation.z -= 0.12;
      });
    await hop(0.4, [232, 104], [178, 246], 0);
    await hop(0.55, [178, 246], [66, 544], 70);
    await hop(0.25, [66, 544], [84, 550], 26);
    await this.tween(0.7, (t) => {
      earring.position.set((84 + 150 * t - 320) * k, (DINNER_PX - 550 + 6 * t) * k, t < 0.25 ? 0.03 : -0.01); // behind the cloth
      earring.rotation.z = -t * 12;
    });
    group.remove(earring);
  }

  /** Tabby slides down off her chair, behind the edge of the table, and the cloth sways. */
  private async duckUnder(): Promise<void> {
    if (!this.dinner) return;
    const { group, mesh, mat, height } = this.dinner;
    const k = height / DINNER_PX;
    const world = (x: number, y: number): layout.Pt => [group.position.x + (x - 320) * k, group.position.y + (DINNER_PX - y) * k];
    // Only what's above the table's back left edge shows.
    const [ax, ay] = world(85, 239);
    const [bx, by] = world(320, 154);
    const up = new THREE.Vector3(ay - by, bx - ax, 0).normalize();
    const edge = new THREE.Plane(up, -(up.x * ax + up.y * ay));
    const seat = new THREE.Mesh(
      mesh.geometry.clone(),
      new THREE.MeshBasicMaterial({ map: this.getArtTexture('prop.dinner-seat'), color: mat.color, transparent: true, clippingPlanes: [edge] }),
    );
    group.add(seat);
    mat.map = this.getArtTexture('prop.dinner-table');
    await this.tween(0.75, (t) => seat.position.set(mesh.position.x, mesh.position.y - 190 * k * t * t, 0.02));
    group.remove(seat);
    // Across under the cloth after the earring.
    await this.flip(mesh, [['prop.dinner-under-1', 0.55], ['prop.dinner-under-2', 0.4], ['prop.dinner-under-3', 0.7]]);
  }

  /** Rocks on the edge of the table, goes over and falls, spilling as it goes. Ends as it hits the floor. */
  private async tipGlass(): Promise<void> {
    if (!this.glass) return;
    const { mesh, lands } = this.glass;
    const { width: w, height: h } = (mesh.geometry as THREE.PlaneGeometry).parameters;
    // Turning about its bottom left corner, which is on the edge.
    const [px, py] = [mesh.position.x - w * 0.36, mesh.position.y - h / 2];
    const turnTo = (angle: number, dx = 0, dy = 0) => {
      const [ox, oy] = [w * 0.36, h / 2];
      mesh.rotation.z = angle;
      mesh.position.x = px + dx + ox * Math.cos(angle) - oy * Math.sin(angle);
      mesh.position.y = py + dy + ox * Math.sin(angle) + oy * Math.cos(angle);
    };
    void this.leanIn();
    await this.tween(0.16, () => {});
    // Two rocks, each further out, with a breath at the end where it could still go either way.
    await this.tween(1.05, (k) => turnTo(0.42 * k * Math.abs(Math.sin(k * Math.PI * 2.5))));
    await this.tween(0.32, (k) => turnTo(0.42 + 0.95 * k * k));
    const mat = mesh.material as THREE.MeshBasicMaterial;
    mat.map = this.getArtTexture('prop.glass-empty');
    const floor = STAGE_H - lands[1];
    const [mx, my] = [mesh.position.x - h * 0.4, mesh.position.y];
    this.spray(
      Array.from({ length: 30 }, (_, i) => ({ x: mx, y: my, vx: -34 + 40 * Math.random(), vy: 26 - 46 * Math.random(), wait: (i / 30) * 0.16, size: 1.5 + Math.random() * 2.4 })),
      floor,
    );
    const drop = py - floor;
    await this.tween(0.46, (k) => turnTo(1.37 + 1.5 * k, (lands[0] - px + w * 0.2) * k, -(drop - w * 0.5) * k * k));
    mesh.visible = false;
  }

  /** The splash and flying bits, then a puddle that spreads and stays. */
  private async smashGlass(): Promise<void> {
    if (!this.glass) return;
    const { mesh, lands: [x, y], puddle } = this.glass;
    mesh.visible = false;
    const splash = this.addFlatSprite(this.getArtTexture('prop.glass-splash'), x, y + 2, 44, 30, mesh.position.z + 0.6);
    splash.userData.selfLit = true;
    const mat = splash.material as THREE.MeshBasicMaterial;
    mat.color.copy(this.baseTint()).lerp(LIT_TINT, 0.7);
    this.spray(
      Array.from({ length: 22 }, () => {
        const a = Math.PI * (0.12 + 0.76 * Math.random());
        const v = 45 + 65 * Math.random();
        return { x, y: STAGE_H - y + 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, wait: 0, size: 1.2 + Math.random() * 1.8 };
      }),
      STAGE_H - y - 4,
    );
    puddle.visible = true;
    const settle = this.tween(0.9, (k) => {
      const e = 1 - Math.pow(1 - k, 3);
      puddle.scale.set(0.25 + 0.75 * e, 0.25 + 0.75 * e, 1);
      (puddle.material as THREE.MeshBasicMaterial).opacity = Math.min(1, k * 5);
    });
    await this.tween(0.42, (k) => {
      const grow = 0.35 + 0.75 * Math.sin((Math.min(1, k * 1.5) * Math.PI) / 2);
      splash.scale.set(grow, grow, 1);
      splash.position.y = STAGE_H - y - 2 + 15 * grow;
      mat.opacity = k < 0.5 ? 1 : 2 - 2 * k;
    });
    this.roomGroup.remove(splash);
    await settle;
    await this.tween(0.35, () => {});
  }

  /** Droplets thrown up and pulled down to the floor (stage px, y up). */
  private spray(drops: { x: number; y: number; vx: number; vy: number; wait: number; size: number }[], floor: number): void {
    const GRAVITY = 780;
    const mat = new THREE.MeshBasicMaterial({ color: this.baseTint().clone().lerp(LIT_TINT, 0.7).multiply(new THREE.Color(0xd3e6ea)), transparent: true, opacity: 0.9, depthWrite: false });
    const geom = new THREE.CircleGeometry(0.5, 10);
    const meshes = drops.map((d) => {
      const m = new THREE.Mesh(geom, mat);
      m.userData.selfLit = true;
      m.position.set(d.x, d.y, layout.CLUE_TABLE[1] * 0.05 + 0.7);
      m.visible = false;
      this.roomGroup.add(m);
      return m;
    });
    const seconds = 0.95;
    void this.tween(seconds, (k) => {
      drops.forEach((d, i) => {
        const t = k * seconds - d.wait;
        const m = meshes[i];
        const vy = d.vy - GRAVITY * t;
        m.position.x = d.x + d.vx * t;
        m.position.y = d.y + d.vy * t - (GRAVITY * t * t) / 2;
        m.visible = t > 0 && m.position.y > floor;
        // Long and thin along the way it's going.
        const stretch = 1 + Math.min(1.4, Math.hypot(d.vx, vy) / 220);
        m.scale.set(d.size / Math.sqrt(stretch), d.size * stretch, 1);
        m.rotation.z = Math.atan2(vy, d.vx) - Math.PI / 2;
      });
    }).then(() => {
      this.roomGroup.remove(...meshes);
      geom.dispose();
      mat.dispose();
    });
  }

  /** Tabby leans over for a quick bat at something. */
  private leanIn(): Promise<void> {
    return this.tween(0.5, (k) => (this.pose.lean = 0.2 * Math.sin(Math.PI * Math.sqrt(k))));
  }

  /** Tabby comes to under the table: two small stirs, and the cloth hangs still again. */
  private stir(): Promise<void> {
    return this.flip(this.tableMesh(), [['prop.table-stir-1', 0.45], ['prop.table-clues', 0.5], ['prop.table-stir-1', 0.4], ['prop.table-clues', 0]]);
  }

  /** Changes Tabby's drawn pose (null: back on her feet) with a small settle. */
  private strike(art: string | null, seconds = 0.2): Promise<void> {
    this.pose.art = art;
    return this.tween(seconds, (k) => (this.pose.squash = 1 - 0.07 * (1 - k) * (1 - k)));
  }

  /** Out through the lifted cloth on hands and knees, one pull at a time, then sits down with a sore head. */
  private async crawlOut(): Promise<void> {
    const table = this.tableMesh();
    const { group, mat } = this.tabby;
    const [tx, ty] = layout.CLUE_TABLE;
    const path = [[28, -4], [4, 7], [-15, 14], [-39, 24], [-82, 36]].map(([dx, dy]): layout.Pt => [tx + dx, ty + dy]);
    path.push(uvToStage(...layout.STAND.wake));

    await this.flip(table, [['prop.table-clues', 0.6], ['prop.table-stir-3', 0]]);
    // While she's in the gap, the cloth hangs in front of her and she's cut off along its right edge.
    const cloth = new THREE.Mesh(table.geometry, (table.material as THREE.MeshBasicMaterial).clone());
    cloth.material.map = this.getArtTexture('prop.table-stir-3-front');
    cloth.position.set(table.position.x, table.position.y, 0.03);
    table.parent!.add(cloth);
    const edge = new THREE.Vector3(-41, -16.4, 0).normalize(); // points out of the cloth, to the left
    mat.clippingPlanes = [new THREE.Plane(edge, -edge.dot(new THREE.Vector3(tx - 28.7, STAGE_H - ty + 49.6, 0)))];
    mat.needsUpdate = true;
    this.tabby.facing = -1;
    this.tabby.flipScale = -1;
    this.pose.behind = true;
    this.pos.set(...stageToUV(...path[0]));
    group.visible = true;

    for (let i = 0; i + 1 < path.length; i++) {
      if (i === 2) {
        // Her shoulders are through: the cloth drops shut behind her.
        this.pose.behind = false;
        mat.clippingPlanes = null;
        mat.needsUpdate = true;
        cloth.removeFromParent();
        cloth.material.dispose();
        void this.flip(table, [['prop.table-clues', 0]]);
      }
      const [[x0, y0], [x1, y1]] = [path[i], path[i + 1]];
      const at = (k: number) => this.pos.set(...stageToUV(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k));
      // She reaches, then gathers her legs up under her: nearly all the ground is covered in the gather.
      this.pose.art = 'sprite.tabby.crawl-1';
      await this.tween(0.34, (k) => at(0.15 * k));
      this.pose.art = 'sprite.tabby.crawl-2';
      await this.tween(0.42, (k) => at(0.15 + 0.85 * k * (2 - k)));
    }
    await this.tween(0.25, () => {});
    await this.strike('sprite.tabby.sit-dazed', 0.3);
  }

  /** A long cat stretch along the floor, then up on her toes with a yawn. */
  private async stretch(): Promise<void> {
    await this.strike('sprite.tabby.stretch-down', 0.3);
    await this.tween(1.1, (k) => (this.pose.squash = 1 - 0.05 * Math.sin(k * Math.PI)));
    await this.strike('sprite.tabby.stretch-up', 0.3);
    await this.tween(1.1, (k) => (this.pose.squash = 1 + 0.035 * Math.sin(k * Math.PI)));
    await this.strike(null, 0.25);
  }

  /** Shows the drawn pose at the same scale as standing Tabby, feet on the same spot. */
  private applyPose(): void {
    const { art, squash, lean, behind } = this.pose;
    const { mesh, mat, idleTex, flipScale, group, shadow } = this.tabby;
    mesh.position.x = lean * 60 * Math.sign(flipScale);
    if (behind) group.position.z = layout.CLUE_TABLE[1] * 0.05 + 0.015;
    if (!art) {
      mesh.scale.y *= squash;
      mesh.rotation.z -= lean * Math.sign(flipScale);
      return;
    }
    const tex = this.getArtTexture(art);
    const [drawn, standing] = [tex.image, idleTex.image] as HTMLImageElement[];
    const [w, h] = [drawn.width / standing.width, drawn.height / standing.height];
    mat.map = tex;
    mesh.position.y = 0;
    mesh.rotation.z = 0;
    mesh.scale.set(Math.sign(flipScale) * w, h * squash, 1);
    shadow?.scale.set(Math.max(1, w * 1.1), 1, 1);
  }

  /** Where Tabby appears in a scene, by the door she came through. Undefined leaves it to the room itself. */
  spawnForScene(sceneId: string, from?: string, late = false): [number, number] | undefined {
    if (sceneId === 'trattoria') return from ? layout.STAND.fromMall : layout.STAND.wake;
    if (sceneId === 'mall') return late ? hall.MALL_DOORS.at(-1)!.spawn : hall.MALL_DOORS.find((d) => d.to === from)?.spawn; // in the morning everyone is by the fountain
    if (sceneId === 'luxe-hallway') return HALLWAY_DOORS[from ?? 'mall']?.spawn;
    if (sceneId === 'mall-entrance') return from === 'mall' ? [0.34, 0.6] : [0.36, 0.6];
    return undefined;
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

  /** Puts a sparkle on each of these things; the ones already looked at are smaller and fainter. */
  setSparkles(list: { key: string; seen: boolean }[]): void {
    this.sparkleGroup.clear();
    this.sparkles.clear();
    for (const { key, seen } of list) {
      const mesh = new THREE.Mesh(this.sparkleGeom, seen ? this.sparkleSeenMat : this.sparkleMat);
      mesh.userData.size = seen ? 2 / 3 : 1;
      mesh.userData.overlay = true;
      this.sparkles.set(key, mesh);
      this.sparkleGroup.add(mesh);
    }
  }

  showSparkles(visible: boolean): void {
    this.sparkleGroup.visible = visible;
  }

  private placeSparkles(): void {
    for (const [key, mesh] of this.sparkles) {
      // On the middle of its tap area, so tapping the sparkle always uses the thing.
      const p = this.tapPoint(key);
      mesh.visible = !!p;
      if (!p) continue;
      mesh.position.set(p[0], STAGE_H - p[1], (this.targets.get(key)?.depth?.() ?? 0) + SPARKLE_LIFT);
      mesh.scale.setScalar(mesh.userData.size / this.camZoom); // the same size on screen at any zoom
    }
  }

  /** The thing whose sparkle is at a point on the stage, if any. Where two are close together, the nearer one. */
  sparkleAt(stageX: number, stageY: number): string | undefined {
    if (!this.sparkleGroup.visible) return undefined;
    let best: string | undefined;
    let bestD = SPARKLE_REACH;
    for (const key of this.sparkles.keys()) {
      const p = this.tapPoint(key);
      if (!p) continue;
      const [x, y] = this.projectToStage(new THREE.Vector3(p[0], p[1], 0));
      const d = Math.hypot(x - stageX, y - stageY);
      if (d <= bestD) {
        bestD = d;
        best = key;
      }
    }
    return best;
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
  }

  /** Moves Tabby by a screen-space direction vector (dx right, dy down) with isometric collision sliding. */
  moveByScreenDir(screenDx: number, screenDy: number, dt: number): void {
    const len = Math.hypot(screenDx, screenDy) || 1;
    const vx = (screenDx / len) * WALK_SPEED * dt;
    const vy = (screenDy / len) * WALK_SPEED * dt;
    const du = (vx / HALF_W + vy / HALF_H) / 2;
    const dv = (vy / HALF_H - vx / HALF_W) / 2;
    this.moveByWorldDelta(du, dv);
    if (Math.abs(screenDx) > 0.08) this.tabby.facing = screenDx < 0 ? -1 : 1;
  }

  moveByWorldDelta(du: number, dv: number): void {
    const to = clampToFloor(this.floor, this.pos.x + du, this.pos.y + dv);
    if (!this.collides(...to)) {
      this.pos.set(...to);
      return;
    }
    // Something is in the way: one axis at a time, so she slides along walls and furniture.
    const [u, u2] = clampToFloor(this.floor, this.pos.x + du, this.pos.y);
    if (!this.collides(u, u2)) this.pos.set(u, u2);
    const [v2, v] = clampToFloor(this.floor, this.pos.x, this.pos.y + dv);
    if (!this.collides(v2, v)) this.pos.set(v2, v);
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
    // A sparkle always uses its own thing, even where another tap area lies over it.
    const sparkle = this.sparkleAt(stageX, stageY);
    if (sparkle) return { targetKey: sparkle };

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

    const [u, v] = this.floorUnder(wx, wy);
    const floor = clampToFloor(this.floor, u, v);
    // A tap just past the edge still counts as the floor.
    if (Math.max(Math.abs(u - floor[0]), Math.abs(v - floor[1])) <= 0.16) return { floor };
    return {};
  }

  /** The floor spot drawn at a stage point. A raised part is drawn above where it stands, and hides the floor behind it. */
  private floorUnder(x: number, y: number): [number, number] {
    const flat = stageToUV(x, y);
    if (!this.heightAt) return flat;
    for (let h = 60; h > 0; h--) {
      const p = stageToUV(x, y + h);
      if (this.heightAt(...p) >= h) return p; // its top, or the front of the step below it
    }
    return flat;
  }

  /** Projects a stage-space anchor (stored in Vector3 x, y) through current camera zoom/pan. */
  projectToStage(v: THREE.Vector3): [number, number] {
    const sx = STAGE_W / 2 + (v.x - this.camOffsetX - STAGE_W / 2) * this.camZoom;
    const sy = STAGE_H / 2 + (v.y - this.camOffsetY - STAGE_H / 2) * this.camZoom;
    return [sx, sy];
  }

  /** How far forward a target stands, for its label. Things painted into the backdrop are behind everyone. */
  depthOf(key: string): number {
    return this.targets.get(key)?.depth?.() ?? this.actors.get(key.replace(/^c:/, ''))?.group.position.z ?? 0;
  }

  /** Puts the characters in front of the labels of things behind them. Call straight after render. */
  drawOverLabels(labels: RoomLabel[]): void {
    const shownNow = [this.tabby, ...this.actors.values()].filter((c) => c?.group.visible);
    this.cutouts.draw(this.domElement, this.camera, shownNow.map((c) => c.mesh), labels);
  }

  render(dt: number, reducedMotion: boolean): void {
    this.animTime += dt;
    this.runTweens(dt, reducedMotion);

    // Environment & props stay completely still (no left-right backdrop shift or jitter).

    // 2. Tabby paper-standee position, depth sort, natural walk cycle, grounded idle, and 3D cardstock flip
    if (this.tabby) {
      this.walkToSpin(dt);
      this.animateTabby(dt, reducedMotion);
      this.applyPose();
      this.animateSpin(dt);
    }

    // 3. Gerald & dinner friends gentle idle sway
    if (!reducedMotion) {
      for (const actor of this.actors.values()) {
        if (!actor.group.visible) continue;
        actor.mesh.position.y = actor.height / 2 + Math.sin(this.animTime * 1.7 + 0.8) * 0.7;
        actor.mesh.rotation.z = Math.sin(this.animTime * 1.2) * 0.004;
      }
      for (let i = 0; i < this.dinnerActors.length; i++) {
        const actor = this.dinnerActors[i];
        if (!actor.group.visible) continue;
        actor.mesh.position.y = actor.height / 2 + Math.sin(this.animTime * 1.9 + i * 1.7) * 0.9;
        actor.mesh.rotation.z = Math.sin(this.animTime * 1.4 + i * 1.1) * 0.007;
      }
    }

    // 4. Organic candle glow pulse at dinner
    if (!this.lightsOut) {
      const pulse = reducedMotion ? 1 : 0.88 + Math.sin(this.animTime * 2.9) * 0.12 + Math.sin(this.animTime * 6.7) * 0.04;
      for (const g of this.dinnerGlows) {
        if (g.mesh.visible) (g.mesh.material as THREE.MeshBasicMaterial).opacity = g.baseOpacity * pulse;
      }
    }

    this.store?.update(dt, this.animTime, reducedMotion, this.pos);
    for (const m of this.movers) m(dt, reducedMotion);

    const [tx, ty] = uvToStage(this.pos.x, this.pos.y);
    for (const { mesh, y, box } of this.screens) {
      const hides = ty < y && tx > box[0] && tx < box[2] && ty > box[1] + 30;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity += ((hides ? 0.45 : 1) - mat.opacity) * (reducedMotion ? 1 : Math.min(1, dt * 8));
    }

    // 5. Window light
    this.animateNightLight(dt, reducedMotion);

    // 6. Smooth camera zoom & subtle breathing follow
    this.fitToScreen();
    const k = reducedMotion ? 1 : Math.min(1, dt * 6);
    const move = this.camMove;
    if (move) this.camZoom = move.zoom * Math.pow(this.targetZoom / move.zoom, move.k); // even to the eye
    else this.camZoom += (this.targetZoom - this.camZoom) * k;
    const [px, py] = uvToStage(this.pos.x, this.pos.y);
    let [offX, offY] = cameraOffset(this.floor, ...(this.focus ?? [px, py]), this.camZoom, view.w, view.h);
    if (this.framed && this.focus) [offX, offY] = [this.focus[0] - STAGE_W / 2, this.focus[1] - STAGE_H / 2];
    // At the front of a room she'd be behind the dialogue card: look lower, past the edge of the floor.
    if (this.captioned && !this.focus) offY += Math.max(0, py - offY - CAPTION_TOP);
    // A new room starts on Tabby instead of sliding over to her.
    const follow = this.camSnap || reducedMotion ? 1 : fitsScreen(this.floor) ? k : Math.min(1, dt * 4);
    this.camSnap = false;
    if (move) {
      this.camOffsetX = move.x + (offX - move.x) * move.k;
      this.camOffsetY = move.y + (offY - move.y) * move.k;
    } else {
      this.camOffsetX += (offX - this.camOffsetX) * follow;
      this.camOffsetY += (offY - this.camOffsetY) * follow;
    }

    this.camera.zoom = this.camZoom;
    this.camera.position.x = this.camOffsetX;
    this.camera.position.y = -this.camOffsetY;
    this.camera.updateProjectionMatrix();

    this.placeSparkles();
    if (this.lit !== this.wasLit) this.applyLightingState();
    if (this.lit) this.renderLit(dt, reducedMotion);
    else this.renderer.render(this.scene, this.camera);
  }

  private renderLit(dt: number, reducedMotion: boolean): void {
    const [x, y] = uvToStage(this.pos.x, this.pos.y);
    // When the mall's neon buzzes it blazes, with a dip now and then.
    const dip = !reducedMotion && Math.sin(this.animTime * 19) * Math.sin(this.animTime * 7.3) > 0.65;
    this.lighting.render(this.scene, this.camera, {
      tabby: { x, y, height: this.tabby.group.visible ? this.tabby.height : 0 },
      tabbyLit: this.tabbyLit,
      neon: this.neonActive ? (dip ? 0.5 : 2.4) : 1,
      flash: this.store?.flash?.() ?? 0,
      phase: this.phase,
      reducedMotion,
    }, dt);
  }

  /**
   * Drives Tabby's foot-anchored walk cycle and standing idle animation:
   * - Walking: the pictures of one full stride (a step with each leg, tools/tabby-walk.py), played by the
   *   distance she covers. walk-rig.ts bends them a little so that no two steps are quite alike.
   *   When she stops she finishes the step she is in, so she never jumps from mid-stride to standing.
   * - Standing: boots stay planted on the floor (zero vertical float) with organic breathing,
   *   gentle ankle sway, randomized natural blinks (with occasional double-blinks), and subtle tail curls.
   */
  private animateTabby(dt: number, reducedMotion: boolean): void {
    const t = this.tabby;
    const [sx, sy] = this.syncEntityTransform(t, this.pos.x, this.pos.y);
    if (this.heightAt) {
      const high = this.heightAt(this.pos.x, this.pos.y);
      this.climb = this.climb === null || reducedMotion ? high : this.climb + (high - this.climb) * Math.min(1, dt * 16);
      t.group.position.y += this.climb;
    }
    const distPx = this.prevStagePos ? Math.hypot(sx - this.prevStagePos[0], sy - this.prevStagePos[1]) : 0;
    this.prevStagePos = [sx, sy];

    const targetFlip = t.facing;
    t.flipScale += (targetFlip - t.flipScale) * (reducedMotion ? 1 : Math.min(1, dt * 14));
    if (Math.abs(t.flipScale) < 0.08) t.flipScale = targetFlip * 0.08;

    const walkFrames = t.walkFrames?.length ? t.walkFrames : t.walkTex ? [t.walkTex] : [];
    const baseY = t.footPivot ? 0 : t.height / 2;

    if (reducedMotion) {
      this.walkRig.rest();
      t.mesh.position.y = baseY;
      t.mesh.rotation.z = 0;
      if (t.shadow && t.shadowMat) {
        t.shadow.scale.set(1, 1, 1);
        t.shadowMat.opacity = 0.44;
      }
      const desired = this.moving && walkFrames.length ? walkFrames[0] : t.idleTex;
      const [bigX, bigY] = this.tabbyPictureSize(desired);
      t.mesh.scale.set(t.facing * bigX, bigY, 1);
      if (t.mat.map !== desired) {
        t.mat.map = desired;
        t.mat.needsUpdate = true;
      }
      return;
    }

    // Smoothly blend between standing (0) and walking (1) so starts/stops never pop.
    if (this.moving) {
      // Set off from feet together, with the other foot than last time.
      if (this.walkBlend === 0) this.walkPhase = this.walkPhase < 0.5 ? 0.75 : 0.25;
      this.walkBlend = Math.min(1, this.walkBlend + dt * 11);
      this.walkPhase = (this.walkPhase + Math.max(distPx, 110 * dt) / (STRIDE * (t.height / TABBY_H))) % 1;
      this.tailRemaining = 0;
    } else if (this.walkBlend > 0) {
      // Her feet are together a quarter and three quarters of the way through a stride.
      const left = (0.75 - (this.walkPhase % 0.5)) % 0.5;
      const step = dt * 2.6;
      const together = left <= step || left > 0.46;
      if (!together) this.walkPhase = (this.walkPhase + step) % 1;
      this.walkBlend = together ? 0 : Math.max(0.2, this.walkBlend - dt * 5);
    }

    const wb = this.walkBlend * this.walkBlend * (3 - 2 * this.walkBlend); // smoothstep

    // --- Grounded standing kinematics (boots stay anchored at y = 0) ---
    const rawBreath = Math.sin(this.animTime * 1.8) * 0.5 + 0.5;
    const breath = Math.pow(rawBreath, 1.35) - 0.45;
    const idleScaleY = 1 + breath * 0.011;
    const idleScaleX = 1 - breath * 0.007;
    const idleTilt = Math.sin(this.animTime * 0.92) * 0.003;

    const scaleY = idleScaleY * (1 - wb) + wb;
    const scaleXMag = idleScaleX * (1 - wb) + wb;
    const tilt = idleTilt * (1 - wb);

    // Subtle ground shadow response to her breathing
    if (t.shadow && t.shadowMat) {
      t.shadow.scale.set(1 + (1 - scaleY) * 1.1, 1, 1);
      t.shadowMat.opacity = 0.44;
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
    if (this.walkBlend > 0 && walkFrames.length) {
      this.walkRig.bend(this.walkPhase, this.walkBlend, dt);
      const frameIdx = this.walkRig.picture(this.walkPhase, walkFrames.length);
      const walkBlink = this.blinkRemaining > 0 ? t.walkBlinkFrames?.get(frameIdx) : undefined;
      desiredTex = walkBlink ?? walkFrames[frameIdx];
    } else {
      this.walkRig.rest();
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

    const [bigX, bigY] = this.tabbyPictureSize(desiredTex);
    t.mesh.position.y = baseY;
    t.mesh.rotation.z = tilt;
    t.mesh.scale.set(t.flipScale * scaleXMag * bigX, scaleY * bigY, 1);

    if (t.mat.map !== desiredTex) {
      t.mat.map = desiredTex;
      t.mat.needsUpdate = true;
    }
  }

  /** How much bigger a picture of Tabby is than the standing one: the walk pictures have more room round her. */
  private tabbyPictureSize(tex: THREE.Texture): [number, number] {
    const [img, still] = [tex.image, this.tabby.idleTex.image] as HTMLImageElement[];
    return img && still ? [img.width / still.width, img.height / still.height] : [1, 1];
  }

  private applyLightingState(): void {
    if (this.dinnerBackdrop) this.dinnerBackdrop.map = this.getArtTexture(this.mood === 'dinner' ? 'bg.trattoria-round.dinner' : 'bg.trattoria-round');
    this.wasLit = this.lit;
    let tint = NORMAL_TINT;
    if (this.lightsOut) {
      tint = DARK_TINT;
      this.renderer.setClearColor(0x1f243b, 1);
      for (const g of this.dinnerGlows) g.mesh.visible = false;
    } else if (this.mood === 'dinner') {
      tint = DINNER_TINT;
      this.renderer.setClearColor(DINNER_BG, 1);
      for (const g of this.dinnerGlows) g.mesh.visible = true;
    } else if (this.mood === 'dark') {
      tint = TRATTORIA_DARK_TINT;
      this.renderer.setClearColor(TRATTORIA_DARK_BG, 1);
      for (const g of this.dinnerGlows) g.mesh.visible = false;
    } else {
      this.renderer.setClearColor(PAPER_BG, 1);
      for (const g of this.dinnerGlows) g.mesh.visible = false;
    }
    if (this.lit) tint = NORMAL_TINT; // the lighting darkens it
    for (const m of this.tintableMats) {
      m.color.copy(tint);
    }
    const night = this.mood === 'dark' && !this.lightsOut;
    for (const o of this.nightLight.objs) o.visible = night;
  }

  /** The tint characters get from the room's mood alone. */
  private baseTint(): THREE.Color {
    if (this.lightsOut) return DARK_TINT;
    if (this.mood === 'dinner') return DINNER_TINT;
    if (this.mood === 'dark') return TRATTORIA_DARK_TINT;
    return NORMAL_TINT;
  }

  // =========================================================================
  // Window Light Layers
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
    // A grid, not two triangles, so straight lines in the picture stay straight when the quad tapers.
    const N = 8;
    const [tl, tr, br, bl] = pts;
    const mix = (a: number, b: number, k: number) => a + (b - a) * k;
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const [a, b] = [i / N, j / N];
        position.push(mix(mix(tl[0], tr[0], a), mix(bl[0], br[0], a), b), STAGE_H - mix(mix(tl[1], tr[1], a), mix(bl[1], br[1], a), b), z);
        uv.push(a, 1 - b);
        const k = j * (N + 1) + i;
        if (i < N && j < N) index.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2);
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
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
   * Faint light through the windows after closing. It falls straight down: a soft
   * pool on the floor below each one, in the shape of its panes.
   */
  private addWindowLights(windows: layout.Box[]): void {
    for (const [x0, y0, x1, y1] of windows) {
      const foot = layout.wallFoot((x0 + x1) / 2);
      this.addLightQuad(this.windowLightTex, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], -1.2, 0.2);
      // Upside down, so the arch points into the room, and a little wider as it comes forward.
      const far: [number, number][] = [[x0 - 46, foot + 150], [x1 + 46, foot + 150]];
      const near: [number, number][] = [[x1 + 8, foot + 12], [x0 - 8, foot + 12]];
      this.addLightQuad(this.windowLightTex, [...far, ...near], -1.1, 0.2);
      // The light in the air between the two, over everything it crosses; only what stands nearer than the pool is in front.
      this.addLightQuad(this.windowShaftTex, [[x0 + 8, y0 + 30], [x1 - 8, y0 + 30], [x1 + 46, foot + 150], [x0 - 46, foot + 150]], (foot + 150) * 0.05, 0.3);
      this.nightLight.pools.push([...far, ...near].map(([x, y]) => stageToUV(x, y)));
    }
  }

  /** A soft patch of window light on a tabletop, drawn just in front of that table. */
  private addTabletopLight(x: number, y: number, width: number, z: number): void {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, width * 0.36),
      new THREE.MeshBasicMaterial({ map: this.coolPoolTex, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    mesh.position.set(x, STAGE_H - y, z);
    mesh.rotation.z = 0.32; // along the room's slant
    mesh.userData.baseOpacity = 0.22;
    this.roomGroup.add(mesh);
    this.nightLight.objs.push(mesh);
  }

  /** Breathes the light, and lights Tabby when she stands in a pool. */
  private animateNightLight(dt: number, reducedMotion: boolean): void {
    const night = this.mood === 'dark' && !this.lightsOut;
    if (this.nightLight.objs.length) {
      if (night && !reducedMotion) {
        const breathe = 0.96 + Math.sin(this.animTime * 0.2) * 0.04;
        for (const o of this.nightLight.objs) (o.material as THREE.MeshBasicMaterial).opacity = o.userData.baseOpacity * breathe;
      }

      // Tabby brightens when her feet are in a pool of light
      if (this.tabby) {
        const inPool = night && this.nightLight.pools.some((p) => pointInQuad(this.pos.x, this.pos.y, p));
        const target = inPool ? 1 : 0;
        this.tabbyLit += (target - this.tabbyLit) * (reducedMotion ? 1 : Math.min(1, dt * 5));
        if (night && !this.lit) this.tabby.mat.color.copy(this.baseTint()).lerp(LIT_TINT, this.tabbyLit);
      }
    }
  }

  /** True if Tabby can stand at (u, v): inside the floor and clear of furniture. */
  isFree(u: number, v: number): boolean {
    return onFloor(this.floor, u, v) && !this.collides(u, v);
  }

  /** The free spot nearest to (u, v), so a target whose stand point sits in furniture is still reachable. */
  nearestFree(u: number, v: number): [number, number] {
    [u, v] = clampToFloor(this.floor, u, v);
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
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (GRID / 10)); // fine enough not to cut a furniture corner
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

    // n columns along u by m rows along v. The mall has far more floor, and wider gaps.
    const step = this.floor.uMax * this.floor.vMax > 8 ? GRID * 2.5 : GRID;
    const u0 = (this.floor.uMin ?? 0) + EDGE;
    const v0 = (this.floor.vMin ?? 0) + EDGE;
    const n = Math.floor((this.floor.uMax - EDGE - u0) / step + 1e-6) + 1;
    const m = Math.floor((this.floor.vMax - EDGE - v0) / step + 1e-6) + 1;
    const cell = (x: number, from: number, count: number) => Math.max(0, Math.min(count - 1, Math.round((x - from) / step)));
    const at = (i: number): [number, number] => [u0 + (i % n) * step, v0 + Math.floor(i / n) * step];
    const known: (boolean | undefined)[] = [];
    const free = (i: number) => (known[i] ??= this.isFree(...at(i)));
    // Out in the open she can go straight from one cell to the next. Beside something she might clip its corner.
    const open9 = (cx: number, cy: number) => {
      for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) if (x < 0 || y < 0 || x >= n || y >= m || !free(y * n + x)) return false;
      return true;
    };
    // The closest cell she can walk straight to. The nearest one may be off the
    // floor, as grid cells don't line up with a curved wall.
    const snap = (p: [number, number]) => {
      const i0 = cell(p[0], u0, n);
      const j0 = cell(p[1], v0, m);
      let best = j0 * n + i0;
      let bestD = Infinity;
      for (let j = Math.max(0, j0 - 3); j <= Math.min(m - 1, j0 + 3); j++) {
        for (let i = Math.max(0, i0 - 3); i <= Math.min(n - 1, i0 + 3); i++) {
          const c = at(j * n + i);
          const d = Math.hypot(c[0] - p[0], c[1] - p[1]);
          if (d < bestD && this.isFree(...c) && this.clearLine(p, c)) {
            best = j * n + i;
            bestD = d;
          }
        }
      }
      return best;
    };
    const s = snap(start);
    const g = snap(goal);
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
      const roomy = open9(cx, cy);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= n || ny >= m) continue;
          const ni = ny * n + nx;
          if (ni !== g && !free(ni)) continue;
          const c = (cost.get(cur) ?? 0) + Math.hypot(dx, dy) * step;
          if (c < (cost.get(ni) ?? Infinity) && (roomy || this.clearLine(at(cur), at(ni)))) {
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
    cells.unshift(at(s));
    cells.push(goal);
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
      if (o.key && this.hiddenTargets.has(o.key)) continue;
      if (Math.abs(u - o.u) < o.ru + r && Math.abs(v - o.v) < o.rv + r) return true;
    }
    for (const o of this.rounds) if (!(o.key && this.hiddenTargets.has(o.key)) && Math.hypot(u - o.u, v - o.v) < o.r + r) return true;
    return this.blocked?.(u, v, r) ?? false;
  }

  private clearRoom(): void {
    while (this.roomGroup.children.length) {
      this.roomGroup.remove(this.roomGroup.children[0]);
    }
    for (const t of this.tweens.splice(0)) t.done();
    this.hiddenTargets.clear();
    this.movers = [];
    this.zoomAway = null;
    this.pose = { art: null, squash: 1, lean: 0, behind: false };
    this.focus = null;
    this.framed = false;
    this.targetZoom = this.camZoom = 1;
    this.lookingAtGlass = false;
    this.glass = null;
    this.camMove = null;
    this.dinner = null;
    this.paintings = [];
    this.dinnerBackdrop = null;
    this.tintableMats = [];
    this.boilObjects = [];
    this.clickRects = [];
    this.obstacles = [];
    this.rounds = [];
    this.heightAt = null;
    this.blocked = null;
    this.climb = null;
    this.screens = [];
    this.targets.clear();
    this.exits = [];
    this.actors.clear();
    this.dinnerActors = [];
    this.dinnerOnlyObjs = [];
    this.emptyTableObj = null;
    this.dinnerGlows = [];
    this.nightLight = { objs: [], pools: [] };
    this.targetObjs.clear();
    this.tableDressing = [];
  }

  // =========================================================================
  // 2.5D Illustrated Plane & Depth-Sorted Cutout Helpers
  // =========================================================================

  private addBackdrop(artKey: string, [x0, x1] = [this.floor.bounds.x0, this.floor.bounds.x1]): THREE.MeshBasicMaterial {
    const tex = this.getArtTexture(artKey);
    if (tex.image) this.paintings.push({ image: tex.image as CanvasImageSource, x0, x1 });
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    this.tintableMats.push(mat);
    const { y0, y1 } = this.floor.bounds;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), mat);
    mesh.position.set((x0 + x1) / 2, STAGE_H - (y0 + y1) / 2, -50);
    this.roomGroup.add(mesh);
    // The bare paper round the drawing, in the colour of the painting's outer top corner,
    // carries on to the edges of a screen that shows more than the painting.
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(PAPER_SIZE, PAPER_SIZE), mat);
    const uv = paper.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, x1 === this.floor.bounds.x1 ? 0.998 : 0.002, 0.998);
    paper.position.set(mesh.position.x, mesh.position.y, -51);
    this.roomGroup.add(paper);
    return mat;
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
    const tex = this.getArtTexture(opts.artKey);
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
        walk: opts.targetKey ? undefined : clampToFloor(this.floor, opts.u + 0.05, opts.v + 0.05),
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

  private ownedBy(key: string, ...objs: THREE.Object3D[]): void {
    const list = this.targetObjs.get(key) ?? [];
    list.push(...objs);
    this.targetObjs.set(key, list);
  }

  // =========================================================================
  // Scene 1: La Dolce Notte (round, bigger than the screen; layout in restaurant.ts)
  // =========================================================================

  private buildTrattoria(): void {
    const { STAND, TABLE } = layout;
    const isDinner = this.mood === 'dinner';
    this.dinnerBackdrop = this.addBackdrop('bg.trattoria-round');

    this.addWindowLights(layout.WINDOWS);

    // --- The tables, one front foot each ---
    const table = (artKey: string, at: [number, number], targetKey?: string) => {
      const [u, v] = stageToUV(...at);
      const scaleX = TABLE.w / TABLE.h / (aspectOf(this.getArtTexture(artKey)) ?? 1); // whatever shape the picture is
      return this.addForegroundProp({ artKey, u, v, height: TABLE.h, scaleX, obstacle: layout.TABLE_FOOT, targetKey, walkTo: !targetKey });
    };
    layout.TABLES.forEach((at, i) => table(i % 2 ? 'prop.table-shakers' : 'prop.table-candle', at));

    // The table with the candle and phone: Tabby wakes up under this one.
    const [cTx, cTy] = table('prop.table-clues', layout.CLUE_TABLE, 'h:tablecloth');
    // Only its cloth: the glass and phone have tap areas of their own on top.
    this.clickRects[this.clickRects.length - 1].y0 = cTy - 90;
    this.emptyTableObj = this.roomGroup.children[this.roomGroup.children.length - 1];
    this.emptyTableObj.visible = !isDinner;
    // Things on it are placed in px of a 170 px tall table.
    const k = TABLE.h / 170;
    const on = (dx: number, dy: number): [number, number] => [cTx + dx * k, cTy + dy * k];
    const anchor = (dx: number, dy: number) => new THREE.Vector3(...on(dx, dy), 0);

    this.targets.set('h:tablecloth', {
      key: 'h:tablecloth',
      stand: STAND.tablecloth,
      spark: on(-52, -50), // on the hanging cloth, clear of Tabby when she crawls out
      anchor: anchor(0, -174),
      depth: () => cTy * 0.05,
    });

    // --- Tabby and Bea's dinner table (only during the 'dinner' cold open) ---
    const dinnerH = TABLE.h * 0.935 * (DINNER_PX / 600); // its table is then the same size as the empty one
    const dinnerEnt = this.createSpriteEntity(this.dinnerTexture('happy'), null, dinnerH, true);
    this.dinner = dinnerEnt;
    dinnerEnt.group.position.set(cTx, STAGE_H - cTy, cTy * 0.05);
    dinnerEnt.group.visible = isDinner;
    this.roomGroup.add(dinnerEnt.group);
    this.dinnerOnlyObjs.push(dinnerEnt.group);
    this.boilObjects.push({ obj: dinnerEnt.mesh, baseX: 0, baseY: dinnerH / 2 });

    // Warm light at dinner: candlelight on the table, the oven's fire, and the whole room
    const { x0, y0, x1, y1 } = this.floor.bounds;
    this.addDinnerGlow(cTx, cTy - 75, 520, 320, cTy * 0.05 + 0.2, 0.15);
    this.addDinnerGlow(...layout.OVEN_MOUTH, 420, 340, -1.4, 0.4);
    this.addDinnerGlow((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * 0.85, (y1 - y0) * 0.85, -1.5, 0.14);

    // A full glass of water right on the edge of the table, and Tabby's earring
    // glinting on the floor by the hem of the cloth until she picks it up.
    const topZ = cTy * 0.05 + 0.04;
    const glass = this.addFlatSprite(this.getArtTexture('prop.water-glass'), ...on(-40, -94), 17, 24, topZ);
    const earring = this.addFlatSprite(this.getArtTexture('prop.earring'), ...on(-82, -8), 8, 8, topZ);
    this.tableDressing.push(glass, earring);
    this.ownedBy('h:glass', glass);
    const lands = on(-66, 6);
    const puddle = this.addFlatSprite(this.getArtTexture('prop.glass-puddle'), lands[0], lands[1] + 7, 38, 21, topZ - 0.02);
    this.tableDressing.push(puddle);
    this.ownedBy('x:puddle', puddle);
    this.hiddenTargets.add('x:puddle');
    this.glass = { mesh: glass, lands, puddle };
    // Glass and water catch the window light, so they stay brighter than the dark room around them.
    for (const mesh of [glass, puddle]) {
      const { material } = mesh;
      mesh.userData.selfLit = true;
      (material as THREE.MeshBasicMaterial).color.copy(LIT_TINT);
      this.tintableMats = this.tintableMats.filter((m) => m !== material);
    }
    this.ownedBy('x:earring', earring);
    for (const o of this.tableDressing) o.visible = !isDinner;

    const thing = (key: string, [ax0, ay0]: [number, number], [ax1, ay1]: [number, number], stand: [number, number], label: THREE.Vector3, depth?: () => number) => {
      this.clickRects.push({ x0: ax0, y0: ay0, x1: ax1, y1: ay1, targetKey: key });
      this.targets.set(key, { key, stand, anchor: label, depth });
    };
    thing('h:glass', on(-55, -130), on(-25, -90), STAND.glass, anchor(-40, -134), () => topZ);
    thing('h:phone', on(8, -134), on(56, -88), STAND.phone, anchor(34, -140), () => topZ);

    // Window light also lands on the two tables nearest the windows
    this.addTabletopLight(cTx - 30, cTy - TABLE.h * 0.6, 120, cTy * 0.05 + 0.01);
    const [lTx, lTy] = layout.TABLES[0];
    this.addTabletopLight(lTx + 8, lTy - TABLE.h * 0.6, 135, lTy * 0.05 + 0.01);

    // --- Things painted into the room ---
    for (const [u0, v0, u1, v1] of layout.SOLID) {
      this.obstacles.push({ u: (u0 + u1) / 2, v: (v0 + v1) / 2, ru: (u1 - u0) / 2, rv: (v1 - v0) / 2 });
    }
    const wallThing = (key: string, [bx0, by0, bx1, by1]: layout.Box, stand: [number, number]) =>
      thing(key, [bx0, by0], [bx1, by1], stand, new THREE.Vector3((bx0 + bx1) / 2, by0 - 6, 0));
    wallThing('h:checklist', layout.PODIUM, STAND.podium);
    wallThing('h:rota', layout.ROTA, STAND.rota);
    wallThing('h:windows', layout.WINDOWS[1], STAND.windows);
    const [wx0, wy0, wx1, wy1] = layout.WINDOWS[0];
    this.clickRects.push({ x0: wx0, y0: wy0, x1: wx1, y1: wy1, targetKey: 'h:windows' });

    for (const [key, box, stand] of layout.PAINTED) wallThing(key, box, stand);

    // Pictures on the wall, each hung from the middle of its top edge
    for (const { key, art, corners } of layout.PICTURES) {
      if (!aspectOf(this.getArtTexture(art))) continue;
      const picture = this.addPicture(art, corners);
      if (key) this.ownedBy(key, picture);
    }

    // Things standing on the floor
    for (const { key, art, at, h: height, foot, stand } of layout.PROPS) {
      const [u, v] = stageToUV(...at);
      this.addForegroundProp({ artKey: art, u, v, height, obstacle: foot, targetKey: key, walkTo: !key });
      this.ownedBy(key, this.roomGroup.children[this.roomGroup.children.length - 1]);
      this.targets.set(key, {
        key,
        stand: stageToUV(...(stand ?? [at[0], at[1] + 34])),
        anchor: new THREE.Vector3(at[0], at[1] - height - 8, 0),
        depth: () => at[1] * 0.05,
      });
    }

    // A flare in the oven's mouth when Tabby leans in
    const [ox, oy] = layout.OVEN_MOUTH;
    this.embers = this.addLightQuad(this.amberGlowTex, [[ox - 70, oy - 45], [ox + 70, oy - 45], [ox + 70, oy + 55], [ox - 70, oy + 55]], -1.3, 0, []);

    // The way out into the mall
    const [ex0, ey0, ex1, ey1] = layout.EXIT;
    this.clickRects.push({ x0: ex0, y0: ey0, x1: ex1, y1: ey1, exitTo: 'mall-entrance' });
    this.exits.push({
      to: 'mall-entrance',
      side: 'right',
      pos: STAND.exit,
      radius: 0.12,
      anchor: new THREE.Vector3((ex0 + ex1) / 2, ey0 - 10, 0),
    });
  }

  /** A picture whose corners (clockwise from top left, in stage px) follow the slant of the wall. */
  private addPicture(art: string, corners: layout.Pt[]): THREE.Mesh {
    const mesh = this.addLightQuad(this.getArtTexture(art), corners, 0, 1, []);
    const mat = mesh.material as THREE.MeshBasicMaterial;
    mat.blending = THREE.NormalBlending;
    this.tintableMats.push(mat);
    const [x, y] = [(corners[0][0] + corners[1][0]) / 2, (corners[0][1] + corners[1][1]) / 2];
    mesh.geometry.translate(-x, -(STAGE_H - y), 0);
    mesh.position.set(x, STAGE_H - y, -2);
    return mesh;
  }

  /** A soft warm glow, shown only during dinner. */
  private addDinnerGlow(x: number, y: number, w: number, hgt: number, z: number, opacity: number): void {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, hgt),
      new THREE.MeshBasicMaterial({ map: this.amberGlowTex, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    mesh.position.set(x, STAGE_H - y, z);
    this.roomGroup.add(mesh);
    this.dinnerGlows.push({ mesh, baseOpacity: opacity });
  }

  // =========================================================================
  // Scenes 4 and 5: the mall's main entrance, a long lobby with Gerald's desk in it
  // =========================================================================

  private buildMallEntrance(): void {
    this.addBackdrop('bg.foyer');
    // The room was once a square. It's longer now, so everything on its right has moved along by this much.
    const { u: du, x: dx, y: dy } = FOYER_SHIFT;

    // The bench and a potted palm along the front right edge
    this.addForegroundProp({ artKey: 'prop.mall-bench', u: 0.89 + du, v: 0.56, height: 124, scaleX: 1.315, obstacle: [0.08, 0.15], walkTo: true });
    const [pX, pY] = this.addForegroundProp({ artKey: 'prop.mall-palm', u: 0.88 + du, v: 0.85, height: 100, obstacle: [0.06, 0.06], targetKey: 'h:palm' });
    // The palm painted against the left wall is the same one to look at.
    this.clickRects.push({ x0: 151, y0: 263, x1: 312, y1: 497, targetKey: 'h:palm' });
    this.targets.set('h:palm', { key: 'h:palm', stand: [0.76 + du, 0.82], anchor: new THREE.Vector3(pX, pY - 108, 0), depth: () => pY * 0.05 });

    // Gerald behind the security desk, by the shutters, with his tablet on it
    const [geraldU, geraldV] = [0.43 + du, 0.2];
    const [gX, gY] = uvToStage(geraldU, geraldV);
    this.addActor('gerald', gX, gY, 198, gY * 0.05);
    this.obstacles.push({ key: 'c:gerald', u: geraldU - 0.03, v: geraldV - 0.03, ru: 0.05, rv: 0.05 });
    const [deskU, deskV] = [0.5 + du, 0.34];
    const [dX, dY] = this.addForegroundProp({ artKey: 'prop.security-desk', u: deskU, v: deskV, height: DESK.h, scaleX: DESK.scaleX, obstacle: [0.095, 0.095] });
    const [scrX, scrY] = [dX + DESK.screen[0], dY + DESK.screen[1]];
    this.clickRects.push({ x0: scrX - 32, y0: scrY - 30, x1: scrX + 32, y1: scrY + 26, targetKey: 'h:computer' });
    this.targets.set('h:computer', { key: 'h:computer', stand: [deskU - 0.14, deskV + 0.16], anchor: new THREE.Vector3(scrX, scrY - 28, 0), depth: () => dY * 0.05 });
    this.clickRects.push({ x0: gX - 58, y0: gY - 196, x1: gX + 64, y1: gY, targetKey: 'c:gerald' });
    this.targets.set('c:gerald', { key: 'c:gerald', stand: [deskU - 0.02, deskV + 0.19], anchor: new THREE.Vector3(gX, gY - 204, 0) });

    // Painted on the right wall: the shutters, and the door panel beside them
    const painted = (key: string, [x0, y0, x1, y1]: [number, number, number, number], stand: [number, number]) => {
      this.clickRects.push({ x0: x0 + dx, y0: y0 + dy, x1: x1 + dx, y1: y1 + dy, targetKey: key });
      this.targets.set(key, { key, stand: [stand[0] + du, stand[1]], anchor: new THREE.Vector3((x0 + x1) / 2 + dx, y0 + dy - 4, 0) });
    };
    painted('h:shutters', [731, 168, 1016, 459], [0.64, 0.13]);
    painted('h:panel', [1018, 305, 1078, 392], [0.9, 0.12]);

    // The floor lamp in the corner
    this.obstacles.push({ u: 0.07, v: 0.23, ru: 0.05, rv: 0.05 });

    // The pink doorway to the main hall, on the left wall
    this.clickRects.push({ x0: 312, y0: 225, x1: 420, y1: 440, exitTo: 'mall' });
    this.exits.push({ to: 'mall', side: 'left', pos: [0.14, 0.56], radius: 0.16, anchor: new THREE.Vector3(366, 218, 0) });
  }

  // =========================================================================
  // Scene 3: the mall's main hall (layout in mall.ts)
  // =========================================================================

  private buildMall(): void {
    const { x0, x1 } = this.floor.bounds;
    const day = this.mood === 'morning' ? '.day' : ''; // by night the lights darken the paper
    this.addBackdrop(`bg.mall-left${day}`, [x0, hall.MALL_MIDDLE]);
    this.addBackdrop(`bg.mall-right${day}`, [hall.MALL_MIDDLE, x1]);

    for (const d of hall.MALL_DOORS) {
      const [bx0, by0, bx1, by1] = d.box;
      this.clickRects.push({ x0: bx0, y0: by0, x1: bx1, y1: by1, exitTo: d.to });
      this.exits.push({ to: d.to, side: d.side, pos: d.pos, radius: 0.1, anchor: new THREE.Vector3(...d.anchor, 0), labelWithin: 1.6 });
    }

    // Everything sorts by the middle of its foot, so Tabby can walk right round it.
    const stand = (artKey: string, x: number, y: number, wide: number, drop: number): THREE.Mesh => {
      const tex = this.getArtTexture(artKey);
      return this.addFlatSprite(tex, x, y + drop, wide, wide / (aspectOf(tex) ?? 1), y * 0.05);
    };
    const shade = (x: number, y: number, w: number, hgt: number) => {
      const mesh = this.addFlatSprite(this.shadowTex, x, y + hgt / 2, w, hgt, -20);
      (mesh.material as THREE.MeshBasicMaterial).opacity = 0.45;
    };

    // The fountain lies flat under everybody. The steps that cross it are part of its drawing.
    const { at, wide, front, steps } = hall.FOUNTAIN;
    const [fx, fy] = uvToStage(...at);
    shade(fx, fy + 12, wide * 1.12, front * 2.35);
    const pool = this.getArtTexture('prop.mall-hall-fountain');
    this.addFlatSprite(pool, fx, fy + front, wide, wide / (aspectOf(pool) ?? 1), -10);
    this.heightAt = hall.mallHeight;
    this.blocked = hall.mallBlocks;
    const target = (key: string, box: [number, number, number, number], pos: [number, number], y: number, spark?: [number, number]) => {
      this.clickRects.push({ x0: box[0], y0: box[1], x1: box[2], y1: box[3], targetKey: key });
      this.targets.set(key, { key, stand: pos, spark, anchor: new THREE.Vector3((box[0] + box[2]) / 2, box[1] - 6, 0), depth: () => y * 0.05 });
    };
    // Before the theft a rope keeps everybody off the steps, so the whole fountain is in the way.
    if (!this.phase) {
      const [u0, v0] = at;
      this.blocked = (u, v, r) => Math.hypot(u - u0, v - v0) < hall.FOUNTAIN.r + r || hall.mallBlocks(u, v, r);
    }
    // Only the water is the fountain: a tap on the steps or the platform walks there.
    const water = (x: number, y: number): [number, number, number, number] => [fx + x - 105, fy + y - 38, fx + x + 105, fy + y + 38];
    for (const [x, y] of [[-425, -100], [425, -100], [425, 112]]) {
      const [x0, y0, x1, y1] = water(x, y);
      for (const targetKey of ['h:fountain', 'h:fountain-basin']) this.clickRects.push({ x0, y0, x1, y1, targetKey });
    }
    for (const key of ['h:fountain', 'h:fountain-basin']) target(key, water(-425, 112), hall.besideFountain(-0.62, 0.95), fy);

    const [px, top] = [hall.PAINTING.wide, steps[steps.length - 1][1]];
    // The painting's case, in its three states: covered up, smashed, and with the painting back in it.
    let tall = 0;
    for (const how of ['dark', 'smashed', 'restored']) {
      const mesh = stand(`prop.case-${how}`, fx, fy, px, hall.PAINTING.foot[1] * front - top);
      tall = (mesh.geometry as THREE.PlaneGeometry).parameters.height;
      this.screens.push({ mesh, y: fy, box: [fx - px * 0.6, fy - top - tall, fx + px * 0.6, fy] });
      this.ownedBy(`x:case-${how}`, mesh);
    }
    const caseBox: [number, number, number, number] = [fx - px * 0.45, fy - top - tall, fx + px * 0.45, fy - top];
    target('h:case-dark', caseBox, hall.besideFountain(0, 1.12), fy);
    target('h:case-smashed', caseBox, hall.besideFountain(-0.08, 0.27), fy, [fx - px * 0.2, fy - top - tall * 0.45]);
    const [gx, gy] = [fx + px * 0.17, fy - top - tall * 0.72]; // the jagged edge with something caught on it
    target('h:broken-glass', [gx - 36, gy - 36, gx + 36, gy + 36], hall.besideFountain(0.12, 0.27), fy);
    const rope = stand('prop.rope', fx, fy + front + 10, 300, 6);
    this.ownedBy('x:rope', rope);

    // Flags along the balcony, left over from the unveiling
    const [bx, by, bw] = hall.BUNTING;
    const flags = this.getArtTexture('wall.bunting');
    const bunting = this.addFlatSprite(flags, bx, by, bw, bw / (aspectOf(flags) ?? 1), -21);
    this.ownedBy('h:bunting', bunting);
    target('h:bunting', hall.BUNTING_TAP, stageToUV((hall.BUNTING_TAP[0] + hall.BUNTING_TAP[2]) / 2, 720), 0);

    // Clawed prints on the floor
    const [px0, py0] = hall.FOOTPRINTS;
    const prints = this.getArtTexture('prop.footprints');
    this.ownedBy('h:footprints', this.addFlatSprite(prints, px0, py0 + 24, 270, 270 / (aspectOf(prints) ?? 1), -9));
    target('h:footprints', [px0 - 135, py0 - 26, px0 + 135, py0 + 26], stageToUV(px0 + 40, py0 + 50), 0);

    // The robo vacuum: loose before the theft, and on its charger after it
    const [vx, vy] = hall.VACUUM;
    const vacuum = stand('prop.robo-vacuum', vx, vy, 96, 14);
    const home = vacuum.position.clone();
    let gone = false;
    this.ownedBy('h:vacuum', vacuum);
    target('h:vacuum', [vx - 90, vy - 70, vx + 90, vy + 24], stageToUV(vx - 120, vy + 10), vy);
    this.rounds.push({ key: 'h:vacuum', u: stageToUV(vx, vy)[0], v: stageToUV(vx, vy)[1], r: 0.1 });
    this.movers.push((_dt, reducedMotion) => {
      if (gone) return;
      const a = reducedMotion ? 0 : this.animTime * 0.9 + Math.sin(this.animTime * 1.8) * 0.25;
      vacuum.position.set(home.x + Math.cos(a) * 45, home.y - Math.sin(a) * 14, (vy + Math.sin(a) * 14) * 0.05);
      vacuum.userData.foot = vy + Math.sin(a) * 14;
    });
    this.zoomAway = async () => {
      gone = true;
      const { x: from, y } = vacuum.position;
      const shape = vacuum.scale.x;
      await this.tween(1, (k) => (vacuum.scale.x = shape * (Math.abs(Math.cos(k * Math.PI * 4)) * 0.9 + 0.1))); // a spin
      await this.tween(1.1, (k) => vacuum.position.set(from + 1500 * k * k * k, y + Math.sin(k * 24) * 5, vacuum.position.z));
    };
    const [cx, cy] = hall.CHARGER;
    this.ownedBy('h:vacuum-docked', stand('prop.vacuum-docked', cx, cy, 104, 14));
    this.rounds.push({ key: 'h:vacuum-docked', u: stageToUV(cx, cy)[0], v: stageToUV(cx, cy)[1], r: 0.08 });
    target('h:vacuum-docked', [cx - 50, cy - 88, cx + 50, cy + 14], stageToUV(cx - 100, cy + 24), cy);

    // Who is here, and when, is in the scene (src/content/mall.ts).
    for (const { who, id = who, at: [x, y], up = 0, stand: near, height, flip, art } of hall.MALL_PEOPLE) {
      const key = `c:${id}`;
      const shadow = this.addFlatSprite(this.shadowTex, x, y - up + 13, height * 0.8, 26, up ? -9 : -20);
      (shadow.material as THREE.MeshBasicMaterial).opacity = 0.45;
      const group = this.addActor(who, x, y - up, height, y * 0.05, key, art);
      group.traverse((o) => (o.userData.foot = y));
      if (flip) group.scale.x = -1;
      this.ownedBy(key, shadow);
      const [u, v] = stageToUV(x, y);
      this.rounds.push({ key, u, v, r: 0.07 });
      if (near) target(key, [x - height * 0.36, y - up - height, x + height * 0.36, y - up], near, y);
    }

    for (const p of hall.MALL_PROPS) {
      const [x, y] = p.at;
      shade(x, y + 3, p.foot[0] * 2.7, p.foot[1] * 3.4);
      const mesh = stand(p.art, x, y, p.wide, p.foot[1]);
      this.rounds.push(...hall.footprint(p).map((r) => ({ ...r, key: p.key })));
      if (p.key) this.ownedBy(p.key, mesh);
      const { height } = (mesh.geometry as THREE.PlaneGeometry).parameters;
      if (height > TABBY_H) this.screens.push({ mesh, y, box: [x - p.wide * 0.4, y - height, x + p.wide * 0.4, y] });
      const box: [number, number, number, number] = [x - p.wide * 0.4, y + p.foot[1] - height * 0.95, x + p.wide * 0.4, y + p.foot[1]];
      const inFront = stageToUV(x, y + p.foot[1] + 46);
      if (p.key) target(p.key, box, inFront, y);
      else this.clickRects.push({ x0: box[0], y0: box[1], x1: box[2], y1: box[3], walk: clampToFloor(this.floor, ...inFront) });
    }
  }

  // =========================================================================
  // Contained rooms (the stores, the closet, the offices): built in stores3d.ts
  // =========================================================================

  /** A way out of a store. The doorway itself is in the store's own painting. */
  private addStoreDoor(to: string, side: 'left' | 'right', pos: [number, number], middle?: number, half = 85): void {
    const [px, y] = uvToStage(...pos);
    const x = middle ?? px;
    this.clickRects.push({ x0: x - half, y0: y - 220, x1: x + half, y1: y, exitTo: to });
    // In a long room, a label only shows near its door, or it would hang at the edge of the screen.
    this.exits.push({ to, side, pos, radius: 0.1, anchor: new THREE.Vector3(x, y - 236, 0), labelWithin: half === 85 ? 0.9 : undefined });
  }

  /** Somebody who stands with their feet at stage (x, y). */
  private addActor(id: string, x: number, y: number, height: number, z: number, key = `c:${id}`, art: string = characters[id].sprite): THREE.Group {
    const ent = this.createSpriteEntity(this.getArtTexture(art), null, height, false);
    ent.group.position.set(x, STAGE_H - y, z);
    this.roomGroup.add(ent.group);
    this.actors.set(key, ent);
    this.ownedBy(key, ent.group);
    ent.mesh.userData.isPerson = true;
    return ent.group;
  }

  private storeKit(): StoreKit {
    return {
      root: this.roomGroup,
      toStage: uvToStage,
      texture: (key) => this.getArtTexture(key),
      backdrop: (key) => void this.addBackdrop(key),
      sprite: (tex, x, y, w, hgt, z) => this.addFlatSprite(tex, x, y, w, hgt, z),
      actor: (id, x, y, height, z) => this.addActor(id, x, y, height, z),
      own: (key, ...objs) => this.ownedBy(key, ...objs),
      phase: this.phase,
      obstacle: ({ u, v }, key) =>
        this.obstacles.push({ key, u: (u[0] + u[1]) / 2, v: (v[0] + v[1]) / 2, ru: (u[1] - u[0]) / 2, rv: (v[1] - v[0]) / 2 }),
      tap: ([x0, y0, x1, y1], targetKey, walk) => this.clickRects.push({ x0, y0, x1, y1, targetKey, walk }),
      target: (key, stand, [x, y], spark, depth) => this.targets.set(key, { key, stand, spark, depth, anchor: new THREE.Vector3(x, y, 0) }),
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
    const step = Math.min(dist, walkStep(du, dv, dt));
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

