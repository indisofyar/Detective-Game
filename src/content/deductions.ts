import type { Deduction } from '../engine/types';

// Deduction pages in the notebook. Strings are printed; { blank, answer } is a
// gap the player fills with a word chip (answer is a word id from words.ts).

export const deductions: Deduction[] = [
  {
    id: 'where-friends',
    title: 'Where do my friends think I am?',
    when: { words: ['bea'] },
    parts: [
      { blank: 'b1', answer: 'bea' },
      ' thinks I got home safe in a ',
      { blank: 'b2', answer: 'taxi' },
      '. But ',
      { blank: 'b3', answer: 'dot' },
      ' says my front door is still open. I never left the restaurant.',
    ],
    hintAfter: 2,
    hint: 'Check the messages on your phone.',
    onSolve: [
      { sfx: 'exit.unlock' },
      { say: [
        { who: 'tabby', mood: 'worried', text: "Bea thinks I'm home. Dot knows I'm not. And I'm still here." },
        { who: 'tabby', text: "Somebody told them I'd left. Time to find out who's still in this mall." },
      ] },
    ],
  },
];
