import type { Action, Scene } from '../engine/types';
import { mall } from './mall';
import { storeScenes } from './stores';

// The opening of the game, following the Script tab of "Locked in at Closing":
//   Cold open: dinner with Bea, a dropped earring, a bump on the head.
//   1. La Dolce Notte after dark: look around (Tabby photographs the clues),
//      and fill in the case page (why did everyone leave without me?).
//   2. The main entrance: Gerald, his Wordwheel, and doors that won't open.
//      Leaving the entrance opens up the rest of the mall (mall.ts).
//
// Tap areas and stand points live in src/ui/room3d.ts, keyed by hotspot id
// (h:<id>) and character id (c:<id>). The rects here are legacy world px.

export const START_SCENE = 'trattoria';

export const coldOpen: Action[] = [
  { roomMood: 'dinner' },
  { view: 'room' },
  { placeName: 'La Dolce Notte', sub: 'Starlight Mall' },
  { wait: 500 },
  { view: 'table' },
  { wait: 3300 },
  {
    say: [
      { who: 'bea', text: 'So good to see you. It’s been too long.' },
      { who: 'tabby', mood: 'happy', text: 'I’m so happy to see you! It’s been a nightmare trying to find the time with work and all, but I’m glad you’re here.' },
      { who: 'bea', text: 'Still that bad?' },
    ],
  },
  { dinnerTable: 'both' },
  { say: { who: 'tabby', mood: 'worried', text: 'I spent all of Tuesday colour-coding a spreadsheet of other spreadsheets. Nothing ever happens.' } },
  { dinnerTable: 'happy' },
  {
    say: [
      { who: 'bea', text: 'Oh my god, how are you staying sane?' },
      { who: 'tabby', text: 'Well.. I have the Purrlock Holmes series to keep me company, I’m currently reading the Clowns of Baskerville, he’s such a clever cat.' },
      { who: 'bea', text: 'Sigh... Purrlock Holmes is dreamy. I’ll get the bill, my treat.' },
    ],
  },
  { dinnerTable: 'waiting' },
  { sfx: 'footsteps', wait: 1200 },
  { dinnerTable: 'tabby' },
  { sfx: 'earring.drop' },
  { moment: 'earring-drop' },
  { say: { who: 'tabby', mood: 'worried', text: 'Oh, not my good earring.' } },
  { sfx: 'cloth.rustle' },
  { moment: 'duck' },
  { sfx: 'head.bonk' },
  { textCard: 'BONK', style: 'sound', hold: 1100 },
  { say: { who: 'tabby', mood: 'worried', text: '(muffled) Ow.' } },
  { effect: 'fade-to-black' },
  { roomMood: 'dark' },
  { wait: 500 },
  { say: { who: 'bea', text: '(muffled) Tabby? ...Tabby? Oh, guess she left.' } },
  { sfx: 'footsteps', wait: 1800 },
  { sfx: 'door.close', wait: 1500 },
  { clock: { from: '8:15', to: '10:30' } },
  { effect: 'fade-from-black' },
  { wait: 500 },
  { sfx: 'cloth.rustle' },
  { moment: 'cloth-twitch' },
  { wait: 400 },
  { view: 'room' },
  { sfx: 'cloth.rustle' },
  { moment: 'crawl-out' },
  {
    say: [
      { who: 'tabby', mood: 'worried', text: 'Ugh, my head.' },
      { who: 'tabby', mood: 'worried', text: 'Huh. What... where am I?' },
    ],
  },
  { moment: 'stretch' },
  {
    say: [
      { who: 'tabby', text: 'Okay. Mostly alert.' },
      { who: 'tabby', mood: 'worried', text: 'Everyone’s gone. The staff, the music... Bea?' },
    ],
  },
  { sfx: 'neon' },
  { moment: 'neon-buzz' },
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
      label: 'Under the table',
      rect: [660, 360, 430, 105],
      look: [
        { say: { who: 'tabby', text: 'There’s my earring. And there’s the bit of table that hit my head.' } },
        { photo: 'earring' },
        { flag: 'has-earring' },
        { give: ['under-table', 'my-earring', 'head-bump'] },
      ],
    },
    {
      id: 'glass',
      label: 'Water glass',
      rect: [700, 330, 30, 40],
      when: { notFlags: ['glass-pushed'] },
      look: [
        { say: { who: 'tabby', text: 'A full glass of water. Right on the edge. Just sitting there. Taunting me.' } },
        { choice: { options: [
          { label: 'Leave it', then: [{ say: { who: 'tabby', text: 'No. I am a grown woman and a detective.' } }] },
          { label: 'Push it', then: [
            { view: 'glass' },
            { wait: 900 },
            { moment: 'glass-tip' },
            { sfx: 'glass.smash' },
            { moment: 'glass-smash' },
            { flag: 'glass-pushed' },
            { say: { who: 'tabby', mood: 'smug', text: 'That was a test of gravity. Gravity passed.' } },
            { view: 'room' },
          ] },
        ] } },
      ],
    },
    {
      id: 'phone',
      label: 'My phone',
      rect: [940, 322, 70, 40],
      art: 'prop.phone',
      look: [
        { sfx: 'phone.buzz' },
        { say: [
          { who: 'tabby', text: '10:30 pm. Low battery. One message.' },
          { who: 'bea', sfx: 'phone.message', text: 'didn’t see you leave but it was nice to see you x text me when you get home safe ♡' },
          { who: 'tabby', mood: 'worried', text: 'Didn’t see me leave? I never left.' },
        ] },
        { give: ['bea-text'] },
      ],
    },
    {
      id: 'checklist',
      label: 'Host podium',
      rect: [525, 268, 140, 236],
      look: [
        { sfx: 'paper' },
        { closeUp: 'checklist' },
        { say: [
          { who: 'tabby', text: 'The closing checklist. Lights, ovens, till.' },
          { who: 'tabby', mood: 'smug', text: 'All guests out. Signed O. Except one guest was unconscious.' },
        ] },
        { photo: 'checklist' },
        { sfx: 'paper' },
        { closeUp: 'final-notice' },
        { wait: 900 },
        { say: { who: 'tabby', mood: 'worried', text: '“Rent overdue. Premises to be vacated by 9:00 am.” La Dolce Notte is being thrown out?' } },
        { photo: 'rent-notice', line: { who: 'tabby', text: 'I better document this too.' } },
        { closeUp: null },
        { give: ['all-guests-out', 'rent-notice', 'la-dolce-notte', 'nine-am'] },
      ],
    },
    {
      id: 'staff-photo',
      label: 'Staff photo',
      rect: [470, 150, 60, 90],
      look: [
        { closeUp: 'ottavio' },
        { say: [
          { who: 'tabby', text: '“Ottavio, our maître d’. Pictured with his late nonna’s recipe book.”' },
          { who: 'tabby', mood: 'smug', text: 'Ottavio. O.' },
        ] },
        { photo: 'ottavio' },
        { closeUp: null },
        { give: ['ottavio', 'recipe-book'] },
      ],
    },
    {
      id: 'windows',
      label: 'Windows',
      quiet: true,
      rect: [290, 100, 225, 230],
      look: [
        { closeUp: 'reflection' },
        { wait: 1500 },
        { say: { who: 'tabby', mood: 'smug', text: 'Still got it.' } },
        { closeUp: 'bump' },
        { say: { who: 'tabby', mood: 'worried', text: '...Is that a bump on my head? That’s a bump on my head.' } },
        { closeUp: null },
      ],
    },
    // Just to poke at: first-draft lines, no clues.
    {
      id: 'oven',
      label: 'Pizza oven',
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'oven' }, { say: { who: 'tabby', text: 'Still warm. I could curl up in there. I won’t. I could, though.' } }],
    },
    {
      id: 'garlic',
      label: 'Garlic and salami',
      rect: [0, 0, 1, 1],
      look: [{ sfx: 'palm' }, { say: { who: 'tabby', mood: 'smug', text: 'Safe from vampires. Not safe from me.' } }],
    },
    {
      id: 'kitchen-door',
      label: 'Kitchen door',
      rect: [0, 0, 1, 1],
      look: [{ sfx: 'mall.shutters' }, { say: { who: 'tabby', text: 'Locked. Smells like garlic and secrets.' } }],
    },
    {
      id: 'volcano',
      label: 'Volcano painting',
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'volcano' }, { say: { who: 'tabby', text: 'Vesuvius. Finally, something in here that’s had a worse day than me.' } }],
    },
    {
      id: 'gondola',
      label: 'Gondola painting',
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'gondola' }, { say: { who: 'tabby', text: 'A whole city made of water. Absolutely not.' } }],
    },
    {
      id: 'wine-rack',
      label: 'Wine rack',
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'wine-rack' }, { sfx: 'glass.clink' }, { say: { who: 'tabby', text: 'Red, red, red, red. I’d be asleep by the second label.' } }],
    },
    {
      id: 'dessert-trolley',
      label: 'Dessert trolley',
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'dessert-trolley' }, { say: { who: 'tabby', mood: 'smug', text: 'One tiramisu left. Evidence. Delicious evidence.' } }],
    },
    {
      id: 'coat-stand',
      label: 'Coat stand',
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'coat-stand' }, { say: { who: 'tabby', mood: 'worried', text: 'One umbrella, no coats. Everyone else remembered to leave.' } }],
    },
    {
      id: 'table-meal',
      label: 'Half-eaten meal',
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'table-meal' }, { say: { who: 'tabby', text: 'Half a plate of ravioli. Who leaves ravioli?' } }],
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
        when: { solved: ['left-behind'] },
        say: [
          { who: 'tabby', mood: 'worried', text: 'Before I go wandering around a dark mall, I should work out how I got left behind.' },
        ],
        then: [{ pulse: 'notebook' }],
      },
      when: { notFlags: ['entered:mall'] },
    },
    // The first time, she goes straight on to the main entrance. After that the door opens on the hall outside.
    { to: 'mall', door: 'mall-entrance', label: 'Into the mall', side: 'right', spawn: [200, 640], when: { flags: ['entered:mall'] } },
  ],
};

const mallEntrance: Scene = {
  id: 'mall-entrance',
  name: 'Main entrance',
  background: 'bg.mall-entrance',
  width: 1697,
  floor: { top: 545, bottom: 700 },
  spawn: [200, 640],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'The mall’s main entrance. Tall metal shutters are pulled down over the glass doors. By the doors, a security desk glows blue. A shaggy sheepdog in a rumpled guard’s uniform is hunched over the computer, muttering.' } },
    { talk: 'gerald' },
  ],
  hotspots: [
    {
      id: 'shutters',
      label: 'Shutters',
      rect: [616, 220, 461, 251],
      look: [{ sfx: 'mall.shutters' }, { say: { who: 'tabby', text: 'Solid metal, all the way down. I’m not getting through those, even with very good posture.' } }],
    },
    {
      id: 'panel',
      label: 'Door panel',
      rect: [1090, 300, 80, 85],
      look: [
        { sfx: 'keypad.press', wait: 550 },
        { say: [
          { who: 'tabby', sfx: 'keypad.denied', text: '“LOCKDOWN ACTIVE. Doors sealed until 9:00 am.”' },
        ] },
        { photo: 'door-panel' },
        { give: ['lockdown', 'nine-am'] },
      ],
    },
    {
      id: 'computer',
      label: 'Gerald’s computer',
      rect: [840, 300, 60, 50],
      look: [
        { say: [
          { who: 'narrator', text: 'The Wordwheel screen. Wally, the puzzle’s cartoon wheel mascot, taps his foot. “Stuck? Wally believes in you.”' },
          { who: 'narrator', text: 'Taped to the monitor: a hand-drawn calendar with 1,203 days crossed off in red, and a sticky note that says “DO NOT BREAK THE CHAIN” three times, each one bigger.' },
          { who: 'tabby', mood: 'worried', text: '...Oh, Gerald.' },
        ] },
      ],
    },
    {
      id: 'palm',
      label: 'Potted palm',
      rect: [214, 214, 204, 284],
      look: [{ sfx: 'palm' }, { say: { who: 'tabby', text: 'A plastic palm tree. Someone has stuck a note on it: “Do NOT water. It’s plastic. I’ve checked. Gerald.”' } }],
    },
  ],
  characters: [
    {
      character: 'gerald',
      at: [1520, 640],
      height: 290,
      facing: 'left',
      conversation: 'gerald',
    },
  ],
  exits: [
    { to: 'mall', label: 'Into the mall', side: 'left', spawn: [200, 640], when: { flags: ['entered:mall'] } },
    {
      to: 'mall',
      label: 'Explore the mall',
      side: 'left',
      spawn: [200, 640],
      when: { notFlags: ['entered:mall'] },
      then: [
        { say: [
          { who: 'gerald', text: 'Don’t wander off too far. Actually, wander wherever you like. Just let me concentrate.' },
          { who: 'tabby', mood: 'worried', text: '(thinking) Nine hours. A locked mall. Absolutely nothing to do.' },
          { who: 'tabby', text: '(thinking) Maybe I can talk to some others about getting out of here.' },
        ] },
        { goto: 'mall' },
      ],
    },
  ],
};

export const scenes: Record<string, Scene> = {
  [trattoria.id]: trattoria,
  [mallEntrance.id]: mallEntrance,
  [mall.id]: mall,
  ...storeScenes, // contained: opened from the chapter screen, not from another room
};
