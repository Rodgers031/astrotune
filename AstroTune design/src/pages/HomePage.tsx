import { useMemo, useRef, useState } from 'react';
import { HeartIcon, PlayIcon, SearchIcon, XIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Artwork } from '../components/Artwork';
import { FilterChip } from '../components/FilterChip';
import { usePlayer } from '../context/PlayerContext';
import { albumId, albumName, artistName } from '../utils/album';
import { formatTime } from '../utils/format';
import type { Track } from '../types/music';

/** Group the live library into albums, newest add first. */
function groupAlbums(tracks: Track[]) {
  const map = new Map<string, Track[]>();
  for (const track of tracks) {
    const key = albumName(track);
    map.set(key, [...(map.get(key) ?? []), track]);
  }
  return [...map.entries()]
    .map(([title, list]) => ({
      id: albumId(title),
      title,
      artist: artistName(list[0]),
      art: list[0].art,
      year: list[0].year,
      trackIds: list.map((track) => track.id),
      first: list[0],
      added: list.reduce((max, track) => (track.dateAdded > max ? track.dateAdded : max), ''),
    }))
    .sort((a, b) => b.added.localeCompare(a.added));
}

export function HomePage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { tracks, playTrack, favorites, toggleFavorite, recentlyPlayed } = usePlayer();
  const [filter, setFilter] = useState('All');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const chips = ['All', 'Songs', 'Albums', 'Artists', 'Moods'];
  const albums = useMemo(() => groupAlbums(tracks), [tracks]);
  const query = searchQuery.trim().toLowerCase();
  const searching = query.length > 0;

  const matchedTracks = useMemo(
    () =>
      searching
        ? tracks.filter((track) =>
            `${track.title} ${artistName(track)} ${albumName(track)}`.toLowerCase().includes(query),
          )
        : [],
    [tracks, query, searching],
  );
  const filteredAlbums = searching
    ? albums.filter((album) => `${album.title} ${album.artist}`.toLowerCase().includes(query))
    : albums;

  const recentTracks = useMemo(() => {
    return recentlyPlayed
      .map((id) => tracks.find((track) => track.id === id))
      .filter((track): track is Track => Boolean(track))
      .slice(0, 5);
  }, [recentlyPlayed, tracks]);

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };

  // Heart the whole album: add every song, or clear them all if all are in.
  const toggleAlbumFavorite = (trackIds: string[]) => {
    const allFavorited = trackIds.length > 0 && trackIds.every((trackId) => favorites.has(trackId));
    for (const trackId of trackIds) {
      if (favorites.has(trackId) === allFavorited) toggleFavorite(trackId);
    }
  };

  const handleOpenSearch = () => {
    setSearchOpen(true);
    setTimeout(() => searchInputRef.current?.focus(), 200);
  };

  const handleCloseSearch = () => {
    setSearchOpen(false);
    setSearchQuery('');
  };

  const today = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  return (
    <div className="px-5 pt-5 md:px-8 md:pt-8">
      <header>
        <p className="text-[11px] text-[#9A9AA0]">{today}</p>
        <p className="text-[13px] font-semibold">
          {tracks.length > 0
            ? `${tracks.length} song${tracks.length === 1 ? '' : 's'} on this device`
            : 'No songs yet'}
        </p>
      </header>

      <section className="mt-8">
        <p className="text-[13px] text-[#9A9AA0]">Your music</p>
        <h1 className="mt-1 text-[28px] font-bold tracking-[-.03em] md:text-[32px]">
          {searching ? 'Search' : 'Library'}
        </h1>

        <div className="no-scrollbar -mx-5 mt-5 flex gap-2 overflow-x-auto px-5 md:-mx-8 md:px-8">
          <AnimatePresence mode="wait">
            {searchOpen ? (
              <motion.div
                key="search-expanded"
                initial={{ opacity: 0, scaleX: 0.98 }}
                animate={{ opacity: 1, scaleX: 1 }}
                exit={{ opacity: 0, scaleX: 0.98 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="flex flex-1 items-center origin-left"
              >
                <div className="relative w-full">
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search songs, artists..."
                    aria-label="Search your library"
                    className="w-full rounded-full bg-[#17171A] py-2.5 pl-4 pr-10 text-[14px] text-white placeholder-[#9A9AA0] outline-none transition-shadow focus:shadow-[0_0_0_2px_#D6F24B] focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                  />
                  <button
                    onClick={handleCloseSearch}
                    className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#9A9AA0] hover:text-white focus:outline-none"
                    aria-label="Close search"
                  >
                    <XIcon size={16} />
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="search-closed"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2"
              >
                <motion.button
                  whileTap={reduced ? undefined : { scale: 0.93 }}
                  onClick={handleOpenSearch}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#17171A] text-[#9A9AA0] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                  aria-label="Open search"
                >
                  <SearchIcon size={18} />
                </motion.button>
                {chips.map((chip) => (
                  <FilterChip
                    key={chip}
                    label={chip}
                    active={filter === chip}
                    onClick={() => {
                      setFilter(chip);
                      if (chip === 'Songs') navigate('/library');
                      if (chip === 'Albums') navigate('/library?view=albums');
                      if (chip === 'Artists') navigate('/library?view=artists');
                      if (chip === 'Moods') navigate('/moods');
                    }}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {tracks.length === 0 && (
        <section className="mt-9 rounded-[20px] bg-[#17171A] p-5">
          <p className="text-[15px] font-semibold">No songs yet</p>
          <p className="mt-2 text-[13px] leading-5 text-[#9A9AA0]">
            Open Library and tap Scan to find music on this device, or Add music to pick files.
          </p>
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.97 }}
            onClick={() => navigate('/library')}
            className="mt-4 min-h-11 rounded-full bg-[#D6F24B] px-5 text-[13px] font-semibold text-[#0A0A0C] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Open Library
          </motion.button>
        </section>
      )}

      {searching && (
        <section className="mt-8 pb-[180px]">
          <h2 className="mb-3 text-lg font-semibold">
            Songs{' '}
            <span className="ml-1 text-[12px] font-normal text-[#9A9AA0]">
              {matchedTracks.length}
            </span>
          </h2>
          {matchedTracks.length > 0 ? (
            <div className="space-y-1">
              {matchedTracks.slice(0, 20).map((track) => (
                <button
                  key={track.id}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handlePlay(track.id)}
                  className="flex min-h-[56px] w-full touch-manipulation select-none items-center gap-3 rounded-2xl px-2 text-left transition-colors duration-150 active:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                >
                  <Artwork src={track.art} title={track.title} className="h-10 w-10 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{track.title}</span>
                    <span className="mt-0.5 block truncate text-[12px] text-[#9A9AA0]">
                      {artistName(track)}{track.duration > 0 ? ` · ${formatTime(track.duration)}` : ''}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-[13px] text-[#9A9AA0]">
              No songs match &ldquo;{searchQuery}&rdquo;
            </p>
          )}
        </section>
      )}

      {!searching && (
        <section className="mt-9">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Recently added</h2>
            <motion.button
              whileTap={reduced ? undefined : { scale: 0.97 }}
              onClick={() => navigate('/library?view=albums')}
              className="min-h-11 px-2 text-[13px] font-semibold text-[#D6F24B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
            >
              See all
            </motion.button>
          </div>
          {filteredAlbums.length > 0 ? (
            <motion.div
              className="no-scrollbar -mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-2 md:-mx-8 md:px-8"
              initial={reduced ? false : 'hidden'}
              animate={reduced ? false : 'visible'}
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.04 } } }}
            >
              {filteredAlbums.slice(0, 5).map((album) => (
                <motion.article
                  key={album.id}
                  className="w-[260px] shrink-0 snap-start rounded-[20px] bg-[#17171A] p-3 md:w-[300px]"
                  variants={{
                    hidden: { opacity: 0, y: 20 },
                    visible: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
                    },
                  }}
                >
                  <button
                    onClick={() => navigate(`/album/${album.id}`)}
                    className="w-full rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                  >
                    <div className="relative">
                      <Artwork
                        src={album.art}
                        title={album.title}
                        className="h-[150px] w-full"
                      />
                      <span className="photo-scrim absolute inset-x-0 bottom-0 h-16 rounded-b-xl" />
                    </div>
                    <h3 className="mt-3 truncate text-[15px] font-semibold">{album.title}</h3>
                    <p className="mt-1 truncate text-[12px] text-[#9A9AA0]">
                      {album.artist} · {album.trackIds.length} songs
                    </p>
                  </button>
                  <div className="mt-3 flex items-center justify-between">
                    <motion.button
                      whileTap={reduced ? undefined : { scale: 0.93 }}
                      onClick={() => handlePlay(album.first.id)}
                      className="flex h-12 w-12 items-center justify-center rounded-full bg-[#D6F24B] text-[#0A0A0C] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      aria-label={`Play ${album.title}`}
                    >
                      <PlayIcon size={20} fill="currentColor" />
                    </motion.button>
                    <motion.button
                      whileTap={reduced ? undefined : { scale: 0.93 }}
                      onClick={() => toggleAlbumFavorite(album.trackIds)}
                      className="flex h-11 w-11 items-center justify-center rounded-full text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                      aria-label={album.trackIds.length > 0 && album.trackIds.every((trackId) => favorites.has(trackId)) ? `Remove ${album.title} from favorites` : `Favorite ${album.title}`}
                    >
                      <HeartIcon
                        size={20}
                        fill={album.trackIds.length > 0 && album.trackIds.every((trackId) => favorites.has(trackId)) ? 'currentColor' : 'none'}
                        className={album.trackIds.length > 0 && album.trackIds.every((trackId) => favorites.has(trackId)) ? 'text-[#D6F24B]' : ''}
                      />
                    </motion.button>
                  </div>
                </motion.article>
              ))}
            </motion.div>
          ) : (
            tracks.length > 0 && (
              <p className="py-8 text-center text-[13px] text-[#9A9AA0]">No albums yet</p>
            )
          )}
        </section>
      )}

      {!searching && recentTracks.length > 0 && (
        <section className="mt-8 pb-[180px]">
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

      {!searching && recentTracks.length === 0 && tracks.length > 0 && (
        <section className="mt-8 pb-[180px]">
          <h2 className="mb-4 text-lg font-semibold">All songs</h2>
          <div className="space-y-1">
            {tracks.slice(0, 6).map((track) => (
              <button
                key={track.id}
                onClick={() => handlePlay(track.id)}
                className="flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-2 text-left transition-colors duration-150 active:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
              >
                <Artwork src={track.art} title={track.title} className="h-10 w-10 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium">{track.title}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-[#9A9AA0]">
                    {artistName(track)}{track.duration > 0 ? ` · ${formatTime(track.duration)}` : ''}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
