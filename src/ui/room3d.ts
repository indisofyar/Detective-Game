import * as THREE from 'three';
import { characters } from '../content/characters';
import { getStickerCanvas } from '../engine/preloader';
import type { Scene } from '../engine/types';
import {
  makeCheckeredFloorTexture,
  makeClockTexture,
  makeCrayonWallTexture,
  makeGinghamTexture,
  makeKeypadTexture,
  makeLightPoolTexture,
  makePaintingTexture,
  makeShadowBlobTexture,
  makeShutterTexture,
  makeSignTexture,
  makeWoodTexture,
} from './textures';

export interface RoomTarget3D {
  key: string;
  /** Where Tabby stands in XZ to interact. */
  stand: [number, number];
  /** World-space point where the floating prompt bubble anchors. */
  anchor: THREE.Vector3;
}

export interface RoomExit3D {
  to: string;
  side: 'left' | 'right';
  pos: [number, number];
  radius: number;
  anchor: THREE.Vector3;
}

interface Obstacle {
  x: number;
  z: number;
  rx: number;
  rz: number;
}

interface Standee {
  group: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  idleTex: THREE.CanvasTexture | null;
  walkTex: THREE.CanvasTexture | null;
  flipScale: number;
  facing: 1 | -1;
}

const STAGE_W = 1280;
const STAGE_H = 720;
const FRUSTUM_SIZE = 10.6;
const ISO_RIGHT = new THREE.Vector2(Math.SQRT1_2, -Math.SQRT1_2);
const ISO_UP = new THREE.Vector2(-Math.SQRT1_2, -Math.SQRT1_2);

const INK_COLOR = 0x312a42;
const PAPER_BG = 0xf5ecdc;

/**
 * Three.js 3/4 isometric paper-cutout diorama renderer in the B3 crayon/gouache style.
 * Owns the WebGL canvas, 3D room architecture, obstacle collisions, 2D paper-cutout
 * standees, dynamic lighting (including blackout + neon cliffhanger), and 5 fps line boil.
 */
export class Room3D {
  readonly domElement: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private roomGroup = new THREE.Group();
  private boilGroups: THREE.Object3D[] = [];
  private clickableMeshes: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private bounds = { minX: -4.4, maxX: 4.4, minZ: -3.4, maxZ: 3.4 };
  private obstacles: Obstacle[] = [];
  private targets = new Map<string, RoomTarget3D>();
  private exits: RoomExit3D[] = [];

  private tabby!: Standee;
  private actors = new Map<string, Standee>();
  private shadowTex = makeShadowBlobTexture();

  // Dynamic lights & animated props
  private ambientLight!: THREE.AmbientLight;
  private dirLight!: THREE.DirectionalLight;
  private warmLights: { light: THREE.PointLight; base: number }[] = [];
  private candleFlames: THREE.Mesh[] = [];
  private neonLight: THREE.PointLight | null = null;
  private neonPoolMesh: THREE.Mesh | null = null;
  private lampPoolMeshes: THREE.Mesh[] = [];
  private lightsOut = false;
  private neonActive = false;

  // Camera follow & zoom
  private camCenter = new THREE.Vector3(0, 0.5, 0);
  private camZoom = 1.0;
  private targetZoom = 1.0;

  // Stepped 5 fps hand-drawn boil state
  private boilTimer = 0;
  private boilStep = 0;
  private animTime = 0;

  // Player world XZ
  pos = new THREE.Vector2(0, 0.6);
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

    const aspect = STAGE_W / STAGE_H;
    this.camera = new THREE.OrthographicCamera(
      (-FRUSTUM_SIZE * aspect) / 2,
      (FRUSTUM_SIZE * aspect) / 2,
      FRUSTUM_SIZE / 2,
      -FRUSTUM_SIZE / 2,
      0.1,
      100,
    );
    this.updateCameraPose(true);

    this.scene.add(this.roomGroup);

    this.ambientLight = new THREE.AmbientLight(0xfff6e6, 1.05);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xffe6b8, 0.55);
    this.dirLight.position.set(8, 16, 10);
    this.scene.add(this.dirLight);
  }

  /** Builds the 3D diorama for the given scene id. */
  loadScene(sc: Scene, opts: { spawn?: [number, number]; lightsOut?: boolean; showGerald?: boolean } = {}): void {
    this.clearRoom();
    this.lightsOut = !!opts.lightsOut;
    this.neonActive = false;

    if (sc.id === 'trattoria') {
      this.buildTrattoria();
      this.pos.set(opts.spawn ? opts.spawn[0] : 0.2, opts.spawn ? opts.spawn[1] : 1.05);
    } else {
      this.buildMallEntrance(opts.showGerald ?? true);
      this.pos.set(opts.spawn ? opts.spawn[0] : -3.2, opts.spawn ? opts.spawn[1] : 0.6);
    }

    this.tabby = this.createStandee(characters.tabby.sprite, characters.tabby.spriteWalk, 2.05);
    this.tabby.group.position.set(this.pos.x, 0, this.pos.y);
    this.roomGroup.add(this.tabby.group);

    this.applyLightingState();
    this.updateCameraPose(true);
  }

  /** Maps a scene's legacy 2D spawn/exit coordinate into sensible 3D XZ spawn. */
  spawnForScene(sceneId: string, fromSide?: 'left' | 'right'): [number, number] {
    if (sceneId === 'trattoria') {
      return fromSide === 'right' ? [3.6, -1.2] : [0.2, 1.05];
    }
    return [-3.2, 0.6];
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
    if (out) {
      const gerald = this.actors.get('gerald');
      if (gerald) gerald.group.visible = false;
    }
    this.applyLightingState();
  }

  setNeonFlicker(active: boolean): void {
    this.neonActive = active;
    this.applyLightingState();
  }

  /** Moves Tabby by a screen-space direction vector (dx right, dy down) with collision sliding. */
  moveByScreenDir(screenDx: number, screenDy: number, speed: number, dt: number): void {
    // Convert screen axes to isometric XZ axes:
    // screen right (+X) -> ISO_RIGHT (+1, -1)
    // screen down  (+Y) -> -ISO_UP   (+1, +1)
    const wx = screenDx * ISO_RIGHT.x - screenDy * ISO_UP.x;
    const wz = screenDx * ISO_RIGHT.y - screenDy * ISO_UP.y;
    const len = Math.hypot(wx, wz) || 1;
    this.moveByWorldDelta((wx / len) * speed * dt, (wz / len) * speed * dt);
    if (Math.abs(screenDx) > 0.08) this.tabby.facing = screenDx < 0 ? -1 : 1;
  }

  moveByWorldDelta(dx: number, dz: number): void {
    const nextX = clamp(this.pos.x + dx, this.bounds.minX, this.bounds.maxX);
    if (!this.collides(nextX, this.pos.y)) this.pos.x = nextX;
    const nextZ = clamp(this.pos.y + dz, this.bounds.minZ, this.bounds.maxZ);
    if (!this.collides(this.pos.x, nextZ)) this.pos.y = nextZ;
  }

  faceToward(worldX: number, worldZ: number): void {
    // Determine whether target is to the left or right in screen space
    const dx = worldX - this.pos.x;
    const dz = worldZ - this.pos.y;
    const screenSide = dx * ISO_RIGHT.x + dz * ISO_RIGHT.y;
    if (Math.abs(screenSide) > 0.05) this.tabby.facing = screenSide < 0 ? -1 : 1;
  }

  setMoving(isMoving: boolean, dt: number): void {
    this.moving = isMoving;
    if (isMoving) this.walkTime += dt;
  }

  /** Raycasts a stage-space click (0..1280, 0..720) against clickable props, actors, exits, or the floor. */
  pickAtStage(stageX: number, stageY: number): { targetKey?: string; exitTo?: string; floor?: [number, number] } {
    const ndc = new THREE.Vector2((stageX / STAGE_W) * 2 - 1, -(stageY / STAGE_H) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);

    const hits = this.raycaster.intersectObjects(this.clickableMeshes, true);
    for (const hit of hits) {
      let obj: THREE.Object3D | null = hit.object;
      while (obj) {
        if (obj.userData?.exitTo) return { exitTo: obj.userData.exitTo as string };
        if (obj.userData?.targetKey) return { targetKey: obj.userData.targetKey as string };
        obj = obj.parent;
      }
    }

    const pt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.floorPlane, pt)) {
      return {
        floor: [
          clamp(pt.x, this.bounds.minX, this.bounds.maxX),
          clamp(pt.z, this.bounds.minZ, this.bounds.maxZ),
        ],
      };
    }
    return {};
  }

  /** Projects a 3D world point to 1280×720 stage pixel coordinates. */
  projectToStage(v: THREE.Vector3): [number, number] {
    const p = v.clone().project(this.camera);
    return [(p.x * 0.5 + 0.5) * STAGE_W, (-p.y * 0.5 + 0.5) * STAGE_H];
  }

  /** Advances animations, 5 fps hand-drawn line boil, lighting pulse, and renders a frame. */
  render(dt: number, reducedMotion: boolean): void {
    this.animTime += dt;

    // 1. Stepped 5 fps hand-drawn line boil
    if (!reducedMotion) {
      this.boilTimer += dt;
      if (this.boilTimer >= 0.2) {
        this.boilTimer = 0;
        this.boilStep = (this.boilStep + 1) % 3;
        const jx = (this.boilStep - 1) * 0.008;
        const jy = ((this.boilStep % 2) - 0.5) * 0.008;
        for (const g of this.boilGroups) {
          g.position.x = (g.userData.baseX ?? 0) + jx;
          g.position.y = (g.userData.baseY ?? 0) + jy;
        }
      }
    }

    // 2. Tabby paper-standee hop, idle bob, and 3D cardstock flip
    if (this.tabby) {
      this.tabby.group.position.x = this.pos.x;
      this.tabby.group.position.z = this.pos.y;

      const targetFlip = this.tabby.facing;
      this.tabby.flipScale += (targetFlip - this.tabby.flipScale) * (reducedMotion ? 1 : Math.min(1, dt * 16));
      if (Math.abs(this.tabby.flipScale) < 0.08) this.tabby.flipScale = targetFlip * 0.08;

      const bob = reducedMotion
        ? 0
        : this.moving
          ? Math.abs(Math.sin(this.walkTime * 11)) * 0.16
          : Math.sin(this.animTime * 2.5) * 0.025;
      const tilt = reducedMotion
        ? 0
        : this.moving
          ? Math.sin(this.walkTime * 11) * 0.07
          : Math.sin(this.animTime * 1.8) * 0.015;

      this.tabby.mesh.position.y = this.tabby.mesh.userData.baseH / 2 + bob;
      this.tabby.mesh.rotation.z = tilt;
      this.tabby.mesh.scale.x = this.tabby.flipScale;

      const desiredTex = this.moving && this.tabby.walkTex ? this.tabby.walkTex : this.tabby.idleTex;
      if (desiredTex && this.tabby.mat.map !== desiredTex) {
        this.tabby.mat.map = desiredTex;
        this.tabby.mat.needsUpdate = true;
      }
    }

    // 3. Gerald subtle idle breathe
    if (!reducedMotion) {
      for (const actor of this.actors.values()) {
        if (!actor.group.visible) continue;
        actor.mesh.position.y = actor.mesh.userData.baseH / 2 + Math.sin(this.animTime * 2.0 + 1.1) * 0.022;
        actor.mesh.rotation.z = Math.sin(this.animTime * 1.3) * 0.012;
      }
    }

    // 4. Organic warm lamp & candle flicker
    if (!this.lightsOut) {
      const pulse = reducedMotion ? 1 : 0.94 + Math.sin(this.animTime * 3.1) * 0.06 + Math.sin(this.animTime * 7.4) * 0.025;
      for (const wl of this.warmLights) wl.light.intensity = wl.base * pulse;
      for (let i = 0; i < this.candleFlames.length; i++) {
        const f = this.candleFlames[i];
        const s = reducedMotion ? 1 : 0.92 + Math.sin(this.animTime * 8.5 + i * 2) * 0.14;
        f.scale.set(s, 0.9 + Math.cos(this.animTime * 6.8 + i) * 0.15, s);
      }
    }

    // 5. Riso-pink neon doorway flicker (subtle normally, dramatic at cliffhanger)
    if (this.neonLight && this.neonPoolMesh) {
      const mat = this.neonPoolMesh.material as THREE.MeshBasicMaterial;
      if (this.neonActive) {
        const flick = !reducedMotion && Math.sin(this.animTime * 19) * Math.sin(this.animTime * 7.3) > 0.68 ? 0.3 : 1.0;
        this.neonLight.intensity = 3.2 * flick;
        mat.opacity = 0.78 * flick;
      } else if (this.lightsOut) {
        this.neonLight.intensity = 0;
        mat.opacity = 0;
      } else {
        const gentle = reducedMotion ? 1 : 0.9 + Math.sin(this.animTime * 2.4) * 0.1;
        this.neonLight.intensity = 1.2 * gentle;
        mat.opacity = 0.52 * gentle;
      }
    }

    // 6. Camera gentle follow & zoom
    this.updateCameraPose(reducedMotion);
    this.renderer.render(this.scene, this.camera);
  }

  private updateCameraPose(instant: boolean): void {
    const goalX = clamp(this.pos.x * 0.35, -1.6, 1.6);
    const goalZ = clamp(this.pos.y * 0.35, -1.4, 1.4);
    const k = instant ? 1 : 0.08;
    this.camCenter.x += (goalX - this.camCenter.x) * k;
    this.camCenter.z += (goalZ - this.camCenter.z) * k;
    this.camZoom += (this.targetZoom - this.camZoom) * k;

    this.camera.zoom = this.camZoom;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(this.camCenter.x + 14, 12.2, this.camCenter.z + 14);
    this.camera.lookAt(this.camCenter.x, 0.8, this.camCenter.z);
  }

  private applyLightingState(): void {
    if (this.lightsOut) {
      this.renderer.setClearColor(0x1f243b, 1);
      this.ambientLight.color.setHex(0x6e7aa8);
      this.ambientLight.intensity = 0.34;
      this.dirLight.intensity = 0.06;
      for (const wl of this.warmLights) wl.light.intensity = 0;
      for (const p of this.lampPoolMeshes) p.visible = false;
    } else {
      this.renderer.setClearColor(PAPER_BG, 1);
      this.ambientLight.color.setHex(0xfff5e4);
      this.ambientLight.intensity = 1.1;
      this.dirLight.intensity = 0.52;
      for (const wl of this.warmLights) wl.light.intensity = wl.base;
      for (const p of this.lampPoolMeshes) p.visible = true;
    }
  }

  private collides(x: number, z: number): boolean {
    const r = 0.42;
    for (const o of this.obstacles) {
      if (Math.abs(x - o.x) < o.rx + r && Math.abs(z - o.z) < o.rz + r) return true;
    }
    return false;
  }

  private clearRoom(): void {
    while (this.roomGroup.children.length) {
      const child = this.roomGroup.children[0];
      this.roomGroup.remove(child);
    }
    this.boilGroups = [];
    this.clickableMeshes = [];
    this.obstacles = [];
    this.targets.clear();
    this.exits = [];
    this.actors.clear();
    this.warmLights = [];
    this.candleFlames = [];
    this.lampPoolMeshes = [];
    this.neonLight = null;
    this.neonPoolMesh = null;
  }

  // =========================================================================
  // Helpers for hand-drawn B3 geometry
  // =========================================================================

  private addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    pos: [number, number, number],
    opts?: { outline?: boolean; targetKey?: string; exitTo?: string; boil?: boolean },
  ): THREE.Mesh {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    parent.add(mesh);

    if (opts?.outline !== false) {
      const edges = new THREE.EdgesGeometry(geo);
      const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: INK_COLOR }));
      line.userData.baseX = 0;
      line.userData.baseY = 0;
      mesh.add(line);
      if (opts?.boil !== false) this.boilGroups.push(line);
    }
    if (opts?.targetKey) {
      mesh.userData.targetKey = opts.targetKey;
      this.clickableMeshes.push(mesh);
    }
    if (opts?.exitTo) {
      mesh.userData.exitTo = opts.exitTo;
      this.clickableMeshes.push(mesh);
    }
    return mesh;
  }

  private createStandee(idleKey: string, walkKey: string | undefined, height: number, targetKey?: string): Standee {
    const group = new THREE.Group();

    const makeTex = (key: string | undefined): THREE.CanvasTexture | null => {
      if (!key) return null;
      const canvas = getStickerCanvas(key);
      if (!canvas) return null;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      return tex;
    };

    const idleTex = makeTex(idleKey);
    const walkTex = makeTex(walkKey);
    const aspect = idleTex ? idleTex.image.width / idleTex.image.height : 0.55;
    const width = height * aspect;

    // Soft indigo crayon shadow on the floor
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.92, width * 0.48),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    const mat = new THREE.MeshBasicMaterial({
      map: idleTex,
      transparent: true,
      alphaTest: 0.12,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    mesh.position.y = height / 2;
    mesh.rotation.y = Math.PI / 4; // face isometric camera
    mesh.userData.baseH = height;
    if (targetKey) {
      mesh.userData.targetKey = targetKey;
      this.clickableMeshes.push(mesh);
    }
    group.add(mesh);

    return { group, mesh, mat, idleTex, walkTex, flipScale: 1, facing: 1 };
  }

  /** Builds the shared B3 torn-paper cutaway diorama shell (cream paper base + corner walls). */
  private buildShell(opts: {
    w: number;
    d: number;
    h: number;
    floorTex: THREE.CanvasTexture;
    leftWallTex: THREE.CanvasTexture;
    rightWallTex: THREE.CanvasTexture;
  }): void {
    const { w, d, h } = opts;
    this.bounds = { minX: -w / 2 + 0.65, maxX: w / 2 - 0.65, minZ: -d / 2 + 0.65, maxZ: d / 2 - 0.65 };

    // Cream hand-cut paper island base underneath the diorama
    const islandMat = new THREE.MeshBasicMaterial({ color: 0xfbf5e8 });
    this.addBox(this.roomGroup, w + 0.65, 0.18, d + 0.65, islandMat, [0, -0.15, 0], { outline: true, boil: false });

    // Soft drop shadow under paper island
    const baseShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 1.4, d + 1.4),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    baseShadow.rotation.x = -Math.PI / 2;
    baseShadow.position.set(0.25, -0.25, 0.25);
    this.roomGroup.add(baseShadow);

    // Floor slab
    const floorMat = new THREE.MeshLambertMaterial({ map: opts.floorTex });
    this.addBox(this.roomGroup, w, 0.12, d, floorMat, [0, -0.06, 0], { boil: false });

    const wallThick = 0.24;
    // Back-left wall (x = -w/2)
    const leftMat = new THREE.MeshLambertMaterial({ map: opts.leftWallTex });
    this.addBox(this.roomGroup, wallThick, h, d + wallThick, leftMat, [-w / 2 - wallThick / 2, h / 2, -wallThick / 2], { boil: false });

    // Back-right wall (z = -d/2)
    const rightMat = new THREE.MeshLambertMaterial({ map: opts.rightWallTex });
    this.addBox(this.roomGroup, w + wallThick, h, wallThick, rightMat, [-wallThick / 2, h / 2, -d / 2 - wallThick / 2], { boil: false });
  }

  // =========================================================================
  // Scene 1: La Dolce Notte (Trattoria)
  // =========================================================================

  private buildTrattoria(): void {
    const W = 10.4;
    const D = 8.4;
    const H = 3.7;

    this.buildShell({
      w: W,
      d: D,
      h: H,
      floorTex: makeCheckeredFloorTexture({
        light: '#f7efe0',
        dark: '#b9b5c4',
        accent: '#e09680',
        tiles: 4,
        seed: 12,
      }),
      leftWallTex: makeCrayonWallTexture({ base: '#e5ddd0', shade: '#474361', wainscot: '#75666e', seed: 14 }),
      rightWallTex: makeCrayonWallTexture({ base: '#efe7d8', shade: '#474361', wainscot: '#83737a', seed: 27 }),
    });

    const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodTexture('#7c6763', '#312a42', 17) });
    const clothMat = new THREE.MeshLambertMaterial({ map: makeGinghamTexture('#d96342', '#fbf5e8') });
    const amberPoolTex = makeLightPoolTexture('#eab445');

    // --- Two glowing arched windows on the back-left wall (x = -W/2) ---
    const windowMat = new THREE.MeshBasicMaterial({ color: 0xf4c96b });
    for (const wz of [-1.7, 1.5]) {
      const win = this.addBox(this.roomGroup, 0.12, 2.0, 1.75, windowMat, [-W / 2 + 0.04, 2.05, wz], { targetKey: 'h:windows' });
      // Window mullions
      this.addBox(this.roomGroup, 0.16, 2.0, 0.08, woodMat, [-W / 2 + 0.06, 2.05, wz], { outline: false });
      this.addBox(this.roomGroup, 0.16, 0.08, 1.75, woodMat, [-W / 2 + 0.06, 2.05, wz], { outline: false });
      // Warm light pool spilling on floor
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 2.2),
        new THREE.MeshBasicMaterial({ map: amberPoolTex, transparent: true, opacity: 0.42, depthWrite: false }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(-W / 2 + 1.8, 0.015, wz);
      this.roomGroup.add(pool);
      this.lampPoolMeshes.push(pool);
      win.userData.targetKey = 'h:windows';
    }
    this.targets.set('h:windows', {
      key: 'h:windows',
      stand: [-3.6, 0.2],
      anchor: new THREE.Vector3(-W / 2 + 0.3, 2.6, 0.0),
    });

    // Warm window point light
    const winLight = new THREE.PointLight(0xffcf70, 1.4, 14);
    winLight.position.set(-3.2, 2.6, 0);
    this.roomGroup.add(winLight);
    this.warmLights.push({ light: winLight, base: 1.4 });

    // --- Three cozy dining tables (walkable all around!) ---
    const addTable = (x: number, z: number, withClues: boolean) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const tKey = withClues ? 'h:tablecloth' : undefined;
      // Tablecloth body
      this.addBox(g, 1.55, 0.82, 1.55, clothMat, [0, 0.46, 0], { targetKey: tKey });
      // Two tucked wooden chairs
      this.addBox(g, 0.45, 0.45, 0.45, woodMat, [-1.02, 0.24, 0], { outline: true });
      this.addBox(g, 0.1, 0.55, 0.45, woodMat, [-1.2, 0.68, 0], { outline: true });
      this.addBox(g, 0.45, 0.45, 0.45, woodMat, [1.02, 0.24, 0], { outline: true });
      this.addBox(g, 0.1, 0.55, 0.45, woodMat, [1.2, 0.68, 0], { outline: true });

      // Candlestick + gentle flame
      this.addBox(g, 0.12, 0.32, 0.12, new THREE.MeshLambertMaterial({ color: 0xfbf5e8 }), [0, 1.03, 0], { outline: true });
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.16, 6),
        new THREE.MeshBasicMaterial({ color: 0xeab445 }),
      );
      flame.position.set(0, 1.26, 0);
      g.add(flame);
      this.candleFlames.push(flame);

      if (withClues) {
        // The bill (white receipt on saucer)
        const billMat = new THREE.MeshBasicMaterial({ color: 0xfffdf7 });
        this.addBox(g, 0.42, 0.04, 0.34, billMat, [-0.42, 0.9, 0.36], { targetKey: 'h:bill' });
        this.targets.set('h:bill', {
          key: 'h:bill',
          stand: [x - 0.5, z + 1.45],
          anchor: new THREE.Vector3(x - 0.42, 1.25, z + 0.36),
        });

        // Tabby's phone (small glowing screen on corner of table)
        const phoneMat = new THREE.MeshBasicMaterial({ color: 0x9ec4d6 });
        this.addBox(g, 0.24, 0.04, 0.38, phoneMat, [0.44, 0.9, 0.34], { targetKey: 'h:phone' });
        this.targets.set('h:phone', {
          key: 'h:phone',
          stand: [x + 0.55, z + 1.45],
          anchor: new THREE.Vector3(x + 0.44, 1.25, z + 0.34),
        });

        this.targets.set('h:tablecloth', {
          key: 'h:tablecloth',
          stand: [x, z + 1.5],
          anchor: new THREE.Vector3(x, 1.45, z),
        });
      }

      this.roomGroup.add(g);
      this.obstacles.push({ x, z, rx: 1.12, rz: 0.92 });
    };

    addTable(-0.1, -0.35, true);   // Center table (Tabby woke up under here!)
    addTable(-2.7, 1.9, false);    // Front-left table
    addTable(2.6, 1.35, false);    // Front-right table

    // --- Host podium with closing checklist ---
    const podiumX = -3.4;
    const podiumZ = -2.6;
    this.addBox(this.roomGroup, 0.9, 1.25, 0.78, woodMat, [podiumX, 0.64, podiumZ], { targetKey: 'h:checklist' });
    this.addBox(
      this.roomGroup,
      0.56,
      0.06,
      0.46,
      new THREE.MeshBasicMaterial({ color: 0xfbf5e8 }),
      [podiumX, 1.31, podiumZ],
      { targetKey: 'h:checklist' },
    );
    this.obstacles.push({ x: podiumX, z: podiumZ, rx: 0.55, rz: 0.5 });
    this.targets.set('h:checklist', {
      key: 'h:checklist',
      stand: [podiumX + 0.7, podiumZ + 1.05],
      anchor: new THREE.Vector3(podiumX, 1.85, podiumZ),
    });

    // --- Back-right wall props (z = -D/2): Sign, Clock, Paintings, Exit door ---
    const signTex = makeSignTexture('La Dolce Notte', { bg: '#fbf5e8', ink: '#312a42', border: '#d96342', size: 54 });
    this.addBox(this.roomGroup, 2.7, 0.72, 0.12, new THREE.MeshBasicMaterial({ map: signTex }), [-1.6, 2.75, -D / 2 + 0.06]);

    // Wall clock (2:00)
    const clockMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.12, 20),
      [
        new THREE.MeshLambertMaterial({ color: 0x312a42 }),
        new THREE.MeshBasicMaterial({ map: makeClockTexture() }),
        new THREE.MeshBasicMaterial({ color: 0x312a42 }),
      ],
    );
    clockMesh.rotation.x = Math.PI / 2;
    clockMesh.position.set(0.35, 2.6, -D / 2 + 0.08);
    clockMesh.userData.targetKey = 'h:clock';
    this.clickableMeshes.push(clockMesh);
    this.roomGroup.add(clockMesh);
    this.targets.set('h:clock', {
      key: 'h:clock',
      stand: [0.35, -D / 2 + 1.2],
      anchor: new THREE.Vector3(0.35, 3.0, -D / 2 + 0.1),
    });

    // Framed Italian paintings
    const p1 = new THREE.MeshBasicMaterial({ map: makePaintingTexture('hills') });
    const p2 = new THREE.MeshBasicMaterial({ map: makePaintingTexture('tower') });
    const p3 = new THREE.MeshBasicMaterial({ map: makePaintingTexture('pasta') });
    this.addBox(this.roomGroup, 0.85, 0.72, 0.08, p1, [1.55, 2.55, -D / 2 + 0.05], { targetKey: 'h:paintings' });
    this.addBox(this.roomGroup, 0.62, 0.78, 0.08, p2, [2.42, 2.62, -D / 2 + 0.05], { targetKey: 'h:paintings' });
    this.addBox(this.roomGroup, 0.62, 0.52, 0.08, p3, [1.75, 1.78, -D / 2 + 0.05], { targetKey: 'h:paintings' });
    this.targets.set('h:paintings', {
      key: 'h:paintings',
      stand: [1.9, -D / 2 + 1.25],
      anchor: new THREE.Vector3(1.9, 2.95, -D / 2 + 0.1),
    });

    // Exit doorway into Starlight Mall (right end of back wall)
    const doorX = 3.85;
    this.addBox(this.roomGroup, 1.35, 2.35, 0.16, new THREE.MeshBasicMaterial({ color: 0x262135 }), [doorX, 1.18, -D / 2 + 0.06], { exitTo: 'mall-entrance' });
    const exitSignTex = makeSignTexture('EXIT', { bg: '#d96342', ink: '#fbf5e8', border: '#312a42', size: 68 });
    this.addBox(this.roomGroup, 0.86, 0.34, 0.14, new THREE.MeshBasicMaterial({ map: exitSignTex }), [doorX, 2.66, -D / 2 + 0.1], { exitTo: 'mall-entrance' });
    this.exits.push({
      to: 'mall-entrance',
      side: 'right',
      pos: [doorX, -D / 2 + 0.8],
      radius: 1.05,
      anchor: new THREE.Vector3(doorX, 2.9, -D / 2 + 0.15),
    });
  }

  // =========================================================================
  // Scene 2: Starlight Mall Main Entrance
  // =========================================================================

  private buildMallEntrance(showGerald: boolean): void {
    const W = 10.6;
    const D = 8.4;
    const H = 3.8;

    this.buildShell({
      w: W,
      d: D,
      h: H,
      floorTex: makeCheckeredFloorTexture({
        light: '#f5ecdc',
        dark: '#909bb5',
        terrazzo: true,
        tiles: 4,
        seed: 51,
      }),
      leftWallTex: makeCrayonWallTexture({ base: '#7985a3', shade: '#2f3659', seed: 61 }),
      rightWallTex: makeCrayonWallTexture({ base: '#8a95b0', shade: '#2f3659', seed: 73 }),
    });

    const woodMat = new THREE.MeshLambertMaterial({ map: makeWoodTexture('#b89462', '#312a42', 88) });
    const shutterMat = new THREE.MeshLambertMaterial({ map: makeShutterTexture() });

    // --- Left wall: Trattoria doorway with blush-pink neon spill! ---
    const doorZ = 0.2;
    this.addBox(
      this.roomGroup,
      0.16,
      2.45,
      1.55,
      new THREE.MeshBasicMaterial({ color: 0xeb8aa8 }),
      [-W / 2 + 0.06, 1.24, doorZ],
      { exitTo: 'trattoria' },
    );
    const pinkPoolTex = makeLightPoolTexture('#eb8aa8');
    this.neonPoolMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 2.6),
      new THREE.MeshBasicMaterial({ map: pinkPoolTex, transparent: true, opacity: 0.52, depthWrite: false }),
    );
    this.neonPoolMesh.rotation.x = -Math.PI / 2;
    this.neonPoolMesh.position.set(-W / 2 + 1.85, 0.02, doorZ);
    this.roomGroup.add(this.neonPoolMesh);

    this.neonLight = new THREE.PointLight(0xff7ba8, 1.2, 12);
    this.neonLight.position.set(-W / 2 + 0.9, 1.8, doorZ);
    this.roomGroup.add(this.neonLight);

    this.exits.push({
      to: 'trattoria',
      side: 'left',
      pos: [-W / 2 + 0.85, doorZ],
      radius: 1.05,
      anchor: new THREE.Vector3(-W / 2 + 0.2, 2.75, doorZ),
    });

    // --- Back-right wall: Starlight Mall sign, security shutters, keypad panel ---
    const mallSignTex = makeSignTexture('STARLIGHT MALL', { bg: '#f6d98c', ink: '#312a42', border: '#312a42', size: 46 });
    this.addBox(this.roomGroup, 3.8, 0.82, 0.18, new THREE.MeshBasicMaterial({ map: mallSignTex }), [0.4, 3.05, -D / 2 + 0.1]);

    // Corrugated security shutters
    this.addBox(this.roomGroup, 3.4, 2.25, 0.16, shutterMat, [0.4, 1.15, -D / 2 + 0.08], { targetKey: 'h:shutters' });
    this.targets.set('h:shutters', {
      key: 'h:shutters',
      stand: [0.4, -D / 2 + 1.3],
      anchor: new THREE.Vector3(0.4, 2.35, -D / 2 + 0.15),
    });

    // Security keypad panel
    const keypadMat = new THREE.MeshBasicMaterial({ map: makeKeypadTexture() });
    this.addBox(this.roomGroup, 0.44, 0.62, 0.12, keypadMat, [2.6, 1.45, -D / 2 + 0.1], { targetKey: 'h:panel' });
    this.targets.set('h:panel', {
      key: 'h:panel',
      stand: [2.6, -D / 2 + 1.2],
      anchor: new THREE.Vector3(2.6, 2.05, -D / 2 + 0.15),
    });

    // --- Mall floor lamp with warm honey-ochre crayon light pool ---
    const lampX = -2.25;
    const lampZ = -2.45;
    this.addBox(this.roomGroup, 0.1, 2.15, 0.1, new THREE.MeshLambertMaterial({ color: 0x312a42 }), [lampX, 1.08, lampZ]);
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.48, 0.5, 10),
      new THREE.MeshBasicMaterial({ color: 0xeab445 }),
    );
    shade.position.set(lampX, 2.25, lampZ);
    this.roomGroup.add(shade);

    const lampLight = new THREE.PointLight(0xffcf70, 1.9, 13);
    lampLight.position.set(lampX, 2.1, lampZ);
    this.roomGroup.add(lampLight);
    this.warmLights.push({ light: lampLight, base: 1.9 });

    const lampPool = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({ map: makeLightPoolTexture('#eab445'), transparent: true, opacity: 0.48, depthWrite: false }),
    );
    lampPool.rotation.x = -Math.PI / 2;
    lampPool.position.set(lampX + 0.2, 0.015, lampZ + 0.4);
    this.roomGroup.add(lampPool);
    this.lampPoolMeshes.push(lampPool);
    this.obstacles.push({ x: lampX, z: lampZ, rx: 0.35, rz: 0.35 });

    // --- Wooden mall bench ---
    const benchX = 2.6;
    const benchZ = 2.0;
    this.addBox(this.roomGroup, 2.1, 0.16, 0.68, woodMat, [benchX, 0.54, benchZ]);
    this.addBox(this.roomGroup, 2.1, 0.52, 0.12, woodMat, [benchX, 0.88, benchZ + 0.28]);
    this.addBox(this.roomGroup, 0.14, 0.5, 0.56, woodMat, [benchX - 0.85, 0.25, benchZ]);
    this.addBox(this.roomGroup, 0.14, 0.5, 0.56, woodMat, [benchX + 0.85, 0.25, benchZ]);
    this.obstacles.push({ x: benchX, z: benchZ, rx: 1.15, rz: 0.45 });

    // --- Potted palms ---
    const addPalm = (px: number, pz: number, interactive: boolean) => {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.34, 0.62, 10),
        new THREE.MeshLambertMaterial({ color: 0xfbf5e8 }),
      );
      pot.position.set(px, 0.31, pz);
      if (interactive) {
        pot.userData.targetKey = 'h:palm';
        this.clickableMeshes.push(pot);
      }
      this.roomGroup.add(pot);

      const frondMat = new THREE.MeshLambertMaterial({ color: 0x56688a });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const frond = this.addBox(
          this.roomGroup,
          0.16,
          0.9,
          0.32,
          frondMat,
          [px + Math.cos(a) * 0.28, 0.95, pz + Math.sin(a) * 0.28],
          { targetKey: interactive ? 'h:palm' : undefined },
        );
        frond.rotation.z = -Math.cos(a) * 0.55;
        frond.rotation.x = Math.sin(a) * 0.55;
      }
      this.obstacles.push({ x: px, z: pz, rx: 0.5, rz: 0.5 });
      if (interactive) {
        this.targets.set('h:palm', {
          key: 'h:palm',
          stand: [px + 1.1, pz],
          anchor: new THREE.Vector3(px, 1.75, pz),
        });
      }
    };
    addPalm(-3.8, 2.3, true);
    addPalm(3.9, -1.5, false);

    // --- Gerald (night guard paper-cutout standee) ---
    const geraldX = 1.45;
    const geraldZ = 0.05;
    const gerald = this.createStandee(characters.gerald.sprite, undefined, 2.25, 'c:gerald');
    gerald.group.position.set(geraldX, 0, geraldZ);
    gerald.group.visible = showGerald;
    this.roomGroup.add(gerald.group);
    this.actors.set('gerald', gerald);
    this.obstacles.push({ x: geraldX, z: geraldZ, rx: 0.55, rz: 0.55 });
    this.targets.set('c:gerald', {
      key: 'c:gerald',
      stand: [geraldX - 1.35, geraldZ + 0.55],
      anchor: new THREE.Vector3(geraldX, 2.45, geraldZ),
    });
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
