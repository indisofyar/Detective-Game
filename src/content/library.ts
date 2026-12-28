import type { Scene } from '../engine/types';

// Scene 13, where Gerald gets the wrong alligator, and the start of scene 14,
// where Tabby wakes up in the night and doesn't believe it.

const gathered = { notFlags: ['night'] };

export const library: Scene = {
  id: 'library',
  name: 'Library',
  background: 'bg.library',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [640, 620],
  events: [
    {
      id: 'accusation',
      when: { notFlags: ['night'] },
      cinematic: true,
      then: [
        { placeName: 'The library' },
        { say: [
          { who: 'gerald', text: 'Ladies and gentlemen. We’ve found our thief... it’s Alvin!' },
          { who: 'narrator', text: 'A gasp. Gerald holds up Tabby’s notebook like a winning lottery ticket.' },
          { who: 'gerald', text: 'Here’s how he did it. At nine o’clock, Alvin slips away from his smoothie. He creeps up to the case, and smash! Right through the glass, with that great big tail of his.' },
          { who: 'gerald', text: 'The cameras saw a large green figure with a tail. The footprints by the case match his shoes. And on his computer, a folder full of photos of the case, and a map of every camera in the mall.' },
          { who: 'gerald', text: 'Then he hides the painting somewhere, wanders back, and pretends he can’t remember a thing. Very convenient. Now, where have you put it, Alvin?' },
          { who: 'alvin', mood: 'worried', text: 'I didn’t put it anywhere, because I didn’t steal it.' },
          { who: 'gerald', text: 'You’ll confess soon enough. The police will be here in the morning, to get to the bottom of this.' },
          { who: 'zoe', mood: 'sheepish', text: 'I don’t understand, why would he do this?' },
          { who: 'gerald', text: 'Because he’s an artist, Zoe. Five years in that shop, painting landscapes that nobody buys. Between the rent increasing and a world famous painting situated right outside his store, (he taps his nose) he couldn’t resist.' },
          { who: 'freya', mood: 'distressed', text: 'I... I can’t believe this.' },
          { who: 'gerald', text: 'Alvin come with me, you’ll be sleeping in the library meeting room tonight.' },
          { who: 'narrator', text: 'Everyone turns to Alvin. He doesn’t argue. He just straightens his glasses.' },
          { who: 'alvin', mood: 'worried', text: 'But...' },
          { who: 'gerald', text: 'No more. Just come with me.' },
        ] },
        { sfx: 'footsteps', wait: 900 },
        { flag: 'alvin-locked-up' },
        { sfx: 'door.close', wait: 900 },
        { say: [
          { who: 'narrator', text: 'Montegro clears his throat.' },
          { who: 'montegro', mood: 'sad', text: 'Well. It’s been a very long night and I understand this has all been very distressing. You’re all welcome to rest in the library, let’s all get some rest. There are blankets and cushions and mattresses for all' },
        ] },
        { effect: 'fade-to-black' },
        { say: { who: 'tabby', mood: 'worried', text: '(thinking) Well there we are, case closed I suppose.' } },
        { clock: { from: '11:30', to: '6:40' } },
        { flag: 'night' },
        { goto: 'library' }, // the same room again, in the dark
      ],
    },
    {
      id: 'wide-awake',
      when: { flags: ['night'], notFlags: ['night-walk'] },
      cinematic: true,
      then: [
        { effect: 'fade-from-black' },
        { say: [
          { who: 'narrator', text: 'Snoring from every direction. Tabby’s eyes snap open.' },
          { who: 'tabby', mood: 'worried', text: '(thinking) Alligator on camera. Shoes. Files. It all fits too neatly. Like somebody laid it out for me.' },
          { who: 'tabby', text: '(thinking) I can’t think on an empty stomach. Juice first. Then I’ll look at everything again.' },
        ] },
        { flag: 'night-walk' },
      ],
    },
  ],
  hotspots: [
    // Not in the script: something to say if she's poked at them on the way out.
    {
      id: 'sleepers',
      label: 'Everyone, asleep',
      quiet: true,
      rect: [0, 0, 1, 1],
      when: { flags: ['night'] },
      look: [{ say: { who: 'tabby', text: '(thinking) Zoe snores in time with something. Freya has lined up her blanket with the shelf.' } }],
    },
    {
      id: 'gerald-asleep',
      label: 'Gerald, asleep',
      quiet: true,
      rect: [0, 0, 1, 1],
      when: { flags: ['night'] },
      look: [{ say: { who: 'gerald', mood: 'sleepy', text: '(asleep) ...Snore. No. Tried snore...' } }],
    },
  ],
  characters: [
    { character: 'gerald', at: [640, 600], height: 198, when: { notFlags: ['alvin-locked-up'] } },
    { character: 'alvin', at: [640, 600], height: 205, when: { notFlags: ['alvin-locked-up'] } },
    { character: 'zoe', at: [640, 600], height: 178, when: gathered },
    { character: 'freya', at: [640, 600], height: 205, when: gathered },
    { character: 'marcus', at: [640, 600], height: 165, when: gathered },
    { character: 'alex', at: [640, 600], height: 176, when: gathered },
    { character: 'montegro', at: [640, 600], height: 182, when: gathered },
  ],
  exits: [{ to: 'mall', label: 'Tiptoe out', side: 'left', spawn: [200, 640], when: { flags: ['night'] } }],
};
