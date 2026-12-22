import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

/**
 * Small key/value store for the save and settings. Reads and writes go to
 * localStorage. In the iOS app each write is also copied to the app's own
 * preferences, because iOS may clear a web view's localStorage when the phone
 * runs low on space.
 */
const native = Capacitor.isNativePlatform();

export function getItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage blocked
  }
}

export function setItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode or storage full: the game still plays, it just won't resume */
  }
  if (native) void Preferences.set({ key, value }).catch(() => {});
}

export function removeItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
  if (native) void Preferences.remove({ key }).catch(() => {});
}

/** Puts back anything localStorage has lost. Call once, before the first read. */
export async function restore(keys: string[]): Promise<void> {
  if (!native) return;
  for (const key of keys) {
    if (getItem(key) !== null) continue;
    try {
      const { value } = await Preferences.get({ key });
      if (value !== null) localStorage.setItem(key, value);
    } catch {
      /* nothing to restore */
    }
  }
}
