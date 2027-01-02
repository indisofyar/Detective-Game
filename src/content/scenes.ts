import type { Action, Scene } from '../engine/types';
import { library } from './library';
import { mall } from './mall';
import { storeScenes } from './stores';

// The story follows the Script tab of "Locked in at Closing". Which file has which part:
//   Prologue, scenes 1, 2 and 4   here
//   Scenes 3, 5, 16 and 17        mall.ts and finale.ts (the main hall)
//   Scenes 6 to 12, 14 and 15     stores.ts (every room off the hall)
//   Scene 13                      library.ts
//
// How far the story has got is kept in flags, in this order: at-work, left-work,
// woke, theft, investigating, evidence-given, night, night-walk, has-juice, case-dug,
// morning, solved-it.
//
// Tap areas and stand points live in src/ui/room3d.ts and its layout files, keyed by
// hotspot id (h:<id>) and character id (c:<id>). The rects here are legacy world px.

export const START_SCENE = 'owlgilvy';

// ------------------------------------------------------------------ Prologue

const owlgilvy: Scene = {
  id: 'owlgilvy',
  name: 'Owlgilvy',
  background: 'bg.owlgilvy',
  ambience: ['open-window', 'winding-down', 'clue-walk'],
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [640, 620],
  events: [
    {
      id: 'late-afternoon',
      when: { notFlags: ['at-work'] },
      cinematic: true,
      then: [
        { placeName: 'Owlgilvy', sub: 'A PR firm. 5:58 pm', on: 'paper' },
        { wait: 400 },
        { say: { who: 'tabby', mood: 'worried', text: '(thinking) I’ve finished all my work, so why do I feel like I’m late for something?' } },
        { tip: 'Tap the floor to walk. Tap anything that sparkles to look at it.' },
        { flag: 'at-work' },
      ],
    },
  ],
  hotspots: [
    {
      id: 'calendar',
      label: 'Calendar',
      rect: [0, 0, 1, 1],
      look: [
        { sfx: 'office.calendar', wait: 300 },
        { closeUp: 'calendar' },
        { wait: 600 },
        { say: { who: 'tabby', mood: 'worried', text: 'Dinner with Bea. Tonight. Of course it’s tonight.' } },
        { closeUp: null },
        { give: ['bea'] },
      ],
    },
    {
      id: 'newspaper',
      label: 'Newspaper',
      rect: [0, 0, 1, 1],
      look: [
        { sfx: 'paper' },
        { closeUp: 'newspaper' },
        { say: [
          { who: 'tabby', text: 'Leonardo Da Viper’s Mona Lizard. They’ve put the most famous painting in the world in a fountain in a shopping mall.' },
          { who: 'tabby', text: '...Bea booked the Italian place at Starlight Mall, didn’t she?' },
        ] },
        { closeUp: null },
        { give: ['starlight-mall', 'la-dolce-notte'] },
      ],
    },
    {
      id: 'bookshelf',
      label: 'Bookshelf',
      rect: [0, 0, 1, 1],
      look: [{ sfx: 'office.book' }, { say: [
        { who: 'narrator', text: 'Rows of well-thumbed Purrlock Holmes and Nancy Mew paperbacks.' },
        { who: 'tabby', mood: 'happy', text: 'Purrlock Holmes, The Clowns of Baskerville. It’s one of my favourite books, a riveting story of deception and intrigue.' },
      ] }],
    },
    {
      id: 'bus-timetable',
      label: 'Bus timetable',
      rect: [0, 0, 1, 1],
      look: [
        { say: { who: 'tabby', text: 'The 42 from Suffolk St goes straight to Starlight Mall.' } },
        { give: ['suffolk-st'] },
      ],
    },
    {
      id: 'lanyard',
      label: 'Lanyard',
      rect: [0, 0, 1, 1],
      look: [{ sfx: 'office.lanyard' }, { say: [
        { who: 'narrator', text: 'A staff pass: “Tabitha Moretti, Junior Account Coordinator. Owlgilvy: Making Brisbane Sparkle Since 1972.”' },
        { who: 'tabby', mood: 'worried', text: 'Junior Account Coordinator. Four years. I coordinate the accounts of other people’s sparkle.' },
      ] }],
    },
    {
      id: 'client-folder',
      label: 'Client folder',
      rect: [0, 0, 1, 1],
      look: [
        { sfx: 'paper' },
        { say: [
          { who: 'narrator', text: 'Inside: the press release for tonight’s unveiling. “Client: Starlight Mall. Contact: Mr Montegro.” A pink sticky note on the front, in Terrence’s handwriting: “Starlight STILL haven’t paid. Chase again next week.”' },
          { who: 'tabby', text: 'We wrote the press release for the Mona Lizard. And Starlight Mall still hasn’t paid us for it. Funny. You’d think they could afford it.' },
        ] },
        { give: ['unpaid'] },
      ],
    },
    {
      id: 'camera',
      label: 'Camera',
      rect: [0, 0, 1, 1],
      when: { notFlags: ['has-camera'] },
      look: [
        { sfx: 'office.camera-pickup' },
        { say: [
          { who: 'narrator', text: 'A battered little camera on a strap, covered in stickers.' },
          { who: 'tabby', mood: 'happy', text: 'There you are. I never go anywhere without you.' },
        ] },
        { sfx: 'office.camera-wind', wait: 1800 },
        { flag: 'has-camera' },
        { give: ['camera'] },
      ],
    },
  ],
  characters: [],
  exits: [
    {
      to: 'trattoria',
      label: 'Leave work',
      side: 'right',
      spawn: [200, 640],
      when: { notFlags: ['knows-the-way'] },
      shut: [{ who: 'tabby', mood: 'worried', text: '(thinking) I can’t shake the feeling I’m meant to be somewhere. I should work out where first.' }],
      sentence: { id: 'going-out', ready: [{ who: 'tabby', text: 'Let’s put together what I’ve found before I leave.' }] },
    },
    {
      to: 'trattoria',
      label: 'Leave work',
      side: 'right',
      spawn: [200, 640],
      when: { flags: ['knows-the-way'] },
      locked: {
        when: { flags: ['has-camera'] },
        say: [{ who: 'tabby', mood: 'worried', text: 'Not without my camera. It’s on my desk somewhere, under all that paper.' }],
      },
      then: [
        { say: [
          { who: 'terrence', voice: 'terrence.on-the-dot', text: 'Leaving on the dot again, Moretti?' },
          { who: 'tabby', text: 'It’s six o’clock, Mr Owlgilvy.' },
          { who: 'terrence', voice: 'terrence.monday', text: 'Hmph. See you Monday.' },
        ] },
        { flag: 'left-work' },
        { sfx: 'office.door', wait: 2300 }, // it shuts as the picture fades
        { goto: 'trattoria' },
      ],
    },
  ],
};

// ------------------------------------------------------------------ Scenes 1 and 2: La Dolce Notte

const dinner: Action[] = [
  { placeName: 'La Dolce Notte', sub: 'Starlight Mall' },
  { wait: 500 },
  { view: 'table' },
  { wait: 3300 },
  {
    say: [
      { who: 'bea', voice: 'bea.greeting', text: 'So good to see you. It’s been too long.' },
      { who: 'tabby', mood: 'happy', text: 'I’m so happy to see you! It’s been a nightmare trying to find the time with work and all, but I’m glad you’re here.' },
      { who: 'bea', voice: 'bea.still-bad', text: 'Still that bad?' },
    ],
  },
  { dinnerTable: 'both' },
  { say: { who: 'tabby', mood: 'worried', text: 'I spent all of today colour-coding a spreadsheet of other spreadsheets. I’m going nowhere fast.' } },
  { dinnerTable: 'happy' },
  {
    // "Purlock" and "clowns of baskerville" are deliberate jokes: keep the spelling.
    say: [
      { who: 'bea', voice: 'bea.keep-at-it', text: 'Keep at it, girl. You still reading those detective books?' },
      { who: 'tabby', mood: 'happy', text: 'Yes, that’s one silver lining at least. I’m reading Purlock Holmes, the clowns of baskerville, it’s so good' },
      { who: 'bea', voice: 'bea.love-it', text: 'Love, love, love that book.' },
      { who: 'tabby', text: 'I know, I wish my life was that exciting. I just want something to happen, you know? A bit of adventure. Something different.' },
      { who: 'bea', voice: 'bea.careful', text: 'Careful what you wish for Tabby. I’ll get the bill, my treat.' },
      { who: 'tabby', mood: 'happy', text: 'You’re too good to me' },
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
  { say: { who: 'tabby', mood: 'worried', voice: 'tabby.ow', text: '(muffled) Ow.' } },
  { effect: 'fade-to-black' },
  { roomMood: 'dark' },
  { wait: 500 },
  { say: { who: 'bea', voice: 'bea.calling', text: '(muffled) Tabby? ...Tabby? Oh, guess she left.' } },
  { sfx: 'footsteps', wait: 1800 },
  { sfx: 'door.close', wait: 1500 },
  { clock: { from: '8:15', to: '9:25' } },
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
  { flag: 'woke' },
];

const trattoria: Scene = {
  id: 'trattoria',
  name: 'La Dolce Notte',
  background: 'bg.trattoria',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [880, 600],
  events: [{ id: 'dinner', when: { notFlags: ['woke'] }, cinematic: true, then: dinner }],
  hotspots: [
    {
      id: 'tablecloth',
      label: 'Under the table',
      rect: [660, 360, 430, 105],
      look: [
        { say: [
          { who: 'tabby', text: 'There’s my earring. And there’s the bit of table that hit my head.' },
          { who: 'tabby', text: 'My camera’s still round my neck. Not a scratch on it.' },
        ] },
        { flag: 'has-earring' },
        { give: ['under-table'] },
      ],
    },
    {
      id: 'glass',
      label: 'Water glass',
      rect: [700, 330, 30, 40],
      when: { notFlags: ['glass-pushed'] },
      look: [
        { say: { who: 'tabby', text: 'A full glass of water. Just taunting me.' } },
        { choice: { options: [
          { label: 'Leave it', then: [{ say: { who: 'tabby', text: 'No. I am a grown woman and a detective.' } }] },
          { label: 'Push it', then: [
            { view: 'glass' },
            { wait: 900 },
            { moment: 'glass-tip' },
            { sfx: 'glass.smash' },
            { moment: 'glass-smash' },
            { flag: 'glass-pushed' },
            { say: { who: 'tabby', mood: 'smug', text: 'Just testing that the gravity still works.' } },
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
          { who: 'tabby', text: '9:25 pm. Low battery. One message.' },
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
        { say: { who: 'tabby', text: 'The closing checklist. Lights, ovens, till.' } },
        { photo: 'checklist' },
        { say: { who: 'tabby', mood: 'smug', text: 'All guests out. Signed O. Hmmm not quite right...' } },
        { closeUp: null },
        { give: ['all-guests-out'] },
      ],
    },
    {
      id: 'rota',
      label: 'Staff rota',
      rect: [0, 0, 1, 1],
      look: [
        { sfx: 'paper' },
        { say: [
          { who: 'tabby', text: '“Ottavio, waiter.” And a sticky note: “Ottavio, PLEASE actually check the tables this time.”' },
          { who: 'tabby', mood: 'smug', text: 'Ottavio. O. He didn’t check the tables, then.' },
        ] },
        { give: ['ottavio'] },
      ],
    },
    {
      id: 'table-meal',
      label: 'Dirty plates',
      rect: [0, 0, 1, 1],
      look: [
        { nudge: 'table-meal' },
        { say: { who: 'tabby', text: 'He didn’t clear them either. There’s still half a garlic bread here.' } },
        { choice: { options: [
          { label: 'Eat it', then: [{ say: { who: 'tabby', mood: 'happy', text: 'Waste not want not.' } }] },
          { label: 'Leave it', then: [{ say: { who: 'tabby', text: 'It’s been sitting there for hours. Even I have standards.' } }] },
        ] } },
      ],
    },
    // Just to poke at: not in the script, no clues, and no stars on them.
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
    {
      id: 'oven',
      label: 'Pizza oven',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'oven' }, { say: { who: 'tabby', text: 'Still warm. I could curl up in there. I won’t. I could, though.' } }],
    },
    {
      id: 'garlic',
      label: 'Garlic and salami',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ sfx: 'palm' }, { say: { who: 'tabby', mood: 'smug', text: 'Safe from vampires. Not safe from me.' } }],
    },
    {
      id: 'kitchen-door',
      label: 'Kitchen door',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ sfx: 'mall.shutters' }, { say: { who: 'tabby', text: 'Locked. Smells like garlic and secrets.' } }],
    },
    {
      id: 'volcano',
      label: 'Volcano painting',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'volcano' }, { say: { who: 'tabby', text: 'Vesuvius. Finally, something in here that’s had a worse day than me.' } }],
    },
    {
      id: 'gondola',
      label: 'Gondola painting',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'gondola' }, { say: { who: 'tabby', text: 'A whole city made of water. Absolutely not.' } }],
    },
    {
      id: 'wine-rack',
      label: 'Wine rack',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'wine-rack' }, { sfx: 'glass.clink' }, { say: { who: 'tabby', text: 'Red, red, red, red. I’d be asleep by the second label.' } }],
    },
    {
      id: 'dessert-trolley',
      label: 'Dessert trolley',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'dessert-trolley' }, { say: { who: 'tabby', mood: 'smug', text: 'One tiramisu left. Evidence. Delicious evidence.' } }],
    },
    {
      id: 'coat-stand',
      label: 'Coat stand',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ nudge: 'coat-stand' }, { say: { who: 'tabby', mood: 'worried', text: 'One umbrella, no coats. Everyone else remembered to leave.' } }],
    },
  ],
  characters: [],
  exits: [
    {
      to: 'mall',
      door: 'mall-entrance',
      label: 'Into the mall',
      side: 'right',
      spawn: [200, 640],
      when: { notFlags: ['left-restaurant'] },
      locked: {
        when: { words: ['bea-text', 'all-guests-out'] },
        say: [{ who: 'tabby', mood: 'worried', text: 'Not yet. My phone’s here somewhere, and I want to know who locked up without me. There must be a checklist.' }],
      },
      then: [
        { say: [
          { who: 'tabby', mood: 'worried', text: 'Bea thinks I went home. And the waiters didn’t notice me under the table.' },
          { who: 'tabby', text: 'Right. Let’s get out of here.' },
        ] },
        { flag: 'left-restaurant' },
        { goto: 'mall' },
      ],
    },
    { to: 'mall', door: 'mall-entrance', label: 'Into the mall', side: 'right', spawn: [200, 640], when: { flags: ['left-restaurant'] } },
  ],
};

// ------------------------------------------------------------------ Scene 4: the main entrance

const mallEntrance: Scene = {
  id: 'mall-entrance',
  name: 'Main entrance',
  background: 'bg.foyer',
  width: 1697,
  floor: { top: 545, bottom: 700 },
  spawn: [200, 640],
  events: [
    {
      id: 'meet-gerald',
      when: { notFlags: ['met:gerald', 'theft'] },
      then: [
        { say: { who: 'narrator', text: 'The mall’s main entrance. Tall metal shutters are pulled down over the glass doors. By the doors, a security desk glows blue. A dog in a rumpled guard’s uniform is hunched over a tablet, muttering.' } },
        { talk: 'gerald' },
      ],
    },
    {
      // Scene 5 starts here, over the speakers.
      id: 'announcement',
      when: { flags: ['met:gerald'], words: ['lockdown'], notFlags: ['theft'] },
      cinematic: true,
      then: [
        { wait: 700 },
        { sfx: 'coldopen.clock' },
        { say: [
          { who: 'narrator', text: 'A soft chime rings out over every speaker in the mall.' },
          { who: 'montegro', text: '(on the speakers) Good evening. This is Montegro, the owner of Starlight Mall. Would everyone still in the building please come to the fountain at once. Thank you.' },
        ] },
        { flag: 'theft' },
        { goto: 'mall' },
      ],
    },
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
        { say: { who: 'tabby', sfx: 'keypad.denied', text: '“LOCKDOWN ACTIVE. Doors sealed until 9:00 am.”' } },
        { give: ['lockdown'] },
      ],
    },
    {
      id: 'computer',
      label: 'Gerald’s tablet',
      rect: [840, 300, 60, 50],
      look: [
        { say: [
          { who: 'narrator', text: 'The Wordwheel screen. Wally, the puzzle’s cartoon wheel mascot, taps his foot. “Stuck? Wally believes in you.”' },
          { who: 'tabby', mood: 'worried', text: '...Oh, Gerald.' },
        ] },
      ],
    },
    {
      id: 'palm',
      label: 'Palm',
      rect: [214, 214, 204, 284],
      look: [{ sfx: 'palm' }, { say: { who: 'tabby', text: 'A plastic palm tree. Someone has stuck a note on it: “Do NOT water. It’s plastic. I’ve checked. Gerald.”' } }],
    },
  ],
  characters: [{ character: 'gerald', at: [1520, 640], height: 290, facing: 'left', when: { notFlags: ['theft'] }, conversation: 'gerald' }],
  exits: [
    {
      to: 'mall',
      label: 'Into the mall',
      side: 'left',
      spawn: [200, 640],
      locked: {
        when: { words: ['lockdown'] },
        say: [{ who: 'tabby', text: 'Hang on. There’s a panel by those doors. I should see what it says before I give up on them.' }],
      },
    },
  ],
};

export const scenes: Record<string, Scene> = {
  [owlgilvy.id]: owlgilvy,
  [trattoria.id]: trattoria,
  [mall.id]: mall,
  [mallEntrance.id]: mallEntrance,
  [library.id]: library,
  ...storeScenes, // the rooms off the hall
};
