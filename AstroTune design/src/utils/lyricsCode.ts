// Deterministic "lyrics as code" weave: turns a lyric line into VS Code-style
// tokens (symbols inserted between words, some words styled as Python
// keywords/functions) and computes character-level typing times from word
// timings. Same input always yields the same "source code".

import type { LyricWord } from './lyricsApi';

/** Token color classes. Words: 'w' | 'kw' | 'fn'. Separators: 'ws' (space) or 'sym' | 'sym2' (code symbols). */
export type CodeToken = { text: string; cls: string };
/** One typed fragment with the playback time (seconds) at which it appears. */
export type TypingPiece = { text: string; time: number; cls: string };

// Python keywords that lyrics plausibly use, so common words glow purple.
const PY_KEYWORDS = new Set([
  'if', 'in', 'is', 'it', 'and', 'not', 'no', 'for', 'with', 'from', 'like', 'try',
]);

const SYMBOL_POOL_1 = ['.', ',', '._', '..']; // purple separators
const SYMBOL_POOL_2 = ['_', '+', '(', ')']; // blue / structural
const ENDINGS = [':', '();', ')', ':', '!!', ')']; // tail symbols
const COMMENTS = ['# [instrumental]', '# [music]', '# [interlude]', '# [breathe]'];

/** FNV-1a → 32-bit seed. */
function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** mulberry32 PRNG — deterministic from the seed. */
function rngFor(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wordCls(word: string, rng: () => number): string {
  const key = word.toLowerCase().replace(/[^a-z]/g, '');
  if (PY_KEYWORDS.has(key)) return 'kw';
  return rng() < 0.24 ? 'fn' : 'w';
}

function pick<T>(pool: T[], rng: () => number): T {
  return pool[Math.floor(rng() * pool.length)] ?? pool[0];
}

/**
 * Weave a lyric line into code tokens. Lyric words are never altered —
 * only code symbols are inserted between them and around line ends.
 */
export function weave(text: string): CodeToken[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const rng = rngFor(hashSeed(text));
  const tokens: CodeToken[] = [];
  let injected = 0;

  words.forEach((word, i) => {
    tokens.push({ text: word, cls: wordCls(word, rng) });
    if (i > 0 && rng() < 0.45) {
      // Symbol squeezed in after the space, next to the next word — words stay
      // spaced apart, exactly the "give you.up(let you+down):" texture.
      const run = rng() < 0.55 ? pick(SYMBOL_POOL_1, rng) : pick(SYMBOL_POOL_2, rng);
      tokens.push({ text: run, cls: rng() < 0.6 ? 'sym' : 'sym2' });
      injected++;
    }
    if (i < words.length - 1) tokens.push({ text: ' ', cls: 'ws' });
  });

  // Guarantee the code feel: force one separator if luck produced only spaces.
  if (injected === 0 && words.length > 1) {
    const idx = tokens.findIndex((t) => t.cls === 'ws');
    if (idx > 0) {
      const sym = pick(SYMBOL_POOL_1, rng);
      tokens.splice(idx, 0, { text: sym, cls: 'sym' });
    }
  }

  const tail = ENDINGS[Math.floor(rng() * ENDINGS.length)] ?? '';
  if (tail) tokens.push({ text: tail, cls: rng() < 0.5 ? 'sym' : 'sym2' });

  return tokens;
}

/** Spread `n` characters across [start, end), the first landing exactly at `start`.
 * Types into the front 60% of the window so a word finishes ~as it's sung, not after. */
function charTimes(start: number, end: number, n: number): number[] {
  const span = (end - start) * 0.6;
  if (n === 1) return [start];
  const times: number[] = [];
  for (let j = 0; j < n; j++) {
    times.push(start + (span * j) / (n - 1));
  }
  return times;
}

/** Split enhanced-LRC chunks into the same whitespace-delimited words as weave(). */
function normalizeWordChunks(chunks: LyricWord[]): LyricWord[] {
  const words: LyricWord[] = [];
  let previousTime = -Infinity;
  for (const chunk of chunks) {
    const time = Math.max(previousTime, chunk.time);
    previousTime = time;
    for (const text of chunk.text.split(/\s+/).filter(Boolean)) {
      words.push({ time, text });
    }
  }
  return words;
}

/**
 * Convert a line's woven tokens into time-ordered typing pieces.
 * Word windows come from word timings; symbols+space type in the breath
 * after their word's characters land. `lineEnd` is when the next line starts.
 */
export function buildTypingPieces(
  line: { time: number; text: string; words?: LyricWord[] },
  lineEnd: number
): TypingPiece[] {
  const tokens = weave(line.text);
  const pieces: TypingPiece[] = [];

  // CHAR INDEX MAP: walk the raw text alongside tokens so bare-line pacing
  // can place every token in order when word timings are missing.
  const measure = (t: CodeToken) => t.text.length;

  const words = line.words ? normalizeWordChunks(line.words) : [];
  if (words.length > 0) {
    let wordIdx = 0;
    for (const token of tokens) {
      const isWord = token.cls === 'w' || token.cls === 'kw' || token.cls === 'fn';
      if (isWord) {
        // Match each woven word to a normalized source word. Enhanced-LRC chunks
        // may contain several words; those share a start and the next chunk's end.
        const w = words[Math.min(wordIdx, words.length - 1)] ?? { time: line.time, text: token.text };
        wordIdx++;
        const nw = token.text.length;
        const nextChunkTime = words.slice(wordIdx).find((next) => next.time > w.time)?.time;
        const windowStart = w.time;
        const windowEnd = nextChunkTime ?? Math.max(Math.min(lineEnd, w.time + 1.4), windowStart + 0.2);
        const times = charTimes(windowStart, windowEnd, nw);
        token.text.split('').forEach((ch, j) => {
          pieces.push({ text: ch, time: times[j] ?? windowStart, cls: token.cls });
        });
      } else {
        // Symbol/space: typed in the breath once the current word finishes.
        const anchorWord = words[Math.max(0, Math.min(wordIdx - 1, words.length - 1))] ?? { time: line.time };
        const nxt = words[wordIdx]?.time ?? Math.min(lineEnd, anchorWord.time + 1.2);
        const t = Math.min(nxt - 0.05, Math.max(anchorWord.time, line.time + 0.1));
        pieces.push({ text: token.text, time: Math.max(t, pieces[pieces.length - 1]?.time ?? t), cls: token.cls });
      }
    }

    let previousTime = -Infinity;
    return pieces.map((piece) => {
      previousTime = Math.max(previousTime, piece.time);
      return { ...piece, time: previousTime };
    });
  }

  // No word timings: even pacing across [line.time, lineEnd].
  const total = tokens.reduce((sum, t) => sum + measure(t), 0);
  if (total === 0) return [{ text: line.text, time: line.time, cls: 'w' }];
  const times = charTimes(line.time, lineEnd, total);
  let k = 0;
  for (const token of tokens) {
    for (const ch of token.text) {
      pieces.push({ text: ch, time: times[k] ?? line.time, cls: token.cls });
      k++;
    }
  }
  return pieces;
}

/** A `# [comment]` line typed across an instrumental gap. */
export function buildCommentPieces(start: number, end: number, seedText: string): TypingPiece[] {
  const rng = rngFor(hashSeed(seedText));
  const text = pick(COMMENTS, rng);
  const pieces: TypingPiece[] = [];
  const times = charTimes(start, end, text.length);
  text.split('').forEach((ch, j) => {
    pieces.push({ text: ch, time: times[j] ?? start, cls: 'cm' });
  });
  return pieces;
}
