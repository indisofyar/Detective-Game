import type { Word } from '../engine/types';

// Every word chip that can go in Tabby's notebook.
// Words come from looking, photos and conversations, and fill the blanks on
// deduction pages. They can also be shown to characters as talk cards.

export const words: Word[] = [
  // people
  { id: 'bea', text: 'Bea', kind: 'person' },
  { id: 'roz', text: 'Roz', kind: 'person' },
  { id: 'dot', text: 'Dot', kind: 'person' },
  { id: 'gerald', text: 'Gerald', kind: 'person' },
  { id: 'sig-o', text: 'O', kind: 'person' },
  { id: 'ottavio', text: 'Ottavio', kind: 'person' },

  // places
  { id: 'home', text: 'home', kind: 'place' },
  { id: 'under-table', text: 'under the table', kind: 'place' },
  { id: 'breaker-panel', text: 'breaker panel', kind: 'place' },

  // things
  { id: 'taxi', text: 'taxi', kind: 'thing' },
  { id: 'recipe-book', text: 'recipe book', kind: 'thing' },
  { id: 'rent-notice', text: 'rent notice', kind: 'thing' },
  { id: 'fresh-coffee', text: 'fresh coffee', kind: 'thing' },
  { id: 'keyboard-mark', text: 'keyboard mark', kind: 'thing' },

  // what happened
  { id: 'all-guests-out', text: 'all guests out', kind: 'idea' },
  { id: 'one-short', text: 'one short', kind: 'idea' },
  { id: 'inside-doors', text: 'inside doors unlock', kind: 'idea' },
  { id: 'heron-taxi', text: "the heron's taxi story", kind: 'idea' },
  { id: 'gerald-asleep', text: 'Gerald asleep', kind: 'idea' },

  // times
  { id: 't-200', text: '2:00', kind: 'time' },
  { id: 'loading-dock', text: 'loading dock 23:59', kind: 'time' },
  { id: 'o-signed-out', text: 'O signed out 23:58', kind: 'time' },
  { id: 'last-guess', text: 'last guess 23:58', kind: 'time' },
];

export const wordById = new Map(words.map((w) => [w.id, w]));
