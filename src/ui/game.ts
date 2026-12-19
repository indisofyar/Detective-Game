import { artUrl } from '../content/art';
import { characters } from '../content/characters';
import { deductions } from '../content/deductions';
import { cliffhanger, coldOpen, scenes } from '../content/scenes';
import { wordById } from '../content/words';
import { check, clearSave, giveWords, save, setFlag, type GameState } from '../engine/state';
import type { Action, Line, PhotoShot, Scene } from '../engine/types';
import { h, nextTap, reducedMotion, wait } from './dom';
import { Notebook } from './notebook';
import { Talk } from './talk';

export class Game {
  readonly stage: HTMLElement;
  private sceneEl = h('div', { class: 'scene' });
  private hudEl = h('div', { class: 'hud' });
  private sayEl = h('div', { class: 'say', hidden: true });
  private toastEl = h('div', { class: 'toasts', 'aria-live': 'polite' });
  readonly overlayEl = h('div', { class: 'overlays' });
  private fxEl = h('div', { class: 'fx' }, h('div', { class: 'grain' }));

  busy = false;
  cameraMode = false;
  notebookUnseen = false;
  /** Called for each line as it is shown (the talk view uses it to change moods). */
  onLine: ((line: Line) => void) | null = null;

  readonly notebook: Notebook;
  readonly talk: Talk;
  private seenCases = new Set<string>();

  constructor(stage: HTMLElement, public state: GameState, readonly debug: boolean) {
    this.stage = stage;
    stage.append(this.sceneEl, this.hudEl, this.overlayEl, this.sayEl, this.toastEl, this.fxEl);
    if (debug) stage.classList.add('debug');
    this.notebook = new Notebook(this);
    this.talk = new Talk(this);
    for (const d of deductions) if (check(state, d.when)) this.seenCases.add(d.id);
  }

  get scene(): Scene {
    return scenes[this.state.scene];
  }

  async start(isNewGame: boolean): Promise<void> {
    this.render();
    if (isNewGame) {
      this.busy = true;
      this.sceneEl.classList.add('hidden-scene');
      await this.run(coldOpen);
      this.sceneEl.classList.remove('hidden-scene');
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
      else if ('talk' in a) await this.talk.open(a.talk);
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
    save(this.state);
    this.renderHud();
  }

  // ------------------------------------------------------------------ talking

  /** Shows lines one at a time in the caption box; resolves when the player has tapped through them. */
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
      this.sayEl.classList.toggle('has-portrait', line.who === 'tabby');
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

  async goto(sceneId: string): Promise<void> {
    if (!scenes[sceneId]) throw new Error(`No scene "${sceneId}"`);
    this.cameraMode = false;
    this.sceneEl.classList.add('fade');
    await wait(reducedMotion() ? 0 : 250);
    this.state.scene = sceneId;
    this.persist();
    this.render();
    this.sceneEl.classList.remove('fade');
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
    this.renderScene();
    this.renderHud();
  }

  renderScene(): void {
    const s = this.scene;
    const bgKey = s.backgroundWhen?.find((b) => check(this.state, b.when))?.art ?? s.background;
    const pct = (r: number[]) => `left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%`;
    this.sceneEl.replaceChildren(
      h('img', { class: 'bg', src: artUrl(bgKey), alt: '', 'data-art': bgKey }),
      ...s.hotspots
        .filter((hs) => check(this.state, hs.when))
        .map((hs) =>
          h('button', {
            class: `hotspot${hs.photo && this.state.photos.includes(hs.photo.id) ? ' shot' : ''}`,
            style: pct(hs.rect),
            'aria-label': hs.label,
            onclick: () => this.onHotspot(hs.look, hs.photo),
          }, h('span', { class: 'label' }, hs.label)),
        ),
      ...s.characters
        .filter((c) => check(this.state, c.when))
        .map((c) => {
          const ch = characters[c.character];
          return h('button', {
            class: 'actor',
            style: pct(c.rect),
            'aria-label': this.cameraMode ? `Photograph ${ch.name}` : `Talk to ${ch.name}`,
            onclick: () => this.onActor(c.conversation, c.photo),
          }, h('img', { src: artUrl(ch.sprite), alt: '', 'data-art': ch.sprite }), h('span', { class: 'label' }, ch.name));
        }),
      ...s.exits
        .filter((e) => check(this.state, e.when))
        .map((e) =>
          h('button', {
            class: `exit${e.locked && !check(this.state, e.locked.when) ? ' locked' : ''}${e.at[0] < 50 ? ' left' : ''}`,
            style: `left:${e.at[0]}%;top:${e.at[1]}%`,
            onclick: () => this.onExit(e.to, e.locked),
          }, h('span', { class: 'arrow', 'aria-hidden': 'true' }, e.at[0] < 50 ? '←' : '→'), h('span', {}, e.label)),
        ),
      h('div', { class: 'vignette' }),
    );
    this.sceneEl.classList.toggle('camera', this.cameraMode);
  }

  renderHud(): void {
    const camLabel = this.cameraMode ? 'Put camera away' : 'Camera';
    this.hudEl.replaceChildren(
      h('div', { class: 'place' }, this.scene.name),
      h('div', { class: 'hud-buttons' },
        h('button', {
          class: `hud-btn camera-btn${this.cameraMode ? ' on' : ''}`,
          'aria-pressed': String(this.cameraMode),
          onclick: () => this.toggleCamera(),
        }, cameraIcon(), h('span', {}, camLabel), h('span', { class: 'film' }, `${this.state.film}`)),
        h('button', {
          class: `hud-btn notebook-btn${this.notebookUnseen ? ' unseen' : ''}`,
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
    this.render();
    void this.notebook.open();
  }

  private async onHotspot(look: Action[], photo?: PhotoShot): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    if (this.cameraMode) {
      if (photo) await this.shoot(photo);
      else await this.say([{ who: 'tabby', text: 'Not worth the film.' }]);
    } else {
      await this.run(look);
    }
    this.busy = false;
    this.render();
  }

  private async onActor(conversation: string, photo?: PhotoShot): Promise<void> {
    if (this.busy) return;
    if (this.cameraMode) return this.onHotspot([], photo);
    await this.talkTo(conversation);
  }

  async talkTo(conversation: string): Promise<void> {
    this.busy = true;
    await this.talk.open(conversation);
    this.busy = false;
    if (this.state.flags.includes('cliffhanger') && !this.state.flags.includes('lights-out')) {
      this.busy = true;
      await this.run(cliffhanger);
    }
    this.render();
  }

  private async onExit(to: string, locked?: { when: Parameters<typeof check>[1]; say: Line[] }): Promise<void> {
    if (this.busy) return;
    if (locked && !check(this.state, locked.when)) {
      this.busy = true;
      await this.say(locked.say);
      this.busy = false;
      return;
    }
    this.busy = true;
    await this.goto(to);
    this.busy = false;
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

  /** The instant photo, developing from a pale blur. Resolves on tap. */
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
    const found = this.state.words.length;
    const shots = this.state.photos.length;
    const end = h('div', { class: 'end-screen' },
      h('div', { class: 'title-big neon-text' }, 'To be continued…'),
      h('p', {}, 'End of the first playable slice.'),
      h('p', { class: 'muted' }, `Words found: ${found}. Photos taken: ${shots}. Film left: ${this.state.film}.`),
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
