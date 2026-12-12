import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAudioUrl, releaseAll } from './synthAudio';
import type { Track } from '../types/music';

let failRendering = false;
let nextUrl = 0;

class MockOfflineAudioContext {
  destination = {};

  createGain() {
    return {
      gain: {
        value: 0,
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    };
  }

  createOscillator() {
    return {
      type: 'sine',
      frequency: { value: 0 },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
  }

  createDelay() {
    return { delayTime: { value: 0 }, connect: vi.fn() };
  }

  async startRendering() {
    if (failRendering) throw new Error('render failed');
    const samples = new Float32Array(16);
    return { length: samples.length, getChannelData: () => samples };
  }
}

function track(id: string): Track {
  return {
    id,
    title: id,
    artist: 'Test',
    album: 'Test',
    duration: 30,
    year: 2026,
    dateAdded: '2026-01-01',
    moods: [],
  };
}

beforeEach(() => {
  failRendering = false;
  vi.stubGlobal('OfflineAudioContext', MockOfflineAudioContext);
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn(() => `blob:test-${++nextUrl}`),
    revokeObjectURL: vi.fn(),
  });
});

afterEach(() => {
  releaseAll();
  vi.unstubAllGlobals();
});

describe('getAudioUrl', () => {
  it('shares concurrent renders and caches successful URLs', async () => {
    const item = track('shared');
    const first = getAudioUrl(item);
    const second = getAudioUrl(item);
    expect(second).toBe(first);

    const url = await first;
    await expect(getAudioUrl(item)).resolves.toBe(url);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  });

  it('evicts rejected renders so a retry can succeed', async () => {
    const item = track('retry');
    failRendering = true;
    await expect(getAudioUrl(item)).rejects.toThrow('render failed');

    failRendering = false;
    await expect(getAudioUrl(item)).resolves.toMatch(/^blob:test-/);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  });
});
