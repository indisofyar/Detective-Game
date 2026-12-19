import type { Conversation, WordReply } from '../engine/types';

// Card conversations. Each character has:
//   intro     - the first time you talk
//   greeting  - every time after
//   cards     - topics Tabby can bring up (some appear only once a condition holds)
//   aboutWord - replies when Tabby shows them a word from her notebook
//   shrug     - what they say about any other word
//
// Speakers: 'tabby', 'narrator', or a character id. `mood` picks the portrait.

// Gerald is the ghost logger: convinced the mall is haunted by "The 1984 Shopper",
// a shopper said to have been locked in on opening night. Every explanation he
// gives is wrong, but every time in his ghost log is exact. In this slice he
// claims he was awake all night; the keyboard on his cheek and the gap in his
// log (11:58 to 2:00) prove he slept, and catching him gets the honest answers.

const confession: WordReply = {
  when: { words: ['keyboard-cheek', 'log-gap'], notFlags: ['gerald-napped'] },
  lines: [
    { who: 'tabby', mood: 'smug', text: "Nothing in your log from 11:58 to 2:00. And there's a keyboard printed on your cheek." },
    { who: 'gerald', mood: 'nervous', text: 'The Shopper... pressed my face into the keyboard. With her mind.' },
    { who: 'tabby', text: 'Gerald.' },
    { who: 'gerald', mood: 'sleepy', text: 'Fine. I rested my eyes on the security desk at 11:58. I woke up at two because the lights flickered.' },
    { who: 'gerald', mood: 'nervous', text: 'Please do not tell Ms Celeste. Ask me anything. Honestly this time.' },
  ],
  then: [{ flag: 'gerald-napped' }],
};

const gerald: Conversation = {
  id: 'gerald',
  character: 'gerald',
  intro: [
    { who: 'gerald', mood: 'nervous', text: 'Halt! Identify yourself, spirit. Are you... the 1984 Shopper?' },
    { who: 'tabby', mood: 'worried', text: "I'm a cat in a raincoat. Tabby. Who are you?" },
    { who: 'gerald', text: 'Gerald, night security. Two weeks from retirement. Thirty-one years of watching for her.' },
    { who: 'gerald', text: 'Opening night, 1984, a shopper was locked in and never left. Everyone says it is a joke. My ghost log says otherwise.' },
    { who: 'tabby', text: 'I woke up under a table at La Dolce Notte. I never left either.' },
    { who: 'gerald', mood: 'nervous', text: "That is exactly what she would say. I'll log it. 2:4... what time is it? I'll log it." },
  ],
  introThen: [{ give: ['gerald', 'shopper'] }],
  greeting: [{ who: 'gerald', text: 'Still corporeal, I see. Good. Good. Logged.' }],
  cards: [
    {
      id: 'awake',
      label: 'Were you awake all night?',
      when: { notFlags: ['gerald-napped'] },
      lines: [
        { who: 'gerald', text: 'All night, miss. Eyes on the corridors. Pen on the log. The Shopper does not get past Gerald.' },
        { who: 'tabby', text: "Then you'll have seen my friends leave. And whoever told them I'd gone home." },
        { who: 'gerald', mood: 'nervous', text: 'I saw... a great many things. Most of them ghostly. Next question.' },
      ],
    },
    {
      id: 'log',
      label: 'Can I see your ghost log?',
      lines: [
        { who: 'gerald', text: 'Carefully. It is the only complete record of her movements.' },
        { who: 'narrator', text: '"10:02. Shutters down. The Shopper sighs." "11:31. Three ladies leave the Trattoria, laughing. The Shopper counts herself in."' },
        { who: 'narrator', text: '"11:52. Footsteps near the Trattoria, heading for the loading dock. Shopper on the move." "11:58. All quiet."' },
        { who: 'narrator', text: '"2:00. The lights flickered. Classic Shopper behaviour. Logged it." It is underlined twice.' },
        { who: 'tabby', mood: 'smug', text: "Nothing between 11:58 and 2:00. Two whole hours, and not one ghost?" },
        { who: 'gerald', mood: 'nervous', text: 'She was... resting. Ghosts rest.' },
        { who: 'tabby', text: "He's hiding something. A flash photo up close might catch what he won't say." },
      ],
      then: [{ give: ['ghost-log', 'log-gap', 't-1152'] }],
    },
    {
      id: 'doors',
      label: 'Why are the doors locked?',
      when: { notFlags: ['gerald-napped'] },
      lines: [
        { who: 'gerald', text: 'The Shopper locked them. She wants company.' },
        { who: 'tabby', text: 'Is there any explanation that is not a ghost?' },
        { who: 'gerald', mood: 'sleepy', text: 'Not one I was awake for. I mean: not one I believe in.' },
      ],
    },
    {
      id: 'doors-honest',
      label: 'What really locked the doors?',
      when: { flags: ['gerald-napped'] },
      lines: [
        { who: 'gerald', text: 'New security system. Installed Monday. At closing it counts everyone who came in against everyone who went out.' },
        { who: 'gerald', text: "If the headcount doesn't match, it seals every outside door until a manager overrides it. Ms Celeste comes in at nine." },
        { who: 'tabby', mood: 'worried', text: "And tonight it didn't match." },
        { who: 'gerald', mood: 'nervous', text: 'One short. Sealed itself at midnight, on the dot. I logged that as the Shopper counting herself in. In hindsight: you.' },
      ],
      then: [{ give: ['headcount', 't-9am', 'one-short', 't-midnight'] }, { flag: 'heard-doors' }],
    },
    {
      id: 'friends',
      label: 'Have you seen my friends?',
      lines: [
        { who: 'gerald', text: 'Three ladies came out of the Trattoria at 11:31. A bulldog paying, a rabbit with a camera. The hedgehog had gone long before.' },
        { who: 'gerald', text: 'They looked relieved, if anything. Someone had told them their friend went home early.' },
        { who: 'tabby', mood: 'worried', text: 'Someone told them. Who?' },
        { who: 'gerald', mood: 'sleepy', text: 'Not the Shopper. She is very shy.' },
      ],
      then: [{ give: ['told-gone-home'] }, { flag: 'heard-friends' }],
    },
    {
      id: 'stuck',
      label: "So we're stuck here?",
      when: { flags: ['heard-doors', 'heard-friends'] },
      lines: [
        { who: 'tabby', mood: 'worried', text: "So I'm locked in a mall until nine, someone told my friends I'd gone home, and nobody knows I'm here." },
        { who: 'gerald', text: 'I know you are here, miss. I have logged it.' },
        { who: 'tabby', text: 'Thank you, Gerald.' },
        { who: 'gerald', mood: 'sleepy', text: 'Besides. Nobody is ever truly alone in Starlight Mall after dark.' },
      ],
      then: [{ flag: 'cliffhanger' }],
    },
  ],
  aboutWord: {
    'keyboard-cheek': [
      confession,
      {
        when: { notFlags: ['gerald-napped'] },
        lines: [
          { who: 'tabby', mood: 'smug', text: "Gerald, there's a keyboard printed on your face." },
          { who: 'gerald', mood: 'nervous', text: "Ectoplasm. The Shopper leaves marks. It's all in the log." },
        ],
      },
      { lines: [{ who: 'gerald', mood: 'sleepy', text: 'It is fading. Like my dignity.' }] },
    ],
    'log-gap': [
      confession,
      {
        when: { notFlags: ['gerald-napped'] },
        lines: [
          { who: 'gerald', mood: 'nervous', text: 'A quiet patch. I was watching so hard I forgot to write. That happens to professionals.' },
        ],
      },
      { lines: [{ who: 'gerald', mood: 'sleepy', text: 'Two hours. My finest nap in thirty-one years. Please do not log that.' }] },
    ],
    'ghost-log': [{ lines: [{ who: 'gerald', text: 'Every time in there is exact to the minute, miss. The explanations are... still being peer reviewed.' }] }],
    shopper: [
      { lines: [
        { who: 'gerald', text: 'Opening night, 1984. Locked in at closing, never seen leaving. She moves things. Flickers lights. Counts herself in.' },
        { who: 'tabby', text: 'Or the lights are old and the system is new.' },
        { who: 'gerald', mood: 'sleepy', text: 'That is what she wants you to think.' },
      ] },
    ],
    't-1152': [{ lines: [
      { who: 'gerald', text: '11:52. Footsteps by the Trattoria, heading for the loading dock. Too heavy for a ghost, I thought. Then I thought: big ghost.' },
    ] }],
    'one-short': [{ lines: [{ who: 'gerald', text: 'The Shopper, counting herself in. Or, I am now told, a cat under a tablecloth.' }] }],
    headcount: [{ lines: [{ who: 'gerald', text: 'Everyone in, everyone out. The system is very sure of itself. Like me, before tonight.' }] }],
    tablecloth: [
      { lines: [{ who: 'gerald', text: "Under the tablecloth? That's why the counting camera missed you. It counts heads, miss, and yours was under a tablecloth." }] },
    ],
    'all-guests-out': [
      { lines: [{ who: 'gerald', text: 'Each shop fills in its own closing sheet and the system believes it. I believe in other things.' }] },
    ],
    checklist: [
      { lines: [{ who: 'gerald', text: 'Each shop fills in its own closing sheet and the system believes it. I believe in other things.' }] },
    ],
    taxi: [{ lines: [{ who: 'gerald', text: "No taxis came in after ten. Not in my log. They can't get past the barrier." }] }],
    bea: [{ lines: [{ who: 'gerald', text: 'The bulldog? Paid at the till, left at 11:31. Logged her as "firm handshake, probably".' }] }],
    'sig-o': [{ lines: [{ who: 'gerald', text: '"O."? Plenty of O\'s in this mall, miss. O for Ottoman Rugs. O for... oh. O for "Oooo". Ghost noise.' }] }],
  },
  shrug: [
    { who: 'gerald', text: 'Nothing about that in the log. I will keep an eye out. Both eyes. Open.' },
  ],
};

export const conversations: Record<string, Conversation> = { gerald };
