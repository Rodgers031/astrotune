import { useMemo, useState, useRef } from 'react';
import { SearchIcon, XIcon, PlayIcon, CompassIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Artwork } from '../components/Artwork';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../utils/format';
import { albumName, artistName } from '../utils/album';
import type { Track } from '../types/music';

export function BrowsePage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { playTrack, recentlyPlayed, tracks, currentTrack } = usePlayer();

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const recentTracks = useMemo(() => {
    return recentlyPlayed
      .map((id) => tracks.find((track) => track.id === id))
      .filter((track): track is Track => Boolean(track))
      .slice(0, 5);
  }, [recentlyPlayed, tracks]);

  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return tracks.filter((track) =>
      `${track.title} ${artistName(track)} ${albumName(track)}`.toLowerCase().includes(q),
    );
  }, [query, tracks]);

  const handleClear = () => {
    setQuery('');
    inputRef.current?.focus();
  };

  const isSearching = query.trim().length > 0;

  return (
    <div className="px-5 pt-6 md:px-8 md:pt-9">
      <header className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D6F24B]/10">
          <CompassIcon size={18} className="text-[#D6F24B]" />
        </div>
        <h1 className="text-[28px] font-bold tracking-[-.03em]">Browse</h1>
      </header>

      <div className="relative mt-5">
        <SearchIcon
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#9A9AA0]"
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search songs, artists..."
          aria-label="Search your library"
          className="w-full rounded-2xl bg-[#17171A] py-3.5 pl-11 pr-10 text-[15px] text-white placeholder-[#9A9AA0] outline-none transition-shadow focus:shadow-[0_0_0_2px_#D6F24B] focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
        />
        {query && (
          <button
            onClick={handleClear}
            className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center justify-center rounded-full p-1 text-[#9A9AA0] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
            aria-label="Clear search"
          >
            <XIcon size={18} />
          </button>
        )}
      </div>

      {isSearching && (
        <section className="mt-5 pb-[180px]">
          {searchResults.length > 0 ? (
            <div>
              <p className="mb-3 text-[13px] text-[#9A9AA0]">
                {searchResults.length} song{searchResults.length !== 1 ? 's' : ''} found
              </p>
              {searchResults.map((track, index) => {
                const isActive = currentTrack.id === track.id;
                return (
                  <div key={track.id} className="group flex min-h-[52px] touch-manipulation select-none items-center gap-3">
                    <button
                      onClick={() => handlePlay(track.id)}
                      onMouseDown={(e) => e.preventDefault()}
                      className="flex w-8 items-center justify-center focus:outline-none"
                      aria-label={`Play ${track.title}`}
                    >
                      <span
                        className={`text-[13px] ${isActive ? 'font-semibold text-[#D6F24B]' : 'text-[#9A9AA0]'}`}
                      >
                        {index + 1}
                      </span>
                    </button>

                    <Artwork src={track.art} title={track.title} className="h-10 w-10 shrink-0" />

                    <button
                      onClick={() => handlePlay(track.id)}
                      onMouseDown={(e) => e.preventDefault()}
                      className="min-w-0 flex-1 text-left focus:outline-none"
                    >
                      <span
                        className={`block truncate text-[14px] font-medium leading-tight ${isActive ? 'text-[#D6F24B]' : 'text-white'}`}
                      >
                        {track.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-[#9A9AA0]">
                        {artistName(track)}{track.duration > 0 ? ` · ${formatTime(track.duration)}` : ''}
                      </span>
                    </button>

                    <button
                      onClick={() => handlePlay(track.id)}
                      onMouseDown={(e) => e.preventDefault()}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#9A9AA0] transition-opacity focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B] md:opacity-0 md:group-hover:opacity-100"
                      aria-label={`Play ${track.title}`}
                    >
                      <PlayIcon size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-10 text-center text-[14px] text-[#9A9AA0]">
              No songs match &ldquo;{query}&rdquo;
            </p>
          )}
        </section>
      )}

      {!isSearching && recentTracks.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 text-lg font-semibold">Recently played</h2>
          <div className="no-scrollbar -mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-2 md:-mx-8 md:px-8">
            {recentTracks.map((track) => (
              <motion.button
                key={track.id}
                whileTap={reduced ? undefined : { scale: 0.95 }}
                onClick={() => handlePlay(track.id)}
                className="w-[90px] shrink-0 snap-start text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                aria-label={`Play ${track.title}`}
              >
                <Artwork
                  src={track.art}
                  title={track.title}
                  rounded="full"
                  className="mx-auto h-[72px] w-[72px]"
                />
                <span className="mt-2 block truncate text-[12px] font-medium text-white">
                  {track.title}
                </span>
              </motion.button>
            ))}
          </div>
        </section>
      )}

      {!isSearching && (
        <section className="mt-8 pb-[180px]">
          <h2 className="mb-4 text-lg font-semibold">
            Your songs{' '}
            <span className="ml-1 text-[12px] font-normal text-[#9A9AA0]">{tracks.length}</span>
          </h2>
          {tracks.length > 0 ? (
            <div className="space-y-1">
              {tracks.map((track, index) => {
                const isActive = currentTrack.id === track.id;
                return (
                  <div key={track.id} className="group flex min-h-[52px] touch-manipulation select-none items-center gap-3">
                    <button
                      onClick={() => handlePlay(track.id)}
                      className="flex w-8 items-center justify-center focus:outline-none"
                      aria-label={`Play ${track.title}`}
                    >
                      <span
                        className={`text-[13px] ${isActive ? 'font-semibold text-[#D6F24B]' : 'text-[#9A9AA0]'}`}
                      >
                        {index + 1}
                      </span>
                    </button>
                    <Artwork src={track.art} title={track.title} className="h-10 w-10 shrink-0" />
                    <button
                      onClick={() => handlePlay(track.id)}
                      className="min-w-0 flex-1 text-left focus:outline-none"
                    >
                      <span
                        className={`block truncate text-[14px] font-medium leading-tight ${isActive ? 'text-[#D6F24B]' : 'text-white'}`}
                      >
                        {track.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-[#9A9AA0]">
                        {artistName(track)}{track.duration > 0 ? ` · ${formatTime(track.duration)}` : ''}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-10 text-center text-[14px] text-[#9A9AA0]">
              Your library is empty. Open Library and tap Scan, or add music files.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
