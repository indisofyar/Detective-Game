// Sound manifest: key -> file in public/sfx. Content refers to sounds by key
// (Action { sfx }, Line.sfx), never by path. Every file is an
// ElevenLabs take.

export const sounds = {
  // Owlgilvy. ElevenLabs takes the user picked, cut and levelled by make-game-files.sh
  // in the Claude project's shared files (sounds/elevenlabs/office/).
  'office.camera-pickup': 'sfx/office/camera-pickup.mp3',
  'office.camera-wind': 'sfx/office/camera-wind.mp3', // winding the film on, then one click
  'office.calendar': 'sfx/office/calendar-page.mp3',
  'office.lanyard': 'sfx/office/lanyard.mp3',
  'office.book': 'sfx/office/book-pull.mp3',
  'office.door': 'sfx/office/office-door.mp3', // creaks open, shuts 2.6 s in
  'office.photocopier': 'sfx/office/photocopier.mp3', // wakes up by itself now and then
  'bg.open-window': 'sfx/office/bg-open-window.mp3',
  'bg.winding-down': 'sfx/office/bg-winding-down.mp3',
  'bg.clue-walk': 'sfx/office/bg-clue-walk.mp3',
  // The rest of the game, in the same folders as the user's ElevenLabs assets. Cut and levelled by
  // make-game-files.py in the Claude project's shared files (sounds/elevenlabs/game/).
  // Restaurant
  'coldopen.photo': 'sfx/restaurant/dinner-photo.mp3', // each dinner photo appears (a print being folded)
  'glass.clink': 'sfx/restaurant/glass-clink.mp3', // the cold-open toast
  'glass.smash': 'sfx/restaurant/glass-smash.mp3', // pushing the water glass
  'earring.drop': 'sfx/restaurant/earring-drop.mp3', // Tabby's earring drops and rolls under the table
  'head.bonk': 'sfx/restaurant/head-bonk.mp3', // her head meets the underside of the table
  'cloth.rustle': 'sfx/restaurant/tablecloth.mp3', // crawling out from under the tablecloth
  'door.close': 'sfx/restaurant/door-close.mp3', // Bea leaves
  // Mall
  'mall.shutters': 'sfx/mall/shutters.mp3',
  'palm': 'sfx/mall/plastic-palm.mp3',
  'keypad.press': 'sfx/mall/keypad-press.mp3',
  'keypad.denied': 'sfx/mall/keypad-denied.mp3',
  'exit.unlock': 'sfx/mall/unlock.mp3',
  // Phone and paper
  'phone.buzz': 'sfx/phone-and-paper/phone-buzz.mp3',
  'phone.message': 'sfx/phone-and-paper/text-message.mp3',
  'camera.shutter': 'sfx/phone-and-paper/instant-camera.mp3', // Tabby documents a clue: the click, then the print winding out
  'paper': 'sfx/phone-and-paper/paper.mp3', // the bill, the podium checklist
  'paper.2': 'sfx/phone-and-paper/paper-2.mp3',
  // Notebook
  'notebook.open': 'sfx/notebook/open.mp3',
  'notebook.close': 'sfx/notebook/close.mp3',
  'word.new': 'sfx/notebook/new-word.mp3',
  'word.pickup': 'sfx/notebook/pick-up-word.mp3',
  'word.pickup.2': 'sfx/notebook/pick-up-word-2.mp3',
  'word.place': 'sfx/notebook/place-word.mp3',
  // Answers and buttons
  'case.wrong': 'sfx/answers-and-buttons/wrong.mp3',
  'case.partial': 'sfx/answers-and-buttons/nearly.mp3',
  'case.solved': 'sfx/answers-and-buttons/solved.mp3',
  'talk.card': 'sfx/answers-and-buttons/question-card.mp3',
  'clue.react': 'sfx/answers-and-buttons/clue-reaction.mp3',
  'clue.shrug': 'sfx/answers-and-buttons/clue-shrug.mp3',
  'ui.prompt': 'sfx/answers-and-buttons/hint.mp3', // a prompt bubble appears (soft page fold)
  'ui.use': 'sfx/answers-and-buttons/tap.mp3', // using the nearest thing
  // Night
  'clock.tick': 'sfx/night/clock-tick.mp3', // the cold-open clock
  'coldopen.clock': 'sfx/night/clock-241.mp3', // title card "2:41 am"
  'breaker.clunk': 'sfx/night/breaker.mp3', // cliffhanger: the lights die
  'footsteps': 'sfx/night/footsteps.mp3', // cliffhanger: someone crosses the dark hall
  'blackout': 'sfx/night/blackout.mp3',
  'neon': 'sfx/night/neon.mp3',
  // Spoken lines (voices.ts decides which line gets which)
  'bea.calling': 'sfx/voices/bea/calling.mp3',
  'bea.careful': 'sfx/voices/bea/careful.mp3',
  'bea.fond': 'sfx/voices/bea/fond.mp3',
  'bea.greeting': 'sfx/voices/bea/greeting.mp3',
  'bea.keep-at-it': 'sfx/voices/bea/keep-at-it.mp3',
  'bea.love-it': 'sfx/voices/bea/love-it.mp3',
  'bea.still-bad': 'sfx/voices/bea/still-bad.mp3',
  'terrence.monday': 'sfx/voices/terrence/monday.mp3',
  'terrence.on-the-dot': 'sfx/voices/terrence/on-the-dot.mp3',
  'terrence.sigh': 'sfx/voices/terrence/sigh.mp3',
  'terrence.stern': 'sfx/voices/terrence/stern.mp3',
} as const;

/** Sounds with a second take. They play in turn, so a repeat isn't quite the same. */
export const secondTakes: Partial<Record<SoundKey, SoundKey>> = {
  'paper': 'paper.2',
  'word.pickup': 'word.pickup.2',
};

export type SoundKey = keyof typeof sounds;

/**
 * A file that repeats. Each pass starts `every` seconds after the last one, over
 * the end of it, so there's no gap. `fade` is how long the two take to cross
 * over: 0 for music, which has to come in on the beat.
 */
export interface Layer {
  key: keyof typeof sounds;
  volume: number;
  every: number;
  fade: number;
}

/**
 * Something to play under a room for as long as she's in it. The player picks
 * one in the pause menu. Its layers all play at once.
 */
export interface Background {
  name: string;
  layers: readonly Layer[];
  /** Seconds between odd noises on top, or none. */
  extra?: { key: SoundKey; volume: number; first: number; between: [number, number] };
}

const photocopier: Background['extra'] = { key: 'office.photocopier', volume: 0.22, first: 25, between: [70, 120] };

/** Sound effects turned down from their file's own level, which is 1. */
export const levels: Partial<Record<SoundKey, number>> = {
  'office.book': 0.95,
  'office.calendar': 0.82,
};

const openWindow: Layer = { key: 'bg.open-window', volume: 0.45, every: 17.9, fade: 1.5 };
const officeNoises: Layer = { key: 'bg.winding-down', volume: 0.45, every: 17.9, fade: 1.5 };
// Eight bars at 85 bpm.
const clueWalk: Layer = { key: 'bg.clue-walk', volume: 0.45, every: 32 * 60 / 85, fade: 0 };

export const backgrounds = {
  'open-window': { name: 'Open window', layers: [openWindow], extra: photocopier },
  // This one has a photocopier of its own.
  'winding-down': { name: 'Office noises', layers: [officeNoises] },
  'clue-walk': { name: 'Jazz', layers: [clueWalk], extra: photocopier },
  // The window and the office barely there. Levels the user set by ear in the sound mixer.
  'window-jazz': {
    name: 'Window + jazz',
    layers: [{ ...openWindow, volume: 0.1 }, clueWalk, { ...officeNoises, volume: 0.02 }],
    extra: { ...photocopier, volume: 0.2 },
  },
} as const satisfies Record<string, Background>;

export type BackgroundId = keyof typeof backgrounds;

export function soundUrl(key: SoundKey): string {
  return import.meta.env.BASE_URL + sounds[key];
}
