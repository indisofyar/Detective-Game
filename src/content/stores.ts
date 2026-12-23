import type { Conversation, Exit, Scene } from '../engine/types';

// Every room off the main mall area (the doc's Script tab, scenes 3 and 4, and the
// Rooms list in its Story outline). Tabby walks into them from the mall, and the
// chapter screen opens each on its own (`rooms` in chapters.ts), as does ?scene=<id>:
// that is what `contained` marks. The doorways are in the paintings, floors in
// src/ui/store-floors.ts and furniture in src/ui/stores3d.ts.
//
// No store has its name on its walls: those go outside, by the entrance.

/** The way back out. A room on the left half of the mall has its doorway on its right, and the other way round. */
const toMall = (side: Exit['side']): Exit => ({ to: 'mall', label: 'Mall', side, spawn: [840, 640] });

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
  exits: [toMall('right')],
};

const sportsStore: Scene = {
  id: 'sports-store',
  name: 'DeKittyLon',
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
  exits: [toMall('right')],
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
        { who: 'zoe', text: 'Strange? Nah. Me and Alvin from the art store got smoothies, and then he sort of... wandered off. And vanished.' },
        { who: 'tabby', text: 'Vanished?' },
        { who: 'zoe', mood: 'sheepish', text: 'I found him again later! But he couldn’t remember where he’d been. Not even a bit.' },
        { who: 'zoe', text: 'Which is so relatable. But also kind of weird?' },
      ],
    },
    {
      id: 'smoothies',
      label: 'The smoothies',
      lines: [
        { who: 'tabby', text: 'How were the smoothies?' },
        { who: 'zoe', mood: 'excited', text: 'So good. Mine was black. I don’t know what was in it and I didn’t ask.' },
        { who: 'zoe', text: 'Alvin had his usual. He yawned the whole way through it, which was rude, because I was telling him about my album.' },
      ],
    },
  ],
  aboutWord: {},
  shrug: [{ who: 'zoe', text: 'No idea. But it would make a great song title.' }],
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
      lines: [
        { who: 'tabby', text: 'You keep looking at the door. What are you hiding?' },
        { who: 'freya', mood: 'startled', text: 'Hiding? Me? I alphabetise my secrets, darling. I don’t hide them.' },
        { who: 'freya', mood: 'distressed', text: 'Oh, very well. Around nine I heard something near the painting. A soft whirring.' },
        { who: 'tabby', text: 'A whirring?' },
        { who: 'freya', mood: 'distressed', text: 'I’ve been meaning to tell Marcus. But I thought I was only being fussy. People do say I’m fussy.' },
        { who: 'tabby', mood: 'happy', text: 'It’s not fussy. It’s evidence.' },
      ],
    },
    {
      id: 'alvin',
      label: 'Alvin',
      lines: [
        { who: 'tabby', text: 'Do you know Alvin, from the art store?' },
        { who: 'freya', text: 'Know him? We used to run that store together. He did the poetry and I did the shelves.' },
        { who: 'freya', text: 'He and Montegro were at school together, you know. Alvin was terribly popular.' },
        { who: 'tabby', text: 'And Montegro?' },
        { who: 'freya', text: 'Montegro was... punctual.' },
      ],
    },
  ],
  aboutWord: {},
  shrug: [{ who: 'freya', text: 'I’m afraid I couldn’t say. Could you hold it a little straighter, please?' }],
};

// ------------------------------------------------------------------ the scenes

const brush: Scene = {
  id: 'brush',
  name: 'BRUSH',
  contained: true,
  background: 'bg.brush',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [400, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'An art store with paint on everything, including the floor. An alligator with round glasses is looking at a canvas as if it might say something first.' } },
    { talk: 'alvin' },
  ],
  hotspots: [
    {
      id: 'alvin-computer',
      label: 'Alvin’s computer',
      rect: [1050, 300, 150, 120],
      look: [{ say: [
        { who: 'tabby', text: 'He’s left it on. Last search: “how to steal a painting quietly”.' },
        { who: 'tabby', mood: 'worried', text: 'Huh. That’s either very bad, or very bad at being sneaky.' },
      ] }],
    },
    {
      id: 'easel',
      label: 'Easel',
      rect: [660, 260, 160, 220],
      look: [{ say: [
        { who: 'tabby', text: 'It’s called “Untitled, Because I Was Interrupted”.' },
        { who: 'alvin', mood: 'dreamy', text: 'It’s about being interrupted.' },
      ] }],
    },
    {
      id: 'paint-shelf',
      label: 'Paint shelf',
      rect: [1150, 130, 250, 180],
      look: [{ say: { who: 'tabby', text: 'Four greens: Moss, Regret, Tuesday and Green.' } }],
    },
  ],
  characters: [{ character: 'alvin', at: [900, 560], height: 205, facing: 'left', conversation: 'alvin' }],
  exits: [toMall('left')],
};

const techcrazee: Scene = {
  id: 'techcrazee',
  name: 'TechCrazee',
  contained: true,
  background: 'bg.techcrazee',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [400, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'Cables hang from the ceiling and every gadget is humming a slightly different note. A koala in goggles is soldering something that was working perfectly well before.' } },
    { talk: 'marcus' },
  ],
  hotspots: [
    {
      id: 'workbench',
      label: 'Workbench',
      rect: [1150, 380, 300, 220],
      look: [{ say: [
        { who: 'tabby', text: 'A circuit board with a face drawn on it. The label says “Kevin”.' },
        { who: 'marcus', text: 'Don’t touch Kevin. Kevin’s resting.' },
      ] }],
    },
    {
      id: 'robo-vacuum',
      label: 'Robo vacuum',
      rect: [480, 440, 220, 120],
      look: [{ say: [
        { who: 'tabby', text: 'A robo vacuum. It’s bumping into my boot. Now it’s backing up. Now it’s bumping into my boot again.' },
        { who: 'tabby', text: 'It’s quite strong, for a vacuum.' },
      ] }],
    },
    {
      id: 'old-tvs',
      label: 'Old TVs',
      rect: [1090, 260, 380, 150],
      look: [{ say: { who: 'tabby', text: 'All of these are older than me, and one of them is on. It isn’t plugged in.' } }],
    },
  ],
  characters: [{ character: 'marcus', at: [1050, 580], height: 165, facing: 'left', conversation: 'marcus' }],
  exits: [toMall('left')],
};

const juce: Scene = {
  id: 'juce',
  name: 'JUCE',
  contained: true,
  background: 'bg.juce',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [500, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'A smoothie bar with a floor like half an orange. There’s nobody behind the counter, just a big robot arm holding a smoothie very carefully. A tablet on the bar lights up and smiles.' } },
    { talk: 'juce-robot' },
  ],
  hotspots: [
    {
      id: 'juice-arm',
      label: 'Robot arm',
      rect: [900, 200, 220, 200],
      look: [{ say: [
        { who: 'tabby', text: 'It’s taller than me, and it hasn’t spilled a drop.' },
        { who: 'juce-robot', mood: 'delighted', text: 'THAT IS MY ARM. I ONLY NEED THE ONE.' },
      ] }],
    },
    {
      id: 'blenders',
      label: 'Blenders',
      rect: [760, 380, 180, 110],
      look: [{ say: { who: 'tabby', text: 'Two blenders. One pink, one green. The green one smells like a garden that’s trying to put me to sleep.' } }],
    },
    {
      id: 'fruit-jars',
      label: 'Jars',
      rect: [1220, 200, 260, 150],
      look: [{ say: [
        { who: 'tabby', text: 'Strawberry, mango, kiwi, dragonfruit, and one that just says “Purple”.' },
        { who: 'juce-robot', mood: 'delighted', text: 'PURPLE IS OUR BESTSELLER.' },
      ] }],
    },
  ],
  characters: [{ character: 'juce-robot', at: [930, 560], height: 70, facing: 'right', conversation: 'juce-robot' }],
  exits: [toMall('left')],
};

const janitorCloset: Scene = {
  id: 'janitor-closet',
  name: 'Janitor’s closet',
  contained: true,
  background: 'bg.janitor-closet',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [600, 620],
  onFirstEnter: [
    { say: { who: 'tabby', text: 'A supply closet. One light bulb, no windows, and a strong smell of lemon.' } },
  ],
  hotspots: [
    {
      id: 'smudge',
      label: 'Smudge on the wall',
      rect: [900, 290, 120, 110],
      look: [{ say: [
        { who: 'tabby', text: 'There’s a big smudge on the back wall. Dust, and... is that sweat?' },
        { who: 'tabby', text: 'As if somebody leaned here for a long time. Somebody quite large.' },
        { who: 'tabby', mood: 'smug', text: 'Who takes a nap in a closet? I can’t judge. I took one under a table.' },
      ] }],
    },
    {
      id: 'mop-bucket',
      label: 'Mop bucket',
      rect: [800, 500, 130, 110],
      look: [{ say: { who: 'tabby', text: 'Somebody has written “To mop, or not to mop” round the rim. In very neat handwriting.' } }],
    },
    {
      id: 'boxes',
      label: 'Boxes',
      rect: [1100, 440, 140, 150],
      look: [{ say: { who: 'tabby', text: 'Toilet paper. Enough to last the whole mall until spring.' } }],
    },
    {
      id: 'closet-floor',
      label: 'Marks on the floor',
      rect: [600, 560, 160, 80],
      look: [{ say: [
        { who: 'tabby', text: 'Two thin tracks in the dust, coming in from the door and going straight back out.' },
        { who: 'tabby', text: 'Small wheels. Not the bucket’s, those are wider.' },
      ] }],
    },
  ],
  characters: [],
  exits: [toMall('left')],
};

const luxe: Scene = {
  id: 'luxe',
  name: 'LUXE',
  contained: true,
  background: 'bg.luxe',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [450, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'The manager’s office. Everything is polished, everything matches, and nothing is out of place. A tall owl in beautiful robes looks up from a very small boat.' } },
    { talk: 'montegro' },
  ],
  hotspots: [
    {
      id: 'luxe-desk',
      label: 'Desk',
      rect: [700, 430, 330, 190],
      look: [{ say: [
        { who: 'tabby', text: 'A lamp, a boat, and not one piece of paper.' },
        { who: 'tabby', text: 'Who runs a whole mall without any paper?' },
      ] }],
    },
    {
      id: 'model-boats',
      label: 'Model boats',
      rect: [1100, 250, 330, 160],
      look: [{ say: [
        { who: 'tabby', text: 'Three model boats, and not a speck of dust on any of them.' },
        { who: 'montegro', text: 'Please don’t breathe on the rigging.' },
      ] }],
    },
    {
      id: 'round-window',
      label: 'Round window',
      rect: [660, 130, 330, 240],
      look: [{ say: { who: 'tabby', text: 'A round window, like on a ship. Even the moon looks expensive from in here.' } }],
    },
    {
      id: 'armchair',
      label: 'Armchair',
      rect: [1250, 440, 170, 180],
      look: [{ say: { who: 'tabby', mood: 'happy', text: 'I’d like to be reading Nancy Mew in that chair. With a cocoa. Forever.' } }],
    },
  ],
  characters: [{ character: 'montegro', at: [980, 560], height: 205, facing: 'right', conversation: 'montegro' }],
  exits: [{ to: 'luxe-hallway', label: 'Hallway', side: 'left', spawn: [840, 640] }],
};

// What's behind the mall's small, plain door: shabby at the mall's end, grand at
// the manager's. Its lines are first drafts, not from the script.
const luxeHallway: Scene = {
  id: 'luxe-hallway',
  name: 'Back hallway',
  background: 'bg.luxe-hallway',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [450, 600],
  onFirstEnter: [
    { say: [
      { who: 'tabby', text: 'So that’s what the small door is hiding. A very long hallway.' },
      { who: 'tabby', mood: 'smug', text: 'Shabby at my end, velvet at the other. Somebody only decorated the half they look at.' },
    ] },
  ],
  hotspots: [
    {
      id: 'notice-board',
      label: 'Notice board',
      rect: [470, 210, 130, 120],
      look: [{ say: { who: 'tabby', text: 'Old staff rotas, and a stern note about who keeps eating whose yoghurt.' } }],
    },
    {
      id: 'fuse-cupboard',
      label: 'Cupboard',
      rect: [680, 265, 100, 215],
      look: [{ say: { who: 'tabby', text: 'Locked. It’s humming to itself, the way fuse boxes do.' } }],
    },
    {
      id: 'boat-picture',
      label: 'Boat picture',
      rect: [857, 205, 110, 118],
      look: [{ say: { who: 'tabby', text: 'A small boat on a flat sea. Somebody finds this very relaxing.' } }],
    },
    {
      id: 'owl-portrait',
      label: 'Portrait',
      rect: [1047, 196, 132, 141],
      look: [{ say: [
        { who: 'tabby', text: 'An owl in splendid robes. The manager, I’d guess.' },
        { who: 'tabby', mood: 'worried', text: 'The eyes follow you. All the way down the carpet.' },
      ] }],
    },
  ],
  characters: [],
  exits: [toMall('left'), { to: 'luxe', label: 'Grand doors', side: 'right', spawn: [840, 640] }],
};

const securityRoom: Scene = {
  id: 'security-room',
  name: 'Security room',
  contained: true,
  background: 'bg.security-room',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [1250, 600],
  onFirstEnter: [
    { say: { who: 'tabby', text: 'The security room. Eight screens, and nobody watching a single one of them.' } },
  ],
  hotspots: [
    {
      id: 'screens',
      label: 'Screens',
      rect: [210, 150, 770, 270],
      look: [{ say: [
        { who: 'tabby', text: 'Seven empty corridors and one screen full of fuzz.' },
        { who: 'tabby', text: 'If anybody walked past tonight, these saw it. Even if Gerald didn’t.' },
      ] }],
    },
    {
      id: 'guard-desk',
      label: 'Gerald’s desk',
      rect: [470, 430, 320, 170],
      look: [{ say: [
        { who: 'tabby', text: 'A half-finished Wordwheel. He’s got “NAP”, “PAN” and, for some reason, “PANTS”.' },
        { who: 'tabby', text: 'There’s no S in this puzzle, Gerald.' },
      ] }],
    },
    {
      id: 'cork-board',
      label: 'Cork board',
      rect: [1020, 220, 190, 120],
      look: [{ say: { who: 'tabby', text: 'The night guard rota. Monday: Gerald. Tuesday: Gerald. Wednesday: Gerald, with a little sad face.' } }],
    },
    {
      id: 'guard-chair',
      label: 'Chair',
      rect: [980, 440, 120, 160],
      look: [{ say: { who: 'tabby', text: 'It’s got a perfect basset-hound-shaped dent in it.' } }],
    },
  ],
  characters: [],
  exits: [toMall('right')],
};

// ----------------------------------------------------------- the conversations

const alvin: Conversation = {
  id: 'alvin',
  character: 'alvin',
  intro: [
    { who: 'alvin', mood: 'dreamy', text: 'Don’t mind me. I’m listening to the blue.' },
    { who: 'tabby', text: 'What’s it saying?' },
    { who: 'alvin', text: 'Mostly “more white”. I’m Alvin. Welcome to my store.' },
    { who: 'tabby', text: 'Tabby. I got locked in. I think we all did.' },
    { who: 'alvin', text: 'Ah. I wondered why it had gone so quiet. I thought it was just my mood.' },
  ],
  greeting: [{ who: 'alvin', text: 'Back again. Like a tide, but in a coat.' }],
  cards: [
    {
      id: 'nine-oclock',
      label: 'Where were you at nine?',
      lines: [
        { who: 'tabby', text: 'Where were you at nine o’clock?' },
        { who: 'alvin', text: 'I had a smoothie with Zoe. And after that...' },
        { who: 'alvin', mood: 'worried', text: 'After that there’s a gap. Like a painting someone’s taken off the wall. I can see the pale square where it was.' },
        { who: 'tabby', text: 'And then?' },
        { who: 'alvin', mood: 'worried', text: 'And then it was ten, and my back was dusty.' },
      ],
    },
    {
      id: 'painting',
      label: 'The Moaning Lizard',
      lines: [
        { who: 'tabby', text: 'What do you think of the Moaning Lizard?' },
        { who: 'alvin', mood: 'dreamy', text: 'I eat my lunch in front of her every day. She looks the way a Monday feels.' },
        { who: 'alvin', text: 'I’d never want her for myself. Who would I complain to about owning her?' },
      ],
    },
  ],
  aboutWord: {},
  shrug: [{ who: 'alvin', mood: 'dreamy', text: 'I’ve nothing to say about it. But I might paint it.' }],
};

const marcus: Conversation = {
  id: 'marcus',
  character: 'marcus',
  intro: [
    { who: 'marcus', mood: 'thrilled', text: 'Perfect timing! Hold this wire. No, not that one. NOT that one.' },
    { who: 'tabby', mood: 'worried', text: 'What happens with that one?' },
    { who: 'marcus', text: 'Your fur goes sort of outwards. I’m Marcus! What can I fix for you?' },
    { who: 'tabby', text: 'I’m Tabby. Can you fix the front doors? We’re locked in till nine.' },
    { who: 'marcus', text: 'Those? They’re from the eighties. You can’t fix the eighties.' },
  ],
  greeting: [{ who: 'marcus', text: 'Hey, Tabby! Mind the wires. All of them.' }],
  cards: [
    {
      id: 'vacuum',
      label: 'The robo vacuum',
      lines: [
        { who: 'tabby', text: 'What’s going on with the robo vacuum?' },
        { who: 'marcus', mood: 'suspicious', text: 'You’ve noticed. Good. It’s been acting up for weeks. Zooming round the mall on its own.' },
        { who: 'tabby', text: 'Is it broken?' },
        { who: 'marcus', mood: 'suspicious', text: 'I’ve had it apart three times. There’s nothing wrong with it. That’s what scares me.' },
      ],
    },
    {
      id: 'nine-oclock',
      label: 'Where were you at nine?',
      lines: [
        { who: 'tabby', text: 'Where were you at nine o’clock?' },
        { who: 'marcus', text: 'Right here at the bench. What day is it?' },
        { who: 'tabby', text: 'The 23rd.' },
        { who: 'marcus', mood: 'thrilled', text: 'Of DECEMBER?!' },
      ],
    },
  ],
  aboutWord: {},
  shrug: [{ who: 'marcus', text: 'Does it have a battery? No? Then I can’t help you.' }],
};

const juceRobot: Conversation = {
  id: 'juce-robot',
  character: 'juce-robot',
  intro: [
    { who: 'juce-robot', mood: 'delighted', text: 'WELCOME TO JUCE. YOU LOOK THIRSTY. EVERYONE LOOKS THIRSTY.' },
    { who: 'tabby', text: 'You’re open? It’s the middle of the night.' },
    { who: 'juce-robot', text: 'WE ARE OPEN 24 HOURS A DAY, 7 DAYS A WEEK. WE NEVER CLOSE.' },
    { who: 'juce-robot', text: 'I HAVE ASKED.' },
  ],
  greeting: [{ who: 'juce-robot', mood: 'delighted', text: 'WELCOME BACK, RETURNING THIRSTY PERSON.' }],
  cards: [
    {
      id: 'orders',
      label: 'Tonight’s orders',
      lines: [
        { who: 'tabby', text: 'Who’s been in tonight?' },
        { who: 'juce-robot', text: 'TWO SMOOTHIES. ONE ECHIDNA. ONE ALLIGATOR.' },
        { who: 'juce-robot', text: 'ONE EXTRA INGREDIENT. NOT ON THE MENU.' },
        { who: 'tabby', text: 'Not on the menu? Who asked for it?' },
        { who: 'juce-robot', mood: 'glitching', text: 'IT WAS ADDED BY... BY... BZZT. HAVE A FRUITY DAY.' },
        { who: 'tabby', mood: 'smug', text: 'Well, that’s not suspicious at all.' },
      ],
    },
    {
      id: 'smoothie',
      label: 'One smoothie, please',
      lines: [
        { who: 'tabby', text: 'Could I get a smoothie?' },
        { who: 'juce-robot', mood: 'delighted', text: 'CERTAINLY. THAT WILL BE FOURTEEN DOLLARS.' },
        { who: 'tabby', mood: 'worried', text: 'I’m suddenly not thirsty.' },
      ],
    },
  ],
  aboutWord: {},
  shrug: [{ who: 'juce-robot', text: 'THAT IS NOT A FRUIT.' }],
};

const montegro: Conversation = {
  id: 'montegro',
  character: 'montegro',
  intro: [
    { who: 'montegro', mood: 'surprised', text: 'Oh. Forgive me. I don’t get many visitors, and I had just glued the mast.' },
    { who: 'tabby', text: 'Sorry. I’m Tabby. Is this your office?' },
    { who: 'montegro', text: 'It was my parents’, as was the mall. I’m Montegro. I look after it now, as best I can.' },
  ],
  greeting: [{ who: 'montegro', text: 'Do come in. Slowly, if you would. The glue is still wet.' }],
  cards: [
    {
      id: 'painting',
      label: 'The Moaning Lizard',
      lines: [
        { who: 'tabby', text: 'Tell me about the painting.' },
        { who: 'montegro', mood: 'sad', text: 'My parents brought the Moaning Lizard here themselves. People came from everywhere to see her. I can’t believe she’s gone.' },
        { who: 'tabby', text: 'Could anybody have taken it?' },
        { who: 'montegro', text: 'I don’t see how. She sits in a locked glass case. It only opens with a pin code, and that’s kept in the security room.' },
        { who: 'tabby', text: 'So whoever took it had the code.' },
        { who: 'montegro', mood: 'sad', text: 'I’m afraid so. It’s a dreadful thing to think about one’s own mall.' },
      ],
    },
    {
      id: 'boats',
      label: 'The boats',
      lines: [
        { who: 'tabby', text: 'You really like boats.' },
        { who: 'montegro', text: 'This one is the Santa Maria. Three hundred and twelve pieces. A boat only asks that you be patient with it.' },
        { who: 'tabby', text: 'Do you ever go out on a real one?' },
        { who: 'montegro', mood: 'surprised', text: 'Goodness, no. I get dreadfully seasick.' },
      ],
    },
    {
      id: 'alvin',
      label: 'Alvin',
      lines: [
        { who: 'tabby', text: 'Do you know Alvin, from the art store?' },
        { who: 'montegro', text: 'We were at school together. Everybody knew Alvin.' },
        { who: 'montegro', text: 'I don’t suppose he’d remember me.' },
      ],
    },
  ],
  aboutWord: {},
  shrug: [{ who: 'montegro', text: 'I’m afraid that means nothing to me. I’m sorry. I do wish I were more use.' }],
};

// Alex mops the main corridor, so he stands in the mall itself, not in one of these rooms.
const alex: Conversation = {
  id: 'alex',
  character: 'alex',
  intro: [
    { who: 'alex', mood: 'performing', text: 'To mop, or not to mop! That is the question!' },
    { who: 'tabby', text: 'I think you’ve got to mop. You’re the janitor.' },
    { who: 'alex', text: 'You’re not wrong. I’m Alex. That was Will Snakespeare. The bit about mopping was me.' },
  ],
  greeting: [{ who: 'alex', mood: 'performing', text: 'Shall I compare thee to a freshly mopped floor? Mind out, it’s slippery.' }],
  cards: [
    {
      id: 'footprints',
      when: { flags: ['painting-stolen'] }, // not in the game yet
      label: 'The footprints',
      lines: [
        { who: 'tabby', text: 'What do you make of the footprints by the painting?' },
        { who: 'alex', text: 'I know footprints. I’ve mopped up thousands. And those are wrong.' },
        { who: 'alex', mood: 'worried', text: 'They stop. Right in the middle of the floor. Nobody just stops.' },
        { who: 'alex', mood: 'worried', text: 'And they’re headed the wrong way. There’s nothing over there. Not even a bin.' },
      ],
    },
    {
      id: 'books',
      label: 'What are you reading?',
      lines: [
        { who: 'tabby', text: 'Is that a book in your pocket?' },
        { who: 'alex', text: 'Franz Catfka. A fellow wakes up one morning and he’s turned into a person.' },
        { who: 'tabby', mood: 'worried', text: 'That’s horrible.' },
        { who: 'alex', text: 'I know. No tail or anything.' },
      ],
    },
  ],
  aboutWord: {},
  shrug: [{ who: 'alex', text: 'Couldn’t tell you. If it’s not on the floor, I don’t see it.' }],
};

const rooms = [deadCute, sportsStore, brush, techcrazee, juce, janitorCloset, luxe, luxeHallway, securityRoom];
export const storeScenes: Record<string, Scene> = Object.fromEntries(rooms.map((s) => [s.id, s]));
export const storeConversations: Record<string, Conversation> = { zoe, freya, alvin, marcus, 'juce-robot': juceRobot, montegro, alex };
