import { newGame, pairId, setFlag, type GameState } from '../engine/state';
import { boardItems, pairs } from './board';
import { deductions } from './deductions';
import { EVIDENCE } from './quests';
import { words } from './words';

// Chapter select (title screen and pause menu): jump to any part of the story
// with the words, photos and flags a player would have by then. Handy for
// testing a scene without replaying everything before it.

export interface Chapter {
  id: string;
  title: string;
  sub: string;
  state: () => GameState;
}

type Patch = Partial<Pick<GameState, 'flags' | 'words' | 'photos' | 'solved' | 'played'>>;

/** What each part of the story adds, in order. A chapter starts with everything before it. */
const office: Patch = {
  flags: ['at-work', 'has-camera', 'knows-the-way', 'left-work'],
  words: ['bea', 'starlight-mall', 'la-dolce-notte', 'suffolk-st', 'unpaid', 'camera'],
  solved: deductions.map((d) => d.id),
};
const wokeUp: Patch = { flags: ['woke'] };
const restaurant: Patch = {
  flags: ['has-earring', 'left-restaurant'],
  words: ['under-table', 'bea-text', 'all-guests-out', 'ottavio'],
  photos: ['checklist'],
};
const entrance: Patch = { flags: ['event:hello', 'met:gerald', 'theft'], words: ['lockdown'] };
const gathering: Patch = { flags: ['investigating', 'event:gathering'] };
const visited = ['dead-cute', 'sports-store', 'brush', 'techcrazee', 'luxe', 'security-room'].map((id) => `entered:${id}`);
const people = ['zoe', 'freya', 'montegro', 'gerald-case', 'alvin', 'marcus', 'alex'];
const investigation: Patch = {
  flags: [...visited, ...people.map((p) => `met:${p}`)],
  words: [
    'case-smashed', 'odd-footprints', 'smoothies', 'zoe-vouches', 'model-boat', 'alvin-forgot', 'school', 'painting-files', 'alligator',
    'nine-oh-two', 'gerald-away', 'singing-toaster', 'rent-up', 'closet', 'boarding-pass',
    ...EVIDENCE.flatMap((e) => e.done.words ?? []),
  ],
  photos: ['toaster', ...EVIDENCE.flatMap((e) => e.done.photos ?? [])],
  played: people.map((p) => `${p}:where`),
};
const accused: Patch = { flags: ['evidence-given', 'alvin-locked-up', 'night'] };
const juiced: Patch = { flags: ['night-walk', 'has-juice', 'entered:juce'] };
const paired: Patch = {
  flags: ['case-dug'],
  words: ['drowsamba', 'fake-messages', 'closet-nap', 'vacuum-driven', 'files-planted', 'marcus-computer', 'feathered-thief', 'fly-away'],
  solved: pairs.map((p) => pairId(p.id)),
};
const unlocked: Patch = { flags: ['morning'], words: ['secret-room'] };

function after(scene: string, ...patches: Patch[]): GameState {
  const s = newGame(scene);
  for (const p of patches) {
    for (const f of p.flags ?? []) setFlag(s, f);
    for (const key of ['words', 'photos', 'solved', 'played'] as const) s[key] = [...new Set([...s[key], ...(p[key] ?? [])])];
  }
  return s;
}

export const chapters: Chapter[] = [
  { id: 'prologue', title: 'Owlgilvy', sub: 'Late for something', state: () => newGame('owlgilvy') },
  { id: 'dinner', title: 'La Dolce Notte', sub: 'Dinner with Bea', state: () => after('trattoria', office) },
  { id: 'wake-up', title: 'After closing', sub: 'Waking up under the table', state: () => after('trattoria', office, wokeUp) },
  { id: 'entrance', title: 'The way out', sub: 'The hall and Gerald', state: () => after('mall', office, wokeUp, restaurant) },
  { id: 'theft', title: 'The Moaning Lizard', sub: 'Stolen, and everyone’s a suspect', state: () => after('mall', office, wokeUp, restaurant, entrance) },
  { id: 'accusation', title: 'The library', sub: 'Gerald’s got his man', state: () => after('library', office, wokeUp, restaurant, entrance, gathering, investigation, { flags: ['evidence-given'] }) },
  { id: 'juice', title: 'Get a juice', sub: 'The mall at night', state: () => after('library', office, wokeUp, restaurant, entrance, gathering, investigation, accused) },
  { id: 'hallway', title: 'The crooked panel', sub: 'Montegro’s hallway', state: () => after('luxe-hallway', office, wokeUp, restaurant, entrance, gathering, investigation, accused, juiced, paired) },
  { id: 'reveal', title: 'The reveal', sub: '8:45 am, at the fountain', state: () => after('mall', office, wokeUp, restaurant, entrance, gathering, investigation, accused, juiced, paired, unlocked) },
];

/** A contained room, which can also be opened on its own, away from the player's save. */
export interface Room {
  scene: string;
  title: string;
  sub: string;
}

/** The state a room opens with when it's opened on its own: the investigation, or the night for JUCE, with everything on the table. */
export function visitState(scene: string): GameState {
  const day: Patch[] = [wokeUp, restaurant, entrance, gathering];
  if (scene !== 'juce') return after(scene, ...day);
  return after(scene, ...day, investigation, accused, { flags: ['night-walk'], words: words.filter((w) => boardItems.includes(w.id)).map((w) => w.id) });
}

export const rooms: Room[] = [
  { scene: 'dead-cute', title: 'Dead Cute', sub: 'Zoe’s emo store' },
  { scene: 'sports-store', title: 'DeKittyLon', sub: 'Freya and her shoes' },
  { scene: 'brush', title: 'BRUSH', sub: 'Alvin’s art store' },
  { scene: 'techcrazee', title: 'Koalatronics', sub: 'Marcus and his gadgets' },
  { scene: 'juce', title: 'JUCE', sub: 'The smoothie bar at night' },
  { scene: 'janitor-closet', title: 'Supply closet', sub: 'Mops, mostly' },
  { scene: 'luxe', title: 'Montegro’s office', sub: 'Model boats and a clean desk' },
  { scene: 'security-room', title: 'Security room', sub: 'Eight screens, nobody watching' },
];
