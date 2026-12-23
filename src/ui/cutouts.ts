import * as THREE from 'three';
import { STAGE_H } from './floor';
import { shown } from './lighting';

/** A box on the screen: left, top, right, bottom, in stage px from the room picture's top left. */
export type ScreenBox = [x0: number, y0: number, x1: number, y1: number];

/**
 * Keeps characters in front of the labels that float over the room. The labels are
 * page elements on top of the room picture, so this lies over them and shows the
 * room picture again, cut to the outline of any character who reaches a label.
 */
export class Cutouts {
  readonly domElement = document.createElement('canvas');
  private ctx = this.domElement.getContext('2d')!;

  constructor() {
    this.domElement.className = 'cutouts';
    this.domElement.hidden = true;
  }

  /** Call straight after the room is drawn: `room` only holds its picture until the end of the frame. */
  draw(room: HTMLCanvasElement, camera: THREE.OrthographicCamera, characters: THREE.Mesh[], labels: ScreenBox[]): void {
    const { domElement: out, ctx } = this;
    const [vx, vy, vw] = shown(camera);
    const zoom = camera.zoom;
    const onScreen = (m: THREE.Mesh): ScreenBox => {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld);
      return [(b.min.x - vx) * zoom, (STAGE_H - b.max.y - vy) * zoom, (b.max.x - vx) * zoom, (STAGE_H - b.min.y - vy) * zoom];
    };
    const found = characters
      .map((mesh) => ({ mesh, box: onScreen(mesh) }))
      .filter(({ box }) => labels.some((l) => box[0] < l[2] && box[2] > l[0] && box[1] < l[3] && box[3] > l[1]));
    out.hidden = !found.length;
    if (!found.length) return;

    if (out.width !== room.width || out.height !== room.height) [out.width, out.height] = [room.width, room.height];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, out.width, out.height);
    const s = room.width / vw;
    for (const { mesh } of found) {
      const image = (mesh.material as THREE.MeshBasicMaterial).map?.image as CanvasImageSource | undefined;
      if (!image) continue;
      const { min, max } = mesh.geometry.boundingBox!;
      const e = mesh.matrixWorld.elements;
      // The picture's top left corner, and which way its sides run
      const x = e[0] * min.x + e[4] * max.y + e[12];
      const y = e[1] * min.x + e[5] * max.y + e[13];
      ctx.setTransform(e[0] * s, -e[1] * s, -e[4] * s, e[5] * s, (x - vx) * s, (STAGE_H - y - vy) * s);
      ctx.drawImage(image, 0, 0, max.x - min.x, max.y - min.y);
    }

    // Swap the outlines' own colours for the room picture, which has the light on it.
    const px = room.width / (vw * zoom);
    const x0 = Math.max(0, Math.floor(Math.min(...found.map((f) => f.box[0])) * px));
    const y0 = Math.max(0, Math.floor(Math.min(...found.map((f) => f.box[1])) * px));
    const x1 = Math.min(room.width, Math.ceil(Math.max(...found.map((f) => f.box[2])) * px));
    const y1 = Math.min(room.height, Math.ceil(Math.max(...found.map((f) => f.box[3])) * px));
    if (x1 <= x0 || y1 <= y0) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(room, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  }
}
