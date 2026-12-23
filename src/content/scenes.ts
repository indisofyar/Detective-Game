import type { Action, Scene } from '../engine/types';
import { storeScenes } from './stores';

// The opening of the game, following the Script tab of "Locked in at Closing":
//   Cold open: dinner with Bea, a dropped earring, a bump on the head.
//   1. La Dolce Notte after dark: look around, photograph the checklist,
//      and fill in the case page (why did everyone leave without me?).
//   2. The main entrance: Gerald, his Wordwheel, and doors that won't open.
//      Leaving the entrance ends this part of the game for now.
//
// Tap areas and stand points live in src/ui/room3d.ts, keyed by hotspot id
// (h:<id>) and character id (c:<id>). The rects here are legacy world px.

export const START_SCENE = 'trattoria';

export const coldOpen: Action[] = [
  { roomMood: 'dinner' },
  { dinnerTable: 'both' },
  { wait: 700 },
  {
    say: [
      { who: 'narrator', text: 'La Dolce Notte, an Italian restaurant inside Starlight Mall.' },
      { who: 'bea', text: 'So good to see you. It’s been too long.' },
      { who: 'tabby', text: 'I’m so happy to see you! It’s been a nightmare trying to find the time with work and all, but I’m glad you’re here.' },
      { who: 'bea', text: 'Still that bad?' },
      { who: 'tabby', mood: 'worried', text: 'I spent all of Tuesday colour-coding a spreadsheet of other spreadsheets. Nothing happens. Nothing has ever happened. Nothing will ever happen.' },
      { who: 'bea', text: 'Oh my god, how are you staying sane?' },
      { who: 'tabby', text: 'Reading obsessively. I’m on my third go through Purrlock Holmes, and I’ve started the Nancy Mew books again. At least in those, someone finds a clue.' },
      { who: 'bea', text: 'Sigh... Purrlock Holmes is dreamy. I’ll get the bill, my treat.' },
    ],
  },
  { dinnerTable: 'tabby' },
  { sfx: 'earring.drop' },
  {
    say: [
      { who: 'narrator', text: 'Bea heads to the counter. Tabby reaches for her drink, and an earring drops from her ear and rolls under the table.' },
      { who: 'tabby', mood: 'worried', text: 'Oh, not my good earring.' },
    ],
  },
  { sfx: 'cloth.rustle' },
  { dinnerTable: 'under' },
  { say: { who: 'narrator', text: 'She ducks under the long tablecloth.' } },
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
  { sfx: 'cloth.rustle' },
  { effect: 'fade-from-black' },
  {
    say: [
      { who: 'narrator', text: 'The restaurant, dark. Chairs still out, candles burned to stubs. The tablecloth twitches, and Tabby crawls out from under it.' },
      { who: 'tabby', mood: 'worried', text: 'Ugh, my head.' },
      { who: 'tabby', mood: 'worried', text: 'Huh. What... where am I?' },
      { who: 'narrator', text: 'She does a long, slightly wobbly cat stretch.' },
      { who: 'tabby', text: 'Okay. Mostly alert.' },
      { who: 'tabby', mood: 'worried', text: 'Everyone’s gone. The staff, the music... Bea?' },
      { who: 'narrator', text: 'Silence. The neon sign outside buzzes.' },
      { who: 'narrator', text: 'Tap the floor to walk there. Tap anything that sparkles to look at it.' },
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
      label: 'Under the table',
      rect: [660, 360, 430, 105],
      look: [
        { say: { who: 'tabby', text: 'There’s my earring. And there’s the bit of table that hit my head.' } },
        { flag: 'has-earring' },
        { give: ['under-table'] },
        { flag: 'has-camera' },
        { say: [
          { who: 'narrator', text: 'Tabby finds her camera in her coat pocket.' },
          { who: 'narrator', text: 'Tap the camera icon, then tap something to photograph it. 12 shots on the roll.' },
        ] },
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
            { flag: 'glass-pushed' },
            { sfx: 'glass.smash', wait: 700 },
            { say: { who: 'tabby', mood: 'smug', text: 'That was a test of gravity. Gravity passed.' } },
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
        { say: [
          { who: 'tabby', text: 'The closing checklist. Lights, ovens, till.' },
          { who: 'narrator', text: 'Under the checklist, an envelope stamped FINAL NOTICE.' },
          { who: 'tabby', mood: 'worried', text: '“Rent overdue. Premises to be vacated by 9:00 am.” La Dolce Notte is being thrown out?' },
        ] },
        { give: ['rent-notice'] },
      ],
      photo: {
        id: 'checklist',
        art: 'photo.checklist',
        caption: 'Closing checklist',
        then: [
          { say: [
            { who: 'narrator', text: '“All guests out” is ticked, and signed with a looping “O”.' },
            { who: 'tabby', mood: 'smug', text: 'All guests out. Signed O. Except one guest was unconscious.' },
          ] },
          { give: ['all-guests-out'] },
        ],
      },
    },
    {
      id: 'staff-photo',
      label: 'Staff photo',
      rect: [470, 150, 60, 90],
      look: [
        { say: [
          { who: 'narrator', text: 'A framed photo by the podium: a tall, elegant heron in a waistcoat, holding a battered old cookbook.' },
          { who: 'tabby', text: '“Ottavio, our maître d’. Pictured with his late nonna’s recipe book.”' },
          { who: 'tabby', mood: 'smug', text: 'Ottavio. O.' },
        ] },
        { give: ['ottavio'] },
      ],
    },
    {
      id: 'windows',
      label: 'Windows',
      rect: [290, 100, 225, 230],
      look: [{ say: [
        { who: 'narrator', text: 'Tabby checks her reflection and straightens her coat.' },
        { who: 'tabby', mood: 'smug', text: 'Still got it.' },
        { who: 'tabby', mood: 'worried', text: '...Is that a bump on my head? That’s a bump on my head.' },
      ] }],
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
          { who: 'narrator', text: 'Look around for clues, then open the notebook using the icon in the top right.' },
        ],
      },
    },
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
    { say: { who: 'narrator', text: 'The mall’s main entrance. Tall metal shutters are pulled down over the glass doors. By the doors, a security desk glows blue. A basset hound in a rumpled guard’s uniform is hunched over the computer, muttering.' } },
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
        { give: ['lockdown'] },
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
    { to: 'trattoria', label: 'Back to La Dolce Notte', side: 'left', spawn: [1560, 600] },
    {
      // The rest of the mall isn't joined on yet, so this ends the game for now.
      to: 'mall',
      label: 'Explore the mall',
      side: 'left',
      spawn: [200, 640],
      then: [
        { say: [
          { who: 'gerald', text: 'Don’t wander off too far. Actually, wander wherever you like. Just let me concentrate.' },
          { who: 'tabby', mood: 'worried', text: '(thinking) Nine hours. A locked mall. Absolutely nothing to do.' },
          { who: 'tabby', text: '(thinking) Maybe I can talk to some others about getting out of here.' },
        ] },
        { effect: 'fade-to-black' },
        { end: true },
      ],
    },
  ],
};

export const scenes: Record<string, Scene> = {
  [trattoria.id]: trattoria,
  [mallEntrance.id]: mallEntrance,
  ...storeScenes, // contained: opened from the chapter screen, not from another room
};
