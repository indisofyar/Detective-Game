import * as THREE from 'three';
import type { Scene } from '../engine/types';
import { makeGeraldStandeeTexture, makePalmCutoutTexture, makeTabbyStandeeTexture } from './standees';
import {
  makeArchedWindowTexture,
  makeCheckeredFloorTexture,
  makeClockTexture,
  makeCrayonWallTexture,
  makeGinghamTexture,
  makeKeypadTexture,
  makeLightConeTexture,
  makeLightPoolTexture,
  makeMallShuttersAssemblyTexture,
  makePaintingTexture,
  makePinkDoorwayTexture,
  makeShadowBlobTexture,
  makeSignTexture,
  makeStarlightBannerTexture,
  makeTorchBeamTexture,
  makeWallNoticeTexture,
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
  idleTex: THREE.CanvasTexture;
  walkTex: THREE.CanvasTexture | null;
  flipScale: number;
  facing: 1 | -1;
}

const STAGE_W = 1280;
const STAGE_H = 720;
const FRUSTUM_SIZE = 10.6;
const ISO_RIGHT = new THREE.Vector2(Math.SQRT1_2, -Math.SQRT1_2);
const ISO_UP = new THREE.Vector2(-Math.SQRT1_2, -Math.SQRT1_2);

const INK_COLOR = 0x2b314d;
const PAPER_BG = 0xf5ecdc;
const PAPER_BRIGHT = 0xfbf5e8;
const NORMAL_TINT = new THREE.Color(0xffffff);
const DARK_TINT = new THREE.Color(0x47507a);

/**
 * Three.js 3/4 isometric paper-cutout diorama renderer in the B3 crayon/gouache style.
 * Uses pure-pigment unlit illustrated materials (never muddy Lambert grey), a hand-cut
 * cream paper island backing around the whole cutaway room, B3 crayon paper standees,
 * stippled crayon light cones, and stepped 5 fps hand-drawn line boil.
 */
export class Room3D {
  readonly domElement: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private roomGroup = new THREE.Group();
  private boilGroups: THREE.Object3D[] = [];
  private clickableMeshes: THREE.Object3D[] = [];
  private tintableMats: THREE.MeshBasicMaterial[] = [];
  private raycaster = new THREE.Raycaster();
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private bounds = { minX: -4.4, maxX: 4.4, minZ: -3.4, maxZ: 3.4 };
  private obstacles: Obstacle[] = [];
  private targets = new Map<string, RoomTarget3D>();
  private exits: RoomExit3D[] = [];

  private tabby!: Standee;
  private tabbyIdleTex = makeTabbyStandeeTexture('idle');
  private tabbyWalkTex = makeTabbyStandeeTexture('walk');
  private geraldTex = makeGeraldStandeeTexture();
  private palmTexA = makePalmCutoutTexture(1);
  private palmTexB = makePalmCutoutTexture(2);
  private shadowTex = makeShadowBlobTexture();

  private actors = new Map<string, Standee>();
  private candleFlames: THREE.Mesh[] = [];
  private lampOverlays: { mesh: THREE.Mesh; baseOpacity: number }[] = [];
  private neonPoolMesh: THREE.Mesh | null = null;
  private neonDoorMat: THREE.MeshBasicMaterial | null = null;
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
  }

  /** Builds the 3D diorama for the given scene id. */
  loadScene(sc: Scene, opts: { spawn?: [number, number]; lightsOut?: boolean; showGerald?: boolean } = {}): void {
    this.clearRoom();
    this.lightsOut = !!opts.lightsOut;
    this.neonActive = false;

    if (sc.id === 'trattoria') {
      this.buildTrattoria();
      this.pos.set(opts.spawn ? opts.spawn[0] : 0.25, opts.spawn ? opts.spawn[1] : 1.15);
    } else {
      this.buildMallEntrance(opts.showGerald ?? true);
      this.pos.set(opts.spawn ? opts.spawn[0] : -2.15, opts.spawn ? opts.spawn[1] : 0.7);
    }

    this.tabby = this.createStandee(this.tabbyIdleTex, this.tabbyWalkTex, 2.05);
    this.tabby.group.position.set(this.pos.x, 0, this.pos.y);
    this.roomGroup.add(this.tabby.group);

    this.applyLightingState();
    this.updateCameraPose(true);
  }

  spawnForScene(sceneId: string, fromSide?: 'left' | 'right'): [number, number] {
    if (sceneId === 'trattoria') {
      return fromSide === 'right' ? [3.4, -1.2] : [0.25, 1.15];
    }
    return [-2.15, 0.7];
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

  moveByScreenDir(screenDx: number, screenDy: number, speed: number, dt: number): void {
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
    const dx = worldX - this.pos.x;
    const dz = worldZ - this.pos.y;
    const screenSide = dx * ISO_RIGHT.x + dz * ISO_RIGHT.y;
    if (Math.abs(screenSide) > 0.05) this.tabby.facing = screenSide < 0 ? -1 : 1;
  }

  setMoving(isMoving: boolean, dt: number): void {
    this.moving = isMoving;
    if (isMoving) this.walkTime += dt;
  }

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

  projectToStage(v: THREE.Vector3): [number, number] {
    const p = v.clone().project(this.camera);
    return [(p.x * 0.5 + 0.5) * STAGE_W, (-p.y * 0.5 + 0.5) * STAGE_H];
  }

  render(dt: number, reducedMotion: boolean): void {
    this.animTime += dt;

    // 1. Stepped 5 fps hand-drawn line boil
    if (!reducedMotion) {
      this.boilTimer += dt;
      if (this.boilTimer >= 0.2) {
        this.boilTimer = 0;
        this.boilStep = (this.boilStep + 1) % 3;
        const jx = (this.boilStep - 1) * 0.009;
        const jy = ((this.boilStep % 2) - 0.5) * 0.009;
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
          ? Math.sin(this.walkTime * 11) * 0.075
          : Math.sin(this.animTime * 1.8) * 0.014;

      this.tabby.mesh.position.y = this.tabby.mesh.userData.baseH / 2 + bob;
      this.tabby.mesh.rotation.z = tilt;
      this.tabby.mesh.scale.x = this.tabby.flipScale;

      const desiredTex = this.moving && this.tabby.walkTex ? this.tabby.walkTex : this.tabby.idleTex;
      if (this.tabby.mat.map !== desiredTex) {
        this.tabby.mat.map = desiredTex;
        this.tabby.mat.needsUpdate = true;
      }
    }

    // 3. Gerald subtle idle sway
    if (!reducedMotion) {
      for (const actor of this.actors.values()) {
        if (!actor.group.visible) continue;
        actor.mesh.position.y = actor.mesh.userData.baseH / 2 + Math.sin(this.animTime * 2.0 + 1.1) * 0.022;
        actor.mesh.rotation.z = Math.sin(this.animTime * 1.3) * 0.012;
      }
    }

    // 4. Organic warm lamp cone & candle breathe
    if (!this.lightsOut) {
      const pulse = reducedMotion ? 1 : 0.92 + Math.sin(this.animTime * 3.1) * 0.08 + Math.sin(this.animTime * 7.2) * 0.03;
      for (const lo of this.lampOverlays) {
        (lo.mesh.material as THREE.MeshBasicMaterial).opacity = lo.baseOpacity * pulse;
      }
      for (let i = 0; i < this.candleFlames.length; i++) {
        const f = this.candleFlames[i];
        const s = reducedMotion ? 1 : 0.9 + Math.sin(this.animTime * 8.5 + i * 2) * 0.14;
        f.scale.set(s, 0.9 + Math.cos(this.animTime * 6.8 + i) * 0.16, s);
      }
    }

    // 5. Blush-pink trattoria doorway neon breathe / dramatic cliffhanger flicker
    if (this.neonPoolMesh && this.neonDoorMat) {
      const poolMat = this.neonPoolMesh.material as THREE.MeshBasicMaterial;
      if (this.neonActive) {
        const flick = !reducedMotion && Math.sin(this.animTime * 19) * Math.sin(this.animTime * 7.3) > 0.65 ? 0.25 : 1.0;
        poolMat.opacity = 0.88 * flick;
        this.neonDoorMat.color.setHex(flick > 0.5 ? 0xffffff : 0x5c3d52);
      } else if (this.lightsOut) {
        poolMat.opacity = 0;
        this.neonDoorMat.color.copy(DARK_TINT);
      } else {
        const gentle = reducedMotion ? 1 : 0.92 + Math.sin(this.animTime * 2.3) * 0.08;
        poolMat.opacity = 0.65 * gentle;
        this.neonDoorMat.color.copy(NORMAL_TINT);
      }
    }

    this.updateCameraPose(reducedMotion);
    this.renderer.render(this.scene, this.camera);
  }

  private updateCameraPose(instant: boolean): void {
    const goalX = clamp(this.pos.x * 0.3, -1.4, 1.4);
    const goalZ = clamp(this.pos.y * 0.3, -1.2, 1.2);
    const k = instant ? 1 : 0.08;
    this.camCenter.x += (goalX - this.camCenter.x) * k;
    this.camCenter.z += (goalZ - this.camCenter.z) * k;
    this.camZoom += (this.targetZoom - this.camZoom) * k;

    this.camera.zoom = this.camZoom;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(this.camCenter.x + 14, 12.2, this.camCenter.z + 14);
    this.camera.lookAt(this.camCenter.x, 0.9, this.camCenter.z);
  }

  private applyLightingState(): void {
    const tint = this.lightsOut ? DARK_TINT : NORMAL_TINT;
    if (this.lightsOut) {
      this.renderer.setClearColor(0x1f243b, 1);
      for (const lo of this.lampOverlays) lo.mesh.visible = false;
    } else {
      this.renderer.setClearColor(PAPER_BG, 1);
      for (const lo of this.lampOverlays) lo.mesh.visible = true;
    }
    for (const m of this.tintableMats) {
      const base = (m.userData.baseColor as THREE.Color | undefined) ?? NORMAL_TINT;
      m.color.copy(base).multiply(tint);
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
      this.roomGroup.remove(this.roomGroup.children[0]);
    }
    this.boilGroups = [];
    this.clickableMeshes = [];
    this.tintableMats = [];
    this.obstacles = [];
    this.targets.clear();
    this.exits = [];
    this.actors.clear();
    this.candleFlames = [];
    this.lampOverlays = [];
    this.neonPoolMesh = null;
    this.neonDoorMat = null;
  }

  // =========================================================================
  // Helpers for pure-pigment B3 hand-drawn geometry
  // =========================================================================

  private makeMat(opts: THREE.MeshBasicMaterialParameters, tintable = true): THREE.MeshBasicMaterial {
    const mat = new THREE.MeshBasicMaterial(opts);
    mat.userData.baseColor = mat.color.clone();
    if (tintable) this.tintableMats.push(mat);
    return mat;
  }

  private addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material | THREE.Material[],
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

  private createStandee(
    idleTex: THREE.CanvasTexture,
    walkTex: THREE.CanvasTexture | null,
    height: number,
    targetKey?: string,
  ): Standee {
    const group = new THREE.Group();
    const aspect = idleTex.image.width / idleTex.image.height;
    const width = height * aspect;

    // Soft indigo crayon shadow on the floor
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.85, width * 0.44),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    group.add(shadow);

    const mat = this.makeMat({
      map: idleTex,
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    mesh.position.y = height / 2;
    mesh.rotation.y = Math.PI / 4;
    mesh.userData.baseH = height;
    if (targetKey) {
      mesh.userData.targetKey = targetKey;
      this.clickableMeshes.push(mesh);
    }
    group.add(mesh);

    return { group, mesh, mat, idleTex, walkTex, flipScale: 1, facing: 1 };
  }

  /**
   * Builds the B3 torn-paper cutaway diorama shell:
   * - Hand-cut cream paper margin wrapping BOTH the floor AND the outer wall silhouettes!
   * - Soft drop shadow underneath the paper island
   * - Pure-pigment crayon corner walls with crisp cream top caps
   */
  private buildShell(opts: {
    w: number;
    d: number;
    h: number;
    floorTex: THREE.CanvasTexture;
    leftWallTex: THREE.CanvasTexture;
    rightWallTex: THREE.CanvasTexture;
    wallCapHex: number;
  }): void {
    const { w, d, h } = opts;
    this.bounds = { minX: -w / 2 + 0.65, maxX: w / 2 - 0.65, minZ: -d / 2 + 0.65, maxZ: d / 2 - 0.65 };
    const wallT = 0.28;
    const margin = 0.42;

    // 1. Hand-cut cream paper backing slab under the floor AND behind both walls (signature B3 cutout island!)
    const paperMat = this.makeMat({ color: PAPER_BRIGHT });
    // Floor cream margin
    this.addBox(this.roomGroup, w + margin * 2.1, 0.14, d + margin * 2.1, paperMat, [0, -0.15, 0], { outline: false });
    // Back-left wall cream cutout halo
    this.addBox(
      this.roomGroup,
      0.08,
      h + margin * 1.15,
      d + wallT + margin * 2.1,
      paperMat,
      [-w / 2 - wallT - 0.1, (h + margin * 0.4) / 2, 0],
      { outline: false },
    );
    // Back-right wall cream cutout halo
    this.addBox(
      this.roomGroup,
      w + wallT + margin * 2.1,
      h + margin * 1.15,
      0.08,
      paperMat,
      [0, (h + margin * 0.4) / 2, -d / 2 - wallT - 0.1],
      { outline: false },
    );

    // Soft drop shadow beneath the entire paper island
    const baseShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 1.9, d + 1.9),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.45, depthWrite: false }),
    );
    baseShadow.rotation.x = -Math.PI / 2;
    baseShadow.position.set(0.32, -0.24, 0.32);
    this.roomGroup.add(baseShadow);

    // 2. Floor slab
    const floorMat = this.makeMat({ map: opts.floorTex });
    const floorSideMat = this.makeMat({ color: 0x4b5370 });
    this.addBox(
      this.roomGroup,
      w,
      0.16,
      d,
      [floorSideMat, floorSideMat, floorMat, floorSideMat, floorSideMat, floorSideMat],
      [0, -0.08, 0],
      { boil: false },
    );

    // 3. Corner walls with crisp light cap on top & vibrant crayon textures inside
    const capMat = this.makeMat({ color: opts.wallCapHex });
    const leftInside = this.makeMat({ map: opts.leftWallTex });
    const rightInside = this.makeMat({ map: opts.rightWallTex });

    // Back-left wall (x = -w/2): inside face is +X (index 0)
    this.addBox(
      this.roomGroup,
      wallT,
      h,
      d + wallT,
      [leftInside, capMat, capMat, capMat, capMat, capMat],
      [-w / 2 - wallT / 2, h / 2, -wallT / 2],
      { boil: false },
    );

    // Back-right wall (z = -d/2): inside face is +Z (index 4)
    this.addBox(
      this.roomGroup,
      w + wallT,
      h,
      wallT,
      [capMat, capMat, capMat, capMat, rightInside, capMat],
      [-wallT / 2, h / 2, -d / 2 - wallT / 2],
      { boil: false },
    );
  }

  // =========================================================================
  // Scene 1: La Dolce Notte (Trattoria — B3 Crayon Cutout Style)
  // =========================================================================

  private buildTrattoria(): void {
    const W = 9.8;
    const D = 8.0;
    const H = 3.75;

    this.buildShell({
      w: W,
      d: D,
      h: H,
      floorTex: makeCheckeredFloorTexture({
        light: '#f7f0e2',
        dark: '#abaec2',
        accent: '#e39b84',
        tiles: 4,
        seed: 12,
      }),
      leftWallTex: makeCrayonWallTexture({
        base: '#e4ddd0',
        shade: '#504b69',
        cornerSide: 'right',
        wainscot: '#746c85',
        seed: 14,
      }),
      rightWallTex: makeCrayonWallTexture({
        base: '#efe8da',
        shade: '#504b69',
        cornerSide: 'left',
        wainscot: '#847b94',
        seed: 27,
      }),
      wallCapHex: 0xded8ce,
    });

    const woodMat = this.makeMat({ map: makeWoodTexture('#9c7f6e', '#2b314d', 17) });
    const clothMat = this.makeMat({ map: makeGinghamTexture('#d96342', '#fbf5e8') });
    const amberPoolTex = makeLightPoolTexture('#eab445');
    const archedWinTex = makeArchedWindowTexture();

    // --- Two true arched glowing windows on the back-left wall ---
    for (const wz of [-1.65, 1.55]) {
      const winMat = this.makeMat({ map: archedWinTex, transparent: true, alphaTest: 0.1 });
      const winPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.35), winMat);
      winPlane.rotation.y = Math.PI / 2;
      winPlane.position.set(-W / 2 + 0.03, 2.15, wz);
      winPlane.userData.targetKey = 'h:windows';
      this.clickableMeshes.push(winPlane);
      this.roomGroup.add(winPlane);

      // Warm stippled crayon light pool spilling across the tiles
      const poolMat = new THREE.MeshBasicMaterial({ map: amberPoolTex, transparent: true, opacity: 0.52, depthWrite: false });
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.3), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(-W / 2 + 1.85, 0.018, wz);
      this.roomGroup.add(pool);
      this.lampOverlays.push({ mesh: pool, baseOpacity: 0.52 });
    }
    this.targets.set('h:windows', {
      key: 'h:windows',
      stand: [-3.3, 0.1],
      anchor: new THREE.Vector3(-W / 2 + 0.3, 2.8, 0.0),
    });

    // --- Three cozy dining tables with gingham cloths & tucked chairs ---
    const addTable = (x: number, z: number, withClues: boolean) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const tKey = withClues ? 'h:tablecloth' : undefined;

      // Soft floor shadow under table
      const tShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 2.1),
        new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.35, depthWrite: false }),
      );
      tShadow.rotation.x = -Math.PI / 2;
      tShadow.position.y = 0.015;
      g.add(tShadow);

      // Draped terracotta gingham tablecloth
      this.addBox(g, 1.5, 0.84, 1.5, clothMat, [0, 0.45, 0], { targetKey: tKey });

      // Tucked sketchy wooden chairs
      for (const side of [-1, 1]) {
        this.addBox(g, 0.46, 0.46, 0.46, woodMat, [side * 0.98, 0.24, 0]);
        this.addBox(g, 0.1, 0.58, 0.46, woodMat, [side * 1.18, 0.68, 0]);
      }

      // Candlestick + warm glowing flame
      this.addBox(g, 0.11, 0.32, 0.11, this.makeMat({ color: PAPER_BRIGHT }), [0, 1.03, 0]);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.065, 0.18, 6),
        new THREE.MeshBasicMaterial({ color: 0xf4c44e }),
      );
      flame.position.set(0, 1.28, 0);
      g.add(flame);
      this.candleFlames.push(flame);

      if (withClues) {
        // The bill (white receipt on front corner)
        this.addBox(g, 0.44, 0.04, 0.36, this.makeMat({ color: 0xfffdf7 }), [-0.4, 0.9, 0.38], { targetKey: 'h:bill' });
        this.targets.set('h:bill', {
          key: 'h:bill',
          stand: [x - 0.5, z + 1.45],
          anchor: new THREE.Vector3(x - 0.5, 1.9, z + 0.1),
        });

        // Tabby's phone
        this.addBox(g, 0.24, 0.04, 0.38, this.makeMat({ color: 0x95b8d4 }), [0.42, 0.9, 0.36], { targetKey: 'h:phone' });
        this.targets.set('h:phone', {
          key: 'h:phone',
          stand: [x + 0.55, z + 1.45],
          anchor: new THREE.Vector3(x + 0.5, 1.9, z + 0.1),
        });

        this.targets.set('h:tablecloth', {
          key: 'h:tablecloth',
          stand: [x, z + 1.5],
          anchor: new THREE.Vector3(x, 2.0, z),
        });
      }

      this.roomGroup.add(g);
      this.obstacles.push({ x, z, rx: 1.08, rz: 0.9 });
    };

    addTable(-0.1, -0.3, true);
    addTable(-2.55, 1.85, false);
    addTable(2.45, 1.35, false);

    // --- Host podium with closing checklist ---
    const podiumX = -3.25;
    const podiumZ = -2.45;
    this.addBox(this.roomGroup, 0.88, 1.28, 0.76, woodMat, [podiumX, 0.65, podiumZ], { targetKey: 'h:checklist' });
    this.addBox(this.roomGroup, 0.54, 0.06, 0.44, this.makeMat({ color: PAPER_BRIGHT }), [podiumX, 1.33, podiumZ], { targetKey: 'h:checklist' });
    this.obstacles.push({ x: podiumX, z: podiumZ, rx: 0.54, rz: 0.5 });
    this.targets.set('h:checklist', {
      key: 'h:checklist',
      stand: [podiumX + 0.75, podiumZ + 1.05],
      anchor: new THREE.Vector3(podiumX, 1.9, podiumZ),
    });

    // --- Back-right wall props: Sign, 2:00 Clock, Paintings, Exit door ---
    const signTex = makeSignTexture('La Dolce Notte', { bg: '#fbf5e8', ink: '#2b314d', border: '#d96342', size: 52 });
    this.addBox(this.roomGroup, 2.55, 0.7, 0.12, this.makeMat({ map: signTex }), [-1.6, 2.8, -D / 2 + 0.06]);

    // Round wall clock showing 2:00
    const clockMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.12, 22),
      [
        this.makeMat({ color: INK_COLOR }),
        this.makeMat({ map: makeClockTexture() }),
        this.makeMat({ color: INK_COLOR }),
      ],
    );
    clockMesh.rotation.x = Math.PI / 2;
    clockMesh.position.set(0.28, 2.68, -D / 2 + 0.08);
    clockMesh.userData.targetKey = 'h:clock';
    this.clickableMeshes.push(clockMesh);
    this.roomGroup.add(clockMesh);
    this.targets.set('h:clock', {
      key: 'h:clock',
      stand: [0.28, -D / 2 + 1.2],
      anchor: new THREE.Vector3(0.28, 3.1, -D / 2 + 0.1),
    });

    // Framed Italian paintings
    const p1 = this.makeMat({ map: makePaintingTexture('hills') });
    const p2 = this.makeMat({ map: makePaintingTexture('tower') });
    const p3 = this.makeMat({ map: makePaintingTexture('pasta') });
    this.addBox(this.roomGroup, 0.82, 0.7, 0.08, p1, [1.4, 2.6, -D / 2 + 0.05], { targetKey: 'h:paintings' });
    this.addBox(this.roomGroup, 0.6, 0.76, 0.08, p2, [2.25, 2.68, -D / 2 + 0.05], { targetKey: 'h:paintings' });
    this.addBox(this.roomGroup, 0.6, 0.5, 0.08, p3, [1.62, 1.85, -D / 2 + 0.05], { targetKey: 'h:paintings' });
    this.targets.set('h:paintings', {
      key: 'h:paintings',
      stand: [1.75, -D / 2 + 1.25],
      anchor: new THREE.Vector3(1.75, 3.05, -D / 2 + 0.1),
    });

    // Exit doorway into Starlight Mall
    const doorX = 3.55;
    this.addBox(this.roomGroup, 1.38, 2.38, 0.16, this.makeMat({ color: 0x35314d }), [doorX, 1.19, -D / 2 + 0.06], { exitTo: 'mall-entrance' });
    const exitSignTex = makeSignTexture('EXIT', { bg: '#d96342', ink: '#fbf5e8', border: '#2b314d', size: 68 });
    this.addBox(this.roomGroup, 0.84, 0.34, 0.14, this.makeMat({ map: exitSignTex }), [doorX, 2.68, -D / 2 + 0.1], { exitTo: 'mall-entrance' });
    this.exits.push({
      to: 'mall-entrance',
      side: 'right',
      pos: [doorX, -D / 2 + 0.85],
      radius: 1.05,
      anchor: new THREE.Vector3(doorX, 3.65, -D / 2 + 0.15),
    });
  }

  // =========================================================================
  // Scene 2: Starlight Mall Main Entrance (Faithful B3 Mockup!)
  // =========================================================================

  private buildMallEntrance(showGerald: boolean): void {
    const W = 9.8;
    const D = 8.0;
    const H = 3.8;

    this.buildShell({
      w: W,
      d: D,
      h: H,
      floorTex: makeCheckeredFloorTexture({
        light: '#f6efe0',
        dark: '#9ba6c0',
        terrazzo: true,
        tiles: 4,
        seed: 51,
      }),
      leftWallTex: makeCrayonWallTexture({
        base: '#6f7fa3',
        shade: '#384366',
        cornerSide: 'right',
        seed: 61,
      }),
      rightWallTex: makeCrayonWallTexture({
        base: '#8493b5',
        shade: '#384366',
        cornerSide: 'left',
        seed: 73,
      }),
      wallCapHex: 0xcbd2e3,
    });

    const woodMat = this.makeMat({ map: makeWoodTexture('#d6a862', '#2b314d', 88) });

    // --- Left wall: Recessed blush-pink Trattoria doorway showing tables inside! ---
    const doorZ = 0.05;
    this.neonDoorMat = new THREE.MeshBasicMaterial({ map: makePinkDoorwayTexture() });
    const doorPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.48), this.neonDoorMat);
    doorPlane.rotation.y = Math.PI / 2;
    doorPlane.position.set(-W / 2 + 0.04, 1.24, doorZ);
    doorPlane.userData.exitTo = 'trattoria';
    this.clickableMeshes.push(doorPlane);
    this.roomGroup.add(doorPlane);

    // Small wall notice poster beside doorway (B3 detail!)
    const noticeMat = this.makeMat({ map: makeWallNoticeTexture() });
    const notice = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), noticeMat);
    notice.rotation.y = Math.PI / 2;
    notice.position.set(-W / 2 + 0.04, 1.95, doorZ - 1.55);
    this.roomGroup.add(notice);

    // Angled blush-pink chalk light beam spilling across the terrazzo floor
    const pinkPoolTex = makeLightPoolTexture('#eb8aa8');
    this.neonPoolMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 2.7),
      new THREE.MeshBasicMaterial({ map: pinkPoolTex, transparent: true, opacity: 0.65, depthWrite: false }),
    );
    this.neonPoolMesh.rotation.x = -Math.PI / 2;
    this.neonPoolMesh.position.set(-W / 2 + 1.9, 0.02, doorZ + 0.15);
    this.roomGroup.add(this.neonPoolMesh);

    this.exits.push({
      to: 'trattoria',
      side: 'left',
      pos: [-W / 2 + 0.85, doorZ],
      radius: 1.05,
      anchor: new THREE.Vector3(-W / 2 + 0.2, 3.6, doorZ),
    });

    // --- Back-right wall: Curved STARLIGHT MALL banner + recessed transom/shutters + keypad ---
    const bannerMat = this.makeMat({ map: makeStarlightBannerTexture(), transparent: true, alphaTest: 0.1 });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(4.45, 1.52), bannerMat);
    banner.position.set(0.55, 3.15, -D / 2 + 0.08);
    this.roomGroup.add(banner);

    const shutterMat = this.makeMat({ map: makeMallShuttersAssemblyTexture() });
    const shutters = new THREE.Mesh(new THREE.PlaneGeometry(3.65, 2.55), shutterMat);
    shutters.position.set(0.55, 1.28, -D / 2 + 0.05);
    shutters.userData.targetKey = 'h:shutters';
    this.clickableMeshes.push(shutters);
    this.roomGroup.add(shutters);
    this.targets.set('h:shutters', {
      key: 'h:shutters',
      stand: [0.55, -D / 2 + 1.3],
      anchor: new THREE.Vector3(0.55, 2.55, -D / 2 + 0.15),
    });

    // Security keypad panel with pink LED screen
    const keypadMat = this.makeMat({ map: makeKeypadTexture() });
    this.addBox(this.roomGroup, 0.46, 0.66, 0.1, keypadMat, [2.85, 1.48, -D / 2 + 0.08], { targetKey: 'h:panel' });
    this.targets.set('h:panel', {
      key: 'h:panel',
      stand: [2.85, -D / 2 + 1.2],
      anchor: new THREE.Vector3(2.85, 2.15, -D / 2 + 0.15),
    });

    // --- Corner Mall Floor Lamp + Visible Stippled Honey-Ochre Crayon Light Cone! ---
    const lampX = -2.45;
    const lampZ = -2.35;
    // Round base & slender ink pole
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.07, 14), this.makeMat({ color: 0xd6b065 }));
    lampBase.position.set(lampX, 0.04, lampZ);
    this.roomGroup.add(lampBase);
    this.addBox(this.roomGroup, 0.08, 2.25, 0.08, this.makeMat({ color: INK_COLOR }), [lampX, 1.15, lampZ]);

    // Tapered honey-ochre lampshade with bold ink rim
    const shadeGeo = new THREE.CylinderGeometry(0.24, 0.5, 0.56, 12);
    const shade = new THREE.Mesh(shadeGeo, this.makeMat({ color: 0xf0be54 }));
    shade.position.set(lampX, 2.38, lampZ);
    const shadeEdges = new THREE.LineSegments(new THREE.EdgesGeometry(shadeGeo), new THREE.LineBasicMaterial({ color: INK_COLOR }));
    shade.add(shadeEdges);
    this.roomGroup.add(shade);

    // Visible translucent crayon-stippled triangular light cone (signature B3 look!)
    const coneMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.4),
      new THREE.MeshBasicMaterial({ map: makeLightConeTexture('#eab445'), transparent: true, opacity: 0.72, depthWrite: false }),
    );
    coneMesh.position.set(lampX, 1.15, lampZ);
    coneMesh.rotation.y = Math.PI / 4;
    this.roomGroup.add(coneMesh);
    this.lampOverlays.push({ mesh: coneMesh, baseOpacity: 0.72 });

    // Glowing stippled golden pool on the floor underneath the lamp
    const lampPool = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({ map: makeLightPoolTexture('#eab445'), transparent: true, opacity: 0.62, depthWrite: false }),
    );
    lampPool.rotation.x = -Math.PI / 2;
    lampPool.position.set(lampX + 0.1, 0.018, lampZ + 0.1);
    this.roomGroup.add(lampPool);
    this.lampOverlays.push({ mesh: lampPool, baseOpacity: 0.62 });
    this.obstacles.push({ x: lampX, z: lampZ, rx: 0.35, rz: 0.35 });

    // --- Honey-ochre slatted wooden mall bench ---
    const benchX = 2.15;
    const benchZ = 2.05;
    this.addBox(this.roomGroup, 2.2, 0.14, 0.72, woodMat, [benchX, 0.54, benchZ]);
    this.addBox(this.roomGroup, 2.2, 0.48, 0.12, woodMat, [benchX, 0.88, benchZ + 0.3]);
    this.addBox(this.roomGroup, 0.14, 0.52, 0.58, woodMat, [benchX - 0.9, 0.26, benchZ]);
    this.addBox(this.roomGroup, 0.14, 0.52, 0.58, woodMat, [benchX + 0.9, 0.26, benchZ]);
    this.obstacles.push({ x: benchX, z: benchZ, rx: 1.2, rz: 0.48 });

    // --- Hand-drawn botanical paper-cutout potted palms (matching B3!) ---
    const addPalmCutout = (px: number, pz: number, tex: THREE.CanvasTexture, interactive: boolean) => {
      const p = this.createStandee(tex, null, 1.75, interactive ? 'h:palm' : undefined);
      p.group.position.set(px, 0, pz);
      this.roomGroup.add(p.group);
      this.obstacles.push({ x: px, z: pz, rx: 0.48, rz: 0.48 });
      if (interactive) {
        this.targets.set('h:palm', {
          key: 'h:palm',
          stand: [px + 1.05, pz - 0.15],
          anchor: new THREE.Vector3(px, 1.95, pz),
        });
      }
    };
    addPalmCutout(-3.85, 2.25, this.palmTexA, true);
    addPalmCutout(0.2, 2.95, this.palmTexB, false);

    // --- Gerald (B3 sleepy basset hound standee + glowing torch beam on floor!) ---
    const geraldX = 0.65;
    const geraldZ = 0.05;
    const gerald = this.createStandee(this.geraldTex, null, 2.25, 'c:gerald');
    gerald.group.position.set(geraldX, 0, geraldZ);
    gerald.group.visible = showGerald;
    this.roomGroup.add(gerald.group);
    this.actors.set('gerald', gerald);

    // Gerald's warm crayon flashlight beam on the terrazzo tiles
    const torchBeam = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.3),
      new THREE.MeshBasicMaterial({ map: makeTorchBeamTexture(), transparent: true, opacity: 0.7, depthWrite: false }),
    );
    torchBeam.rotation.x = -Math.PI / 2;
    torchBeam.rotation.z = -Math.PI / 4;
    torchBeam.position.set(geraldX + 0.75, 0.022, geraldZ + 0.85);
    torchBeam.visible = showGerald;
    this.roomGroup.add(torchBeam);
    this.lampOverlays.push({ mesh: torchBeam, baseOpacity: 0.7 });

    this.obstacles.push({ x: geraldX, z: geraldZ, rx: 0.55, rz: 0.55 });
    this.targets.set('c:gerald', {
      key: 'c:gerald',
      stand: [geraldX - 1.35, geraldZ + 0.5],
      anchor: new THREE.Vector3(geraldX, 2.55, geraldZ),
    });
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
