import * as THREE from 'three';
import { STAGE_H } from './floor';
import { shown } from './lighting';

/** A box on the screen: left, top, right, bottom, in stage px from the room picture's top left. */
export type ScreenBox = [x0: number, y0: number, x1: number, y1: number];

/** A label over the room, and the depth of the thing it names. */
export interface RoomLabel {
  box: ScreenBox;
  depth: number;
}

/**
 * Keeps characters in front of the labels that float over the room, unless the thing
 * a label names is in front of the character. The labels are page elements on top of
 * the room picture, so this lies over them and shows the room picture again, cut to
 * the outline of any character who should cover a label.
 */
export class Cutouts {
  readonly domElement = document.createElement('canvas');
  private ctx = this.domElement.getContext('2d')!;

  constructor() {
    this.domElement.className = 'cutouts';
    this.domElement.hidden = true;
  }

  /**
   * Call straight after the room is drawn: `room` only holds its picture until the end
   * of the frame. `labels` go from the bottom one to the top one.
   */
  draw(room: HTMLCanvasElement, camera: THREE.OrthographicCamera, characters: THREE.Mesh[], labels: RoomLabel[]): void {
    const { domElement: out, ctx } = this;
    const view = shown(camera);
    const people = characters.map((mesh) => ({ mesh, depth: mesh.matrixWorld.elements[14], box: onScreen(mesh, view, camera.zoom) }));
    const covered = labels.map(({ box, depth }) => ({ box, by: people.filter((p) => p.depth > depth && overlap(p.box, box)).map((p) => p.mesh) }));
    out.hidden = !covered.some((l) => l.by.length);
    if (out.hidden) return;

    if (out.width !== room.width || out.height !== room.height) [out.width, out.height] = [room.width, room.height];
    const px = room.width / (view[2] * camera.zoom);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, out.width, out.height);
    for (const { box, by } of covered) {
      const x0 = Math.max(0, Math.floor(box[0] * px));
      const y0 = Math.max(0, Math.floor(box[1] * px));
      const w = Math.min(room.width, Math.ceil(box[2] * px)) - x0;
      const h = Math.min(room.height, Math.ceil(box[3] * px)) - y0;
      if (w <= 0 || h <= 0) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, w, h);
      ctx.clip();
      ctx.clearRect(x0, y0, w, h); // whoever covers a label under this one may not cover this one
      if (by.length) {
        for (const mesh of by) this.outline(mesh, view, room.width / view[2]);
        // Swap the outlines' own colours for the room picture, which has the light on it.
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'source-in';
        ctx.drawImage(room, x0, y0, w, h, x0, y0, w, h);
      }
      ctx.restore();
    }
  }

  /** Draws a character's picture where it is in the room. `s` is canvas px for each stage px. */
  private outline(mesh: THREE.Mesh, [vx, vy]: ReturnType<typeof shown>, s: number): void {
    const image = (mesh.material as THREE.MeshBasicMaterial).map?.image as CanvasImageSource | undefined;
    if (!image) return;
    const { min, max } = mesh.geometry.boundingBox!;
    const e = mesh.matrixWorld.elements;
    // The picture's top left corner, and which way its sides run
    const x = e[0] * min.x + e[4] * max.y + e[12];
    const y = e[1] * min.x + e[5] * max.y + e[13];
    this.ctx.setTransform(e[0] * s, -e[1] * s, -e[4] * s, e[5] * s, (x - vx) * s, (STAGE_H - y - vy) * s);
    this.ctx.drawImage(image, 0, 0, max.x - min.x, max.y - min.y);
  }
}

function onScreen(m: THREE.Mesh, [vx, vy]: ReturnType<typeof shown>, zoom: number): ScreenBox {
  if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
  const b = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld);
  return [(b.min.x - vx) * zoom, (STAGE_H - b.max.y - vy) * zoom, (b.max.x - vx) * zoom, (STAGE_H - b.min.y - vy) * zoom];
}

function overlap(a: ScreenBox, b: ScreenBox): boolean {
  return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
}
