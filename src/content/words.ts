import type { Word } from '../engine/types';

// Every word chip that can go in Tabby's notebook.
// Words come from looking, photos and conversations, and fill the blanks on
// deduction pages. They can also be shown to characters as talk cards.

export const words: Word[] = [
  // people
  { id: 'ottavio', text: 'Ottavio', kind: 'person' },

  // places
  { id: 'under-table', text: 'under the table', kind: 'place' },

  // things
  { id: 'bea-text', text: 'Bea’s text', kind: 'thing' },
  { id: 'rent-notice', text: 'rent notice', kind: 'thing' },

  // what happened
  { id: 'all-guests-out', text: 'all guests out', kind: 'idea' },
  { id: 'lockdown', text: 'lockdown', kind: 'idea' },
];

export const wordById = new Map(words.map((w) => [w.id, w]));
