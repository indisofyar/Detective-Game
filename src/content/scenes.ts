import type { Action, Scene } from '../engine/types';

// The first playable slice: three places, five beats.
//   1. Wake up at the Trattoria   (look + flash photos, a small deduction)
//   2. The locked doors           (first card conversation: Gerald)
//   3. Food court                 (flash photo on a character: Mortimer)
//   4. "Why are the doors locked?" (deduction page)
//   5. The cliffhanger            (show Gerald the proof; the lights go out)
//
// Hotspot and character rects are percentages of the 16:9 stage:
// [left, top, width, height]. When new art arrives, run with ?debug to see
// the boxes and nudge them to fit.

export const START_SCENE = 'trattoria';

export const coldOpen: Action[] = [
  {
    photoReel: ['photo.dinner-1', 'photo.dinner-2', 'photo.dinner-3'],
  },
  { title: '2:41 am', sub: 'La Dolce Notte, Starlight Mall' },
  {
    say: [
      { who: 'tabby', mood: 'worried', text: 'Mmf. Why is the ceiling... checked?' },
      { who: 'tabby', mood: 'worried', text: "That's not the ceiling. That's a tablecloth. I'm under the table." },
      { who: 'tabby', text: "The restaurant's dark. The candles are out. Bea? Roz? Dot?" },
      { who: 'narrator', text: 'Tap things to look at them. Bring out the camera to take a flash photo: the flash shows what the dark hides.' },
    ],
  },
];

const trattoria: Scene = {
  id: 'trattoria',
  name: 'La Dolce Notte',
  background: 'bg.trattoria',
  hotspots: [
    {
      id: 'bill',
      label: 'The bill',
      rect: [34, 74, 10, 13],
      look: [
        { say: { who: 'tabby', text: "The bill, on a saucer. Somebody paid it. Too dark to read the rest." } },
      ],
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
      rect: [57, 73, 9, 16],
      look: [
        { say: [
          { who: 'tabby', mood: 'worried', text: 'My phone. Three percent. Two messages.' },
          { who: 'tabby', text: 'Bea, from Dinner Club: "glad u got home safe!! 🚕 x"' },
          { who: 'tabby', mood: 'worried', text: 'Dot, at 2:14: "ur door\'s still open?? u ok??" Plus two missed calls.' },
          { who: 'tabby', mood: 'worried', text: "Home safe? In a taxi? I'm under a table." },
        ] },
        { give: ['bea', 'taxi', 'home-safe', 'dot', 'door-open'] },
      ],
      photo: {
        id: 'phone',
        art: 'photo.phone',
        caption: '3%, two messages',
        then: [{ say: { who: 'tabby', text: "A photo of my own phone. Very useful. Roz would be proud." } }, { give: ['bea', 'taxi', 'home-safe', 'dot', 'door-open'] }],
      },
    },
    {
      id: 'clock',
      label: 'Wall clock',
      rect: [64, 11, 9, 16],
      look: [
        { say: { who: 'tabby', text: "Twenty to three in the morning. The mall opens at nine. That's... a long time to be under a table." } },
        { give: ['t-9am'] },
      ],
      photo: {
        id: 'clock',
        art: 'photo.clock',
        caption: '2:41 am',
        then: [{ say: { who: 'tabby', text: 'Still twenty to three. Clocks are like that.' } }, { give: ['t-9am'] }],
      },
    },
    {
      id: 'checklist',
      label: "Maître d's podium",
      rect: [38.5, 37, 10, 34],
      look: [
        { say: { who: 'tabby', text: 'A clipboard on the podium. "Closing checklist". A few boxes ticked. I can\'t make out which in this light.' } },
        { give: ['checklist'] },
      ],
      photo: {
        id: 'checklist',
        art: 'photo.checklist',
        caption: 'Closing checklist',
        then: [
          { say: [
            { who: 'tabby', mood: 'worried', text: '"All guests out." Ticked. With a flourish.' },
            { who: 'tabby', mood: 'worried', text: '"Ovens off" isn\'t ticked, though. Signed "O." again.' },
            { who: 'tabby', text: 'All guests were not out. I am a guest. I was very much in.' },
          ] },
          { give: ['checklist', 'all-guests-out', 'sig-o'] },
        ],
      },
    },
    {
      id: 'tablecloth',
      label: 'Tablecloth',
      rect: [28, 88, 44, 12],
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
            { who: 'tabby', text: 'Underneath, my fur everywhere. I was under here for hours.' },
            { who: 'tabby', mood: 'worried', text: "And the cloth's been pulled down neatly on my side. I didn't do that. I don't do neat." },
          ] },
          { give: ['tablecloth'] },
          { flag: 'tucked-in' },
        ],
      },
    },
    {
      id: 'windows',
      label: 'Windows',
      rect: [4, 13, 30, 47],
      look: [{ say: { who: 'tabby', text: "The mall glows orange through the arches. Nobody out there. Not a single shopper. It's very... closed." } }],
    },
  ],
  characters: [],
  exits: [
    {
      to: 'mall-entrance',
      label: 'Into the mall',
      at: [94, 58],
      locked: {
        when: { solved: ['where-friends'] },
        say: [
          { who: 'tabby', mood: 'worried', text: 'Wait. Before I go wandering, where does everyone think I am?' },
          { who: 'narrator', text: 'Open the notebook and fill in the case page. Look and take photos to find the words you need.' },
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
  onFirstEnter: [
    { say: [
      { who: 'tabby', mood: 'worried', text: 'The shutters are down. "CLOSING 10 PM. See you tomorrow!" Very cheerful.' },
      { who: 'narrator', text: 'A torch beam swings across the tiles, followed slowly by a basset hound in a cap.' },
    ] },
    { talk: 'gerald' },
  ],
  hotspots: [
    {
      id: 'shutters',
      label: 'Shutters',
      rect: [27, 27, 32, 43],
      look: [{ say: { who: 'tabby', text: "Steel shutters, glass doors behind. I could rattle them, but I'd only feel worse." } }],
    },
    {
      id: 'panel',
      label: 'Security panel',
      rect: [78.5, 37, 9.5, 22],
      look: [
        { say: { who: 'tabby', text: 'A security panel with a blinking red light. "HEADCOUNT MISMATCH. 1 UNACCOUNTED. LOCKDOWN UNTIL MANAGER OVERRIDE."' } },
        { give: ['headcount', 'one-short'] },
      ],
    },
    {
      id: 'palm',
      label: 'Potted palm',
      rect: [4, 42, 16, 34],
      look: [{ say: { who: 'tabby', text: "A plastic palm. Someone has left a gum wrapper in it. That's not a clue, that's just rude." } }],
    },
  ],
  characters: [
    {
      character: 'gerald',
      rect: [60, 30, 17, 66],
      conversation: 'gerald',
      when: { notFlags: ['lights-out'] },
      photo: {
        id: 'gerald',
        art: 'photo.gerald-cheek',
        caption: 'Gerald, up close',
        then: [
          { say: [
            { who: 'gerald', mood: 'nervous', text: 'Ah! My eyes. The old guard is momentarily blinded.' },
            { who: 'tabby', mood: 'smug', text: 'The flash caught it: rows of little square dents on his cheek. Q, W, E... a keyboard.' },
          ] },
          { give: ['keyboard-cheek'] },
        ],
      },
    },
  ],
  exits: [
    { to: 'trattoria', label: 'Back to the Trattoria', at: [3, 70] },
    {
      to: 'food-court',
      label: 'Food court',
      at: [91, 70],
      locked: {
        when: { flags: ['knows-food-court'] },
        say: [{ who: 'tabby', text: "Where would I even go? I should ask the guard if anyone else is here." }],
      },
    },
  ],
};

const foodCourt: Scene = {
  id: 'food-court',
  name: 'Food court',
  background: 'bg.food-court',
  onFirstEnter: [{ talk: 'mortimer' }],
  hotspots: [
    {
      id: 'counters',
      label: 'Food counters',
      rect: [4, 18, 63, 44],
      look: [{ say: { who: 'tabby', text: "Shuttered counters. Wok 88 smells like it closed hours ago. Which is to say: I'm hungry." } }],
    },
    {
      id: 'freezer',
      label: 'Freezer',
      rect: [71, 41, 6.5, 21],
      look: [{ say: { who: 'tabby', text: 'A freezer humming to itself. Nothing in it but ice cream and regret.' } }],
    },
    {
      id: 'dock',
      label: 'Loading dock door',
      rect: [78, 23, 16, 38],
      look: [{ say: { who: 'tabby', text: '"LOADING DOCK. STAFF ONLY." Locked from this side. Sealed like everything else.' } }],
    },
    {
      id: 'floor',
      label: 'Waxed floor',
      rect: [67, 62, 30, 36],
      look: [
        { say: { who: 'tabby', text: "Freshly waxed and shiny. Something's smudged it over here, but I can't make it out in this light." } },
        { give: ['fresh-wax'] },
      ],
      photo: {
        id: 'footprints',
        art: 'photo.footprints',
        caption: 'Prints in the wax',
        then: [
          { say: [
            { who: 'tabby', text: 'The flash picks them out: long, thin footprints set into the wax.' },
            { who: 'tabby', mood: 'worried', text: "They come from the loading dock. Someone walked in that way after the floor was done." },
          ] },
          { give: ['fresh-wax', 'long-feet', 'loading-dock'] },
        ],
      },
    },
  ],
  characters: [
    {
      character: 'mortimer',
      rect: [40, 30, 17, 66],
      conversation: 'mortimer',
      photo: {
        id: 'mortimer',
        art: 'photo.mortimer-apron',
        caption: 'Mortimer, flash',
        then: [
          { say: [
            { who: 'mortimer', mood: 'nervous', text: 'Gah. Warn a mole.' },
            { who: 'tabby', mood: 'smug', text: 'In the flash, his apron pocket goes see-through: a little red book. "Dear Diary..." Not his handwriting.' },
          ] },
          { give: ['diary'] },
        ],
      },
    },
  ],
  exits: [{ to: 'mall-entrance', label: 'Back to the entrance', at: [3, 70] }],
};

export const scenes: Record<string, Scene> = {
  [trattoria.id]: trattoria,
  [mallEntrance.id]: mallEntrance,
  [foodCourt.id]: foodCourt,
};

/** Runs after the cliffhanger conversation ends. */
export const cliffhanger: Action[] = [
  { effect: 'blackout' },
  { flag: 'lights-out' },
  { say: [
    { who: 'narrator', text: 'Every light in Starlight Mall goes out at once.' },
    { who: 'gerald', mood: 'nervous', text: 'That is not part of the system.' },
    { who: 'narrator', text: 'Then, across the atrium, a pink glow. The neon over La Dolce Notte flickers back on. By itself.' },
  ] },
  { effect: 'neon' },
  { end: true },
];
