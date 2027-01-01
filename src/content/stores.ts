import type { Conversation, Exit, Line, Scene } from '../engine/types';

// Every room off the main hall. Tabby walks into them from the hall, and the
// chapter screen opens most of them on their own (`rooms` in chapters.ts), as does
// ?scene=<id>: that is what `contained` marks. The doorways are in the paintings,
// floors in src/ui/store-floors.ts and furniture in src/ui/stores3d.ts.
//
// Hotspots marked quiet are just to poke at: they aren't in the script and have no star.

/** The way back out. A room on the left half of the mall has its doorway on its right, and the other way round. */
const toMall = (side: Exit['side']): Exit => ({ to: 'mall', label: 'Mall', side, spawn: [840, 640] });
const room = { width: 1697, floor: { top: 505, bottom: 700 } };
const rect: [number, number, number, number] = [0, 0, 1, 1];

// ------------------------------------------------------------------ Scene 6: Dead Cute

const deadCute: Scene = {
  ...room,
  id: 'dead-cute',
  name: 'Dead Cute',
  contained: true,
  background: 'bg.dead-cute',
  spawn: [1300, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'Racks of black band shirts, studded belts and stripy arm warmers. Music thumps quietly from the DJ deck. Zoe is back behind it, lifting each record and peering underneath, very slowly, as if evidence might be hiding there.' } },
    { talk: 'zoe' },
  ],
  hotspots: [
    {
      id: 'dj-deck',
      label: 'DJ deck',
      rect,
      look: [{ say: [
        { who: 'tabby', text: 'A playlist called “Sets for when I’m famous”. Track one: “My Heart Is a Locked Shopping Mall”.' },
        { who: 'tabby', mood: 'smug', text: '...That’s a bit on the nose.' },
      ] }],
    },
    {
      id: 'zoe-phone',
      label: 'Zoe’s phone',
      rect,
      look: [
        { say: { who: 'narrator', text: 'The last message, from Alvin at 8:50 pm: “smoothie? x”' } },
        { photo: 'zoe-phone' },
        { say: [
          { who: 'zoe', text: 'See? So sweet. He never messages first.' },
          { who: 'zoe', mood: 'excited', text: 'Marcus fixed my cracked screen last week. Works better than ever now.' },
        ] },
      ],
    },
    {
      id: 'dance-floor',
      label: 'Dance floor',
      rect,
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
      rect,
      look: [{ say: [
        { who: 'tabby', text: 'Everything is black. Even the price tags are black. How do you read them?' },
        { who: 'zoe', text: 'You don’t. You just feel it.' },
      ] }],
    },
  ],
  characters: [{ character: 'zoe', at: [970, 560], height: 170, facing: 'left', conversation: 'zoe' }],
  exits: [toMall('right')],
};

const zoe: Conversation = {
  id: 'zoe',
  character: 'zoe',
  intro: [
    { who: 'zoe', mood: 'excited', text: 'Oh, hey, Tabby! I’m searching my store, like Montegro said. So far I’ve found three guitar picks and a very old lollipop.' },
    { who: 'tabby', text: 'That’s... a start. Can I chat to you?' },
    { who: 'zoe', text: 'Totally. Honestly? Being locked in isn’t so bad. There aren’t any grumps around, I can just blast the tunes. I’ve been meaning to work on my DJ sets for ages.' },
  ],
  introThen: [
    { effect: 'dance-flash' },
    { say: [
      { who: 'narrator', text: 'She spins a dial. The dance floor flashes purple.' },
      { who: 'zoe', mood: 'excited', text: 'This one’s called Sad Sunday Morning. It’s great for crying on the dancefloor.' },
    ] },
  ],
  greeting: [],
  cards: [
    {
      id: 'where',
      label: 'Where were you at the time of the incident?',
      lines: [
        { who: 'tabby', text: 'Where were you at the time of the incident?' },
        { who: 'zoe', text: 'At JUCE, getting smoothies with Alvin. He messaged me around nine, “smoothie? x”, which was sweet, because he never messages first.' },
        { who: 'zoe', mood: 'sheepish', text: 'Then halfway through his smoothie he went all droopy and wandered off. Just... vanished.' },
        { who: 'tabby', text: 'Vanished?' },
        { who: 'zoe', mood: 'sheepish', text: 'When I found him later, he couldn’t remember where he’d been. Not even a little bit. Kind of suspicious, right?' },
      ],
      then: [{ give: ['smoothies'] }],
    },
    {
      id: 'alvin',
      label: 'How well do you know Alvin?',
      when: { played: ['zoe:where'] },
      lines: [
        { who: 'tabby', text: 'How well do you know Alvin?' },
        { who: 'zoe', mood: 'excited', text: 'He reads his poems at my open mic nights. Sad ones, about Tuesdays. Everyone cries. It’s beautiful.' },
        { who: 'zoe', text: 'He’s the gentlest alligator in the world. He gets upset if he steps on a leaf. I just can’t see him stealing anything.' },
      ],
      then: [{ give: ['zoe-vouches'] }],
    },
  ],
  aboutWord: {
    'alvin-forgot': [{ lines: [{ who: 'zoe', text: 'I asked him what we’d talked about and he said “smoothies?”, it’s like he was guessing.' }] }],
    alligator: [{ lines: [{ who: 'zoe', text: 'Big, green, tail. I know how it looks. But Alvin’s a big ol’ softie, there’s no way it’s him.' }] }],
  },
  shrug: [{ who: 'zoe', text: 'No idea. But it would make a great song title.' }],
};

// ------------------------------------------------------------------ Scene 7: DeKittyLon

const sportsStore: Scene = {
  ...room,
  id: 'sports-store',
  name: 'DeKittyLon',
  contained: true,
  background: 'bg.sports-store',
  spawn: [1300, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'A bright, spotless sports store. Every ball sits in its basket with its logo facing forward. Freya is meant to be searching for clues, but she has got distracted halfway up a ladder, lining up a shoe box with a ruler.' } },
    { talk: 'freya' },
  ],
  hotspots: [
    {
      id: 'shoe-pyramid',
      label: 'Shoe pyramid',
      rect,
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
      rect,
      look: [{ say: { who: 'tabby', text: 'A ruler, a spirit level and a little notebook of measurements. This is a lot of maths for a shoe shop.' } }],
    },
    {
      id: 'scarf',
      label: 'Freya’s scarf',
      rect,
      look: [{ say: [
        { who: 'tabby', text: 'Real silk. Hand-rolled edges. Fancy.' },
        { who: 'freya', text: 'When you work hard, you should have nice things.' },
      ] }],
    },
  ],
  characters: [{ character: 'freya', at: [1085, 560], height: 205, facing: 'left', conversation: 'freya' }],
  exits: [toMall('right')],
};

const freya: Conversation = {
  id: 'freya',
  character: 'freya',
  intro: [
    { who: 'freya', text: 'One more millimetre... there. Perfect.' },
    { who: 'narrator', text: 'She notices Tabby and almost drops the ruler.' },
    { who: 'freya', mood: 'startled', text: 'Oh! Goodness, you gave me a fright. I was looking for evidence, like Montegro asked, but this box was completely misaligned. I just had to fix it.' },
    { who: 'tabby', text: 'Makes sense. Did you find anything?' },
    { who: 'freya', text: 'Nothing out of place really... It’s so unbelievable, first the lock-in, now this.' },
    { who: 'tabby', text: 'It’s been quite a night.' },
    { who: 'freya', mood: 'distressed', text: 'It has. Locked in a mall with a thief on the loose, I shan’t sleep a wink.' },
    { who: 'tabby', text: 'Don’t worry. We’ll find out who did it.' },
    { who: 'narrator', text: 'She glances towards the centre of the mall, then quickly looks away and straightens her scarf.' },
  ],
  greeting: [],
  cards: [
    {
      id: 'where',
      label: 'Where were you at the time of the incident?',
      lines: [
        { who: 'tabby', text: 'Where were you at the time of the incident?' },
        { who: 'freya', text: 'Right here, stacking. I did pop out to the stockroom by the fountain at about nine, for more boxes.' },
      ],
    },
    {
      id: 'noticed',
      label: 'Did you notice anything around then?',
      lines: [
        { who: 'tabby', text: 'Did you notice anything around the time of the incident?' },
        { who: 'narrator', text: 'Freya smooths her scarf. Then she smooths it again.' },
        { who: 'freya', mood: 'startled', text: 'It’s nothing. It’s probably nothing.' },
        { who: 'tabby', text: 'Probably?' },
        { who: 'freya', mood: 'distressed', text: 'Well, Around nine o’clock I was fetching more boxes, and I heard something near the painting. A soft whirring. Like a little motor.' },
        { who: 'freya', mood: 'distressed', text: 'I wanted to tell Marcus, he knows about machines. But I didn’t want to make a fuss. I’m always making a fuss.' },
        { who: 'freya', mood: 'distressed', text: 'And now everyone thinks it might be Alvin. He’s an old friend, we used to run BRUSH together. I didn’t want to say anything that might get him into more trouble.' },
      ],
      then: [{ give: ['whirring'] }],
    },
  ],
  aboutWord: {
    whirring: [{ lines: [{ who: 'freya', text: 'It was quiet, and it sounded like it was moving along the floor. I was too nervous to go and look.' }] }],
    'repair-ticket': [{ lines: [{ who: 'freya', mood: 'startled', text: 'It drives off on its own? The robots really are taking over.' }] }],
    alligator: [{ lines: [{ who: 'freya', mood: 'distressed', text: 'Oh dear. It does look like Alvin. But he’d never do this.' }] }],
  },
  shrug: [{ who: 'freya', text: 'I’m afraid I couldn’t say. Could you hold it a little straighter, please?' }],
};

// ------------------------------------------------------------------ Scene 8: Montegro's office

const luxe: Scene = {
  ...room,
  id: 'luxe',
  name: 'Montegro’s office',
  contained: true,
  background: 'bg.luxe',
  spawn: [450, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'The office is spotless. Not a pen out of place. Model boats line every shelf. Montegro sits at his desk, turning a big model galleon over in his feathers.' } },
    { talk: 'montegro' },
  ],
  hotspots: [
    {
      id: 'model-boat',
      label: 'Model boat',
      rect,
      look: [
        { say: { who: 'montegro', text: 'The Santa Maria. Three hundred and twelve pieces. I was working on her right here when it happened. I had just glued the mast.' } },
        { give: ['model-boat'] },
      ],
    },
    {
      id: 'luxe-desk',
      label: 'Desk',
      rect,
      look: [{ say: { who: 'tabby', text: '(thinking) That’s a very, very clean desk.' } }],
    },
    {
      id: 'model-boats',
      label: 'Shelf of boats',
      quiet: true,
      rect,
      look: [{ say: [
        { who: 'tabby', text: 'Not a speck of dust on any of them.' },
        { who: 'montegro', text: 'Please don’t breathe on the rigging.' },
      ] }],
    },
    {
      id: 'round-window',
      label: 'Round window',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', text: 'A round window, like on a ship. Even the moon looks expensive from in here.' } }],
    },
    {
      id: 'armchair',
      label: 'Armchair',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', mood: 'happy', text: 'I’d like to be reading Nancy Mew in that chair. With a cocoa. Forever.' } }],
    },
  ],
  characters: [{ character: 'montegro', at: [980, 560], height: 182, facing: 'right', conversation: 'montegro' }],
  exits: [{ to: 'luxe-hallway', label: 'Hallway', side: 'left', spawn: [840, 640] }],
};

const montegro: Conversation = {
  id: 'montegro',
  character: 'montegro',
  intro: [
    { who: 'montegro', text: 'Ah. Our detective. Thank you for stepping forward. Not many would, at this hour.' },
    { who: 'tabby', text: 'Somebody had to. We’re all stuck in here anyway.' },
    { who: 'montegro', text: 'We’re lucky to have you. You should know what you’re looking for. My parents built Starlight Mall, and when they passed it on to me, the Mona Lizard came with it. They hung it in that case themselves.' },
    { who: 'narrator', text: 'He looks out through the glass door, towards the empty case. His voice wobbles, just a little.' },
    { who: 'montegro', mood: 'sad', text: 'It has been our star attraction ever since. I can’t imagine the mall without it. I couldn’t bear to stand out there and look at it any longer.' },
    { who: 'tabby', text: 'I’m so sorry. Let’s work to get it back to you.' },
    { who: 'montegro', text: 'Yes, let’s. Thank you.' },
  ],
  greeting: [{ who: 'montegro', text: 'Do come in. Slowly, if you would. The glue is still wet.' }],
  cards: [
    {
      id: 'where',
      label: 'Where were you at the time of the incident?',
      lines: [
        { who: 'tabby', text: 'Where were you at the time of the incident?' },
        { who: 'montegro', text: 'In here, working on my model boat. I didn’t hear a thing until I came out and saw the case.' },
        { who: 'tabby', text: 'Can anyone vouch for you?' },
        { who: 'montegro', text: 'Marcus can, I believe. He saw me go in earlier.' },
      ],
      then: [{ give: ['model-boat'] }],
    },
    {
      id: 'feather',
      label: 'The feather',
      when: { photos: ['feather'] },
      lines: [
        { who: 'tabby', text: 'I found a feather caught in the broken glass.' },
        { who: 'montegro', mood: 'surprised', text: 'Pigeons. They get in through the skylights. Dreadful creatures.' },
      ],
    },
  ],
  aboutWord: {
    alligator: [{ lines: [{ who: 'montegro', mood: 'sad', text: 'How dreadful. I would hate to point a wing at anyone. But there’s only one alligator in the building.' }] }],
    school: [{ lines: [{ who: 'montegro', text: 'A very long time ago. One loses touch.' }] }],
    'rent-up': [{ lines: [{ who: 'montegro', text: 'Improvements take time. And money. Mostly money.' }] }],
    'm-key': [{ lines: [{ who: 'montegro', text: '(He looks at it a moment too long.) M? For “mops”, I should think.' }] }],
    'boarding-pass': [{ lines: [{ who: 'montegro', text: 'Somebody has a holiday planned. How careless of them to drop it.' }] }],
  },
  shrug: [{ who: 'montegro', text: 'I’m afraid that means nothing to me. I’m sorry. I do wish I were more use.' }],
};

// ------------------------------------------------------------------ Scene 9: BRUSH

const brush: Scene = {
  ...room,
  id: 'brush',
  name: 'BRUSH',
  contained: true,
  background: 'bg.brush',
  spawn: [400, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'A cosy shop full of easels, paint tubes and half-finished canvases. Poems are pinned up between the paintings. An alligator in round glasses is by the computer, very calm, very still.' } },
    { talk: 'alvin' },
  ],
  hotspots: [
    {
      id: 'alvin-computer',
      label: 'Alvin’s computer',
      rect,
      look: [
        { say: { who: 'narrator', text: 'A folder on the desktop, simply called “reference”. Inside: close-up photos of the Mona Lizard’s display case from every angle, and a map of the mall with every camera marked.' } },
        { photo: 'alvin-computer' },
        { say: [
          { who: 'tabby', text: 'Artists need reference, I suppose. But why would a painter need to know where the cameras are?' },
          { who: 'narrator', text: 'In small print under the folder: “Last opened 9:05 pm.”' },
        ] },
        { give: ['painting-files'] },
      ],
    },
    {
      id: 'alvin-phone',
      label: 'Alvin’s phone',
      rect,
      look: [
        { say: { who: 'narrator', text: 'A message from Zoe at 8:50 pm: “smoothie? x”' } },
        { photo: 'alvin-phone' },
        { say: { who: 'alvin', text: 'Marcus updated it for me on Monday. I don’t understand phones. They don’t understand me either.' } },
      ],
    },
    {
      id: 'alvin-jacket',
      label: 'Alvin’s jacket',
      rect,
      look: [
        { say: { who: 'narrator', text: 'Dusty, with a pointy purple leaf stuck to the sleeve.' } },
        { photo: 'alvin-jacket' },
        { say: [
          { who: 'tabby', text: 'Been gardening?' },
          { who: 'alvin', text: 'I don’t garden. Plants don’t like me.' },
        ] },
      ],
    },
    {
      id: 'poems',
      label: 'Poems',
      rect,
      look: [{ say: [
        { who: 'tabby', text: '“Ode to a Quiet Tuesday.” “Ode to Another Quiet Tuesday.”' },
        { who: 'alvin', mood: 'dreamy', text: 'I like Tuesdays.' },
      ] }],
    },
    {
      id: 'easel',
      label: 'Easel',
      quiet: true,
      rect,
      look: [{ say: [
        { who: 'tabby', text: 'It’s called “Untitled, Because I Was Interrupted”.' },
        { who: 'alvin', mood: 'dreamy', text: 'It’s about being interrupted.' },
      ] }],
    },
    {
      id: 'paint-shelf',
      label: 'Paint shelf',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', text: 'Four greens: Moss, Regret, Tuesday and Green.' } }],
    },
  ],
  characters: [{ character: 'alvin', at: [900, 560], height: 205, facing: 'left', conversation: 'alvin' }],
  exits: [toMall('left')],
};

const alvin: Conversation = {
  id: 'alvin',
  character: 'alvin',
  intro: [
    { who: 'alvin', text: 'Good evening. You must be the detective. Word travels fast in a locked mall.' },
    { who: 'tabby', text: 'I’m Tabby. Can I ask you a few questions?' },
    { who: 'alvin', text: 'Of course. Ask whatever you like. I have nothing to hide. I just don’t have many answers.' },
  ],
  greeting: [],
  cards: [
    {
      id: 'where',
      label: 'Where were you at the time of the incident?',
      lines: [
        { who: 'tabby', text: 'Where were you at the time of the incident?' },
        { who: 'alvin', mood: 'worried', text: 'That’s the strange part. Zoe messaged me out of the blue, asking if I wanted a smoothie. I remember getting one with her at JUCE. Then... nothing. The next thing I knew, I was walking back here with dust on my jacket.' },
        { who: 'alvin', mood: 'dreamy', text: 'It’s like a page has been torn out of my diary.' },
        { who: 'tabby', text: 'Seems a little suspicious.' },
      ],
      then: [{ give: ['alvin-forgot'] }],
    },
    {
      id: 'how-long',
      label: 'How long have you been at Starlight Mall?',
      lines: [
        { who: 'tabby', text: 'How long have you been at Starlight Mall?' },
        { who: 'alvin', text: 'Five years, since I opened BRUSH. I knew Montegro from school and he was kind to me, helped me get set up initially. But nowadays he hardly says a word to me.' },
      ],
      then: [{ give: ['school'] }],
    },
  ],
  aboutWord: {
    'alvin-forgot': [{ lines: [{ who: 'alvin', mood: 'worried', text: 'I keep reaching for it, and there’s nothing there. It would make a good poem. A short one.' }] }],
    smoothies: [{ lines: [{ who: 'alvin', text: 'Mango, I think. It tasted a little bit purple.' }] }],
    alligator: [{ lines: [{ who: 'alvin', mood: 'worried', text: 'That does look like me. I’d like to tell you it wasn’t. I just can’t remember.' }] }],
    'painting-files': [{ lines: [{ who: 'alvin', text: 'I don’t remember taking those. I don’t usually need photos. I just look at a thing until it gets sad.' }] }],
    'zoe-vouches': [{ lines: [{ who: 'alvin', text: 'She said that? (He takes off his glasses and cleans them.) I’ll have to write her a happier poem.' }] }],
  },
  shrug: [{ who: 'alvin', mood: 'dreamy', text: 'I’ve nothing to say about it. But I might paint it.' }],
};

// ------------------------------------------------------------------ Scene 10: the security room

const securityRoom: Scene = {
  ...room,
  id: 'security-room',
  name: 'Security room',
  contained: true,
  background: 'bg.security-room',
  spawn: [1250, 600],
  onFirstEnter: [
    { say: { who: 'tabby', text: '(thinking) If anything saw what happened at nine, it’s these screens.' } },
  ],
  hotspots: [
    {
      id: 'screens',
      label: 'Camera screens',
      rect,
      look: [
        { sfx: 'keypad.press', wait: 300 },
        { say: [
          { who: 'narrator', text: 'Tabby scrolls the footage back. 8:55... 8:58... 9:02 pm. A large green figure with a long tail smashes the glass, lifts the Mona Lizard out of its case and waddles off screen.' },
          { who: 'tabby', text: 'A big green figure. With a tail. I’d better get a picture of this for Gerald.' },
        ] },
        { photo: 'security-still' },
        { say: { who: 'tabby', text: 'There’s something shiny under the tail. Probably just the lighting.' } },
        { give: ['alligator', 'nine-oh-two'] },
      ],
    },
    {
      id: 'guard-chair',
      label: 'Gerald’s chair',
      rect,
      look: [{ say: { who: 'tabby', text: 'The dent is exactly Gerald-shaped. Years of hard work went into that dent.' } }],
    },
    {
      id: 'guard-desk',
      label: 'Wordwheel printout',
      rect,
      look: [
        { sfx: 'paper' },
        { say: [
          { who: 'narrator', text: 'A Wordwheel puzzle, printed out and covered in crossings-out. In the corner, in pen: “Started 9:10 pm. STILL STUCK.”' },
          { who: 'tabby', text: 'So Gerald was seeing off the last shoppers at nine, then sat down to this. Nobody was watching the screens when it happened.' },
        ] },
        { give: ['gerald-away'] },
      ],
    },
    {
      id: 'cork-board',
      label: 'Cork board',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', text: 'The night guard rota. Monday: Gerald. Tuesday: Gerald. Wednesday: Gerald, with a little sad face.' } }],
    },
  ],
  characters: [],
  exits: [toMall('right')],
};

// ------------------------------------------------------------------ Scene 11: Koalatronics

const techcrazee: Scene = {
  ...room,
  id: 'techcrazee',
  name: 'Koalatronics',
  contained: true,
  background: 'bg.techcrazee',
  spawn: [400, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'A cluttered electronics shop. Wires hang from the ceiling, and half-built gadgets blink on every shelf. A koala in goggles has a soldering iron in one hand and a circuit board in the other. He is fast asleep.' } },
    { talk: 'marcus' },
  ],
  hotspots: [
    {
      id: 'toaster',
      label: 'Singing toaster',
      rect,
      look: [
        { choice: { options: [
          { label: 'Press the button', then: [
            { nudge: 'toaster' },
            { say: [
              { who: 'narrator', text: 'The toaster sings one line of an opera, then pops out a slice of bread.' },
              { who: 'tabby', mood: 'smug', text: 'Dramatic.' },
            ] },
          ] },
          { label: 'Leave it', then: [{ say: { who: 'marcus', text: 'Probably for the best. It only knows one song.' } }] },
        ] } },
      ],
    },
    {
      id: 'workbench',
      label: 'Workbench',
      rect,
      look: [{ say: { who: 'tabby', text: 'Remote controls, a lot of remote controls. And a sticky note: “WAKE UP, MARCUS.”' } }],
    },
    {
      id: 'repair-ticket',
      label: 'Repair ticket',
      rect,
      look: [
        { sfx: 'paper' },
        { say: [
          { who: 'narrator', text: 'A repair ticket in Marcus’s scrawly handwriting: “ROBO VACUUM, mall property. Fault: drives off on its own late at night. Goes places it shouldn’t. Doesn’t respond to its own remote???”' },
          { who: 'tabby', text: 'The mall’s cleaning robot, driving about on its own. And not listening to its own remote. So whose remote is it listening to?' },
          { who: 'marcus', mood: 'asleep', text: '...Told you. Weeks now. Or I dreamt it. One of the two.' },
        ] },
        { give: ['repair-ticket'] },
      ],
    },
    {
      id: 'old-tvs',
      label: 'Old TVs',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', text: 'All of these are older than me, and one of them is on. It isn’t plugged in.' } }],
    },
  ],
  characters: [{ character: 'marcus', at: [1050, 580], height: 165, facing: 'left', conversation: 'marcus' }],
  exits: [toMall('left')],
};

const marcus: Conversation = {
  id: 'marcus',
  character: 'marcus',
  intro: [
    { who: 'tabby', text: 'Hello?' },
    { who: 'marcus', mood: 'asleep', text: '...' },
    { who: 'tabby', mood: 'worried', text: 'HELLO?' },
    { who: 'marcus', mood: 'thrilled', text: 'Resistor! The answer’s a resistor. Oh. Hi. I’m Marcus. Was I asleep?' },
    { who: 'tabby', text: 'A bit. I’m Tabby. I’m looking into the stolen painting.' },
    { who: 'marcus', text: 'Terrible business. I’ve been here all evening, fixing... (he yawns) ...fixing this...' },
    { who: 'marcus', mood: 'asleep', text: '...' },
    { who: 'marcus', text: '...a toaster that sings. Sorry. Where was I?' },
  ],
  greeting: [],
  cards: [
    {
      id: 'where',
      label: 'Where were you at the time of the incident?',
      lines: [
        { who: 'tabby', text: 'Where were you at the time of the incident?' },
        { who: 'marcus', text: 'Here, fixing the singing toaster. I think. I might have had a little nap in the middle.' },
        { who: 'tabby', text: 'Can anyone vouch for you?' },
        { who: 'marcus', text: 'The security footage should show where I am. I also have this photo I took at the time of the theft, of my singing toaster.' },
      ],
      then: [
        { photo: 'toaster' },
        { say: { who: 'tabby', text: '...That is a very nice toaster.' } },
        { give: ['singing-toaster'] },
      ],
    },
    {
      id: 'montegro',
      label: 'Did you see Montegro go into his office?',
      when: { played: ['montegro:where'] },
      lines: [
        { who: 'tabby', text: 'Did you see Montegro go into his office?' },
        { who: 'marcus', text: 'Montegro? Oh. Yes. Definitely. Just before nine. He waved. (He yawns.) Very friendly wave.' },
      ],
    },
    {
      id: 'strange',
      label: 'Anything strange lately?',
      lines: [
        { who: 'tabby', text: 'Anything strange lately?' },
        { who: 'marcus', text: 'Strange? Not really. It’s the same as it ever was around here.' },
        { who: 'tabby', text: 'And how is it usually?' },
        { who: 'marcus', text: 'Well it’s ok, there can just be a bit of tension between the different store owners.' },
      ],
    },
    {
      id: 'issues',
      label: 'What sort of issues are there between them?',
      when: { played: ['marcus:strange'] },
      lines: [
        { who: 'tabby', text: 'What sort of issues are there between the different store owners?' },
        { who: 'marcus', text: 'Oh, the usual. Freya says Zoe’s music makes her shoe boxes wobble. Zoe says DeKittyLon is “aggressively beige”.' },
        { who: 'marcus', text: 'But mostly everyone’s grumpy about the rent. It’s gone up twice this year. Montegro says it’s for “improvements”.' },
        { who: 'tabby', text: 'What improvements?' },
        { who: 'marcus', mood: 'suspicious', text: 'That’s the thing. The escalator’s been broken since March. Half the fountain lights don’t work. And I fixed the mall’s security cameras in the summer, and I’m still waiting to be paid. (He yawns.) Nobody’s seen any improvements. Except the painting, I suppose.' },
      ],
      then: [{ give: ['rent-up'] }],
    },
  ],
  aboutWord: {
    whirring: [{ lines: [{ who: 'marcus', mood: 'suspicious', text: '(For a second he looks wide awake.) Lots of things whir. Fridges. Fans. (He yawns.) Me.' }] }],
    'repair-ticket': [{ lines: [{ who: 'marcus', text: 'Funny little fault, that. I wouldn’t read too much into it.' }] }],
  },
  shrug: [{ who: 'marcus', text: 'Does it have a battery? No? Then I can’t help you.' }],
};

// ------------------------------------------------------------------ Scene 12: Alex, who mops the hall outside, and the supply closet

/** What Alex makes of the footprints, asked about or shown. */
const readsFootprints: Line[] = [
  { who: 'narrator', text: 'Alex leans on his mop and studies the photo for a long time.' },
  { who: 'alex', text: 'When you mop floors as long as I have, you learn to read footprints like books. These are a very strange book.' },
  { who: 'alex', mood: 'worried', text: 'Every print is perfectly crisp and pressed in evenly. No scuffed heel, no dragged toe.' },
  { who: 'alex', mood: 'worried', text: 'They’re all exactly the same distance apart, too. And look. They stop dead in the middle of the floor, pointing away from the painting.' },
];

const alex: Conversation = {
  id: 'alex',
  character: 'alex',
  intro: [
    { who: 'narrator', text: 'A green tree frog in janitor’s overalls swishes a mop in slow, elegant figures of eight. The floor smells of lemons.' },
    { who: 'alex', mood: 'performing', text: '“Something is rotten in the state of Starlight Mall.” Snakespeare. More or less.' },
    { who: 'tabby', text: 'Hi. I’m Tabby.' },
    { who: 'alex', text: 'Alex. Mind the wet floor. I spend all night making floors shiny, and everybody walks on them anyway.' },
  ],
  greeting: [],
  cards: [
    {
      id: 'where',
      label: 'Where were you at the time of the incident?',
      lines: [
        { who: 'tabby', text: 'Where were you at the time of the incident?' },
        { who: 'alex', text: 'On my rounds. I mopped the entrance foyer around nine, while Gerald was shooing the last shoppers out, then I went off down the far end of the mall. You can tell by how shiny it is down there. Nothing happens on my floors without me knowing. Every scuff, every print.' },
      ],
    },
    {
      id: 'footprints',
      label: 'The footprints',
      when: { played: ['alex:where'], photos: ['footprints'] },
      lines: readsFootprints,
      then: [{ give: ['stamped-footprints'] }],
    },
    {
      id: 'anything-else',
      label: 'Anything else?',
      lines: [
        { who: 'tabby', text: 'Anything else?' },
        { who: 'alex', text: 'Funny you should ask. Found these in the bin by the fountain on my last round. No idea whose they are.' },
        { who: 'narrator', text: 'He hands her a crumpled boarding pass and a small brass key on a ribbon.' },
      ],
      then: [
        { photo: 'boarding-pass' },
        { say: [
          { who: 'tabby', text: 'A flight at 11 am on the 18th. And a little key with an “M” on it.' },
          { who: 'alex', text: 'Lost property, I expect. People leave all sorts behind in a mall.' },
        ] },
        { give: ['boarding-pass', 'm-key'] },
      ],
    },
  ],
  aboutWord: {
    'odd-footprints': [{ lines: readsFootprints, then: [{ give: ['stamped-footprints'] }] }],
    'm-key': [{ lines: [{ who: 'alex', text: 'Doesn’t fit any of my cupboards. I tried them all.' }] }],
    closet: [{ lines: [{ who: 'alex', text: 'My mops were in height order this morning. They are not in height order now.' }] }],
  },
  shrug: [{ who: 'alex', text: 'Couldn’t tell you. If it’s not on the floor, I don’t see it.' }],
};

const janitorCloset: Scene = {
  ...room,
  id: 'janitor-closet',
  name: 'Supply closet',
  contained: true,
  background: 'bg.janitor-closet',
  spawn: [600, 620],
  hotspots: [
    {
      id: 'smudge',
      label: 'Smudge on the wall',
      rect,
      look: [
        { say: { who: 'narrator', text: 'Mops and buckets. A big smudge in the dust on the back wall, and little wheel tracks leading up to the door.' } },
        { photo: 'supply-closet' },
        { say: { who: 'alex', text: '(from outside) Someone’s been napping in my closet. Again.' } },
        { give: ['closet'] },
      ],
    },
    {
      id: 'closet-floor',
      label: 'Marks on the floor',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', text: 'Two thin tracks in the dust. Small wheels. Not the bucket’s, those are wider.' } }],
    },
    {
      id: 'mop-bucket',
      label: 'Mop bucket',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', text: 'Somebody has written “To mop, or not to mop” round the rim. In very neat handwriting.' } }],
    },
    {
      id: 'boxes',
      label: 'Boxes',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', text: 'Toilet paper. Enough to last the whole mall until spring.' } }],
    },
  ],
  characters: [],
  exits: [toMall('left')],
};

// ------------------------------------------------------------------ Scene 14: JUCE

const juce: Scene = {
  ...room,
  id: 'juce',
  name: 'JUCE',
  contained: true,
  background: 'bg.juce',
  spawn: [500, 600],
  onFirstEnter: [
    { say: { who: 'narrator', text: 'A bright little smoothie bar, closed for the night with its lights still on. Two empty cups sit where Zoe and Alvin left them. An ordering iPad stands on the counter.' } },
  ],
  hotspots: [
    {
      id: 'ipad',
      label: 'Ordering iPad',
      rect,
      when: { notFlags: ['has-juice'] },
      look: [
        { choice: {
          options: ['Mango Tango', 'Berry Nice', 'Kale Me Maybe'].map((label) => ({ label, then: [] })),
        } },
        { sfx: 'keypad.press', wait: 300 },
        { say: { who: 'narrator', text: 'Tabby taps her order, takes the matching jug from the fridge behind the counter and pours herself a cup.' } },
        { sfx: 'glass.clink' },
        { say: { who: 'tabby', mood: 'happy', text: 'Yum, this is just what I needed.' } },
        { flag: 'has-juice' },
      ],
    },
    {
      id: 'chalkboard',
      label: 'Sign by the till',
      rect,
      look: [{ say: [
        { who: 'narrator', text: '“Juice of the day: Mango Tango! Two-for-one on Tuesdays. Please put your cups back on the counter. Love, the JUCE team x”' },
        { who: 'tabby', text: 'Mango Tango. I’d have picked that if I’d seen it first.' },
      ] }],
    },
    {
      id: 'table-empty',
      label: 'Table',
      quiet: true,
      rect,
      when: { notFlags: ['has-juice'] },
      look: [{ say: { who: 'tabby', text: 'A good table for thinking at. Juice first, though.' } }],
    },
    {
      id: 'table',
      label: 'Table',
      rect,
      when: { flags: ['has-juice'], notFlags: ['case-dug'] },
      look: [
        { say: { who: 'narrator', text: 'Tabby sits down with her juice and spreads every photo out across the table.' } },
        { tip: 'Drag two photos together to connect them. Each right pair unlocks a new thought.' },
        { board: true },
      ],
    },
    {
      id: 'blenders',
      label: 'Blenders',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', text: 'Two blenders. One pink, one green. Both very clean.' } }],
    },
    {
      id: 'fruit-jars',
      label: 'Jars',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', text: 'Strawberry, mango, kiwi, dragonfruit, and one that just says “Purple”.' } }],
    },
  ],
  events: [
    {
      id: 'all-paired',
      when: { solved: ['pair:drowsamba', 'pair:messages', 'pair:closet', 'pair:planted', 'pair:laptop', 'pair:robe', 'pair:flight'], notFlags: ['case-dug'] },
      then: [
        { flag: 'case-dug' },
        { say: { who: 'tabby', text: '(thinking) Feathers. A lovely robe. A key with an M on it. And only one door in this mall that needs a key like that.' } },
        { sfx: 'exit.unlock' },
        { tip: 'The hallway outside Montegro’s office is open.' },
      ],
    },
  ],
  characters: [],
  exits: [toMall('left')],
};

// ------------------------------------------------------------------ Scene 15: the hallway outside Montegro's office

const luxeHallway: Scene = {
  ...room,
  id: 'luxe-hallway',
  name: 'Montegro’s hallway',
  background: 'bg.luxe-hallway',
  spawn: [450, 600],
  events: [
    {
      id: 'something-crooked',
      when: { flags: ['case-dug'] },
      then: [{ say: { who: 'tabby', text: '(thinking) Everything in this hallway is perfect. Except that.' } }],
    },
  ],
  hotspots: [
    {
      id: 'crooked-panel',
      label: 'Crooked panel',
      rect,
      when: { flags: ['case-dug'] },
      look: [
        { nudge: 'crooked-panel' },
        { say: { who: 'narrator', text: 'Behind the panel: a small brass keyhole.' } },
        { present: { prompt: 'What fits a small brass keyhole?', answer: ['m-key'], hint: 'Alex found it in the bin by the fountain.' } },
        { sfx: 'exit.unlock', wait: 500 },
        { say: { who: 'narrator', text: 'Click. The panel swings open onto a tiny secret room.' } },
        { closeUp: 'secret-room' },
        { wait: 700 },
        { say: [
          { who: 'narrator', text: 'An alligator costume hangs on a hook, with brown feathers caught in the zip. Beside it: a remote control labelled VACUUM, a packet of Drowsamba, and an insurance claim for the Mona Lizard, filled in and dated 16th October. The day before it was stolen.' },
          { who: 'tabby', mood: 'smug', text: 'Hello, you.' },
        ] },
        { give: ['secret-room'] },
        { closeUp: null },
        { say: [
          { who: 'narrator', text: 'She looks at the clock on her phone. 8:30 am.' },
          { who: 'tabby', text: 'I think I know what happened.' },
        ] },
        { flag: 'morning' },
        { goto: 'mall' },
      ],
    },
    {
      id: 'boat-cases',
      label: 'Model boats',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', text: 'Little boats in little glass cases. Dusted this morning, by the look of them.' } }],
    },
    {
      id: 'owl-portrait',
      label: 'Portrait',
      quiet: true,
      rect,
      look: [{ say: { who: 'tabby', mood: 'worried', text: 'Montegro, in splendid robes. The eyes follow you. All the way down the carpet.' } }],
    },
  ],
  characters: [],
  exits: [
    toMall('left'),
    { to: 'luxe', label: 'Montegro’s office', side: 'right', spawn: [840, 640], when: { notFlags: ['night'] } },
    { to: 'luxe', label: 'Montegro’s office', side: 'right', spawn: [840, 640], when: { flags: ['night'] }, shut: [{ who: 'tabby', text: '(thinking) Locked. It’s not the office I’m after, anyway.' }] },
  ],
};

const rooms = [deadCute, sportsStore, brush, techcrazee, juce, janitorCloset, luxe, luxeHallway, securityRoom];
export const storeScenes: Record<string, Scene> = Object.fromEntries(rooms.map((s) => [s.id, s]));
export const storeConversations: Record<string, Conversation> = { zoe, freya, alvin, marcus, montegro, alex };
