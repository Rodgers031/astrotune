// src/utils/lyricsApi.ts
// LRCLib integration for AstroTune — synced (Spotify-style) + plain lyrics.
//
// Matches Track.lyrics shape: { time: number; text: string }[] with optional
// word-level timing for karaoke: { time, text, words?: [{ time, text }] }.

import type { Track } from '../types/music';

export type LyricWord = { time: number; text: string };
export type LyricLine = { time: number; text: string; words?: LyricWord[]; estimated?: boolean };
export type LyricSource = 'lrclib' | 'plain' | 'file';

export type LyricFetchResult = {
  lines: LyricLine[];
  /** True when lines carry real timestamps (synced LRC). False for plain-text fallback. */
  synced: boolean;
  source: LyricSource;
};

type LrcLibResult = {
  id?: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  syncedLyrics: string | null;
  plainLyrics: string | null;
  instrumental?: boolean;
};

/**
 * HTTP error from LRCLIB (non-404). Distinct from fetch() rejection
 * (offline/DNS, a TypeError) so callers can tell "server flaky" apart
 * from "no network". Message format matches the previous plain Errors.
 */
export class LrclibHttpError extends Error {
  status: number;
  constructor(endpoint: string, status: number) {
    super(`LRCLib ${endpoint} failed: ${status}`);
    this.name = 'LrclibHttpError';
    this.status = status;
  }
}

const BASE_URL = 'https://lrclib.net/api';
const CLIENT_HEADER = 'AstroTune/1.0';
const cache = new Map<string, LyricFetchResult | null>(); // null = confirmed "no lyrics"

// --- Persistent cache: survives reloads so repeat plays skip the network ---
// v2 key is stable per song: artist + title ONLY. The old v1 key also
// included album + duration, so a phone rescan (different duration probe,
// changed album tag) missed a song whose lyrics were already stored.
// Every fetched result (synced, plain, or confirmed "no lyrics") is saved
// here, so replaying the same song days later — even offline — reuses it.
const STORAGE_KEY = 'astrotune:lyrics-cache:v2';
const OLD_STORAGE_KEY = 'astrotune:lyrics-cache:v1';
const MAX_CACHE_ENTRIES = 200;

function isLyricWord(value: unknown): value is LyricWord {
  if (!value || typeof value !== 'object') return false;
  const w = value as Record<string, unknown>;
  return typeof w.time === 'number' && Number.isFinite(w.time) && typeof w.text === 'string';
}

function isLyricLine(value: unknown): value is LyricLine {
  if (!value || typeof value !== 'object') return false;
  const line = value as Record<string, unknown>;
  if (typeof line.time !== 'number' || !Number.isFinite(line.time) || typeof line.text !== 'string')
    return false;
  if (line.words !== undefined && (!Array.isArray(line.words) || !line.words.every(isLyricWord)))
    return false;
  return line.estimated === undefined || typeof line.estimated === 'boolean';
}

function isLyricFetchResult(value: unknown): value is LyricFetchResult {
  if (value === null) return true;
  if (!value || typeof value !== 'object') return false;
  const result = value as Record<string, unknown>;
  return (
    Array.isArray(result.lines) &&
    result.lines.every(isLyricLine) &&
    typeof result.synced === 'boolean' &&
    (result.source === 'lrclib' || result.source === 'plain' || result.source === 'file')
  );
}

function loadPersistedCache(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const obj: unknown = JSON.parse(raw);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        for (const [k, v] of Object.entries(obj)) {
          if (isLyricFetchResult(v)) cache.set(k, v);
        }
      }
    }
  } catch {
    /* corrupted storage — start fresh */
    cache.clear();
  }
  migrateOldCache();
}

function preferLyrics(
  candidate: LyricFetchResult | null,
  existing: LyricFetchResult | null | undefined
): LyricFetchResult | null {
  if (existing === undefined) return candidate;
  if (candidate === null) return existing;
  if (existing === null) return candidate;
  if (candidate.synced && !existing.synced) return candidate;
  return existing;
}

/**
 * Old v1 entries were keyed `${artist}::${title}::${album}::${duration}`.
 * Re-key them to the stable v2 artist+title key so songs fetched before
 * this change still replay offline. The v1 copy is removed only after the
 * migrated entries are safely written under v2 (see persistCache).
 */
function migrateOldCache(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(OLD_STORAGE_KEY);
    if (!raw) return;
    const obj: unknown = JSON.parse(raw);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    let migrated = false;
    for (const [oldKey, v] of Object.entries(obj)) {
      if (!isLyricFetchResult(v)) continue;
      const parts = oldKey.split('::');
      if (parts.length < 2) continue;
      const key = stableKey(parts[0], parts[1]);
      if (!key) continue;
      const existing = cache.get(key);
      const chosen = preferLyrics(v, existing);
      if (chosen !== existing) {
        cache.set(key, chosen);
        migrated = true;
      }
    }
    if (migrated) persistCache();
  } catch {
    /* corrupted old storage — ignore it, v2 entries still load */
  }
}

function evictOldest(exemptKey?: string): boolean {
  for (const k of cache.keys()) {
    if (k === exemptKey) continue;
    cache.delete(k);
    return true;
  }
  return false;
}

function persistCache(exemptKey?: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    while (cache.size > MAX_CACHE_ENTRIES) {
      if (!evictOldest(exemptKey)) break;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(cache)));
    } catch {
      // Quota full: drop the oldest other song and retry once. Never drop
      // the song just saved — that is the one the user just played.
      if (!evictOldest(exemptKey)) return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(cache)));
    }
    // v2 save succeeded, so migrated v1 entries are safe under the new key.
    try {
      localStorage.removeItem(OLD_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  } catch {
    /* storage full/blocked — memory cache still works */
  }
}

function setCached(key: string, value: LyricFetchResult | null): void {
  // Delete first so a re-saved song counts as most-recent for eviction.
  cache.delete(key);
  cache.set(key, value);
  persistCache(key);
}

loadPersistedCache();

// --- Per-track .lrc file overrides (user-attached, beat LRCLIB + embedded) ---
const OVERRIDE_PREFIX = 'astrotune:lyrics-override:';

export function getOverrideRaw(trackId: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(OVERRIDE_PREFIX + trackId);
  } catch {
    return null;
  }
}

/** Parse + persist a user-attached .lrc file. Returns parsed lines, or null if unparsable. */
export function saveOverride(trackId: string, rawLrc: string): LyricFetchResult | null {
  const lines = parseLRC(rawLrc);
  if (lines.length === 0) return null;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(OVERRIDE_PREFIX + trackId, rawLrc);
    }
  } catch {
    /* storage blocked — caller still gets parsed lines for this session */
  }
  return { lines, synced: hasRealTiming(lines), source: 'file' };
}

export function getOverride(trackId: string): LyricFetchResult | null {
  const raw = getOverrideRaw(trackId);
  if (!raw) return null;
  const lines = parseLRC(raw);
  if (lines.length === 0) return null;
  return { lines, synced: hasRealTiming(lines), source: 'file' };
}

export function clearOverride(trackId: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(OVERRIDE_PREFIX + trackId);
    }
  } catch {
    /* ignore */
  }
}

export function hasOverride(trackId: string): boolean {
  return getOverrideRaw(trackId) != null;
}

// --- Per-track sync offset (seconds, added to line times), persisted ---
const OFFSET_KEY = 'astrotune:lyrics-offset:v1';

function loadOffsets(): Record<string, number> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(OFFSET_KEY);
    if (!raw) return {};
    const obj: unknown = JSON.parse(raw);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    const offsets: Record<string, number> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'number' && Number.isFinite(v)) offsets[k] = v;
    }
    return offsets;
  } catch {
    return {};
  }
}

export function getOffset(trackId: string): number {
  return loadOffsets()[trackId] ?? 0;
}

export function setOffset(trackId: string, seconds: number): number {
  const clamped = Math.max(-10, Math.min(10, Math.round(seconds * 2) / 2));
  try {
    if (typeof localStorage !== 'undefined') {
      const all = loadOffsets();
      if (clamped === 0) delete all[trackId];
      else all[trackId] = clamped;
      localStorage.setItem(OFFSET_KEY, JSON.stringify(all));
    }
  } catch {
    /* ignore */
  }
  return clamped;
}

// --- Rate limiter: ~1 request/sec, queued (LRCLIB is a free shared service) ---
let lastRequestAt = 0;
const MIN_INTERVAL_MS = 1100;
const REQUEST_TIMEOUT_MS = 12_000;

function abortReason(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException('The operation was aborted.', 'AbortError');
}

async function throttledFetch(url: string, signal?: AbortSignal): Promise<Response> {
  if (signal?.aborted) throw abortReason(signal);

  const controller = new AbortController();
  const onCallerAbort = () => controller.abort(signal ? abortReason(signal) : undefined);
  signal?.addEventListener('abort', onCallerAbort, { once: true });

  const now = Date.now();
  const wait = Math.max(0, lastRequestAt + MIN_INTERVAL_MS - now);
  lastRequestAt = now + wait;
  let throttleTimer: ReturnType<typeof setTimeout> | undefined;
  const timeoutTimer = setTimeout(() => {
    controller.abort(new DOMException('LRCLib request timed out.', 'TimeoutError'));
  }, REQUEST_TIMEOUT_MS);

  try {
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        if (throttleTimer !== undefined) clearTimeout(throttleTimer);
        reject(abortReason(controller.signal));
      };
      if (controller.signal.aborted) {
        onAbort();
        return;
      }
      controller.signal.addEventListener('abort', onAbort, { once: true });
      throttleTimer = setTimeout(() => {
        controller.signal.removeEventListener('abort', onAbort);
        resolve();
      }, wait);
    });

    return await fetch(url, {
      headers: { 'Lrclib-Client': CLIENT_HEADER },
      signal: controller.signal,
    });
  } finally {
    if (throttleTimer !== undefined) clearTimeout(throttleTimer);
    clearTimeout(timeoutTimer);
    signal?.removeEventListener('abort', onCallerAbort);
  }
}

// --- LRC parser: [mm:ss.xx] text (+ enhanced <mm:ss.xx> word tags, [offset:+ms]) ---
const LINE_TAG = /\[(\d+):(\d+(?:\.\d+)?)\]/g;
const WORD_TAG = /<(\d+):(\d+(?:\.\d+)?)>/g;
const OFFSET_TAG = /^\s*\[offset:\s*([+-]?\d+)\s*\]\s*$/i;

function tagToSeconds(min: string, sec: string): number {
  return parseInt(min, 10) * 60 + parseFloat(sec);
}

function parseLineWords(lineTime: number, text: string): LyricWord[] | undefined {
  if (!WORD_TAG.test(text)) return undefined;
  WORD_TAG.lastIndex = 0;
  const words: LyricWord[] = [];
  let lastTime = lineTime;
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  WORD_TAG.lastIndex = 0;
  while ((m = WORD_TAG.exec(text)) !== null) {
    const chunk = text.slice(lastIndex, m.index).trim();
    if (chunk) words.push({ time: lastTime, text: chunk });
    lastTime = tagToSeconds(m[1], m[2]);
    lastIndex = m.index + m[0].length;
  }
  const tail = text.slice(lastIndex).trim();
  if (tail) words.push({ time: lastTime, text: tail });
  return words.length > 0 ? words : undefined;
}

export function parseLRC(raw: string): LyricLine[] {
  const lines: LyricLine[] = [];
  let globalOffsetSec = 0;

  for (const rawLine of raw.split('\n')) {
    const offsetMatch = rawLine.match(OFFSET_TAG);
    if (offsetMatch) {
      globalOffsetSec += parseInt(offsetMatch[1], 10) / 1000;
      continue;
    }
    LINE_TAG.lastIndex = 0;
    const tags = [...rawLine.matchAll(LINE_TAG)];
    if (tags.length === 0) continue;
    const text = rawLine.replace(LINE_TAG, '').replace(WORD_TAG, '').trim();
    if (!text) continue;
    // Multi-tag line without inline word timing: same text at each timestamp.
    const inline = parseLineWords(tagToSeconds(tags[0][1], tags[0][2]), rawLine.replace(LINE_TAG, ''));
    tags.forEach((m, i) => {
      const t = tagToSeconds(m[1], m[2]);
      if (i === 0 && inline) {
        lines.push({ time: t, text, words: inline });
      } else {
        lines.push({ time: t, text });
      }
    });
  }

  const shifted = lines.map((l) => ({
    ...l,
    time: Math.max(0, l.time + globalOffsetSec),
    words: l.words?.map((w) => ({ ...w, time: Math.max(0, w.time + globalOffsetSec) })),
  }));

  return shifted.sort((a, b) => a.time - b.time);
}

/** Heuristic: synced LRC spans real time; plain-text fallback uses ~1ms steps. */
export function hasRealTiming(lines: LyricLine[]): boolean {
  if (lines.length === 0) return false;
  return lines[lines.length - 1].time > 5;
}

/**
 * Fallback for standard line-level LRC: estimate per-word timing by
 * interpolating within each line's window (until the next line starts,
 * +4s for the last line), weighted by word length. Lines that already
 * carry word timestamps are left untouched. Estimates are flagged so
 * the UI can note the approximation.
 */
export function withEstimatedWords(lines: LyricLine[]): LyricLine[] {
  return lines.map((line, i) => {
    if (line.words && line.words.length > 0) return line;
    const parts = line.text.split(' ').filter(Boolean);
    if (parts.length === 0) return line;
    const nextStart = lines[i + 1]?.time ?? line.time + 4;
    const duration = Math.max(0.3, nextStart - line.time);
    const totalChars = parts.reduce((sum, w) => sum + w.length, 0) || 1;
    let cursor = line.time;
    const words: LyricWord[] = parts.map((word, wi) => {
      // Last word absorbs rounding so coverage reaches the window end.
      const wordDuration =
        wi === parts.length - 1
          ? line.time + duration - cursor
          : (word.length / totalChars) * duration;
      const timed = { text: word, time: cursor };
      cursor += wordDuration;
      return timed;
    });
    return { ...line, words, estimated: true };
  });
}

// Fallback: turn plain lyrics into ordered (untimed) lines so the sheet UI
// still has something to render. Detected via `synced: false`.
function plainToLines(plain: string): LyricLine[] {
  return plain
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((text, i) => ({ time: i * 0.001, text }));
}

/**
 * Stable per-song storage key: known artist + title, lowercased.
 * Placeholder artists ("<unknown>", "Unknown artist") collapse to a
 * title-only key, so the same song found under either placeholder hits
 * the same stored record. Album/duration are deliberately NOT in the
 * key — they change across rescans and would orphan stored lyrics.
 */
function stableKey(artist: string, title: string): string {
  const t = title.trim().toLowerCase();
  if (!t) return '';
  const a = isKnownTag(artist) ? artist.trim().toLowerCase() : '';
  return `${a}::${t}`;
}

function buildKey(artist: string, title: string) {
  return stableKey(artist, title);
}

// --- Query variants: broaden the search when the exact tags miss ---
//
// Local file tags are messy: remix suffixes ("Headlights (Flipside Deep House
// Remix)"), multi-artist joins ("Metro Boomin x A$AP Rocky x Roisee").
// LRCLib wants the canonical title + a single artist, so derive fallbacks.
// The original tags are always tried first — variants only add chances.

/** e.g. "Headlights (Flipside Deep House Remix)" -> ["...", "Headlights"] */
function titleVariants(title: string): string[] {
  const out = [title];
  const push = (t: string) => {
    const clean = t.trim();
    if (clean && !out.some((v) => v.toLowerCase() === clean.toLowerCase())) out.push(clean);
  };
  // Trailing parenthetical/bracket: "Song (Remix)" / "Song [Official Video]"
  push(title.replace(/\s*[[(].*?[\])]\s*$/, ''));
  // Trailing " - ...Remix/Edit/Mix/Flip/Bootleg": "Song - DJ X Remix"
  push(title.replace(/\s+-\s+.*(remix|edit|\bmix\b|flip|bootleg|cover)\b.*$/i, ''));
  return out;
}

/** e.g. "Metro Boomin x A$AP Rocky x Roisee" -> ["...", "Metro Boomin"] */
function artistVariants(artist: string): string[] {
  const out = [artist];
  const first = artist
    .split(/\s+[x×&]\s+|\s*,\s*|\s+feat\.?\s+|\s+ft\.?\s+|\s+featuring\s+/i)[0]
    .trim();
  if (first && first.toLowerCase() !== artist.toLowerCase()) out.push(first);
  return out;
}

/**
 * Android MediaStore (and some file tags) hand back placeholders instead of
 * real values: "<unknown>", "Unknown artist", "[Unknown]". Sending those to
 * LRCLib guarantees a miss, so treat them as "no tag at all".
 */
function isKnownTag(value?: string): boolean {
  if (!value) return false;
  const tag = value.trim().toLowerCase().replace(/^[<\[(]|[>\])]$/g, '');
  if (!tag) return false;
  return !/^(unknown|unknown artist|unknown album|unknown title|art[ií]sta desconocido|desconocido)$/.test(
    tag,
  );
}

/** Synthetic album tag from local imports never matches LRCLib — drop it. */
function albumParam(album?: string): string | undefined {
  if (!isKnownTag(album)) return undefined;
  const tag = (album ?? '').trim().toLowerCase();
  if (tag === 'local files') return undefined;
  return album;
}

async function tryGetCached(
  artist: string | undefined,
  title: string,
  album?: string,
  duration?: number,
  signal?: AbortSignal
): Promise<LrcLibResult | null> {
  const params = new URLSearchParams({ track_name: title });
  if (artist) params.set('artist_name', artist);
  if (album) params.set('album_name', album);
  if (duration) params.set('duration', String(Math.round(duration)));

  const res = await throttledFetch(`${BASE_URL}/get-cached?${params.toString()}`, signal);
  if (res.status === 404) return null;
  if (!res.ok) throw new LrclibHttpError('/get-cached', res.status);
  return res.json();
}

async function tryGet(
  artist: string | undefined,
  title: string,
  album?: string,
  duration?: number,
  signal?: AbortSignal
): Promise<LrcLibResult | null> {
  const params = new URLSearchParams({ track_name: title });
  if (artist) params.set('artist_name', artist);
  if (album) params.set('album_name', album);
  if (duration) params.set('duration', String(Math.round(duration)));

  const res = await throttledFetch(`${BASE_URL}/get?${params.toString()}`, signal);
  if (res.status === 404) return null;
  if (!res.ok) throw new LrclibHttpError('/get', res.status);
  return res.json();
}

async function trySearch(
  artist: string | undefined,
  title: string,
  signal?: AbortSignal
): Promise<LrcLibResult[]> {
  // With no usable artist tag, fall back to LRCLib's free-text search.
  const params = new URLSearchParams();
  if (artist) {
    params.set('track_name', title);
    params.set('artist_name', artist);
  } else {
    params.set('q', title);
  }
  const res = await throttledFetch(`${BASE_URL}/search?${params.toString()}`, signal);
  if (!res.ok) throw new LrclibHttpError('/search', res.status);
  const results: LrcLibResult[] = await res.json();
  return Array.isArray(results) ? results : [];
}

/** Prefer synced lyrics, then closest duration match. Lower is better. */
function scoreResult(r: LrcLibResult, duration?: number): number {
  let score = r.syncedLyrics ? 0 : 10_000;
  if (duration && r.duration) score += Math.abs(r.duration - duration);
  return score;
}

/** Compare titles leniently: case, punctuation and "(Remix)" noise ignored. */
function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/[[(].*?[\])]/g, ' ')
    .replace(/\s+(?:feat|ft|featuring)\.?\s+.*$/, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * A title-only search (song has no artist tag) can return anything —
 * "Intro", "Home", "Alive" all exist on dozens of songs. Only keep results
 * whose own title matches, so a phone song never shows another song's words.
 */
function titleMatchesAny(result: LrcLibResult, candidates: string[]): boolean {
  const name = normalizeTitle(result.trackName ?? '');
  if (!name) return true; // server didn't tell us — nothing to check against
  return candidates.some((candidate) => {
    const wanted = normalizeTitle(candidate);
    if (!wanted) return false;
    return name === wanted || name.includes(wanted) || wanted.includes(name);
  });
}

/** Songs longer/shorter than the measured duration can't be the same recording. */
const MAX_DURATION_DRIFT_SEC = 10;

function durationClose(result: LrcLibResult, duration?: number): boolean {
  return !(
    duration &&
    result.duration &&
    Math.abs(result.duration - duration) > MAX_DURATION_DRIFT_SEC
  );
}

function toFetchResult(result: LrcLibResult): LyricFetchResult | null {
  if (result.instrumental) return null;
  if (result.syncedLyrics) {
    const lines = parseLRC(result.syncedLyrics);
    if (lines.length > 0) return { lines, synced: true, source: 'lrclib' };
  }
  if (result.plainLyrics) {
    const lines = plainToLines(result.plainLyrics);
    if (lines.length > 0) return { lines, synced: false, source: 'plain' };
  }
  return null;
}

/**
 * Fetch lyrics for a track, cache in memory + localStorage.
 * Order: /get-cached (lenient) across tag variants → exact /get →
 * /search with duration scoring. Returns null if no lyrics exist anywhere
 * (expected for many fictional mock tracks).
 *
 * Resilience: a transient 429/5xx on one step (LRCLIB overload) falls
 * through to the next lookup instead of aborting the chain — the /search
 * fallback often still succeeds. Throws only when the network itself
 * fails (fetch rejection) or every step errored, so callers can keep
 * "no lyrics found" distinct from the retryable error state.
 */
export async function fetchLyrics(
  artist: string,
  title: string,
  album?: string,
  duration?: number,
  signal?: AbortSignal,
  /** Ignore the cached answer (including a cached "no lyrics"). */
  force = false
): Promise<LyricFetchResult | null> {
  const key = buildKey(artist, title);
  if (!force) {
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
  }
  if (signal?.aborted) throw abortReason(signal);

  const albumName = albumParam(album);
  const titles = titleVariants(title);
  // Songs scanned from the phone often have no artist tag at all ("Unknown
  // artist"). Requiring artist_name made every one of those lookups 404, so
  // search by title only in that case instead of giving up.
  const artistKnown = isKnownTag(artist);
  const artists: (string | undefined)[] = artistKnown
    ? artistVariants(artist)
    : [undefined];

  // True once any step hits a rate-limit/overload response. A miss while
  // degraded can't be trusted, so end in the error (retryable) state.
  let degraded = false;
  async function tolerate<T>(fn: () => Promise<T>): Promise<T | null> {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof LrclibHttpError && (err.status === 429 || err.status >= 500)) {
        degraded = true;
        return null; // fall through to the next lookup step
      }
      // 400s happen for missing/invalid query params (a song with no album
      // tag, a duration of 0). That is a miss for THIS step, not a reason to
      // give up before the search fallback runs.
      if (err instanceof LrclibHttpError && err.status >= 400 && err.status < 500) {
        return null;
      }
      throw err;
    }
  }

  // 1) Lenient exact lookup — cheapest path, handles duration drift.
  for (const t of titles) {
    for (const a of artists) {
      const hit = await tolerate(() => tryGetCached(a, t, albumName, duration, signal));
      if (!hit) continue;
      // A title-only lookup (no artist tag sent) can hit a different song
      // with the same title, and even an exact lookup can return a live/
      // acoustic version. Reject wrong-title / wrong-length hits so the
      // stricter steps below get their chance.
      if (a === undefined && !titleMatchesAny(hit, titles)) continue;
      if (!durationClose(hit, duration)) continue;
      if (hit?.syncedLyrics) {
        const out = toFetchResult(hit);
        if (out) {
          setCached(key, out);
          return out;
        }
      } else if (hit?.plainLyrics && !hit.instrumental) {
        // Keep as fallback candidate; a synced hit may still turn up.
        const out = toFetchResult(hit);
        if (out) {
          setCached(key, out);
          return out;
        }
      }
    }
  }

  // 2) Strict exact lookup for the original tags (needs a real artist tag).
  if (artistKnown) {
    const exact = await tolerate(() => tryGet(artists[0], titles[0], albumName, duration, signal));
    if (exact) {
      const out = toFetchResult(exact);
      if (out) {
        setCached(key, out);
        return out;
      }
    }
  }

  // 3) Fuzzy search across variants — pick best by sync + duration.
  let best: LrcLibResult | null = null;
  let bestScore = Infinity;
  for (const t of titles) {
    for (const a of artists) {
      const results = (await tolerate(() => trySearch(a, t, signal))) ?? [];
      for (const r of results) {
        // Title-only searches have no artist to disambiguate, so verify the
        // result really is this song before trusting its lyrics.
        if (!artistKnown && !titleMatchesAny(r, titles)) continue;
        if (!durationClose(r, duration)) {
          continue;
        }
        const s = scoreResult(r, duration);
        if (s < bestScore) {
          bestScore = s;
          best = r;
        }
      }
      if (best?.syncedLyrics && bestScore === 0) break;
    }
    if (best?.syncedLyrics && bestScore === 0) break;
  }
  if (best) {
    const out = toFetchResult(best);
    setCached(key, out);
    return out;
  }

  if (degraded) {
    // Every lookup errored with 429/5xx: no trustworthy miss, stay retryable.
    throw new LrclibHttpError('/search', 503);
  }

  setCached(key, null);
  return null;
}

/** Convenience wrapper that takes a Track directly. */
export function fetchLyricsForTrack(track: Track, signal?: AbortSignal, force = false) {
  return fetchLyrics(track.artist, track.title, track.album, track.duration, signal, force);
}
