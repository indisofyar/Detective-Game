import type { Photo } from '../engine/types';

// Photos Tabby takes when she looks at something worth documenting (the
// { photo: '<id>' } action). Each lands in the Photos tab of the notebook with a
// sentence to build around it. As on the case pages, strings are printed and
// { blank, answer } is a gap for a word chip from words.ts.
//
// The sentences are optional: nothing in the story waits for them. The photos
// themselves are the evidence: every one but the checklist is laid out on the
// table at JUCE (board.ts).

export const photos: Photo[] = [
  {
    id: 'checklist',
    art: 'photo.clue-checklist',
    alt: 'The closing checklist: “All guests out” is ticked, and signed with a looping O',
    parts: ['The looping O looks like ', { blank: 'a', answer: 'ottavio' }, '. He ticked “', { blank: 'b', answer: 'all-guests-out' }, '” while I was still ', { blank: 'c', answer: 'under-table' }, '.'],
    hint: 'Whose name starts with an O? There’s a rota by the kitchen door. Then: what did he tick, and where was I?',
    solvedSay: 'Next time I’m leaving him a very small tip.',
  },
  {
    id: 'footprints',
    art: 'photo.clue-footprints',
    alt: 'Muddy, clawed footprints that stop in the middle of a tiled floor',
    parts: ['These ', { blank: 'a', answer: 'odd-footprints' }, ' are right beside ', { blank: 'b', answer: 'case-smashed' }, ', and then they just stop.'],
    hint: 'What are they, and what are they next to?',
    solvedSay: 'Nobody walks to the middle of a floor and vanishes.',
  },
  {
    id: 'feather',
    art: 'photo.clue-feather',
    alt: 'A brown feather caught on a jagged edge of broken glass',
    parts: ['A feather, caught in the glass of ', { blank: 'a', answer: 'case-smashed' }, '.'],
    hint: 'Where did I find it?',
    solvedSay: 'It’s a very big feather.',
  },
  {
    id: 'robo-vacuum',
    art: 'photo.clue-robo-vacuum',
    alt: 'The robo vacuum in its dock, with green scuffs on its bumper',
    parts: ['Green scuffs on the bumper. The ', { blank: 'a', answer: 'repair-ticket' }, ' says it drives off on its own.'],
    hint: 'Marcus wrote something about it. It’s stuck to his till.',
    solvedSay: 'So what did it bump into?',
  },
  {
    id: 'zoe-phone',
    art: 'photo.clue-zoe-phone',
    alt: 'Zoe’s phone. The last message is from Alvin at 8:50 pm: “smoothie? x”',
    parts: ['This message is why Zoe went for ', { blank: 'a', answer: 'smoothies' }, '.'],
    hint: 'Where did she say she was?',
    solvedSay: 'She says he never messages first.',
  },
  {
    id: 'alvin-phone',
    art: 'photo.clue-alvin-phone',
    alt: 'Alvin’s phone. The last message is from Zoe at 8:50 pm: “smoothie? x”',
    parts: ['This message is why Alvin went for ', { blank: 'a', answer: 'smoothies' }, '. After that, ', { blank: 'b', answer: 'alvin-forgot' }, '.'],
    hint: 'Where did he go, and what does he say happened next?',
    solvedSay: 'He says Zoe messaged him out of the blue.',
  },
  {
    id: 'alvin-computer',
    art: 'photo.clue-alvin-computer',
    alt: 'Alvin’s computer: a folder called “reference”, last opened at 9:05 pm',
    parts: ['A folder of ', { blank: 'a', answer: 'painting-files' }, ' on Alvin’s computer, last opened at 9:05 pm.'],
    hint: 'What’s in the folder?',
    solvedSay: 'Why would a painter need to know where the cameras are?',
  },
  {
    id: 'alvin-jacket',
    art: 'photo.clue-alvin-jacket',
    alt: 'The dusty sleeve of Alvin’s jacket, with a pointy purple leaf stuck to it',
    parts: ['Dust, and a pointy purple leaf. ', { blank: 'a', answer: 'alvin-forgot' }, ' where they came from.'],
    hint: 'What does he say when I ask him about it?',
    solvedSay: 'I’ve seen a leaf like that before somewhere.',
  },
  {
    id: 'security-still',
    art: 'photo.clue-security-still',
    alt: 'A security camera still: a big green figure with a tail lifts the painting out of its smashed case',
    parts: ['The ', { blank: 'a', answer: 'alligator' }, ' at ', { blank: 'b', answer: 'nine-oh-two' }, '. Nobody saw it, because ', { blank: 'c', answer: 'gerald-away' }, '.'],
    hint: 'What’s in the picture, when was it, and who should have seen it? There’s a puzzle on the desk with a time on it.',
    solvedSay: 'It all looks very clear. Almost too clear.',
  },
  {
    id: 'toaster',
    art: 'photo.clue-toaster',
    alt: 'Marcus’s photo of his toaster, taken at 9:05 pm. A laptop glows behind it',
    parts: ['Marcus says he was fixing his ', { blank: 'a', answer: 'singing-toaster' }, ' at 9:05 pm.'],
    hint: 'What was he fixing?',
    solvedSay: 'As alibis go, it’s a very shiny one.',
  },
  {
    id: 'supply-closet',
    art: 'photo.clue-supply-closet',
    alt: 'A big smudge on a dusty closet wall, and little wheel tracks leading up to it',
    parts: ['Somebody big leaned on the wall of ', { blank: 'a', answer: 'closet' }, '.'],
    hint: 'Where was I when I took this?',
    solvedSay: 'And something small drove in after them.',
  },
  {
    id: 'boarding-pass',
    art: 'photo.clue-boarding-pass',
    alt: 'A crumpled boarding pass for 11 am on the 18th of October, and a small brass key with an M on it',
    parts: ['A ', { blank: 'a', answer: 'boarding-pass' }, ' for tomorrow at 11 am. It was in the bin with ', { blank: 'b', answer: 'm-key' }, '.'],
    hint: 'Alex found two things in the bin by the fountain.',
    solvedSay: 'Who throws away a flight?',
  },
];

export const photoById = new Map(photos.map((p) => [p.id, p]));
