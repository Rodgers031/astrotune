// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from 'vitest';
import { isStringArray, isStringListMap, loadStored, saveStored } from './storage';

const isString = (value: unknown): value is string => typeof value === 'string';

describe('player storage', () => {
  beforeEach(() => localStorage.clear());

  it('returns the fallback when nothing is stored', () => {
    expect(loadStored('missing', 'default', isString)).toBe('default');
  });

  it('round-trips a saved value', () => {
    saveStored('favorites:v1', ['a', 'b']);
    expect(loadStored('favorites:v1', [] as string[], isStringArray)).toEqual(['a', 'b']);
  });

  it('falls back instead of throwing on corrupted JSON', () => {
    localStorage.setItem('astrotune:moods:v1', '{not json');
    expect(loadStored('moods:v1', {} as Record<string, string[]>, isStringListMap)).toEqual(
      {},
    );
  });

  it('rejects stored data of the wrong shape', () => {
    saveStored('moods:v1', { song: 'not an array' });
    expect(loadStored('moods:v1', {} as Record<string, string[]>, isStringListMap)).toEqual(
      {},
    );
  });

  it('only accepts real string lists and mood maps', () => {
    expect(isStringArray(['a'])).toBe(true);
    expect(isStringArray(['a', 2])).toBe(false);
    expect(isStringListMap({ track: ['calm'] })).toBe(true);
    expect(isStringListMap([])).toBe(false);
    expect(isStringListMap(null)).toBe(false);
  });
});
