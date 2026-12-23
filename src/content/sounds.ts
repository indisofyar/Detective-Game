// Sound manifest: key -> file in public/sfx. Content refers to sounds by key
// (Action { sfx }, Line.sfx), never by path. The files are synthesised by
// synth.py in the Claude project's shared files (sounds/), not in the repo.

export const sounds = {
  // Cold open
  'coldopen.photo': 'sfx/coldopen-photo-slide.mp3', // each dinner photo appears (a print being folded)
  'coldopen.clock': 'sfx/coldopen-clock-241.mp3', // title card "2:41 am"
  // The script rewrite (synth-script-sfx.py in the project's sounds/ folder)
  'clock.tick': 'sfx/clock-tick.mp3', // the cold-open clock
  // Recorded, not synthesised: "wine glass clink" (freesound_community, 36036), trimmed and levelled.
  'glass.clink': 'sfx/glass-clink.mp3', // the cold-open toast
  'glass.smash': 'sfx/glass-smash.mp3', // pushing the water glass
  'earring.drop': 'sfx/earring-drop.mp3', // Tabby's earring drops and rolls under the table
  'head.bonk': 'sfx/head-bonk.mp3', // her head meets the underside of the table
  'door.close': 'sfx/door-close.mp3', // Bea leaves
  'chair.crash': 'sfx/chair-crash.mp3', // Tabby's stretch topples a chair
  'cloth.rustle': 'sfx/cloth-rustle.mp3', // crawling out from under the tablecloth
  'breaker.clunk': 'sfx/breaker-clunk.mp3', // cliffhanger: the lights die
  'footsteps': 'sfx/footsteps.mp3', // cliffhanger: someone crosses the dark hall
  'pan.clatter': 'sfx/pan-clatter.mp3', // cliffhanger: inside the trattoria
  // Walking around and using things
  'ui.prompt': 'sfx/ui-prompt.mp3', // a prompt bubble appears (soft page fold)
  'ui.use': 'sfx/ui-use.mp3', // using the nearest thing
  'phone.buzz': 'sfx/phone-buzz.mp3',
  'phone.message': 'sfx/phone-message.mp3',
  'camera.shutter': 'sfx/camera-shutter.mp3', // Tabby documents a clue: the click, then the print winding out
  'paper': 'sfx/paper-bill.mp3', // the bill, the podium checklist
  // Notebook and case page
  'notebook.open': 'sfx/notebook-open.mp3',
  'notebook.close': 'sfx/notebook-close.mp3',
  'word.new': 'sfx/word-new.mp3',
  'word.place': 'sfx/word-place.mp3',
  'word.pickup': 'sfx/word-pickup.mp3',
  'case.wrong': 'sfx/case-wrong.mp3',
  'case.partial': 'sfx/case-partial.mp3',
  'case.solved': 'sfx/case-solved.mp3',
  'exit.unlock': 'sfx/exit-unlock.mp3',
  // Mall entrance and Gerald
  'mall.shutters': 'sfx/mall-shutters.mp3',
  'keypad.press': 'sfx/keypad-press.mp3',
  'keypad.denied': 'sfx/keypad-denied.mp3',
  'palm': 'sfx/palm-rustle.mp3',
  'voice.gerald': 'sfx/gerald-voice.mp3', // text blips under Gerald's lines
  'voice.tabby': 'sfx/tabby-voice.mp3', // text blips under Tabby's lines
  'talk.card': 'sfx/talk-card.mp3',
  'clue.react': 'sfx/clue-react.mp3',
  'clue.shrug': 'sfx/clue-shrug.mp3',
  'gerald.cheek': 'sfx/gerald-cheek.mp3',
  // Cliffhanger
  'blackout': 'sfx/blackout.mp3',
  'neon': 'sfx/neon-flicker.mp3',
} as const;

export type SoundKey = keyof typeof sounds;

/** Which speaker's lines get text blips. */
export const voices: Record<string, SoundKey> = {
  tabby: 'voice.tabby',
  gerald: 'voice.gerald',
};

export function soundUrl(key: SoundKey): string {
  return import.meta.env.BASE_URL + sounds[key];
}
