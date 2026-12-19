// Content types. Everything the player sees (scenes, lines, clues, puzzles)
// is plain data written against these types in src/content/.

/** Key into the art manifest (src/content/art.ts). Never a file path. */
export type ArtKey = string;

export type WordKind = 'person' | 'place' | 'thing' | 'idea' | 'time';

export interface Word {
  id: string;
  text: string;
  kind: WordKind;
}

/** All listed requirements must hold. */
export interface Condition {
  flags?: string[];
  notFlags?: string[];
  words?: string[];
  solved?: string[];
  photos?: string[];
}

export type Speaker = 'tabby' | 'narrator' | string; // or a character id

export interface Line {
  who: Speaker;
  text: string;
  /** Portrait mood to show for this line, e.g. 'nervous'. */
  mood?: string;
}

export type Action =
  | { say: Line | Line[] }
  | { give: string[] }
  | { flag: string }
  | { goto: string }
  | { talk: string }
  | { effect: 'blackout' | 'flash' | 'neon' }
  | { photoReel: ArtKey[] }
  | { title: string; sub?: string }
  | { end: true };

export interface Hotspot {
  id: string;
  label: string;
  /** Position on the 1280x720 stage, in percent: [left, top, width, height]. */
  rect: [number, number, number, number];
  when?: Condition;
  /** Tapped normally. */
  look: Action[];
  /** Tapped with the camera out. Leave out if it isn't worth a shot. */
  photo?: PhotoShot;
}

export interface PhotoShot {
  id: string;
  art: ArtKey;
  caption: string;
  /** What Tabby says when the photo develops. */
  then: Action[];
}

export interface CharacterPlacement {
  character: string;
  /** Position on stage in percent: [left, top, width, height]. */
  rect: [number, number, number, number];
  when?: Condition;
  conversation: string;
  photo?: PhotoShot;
}

export interface Exit {
  to: string;
  label: string;
  /** Where the exit arrow sits: [left, top] in percent. */
  at: [number, number];
  when?: Condition;
  /** If set and the condition fails, the exit shows but says this instead. */
  locked?: { when: Condition; say: Line[] };
}

export interface Scene {
  id: string;
  name: string;
  background: ArtKey;
  /** Optional override of the background once a condition holds. */
  backgroundWhen?: { when: Condition; art: ArtKey }[];
  /** Run once, the first time the player enters. */
  onFirstEnter?: Action[];
  hotspots: Hotspot[];
  characters: CharacterPlacement[];
  exits: Exit[];
}

export interface Character {
  id: string;
  name: string;
  /** mood -> art key. Must include 'neutral'. */
  portraits: Record<string, ArtKey>;
  sprite: ArtKey;
  /** The colour of their name in the dialogue box. */
  color: string;
}

export interface TalkCard {
  id: string;
  label: string;
  when?: Condition;
  lines: Line[];
  then?: Action[];
}

export interface Conversation {
  id: string;
  character: string;
  /** Played the first time you talk to them. */
  intro: Line[];
  introThen?: Action[];
  /** Played on later visits. */
  greeting: Line[];
  cards: TalkCard[];
  /**
   * Responses when the player shows them a notebook word. Each word can have
   * several variants; the first whose `when` holds is used.
   */
  aboutWord: Record<string, WordReply[]>;
  /** When they have nothing to say about a word. */
  shrug: Line[];
}

export interface WordReply {
  when?: Condition;
  lines: Line[];
  then?: Action[];
}

export type DeductionPart = string | { blank: string; answer: string };

export interface Deduction {
  id: string;
  title: string;
  /** Shown in the notebook once this holds. */
  when: Condition;
  parts: DeductionPart[];
  /** After this many wrong tries, the hint shows. */
  hintAfter: number;
  hint: string;
  onSolve: Action[];
}
