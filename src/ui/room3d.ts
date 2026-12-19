import * as THREE from 'three';
import { characters } from '../content/characters';
import { getCachedImage } from '../engine/preloader';
import type { RoomMood, Scene } from '../engine/types';
import { makeLightPoolTexture, makeShadowBlobTexture, makeTorchBeamTexture } from './textures';

export interface RoomTarget3D {
  key: string;
  /** Where Tabby stands in isometric room (u, v) coordinates [0..1]. */
  stand: [number, number];
  /** Stage-space anchor (x, y) where the floating prompt bubble hovers. */
  anchor: THREE.Vector3;
}

export interface RoomExit3D {
  to: string;
  side: 'left' | 'right';
  /** Trigger point in room (u, v) coordinates. */
  pos: [number, number];
  radius: number;
  anchor: THREE.Vector3;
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
}

interface SpriteEntity {
  group: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  idleTex: THREE.Texture;
  walkTex: THREE.Texture | null;
  height: number;
  flipScale: number;
  facing: 1 | -1;
}

const STAGE_W = 1280;
const STAGE_H = 720;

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

const PAPER_BG = 0xf5eedc;
const DINNER_BG = 0xf5d8a4;
const TRATTORIA_DARK_BG = 0x4f5572;

// Walkable floor bounds in (u, v), and the pathfinding grid step.
const U_MIN = 0.1;
const U_MAX = 0.91;
const GRID = 0.02;
const NORMAL_TINT = new THREE.Color(0xffffff);
const DINNER_TINT = new THREE.Color(0xffe7be);
const TRATTORIA_DARK_TINT = new THREE.Color(0x525b84);
const DARK_TINT = new THREE.Color(0x3a4269);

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
 * floor collision, cardstock turning, 5 fps hand-drawn micro-boil, and dynamic
 * lighting overlays (lamp breathe, flashlight beam, blackout, and pink neon).
 */
export class Room3D {
  readonly domElement: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private roomGroup = new THREE.Group();

  private textures = new Map<string, THREE.Texture>();
  private shadowTex = makeShadowBlobTexture();
  private torchTex = makeTorchBeamTexture();
  private pinkGlowTex = makeLightPoolTexture('#eb8aa8');
  private amberGlowTex = makeLightPoolTexture('#eab54a');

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
  private neonGlowMesh: THREE.Mesh | null = null;
  private backdropMat: THREE.MeshBasicMaterial | null = null;
  private backdropTexA: THREE.Texture | null = null;
  private backdropTexB: THREE.Texture | null = null;
  private mood: RoomMood = 'normal';
  private lightsOut = false;
  private neonActive = false;

  // Camera zoom & subtle breathing pan
  private camZoom = 1.0;
  private targetZoom = 1.0;
  private camOffsetX = 0;
  private camOffsetY = 0;

  // Stepped 5 fps hand-drawn micro-boil
  private boilTimer = 0;
  private boilStep = 0;
  private animTime = 0;

  // Player position in normalized room floor (u, v) coordinates [0.08 .. 0.92]
  pos = new THREE.Vector2(0.45, 0.55);
  private moving = false;
  private walkTime = 0;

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

    if (sc.id === 'trattoria') {
      this.buildTrattoria();
      this.pos.set(opts.spawn ? opts.spawn[0] : 0.72, opts.spawn ? opts.spawn[1] : 0.8);
    } else {
      this.buildMallEntrance(opts.showGerald ?? true);
      this.pos.set(opts.spawn ? opts.spawn[0] : 0.36, opts.spawn ? opts.spawn[1] : 0.60);
    }

    // A stand point inside furniture can never be reached: move it to the nearest free spot.
    for (const t of this.targets.values()) t.stand = this.nearestFree(t.stand[0], t.stand[1]);
    for (const e of this.exits) e.pos = this.nearestFree(e.pos[0], e.pos[1]);
    if (!this.isFree(this.pos.x, this.pos.y)) this.pos.set(...this.nearestFree(this.pos.x, this.pos.y));

    // Genuine B3 Tabby paper-cutout standee (full-body with boots, idle + walk stride)
    const idleTex = this.getArtTexture(characters.tabby.sprite);
    const walkTex = characters.tabby.spriteWalk ? this.getArtTexture(characters.tabby.spriteWalk) : null;
    this.tabby = this.createSpriteEntity(idleTex, walkTex, 166, true);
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
    if (this.tabby) {
      this.tabby.group.visible = !isDinner;
      if (mood === 'dark') {
        this.pos.set(0.72, 0.8);
        this.tabby.facing = -1;
        this.tabby.flipScale = -1;
      }
      this.syncEntityTransform(this.tabby, this.pos.x, this.pos.y);
    }
    this.applyLightingState();
  }

  spawnForScene(sceneId: string, fromSide?: 'left' | 'right'): [number, number] {
    if (sceneId === 'trattoria') {
      return fromSide === 'right' ? [0.72, 0.12] : [0.72, 0.8];
    }
    return [0.36, 0.60];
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

  setMoving(isMoving: boolean, dt: number): void {
    this.moving = isMoving;
    if (isMoving) this.walkTime += dt;
  }

  /** Picks clicked hotspot, character, exit, or floor point in 1280×720 stage coordinates. */
  pickAtStage(stageX: number, stageY: number): { targetKey?: string; exitTo?: string; floor?: [number, number] } {
    // Account for camera zoom/pan
    const wx = STAGE_W / 2 + (stageX - STAGE_W / 2) / this.camZoom + this.camOffsetX;
    const wy = STAGE_H / 2 + (stageY - STAGE_H / 2) / this.camZoom + this.camOffsetY;

    // Characters stand in front of everything, then foreground-most rects first
    // (reverse order so foreground props beat background).
    const order = [...this.clickRects].reverse();
    order.sort((a, b) => Number(!!b.targetKey?.startsWith('c:')) - Number(!!a.targetKey?.startsWith('c:')));
    for (const r of order) {
      if (wx >= r.x0 && wx <= r.x1 && wy >= r.y0 && wy <= r.y1) {
        if (r.exitTo) return { exitTo: r.exitTo };
        if (r.targetKey) return { targetKey: r.targetKey };
      }
    }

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

    // 1. Stepped hand-drawn boil: flick between the two illustrated room textures
    //    plus a subtle micro-boil on cutouts (alive, never jittery!)
    if (!reducedMotion) {
      this.boilTimer += dt;
      if (this.boilTimer >= 0.3) {
        this.boilTimer = 0;
        this.boilStep = (this.boilStep + 1) % 2;
        if (this.backdropMat && this.backdropTexA && this.backdropTexB) {
          this.backdropMat.map = this.boilStep === 0 ? this.backdropTexA : this.backdropTexB;
          this.backdropMat.needsUpdate = true;
        }
        const jx = this.boilStep === 0 ? -0.4 : 0.4;
        const jy = this.boilStep === 0 ? 0.3 : -0.3;
        for (const b of this.boilObjects) {
          b.obj.position.x = b.baseX + jx;
          b.obj.position.y = b.baseY + jy;
        }
      }
    }

    // 2. Tabby paper-standee position, depth sort, hop-walk, and 3D cardstock flip!
    if (this.tabby) {
      this.syncEntityTransform(this.tabby, this.pos.x, this.pos.y);

      const targetFlip = this.tabby.facing;
      this.tabby.flipScale += (targetFlip - this.tabby.flipScale) * (reducedMotion ? 1 : Math.min(1, dt * 16));
      if (Math.abs(this.tabby.flipScale) < 0.08) this.tabby.flipScale = targetFlip * 0.08;

      const bob = reducedMotion
        ? 0
        : this.moving
          ? Math.abs(Math.sin(this.walkTime * 11)) * 10
          : Math.sin(this.animTime * 2.5) * 1.6;
      const tilt = reducedMotion
        ? 0
        : this.moving
          ? Math.sin(this.walkTime * 11) * 0.065
          : Math.sin(this.animTime * 1.8) * 0.012;

      this.tabby.mesh.position.y = this.tabby.height / 2 + bob;
      this.tabby.mesh.rotation.z = tilt;
      this.tabby.mesh.scale.x = this.tabby.flipScale;

      const desiredTex = this.moving && this.tabby.walkTex ? this.tabby.walkTex : this.tabby.idleTex;
      if (this.tabby.mat.map !== desiredTex) {
        this.tabby.mat.map = desiredTex;
        this.tabby.mat.needsUpdate = true;
      }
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

    // 5. Riso blush-pink neon glow (subtle normally, dramatic flickering at cliffhanger!)
    if (this.neonGlowMesh) {
      const mat = this.neonGlowMesh.material as THREE.MeshBasicMaterial;
      if (this.neonActive) {
        const flick = !reducedMotion && Math.sin(this.animTime * 19) * Math.sin(this.animTime * 7.3) > 0.65 ? 0.2 : 1.0;
        mat.opacity = 0.85 * flick;
      } else if (this.lightsOut) {
        mat.opacity = 0;
      } else {
        const gentle = reducedMotion ? 1 : 0.85 + Math.sin(this.animTime * 2.2) * 0.15;
        mat.opacity = 0.24 * gentle;
      }
    }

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
    this.neonGlowMesh = null;
    this.backdropMat = null;
    this.backdropTexA = null;
    this.backdropTexB = null;
  }

  // =========================================================================
  // 2.5D Illustrated Plane & Depth-Sorted Cutout Helpers
  // =========================================================================

  private addBackdrop(artKeyA: string, artKeyB?: string): void {
    const texA = this.getArtTexture(artKeyA);
    const texB = artKeyB ? this.getArtTexture(artKeyB) : null;
    const mat = new THREE.MeshBasicMaterial({ map: texA });
    this.tintableMats.push(mat);
    this.backdropMat = mat;
    this.backdropTexA = texA;
    this.backdropTexB = texB;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(STAGE_W, STAGE_H), mat);
    mesh.position.set(STAGE_W / 2, STAGE_H / 2, -50);
    this.roomGroup.add(mesh);
  }

  private createSpriteEntity(
    idleTex: THREE.Texture,
    walkTex: THREE.Texture | null,
    height: number,
    withShadow: boolean,
  ): SpriteEntity {
    const group = new THREE.Group();
    const img = idleTex.image as HTMLImageElement | undefined;
    const aspect = img && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 0.78;
    const width = height * aspect;

    if (withShadow) {
      const shadowMat = new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.45, depthWrite: false });
      this.tintableMats.push(shadowMat);
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(width * 0.76, width * 0.24),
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

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    mesh.position.set(0, height / 2, 0);
    group.add(mesh);

    return { group, mesh, mat, idleTex, walkTex, height, flipScale: 1, facing: 1 };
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
    obstacle?: [number, number];
    targetKey?: string;
    boil?: boolean;
  }): [number, number] {
    const tex = this.getArtTexture(opts.artKey);
    const ent = this.createSpriteEntity(tex, null, opts.height, true);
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
    if (opts.targetKey) {
      const img = tex.image as HTMLImageElement | undefined;
      const w = opts.height * (img && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1.0);
      this.clickRects.push({
        x0: sx - w * 0.45,
        y0: sy - opts.height * 0.92,
        x1: sx + w * 0.45,
        y1: sy,
        targetKey: opts.targetKey,
      });
    }
    return [sx, sy];
  }

  // =========================================================================
  // Scene 1: La Dolce Notte (Real B3 Illustrated Trattoria + Depth-Sorted Tables!)
  // =========================================================================

  private buildTrattoria(): void {
    this.addBackdrop('bg.trattoria', 'bg.trattoria.b');

    // Warm golden glow over the window sunbeams on the floor (on during dinner, off in dark mode)
    const winGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(460, 220),
      new THREE.MeshBasicMaterial({ map: this.amberGlowTex, transparent: true, opacity: 0.28, depthWrite: false }),
    );
    winGlow.position.set(tx(490), STAGE_H - ty(465), -2);
    this.roomGroup.add(winGlow);
    this.warmGlows.push({ mesh: winGlow, baseOpacity: 0.28 });

    // --- Three real B3 depth-sorted dining tables (Tabby walks behind AND in front of all 3!) ---
    // Center table (with candle, receipt & phone — Tabby woke up under this one!)
    const isDinner = this.mood === 'dinner';
    const [cTx, cTy] = this.addForegroundProp({
      artKey: 'prop.table-clues',
      u: 0.64,
      v: 0.70,
      height: 175,
      obstacle: [0.11, 0.11],
      targetKey: 'h:tablecloth',
    });
    // Grab the empty table group we just added so we can swap it cleanly for the 4-seat dinner table during cold open
    this.emptyTableObj = this.roomGroup.children[this.roomGroup.children.length - 1];
    this.emptyTableObj.visible = !isDinner;

    this.targets.set('h:tablecloth', {
      key: 'h:tablecloth',
      stand: [0.66, 0.8],
      anchor: new THREE.Vector3(cTx, cTy - 178, 0),
    });

    // --- Layered 4-seat Dinner Club table (visible ONLY during the warm 'dinner' cold open!) ---
    const tableZ = cTy * 0.05;
    const addDinnerLayer = (artKey: string, sx: number, sy: number, height: number, z: number, animate = false): SpriteEntity => {
      const tex = this.getArtTexture(artKey);
      const ent = this.createSpriteEntity(tex, null, height, false);
      ent.group.position.set(sx, STAGE_H - sy, z);
      ent.group.visible = isDinner;
      this.roomGroup.add(ent.group);
      this.dinnerOnlyObjs.push(ent.group);
      if (animate) this.dinnerActors.push(ent);
      return ent;
    };

    // 1. Back-left & back-right wooden chair backrests (behind Roz & Bea)
    addDinnerLayer('prop.table-dinner-back', cTx, cTy, 175, tableZ - 0.8);
    // 2. Roz (sitting in back-left chair) & Bea (sitting in back-right chair), tucked cleanly behind the tabletop!
    addDinnerLayer('sprite.roz', cTx - 48, cTy - 104, 114, tableZ - 0.4, true);
    addDinnerLayer('sprite.bea', cTx + 38, cTy - 100, 98, tableZ - 0.4, true);
    // 3. Checkered tabletop + lit candle + front-right chair (in front of Roz & Bea!)
    addDinnerLayer('prop.table-dinner-top', cTx, cTy, 175, tableZ);
    // 4. Front-left wooden chair + seated Tabby (left) & seated Dot (right) facing across the table!
    addDinnerLayer('prop.chair-front-left', cTx - 82, cTy + 4, 114, tableZ + 0.2);
    addDinnerLayer('sprite.tabby.seated', cTx - 64, cTy - 24, 108, tableZ + 0.5, true);
    addDinnerLayer('sprite.dot', cTx + 64, cTy - 24, 96, tableZ + 0.5, true);

    // Extra warm golden candlelight pools around the dining tables during the warm dinner cold open!
    const tableGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(540, 340),
      new THREE.MeshBasicMaterial({ map: this.amberGlowTex, transparent: true, opacity: 0.46, depthWrite: false }),
    );
    tableGlow.position.set(cTx, STAGE_H - (cTy - 92), tableZ + 0.1);
    this.roomGroup.add(tableGlow);
    this.dinnerGlows.push({ mesh: tableGlow, baseOpacity: 0.46 });

    const roomWarmth = new THREE.Mesh(
      new THREE.PlaneGeometry(1080, 600),
      new THREE.MeshBasicMaterial({ map: this.amberGlowTex, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    roomWarmth.position.set(STAGE_W / 2, STAGE_H / 2 + 20, -1.5);
    this.roomGroup.add(roomWarmth);
    this.dinnerGlows.push({ mesh: roomWarmth, baseOpacity: 0.22 });

    // Specific click regions for The Bill (center-left of table top) & My Phone (upper-right of table top)
    this.clickRects.push({ x0: cTx - 22, y0: cTy - 135, x1: cTx + 28, y1: cTy - 88, targetKey: 'h:bill' });
    this.targets.set('h:bill', {
      key: 'h:bill',
      stand: [0.54, 0.8],
      anchor: new THREE.Vector3(cTx - 10, cTy - 155, 0),
    });

    this.clickRects.push({ x0: cTx + 28, y0: cTy - 150, x1: cTx + 76, y1: cTy - 104, targetKey: 'h:phone' });
    this.targets.set('h:phone', {
      key: 'h:phone',
      stand: [0.77, 0.7],
      anchor: new THREE.Vector3(cTx + 44, cTy - 160, 0),
    });

    // Front-left dining table (candle)
    this.addForegroundProp({
      artKey: 'prop.table-candle',
      u: 0.24,
      v: 0.72,
      height: 164,
      obstacle: [0.09, 0.09],
    });

    // Right dining table (salt & pepper)
    this.addForegroundProp({
      artKey: 'prop.table-shakers',
      u: 0.82,
      v: 0.42,
      height: 164,
      obstacle: [0.09, 0.09],
    });

    // --- Background wall props baked cleanly into the widened B3 room plate ---
    // Host podium & closing checklist (back corner)
    this.obstacles.push({ u: 0.18, v: 0.18, ru: 0.06, rv: 0.06 });
    this.clickRects.push({ x0: tx(600), y0: ty(270), x1: tx(682), y1: ty(400), targetKey: 'h:checklist' });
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
      stand: [0.14, 0.42],
      anchor: new THREE.Vector3(tx(460), ty(210), 0),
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

    // Subtle animated warm golden glow pulsing over the B3 corner floor lamp pool
    const lampGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(310, 265),
      new THREE.MeshBasicMaterial({ map: this.amberGlowTex, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    lampGlow.position.set(tx(568), STAGE_H - ty(345), -2);
    this.roomGroup.add(lampGlow);
    this.warmGlows.push({ mesh: lampGlow, baseOpacity: 0.22 });

    // Dynamic blush-pink neon glow pouring out of the Trattoria doorway (blazes at cliffhanger!)
    this.neonGlowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 245),
      new THREE.MeshBasicMaterial({ map: this.pinkGlowTex, transparent: true, opacity: 0.24, depthWrite: false }),
    );
    this.neonGlowMesh.position.set(tx(428), STAGE_H - ty(455), -1);
    this.roomGroup.add(this.neonGlowMesh);

    // --- Real B3 Depth-Sorted Foreground Cutout Props ---
    // Wooden mall bench (exact B3 position along bottom-right edge — open lane for Gerald's torch!)
    this.addForegroundProp({
      artKey: 'prop.mall-bench',
      u: 0.87,
      v: 0.68,
      height: 128,
      obstacle: [0.08, 0.14],
    });

    // Front potted palm (near bottom corner — clear of Tabby's spawn!)
    const [pX, pY] = this.addForegroundProp({
      artKey: 'prop.mall-palm',
      u: 0.66,
      v: 0.90,
      height: 98,
      obstacle: [0.06, 0.06],
      targetKey: 'h:palm',
    });
    // Also allow clicking the left potted palm baked against the left wall!
    this.clickRects.push({ x0: tx(274), y0: ty(332), x1: tx(392), y1: ty(505), targetKey: 'h:palm' });
    this.targets.set('h:palm', {
      key: 'h:palm',
      stand: [0.46, 0.78],
      anchor: new THREE.Vector3(pX, pY - 130, 0),
    });

    // --- Gerald (full-body B3 sleepy basset hound paper standee with boots + flashlight beam!) ---
    const geraldU = 0.50;
    const geraldV = 0.36;
    const geraldTex = this.getArtTexture(characters.gerald.sprite);
    const gerald = this.createSpriteEntity(geraldTex, null, 198, true);
    const [gX, gY] = this.syncEntityTransform(gerald, geraldU, geraldV);
    gerald.group.visible = showGerald;
    this.roomGroup.add(gerald.group);
    this.actors.set('gerald', gerald);

    // Gerald's warm golden stippled crayon flashlight beam shining down-right toward the bench!
    const torchBeam = new THREE.Mesh(
      new THREE.PlaneGeometry(185, 95),
      new THREE.MeshBasicMaterial({ map: this.torchTex, transparent: true, opacity: 0.72, depthWrite: false }),
    );
    torchBeam.position.set(gX + 112, STAGE_H - (gY - 22), -0.5);
    torchBeam.rotation.z = -0.35;
    torchBeam.visible = showGerald;
    this.roomGroup.add(torchBeam);
    this.warmGlows.push({ mesh: torchBeam, baseOpacity: 0.72 });

    this.obstacles.push({ u: geraldU - 0.03, v: geraldV - 0.03, ru: 0.05, rv: 0.05 });
    this.clickRects.push({ x0: gX - 58, y0: gY - 196, x1: gX + 64, y1: gY, targetKey: 'c:gerald' });
    this.targets.set('c:gerald', {
      key: 'c:gerald',
      stand: [geraldU - 0.14, geraldV + 0.16],
      anchor: new THREE.Vector3(gX, gY - 204, 0),
    });

    // --- Background Mall Wall Props ---
    // Corrugated security shutters + STARLIGHT MALL entrance
    this.clickRects.push({ x0: tx(694), y0: ty(210), x1: tx(936), y1: ty(452), targetKey: 'h:shutters' });
    this.targets.set('h:shutters', {
      key: 'h:shutters',
      stand: [0.54, 0.14],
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
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
