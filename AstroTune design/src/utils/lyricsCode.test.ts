import { describe, expect, it } from 'vitest';
import { buildCommentPieces, buildTypingPieces, weave } from './lyricsCode';
import type { LyricWord } from './lyricsApi';

const SYMBOL = (cls: string) => cls === 'sym' || cls === 'sym2';
const NON_SYMBOL = (cls: string) => cls === 'w' || cls === 'kw' || cls === 'fn' || cls === 'ws';

describe('weave', () => {
  it('is deterministic for the same input', () => {
    const a = weave('never gonna give you up');
    const b = weave('never gonna give you up');
    expect(a).toEqual(b);
  });

  it('keeps every lyric word intact and in order — symbols only inserted', () => {
    const text = 'never gonna run around and desert you';
    const tokens = weave(text);
    const wordsOut = tokens.filter((t) => NON_SYMBOL(t.cls) && t.text.trim()).map((t) => t.text);
    expect(wordsOut).toEqual(text.split(/\s+/));
  });

  it('injects at least one code symbol into multi-word lines', () => {
    for (const text of [
      'never gonna give you up',
      'grow as we go when the lights get low',
      'can we pretend that airplanes in the night sky are like shootin stars',
    ]) {
      expect(weave(text).some((t) => SYMBOL(t.cls))).toBe(true);
    }
  });

  it('styles real Python keywords and operators as keywords', () => {
    const tokens = weave('you and me against the not so world');
    expect(tokens.find((t) => t.text === 'and')?.cls).toBe('kw');
    expect(tokens.find((t) => t.text === 'not')?.cls).toBe('kw');
  });

  it('handles single-word, empty and unicode lines without crashing', () => {
    expect(weave('hello').every((t) => t.text.length > 0)).toBe(true);
    expect(weave('')).toEqual([]);
    expect(weave('不紙の子 yên bình').some((t) => t.text.length > 0)).toBe(true);
  });
});

describe('buildTypingPieces', () => {
  const words: LyricWord[] = [
    { time: 10.0, text: 'never' },
    { time: 10.8, text: 'gonna' },
    { time: 11.6, text: 'give' },
    { time: 12.4, text: 'you' },
    { time: 13.2, text: 'up' },
  ];
  const line = { time: 10.0, text: 'never gonna give you up', words };

  it('returns time-ordered pieces where typing starts at the first sung word', () => {
    const pieces = buildTypingPieces(line, 14.0);
    expect(pieces.length).toBeGreaterThan(0);
    expect(pieces[0].time).toBe(10.0);
    for (let i = 1; i < pieces.length; i++) {
      expect(pieces[i].time).toBeGreaterThanOrEqual(pieces[i - 1].time);
    }
  });

  it('finishes typing before the next line starts', () => {
    const pieces = buildTypingPieces(line, 14.0);
    expect(pieces[pieces.length - 1].time).toBeLessThan(14.0);
  });

  it('spreads the characters of a word across that word’s window (burst typing)', () => {
    const pieces = buildTypingPieces(line, 14.0);
    // "never" occupies [10.0, 10.8): at least two of its chars typed inside it
    const earlyChars = pieces.filter((p) => NON_SYMBOL(p.cls) && p.time < 10.8);
    expect(earlyChars.length).toBeGreaterThanOrEqual(2);
    expect(earlyChars[earlyChars.length - 1].time).toBeLessThan(10.8);
  });

  it('keeps line text reconstructable when symbols are ignored', () => {
    const pieces = buildTypingPieces(line, 14.0);
    const text = pieces.filter((p) => NON_SYMBOL(p.cls)).map((p) => p.text).join('');
    expect(text).toBe(line.text);
  });

  it('normalizes multiword enhanced-LRC chunks without dropping or mistiming words', () => {
    const chunked = {
      time: 10.0,
      text: 'never gonna give you up',
      words: [
        { time: 10.0, text: 'never gonna' },
        { time: 11.0, text: 'give' },
        { time: 12.0, text: 'you up' },
      ],
    };
    const pieces = buildTypingPieces(chunked, 14.0);
    const wordPieces = pieces.filter((p) => p.cls === 'w' || p.cls === 'kw' || p.cls === 'fn');

    expect(wordPieces.map((p) => p.text).join('')).toBe('nevergonnagiveyouup');
    expect(pieces[0].time).toBe(10.0);
    expect(wordPieces.slice(10, 14).every((p) => p.time >= 11.0 && p.time < 12.0)).toBe(true);
    expect(wordPieces.slice(14).every((p) => p.time >= 12.0 && p.time < 14.0)).toBe(true);
    for (let i = 1; i < pieces.length; i++) {
      expect(pieces[i].time).toBeGreaterThanOrEqual(pieces[i - 1].time);
    }
  });

  it('falls back to even pacing from line.time when word timings are missing', () => {
    const bare = { time: 20.0, text: 'no word timing here' };
    const pieces = buildTypingPieces(bare, 24.0);
    expect(pieces[0].time).toBe(20.0);
    expect(pieces[pieces.length - 1].time).toBeLessThan(24.0);
  });
});

describe('buildCommentPieces', () => {
  it('types an instrumental comment across the gap, ending before the next line', () => {
    const pieces = buildCommentPieces(20.0, 30.0, 'seed-line-7');
    expect(pieces.length).toBeGreaterThan(0);
    expect(pieces[0].time).toBeGreaterThanOrEqual(20.0);
    expect(pieces[pieces.length - 1].time).toBeLessThan(30.0);
    expect(pieces.map((p) => p.text).join('')).toMatch(/^# /);
    // deterministic
    expect(buildCommentPieces(20.0, 30.0, 'seed-line-7')).toEqual(pieces);
  });
});
