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

/**
 * Moments whose old sound was taken out and whose ElevenLabs one hasn't been
 * picked yet. They stay silent. To give one its sound, move it up to `sounds`.
 */
export const awaiting = [
  'coldopen.photo', // each dinner photo appears (a print being folded)
  'coldopen.clock', // title card "2:41 am"
  'clock.tick', // the cold-open clock
  'glass.clink', // the cold-open toast
  'glass.smash', // pushing the water glass
  'earring.drop', // Tabby's earring drops and rolls under the table
  'head.bonk', // her head meets the underside of the table
  'door.close', // Bea leaves
  'cloth.rustle', // crawling out from under the tablecloth
  'breaker.clunk', // cliffhanger: the lights die
  'footsteps', // cliffhanger: someone crosses the dark hall
  'ui.prompt', // a prompt bubble appears (soft page fold)
  'ui.use', // using the nearest thing
  'phone.buzz',
  'phone.message',
  'camera.shutter', // Tabby documents a clue: the click, then the print winding out
  'paper', // the bill, the podium checklist
  'notebook.open',
  'notebook.close',
  'word.new',
  'word.place',
  'word.pickup',
  'case.wrong',
  'case.partial',
  'case.solved',
  'exit.unlock',
  'mall.shutters',
  'keypad.press',
  'keypad.denied',
  'palm',
  'talk.card',
  'clue.react',
  'clue.shrug',
  'blackout',
  'neon',
] as const;

export type SoundKey = keyof typeof sounds | (typeof awaiting)[number];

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

/** Where a sound's file is, or null while it's still awaiting one. */
export function soundUrl(key: SoundKey): string | null {
  return key in sounds ? import.meta.env.BASE_URL + sounds[key as keyof typeof sounds] : null;
}
