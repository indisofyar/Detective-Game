import * as THREE from 'three';
import { type FloorPlan, floorOutline, STAGE_H, wallFootAt } from './floor';
import { AIR_AND_SHADOW, LIGHT_MAIN, MIX, SCREEN } from './light-shaders';
import { roomLights } from './room-lights';

// Lights the rooms. A room is still drawn as flat pictures sorted by depth, but
// nothing is drawn straight to the screen. Each frame it is drawn as:
//   1. colour: the pictures, at full brightness
//   2. foot:   for every pixel of a standing picture, where on the floor it stands
//   3. cast:   the standing pictures' shapes, small and blurred, for soft shadows
//   4. over:   what goes on top without being lit (sparkles, the restaurant's window light)
// From those and the shape of the floor, the light shader knows where each pixel is in
// the room, so lamps can light it and Tabby's shadow can fall on it. The light is
// worked out at one pixel per stage px or less, and then mixed with the colours at
// full sharpness. What lights each room is in room-lights.ts.

const MAX_CASTERS = 14;
/** How far past the screen's edge shadows are cast from, in stage px. */
const MARGIN = 160;
/** Pixels of the shadow shapes per stage px. */
const CAST_SCALE = 0.4;
/** Pictures shorter than this cast no shadow. */
const MIN_CASTER = 24;
/** The still moment shown to players who ask for less motion. */
const STILL_TIME = 5.2;
/** How finely the light is worked out, in px per stage px, from best to fastest. */
const DETAIL = [1, 0.75, 0.6, 0.45];
/** Slower than this many seconds a frame, and the light gets coarser. */
const SLOW_FRAME = 1 / 45;

/** Which kind of picture the foot pass marks a pixel as. */
const PROP = 0.25;
const PERSON = 0.35;
const TABBY = 0.5;
const SELF_LIT = 1;

export interface LightState {
  /** Tabby's feet on the stage, and her height. A height of 0 leaves her out. */
  tabby: { x: number; y: number; height: number };
  /** 0 to 1: how far Tabby is in a pool of the restaurant's window light. */
  tabbyLit: number;
  /** How bright the mall's neon is: 1 is normal. */
  neon: number;
  /** 0 to 1: Dead Cute's floor flashing. */
  flash: number;
  phase: number;
  reducedMotion: boolean;
}

interface Passes {
  foot: THREE.ShaderMaterial;
  cast: THREE.ShaderMaterial;
  over: THREE.MeshBasicMaterial | THREE.ShaderMaterial;
}

const PASS_VERTEX = `varying vec2 vUv;
#include <clipping_planes_pars_vertex>
void main(){ vUv=uv; vec4 mvPosition=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <clipping_planes_vertex>
}`;
const passFragment = (main: string) => `varying vec2 vUv; uniform sampler2D map; uniform vec4 uMark; uniform float opacity;
#include <clipping_planes_pars_fragment>
void main(){
#include <clipping_planes_fragment>
${main} }`;
const FULL_VERTEX = `in vec3 position; in vec2 uv; out vec2 v; void main(){ v=vec2(uv.x,1.-uv.y); gl_Position=vec4(position.xy,0.,1.); }`;

export class Lighting {
  private color: THREE.WebGLRenderTarget;
  private foot: THREE.WebGLRenderTarget;
  private cast: THREE.WebGLRenderTarget;
  private over: THREE.WebGLRenderTarget;
  private light: THREE.WebGLRenderTarget;
  private castCamera = new THREE.OrthographicCamera(0, 1, 1, 0, -200, 200);
  private passes = new WeakMap<THREE.Mesh, Passes>();
  private white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private quadScene = new THREE.Scene();
  private quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private shaders = new Map<string, THREE.ShaderMaterial>();
  private masks = new Map<string, THREE.Texture>();
  private mix: THREE.ShaderMaterial;
  private room: string | null = null;
  private broken = false;
  private time = 0;
  private detail = 0;
  private frameTime = 0;
  private frames = 0;
  /** The frame time that led to the last step down, until that step has proved its worth. */
  private slowTime = 0;
  private settled = false;

  private uniforms = {
    uColor: { value: null as THREE.Texture | null },
    uFoot: { value: null as THREE.Texture | null },
    uCast: { value: null as THREE.Texture | null },
    uWall: { value: null as THREE.Texture | null },
    uMask: { value: null as THREE.Texture | null },
    uWallX: { value: new THREE.Vector2() },
    uBounds: { value: new THREE.Vector4() },
    uView: { value: new THREE.Vector4() },
    uCastView: { value: new THREE.Vector4() },
    uBox: { value: Array.from({ length: MAX_CASTERS }, () => new THREE.Vector4()) },
    uBoxFoot: { value: new Array<number>(MAX_CASTERS).fill(0) },
    uBoxes: { value: 0 },
    uTabby: { value: new THREE.Vector4() },
    uTabbyLit: { value: 0 },
    uNeon: { value: 1 },
    uFlash: { value: 0 },
    uPhase: { value: 0 },
    uTime: { value: 0 },
    uLook: { value: 0 },
    uSpeaker: { value: new THREE.Vector4() },
  };

  /** `shadow` is the picture of the soft shadows drawn under things: part of the floor, not a standing thing. */
  constructor(private renderer: THREE.WebGLRenderer, private shadow: THREE.Texture, touch: boolean) {
    this.color = target({ filter: THREE.LinearFilter, screenColors: true, depth: true });
    this.foot = target({ filter: THREE.NearestFilter });
    this.cast = target({ filter: THREE.LinearFilter, mipmaps: true });
    this.over = target({ filter: THREE.NearestFilter, screenColors: true });
    this.light = target({ filter: THREE.LinearFilter, count: 2 });
    this.white.needsUpdate = true;
    // A device that can't run these shaders shows the rooms as painted.
    renderer.debug.onShaderError = (gl, program) => {
      console.error('Room lighting is off:', gl.getProgramInfoLog(program));
      this.broken = true;
    };
    this.detail = touch ? 1 : 0;
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    this.mix = this.fullScreen(SCREEN + MIX, {
      uColor: this.uniforms.uColor,
      uFoot: this.uniforms.uFoot,
      uView: this.uniforms.uView,
      uTime: this.uniforms.uTime,
      uLight: { value: this.light.textures[0] },
      uAir: { value: this.light.textures[1] },
      uOver: { value: this.over.texture },
      uSwing: { value: new THREE.Vector4() },
    });
  }

  /** Gets a room ready to be lit. `paintings` are its backdrop pictures and the stage x each one covers. */
  setRoom(id: string, floor: FloorPlan, paintings: { image: CanvasImageSource; x0: number; x1: number }[]): void {
    const spec = roomLights[id];
    this.room = spec ? id : null;
    if (!spec) return;
    const { bounds } = floor;
    // Where the wall meets the floor, for every 2 px across
    const [x0, step, n] = [bounds.x0 - 400, 2, Math.ceil((bounds.x1 - bounds.x0 + 800) / 2)];
    const outline = floorOutline(floor);
    this.uniforms.uWall.value?.dispose();
    const wall = new THREE.DataTexture(Float32Array.from({ length: n }, (_, i) => wallFootAt(outline, x0 + i * step)), n, 1, THREE.RedFormat, THREE.FloatType);
    wall.needsUpdate = true;
    this.uniforms.uWall.value = wall;
    this.uniforms.uWallX.value.set(x0, step);
    this.uniforms.uBounds.value.set(bounds.x0, bounds.y0, bounds.x1 - bounds.x0, bounds.y1 - bounds.y0);
    let mask = this.masks.get(id);
    if (!mask) this.masks.set(id, (mask = paintedMask(bounds, paintings)));
    this.uniforms.uMask.value = mask;
    if (!this.shaders.has(id)) this.shaders.set(id, this.fullScreen(SCREEN + AIR_AND_SHADOW + spec.glsl + LIGHT_MAIN, this.uniforms));
    (this.mix.uniforms.uSwing.value as THREE.Vector4).set(...(spec.swing ?? [0, 0, 0, 0]));
    this.shaders.get(id)!.uniforms.uSwing = this.mix.uniforms.uSwing;
  }

  /** True if the room has lights of its own; otherwise it is drawn as painted. */
  get ready(): boolean {
    return this.room !== null && !this.broken;
  }

  /** Draws the scene lit. Things marked userData.overlay go on top, unlit. */
  render(scene: THREE.Scene, camera: THREE.OrthographicCamera, state: LightState, dt: number): void {
    const { renderer, uniforms: u } = this;
    this.watchSpeed(dt);
    this.time = state.reducedMotion ? STILL_TIME : this.time + dt;
    this.fitTargets();
    const view = shown(camera);
    u.uView.value.set(...view);
    u.uCastView.value.set(view[0] - MARGIN, view[1] - MARGIN, view[2] + MARGIN * 2, view[3] + MARGIN * 2);
    u.uTime.value = this.time;
    u.uTabby.value.set(state.tabby.x, state.tabby.y, state.tabby.height, 0);
    u.uTabbyLit.value = state.tabbyLit;
    u.uNeon.value = state.neon;
    u.uFlash.value = state.flash;
    u.uPhase.value = state.phase;
    const dbg = window as unknown as { __look?: number; __speaker?: number[] };
    u.uLook.value = dbg.__look ?? 0;
    u.uSpeaker.value.set(...((dbg.__speaker ?? [0, 0, 0, 0]) as [number, number, number, number]));

    // Sort everything drawn into what it is
    const flat: THREE.Mesh[] = []; // the painting, the pictures on its walls, soft shadows
    const standing: THREE.Mesh[] = [];
    const extra: THREE.Mesh[] = []; // light and sparkles
    scene.updateMatrixWorld();
    scene.traverseVisible((o) => {
      const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
      if (!m.isMesh) return;
      if (m.userData.overlay || m.material.blending === THREE.AdditiveBlending) extra.push(m);
      else if (m.matrixWorld.elements[14] > 0 && m.material.map !== this.shadow) standing.push(m);
      else flat.push(m);
    });
    const show = (list: THREE.Mesh[], on: boolean) => { for (const m of list) m.visible = on; };
    /** Draws the scene with some things swapped to another material. */
    const pass = (to: THREE.WebGLRenderTarget, by: THREE.Camera, swap: [THREE.Mesh[], keyof Passes][]) => {
      const kept: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
      for (const [list, kind] of swap) for (const m of list) {
        kept.push([m, m.material]);
        m.material = this.passFor(m)[kind];
      }
      renderer.setRenderTarget(to);
      renderer.clear();
      renderer.render(scene, by);
      for (const [m, mat] of kept) m.material = mat;
    };

    const autoClear = renderer.autoClear;
    const clearColor = renderer.getClearColor(new THREE.Color());
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 0);
    for (const m of [...standing, ...extra]) this.sync(m);

    show(extra, false);
    pass(this.color, camera, []);
    show(flat, false);
    pass(this.foot, camera, [[standing, 'foot']]);
    this.placeCasters(standing);
    const [cx, cy, cw, ch] = u.uCastView.value.toArray();
    Object.assign(this.castCamera, { left: cx, right: cx + cw, top: STAGE_H - cy, bottom: STAGE_H - cy - ch });
    this.castCamera.updateProjectionMatrix();
    pass(this.cast, this.castCamera, [[standing, 'cast']]);
    show(extra, true);
    pass(this.over, camera, [[standing, 'over'], [extra, 'over']]);
    show(flat, true);

    u.uColor.value = this.color.texture;
    u.uFoot.value = this.foot.texture;
    u.uCast.value = this.cast.texture;
    this.draw(this.shaders.get(this.room!)!, this.light);
    this.draw(this.mix, null);
    renderer.setClearColor(clearColor, 1);
    renderer.autoClear = autoClear;
  }

  /**
   * Works the light out more coarsely when frames come slowly. If a step doesn't help
   * (a phone in Low Power Mode shows 30 frames a second whatever it draws), it goes
   * back and leaves it there.
   */
  private watchSpeed(dt: number): void {
    if (dt <= 0 || this.settled) return;
    this.frameTime = this.frameTime ? this.frameTime * 0.95 + dt * 0.05 : dt;
    if (++this.frames < 90) return;
    if (this.slowTime && this.frameTime > this.slowTime * 0.9) {
      this.detail--;
      this.settled = true;
    } else if (this.frameTime > SLOW_FRAME) {
      if (this.detail === DETAIL.length - 1) return;
      this.slowTime = this.frameTime;
      this.detail++;
    } else {
      this.slowTime = 0;
    }
    this.frames = 0;
    this.frameTime = 0;
  }

  private fitTargets(): void {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const stage = this.renderer.getSize(new THREE.Vector2());
    for (const t of [this.color, this.foot, this.over]) t.setSize(size.x, size.y);
    const k = Math.min(DETAIL[this.detail], size.x / stage.x);
    this.light.setSize(Math.round(stage.x * k), Math.round(stage.y * k));
    this.cast.setSize(Math.round((stage.x + MARGIN * 2) * CAST_SCALE), Math.round((stage.y + MARGIN * 2) * CAST_SCALE));
  }

  /** The things that cast shadows: a box round each picture, and where it stands. */
  private placeCasters(standing: THREE.Mesh[]): void {
    const { uBox, uBoxFoot, uBoxes, uCastView } = this.uniforms;
    const [x, y, w, h] = uCastView.value.toArray();
    const box = new THREE.Box3();
    let n = 0;
    for (const m of standing) {
      if (n === MAX_CASTERS) break;
      if (m.userData.isTabby || m.userData.selfLit) continue;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
      const [top, bottom] = [STAGE_H - box.max.y, STAGE_H - box.min.y];
      if (bottom - top < MIN_CASTER || box.max.x < x || box.min.x > x + w || bottom < y || top > y + h) continue;
      uBox.value[n].set(box.min.x, top, box.max.x, bottom);
      uBoxFoot.value[n++] = footOf(m);
    }
    uBoxes.value = n;
  }

  private passFor(mesh: THREE.Mesh): Passes {
    let p = this.passes.get(mesh);
    if (!p) {
      const shader = (main: string, blending: Partial<THREE.ShaderMaterialParameters>) =>
        new THREE.ShaderMaterial({
          vertexShader: PASS_VERTEX,
          fragmentShader: passFragment(main),
          uniforms: { map: { value: null }, uMark: { value: new THREE.Vector4() }, opacity: { value: 1 } },
          transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, clipping: true, ...blending,
        });
      const src = mesh.material as THREE.MeshBasicMaterial;
      const own = mesh.userData.overlay || src.blending === THREE.AdditiveBlending;
      const over = own
        ? src.clone()
        : shader('gl_FragColor=vec4(0.,0.,0.,texture2D(map,vUv).a*opacity);', { blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
      if (own && src.blending === THREE.AdditiveBlending) {
        // Light adds to the colour and covers nothing.
        Object.assign(over, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
      }
      p = {
        foot: shader('if(texture2D(map,vUv).a*opacity<.5)discard; gl_FragColor=vec4(uMark.rgb,1.);', { blending: THREE.NoBlending }),
        cast: shader('gl_FragColor=vec4(1.-uMark.a,uMark.a,step(.3,uMark.b)*step(uMark.b,.6),1.)*texture2D(map,vUv).a;', { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }),
        over,
      };
      this.passes.set(mesh, p);
    }
    return p;
  }

  /** Copies what changes from frame to frame (the picture, how see-through it is) to a thing's other materials. */
  private sync(mesh: THREE.Mesh): void {
    const src = mesh.material as THREE.MeshBasicMaterial;
    const { foot, cast, over } = this.passFor(mesh);
    if (over instanceof THREE.MeshBasicMaterial) {
      over.map = src.map;
      over.opacity = src.opacity;
      over.color.copy(src.color);
      return;
    }
    const at = Math.round((footOf(mesh) + 2000) * 16);
    const kind = mesh.userData.isTabby ? TABBY : mesh.userData.selfLit ? SELF_LIT : mesh.userData.isPerson ? PERSON : PROP;
    for (const m of [foot, cast, over]) {
      m.clippingPlanes = src.clippingPlanes;
      m.uniforms.map.value = src.map ?? this.white;
      m.uniforms.opacity.value = src.opacity;
      m.uniforms.uMark.value.set((at >> 8) / 255, (at & 255) / 255, kind, kind === TABBY ? 1 : 0);
    }
  }

  private fullScreen(fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.RawShaderMaterial {
    return new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: FULL_VERTEX, fragmentShader, uniforms: { ...uniforms },
      depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
    });
  }

  private draw(material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.quadScene, this.quadCamera);
  }
}

/** Where a picture stands, as the stage y of its feet. Rooms place things in depth by that, or say it in userData.foot. */
function footOf(mesh: THREE.Mesh): number {
  return (mesh.userData.foot as number | undefined) ?? (mesh.parent?.userData.foot as number | undefined) ?? mesh.matrixWorld.elements[14] / 0.05;
}

function target(opts: { filter: THREE.MagnificationTextureFilter; mipmaps?: boolean; screenColors?: boolean; depth?: boolean; count?: number }): THREE.WebGLRenderTarget {
  const t = new THREE.WebGLRenderTarget(1, 1, {
    magFilter: opts.filter,
    minFilter: opts.mipmaps ? THREE.LinearMipmapLinearFilter : opts.filter,
    generateMipmaps: !!opts.mipmaps,
    depthBuffer: !!opts.depth,
    count: opts.count ?? 1,
  });
  if (opts.screenColors) {
    // Holds colours just as the screen would, so 8 bits are enough and see-through edges mix the same way.
    // three.js only does that for headset targets, so this passes for one.
    t.texture.colorSpace = THREE.SRGBColorSpace;
    t.texture.internalFormat = 'RGBA8';
    (t as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  }
  return t;
}

/** What the camera shows, as a stage box: x, y, width, height. */
export function shown(c: THREE.OrthographicCamera): [number, number, number, number] {
  const [w, h] = [(c.right - c.left) / c.zoom, (c.top - c.bottom) / c.zoom];
  return [c.position.x + (c.left + c.right) / 2 - w / 2, STAGE_H - (c.position.y + (c.top + c.bottom) / 2 + h / 2), w, h];
}

/** Which part of a painting is room and which is bare paper round it: white is room, with a soft edge. */
function paintedMask(b: FloorPlan['bounds'], paintings: { image: CanvasImageSource; x0: number; x1: number }[]): THREE.Texture {
  const w = 480;
  const h = Math.round((w * (b.y1 - b.y0)) / (b.x1 - b.x0));
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const k = w / (b.x1 - b.x0);
  for (const p of paintings) ctx.drawImage(p.image, (p.x0 - b.x0) * k, 0, (p.x1 - p.x0) * k, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const mask = roomMask(px, w, h);
  const out = new Uint8Array(w * h * 4);
  mask.forEach((v, i) => out.fill(v, i * 4, i * 4 + 4));
  const tex = new THREE.DataTexture(out, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Finds the room in a painting's pixels (4 bytes each): everything that paper-coloured
 * pixels don't reach from the edge. Returns 0 to 255 for each pixel.
 */
export function roomMask(px: ArrayLike<number>, w: number, h: number): Uint8Array {
  const paper = [px[4 * (w + 1)], px[4 * (w + 1) + 1], px[4 * (w + 1) + 2]];
  const isPaper = (i: number) => Math.max(...paper.map((c, j) => Math.abs(px[i * 4 + j] - c))) < 18;
  const room = new Uint8Array(w * h).fill(255);
  const edge: number[] = [];
  const reach = (i: number) => {
    if (!room[i] || !isPaper(i)) return;
    room[i] = 0;
    edge.push(i);
  };
  // A painting that goes right to its edges has no paper round it.
  if (paper.some((c) => c < 200)) return room;
  for (let x = 0; x < w; x++) (reach(x), reach((h - 1) * w + x));
  for (let y = 0; y < h; y++) (reach(y * w), reach(y * w + w - 1));
  while (edge.length) {
    const i = edge.pop()!;
    const x = i % w;
    if (x > 0) reach(i - 1);
    if (x < w - 1) reach(i + 1);
    if (i >= w) reach(i - w);
    if (i < w * (h - 1)) reach(i + w);
  }
  // Drop stray brush marks and thin bits, pull in from the ragged edge, and soften it.
  return blur(shrink(grow(shrink(room, w, h, 3), w, h, 3), w, h, 2), w, h, 1);
}

/** Runs `pick` over the 2r + 1 pixels round each one, across and then down. Past the edge counts as the edge. */
function sweep(src: Uint8Array, w: number, h: number, r: number, pick: (vals: number[]) => number): Uint8Array {
  let from = src;
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const to = new Uint8Array(w * h);
    const vals = new Array<number>(2 * r + 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      for (let k = -r; k <= r; k++) vals[k + r] = from[Math.min(h - 1, Math.max(0, y + k * dy)) * w + Math.min(w - 1, Math.max(0, x + k * dx))];
      to[y * w + x] = pick(vals);
    }
    from = to;
  }
  return from;
}
const shrink = (m: Uint8Array, w: number, h: number, r: number) => sweep(m, w, h, r, (v) => Math.min(...v));
const grow = (m: Uint8Array, w: number, h: number, r: number) => sweep(m, w, h, r, (v) => Math.max(...v));
const blur = (m: Uint8Array, w: number, h: number, r: number) => sweep(m, w, h, r, (v) => v.reduce((a, b) => a + b) / v.length);
