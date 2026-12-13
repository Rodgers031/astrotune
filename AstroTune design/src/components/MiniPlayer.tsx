import {
  ListMusicIcon,
  PauseIcon,
  PlayIcon } from
'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Artwork } from './Artwork';
import { usePlayer } from '../context/PlayerContext';
import { artistName } from '../utils/album';
export function MiniPlayer() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { currentTrack, isPlaying, togglePlay, setQueueOpen, progress } =
  usePlayer();
  // A track can report duration 0 while its metadata is still loading.
  const ratio =
    currentTrack.duration > 0
      ? Math.max(0, Math.min(1, progress / currentTrack.duration))
      : 0;
  const percent = `${ratio * 100}%`;
  return (
    <div
      className={`glass-frost fixed bottom-[calc(76px+env(safe-area-inset-bottom))] left-1/2 z-30 flex h-[64px] w-[calc(100%-24px)] max-w-lg -translate-x-1/2 items-center gap-3 overflow-hidden rounded-[22px] px-2.5 shadow-xl md:bottom-[calc(88px+env(safe-area-inset-bottom))]`}>
      {isPlaying && !reduced &&
        <span aria-hidden="true" className="mini-glow pointer-events-none absolute inset-0" />
      }
      <button
        type="button"
        onClick={() => navigate('/now-playing')}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl text-left transition-transform duration-150 active:scale-[.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
        aria-label={`Open now playing, ${currentTrack.title}`}>

        <Artwork
          src={currentTrack.art}
          title={currentTrack.title}
          className="h-11 w-11 shrink-0" />

        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-white">
            {currentTrack.title}
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-[#9A9AA0]">
            {artistName(currentTrack)}
          </span>
        </span>
        {isPlaying &&
        <div className="flex items-end gap-[2px] h-[18px] shrink-0 mr-1" aria-label="Playing">
          {[8, 14, 10, 16, 12].map((h, i) =>
            <motion.span
              key={i}
              className="w-[2.5px] rounded-full bg-[#F4631E] origin-bottom"
              animate={reduced ? undefined : { scaleY: [0.4, 1, 0.4] }}
              transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' }}
              style={{ height: h }}
            />
          )}
        </div>
        }
      </button>
      <motion.button
        type="button"
        whileTap={reduced ? undefined : { scale: 0.93 }}
        onClick={() => setQueueOpen(true)}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
        aria-label="Open queue">

        <ListMusicIcon size={20} />
      </motion.button>
      <motion.button
        type="button"
        whileTap={reduced ? undefined : { scale: 0.93 }}
        onClick={togglePlay}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
        aria-label={isPlaying ? 'Pause' : 'Play'}>

        {isPlaying ?
        <PauseIcon size={22} fill="currentColor" /> :

        <PlayIcon size={22} fill="currentColor" />
        }
      </motion.button>
      <span
        className="absolute bottom-0 left-0 h-0.5 bg-[#F4631E]"
        style={{ width: percent }} />

    </div>);

}
