import { useMemo, useRef, useState } from 'react';
import { ArrowDownUpIcon, AudioLinesIcon, PlayIcon, PlusIcon, RefreshCwIcon, SearchIcon } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Artwork } from '../components/Artwork';
import { FilterChip } from '../components/FilterChip';
import { GlassButton } from '../components/GlassButton';
import { usePlayer } from '../context/PlayerContext';
import { isNative } from '../lib/native';
import { albumId, albumName, artistName } from '../utils/album';
import { formatTime } from '../utils/format';
import type { LibraryView, SortMode } from '../types/music';

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.04 } }
};
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } }
};
const gridVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } }
};
const gridItemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }
};
const sortRotations: Record<SortMode, number> = {
  dateAdded: 0,
  title: 90,
  artist: 180,
  duration: 270
};

export function LibraryPage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [params] = useSearchParams();
  const initialView = params.get('view');
  const [view, setView] = useState<LibraryView>(
    initialView === 'albums' || initialView === 'artists' || initialView === 'favorites' ? initialView : 'songs'
  );
  // Keep the tab in sync when navigating between /library URLs with
  // different ?view= params without remounting (e.g. bottom bar vs Home
  // chips). Clicking a tab here doesn't change the URL, so it won't loop.
  const [prevViewParam, setPrevViewParam] = useState<string | null>(initialView);
  if (initialView !== prevViewParam) {
    setPrevViewParam(initialView);
    setView(
      initialView === 'albums' || initialView === 'artists' || initialView === 'favorites' ? initialView : 'songs'
    );
  }
  const [sort, setSort] = useState<SortMode>('dateAdded');
  const { currentTrack, playTrack, favorites, tracks, addLocalTracks, rescanDeviceMusic } = usePlayer();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const handleScan = async () => {
    if (scanning) return;
    setScanning(true);
    setScanStatus('Scanning songs on this phone…');
    try {
      const result = await rescanDeviceMusic();
      if (result.status === 'ok') {
        setScanStatus(
          result.found > 0
            ? `Found ${result.found} song${result.found === 1 ? '' : 's'} on this phone.`
            : 'No songs found on this phone yet. Put music in your Music folder, then tap Scan again.'
        );
      } else if (result.status === 'denied') {
        setScanStatus('Permission denied. In phone Settings → Apps → AstroTune → Permissions, allow Music/Audio (or Files), then tap Scan again.');
      } else if (result.status === 'error') {
        setScanStatus(`Scan failed: ${result.message} — tap Scan again, or use Add music to pick files.`);
      } else {
        setScanStatus('Scanning works in the installed app, not in the browser.');
      }
    } catch {
      setScanStatus('Scan failed. Please tap Scan again.');
    } finally {
      setScanning(false);
    }
  };

  const handleFiles = (files: FileList | null) => {
    if (files && files.length > 0) addLocalTracks(files);
  };

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };

  const artists = Array.from(
    new Map(tracks.map((track) => [artistName(track), track])).values()
  );

  // Derive albums from the live track list so songs on this phone
  // (and files picked by the user) also appear under Albums.
  const albums = Array.from(new Set(tracks.map((track) => albumName(track)))).map((title) => {
    const albumTracks = tracks.filter((track) => albumName(track) === title);
    return {
      id: albumId(title),
      title,
      artist: artistName(albumTracks[0]),
      art: albumTracks[0].art,
      year: albumTracks[0].year,
      trackIds: albumTracks.map((track) => track.id),
    };
  });

  const favoriteTracks = tracks.filter((t) => favorites.has(t.id));

  const sorted = useMemo(
    () =>
      [...tracks].sort((a, b) =>
        sort === 'duration'
          ? b.duration - a.duration
          : sort === 'dateAdded'
            ? b.dateAdded.localeCompare(a.dateAdded)
            : sort === 'artist'
              ? artistName(a).localeCompare(artistName(b))
              : a[sort].localeCompare(b[sort])
      ),
    [tracks, sort]
  );

  const cycleSort = () =>
    setSort((value) =>
      value === 'dateAdded' ? 'title' :
        value === 'title' ? 'artist' :
          value === 'artist' ? 'duration' : 'dateAdded'
    );

  return (
    <div className="px-5 pt-6 md:px-8 md:pt-9">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[.16em] text-[#9A9AA0]">
            {tracks.length} songs · {albums.length} albums
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-[-.03em]">
            Library
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {isNative && (
            <GlassButton
              icon={RefreshCwIcon}
              label={scanning ? 'Scanning…' : 'Scan'}
              onClick={handleScan}
            />
          )}
          <GlassButton
            icon={PlusIcon}
            label="Add music"
            onClick={() => fileInputRef.current?.click()}
          />
          <GlassButton
            icon={SearchIcon}
            label="Search library"
            onClick={() => navigate('/search')}
          />
        </div>
      </header>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac"
        multiple
        className="hidden"
        aria-label="Add music files from your device"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <p className="mt-3 text-[12px] text-[#9A9AA0]">
        Songs on this phone are already in the list — or tap Scan to look again, or Add music to pick files.
      </p>
      {scanStatus && (
        <p className="mt-2 text-[12px] font-medium text-[#D6F24B]" role="status">{scanStatus}</p>
      )}

      <div className="mt-6 flex gap-2">
        {(['songs', 'albums', 'artists', 'favorites'] as LibraryView[]).map((item) => (
          <FilterChip
            key={item}
            label={item[0].toUpperCase() + item.slice(1)}
            active={view === item}
            onClick={() => setView(item)}
          />
        ))}
      </div>

      {view === 'songs' && (
        <section className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] text-[#9A9AA0]">{sorted.length} songs</p>
            <motion.button
              whileTap={reduced ? undefined : { scale: 0.95 }}
              onClick={cycleSort}
              className="flex min-h-11 items-center gap-2 rounded-full px-3 text-[13px] font-semibold text-[#D6F24B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
              aria-label={`Sort by ${sort}. Tap to change`}
            >
              <motion.span
                animate={{ rotate: sortRotations[sort] }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex"
              >
                <ArrowDownUpIcon size={16} />
              </motion.span>{' '}
              {sort === 'dateAdded' ? 'Date added' : sort[0].toUpperCase() + sort.slice(1)}
            </motion.button>
          </div>

          <motion.div
            variants={containerVariants}
            initial={reduced ? false : "hidden"}
            animate={reduced ? false : "visible"}
          >
            {sorted.map((track) => {
              const isActive = currentTrack.id === track.id;
              return (
                <motion.div key={track.id} variants={itemVariants}>
                  <div className="group flex min-h-[68px] items-center gap-3">
                    {/* Thumbnail + title and artist */}
                    <button
                      onClick={() => handlePlay(track.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                      aria-label={`Play ${track.title}`}
                    >
                      <Artwork
                        src={track.art}
                        title={track.title}
                        className="h-12 w-12 shrink-0 rounded-xl"
                      />
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-[15px] font-semibold leading-tight ${
                          isActive ? 'text-[#D6F24B]' : 'text-white'
                        }`}>
                          {track.title}
                        </span>
                        <span className="mt-1 block truncate text-[12px] text-[#9A9AA0]">
                          {artistName(track)}{track.duration > 0 ? ` · ${formatTime(track.duration)}` : ''}
                        </span>
                      </span>
                    </button>
                    <button
                      onClick={() => handlePlay(track.id)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1E1E21] text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                      aria-label={`Play ${track.title}`}
                    >
                      {isActive ? (
                        <AudioLinesIcon aria-label="Currently playing" size={16} className="text-[#D6F24B]" />
                      ) : (
                        <PlayIcon size={15} fill="currentColor" />
                      )}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </section>
      )}

      {view === 'albums' && (
        <motion.section
          className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4"
          variants={gridVariants}
          initial={reduced ? false : "hidden"}
          animate={reduced ? false : "visible"}
        >
          {albums.map((album) => (
            <motion.button
              key={album.id}
              variants={gridItemVariants}
              whileTap={reduced ? undefined : { scale: 0.97 }}
              onClick={() => navigate(`/album/${album.id}`)}
              className="min-w-0 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
            >
              <Artwork
                src={album.art}
                title={album.title}
                className="aspect-square w-full"
              />
              <h2 className="mt-3 truncate text-[15px] font-semibold">
                {album.title}
              </h2>
              <p className="mt-1 truncate text-[12px] text-[#9A9AA0]">
                {album.artist}{album.year > 0 ? ` · ${album.year}` : ''}
              </p>
            </motion.button>
          ))}
        </motion.section>
      )}

      {view === 'artists' && (
        <motion.section
          className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 lg:grid-cols-4"
          variants={gridVariants}
          initial={reduced ? false : "hidden"}
          animate={reduced ? false : "visible"}
        >
          {artists.map((artist) => (
            <motion.button
              key={artistName(artist)}
              variants={gridItemVariants}
              whileTap={reduced ? undefined : { scale: 0.97 }}
              onClick={() => navigate(`/search?q=${encodeURIComponent(artistName(artist))}`)}
              className="min-w-0 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
            >
              <Artwork
                src={artist.art}
                title={artistName(artist)}
                rounded="full"
                className="mx-auto aspect-square w-full max-w-[210px] grayscale"
              />
              <h2 className="mt-3 truncate text-[15px] font-semibold">
                {artistName(artist)}
              </h2>
              <p className="mt-1 text-[12px] text-[#9A9AA0]">Artist</p>
            </motion.button>
          ))}
        </motion.section>
      )}

      {view === 'favorites' && (
        <section className="mt-6">
          {favoriteTracks.length > 0 ? (
            <motion.div
              variants={containerVariants}
              initial={reduced ? false : "hidden"}
              animate={reduced ? false : "visible"}
            >
              {favoriteTracks.map((track, index) => {
                const isActive = currentTrack.id === track.id;
                return (
                  <motion.div key={track.id} variants={itemVariants}>
                    <div className="group flex min-h-[52px] items-center gap-3">
                      <button
                        onClick={() => handlePlay(track.id)}
                        className="flex w-8 items-center justify-center focus:outline-none"
                        aria-label={`Play ${track.title}`}
                      >
                        {isActive ? (
                          <AudioLinesIcon
                            aria-label="Currently playing"
                            size={18}
                            className="text-[#D6F24B]"
                          />
                        ) : (
                          <span className="text-[13px] text-[#9A9AA0]">
                            {index + 1}
                          </span>
                        )}
                      </button>
                      <button
                        onClick={() => handlePlay(track.id)}
                        className="min-w-0 flex-1 text-left focus:outline-none"
                      >
                        <span className={`block truncate text-[14px] font-medium leading-tight ${
                          isActive ? 'text-[#D6F24B]' : 'text-white'
                        }`}>
                          {track.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-[#9A9AA0]">
                          {artistName(track)}{track.duration > 0 ? ` · ${formatTime(track.duration)}` : ''}
                        </span>
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          ) : (
            <div className="py-16 text-center">
              <p className="text-lg font-semibold">No favorites yet</p>
              <p className="mt-2 text-[13px] text-[#9A9AA0]">
                Tap the heart icon on any track to add it here.
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
