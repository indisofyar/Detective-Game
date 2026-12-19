import { artUrl } from '../content/art';
import { characters } from '../content/characters';
import { deductions } from '../content/deductions';
import { cliffhanger, coldOpen, scenes } from '../content/scenes';
import { wordById } from '../content/words';
import { check, clearSave, giveWords, save, setFlag, type GameState } from '../engine/state';
import type { Action, CharacterPlacement, Exit, Hotspot, Line, PhotoShot, Scene } from '../engine/types';
import { h, nextTap, reducedMotion, wait } from './dom';
import { Notebook } from './notebook';
import { Talk } from './talk';

const STAGE_W = 1280;
const TABBY_HEIGHT = 300; // px at the front of the floor
const SPEED = 340; // px per second
const REACH = 150; // how close Tabby must be to use something
const EDGE = 50; // walk this close to a side with an exit to use it

/** Something in the room Tabby can walk up to and use. */
interface Target {
  key: string;
  label: string;
  verb: 'Look' | 'Talk';
  stand: [number, number];
  /** Where the prompt bubble floats, world px. */
  anchor: [number, number];
  photo?: PhotoShot;
  use: () => Promise<void>;
}

export class Game {
  readonly stage: HTMLElement;
  private viewport = h('div', { class: 'viewport' });
  private world = h('div', { class: 'world' });
  private hudEl = h('div', { class: 'hud' });
  private promptEl = h('button', { class: 'prompt', hidden: true });
  private sayEl = h('div', { class: 'say', hidden: true });
  private toastEl = h('div', { class: 'toasts', 'aria-live': 'polite' });
  readonly overlayEl = h('div', { class: 'overlays' });
  private fxEl = h('div', { class: 'fx' }, h('div', { class: 'grain' }));
  private tabbyEl = h('div', { class: 'sprite tabby' },
    h('img', { class: 'idle', alt: 'Tabby', 'data-art': characters.tabby.sprite, src: artUrl(characters.tabby.sprite) }),
    characters.tabby.spriteWalk ? h('img', { class: 'walk', alt: '', 'data-art': characters.tabby.spriteWalk, src: artUrl(characters.tabby.spriteWalk) }) : '',
  );

  busy = false;
  cameraMode = false;
  notebookUnseen = false;
  onLine: ((line: Line) => void) | null = null;

  readonly notebook: Notebook;
  readonly talk: Talk;
  private seenCases = new Set<string>();

  // Movement
  private pos: [number, number] = [0, 0];
  private facing: 'left' | 'right' = 'right';
  private goal: { to: [number, number]; then?: () => Promise<void> } | null = null;
  private keys = new Set<string>();
  private moving = false;
  private walkTime = 0;
  private camX = 0;
  private targets: Target[] = [];
  private near: Target | null = null;
  private lastFrame = 0;
  private exiting = false;

  constructor(stage: HTMLElement, public state: GameState, readonly debug: boolean) {
    this.stage = stage;
    this.viewport.append(this.world);
    stage.append(this.viewport, this.hudEl, this.promptEl, this.overlayEl, this.sayEl, this.toastEl, this.fxEl);
    if (debug) stage.classList.add('debug');
    this.notebook = new Notebook(this);
    this.talk = new Talk(this);
    for (const d of deductions) if (check(state, d.when)) this.seenCases.add(d.id);
    this.pos = state.pos ?? [...this.scene.spawn];

    this.viewport.addEventListener('click', (e) => this.onTapWorld(e));
    this.promptEl.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.near) void this.interact(this.near);
    });
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.keys.clear());
  }

  get scene(): Scene {
    return scenes[this.state.scene];
  }

  async start(isNewGame: boolean): Promise<void> {
    this.render();
    requestAnimationFrame((t) => this.frame(t));
    if (isNewGame) {
      this.busy = true;
      this.viewport.classList.add('hidden-scene');
      await this.run(coldOpen);
      this.viewport.classList.remove('hidden-scene');
      this.busy = false;
    }
    await this.enterScene();
  }

  // ------------------------------------------------------------------ actions

  async run(actions: Action[]): Promise<void> {
    for (const a of actions) {
      if ('say' in a) await this.say(Array.isArray(a.say) ? a.say : [a.say]);
      else if ('give' in a) this.give(a.give);
      else if ('flag' in a) setFlag(this.state, a.flag);
      else if ('goto' in a) await this.goto(a.goto);
      else if ('talk' in a) {
        await this.talk.open(a.talk);
        await this.maybeCliffhanger();
      }
      else if ('effect' in a) await this.effect(a.effect);
      else if ('photoReel' in a) await this.photoReel(a.photoReel);
      else if ('title' in a) await this.titleCard(a.title, a.sub);
      else if ('end' in a) await this.endScreen();
      this.persist();
    }
  }

  private give(ids: string[]): void {
    const fresh = giveWords(this.state, ids);
    if (fresh.length) {
      this.toast('New in notebook', fresh.map((id) => wordById.get(id)?.text ?? id));
      this.notebookUnseen = true;
    }
    for (const d of deductions) {
      if (!this.seenCases.has(d.id) && check(this.state, d.when)) {
        this.seenCases.add(d.id);
        this.toast('New case page', [d.title]);
        this.notebookUnseen = true;
      }
    }
    this.renderHud();
  }

  persist(): void {
    this.state.pos = [Math.round(this.pos[0]), Math.round(this.pos[1])];
    save(this.state);
    this.renderHud();
  }

  // ------------------------------------------------------------------ talking

  async say(lines: Line[]): Promise<void> {
    const wasBusy = this.busy;
    this.busy = true;
    this.sayEl.hidden = false;
    for (const line of lines) {
      this.onLine?.(line);
      const ch = characters[line.who];
      const portraitKey = ch ? (ch.portraits[line.mood ?? 'neutral'] ?? ch.portraits.neutral) : null;
      const textEl = h('p', { class: 'say-text' });
      this.sayEl.replaceChildren(
        portraitKey && line.who === 'tabby' ? h('img', { class: 'say-portrait', src: artUrl(portraitKey), alt: '', 'data-art': portraitKey }) : '',
        h('div', { class: 'say-body' },
          ch ? h('div', { class: 'say-name', style: `color:${ch.color}` }, ch.name) : '',
          textEl,
          h('div', { class: 'say-next', 'aria-hidden': 'true' }, '▸'),
        ),
      );
      this.sayEl.classList.toggle('narrator', !ch);
      await this.typewrite(textEl, line.text);
      await nextTap(this.stage);
    }
    this.sayEl.hidden = true;
    this.busy = wasBusy;
  }

  private async typewrite(el: HTMLElement, text: string): Promise<void> {
    if (reducedMotion()) {
      el.textContent = text;
      return;
    }
    let skip = false;
    const since = performance.now();
    const onTap = (e: Event) => {
      if (e.timeStamp < since) return;
      skip = true;
      e.stopPropagation();
    };
    this.stage.addEventListener('click', onTap, { capture: true });
    const chars = [...text];
    for (let i = 0; i <= chars.length && !skip; i++) {
      el.textContent = chars.slice(0, i).join('');
      await wait(16);
    }
    this.stage.removeEventListener('click', onTap, { capture: true });
    el.textContent = text;
  }

  toast(title: string, items: string[]): void {
    const t = h('div', { class: 'toast' }, h('div', { class: 'toast-title' }, title), h('div', { class: 'toast-items' }, ...items.map((s) => h('span', { class: 'chip' }, s))));
    this.toastEl.append(t);
    setTimeout(() => t.classList.add('out'), 2800);
    setTimeout(() => t.remove(), 3400);
  }

  // ------------------------------------------------------------------ scenes

  async goto(sceneId: string, spawn?: [number, number]): Promise<void> {
    if (!scenes[sceneId]) throw new Error(`No scene "${sceneId}"`);
    this.cameraMode = false;
    this.goal = null;
    this.keys.clear();
    this.viewport.classList.add('fade');
    await wait(reducedMotion() ? 0 : 260);
    this.state.scene = sceneId;
    this.pos = spawn ? [...spawn] : [...this.scene.spawn];
    this.camX = Math.max(0, Math.min(this.scene.width - STAGE_W, this.pos[0] - STAGE_W / 2));
    this.persist();
    this.render();
    this.viewport.classList.remove('fade');
    await this.enterScene();
  }

  private async enterScene(): Promise<void> {
    const flag = `entered:${this.scene.id}`;
    if (!this.state.flags.includes(flag)) {
      setFlag(this.state, flag);
      this.persist();
      if (this.scene.onFirstEnter) {
        this.busy = true;
        await this.run(this.scene.onFirstEnter);
        this.busy = false;
        this.render();
      }
    }
  }

  render(): void {
    this.renderWorld();
    this.renderHud();
  }

  /** Builds the room: background, tap areas, characters and Tabby. */
  renderWorld(): void {
    const s = this.scene;
    const bgKey = s.backgroundWhen?.find((b) => check(this.state, b.when))?.art ?? s.background;
    this.world.style.width = `${s.width}px`;
    this.targets = [];

    const hotspotEls = s.hotspots
      .filter((hs) => check(this.state, hs.when))
      .map((hs) => {
        const t = this.hotspotTarget(hs);
        this.targets.push(t);
        const [x, y, w, hh] = hs.rect;
        return h('button', {
          class: `hotspot${hs.photo && this.state.photos.includes(hs.photo.id) ? ' shot' : ''}`,
          style: `left:${x}px;top:${y}px;width:${w}px;height:${hh}px`,
          'aria-label': hs.label,
          'data-target': t.key,
        }, hs.art ? h('img', { class: 'prop', src: artUrl(hs.art), alt: '', 'data-art': hs.art }) : '', h('span', { class: 'label' }, hs.label));
      });

    const actorEls = s.characters
      .filter((c) => check(this.state, c.when))
      .map((c) => {
        const ch = characters[c.character];
        const t = this.actorTarget(c);
        this.targets.push(t);
        const flip = ch.spriteFaces && c.facing && ch.spriteFaces !== c.facing;
        const scale = this.depthScale(c.at[1]);
        return h('button', {
          class: 'sprite actor',
          style: `left:${c.at[0]}px;top:${c.at[1]}px;height:${c.height * scale}px;z-index:${Math.round(c.at[1])}`,
          'aria-label': this.cameraMode ? `Photograph ${ch.name}` : `Talk to ${ch.name}`,
          'data-target': t.key,
        }, h('img', { src: artUrl(ch.sprite), alt: '', 'data-art': ch.sprite, style: flip ? 'transform:scaleX(-1)' : '' }), h('span', { class: 'label' }, ch.name));
      });

    const exitEls = s.exits
      .filter((e) => check(this.state, e.when))
      .map((e) =>
        h('button', {
          class: `exit ${e.side}${e.locked && !check(this.state, e.locked.when) ? ' locked' : ''}`,
          style: e.side === 'left' ? 'left:16px' : `left:${s.width - 16}px`,
          'data-exit': e.to,
        }, e.side === 'left' ? h('span', { class: 'arrow', 'aria-hidden': 'true' }, '←') : '', h('span', {}, e.label), e.side === 'right' ? h('span', { class: 'arrow', 'aria-hidden': 'true' }, '→') : ''),
      );

    this.world.replaceChildren(
      h('img', { class: 'bg', src: artUrl(bgKey), alt: '', 'data-art': bgKey }),
      this.debug ? h('div', { class: 'floor-band', style: `top:${s.floor.top}px;height:${s.floor.bottom - s.floor.top}px` }) : '',
      ...hotspotEls,
      ...actorEls,
      this.tabbyEl,
      ...exitEls,
      h('div', { class: 'vignette' }),
    );
    this.viewport.classList.toggle('camera', this.cameraMode);
    this.place();
  }

  private hotspotTarget(hs: Hotspot): Target {
    const [x, y, w, hh] = hs.rect;
    const stand = hs.stand ?? [x + w / 2, this.scene.floor.top + 10];
    return {
      key: `h:${hs.id}`,
      label: hs.label,
      verb: 'Look',
      stand,
      anchor: [x + w / 2, Math.min(y + hh / 2, stand[1] - TABBY_HEIGHT - 20)],
      photo: hs.photo,
      use: () => this.run(hs.look),
    };
  }

  private actorTarget(c: CharacterPlacement): Target {
    const ch = characters[c.character];
    const side = c.facing === 'right' ? 1 : -1;
    return {
      key: `c:${c.character}`,
      label: ch.name,
      verb: 'Talk',
      stand: [c.at[0] + side * 150, c.at[1]],
      anchor: [c.at[0], c.at[1] - c.height * this.depthScale(c.at[1]) - 10],
      photo: c.photo,
      use: () => this.talkTo(c.conversation),
    };
  }

  renderHud(): void {
    const camLabel = this.cameraMode ? 'Put camera away' : 'Camera';
    this.hudEl.replaceChildren(
      h('div', { class: 'place' }, this.scene.name),
      h('div', { class: 'hud-buttons' },
        h('button', {
          class: `hud-btn camera-btn${this.cameraMode ? ' on' : ''}`,
          'aria-pressed': String(this.cameraMode),
          'aria-keyshortcuts': 'C',
          onclick: () => this.toggleCamera(),
        }, cameraIcon(), h('span', {}, camLabel), h('span', { class: 'film' }, `${this.state.film}`)),
        h('button', {
          class: `hud-btn notebook-btn${this.notebookUnseen ? ' unseen' : ''}`,
          'aria-keyshortcuts': 'N',
          onclick: () => this.openNotebook(),
        }, notebookIcon(), h('span', {}, 'Notebook')),
      ),
    );
  }

  private toggleCamera(): void {
    if (this.busy) return;
    this.cameraMode = !this.cameraMode;
    this.render();
  }

  private openNotebook(): void {
    if (this.busy) return;
    this.cameraMode = false;
    this.notebookUnseen = false;
    this.goal = null;
    this.keys.clear();
    this.render();
    void this.notebook.open();
  }

  // ------------------------------------------------------------------ walking

  private depthScale(y: number): number {
    const { top, bottom } = this.scene.floor;
    const t = Math.max(0, Math.min(1, (y - top) / Math.max(1, bottom - top)));
    return 0.84 + 0.16 * t;
  }

  private frame(now: number): void {
    const dt = Math.min(0.05, (now - (this.lastFrame || now)) / 1000);
    this.lastFrame = now;
    this.update(dt);
    this.place();
    requestAnimationFrame((t) => this.frame(t));
  }

  private update(dt: number): void {
    const s = this.scene;
    let dx = 0;
    let dy = 0;
    const canMove = !this.busy && !this.exiting;
    if (canMove) {
      if (this.keys.has('left')) dx -= 1;
      if (this.keys.has('right')) dx += 1;
      if (this.keys.has('up')) dy -= 1;
      if (this.keys.has('down')) dy += 1;
      if (dx || dy) this.goal = null;
      else if (this.goal) {
        const gx = this.goal.to[0] - this.pos[0];
        const gy = this.goal.to[1] - this.pos[1];
        const dist = Math.hypot(gx, gy);
        if (dist < 6) {
          const then = this.goal.then;
          this.goal = null;
          if (then) void then();
        } else {
          dx = gx / dist;
          dy = gy / dist;
        }
      }
    }
    const len = Math.hypot(dx, dy) || 1;
    this.moving = canMove && (dx !== 0 || dy !== 0);
    if (this.moving) {
      this.pos[0] += (dx / len) * SPEED * dt;
      this.pos[1] += (dy / len) * SPEED * 0.6 * dt;
      if (Math.abs(dx) > 0.1) this.facing = dx < 0 ? 'left' : 'right';
      this.walkTime += dt;
    }
    this.pos[0] = Math.max(EDGE - 10, Math.min(s.width - EDGE + 10, this.pos[0]));
    this.pos[1] = Math.max(s.floor.top, Math.min(s.floor.bottom, this.pos[1]));

    // Walking into a side with an exit uses it.
    if (canMove && this.moving) {
      const exit = s.exits.find((e) => check(this.state, e.when) && (e.side === 'left' ? this.pos[0] <= EDGE : this.pos[0] >= s.width - EDGE));
      if (exit) void this.useExit(exit);
    }

    // The nearest thing in reach gets the prompt.
    let best: Target | null = null;
    let bestD = REACH;
    for (const t of this.targets) {
      const d = Math.hypot(t.stand[0] - this.pos[0], (t.stand[1] - this.pos[1]) * 1.5);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    this.near = this.busy ? null : best;
  }

  /** Writes positions to the DOM. Cheap enough to call every frame. */
  private place(): void {
    const s = this.scene;
    const scale = this.depthScale(this.pos[1]);
    const bob = this.moving && !reducedMotion() ? Math.abs(Math.sin(this.walkTime * 11)) * 7 : 0;
    const tilt = this.moving && !reducedMotion() ? Math.sin(this.walkTime * 11) * 2 : 0;
    const flip = this.facing === (characters.tabby.spriteFaces ?? 'right') ? 1 : -1;
    this.tabbyEl.style.left = `${this.pos[0]}px`;
    this.tabbyEl.style.top = `${this.pos[1]}px`;
    this.tabbyEl.style.height = `${TABBY_HEIGHT * scale}px`;
    this.tabbyEl.style.zIndex = String(Math.round(this.pos[1]));
    this.tabbyEl.style.setProperty('--flip', String(flip));
    this.tabbyEl.classList.toggle('walking', this.moving && !!characters.tabby.spriteWalk);
    this.tabbyEl.style.setProperty('--bob', `${-bob}px`);
    this.tabbyEl.style.setProperty('--tilt', `${tilt}deg`);

    const target = Math.max(0, Math.min(s.width - STAGE_W, this.pos[0] - STAGE_W / 2));
    this.camX += (target - this.camX) * (reducedMotion() ? 1 : 0.15);
    if (Math.abs(target - this.camX) < 0.5) this.camX = target;
    this.world.style.transform = `translateX(${-this.camX}px)`;

    const n = this.near;
    if (n && !this.busy) {
      const verb = this.cameraMode ? (n.photo ? 'Photo' : 'Look') : n.verb;
      const text = `${verb}: ${n.label}`;
      if (this.promptEl.textContent !== text) this.promptEl.textContent = text;
      this.promptEl.style.left = `${n.anchor[0] - this.camX}px`;
      this.promptEl.style.top = `${Math.max(90, n.anchor[1])}px`;
      this.promptEl.hidden = false;
    } else {
      this.promptEl.hidden = true;
    }
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    const dir = ({ ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' } as Record<string, string>)[e.key];
    if (dir) {
      if (down) this.keys.add(dir);
      else this.keys.delete(dir);
      if (!this.busy) e.preventDefault();
      return;
    }
    if (!down || this.busy || e.repeat) return;
    if ((e.key === 'e' || e.key === 'E' || e.key === 'Enter' || e.key === ' ') && this.near) {
      e.preventDefault();
      void this.interact(this.near);
    } else if (e.key === 'c' || e.key === 'C') this.toggleCamera();
    else if (e.key === 'n' || e.key === 'N') this.openNotebook();
  }

  /** Taps in the room: walk to the floor, or walk up to a thing and use it. */
  private onTapWorld(e: MouseEvent): void {
    if (this.busy) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-target],[data-exit]');
    if (el?.dataset.exit) {
      const exit = this.scene.exits.find((x) => x.to === el.dataset.exit)!;
      const x = exit.side === 'left' ? EDGE - 5 : this.scene.width - EDGE + 5;
      this.goal = { to: [x, this.pos[1]], then: () => this.useExit(exit) };
      return;
    }
    if (el?.dataset.target) {
      const t = this.targets.find((x) => x.key === el.dataset.target);
      if (!t) return;
      if (Math.hypot(t.stand[0] - this.pos[0], t.stand[1] - this.pos[1]) < REACH) void this.interact(t);
      else this.goal = { to: [...t.stand], then: () => this.interact(t) };
      return;
    }
    // A tap on the floor (or above it) walks there.
    const rect = this.stage.getBoundingClientRect();
    const k = rect.width / STAGE_W;
    const wx = (e.clientX - rect.left) / k + this.camX;
    const wy = (e.clientY - rect.top) / k;
    const { top, bottom } = this.scene.floor;
    this.goal = { to: [wx, Math.max(top, Math.min(bottom, wy))] };
  }

  private async interact(t: Target): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.goal = null;
    this.keys.clear();
    this.facing = t.anchor[0] < this.pos[0] ? 'left' : 'right';
    if (this.cameraMode) {
      if (t.photo) await this.shoot(t.photo);
      else await this.say([{ who: 'tabby', text: 'Not worth the film.' }]);
      this.busy = false;
    } else if (t.verb === 'Talk') {
      this.busy = false;
      await t.use();
    } else {
      await t.use();
      this.busy = false;
    }
    this.render();
  }

  private async useExit(exit: Exit): Promise<void> {
    if (this.exiting || this.busy) return;
    this.exiting = true;
    this.goal = null;
    this.keys.clear();
    if (exit.locked && !check(this.state, exit.locked.when)) {
      this.busy = true;
      this.pos[0] += exit.side === 'left' ? 90 : -90;
      await this.say(exit.locked.say);
      this.busy = false;
    } else {
      this.busy = true;
      await this.goto(exit.to, exit.spawn);
      this.busy = false;
    }
    this.exiting = false;
  }

  async talkTo(conversation: string): Promise<void> {
    this.busy = true;
    await this.talk.open(conversation);
    this.busy = false;
    await this.maybeCliffhanger();
    this.render();
  }

  private async maybeCliffhanger(): Promise<void> {
    if (this.state.flags.includes('cliffhanger') && !this.state.flags.includes('lights-out')) {
      this.busy = true;
      await this.run(cliffhanger);
    }
  }

  // ------------------------------------------------------------------ camera

  private async shoot(shot: PhotoShot): Promise<void> {
    const already = this.state.photos.includes(shot.id);
    if (!already) {
      if (this.state.film <= 0) {
        await this.say([{ who: 'tabby', mood: 'worried', text: "Out of film. I'll have to rely on my eyes." }]);
        return;
      }
      this.state.film -= 1;
      this.state.photos.push(shot.id);
      this.persist();
      await this.effect('flash');
    }
    await this.showPhoto(shot.art, shot.caption, !already);
    if (already) {
      await this.say([{ who: 'tabby', text: "I've already got that one on film." }]);
    } else {
      this.cameraMode = false;
      this.render();
      await this.run(shot.then);
    }
  }

  async showPhoto(art: string, caption: string, develop: boolean): Promise<void> {
    const img = h('img', { src: artUrl(art), alt: caption, 'data-art': art });
    const polaroid = h('figure', { class: `polaroid${develop && !reducedMotion() ? ' developing' : ''}` }, h('div', { class: 'polaroid-img' }, img), h('figcaption', {}, caption));
    const layer = h('div', { class: 'photo-layer' }, polaroid, h('div', { class: 'tap-hint' }, 'tap to continue'));
    this.overlayEl.append(layer);
    if (develop && !reducedMotion()) await wait(900);
    await nextTap(this.stage);
    layer.remove();
  }

  // ------------------------------------------------------------------ effects

  async effect(kind: 'blackout' | 'flash' | 'neon'): Promise<void> {
    const motion = !reducedMotion();
    if (kind === 'flash') {
      const f = h('div', { class: 'flash' });
      this.fxEl.append(f);
      await wait(motion ? 380 : 0);
      f.remove();
    } else if (kind === 'blackout') {
      this.stage.classList.add('blackout');
      await wait(motion ? 1400 : 0);
      this.stage.classList.remove('blackout');
      this.stage.classList.add('lights-out');
    } else if (kind === 'neon') {
      this.render();
      this.stage.classList.add('neon');
      await wait(motion ? 2200 : 300);
    }
  }

  private async photoReel(arts: string[]): Promise<void> {
    const layer = h('div', { class: 'reel' });
    this.overlayEl.append(layer);
    for (const art of arts) {
      await this.effect('flash');
      const p = h('figure', { class: 'polaroid reel-photo' }, h('div', { class: 'polaroid-img' }, h('img', { src: artUrl(art), alt: '', 'data-art': art })));
      p.style.setProperty('--tilt', `${(Math.random() * 10 - 5).toFixed(1)}deg`);
      layer.append(p);
      await Promise.race([wait(1300), nextTap(this.stage)]);
    }
    await wait(300);
    layer.classList.add('out');
    await wait(reducedMotion() ? 0 : 700);
    layer.remove();
  }

  private async titleCard(title: string, sub?: string): Promise<void> {
    const card = h('div', { class: 'title-card' }, h('div', { class: 'title-big' }, title), sub ? h('div', { class: 'title-sub' }, sub) : '');
    this.overlayEl.append(card);
    await Promise.race([wait(2600), nextTap(this.stage)]);
    card.classList.add('out');
    await wait(reducedMotion() ? 0 : 500);
    card.remove();
  }

  private async endScreen(): Promise<void> {
    const end = h('div', { class: 'end-screen' },
      h('div', { class: 'title-big neon-text' }, 'To be continued…'),
      h('p', {}, 'End of the first playable slice.'),
      h('p', { class: 'muted' }, `Words found: ${this.state.words.length}. Photos taken: ${this.state.photos.length}.`),
      h('button', { class: 'big-btn', onclick: () => { clearSave(); location.reload(); } }, 'Play again'),
    );
    this.overlayEl.append(end);
    this.busy = true;
    await new Promise<void>(() => {}); // the slice ends here
  }
}

const svgIcon = (path: string) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', 'icon');
  s.innerHTML = path;
  return s;
};
const cameraIcon = () => svgIcon('<path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/>');
const notebookIcon = () => svgIcon('<path d="M6 3h12v18H6z M9 3v18 M11 8h5 M11 12h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>');
