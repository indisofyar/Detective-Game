import type { Line } from '../engine/types';
import type { SoundKey } from './sounds';

// Spoken lines in casual elvish: ElevenLabs takes, cut up by split.py in the
// Claude project's shared files (sounds/elevenlabs/). Each line names its own
// clip (Line.voice). Tabby is silent in voiced rooms until she has a voice that suits her.

/** The rooms that are voiced so far. Everywhere else still uses the old blips. */
export const VOICED_SCENES: readonly string[] = ['owlgilvy', 'trattoria'];

/** The clip for a line, or null if it has none. */
export function voiceFor(line: Line): SoundKey | null {
  return line.voice ?? null;
}
