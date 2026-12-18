import { useMemo, useState } from 'react';
import { ArrowLeftIcon, AudioLinesIcon, SearchIcon, XIcon } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Artwork } from '../components/Artwork';
import { usePlayer } from '../context/PlayerContext';
import { useBack } from '../hooks/useBack';
import { albumId, albumName, artistName } from '../utils/album';
import { formatTime } from '../utils/format';
import type { Track } from '../types/music';

export function SearchPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { currentTrack, playTrack, tracks } = usePlayer();
  const goBack = useBack('/');

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };

  const [query, setQuery] = useState(params.get('q') ?? '');
  const needle = query.trim().toLowerCase();

  const filteredTracks = useMemo(
    () =>
      needle
        ? tracks.filter((track) =>
            `${track.title} ${artistName(track)} ${albumName(track)}`.toLowerCase().includes(needle),
          )
        : [],
    [needle, tracks],
  );

  const albums = useMemo(() => {
    const map = new Map<string, Track[]>();
    for (const track of filteredTracks) {
      const key = albumName(track);
      map.set(key, [...(map.get(key) ?? []), track]);
    }
    return [...map.entries()].map(([title, list]) => ({
      id: albumId(title),
      title,
      artist: artistName(list[0]),
      art: list[0].art,
    }));
  }, [filteredTracks]);

  const artists = Array.from(new Set(filteredTracks.map((track) => artistName(track))));

  return (
    <div className="mx-auto min-h-screen w-full max-w-4xl px-5 pb-12 pt-5 md:px-8">
      <header className="flex items-center gap-2">
        <button
          onClick={goBack}
          className="glass-button-liquid flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
          aria-label="Go back"
        >
          <ArrowLeftIcon size={20} />
        </button>
        <label className="glass-liquid flex h-12 min-w-0 flex-1 items-center gap-3 rounded-full px-4">
          <SearchIcon size={19} className="shrink-0 text-[#9A9AA0]" />
          <span className="sr-only">Search your library</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoFocus
            placeholder="Songs, albums, artists"
            className="min-w-0 flex-1 bg-transparent text-[14px] text-white placeholder:text-[#727278] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#9A9AA0]"
              aria-label="Clear search"
            >
              <XIcon size={17} />
            </button>
          )}
        </label>
      </header>

      {!needle && (
        <section className="mt-8">
          <h1 className="text-[26px] font-bold">Search your music</h1>
          <p className="mt-2 text-[13px] leading-5 text-[#9A9AA0]">
            Search runs entirely on this device — no account, no cloud library.
          </p>
          <div className="mt-6 rounded-[20px] bg-[#17171A] p-5">
            <p className="text-[15px] font-semibold">{tracks.length} songs in your library</p>
            <p className="mt-2 text-[13px] leading-5 text-[#9A9AA0]">
              Type a song, artist or album name to filter it instantly.
            </p>
          </div>
        </section>
      )}

      {needle && (
        <div className="mt-8 space-y-9">
          {filteredTracks.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">
                Songs{' '}
                <span className="ml-1 text-[12px] font-normal text-[#9A9AA0]">
                  {filteredTracks.length}
                </span>
              </h2>
              {filteredTracks.slice(0, 12).map((track, index) => {
                const isActive = currentTrack.id === track.id;
                return (
                  <div key={track.id} className="group flex min-h-[52px] touch-manipulation select-none items-center gap-3">
                    <button
                      onClick={() => handlePlay(track.id)}
                      onMouseDown={(e) => e.preventDefault()}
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
                  </div>
                );
              })}
            </section>
          )}

          {albums.length > 0 && (
            <section>
              <h2 className="mb-4 text-lg font-semibold">Albums</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {albums.map((album) => (
                  <button
                    key={album.id}
                    onClick={() => navigate(`/album/${album.id}`)}
                    className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                  >
                    <Artwork src={album.art} title={album.title} className="aspect-square w-full" />
                    <p className="mt-2 truncate text-sm font-semibold">{album.title}</p>
                    <p className="mt-1 truncate text-xs text-[#9A9AA0]">{album.artist}</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {artists.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">Artists</h2>
              <div className="flex flex-wrap gap-3">
                {artists.map((artist) => {
                  const track = filteredTracks.find((item) => artistName(item) === artist);
                  return (
                    <button
                      key={artist}
                      onClick={() => setQuery(artist)}
                      className="flex items-center gap-3 rounded-full bg-[#17171A] p-2 pr-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                    >
                      <Artwork
                        src={track?.art}
                        title={artist}
                        rounded="full"
                        className="h-11 w-11 grayscale"
                      />
                      <span className="text-sm font-semibold">{artist}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {filteredTracks.length === 0 && (
            <div className="py-20 text-center">
              <p className="text-lg font-semibold">No music found</p>
              <p className="mt-2 text-[13px] text-[#9A9AA0]">
                Try a different song, artist or album.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
