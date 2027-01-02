import type { Line } from '../engine/types';
import type { SoundKey } from './sounds';

// Spoken lines in casual elvish: ElevenLabs takes, cut up by split.py in the
// Claude project's shared files (sounds/elevenlabs/). Bea and Terrence have a
// clip for each line (Line.voice). Tabby talks far more, so she draws from a
// bank of phrases, picked by her mood and how long the line is.

/** The rooms that are voiced so far. Everywhere else still uses the old blips. */
export const VOICED_SCENES: readonly string[] = ['owlgilvy', 'trattoria'];

type Bank = Record<'short' | 'medium' | 'long', SoundKey[]>;

const tabby: Record<string, Bank> = {
  neutral: {
    short: ['tabby.neutral-s1', 'tabby.neutral-s2', 'tabby.neutral-s3'],
    medium: ['tabby.neutral-m1', 'tabby.neutral-m2', 'tabby.neutral-m3'],
    long: ['tabby.neutral-l1', 'tabby.neutral-l2'],
  },
  happy: {
    short: ['tabby.happy-s1'],
    medium: ['tabby.happy-m1', 'tabby.happy-m2'],
    long: ['tabby.happy-l1', 'tabby.happy-l2'],
  },
  worried: {
    short: ['tabby.worried-s1', 'tabby.worried-s2'],
    medium: ['tabby.worried-m1', 'tabby.worried-m2', 'tabby.worried-m3'],
    long: ['tabby.worried-l1', 'tabby.worried-l2'],
  },
  smug: {
    short: ['tabby.smug-s1'],
    medium: ['tabby.smug-m1', 'tabby.smug-m2'],
    long: ['tabby.smug-l1'],
  },
};

/** The clip for a line, or null if it has none. `last` is the clip before it, so Tabby doesn't say the same thing twice running. */
export function voiceFor(line: Line, last: SoundKey | null = null): SoundKey | null {
  if (line.voice) return line.voice;
  if (line.who !== 'tabby') return null;
  const bank = tabby[line.mood ?? 'neutral'] ?? tabby.neutral;
  const n = line.text.length;
  const clips = bank[n < 25 ? 'short' : n < 70 ? 'medium' : 'long'];
  // Picked from the words themselves, so a line sounds the same each time.
  let pick = [...line.text].reduce((sum, c) => sum + c.codePointAt(0)!, 0) % clips.length;
  if (clips[pick] === last) pick = (pick + 1) % clips.length;
  return clips[pick];
}
