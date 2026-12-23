import { artUrl } from '../content/art';
import { characters } from '../content/characters';
import { deductions } from '../content/deductions';
import { coldOpen, scenes } from '../content/scenes';
import { voices } from '../content/sounds';
import { wordById } from '../content/words';
import { check, clearSave, giveWords, save, setFlag, type GameState } from '../engine/state';
import type { Action, CharacterPlacement, Effect, Exit, Hotspot, Line, PhotoShot, RoomMood, Scene } from '../engine/types';
import { chapterColumns } from './chapters';
import { h, nextTap, reducedMotion, toStagePoint, wait } from './dom';
import { clampToFloor, STAGE_W } from './floor';
import { paintedClock } from './clock';
import { roundPortrait } from './portrait';
import { CloseUpLayer } from './closeup';
import { Notebook } from './notebook';
import { Room3D } from './room3d';
import { sound } from './sound';
import { Talk } from './talk';

const SPEED_UV = 0.44; // normalized room (u, v) units per second
const REACH_UV = 0.24; // interaction reach in room (u, v) units

/** Something in the 3D room Tabby can walk up to and use. */
interface Target {
  key: string;
  label: string;
  verb: 'Look' | 'Talk';
  photo?: PhotoShot;
  use: () => Promise<void>;
}

export class Game {
  readonly stage: HTMLElement;
  private viewport = h('div', { class: 'viewport' });
  private exitLayer = h('div', { class: 'exit-layer' });
  private hudEl = h('div', { class: 'hud' });
  private promptEl = h('button', { class: 'prompt', hidden: true });
  private sayEl = h('div', { class: 'say', hidden: true });
  private toastEl = h('div', { class: 'toasts', 'aria-live': 'polite' });
  readonly overlayEl = h('div', { class: 'overlays' });
  private fxEl = h('div', { class: 'fx' });
  private fadeEl: HTMLElement | null = null;

  private room: Room3D;

  busy = false;
  cameraMode = false;
  notebookUnseen = false;
  /** The camera button pulses until it's first used. */
  private cameraUnseen = false;
  private closeUp = new CloseUpLayer(this.overlayEl);
  /** The paw that shows a new player where to tap: first the floor, then a sparkle. */
  private hint: { step: 'walk' | 'look'; from: [number, number]; paw: HTMLElement; ring: HTMLElement } | null = null;
  private talkOpen = false;
  private paused = false;
  onLine: ((line: Line) => void) | null = null;

  readonly notebook: Notebook;
  readonly talk: Talk;
  private seenCases = new Set<string>();

  // Movement (3D XZ world coordinates)
  private goal: { path: [number, number][]; then?: () => Promise<void>; stuckFor: number; replans?: number } | null = null;
  private keys = new Set<string>();
  private targets: Target[] = [];
  private exitButtons = new Map<string, HTMLElement>();
  private near: Target | null = null;
  private lastFrame = 0;
  private exiting = false;
  private promptKey: string | null = null;

  constructor(stage: HTMLElement, public state: GameState, readonly debug: boolean) {
    this.stage = stage;
    this.room = new Room3D();
    this.viewport.append(this.room.domElement, this.exitLayer);

    stage.append(this.viewport, this.hudEl, this.promptEl, this.overlayEl, this.sayEl, this.toastEl, this.fxEl);
    if (debug) stage.classList.add('debug');
    this.notebook = new Notebook(this);
    this.talk = new Talk(this);
    for (const d of deductions) if (check(state, d.when)) this.seenCases.add(d.id);

    this.viewport.addEventListener('click', (e) => this.onTapWorld(e));
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.keys.clear());
  }

  get scene(): Scene {
    return scenes[this.state.scene];
  }

  async start(isNewGame: boolean): Promise<void> {
    const savedPos = this.state.pos;
    // Old saves may hold a spot that's no longer on this room's floor.
    const onFloor = savedPos && Math.hypot(...clampToFloor(Room3D.floorFor(this.state.scene), ...savedPos).map((c, i) => c - savedPos[i])) < 0.04;
    const valid3D = onFloor ? savedPos : undefined;
    const initialMood: RoomMood | undefined = isNewGame && this.state.scene === 'trattoria' ? 'dinner' : undefined;
    this.loadCurrentScene(valid3D, initialMood);
    requestAnimationFrame((t) => this.frame(t));
    if (isNewGame) {
      this.busy = true;
      this.stage.classList.add('cinematic');
      await this.run(coldOpen);
      this.stage.classList.remove('cinematic');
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
        this.talkOpen = true;
        await this.talk.open(a.talk);
        this.talkOpen = false;
      } else if ('effect' in a) await this.effect(a.effect);
      else if ('roomMood' in a) this.setRoomMood(a.roomMood);
      else if ('dinnerTable' in a) this.room.setDinnerTable(a.dinnerTable);
      else if ('moment' in a) await this.room.play(a.moment);
      else if ('nudge' in a) this.room.nudge(`h:${a.nudge}`);
      else if ('view' in a) this.room.setView(a.view);
      else if ('placeName' in a) await this.placeName(a.placeName, a.sub);
      else if ('closeUp' in a) this.closeUp.show(a.closeUp);
      else if ('pulse' in a) await this.pulse(a.pulse);
      else if ('photoReel' in a) await this.photoReel(a.photoReel);
      else if ('title' in a) await this.titleCard(a.title, a.sub);
      else if ('textCard' in a) await this.textCard(a.textCard, a.sub, a.style, a.hold);
      else if ('clock' in a) await this.clockCard(a.clock.from, a.clock.to);
      else if ('choice' in a) {
        const picked = await this.choose(a.choice.prompt, a.choice.options.map((o) => o.label));
        await this.run(a.choice.options[picked].then);
      }
      else if ('sfx' in a) {
        sound.play(a.sfx);
        if (a.wait) await wait(a.wait);
      } else if ('wait' in a) await wait(reducedMotion() ? 0 : a.wait);
      else if ('end' in a) await this.endScreen();
      this.persist();
    }
  }

  private give(ids: string[]): void {
    const fresh = giveWords(this.state, ids);
    if (fresh.length) {
      sound.play('word.new');
      this.toast('New in notebook', fresh.map((id) => wordById.get(id)?.text ?? id));
      this.notebookUnseen = true;
    }
    for (const d of deductions) {
      if (!this.seenCases.has(d.id) && check(this.state, d.when)) {
        this.seenCases.add(d.id);
        if (!fresh.length) sound.play('word.new');
        this.toast('New case page', [d.title]);
        this.notebookUnseen = true;
      }
    }
    this.renderHud();
  }

  persist(): void {
    this.state.pos = [Number(this.room.pos.x.toFixed(2)), Number(this.room.pos.y.toFixed(2))];
    if (!this.scene.contained) save(this.state);
    this.renderHud();
  }

  // ------------------------------------------------------------------ talking

  async say(lines: Line[]): Promise<void> {
    const wasBusy = this.busy;
    this.busy = true;
    this.sayEl.hidden = false;
    this.room.captioned = true;
    for (const line of lines) {
      this.onLine?.(line);
      const ch = characters[line.who];
      const portraitKey = ch ? (ch.portraits[line.mood ?? 'neutral'] ?? ch.portraits.neutral) : null;
      const textEl = h('p', { class: 'say-text' });
      this.sayEl.replaceChildren(
        portraitKey && (line.who === 'tabby' || !this.talkOpen) ? roundPortrait(portraitKey) : '',
        h('div', { class: 'say-body' },
          ch ? h('div', { class: 'say-name', style: `color:${ch.color}` }, ch.name) : '',
          textEl,
          h('div', { class: 'say-next', 'aria-hidden': 'true' }, '▸'),
        ),
      );
      this.sayEl.classList.toggle('narrator', !ch);
      if (line.sfx) sound.play(line.sfx);
      const voice = voices[line.who];
      const stopVoice = voice && !reducedMotion() ? sound.play(voice, 0.55) : null;
      await this.typewrite(textEl, line.text);
      stopVoice?.();
      await nextTap(this.stage);
    }
    this.sayEl.hidden = true;
    this.room.captioned = false;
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
    const t = h(
      'div',
      { class: 'toast' },
      h('div', { class: 'toast-title' }, title),
      h('div', { class: 'toast-items' }, ...items.map((s) => h('span', { class: 'chip' }, s))),
    );
    this.toastEl.append(t);
    setTimeout(() => t.classList.add('out'), 2800);
    setTimeout(() => t.remove(), 3400);
  }

  // ------------------------------------------------------------------ scenes

  async goto(sceneId: string, fromSide?: 'left' | 'right'): Promise<void> {
    if (!scenes[sceneId]) throw new Error(`No scene "${sceneId}"`);
    this.cameraMode = false;
    this.goal = null;
    this.keys.clear();
    this.viewport.classList.add('fade');
    await wait(reducedMotion() ? 0 : 260);
    this.state.scene = sceneId;
    const spawn = this.room.spawnForScene(sceneId, fromSide);
    this.loadCurrentScene(spawn);
    this.persist();
    this.viewport.classList.remove('fade');
    await this.enterScene();
  }

  private loadCurrentScene(spawn?: [number, number], mood?: RoomMood): void {
    const s = this.scene;
    const lightsOut = this.state.flags.includes('lights-out');
    const showGerald = s.characters.some((c) => c.character === 'gerald' && check(this.state, c.when));
    const effectiveMood: RoomMood = mood ?? (s.id === 'trattoria' ? 'dark' : 'normal');
    this.room.loadScene(s, { spawn, lightsOut, showGerald, mood: effectiveMood });
    this.syncStageMood(lightsOut ? 'dark' : effectiveMood);
    this.render();
  }

  private setRoomMood(mood: RoomMood): void {
    this.room.setRoomMood(mood);
    this.syncStageMood(mood);
  }

  private syncStageMood(mood: RoomMood): void {
    const isDark = mood === 'dark';
    const isDinner = mood === 'dinner';
    this.stage.classList.toggle('trattoria-dark', isDark);
    this.stage.classList.toggle('dinner-warm', isDinner);
    document.body.classList.toggle('trattoria-dark', isDark);
    document.body.classList.toggle('dinner-warm', isDinner);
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
    this.rebuildTargetsAndExits();
    this.renderHud();
  }

  /** Rebuilds interactive targets & exit pills without tearing down the 3D scene or images. */
  private rebuildTargetsAndExits(): void {
    const s = this.scene;
    this.targets = [];

    for (const hs of s.hotspots) {
      const shown = check(this.state, hs.when);
      this.room.setTargetVisible(`h:${hs.id}`, shown);
      if (!shown) continue;
      this.targets.push(this.hotspotTarget(hs));
    }
    // Tabby pockets the earring when she looks under the table.
    this.room.setTargetVisible('x:earring', !this.state.flags.includes('has-earring'));
    for (const c of s.characters) {
      if (!check(this.state, c.when)) continue;
      this.targets.push(this.actorTarget(c));
    }

    // Little glints on everything Tabby can look at (the tutorial says "tap anything that sparkles").
    this.room.setSparkles(
      this.targets
        .filter((t) => t.verb === 'Look' && (!this.cameraMode || t.photo)) // with the camera out, only what's worth a photo
        .map((t) => ({ key: t.key, seen: this.state.flags.includes(`seen:${this.scene.id}:${t.key}`) })),
    );

    this.exitButtons.clear();
    const exitEls = s.exits
      .filter((e) => check(this.state, e.when))
      .map((e) => {
        const btn = h(
          'button',
          {
            class: `exit ${e.side}${e.locked && !check(this.state, e.locked.when) ? ' locked' : ''}`,
            'data-exit': e.to,
          },
          e.side === 'left' ? h('span', { class: 'arrow', 'aria-hidden': 'true' }, '←') : '',
          h('span', {}, e.label),
          e.side === 'right' ? h('span', { class: 'arrow', 'aria-hidden': 'true' }, '→') : '',
        );
        this.exitButtons.set(e.to, btn);
        return btn;
      });

    this.exitLayer.replaceChildren(...exitEls);
    this.viewport.classList.toggle('camera', this.cameraMode);
  }

  private hotspotTarget(hs: Hotspot): Target {
    return {
      key: `h:${hs.id}`,
      label: hs.label,
      verb: 'Look',
      photo: hs.photo,
      use: () => this.run(hs.look),
    };
  }

  private actorTarget(c: CharacterPlacement): Target {
    const ch = characters[c.character];
    return {
      key: `c:${c.character}`,
      label: ch.name,
      verb: 'Talk',
      photo: c.photo,
      use: () => this.talkTo(c.conversation),
    };
  }

  renderHud(): void {
    const camLabel = this.cameraMode ? 'Put camera away' : 'Camera';
    const hasCamera = this.state.flags.includes('has-camera');
    this.hudEl.replaceChildren(
      h('div', { class: 'place' }, this.scene.name),
      h(
        'div',
        { class: 'hud-buttons' },
        h(
          'button',
          {
            class: `hud-btn camera-btn${this.cameraMode ? ' on' : ''}${this.cameraUnseen ? ' unseen' : ''}`,
            hidden: !hasCamera,
            'aria-pressed': String(this.cameraMode),
            'aria-keyshortcuts': 'C',
            onclick: () => this.toggleCamera(),
          },
          cameraIcon(),
          h('span', {}, camLabel),
          h('span', { class: 'film' }, `${this.state.film}`),
        ),
        h(
          'button',
          {
            class: `hud-btn notebook-btn${this.notebookUnseen ? ' unseen' : ''}`,
            'aria-label': 'Notebook',
            'aria-keyshortcuts': 'N',
            onclick: () => this.openNotebook(),
          },
          notebookIcon(),
          h('span', {}, 'Notebook'),
        ),
        h(
          'button',
          { class: 'hud-btn pause-btn', 'aria-label': 'Pause', 'aria-keyshortcuts': 'Escape', onclick: () => void this.pause() },
          pauseIcon(),
        ),
      ),
    );
  }

  private toggleCamera(): void {
    if (this.busy || !this.state.flags.includes('has-camera')) return;
    this.cameraMode = !this.cameraMode;
    this.cameraUnseen = false;
    this.room.setZoom(this.cameraMode ? 1.08 : 1.0);
    this.render();
  }

  /** The pause menu: resume, sound, chapters, start again. */
  async pause(): Promise<void> {
    if (this.busy || this.paused) return;
    this.paused = true;
    this.busy = true;
    this.goal = null;
    this.keys.clear();
    this.cameraMode = false;
    this.room.setZoom(1.0);
    this.render();
    await new Promise<void>((resolve) => {
      const soundBtn = h('button', { class: 'big-btn secondary' });
      const label = () => (soundBtn.textContent = sound.muted ? 'Sound: off' : 'Sound: on');
      label();
      soundBtn.addEventListener('click', () => {
        sound.setMuted(!sound.muted);
        label();
      });
      const menu = h('div', { class: 'pause-menu' });
      const main = () =>
        menu.replaceChildren(
          h('h2', { class: 'pause-title' }, 'Paused'),
          h('button', { class: 'big-btn', onclick: () => { layer.remove(); resolve(); } }, 'Resume'),
          soundBtn,
          h('button', { class: 'big-btn secondary', onclick: () => chaptersView() }, 'Chapters'),
          // A contained scene never touches the save, so the title screen's Continue still picks up the story.
          h('button', { class: 'big-btn secondary', onclick: () => { if (!this.scene.contained) clearSave(); location.reload(); } }, 'Start again'),
          this.scene.contained ? h('button', { class: 'big-btn secondary', onclick: () => { location.href = location.pathname; } }, 'Title screen') : '',
        );
      const chaptersView = () =>
        menu.replaceChildren(
          h('h2', { class: 'pause-title' }, 'Chapters'),
          chapterColumns(
            (c) => { location.href = `${location.pathname}?chapter=${c.id}`; },
            (r) => { location.href = `${location.pathname}?scene=${r.scene}`; },
          ),
          h('button', { class: 'big-btn secondary', onclick: () => main() }, 'Back'),
        );
      main();
      const layer = h('div', { class: 'pause-layer' }, menu);
      this.overlayEl.append(layer);
    });
    this.paused = false;
    this.busy = false;
    this.render();
  }

  private openNotebook(): void {
    if (this.busy) return;
    this.cameraMode = false;
    this.room.setZoom(1.0);
    this.notebookUnseen = false;
    this.goal = null;
    this.keys.clear();
    this.render();
    sound.play('notebook.open');
    void this.notebook.open();
  }

  // ------------------------------------------------------------------ 3D loop

  private frame(now: number): void {
    const dt = Math.min(0.05, (now - (this.lastFrame || now)) / 1000);
    this.lastFrame = now;
    this.update(dt);
    this.room.showSparkles(!this.busy);
    this.room.render(dt, reducedMotion());
    this.updateOverlays();
    this.updateHint();
    requestAnimationFrame((t) => this.frame(t));
  }

  private update(dt: number): void {
    let sdx = 0;
    let sdy = 0;
    const canMove = !this.busy && !this.exiting;
    let moving = false;

    if (canMove) {
      if (this.keys.has('left')) sdx -= 1;
      if (this.keys.has('right')) sdx += 1;
      if (this.keys.has('up')) sdy -= 1;
      if (this.keys.has('down')) sdy += 1;

      if (sdx || sdy) {
        this.goal = null;
        this.room.moveByScreenDir(sdx, sdy, SPEED_UV, dt);
        moving = true;
      } else if (this.goal) {
        moving = this.followPath(this.goal, dt);
      }
    }

    this.room.setMoving(moving, dt);

    // Walking into a doorway exit triggers it.
    if (canMove && moving) {
      for (const ex3d of this.room.allExits()) {
        const d = Math.hypot(ex3d.pos[0] - this.room.pos.x, ex3d.pos[1] - this.room.pos.y);
        if (d <= ex3d.radius) {
          const exit = this.scene.exits.find((e) => e.to === ex3d.to && check(this.state, e.when));
          if (exit) void this.useExit(exit);
          break;
        }
      }
    }

    // Nearest 3D target in reach gets the floating prompt bubble.
    let best: Target | null = null;
    let bestD = REACH_UV;
    for (const t of this.targets) {
      const t3d = this.room.getTarget(t.key);
      if (!t3d) continue;
      const d = Math.hypot(t3d.stand[0] - this.room.pos.x, t3d.stand[1] - this.room.pos.y);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    this.near = this.busy ? null : best;
  }

  private updateOverlays(): void {
    this.exitLayer.hidden = this.busy;
    // Position exit pills near their 3D doorways
    for (const ex3d of this.room.allExits()) {
      const btn = this.exitButtons.get(ex3d.to);
      if (!btn) continue;
      const [sx, sy] = this.room.projectToStage(ex3d.anchor);
      btn.style.left = `${Math.max(100, Math.min(STAGE_W - 100, sx))}px`;
      btn.style.top = `${Math.max(88, Math.min(640, sy))}px`;
    }

    // Position the floating speech-bubble prompt over the nearest target
    const n = this.near;
    const t3d = n ? this.room.getTarget(n.key) : undefined;
    if (n && t3d && !this.busy) {
      const verb = this.cameraMode ? (n.photo ? 'Photo' : 'Look') : n.verb;
      const text = `${verb}: ${n.label}`;
      if (this.promptEl.textContent !== text) this.promptEl.textContent = text;
      const [sx, sy] = this.room.projectToStage(t3d.anchor);
      this.promptEl.style.left = `${Math.max(110, Math.min(STAGE_W - 110, sx))}px`;
      this.promptEl.style.top = `${Math.max(96, Math.min(620, sy))}px`;
      this.promptEl.hidden = false;
      if (this.promptKey !== n.key) sound.play('ui.prompt', 0.8);
      this.promptKey = n.key;
    } else {
      this.promptEl.hidden = true;
      this.promptKey = null;
    }
  }

  /** Shows a new player how to walk and how to look at things, by pointing. Goes once they've done both. */
  private updateHint(): void {
    const learnt = this.state.scene !== 'trattoria' || this.state.flags.some((f) => f === 'has-camera' || f.startsWith('seen:trattoria:'));
    if (this.busy || this.paused || learnt) {
      this.hint?.paw.remove();
      this.hint?.ring.remove();
      if (learnt) this.hint = null;
      return;
    }
    const { x, y } = this.room.pos;
    this.hint ??= {
      step: 'walk',
      from: [x, y],
      paw: h('div', { class: 'paw', 'aria-hidden': 'true' }, pawIcon()),
      ring: h('div', { class: 'paw-ring', 'aria-hidden': 'true' }),
    };
    const { paw, ring, from } = this.hint;
    if (Math.hypot(x - from[0], y - from[1]) > 0.12) this.hint.step = 'look';
    const [px, py] = this.room.hintPoint(this.hint.step === 'look' ? 'h:tablecloth' : undefined);
    for (const el of [paw, ring]) {
      if (!el.isConnected) this.viewport.append(el);
      el.style.left = `${px}px`;
      el.style.top = `${py}px`;
    }
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    const dir = (
      {
        ArrowLeft: 'left',
        a: 'left',
        A: 'left',
        ArrowRight: 'right',
        d: 'right',
        D: 'right',
        ArrowUp: 'up',
        w: 'up',
        W: 'up',
        ArrowDown: 'down',
        s: 'down',
        S: 'down',
      } as Record<string, string>
    )[e.key];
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
    } else if (e.key === 'Escape' && !this.cameraMode) {
      void this.pause();
    } else if (e.key === 'Escape' && this.cameraMode) {
      this.toggleCamera();
    } else if (e.key === 'c' || e.key === 'C') this.toggleCamera();
    else if (e.key === 'n' || e.key === 'N') this.openNotebook();
    else if (e.key === 'm' || e.key === 'M') sound.setMuted(!sound.muted);
  }

  /** Clicks / taps in the 3D room: walk to floor, or walk up to a prop/character/exit and use it. */
  private onTapWorld(e: MouseEvent): void {
    if (this.busy) return;
    const exitEl = (e.target as HTMLElement).closest<HTMLElement>('[data-exit]');
    if (exitEl?.dataset.exit) {
      this.walkToExit(exitEl.dataset.exit);
      return;
    }

    const [sx, sy] = toStagePoint(this.stage, e.clientX, e.clientY);
    const pick = this.room.pickAtStage(sx, sy);

    if (pick.exitTo) {
      this.walkToExit(pick.exitTo);
      return;
    }
    if (pick.targetKey) {
      const t = this.targets.find((x) => x.key === pick.targetKey);
      const t3d = this.room.getTarget(pick.targetKey);
      if (!t || !t3d) return;
      const dist = Math.hypot(t3d.stand[0] - this.room.pos.x, t3d.stand[1] - this.room.pos.y);
      if (dist < REACH_UV) void this.interact(t);
      else this.walkTo(t3d.stand, () => this.interact(t));
      return;
    }
    if (pick.floor) {
      this.walkTo(pick.floor);
    }
  }

  /** Walks Tabby to (u, v) around furniture, then runs `then` when she gets there. */
  private walkTo(to: [number, number], then?: () => Promise<void>): void {
    const path = this.room.findPath(to[0], to[1]);
    if (!path.length) {
      // Nowhere to go: still use the thing if it's within reach.
      if (then && Math.hypot(to[0] - this.room.pos.x, to[1] - this.room.pos.y) < REACH_UV) void then();
      return;
    }
    this.goal = { path, then, stuckFor: 0 };
  }

  /** One frame of walking along the current path. Returns whether Tabby moved. */
  private followPath(goal: NonNullable<Game['goal']>, dt: number): boolean {
    const [tu, tv] = goal.path[0];
    const gx = tu - this.room.pos.x;
    const gz = tv - this.room.pos.y;
    const dist = Math.hypot(gx, gz);
    // Corners are turned exactly on the spot, or the next stretch clips the furniture.
    if (dist < (goal.path.length > 1 ? 0.002 : 0.02)) {
      goal.path.shift();
      if (!goal.path.length) {
        this.goal = null;
        if (goal.then) void goal.then();
      }
      return goal.path.length > 0;
    }
    const step = Math.min(dist, SPEED_UV * dt);
    const before = [this.room.pos.x, this.room.pos.y];
    this.room.moveByWorldDelta((gx / dist) * step, (gz / dist) * step);
    this.room.faceToward(tu, tv);
    // Blocked (a corner clipped): give up after a moment instead of walking on the spot,
    // and still use the thing if it's close enough.
    const moved = Math.hypot(this.room.pos.x - before[0], this.room.pos.y - before[1]);
    goal.stuckFor = moved < step * 0.25 ? goal.stuckFor + dt : 0;
    if (goal.stuckFor > 0.35) {
      const end = goal.path[goal.path.length - 1];
      // Clipped a corner: plan again from here, a couple of times, before giving up.
      if ((goal.replans ?? 0) < 2) {
        const path = this.room.findPath(end[0], end[1]);
        if (path.length) {
          goal.path = path;
          goal.stuckFor = 0;
          goal.replans = (goal.replans ?? 0) + 1;
          return true;
        }
      }
      this.goal = null;
      if (goal.then && Math.hypot(end[0] - this.room.pos.x, end[1] - this.room.pos.y) < REACH_UV) void goal.then();
      return false;
    }
    return true;
  }

  private walkToExit(exitTo: string): void {
    const exit = this.scene.exits.find((x) => x.to === exitTo);
    const ex3d = this.room.allExits().find((x) => x.to === exitTo);
    if (!exit || !ex3d) return;
    const dist = Math.hypot(ex3d.pos[0] - this.room.pos.x, ex3d.pos[1] - this.room.pos.y);
    if (dist <= ex3d.radius + 0.05) void this.useExit(exit);
    else this.walkTo(ex3d.pos, () => this.useExit(exit));
  }

  private async interact(t: Target): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    if (t.verb === 'Look') setFlag(this.state, `seen:${this.scene.id}:${t.key}`);
    this.goal = null;
    this.keys.clear();
    const t3d = this.room.getTarget(t.key);
    if (t3d) this.room.faceStageX(t3d.anchor.x);

    if (!this.cameraMode) sound.play('ui.use');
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
      // Nudge Tabby slightly away from the doorway so she doesn't re-trigger immediately
      this.room.moveByWorldDelta(exit.side === 'right' ? -0.14 : 0.14, 0.12);
      await this.say(exit.locked.say);
      if (exit.locked.then) await this.run(exit.locked.then);
      this.busy = false;
    } else {
      this.busy = true;
      if (exit.then) await this.run(exit.then);
      else await this.goto(exit.to, exit.side === 'right' ? 'left' : 'right');
      this.busy = false;
    }
    this.exiting = false;
  }

  async talkTo(conversation: string): Promise<void> {
    this.busy = true;
    this.talkOpen = true;
    this.room.setZoom(1.14);
    await this.talk.open(conversation);
    this.room.setZoom(1.0);
    this.talkOpen = false;
    this.busy = false;
    this.render();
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
      this.room.setZoom(1.0);
      this.render();
      await this.run(shot.then);
    }
  }

  async showPhoto(art: string, caption: string, develop: boolean): Promise<void> {
    const img = h('img', { src: artUrl(art), alt: caption, 'data-art': art });
    const polaroid = h(
      'figure',
      { class: `polaroid${develop && !reducedMotion() ? ' developing' : ''}` },
      h('div', { class: 'polaroid-img' }, img),
      h('figcaption', {}, caption),
      h('span', { class: 'polaroid-film' }, `FILM ${this.state.film} / 12`),
    );
    const layer = h('div', { class: 'photo-layer' }, polaroid, h('div', { class: 'tap-hint' }, 'tap to continue'));
    this.overlayEl.append(layer);
    if (develop && !reducedMotion()) await wait(900);
    await nextTap(this.stage);
    layer.remove();
  }

  // ------------------------------------------------------------------ effects

  async effect(kind: Effect): Promise<void> {
    const motion = !reducedMotion();
    if (kind === 'dance-flash' || kind === 'dance-spin' || kind === 'nudge-box' || kind === 'straighten-box') {
      await this.room.playStoreEffect(kind, !motion);
    } else if (kind === 'shake') {
      if (motion) {
        const el = this.room.domElement;
        el.classList.remove('shake');
        void el.offsetWidth;
        el.classList.add('shake');
        await wait(520);
        el.classList.remove('shake');
      }
    } else if (kind === 'flash') {
      const f = h('div', { class: 'flash' });
      this.fxEl.append(f);
      await wait(motion ? 380 : 0);
      f.remove();
    } else if (kind === 'fade-to-black') {
      if (!this.fadeEl) {
        this.fadeEl = h('div', { class: 'fade-black' });
        this.overlayEl.append(this.fadeEl);
      }
      // Force layout before adding .in so CSS transition fires smoothly
      void this.fadeEl.offsetWidth;
      this.fadeEl.classList.add('in');
      await wait(motion ? 750 : 0);
    } else if (kind === 'fade-from-black') {
      if (this.fadeEl) {
        this.fadeEl.classList.remove('in');
        await wait(motion ? 800 : 0);
        this.fadeEl.remove();
        this.fadeEl = null;
      }
    } else if (kind === 'blackout') {
      sound.play('blackout');
      this.stage.classList.add('blackout');
      await wait(motion ? 1100 : 0);
      this.room.setLightsOut(true);
      this.stage.classList.remove('blackout');
      this.stage.classList.add('lights-out');
    } else if (kind === 'neon') {
      sound.play('neon');
      this.room.setNeonFlicker(true);
      this.stage.classList.add('neon');
      await wait(motion ? 2200 : 300);
    }
  }

  private async photoReel(arts: string[]): Promise<void> {
    const layer = h('div', { class: 'reel' });
    this.overlayEl.append(layer);
    for (const art of arts) {
      sound.play('coldopen.photo');
      await this.effect('flash');
      const p = h(
        'figure',
        { class: 'polaroid reel-photo' },
        h('div', { class: 'polaroid-img' }, h('img', { src: artUrl(art), alt: '', 'data-art': art })),
      );
      p.style.setProperty('--tilt', `${(Math.random() * 10 - 5).toFixed(1)}deg`);
      layer.append(p);
      await Promise.race([wait(1300), nextTap(this.stage)]);
    }
    await wait(300);
    layer.classList.add('out');
    await wait(reducedMotion() ? 0 : 700);
    layer.remove();
  }

  /** The name of the place, over the room. */
  private async placeName(name: string, sub?: string): Promise<void> {
    const el = h('div', { class: 'place-name' }, h('b', {}, name), sub ? h('span', {}, sub) : '');
    this.overlayEl.append(el);
    await Promise.race([wait(2600), nextTap(this.stage)]);
    el.classList.add('out');
    setTimeout(() => el.remove(), 600);
  }

  private async pulse(button: 'camera' | 'notebook'): Promise<void> {
    if (button === 'notebook') {
      this.notebookUnseen = true;
      this.renderHud();
      return;
    }
    // Out of her pocket, held up for a moment, then onto its button.
    const target = this.room.projectToStage(this.room.tabbyHead());
    const found = h('div', { class: 'found-camera', role: 'img', 'aria-label': 'Tabby finds her camera' }, cameraIcon());
    found.style.left = `${target[0]}px`;
    found.style.top = `${Math.max(100, target[1])}px`;
    this.overlayEl.append(found);
    sound.play('clue.react');
    await Promise.race([wait(1500), nextTap(this.stage)]);
    this.renderHud();
    const btn = this.hudEl.querySelector('.camera-btn');
    if (btn && !reducedMotion()) {
      const b = btn.getBoundingClientRect();
      const [x, y] = toStagePoint(this.stage, b.left + b.width / 2, b.top + b.height / 2);
      found.style.left = `${x}px`;
      found.style.top = `${y}px`;
      found.classList.add('stow');
      await wait(550);
    }
    found.remove();
    this.cameraUnseen = true;
    this.renderHud();
  }

  private async titleCard(title: string, sub?: string): Promise<void> {
    const card = h('div', { class: 'title-card' }, h('div', { class: 'title-big' }, title), sub ? h('div', { class: 'title-sub' }, sub) : '');
    this.overlayEl.append(card);
    sound.play('coldopen.clock');
    await Promise.race([wait(2600), nextTap(this.stage)]);
    card.classList.add('out');
    await wait(reducedMotion() ? 0 : 500);
    card.remove();
  }

  /** Full-screen text on a solid background, until a tap (or `hold` ms). */
  private async textCard(text: string, sub?: string, style: 'plain' | 'kitty' | 'sound' = 'plain', hold?: number): Promise<void> {
    const card = h('div', { class: `text-card ${style}` },
      style === 'kitty'
        ? h('div', { class: 'kitty-book', style: `background-image: url('${artUrl('ui.kitty-cover')}')` },
            h('div', { class: 'kitty-title' }, text),
            sub ? h('div', { class: 'kitty-sub' }, sub) : '')
        : h('div', { class: 'text-card-body' }, h('p', { class: 'text-card-text' }, text), sub ? h('p', { class: 'text-card-sub' }, sub) : ''),
      style === 'sound' ? '' : h('div', { class: 'tap-hint' }, 'tap to continue'),
    );
    this.overlayEl.append(card);
    if (hold !== undefined) await Promise.race([wait(reducedMotion() ? Math.min(hold, 400) : hold), nextTap(this.stage)]);
    else {
      await wait(reducedMotion() ? 0 : 500);
      await nextTap(this.stage);
    }
    card.classList.add('out');
    await wait(reducedMotion() ? 0 : 400);
    card.remove();
  }

  /** A clock fills the screen and its hands sweep from one time to another, slowing as they arrive. */
  private async clockCard(from: string, to: string): Promise<void> {
    const mins = (t: string) => {
      const [hh, mm] = t.split(':').map(Number);
      return (hh % 12) * 60 + mm;
    };
    const start = mins(from);
    let end = mins(to);
    while (end <= start) end += 720;
    const { el, setTime } = await paintedClock();
    setTime(start);
    const card = h('div', { class: 'clock-card' }, el);
    this.overlayEl.append(card);
    const dur = reducedMotion() ? 300 : 4200;
    const t0 = performance.now();
    let lastTick = 0;
    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - k, 3);
        setTime(start + (end - start) * eased);
        // Fast ticks while the hands race, slowing to a heartbeat as they land.
        const gap = 90 + 520 * eased;
        if (now - lastTick > gap) {
          sound.play('clock.tick', 0.9);
          lastTick = now;
        }
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    for (let i = 0; i < 2 && !reducedMotion(); i++) {
      await wait(620);
      sound.play('clock.tick');
    }
    await wait(reducedMotion() ? 0 : 500);
    card.classList.add('out');
    await wait(reducedMotion() ? 0 : 400);
    card.remove();
  }

  /** Shows a few options as buttons and resolves with the index picked. */
  private choose(prompt: string | undefined, labels: string[]): Promise<number> {
    const wasBusy = this.busy;
    this.busy = true;
    return new Promise((resolve) => {
      const layer = h('div', { class: 'choice-layer' },
        h('div', { class: 'choice-box' },
          prompt ? h('p', { class: 'choice-prompt' }, prompt) : '',
          h('div', { class: 'choice-options' },
            ...labels.map((label, i) =>
              h('button', {
                class: 'choice-btn',
                onclick: (e: Event) => {
                  e.stopPropagation();
                  sound.play('talk.card');
                  layer.remove();
                  this.busy = wasBusy;
                  resolve(i);
                },
              }, label),
            ),
          ),
        ),
      );
      this.overlayEl.append(layer);
    });
  }

  private async endScreen(): Promise<void> {
    const end = h(
      'div',
      { class: 'end-screen' },
      h('div', { class: 'title-big neon-text' }, 'To be continued…'),
      h('p', {}, 'Thanks for playing.'),
      h('p', { class: 'muted' }, `Words found: ${this.state.words.length}. Photos taken: ${this.state.photos.length}.`),
      h(
        'button',
        {
          class: 'big-btn',
          onclick: () => {
            clearSave();
            location.reload();
          },
        },
        'Play again',
      ),
    );
    this.overlayEl.append(end);
    this.busy = true;
    await new Promise<void>(() => {});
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
const cameraIcon = () =>
  svgIcon(
    '<path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  );
const pawIcon = () =>
  svgIcon(
    '<g fill="#2b2735" stroke="#fbf5e8" stroke-width="1.1"><ellipse cx="12" cy="8.2" rx="6.2" ry="5.6"/></g><g fill="#f0a3a3"><ellipse cx="12" cy="9.8" rx="2.6" ry="2"/><circle cx="8.4" cy="7.4" r="1.1"/><circle cx="10.7" cy="5.5" r="1.1"/><circle cx="13.3" cy="5.5" r="1.1"/><circle cx="15.6" cy="7.4" r="1.1"/></g>',
  );
const pauseIcon = () => svgIcon('<path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>');
const notebookIcon = () =>
  svgIcon('<path d="M6 3h12v18H6z M9 3v18 M11 8h5 M11 12h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>');
