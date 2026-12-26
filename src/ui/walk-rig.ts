import * as THREE from 'three';

// Makes Tabby's walk less even. The pictures play the same stride over and over, so they are
// shown on a grid that bends a little: her tail and scarf move in their own time, one step is
// heavier than the other, and no two steps are quite alike. How fast she goes, and where her feet
// come down, stay as they are.

/** The size of the walk pictures, which all the places below are measured in. */
const W = 400;
const H = 420;
const CELL = 5;

const TAIL_ROOT = [143, 325];
const NECK = [205, 214];
const HEM = 352;

const RAD = Math.PI / 180;
/** 0 at a, 1 at b, and a smooth slope between. */
const slope = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);
/** A random number from -by to by. */
const about = (by: number) => (Math.random() * 2 - 1) * by;

/** Whether the grid square with this top left corner holds her tail. It is loose along the gap under her scarf. */
function holdsTail(x: number, y: number): boolean {
  return x < 145 && y < 350 && y >= (x < 100 ? 245 : x < 120 ? 255 : 285);
}

/** One corner of the grid: where it is, and how much each movement moves it (0..1). */
interface Corner {
  x: number;
  y: number;
  tail: number;
  tailTip: number;
  scarf: number;
  head: number;
  dip: number;
}

export class WalkRig {
  readonly geometry = new THREE.BufferGeometry();
  private readonly corners: Corner[] = [];
  private readonly flat: Float32Array;
  private readonly position: THREE.BufferAttribute;
  private bent = false;
  private time = 0;
  private side = -1;
  /** This step: how bouncy it is, how far her head and body tip (degrees), and how long two of its pictures hold. */
  private step = { bounce: 1, tilt: 0, lean: 0, hold: [0, 0] };
  private dip = 0;
  private tilt = 0;
  private lean = 0;

  /** For a sprite of this size with its feet at (0, 0). */
  constructor(private readonly width: number, private readonly height: number) {
    const index: number[] = [];
    const uv: number[] = [];
    const seen = new Map<string, number>();
    const corner = (x: number, y: number, tail: boolean): number => {
      const key = `${x},${y},${tail}`;
      let i = seen.get(key);
      if (i === undefined) {
        i = this.corners.length;
        seen.set(key, i);
        const fromRoot = Math.hypot(x - TAIL_ROOT[0], y - TAIL_ROOT[1]);
        const loose = tail ? (1 - slope(133, 146, x)) * (1 - slope(342, 352, y)) : 0;
        this.corners.push({
          x,
          y,
          tail: loose * slope(5, 95, fromRoot),
          tailTip: loose * slope(45, 105, fromRoot),
          scarf: tail ? 0 : (1 - slope(85, 165, x)) * slope(192, 202, y) * (1 - slope(246, 256, y)),
          head: tail ? 0 : 1 - slope(186, 226, y),
          dip: 1 - slope(338, 392, y),
        });
        uv.push(x / W, 1 - y / H);
      }
      return i;
    };
    for (let y = 0; y < H; y += CELL) {
      for (let x = 0; x < W; x += CELL) {
        const tail = holdsTail(x, y);
        const a = corner(x, y, tail);
        const b = corner(x, y + CELL, tail);
        const c = corner(x + CELL, y + CELL, tail);
        const d = corner(x + CELL, y, tail);
        index.push(a, b, d, b, c, d);
      }
    }
    this.flat = new Float32Array(this.corners.flatMap(({ x, y }) => [(x / W - 0.5) * width, (1 - y / H) * height, 0]));
    this.position = new THREE.BufferAttribute(this.flat.slice(), 3).setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.geometry.setIndex(index);
    this.geometry.computeBoundingBox();
    this.geometry.computeBoundingSphere();
  }

  /** Flat again, for every picture that isn't of her walking. */
  rest(): void {
    if (!this.bent) return;
    this.position.array.set(this.flat);
    this.position.needsUpdate = true;
    this.bent = false;
    this.side = -1;
    this.dip = this.tilt = this.lean = 0;
  }

  /** Bends the picture for this moment of the walk. phase: 0..1 through a stride; blend: 0 standing, 1 walking. */
  bend(phase: number, blend: number, dt: number): void {
    this.time += dt;
    const side = phase < 0.5 ? 0 : 1;
    if (side !== this.side) {
      this.side = side;
      this.step = {
        bounce: (side ? 0.65 : 1.35) * (1 + about(0.3)),
        tilt: (side ? -1.1 : 1.5) + about(0.7),
        lean: (side ? -0.1 : 0.7) + about(0.5),
        hold: [about(0.28), about(0.28)],
      };
    }

    // Down as her weight lands, up a little as the other knee lifts.
    const p = (phase % 0.5) * 2;
    const down = 3 * Math.max(0, Math.sin(Math.PI * Math.min(1, p / 0.55)));
    const up = 1.6 * Math.max(0, Math.sin(Math.PI * (p * 2 - 1)));
    this.dip += (this.step.bounce * (down - up) - this.dip) * Math.min(1, dt * 30);
    const ease = Math.min(1, dt * 13);
    this.tilt += (this.step.tilt - this.tilt) * ease;
    this.lean += (this.step.lean - this.lean) * ease;

    const t = this.time;
    const tail = (4.5 * Math.sin(t * 3.1) + 2.2 * Math.sin(t * 5.3 + 1)) * blend * RAD;
    const tailTip = (6 * Math.sin(t * 3.1 - 1.1) + 2 * Math.sin(t * 7.1)) * blend * RAD;
    const wind = (0.75 + 0.35 * Math.sin(t * 1.3) + 0.2 * Math.sin(t * 2.9 + 2)) * blend;
    const scarfX = 2 * Math.sin(t * 6.1 + 1) * wind;
    const tilt = this.tilt * RAD * blend;
    const lean = Math.tan(this.lean * RAD) * blend;
    const dip = this.dip * blend;

    const out = this.position.array;
    this.corners.forEach((c, i) => {
      let { x, y } = c;
      if (c.tail) [x, y] = turn(x, y, TAIL_ROOT, tail * c.tail + tailTip * c.tailTip);
      if (c.scarf) {
        y += (4.5 * Math.sin(t * 9.5 + c.x * 0.05) - 2.5) * wind * c.scarf;
        x += scarfX * c.scarf;
      }
      if (c.head) [x, y] = turn(x, y, NECK, tilt * c.head);
      y += dip * c.dip;
      x += lean * Math.max(0, HEM - c.y);
      out[i * 3] = (x / W - 0.5) * this.width;
      out[i * 3 + 1] = (1 - y / H) * this.height;
    });
    this.position.needsUpdate = true;
    this.bent = true;
  }

  /**
   * Which of the count pictures to show. Her feet land on the beat; the pictures after that
   * are held a little longer in some steps than in others.
   */
  picture(phase: number, count: number): number {
    const at = phase * count;
    const i = Math.floor(at);
    const [first, second] = this.step.hold;
    const inStep = i % (count / 2);
    const late = inStep === 1 ? first : inStep === 2 ? second : 0;
    return (at - i < 0.5 + late ? i : i + 1) % count;
  }
}

function turn(x: number, y: number, [cx, cy]: number[], angle: number): [number, number] {
  const [dx, dy, cos, sin] = [x - cx, y - cy, Math.cos(angle), Math.sin(angle)];
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}
