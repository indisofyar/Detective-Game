import type { Conversation } from '../engine/types';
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
  { who: 'gerald', text: 'They’re old clankers, from the 80s. Someone tripped the protocol that puts them on lock. It’s an old quirk, nothing to worry about. The failsafe should kick in around 9 and we’ll be out of here.' },
];
const wordwheel = [{ who: 'gerald', text: 'The daily word puzzle. Today’s is a stinker.' }];

const gerald: Conversation = {
  id: 'gerald',
  character: 'gerald',
  intro: [
    { who: 'gerald', mood: 'sleepy', text: 'Five letters. Starts with S. “A long, deep rest.” Snore? No. Sleep? Tried sleep...' },
    { who: 'narrator', text: 'He notices Tabby and nearly falls off his chair.' },
    { who: 'gerald', mood: 'nervous', text: 'Customer! We’re closed. Very closed. How did you get in?' },
    { who: 'tabby', text: 'I never got out. I woke up in the Italian restaurant, under the table.' },
    { who: 'gerald', text: 'Now why would you do that? Sleeping under a table. Didn’t you ever learn how to use a bed?' },
    { who: 'tabby', mood: 'worried', text: 'I didn’t mean to. I’m not even sure how I got there. Can you let me out, please?' },
    { who: 'gerald', text: 'I would, but the doors are jammed. I can’t get out myself.' },
    { who: 'tabby', mood: 'worried', text: 'What? What do you mean, the doors are jammed?' },
    ...doors,
    { who: 'tabby', mood: 'worried', text: 'What am I supposed to do till then?' },
    { who: 'gerald', text: 'Beats me. Now excuse me, I’ve got to get back to my Wordwheel.' },
    { who: 'tabby', text: 'Wordwheel?' },
    ...wordwheel,
    { who: 'tabby', mood: 'worried', text: '...' },
  ],
  introEnds: true,
  greeting: [{ who: 'gerald', mood: 'sleepy', text: 'Five letters. Starts with S...' }],
  cards: [
    { id: 'doors', label: 'The jammed doors', lines: doors },
    { id: 'wordwheel', label: 'Wordwheel?', lines: wordwheel },
  ],
  aboutWord: {
    lockdown: [{ lines: doors }],
    'all-guests-out': [{ lines: [{ who: 'gerald', text: 'He hands me that checklist every night. He’s never made a mistake on it before.' }] }],
    ottavio: [{ lines: [{ who: 'gerald', text: 'Ottavio, the maître d’. Signs everything with that big loop.' }] }],
  },
  shrug: [{ who: 'gerald', text: 'Hmm. How many letters is it?' }],
};

export const conversations: Record<string, Conversation> = { gerald, ...storeConversations };
