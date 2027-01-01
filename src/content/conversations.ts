import type { Condition, Conversation } from '../engine/types';
import { EVIDENCE } from './quests';
import { storeConversations } from './stores';

// Card conversations. Each character has:
//   intro     - the first time you talk
//   greeting  - every time after
//   cards     - topics Tabby can bring up (some appear only once a condition holds)
//   introEnds - true if they wave Tabby away after the intro, before any cards
//   aboutWord - replies when Tabby shows them a word from her notebook
//   shrug     - what they say about any other word
//
// Speakers: 'tabby', 'narrator', or a character id. `mood` picks the portrait.

// Gerald, night security, cares more about Wordwheel, the daily word puzzle,
// than about anything going on in the mall.

const doors = [
  { who: 'gerald', text: 'They’re old things, from the 80s. Someone tripped the protocol that puts them on lock. Probably a pigeon sneezed near an alarm out in the hall.' },
  { who: 'gerald', text: 'It’s an old quirk, nothing to worry about. The failsafe should kick in around 9AM and we’ll be out of here.' },
];
const wordwheel = [{ who: 'gerald', text: 'The daily word puzzle. Today’s is a stinker.' }];

/** Scene 4, at his desk by the shutters. */
const gerald: Conversation = {
  id: 'gerald',
  character: 'gerald',
  intro: [
    { who: 'gerald', mood: 'sleepy', text: 'Five letters. Starts with S. “A long, deep rest.” Snore? No. Sleep? Tried sleep...' },
    { who: 'narrator', text: 'He notices Tabby and nearly falls off his chair.' },
    { who: 'gerald', mood: 'nervous', text: 'Customer! We’re closed. Very closed. How did you get in?' },
    { who: 'tabby', text: 'I never left. I woke up in the Italian restaurant, under a table.' },
    { who: 'gerald', text: 'Now why would you do that? Sleeping under a table. Don’t you know about beds?' },
    { who: 'tabby', mood: 'worried', text: 'I didn’t mean to. I’m not even sure how I got there. Can you let me out, please?' },
    { who: 'gerald', text: 'Well I would, but the doors are jammed. I can’t get out myself.' },
    { who: 'tabby', mood: 'worried', text: 'What? What do you mean, the doors are jammed?' },
    ...doors,
    { who: 'tabby', mood: 'worried', text: 'What am I supposed to do till then?' },
    { who: 'gerald', text: 'Beats me. Now excuse me, I’ve got to get back to my Wordwheel.' },
    { who: 'tabby', text: 'Wordwheel?' },
    ...wordwheel,
    { who: 'tabby', mood: 'worried', text: 'Well, that’s incredibly unhelpful' },
  ],
  introEnds: true,
  greeting: [{ who: 'gerald', mood: 'sleepy', text: 'Five letters. Starts with S...' }],
  cards: [
    {
      id: 'doors',
      label: 'The jammed doors',
      lines: [
        { who: 'tabby', text: 'Is there really no other way out?' },
        { who: 'gerald', text: 'Nope that’s the only one. Don’t worry about it, 9AM will roll around soon enough.' },
        { who: 'gerald', text: 'The panel’s right there beside the doors if you want to check yourself.' },
      ],
    },
    {
      id: 'wordwheel',
      label: 'Wordwheel?',
      lines: [
        { who: 'tabby', text: 'How’s the Wordwheel going?' },
        { who: 'gerald', text: 'I’ve got the S. I feel very good about the S.' },
        { who: 'tabby', text: 'Slumber?' },
        { who: 'gerald', text: '(He counts on his paws.) That’s seven letters. It has to be five.' },
        { who: 'tabby', text: '(sigh)' },
      ],
    },
  ],
  aboutWord: { lockdown: [{ lines: [{ who: 'gerald', text: 'Lockdown - a fancy word for stuck.' }] }] },
  shrug: [{ who: 'gerald', text: 'Hmm. How many letters is it?' }],
};

const everyoneAsked = ['zoe', 'freya', 'montegro', 'gerald-case', 'alvin', 'marcus', 'alex'].map((w) => `${w}:where`);
const allEvidence: Condition = {
  played: everyoneAsked,
  photos: EVIDENCE.flatMap((e) => e.done.photos ?? []),
  words: EVIDENCE.flatMap((e) => e.done.words ?? []),
};

/** Scenes 8 and 13, guarding the crime scene. */
const geraldCase: Conversation = {
  id: 'gerald-case',
  character: 'gerald',
  intro: [
    { who: 'narrator', text: 'Gerald paces round the case with his tablet, guarding the crime scene. Every so often he sneaks a go at the Wordwheel.' },
  ],
  greeting: [],
  cards: [
    {
      id: 'evidence',
      label: 'I’ve got the evidence',
      when: allEvidence,
      lines: [
        { who: 'narrator', text: 'Tabby hands her notebook to Gerald. He reads it, very slowly, moving his lips.' },
        { who: 'gerald', text: 'Alligator on camera. Footprints. Files on his computer. Can’t remember where he was. That’s it, then. I think we’ve got our man.' },
        { who: 'gerald', text: 'Let’s bring everyone to the library.' },
      ],
      then: [{ flag: 'evidence-given' }, { leave: true }],
    },
    {
      id: 'where',
      label: 'Where were you at the time of the incident?',
      lines: [
        { who: 'tabby', text: 'Where were you at the time of the incident?' },
        { who: 'gerald', text: 'I was at the mall’s entrance. Ushering the last customers out of the building.' },
        { who: 'tabby', text: 'Can anyone vouch for you?' },
        { who: 'gerald', text: 'I think Alex would have spotted me.' },
      ],
    },
  ],
  aboutWord: {
    'gerald-away': [{ lines: [{ who: 'gerald', mood: 'nervous', text: 'Ah. You found that. I was only going to do one clue. That was at ten past nine.' }] }],
    alligator: [{ lines: [{ who: 'gerald', text: 'Big, green, tail. Well, that narrows it down. I’ll write “big”.' }] }],
    'odd-footprints': [{ lines: [{ who: 'gerald', text: 'I was going to put a cone by those. Then I couldn’t find the cone.' }] }],
  },
  shrug: [{ who: 'gerald', text: 'Bring it to me when you’ve got the lot. I can do collecting. I can’t do it in bits.' }],
};

export const conversations: Record<string, Conversation> = { gerald, 'gerald-case': geraldCase, ...storeConversations };
