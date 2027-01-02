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
  // Spoken lines (voices.ts decides which line gets which)
  'tabby.happy-l1': 'sfx/voices/tabby/happy-l1.mp3',
  'tabby.happy-l2': 'sfx/voices/tabby/happy-l2.mp3',
  'tabby.happy-m1': 'sfx/voices/tabby/happy-m1.mp3',
  'tabby.happy-m2': 'sfx/voices/tabby/happy-m2.mp3',
  'tabby.happy-s1': 'sfx/voices/tabby/happy-s1.mp3',
  'tabby.neutral-l1': 'sfx/voices/tabby/neutral-l1.mp3',
  'tabby.neutral-l2': 'sfx/voices/tabby/neutral-l2.mp3',
  'tabby.neutral-m1': 'sfx/voices/tabby/neutral-m1.mp3',
  'tabby.neutral-m2': 'sfx/voices/tabby/neutral-m2.mp3',
  'tabby.neutral-m3': 'sfx/voices/tabby/neutral-m3.mp3',
  'tabby.neutral-s1': 'sfx/voices/tabby/neutral-s1.mp3',
  'tabby.neutral-s2': 'sfx/voices/tabby/neutral-s2.mp3',
  'tabby.neutral-s3': 'sfx/voices/tabby/neutral-s3.mp3',
  'tabby.ow': 'sfx/voices/tabby/ow.mp3',
  'tabby.smug-l1': 'sfx/voices/tabby/smug-l1.mp3',
  'tabby.smug-m1': 'sfx/voices/tabby/smug-m1.mp3',
  'tabby.smug-m2': 'sfx/voices/tabby/smug-m2.mp3',
  'tabby.smug-s1': 'sfx/voices/tabby/smug-s1.mp3',
  'tabby.worried-l1': 'sfx/voices/tabby/worried-l1.mp3',
  'tabby.worried-l2': 'sfx/voices/tabby/worried-l2.mp3',
  'tabby.worried-m1': 'sfx/voices/tabby/worried-m1.mp3',
  'tabby.worried-m2': 'sfx/voices/tabby/worried-m2.mp3',
  'tabby.worried-m3': 'sfx/voices/tabby/worried-m3.mp3',
  'tabby.worried-s1': 'sfx/voices/tabby/worried-s1.mp3',
  'tabby.worried-s2': 'sfx/voices/tabby/worried-s2.mp3',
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

export type SoundKey = keyof typeof sounds;

/** Which speaker's lines get text blips, in rooms that aren't voiced yet (voices.ts). */
export const voices: Record<string, SoundKey> = {
  tabby: 'voice.tabby',
  gerald: 'voice.gerald',
};

export function soundUrl(key: SoundKey): string {
  return import.meta.env.BASE_URL + sounds[key];
}
