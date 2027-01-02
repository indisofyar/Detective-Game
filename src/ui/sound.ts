import { getItem, setItem } from '../engine/storage';
import { type Background, type BackgroundId, backgrounds, secondTakes, type Layer, levels, type SoundKey, soundUrl, sounds } from '../content/sounds';

export const MUTED_KEY = 'tabby-muted';
/** The background the player picked: its id, or 'off'. */
export const BACKGROUND_KEY = 'tabby-background';

/** How long one background takes to fade out, and the next to fade in, in seconds. */
const SWITCH = 0.8;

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
  /** Which take played last, for sounds that have two. */
  private lastTake = new Map<SoundKey, SoundKey>();
  muted = false;
  /** What this room can have under it, and which the player wants. */
  private offered: readonly BackgroundId[] = [];
  private choice: BackgroundId | 'off' | null = null;
  private bed: { id: BackgroundId; gain: GainNode; timer: number; extraAt: number; stopped: boolean } | null = null;

  constructor() {
    this.loadSettings();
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

  /** Reads the saved mute and background settings. */
  loadSettings(): void {
    this.muted = getItem(MUTED_KEY) === '1';
    const saved = getItem(BACKGROUND_KEY);
    this.choice = saved === 'off' || (saved && saved in backgrounds) ? (saved as BackgroundId | 'off') : null;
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
    this.syncBackground();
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

  /** Plays a sound once, at `volume` times its own level. The returned function stops it early (with a short fade). */
  play(key: SoundKey, volume = 1): () => void {
    const second = secondTakes[key];
    if (second) {
      const again = this.lastTake.get(key) === key;
      this.lastTake.set(key, again ? second : key);
      if (again) key = second;
    }
    let stop = () => {};
    let stopped = false;
    const ctx = this.context();
    if (!ctx || !this.master) return () => {};
    const start = (buf: AudioBuffer) => {
      if (stopped) return;
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      gain.gain.value = volume * (levels[key] ?? 1);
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

  // ---------------------------------------------------------------- backgrounds

  /** The room she's in now. Nothing offered: whatever was playing fades out. */
  setRoom(offered: readonly BackgroundId[] = []): void {
    this.offered = offered;
    this.syncBackground();
  }

  /** What should be playing: the player's pick if this room has it, or else the room's first. */
  get background(): BackgroundId | 'off' | null {
    if (!this.offered.length) return null;
    if (this.choice === 'off') return 'off';
    return this.choice && this.offered.includes(this.choice) ? this.choice : this.offered[0];
  }

  get backgroundName(): string {
    const b = this.background;
    return b && b !== 'off' ? backgrounds[b].name : 'off';
  }

  /** Moves on to this room's next background, with silence after the last. */
  nextBackground(): void {
    const now = this.background;
    if (!now) return;
    const all = [...this.offered, 'off' as const];
    this.choice = all[(all.indexOf(now) + 1) % all.length];
    setItem(BACKGROUND_KEY, this.choice);
    this.syncBackground();
  }

  private syncBackground(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return; // starts with the first tap
    const want = this.background === 'off' ? null : this.background;
    if (this.bed?.id === want) return;
    if (this.bed) {
      const old = this.bed;
      old.stopped = true;
      clearTimeout(old.timer);
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, SWITCH / 3);
      setTimeout(() => old.gain.disconnect(), SWITCH * 2000);
      this.bed = null;
    }
    if (!want) return;
    const bg: Background = backgrounds[want];
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, ctx.currentTime, SWITCH / 3);
    gain.connect(this.master);
    const bed = { id: want, gain, timer: 0, extraAt: ctx.currentTime + (bg.extra?.first ?? 0), stopped: false };
    this.bed = bed;
    void Promise.all(bg.layers.map((l) => this.buffer(l.key))).then((bufs) => {
      if (bed.stopped) return;
      const next = bg.layers.map(() => ctx.currentTime + 0.05);
      // Audio time stands still while the game is in the background, so this only ever looks a few seconds ahead.
      const tick = () => {
        bg.layers.forEach((layer, i) => {
          const buf = bufs[i];
          if (!buf || next[i] >= ctx.currentTime + 4) return;
          this.pass(layer, buf, gain, next[i]);
          next[i] += layer.every;
        });
        if (bg.extra && ctx.currentTime >= bed.extraAt) {
          const [least, most] = bg.extra.between;
          bed.extraAt = ctx.currentTime + least + Math.random() * (most - least);
          const noise = bg.extra;
          void this.buffer(noise.key).then((b) => b && !bed.stopped && this.pass({ every: Infinity, fade: 0, volume: noise.volume }, b, gain, ctx.currentTime));
        }
        bed.timer = window.setTimeout(tick, 1000);
      };
      tick();
    });
  }

  /** Plays a layer's file once through, from `at`, fading in and out over the passes either side. */
  private pass({ every, fade, volume }: Omit<Layer, 'key'>, buf: AudioBuffer, to: GainNode, at: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    gain.gain.value = volume;
    if (fade) {
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(volume, at + fade);
      gain.gain.setValueAtTime(volume, at + every);
      gain.gain.linearRampToValueAtTime(0, at + every + fade);
    }
    src.connect(gain).connect(to);
    src.onended = () => gain.disconnect();
    src.start(at);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    setItem(MUTED_KEY, m ? '1' : '0');
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05);
  }
}

export const sound = new Sound();
