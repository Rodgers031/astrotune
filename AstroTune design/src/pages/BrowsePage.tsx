import { useMemo, useState, useRef } from 'react';
import { SearchIcon, XIcon, PlayIcon, AudioLinesIcon, CompassIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { playlists, tracks } from '../data/mockData';
import { Artwork } from '../components/Artwork';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../utils/format';

export function BrowsePage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { playTrack, recentlyPlayed } = usePlayer();

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const recentTracks = useMemo(() => {
    return recentlyPlayed
      .map((id) => tracks.find((t) => t.id === id))
      .filter((t): t is (typeof tracks)[number] => Boolean(t))
      .slice(0, 5);
  }, [recentlyPlayed]);

  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q),
    );
  }, [query]);

  const handleClear = () => {
    setQuery('');
    inputRef.current?.focus();
  };

  const isSearching = query.trim().length > 0;

  return (
    <div className="px-5 pt-6 md:px-8 md:pt-9">
      {/* Header */}
      <header className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4631E]/10">
          <CompassIcon size={18} className="text-[#F4631E]" />
        </div>
        <h1 className="text-[28px] font-bold tracking-[-.03em]">Browse</h1>
      </header>

      {/* Search bar */}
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
          className="w-full rounded-2xl bg-[#1A1A1D] py-3.5 pl-11 pr-10 text-[15px] text-white placeholder-[#9A9AA0] outline-none transition-shadow focus:shadow-[0_0_0_2px_#F4631E] focus-visible:ring-2 focus-visible:ring-[#F4631E]"
        />
        {query && (
          <button
            onClick={handleClear}
            className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center justify-center rounded-full p-1 text-[#9A9AA0] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
            aria-label="Clear search"
          >
            <XIcon size={18} />
          </button>
        )}
      </div>

      {/* Search results */}
      {isSearching && (
        <section className="mt-5">
          {searchResults.length > 0 ? (
            <div>
              <p className="mb-3 text-[13px] text-[#9A9AA0]">
                {searchResults.length} song{searchResults.length !== 1 ? 's' : ''} found
              </p>
              <motion.div
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2 }}
              >
                {searchResults.map((track) => {
                  const isActive = false; // don't highlight in search results
                  return (
                    <div key={track.id} className="group flex min-h-[52px] items-center gap-3">
                      <button
                        onClick={() => handlePlay(track.id)}
                        className="flex w-8 items-center justify-center focus:outline-none"
                        aria-label={`Play ${track.title}`}
                      >
                        {isActive ? (
                          <AudioLinesIcon
                            aria-label="Currently playing"
                            size={18}
                            className="text-[#F4631E]"
                          />
                        ) : (
                          <span className="text-[13px] text-[#9A9AA0]">
                            {searchResults.indexOf(track) + 1}
                          </span>
                        )}
                      </button>

                      <Artwork
                        src={track.art}
                        title={track.title}
                        className="h-10 w-10 shrink-0"
                      />

                      <button
                        onClick={() => handlePlay(track.id)}
                        className="min-w-0 flex-1 text-left focus:outline-none"
                      >
                        <span className="block truncate text-[14px] font-medium leading-tight text-white">
                          {track.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-[#9A9AA0]">
                          {track.artist} · {formatTime(track.duration)}
                        </span>
                      </button>

                      <button
                        onClick={() => handlePlay(track.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-[#9A9AA0] opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
                        aria-label={`Play ${track.title}`}
                      >
                        <PlayIcon size={16} />
                      </button>
                    </div>
                  );
                })}
              </motion.div>
            </div>
          ) : (
            <p className="py-10 text-center text-[14px] text-[#9A9AA0]">
              No songs match &ldquo;{query}&rdquo;
            </p>
          )}
        </section>
      )}

      {/* Recently played (hidden while searching) */}
      {!isSearching && recentTracks.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 text-lg font-semibold">Recently played</h2>
          <div className="no-scrollbar -mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-2 md:-mx-8 md:px-8">
            {recentTracks.map((track) => (
              <motion.button
                key={track.id}
                whileTap={reduced ? undefined : { scale: 0.95 }}
                onClick={() => handlePlay(track.id)}
                className="w-[90px] shrink-0 snap-start text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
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

      {/* Curated playlists (always visible, hidden while searching) */}
      {!isSearching && (
        <section className="mt-8 pb-[180px]">
          <h2 className="mb-4 text-lg font-semibold">Curated playlists</h2>
          <div className="space-y-1">
            {playlists.map((playlist) => (
              <motion.button
                key={playlist.id}
                whileTap={reduced ? undefined : { scale: 0.98 }}
                onClick={() => navigate(`/playlist/${playlist.id}`)}
                className="flex min-h-[68px] w-full items-center gap-3 rounded-2xl border-l-2 border-transparent px-2 py-2 text-left shadow-[inset_0_0_0_0_transparent] transition-shadow duration-200 hover:shadow-[inset_3px_0_0_0_#F4631E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
              >
                <Artwork
                  src={playlist.art}
                  title={playlist.title}
                  className="h-[52px] w-[52px] shrink-0"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">
                    {playlist.title}
                  </span>
                  <span className="mt-1 block truncate text-[12px] text-[#9A9AA0]">
                    {playlist.description} · {playlist.trackIds.length} songs
                  </span>
                </span>
              </motion.button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
