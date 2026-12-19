import { artUrl } from '../content/art';
import { deductions } from '../content/deductions';
import { scenes } from '../content/scenes';
import { wordById } from '../content/words';
import { blanksOf, check, submitDeduction } from '../engine/state';
import type { Deduction, PhotoShot, WordKind } from '../engine/types';
import { h, reducedMotion, wait } from './dom';
import type { Game } from './game';
import { sound } from './sound';

const KIND_LABEL: Record<WordKind, string> = {
  person: 'People',
  place: 'Places',
  thing: 'Things',
  idea: 'What happened',
  time: 'Times',
};

type Tab = 'cases' | 'words' | 'photos';

/** Tabby's notebook: word chips, the photo roll, and case pages to fill in. */
export class Notebook {
  /** Chips placed in blanks, kept while the game is open. */
  private filled: Record<string, Record<string, string | undefined>> = {};
  private tab: Tab = 'cases';

  constructor(private game: Game) {}

  open(): Promise<void> {
    return new Promise((resolve) => {
      this.game.busy = true;
      const body = h('div', { class: 'nb-body' });
      const tabs = h('div', { class: 'nb-tabs', role: 'tablist' });
      const close = async (after?: () => Promise<void>) => {
        sound.play('notebook.close');
        view.remove();
        if (after) await after();
        this.game.busy = false;
        this.game.render();
        resolve();
      };
      const view = h('div', { class: 'notebook' },
        h('div', { class: 'nb-paper' },
          h('div', { class: 'nb-head' }, h('div', { class: 'nb-title' }, "Tabby's notebook"), tabs, h('button', { class: 'nb-close', onclick: () => close() }, 'Close')),
          body,
        ),
      );
      const show = (tab: Tab) => {
        this.tab = tab;
        tabs.replaceChildren(
          ...(['cases', 'words', 'photos'] as Tab[]).map((t) =>
            h('button', { role: 'tab', class: 'nb-tab', 'aria-selected': String(t === tab), onclick: () => show(t) }, t === 'cases' ? 'Cases' : t === 'words' ? 'Words' : 'Photos'),
          ),
        );
        body.replaceChildren(tab === 'cases' ? this.cases((d) => this.page(body, d, close)) : tab === 'words' ? this.words() : this.photos());
      };
      show(this.tab);
      this.game.overlayEl.append(view);
    });
  }

  private words(): HTMLElement {
    const found = this.game.state.words.map((id) => wordById.get(id)).filter((w) => !!w);
    if (!found.length) return h('p', { class: 'muted' }, 'Nothing yet. Look around, take photos and ask questions.');
    const groups = (Object.keys(KIND_LABEL) as WordKind[])
      .map((k) => [k, found.filter((w) => w.kind === k)] as const)
      .filter(([, ws]) => ws.length);
    return h('div', { class: 'nb-words' },
      ...groups.map(([k, ws]) => h('section', {}, h('h3', {}, KIND_LABEL[k]), h('div', { class: 'chips' }, ...ws.map((w) => h('span', { class: `chip kind-${w.kind}` }, w.text))))),
    );
  }

  private photos(): HTMLElement {
    const shots = new Map<string, PhotoShot>();
    for (const s of Object.values(scenes)) {
      for (const hs of s.hotspots) if (hs.photo) shots.set(hs.photo.id, hs.photo);
      for (const c of s.characters) if (c.photo) shots.set(c.photo.id, c.photo);
    }
    const taken = this.game.state.photos.map((id) => shots.get(id)).filter((p) => !!p);
    return h('div', { class: 'nb-photos' },
      h('p', { class: 'muted' }, `${this.game.state.film} shots left on this roll.`),
      h('div', { class: 'roll' },
        ...(taken.length
          ? taken.map((p) => h('figure', { class: 'polaroid small' }, h('div', { class: 'polaroid-img' }, h('img', { src: artUrl(p.art), alt: p.caption, 'data-art': p.art })), h('figcaption', {}, p.caption)))
          : [h('p', { class: 'muted' }, 'No photos yet. Tap Camera, then tap something.')]),
      ),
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
    const state = this.game.state;
    const solved = state.solved.includes(d.id);
    const filled = (this.filled[d.id] ??= {});
    if (solved) for (const b of blanksOf(d)) filled[b.blank] = b.answer;
    let selected: string | undefined = blanksOf(d).find((b) => !filled[b.blank])?.blank;
    const result = h('p', { class: 'nb-result', 'aria-live': 'polite' });

    const draw = () => {
      const sentence = h('p', { class: 'deduction' },
        ...d.parts.map((part) => {
          if (typeof part === 'string') return part;
          const w = filled[part.blank] ? wordById.get(filled[part.blank]!) : undefined;
          return h('button', {
            class: `blank${selected === part.blank ? ' selected' : ''}${w ? ` filled kind-${w.kind}` : ''}`,
            disabled: solved,
            'aria-label': w ? `Blank filled with ${w.text}. Tap to change.` : 'Empty blank',
            onclick: () => {
              sound.play('word.pickup', 0.8);
              if (filled[part.blank] && selected === part.blank) filled[part.blank] = undefined;
              selected = part.blank;
              draw();
            },
          }, w ? w.text : '\u00a0');
        }),
      );
      const chips = state.words.map((id) => wordById.get(id)).filter((w) => !!w).map((w) =>
        h('button', {
          class: `chip kind-${w.kind}`,
          disabled: solved,
          onclick: () => {
            const target = selected ?? blanksOf(d).find((b) => !filled[b.blank])?.blank;
            if (!target) return;
            sound.play('word.place');
            filled[target] = w.id;
            selected = blanksOf(d).find((b) => !filled[b.blank])?.blank;
            result.textContent = '';
            draw();
          },
        }, w.text),
      );
      const allFilled = blanksOf(d).every((b) => filled[b.blank]);
      body.replaceChildren(
        h('div', { class: 'case-page' },
          h('button', { class: 'nb-back', onclick: () => body.replaceChildren(this.cases((dd) => this.page(body, dd, close))) }, '← All cases'),
          d.case ? h('div', { class: 'case-spine' }, h('span', {}, 'Kitty Keene'), h('b', {}, d.case)) : '',
          h('h2', {}, d.title),
          sentence,
          solved ? h('div', { class: 'stamp' }, 'Solved') : '',
          !solved ? h('div', { class: 'case-actions' },
            h('button', { class: 'big-btn', disabled: !allFilled, onclick: () => submit() }, 'Check it'),
            result,
          ) : '',
          !solved ? h('div', { class: 'chips pick' }, ...chips) : '',
          !solved && (state.tries[d.id] ?? 0) >= d.hintAfter ? h('p', { class: 'hint' }, `Hint: ${d.hint}`) : '',
        ),
      );
    };

    const submit = async () => {
      const r = submitDeduction(state, d, filled);
      this.game.persist();
      if (r.solved) {
        sound.play('case.solved');
        draw();
        body.querySelector('.case-page')?.append(h('div', { class: 'stamp fresh' }, 'Solved'));
        await wait(reducedMotion() ? 200 : 1300);
        await close(() => this.game.run(d.onSolve));
      } else {
        sound.play(r.correct === 0 ? 'case.wrong' : 'case.partial');
        draw();
        const quip = d.wrong?.find((w) => filled[w.blank] === w.word && blanksOf(d).find((b) => b.blank === w.blank)?.answer !== w.word);
        const count = r.correct === 0 ? 'None of that is right yet.' : `${r.correct} of ${r.total} right. Something doesn't fit.`;
        const msg = quip ? `${quip.say} (${count})` : count;
        body.querySelector('.nb-result')!.textContent = msg;
        body.querySelector('.deduction')?.classList.add('shake');
      }
    };

    draw();
  }
}
