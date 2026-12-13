import { PlayIcon, AudioLinesIcon, HeartIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Artwork } from './Artwork';
import { usePlayer } from '../context/PlayerContext';
import type { Track } from '../types/music';
import { artistName } from '../utils/album';
import { formatTime } from '../utils/format';

type TrackRowProps = {
  track: Track;
  numbered?: number;
  showArt?: boolean;
};
export function TrackRow({ track, numbered, showArt = true }: TrackRowProps) {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { currentTrack, isPlaying, playTrack, favorites, toggleFavorite } =
  usePlayer();
  const active = currentTrack.id === track.id;

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };
  return (
    <div className={`glass-nav mb-2 flex min-h-[64px] items-center gap-3 rounded-2xl px-2 py-2 ${active ? 'border-l-2 border-[#F4631E]' : ''}`}>
        <motion.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.98 }}
          onClick={() => handlePlay(track.id)}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
          aria-label={`Play ${track.title} by ${artistName(track)}`}>

          {numbered && !active &&
          <span className="w-6 text-center text-[13px] text-[#9A9AA0]">
              {numbered}
            </span>
          }
          {active && !showArt &&
          <AudioLinesIcon
            aria-label="Currently playing"
            size={20}
            className="w-6 text-[#F4631E]" />

          }
          {showArt &&
          <Artwork
            src={track.art}
            title={track.title}
            className="h-[52px] w-[52px] shrink-0" />

          }
          <span className="min-w-0 flex-1">
            <span
              className={`flex items-center text-[15px] font-semibold ${active ? 'text-[#F4631E]' : 'text-white'}`}>

              <span className="truncate">{track.title}</span>
              {active && showArt &&
              <AudioLinesIcon
                aria-label={isPlaying ? 'Currently playing' : 'Current track'}
                size={16}
                className="ml-2 shrink-0 text-[#F4631E]" />

              }
            </span>
            <span className="mt-1 block truncate text-[12px] text-[#9A9AA0]">
              {artistName(track)}{track.duration > 0 ? ` · ${formatTime(track.duration)}` : ''}
            </span>
          </span>
        </motion.button>
        <motion.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.93 }}
          onClick={() => toggleFavorite(track.id)}
          className="flex h-11 w-11 items-center justify-center rounded-full text-[#9A9AA0] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
          aria-label={`${favorites.has(track.id) ? 'Remove' : 'Add'} ${track.title} ${favorites.has(track.id) ? 'from' : 'to'} favorites`}>

          <HeartIcon
            size={18}
            fill={favorites.has(track.id) ? 'currentColor' : 'none'}
            className={favorites.has(track.id) ? 'text-[#F4631E]' : ''} />

        </motion.button>
        <motion.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.93 }}
          onClick={() => handlePlay(track.id)}
          className="flex h-11 w-11 items-center justify-center rounded-full text-[#9A9AA0] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
          aria-label={`Play ${track.title}`}>

          <PlayIcon size={18} />
        </motion.button>
    </div>);

}
