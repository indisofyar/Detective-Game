import type { Condition, Deduction } from './types';

export interface GameState {
  version: 2;
  scene: string;
  flags: string[];
  /** Word ids in the order they were found. */
  words: string[];
  /** Photo ids in the order they were taken. */
  photos: string[];
  solved: string[];
  /** Wrong tries per deduction id. */
  tries: Record<string, number>;
  /** Talk cards already played, as "conversationId:cardId". */
  played: string[];
  film: number;
  /** Where Tabby is standing, so a saved game resumes in the same spot. */
  pos?: [number, number];
}

export const FILM_PER_ROLL = 12;
const SAVE_KEY = 'tabby-slice-save-v2';

export function newGame(startScene: string): GameState {
  return {
    version: 2,
    scene: startScene,
    flags: [],
    words: [],
    photos: [],
    solved: [],
    tries: {},
    played: [],
    film: FILM_PER_ROLL,
  };
}

export function check(state: GameState, cond: Condition | undefined): boolean {
  if (!cond) return true;
  const has = (list: string[], ids?: string[]) => (ids ?? []).every((id) => list.includes(id));
  return (
    has(state.flags, cond.flags) &&
    (cond.notFlags ?? []).every((f) => !state.flags.includes(f)) &&
    has(state.words, cond.words) &&
    has(state.solved, cond.solved) &&
    has(state.photos, cond.photos)
  );
}

/** Adds words not already found. Returns only the new ones. */
export function giveWords(state: GameState, ids: string[]): string[] {
  const fresh = ids.filter((id) => !state.words.includes(id));
  state.words.push(...fresh);
  return fresh;
}

export function setFlag(state: GameState, flag: string): void {
  if (!state.flags.includes(flag)) state.flags.push(flag);
}

export interface DeductionResult {
  correct: number;
  total: number;
  solved: boolean;
  showHint: boolean;
}

/** Blank ids of a deduction, in order. */
export function blanksOf(d: Deduction): { blank: string; answer: string }[] {
  return d.parts.filter((p): p is { blank: string; answer: string } => typeof p !== 'string');
}

/**
 * Checks a filled-in deduction. Like Golden Idol, it tells you how many
 * blanks are right but not which ones. Records the try in state.
 */
export function submitDeduction(
  state: GameState,
  d: Deduction,
  filled: Record<string, string | undefined>,
): DeductionResult {
  const blanks = blanksOf(d);
  const correct = blanks.filter((b) => filled[b.blank] === b.answer).length;
  const solved = correct === blanks.length;
  if (solved) {
    if (!state.solved.includes(d.id)) state.solved.push(d.id);
  } else {
    state.tries[d.id] = (state.tries[d.id] ?? 0) + 1;
  }
  return { correct, total: blanks.length, solved, showHint: !solved && (state.tries[d.id] ?? 0) >= d.hintAfter };
}

export function save(state: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* private mode or storage full: the game still plays, it just won't resume */
  }
}

export function load(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    return s.version === 2 ? s : null;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}
