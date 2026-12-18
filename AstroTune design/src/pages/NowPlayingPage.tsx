import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftIcon,
  HeartIcon,
  ListMusicIcon,
  PauseIcon,
  PlayIcon,
  Repeat1Icon,
  Repeat2Icon,
  ShuffleIcon,
  SkipBackIcon,
  SkipForwardIcon } from
'lucide-react';
import { useBack } from '../hooks/useBack';
import { motion, useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import { Artwork } from '../components/Artwork';
import { GlassButton } from '../components/GlassButton';
import { LyricsSheet } from '../components/LyricsSheet';
import { ProgressLine } from '../components/ProgressLine';
import { usePlayer, useProgress } from '../context/PlayerContext';
import { albumName, artistName } from '../utils/album';
import { getOffset } from '../utils/lyricsApi';
export function NowPlayingPage() {
  const goBack = useBack('/');
  const reduced = useReducedMotion();
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const artRef = useRef<HTMLDivElement>(null);
  const {
    currentTrack,
    isPlaying,
    togglePlay,
    next,
    previous,
    seek,
    favorites,
    toggleFavorite,
    shuffle,
    toggleShuffle,
    repeat,
    cycleRepeat,
    setQueueOpen,
    audioError,
    retryAudio,
    settings,
    lyrics,
    lyricsSynced
  } = usePlayer();
  const progress = useProgress();
  const dayMode = settings.dayMode;

  // One bottom-left button cycles: shuffle → repeat all → repeat one → off.
  const cyclePlayMode = () => {
    if (shuffle) {
      toggleShuffle();
      cycleRepeat();
    } else if (repeat === 'off') {
      toggleShuffle();
    } else {
      cycleRepeat();
    }
  };
  const playMode = shuffle ? 'shuffle' : repeat;
  const playModeLabel =
    playMode === 'shuffle' ? 'Shuffle on' : playMode === 'all' ? 'Repeat all' : playMode === 'one' ? 'Repeat one' : 'Play mode off';

  // GSAP continuous album art rotation (smoother than framer-motion for long-running spin)
  useEffect(() => {
    const el = artRef.current;
    if (!el || reduced || dayMode) return;

    if (isPlaying) {
      const anim = gsap.to(el, {
        rotation: '+=360',
        duration: 70,
        repeat: -1,
        ease: 'none',
      });
      return () => {
        anim.kill();
      };
    }
  }, [isPlaying, reduced, dayMode]);

  // Three-line lyric preview shown between the artwork and the timeline.
  const lyricPreview = useMemo(() => {
    const lines = (lyrics ?? []) as { time: number; text: string }[];
    if (lines.length === 0) return null;
    const offset = getOffset(currentTrack.id);
    let active = 0;
    if (lyricsSynced) {
      let found = -1;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].time + offset <= progress) found = i;
        else break;
      }
      active = found < 0 ? 0 : found;
    }
    return {
      prev: lines[active - 1]?.text ?? '',
      current: lines[active]?.text ?? '',
      next: lines[active + 1]?.text ?? '',
    };
  }, [lyrics, lyricsSynced, currentTrack.id, progress]);

  // Nothing loaded yet (fresh install, library still empty): show a way out
  // instead of a screen full of blank controls.
  if (!currentTrack.id) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg font-semibold">Nothing playing</p>
        <p className="max-w-xs text-[13px] leading-5 text-[#9A9AA0]">
          Scan your library or add a song, then tap it to start listening.
        </p>
        <button
          onClick={goBack}
          className="min-h-11 rounded-full bg-[#D6F24B] px-6 text-[13px] font-semibold text-[#0A0A0C] focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
          Go back
        </button>
      </div>
    );
  }
  return (
    <div className={`relative isolate mx-auto flex min-h-screen w-full max-w-xl flex-col overflow-x-hidden px-5 pb-7 pt-5 md:justify-center${dayMode ? ' neu-page' : ''}`}>
      {/* Blurred artwork backdrop (dark theme only) */}
      {!dayMode && currentTrack.art && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <img
            src={currentTrack.art}
            alt=""
            className="h-full w-full scale-150 object-cover opacity-55 blur-[70px] saturate-[1.4]" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0A0A0C]/40 via-[#0A0A0C]/65 to-[#0A0A0C]/95" />
        </div>
      )}
      <header className="flex items-center justify-between">
        <GlassButton
          icon={ArrowLeftIcon}
          label="Go back"
          onClick={goBack} />

        <h1 className="text-[15px] font-semibold tracking-[-.01em] text-white">
          Now Playing
        </h1>
        <motion.button
          whileTap={reduced ? undefined : { scale: 0.93 }}
          onClick={() => toggleFavorite(currentTrack.id)}
          className={`flex h-11 w-11 items-center justify-center rounded-full glass-button-liquid focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B] ${favorites.has(currentTrack.id) ? 'text-[#D6F24B]' : 'text-white'}`}
          aria-label="Toggle favorite"
          aria-pressed={favorites.has(currentTrack.id)}>
          <HeartIcon
            size={20}
            fill={favorites.has(currentTrack.id) ? 'currentColor' : 'none'} />
        </motion.button>
      </header>
      <section className="flex flex-1 flex-col justify-center py-6">
        <motion.div
          layoutId={`art-${currentTrack.id}`}
          className="relative mx-auto w-[min(78vw,340px)]">
          <div ref={artRef}>

          <Artwork
            src={currentTrack.art}
            title={currentTrack.title}
            rounded={dayMode ? 'md' : 'full'}
            className={`aspect-square w-full${dayMode ? ' neu-art' : ' shadow-2xl shadow-black/60'}`} />

          <div className={`pointer-events-none absolute inset-0 ${dayMode ? 'rounded-[22px]' : 'rounded-full'} bg-gradient-to-br from-transparent via-white/[0.08] to-transparent`} />
          </div>
        </motion.div>
        <div className={`mt-7 ${dayMode ? 'neu-title-row' : ''}`}>
          {dayMode &&
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.93 }}
            onClick={() => toggleFavorite(currentTrack.id)}
            className={`neu-title-heart flex h-11 w-11 shrink-0 items-center justify-center rounded-full glass-button-liquid focus:outline-none focus-visible:ring-2 focus-visible:ring-[#121824] ${favorites.has(currentTrack.id) ? 'text-[#D6F24B]' : ''}`}
            aria-label="Toggle favorite"
            aria-pressed={favorites.has(currentTrack.id)}>
            <HeartIcon size={20} fill={favorites.has(currentTrack.id) ? 'currentColor' : 'none'} />
          </motion.button>}
          <div className={dayMode ? 'min-w-0 flex-1 text-left' : 'text-center'}>
          <h1 className="truncate text-[26px] font-bold tracking-[-.03em] leading-tight">
            {currentTrack.title}
          </h1>
          <p className="mt-1.5 truncate text-[14px] text-[#9A9AA0]">
            {artistName(currentTrack)} · {albumName(currentTrack)}
          </p>
          </div>
        </div>

        {/* Lyric preview — tap to open the lyrics sheet from the bottom */}
        <motion.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.99 }}
          onClick={() => setLyricsOpen(true)}
          className="mt-6 flex min-h-[96px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl px-2 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
          aria-label="Open lyrics">
          {lyricPreview ? (
            <>
              <span className="max-w-full truncate text-[16px] font-medium leading-snug text-white/25">
                {lyricPreview.prev || '\u00A0'}
              </span>
              <span className="max-w-full truncate text-[19px] font-semibold leading-snug text-white">
                {lyricPreview.current}
              </span>
              <span className="max-w-full truncate text-[16px] font-medium leading-snug text-white/25">
                {lyricPreview.next || '\u00A0'}
              </span>
            </>
          ) : (
            <span className="text-[14px] font-medium text-white/40">
              Tap to see lyrics
            </span>
          )}
        </motion.button>

        <div className="mt-2">
          <ProgressLine
            value={progress}
            max={Math.max(1, currentTrack.duration)}
            onChange={seek} />
        </div>
        {audioError && isPlaying &&
        <button
          onClick={retryAudio}
          className="mx-auto mt-4 block min-h-11 rounded-full bg-[#D6F24B]/15 px-5 text-[13px] font-semibold text-[#D6F24B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]">
          No sound? Tap to retry audio
        </button>
        }
        <div className="mt-6 flex items-center justify-between px-2">
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.93 }}
            onClick={cyclePlayMode}
            aria-pressed={playMode !== 'off'}
            className={`flex h-12 w-12 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B] ${playMode !== 'off' ? 'text-[#D6F24B]' : 'text-white/80'}`}
            aria-label={playModeLabel}>

            {playMode === 'one' ?
            <Repeat1Icon size={21} /> :
            playMode === 'all' ?
            <Repeat2Icon size={21} /> :

            <ShuffleIcon size={21} />
            }
          </motion.button>
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.93 }}
            onClick={previous}
            className="flex h-12 w-12 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
            aria-label="Previous track">

            <SkipBackIcon size={26} fill="currentColor" />
          </motion.button>
          <motion.button
            whileTap={
            reduced ?
            undefined :
            {
              scale: 0.93
            }
            }
            onClick={togglePlay}
            className={`flex h-[66px] w-[66px] items-center justify-center rounded-full bg-[#D6F24B] text-[#0A0A0C] shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${isPlaying && !reduced ? 'play-pulse' : ''}`}
            aria-label={isPlaying ? 'Pause' : 'Play'}>

            {isPlaying ?
            <PauseIcon size={30} fill="currentColor" /> :

            <PlayIcon size={30} fill="currentColor" className="ml-1" />
            }
          </motion.button>
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.93 }}
            onClick={next}
            className="flex h-12 w-12 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
            aria-label="Next track">

            <SkipForwardIcon size={26} fill="currentColor" />
          </motion.button>
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.93 }}
            onClick={() => setQueueOpen(true)}
            className="flex h-12 w-12 items-center justify-center rounded-full text-white/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
            aria-label="Open queue">

            <ListMusicIcon size={22} />
          </motion.button>
        </div>
      </section>
      <LyricsSheet
        open={lyricsOpen}
        onClose={() => setLyricsOpen(false)}
        track={currentTrack}
        progress={progress} />

    </div>);

}
