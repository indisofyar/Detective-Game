import { getItem, setItem } from '../engine/storage';
import { type SoundKey, soundUrl, sounds } from '../content/sounds';

export const MUTED_KEY = 'tabby-muted';

/**
 * Small Web Audio player for the sound effects. Buffers are fetched and
 * decoded up front; the context starts on the first tap or key press
 * (browsers keep audio locked until then). Missing files fail quietly.
 */
class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private raw = new Map<SoundKey, Promise<ArrayBuffer | null>>();
  private loops = new Map<SoundKey, { src: AudioBufferSourceNode; gain: GainNode }>();
  muted = false;

  constructor() {
    this.loadMuted();
    const unlock = () => {
      this.context();
      void this.ctx?.resume();
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    // iOS Safari only counts the end of a touch as a tap that may start audio.
    window.addEventListener('pointerup', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    // Go quiet in the background, and come back after a call or an app switch.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend().catch(() => {});
      else void this.ctx?.resume().catch(() => {});
    });
  }

  /** Reads the saved mute setting. */
  loadMuted(): void {
    this.muted = getItem(MUTED_KEY) === '1';
  }

  /** Starts fetching every sound. Call once at boot. */
  preload(): void {
    for (const key of Object.keys(sounds) as SoundKey[]) {
      if (!this.raw.has(key)) {
        this.raw.set(key, fetch(soundUrl(key)).then((r) => (r.ok ? r.arrayBuffer() : null), () => null));
      }
    }
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(this.ctx.destination);
    this.preload();
    for (const key of this.raw.keys()) void this.buffer(key);
    return this.ctx;
  }

  private async buffer(key: SoundKey): Promise<AudioBuffer | null> {
    const have = this.buffers.get(key);
    if (have) return have;
    const ctx = this.context();
    if (!ctx) return null;
    this.preload();
    const data = await this.raw.get(key);
    if (!data) return null;
    if (this.buffers.has(key)) return this.buffers.get(key)!;
    try {
      const buf = await ctx.decodeAudioData(data.slice(0));
      this.buffers.set(key, buf);
      return buf;
    } catch {
      return null;
    }
  }

  /** Plays a sound once. The returned function stops it early (with a short fade). */
  play(key: SoundKey, volume = 1): () => void {
    let stop = () => {};
    let stopped = false;
    const ctx = this.context();
    if (!ctx || !this.master) return () => {};
    const start = (buf: AudioBuffer) => {
      if (stopped) return;
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      gain.gain.value = volume;
      src.connect(gain).connect(this.master!);
      src.start();
      stop = () => {
        const t = ctx.currentTime;
        gain.gain.setValueAtTime(gain.gain.value, t);
        gain.gain.linearRampToValueAtTime(0, t + 0.08);
        src.stop(t + 0.1);
      };
    };
    const ready = this.buffers.get(key);
    if (ready) start(ready);
    else void this.buffer(key).then((b) => b && start(b));
    return () => {
      stopped = true;
      try {
        stop();
      } catch {
        /* already stopped */
      }
    };
  }

  /** Starts (or retunes) a looping sound. Volume 0 keeps it running silently. */
  loop(key: SoundKey, volume: number): void {
    const cur = this.loops.get(key);
    const ctx = this.ctx;
    if (cur && ctx) {
      cur.gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.15);
      return;
    }
    if (!ctx || !this.master || volume <= 0) return;
    const buf = this.buffers.get(key);
    if (!buf) {
      void this.buffer(key);
      return;
    }
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.15);
    src.connect(gain).connect(this.master);
    src.start();
    this.loops.set(key, { src, gain });
  }

  stopLoop(key: SoundKey): void {
    const cur = this.loops.get(key);
    if (!cur || !this.ctx) return;
    this.loops.delete(key);
    cur.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    cur.src.stop(this.ctx.currentTime + 0.5);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    setItem(MUTED_KEY, m ? '1' : '0');
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05);
  }
}

export const sound = new Sound();
