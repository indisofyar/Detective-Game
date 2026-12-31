import { artUrl } from '../content/art';
import { deductions } from '../content/deductions';
import { photoById } from '../content/photos';
import { wordById } from '../content/words';
import { quests } from '../content/quests';
import { check, photoSentence, photoSentenceId, questDone, type GameState } from '../engine/state';
import type { Deduction, Photo, WordKind } from '../engine/types';
import { h, reducedMotion, wait } from './dom';
import type { Game } from './game';
import { sentenceBuilder, type Filled } from './sentence';
import { sound } from './sound';

const KIND_LABEL: Record<WordKind, string> = {
  person: 'People',
  place: 'Places',
  thing: 'Things',
  idea: 'What happened',
  time: 'Times',
};

type Tab = 'quests' | 'cases' | 'photos' | 'words';
const TAB_LABEL: Record<Tab, string> = { quests: 'Quests', cases: 'Cases', photos: 'Photos', words: 'Words' };

/** Tabby's notebook: case pages to fill in, her photo collection, and word chips. */
export class Notebook {
  /** Chips placed in blanks, kept while the game is open. */
  private filled: Record<string, Filled> = {};
  private tab: Tab = 'quests';
  /** A case page has just been solved and is about to close the notebook. */
  private solving = false;

  constructor(private game: Game) {}

  /** Which tab shows the next time it's opened. */
  openAt(tab: Tab): void {
    this.tab = tab;
  }

  /** `at`: opens straight on this case page, ready to fill in. */
  open(at?: Deduction): Promise<void> {
    return new Promise((resolve) => {
      this.game.busy = true;
      const body = h('div', { class: 'nb-body' });
      const tabs = h('div', { class: 'nb-tabs', role: 'tablist' });
      let closed = false;
      const close = async (after?: () => Promise<void>) => {
        // A solved page closes itself in a moment, and carries on with the story.
        if (closed || (this.solving && !after)) return;
        closed = true;
        this.solving = false;
        window.removeEventListener('keydown', onEscape);
        sound.play('notebook.close');
        view.remove();
        if (after) await after();
        this.game.busy = false;
        this.game.render();
        resolve();
        void this.game.settle();
      };
      const onEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && !e.repeat) void close();
      };
      window.addEventListener('keydown', onEscape);
      // Says so when the page goes on below the edge.
      const more = h('button', { class: 'nb-more', hidden: true, onclick: () => body.scrollBy({ top: body.clientHeight * 0.7, behavior: reducedMotion() ? 'auto' : 'smooth' }) }, 'More ↓');
      const checkMore = () => (more.hidden = body.scrollTop + body.clientHeight > body.scrollHeight - 40);
      body.addEventListener('scroll', checkMore);
      new MutationObserver(checkMore).observe(body, { childList: true, subtree: true });
      const view = h('div', { class: 'notebook' },
        h('div', { class: 'nb-paper' },
          h('div', { class: 'nb-head' }, h('div', { class: 'nb-title' }, "Tabby's notebook"), tabs, h('button', { class: 'nb-close', onclick: () => close() }, 'Close')),
          body,
          more,
        ),
      );
      const show = (tab: Tab) => {
        this.tab = tab;
        tabs.replaceChildren(
          ...(Object.keys(TAB_LABEL) as Tab[]).map((t) =>
            h('button', { role: 'tab', class: 'nb-tab', 'aria-selected': String(t === tab), onclick: () => show(t) }, TAB_LABEL[t]),
          ),
        );
        body.replaceChildren(
          tab === 'quests' ? this.quests() : tab === 'cases' ? this.cases((d) => this.page(body, d, close)) : tab === 'photos' ? this.photos((p) => this.photo(body, p)) : this.words(),
        );
      };
      show(at ? 'cases' : this.tab);
      if (at) this.page(body, at, close);
      this.game.overlayEl.append(view);
      checkMore();
    });
  }

  /** The quests under way first, then the ones that are done, latest first. */
  private quests(): HTMLElement {
    const state = this.game.state;
    const started = quests.filter((q) => check(state, q.start)).reverse();
    if (!started.length) return h('p', { class: 'muted' }, 'Nothing to do yet.');
    const [open, done] = [started.filter((q) => !questDone(state, q)), started.filter((q) => questDone(state, q))];
    return h('div', { class: 'nb-quests' },
      ...open.map((q) =>
        h('section', { class: 'quest' },
          h('h3', {}, q.title),
          h('ul', {}, ...(q.steps ?? [])
            .map((step) => ({ step, ok: check(state, step.done) }))
            .filter(({ step, ok }) => !(step.nudge && ok))
            .map(({ step, ok }) => h('li', { class: ok ? 'done' : '' }, `${ok ? '✓' : '○'} ${step.label}`))),
        ),
      ),
      ...done.map((q) => h('section', { class: 'quest done' }, h('h3', {}, `✓ ${q.title}`))),
    );
  }

  private words(): HTMLElement {
    const found = this.game.state.words.map((id) => wordById.get(id)).filter((w) => !!w);
    if (!found.length) return h('p', { class: 'muted' }, 'Nothing yet. Look around and ask questions.');
    const groups = (Object.keys(KIND_LABEL) as WordKind[])
      .map((k) => [k, found.filter((w) => w.kind === k)] as const)
      .filter(([, ws]) => ws.length);
    return h('div', { class: 'nb-words' },
      ...groups.map(([k, ws]) => h('section', {}, h('h3', {}, KIND_LABEL[k]), h('div', { class: 'chips' }, ...ws.map((w) => h('span', { class: `chip kind-${w.kind}` }, w.text))))),
    );
  }

  private cases(openPage: (d: Deduction) => void): HTMLElement {
    const state = this.game.state;
    const open = deductions.filter((d) => check(state, d.when));
    if (!open.length) return h('p', { class: 'muted' }, 'No case pages yet. Find out what happened first.');
    return h('div', { class: 'nb-cases' },
      ...open.map((d) => {
        const solved = state.solved.includes(d.id);
        return h('button', { class: `case-link${solved ? ' solved' : ''}`, onclick: () => openPage(d) },
          h('span', {}, d.title), h('span', { class: 'case-status' }, solved ? 'Solved' : 'Open'));
      }),
    );
  }

  private page(body: HTMLElement, d: Deduction, close: (after?: () => Promise<void>) => Promise<void>): void {
    const solved = this.game.state.solved.includes(d.id);
    const page = h('div', { class: 'case-page' },
      h('button', { class: 'nb-back', onclick: () => body.replaceChildren(this.cases((dd) => this.page(body, dd, close))) }, '← All cases'),
      d.case ? h('div', { class: 'case-spine' }, h('span', {}, 'Nancy Mew'), h('b', {}, d.case)) : '',
      h('h2', {}, d.title),
      sentenceBuilder(this.game, d, (this.filled[d.id] ??= {}), async () => {
        this.solving = true;
        sound.play('case.solved');
        this.page(body, d, close);
        body.querySelector('.stamp')?.classList.add('fresh');
        await wait(reducedMotion() ? 200 : 1300);
        await close(() => this.game.run(d.onSolve));
      }),
      solved ? h('div', { class: 'stamp' }, 'Solved') : '',
    );
    body.replaceChildren(page);
  }

  private photos(openPhoto: (p: Photo) => void): HTMLElement {
    const state = this.game.state;
    const taken = state.photos.map((id) => photoById.get(id)).filter((p) => !!p);
    if (!taken.length) return h('p', { class: 'muted' }, 'No photos yet. When something looks important, I’ll take one.');
    return h('div', { class: 'nb-photos' },
      ...taken.map((p) => {
        const solved = state.solved.includes(photoSentenceId(p.id));
        return h('button', { class: 'photo-link', 'data-photo': p.id, 'aria-label': `${p.alt}. ${solved ? plainSentence(p) : 'Explain this photo'}`, onclick: () => openPhoto(p) }, photoPrint(p, state));
      }),
    );
  }

  /** One photo, large, with its sentence to build beside it. */
  private photo(body: HTMLElement, p: Photo): void {
    const state = this.game.state;
    const s = photoSentence(p);
    const solved = state.solved.includes(s.id);
    const print = photoPrint(p, state);
    body.replaceChildren(
      h('div', { class: 'case-page photo-page' },
        h('button', { class: 'nb-back', onclick: () => body.replaceChildren(this.photos((pp) => this.photo(body, pp))) }, '← All photos'),
        h('div', { class: 'photo-cols' },
          print,
          h('div', { class: 'photo-about' },
            h('h2', {}, 'What is this photo about?'),
            sentenceBuilder(this.game, s, (this.filled[s.id] ??= {}), () => {
              sound.play('case.solved');
              this.photo(body, p);
              body.querySelector('.polaroid')?.classList.add('fresh');
            }),
            solved ? h('p', { class: 'photo-thought' }, p.solvedSay) : '',
          ),
        ),
      ),
    );
  }
}

/** A photo's finished sentence as plain text. */
function plainSentence(p: Photo): string {
  return p.parts.map((x) => (typeof x === 'string' ? x : wordById.get(x.answer)?.text ?? '')).join('');
}

/** An instant print. Once its sentence is right, it's written along the bottom in Tabby's handwriting. */
export function photoPrint(p: Photo, state: GameState): HTMLElement {
  const solved = state.solved.includes(photoSentenceId(p.id));
  return h('figure', { class: `polaroid print${solved ? ' explained' : ''}` },
    h('div', { class: 'polaroid-img' }, h('img', { src: artUrl(p.art), alt: p.alt, 'data-art': p.art })),
    h('figcaption', {}, solved ? plainSentence(p) : '?'),
  );
}
