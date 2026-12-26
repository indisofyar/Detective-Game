import { newGame, type GameState } from '../engine/state';

// Chapter select (title screen and pause menu): jump to any point of the slice
// with the words, photos and flags a player would have by then. Handy for
// testing a scene without replaying everything before it.

export interface Chapter {
  id: string;
  title: string;
  sub: string;
  /** Plays the cold open first (only the first chapter). */
  coldOpen?: boolean;
  state: () => GameState;
}

const TRATTORIA_WORDS = ['under-table', 'my-earring', 'head-bump', 'bea-text', 'all-guests-out', 'rent-notice', 'la-dolce-notte', 'nine-am', 'ottavio', 'recipe-book'];
const TRATTORIA_PHOTOS = ['earring', 'checklist', 'rent-notice', 'ottavio'];

function at(scene: string, patch: Partial<GameState>): GameState {
  return { ...newGame(scene), ...patch };
}

export const chapters: Chapter[] = [
  {
    id: 'cold-open',
    title: 'Cold open',
    sub: 'Dinner with Bea, a lost earring',
    coldOpen: true,
    state: () => newGame('trattoria'),
  },
  {
    id: 'wake-up',
    title: 'Waking up',
    sub: 'La Dolce Notte, after dark',
    state: () => at('trattoria', { flags: ['entered:trattoria'] }),
  },
  {
    id: 'case-page',
    title: 'The Missing Earring',
    sub: 'Every clue found, case page to solve',
    state: () =>
      at('trattoria', {
        flags: ['entered:trattoria', 'has-earring'],
        words: [...TRATTORIA_WORDS],
        photos: [...TRATTORIA_PHOTOS],
      }),
  },
  {
    id: 'gerald',
    title: 'Meeting Gerald',
    sub: 'The main entrance',
    state: () =>
      at('mall-entrance', {
        flags: ['entered:trattoria', 'has-earring'],
        words: [...TRATTORIA_WORDS],
        photos: [...TRATTORIA_PHOTOS],
        solved: ['left-behind'],
      }),
  },
  {
    id: 'entrance',
    title: 'Locked in',
    sub: 'The main entrance, after Gerald',
    state: () =>
      at('mall-entrance', {
        flags: ['entered:trattoria', 'entered:mall-entrance', 'has-earring', 'met:gerald'],
        words: [...TRATTORIA_WORDS],
        photos: [...TRATTORIA_PHOTOS],
        solved: ['left-behind'],
      }),
  },
];

/** A contained room: opened from the chapter screen, but not joined to the story yet. */
export interface Room {
  scene: string;
  title: string;
  sub: string;
}

export const rooms: Room[] = [
  { scene: 'dead-cute', title: 'Dead Cute', sub: 'Zoe’s emo store' },
  { scene: 'sports-store', title: 'DeKittyLon', sub: 'Freya and her shoes' },
  { scene: 'brush', title: 'BRUSH', sub: 'Alvin’s art store' },
  { scene: 'techcrazee', title: 'Koalatronics', sub: 'Marcus and his gadgets' },
  { scene: 'juce', title: 'JUCE', sub: 'The robot smoothie bar' },
  { scene: 'janitor-closet', title: 'Janitor’s closet', sub: 'Mops, mostly' },
  { scene: 'luxe', title: 'LUXE', sub: 'Montegro’s office' },
  { scene: 'security-room', title: 'Security room', sub: 'Eight screens, nobody watching' },
];
