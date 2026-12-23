import type { Conversation, Scene } from '../engine/types';

// Two rooms from later in the script (the doc's Script tab, scenes 3 and 4):
// Dead Cute, Zoe's emo store, and Freya's sports store. They are contained for
// now: no other room leads here, and nothing here leads out. The chapter screen
// opens them (`rooms` in chapters.ts), and so do ?scene=dead-cute and
// ?scene=sports-store.
//
// To join one up later: give it an exit (and one in the room next door), add the
// doorway in src/ui/stores3d.ts, and drop `contained`.
//
// Lines marked TO WRITE stand in for the parts the script still has as "To decide".

const deadCute: Scene = {
  id: 'dead-cute',
  name: 'Dead Cute',
  contained: true,
  background: 'bg.dead-cute',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [1300, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'Racks of black band shirts, studded belts and stripy arm warmers. In the back corner, a tiny dance floor lights up in squares. Music thumps quietly from behind a DJ deck, where an echidna with a sweeping fringe is bobbing her head.' } },
    { talk: 'zoe' },
  ],
  hotspots: [
    {
      id: 'dj-deck',
      label: 'DJ deck',
      rect: [730, 330, 280, 130],
      look: [{ say: [
        { who: 'tabby', text: 'A playlist called “Sets for when I’m famous”. Track one: “My Heart Is a Locked Shopping Mall”.' },
        { who: 'tabby', mood: 'smug', text: '...That’s a bit on the nose.' },
      ] }],
    },
    {
      id: 'dance-floor',
      label: 'Dance floor',
      rect: [430, 480, 470, 150],
      look: [
        { choice: { options: [
          { label: 'Dance', then: [
            { effect: 'dance-spin' },
            { say: [
              { who: 'narrator', text: 'Tabby does one very serious spin.' },
              { who: 'zoe', mood: 'excited', text: 'YES. Spooky queen.' },
            ] },
          ] },
          { label: 'Don’t dance', then: [{ say: [
            { who: 'tabby', text: 'Detectives don’t dance.' },
            { who: 'zoe', text: 'Detectives can dance a little bit.' },
          ] }] },
        ] } },
      ],
    },
    {
      id: 'clothes-racks',
      label: 'Clothes racks',
      rect: [1080, 330, 230, 240],
      look: [{ say: [
        { who: 'tabby', text: 'Everything is black. Even the price tags are black. How do you read them?' },
        { who: 'zoe', text: 'You don’t. You just feel it.' },
      ] }],
    },
  ],
  characters: [{ character: 'zoe', at: [970, 560], height: 170, facing: 'left', conversation: 'zoe' }],
  exits: [],
};

const sportsStore: Scene = {
  id: 'sports-store',
  name: 'Sports store',
  contained: true,
  background: 'bg.sports-store',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [1300, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'A bright, spotless sports store. Every shoe box is stacked in a perfect pyramid. Every ball sits in its basket with its logo facing forward. Halfway up a ladder, a slender heron in a silk scarf is lining up a box with a ruler.' } },
    { talk: 'freya' },
  ],
  hotspots: [
    {
      id: 'shoe-pyramid',
      label: 'Shoe pyramid',
      rect: [540, 300, 400, 280],
      look: [
        { say: { who: 'tabby', text: 'Four hundred shoe boxes in a perfect pyramid. Not one out of line.' } },
        { choice: { options: [
          { label: 'Nudge one', then: [
            { effect: 'nudge-box' },
            { say: { who: 'narrator', text: 'Freya gasps, flies down and nudges it back.' } },
            { effect: 'straighten-box' },
            { say: { who: 'freya', mood: 'distressed', text: 'Please. I beg you.' } },
          ] },
          { label: 'Leave it', then: [{ say: { who: 'tabby', mood: 'smug', text: 'I’m being so good right now.' } }] },
        ] } },
      ],
    },
    {
      id: 'ladder',
      label: 'Ladder',
      rect: [1020, 300, 130, 260],
      look: [{ say: { who: 'tabby', text: 'A ruler, a spirit level and a little notebook of measurements. This is a lot of maths for a shoe shop.' } }],
    },
  ],
  characters: [{ character: 'freya', at: [1085, 560], height: 205, facing: 'left', conversation: 'freya' }],
  exits: [],
};

const zoe: Conversation = {
  id: 'zoe',
  character: 'zoe',
  intro: [
    { who: 'zoe', mood: 'excited', text: 'OH. Hi! A customer! Hi! Welcome to Dead Cute! Do you like my fringe? I cut it myself. In the dark. Which I think shows.' },
    { who: 'tabby', text: 'It’s... very committed. I’m Tabby. Are you still open?' },
    { who: 'zoe', mood: 'sheepish', text: 'Yeah! Well, kinda. I sort of have to be. I was closing up when everything went clunk. I tried the doors and they wouldn’t budge.' },
    { who: 'zoe', mood: 'excited', text: 'But honestly? Best night ever. There aren’t any naysayers around, I can just blast the tunes.' },
  ],
  introThen: [
    { effect: 'dance-flash' },
    { say: [
      { who: 'narrator', text: 'She spins a dial. The dance floor flashes purple.' },
      { who: 'zoe', text: 'This one’s called Sad Sunday Morning. It’s great for crying on the dancefloor.' },
    ] },
  ],
  greeting: [], // not in the script yet: goes straight to the topics
  cards: [
    {
      id: 'seen-anything',
      label: 'Have you seen anything?',
      lines: [
        { who: 'tabby', text: 'Have you seen anything strange tonight?' },
        { who: 'narrator', text: '[TO WRITE: what Zoe saw]' },
      ],
    },
  ],
  aboutWord: {},
  shrug: [{ who: 'narrator', text: '[TO WRITE: what Zoe says about a clue she knows nothing about]' }],
};

const freya: Conversation = {
  id: 'freya',
  character: 'freya',
  intro: [
    { who: 'freya', text: 'One more millimetre... there. Perfect.' },
    { who: 'narrator', text: 'She notices Tabby and almost drops the ruler.' },
    { who: 'freya', mood: 'startled', text: 'Oh! Goodness. I didn’t hear you. Are you here about the delivery? I’m nearly done. I’ve only got the left shoes to go.' },
    { who: 'tabby', text: 'The left shoes?' },
    { who: 'freya', text: 'The left shoes go on the left. Obviously.' },
    { who: 'tabby', text: 'I’m Tabby. I’m not here about a delivery. The mall’s closed. We’re locked in.' },
    { who: 'freya', mood: 'startled', text: 'Closed? Since when?' },
    { who: 'tabby', text: 'Since about closing time.' },
    { who: 'narrator', text: 'Freya looks around, as if seeing the dark mall for the first time.' },
    { who: 'freya', mood: 'distressed', text: 'Oh dear. Oh, that’s dreadful. I was stacking boxes, and once the boxes are going well, one simply doesn’t look up.' },
    { who: 'freya', text: 'I’m Freya. I do apologise. I’m not usually like this, usually much worse.' },
  ],
  greeting: [], // not in the script yet: goes straight to the topics
  cards: [
    {
      id: 'hiding',
      label: 'What are you hiding?',
      lines: [{ who: 'narrator', text: '[TO WRITE: Freya’s secret]' }],
    },
  ],
  aboutWord: {},
  shrug: [{ who: 'narrator', text: '[TO WRITE: what Freya says about a clue she knows nothing about]' }],
};

export const storeScenes: Record<string, Scene> = { [deadCute.id]: deadCute, [sportsStore.id]: sportsStore };
export const storeConversations: Record<string, Conversation> = { zoe, freya };
