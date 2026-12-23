import type { Word } from '../engine/types';

// Every word chip that can go in Tabby's notebook.
// Words come from looking and conversations, and fill the blanks on case pages
// and in the sentences that go with photos. They can also be shown to characters as talk cards.

export const words: Word[] = [
  // people
  { id: 'ottavio', text: 'Ottavio', kind: 'person' },

  // places
  { id: 'la-dolce-notte', text: 'La Dolce Notte', kind: 'place' },
  { id: 'under-table', text: 'under the table', kind: 'place' },

  // things
  { id: 'my-earring', text: 'my earring', kind: 'thing' },
  { id: 'recipe-book', text: 'recipe book', kind: 'thing' },
  { id: 'bea-text', text: 'Bea’s text', kind: 'thing' },
  { id: 'rent-notice', text: 'rent notice', kind: 'thing' },

  // what happened
  { id: 'head-bump', text: 'a bump on the head', kind: 'idea' },
  { id: 'all-guests-out', text: 'all guests out', kind: 'idea' },
  { id: 'lockdown', text: 'lockdown', kind: 'idea' },

  // times
  { id: 'nine-am', text: '9:00 am', kind: 'time' },
];

export const wordById = new Map(words.map((w) => [w.id, w]));
