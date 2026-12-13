import { Howl, Howler } from 'howler';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  createContext,
  useContext,
} from 'react';
import { tracks as allTracks } from '../data/mockData';
import { isNative, tapHaptic } from '../lib/native';
import { audioFormatFromMime, scanDeviceMusicDetailed } from '../lib/localMusic';
import type { DeviceTrack } from '../lib/localMusic';
import { getAudioUrl, preloadAll, releaseAll } from '../utils/synthAudio';
import { fetchLyricsForTrack, getOverride, hasRealTiming } from '../utils/lyricsApi';
import type { RepeatMode, Track } from '../types/music';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Settings = {
  gapless: boolean;
  crossfade: boolean;
  resume: boolean;
  shortClips: boolean;
  codeLyrics: boolean;
};

type LyricsStatus = 'idle' | 'loading' | 'ready' | 'error' | 'empty';

type DeviceScanOutcome =
  | { status: 'ok'; found: number }
  | { status: 'denied' | 'unsupported' };


type PlayerContextValue = {
  tracks: Track[];
  queue: Track[];
  currentTrack: Track;
  currentIndex: number;
  isPlaying: boolean;
  progress: number;
  favorites: Set<string>;
  repeat: RepeatMode;
  shuffle: boolean;
  queueOpen: boolean;
  moodTags: Record<string, string[]>;
  settings: Settings;
  isLoading: boolean;
  hasPlayed: boolean;
  recentlyPlayed: string[];
  lyrics: { time: number; text: string }[] | null;
  lyricsStatus: LyricsStatus;
  lyricsSynced: boolean;
  lyricsSource: 'embedded' | 'lrclib' | 'plain' | 'file' | null;
  retryLyrics: () => void;
  playTrack: (id: string) => void;
  playCollection: (trackIds: string[], startId?: string, options?: { shuffle?: boolean }) => void;
  reorderQueue: (trackIds: string[]) => void;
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

function randomOtherIndex(length: number, current: number): number {
  if (length <= 1) return 0;
  const offset = Math.floor(Math.random() * (length - 1)) + 1;
  return (current + offset) % length;
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  // ---- State (kept from original) ----
  const [catalog, setCatalog] = useState<Track[]>(allTracks);
  const [queue, setQueue] = useState<Track[]>(allTracks);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [favorites, setFavorites] = useState(new Set(['t1', 't3', 't8']));
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [shuffle, setShuffle] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [moodTags, setMoodTags] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(allTracks.map((track) => [track.id, track.moods])),
  );
  const [settings, setSettings] = useState<Settings>({
    gapless: true,
    crossfade: false,
    resume: true,
    shortClips: false,
    codeLyrics: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [recentlyPlayed, setRecentlyPlayed] = useState<string[]>([]);
  const [audioReload, setAudioReload] = useState(0);

  const currentTrack = queue[currentIndex] ?? allTracks[0];
  const activeTrackId = currentTrack.id;

  // ---- Refs for stable async access ----
  const howlRef = useRef<Howl | null>(null);
  const loopDurationRef = useRef(0);
  const loopCountRef = useRef(0);
  const lastSeekRef = useRef(0);
  const isPlayingRef = useRef(false);
  const repeatRef = useRef<RepeatMode>('off');
  const shuffleRef = useRef(false);
  const currentIndexRef = useRef(0);
  const currentTrackIdRef = useRef(allTracks[0].id);
  const queueRef = useRef<Track[]>(allTracks);
  const catalogRef = useRef<Track[]>(allTracks);
  const pendingTrackRef = useRef<string | null>(null);
  const endHandledRef = useRef(false);
  const localUrlsRef = useRef(new Map<string, string>());

  // Keep refs in sync with state on every render
  isPlayingRef.current = isPlaying;
  repeatRef.current = repeat;
  shuffleRef.current = shuffle;
  currentIndexRef.current = currentIndex;
  currentTrackIdRef.current = currentTrack.id;
  queueRef.current = queue;
  catalogRef.current = catalog;

  // ---- Kick off preloading on mount (synth tracks only; real files stream) ----
  useEffect(() => {
    const localUrls = localUrlsRef.current;
    preloadAll(allTracks.filter((t) => !t.audioUrl));
    return () => {
      for (const url of localUrls.values()) URL.revokeObjectURL(url);
      localUrls.clear();
      releaseAll();
    };
  }, []);

  // ---- Native only: merge songs found on this phone (MediaStore) ----
  // Runs once on mount in the Android app, and again whenever the user
  // taps "Scan phone songs" in Library (e.g. after granting permission).
  // On web, or if music permission is denied, nothing changes.
  const mergeDeviceTracks = useCallback((deviceTracks: DeviceTrack[]): number => {
    if (deviceTracks.length === 0) return 0;
    const today = new Date().toISOString().slice(0, 10);
    const thisYear = new Date().getFullYear();
    const existing = new Set(queueRef.current.map((t) => t.id));
    const fresh: Track[] = deviceTracks
      .map((device) => ({
        id: `device-${device.id}`,
        title: device.title,
        artist: device.artist,
        album: device.album,
        duration: Math.max(1, Math.round(device.durationMs / 1000)),
        year: device.year && device.year > 0 ? device.year : thisYear,
        dateAdded: today,
        moods: [],
        audioUrl: device.url,
        audioFormat: audioFormatFromMime(device.mime),
      }))
      .filter((t) => !existing.has(t.id));
    if (fresh.length === 0) return 0;
    const oldQueue = queueRef.current;
    const oldCatalog = catalogRef.current;
    const oldIndex = currentIndexRef.current;
    queueRef.current = [...fresh, ...oldQueue];
    catalogRef.current = [...fresh, ...oldCatalog];
    currentIndexRef.current = oldIndex + fresh.length;
    setQueue([...fresh, ...oldQueue]);
    setCatalog([...fresh, ...oldCatalog]);
    setMoodTags((items) => ({
      ...items,
      ...Object.fromEntries(fresh.map((t) => [t.id, t.moods])),
    }));
    setCurrentIndex(oldIndex + fresh.length);
    return fresh.length;
  }, []);

  const rescanDeviceMusic = useCallback(async (): Promise<DeviceScanOutcome> => {
    if (!isNative) return { status: 'unsupported' };
    const result = await scanDeviceMusicDetailed();
    if (result.status === 'denied') return { status: 'denied' };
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
    const track = queueRef.current.find((item) => item.id === activeTrackId);
    if (!track) return;
    setLyricsStatus('loading');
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
    fetchLyricsForTrack(track, controller.signal)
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

  // Track the last-loaded track ID to avoid unnecessary reloads
  const lastLoadedTrackIdRef = useRef<string | null>(null);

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
    loopDurationRef.current = 0;
    loopCountRef.current = 0;
    lastSeekRef.current = 0;
    pendingTrackRef.current = null;
  }, []);

  const recordRecent = useCallback((id: string) => {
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
          loopCountRef.current = 0;
          lastSeekRef.current = 0;
          howlRef.current?.seek(0);
          setProgress(0);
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
      setProgress(0);
      setIsPlaying(shouldPlay);
      if (shouldPlay) resumeAudio();
    },
    [destroyHowl, recordRecent, resumeAudio],
  );

  // ---- Track-end handler (uses refs to avoid stale closures) ----
  const handleTrackEnd = useCallback((expectedTrackId?: string) => {
    const items = queueRef.current;
    const index = currentIndexRef.current;
    if (expectedTrackId && items[index]?.id !== expectedTrackId) return;
    if (endHandledRef.current) return;
    endHandledRef.current = true;
    loopCountRef.current = 0;
    lastSeekRef.current = 0;
    const shouldPlay = isPlayingRef.current;

    if (repeatRef.current === 'one') {
      const howl = howlRef.current;
      howl?.seek(0);
      setProgress(0);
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
      setProgress(items[index]?.duration ?? 0);
      return;
    }

    activateTrack((index + 1) % items.length, { restartSame: true, play: shouldPlay });
  }, [activateTrack]);

  // ---- Load audio when the track changes ----
  useEffect(() => {
    let cancelled = false;
    const track = queueRef.current.find((item) => item.id === activeTrackId);
    if (!track) return;
    if (howlRef.current && lastLoadedTrackIdRef.current === track.id) return;

    setIsLoading(true);
    destroyHowl();
    pendingTrackRef.current = track.id;
    lastLoadedTrackIdRef.current = track.id;

    // Real audio file (MP3 in public/music or imported via file picker):
    // stream full-length with html5 audio, no synth loop wrapping.
    if (track.audioUrl) {
      const howl = new Howl({
        src: [track.audioUrl],
        ...(track.audioFormat ? { format: [track.audioFormat] } : {}),
        loop: false,
        volume: 0.9,
        html5: true,
        onload: () => {
          if (cancelled) return;
          const dur = howl.duration();
          if (dur && Number.isFinite(dur)) {
            loopDurationRef.current = dur;
            // Fix up placeholder durations (e.g. freshly imported files)
            if (Math.abs(dur - track.duration) > 1) {
              setQueue((items) =>
                items.map((t) => (t.id === track.id ? { ...t, duration: Math.round(dur) } : t)),
              );
            }
          }
          setIsLoading(false);
        },
        onloaderror: () => {
          if (cancelled) return;
          setIsLoading(false);
          setAudioError('load-retry');
        },
        onend: () => {
          if (!cancelled) handleTrackEnd(track.id);
        },
      });

      howlRef.current = howl;
      attachPlayRecovery(howl, () => cancelled);
      // Kick off playback immediately so the browser considers it user-initiated
      if (isPlayingRef.current) {
        howl.play();
      }
      return () => {
        cancelled = true;
      };
    }

    const load = async () => {
      try {
        const url = await getAudioUrl(track);
        if (cancelled || pendingTrackRef.current !== track.id) return;

        const howl = new Howl({
          src: [url],
          format: ['wav'],
          loop: true,
          volume: 0.5,
          html5: false,
          onload: () => {
            if (cancelled) return;
            loopDurationRef.current = howl.duration();
            setIsLoading(false);
          },
          onloaderror: () => {
            if (cancelled) return;
            setIsLoading(false);
            setAudioError('load-retry');
          },
        });

        howlRef.current = howl;
        attachPlayRecovery(howl, () => cancelled || pendingTrackRef.current !== track.id);
        // Kick off playback immediately so the browser considers it user-initiated
        if (isPlayingRef.current) {
          howl.play();
        }
      } catch {
        if (cancelled) return;
        setIsLoading(false);
        setAudioError('load-retry');
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [activeTrackId, audioReload, attachPlayRecovery, destroyHowl, handleTrackEnd]);

  // ---- Progress tracking interval ----
  useEffect(() => {
    if (!isPlaying) return;

    // Real files: progress is the raw seek position, end is the file end.
    if (currentTrack.audioUrl) {
      const interval = setInterval(() => {
        const howl = howlRef.current;
        if (!howl || !howl.playing()) return;
        setProgress(howl.seek() as number);
      }, 250);

      return () => clearInterval(interval);
    }

    const interval = setInterval(() => {
      const howl = howlRef.current;
      if (!howl || !howl.playing()) return;

      const loopDur = loopDurationRef.current;
      if (loopDur <= 0) return;

      const currentSeek = howl.seek() as number;

      // Detect loop wrap-around (with a small tolerance)
      if (currentSeek < lastSeekRef.current - 0.05) {
        loopCountRef.current += 1;
      }
      lastSeekRef.current = currentSeek;

      const elapsed = loopCountRef.current * loopDur + currentSeek;
      const trackDur = currentTrack.duration;

      if (elapsed >= trackDur - 0.3) {
        handleTrackEnd(currentTrack.id);
      } else {
        setProgress(elapsed);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [isPlaying, currentTrack, handleTrackEnd]);

  // ---- Context value (memoised) ----
  const value = useMemo<PlayerContextValue>(
    () => ({
      tracks: queue,
      currentTrack,
      currentIndex,
      isPlaying,
      progress,
      favorites,
      repeat,
      shuffle,
      queueOpen,
      moodTags,
      settings,
      isLoading,
      audioError,
      hasPlayed,
      recentlyPlayed,
      lyrics,
      lyricsStatus,
      lyricsSynced,
      lyricsSource,
      retryLyrics: () => setLyricsReload((n) => n + 1),

      playTrack: (id: string) => {
        void tapHaptic();
        const index = queueRef.current.findIndex((track) => track.id === id);
        if (index >= 0) activateTrack(index, { play: true });
      },

      togglePlay: () => {
        void tapHaptic();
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
        recordRecent(activeTrackId);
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
        const howl = howlRef.current;
        if (progress > 4) {
          // Restart current track
          if (howl) {
            loopCountRef.current = 0;
            lastSeekRef.current = 0;
            howl.seek(0);
          }
          setProgress(0);
        } else {
          activateTrack(currentIndexRef.current - 1, { restartSame: true });
        }
      },

      seek: (value: number) => {
        const howl = howlRef.current;
        if (!howl) return;

        const active = queueRef.current[currentIndexRef.current];
        const clamped = Math.max(0, Math.min(value, currentTrack.duration));

        // Real files play full-length: seek directly.
        if (active?.audioUrl) {
          howl.seek(clamped);
          setProgress(clamped);
          return;
        }

        const loopDur = loopDurationRef.current;
        if (loopDur <= 0) return;

        const loopPos = clamped % loopDur;
        loopCountRef.current = Math.floor(clamped / loopDur);
        lastSeekRef.current = loopPos;
        howl.seek(loopPos);
        setProgress(clamped);
      },

      toggleFavorite: (id: string) => {
        void tapHaptic();
        setFavorites((items) => {
          const next = new Set(items);
          next.has(id) ? next.delete(id) : next.add(id);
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
        const index = currentIndexRef.current;
        const removingCurrent = removedIndex === index;
        const nextIndex = removingCurrent
          ? Math.min(index, nextItems.length - 1)
          : index > removedIndex
            ? index - 1
            : index;
        if (removingCurrent) {
          destroyHowl();
          setProgress(0);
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
        isPlayingRef.current = true;
        setIsPlaying(true);
        destroyHowl();
        setAudioReload((value) => value + 1);
      },

      rescanDeviceMusic,

      addLocalTracks: (files: FileList | File[]) => {
        const list = Array.from(files).filter(
          (f) =>
            f.type.startsWith('audio/') ||
            /\.(mp3|wav|ogg|oga|m4a|aac|flac)$/i.test(f.name),
        );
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
          return {
            id,
            title: sep >= 0 ? base.slice(sep + 3).trim() || base : base,
            artist: sep >= 0 ? base.slice(0, sep).trim() || 'Local Files' : 'Local Files',
            album: 'Local Files',
            duration: 180,
            year: new Date().getFullYear(),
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
        setMoodTags((items) => ({
          ...items,
          ...Object.fromEntries(fresh.map((t) => [t.id, t.moods])),
        }));
        setQueue((items) => [...fresh, ...items]);
        setCurrentIndex((index) => {
          const nextIndex = index + fresh.length;
          currentIndexRef.current = nextIndex;
          return nextIndex;
        });
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      queue,
      currentTrack,
      currentIndex,
      isPlaying,
      progress,
      favorites,
      repeat,
      shuffle,
      queueOpen,
      moodTags,
      settings,
      isLoading,
      audioError,
      hasPlayed,
      recentlyPlayed,
      lyrics,
      lyricsStatus,
      lyricsSynced,
      lyricsSource,
    ],
  );

  return (
    <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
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
