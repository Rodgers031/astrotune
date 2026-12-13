// src/lib/storage.ts
//
// Tiny typed wrapper around localStorage for the player's saved choices
// (favorites, mood tags, settings, recently played).
//
// Every read is validated: a corrupted or hand-edited entry falls back to the
// default instead of crashing the app on launch, and a blocked/full storage
// never breaks playback — the app just keeps working from memory.

const PREFIX = 'astrotune:';

export function loadStored<T>(
  key: string,
  fallback: T,
  isValid: (value: unknown) => value is T,
): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function saveStored(key: string, value: unknown): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage blocked or full — memory state still works */
  }
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/** Shape of `{ trackId: moodId[] }`. */
export function isStringListMap(value: unknown): value is Record<string, string[]> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.values(value).every((entry) => isStringArray(entry));
}
