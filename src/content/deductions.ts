import type { Deduction } from '../engine/types';

// Deduction pages in the notebook. Strings are printed; { blank, answer } is a
// gap the player fills with a word chip (answer is a word id from words.ts).

export const deductions: Deduction[] = [
  {
    id: 'left-behind',
    case: 'The Clue of the Missing Earring',
    title: 'Why did everyone leave without me?',
    when: { words: ['bea-text'] },
    parts: [
      { blank: 'b1', answer: 'bea-text' },
      ' says she didn’t see me leave. That’s because I was ',
      { blank: 'b2', answer: 'under-table' },
      '. But somebody still ticked ',
      { blank: 'b3', answer: 'all-guests-out' },
      ' on the checklist.',
    ],
    hintAfter: 2,
    hint: 'Nancy Mew always starts with her own two paws: where was I, who wrote to me, and what got signed? The checklist helps with the last one.',
    wrong: [
      { blank: 'b3', word: 'ottavio', say: 'Ottavio signed it, I think. But what did he tick?' },
      { blank: 'b3', word: 'rent-notice', say: 'That was under the checklist, not on it.' },
    ],
    onSolve: [
      { sfx: 'exit.unlock' },
      { say: [
        { who: 'tabby', mood: 'worried', text: 'Somebody told Bea I’d gone home. And somebody signed “all guests out” without looking under the table.' },
        { who: 'tabby', text: 'Right. Let’s get out of here.' },
      ] },
    ],
  },
];
