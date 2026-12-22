import type { Conversation, WordReply } from '../engine/types';
import { storeConversations } from './stores';

// Card conversations. Each character has:
//   intro     - the first time you talk
//   greeting  - every time after
//   cards     - topics Tabby can bring up (some appear only once a condition holds)
//   aboutWord - replies when Tabby shows them a word from her notebook
//   shrug     - what they say about any other word
//
// Speakers: 'tabby', 'narrator', or a character id. `mood` picks the portrait.

// Gerald, night security, is obsessed with Wordwheel, the daily word puzzle.
// His 1,203-day streak broke at midnight: Ottavio's tiramisu and big warm milk
// sent him to sleep on his keyboard at 23:58. He claims he was awake all night;
// the keyboard mark on his cheek and his last guess at 23:58 prove otherwise.

const confession: WordReply = {
  when: { notFlags: ['gerald-napped'] },
  lines: [
    { who: 'gerald', mood: 'sleepy', text: '...Fine. I finished the tiramisu and the warm milk, sat down at 23:58 for one quick guess, and next thing I knew, the lights flickered, it was 2:00, and my streak was gone. Please don’t put that in your notebook.' },
    { who: 'tabby', mood: 'smug', text: 'Already have. So from midnight to 2:00, nobody was watching the doors.' },
    { who: 'gerald', mood: 'nervous', text: 'Or the loading dock. Or anything, really.' },
  ],
  then: [{ give: ['gerald-asleep'] }, { flag: 'gerald-napped' }],
};

const flicker = {
  lines: [
    { who: 'gerald', text: 'That’s what woke me. All the lights in the mall run from a breaker panel in the manager’s office. Staff only. Normally locked. But tonight, of course...' },
    { who: 'tabby', mood: 'worried', text: 'Every door inside is unlocked.' },
  ],
  then: [{ give: ['breaker-panel'] }],
};

const gerald: Conversation = {
  id: 'gerald',
  character: 'gerald',
  intro: [
    { who: 'gerald', mood: 'sleepy', text: 'Five letters. Starts with S. “A long, deep rest.” Snore? No. Sleep? Tried sleep...' },
    { who: 'narrator', text: 'He notices Tabby and nearly falls off his chair.' },
    { who: 'gerald', mood: 'nervous', text: 'Customer! We’re closed. Very closed. How did you get in?' },
    { who: 'tabby', text: 'I never got out. I fell asleep in La Dolce Notte and woke up alone. I’m Tabby.' },
    { who: 'gerald', text: 'Gerald. Night security. Sorry, I’m in the middle of something important.' },
    { who: 'tabby', text: 'More important than a cat stuck in a mall at three in the morning?' },
    { who: 'gerald', text: 'Wordwheel. The daily word puzzle. I was on a streak of one thousand, two hundred and three days.' },
    { who: 'tabby', text: 'Was?' },
    { who: 'gerald', mood: 'sleepy', text: '(quietly) It broke at midnight. My friend brought me a slice of tiramisu and a big warm milk. On the house. Lovely fellow. I got... distracted.' },
  ],
  introThen: [{ give: ['gerald'] }],
  greeting: [{ who: 'gerald', mood: 'sleepy', text: 'Seven letters, “a person who asks too many questions”...' }],
  cards: [
    {
      id: 'doors',
      label: 'The locked doors',
      lines: [
        { who: 'gerald', text: 'New system. If the headcount at closing doesn’t match, every outside door seals until 9:00. And every door inside unlocks, so nobody gets trapped in a cupboard. Fire rules. Even the manager’s office pops open.' },
        { who: 'tabby', text: 'So anyone in here can go anywhere inside, but nobody can get out.' },
        { who: 'gerald', text: 'Exactly. Clever, isn’t it? Six letters: “clever”.' },
      ],
      then: [{ give: ['inside-doors'] }, { flag: 'heard-doors' }],
    },
    {
      id: 'open',
      label: 'Can you open them?',
      lines: [
        { who: 'gerald', text: 'Only the manager has the override, and she’s at home asleep. Doors open at 9:00 am.' },
        { who: 'tabby', mood: 'worried', text: 'That’s six hours.' },
        { who: 'gerald', mood: 'sleepy', text: 'Six hours. And the next Wordwheel isn’t until six. Day one of my new streak.' },
      ],
    },
    {
      id: 'friends',
      label: 'Have you seen my friends?',
      lines: [
        { who: 'gerald', text: 'A bulldog and a rabbit, just before midnight. The tall waiter fellow from your restaurant walked them to the doors. A heron. Lovely posture. He told them their friend was worn out and had gone home early in a taxi.' },
        { who: 'tabby', mood: 'worried', text: 'He told them I’d left?' },
        { who: 'gerald', text: 'Very convincingly. I believed it too, and I’d never even met you.' },
        { who: 'gerald', text: 'Oh, and a hedgehog left on her own around half ten. Looked worried about a dessert.' },
      ],
      then: [{ give: ['heron-taxi'] }, { flag: 'heard-friends' }],
    },
    {
      id: 'awake',
      label: 'Were you awake all night?',
      when: { flags: ['gerald-suspect'], notFlags: ['gerald-napped'] },
      lines: [
        { who: 'gerald', mood: 'nervous', text: 'Wide awake. Eyes on the doors. Every second.' },
        { who: 'tabby', mood: 'smug', text: '(thinking) Hmm. Maybe I should show him what I found.' },
      ],
    },
    {
      id: 'flicker',
      label: 'The lights flickering',
      when: { words: ['t-200'] },
      ...flicker,
    },
    {
      id: 'stuck',
      label: 'So we’re stuck here?',
      when: { flags: ['heard-doors', 'heard-friends', 'gerald-napped'] },
      lines: [
        { who: 'tabby', mood: 'worried', text: 'So we’re stuck here? Until nine?' },
        { who: 'gerald', text: 'Just you, me and an empty mall. Don’t worry. It’s very quiet at night. Nothing ever happens.' },
      ],
      then: [{ flag: 'cliffhanger' }],
    },
  ],
  aboutWord: {
    'keyboard-mark': [confession, { lines: [{ who: 'gerald', mood: 'sleepy', text: 'It’s fading. Like my streak.' }] }],
    'last-guess': [confession, { lines: [{ who: 'gerald', mood: 'sleepy', text: 'TIRAM-J-J-J-J. My worst guess in three years.' }] }],
    'gerald-asleep': [{ lines: [{ who: 'gerald', mood: 'nervous', text: 'You said you wouldn’t... you didn’t say anything, did you.' }] }],
    bea: [{ lines: [{ who: 'gerald', text: 'The organised one? She held the door for me. I liked her.' }] }],
    taxi: [{ lines: [{ who: 'gerald', text: 'That’s what the waiter said. You went home in a taxi. You look very not-home.' }] }],
    'heron-taxi': [{ lines: [{ who: 'gerald', text: 'That’s what the waiter said. You went home in a taxi. You look very not-home.' }] }],
    'sig-o': [{ lines: [{ who: 'gerald', text: 'Ottavio, the maître d’. Signs everything with that big loop. Twenty-five years here. Never late, never wrong.' }] }],
    ottavio: [{ lines: [{ who: 'gerald', text: 'Ottavio, the maître d’. Signs everything with that big loop. Twenty-five years here. Never late, never wrong.' }] }],
    'all-guests-out': [{ lines: [{ who: 'gerald', text: 'He hands me that checklist every night. He’s never made a mistake on it before.' }] }],
    'rent-notice': [{ lines: [{ who: 'gerald', text: 'The manager’s been very strict this year. Lots of shops in trouble. She even keeps things in her office until people pay up.' }] }],
    'recipe-book': [{ lines: [{ who: 'gerald', text: 'His nonna’s book? He loves that thing. Haven’t seen him with it for weeks, come to think of it.' }] }],
    'loading-dock': [{ lines: [{ who: 'gerald', mood: 'nervous', text: 'Can’t be. Everyone was gone by then. You’d need a staff key to open the dock.' }] }],
    'fresh-coffee': [{ lines: [{ who: 'gerald', mood: 'nervous', text: 'Coffee? At this hour? Nobody’s in that kitchen. I’d know. I was... very alert.' }] }],
    'one-short': [{ lines: [{ who: 'gerald', text: 'One short at midnight. That’s you. Unless someone else is also hiding somewhere.' }] }],
    't-200': [flicker],
  },
  shrug: [{ who: 'gerald', text: 'Hmm. How many letters is it?' }],
};

export const conversations: Record<string, Conversation> = { gerald, ...storeConversations };
