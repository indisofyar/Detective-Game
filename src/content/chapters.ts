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

const TRATTORIA_WORDS = [
  'under-table', 'bea', 'roz', 'taxi', 'home', 'dot', 't-200', 'rent-notice',
  'all-guests-out', 'sig-o', 'ottavio', 'recipe-book', 'fresh-coffee',
];
const MALL_WORDS = [
  'gerald', 'inside-doors', 'heron-taxi', 'breaker-panel', 'one-short', 'loading-dock',
  'o-signed-out', 'last-guess', 'keyboard-mark', 'gerald-asleep',
];

function at(scene: string, patch: Partial<GameState>): GameState {
  return { ...newGame(scene), ...patch };
}

export const chapters: Chapter[] = [
  {
    id: 'cold-open',
    title: 'Cold open',
    sub: 'Dinner Club, the toast, the clock',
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
    title: 'The Cancelled Taxi',
    sub: 'Every clue found, case page to solve',
    state: () =>
      at('trattoria', {
        flags: ['entered:trattoria', 'has-camera'],
        words: [...TRATTORIA_WORDS],
        photos: ['tablecloth', 'checklist'],
        film: 10,
      }),
  },
  {
    id: 'gerald',
    title: 'Meeting Gerald',
    sub: 'The main entrance',
    state: () =>
      at('mall-entrance', {
        flags: ['entered:trattoria', 'has-camera'],
        words: [...TRATTORIA_WORDS],
        photos: ['tablecloth', 'checklist'],
        solved: ['where-friends'],
        film: 10,
      }),
  },
  {
    id: 'cliffhanger',
    title: 'The cliffhanger',
    sub: 'Ask Gerald “So we’re stuck here?”',
    state: () =>
      at('mall-entrance', {
        flags: [
          'entered:trattoria', 'entered:mall-entrance', 'has-camera', 'met:gerald',
          'heard-doors', 'heard-friends', 'gerald-suspect', 'gerald-napped',
        ],
        words: [...TRATTORIA_WORDS, ...MALL_WORDS],
        photos: ['tablecloth', 'checklist', 'gerald'],
        solved: ['where-friends'],
        film: 9,
      }),
  },
];
