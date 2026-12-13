import { useEffect, useRef, useState } from 'react';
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
import { Waveform } from '../components/Waveform';
import { moods } from '../data/moods';
import { usePlayer, useProgress } from '../context/PlayerContext';
import { albumName, artistName } from '../utils/album';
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
    repeat,
    cycleRepeat,
    shuffle,
    toggleShuffle,
    moodTags,
    toggleMood,
    setQueueOpen,
    audioError,
    retryAudio,
    settings
  } = usePlayer();
  const progress = useProgress();
  const dayMode = settings.dayMode;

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
          className="min-h-11 rounded-full bg-[#F4631E] px-6 text-[13px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
          Go back
        </button>
      </div>
    );
  }
  return (
    <div className={`relative mx-auto flex min-h-screen w-full max-w-xl flex-col overflow-x-hidden px-5 pb-7 pt-5 md:justify-center${dayMode ? ' neu-page' : ''}`}>
      <header className="flex items-center justify-between">
        <GlassButton
          icon={ArrowLeftIcon}
          label="Go back"
          onClick={goBack} />

        <div className="text-center">
          <p className="text-[11px] uppercase tracking-[.2em] text-[#9A9AA0] font-semibold">
            Now Playing
          </p>
          <p className="mt-1.5 text-[11px] text-white/50">From your library</p>
        </div>
        {dayMode ?
        <motion.button
          whileTap={reduced ? undefined : { scale: 0.93 }}
          onClick={() => setQueueOpen(true)}
          className="glass-button-liquid flex h-11 w-11 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#121824]"
          aria-label="Open queue">
          <ListMusicIcon size={20} />
        </motion.button> :
        <motion.button
          whileTap={reduced ? undefined : { scale: 0.93 }}
          onClick={() => toggleFavorite(currentTrack.id)}
          className={`flex h-11 w-11 items-center justify-center rounded-full glass-button-liquid focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E] ${favorites.has(currentTrack.id) ? 'text-[#F4631E]' : 'text-white'}`}
          aria-label="Toggle favorite"
          aria-pressed={favorites.has(currentTrack.id)}>
          <HeartIcon
            size={20}
            fill={favorites.has(currentTrack.id) ? 'currentColor' : 'none'} />
        </motion.button>}

      </header>
      <section className="flex flex-1 flex-col justify-center py-6">
        <motion.div
          layoutId={`art-${currentTrack.id}`}
          className="relative mx-auto w-[min(80vw,340px)]">
          <div ref={artRef}>

          <Artwork
            src={currentTrack.art}
            title={currentTrack.title}
            rounded={dayMode ? 'md' : 'full'}
            className={`aspect-square w-full${dayMode ? ' neu-art' : ' border border-white/[0.12] shadow-2xl'}`} />

          <div className={`pointer-events-none absolute inset-0 ${dayMode ? 'rounded-[22px]' : 'rounded-full'} bg-gradient-to-br from-transparent via-white/[0.08] to-transparent`} />
          </div>
        </motion.div>
        <div className={`mt-8 ${dayMode ? 'neu-title-row' : ''}`}>
          {dayMode &&
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.93 }}
            onClick={() => toggleFavorite(currentTrack.id)}
            className={`neu-title-heart flex h-11 w-11 shrink-0 items-center justify-center rounded-full glass-button-liquid focus:outline-none focus-visible:ring-2 focus-visible:ring-[#121824] ${favorites.has(currentTrack.id) ? 'text-[#F4631E]' : ''}`}
            aria-label="Toggle favorite"
            aria-pressed={favorites.has(currentTrack.id)}>
            <HeartIcon size={20} fill={favorites.has(currentTrack.id) ? 'currentColor' : 'none'} />
          </motion.button>}
          <div className={dayMode ? 'min-w-0 flex-1 text-left' : 'text-center'}>
          <h1 className="truncate text-[28px] font-bold tracking-[-.03em] leading-tight">
            {currentTrack.title}
          </h1>
          <p className="mt-2.5 text-[14px] text-[#9A9AA0]">
            {artistName(currentTrack)} · {albumName(currentTrack)}
          </p>
          </div>
        </div>
        <div className="mt-8">
          <Waveform
            value={progress}
            max={Math.max(1, currentTrack.duration)}
            onChange={seek} />

        </div>
        {audioError && isPlaying &&
        <button
          onClick={retryAudio}
          className="mx-auto mt-4 block min-h-11 rounded-full bg-[#F4631E]/15 px-5 text-[13px] font-semibold text-[#F4631E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]">
          No sound? Tap to retry audio
        </button>
        }
        <div className="mt-6 flex items-center justify-between px-1">
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.93 }}
            onClick={toggleShuffle}
            aria-pressed={shuffle}
            className={`flex h-12 w-12 items-center justify-center rounded-full glass-button-liquid focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E] ${shuffle ? 'text-[#F4631E]' : 'text-[#9A9AA0]'}`}
            aria-label="Shuffle">

            <ShuffleIcon size={20} />
          </motion.button>
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.93 }}
            onClick={previous}
            className="flex h-12 w-12 items-center justify-center rounded-full glass-button-liquid focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
            aria-label="Previous track">

            <SkipBackIcon size={24} fill="currentColor" />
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
            className={`flex h-16 w-16 items-center justify-center rounded-full bg-[#F4631E] text-white shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${isPlaying && !reduced ? 'play-pulse' : ''}`}
            aria-label={isPlaying ? 'Pause' : 'Play'}>

            {isPlaying ?
            <PauseIcon size={30} fill="currentColor" /> :

            <PlayIcon size={30} fill="currentColor" />
            }
          </motion.button>
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.93 }}
            onClick={next}
            className="flex h-12 w-12 items-center justify-center rounded-full glass-button-liquid focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
            aria-label="Next track">

            <SkipForwardIcon size={24} fill="currentColor" />
          </motion.button>
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.93 }}
            onClick={cycleRepeat}
            className={`flex h-12 w-12 items-center justify-center rounded-full glass-button-liquid focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E] ${repeat !== 'off' ? 'text-[#F4631E]' : 'text-[#9A9AA0]'}`}
            aria-label={`Repeat ${repeat}`}>

            {repeat === 'one' ?
            <Repeat1Icon size={20} /> :

            <Repeat2Icon size={20} />
            }
          </motion.button>
        </div>
        <div
          className="no-scrollbar -mx-5 mt-7 flex gap-2 overflow-x-auto px-5"
          aria-label="Mood tags">

          {moods.map((mood) => {
            const active = moodTags[currentTrack.id]?.includes(mood.id);
            return (
              <motion.button
                key={mood.id}
                onClick={() => toggleMood(currentTrack.id, mood.id)}
                aria-pressed={active}
                className={`neu-mood min-h-11 shrink-0 rounded-full px-4 text-[12px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#121824] ${active ? 'bg-[#F4631E] text-white' : 'bg-[#1A1A1D] text-[#9A9AA0]'}`}
                whileTap={reduced ? undefined : { scale: 0.93 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}>

                {mood.emoji} {mood.name}
              </motion.button>);

          })}
        </div>
        <div className="mt-5 flex items-center justify-center gap-3">
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.97 }}
            onClick={() => setLyricsOpen(true)}
            className="glass-liquid neu-pill min-h-11 rounded-full px-5 text-[13px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#121824]">

            Lyrics
          </motion.button>
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.97 }}
            onClick={() => setQueueOpen(true)}
            className="glass-liquid neu-pill flex min-h-11 items-center gap-2 rounded-full px-5 text-[13px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#121824]">

            <ListMusicIcon size={17} />
            Queue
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
