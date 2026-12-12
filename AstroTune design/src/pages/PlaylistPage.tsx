import React from 'react';
import {
  ArrowLeftIcon,
  HeartIcon,
  MoreHorizontalIcon,
  PlayIcon,
  ShuffleIcon,
  AudioLinesIcon
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Artwork } from '../components/Artwork';
import { GlassButton } from '../components/GlassButton';
import { MiniPlayer } from '../components/MiniPlayer';
import { playlists, tracks } from '../data/mockData';
import { usePlayer } from '../context/PlayerContext';
import { useBack } from '../hooks/useBack';
import { formatTime } from '../utils/format';

export function PlaylistPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentTrack, playTrack, favorites, toggleFavorite, hasPlayed } = usePlayer();
  const goBack = useBack('/browse');
  const playlist = playlists.find((item) => item.id === id) ?? playlists[0];
  const playlistTracks = playlist.trackIds
    .map((trackId) => tracks.find((track) => track.id === trackId))
    .filter((track): track is (typeof tracks)[number] => Boolean(track));

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };

  const shuffle = () => {
    const track = playlistTracks[Math.floor(Math.random() * playlistTracks.length)];
    if (track) handlePlay(track.id);
  };

  return (
    <div className="min-h-screen bg-[#0E0E10] text-white">
      <header className="relative h-[410px] overflow-hidden md:h-[500px]">
        <Artwork
          src={playlist.art}
          title={playlist.title}
          className="absolute inset-0 h-full w-full rounded-none"
        />
        <div className="photo-scrim absolute inset-0" />
        <div className="absolute inset-x-0 top-0 flex justify-between p-5">
          <GlassButton
            icon={ArrowLeftIcon}
            label="Go back"
            onClick={goBack}
          />
          <GlassButton
            icon={MoreHorizontalIcon}
            label="Share playlist"
            onClick={() => {
              const url = window.location.href;
              if (navigator.share) navigator.share({ title: playlist.title, url });
              else navigator.clipboard?.writeText(url);
            }}
          />
        </div>
        <div className="absolute inset-x-0 bottom-0 p-5 md:p-8">
          <p className="text-[11px] uppercase tracking-[.16em] text-white/70">
            Playlist
          </p>
          <h1 className="mt-2 text-[32px] font-bold tracking-[-.04em] md:text-5xl">
            {playlist.title}
          </h1>
          <p className="mt-3 text-[13px] text-white/70">
            {playlist.description} · {playlistTracks.length} songs
          </p>
        </div>
      </header>

      <div className="mx-auto w-full max-w-4xl">
        {/* Primary action row */}
        <section className="flex items-center justify-end gap-4 px-5 pt-6 md:px-8">
          <button
            onClick={() => playlistTracks[0] && toggleFavorite(playlistTracks[0].id)}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[#242428] transition-colors hover:bg-[#303034] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
            aria-label="Favorite playlist"
          >
            <HeartIcon
              size={21}
              fill={playlistTracks[0] && favorites.has(playlistTracks[0].id) ? 'currentColor' : 'none'}
              className={playlistTracks[0] && favorites.has(playlistTracks[0].id) ? 'text-[#F4631E]' : 'text-white/70'}
            />
          </button>
          <button
            onClick={shuffle}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[#242428] text-white/70 transition-colors hover:bg-[#303034] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
            aria-label="Shuffle playlist"
          >
            <ShuffleIcon size={21} />
          </button>
          <button
            onClick={() => playlistTracks[0] && handlePlay(playlistTracks[0].id)}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F4631E] shadow-lg shadow-[#F4631E]/25 transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label={`Play ${playlist.title}`}
          >
            <PlayIcon size={25} fill="currentColor" />
          </button>
        </section>

        {/* Track list */}
        <section className="px-5 pb-[170px] pt-6 md:px-8">
          {playlistTracks.map((track, index) => {
            const isActive = currentTrack.id === track.id;
            return (
              <div key={track.id} className="group flex min-h-[52px] items-center gap-3">
                {/* Track number or waveform icon for now-playing */}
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
                      {index + 1}
                    </span>
                  )}
                </button>

                {/* Title and artist · duration */}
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

                {/* Overflow menu */}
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
      </div>

      {hasPlayed && <MiniPlayer />}
    </div>
  );
}
