import type { BackgroundId, SoundKey } from '../content/sounds';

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
  /** Photos in her collection. */
  photos?: string[];
  /** Talk cards already played, as "conversationId:cardId". */
  played?: string[];
}

export type Speaker = 'tabby' | 'narrator' | string; // or a character id

export interface Line {
  who: Speaker;
  text: string;
  /** Portrait mood to show for this line, e.g. 'nervous'. */
  mood?: string;
  /** A sound effect that plays as this line appears. */
  sfx?: SoundKey;
  /** The spoken clip for this line, when it has its own (see content/voices.ts). */
  voice?: SoundKey;
}

/** 'morning' is daylight: the room as it was painted, with no lights of its own. */
export type RoomMood = 'dinner' | 'dark' | 'normal' | 'morning';

/** Both of them (Tabby happy, or mid-moan), Tabby alone (happy, or losing her earring), or just her tail poking out from under the cloth. */
export type DinnerTable = 'happy' | 'both' | 'waiting' | 'tabby';

export type Effect = 'blackout' | 'flash' | 'neon' | 'fade-to-black' | 'fade-from-black' | 'shake' | StoreEffect;

/** Moments that belong to one of the contained stores (src/ui/stores3d.ts). */
export type StoreEffect = 'dance-flash' | 'dance-spin' | 'nudge-box' | 'straighten-box';

/** Things that happen in the restaurant without a caption (Room3D.play). */
export type Moment = 'earring-drop' | 'duck' | 'cloth-twitch' | 'crawl-out' | 'stretch' | 'glass-tip' | 'glass-smash' | 'neon-buzz' | 'vacuum-zoom';

/** Something Tabby holds up close: it fills the screen behind the dialogue (src/ui/closeup.ts). */
export type CloseUp = 'checklist' | 'reflection' | 'bump' | 'calendar' | 'newspaper' | 'secret-room' | 'galleon-open';

export type Action =
  | { say: Line | Line[] }
  | { give: string[] }
  | { flag: string }
  | { goto: string }
  | { talk: string }
  | { effect: Effect }
  | { roomMood: RoomMood }
  /** Who is at the table during the dinner cold open. */
  | { dinnerTable: DinnerTable }
  /** An animation in the room; the next action waits for it. */
  | { moment: Moment }
  /** The hotspot with this id gives a little shake (the oven flares) while the next action runs. */
  | { nudge: string }
  /** The camera moves in on the dinner table, or back out to follow Tabby. */
  | { view: 'table' | 'glass' | 'room' }
  /** The name of the place on a plain black screen (or paper), before the room fades up. */
  | { placeName: string; sub?: string; on?: 'black' | 'paper' }
  | { closeUp: CloseUp | null }
  /** The player taps the camera and Tabby photographs this for her collection (src/content/photos.ts). Does nothing if she already has. */
  | { photo: string; line?: Line }
  /** A tutorial prompt, at the top of the screen for a while. */
  | { tip: string }
  /** The camera looks at a stage point or a person at this zoom, or goes back to following Tabby. */
  | { look: [number, number] | string | null; zoom?: number }
  /** From here on, the camera moves in on whoever is talking, or stops doing so. */
  | { lookAtSpeaker: boolean }
  /** People walk to these stage points, all at once. Anyone who `leaves` fades as they get there. */
  | { walk: { who: string; to: [number, number]; leaves?: boolean }[] }
  /** Tabby lays her photos out and joins them in pairs (src/content/board.ts), until every pair is found or the player leaves. */
  | { board: true }
  /** The player shows a piece of evidence: each answer is a word id or 'photo:<id>', or a list of either that will all do. */
  | { present: { prompt: string; answer: (string | string[])[]; hint: string } }
  /** Makes the notebook button pulse until it's used. */
  | { pulse: 'notebook' }
  | { wait: number }
  | { photoReel: ArtKey[] }
  | { title: string; sub?: string }
  /** Full-screen text on a solid background. 'kitty' is a yellow-spined Kitty Keene book card. */
  | { textCard: string; sub?: string; style?: 'plain' | 'kitty' | 'sound'; hold?: number }
  /** A full-screen analog clock whose hands sweep from one time to another, ticking. */
  | { clock: { from: string; to: string } }
  /** Tabby picks one option; its actions run. */
  | { choice: { prompt?: string; options: { label: string; then: Action[] }[] } }
  /** Plays a sound; `wait` holds the next action for that many ms. */
  | { sfx: SoundKey; wait?: number }
  /** Ends the conversation this card belongs to. */
  | { leave: true }
  | { end: true };

// World coordinates: every scene is a strip 720px tall and `width` px wide
// (1680 for a 21:9 background). x runs left to right, y top to bottom.

export interface Hotspot {
  id: string;
  label: string;
  /** The tappable area on the background, in world px: [x, y, width, height]. */
  rect: [number, number, number, number];
  /** A picture drawn to fill the rect, for things that aren't in the background art. */
  art?: ArtKey;
  /** Where Tabby stands to use it, in world px. Defaults to just below the rect. */
  stand?: [number, number];
  when?: Condition;
  /** Interacted with normally. */
  look: Action[];
  /** What the bubble over it says, instead of "Look: <label>". */
  prompt?: string;
  /** No star on it, though it can still be looked at. */
  quiet?: boolean;
}

export interface CharacterPlacement {
  character: string;
  /** Tells two placements of one character in a room apart. Its key in the room is c:<id>. The character's own id if left out. */
  id?: string;
  /** Where their feet are, in world px. */
  at: [number, number];
  /** Drawn height in px at the front of the floor. */
  height: number;
  facing?: 'left' | 'right';
  when?: Condition;
  /** Left out for someone who is only there for a cut scene. */
  conversation?: string;
}

export interface Exit {
  to: string;
  label: string;
  /** Which edge of the room it is on. Walking into that edge uses it. */
  side: 'left' | 'right';
  /** It is at the front of the room: its arrow points down. */
  front?: boolean;
  /** The room's doorway it uses (RoomExit3D.to), if that isn't named after `to`: two exits can share a door. */
  door?: string;
  /** There is no room behind it yet: Tabby says this instead of going in. */
  shut?: Line[];
  /** The way out is to finish this case page (a deduction id). Once she has every word for it, she says this instead of `shut` and her notebook opens on that page. */
  sentence?: { id: string; ready: Line[] };
  /** Where Tabby appears in the next scene, in its world px. */
  spawn: [number, number];
  when?: Condition;
  /** If set and the condition fails, the exit says this instead. */
  locked?: { when: Condition; say: Line[]; then?: Action[] };
  /** Runs instead of going to `to`, for a way out that has no room behind it yet. */
  then?: Action[];
}

export interface Scene {
  id: string;
  name: string;
  /**
   * A room off the mall that the chapter screen (or ?scene=<id>) can also open on
   * its own. Opened that way, playing it never touches the player's save.
   */
  contained?: boolean;
  background: ArtKey;
  /** Optional override of the background once a condition holds. */
  backgroundWhen?: { when: Condition; art: ArtKey }[];
  /** Background noise and music the player can switch between here (sounds.ts). The first plays until they pick. */
  ambience?: readonly BackgroundId[];
  /** World width in px (the height is always 720). */
  width: number;
  /** The walkable floor band: Tabby's feet stay between these y values. */
  floor: { top: number; bottom: number };
  /** Where Tabby starts on a new game or a jump to this scene. */
  spawn: [number, number];
  /** Run once, the first time the player enters. */
  onFirstEnter?: Action[];
  /**
   * Story moments. Whenever nothing else is going on, the first one that hasn't been
   * played and whose condition holds plays, then the next. One that's cut short by
   * closing the game plays again from its start. A goto must be its last action.
   */
  events?: SceneEvent[];
  /** When to show the room's drawings that aren't a hotspot or a character, by their key in the room ('x:<name>'). */
  show?: Record<string, Condition>;
  hotspots: Hotspot[];
  characters: CharacterPlacement[];
  exits: Exit[];
}

export interface SceneEvent {
  id: string;
  when: Condition;
  /** Hides the buttons while it plays. */
  cinematic?: boolean;
  then: Action[];
}

/** Where in the main hall to go for it, for the gold sign that points the way. */
export interface Signpost {
  /** A doorway (the room it leads to), or 'c:<character>' or 'h:<hotspot>' in the hall. */
  to: string;
  label: string;
}

export interface QuestStep {
  label: string;
  done: Condition;
  /** Only listed until it's done, for a nudge toward something that was missed. */
  nudge?: boolean;
  sign?: Signpost;
}

/** Something to do, shown under the name of the place and on the Quests page of the notebook. */
export interface Quest {
  id: string;
  title: string;
  start: Condition;
  /** Left out when it's done once every step is. */
  done?: Condition;
  steps?: QuestStep[];
  /** For a quest without steps, or one whose steps are all in the same place. */
  sign?: Signpost;
}

/** Two pieces of evidence that belong together: word ids, or 'photo:<id>'. */
export interface EvidencePair {
  id: string;
  items: [string, string];
  /** Given after a few wrong guesses while this pair is still missing. */
  hint: string;
  then: Action[];
}

export interface Character {
  id: string;
  name: string;
  /** What they do, under their name when they talk. */
  role: string;
  /** mood -> art key. Must include 'neutral'. */
  portraits: Record<string, ArtKey>;
  sprite: ArtKey;
  /** Shown instead of `sprite` while walking (side view). */
  spriteWalk?: ArtKey;
  /** Ordered walk-cycle frames (4-frame single stride or 8-frame varied double stride). */
  spriteWalkFrames?: ArtKey[];
  /** Optional blinked variants keyed by 0-based index into `spriteWalkFrames`. */
  spriteWalkBlinkFrames?: Record<number, ArtKey>;
  /** Optional standing idle pose frames (eye blink, tail curl). */
  spriteIdle?: {
    blink?: ArtKey;
    tail?: ArtKey;
  };
  /** Which way the sprite art faces. Used to flip it when they turn. */
  spriteFaces?: 'left' | 'right';
  /** The colour of their role on their name plate, and of the light behind them when they talk. */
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
  /** The first talk stops after the intro, with no cards. */
  introEnds?: boolean;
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

/** A sentence with gaps the player fills with word chips. */
export interface Sentence {
  id: string;
  parts: DeductionPart[];
  /** After this many wrong tries, the hint shows. */
  hintAfter: number;
  hint: string;
  /** Lines Tabby says when a particular word is in a particular blank on a wrong try. */
  wrong?: { blank: string; word: string; say: string }[];
}

/** A photo in Tabby's collection, and the sentence that explains it. */
export interface Photo {
  id: string;
  art: ArtKey;
  /** What the picture shows, for screen readers. */
  alt: string;
  parts: DeductionPart[];
  hint: string;
  wrong?: Sentence['wrong'];
  /** What Tabby thinks once the sentence is right. */
  solvedSay: string;
}

export interface Deduction extends Sentence {
  /** The case name, shown like the title on a Nancy Mew book spine. */
  case?: string;
  title: string;
  /** Shown in the notebook once this holds. */
  when: Condition;
  onSolve: Action[];
}
