// The painted clock that shows time passing while Tabby is out cold: a wooden
// wall clock in the same dry-brush paint as the restaurant. The face is painted
// once; only the two hands turn.

const SIZE = 1000; // drawn at about twice its size on the stage
const MID = SIZE / 2;

type Ctx = CanvasRenderingContext2D;

function rand(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function layer(): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const ctx = c.getContext('2d')!;
  ctx.translate(MID, MID);
  ctx.lineCap = 'round';
  return [c, ctx];
}

/** A not quite round disc, the way a brush would leave it. */
function disc(ctx: Ctx, radius: number, wobble: number, seed: number): void {
  const r = rand(seed);
  const [p, q] = [r() * 6, r() * 6];
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const d = radius + wobble * (Math.sin(a * 3 + p) + 0.6 * Math.sin(a * 7 + q));
    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.closePath();
}

/** One dry brush stroke: a bundle of thin, broken bristle lines. */
function stroke(ctx: Ctx, r: () => number, x0: number, y0: number, x1: number, y1: number, width: number, color: string, alpha: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / len;
  const ny = (x1 - x0) / len;
  const bend = (r() - 0.5) * len * 0.08;
  ctx.strokeStyle = color;
  for (let i = 0; i < width / 2.2; i++) {
    const off = (r() - 0.5) * width;
    const a = r() * 0.14;
    const b = 1 - r() * 0.2;
    const at = (t: number): [number, number] => [
      x0 + (x1 - x0) * t + nx * (off + bend * Math.sin(Math.PI * t)),
      y0 + (y1 - y0) * t + ny * (off + bend * Math.sin(Math.PI * t)),
    ];
    ctx.globalAlpha = alpha * (0.35 + r() * 0.65);
    ctx.lineWidth = 1.4 + r() * 2.6;
    ctx.beginPath();
    ctx.moveTo(...at(a));
    ctx.quadraticCurveTo(...at((a + b) / 2), ...at(b));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function face(): HTMLCanvasElement {
  const [c, ctx] = layer();
  const r = rand(41);

  // Wooden rim, brushed round
  disc(ctx, 478, 3, 5);
  ctx.fillStyle = '#8a5a38';
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 150; i++) {
    const a = r() * Math.PI * 2;
    const d = 408 + r() * 72;
    const b = a + 0.18 + r() * 0.25;
    stroke(ctx, r, Math.cos(a) * d, Math.sin(a) * d, Math.cos(b) * d, Math.sin(b) * d, 16 + r() * 14, ['#6b4229', '#a87148', '#c08a5a', '#7a4c2e'][Math.floor(r() * 4)], 0.55);
  }
  ctx.restore();

  // Shadow under the rim, then the cream face
  disc(ctx, 408, 3, 9);
  ctx.fillStyle = '#5a3824';
  ctx.fill();
  disc(ctx, 396, 3, 11);
  ctx.fillStyle = '#f3e8cf';
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 130; i++) {
    const x = (r() - 0.5) * 820;
    const y = (r() - 0.5) * 820;
    stroke(ctx, r, x, y, x + 130 + r() * 150, y + (r() - 0.5) * 60, 26 + r() * 26, ['#fdf6e3', '#e6d6b4', '#efe0c2', '#dcc9a4'][Math.floor(r() * 4)], 0.4);
  }
  ctx.restore();

  // Hour and minute marks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const hour = i % 5 === 0;
    const [d0, d1] = hour ? [342, 380] : [366, 379];
    const jog = (r() - 0.5) * 0.012;
    ctx.strokeStyle = hour ? '#4a3326' : '#a08b6c';
    ctx.lineWidth = hour ? 11 + r() * 4 : 4;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * d0, -Math.cos(a) * d0);
    ctx.lineTo(Math.sin(a + jog) * d1, -Math.cos(a + jog) * d1);
    ctx.stroke();
  }

  // Hand-painted numbers
  ctx.fillStyle = '#3d2a20';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "700 112px 'Caveat', cursive";
  for (let n = 1; n <= 12; n++) {
    const a = (n / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(Math.sin(a) * 284, -Math.cos(a) * 284 + 4);
    ctx.rotate((r() - 0.5) * 0.12);
    ctx.fillText(String(n), 0, 0);
    ctx.restore();
  }
  return c;
}

/** A tapering painted hand that points at 12, from a short tail to `long`. */
function hand(long: number, width: number, base: string, light: string, dark: string, seed: number): HTMLCanvasElement {
  const [c, ctx] = layer();
  const r = rand(seed);
  ctx.beginPath();
  ctx.moveTo(-width * 0.42, 52);
  ctx.quadraticCurveTo(-width * 0.7, -long * 0.5, -width * 0.16, -long);
  ctx.quadraticCurveTo(0, -long - 14, width * 0.18, -long + 3);
  ctx.quadraticCurveTo(width * 0.66, -long * 0.5, width * 0.4, 55);
  ctx.closePath();
  ctx.fillStyle = base;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 12; i++) {
    const x = (r() - 0.5) * width;
    const y = 40 - r() * long * 0.7;
    stroke(ctx, r, x, y, x * 0.6, y - long * (0.3 + r() * 0.3), width * 0.5, i % 2 ? light : dark, 0.5);
  }
  ctx.restore();
  return c;
}

function pin(): HTMLCanvasElement {
  const [c, ctx] = layer();
  disc(ctx, 27, 1.2, 3);
  ctx.fillStyle = '#8a5a38';
  ctx.fill();
  disc(ctx, 18, 1.2, 8);
  ctx.fillStyle = '#d9a441';
  ctx.fill();
  return c;
}

export interface PaintedClock {
  el: HTMLElement;
  /** Winds the hands between two times, in minutes past twelve. The returned animation's progress is how far they've turned. */
  wind(from: number, to: number, ms: number): Animation;
}

export async function paintedClock(): Promise<PaintedClock> {
  await document.fonts?.load("700 112px 'Caveat'").catch(() => undefined);
  const el = document.createElement('div');
  el.className = 'clock-face';
  const hour = hand(214, 34, '#3d2a20', '#6a4a36', '#2a1c15', 21);
  const minute = hand(328, 24, '#b5402f', '#d2664a', '#8c2d22', 33);
  el.append(face(), hour, minute, pin());
  return {
    el,
    wind(from, to, ms) {
      // The browser turns the hands itself, so they stay smooth while the game is busy. They gather speed, then settle.
      const turn = (canvas: HTMLElement, lap: number) =>
        canvas.animate(
          [from, to].map((m) => ({ transform: `rotate(${(m / lap) * 360}deg)` })),
          { duration: ms, delay: ms > 1000 ? 450 : 0, easing: 'cubic-bezier(.42, 0, .3, 1)', fill: 'both' },
        );
      turn(hour, 720);
      return turn(minute, 60);
    },
  };
}
