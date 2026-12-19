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
      then: [{ give: ['headcount', 't-9am', 'one-short', 't-midnight'] }],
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
      then: [{ give: ['told-gone-home'] }],
    },
    {
      id: 'anyone',
      label: 'Is anyone else here?',
      lines: [
        { who: 'gerald', text: "Mortimer. Night janitor. He'll be in the food court buffing the floor." },
        { who: 'gerald', text: "Doesn't count as anyone, really. He's always here." },
      ],
      then: [{ give: ['mortimer'] }, { flag: 'knows-food-court' }],
    },
    {
      id: 'hid',
      label: 'Someone hid me',
      when: { solved: ['why-locked'] },
      lines: [
        { who: 'tabby', text: 'Someone tucked me under that tablecloth and ticked "all guests out" so the mall would lock.' },
        { who: 'gerald', mood: 'nervous', text: 'Hid you? Miss, nobody came back in after closing. Every door logs every badge.' },
        { who: 'gerald', text: 'And I was watching the whole time. Very alert. Extremely.' },
        { who: 'tabby', text: 'Then I need proof of how they got back in.' },
        { who: 'narrator', text: 'Show Gerald a word from your notebook that proves someone came back in.' },
      ],
      then: [{ flag: 'asked-hid' }],
    },
  ],
  aboutWord: {
    'loading-dock': [
      {
        when: { solved: ['why-locked'], words: ['long-feet'] },
        lines: [
          { who: 'tabby', text: 'Long thin footprints, across fresh wax, coming in from the loading dock. Right before midnight.' },
          { who: 'gerald', mood: 'nervous', text: "The loading dock? That door's alarmed. It would show on the panel." },
          { who: 'narrator', text: 'Gerald taps at the security panel. It beeps, sulks, then prints a curl of paper.' },
          { who: 'gerald', mood: 'nervous', text: '"Staff badge, TRATTORIA. Out, 23:58." And the loading dock... opened at 23:59. From outside.' },
          { who: 'tabby', mood: 'smug', text: 'Someone badged out for an alibi, then walked straight back in before the doors sealed.' },
          { who: 'gerald', mood: 'nervous', text: 'Which means whoever it was...' },
          { who: 'tabby', mood: 'worried', text: '...is still in here. With us.' },
        ],
        then: [{ give: ['t-2359'] }, { flag: 'cliffhanger' }],
      },
      { lines: [{ who: 'gerald', text: 'Staff only back there, miss. Why do you ask?' }] },
    ],
    'long-feet': [
      { lines: [{ who: 'gerald', text: 'Long thin feet? Not a guard. Look at these. Short. Dependable.' }] },
    ],
    'keyboard-cheek': [
      {
        lines: [
          { who: 'tabby', mood: 'smug', text: "Gerald, there's a keyboard printed on your face." },
          { who: 'gerald', mood: 'nervous', text: "That's a... patrol pattern." },
          { who: 'gerald', mood: 'sleepy', text: 'Fine. I rested my eyes on the security desk. For a moment. Several moments. Please do not tell Ms Celeste.' },
          { who: 'tabby', text: 'So "watching the whole time" was a stretch.' },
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
    mortimer: [{ lines: [{ who: 'gerald', text: 'Good egg. Knows everyone by their shoes. Nobody by their faces.' }] }],
    'sig-o': [{ lines: [{ who: 'gerald', text: '"O."? Plenty of O\'s in this mall, miss. O for... Ottoman Rugs. O for Orange Julius.' }] }],
    'fresh-wax': [{ lines: [{ who: 'gerald', text: "Mortimer's pride and joy. Don't walk on it. He'll know." }] }],
  },
  shrug: [
    { who: 'gerald', text: 'The old guard considers the question carefully. He has no answer.' },
  ],
};

const mortimer: Conversation = {
  id: 'mortimer',
  character: 'mortimer',
  intro: [
    { who: 'narrator', text: 'A floor buffer whines to a stop. A mole in teal overalls squints at your feet, not your face.' },
    { who: 'mortimer', text: 'Size six heels. Scuffed left toe. You were dancing on a bench around eleven.' },
    { who: 'tabby', mood: 'worried', text: "I was... what? I don't remember that." },
    { who: 'mortimer', mood: 'proud', text: "Shoes remember. Mortimer. I do the floors." },
  ],
  introThen: [{ give: ['dancing', 'mortimer'] }],
  greeting: [{ who: 'mortimer', text: 'Same heels. Still scuffed.' }],
  cards: [
    {
      id: 'late',
      label: 'Cleaning so late?',
      lines: [
        { who: 'mortimer', mood: 'proud', text: "Floors don't wax themselves. Fresh coat at half eleven, every night. Best wax in the county." },
        { who: 'mortimer', text: "Anyone walks on it before it sets, I know about it." },
      ],
      then: [{ give: ['fresh-wax'] }],
    },
    {
      id: 'seen',
      label: 'Seen anyone tonight?',
      lines: [
        { who: 'mortimer', mood: 'nervous', text: 'I see feet, miss, not faces. And I saw no feet. None. Not tonight.' },
        { who: 'tabby', text: "He's holding his apron very tightly." },
      ],
    },
    {
      id: 'diary',
      label: 'The diary in your apron',
      when: { words: ['diary'] },
      lines: [
        { who: 'mortimer', mood: 'nervous', text: "That's... lost property. I was going to hand it in. Eventually. After the good bit." },
        { who: 'mortimer', mood: 'nervous', text: "Look. You don't mention the diary to anyone, and I tell you about the feet." },
        { who: 'tabby', mood: 'smug', text: 'Deal.' },
        { who: 'mortimer', text: 'Long thin feet. Came in from the loading dock, straight across my fresh wax, a minute before midnight.' },
        { who: 'mortimer', mood: 'proud', text: 'Walked like a ballet dancer on stilts. Very elegant. Ruined a whole stripe.' },
      ],
      then: [{ give: ['long-feet', 'loading-dock', 't-2359'] }, { flag: 'mortimer-deal' }],
    },
  ],
  aboutWord: {
    'long-feet': [
      {
        when: { notFlags: ['mortimer-deal'] },
        lines: [{ who: 'mortimer', mood: 'nervous', text: "Footprints? In my wax? Couldn't say. Didn't see. Nobody." }],
      },
    ],
    gerald: [{ lines: [{ who: 'mortimer', text: 'Size eleven boots, heels worn flat. Mostly stationary.' }] }],
    'keyboard-cheek': [{ lines: [{ who: 'mortimer', mood: 'proud', text: "Asleep on his desk again? Told you. Mostly stationary." }] }],
    dancing: [{ lines: [{ who: 'mortimer', text: 'Bench by the fountain. You did a twirl. Your friends clapped. The rabbit took a photo.' }] }],
    'sig-o': [{ lines: [{ who: 'mortimer', text: 'Signs his name with a flourish, whoever he is. I only know shoes.' }] }],
    'fresh-wax': [{ lines: [{ who: 'mortimer', mood: 'proud', text: 'Half eleven, every night. You can see your face in it. Not that I look.' }] }],
    taxi: [{ lines: [{ who: 'mortimer', text: "Taxi drivers don't come in. Their shoes aren't allowed." }] }],
    tablecloth: [{ lines: [{ who: 'mortimer', text: "Not my department. Floors only. Under tables counts as floor, though. You left fur." }] }],
  },
  shrug: [{ who: 'mortimer', text: "Don't know it. Do you have it in a shoe?" }],
};

export const conversations: Record<string, Conversation> = { gerald, mortimer };
