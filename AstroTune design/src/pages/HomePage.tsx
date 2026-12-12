import React, { useRef, useState } from 'react';
import { HeartIcon, PlayIcon, SearchIcon, XIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { albums, playlists, tracks } from '../data/mockData';
import { Artwork } from '../components/Artwork';
import { FilterChip } from '../components/FilterChip';
import { usePlayer } from '../context/PlayerContext';

export function HomePage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { playTrack, favorites, toggleFavorite } = usePlayer();
  const [filter, setFilter] = useState('All');

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const chips = ['All', 'Songs', 'Albums', 'Artists', 'Moods'];

  const handleOpenSearch = () => {
    setSearchOpen(true);
    setTimeout(() => searchInputRef.current?.focus(), 200);
  };

  const handleCloseSearch = () => {
    setSearchOpen(false);
    setSearchQuery('');
  };

  const filteredAlbums = searchQuery
    ? albums.filter(
        (a) =>
          a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          a.artist.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : albums;

  const filteredPlaylists = searchQuery
    ? playlists.filter(
        (p) =>
          p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.description.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : playlists;

  return (
    <div className="px-5 pt-5 md:px-8 md:pt-8">
      <header>
        <p className="text-[11px] text-[#9A9AA0]">Monday, July 13</p>
        <p className="text-[13px] font-semibold">Your offline collection</p>
      </header>

      <section className="mt-8">
        <p className="text-[13px] text-[#9A9AA0]">Good evening</p>
        <h1 className="mt-1 text-[28px] font-bold tracking-[-.03em] md:text-[32px]">
          Hi, astro
        </h1>

        <div className="no-scrollbar -mx-5 mt-5 flex gap-2 overflow-x-auto px-5 md:-mx-8 md:px-8">
          <AnimatePresence mode="wait">
            {searchOpen ? (
              <motion.div
                key="search-expanded"
                initial={{ width: 44, opacity: 0 }}
                animate={{ width: '100%', opacity: 1 }}
                exit={{ width: 44, opacity: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="flex items-center"
              >
                <div className="relative w-full">
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search songs, artists..."
                    aria-label="Search your library"
                    className="w-full rounded-full bg-[#1A1A1D] py-2.5 pl-4 pr-10 text-[14px] text-white placeholder-[#9A9AA0] outline-none transition-shadow focus:shadow-[0_0_0_2px_#F4631E] focus-visible:ring-2 focus-visible:ring-[#F4631E]"
                  />
                  <button
                    onClick={handleCloseSearch}
                    className="absolute right-1 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full text-[#9A9AA0] hover:text-white focus:outline-none"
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
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1A1A1D] text-[#9A9AA0] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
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

      <section className="mt-9">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recently added</h2>
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.97 }}
            onClick={() => navigate('/library')}
            className="min-h-11 px-2 text-[13px] font-semibold text-[#F4631E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
          >
            See all
          </motion.button>
        </div>
        {filteredAlbums.length > 0 ? (
          <motion.div
            className="no-scrollbar -mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-2 md:-mx-8 md:px-8"
            initial={reduced ? false : "hidden"}
            animate={reduced ? false : "visible"}
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } }
            }}
          >
            {filteredAlbums.slice(0, 5).map((album) => {
              const first = tracks.find(
                (track) => track.id === album.trackIds[0]
              )!;
              return (
                <motion.article
                  key={album.id}
                  className="w-[260px] shrink-0 snap-start rounded-[20px] bg-[#1A1A1D] p-3 transition-shadow duration-300 md:w-[300px]"
                  variants={{
                    hidden: { opacity: 0, y: 20 },
                    visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }
                  }}
                  whileHover={reduced ? undefined : { scale: 1.02, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } }}
                >
                  <button
                    onClick={() => navigate(`/album/${album.id}`)}
                    className="w-full rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
                  >
                    <div className="relative">
                      <Artwork
                        src={album.art}
                        title={album.title}
                        className="h-[150px] w-full" />
                      <span className="photo-scrim absolute inset-x-0 bottom-0 h-16 rounded-b-xl" />
                    </div>
                    <h3 className="mt-3 truncate text-[15px] font-semibold">
                      {album.title}
                    </h3>
                    <p className="mt-1 text-[12px] text-[#9A9AA0]">
                      {album.artist} · {album.year}
                    </p>
                  </button>
                  <div className="mt-3 flex items-center justify-between">
                    <motion.button
                      whileTap={reduced ? undefined : { scale: 0.93 }}
                      onClick={() => handlePlay(first.id)}
                      className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F4631E] text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      aria-label={`Play ${album.title}`}
                    >
                      <PlayIcon size={20} fill="currentColor" />
                    </motion.button>
                    <motion.button
                      whileTap={reduced ? undefined : { scale: 0.93 }}
                      onClick={() => toggleFavorite(first.id)}
                      className="flex h-11 w-11 items-center justify-center rounded-full text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
                      aria-label={`Favorite ${album.title}`}
                    >
                      <HeartIcon
                        size={20}
                        fill={favorites.has(first.id) ? 'currentColor' : 'none'}
                        className={favorites.has(first.id) ? 'text-[#F4631E]' : ''}
                      />
                    </motion.button>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        ) : (
          <p className="py-8 text-center text-[13px] text-[#9A9AA0]">
            No albums match &ldquo;{searchQuery}&rdquo;
          </p>
        )}
      </section>

      <section className="mt-8 pb-[180px]">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent playlists</h2>
          <motion.button
            whileTap={reduced ? undefined : { scale: 0.97 }}
            onClick={() => navigate('/library')}
            className="min-h-11 px-2 text-[13px] font-semibold text-[#F4631E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
          >
            See all
          </motion.button>
        </div>
        {filteredPlaylists.length > 0 ? (
          <div className="space-y-1">
            {filteredPlaylists.map((playlist) => (
              <motion.button
                key={playlist.id}
                whileTap={reduced ? undefined : { scale: 0.98 }}
                onClick={() => navigate(`/playlist/${playlist.id}`)}
                className="flex min-h-[68px] w-full items-center gap-3 rounded-2xl border-l-2 border-transparent px-2 py-2 text-left shadow-[inset_0_0_0_0_transparent] transition-shadow duration-200 hover:shadow-[inset_3px_0_0_0_#F4631E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
              >
                <Artwork src={playlist.art} title={playlist.title} className="h-[52px] w-[52px] shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{playlist.title}</span>
                  <span className="mt-1 block truncate text-[12px] text-[#9A9AA0]">{playlist.description} · {playlist.trackIds.length} songs</span>
                </span>
              </motion.button>
            ))}
          </div>
        ) : (
          <p className="py-8 text-center text-[13px] text-[#9A9AA0]">
            No playlists match &ldquo;{searchQuery}&rdquo;
          </p>
        )}
      </section>
    </div>
  );
}
