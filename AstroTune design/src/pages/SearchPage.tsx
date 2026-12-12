import React, { useMemo, useState } from 'react';
import { ArrowLeftIcon, AudioLinesIcon, MoreHorizontalIcon, SearchIcon, XIcon } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { albums, recentSearches, tracks } from '../data/mockData';
import { Artwork } from '../components/Artwork';
import { FilterChip } from '../components/FilterChip';
import { usePlayer } from '../context/PlayerContext';
import { useBack } from '../hooks/useBack';
import { formatTime } from '../utils/format';
export function SearchPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { currentTrack, playTrack } = usePlayer();
  const goBack = useBack('/');

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };
  const [query, setQuery] = useState(params.get('q') ?? '');
  const filteredTracks = useMemo(
    () =>
    tracks.filter((track) =>
    `${track.title} ${track.artist} ${track.album}`.
    toLowerCase().
    includes(query.toLowerCase())
    ),
    [query]
  );
  const filteredAlbums = albums.filter((album) =>
  `${album.title} ${album.artist}`.
  toLowerCase().
  includes(query.toLowerCase())
  );
  const artists = Array.from(
    new Set(filteredTracks.map((track) => track.artist))
  );
  return (
    <div className="mx-auto min-h-screen w-full max-w-4xl px-5 pb-12 pt-5 md:px-8">
      <header className="flex items-center gap-2">
        <button
          onClick={goBack}
          className="glass-button-liquid flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
          aria-label="Go back">
          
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
            className="min-w-0 flex-1 bg-transparent text-[14px] text-white placeholder:text-[#727278] focus:outline-none" />
          
          {query &&
          <button
            type="button"
            onClick={() => setQuery('')}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#9A9AA0]"
            aria-label="Clear search">
            
              <XIcon size={17} />
            </button>
          }
        </label>
      </header>
      {!query &&
      <section className="mt-8">
          <h1 className="text-[26px] font-bold">Search your music</h1>
          <h2 className="mt-8 text-lg font-semibold">Recent</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {recentSearches.map((item) =>
          <FilterChip
            key={item}
            label={item}
            onClick={() => setQuery(item)} />

          )}
          </div>
          <div className="mt-10 rounded-[20px] bg-[#1A1A1D] p-5">
            <p className="text-[15px] font-semibold">100% local</p>
            <p className="mt-2 text-[13px] leading-5 text-[#9A9AA0]">
              Search runs entirely inside this browser prototype. No account,
              network, or cloud library.
            </p>
          </div>
        </section>
      }
      {query &&
      <div className="mt-8 space-y-9">
          {filteredTracks.length > 0 &&
        <section>
              <h2 className="mb-3 text-lg font-semibold">
                Songs{' '}
                <span className="ml-1 text-[12px] font-normal text-[#9A9AA0]">
                  {filteredTracks.length}
                </span>
              </h2>
              {filteredTracks.slice(0, 6).map((track) => {
                const isActive = currentTrack.id === track.id;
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
                          {filteredTracks.indexOf(track) + 1}
                        </span>
                      )}
                    </button>
                    <button
                      onClick={() => handlePlay(track.id)}
                      className="min-w-0 flex-1 text-left focus:outline-none"
                    >
                      <span className={`block truncate text-[14px] font-medium leading-tight ${
                        isActive ? 'text-[#F4631E]' : 'text-white'
                      }`}>
                        {track.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-[#9A9AA0]">
                        {track.artist} · {formatTime(track.duration)}
                      </span>
                    </button>
                    <button
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#9A9AA0] opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
                      aria-label={`More options for ${track.title}`}
                    >
                      <MoreHorizontalIcon size={18} />
                    </button>
                  </div>
                );
              })}
            </section>
        }
          {filteredAlbums.length > 0 &&
        <section>
              <h2 className="mb-4 text-lg font-semibold">Albums</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {filteredAlbums.map((album) =>
            <button
              key={album.id}
              onClick={() => navigate(`/album/${album.id}`)}
              className="text-left">
              
                    <Artwork
                src={album.art}
                title={album.title}
                className="aspect-square w-full" />
              
                    <p className="mt-2 truncate text-sm font-semibold">
                      {album.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-[#9A9AA0]">
                      {album.artist}
                    </p>
                  </button>
            )}
              </div>
            </section>
        }
          {artists.length > 0 &&
        <section>
              <h2 className="mb-3 text-lg font-semibold">Artists</h2>
              <div className="flex flex-wrap gap-3">
                {artists.map((artist) => {
              const track = tracks.find((item) => item.artist === artist);
              return (
                <button
                  key={artist}
                  onClick={() => setQuery(artist)}
                  className="flex items-center gap-3 rounded-full bg-[#1A1A1D] p-2 pr-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]">

                      <Artwork
                    src={track?.art}
                    title={artist}
                    rounded="full"
                    className="h-11 w-11 grayscale" />

                      <span className="text-sm font-semibold">{artist}</span>
                    </button>);

            })}
              </div>
            </section>
        }
          {filteredTracks.length === 0 && filteredAlbums.length === 0 &&
        <div className="py-20 text-center">
              <p className="text-lg font-semibold">No music found</p>
              <p className="mt-2 text-[13px] text-[#9A9AA0]">
                Try a different song, artist, album, or mood.
              </p>
            </div>
        }
        </div>
      }
    </div>);

}