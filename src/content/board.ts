import type { EvidencePair } from '../engine/types';

// Scene 14: at JUCE, Tabby spreads her evidence out over the table and joins
// it in pairs. Each right pair unlocks a new thought.

/** What's on the table, in this order. The footprints don't pair with anything: Alex has already explained them. */
export const boardItems = [
  'photo:alvin-jacket', 'photo:robo-vacuum', 'photo:zoe-phone', 'photo:security-still', 'word:smoothies', 'photo:toaster', 'photo:boarding-pass',
  'photo:feather', 'photo:alvin-phone', 'photo:footprints', 'photo:alvin-computer', 'photo:supply-closet', 'word:m-key',
].map((id) => id.replace('word:', ''));

/** Where each card ends up, so that everything joined lies side by side: five to a row. */
export const boardPlaces = [
  'photo:alvin-jacket', 'photo:zoe-phone', 'photo:alvin-phone', 'photo:supply-closet', 'photo:robo-vacuum',
  'smoothies', 'photo:alvin-computer', 'photo:toaster', 'photo:security-still', 'photo:feather',
  'photo:boarding-pass', 'm-key', 'photo:footprints',
];

export const pairs: EvidencePair[] = [
  {
    id: 'drowsamba',
    items: ['photo:alvin-jacket', 'photo:zoe-phone'],
    hint: 'Alvin has a leaf on his sleeve and a gap in his memory. What was he invited to drink?',
    then: [
      { say: { who: 'tabby', text: 'A pointy purple leaf, and a smoothie he can’t remember drinking. That leaf is Drowsamba, a Brazilian sleep herb. My nan grew it on her windowsill. One leaf in her tea and she’d snore through a thunderstorm. Somebody put it in Alvin’s smoothie. No wonder he can’t remember a thing.' } },
      { give: ['drowsamba'] },
    ],
  },
  {
    id: 'messages',
    items: ['photo:zoe-phone', 'photo:alvin-phone'],
    hint: 'Two phones, two messages. What do they both say?',
    then: [
      { say: { who: 'tabby', text: 'Zoe got “smoothie? x” from Alvin. Alvin got “smoothie? x” from Zoe. Same words, same minute. Neither of them sent it. And Marcus fixed both of these phones just recently.' } },
      { give: ['fake-messages'] },
    ],
  },
  {
    id: 'closet',
    items: ['photo:supply-closet', 'photo:robo-vacuum'],
    hint: 'Something with small wheels left tracks up to the supply closet door.',
    then: [
      { say: { who: 'tabby', text: 'A sleepy-alligator-sized smudge, wheel tracks to the door, and green scuffs on the vacuum. Freya heard a whirring at nine, and Marcus’s ticket says the vacuum ignores its own remote. So who could build it another one? Somebody drove it, and it nudged a very drowsy Alvin into that closet.' } },
      { give: ['closet-nap', 'vacuum-driven'] },
    ],
  },
  {
    id: 'planted',
    items: ['photo:alvin-computer', 'smoothies'],
    hint: 'The folder on Alvin’s computer was opened at 9:05. Where was Alvin then?',
    then: [
      { say: { who: 'tabby', text: 'That folder was last opened at 9:05. At 9:05, Alvin was here with Zoe. Somebody else put it there.' } },
      { give: ['files-planted'] },
    ],
  },
  {
    id: 'laptop',
    items: ['photo:toaster', 'photo:alvin-computer'],
    hint: 'There’s a laptop behind the toaster. What’s on its screen?',
    then: [
      { say: { who: 'tabby', text: 'Marcus took this at 9:05, the very minute that folder was opened. Zoom in on the laptop behind the toaster... “Connected: BRUSH-PC”. He wasn’t just fixing a toaster.' } },
      { give: ['marcus-computer'] },
    ],
  },
  {
    id: 'robe',
    items: ['photo:security-still', 'photo:feather'],
    hint: 'Something shiny under the tail, and something brown in the glass. Who was really at the case?',
    then: [
      { say: { who: 'tabby', text: 'That shiny bit under the tail isn’t the lighting. It’s a robe. A lovely robe. And that feather in the glass is far too big for a pigeon.' } },
      { give: ['feathered-thief'] },
    ],
  },
  {
    id: 'flight',
    items: ['photo:boarding-pass', 'm-key'],
    hint: 'Alex found two things in the same bin.',
    then: [
      { say: { who: 'tabby', text: 'A flight at 11 am, two hours after the doors open. And a key with an “M”. Somebody was planning to leave in a hurry.' } },
      { give: ['fly-away'] },
    ],
  },
];
