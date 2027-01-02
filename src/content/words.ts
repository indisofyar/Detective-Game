import type { Word } from '../engine/types';

// Every word chip that can go in Tabby's notebook: the script's "Notebook:" lines.
// Words come from looking and conversations, and fill the blanks on case pages
// and in the sentences that go with photos. They are also evidence: they can be
// shown to people, laid out on the table at JUCE and presented at the reveal.

export const words: Word[] = [
  // people
  { id: 'bea', text: 'Bea', kind: 'person' },
  { id: 'ottavio', text: 'Ottavio', kind: 'person' },

  // places
  { id: 'la-dolce-notte', text: 'La Dolce Notte', kind: 'place' },
  { id: 'starlight-mall', text: 'Starlight Mall', kind: 'place' },
  { id: 'suffolk-st', text: 'Suffolk St', kind: 'place' },
  { id: 'under-table', text: 'under the table', kind: 'place' },
  { id: 'smoothies', text: 'smoothies at JUCE', kind: 'place' },
  { id: 'closet', text: 'the supply closet', kind: 'place' },

  // things
  { id: 'camera', text: 'my camera', kind: 'thing' },
  { id: 'bea-text', text: 'Bea’s text', kind: 'thing' },
  { id: 'model-boat', text: 'Montegro’s model boat', kind: 'thing' },
  { id: 'painting-files', text: 'painting files', kind: 'thing' },
  { id: 'repair-ticket', text: 'robo vacuum repair ticket', kind: 'thing' },
  { id: 'singing-toaster', text: 'singing toaster', kind: 'thing' },
  { id: 'boarding-pass', text: 'boarding pass', kind: 'thing' },
  { id: 'm-key', text: 'the M key', kind: 'thing' },
  { id: 'secret-room', text: 'the secret room', kind: 'thing' },

  // what happened
  { id: 'unpaid', text: 'Starlight Mall hasn’t paid', kind: 'idea' },
  { id: 'all-guests-out', text: 'all guests out', kind: 'idea' },
  { id: 'lockdown', text: 'lockdown', kind: 'idea' },
  { id: 'case-smashed', text: 'the smashed case', kind: 'idea' },
  { id: 'odd-footprints', text: 'odd footprints', kind: 'idea' },
  { id: 'zoe-vouches', text: 'Zoe vouches for Alvin', kind: 'idea' },
  { id: 'whirring', text: 'whirring at 9 pm', kind: 'idea' },
  { id: 'school', text: 'Montegro and Alvin, school', kind: 'idea' },
  { id: 'alvin-forgot', text: 'Alvin can’t remember', kind: 'idea' },
  { id: 'alligator', text: 'alligator on camera', kind: 'idea' },
  { id: 'gerald-away', text: 'Gerald wasn’t watching', kind: 'idea' },
  { id: 'rent-up', text: 'rent up, bills unpaid', kind: 'idea' },
  { id: 'stamped-footprints', text: 'stamped footprints', kind: 'idea' },
  { id: 'drowsamba', text: 'Drowsamba', kind: 'idea' },
  { id: 'fake-messages', text: 'fake messages', kind: 'idea' },
  { id: 'closet-nap', text: 'Alvin slept in the closet', kind: 'idea' },
  { id: 'vacuum-driven', text: 'somebody drove the vacuum', kind: 'idea' },
  { id: 'files-planted', text: 'files planted at 9:05', kind: 'idea' },
  { id: 'marcus-computer', text: 'Marcus was on Alvin’s computer', kind: 'idea' },
  { id: 'feathered-thief', text: 'a feathered thief in a lovely robe', kind: 'idea' },
  { id: 'fly-away', text: 'someone planned to fly away', kind: 'idea' },

  // times
  { id: 'nine-oh-two', text: '9:02 pm', kind: 'time' },
];

/** The notes worth showing somebody to prove something about the theft. Every photo is, too. */
const proof = new Set([
  'fake-messages', 'repair-ticket', 'm-key', 'secret-room', 'model-boat', 'stamped-footprints', 'drowsamba', 'files-planted',
  'marcus-computer', 'vacuum-driven', 'feathered-thief', 'fly-away', 'rent-up', 'smoothies',
]);
export const isProof = (id: string) => id.startsWith('photo:') || proof.has(id);

export const wordById = new Map(words.map((w) => [w.id, w]));
