import * as THREE from 'three';
import type { Scene } from '../engine/types';
import {
  makeFloorLampPropTexture,
  makeGeraldStandeeTexture,
  makePalmPropTexture,
  makeTabbyStandeeTexture,
} from './standees';
import {
  makeArchedWindowTexture,
  makeClockTexture,
  makeCrayonWallTexture,
  makeGinghamTexture,
  makeKeypadTexture,
  makeLightConeTexture,
  makeLightPoolTexture,
  makeLightShaftTexture,
  makeMallShuttersAssemblyTexture,
  makePaintingTexture,
  makePinkDoorwayTexture,
  makeShadowBlobTexture,
  makeSignTexture,
  makeStarlightBannerTexture,
  makeTerrazzoFloorTexture,
  makeTorchBeamTexture,
  makeTornPaperBackdropTexture,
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
const FRUSTUM_SIZE = 11.5;
const CAM_LOOK_Y = 1.85;
const ISO_RIGHT = new THREE.Vector2(Math.SQRT1_2, -Math.SQRT1_2);
const ISO_UP = new THREE.Vector2(-Math.SQRT1_2, -Math.SQRT1_2);

const INK_COLOR = 0x262e4a;
const PAPER_BG = 0xf4ebd9;
const PAPER_BRIGHT = 0xfbf5e8;
const NORMAL_TINT = new THREE.Color(0xffffff);
const DARK_TINT = new THREE.Color(0x454e78);

/**
 * Three.js 3/4 isometric paper-cutout diorama renderer tuned directly against
 * explore_b3_mall_crayon:
 * - Compact 7.8 × 7.8 × 4.2 isometric cube framed completely inside 1280×720
 * - Hand-torn hexagonal cream cotton paper island + soft drop shadow behind the room
 * - Calm pale terrazzo stone floor grid so light shafts & standees pop
 * - Rich saturated dusty cobalt-slate walls with dark pencil corner hatching
 * - Bold physical 3D ink borders + stepped 5 fps line boil
 * - Only Tabby & Gerald carry cream paper-cutout sticker edges; palms & lamp live directly in the room
 */
export class Room3D {
  readonly domElement: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private roomGroup = new THREE.Group();
  private tornBackdropMesh: THREE.Mesh | null = null;
  private boilGroups: THREE.Object3D[] = [];
  private clickableMeshes: THREE.Object3D[] = [];
  private tintableMats: THREE.MeshBasicMaterial[] = [];
  private raycaster = new THREE.Raycaster();
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private bounds = { minX: -3.25, maxX: 3.25, minZ: -3.25, maxZ: 3.25 };
  private obstacles: Obstacle[] = [];
  private targets = new Map<string, RoomTarget3D>();
  private exits: RoomExit3D[] = [];

  private tabby!: Standee;
  private tabbyIdleTex = makeTabbyStandeeTexture('idle');
  private tabbyWalkTex = makeTabbyStandeeTexture('walk');
  private geraldTex = makeGeraldStandeeTexture();
  private palmTexA = makePalmPropTexture(1);
  private palmTexB = makePalmPropTexture(2);
  private lampPropTex = makeFloorLampPropTexture();
  private tornBackdropTex = makeTornPaperBackdropTexture();
  private shadowTex = makeShadowBlobTexture();

  private actors = new Map<string, Standee>();
  private candleFlames: THREE.Mesh[] = [];
  private lampOverlays: { mesh: THREE.Mesh; baseOpacity: number }[] = [];
  private neonPoolMesh: THREE.Mesh | null = null;
  private neonDoorMat: THREE.MeshBasicMaterial | null = null;
  private lightsOut = false;
  private neonActive = false;

  // Camera framing & gentle zoom
  private camCenter = new THREE.Vector3(0, CAM_LOOK_Y, 0);
  private camZoom = 1.0;
  private targetZoom = 1.0;

  // Stepped 5 fps hand-drawn boil state
  private boilTimer = 0;
  private boilStep = 0;
  private animTime = 0;

  // Player world XZ
  pos = new THREE.Vector2(0, 0.8);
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
      this.pos.set(opts.spawn ? opts.spawn[0] : -0.35, opts.spawn ? opts.spawn[1] : 1.15);
    } else {
      this.buildMallEntrance(opts.showGerald ?? true);
      this.pos.set(opts.spawn ? opts.spawn[0] : -1.05, opts.spawn ? opts.spawn[1] : 0.65);
    }

    // Bold chunky B3 Tabby paper-cutout standee (~45% of wall height, matching B3!)
    this.tabby = this.createStandee(this.tabbyIdleTex, this.tabbyWalkTex, 2.38);
    this.tabby.group.position.set(this.pos.x, 0, this.pos.y);
    this.roomGroup.add(this.tabby.group);

    this.applyLightingState();
    this.updateCameraPose(true);
  }

  spawnForScene(sceneId: string, fromSide?: 'left' | 'right'): [number, number] {
    if (sceneId === 'trattoria') {
      return fromSide === 'right' ? [2.35, -1.6] : [-0.35, 1.15];
    }
    return [-1.05, 0.65];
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
          ? Math.abs(Math.sin(this.walkTime * 11)) * 0.17
          : Math.sin(this.animTime * 2.5) * 0.024;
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
      const pulse = reducedMotion ? 1 : 0.93 + Math.sin(this.animTime * 3.1) * 0.07 + Math.sin(this.animTime * 7.2) * 0.025;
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
        poolMat.opacity = 0.92 * flick;
        this.neonDoorMat.color.setHex(flick > 0.5 ? 0xffffff : 0x5c3d52);
      } else if (this.lightsOut) {
        poolMat.opacity = 0;
        this.neonDoorMat.color.copy(DARK_TINT);
      } else {
        const gentle = reducedMotion ? 1 : 0.92 + Math.sin(this.animTime * 2.3) * 0.08;
        poolMat.opacity = 0.78 * gentle;
        this.neonDoorMat.color.copy(NORMAL_TINT);
      }
    }

    this.updateCameraPose(reducedMotion);
    this.renderer.render(this.scene, this.camera);
  }

  private updateCameraPose(instant: boolean): void {
    // Keep the hexagonal paper island gently centered with subtle breathing follow
    const goalX = clamp(this.pos.x * 0.14, -0.55, 0.55);
    const goalZ = clamp(this.pos.y * 0.14, -0.55, 0.55);
    const k = instant ? 1 : 0.08;
    this.camCenter.x += (goalX - this.camCenter.x) * k;
    this.camCenter.z += (goalZ - this.camCenter.z) * k;
    this.camZoom += (this.targetZoom - this.camZoom) * k;

    this.camera.zoom = this.camZoom;
    this.camera.updateProjectionMatrix();
    // Exact 35.26° isometric elevation so the hexagonal room + torn-paper card align cleanly!
    this.camera.position.set(this.camCenter.x + 14, CAM_LOOK_Y + 13.6, this.camCenter.z + 14);
    this.camera.lookAt(this.camCenter.x, CAM_LOOK_Y, this.camCenter.z);

    if (this.tornBackdropMesh) {
      this.tornBackdropMesh.quaternion.copy(this.camera.quaternion);
    }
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
    const r = 0.38;
    for (const o of this.obstacles) {
      if (Math.abs(x - o.x) < o.rx + r && Math.abs(z - o.z) < o.rz + r) return true;
    }
    return false;
  }

  private clearRoom(): void {
    while (this.roomGroup.children.length) {
      this.roomGroup.remove(this.roomGroup.children[0]);
    }
    this.tornBackdropMesh = null;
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
  // Helpers for bold B3 hand-drawn geometry & ink trim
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

  /** Thick 3D dark-indigo ink trim bar (replaces 1px CG hairlines with physical crayon ink weight!). */
  private addInkBar(w: number, h: number, d: number, x: number, y: number, z: number): void {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.makeMat({ color: INK_COLOR }));
    bar.position.set(x, y, z);
    bar.userData.baseX = x;
    bar.userData.baseY = y;
    this.roomGroup.add(bar);
    this.boilGroups.push(bar);
  }

  private createStandee(
    idleTex: THREE.CanvasTexture,
    walkTex: THREE.CanvasTexture | null,
    height: number,
    targetKey?: string,
    shadowScale = 1,
  ): Standee {
    const group = new THREE.Group();
    const aspect = idleTex.image.width / idleTex.image.height;
    const width = height * aspect;

    // Soft indigo crayon shadow on the floor
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.8 * shadowScale, width * 0.44 * shadowScale),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.022;
    group.add(shadow);

    const mat = this.makeMat({
      map: idleTex,
      transparent: true,
      alphaTest: 0.08,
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
   * Builds the compact 7.8 × 7.8 × 4.2 B3 diorama shell + true hand-torn hexagonal
   * cream cotton paper cutout backdrop + bold physical 3D indigo ink framing.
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
    this.bounds = { minX: -w / 2 + 0.55, maxX: w / 2 - 0.55, minZ: -d / 2 + 0.55, maxZ: d / 2 - 0.55 };
    const wallT = 0.24;

    // 1. Hand-torn hexagonal cream cotton paper island with soft drop shadow behind the room!
    const backMat = this.makeMat({ map: this.tornBackdropTex, transparent: true, depthWrite: false });
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 12.4), backMat);
    // Sit behind (0, CAM_LOOK_Y, 0) along the orthographic view ray so all 6 edges get an even torn margin!
    backdrop.position.set(-5.8, CAM_LOOK_Y - 5.25, -5.8);
    backdrop.renderOrder = -10;
    this.roomGroup.add(backdrop);
    this.tornBackdropMesh = backdrop;

    // 2. Floor slab with bold indigo side bevel
    const floorMat = this.makeMat({ map: opts.floorTex });
    const floorSideMat = this.makeMat({ color: 0x3b4466 });
    this.addBox(
      this.roomGroup,
      w,
      0.26,
      d,
      [floorSideMat, floorSideMat, floorMat, floorSideMat, floorSideMat, floorSideMat],
      [0, -0.13, 0],
      { outline: false },
    );

    // 3. Corner walls with crisp light cap on top & saturated crayon textures inside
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
      { outline: false },
    );

    // Back-right wall (z = -d/2): inside face is +Z (index 4)
    this.addBox(
      this.roomGroup,
      w + wallT,
      h,
      wallT,
      [capMat, capMat, capMat, capMat, rightInside, capMat],
      [-wallT / 2, h / 2, -d / 2 - wallT / 2],
      { outline: false },
    );

    // 4. Bold physical 3D indigo ink outline trim (gives genuine B3 hand-inked line weight!)
    const t = 0.065;
    // Interior corner vertical crease
    this.addInkBar(t, h + 0.04, t, -w / 2, h / 2, -d / 2);
    // Outer left & right vertical edges
    this.addInkBar(t, h + 0.28, t, -w / 2 - wallT, h / 2 - 0.12, d / 2);
    this.addInkBar(t, h + 0.28, t, w / 2, h / 2 - 0.12, -d / 2 - wallT);
    // Top mitered wall rim borders (inner & outer)
    this.addInkBar(t, t, d + wallT, -w / 2, h + 0.01, -wallT / 2);
    this.addInkBar(t, t, d + wallT, -w / 2 - wallT, h + 0.01, -wallT / 2);
    this.addInkBar(w + wallT, t, t, -wallT / 2, h + 0.01, -d / 2);
    this.addInkBar(w + wallT, t, t, -wallT / 2, h + 0.01, -d / 2 - wallT);
    // Front bottom floor borders
    this.addInkBar(w + 0.04, t, t, 0, 0.01, d / 2);
    this.addInkBar(t, t, d + 0.04, w / 2, 0.01, 0);
    this.addInkBar(w + 0.04, t, t, 0, -0.25, d / 2);
    this.addInkBar(t, t, d + 0.04, w / 2, -0.25, 0);
  }

  // =========================================================================
  // Scene 1: La Dolce Notte (Trattoria — Compact B3 Crayon Cutout Style)
  // =========================================================================

  private buildTrattoria(): void {
    const W = 7.8;
    const D = 7.8;
    const H = 4.2;

    this.buildShell({
      w: W,
      d: D,
      h: H,
      floorTex: makeTerrazzoFloorTexture({
        base: '#efe8d9',
        warmTint: '#e3dac8',
        grid: 6,
        terrazzo: false,
        seed: 12,
      }),
      leftWallTex: makeCrayonWallTexture({
        base: '#ded6c8',
        shade: '#433d5c',
        cornerSide: 'right',
        wainscot: '#6b6380',
        seed: 14,
      }),
      rightWallTex: makeCrayonWallTexture({
        base: '#e9e1d2',
        shade: '#433d5c',
        cornerSide: 'left',
        wainscot: '#7a7290',
        seed: 27,
      }),
      wallCapHex: 0xe6dfd2,
    });

    const woodMat = this.makeMat({ map: makeWoodTexture('#a68268', '#262e4a', 17) });
    const clothMat = this.makeMat({ map: makeGinghamTexture('#d96342', '#fbf5e8') });
    const amberShaftTex = makeLightShaftTexture('#eab54a');
    const archedWinTex = makeArchedWindowTexture();

    // --- Two large arched glowing windows on the back-left wall ---
    for (const wz of [-1.4, 1.45]) {
      const winMat = this.makeMat({ map: archedWinTex, transparent: true, alphaTest: 0.1 });
      const winPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 2.5), winMat);
      winPlane.rotation.y = Math.PI / 2;
      winPlane.position.set(-W / 2 + 0.04, 2.35, wz);
      winPlane.userData.targetKey = 'h:windows';
      this.clickableMeshes.push(winPlane);
      this.roomGroup.add(winPlane);

      // Perspective-aligned golden crayon light shaft across the pale stone floor
      const shaft = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 1.85),
        new THREE.MeshBasicMaterial({ map: amberShaftTex, transparent: true, opacity: 0.62, depthWrite: false }),
      );
      shaft.rotation.x = -Math.PI / 2;
      shaft.position.set(-W / 2 + 1.65, 0.018, wz);
      this.roomGroup.add(shaft);
      this.lampOverlays.push({ mesh: shaft, baseOpacity: 0.62 });
    }
    this.targets.set('h:windows', {
      key: 'h:windows',
      stand: [-2.7, 0.05],
      anchor: new THREE.Vector3(-W / 2 + 0.3, 3.1, 0.0),
    });

    // --- Three cozy dining tables (walkable all around!) ---
    const addTable = (x: number, z: number, withClues: boolean) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const tKey = withClues ? 'h:tablecloth' : undefined;

      const tShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.15, 2.0),
        new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.36, depthWrite: false }),
      );
      tShadow.rotation.x = -Math.PI / 2;
      tShadow.position.y = 0.016;
      g.add(tShadow);

      this.addBox(g, 1.4, 0.84, 1.4, clothMat, [0, 0.44, 0], { targetKey: tKey });

      for (const side of [-1, 1]) {
        this.addBox(g, 0.44, 0.46, 0.44, woodMat, [side * 0.92, 0.24, 0]);
        this.addBox(g, 0.1, 0.56, 0.44, woodMat, [side * 1.1, 0.68, 0]);
      }

      this.addBox(g, 0.11, 0.32, 0.11, this.makeMat({ color: PAPER_BRIGHT }), [0, 1.03, 0]);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.07, 0.19, 6),
        new THREE.MeshBasicMaterial({ color: 0xf4c44e }),
      );
      flame.position.set(0, 1.29, 0);
      g.add(flame);
      this.candleFlames.push(flame);

      if (withClues) {
        this.addBox(g, 0.44, 0.04, 0.36, this.makeMat({ color: 0xfffdf7 }), [-0.36, 0.9, 0.34], { targetKey: 'h:bill' });
        this.targets.set('h:bill', {
          key: 'h:bill',
          stand: [x - 0.55, z + 1.35],
          anchor: new THREE.Vector3(x - 0.36, 1.9, z + 0.15),
        });

        this.addBox(g, 0.24, 0.04, 0.38, this.makeMat({ color: 0x8db2cf }), [0.38, 0.9, 0.32], { targetKey: 'h:phone' });
        this.targets.set('h:phone', {
          key: 'h:phone',
          stand: [x + 0.55, z + 1.35],
          anchor: new THREE.Vector3(x + 0.38, 1.9, z + 0.15),
        });

        this.targets.set('h:tablecloth', {
          key: 'h:tablecloth',
          stand: [x, z + 1.4],
          anchor: new THREE.Vector3(x, 2.0, z),
        });
      }

      this.roomGroup.add(g);
      this.obstacles.push({ x, z, rx: 0.98, rz: 0.85 });
    };

    addTable(-0.1, -0.35, true);
    addTable(-2.1, 1.95, false);
    addTable(2.05, 1.55, false);

    // --- Host podium with closing checklist ---
    const podiumX = -2.75;
    const podiumZ = -2.55;
    this.addBox(this.roomGroup, 0.86, 1.3, 0.76, woodMat, [podiumX, 0.66, podiumZ], { targetKey: 'h:checklist' });
    this.addBox(this.roomGroup, 0.54, 0.06, 0.44, this.makeMat({ color: PAPER_BRIGHT }), [podiumX, 1.35, podiumZ], { targetKey: 'h:checklist' });
    this.obstacles.push({ x: podiumX, z: podiumZ, rx: 0.5, rz: 0.46 });
    this.targets.set('h:checklist', {
      key: 'h:checklist',
      stand: [podiumX + 0.7, podiumZ + 1.0],
      anchor: new THREE.Vector3(podiumX, 1.95, podiumZ),
    });

    // --- Back-right wall props: Sign, 2:00 Clock, Paintings, Dark Exit Door ---
    const signTex = makeSignTexture('La Dolce Notte', { bg: '#fbf5e8', ink: '#262e4a', border: '#d96342', size: 52 });
    this.addBox(this.roomGroup, 2.35, 0.68, 0.12, this.makeMat({ map: signTex }), [-1.6, 3.15, -D / 2 + 0.06]);

    const clockMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.12, 22),
      [
        this.makeMat({ color: INK_COLOR }),
        this.makeMat({ map: makeClockTexture() }),
        this.makeMat({ color: INK_COLOR }),
      ],
    );
    clockMesh.rotation.x = Math.PI / 2;
    clockMesh.position.set(0.15, 3.05, -D / 2 + 0.08);
    clockMesh.userData.targetKey = 'h:clock';
    this.clickableMeshes.push(clockMesh);
    this.roomGroup.add(clockMesh);
    this.targets.set('h:clock', {
      key: 'h:clock',
      stand: [0.15, -D / 2 + 1.15],
      anchor: new THREE.Vector3(0.15, 3.55, -D / 2 + 0.1),
    });

    const p1 = this.makeMat({ map: makePaintingTexture('hills') });
    const p2 = this.makeMat({ map: makePaintingTexture('tower') });
    const p3 = this.makeMat({ map: makePaintingTexture('pasta') });
    this.addBox(this.roomGroup, 0.74, 0.64, 0.08, p1, [1.18, 2.95, -D / 2 + 0.05], { targetKey: 'h:paintings' });
    this.addBox(this.roomGroup, 0.56, 0.7, 0.08, p2, [1.88, 3.02, -D / 2 + 0.05], { targetKey: 'h:paintings' });
    this.addBox(this.roomGroup, 0.56, 0.46, 0.08, p3, [1.32, 2.25, -D / 2 + 0.05], { targetKey: 'h:paintings' });
    this.targets.set('h:paintings', {
      key: 'h:paintings',
      stand: [1.45, -D / 2 + 1.15],
      anchor: new THREE.Vector3(1.45, 3.45, -D / 2 + 0.1),
    });

    // Dark moody exit doorway into Starlight Mall
    const doorX = 2.95;
    this.addBox(this.roomGroup, 1.32, 2.48, 0.16, this.makeMat({ color: 0x35314d }), [doorX, 1.24, -D / 2 + 0.06], { exitTo: 'mall-entrance' });
    const exitSignTex = makeSignTexture('EXIT', { bg: '#d96342', ink: '#fbf5e8', border: '#262e4a', size: 68 });
    this.addBox(this.roomGroup, 0.82, 0.34, 0.14, this.makeMat({ map: exitSignTex }), [doorX, 2.82, -D / 2 + 0.1], { exitTo: 'mall-entrance' });
    this.exits.push({
      to: 'mall-entrance',
      side: 'right',
      pos: [doorX, -D / 2 + 0.8],
      radius: 1.0,
      anchor: new THREE.Vector3(doorX, 3.95, -D / 2 + 0.15),
    });
  }

  // =========================================================================
  // Scene 2: Starlight Mall Main Entrance (Faithful B3 Mockup!)
  // =========================================================================

  private buildMallEntrance(showGerald: boolean): void {
    const W = 7.8;
    const D = 7.8;
    const H = 4.2;

    this.buildShell({
      w: W,
      d: D,
      h: H,
      floorTex: makeTerrazzoFloorTexture({
        base: '#eae4d7',
        warmTint: '#e1dbd0',
        grid: 6,
        terrazzo: true,
        seed: 51,
      }),
      leftWallTex: makeCrayonWallTexture({
        base: '#66779c',
        shade: '#2b3557',
        cornerSide: 'right',
        seed: 61,
      }),
      rightWallTex: makeCrayonWallTexture({
        base: '#798aad',
        shade: '#2b3557',
        cornerSide: 'left',
        seed: 73,
      }),
      wallCapHex: 0xd6dced,
    });

    const woodMat = this.makeMat({ map: makeWoodTexture('#d6a85e', '#262e4a', 88) });

    // --- Left wall: Deeply recessed blush-pink Trattoria doorway + wall notice ---
    const doorZ = 0.65;
    this.neonDoorMat = new THREE.MeshBasicMaterial({ map: makePinkDoorwayTexture() });
    const doorPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.75), this.neonDoorMat);
    doorPlane.rotation.y = Math.PI / 2;
    doorPlane.position.set(-W / 2 + 0.04, 1.38, doorZ);
    doorPlane.userData.exitTo = 'trattoria';
    this.clickableMeshes.push(doorPlane);
    this.roomGroup.add(doorPlane);

    // Notice poster right beside doorway (exact B3 placement!)
    const noticeMat = this.makeMat({ map: makeWallNoticeTexture() });
    const notice = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.84), noticeMat);
    notice.rotation.y = Math.PI / 2;
    notice.position.set(-W / 2 + 0.04, 2.15, doorZ - 1.65);
    this.roomGroup.add(notice);

    // Crisp rectangular perspective blush-pink light shaft pouring out onto terrazzo tiles!
    const pinkShaftTex = makeLightShaftTexture('#eb8aa8');
    this.neonPoolMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.95),
      new THREE.MeshBasicMaterial({ map: pinkShaftTex, transparent: true, opacity: 0.78, depthWrite: false }),
    );
    this.neonPoolMesh.rotation.x = -Math.PI / 2;
    this.neonPoolMesh.position.set(-W / 2 + 1.9, 0.018, doorZ);
    this.roomGroup.add(this.neonPoolMesh);

    this.exits.push({
      to: 'trattoria',
      side: 'left',
      pos: [-W / 2 + 0.8, doorZ],
      radius: 1.0,
      anchor: new THREE.Vector3(-W / 2 + 0.2, 3.85, doorZ),
    });

    // --- Back-right wall: Huge curved STARLIGHT MALL banner + recessed shutters + keypad ---
    const bannerMat = this.makeMat({ map: makeStarlightBannerTexture(), transparent: true, alphaTest: 0.08 });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(4.55, 1.68), bannerMat);
    banner.position.set(-0.05, 3.45, -D / 2 + 0.09);
    this.roomGroup.add(banner);

    const shutterMat = this.makeMat({ map: makeMallShuttersAssemblyTexture() });
    const shutters = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 2.82), shutterMat);
    shutters.position.set(-0.05, 1.42, -D / 2 + 0.05);
    shutters.userData.targetKey = 'h:shutters';
    this.clickableMeshes.push(shutters);
    this.roomGroup.add(shutters);
    this.targets.set('h:shutters', {
      key: 'h:shutters',
      stand: [-0.05, -D / 2 + 1.25],
      anchor: new THREE.Vector3(-0.05, 2.85, -D / 2 + 0.15),
    });

    // Chunky 3D security keypad box to the right of the shutters
    const keypadMat = this.makeMat({ map: makeKeypadTexture() });
    this.addBox(this.roomGroup, 0.52, 0.74, 0.14, keypadMat, [2.45, 1.56, -D / 2 + 0.1], { targetKey: 'h:panel' });
    this.targets.set('h:panel', {
      key: 'h:panel',
      stand: [2.45, -D / 2 + 1.15],
      anchor: new THREE.Vector3(2.45, 2.35, -D / 2 + 0.15),
    });

    // --- Tall Corner Mall Floor Lamp + Wide Stippled Golden Crayon Light Cone! ---
    const lampX = -2.65;
    const lampZ = -2.45;
    const lampProp = this.createStandee(this.lampPropTex, null, 3.3, undefined, 0.75);
    lampProp.group.position.set(lampX, 0, lampZ);
    this.roomGroup.add(lampProp.group);

    // Wide stippled golden crayon cone pouring down from the shade!
    const coneMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.05, 2.65),
      new THREE.MeshBasicMaterial({ map: makeLightConeTexture('#eab54a'), transparent: true, opacity: 0.78, depthWrite: false }),
    );
    coneMesh.position.set(lampX + 0.04, 1.28, lampZ + 0.04);
    coneMesh.rotation.y = Math.PI / 4;
    this.roomGroup.add(coneMesh);
    this.lampOverlays.push({ mesh: coneMesh, baseOpacity: 0.78 });

    // Glowing stippled golden pool spreading out across the terrazzo floor!
    const lampPool = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({ map: makeLightPoolTexture('#eab54a'), transparent: true, opacity: 0.7, depthWrite: false }),
    );
    lampPool.rotation.x = -Math.PI / 2;
    lampPool.position.set(lampX + 0.2, 0.019, lampZ + 0.25);
    this.roomGroup.add(lampPool);
    this.lampOverlays.push({ mesh: lampPool, baseOpacity: 0.7 });
    this.obstacles.push({ x: lampX, z: lampZ, rx: 0.35, rz: 0.35 });

    // --- Chunky Honey-Ochre Wooden Bench aligned parallel to the bottom-right floor edge (exact B3 angle!) ---
    const benchX = 1.95;
    const benchZ = 1.75;
    const benchGroup = new THREE.Group();
    benchGroup.position.set(benchX, 0, benchZ);
    benchGroup.rotation.y = Math.PI / 2;

    const benchShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.4),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.36, depthWrite: false }),
    );
    benchShadow.rotation.x = -Math.PI / 2;
    benchShadow.position.set(0, 0.016, 0.1);
    benchGroup.add(benchShadow);

    this.addBox(benchGroup, 2.35, 0.16, 0.78, woodMat, [0, 0.62, 0]);
    this.addBox(benchGroup, 2.35, 0.56, 0.14, woodMat, [0, 1.0, 0.32]);
    this.addBox(benchGroup, 0.16, 0.62, 0.62, woodMat, [-0.96, 0.31, 0]);
    this.addBox(benchGroup, 0.16, 0.62, 0.62, woodMat, [0.96, 0.31, 0]);
    this.roomGroup.add(benchGroup);
    this.obstacles.push({ x: benchX, z: benchZ, rx: 0.55, rz: 1.25 });

    // --- Lush Botanical Potted Palms (NO white sticker borders — drawn directly into room!) ---
    const addPalmProp = (px: number, pz: number, tex: THREE.CanvasTexture, interactive: boolean) => {
      const p = this.createStandee(tex, null, 2.05, interactive ? 'h:palm' : undefined, 0.85);
      p.group.position.set(px, 0, pz);
      this.roomGroup.add(p.group);
      this.obstacles.push({ x: px, z: pz, rx: 0.45, rz: 0.45 });
      if (interactive) {
        this.targets.set('h:palm', {
          key: 'h:palm',
          stand: [px + 1.05, pz - 0.25],
          anchor: new THREE.Vector3(px, 2.25, pz),
        });
      }
    };
    addPalmProp(-3.15, 2.5, this.palmTexA, true);
    addPalmProp(0.25, 3.05, this.palmTexB, false);

    // --- Gerald (chunky B3 sleepy basset hound standee + crisp golden flashlight beam toward bench!) ---
    const geraldX = 0.25;
    const geraldZ = -0.35;
    const gerald = this.createStandee(this.geraldTex, null, 2.65, 'c:gerald');
    gerald.group.position.set(geraldX, 0, geraldZ);
    gerald.group.visible = showGerald;
    this.roomGroup.add(gerald.group);
    this.actors.set('gerald', gerald);

    // Gerald's flashlight beam pointing down-right from his torch straight toward the bench!
    const torchBeam = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.35),
      new THREE.MeshBasicMaterial({ map: makeTorchBeamTexture(), transparent: true, opacity: 0.8, depthWrite: false }),
    );
    torchBeam.rotation.x = -Math.PI / 2;
    torchBeam.rotation.z = -Math.PI / 4 + 0.35;
    torchBeam.position.set(geraldX + 1.35, 0.024, geraldZ + 0.35);
    torchBeam.visible = showGerald;
    this.roomGroup.add(torchBeam);
    this.lampOverlays.push({ mesh: torchBeam, baseOpacity: 0.8 });

    this.obstacles.push({ x: geraldX, z: geraldZ, rx: 0.52, rz: 0.52 });
    this.targets.set('c:gerald', {
      key: 'c:gerald',
      stand: [geraldX - 1.25, geraldZ + 0.75],
      anchor: new THREE.Vector3(geraldX, 2.95, geraldZ),
    });
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
