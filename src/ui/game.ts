import { artUrl } from '../content/art';
import { characters } from '../content/characters';
import { deductions } from '../content/deductions';
import { photoById, photos } from '../content/photos';
import { quests } from '../content/quests';
import { scenes } from '../content/scenes';
import { type SoundKey, voices } from '../content/sounds';
import { VOICED_SCENES, voiceFor } from '../content/voices';
import { wordById } from '../content/words';
import { check, clearSave, giveWords, hasWordsFor, load, openQuests, photoSentenceId, questDone, save, setFlag, takePhoto, type GameState } from '../engine/state';
import type { Action, CharacterPlacement, Deduction, Effect, Exit, Hotspot, Line, Quest, RoomMood, Scene, SceneEvent, Signpost } from '../engine/types';
import { chapterColumns } from './chapters';
import { eraseWarning } from './erase-warning';
import { h, nextTap, reducedMotion, toStagePoint, wait } from './dom';
import { clampToFloor, STAGE_H, STAGE_W, walkStep } from './floor';
import { view } from './view';
import { paintedClock } from './clock';
import { namePlate, paperSheet } from './paper';
import { roundPortrait } from './portrait';
import { CloseUpLayer } from './closeup';
import { Board, present } from './evidence';
import { Notebook, photoPrint } from './notebook';
import type { RoomLabel } from './cutouts';
import { Room3D } from './room3d';
import { sound } from './sound';
import { Talk } from './talk';

/** What messages wait behind, so they never cover something the player is reading. */
const HOLDS_TOASTS = '.board-closeup, .close-up:not(.out), .camera-layer, .photo-layer, .notebook, .pause-layer, .place-name:not(.out), .title-card, .text-card, .clock-card, .reel, .end-screen';

/** Seconds of standing still before the gold sign shows, and of walking before it goes. */
const SIGN_AFTER = 3;
const SIGN_FADES = 1.5;

/** How far the view moves in on something to photograph. */
const CAMERA_ZOOM = 1.5;

const REACH_UV = 0.24; // interaction reach in room (u, v) units

/** Something in the 3D room Tabby can walk up to and use. */
interface Target {
  key: string;
  label: string;
  verb: 'Look' | 'Talk';
  prompt?: string;
  /** Can be looked at, but has no star on it. */
  quiet?: boolean;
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
  /** Messages waiting their turn. The first is the one on screen. */
  private toasts: { el: HTMLElement; stay: number; shown: number }[] = [];
  private fxEl = h('div', { class: 'fx' });
  private fadeEl: HTMLElement | null = null;

  private room: Room3D;

  busy = false;
  notebookUnseen = false;
  private closeUp = new CloseUpLayer(this.overlayEl);
  private talkOpen = false;
  private paused = false;
  onLine: ((line: Line) => void) | null = null;
  private lookAtSpeaker = false;

  readonly notebook: Notebook;
  readonly talk: Talk;
  private seenCases = new Set<string>();

  // Movement (3D XZ world coordinates)
  private goal: { path: [number, number][]; then?: () => Promise<void>; stuckFor: number; replans?: number } | null = null;
  private keys = new Set<string>();
  private targets: Target[] = [];
  private exitButtons = new Map<string, HTMLElement>();
  private near: Target | null = null;
  /** Where the mouse is over the room, in stage px. Null when it's elsewhere, or she's being walked with the keys. */
  private mouse: [number, number] | null = null;
  /** The thing whose sparkle the mouse is on. Its label shows however far away Tabby is. */
  private hovered: Target | null = null;
  private lastFrame = 0;
  private exiting = false;
  /** The doorway that just turned her away. It stays quiet until she has stepped out of it, or it opens. */
  private refusedAt: string | null = null;
  /** The story moment that's playing, if any. */
  private event: SceneEvent | null = null;
  private promptKey: string | null = null;
  /** The gold sign that points to the next place on a quest. */
  private signEl = h('button', { class: 'exit signpost', hidden: true });
  private sign: Signpost | null = null;
  /** The quest whose sign was asked for by tapping it in the corner, or null for the newest. */
  private signQuest: string | null = null;
  /** Seconds she's been walking, and standing still, for when the sign comes and goes. */
  private walked = 0;
  private stood = SIGN_AFTER;
  /** The thing she's using, for the camera to point at. */
  private lookingAt: string | null = null;

  /** `visit`: opened at one room from the chapter list, so the player's own save is left alone. */
  constructor(stage: HTMLElement, public state: GameState, readonly debug: boolean, private readonly visit = false) {
    this.stage = stage;
    this.room = new Room3D();
    this.viewport.append(this.room.domElement, this.exitLayer, this.promptEl, this.room.cutouts.domElement);

    stage.append(this.viewport, this.hudEl, this.overlayEl, this.sayEl, this.toastEl, this.fxEl);
    if (debug) stage.classList.add('debug');
    this.notebook = new Notebook(this);
    this.talk = new Talk(this);
    for (const d of deductions) if (check(state, d.when)) this.seenCases.add(d.id);
    this.syncQuests(false); // what's already under way or done isn't news

    this.viewport.addEventListener('click', (e) => this.onTapWorld(e));
    this.viewport.addEventListener('pointermove', (e) => this.onMouseMove(e));
    this.viewport.addEventListener('pointerleave', () => (this.mouse = null));
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.keys.clear());
  }

  get scene(): Scene {
    return scenes[this.state.scene];
  }

  async start(): Promise<void> {
    const savedPos = this.state.pos;
    // Old saves may hold a spot that's no longer on this room's floor.
    const onFloor = savedPos && Math.hypot(...clampToFloor(Room3D.floorFor(this.state.scene), ...savedPos).map((c, i) => c - savedPos[i])) < 0.04;
    this.loadCurrentScene(onFloor ? savedPos : undefined);
    requestAnimationFrame((t) => this.frame(t));
    await this.enterScene();
  }

  // ------------------------------------------------------------------ actions

  async run(actions: Action[]): Promise<void> {
    for (const a of actions) {
      if ('say' in a) await this.say(Array.isArray(a.say) ? a.say : [a.say]);
      else if ('give' in a) this.give(a.give);
      else if ('flag' in a) {
        setFlag(this.state, a.flag);
        this.render(); // who and what is in the room may hang on it
      }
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
      else if ('placeName' in a) await this.placeName(a.placeName, a.sub, a.on);
      else if ('closeUp' in a) this.closeUp.show(a.closeUp);
      else if ('photo' in a) await this.document(a.photo, a.line);
      else if ('pulse' in a) this.pulseNotebook();
      else if ('tip' in a) this.tip(a.tip);
      else if ('look' in a) {
        if (typeof a.look === 'string') this.room.lookAtPerson(a.look, a.zoom);
        else this.room.lookAt(a.look, a.zoom);
      } else if ('lookAtSpeaker' in a) this.lookAtSpeaker = a.lookAtSpeaker;
      else if ('walk' in a) await this.room.walkPeople(a.walk);
      else if ('board' in a) await new Board(this).open();
      else if ('present' in a) await present(this, a.present);
      else if ('leave' in a) this.talk.leave();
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
        this.notebook.openAt('cases');
      }
    }
    this.renderHud();
  }

  /** Notes which quests have started, moved on or finished since the last time, and says so. */
  private syncQuests(announce = true): void {
    const { state } = this;
    const news = (flag: string, title: string, text: string, sfx?: 'word.new' | 'case.solved') => {
      if (state.flags.includes(flag)) return;
      setFlag(state, flag);
      if (!announce) return;
      if (sfx) sound.play(sfx);
      this.toast(title, [text], 'quest');
    };
    for (const q of quests) {
      if (!check(state, q.start)) continue;
      const done = questDone(state, q);
      if (!done) news(`quest:${q.id}`, 'New quest', q.title, 'word.new');
      if (state.flags.includes(`quest:${q.id}`) || !announce) {
        for (const step of q.steps ?? []) if (!step.nudge && !done && check(state, step.done)) news(`quest:${q.id}:${step.label}`, 'Done', step.label);
      }
      if (done) news(`quest-done:${q.id}`, 'Quest complete', q.title, 'case.solved');
    }
  }

  persist(): void {
    this.syncQuests();
    this.state.pos = [Number(this.room.pos.x.toFixed(2)), Number(this.room.pos.y.toFixed(2))];
    if (!this.visit) save(this.state);
    this.renderHud();
  }

  // ------------------------------------------------------------------ talking

  /** The last spoken clip, so the next line picks a different one. */
  private lastVoice: SoundKey | null = null;

  async say(lines: Line[]): Promise<void> {
    const wasBusy = this.busy;
    this.busy = true;
    this.sayEl.hidden = false;
    this.room.captioned = true;
    for (const line of lines) {
      this.onLine?.(line);
      if (this.lookAtSpeaker) this.room.lookAtPerson(line.who);
      const ch = characters[line.who];
      const portraitKey = ch ? (ch.portraits[line.mood ?? 'neutral'] ?? ch.portraits.neutral) : null;
      const textEl = h('p', { class: 'say-text' });
      this.sayEl.replaceChildren(
        paperSheet(),
        ch ? namePlate(ch) : '',
        // In a conversation the speaker stands beside the box instead (talk.ts).
        portraitKey && !this.talkOpen ? roundPortrait(portraitKey) : '',
        h('div', { class: 'say-body' },
          // The whole line, unseen, so the box is its full size before the words are typed in.
          h('p', { class: 'say-room', 'aria-hidden': 'true' }, line.text),
          textEl,
        ),
        h('div', { class: 'say-next', 'aria-hidden': 'true' }, '▸'),
      );
      this.sayEl.classList.toggle('narrator', !ch);
      this.sayEl.classList.toggle('from-right', line.who === 'tabby');
      if (line.sfx) sound.play(line.sfx);
      const spoken = VOICED_SCENES.includes(this.state.scene);
      const voice = spoken ? voiceFor(line, this.lastVoice) : voices[line.who];
      if (spoken && voice) this.lastVoice = voice;
      const stopVoice = voice && !reducedMotion() ? sound.play(voice, spoken ? 0.8 : 0.55) : null;
      await this.typewrite(textEl, line.text);
      // Blips stop with the typing. Spoken lines finish, unless the player moves on first.
      if (!spoken) stopVoice?.();
      await nextTap(this.stage);
      if (spoken) stopVoice?.();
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

  /** A tutorial prompt: it stays up long enough to read. */
  private tip(text: string): void {
    this.toast('Tip', [text], 'tip', 7000);
  }

  toast(title: string, items: string[], kind: 'word' | 'quest' | 'tip' = 'word', stay = 2800): void {
    const el = h(
      'div',
      { class: `toast ${kind}` },
      h('div', { class: 'toast-title' }, title),
      h('div', { class: 'toast-items' }, ...items.map((s) => h('span', { class: 'chip' }, s))),
    );
    this.toasts.push({ el, stay, shown: 0 });
  }

  /** Shows the messages one at a time, sooner when more are waiting, and holds them while something is up close. */
  private updateToasts(ms: number): void {
    const held = !!this.overlayEl.querySelector(HOLDS_TOASTS);
    this.toastEl.classList.toggle('held', held);
    const t = this.toasts[0];
    if (!t || held) return;
    if (!t.el.isConnected) {
      this.toastEl.replaceChildren(t.el);
      return;
    }
    t.shown += ms;
    if (t.shown < (this.toasts.length > 1 ? t.stay * 0.6 : t.stay)) return;
    this.toasts.shift();
    t.el.classList.add('out');
    setTimeout(() => t.el.remove(), 600);
  }

  // ------------------------------------------------------------------ scenes

  async goto(sceneId: string): Promise<void> {
    if (!scenes[sceneId]) throw new Error(`No scene "${sceneId}"`);
    this.goal = null;
    this.keys.clear();
    this.viewport.classList.add('fade');
    await wait(reducedMotion() ? 0 : 260);
    const spawn = this.room.spawnForScene(sceneId, this.state.scene, this.state.flags.includes('morning'));
    this.state.scene = sceneId;
    this.loadCurrentScene(spawn);
    this.persist();
    this.viewport.classList.remove('fade');
    // If this happened in the middle of something, whoever started it carries on with the story when it's over.
    if (!this.event) await this.enterScene();
  }

  private loadCurrentScene(spawn?: [number, number]): void {
    const s = this.scene;
    const has = (flag: string) => this.state.flags.includes(flag);
    const mood: RoomMood = s.id === 'trattoria' ? (has('woke') ? 'dark' : 'dinner') : has('morning') ? 'morning' : 'normal';
    const phase = has('night') ? 2 : has('theft') ? 1 : 0;
    this.refusedAt = null;
    this.room.loadScene(s, { spawn, mood, phase });
    sound.setRoom(s.ambience);
    this.syncStageMood(mood);
    this.render();
  }

  private setRoomMood(mood: RoomMood): void {
    this.room.setRoomMood(mood);
    this.syncStageMood(mood);
  }

  private syncStageMood(mood: RoomMood): void {
    const isDark = mood === 'dark' || this.room.dark;
    const isDinner = mood === 'dinner';
    this.stage.classList.toggle('night', isDark);
    this.stage.classList.toggle('dinner-warm', isDinner);
    document.body.classList.toggle('night', isDark);
    document.body.classList.toggle('dinner-warm', isDinner);
  }

  private async enterScene(): Promise<void> {
    this.showSign();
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
    await this.settle();
  }

  /** Plays the story moments that are due, one after another. Call it whenever something has just finished. */
  async settle(): Promise<void> {
    if (this.event) return;
    const due = () => this.scene.events?.find((e) => !this.state.flags.includes(`event:${e.id}`) && check(this.state, e.when));
    for (let e = due(); e; e = due()) {
      this.event = e;
      this.busy = true;
      this.goal = null;
      this.keys.clear();
      this.stage.classList.toggle('cinematic', !!e.cinematic);
      const moves = e.then.findIndex((a) => 'goto' in a);
      const before = moves < 0 ? e.then : e.then.slice(0, moves);
      await this.run(before);
      setFlag(this.state, `event:${e.id}`);
      const from = this.scene;
      if (moves >= 0) await this.run(e.then.slice(moves));
      this.persist();
      this.stage.classList.remove('cinematic');
      this.busy = false;
      this.event = null;
      this.render();
      if (moves >= 0 || this.scene !== from) return this.enterScene();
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
    for (const [key, when] of Object.entries(s.show ?? {})) this.room.setTargetVisible(key, check(this.state, when));
    // Tabby pockets the earring when she looks under the table.
    this.room.setTargetVisible('x:earring', !this.state.flags.includes('has-earring'));
    this.room.setTargetVisible('x:puddle', this.state.flags.includes('glass-pushed'));
    for (const c of s.characters) {
      const shown = check(this.state, c.when);
      this.room.setTargetVisible(`c:${c.id ?? c.character}`, shown);
      if (shown && c.conversation) this.targets.push(this.actorTarget(c, c.conversation));
    }

    // Little glints on everything Tabby can look at (the tutorial says "tap anything that sparkles").
    this.room.setSparkles(
      this.targets
        .filter((t) => t.verb === 'Look' && !t.quiet)
        .map((t) => ({ key: t.key, seen: this.state.flags.includes(`seen:${this.scene.id}:${t.key}`) })),
    );

    this.exitButtons.clear();
    const exitEls = s.exits
      .filter((e) => check(this.state, e.when))
      .map((e) => {
        const btn = h(
          'button',
          {
            class: `exit ${e.side}${e.shut || (e.locked && !check(this.state, e.locked.when)) ? ' locked' : ''}`,
            'data-exit': e.door ?? e.to,
          },
          e.side === 'left' && !e.front ? h('span', { class: 'arrow', 'aria-hidden': 'true' }, '←') : '',
          h('span', {}, e.label),
          e.side === 'right' || e.front ? h('span', { class: 'arrow', 'aria-hidden': 'true' }, e.front ? '↓' : '→') : '',
        );
        this.exitButtons.set(e.door ?? e.to, btn);
        return btn;
      });

    this.exitLayer.replaceChildren(...exitEls, this.signEl);
  }

  private hotspotTarget(hs: Hotspot): Target {
    return {
      key: `h:${hs.id}`,
      label: hs.label,
      verb: 'Look',
      prompt: hs.prompt,
      quiet: hs.quiet,
      use: () => this.run(hs.look),
    };
  }

  private actorTarget(c: CharacterPlacement, conversation: string): Target {
    const ch = characters[c.character];
    return {
      key: `c:${c.id ?? c.character}`,
      label: ch.name,
      verb: 'Talk',
      use: () => this.talkTo(conversation),
    };
  }

  renderHud(): void {
    const open = openQuests(this.state, quests).slice(-2).reverse(); // the newest first
    this.hudEl.replaceChildren(
      h('div', { class: 'where' },
        h('div', { class: 'place' }, this.scene.name),
        ...open.map((quest) => {
          const step = quest.steps?.find((q) => !check(this.state, q.done));
          const text = [h('b', {}, quest.title), step ? h('span', {}, step.label) : ''];
          // Tapping a quest shows its sign again.
          return this.findSign(quest)
            ? h('button', { class: 'quest-line', onclick: () => this.askForSign(quest.id) }, ...text)
            : h('div', { class: 'quest-line' }, ...text);
        }),
      ),
      h(
        'div',
        { class: 'hud-buttons' },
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

  /** Where a quest goes next, if that's somewhere in this room. */
  private findSign(quest: Quest): Signpost | undefined {
    const sign = quest.steps?.find((q) => !check(this.state, q.done))?.sign ?? quest.sign;
    if (!sign) return undefined;
    const here = /^[ch]:/.test(sign.to) ? this.targets.some((t) => t.key === sign.to) : this.exitButtons.has(sign.to);
    return here ? sign : undefined;
  }

  private askForSign(questId: string): void {
    if (this.busy) return;
    sound.play('ui.use');
    this.signQuest = questId;
    this.showSign();
  }

  private showSign(): void {
    this.stood = SIGN_AFTER;
    this.walked = 0;
  }

  /** The pause menu: resume, sound, background, chapters, start again. */
  async pause(): Promise<void> {
    if (this.busy || this.paused) return;
    this.paused = true;
    this.busy = true;
    this.goal = null;
    this.keys.clear();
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
      // Only in rooms that have any. It changes under the menu, so she can listen before going back.
      const bgBtn = h('button', { class: 'big-btn secondary', hidden: !sound.background });
      const bgLabel = () => (bgBtn.textContent = `Background: ${sound.backgroundName}`);
      bgLabel();
      bgBtn.addEventListener('click', () => {
        sound.nextBackground();
        bgLabel();
      });
      const menu = h('div', { class: 'pause-menu' });
      /** What Escape does: one step back, then out of the menu. */
      let back: () => void;
      const resume = () => {
        window.removeEventListener('keydown', onEscape);
        layer.remove();
        resolve();
      };
      const onEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && !e.repeat) back();
      };
      const main = () => {
        back = resume;
        menu.replaceChildren(
          h('h2', { class: 'pause-title' }, 'Paused'),
          h('button', { class: 'big-btn', onclick: resume }, 'Resume'),
          soundBtn,
          bgBtn,
          h('button', { class: 'big-btn secondary', onclick: () => chaptersView() }, 'Chapters'),
          // A visit to one room from the chapter list never touches the save, so the title screen's Continue still picks up the story.
          h('button', { class: 'big-btn secondary', onclick: () => (this.visit ? location.reload() : warn('Start again', () => { clearSave(); location.reload(); }, main)) }, 'Start again'),
          this.visit ? h('button', { class: 'big-btn secondary', onclick: () => { location.href = location.pathname; } }, 'Title screen') : '',
        );
      };
      const warn = (action: string, yes: () => void, no: () => void) => {
        back = no;
        menu.replaceChildren(...eraseWarning(action, yes, no));
      };
      const chaptersView = () => {
        back = main;
        menu.replaceChildren(
          h('h2', { class: 'pause-title' }, 'Chapters'),
          chapterColumns(
            (c) => {
              const go = () => { location.href = `${location.pathname}?chapter=${c.id}`; };
              if (load()) warn(`Play “${c.title}”`, go, chaptersView);
              else go();
            },
            (r) => { location.href = `${location.pathname}?scene=${r.scene}`; },
          ),
          h('button', { class: 'big-btn secondary', onclick: () => main() }, 'Back'),
        );
      };
      main();
      const layer = h('div', { class: 'pause-layer' }, menu);
      window.addEventListener('keydown', onEscape);
      this.overlayEl.append(layer);
    });
    this.paused = false;
    this.busy = false;
    this.render();
  }

  private openNotebook(at?: Deduction): void {
    if (this.busy) return;
    this.room.setZoom(1.0);
    this.notebookUnseen = false;
    this.goal = null;
    this.keys.clear();
    this.render();
    sound.play('notebook.open');
    void this.notebook.open(at);
  }

  // ------------------------------------------------------------------ 3D loop

  private frame(now: number): void {
    const ms = now - (this.lastFrame || now);
    const dt = Math.min(0.05, ms / 1000);
    this.lastFrame = now;
    this.update(dt);
    this.updateToasts(Math.min(500, ms)); // not all at once after the game has been in the background
    this.room.showSparkles(!this.busy);
    this.room.render(dt, reducedMotion());
    this.updateHover();
    this.updateOverlays();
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
        this.room.moveByScreenDir(sdx, sdy, dt);
        moving = true;
      } else if (this.goal) {
        moving = this.followPath(this.goal, dt);
      }
    }

    this.room.setMoving(moving, dt);
    if (moving) {
      this.walked += dt;
      if (this.walked > SIGN_FADES) this.stood = 0;
    } else {
      this.walked = 0;
      if (canMove) this.stood += dt;
    }

    // Walking into a doorway exit triggers it, but not if she's only passing it on her way somewhere else.
    if (canMove && moving) {
      const end = this.goal?.path.at(-1);
      for (const ex3d of this.room.allExits()) {
        const d = Math.hypot(ex3d.pos[0] - this.room.pos.x, ex3d.pos[1] - this.room.pos.y);
        if (d > ex3d.radius && this.refusedAt === ex3d.to) this.refusedAt = null;
        if (end && Math.hypot(ex3d.pos[0] - end[0], ex3d.pos[1] - end[1]) > ex3d.radius) continue;
        if (d <= ex3d.radius) {
          const exit = this.exitAt(ex3d.to);
          if (exit && this.refusedAt === ex3d.to && this.refusal(exit)) continue;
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

  /** Finds the sparkle under the mouse. Every frame, since the room can slide under a mouse that's still. */
  private updateHover(): void {
    const key = this.mouse && !this.busy ? this.room.sparkleAt(...this.mouse) : undefined;
    this.hovered = (key && this.targets.find((t) => t.key === key)) || null;
    this.viewport.style.cursor = this.hovered ? 'pointer' : '';
  }

  private updateOverlays(): void {
    this.exitLayer.hidden = this.busy;
    // Position exit pills near their 3D doorways
    const signed = this.placeSign();
    const shown: { btn: HTMLElement; x: number; y: number; halfW: number; halfH: number; away: number }[] = [];
    for (const ex3d of this.room.allExits()) {
      const btn = this.exitButtons.get(ex3d.to);
      if (!btn) continue;
      btn.hidden = !!ex3d.labelWithin && Math.hypot(ex3d.pos[0] - this.room.pos.x, ex3d.pos[1] - this.room.pos.y) > ex3d.labelWithin;
      const [sx, sy] = this.room.projectToStage(ex3d.anchor);
      const [halfW, halfH] = [btn.offsetWidth / 2 + 8, btn.offsetHeight / 2 + 8];
      const x = Math.max(halfW - view.bleedX, Math.min(STAGE_W - halfW + view.bleedX, sx));
      const y = Math.max(88 - view.bleedY, Math.min(640 + view.bleedY, sy));
      btn.style.left = `${x}px`;
      const top = Math.max(y, this.underHud(x - halfW, x + halfW) + halfH);
      btn.style.top = `${top}px`;
      if (!btn.hidden) shown.push({ btn, x, y: top, halfW, halfH, away: Math.hypot(ex3d.pos[0] - this.room.pos.x, ex3d.pos[1] - this.room.pos.y) });
    }
    if (signed) {
      // It stands in for the label of the door it points to.
      for (const s of shown) if (s.btn.dataset.exit === this.sign?.to) s.btn.hidden = true;
      shown.push(signed);
    }
    // Where two would lie over each other, only the nearer door keeps its label.
    shown.sort((a, b) => a.away - b.away);
    shown.forEach((a, i) => {
      a.btn.hidden = shown.slice(0, i).some((b) => !b.btn.hidden && Math.abs(a.x - b.x) < a.halfW + b.halfW && Math.abs(a.y - b.y) < a.halfH + b.halfH);
    });

    // Position the floating speech-bubble prompt over the thing the mouse is on, or else the nearest target
    const n = this.hovered ?? this.near;
    const t3d = n ? this.room.getTarget(n.key) : undefined;
    if (n && t3d && !this.busy) {
      const text = n.prompt ?? `${n.verb}: ${n.label}`;
      if (this.promptEl.textContent !== text) this.promptEl.textContent = text;
      const [sx, sy] = this.room.projectToStage(t3d.anchor);
      this.promptEl.hidden = false;
      const side = this.promptEl.offsetWidth / 2 + 8; // long names stay whole at the screen's edges
      const x = Math.max(side, Math.min(view.w - side, sx + view.bleedX));
      const under = this.underHud(x - side - view.bleedX, x + side - view.bleedX) + view.bleedY + this.promptEl.offsetHeight + 8;
      this.promptEl.style.left = `${x}px`;
      this.promptEl.style.top = `${Math.max(96, under, Math.min(620 + view.bleedY * 2, sy + view.bleedY))}px`;
      if (this.promptKey !== n.key) sound.play('ui.prompt', 0.8);
      this.promptKey = n.key;
    } else {
      this.promptEl.hidden = true;
      this.promptKey = null;
    }
    this.room.drawOverLabels(this.roomLabels());
  }

  /** Puts the gold sign over the next place to go, or at the edge of the screen on the way there. Returns where it is while it shows. */
  private placeSign() {
    const btn = this.signEl;
    const open = openQuests(this.state, quests).reverse();
    const quest = open.find((q) => q.id === this.signQuest && this.findSign(q)) ?? open.find((q) => this.findSign(q));
    const sign = (quest && this.findSign(quest)) ?? null;
    if (sign?.to !== this.sign?.to || sign?.label !== this.sign?.label) {
      this.sign = sign;
      this.showSign();
      btn.replaceChildren(h('span', { class: 'arrow', 'aria-hidden': 'true' }, '↓'), h('span', {}, sign?.label ?? ''));
      delete btn.dataset.exit;
      delete btn.dataset.target;
      if (sign) btn.dataset[/^[ch]:/.test(sign.to) ? 'target' : 'exit'] = sign.to;
    }
    btn.hidden = !sign;
    if (!sign) return null;
    const door = this.room.allExits().find((e) => e.to === sign.to);
    const thing = this.room.getTarget(sign.to);
    const anchor = door?.anchor ?? thing?.anchor;
    // Once she's beside them, their own prompt takes over.
    const on = !!anchor && this.stood >= SIGN_AFTER && this.near?.key !== sign.to;
    btn.classList.toggle('faded', !on);
    btn.inert = !on;
    if (!anchor) return null;
    const [sx, sy] = this.room.projectToStage(anchor);
    const [halfW, halfH] = [btn.offsetWidth / 2 + 12, btn.offsetHeight / 2 + 12];
    const x = Math.max(halfW - view.bleedX, Math.min(STAGE_W - halfW + view.bleedX, sx));
    const low = Math.max(88 - view.bleedY, Math.min(640 + view.bleedY, sy));
    const y = Math.max(low, this.underHud(x - halfW, x + halfW) + halfH);
    btn.style.left = `${x}px`;
    btn.style.top = `${y}px`;
    // Straight down when it's over the place itself. Otherwise the way there, to the nearest eighth of a turn.
    const [dx, dy] = [sx - x, sy - y];
    const turn = Math.hypot(dx, dy) < 60 ? 0 : Math.round((Math.atan2(dy, dx) * 180) / Math.PI / 45) * 45 - 90;
    const arrow = btn.firstElementChild as HTMLElement;
    arrow.style.transform = `rotate(${turn}deg)`;
    arrow.style.order = turn && dx > 20 ? '1' : ''; // on the side it points to
    return on ? { btn, x, y, halfW, halfH, away: -1 } : null;
  }

  /** The bottom of whatever is in the screen's top corners between two x positions (all in stage px), so labels can stay below it. */
  private underHud(x0: number, x1: number): number {
    let bottom = -Infinity;
    for (const el of this.hudEl.children as HTMLCollectionOf<HTMLElement>) {
      const left = el.offsetLeft - view.bleedX;
      if (left < x1 && left + el.offsetWidth > x0) bottom = Math.max(bottom, el.offsetTop + el.offsetHeight - view.bleedY);
    }
    return bottom;
  }

  /** Where the exit pills and the prompt bubble are on the screen, with their edges and shadows, and how far back they belong. */
  private roomLabels(): RoomLabel[] {
    if (this.busy) return [];
    const edge = 18;
    const labels = [...this.exitButtons.values()]
      .filter((b) => !b.hidden)
      .map((b): RoomLabel => {
        const [x, y, w, h] = [b.offsetLeft + view.bleedX, b.offsetTop + view.bleedY, b.offsetWidth / 2 + edge, b.offsetHeight / 2 + edge];
        return { box: [x - w, y - h, x + w, y + h], depth: 0 }; // doors are behind everyone
      });
    if (this.promptKey) {
      const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = this.promptEl;
      labels.push({ box: [x - w / 2 - edge, y - h - edge, x + w / 2 + edge, y + edge], depth: this.room.depthOf(this.promptKey) });
    }
    return labels;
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
      if (down) {
        this.keys.add(dir);
        this.mouse = null; // back to labelling what she walks up to, until the mouse moves again
      } else this.keys.delete(dir);
      if (!this.busy) e.preventDefault();
      return;
    }
    if (!down || this.busy || e.repeat) return;
    if ((e.key === 'e' || e.key === 'E' || e.key === 'Enter' || e.key === ' ') && (this.hovered ?? this.near)) {
      e.preventDefault();
      this.approach((this.hovered ?? this.near)!);
    } else if (e.key === 'Escape') {
      void this.pause();
    } else if (e.key === 'n' || e.key === 'N') this.openNotebook();
    else if (e.key === 'm' || e.key === 'M') sound.setMuted(!sound.muted);
    else if ((e.key === 'b' || e.key === 'B') && sound.background) {
      sound.nextBackground();
      this.toast('Background', [sound.backgroundName]);
    }
  }

  /** Touches don't hover: a finger only ever taps. */
  private onMouseMove(e: PointerEvent): void {
    const onExit = (e.target as HTMLElement).closest('[data-exit], [data-target]');
    this.mouse = e.pointerType === 'mouse' && !onExit ? toStagePoint(this.stage, e.clientX, e.clientY) : null;
  }

  /** Clicks / taps in the 3D room: walk to floor, or walk up to a prop/character/exit and use it. */
  private onTapWorld(e: MouseEvent): void {
    if (this.busy) return;
    const exitEl = (e.target as HTMLElement).closest<HTMLElement>('[data-exit]');
    if (exitEl?.dataset.exit) {
      this.walkToExit(exitEl.dataset.exit);
      return;
    }
    const signKey = (e.target as HTMLElement).closest<HTMLElement>('[data-target]')?.dataset.target;
    if (signKey) {
      const t = this.targets.find((x) => x.key === signKey);
      if (t) this.approach(t);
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
      if (t) this.approach(t);
      return;
    }
    if (pick.floor) {
      this.walkTo(pick.floor);
    }
  }

  /** Uses a thing, walking up to it first if it's out of reach. */
  private approach(t: Target): void {
    const t3d = this.room.getTarget(t.key);
    if (!t3d) return;
    const dist = Math.hypot(t3d.stand[0] - this.room.pos.x, t3d.stand[1] - this.room.pos.y);
    if (dist < REACH_UV) void this.interact(t);
    else this.walkTo(t3d.stand, () => this.interact(t));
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
    const step = Math.min(dist, walkStep(gx, gz, dt));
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

  /** The exit a doorway leads through right now. */
  private exitAt(door: string): Exit | undefined {
    return this.scene.exits.find((e) => (e.door ?? e.to) === door && check(this.state, e.when));
  }

  private walkToExit(exitTo: string): void {
    const exit = this.exitAt(exitTo);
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

    sound.play('ui.use');
    this.lookingAt = t.verb === 'Look' ? t.key : null;
    if (t.verb === 'Talk') {
      this.busy = false;
      await t.use();
    } else {
      await t.use();
      this.busy = false;
    }
    this.lookingAt = null;
    this.render();
    await this.settle();
  }

  /** Why she can't go this way yet, if she can't. */
  private refusal(exit: Exit): (Pick<NonNullable<Exit['locked']>, 'say' | 'then'> & { page?: Deduction }) | null {
    const page = exit.sentence && deductions.find((d) => d.id === exit.sentence!.id);
    if (page && !this.state.solved.includes(page.id) && hasWordsFor(this.state, page)) return { say: exit.sentence!.ready, page };
    if (exit.shut) return { say: exit.shut };
    return exit.locked && !check(this.state, exit.locked.when) ? exit.locked : null;
  }

  private async useExit(exit: Exit): Promise<void> {
    if (this.exiting || this.busy) return;
    this.exiting = true;
    this.goal = null;
    this.keys.clear();
    const locked = this.refusal(exit);
    this.refusedAt = locked ? (exit.door ?? exit.to) : null;
    if (locked) {
      this.busy = true;
      await this.say(locked.say);
      if (locked.then) await this.run(locked.then);
      this.busy = false;
    } else {
      this.busy = true;
      if (exit.then) await this.run(exit.then);
      else await this.goto(exit.to);
      this.busy = false;
    }
    this.exiting = false;
    if (locked?.page) {
      this.openNotebook(locked.page); // the story carries on when it's closed
      return;
    }
    await this.settle();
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

  /** The name of the place on a plain screen, which then clears to show the room. A tap hurries it along. */
  private async placeName(name: string, sub?: string, look: 'black' | 'paper' = 'black'): Promise<void> {
    const el = h('div', { class: `place-name ${look}` },
      h('div', { class: 'place-cover' }),
      h('div', { class: 'place-words' }, sub ? h('span', {}, sub) : '', h('b', {}, name)));
    this.overlayEl.append(el);
    // It takes over from a fade to black, so the room is first seen as the title clears.
    this.fadeEl?.remove();
    this.fadeEl = null;
    const tap = nextTap(this.stage);
    await Promise.race([wait(2200), tap]);
    el.classList.add('lift');
    // On black the words stay a moment over the room. On paper they leave with it.
    await Promise.race([wait(reducedMotion() ? 0 : look === 'black' ? 1500 : 1200), tap]);
    el.classList.add('out');
    setTimeout(() => el.remove(), 600);
  }

  /** Tabby photographs a clue: the flash, the print developing, and into her collection. */
  private async document(id: string, line?: Line): Promise<void> {
    const photo = photoById.get(id);
    if (!photo) throw new Error(`No photo "${id}"`);
    if (this.state.photos.includes(id)) return;
    if (line) await this.say([line]);
    await this.pressCamera();
    takePhoto(this.state, id);
    this.persist();
    const motion = !reducedMotion();
    const print = photoPrint(photo, this.state);
    if (motion) print.classList.add('developing');
    const layer = h('div', { class: 'photo-layer' }, print, h('div', { class: 'tap-hint' }, 'tap to continue'));
    sound.play('camera.shutter');
    // Under the flash, so the print is there as it fades.
    this.overlayEl.append(layer);
    await this.effect('flash');
    if (motion) await wait(700);
    await nextTap(this.stage);
    const btn = this.hudEl.querySelector('.notebook-btn');
    if (btn && motion) {
      const b = btn.getBoundingClientRect();
      const [x, y] = toStagePoint(this.stage, b.left + b.width / 2, b.top + b.height / 2);
      print.style.transform = `translate(${x - STAGE_W / 2}px, ${y - STAGE_H / 2}px) rotate(14deg) scale(.08)`;
      layer.classList.add('stow');
      await wait(550);
    }
    layer.remove();
    sound.play('word.place');
    this.toast('Added to my photos. What is it about?', []);
    this.notebook.openAt('photos');
    this.notebookUnseen = true;
    this.renderHud();
  }

  /** The camera button: the player takes the photo. */
  private pressCamera(): Promise<void> {
    // Moves in on the thing itself, unless it's already up close or something she's been handed.
    const spot = this.lookingAt && !this.overlayEl.querySelector('.close-up:not(.out)') ? this.room.tapPoint(this.lookingAt) : undefined;
    if (spot) this.room.lookAt(spot, CAMERA_ZOOM);
    return new Promise((resolve) => {
      const btn = h('button', { class: 'camera-btn', 'aria-label': 'Take a photo' }, cameraIcon(), h('span', {}, 'Take a photo'));
      const layer = h('div', { class: `camera-layer${spot ? ' on-spot' : ''}` }, h('div', { class: 'viewfinder', 'aria-hidden': 'true' }), btn);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        layer.remove();
        if (spot) this.room.lookAt(null);
        resolve();
      });
      this.overlayEl.append(layer);
    });
  }

  private pulseNotebook(): void {
    this.notebook.openAt('cases');
    this.notebookUnseen = true;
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
    const { el, wind } = await paintedClock();
    const card = h('div', { class: 'clock-card' }, el);
    this.overlayEl.append(card);
    const turning = wind(start, end, reducedMotion() ? 300 : 5200);
    // One tick for every few minutes the hands pass, so the sound speeds up and slows down with them.
    let ticks = 0;
    const listen = () => {
      const passed = Math.floor(((turning.effect?.getComputedTiming().progress ?? 0) * (end - start)) / 7.5);
      if (passed > ticks) sound.play('clock.tick', 0.9);
      ticks = passed;
      if (turning.playState !== 'finished') requestAnimationFrame(listen);
    };
    listen();
    await turning.finished;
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
    // Explaining photos is optional, so nobody is told they did none of it.
    const explained = photos.filter((p) => this.state.solved.includes(photoSentenceId(p.id))).length;
    const end = h(
      'div',
      { class: 'end-screen' },
      h('div', { class: 'title-big neon-text' }, 'THE END'),
      h('p', {}, 'Thanks for playing.'),
      h('p', { class: 'muted' }, `Words found: ${this.state.words.length}.${explained ? ` Photos explained: ${explained} of ${photos.length}.` : ''}`),
      h('div', { class: 'end-actions' },
        h('button', { class: 'big-btn', onclick: () => { clearSave(); location.reload(); } }, 'Play again'),
        h('button', { class: 'big-btn secondary', onclick: () => showChapters() }, 'Chapters'),
      ),
    );
    // The story is over, so there's no game left to warn about losing.
    const showChapters = () => {
      const list = h('div', { class: 'chapter-list' },
        h('h2', { class: 'chapter-head' }, 'Chapters'),
        chapterColumns(
          (c) => { location.href = `${location.pathname}?chapter=${c.id}`; },
          (r) => { location.href = `${location.pathname}?scene=${r.scene}`; },
        ),
        h('button', { class: 'big-btn secondary', onclick: () => list.remove() }, 'Back'),
      );
      end.append(list);
    };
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
  svgIcon('<path d="M4 8h4l1.5-2.5h5L16 8h4v11H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/>');
const pauseIcon = () => svgIcon('<path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>');
const notebookIcon = () =>
  svgIcon('<path d="M6 3h12v18H6z M9 3v18 M11 8h5 M11 12h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>');
