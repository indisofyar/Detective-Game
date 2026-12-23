import { wordById } from '../content/words';
import { blanksOf, submitSentence, type DeductionResult } from '../engine/state';
import type { Sentence } from '../engine/types';
import { h } from './dom';
import type { Game } from './game';
import { sound } from './sound';

export type Filled = Record<string, string | undefined>;

/**
 * A sentence with gaps, the word chips that go in them and a "Check it" button.
 * Used by the case pages and by the photos.
 */
export function sentenceBuilder(
  game: Game,
  s: Sentence,
  filled: Filled,
  onSolved: () => void,
): HTMLElement {
  const state = game.state;
  const solved = state.solved.includes(s.id);
  const blanks = blanksOf(s);
  if (solved) for (const b of blanks) filled[b.blank] = b.answer;
  const nextEmpty = () => blanks.find((b) => !filled[b.blank])?.blank;
  let selected = nextEmpty();
  let message = '';
  const root = h('div', { class: 'sentence' });

  const draw = () => {
    const sentence = h('p', { class: 'deduction' },
      ...s.parts.map((part) => {
        if (typeof part === 'string') return part;
        const w = wordById.get(filled[part.blank] ?? '');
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
    if (solved) {
      root.replaceChildren(sentence);
      return;
    }
    const chips = state.words.map((id) => wordById.get(id)).filter((w) => !!w).map((w) =>
      h('button', {
        class: `chip kind-${w.kind}`,
        onclick: () => {
          const target = selected ?? nextEmpty();
          if (!target) return;
          sound.play('word.place');
          filled[target] = w.id;
          selected = nextEmpty();
          message = '';
          draw();
        },
      }, w.text),
    );
    const missing = blanks.some((b) => !state.words.includes(b.answer));
    root.replaceChildren(
      sentence,
      h('div', { class: 'case-actions' },
        h('button', { class: 'big-btn', disabled: !!nextEmpty(), onclick: submit }, 'Check it'),
        h('p', { class: 'nb-result', 'aria-live': 'polite' }, message),
      ),
      h('div', { class: 'chips pick' }, ...chips),
      missing ? h('p', { class: 'hint missing' }, 'I don’t have all the words for this one yet.') : '',
      (state.tries[s.id] ?? 0) >= s.hintAfter ? h('p', { class: 'hint' }, `Hint: ${s.hint}`) : '',
    );
  };

  const submit = () => {
    const r = submitSentence(state, s, filled);
    game.persist();
    if (r.solved) {
      onSolved();
      return;
    }
    sound.play(r.correct === 0 ? 'case.wrong' : 'case.partial');
    message = wrongMessage(s, filled, r);
    draw();
    root.querySelector('.deduction')?.classList.add('shake');
  };

  draw();
  return root;
}

function wrongMessage(s: Sentence, filled: Filled, r: DeductionResult): string {
  const quip = s.wrong?.find((w) => filled[w.blank] === w.word);
  const count = r.correct === 0 ? 'None of that is right yet.' : `${r.correct} of ${r.total} right. Something doesn't fit.`;
  return quip ? `${quip.say} (${count})` : count;
}
