import { getItem, removeItem, setItem } from './storage';
import type { Condition, Photo, Sentence } from './types';

export interface GameState {
  version: 2;
  scene: string;
  flags: string[];
  /** Word ids in the order they were found. */
  words: string[];
  /** Photo ids in the order they were taken. */
  photos: string[];
  /** Case pages and photo sentences (photoSentenceId) that are right. */
  solved: string[];
  /** Wrong tries per case page or photo sentence id. */
  tries: Record<string, number>;
  /** Talk cards already played, as "conversationId:cardId". */
  played: string[];
  /** Where Tabby is standing, so a saved game resumes in the same spot. */
  pos?: [number, number];
}

/** Bump when the story changes enough that an old save would no longer make sense. */
export const SAVE_KEY = 'tabby-slice-save-v3';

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
  };
}

export function check(state: GameState, cond: Condition | undefined): boolean {
  if (!cond) return true;
  const has = (list: string[], ids?: string[]) => (ids ?? []).every((id) => list.includes(id));
  return (
    has(state.flags, cond.flags) &&
    (cond.notFlags ?? []).every((f) => !state.flags.includes(f)) &&
    has(state.words, cond.words) &&
    has(state.solved, cond.solved)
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

export const photoSentenceId = (photoId: string) => `photo:${photoId}`;

/** The sentence that goes with a photo. */
export function photoSentence(p: Photo): Sentence {
  return { id: photoSentenceId(p.id), parts: p.parts, hintAfter: 2, hint: p.hint, wrong: p.wrong };
}

/** Adds a photo to the collection. False if she already has it. */
export function takePhoto(state: GameState, id: string): boolean {
  if (state.photos.includes(id)) return false;
  state.photos.push(id);
  return true;
}

/** The blanks of a sentence, in order. */
export function blanksOf(d: Pick<Sentence, 'parts'>): { blank: string; answer: string }[] {
  return d.parts.filter((p): p is { blank: string; answer: string } => typeof p !== 'string');
}

/**
 * Checks a filled-in sentence. Like Golden Idol, it tells you how many
 * blanks are right but not which ones. Records the try in state.
 */
export function submitSentence(
  state: GameState,
  d: Sentence,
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
  setItem(SAVE_KEY, JSON.stringify(state));
}

export function load(): GameState | null {
  try {
    const raw = getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    // Saves from before the photo collection don't have the list.
    return s.version === 2 ? { ...s, photos: s.photos ?? [] } : null;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  removeItem(SAVE_KEY);
}
