import type { Action, Scene } from '../engine/types';

// The first playable slice, about five minutes, following the slice script
// ("Slice script: La Dolce Notte and the mall entrance"):
//   Cold open: a text card, Dinner Club's toast, a clock racing to 2 am.
//   1. Wake up under the table in La Dolce Notte: walk around, look, take flash photos.
//   2. Case page: The Clue of the Cancelled Taxi (where do my friends think I am?).
//   3. The mall entrance: Gerald, the night guard who lost his Wordwheel streak.
//   4. The cliffhanger: the hall goes dark, someone crosses it, the trattoria lights up.
//
// Tap areas and stand points live in src/ui/room3d.ts, keyed by hotspot id
// (h:<id>) and character id (c:<id>). The rects here are legacy world px.

export const START_SCENE = 'trattoria';

export const coldOpen: Action[] = [
  { textCard: 'After a long week, four friends catch up at La Dolce Notte, an Italian restaurant in Starlight Mall.' },
  { roomMood: 'dinner' },
  { wait: 500 },
  {
    say: [
      { who: 'bea', text: 'So good, to see you all, it’s been too long' },
      { who: 'roz', text: 'To dinner club, same questionable restaurant, same questionable friends' },
      { who: 'tabby', text: 'Always so good to see you guys ♡' },
      { who: 'narrator', text: 'Four glasses of fizzy lemonade meet in the middle.' },
    ],
  },
  { sfx: 'glass.clink' },
  { textCard: 'CLINK', style: 'sound', hold: 1100 },
  { effect: 'fade-to-black' },
  { roomMood: 'dark' },
  { clock: { from: '22:05', to: '2:00' } },
  { wait: 400 },
  { say: { who: 'tabby', mood: 'worried', text: 'Huh, what where am I?' } },
  { sfx: 'cloth.rustle' },
  { effect: 'fade-from-black' },
  {
    say: [
      { who: 'narrator', text: 'The trattoria, dark. Chairs still out, candles burned to stubs. A tablecloth twitches, and Tabby crawls out from under it.' },
      { who: 'tabby', mood: 'smug', text: '(narrating, grandly) The young detective awoke, instantly alert.' },
    ],
  },
  { sfx: 'chair.crash' },
  { effect: 'shake' },
  {
    say: [
      { who: 'narrator', text: 'A long, luxurious cat stretch. Her coat catches on a chair, and the chair topples over with a crash.' },
      { who: 'tabby', mood: 'worried', text: 'Okay. Mostly alert.' },
      { who: 'tabby', mood: 'worried', text: 'Everyone’s gone. The staff, the music... Bea? Roz? Dot?' },
      { who: 'narrator', text: 'Silence. The neon sign outside buzzes.' },
      { who: 'tabby', text: 'Right. Long week. Warm restaurant. I curled up for five minutes. Very normal. Very dignified.' },
      { who: 'narrator', text: 'Tap the floor to walk there. Tap something to walk over and use it.' },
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
      look: [
        { say: { who: 'tabby', text: 'There’s a cat-shaped dent in the tablecloth under here. I really committed to that nap.' } },
        { flag: 'has-camera' },
        { say: [
          { who: 'narrator', text: 'Tabby finds her camera in her coat pocket.' },
          { who: 'narrator', text: 'Tap the camera icon in the top right, then tap something to take a flash photo of it. 12 shots on the roll.' },
        ] },
      ],
      photo: {
        id: 'tablecloth',
        art: 'photo.tablecloth',
        caption: 'Under the table',
        then: [
          { say: [
            { who: 'narrator', text: 'A curled-up nest of cat hair under the table.' },
            { who: 'tabby', mood: 'smug', text: 'Evidence that I was here the whole time. Nobody checked under the table.' },
          ] },
          { give: ['under-table'] },
        ],
      },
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
      id: 'seats',
      label: 'Friends’ seats',
      rect: [720, 318, 160, 60],
      look: [
        { choice: { prompt: 'Whose seat?', options: [
          { label: 'Bea’s seat', then: [{ say: { who: 'tabby', text: 'Bea’s napkin, folded into a perfect square. She organised tonight. She organises everything.' } }] },
          { label: 'Roz’s seat', then: [{ say: [
            { who: 'tabby', text: 'Roz’s napkin, covered in doodles of all of us. There’s one of me with my head on my paws, labelled “Tabby, 9pm, already asleep”.' },
            { who: 'tabby', mood: 'smug', text: 'Rude. Accurate.' },
          ] }] },
          { label: 'Dot’s seat', then: [{ say: { who: 'tabby', text: 'Dot’s tiramisu, untouched, and her chair pushed neatly in. Dot always leaves early.' } }] },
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
          { who: 'tabby', mood: 'worried', text: '2:41 am. Three percent battery. Messages...' },
          { who: 'narrator', text: 'The group chat, “Dinner Club”:' },
          { who: 'bea', sfx: 'phone.message', text: '(23:55) glad u got home safe!! 🚕 xx' },
          { who: 'roz', sfx: 'phone.message', text: '(23:56) classic tabby, vanishing without a goodbye' },
          { who: 'dot', sfx: 'phone.message', text: '(2:14) just got home. ur light’s off and ur shoes aren’t on ur mat?? u ok??' },
          { who: 'tabby', mood: 'worried', text: 'Home safe? In a taxi? I’ve been under a table.' },
          { who: 'tabby', text: 'And Dot lives across the hall. I always leave my shoes on the mat. If they’re not there, I never got home.' },
        ] },
        { give: ['bea', 'roz', 'taxi', 'home', 'dot'] },
      ],
      photo: {
        id: 'phone',
        art: 'photo.phone',
        caption: '3%, Dinner Club',
        then: [
          { say: { who: 'tabby', text: 'A photo of my own phone. Very useful. Roz would be proud.' } },
          { give: ['bea', 'roz', 'taxi', 'home', 'dot'] },
        ],
      },
    },
    {
      id: 'clock',
      label: 'Wall clock',
      rect: [532, 110, 96, 96],
      look: [
        { say: [
          { who: 'tabby', text: 'The clock says 2:00. My phone says 2:41.' },
          { who: 'tabby', mood: 'smug', text: '(narrating) When the clock and the phone disagree, a good detective asks why.' },
          { who: 'tabby', text: 'It’s an old electric clock, plugged into the wall. It stopped at exactly 2:00, like the power blinked.' },
        ] },
        { give: ['t-200'] },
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
          { who: 'tabby', text: '“From the management office, Starlight Mall. Rent overdue. Premises to be vacated by 9:00 am.”' },
          { who: 'tabby', mood: 'worried', text: 'Nine this morning? La Dolce Notte is being thrown out?' },
        ] },
        { give: ['rent-notice'] },
      ],
      photo: {
        id: 'checklist',
        art: 'photo.checklist',
        caption: 'Closing checklist',
        then: [
          { say: [
            { who: 'narrator', text: '“All guests out” is ticked, and signed with the same looping “O”.' },
            { who: 'tabby', mood: 'smug', text: 'All guests out. Signed O. Except one guest wasn’t out. She was napping.' },
          ] },
          { give: ['all-guests-out', 'sig-o'] },
        ],
      },
    },
    {
      id: 'paintings',
      label: 'Paintings',
      rect: [1404, 145, 150, 120],
      look: [{ say: { who: 'tabby', text: 'A painting of a gondola. A painting of a slightly different gondola. Someone here really likes gondolas.' } }],
      photo: {
        id: 'paintings',
        art: 'photo.paintings',
        caption: 'Art',
        then: [{ say: { who: 'tabby', mood: 'worried', text: 'Lovely. Not a clue. That’s one shot I’m not getting back.' } }],
      },
    },
    {
      id: 'staff-photo',
      label: 'Staff photo',
      rect: [470, 150, 60, 90],
      look: [
        { say: [
          { who: 'narrator', text: 'A framed photo by the podium: a tall, elegant heron in a waistcoat, holding a battered old cookbook.' },
          { who: 'tabby', text: '“Ottavio, our maître d’. Twenty-five years at La Dolce Notte. Pictured with his nonna’s recipe book.”' },
          { who: 'tabby', mood: 'smug', text: 'Ottavio. O.' },
        ] },
        { give: ['ottavio', 'recipe-book'] },
      ],
    },
    {
      id: 'windows',
      label: 'Windows',
      rect: [290, 100, 225, 230],
      look: [{ say: [
        { who: 'narrator', text: 'Tabby checks her reflection and straightens her coat.' },
        { who: 'tabby', mood: 'smug', text: 'Still got it.' },
        { who: 'tabby', mood: 'worried', text: '...Is that tiramisu in my ear?' },
      ] }],
    },
    {
      id: 'kitchen-door',
      label: 'Kitchen door',
      rect: [120, 300, 80, 200],
      look: [
        { say: [
          { who: 'tabby', text: 'Locked. Even the tiramisu went home.' },
          { who: 'tabby', mood: 'worried', text: '(sniffing) But that’s fresh coffee. Not from dinner. Someone made coffee in there recently.' },
        ] },
        { give: ['fresh-coffee'] },
      ],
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
          { who: 'tabby', mood: 'worried', text: 'Before I go wandering around a dark mall, I should work out where everyone thinks I am.' },
          { who: 'narrator', text: 'Open the notebook using the icon in the top right.' },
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
    { say: { who: 'narrator', text: 'The mall’s main entrance. Metal shutters pulled down over the glass doors. By the doors, a security desk glows blue, and a basset hound in a rumpled guard’s uniform is hunched over the computer, muttering.' } },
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
          { who: 'tabby', sfx: 'keypad.denied', text: '“LOCKDOWN ACTIVE. Headcount at closing: one short. Doors sealed until 9:00 am.”' },
          { who: 'tabby', mood: 'worried', text: 'One short. One person nobody counted. ...Oh. That’s me.' },
          { who: 'tabby', text: '“Last door opened: loading dock, 23:59.” A minute before the doors sealed. Who uses a loading dock at midnight?' },
        ] },
        { give: ['one-short', 'loading-dock'] },
      ],
    },
    {
      id: 'sign-out',
      label: 'Sign-out sheet',
      rect: [900, 330, 60, 40],
      look: [
        { sfx: 'paper' },
        { say: [
          { who: 'narrator', text: 'Staff sign out here at closing. Kitchen, 22:15. Waiter, 23:10. O, 23:58.' },
          { who: 'tabby', mood: 'worried', text: 'That loopy O again. Ottavio signed out at 23:58. And at 23:59 someone opened the loading dock.' },
        ] },
        { give: ['o-signed-out'] },
      ],
    },
    {
      id: 'computer',
      label: 'Gerald’s computer',
      rect: [840, 300, 60, 50],
      look: [
        { say: [
          { who: 'narrator', text: 'The Wordwheel screen. Wally, the puzzle’s cartoon wheel mascot, is weeping big pixel tears. “STREAK: 0. Wally’s not angry. Wally’s just disappointed.”' },
          { who: 'narrator', text: 'Below it, the last guess, typed at 23:58: TIRAM, followed by about four thousand letter Js.' },
          { who: 'tabby', mood: 'smug', text: '“Tiram”, then four thousand Js. That’s not a guess. That’s a face landing on a keyboard.' },
          { who: 'narrator', text: 'Taped to the monitor: a hand-drawn calendar with 1,203 days crossed off in red, and a sticky note that says “DO NOT BREAK THE CHAIN” three times, each one bigger.' },
          { who: 'tabby', mood: 'worried', text: '...Oh, Gerald.' },
        ] },
        { give: ['last-guess'] },
        { flag: 'gerald-suspect' },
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
      photo: {
        id: 'gerald',
        art: 'photo.gerald-cheek',
        caption: 'Gerald, up close',
        then: [
          { sfx: 'gerald.cheek' },
          { say: [
            { who: 'narrator', text: 'The flash shows a perfect grid of square marks pressed into Gerald’s cheek.' },
            { who: 'tabby', mood: 'smug', text: 'Gerald. Is that a keyboard printed on your face?' },
            { who: 'gerald', mood: 'nervous', text: 'It’s a rash. A word rash. Very common in puzzlers.' },
            { who: 'tabby', mood: 'smug', text: '(thinking) It definitely says QWERTY.' },
          ] },
          { give: ['keyboard-mark'] },
          { flag: 'gerald-suspect' },
        ],
      },
    },
  ],
  exits: [{ to: 'trattoria', label: 'Back to La Dolce Notte', side: 'left', spawn: [1560, 600] }],
};

export const scenes: Record<string, Scene> = {
  [trattoria.id]: trattoria,
  [mallEntrance.id]: mallEntrance,
};

/** Runs after the conversation that sets the 'cliffhanger' flag. */
export const cliffhanger: Action[] = [
  { sfx: 'breaker.clunk', wait: 500 },
  { effect: 'blackout' },
  { flag: 'lights-out' },
  { say: [
    { who: 'narrator', text: 'A clunk, somewhere far off. Every light in the entrance hall dies at once. Total darkness, except the blue glow of Gerald’s screen.' },
    { who: 'gerald', mood: 'nervous', text: '(whispering) That’s the breaker panel. Someone’s in the manager’s office.' },
    { who: 'tabby', mood: 'worried', text: 'You said everyone had gone home.' },
    { who: 'gerald', mood: 'sleepy', text: 'I also said I was awake.' },
  ] },
  { sfx: 'footsteps', wait: 2200 },
  { effect: 'neon' },
  { sfx: 'pan.clatter', wait: 600 },
  { say: [
    { who: 'narrator', text: 'Quick, light footsteps cross the dark hall, heading towards the trattoria. Across the hall, the pink neon of La Dolce Notte flickers... and switches back on. Inside, something clatters, like a pan.' },
    { who: 'tabby', mood: 'worried', text: '(narrating, quietly) The young detective realised this was no longer a simple case of a missed taxi.' },
    { who: 'tabby', mood: 'worried', text: '...Somebody else is in here with us.' },
  ] },
  { effect: 'fade-to-black' },
  { textCard: 'To be continued...', style: 'kitty', sub: 'Locked in at Closing' },
  { end: true },
];
