import type { SceneEvent } from '../engine/types';

// Scenes 16 and 17, in the main hall in the morning. The reveal is in four parts,
// so closing the game half way through doesn't send the player back to the start of it.

const part = (id: string, after: string | null, then: SceneEvent['then']): SceneEvent => ({
  id,
  when: { flags: ['morning', ...(after ? [`event:${after}`] : [])] },
  cinematic: true,
  then: [{ look: [640, 1150], zoom: 0.62 }, { lookAtSpeaker: true }, ...then],
});

export const finale: SceneEvent[] = [
  part('reveal-messages', null, [
    { placeName: '8:45 am', sub: 'The fountain' },
    { say: [
      { who: 'narrator', text: 'Morning light pours through the skylights onto the fountain. Everyone is gathered at the empty case, rubbing their eyes. Gerald has brought Alvin out of the meeting room.' },
      { who: 'gerald', mood: 'sleepy', text: 'What’s all this about? The doors open in fifteen minutes.' },
      { who: 'tabby', text: 'Then I’ll be quick. The Mona Lizard wasn’t stolen by Alvin, it was Montegro that stole it.' },
    ] },
    { look: 'montegro', zoom: 2.3 }, // the boat in his hands
    { say: [
      { who: 'narrator', text: 'Gasps and murmurs. Every head turns to Montegro. He doesn’t move. He just turns his model boat over in his feathers.' },
      { who: 'montegro', text: 'Me? How very imaginative. I was in my office all night, with my boat.' },
      { who: 'gerald', mood: 'nervous', text: 'Tabby... he owns the mall. Why would anyone steal their own painting?' },
      { who: 'tabby', text: 'Look around. The mall is broke. Half the fountain lights don’t work, the escalator’s been broken since March, and the rent’s gone up twice for “improvements” nobody has ever seen. Let me explain how he did it.' },
      { who: 'tabby', text: 'First, Alvin had to be out of the way. So Zoe and Alvin got the same message, at the same minute. “smoothie? x”. Each of them thought the other had sent it.' },
    ] },
    { present: { prompt: 'Which clue shows the messages weren’t real?', answer: [['fake-messages', 'photo:zoe-phone', 'photo:alvin-phone']], hint: 'I worked it out at JUCE, with both phones side by side.' } },
    { say: [
      { who: 'zoe', mood: 'sheepish', text: 'Wait. Alvin, you didn’t message me?' },
      { who: 'alvin', text: 'I thought you messaged me.' },
      { who: 'montegro', text: 'Anyone could have sent those.' },
      { who: 'tabby', text: 'Then Montegro slipped Drowsamba, a Brazilian sleep herb, into Alvin’s smoothie. That’s the leaf on Alvin’s sleeve, and that’s why Alvin can’t remember a thing.' },
      { who: 'tabby', text: 'While Alvin wandered off, sleepy, Montegro drove the robo vacuum into him and nudged him into the supply closet. Freya, that was the whirring you heard. Marcus, that’s why the vacuum stopped listening to its own remote. It was listening to his.' },
      { who: 'freya', mood: 'startled', text: 'I knew I wasn’t being fussy!' },
    ] },
  ]),
  part('reveal-marcus', 'reveal-messages', [
    { say: [
      { who: 'tabby', text: 'But Montegro couldn’t have done all this on his own. He doesn’t know a resistor from a radiator. He needed someone who’s good with machines.' },
      { who: 'marcus', mood: 'asleep', text: '...' },
      { who: 'gerald', text: 'Marcus?' },
      { who: 'marcus', mood: 'thrilled', text: 'Resistor! ...What?' },
      { who: 'tabby', text: 'Marcus fixed Zoe’s phone last week, and Alvin’s on Monday. That’s how those messages went out from the wrong phones. And he wrote the repair ticket saying the vacuum ignores its own remote, because he’d built it a new one. For Montegro. And when I asked Montegro who could vouch for him, guess who he named.' },
    ] },
    { present: {
      prompt: 'Which three things has Marcus had his paws on?',
      answer: ['photo:zoe-phone', 'photo:alvin-phone', 'repair-ticket'],
      hint: 'Two phones he fixed, and the ticket he wrote about the vacuum.',
    } },
    { say: { who: 'tabby', text: 'But Marcus gave me an alibi.' } },
    { present: { prompt: 'Show everyone Marcus’s alibi.', answer: ['photo:toaster'], hint: 'It’s a very nice toaster.' } },
    { say: { who: 'tabby', text: 'Taken at 9:05, the very minute that folder appeared on Alvin’s computer. Look at the laptop behind the toaster. “Connected: BRUSH-PC.”' } },
    { say: [
      { who: 'narrator', text: 'Marcus looks down at his paws for a long moment.' },
      { who: 'marcus', mood: 'suspicious', text: 'He said he’d pay me. All of it. The cameras, the escalator, every bill since March. So I did the wiring. And the messages. And the folder. He said Alvin would only get a fright, and nobody would really get in trouble. I’m sorry, Alvin.' },
      { who: 'alvin', mood: 'worried', text: 'Oh, Marcus.' },
    ] },
  ]),
  part('reveal-costume', 'reveal-marcus', [
    { say: { who: 'tabby', text: 'Then he stamped footprints by the case with Alvin’s shoes. Alex spotted it straight away. Real feet don’t walk that neatly.' } },
    { present: { prompt: 'Which clue shows the footprints were faked?', answer: [['stamped-footprints', 'photo:footprints']], hint: 'What did Alex call them?' } },
    { say: [
      { who: 'alex', mood: 'performing', text: 'A janitor knows.' },
      { who: 'tabby', text: 'Then, while Gerald was out in the entrance foyer seeing off the last shoppers, he put on an alligator costume for the cameras, smashed the case and lifted out the painting.' },
      { who: 'tabby', text: 'But he left two things behind. A corner of a very lovely robe, poking out under the tail on the footage. And a brown feather in the broken glass.' },
    ] },
    { present: { prompt: 'Which two photos show who was in the costume?', answer: ['photo:security-still', 'photo:feather'], hint: 'One is from the cameras. One is from the broken glass.' } },
    { say: [
      { who: 'montegro', text: 'Pigeons. I told you.' },
      { who: 'tabby', text: 'That feather is far too big for a pigeon. It’s an owl’s.' },
    ] },
    { present: { prompt: 'Where is the costume?', answer: ['secret-room'], hint: 'It was behind a crooked bit of wallpaper.' } },
    { say: [
      { who: 'tabby', text: 'The costume is in the secret room behind your hallway, with brown feathers caught in the zip, the vacuum remote, a packet of Drowsamba, and an insurance claim for the Mona Lizard. Dated the 16th of October. The day before it was stolen.' },
    ] },
  ]),
  part('reveal-painting', 'reveal-costume', [
    { say: [
      { who: 'tabby', text: 'You were going to keep the painting hidden until the fuss died down, claim the insurance and catch the 11 o’clock flight. And Alvin would take the blame.' },
      { who: 'tabby', text: 'Only you forgot about the alarm. Smashing the glass set off the lockdown, and trapped you in here with the rest of us.' },
      { who: 'tabby', mood: 'smug', text: 'And I know where it is. You haven’t let go of it all night.' },
    ] },
    { present: { prompt: 'Where is the Mona Lizard?', answer: ['model-boat'], hint: 'What has he been holding this whole time?' } },
    { look: 'montegro', zoom: 2.3 },
    { say: [
      { who: 'narrator', text: 'Tabby holds out her paw. Montegro clutches the Santa Maria a little tighter. Then, very slowly, he hands it over.' },
      { who: 'tabby', text: 'Three hundred and twelve pieces, and the mast freshly glued. Nobody would ever think to open her up.' },
    ] },
    { flag: 'boat-taken' },
    { closeUp: 'galleon-open' },
    { sfx: 'case.solved' },
    { wait: 900 },
    { say: [
      { who: 'narrator', text: 'She lifts off the little deck. Inside the hull, rolled up tight, is the Mona Lizard.' },
      { who: 'gerald', text: 'Well, I’ll be. That’s going in the report.' },
    ] },
    { closeUp: null },
    { look: 'montegro' },
    { say: [
      { who: 'narrator', text: 'Montegro is quiet for a long moment. His empty feathers droop.' },
      { who: 'montegro', mood: 'sad', text: 'Do you know what it’s like to do all the work, and watch someone else take the bow?' },
      { who: 'montegro', mood: 'angry', text: 'At school, Alvin was the star. Everyone adored him. Everyone I ever liked liked him instead. We did one science project together. I built the whole volcano. Alvin read out one poem about it, and he got the gold star.' },
      { who: 'montegro', mood: 'angry', text: 'Then my parents left me this mall, and it fell apart in my claws. And who should move in, smiling, with his little art shop? Alvin. Again.' },
      { who: 'montegro', mood: 'angry', text: 'So this time, I was going to get the money. And Alvin was going to get the blame. It was perfect.' },
      { who: 'alvin', mood: 'worried', text: 'Montegro... I never knew you felt that way. I’m sorry. But this was never the answer.' },
      { who: 'montegro', mood: 'angry', text: 'Don’t you dare be nice to me.' },
    ] },
  ]),
  part('nine-am', 'reveal-painting', [
    { effect: 'fade-to-black' },
    { sfx: 'breaker.clunk', wait: 700 },
    { flag: 'police' },
    { sfx: 'mall.shutters', wait: 600 },
    { placeName: '9:00 am', sub: 'The doors are open' },
    { say: [
      { who: 'narrator', text: 'A loud CLUNK echoes through the mall. The metal shutters roll up, and sunlight floods the entrance. Two police officers step inside.' },
      { who: 'gerald', text: 'Officers! I’ve collected all the evidence for the report. Well. She did.' },
      { who: 'marcus', mood: 'thrilled', text: 'Do you want to see my singing toaster?' },
    ] },
    { look: [640, 1240], zoom: 0.85 },
    { say: [
      { who: 'narrator', text: 'Montegro and Marcus are led away, Montegro gazing back at the Santa Maria, Marcus yawning all the way to the door. Alex quietly holds the door for them.' },
    ] },
    { sfx: 'footsteps' },
    { walk: [
      { who: 'alex', to: [390, 1395] },
      { who: 'marcus', to: [590, 1445], leaves: true },
      { who: 'montegro', to: [665, 1435], leaves: true },
      { who: 'officers', to: [760, 1445], leaves: true },
    ] },
    { flag: 'arrested' },
    { look: 'alvin' },
    { walk: [{ who: 'freya', to: [790, 1326] }] },
    { say: [
      { who: 'narrator', text: 'Freya takes a deep breath, walks over to Alvin, and straightens his collar.' },
      { who: 'freya', mood: 'distressed', text: 'I wanted to tell you about the whirring last night. I should have. I’m sorry.' },
      { who: 'alvin', text: 'That’s all right. You noticed. That’s what counts.' },
    ] },
    { walk: [{ who: 'freya', to: [738, 1318] }, { who: 'zoe', to: [846, 1328] }] },
    { say: [
      { who: 'narrator', text: 'Zoe hugs Alvin, very hard.' },
      { who: 'zoe', mood: 'sheepish', text: 'Sorry I doubted you.' },
      { who: 'narrator', text: 'Through the open doors, a familiar face comes running in.' },
    ] },
    { flag: 'bea-back' },
    { say: [
      { who: 'bea', text: 'TABBY?! I’ve been worried sick! I heard about the locked mall. I’m so glad you’re okay.' },
      { who: 'tabby', mood: 'happy', text: 'Boy, do I have a story for you.' },
      { who: 'bea', text: 'You wanted adventure.' },
      { who: 'tabby', mood: 'smug', text: 'I did say that, didn’t I.' },
    ] },
    { lookAtSpeaker: false },
    { effect: 'flash' },
    { flag: 'finale' },
    { look: [640, 900], zoom: 1.15 },
    { wait: 1600 },
    { say: { who: 'narrator', text: 'Tabby looks back at the Mona Lizard, unrolled and back in its gold frame. It looks just a little more pleased with itself.' } },
    { effect: 'fade-to-black' },
    { end: true },
  ]),
];
