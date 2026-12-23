import type { Photo } from '../engine/types';

// Photos Tabby takes by herself when she looks at something worth documenting
// (the { photo: '<id>' } action in scenes.ts). Each lands in the Photos tab of
// the notebook with a sentence to build around it. As on the case pages, strings
// are printed and { blank, answer } is a gap for a word chip from words.ts.
//
// The sentences are optional: nothing in the story waits for them. To make
// something wait, use the condition { solved: [photoSentenceId('<id>')] }.

export const photos: Photo[] = [
  {
    id: 'earring',
    art: 'photo.clue-earring',
    alt: 'A gold hoop earring on the floor by the lifted edge of a checked tablecloth',
    parts: [
      'I dropped ',
      { blank: 'a', answer: 'my-earring' },
      ', went ',
      { blank: 'b', answer: 'under-table' },
      ' to get it, and came back with ',
      { blank: 'c', answer: 'head-bump' },
      '.',
    ],
    hint: 'What fell, where did it roll, and why does my head hurt?',
    solvedSay: 'Not my most graceful evening. But it’s on the record.',
  },
  {
    id: 'checklist',
    art: 'photo.clue-checklist',
    alt: 'The closing checklist: “All guests out” is ticked, and signed with a looping O',
    parts: [
      'The looping O looks like ',
      { blank: 'a', answer: 'ottavio' },
      '. He ticked “',
      { blank: 'b', answer: 'all-guests-out' },
      '” while I was still ',
      { blank: 'c', answer: 'under-table' },
      '.',
    ],
    hint: 'Whose name starts with an O? There’s a portrait on the wall. Then: what did he tick, and where was I?',
    wrong: [{ blank: 'b', word: 'rent-notice', say: 'That was in the envelope, not on the list.' }],
    solvedSay: 'So either he didn’t check, or he didn’t want to.',
  },
  {
    id: 'rent-notice',
    art: 'photo.clue-rent-notice',
    alt: 'A letter in an envelope stamped FINAL NOTICE: rent overdue, out by 9:00 am',
    parts: [
      'This ',
      { blank: 'a', answer: 'rent-notice' },
      ' says ',
      { blank: 'b', answer: 'la-dolce-notte' },
      ' has to be empty by ',
      { blank: 'c', answer: 'nine-am' },
      '.',
    ],
    hint: 'What was in the envelope, who is it for, and when do they have to be gone?',
    solvedSay: 'A whole restaurant, gone by breakfast.',
  },
  {
    id: 'ottavio',
    art: 'photo.clue-ottavio',
    alt: 'A framed portrait of a heron in a waistcoat, holding a battered cookbook',
    parts: [
      'This is ',
      { blank: 'a', answer: 'ottavio' },
      ', the maître d’. He’s holding his late nonna’s ',
      { blank: 'b', answer: 'recipe-book' },
      '.',
    ],
    hint: 'It’s written under the portrait: his name, and what he’s holding.',
    solvedSay: 'He holds it like it might fly away.',
  },
  {
    id: 'door-panel',
    art: 'photo.clue-door-panel',
    alt: 'The keypad by the shutters. Its screen says LOCKDOWN, 9:00 AM',
    parts: [
      'The ',
      { blank: 'a', answer: 'lockdown' },
      ' ends at ',
      { blank: 'b', answer: 'nine-am' },
      '. That’s the same time as on the ',
      { blank: 'c', answer: 'rent-notice' },
      '.',
    ],
    hint: 'What’s keeping the doors shut, and until when? I’ve seen that time somewhere else tonight.',
    solvedSay: 'The same time, twice in one night. I don’t love that.',
  },
];

export const photoById = new Map(photos.map((p) => [p.id, p]));
