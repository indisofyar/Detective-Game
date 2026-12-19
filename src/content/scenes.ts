import type { Action, Scene } from '../engine/types';

// The first playable slice, about five minutes:
//   1. Wake up in La Dolce Notte: walk around, look, take flash photos.
//   2. A small case page: where do my friends think I am?
//   3. The locked doors: a card conversation with Gerald, the night guard.
//   4. The hook: the lights go out and the Trattoria's neon comes back on by itself.
//
// Positions are world px. Each room is 1697x720 (the 1584x672 backgrounds drawn 720 tall).
// Run with ?debug to see every tap area and the floor band, then nudge the
// numbers here when new art arrives.

export const START_SCENE = 'trattoria';

export const coldOpen: Action[] = [
  { roomMood: 'dinner' },
  { wait: 650 },
  {
    say: [
      { who: 'bea', text: 'To Dinner Club! Same table, same questionable house red, same four—' },
      { who: 'roz', text: "Wait, don't let Tabby top up again. She's already blinking in slow motion." },
      { who: 'dot', text: "I'll call us a cab when we're done, Tabby—just don't wander off before the bill!" },
      { who: 'tabby', text: "I'm wide awake. Totally fine. Just gonna rest my eyes for... one... second..." },
    ],
  },
  { effect: 'fade-to-black' },
  { roomMood: 'dark' },
  { title: '2:41 am', sub: 'La Dolce Notte, Starlight Mall' },
  { effect: 'fade-from-black' },
  {
    say: [
      { who: 'tabby', mood: 'worried', text: "Mmf. Why is the ceiling... checked? Oh. That's a tablecloth." },
      { who: 'tabby', text: "The restaurant's dark. The candles are out. Bea? Roz? Dot?" },
      { who: 'narrator', text: 'Walk with the arrow keys, or tap the floor. Walk up to things and tap them to look. Get the camera out to take a flash photo.' },
    ],
  },
];

const trattoria: Scene = {
  id: 'trattoria',
  name: 'La Dolce Notte',
  background: 'bg.trattoria',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [880, 600],
  hotspots: [
    {
      id: 'tablecloth',
      label: 'Tablecloth',
      rect: [660, 360, 430, 105],
      stand: [880, 540],
      look: [
        { say: { who: 'tabby', text: 'The long tablecloth I woke up under. It goes right down to the floor. You could hide a whole cat under there.' } },
        { give: ['tablecloth'] },
      ],
      photo: {
        id: 'tablecloth',
        art: 'photo.tablecloth',
        caption: 'Underneath',
        then: [
          { say: [
            { who: 'tabby', text: 'Underneath: my fur, everywhere. I was under there for hours.' },
            { who: 'tabby', mood: 'worried', text: "And the cloth's been pulled down neatly on my side. I didn't do that. I don't do neat." },
          ] },
          { give: ['tablecloth'] },
        ],
      },
    },
    {
      id: 'bill',
      label: 'The bill',
      rect: [720, 318, 90, 50],
      art: 'prop.bill',
      stand: [765, 540],
      look: [{ sfx: 'paper' }, { say: { who: 'tabby', text: 'The bill, on a saucer. Somebody paid it. Too dark to read the rest.' } }],
      photo: {
        id: 'bill',
        art: 'photo.bill',
        caption: 'Table 7, four covers',
        then: [
          { say: [
            { who: 'tabby', text: 'Paid by card at 23:40. B. Bulworth. Bea always pays, then sends everyone a spreadsheet.' },
            { who: 'tabby', text: 'And a little "grazie!" signed "O." Cute.' },
          ] },
          { give: ['bea', 't-2340', 'sig-o'] },
        ],
      },
    },
    {
      id: 'phone',
      label: 'My phone',
      rect: [940, 322, 70, 40],
      art: 'prop.phone',
      stand: [975, 540],
      look: [
        { sfx: 'phone.buzz' },
        { say: [
          { who: 'tabby', mood: 'worried', text: 'My phone. Three percent. Two messages.' },
          { who: 'tabby', text: 'Bea, from Dinner Club: "glad u got home safe!! 🚕 x"', sfx: 'phone.message' },
          { who: 'tabby', mood: 'worried', sfx: 'phone.message', text: 'Dot, at 2:14: "ur door\'s still open?? u ok??" Plus two missed calls.' },
          { who: 'tabby', mood: 'worried', text: "Home safe? In a taxi? I'm in a restaurant." },
        ] },
        { give: ['bea', 'taxi', 'home-safe', 'dot', 'door-open'] },
      ],
      photo: {
        id: 'phone',
        art: 'photo.phone',
        caption: '3%, two messages',
        then: [
          { say: { who: 'tabby', text: 'A photo of my own phone. Very useful. Roz would be proud.' } },
          { give: ['bea', 'taxi', 'home-safe', 'dot', 'door-open'] },
        ],
      },
    },
    {
      id: 'clock',
      label: 'Wall clock',
      rect: [532, 110, 96, 96],
      stand: [580, 540],
      look: [
        { say: [
          { who: 'tabby', text: 'The clock says two. My phone says 2:41. Either the clock is slow or I am.' },
          { who: 'tabby', mood: 'worried', text: "Either way, the mall opens at nine. That's a long time to be in here." },
        ] },
        { give: ['t-9am'] },
      ],
    },
    {
      id: 'checklist',
      label: "Maître d's podium",
      rect: [525, 268, 140, 236],
      stand: [595, 560],
      look: [
        { sfx: 'paper' },
        { say: { who: 'tabby', text: 'A clipboard on the podium. "Closing checklist". Some boxes are ticked. I can\'t read which in this light.' } },
        { give: ['checklist'] },
      ],
      photo: {
        id: 'checklist',
        art: 'photo.checklist',
        caption: 'Closing checklist',
        then: [
          { say: [
            { who: 'tabby', mood: 'worried', text: '"All guests out." Ticked. With a flourish. Signed "O." again.' },
            { who: 'tabby', text: 'All guests were not out. I am a guest. I was very much in.' },
          ] },
          { give: ['checklist', 'all-guests-out', 'sig-o'] },
        ],
      },
    },
    {
      id: 'paintings',
      label: 'Paintings',
      rect: [1404, 145, 150, 120],
      stand: [1480, 540],
      look: [{ say: { who: 'tabby', mood: 'smug', text: 'The Leaning Tower of Pisa, the Colosseum, and... the Eiffel Tower. In an Italian restaurant. Bold.' } }],
    },
    {
      id: 'windows',
      label: 'Windows',
      rect: [290, 100, 225, 230],
      stand: [400, 540],
      look: [{ say: { who: 'tabby', text: "The mall glows orange through the arches. Nobody out there. Not one shopper. It's very... closed." } }],
    },
  ],
  characters: [],
  exits: [
    {
      to: 'mall-entrance',
      label: 'Into the mall',
      side: 'right',
      spawn: [200, 640],
      locked: {
        when: { solved: ['where-friends'] },
        say: [
          { who: 'tabby', mood: 'worried', text: 'Wait. Before I go wandering, where does everyone think I am?' },
          { who: 'narrator', text: 'Open the notebook and fill in the case page. Look around and take photos to find the words.' },
        ],
      },
    },
  ],
};

const mallEntrance: Scene = {
  id: 'mall-entrance',
  name: 'Main entrance',
  background: 'bg.mall-entrance',
  backgroundWhen: [{ when: { flags: ['lights-out'] }, art: 'bg.mall-entrance-dark' }],
  width: 1697,
  floor: { top: 545, bottom: 700 },
  spawn: [200, 640],
  onFirstEnter: [
    { say: [
      { who: 'tabby', mood: 'worried', text: 'The shutters are down. "CLOSING 10 PM. See you tomorrow!" Very cheerful.' },
      { who: 'narrator', text: 'A torch beam sweeps the ceiling, not the floor, followed slowly by a basset hound in a cap, holding a battered notebook.' },
    ] },
    { talk: 'gerald' },
  ],
  hotspots: [
    {
      id: 'shutters',
      label: 'Shutters',
      rect: [616, 220, 461, 251],
      stand: [846, 580],
      look: [{ sfx: 'mall.shutters' }, { say: { who: 'tabby', text: "Steel shutters, glass doors behind. I could rattle them, but I'd only feel worse." } }],
    },
    {
      id: 'panel',
      label: 'Security panel',
      rect: [1090, 300, 80, 85],
      stand: [1130, 580],
      look: [
        { sfx: 'keypad.press', wait: 550 },
        { say: { who: 'tabby', sfx: 'keypad.denied', text: 'A panel with a blinking red light. "HEADCOUNT MISMATCH. 1 UNACCOUNTED. LOCKDOWN UNTIL MANAGER OVERRIDE."' } },
        { give: ['headcount', 'one-short'] },
      ],
    },
    {
      id: 'palm',
      label: 'Potted palm',
      rect: [214, 214, 204, 284],
      stand: [316, 580],
      look: [{ sfx: 'palm' }, { say: { who: 'tabby', text: "A plastic palm. Someone's left a gum wrapper in it. That's not a clue, that's just rude." } }],
    },
  ],
  characters: [
    {
      character: 'gerald',
      at: [1520, 640],
      height: 290,
      facing: 'left',
      conversation: 'gerald',
      photo: {
        id: 'gerald',
        art: 'photo.gerald-cheek',
        caption: 'Gerald, up close',
        then: [
          { sfx: 'gerald.cheek' },
          { say: [
            { who: 'gerald', mood: 'nervous', text: 'Ah! A flash! Was that her? Did you get her?' },
            { who: 'tabby', mood: 'smug', text: 'The flash caught it: rows of little square dents on his cheek. Q, W, E... a keyboard.' },
          ] },
          { give: ['keyboard-cheek'] },
        ],
      },
    },
  ],
  exits: [{ to: 'trattoria', label: 'Back to the Trattoria', side: 'left', spawn: [1560, 600] }],
};

export const scenes: Record<string, Scene> = {
  [trattoria.id]: trattoria,
  [mallEntrance.id]: mallEntrance,
};

/** Runs after the conversation that sets the 'cliffhanger' flag. */
export const cliffhanger: Action[] = [
  { effect: 'blackout' },
  { flag: 'lights-out' },
  { say: [
    { who: 'narrator', text: 'Every light in Starlight Mall goes out at once.' },
    { who: 'tabby', mood: 'worried', text: 'Gerald? Is that the system?' },
    { who: 'gerald', mood: 'nervous', text: 'That is not the system.' },
  ] },
  { effect: 'neon' },
  { say: [
    { who: 'narrator', text: 'Back across the atrium, a pink glow. The neon over La Dolce Notte flickers on. By itself.' },
    { who: 'gerald', mood: 'nervous', text: "She's here." },
    { who: 'narrator', text: 'He sounds terrified. He also sounds delighted.' },
  ] },
  { end: true },
];
