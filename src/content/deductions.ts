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
      { say: [
        { who: 'tabby', mood: 'worried', text: "Bea thinks I'm home. Dot knows I'm not. And I'm still here." },
        { who: 'tabby', text: "Somebody told them I'd left. Time to find out who's still in this mall." },
      ] },
    ],
  },
  {
    id: 'why-locked',
    title: 'Why are the doors locked?',
    when: { words: ['headcount'] },
    parts: [
      'The mall\'s new ',
      { blank: 'b1', answer: 'headcount' },
      ' came up ',
      { blank: 'b2', answer: 'one-short' },
      ' at midnight, so every door sealed. The missing one was me, asleep under the ',
      { blank: 'b3', answer: 'tablecloth' },
      '. Someone ticked ',
      { blank: 'b4', answer: 'all-guests-out' },
      ' so nobody would look for me, and signed it ',
      { blank: 'b5', answer: 'sig-o' },
      '.',
    ],
    hintAfter: 2,
    hint: 'Gerald explained the system. Then go back to the Trattoria and photograph the closing checklist.',
    onSolve: [
      { say: [
        { who: 'tabby', mood: 'smug', text: "I didn't lock us in. I was hidden, on purpose, so the mall would lock itself." },
        { who: 'tabby', mood: 'worried', text: 'But whoever ticked that box had to leave before closing... so how did they get back in?' },
        { who: 'narrator', text: 'New talk card for Gerald: "Someone hid me".' },
      ] },
    ],
  },
];
