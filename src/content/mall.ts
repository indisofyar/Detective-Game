import type { Action, CharacterPlacement, Condition, Exit, Line, Scene, SceneEvent } from '../engine/types';
import { finale } from './finale';

// The mall's main hall. The story comes through here again and again:
//   Scene 3   the walk to the main entrance: everything is dark and shut
//   Scene 5   the gathering, and then the investigation: the shops are open
//   Scene 14  the night: only JUCE, and later the hallway to Montegro's office
//   Scene 16  the reveal, in the morning (finale.ts)
// Where things stand is in src/ui/mall.ts.

const before: Condition = { notFlags: ['theft'] };
const gathering: Condition = { flags: ['theft'], notFlags: ['investigating'] };
const investigating: Condition = { flags: ['investigating'], notFlags: ['night'] };
const night: Condition = { flags: ['night'], notFlags: ['morning'] };

const justLeave: Line = { who: 'tabby', text: '(thinking) I should probably just leave. The mall’s closed. Let’s head to the main entrance.' };

/** A shop's door: shut on the way to the main entrance, open during the investigation, shut again at night. */
function store(id: string, label: string, side: Exit['side'], shutBefore: Line[] = [justLeave]): Exit[] {
  const door = { to: id, label, side, spawn: [840, 600] as [number, number] };
  return [
    { ...door, when: before, shut: shutBefore },
    { ...door, when: investigating },
    ...nightShut(door),
  ];
}

function nightShut(door: Pick<Exit, 'to' | 'label' | 'side' | 'spawn'>): Exit[] {
  return [
    { ...door, when: { flags: ['night'], notFlags: ['has-juice', 'morning'] }, shut: [{ who: 'tabby', text: '(thinking) Not now. Juice first.' }] },
    { ...door, when: { flags: ['has-juice'], notFlags: ['case-dug', 'morning'] }, shut: [{ who: 'tabby', text: '(thinking) Not now. I’ve got a table full of photos to look at.' }] },
    { ...door, when: { flags: ['case-dug'], notFlags: ['morning'] }, shut: [{ who: 'tabby', text: '(thinking) Not now. There’s a door by Montegro’s office I need to look at.' }] },
  ];
}

const gathered: Action[] = [
  { look: [640, 1150], zoom: 0.62 },
  { wait: 900 },
  { say: [
    { who: 'narrator', text: 'Inside the glass display case hangs a grand gold frame. The frame is empty.' },
    { who: 'montegro', mood: 'sad', text: 'Thank you all for coming. I’m afraid I have terrible news. The Mona Lizard, Leonardo Da Viper’s masterpiece, has been stolen.' },
    { who: 'narrator', text: 'A gasp goes round the group.' },
    { who: 'zoe', mood: 'excited', text: 'No way. That thing was invaluable.' },
    { who: 'freya', mood: 'distressed', text: 'Oh, how ghastly. Who’d take such a beautiful thing?' },
    { who: 'alex', text: 'Who wouldn’t?' },
    { who: 'montegro', text: 'What’s more, the mall’s lockdown has been triggered. We are all locked in until the doors open in the morning.' },
    { who: 'marcus', text: 'So we’re having a sleepover?' },
    { who: 'marcus', mood: 'asleep', text: '...' },
    { who: 'marcus', text: 'Sorry. What?' },
    { who: 'montegro', text: 'Please, everyone, stay calm. If you find anything that might help, bring it to Gerald. He will collect it all for the police report, and the police will take it from there when the doors open.' },
    { who: 'gerald', mood: 'nervous', text: 'Me? Right. Yes. Collecting. I can do collecting.' },
    { who: 'narrator', text: 'Everyone looks at each other. Nobody speaks.' },
    { who: 'tabby', text: 'I’ll help.' },
    { who: 'gerald', text: 'Help with what?' },
    { who: 'tabby', text: 'Finding out who did this. We’re all stuck here till nine anyway. I’m a detective.' },
    { who: 'zoe', text: 'Are you?' },
    { who: 'tabby', mood: 'smug', text: 'Yes I am, and a fine one too.' },
    { who: 'narrator', text: 'The crowd looks on uncertainly, but no one says anything. Montegro eyes the room pensively.' },
    { who: 'montegro', text: 'Well, I for one am happy for you to help. Please help us gather evidence.' },
    { who: 'montegro', text: 'All of you, head in your respective stores and see if you can find anything. There has to be some evidence showing who did this!' },
  ] },
  { effect: 'fade-to-black' },
  { flag: 'investigating' },
  { look: null },
  { wait: 400 },
  { effect: 'fade-from-black' },
];

const events: SceneEvent[] = [
  {
    id: 'hello',
    when: before,
    then: [
      { say: [
        { who: 'tabby', mood: 'worried', text: 'Hello? Anyone?' },
        { who: 'narrator', text: 'Her voice echoes back at her. Somewhere far off, music is thumping.' },
        { who: 'tabby', text: '(thinking) The main entrance is halfway along, opposite the fountain. If I can just get there, I can get a bus home and pretend tonight never happened.' },
      ] },
      { tip: 'Walk along to the main entrance, opposite the fountain. Tap things along the way to look at them.' },
    ],
  },
  { id: 'gathering', when: gathering, cinematic: true, then: gathered },
  { id: 'to-the-library', when: { flags: ['evidence-given'], notFlags: ['night'] }, cinematic: true, then: [{ goto: 'library' }] },
  ...finale,
];

/** Everyone round the case, for the gathering and again for the reveal. */
const crowd = (id: string, when: Condition, who: string[]): CharacterPlacement[] =>
  who.map((character) => ({ character, id: `${character}@${id}`, at: [840, 600], height: 180, when }));

export const mall: Scene = {
  id: 'mall',
  name: 'Starlight Mall',
  background: 'bg.mall-left',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [840, 640],
  events,
  show: {
    'x:rope': before,
    'x:case-dark': before,
    'x:case-smashed': { flags: ['theft'], notFlags: ['finale'] },
    'x:case-restored': { flags: ['finale'] },
  },
  hotspots: [
    // ---- Scene 3
    {
      id: 'directory',
      label: 'Mall directory',
      rect: [0, 0, 1, 1],
      look: [{ say: [
        { who: 'narrator', text: 'A big lit-up map: La Dolce Notte, Dead Cute, DeKittyLon, Koalatronics, BRUSH, JUCE and, opposite the fountain, MAIN ENTRANCE. A sticker in the corner says “YOU ARE HERE (ALONE, PROBABLY)”.' },
        { who: 'tabby', text: 'Opposite the fountain. Easy.' },
      ] }],
    },
    {
      id: 'case-dark',
      label: 'Display case',
      rect: [0, 0, 1, 1],
      when: before,
      look: [{ say: [
        { who: 'narrator', text: 'A velvet rope across the bottom step, and a brass sign: “The Mona Lizard, by Leonardo Da Viper. Proudly presented by Starlight Mall.”' },
        { who: 'tabby', text: 'The painting from the newspaper. It’s up there somewhere, but the steps are roped off. I’ll have to come back and see it when the mall’s actually open.' },
      ] }],
    },
    {
      id: 'fountain',
      label: 'Fountain',
      rect: [0, 0, 1, 1],
      when: before,
      look: [{ say: { who: 'tabby', text: 'Coins, a lot of coins, and what looks like a sock?' } }],
    },
    {
      id: 'bunting',
      label: 'Bunting',
      rect: [0, 0, 1, 1],
      look: [
        { choice: { options: [
          { label: 'Bat a flag', then: [
            { nudge: 'bunting' },
            { say: [
              { who: 'narrator', text: 'Tap. The little flag swings, and swings, and swings.' },
              { who: 'tabby', mood: 'happy', text: 'That was very satisfying.' },
            ] },
          ] },
          { label: 'Leave it', then: [{ say: { who: 'tabby', text: 'Not now. Maybe on the way back.' } }] },
        ] } },
      ],
    },
    {
      id: 'vacuum',
      label: 'Robo vacuum',
      rect: [0, 0, 1, 1],
      when: { notFlags: ['theft', 'vacuum-gone'] },
      look: [
        { say: { who: 'narrator', text: 'A small round robot whirs across the tiles in front of Tabby, stops, and spins in a circle.' } },
        { moment: 'vacuum-zoom' },
        { flag: 'vacuum-gone' },
        { say: { who: 'tabby', mood: 'worried', text: '...Okay then.' } },
      ],
    },
    // ---- Scenes 5 and 8
    {
      id: 'case-smashed',
      label: 'Display case',
      rect: [0, 0, 1, 1],
      when: investigating,
      look: [
        { say: [
          { who: 'tabby', text: 'The glass has been smashed right through. Shards everywhere. Whoever did this wasn’t trying to be sneaky.' },
          { who: 'tabby', text: 'That must be what set off the alarm, and the alarm set off the lockdown. So whoever did this is stuck in here with the rest of us.' },
        ] },
        { give: ['case-smashed'] },
      ],
    },
    {
      id: 'footprints',
      label: 'Footprints',
      rect: [0, 0, 1, 1],
      when: investigating,
      look: [
        { say: { who: 'tabby', text: 'Big, clawed prints. They stop right here, in the middle of the floor. I should photograph these.' } },
        { photo: 'footprints' },
        { give: ['odd-footprints'] },
      ],
    },
    {
      id: 'fountain-basin',
      label: 'Fountain',
      rect: [0, 0, 1, 1],
      when: investigating,
      look: [{ say: { who: 'tabby', text: 'Coins, a lot of coins, and a sock. Nobody knows why there’s a sock.' } }],
    },
    {
      id: 'broken-glass',
      label: 'Broken glass',
      rect: [0, 0, 1, 1],
      when: investigating,
      look: [
        { say: { who: 'narrator', text: 'Shards everywhere. Something brown is caught on a jagged edge.' } },
        { photo: 'feather' },
        { say: [
          { who: 'tabby', text: 'A feather.' },
          { who: 'gerald', mood: 'nervous', text: 'Don’t touch anything! ...You can photograph it, though. Photographing is allowed.' },
        ] },
        { give: ['case-smashed'] },
      ],
    },
    {
      id: 'vacuum-docked',
      label: 'Robo vacuum',
      rect: [0, 0, 1, 1],
      when: { flags: ['investigating'], notFlags: ['morning'] },
      look: [{ photo: 'robo-vacuum' }, { say: { who: 'tabby', text: 'Green scuffs on the bumper.' } }],
    },
    {
      id: 'mop-bucket',
      label: 'Mop bucket',
      rect: [0, 0, 1, 1],
      when: investigating,
      look: [{ say: [
        { who: 'tabby', text: 'A mop bucket called Ophelia.' },
        { who: 'alex', text: 'She’s been through a lot.' },
      ] }],
    },
    // ---- Just to poke at: not in the script
    {
      id: 'bench',
      label: 'Bench',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ say: { who: 'tabby', text: 'A good bench for a long wait.' } }],
    },
    {
      id: 'bin',
      label: 'Bin',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ say: { who: 'tabby', text: 'One banana peel. Not suspicious. Not yet.' } }],
    },
    {
      id: 'palm',
      label: 'Palm',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ sfx: 'palm' }, { say: { who: 'tabby', text: 'Also plastic. Gerald must be so proud.' } }],
    },
  ],
  characters: [
    { character: 'alex', at: [980, 560], height: 176, facing: 'left', when: investigating, conversation: 'alex' },
    { character: 'gerald', at: [840, 560], height: 198, when: investigating, conversation: 'gerald-case' },
    ...crowd('gathering', gathering, ['gerald', 'zoe', 'freya', 'marcus', 'alex', 'alvin', 'montegro']),
    ...crowd('reveal', { flags: ['morning'] }, ['gerald', 'zoe', 'freya', 'alex', 'alvin']),
    ...crowd('reveal', { flags: ['morning'], notFlags: ['arrested'] }, ['marcus']),
    ...crowd('reveal', { flags: ['morning'], notFlags: ['arrested', 'boat-taken'] }, ['montegro']),
    ...crowd('no-boat', { flags: ['boat-taken'], notFlags: ['arrested'] }, ['montegro']),
    { character: 'officers', at: [840, 600], height: 200, when: { flags: ['police'], notFlags: ['arrested'] } },
    { character: 'bea', at: [840, 600], height: 170, when: { flags: ['bea-back'] } },
  ],
  exits: [
    { to: 'trattoria', label: 'La Dolce Notte', side: 'left', spawn: [1560, 600], when: { notFlags: ['night'] } },
    ...nightShut({ to: 'trattoria', label: 'La Dolce Notte', side: 'left', spawn: [1560, 600] }),
    ...store('dead-cute', 'Dead Cute', 'left', [{ who: 'tabby', text: 'Someone’s still here. Good to know.' }, justLeave]),
    ...store('sports-store', 'DeKittyLon', 'left'),
    ...store('security-room', 'Security room', 'left'),
    ...store('brush', 'BRUSH', 'right'),
    ...store('janitor-closet', 'Supply closet', 'right'),
    ...store('techcrazee', 'Koalatronics', 'right'),
    { to: 'juce', label: 'JUCE', side: 'right', spawn: [840, 600], when: before, shut: [justLeave] },
    { to: 'juce', label: 'JUCE', side: 'right', spawn: [840, 600], when: investigating, shut: [{ who: 'tabby', text: 'Closed for the night, with the lights still on. So this is where Zoe and Alvin had their smoothies.' }] },
    { to: 'juce', label: 'JUCE', side: 'right', spawn: [840, 600], when: night },
    { to: 'library', label: 'Library', side: 'right', spawn: [840, 600], when: { notFlags: ['night'] }, shut: [{ who: 'tabby', text: 'The mall’s little library. It’s closed.' }] },
    { to: 'library', label: 'Library', side: 'right', spawn: [840, 600], when: night, shut: [{ who: 'tabby', text: '(thinking) Let them sleep.' }] },
    { to: 'luxe-hallway', label: 'Montegro’s office', side: 'right', spawn: [840, 600], when: before, shut: [justLeave] },
    { to: 'luxe-hallway', label: 'Montegro’s office', side: 'right', spawn: [840, 600], when: investigating },
    ...nightShut({ to: 'luxe-hallway', label: 'Montegro’s office', side: 'right', spawn: [840, 600] }).slice(0, 2),
    { to: 'luxe-hallway', label: 'Montegro’s hallway', side: 'right', spawn: [840, 600], when: { flags: ['case-dug'], notFlags: ['morning'] } },
    { to: 'mall-entrance', label: 'Main entrance', side: 'right', front: true, spawn: [200, 640], when: { notFlags: ['night'] } },
    ...nightShut({ to: 'mall-entrance', label: 'Main entrance', side: 'right', spawn: [200, 640] }).map((e) => ({ ...e, front: true })),
  ],
};
