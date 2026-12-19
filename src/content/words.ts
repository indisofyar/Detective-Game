import type { Word } from '../engine/types';

// Every word chip that can go in Tabby's notebook.
// Words come from looking, photos and conversations, and fill the blanks on
// deduction pages. They can also be shown to characters as talk cards.

export const words: Word[] = [
  // people
  { id: 'bea', text: 'Bea', kind: 'person' },
  { id: 'dot', text: 'Dot', kind: 'person' },
  { id: 'gerald', text: 'Gerald', kind: 'person' },
  { id: 'mortimer', text: 'Mortimer', kind: 'person' },
  { id: 'sig-o', text: '"O."', kind: 'person' },

  // things
  { id: 'taxi', text: 'taxi', kind: 'thing' },
  { id: 'tablecloth', text: 'tablecloth', kind: 'thing' },
  { id: 'checklist', text: 'closing checklist', kind: 'thing' },
  { id: 'headcount', text: 'headcount', kind: 'thing' },
  { id: 'fresh-wax', text: 'fresh wax', kind: 'thing' },
  { id: 'long-feet', text: 'long thin footprints', kind: 'thing' },
  { id: 'diary', text: 'diary', kind: 'thing' },
  { id: 'keyboard-cheek', text: 'keyboard on his cheek', kind: 'thing' },

  // ideas
  { id: 'home-safe', text: 'got home safe', kind: 'idea' },
  { id: 'door-open', text: 'my door is open', kind: 'idea' },
  { id: 'all-guests-out', text: 'all guests out', kind: 'idea' },
  { id: 'one-short', text: 'one short', kind: 'idea' },
  { id: 'told-gone-home', text: 'someone told them', kind: 'idea' },
  { id: 'dancing', text: 'dancing on a bench', kind: 'idea' },

  // places
  { id: 'loading-dock', text: 'loading dock', kind: 'place' },

  // times
  { id: 't-2340', text: '23:40', kind: 'time' },
  { id: 't-midnight', text: 'midnight', kind: 'time' },
  { id: 't-2359', text: '23:59', kind: 'time' },
  { id: 't-9am', text: '9 am', kind: 'time' },
];

export const wordById = new Map(words.map((w) => [w.id, w]));
