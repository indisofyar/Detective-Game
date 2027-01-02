import { artUrl } from '../content/art';
import { boardItems, boardPlaces, pairs } from '../content/board';
import { photoById } from '../content/photos';
import { isProof, wordById } from '../content/words';
import { evidence, pairId, presentsRight } from '../engine/state';
import type { Action } from '../engine/types';
import { h, reducedMotion } from './dom';
import type { Game } from './game';
import { sound } from './sound';

// The two puzzles made of evidence: joining photos in pairs on the table at JUCE,
// and showing the right clue at the right moment.

/** A piece of evidence as a small print, or a slip of paper for something that's only a note. */
function card(id: string): HTMLElement {
  const photo = photoById.get(id.replace('photo:', ''));
  if (id.startsWith('photo:') && photo) {
    return h('button', { class: 'ev-card ev-photo', 'data-evidence': id, 'aria-label': photo.alt },
      h('img', { src: artUrl(photo.art), alt: '', draggable: 'false' }));
  }
  const word = wordById.get(id);
  return h('button', { class: `ev-card ev-note kind-${word?.kind}`, 'data-evidence': id }, word?.text ?? id);
}

const WRONG = ['Those two have nothing to say to each other.', 'No. Not those two.', 'Hmm. I can’t make that fit.'];

/** Scene 14: every photo on the table. Drag one onto another, or tap one and then the other. */
export class Board {
  private picked: string | null = null;
  private wrong = 0;
  private cards = new Map<string, HTMLElement>();
  private lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private note = h('p', { class: 'ev-line', 'aria-live': 'polite' });
  private count = h('span', { class: 'board-count' });
  /** The cards in the order they lie on the table, five to a row. */
  private order: string[] = [];
  private places: string[] = [];
  private table = h('div', { class: 'board-table' });
  private closer = h('button', { class: 'big-btn board-closer', hidden: true, onclick: () => this.lookCloser() }, 'Look closer');
  private about = h('div', { class: 'board-about' }, this.note, this.closer);
  private joining = false;

  constructor(private game: Game) {}

  private found(id: string): boolean {
    return this.game.state.solved.includes(pairId(id));
  }

  open(): Promise<void> {
    return new Promise((resolve) => {
      const have = new Set(evidence(this.game.state));
      this.order = boardItems.filter((id) => have.has(id));
      this.places = boardPlaces.filter((id) => have.has(id));
      this.order.forEach((id, i) => {
        const el = card(id);
        el.style.setProperty('--tilt', `${((i * 37) % 9) - 4}deg`);
        this.cards.set(id, el);
        this.drag(el, id, () => finish());
      });
      for (const p of pairs) if (this.found(p.id)) this.putTogether(p.items);
      this.lines.setAttribute('class', 'board-lines');
      const layer = h('div', { class: 'board' },
        h('div', { class: 'board-head' }, h('b', {}, 'What goes with what?'), this.count, h('button', { class: 'nb-close', onclick: () => leave() }, 'Get up')),
        h('div', { class: 'board-area' }, this.lines, this.table),
      );
      const leave = () => {
        window.removeEventListener('keydown', onEscape);
        layer.remove();
        resolve();
      };
      // One step back: out of a photo, then up from the table.
      const onEscape = (e: KeyboardEvent) => {
        if (e.key !== 'Escape' || e.repeat || this.joining) return;
        const close = layer.querySelector<HTMLElement>('.board-closeup');
        if (close) close.click();
        else leave();
      };
      const finish = () => {
        if (pairs.every((p) => this.found(p.id))) leave();
      };
      window.addEventListener('keydown', onEscape);
      this.game.overlayEl.append(layer);
      this.note.textContent = 'Drag two together to connect them, or tap one and then the other.';
      this.draw();
    });
  }

  /** Moves a pair to where they lie side by side. Whatever was there swaps with them. */
  private putTogether(items: string[]): void {
    for (const id of items) {
      const [from, to] = [this.order.indexOf(id), this.places.indexOf(id)];
      if (from < 0 || to < 0) continue;
      this.order[from] = this.order[to];
      this.order[to] = id;
    }
  }

  /** The photo that's picked, big enough to read. */
  private lookCloser(): void {
    const photo = photoById.get(this.picked?.replace('photo:', '') ?? '');
    if (!photo) return;
    sound.play('ui.use');
    const layer = h('button', { class: 'board-closeup', 'aria-label': `${photo.alt}. Close` },
      h('span', { class: 'cu-picture' }, h('img', { src: artUrl(photo.art), alt: '', draggable: 'false' })),
      h('span', { class: 'board-caption' }, photo.alt),
    );
    layer.addEventListener('click', (e) => {
      e.stopPropagation();
      layer.remove();
    });
    this.table.closest('.board')!.append(layer);
    layer.focus();
  }

  /** The cards in their places, the string between each pair that's been found, and which cards have something left to give. */
  private draw(): void {
    const before = new Map([...this.cards].map(([id, el]) => [id, el.isConnected ? [el.offsetLeft, el.offsetTop] : null]));
    const want = this.order.map((id) => this.cards.get(id)!);
    if (want.some((el, i) => this.table.children[i] !== el)) this.table.replaceChildren(...want, this.about);
    this.closer.hidden = !this.picked?.startsWith('photo:');
    for (const [id, el] of this.cards) {
      const was = before.get(id);
      if (!was || reducedMotion()) continue;
      const [dx, dy] = [was[0] - el.offsetLeft, was[1] - el.offsetTop];
      if (dx || dy) el.animate([{ translate: `${dx}px ${dy}px`, zIndex: 3 }, { translate: '0 0', zIndex: 3 }], { duration: 420, easing: 'ease-in-out' });
    }
    const area = this.lines.parentElement!;
    this.lines.replaceChildren(
      ...pairs.filter((p) => this.found(p.id)).map((p) => {
        // From just inside one card's edge to just inside the other's.
        const [l, r] = p.items.map((id) => this.cards.get(id)!).sort((a, b) => a.offsetLeft - b.offsetLeft);
        const [a, b] = [middle(l, area), middle(r, area)];
        const [x0, x1] = [a[0] + l.offsetWidth / 2 - 22, b[0] - r.offsetWidth / 2 + 22];
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M${x0} ${a[1]} Q${(x0 + x1) / 2} ${Math.max(a[1], b[1]) + 16} ${x1} ${b[1]}`);
        return path;
      }),
    );
    for (const [id, el] of this.cards) {
      const mine = pairs.filter((p) => p.items.includes(id));
      el.classList.toggle('picked', id === this.picked);
      el.classList.toggle('used', mine.length > 0 && mine.every((p) => this.found(p.id)));
    }
    this.count.textContent = `${pairs.filter((p) => this.found(p.id)).length} of ${pairs.length}`;
  }

  private drag(el: HTMLElement, id: string, done: () => void): void {
    let from: [number, number] | null = null;
    let moved = false;
    const at = (e: PointerEvent): [number, number] => {
      // The stage is scaled, and turned sideways on a phone held upright, so measure in its own px.
      const { scale, turned } = this.game.stage.dataset;
      const [x, y] = [e.clientX / Number(scale ?? 1), e.clientY / Number(scale ?? 1)];
      return turned === 'true' ? [y, -x] : [x, y];
    };
    el.addEventListener('pointerdown', (e) => {
      from = at(e);
      moved = false;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!from) return;
      const [x, y] = at(e);
      const [dx, dy] = [x - from[0], y - from[1]];
      if (!moved && Math.hypot(dx, dy) < 8) return;
      moved = true;
      el.classList.add('dragging');
      el.style.translate = `${dx}px ${dy}px`;
    });
    const drop = (e: PointerEvent) => {
      if (!from) return;
      from = null;
      if (!moved) return;
      el.style.visibility = 'hidden'; // so that what's under it is found
      const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-evidence]');
      el.style.visibility = '';
      el.style.translate = '';
      el.classList.remove('dragging');
      const other = under?.dataset.evidence;
      if (other && other !== id && this.cards.has(other)) void this.join(id, other).then(done);
    };
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (moved) {
        moved = false;
        return;
      }
      if (!this.picked) {
        sound.play('word.pickup', 0.8);
        this.picked = id;
        this.note.textContent = `${photoById.get(id.replace('photo:', ''))?.alt ?? 'Only a note'}. What does it go with?`;
        this.draw();
      } else if (this.picked === id) {
        this.picked = null;
        this.note.textContent = '';
        this.draw();
      } else void this.join(this.picked, id).then(done);
    });
  }

  /** About a pair that's still missing: one with a card that was just tried, if there is one. */
  private hint(a: string, b: string): string {
    const missing = pairs.filter((p) => !this.found(p.id));
    return (missing.find((p) => p.items.includes(a) || p.items.includes(b)) ?? missing[0]).hint;
  }

  private async join(a: string, b: string): Promise<void> {
    this.picked = null;
    const pair = pairs.find((p) => p.items.includes(a) && p.items.includes(b));
    if (pair && this.found(pair.id)) {
      this.note.textContent = 'I’ve already joined those two.';
      this.draw();
    } else if (!pair) {
      sound.play('case.wrong');
      this.wrong++;
      this.note.textContent = this.wrong % 3 === 0 ? `Hint: ${this.hint(a, b)}` : WRONG[this.wrong % WRONG.length];
      for (const id of [a, b]) {
        const el = this.cards.get(id)!;
        el.classList.remove('nope');
        void el.offsetWidth;
        el.classList.add('nope');
      }
      this.draw();
    } else {
      sound.play('case.partial');
      this.note.textContent = '';
      this.game.state.solved.push(pairId(pair.id));
      this.putTogether(pair.items);
      this.draw();
      this.joining = true;
      await this.game.run(pair.then);
      this.joining = false;
    }
  }
}

function middle(el: HTMLElement, within: HTMLElement): [number, number] {
  let [x, y] = [el.offsetWidth / 2, el.offsetHeight / 2];
  for (let e: HTMLElement | null = el; e && e !== within; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  return [x, y];
}

type Ask = Extract<Action, { present: unknown }>['present'];

/** The photos, and the notes about the theft, to pick the piece that proves the point. It asks until it's right. */
export function present(game: Game, ask: Ask): Promise<void> {
  return new Promise((resolve) => {
    const need = ask.answer.length;
    const picked: string[] = [];
    let wrong = 0;
    const note = h('p', { class: 'ev-line', 'aria-live': 'polite' });
    const show = h('button', { class: 'big-btn' }, need === 1 ? 'Show it' : 'Show them') as HTMLButtonElement;
    const cards = new Map(evidence(game.state).filter(isProof).map((id) => [id, card(id)]));
    const draw = () => {
      for (const [id, el] of cards) {
        el.classList.toggle('picked', picked.includes(id));
        el.setAttribute('aria-pressed', String(picked.includes(id)));
      }
      show.disabled = picked.length !== need;
    };
    for (const [id, el] of cards) {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        sound.play('word.pickup', 0.8);
        if (picked.includes(id)) picked.splice(picked.indexOf(id), 1);
        else {
          if (picked.length === need) picked.shift();
          picked.push(id);
        }
        note.textContent = '';
        draw();
      });
    }
    const list = [...cards.entries()];
    const scroll = h('div', { class: 'present-scroll' },
      h('div', { class: 'present-photos' }, ...list.filter(([id]) => id.startsWith('photo:')).map(([, el]) => el)),
      h('div', { class: 'present-notes' }, ...list.filter(([id]) => !id.startsWith('photo:')).map(([, el]) => el)),
    );
    // Only if they don't all fit: says there's more below, and goes there.
    const more = h('button', { class: 'nb-more', onclick: () => scroll.scrollBy({ top: scroll.clientHeight * 0.7, behavior: reducedMotion() ? 'auto' : 'smooth' }) }, 'More ↓');
    const checkMore = () => (more.hidden = scroll.scrollTop + scroll.clientHeight > scroll.scrollHeight - 30);
    scroll.addEventListener('scroll', checkMore);
    const layer = h('div', { class: 'present' },
      h('div', { class: 'present-box' },
        h('h2', {}, ask.prompt),
        h('div', { class: 'present-list' }, scroll, more),
        h('div', { class: 'case-actions' }, show, h('span', { class: 'muted' }, need === 1 ? 'Pick one' : `Pick ${need}`), note),
      ),
    );
    show.addEventListener('click', (e) => {
      e.stopPropagation();
      if (presentsRight(picked, ask.answer)) {
        sound.play('clue.react');
        layer.remove();
        resolve();
        return;
      }
      sound.play('case.wrong');
      wrong++;
      note.textContent = wrong > 1 ? `Hint: ${ask.hint}` : 'That doesn’t prove it.';
      picked.length = 0;
      draw();
    });
    game.overlayEl.append(layer);
    draw();
    checkMore();
  });
}
