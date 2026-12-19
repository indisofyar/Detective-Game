import type { Deduction } from '../engine/types';

// Deduction pages in the notebook. Strings are printed; { blank, answer } is a
// gap the player fills with a word chip (answer is a word id from words.ts).

export const deductions: Deduction[] = [
  {
    id: 'where-friends',
    case: 'The Clue of the Cancelled Taxi',
    title: 'Where do my friends think I am?',
    when: { words: ['taxi'] },
    parts: [
      { blank: 'b1', answer: 'bea' },
      ' thinks I went home in a ',
      { blank: 'b2', answer: 'taxi' },
      '. But ',
      { blank: 'b3', answer: 'dot' },
      ' says my shoes aren’t on my mat, so I never got home.',
    ],
    hintAfter: 2,
    hint: 'Kitty Keene always said: read the messages in order, and notice who’s worried.',
    wrong: [
      { blank: 'b1', word: 'roz', say: 'Roz didn’t think anything. Roz thought I was being dramatic.' },
      { blank: 'b1', word: 'dot', say: 'Dot? In a taxi? Dot walks everywhere. She has opinions about taxis.' },
      { blank: 'b2', word: 'home', say: 'I wish I’d gone home. Think about how they thought I got there.' },
    ],
    onSolve: [
      { sfx: 'exit.unlock' },
      { say: [
        { who: 'tabby', mood: 'worried', text: 'Bea thinks I took a taxi home. Dot knows I didn’t. Somebody told them I’d left.' },
        { who: 'tabby', text: 'And somebody signed “all guests out” without checking under the table. Somebody called O.' },
        { who: 'tabby', text: 'Okay. Phone’s nearly dead. Let’s just get to the exit.' },
      ] },
    ],
  },
];
