// @vitest-environment jsdom

import React from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlayerProvider, usePlayer } from './PlayerContext';
import * as howlerModule from 'howler';

type MockOptions = {
  src: string[];
  format?: string[];
  onload?: () => void;
  onloaderror?: () => void;
  onend?: () => void;
};

type MockHowl = {
  options: MockOptions;
  unloaded: boolean;
  position: number;
  playing: () => boolean;
  play: () => void;
  pause: () => void;
  unload: () => void;
  seek: (position?: number) => number;
  end: () => void;
};

vi.mock('howler', () => {
  const instances: MockHowl[] = [];
  class Howl {
    options: MockOptions;
    unloaded = false;
    position = 0;
    private isPlaying = false;
    private handlers = new Map<string, (() => void)[]>();

    constructor(options: MockOptions) {
      this.options = options;
      instances.push(this);
      queueMicrotask(() => this.options.onload?.());
    }

    on(event: string, callback: () => void) {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), callback]);
    }

    once(event: string, callback: () => void) {
      this.on(event, callback);
    }

    play() {
      this.isPlaying = true;
      for (const callback of this.handlers.get('play') ?? []) callback();
    }

    pause() {
      this.isPlaying = false;
    }

    playing() {
      return this.isPlaying;
    }

    unload() {
      this.unloaded = true;
      this.isPlaying = false;
    }

    seek(position?: number) {
      if (position !== undefined) this.position = position;
      return this.position;
    }

    duration() {
      return 100;
    }

    end() {
      this.options.onend?.();
    }
  }
  return {
    Howl,
    Howler: {
      ctx: { state: 'running', resume: vi.fn() },
      volume: vi.fn(() => 1),
    },
    __howlInstances: instances,
  };
});

vi.mock('../utils/synthAudio', () => ({
  getAudioUrl: vi.fn(async () => 'blob:synth'),
  preloadAll: vi.fn(),
  releaseAll: vi.fn(),
}));

vi.mock('../utils/lyricsApi', () => ({
  fetchLyricsForTrack: vi.fn(async () => null),
  getOverride: vi.fn(() => null),
  hasRealTiming: vi.fn(() => true),
}));

vi.mock('../lib/native', () => ({ isNative: false, tapHaptic: vi.fn(async () => undefined) }));

vi.mock('../lib/localMusic', () => ({
  audioFormatFromMime: vi.fn(() => undefined),
  scanDeviceMusic: vi.fn(async () => []),
  scanDeviceMusicDetailed: vi.fn(async () => ({ status: 'unsupported' })),
}));

const instances = (howlerModule as unknown as { __howlInstances: MockHowl[] }).__howlInstances;
let player: ReturnType<typeof usePlayer>;

function Capture() {
  player = usePlayer();
  return null;
}

async function setup() {
  const view = render(<PlayerProvider><Capture /></PlayerProvider>);
  await act(async () => {
    await Promise.resolve();
  });
  return view;
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

function latestHowl(): MockHowl {
  const howl = instances.at(-1);
  if (!howl) throw new Error('Expected a Howl instance');
  return howl;
}

beforeEach(() => {
  instances.length = 0;
  vi.clearAllMocks();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn(() => 'blob:local'),
    revokeObjectURL: vi.fn(),
  });
  vi.stubGlobal('Audio', class {
    preload = '';
    src = '';
    onloadedmetadata: (() => void) | null = null;
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('PlayerProvider playback', () => {
  it('resumes the current track without unloading or resetting it', async () => {
    await setup();
    const howl = instances[0];
    act(() => player.playTrack(player.currentTrack.id));
    howl.seek(12);
    act(() => player.playTrack(player.currentTrack.id));

    expect(instances).toHaveLength(1);
    expect(howl.unloaded).toBe(false);
    expect(howl.position).toBe(12);
    expect(player.isPlaying).toBe(true);
  });

  it('replaces audio once and records recents when advancing', async () => {
    await setup();
    const first = instances[0];
    const firstId = player.currentTrack.id;
    act(() => player.next());
    await flush();

    expect(first.unloaded).toBe(true);
    expect(instances).toHaveLength(2);
    expect(player.recentlyPlayed[0]).toBe(player.currentTrack.id);
    expect(player.recentlyPlayed[0]).not.toBe(firstId);
  });

  it('stops at the final track when repeat is off', async () => {
    await setup();
    const laterIds = player.tracks.slice(3).map((track) => track.id);
    act(() => {
      player.playTrack('local-am-i-dreaming');
      for (const id of laterIds) player.removeFromQueue(id);
    });
    await flush();
    const howl = latestHowl();
    act(() => howl.end());

    expect(player.currentTrack.id).toBe('local-am-i-dreaming');
    expect(player.isPlaying).toBe(false);
  });

  it('wraps at the final track when repeat all is enabled', async () => {
    await setup();
    const laterIds = player.tracks.slice(3).map((track) => track.id);
    act(() => {
      player.cycleRepeat();
      player.playTrack('local-am-i-dreaming');
      for (const id of laterIds) player.removeFromQueue(id);
    });
    await flush();
    act(() => latestHowl().end());
    await flush();

    expect(player.currentTrack.id).toBe('local-headlights');
    expect(player.isPlaying).toBe(true);
  });

  it('restarts and resumes the same track for repeat one', async () => {
    await setup();
    act(() => {
      player.cycleRepeat();
      player.cycleRepeat();
      player.playTrack('local-am-i-dreaming');
    });
    await flush();
    const howl = latestHowl();
    howl.seek(50);
    act(() => howl.end());

    expect(player.currentTrack.id).toBe('local-am-i-dreaming');
    expect(howl.position).toBe(0);
    expect(howl.playing()).toBe(true);
  });

  it('ignores duplicate and stale end events', async () => {
    await setup();
    const firstId = player.currentTrack.id;
    const first = instances[0];
    act(() => {
      first.end();
      first.end();
    });
    await flush();

    expect(player.currentTrack.id).toBe('local-despacito');
    expect(player.currentTrack.id).not.toBe(firstId);
    expect(instances).toHaveLength(2);
  });

  it('preserves the current track during imports and uses the imported format', async () => {
    const view = await setup();
    const currentId = player.currentTrack.id;
    const file = new File(['audio'], 'Artist - Song.ogg', { type: 'audio/ogg' });
    act(() => player.addLocalTracks([file]));

    expect(player.currentTrack.id).toBe(currentId);
    const imported = player.tracks[0];
    act(() => player.playTrack(imported.id));
    await flush();
    expect(latestHowl().options.format).toEqual(['ogg']);

    view.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local');
  });
});
