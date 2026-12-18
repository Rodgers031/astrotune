import { Howl, Howler } from 'howler';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { isNative, tapHaptic } from '../lib/native';
import { isStringArray, isStringListMap, loadStored, saveStored } from '../lib/storage';
import { audioFormatFromMime, scanDeviceMusicDetailed } from '../lib/localMusic';
import type { DeviceTrack } from '../lib/localMusic';
import { fetchLyricsForTrack, getOverride, hasRealTiming } from '../utils/lyricsApi';
import {
  addMediaActionListener,
  ensureNotificationPermission,
  stopMediaState,
  updateMediaState,
} from '../lib/mediaPlayback';
import { albumName, artistName } from '../utils/album';
import type { RepeatMode, Track } from '../types/music';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Settings = {
  codeLyrics: boolean;
  /** true = words light up one-by-one as they are sung (karaoke);
   *  false = only the whole current line highlights (normal). */
  wordSync: boolean;
  /** true = light neumorphic day theme; false = classic dark theme. */
  dayMode: boolean;
};

export const DEFAULT_SETTINGS: Settings = { codeLyrics: false, wordSync: true, dayMode: false };

type LyricsStatus = 'idle' | 'loading' | 'ready' | 'error' | 'empty';

type DeviceScanOutcome =
  | { status: 'ok'; found: number }
  | { status: 'denied' | 'unsupported' }
  | { status: 'error'; message: string };

/**
 * Placeholder shown before the library has anything in it (first launch,
 * permission not granted yet). Its empty id never matches a real track, so
 * every "is this the current track" comparison stays false.
 */
const EMPTY_TRACK: Track = {
  id: '',
  title: 'Nothing playing',
  artist: '',
  album: '',
  duration: 0,
  year: 0,
  dateAdded: '',
  moods: [],
};

// ---------------------------------------------------------------------------
// Saved preferences (restored on launch)
// ---------------------------------------------------------------------------

const FAVORITES_KEY = 'favorites:v1';
const MOODS_KEY = 'moods:v1';
const SETTINGS_KEY = 'settings:v1';
const RECENT_KEY = 'recent:v1';

/** Shape check for stored settings: a bad entry must not break launch.
 *  Older saved settings lack `wordSync` — default it to the classic
 *  karaoke behaviour instead of discarding the whole saved object. */
function isSettings(value: unknown): value is Settings {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as { codeLyrics?: unknown; wordSync?: unknown; dayMode?: unknown };
  if (typeof v.codeLyrics !== 'boolean') return false;
  if (v.wordSync === undefined) v.wordSync = DEFAULT_SETTINGS.wordSync;
  if (v.dayMode === undefined) v.dayMode = DEFAULT_SETTINGS.dayMode;
  return typeof v.wordSync === 'boolean' && typeof v.dayMode === 'boolean';
}

type PlayerContextValue = {
  tracks: Track[];
  currentTrack: Track;
  currentIndex: number;
  isPlaying: boolean;
  favorites: Set<string>;
  repeat: RepeatMode;
  shuffle: boolean;
  queueOpen: boolean;
  moodTags: Record<string, string[]>;
  settings: Settings;
  hasPlayed: boolean;
  recentlyPlayed: string[];
  lyrics: { time: number; text: string }[] | null;
  lyricsStatus: LyricsStatus;
  lyricsSynced: boolean;
  lyricsSource: 'embedded' | 'lrclib' | 'plain' | 'file' | null;
  retryLyrics: () => void;
  playTrack: (id: string) => void;
  togglePlay: () => void;
  next: () => void;
  previous: () => void;
  seek: (value: number) => void;
  toggleFavorite: (id: string) => void;
  cycleRepeat: () => void;
  toggleShuffle: () => void;
  setQueueOpen: (open: boolean) => void;
  removeFromQueue: (id: string) => void;
  toggleMood: (trackId: string, moodId: string) => void;
  toggleSetting: (key: keyof Settings) => void;
  addLocalTracks: (files: FileList | File[]) => void;
  rescanDeviceMusic: () => Promise<DeviceScanOutcome>;
  audioError: string | null;
  retryAudio: () => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

// Playback position lives in its own context: it changes ~10x/sec while
// playing, and keeping it out of the main value stops the whole app
// (library lists, settings, ...) re-rendering on every tick.
const ProgressContext = createContext(0);

function randomOtherIndex(length: number, current: number): number {
  if (length <= 1) return 0;
  const offset = Math.floor(Math.random() * (length - 1)) + 1;
  return (current + offset) % length;
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function PlayerProvider({ children }: { children: ReactNode }) {
  // ---- State ----
  // The library starts EMPTY: songs come from this phone (MediaStore) or
  // from files the user picks. Nothing is bundled or faked.
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgressState] = useState(0);
  // Favourites, mood tags, settings and recents are restored on launch, so a
  // restart does not silently wipe what the user already marked.
  const [favorites, setFavorites] = useState<Set<string>>(
    () => new Set(loadStored(FAVORITES_KEY, [] as string[], isStringArray)),
  );
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [shuffle, setShuffle] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [moodTags, setMoodTags] = useState<Record<string, string[]>>(() =>
    loadStored(MOODS_KEY, {} as Record<string, string[]>, isStringListMap),
  );
  const [settings, setSettings] = useState<Settings>(() =>
    loadStored(SETTINGS_KEY, { ...DEFAULT_SETTINGS }, isSettings),
  );
  const [audioError, setAudioError] = useState<string | null>(null);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [recentlyPlayed, setRecentlyPlayed] = useState<string[]>(() =>
    loadStored(RECENT_KEY, [] as string[], isStringArray),
  );
  const [audioReload, setAudioReload] = useState(0);

  const currentTrack = queue[currentIndex] ?? EMPTY_TRACK;
  const activeTrackId = currentTrack.id;

  // ---- Refs for stable async access ----
  const howlRef = useRef<Howl | null>(null);
  const progressRef = useRef(0);
  const isPlayingRef = useRef(false);
  const repeatRef = useRef<RepeatMode>('off');
  const shuffleRef = useRef(false);
  const currentIndexRef = useRef(0);
  const currentTrackIdRef = useRef('');
  const queueRef = useRef<Track[]>([]);
  const pendingTrackRef = useRef<string | null>(null);
  const endHandledRef = useRef(false);
  const localUrlsRef = useRef(new Map<string, string>());
  // Fingerprint (name + size + last-modified) of every picked file, keyed by
  // track id, so picking the same file twice does not add it twice. The
  // browser File API exposes no path, so this is the best identity available.
  const localFileFingerprintsRef = useRef(new Map<string, string>());
  const lastLoadedTrackIdRef = useRef<string | null>(null);
  // Transport actions for the native notification / lock-screen buttons.
  // Refreshed on every render below, so the media-action listener (mounted
  // once) always calls the current actions instead of a stale closure.
  const transportActionsRef = useRef<{
    togglePlay: () => void;
    next: () => void;
    previous: () => void;
    seek: (value: number) => void;
  }>({
    togglePlay: () => undefined,
    next: () => undefined,
    previous: () => undefined,
    seek: (_value: number) => undefined,
  });
  // Set when the user stops playback from the notification / lock screen:
  // suppresses the paused-state publish that would immediately recreate
  // the notification that was just dismissed.
  const suppressMediaRef = useRef(false);
  const notificationPermissionRequestedRef = useRef(false);

  // Keep refs in sync with state on every render
  isPlayingRef.current = isPlaying;
  repeatRef.current = repeat;
  shuffleRef.current = shuffle;
  currentIndexRef.current = currentIndex;
  currentTrackIdRef.current = currentTrack.id;
  queueRef.current = queue;
  // Single writer for playback position: keeps the ref (read by previous())
  // and the progress state (read only by progress consumers) in sync.
  const updateProgress = (value: number) => {
    progressRef.current = value;
    setProgressState(value);
  };

  // ---- Free object URLs created for picked files on unmount ----
  useEffect(() => {
    const localUrls = localUrlsRef.current;
    return () => {
      for (const url of localUrls.values()) URL.revokeObjectURL(url);
      localUrls.clear();
    };
  }, []);

  // ---- Persist user choices across restarts ----
  useEffect(() => {
    saveStored(FAVORITES_KEY, [...favorites]);
  }, [favorites]);

  useEffect(() => {
    saveStored(MOODS_KEY, moodTags);
  }, [moodTags]);

  useEffect(() => {
    saveStored(SETTINGS_KEY, settings);
  }, [settings]);

  useEffect(() => {
    saveStored(RECENT_KEY, recentlyPlayed);
  }, [recentlyPlayed]);

  // ---- Native only: merge songs found on this phone (MediaStore) ----
  // Runs once on mount in the Android app, and again whenever the user
  // taps Scan in Library (e.g. after granting permission).
  // On web, or if music permission is denied, nothing changes.
  const mergeDeviceTracks = useCallback((deviceTracks: DeviceTrack[]): number => {
    if (deviceTracks.length === 0) return 0;
    const today = new Date().toISOString().slice(0, 10);
    const existing = new Set(queueRef.current.map((t) => t.id));
    const fresh: Track[] = deviceTracks
      .map((device) => ({
        id: `device-${device.id}`,
        title: device.title,
        artist: device.artist,
        album: device.album,
        duration: Math.max(1, Math.round(device.durationMs / 1000)),
        year: device.year && device.year > 0 ? device.year : 0,
        dateAdded: today,
        moods: [],
        audioUrl: device.url,
        audioFormat: audioFormatFromMime(device.mime),
        art: device.art,
      }))
      .filter((t) => !existing.has(t.id));
    if (fresh.length === 0) return 0;
    const oldQueue = queueRef.current;
    // With an empty library the first song should simply become current.
    const nextIndex = oldQueue.length === 0 ? 0 : currentIndexRef.current + fresh.length;
    const nextQueue = [...fresh, ...oldQueue];
    queueRef.current = nextQueue;
    currentIndexRef.current = nextIndex;
    setQueue(nextQueue);
    setCurrentIndex(nextIndex);
    return fresh.length;
  }, []);

  const rescanDeviceMusic = useCallback(async (): Promise<DeviceScanOutcome> => {
    if (!isNative) return { status: 'unsupported' };
    const result = await scanDeviceMusicDetailed();
    if (result.status === 'denied') return { status: 'denied' };
    if (result.status === 'error') return { status: 'error', message: result.message };
    if (result.status !== 'ok') return { status: 'unsupported' };
    mergeDeviceTracks(result.tracks);
    return { status: 'ok', found: result.tracks.length };
  }, [mergeDeviceTracks]);

  useEffect(() => {
    void rescanDeviceMusic();
  }, [rescanDeviceMusic]);

  // ---- Lyrics (LRCLib + embedded + user .lrc overrides) ----
  const [lyrics, setLyrics] = useState<{ time: number; text: string }[] | null>(null);
  const [lyricsStatus, setLyricsStatus] = useState<LyricsStatus>('idle');
  const [lyricsSynced, setLyricsSynced] = useState(false);
  const [lyricsSource, setLyricsSource] = useState<'embedded' | 'lrclib' | 'plain' | 'file' | null>(null);
  const [lyricsReload, setLyricsReload] = useState(0);
  // Set by retryLyrics so the next lookup skips the cached answer.
  const forceLyricsRef = useRef(false);

  const applyLyrics = useCallback(
    (
      lines: { time: number; text: string }[] | null,
      opts: { synced: boolean; source: 'embedded' | 'lrclib' | 'plain' | 'file' | null },
    ) => {
      if (lines && lines.length > 0) {
        setLyrics(lines);
        setLyricsSynced(opts.synced);
        setLyricsSource(opts.source);
        setLyricsStatus('ready');
      } else {
        setLyrics(null);
        setLyricsSynced(false);
        setLyricsSource(null);
        setLyricsStatus('empty');
      }
    },
    [],
  );

  useEffect(() => {
    if (!activeTrackId) {
      setLyrics(null);
      setLyricsSynced(false);
      setLyricsSource(null);
      setLyricsStatus('idle');
      return;
    }
    const track = queueRef.current.find((item) => item.id === activeTrackId);
    if (!track) return;
    // Consume the force flag here, at the top of every lookup, so retrying
    // on a track with an override/embedded lyrics cannot leak the flag to
    // the next track, which would then wrongly skip the lyrics cache.
    const force = forceLyricsRef.current;
    forceLyricsRef.current = false;
    setLyricsStatus('loading');
    // Drop the previous song's words straight away: a slow lookup must never
    // leave one track's lyrics on screen under another track's title.
    setLyrics(null);
    setLyricsSynced(false);
    setLyricsSource(null);
    const override = getOverride(track.id);
    if (override) {
      applyLyrics(override.lines, { synced: override.synced, source: 'file' });
      return;
    }
    if (track.lyrics) {
      applyLyrics(track.lyrics, {
        synced: hasRealTiming(track.lyrics),
        source: 'embedded',
      });
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    fetchLyricsForTrack(track, controller.signal, force)
      .then((result) => {
        if (cancelled) return;
        if (!result) {
          applyLyrics(null, { synced: false, source: null });
        } else if (result.synced) {
          applyLyrics(result.lines, { synced: true, source: 'lrclib' });
        } else {
          applyLyrics(result.lines, { synced: false, source: 'plain' });
        }
      })
      .catch((error: unknown) => {
        if (cancelled || (error instanceof DOMException && error.name === 'AbortError')) return;
        setLyrics(null);
        setLyricsSynced(false);
        setLyricsSource(null);
        setLyricsStatus('error');
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeTrackId, lyricsReload, applyLyrics]);

  // ---- Mobile audio unlock (autoplay policy best-effort) ----
  // Phone browsers reject programmatic play() until the page has audible
  // user activation. Resuming the context + unmuting inside real tap
  // handlers, and retrying on Howler's unlock event, covers it.
  const resumeAudio = useCallback(() => {
    try {
      const ctx = Howler.ctx;
      if (ctx && ctx.state === 'suspended') void ctx.resume();
    } catch {
      /* unlock is best-effort */
    }
    try {
      if (Howler.volume() === 0) Howler.volume(1);
    } catch {
      /* best-effort unmute */
    }
  }, []);

  // Shared play-error recovery: surface tap-to-retry, auto-retry on unlock.
  const attachPlayRecovery = useCallback((howl: Howl, cancelled: () => boolean) => {
    howl.on('playerror', () => {
      if (cancelled()) return;
      setAudioError('tap-retry');
      howl.once('unlock', () => {
        if (cancelled()) return;
        setAudioError(null);
        howl.play();
      });
    });
    howl.on('play', () => {
      if (!cancelled()) setAudioError(null);
    });
  }, []);

  // ---- Destroy current Howl helper ----
  const destroyHowl = useCallback(() => {
    if (howlRef.current) {
      howlRef.current.unload();
      howlRef.current = null;
    }
    pendingTrackRef.current = null;
  }, []);

  const recordRecent = useCallback((id: string) => {
    if (!id) return;
    setRecentlyPlayed((previous) => [id, ...previous.filter((item) => item !== id)].slice(0, 10));
  }, []);

  const activateTrack = useCallback(
    (index: number, options: { restartSame?: boolean; play?: boolean } = {}) => {
      const items = queueRef.current;
      if (items.length === 0) return;
      const nextIndex = ((index % items.length) + items.length) % items.length;
      const track = items[nextIndex];
      const shouldPlay = options.play ?? isPlayingRef.current;
      const isSameTrack = currentTrackIdRef.current === track.id;

      endHandledRef.current = false;
      setAudioError(null);
      setHasPlayed(true);
      recordRecent(track.id);
      currentTrackIdRef.current = track.id;

      if (isSameTrack) {
        if (options.restartSame) {
          howlRef.current?.seek(0);
          updateProgress(0);
        }
        currentIndexRef.current = nextIndex;
        isPlayingRef.current = shouldPlay;
        setIsPlaying(shouldPlay);
        if (shouldPlay) {
          resumeAudio();
          const howl = howlRef.current;
          if (howl) howl.play();
          else setAudioReload((value) => value + 1);
        }
        return;
      }

      destroyHowl();
      currentIndexRef.current = nextIndex;
      isPlayingRef.current = shouldPlay;
      setCurrentIndex(nextIndex);
      updateProgress(0);
      setIsPlaying(shouldPlay);
      if (shouldPlay) resumeAudio();
    },
    [destroyHowl, recordRecent, resumeAudio],
  );

  // ---- Track-end handler (uses refs to avoid stale closures) ----
  const handleTrackEnd = useCallback((expectedTrackId?: string) => {
    const items = queueRef.current;
    const index = currentIndexRef.current;
    if (items.length === 0) return;
    if (expectedTrackId && items[index]?.id !== expectedTrackId) return;
    if (endHandledRef.current) return;
    endHandledRef.current = true;
    const shouldPlay = isPlayingRef.current;

    if (repeatRef.current === 'one') {
      const howl = howlRef.current;
      howl?.seek(0);
      updateProgress(0);
      if (shouldPlay) howl?.play();
      endHandledRef.current = false;
      return;
    }

    if (shuffleRef.current && items.length > 1) {
      activateTrack(randomOtherIndex(items.length, index), { restartSame: true });
      return;
    }

    const atFinalTrack = index >= items.length - 1;
    if (repeatRef.current === 'off' && atFinalTrack) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      updateProgress(items[index]?.duration ?? 0);
      return;
    }

    activateTrack((index + 1) % items.length, { restartSame: true, play: shouldPlay });
  }, [activateTrack]);

  // ---- Load audio when the track changes ----
  useEffect(() => {
    let cancelled = false;
    const track = queueRef.current.find((item) => item.id === activeTrackId);
    if (!track || !track.audioUrl) return;
    if (howlRef.current && lastLoadedTrackIdRef.current === track.id) return;

    destroyHowl();
    pendingTrackRef.current = track.id;
    lastLoadedTrackIdRef.current = track.id;

    const howl = new Howl({
      src: [track.audioUrl],
      ...(track.audioFormat ? { format: [track.audioFormat] } : {}),
      loop: false,
      volume: 0.9,
      html5: true,
      onload: () => {
        if (cancelled) return;
        const dur = howl.duration();
        // Fix up placeholder durations (e.g. freshly imported files)
        if (dur && Number.isFinite(dur) && Math.abs(dur - track.duration) > 1) {
          setQueue((items) =>
            items.map((t) => (t.id === track.id ? { ...t, duration: Math.round(dur) } : t)),
          );
        }
      },
      onloaderror: () => {
        if (cancelled) return;
        setAudioError('load-retry');
      },
      onend: () => {
        if (!cancelled) handleTrackEnd(track.id);
      },
    });

    howlRef.current = howl;
    attachPlayRecovery(howl, () => cancelled);
    // Kick off playback immediately so the browser considers it user-initiated
    if (isPlayingRef.current) howl.play();

    return () => {
      cancelled = true;
    };
  }, [activeTrackId, audioReload, attachPlayRecovery, destroyHowl, handleTrackEnd]);

  // ---- Progress tracking (real files play full-length: raw seek position) ----
  useEffect(() => {
    if (!isPlaying || !currentTrack.audioUrl) return;

    const interval = setInterval(() => {
      const howl = howlRef.current;
      if (!howl || !howl.playing()) return;
      const position = howl.seek();
      if (typeof position === 'number' && Number.isFinite(position)) updateProgress(position);
    }, 100);

    return () => clearInterval(interval);
  }, [isPlaying, currentTrack.audioUrl, currentTrack.id]);

  // ---- Background playback: notification / lock-screen controls ----
  // Publishes the current song to the native foreground media service when
  // the track or play state changes (NOT on every progress tick, so the
  // native side is not spammed 10x/sec). The service keeps the WebView
  // audio alive when the user switches apps or locks the screen.
  useEffect(() => {
    if (!isNative || !activeTrackId) return;
    if (!isPlaying && suppressMediaRef.current) return;
    if (isPlaying) suppressMediaRef.current = false;
    const state = {
      title: currentTrack.title,
      artist: artistName(currentTrack),
      album: albumName(currentTrack),
      isPlaying,
      durationMs: Math.round((currentTrack.duration || 0) * 1000),
      positionMs: Math.round(progressRef.current * 1000),
    };
    // First play: ask for notification permission BEFORE publishing, so
    // the notification is visible straight away when the user later
    // leaves the app.
    if (isPlaying && !notificationPermissionRequestedRef.current) {
      notificationPermissionRequestedRef.current = true;
      void ensureNotificationPermission()
        .then(() => updateMediaState(state))
        .catch(() => updateMediaState(state));
      return;
    }
    void updateMediaState(state);
  }, [
    activeTrackId,
    isPlaying,
    currentTrack.title,
    currentTrack.artist,
    currentTrack.album,
    currentTrack.duration,
  ]);

  // Notification / lock-screen buttons -> the existing transport logic.
  useEffect(() => {
    if (!isNative) return;
    const remove = addMediaActionListener((event) => {
      const actions = transportActionsRef.current;
      if (event.action === 'togglePlay') {
        actions.togglePlay();
      } else if (event.action === 'next') {
        actions.next();
      } else if (event.action === 'previous') {
        actions.previous();
      } else if (event.action === 'seek' && typeof event.positionMs === 'number') {
        actions.seek(event.positionMs / 1000);
      } else if (event.action === 'stop') {
        suppressMediaRef.current = true;
        if (isPlayingRef.current) actions.togglePlay();
        void stopMediaState();
      }
    });
    return remove;
  }, []);

  // ---- Context value (memoised) ----
  const value = useMemo<PlayerContextValue>(
    () => ({
      tracks: queue,
      currentTrack,
      currentIndex,
      isPlaying,
      favorites,
      repeat,
      shuffle,
      queueOpen,
      moodTags,
      settings,
      audioError,
      hasPlayed,
      recentlyPlayed,
      lyrics,
      lyricsStatus,
      lyricsSynced,
      lyricsSource,
      retryLyrics: () => {
        // A "no lyrics" answer is cached; ask the server again for real.
        forceLyricsRef.current = true;
        setLyricsReload((n) => n + 1);
      },

      playTrack: (id: string) => {
        void tapHaptic();
        const index = queueRef.current.findIndex((track) => track.id === id);
        if (index >= 0) activateTrack(index, { play: true });
      },

      togglePlay: () => {
        void tapHaptic();
        if (!currentTrackIdRef.current) return;
        const howl = howlRef.current;
        if (isPlayingRef.current) {
          howl?.pause();
          isPlayingRef.current = false;
          setIsPlaying(false);
          return;
        }
        resumeAudio();
        setAudioError(null);
        setHasPlayed(true);
        recordRecent(currentTrackIdRef.current);
        // Playback may have ended on this track before (queue finished), which
        // leaves the end-guard set: clear it or the song plays and then hangs
        // at its last second without advancing.
        endHandledRef.current = false;
        isPlayingRef.current = true;
        setIsPlaying(true);
        if (howl) howl.play();
        else setAudioReload((value) => value + 1);
      },

      next: () => {
        void tapHaptic();
        const items = queueRef.current;
        if (items.length === 0) return;
        const index = currentIndexRef.current;
        const nextIndex = shuffleRef.current
          ? randomOtherIndex(items.length, index)
          : (index + 1) % items.length;
        activateTrack(nextIndex, { restartSame: true });
      },

      previous: () => {
        void tapHaptic();
        if (!currentTrackIdRef.current) return;
        const howl = howlRef.current;
        if (progressRef.current > 4) {
          // Restart current track
          if (howl) howl.seek(0);
          updateProgress(0);
        } else {
          activateTrack(currentIndexRef.current - 1, { restartSame: true });
        }
      },

      seek: (value: number) => {
        const howl = howlRef.current;
        const active = queueRef.current[currentIndexRef.current];
        if (!howl || !active) return;
        const max = active.duration > 0 ? active.duration : value;
        const clamped = Math.max(0, Math.min(value, max));
        howl.seek(clamped);
        updateProgress(clamped);
      },

      toggleFavorite: (id: string) => {
        if (!id) return;
        void tapHaptic();
        setFavorites((items) => {
          const next = new Set(items);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      },

      cycleRepeat: () => {
        void tapHaptic();
        setRepeat((v) => (v === 'off' ? 'all' : v === 'all' ? 'one' : 'off'));
      },

      toggleShuffle: () => {
        void tapHaptic();
        setShuffle((v) => !v);
      },

      setQueueOpen: (open: boolean) => {
        if (open) void tapHaptic();
        setQueueOpen(open);
      },

      removeFromQueue: (id: string) => {
        void tapHaptic();
        const items = queueRef.current;
        if (items.length <= 1) return;
        const removedIndex = items.findIndex((track) => track.id === id);
        if (removedIndex < 0) return;
        const nextItems = items.filter((track) => track.id !== id);
        localFileFingerprintsRef.current.delete(id);
        // Free the blob URL for a picked file — tracks removed from the
        // queue no longer need it, and leaking one per removed file grows
        // memory for the whole app lifetime (urls were only freed on unmount).
        const removedUrl = localUrlsRef.current.get(id);
        if (removedUrl) {
          URL.revokeObjectURL(removedUrl);
          localUrlsRef.current.delete(id);
        }
        const index = currentIndexRef.current;
        const removingCurrent = removedIndex === index;
        const nextIndex = removingCurrent
          ? Math.min(index, nextItems.length - 1)
          : index > removedIndex
            ? index - 1
            : index;
        if (removingCurrent) {
          destroyHowl();
          updateProgress(0);
          endHandledRef.current = false;
          currentTrackIdRef.current = nextItems[nextIndex].id;
        }
        queueRef.current = nextItems;
        currentIndexRef.current = nextIndex;
        setQueue(nextItems);
        setCurrentIndex(nextIndex);
      },

      toggleMood: (trackId, moodId) => {
        void tapHaptic();
        setMoodTags((items) => ({
          ...items,
          [trackId]: items[trackId]?.includes(moodId)
            ? items[trackId].filter((m) => m !== moodId)
            : [...(items[trackId] ?? []), moodId],
        }));
      },

      toggleSetting: (key: keyof Settings) =>
        setSettings((items) => ({ ...items, [key]: !items[key] })),

      retryAudio: () => {
        resumeAudio();
        setAudioError(null);
        if (!currentTrackIdRef.current) return;
        endHandledRef.current = false;
        isPlayingRef.current = true;
        setIsPlaying(true);
        destroyHowl();
        setAudioReload((value) => value + 1);
      },

      rescanDeviceMusic,

      addLocalTracks: (files: FileList | File[]) => {
        const fingerprint = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;
        const alreadyImported = new Set(localFileFingerprintsRef.current.values());
        const seenInBatch = new Set<string>();
        const list = Array.from(files).filter((f) => {
          const fp = fingerprint(f);
          if (alreadyImported.has(fp) || seenInBatch.has(fp)) return false;
          seenInBatch.add(fp);
          return (
            f.type.startsWith('audio/') ||
            /\.(mp3|wav|ogg|oga|m4a|aac|flac)$/i.test(f.name)
          );
        });
        if (list.length === 0) return; 
        const stamp = Date.now();
        const today = new Date().toISOString().slice(0, 10);
        const fresh: Track[] = list.map((file, i) => {
          const url = URL.createObjectURL(file);
          const base = file.name.replace(/\.[^.]+$/, '').trim();
          const sep = base.indexOf(' - ');
          const extension = file.name.split('.').pop()?.toLowerCase();
          const id = `local-${stamp}-${i}`;
          localUrlsRef.current.set(id, url);
          localFileFingerprintsRef.current.set(id, fingerprint(file));
          return {
            id,
            title: sep >= 0 ? base.slice(sep + 3).trim() || base : base,
            artist: sep >= 0 ? base.slice(0, sep).trim() || 'Unknown artist' : 'Unknown artist',
            album: 'Local files',
            duration: 0,
            year: 0,
            dateAdded: today,
            moods: [],
            audioUrl: url,
            audioFormat: extension === 'oga' ? 'ogg' : extension,
          };
        });
        // Probe real durations so the progress bar / seek are exact.
        for (const t of fresh) {
          const probe = new Audio();
          probe.preload = 'metadata';
          probe.src = t.audioUrl as string;
          probe.onloadedmetadata = () => {
            if (probe.duration && Number.isFinite(probe.duration)) {
              const d = Math.round(probe.duration);
              setQueue((items) =>
                items.map((x) => (x.id === t.id ? { ...x, duration: d } : x)),
              );
            }
          };
        }
        const oldQueue = queueRef.current;
        // With an empty library the first imported file becomes current.
        const nextIndex = oldQueue.length === 0 ? 0 : currentIndexRef.current + fresh.length;
        const nextQueue = [...fresh, ...oldQueue];
        queueRef.current = nextQueue;
        currentIndexRef.current = nextIndex;
        setQueue(nextQueue);
        setCurrentIndex(nextIndex);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      queue,
      currentTrack,
      currentIndex,
      isPlaying,
      favorites,
      repeat,
      shuffle,
      queueOpen,
      moodTags,
      settings,
      audioError,
      hasPlayed,
      recentlyPlayed,
      lyrics,
      lyricsStatus,
      lyricsSynced,
      lyricsSource,
    ],
  );

  // Keep the notification transport actions pointing at the latest logic.
  transportActionsRef.current = {
    togglePlay: value.togglePlay,
    next: value.next,
    previous: value.previous,
    seek: value.seek,
  };

  return (
    <PlayerContext.Provider value={value}>
      <ProgressContext.Provider value={progress}>{children}</ProgressContext.Provider>
    </PlayerContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function usePlayer() {
  const value = useContext(PlayerContext);
  if (!value) throw new Error('usePlayer must be used inside PlayerProvider');
  return value;
}

/** Playback position in seconds. Updates ~10x/sec while playing; only
 *  components that call this hook re-render on each tick. */
export function useProgress() {
  return useContext(ProgressContext);
}
