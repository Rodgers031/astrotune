// @vitest-environment jsdom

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

vi.mock('../utils/lyricsApi', () => ({
  fetchLyricsForTrack: vi.fn(async () => null),
  getOverride: vi.fn(() => null),
  hasRealTiming: vi.fn(() => true),
}));

vi.mock('../lib/native', () => ({ isNative: false, tapHaptic: vi.fn(async () => undefined) }));

vi.mock('../lib/localMusic', () => ({
  audioFormatFromMime: vi.fn(() => undefined),
  scanDeviceMusicDetailed: vi.fn(async () => ({ status: 'unsupported' })),
}));

const instances = (howlerModule as unknown as { __howlInstances: MockHowl[] }).__howlInstances;
let player: ReturnType<typeof usePlayer>;

function Capture() {
  player = usePlayer();
  return null;
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

function file(name: string, type = 'audio/mpeg') {
  // Fixed lastModified: a real picked file carries its true modification
  // time, and the duplicate check fingerprints on it.
  return new File(['audio'], name, { type, lastModified: 1_700_000_000_000 });
}

/** The library starts empty, so every test seeds it with real files. */
async function setup(files = ['One - First Song.mp3', 'Two - Second Song.mp3']) {
  const view = render(<PlayerProvider><Capture /></PlayerProvider>);
  await flush();
  act(() => player.addLocalTracks(files.map((name) => file(name))));
  await flush();
  return view;
}

function latestHowl(): MockHowl {
  const howl = instances.at(-1);
  if (!howl) throw new Error('Expected a Howl instance');
  return howl;
}

beforeEach(() => {
  instances.length = 0;
  localStorage.clear();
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

describe('PlayerProvider library', () => {
  it('starts empty and selects the first imported song', async () => {
    const view = render(<PlayerProvider><Capture /></PlayerProvider>);
    await flush();

    expect(player.tracks).toHaveLength(0);
    expect(player.currentTrack.id).toBe('');
    expect(player.hasPlayed).toBe(false);

    act(() => player.addLocalTracks([file('Artist - Song.mp3')]));
    await flush();

    expect(player.tracks).toHaveLength(1);
    expect(player.currentTrack.id).toBe(player.tracks[0].id);
    expect(player.currentTrack.title).toBe('Song');
    expect(player.currentTrack.artist).toBe('Artist');

    view.unmount();
  });

  it('does not add the same picked file twice', async () => {
    const view = render(<PlayerProvider><Capture /></PlayerProvider>);
    await flush();
    const picked = file('Artist - Song.mp3');
    // Same file twice in one pick:
    act(() => player.addLocalTracks([picked, picked]));
    await flush();
    expect(player.tracks).toHaveLength(1);

    // Same file picked again later (fresh File object, same fingerprint):
    act(() => player.addLocalTracks([file('Artist - Song.mp3')]));
    await flush();
    expect(player.tracks).toHaveLength(1);
    view.unmount();
  });

  it('restores favorites after the app restarts', async () => {
    const view = await setup();
    const id = player.currentTrack.id;
    act(() => player.toggleFavorite(id));
    await flush();
    expect(player.favorites.has(id)).toBe(true);
    view.unmount();

    // Fresh mount = app relaunch: the library is empty again, but the heart
    // the user tapped must still be filled.
    const second = render(<PlayerProvider><Capture /></PlayerProvider>);
    await flush();

    expect(id).not.toBe('');
    expect(player.favorites.has(id)).toBe(true);

    second.unmount();
  });

  it('frees the blob URL of a picked file removed from the queue', async () => {
    const view = await setup();
    const removed = player.tracks[0];
    act(() => player.removeFromQueue(removed.id));
    expect(player.tracks).toHaveLength(1);
    // The removed file's URL is freed at once, not only on unmount.
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local');
    view.unmount();
  });

  it('never picks a song past the end when one is imported into an empty library', async () => {
    const view = render(<PlayerProvider><Capture /></PlayerProvider>);
    await flush();
    act(() => player.addLocalTracks([file('Artist - Song.mp3')]));
    await flush();

    act(() => player.togglePlay());

    expect(player.currentTrack.id).not.toBe('');
    expect(player.isPlaying).toBe(true);

    view.unmount();
  });
});

describe('PlayerProvider playback', () => {
  it('resumes the current track without unloading or resetting it', async () => {
    const view = await setup();
    const howl = instances[0];
    act(() => player.playTrack(player.currentTrack.id));
    howl.seek(12);
    act(() => player.playTrack(player.currentTrack.id));

    expect(instances).toHaveLength(1);
    expect(howl.unloaded).toBe(false);
    expect(howl.position).toBe(12);
    expect(player.isPlaying).toBe(true);

    view.unmount();
  });

  it('replaces audio once and records recents when advancing', async () => {
    const view = await setup();
    const first = instances[0];
    const firstId = player.currentTrack.id;
    act(() => player.next());
    await flush();

    expect(first.unloaded).toBe(true);
    expect(instances).toHaveLength(2);
    expect(player.recentlyPlayed[0]).toBe(player.currentTrack.id);
    expect(player.recentlyPlayed[0]).not.toBe(firstId);

    view.unmount();
  });

  it('stops at the final track when repeat is off', async () => {
    const view = await setup();
    const lastId = player.tracks[1].id;
    act(() => player.playTrack(lastId));
    await flush();
    const howl = latestHowl();
    act(() => howl.end());

    expect(player.currentTrack.id).toBe(lastId);
    expect(player.isPlaying).toBe(false);

    view.unmount();
  });

  it('wraps at the final track when repeat all is enabled', async () => {
    const view = await setup();
    const firstId = player.tracks[0].id;
    const lastId = player.tracks[1].id;
    act(() => {
      player.cycleRepeat();
      player.playTrack(lastId);
    });
    await flush();
    act(() => latestHowl().end());
    await flush();

    expect(player.currentTrack.id).toBe(firstId);
    expect(player.isPlaying).toBe(true);

    view.unmount();
  });

  it('restarts and resumes the same track for repeat one', async () => {
    const view = await setup();
    const firstId = player.tracks[0].id;
    act(() => {
      player.cycleRepeat();
      player.cycleRepeat();
      player.playTrack(firstId);
    });
    await flush();
    const howl = latestHowl();
    howl.seek(50);
    act(() => howl.end());

    expect(player.currentTrack.id).toBe(firstId);
    expect(howl.position).toBe(0);
    expect(howl.playing()).toBe(true);

    view.unmount();
  });

  it('ignores duplicate and stale end events', async () => {
    const view = await setup();
    const firstId = player.currentTrack.id;
    act(() => player.playTrack(firstId));
    await flush();
    const howl = latestHowl();
    act(() => {
      howl.end();
      howl.end();
    });
    await flush();

    expect(player.currentTrack.id).not.toBe(firstId);
    expect(instances).toHaveLength(2);

    view.unmount();
  });

  it('keeps the current track during imports and uses the imported format', async () => {
    const view = await setup();
    const currentId = player.currentTrack.id;
    act(() => player.addLocalTracks([file('Artist - Song.ogg', 'audio/ogg')]));
    // Wait for the import to be committed: reading tracks before that picked
    // the already-playing song and made this test flaky.
    await vi.waitFor(() => expect(player.tracks).toHaveLength(3));

    expect(player.currentTrack.id).toBe(currentId);
    const imported = player.tracks[0];
    act(() => player.playTrack(imported.id));
    await vi.waitFor(() => expect(latestHowl().options.format).toEqual(['ogg']));

    view.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local');
  });
});
