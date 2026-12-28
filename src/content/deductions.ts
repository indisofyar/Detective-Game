import type { Deduction } from '../engine/types';

// Deduction pages in the notebook. Strings are printed; { blank, answer } is a
// gap the player fills with a word chip (answer is a word id from words.ts).

export const deductions: Deduction[] = [
  {
    id: 'going-out',
    title: 'Where am I meant to be?',
    when: { words: ['bea'] },
    parts: [
      'I have dinner with ',
      { blank: 'who', answer: 'bea' },
      ' at ',
      { blank: 'where', answer: 'la-dolce-notte' },
      ' in ',
      { blank: 'mall', answer: 'starlight-mall' },
      '. I can catch the bus on ',
      { blank: 'bus', answer: 'suffolk-st' },
      '.',
    ],
    hintAfter: 2,
    hint: 'The calendar says who. The newspaper says where. The bus timetable says how.',
    wrong: [{ blank: 'where', word: 'starlight-mall', say: 'That’s the whole mall. Which restaurant?' }],
    onSolve: [
      { flag: 'knows-the-way' },
      { sfx: 'exit.unlock' },
      { say: { who: 'tabby', mood: 'happy', text: 'Coat. Bag. Camera. Bus. Let’s go.' } },
    ],
  },
];
