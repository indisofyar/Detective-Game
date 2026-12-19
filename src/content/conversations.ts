import type { Conversation } from '../engine/types';

// Card conversations. Each character has:
//   intro     - the first time you talk
//   greeting  - every time after
//   cards     - topics Tabby can bring up (some appear only once a condition holds)
//   aboutWord - replies when Tabby shows them a word from her notebook
//   shrug     - what they say about any other word
//
// Speakers: 'tabby', 'narrator', or a character id. `mood` picks the portrait.

const gerald: Conversation = {
  id: 'gerald',
  character: 'gerald',
  intro: [
    { who: 'gerald', mood: 'sleepy', text: 'And here, in the dim light of Starlight Mall, we observe a rare creature. A cat. Out of hours.' },
    { who: 'tabby', mood: 'worried', text: 'Who are you talking to?' },
    { who: 'gerald', text: 'Nobody, miss. Habit. Gerald, night security. Two weeks from retirement.' },
    { who: 'gerald', mood: 'nervous', text: 'How did you get in here? We closed at ten.' },
    { who: 'tabby', text: "I never left. I woke up under a table at La Dolce Notte." },
    { who: 'gerald', mood: 'nervous', text: 'Under a table. Right. Well. That would explain the alarm.' },
  ],
  introThen: [{ give: ['gerald'] }],
  greeting: [{ who: 'gerald', text: 'The old guard returns to his post. He has, if anything, been here the entire time.' }],
  cards: [
    {
      id: 'doors',
      label: 'The locked doors',
      lines: [
        { who: 'gerald', text: 'New security system. Installed Monday. At closing it counts everyone who came in against everyone who went out.' },
        { who: 'gerald', text: "If the headcount doesn't match, it seals every outside door until a manager overrides it. Manager comes in at nine." },
        { who: 'tabby', mood: 'worried', text: "And tonight it didn't match." },
        { who: 'gerald', mood: 'nervous', text: 'Panel says one short. Sealed itself at midnight, on the dot.' },
      ],
      then: [{ give: ['headcount', 't-9am', 'one-short', 't-midnight'] }, { flag: 'heard-doors' }],
    },
    {
      id: 'open',
      label: 'Can you open them?',
      lines: [
        { who: 'gerald', text: "Not me, miss. Only Ms Celeste, the manager, and she's in at nine." },
        { who: 'gerald', mood: 'nervous', text: 'I have pressed all the buttons. Twice.' },
      ],
    },
    {
      id: 'friends',
      label: 'Have you seen my friends?',
      lines: [
        { who: 'gerald', text: 'Three ladies came out of the Trattoria around half eleven. A bulldog paying, a rabbit with a camera, a hedgehog already gone.' },
        { who: 'gerald', text: 'They looked relieved, if anything. Someone had told them their friend went home early.' },
        { who: 'tabby', mood: 'worried', text: 'Someone told them. Who?' },
        { who: 'gerald', mood: 'sleepy', text: 'The old guard was, at that moment, observing something else.' },
      ],
      then: [{ give: ['told-gone-home'] }, { flag: 'heard-friends' }],
    },
    {
      id: 'stuck',
      label: 'So we\'re stuck here?',
      when: { flags: ['heard-doors', 'heard-friends'] },
      lines: [
        { who: 'tabby', mood: 'worried', text: "So I'm locked in a mall until nine, someone told my friends I'd gone home, and nobody knows I'm here." },
        { who: 'gerald', text: 'I know you are here, miss.' },
        { who: 'tabby', text: 'Thank you, Gerald.' },
        { who: 'gerald', mood: 'sleepy', text: 'The old guard offers comfort. It is, he feels, the least he can do. It is also the most.' },
      ],
      then: [{ flag: 'cliffhanger' }],
    },
  ],
  aboutWord: {
    'keyboard-cheek': [
      {
        lines: [
          { who: 'tabby', mood: 'smug', text: "Gerald, there's a keyboard printed on your face." },
          { who: 'gerald', mood: 'nervous', text: "That's a... patrol pattern." },
          { who: 'gerald', mood: 'sleepy', text: 'Fine. I rested my eyes on the security desk. For a moment. Several moments. Please do not tell Ms Celeste.' },
          { who: 'tabby', text: 'So if anyone came or went after closing...' },
          { who: 'gerald', mood: 'nervous', text: 'The old guard was, regrettably, observing the inside of his eyelids.' },
        ],
        then: [{ flag: 'gerald-napped' }],
      },
    ],
    tablecloth: [
      { lines: [{ who: 'gerald', text: "Under the tablecloth? That's why the counting camera missed you. It counts heads, miss, and yours was under a tablecloth." }] },
    ],
    'all-guests-out': [
      { lines: [{ who: 'gerald', text: 'Each shop fills in its own closing sheet and the system believes it. Mostly, I believe the system.' }] },
    ],
    checklist: [
      { lines: [{ who: 'gerald', text: 'Each shop fills in its own closing sheet and the system believes it. Mostly, I believe the system.' }] },
    ],
    taxi: [{ lines: [{ who: 'gerald', text: "No taxis came in after ten. They can't get past the barrier." }] }],
    bea: [{ lines: [{ who: 'gerald', text: 'The bulldog? She paid. I imagine a firm handshake.' }] }],
    'sig-o': [{ lines: [{ who: 'gerald', text: '"O."? Plenty of O\'s in this mall, miss. O for... Ottoman Rugs. O for Orange Julius.' }] }],
  },
  shrug: [
    { who: 'gerald', text: 'The old guard considers the question carefully. He has no answer.' },
  ],
};

export const conversations: Record<string, Conversation> = { gerald };
