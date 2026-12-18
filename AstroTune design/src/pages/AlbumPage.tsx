import {
  ArrowLeftIcon,
  HeartIcon,
  PlayIcon,
  Share2Icon,
  ShuffleIcon,
  AudioLinesIcon } from
'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Artwork } from '../components/Artwork';
import { GlassButton } from '../components/GlassButton';
import { MiniPlayer } from '../components/MiniPlayer';
import { usePlayer } from '../context/PlayerContext';
import { useBack } from '../hooks/useBack';
import { albumId, albumName, artistName, matchesAlbumId } from '../utils/album';
import { formatTime } from '../utils/format';
import type { Album, Track } from '../types/music';

function paramsToAlbum(albumTracks: Track[]): Album {
  const firstTrack = albumTracks[0];
  return {
    id: albumId(albumName(firstTrack)),
    title: albumName(firstTrack),
    artist: artistName(firstTrack),
    art: firstTrack.art,
    year: firstTrack.year,
    trackIds: albumTracks.map((track) => track.id),
  };
}

export function AlbumPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentTrack, playTrack, toggleShuffle, shuffle, favorites, toggleFavorite, hasPlayed, tracks, settings } =
    usePlayer();
  const dayMode = settings.dayMode;
  const goBack = useBack('/library');

  // Albums are just groups of the songs on this device.
  const albumTracks = tracks.filter((track) => matchesAlbumId(albumName(track), id));
  const album = albumTracks.length > 0 ? paramsToAlbum(albumTracks) : null;
  const first = albumTracks[0];
  const allFavorited = albumTracks.length > 0 && albumTracks.every((t) => favorites.has(t.id));

  const handlePlay = (trackId: string) => {
    playTrack(trackId);
    navigate('/now-playing');
  };

  /** Heart the whole album: add every song, or clear them all if all are in. */
  const toggleAlbumFavorite = () => {
    for (const track of albumTracks) {
      if (favorites.has(track.id) === allFavorited) toggleFavorite(track.id);
    }
  };

  /** Shuffle means "play this album in random order", not just flip a switch. */
  const shuffleAlbum = () => {
    if (!shuffle) toggleShuffle();
    const pick = albumTracks[Math.floor(Math.random() * albumTracks.length)];
    if (pick) handlePlay(pick.id);
  };

  if (!album) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-4xl flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg font-semibold">Album not found</p>
        <p className="max-w-xs text-[13px] leading-5 text-[#9A9AA0]">
          It may have been removed from this device. Rescan your library to update it.
        </p>
        <button
          onClick={goBack}
          className="min-h-11 rounded-full bg-[#D6F24B] px-6 text-[13px] font-semibold text-[#0A0A0C] focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
          Back to library
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-white">
      {dayMode ?
      <header className="px-5 pt-5 md:px-8">
        <div className="flex items-center justify-between">
          <GlassButton
            icon={ArrowLeftIcon}
            label="Go back"
            onClick={goBack} />

          <GlassButton
            icon={Share2Icon}
            label="Share album"
            onClick={() => {
              const url = window.location.href;
              if (navigator.share) void navigator.share({ title: album.title, url });
              else void navigator.clipboard?.writeText(url);
            }} />

        </div>
        <div className="mt-6 flex items-center gap-4">
          <Artwork
            src={album.art}
            title={album.title}
            className="neu-header-art h-20 w-20 shrink-0" />

          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[.16em] text-[#9A9AA0]">
              Album · {albumTracks.length} songs{album.year > 0 ? ` · ${album.year}` : ''}
            </p>
            <h1 className="neu-header-title mt-1 truncate text-[26px] font-bold tracking-[-.04em]">
              {album.title}
            </h1>
            <p className="mt-1 truncate text-[13px] text-[#9A9AA0]">{album.artist}</p>
          </div>
        </div>
      </header> :
      <header className="relative h-[430px] overflow-hidden md:h-[520px]">
        <Artwork
          src={album.art}
          title={album.title}
          className="absolute inset-0 h-full w-full rounded-none" />

        <div className="photo-scrim absolute inset-0" />
        <div className="absolute inset-x-0 top-0 flex justify-between p-5">
          <GlassButton
            icon={ArrowLeftIcon}
            label="Go back"
            onClick={goBack} />

          <GlassButton
            icon={Share2Icon}
            label="Share album"
            onClick={() => {
              const url = window.location.href;
              if (navigator.share) void navigator.share({ title: album.title, url });
              else void navigator.clipboard?.writeText(url);
            }} />

        </div>
        <div className="absolute inset-x-0 bottom-0 p-5 md:p-8">
          <p className="text-[11px] uppercase tracking-[.16em] text-white/70">
            Album{album.year > 0 ? ` · ${album.year}` : ''}
          </p>
          <h1 className="mt-2 text-[32px] font-bold tracking-[-.04em] md:text-5xl">
            {album.title}
          </h1>
          <div className="mt-4 flex items-center gap-3">
            <Artwork
              src={album.art}
              title={album.artist}
              rounded="full"
              className="h-9 w-9 grayscale" />

            <span className="text-[13px] font-semibold">{album.artist}</span>
            <span className="text-[12px] text-white/60">
              · {albumTracks.length} songs
            </span>
          </div>
        </div>
      </header>}

      <div className="mx-auto w-full max-w-4xl">
        {/* Primary action row */}
        {dayMode ?
        <section className="flex items-center gap-3 px-5 pt-6 md:px-8">
          <button
            onClick={toggleAlbumFavorite}
            className="neu-pill flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#121824]"
            aria-label={allFavorited ? 'Remove album from favorites' : 'Add album to favorites'}>

            <HeartIcon
              size={21}
              fill={allFavorited ? 'currentColor' : 'none'}
              className={allFavorited ? 'text-[#D6F24B]' : 'text-white/70'} />

          </button>
          <button
            onClick={() => first && handlePlay(first.id)}
            className="neu-primary flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#121824]"
            aria-label={`Play ${album.title}`}>

            <PlayIcon size={20} fill="currentColor" />
            Play
          </button>
          <button
            onClick={shuffleAlbum}
            className="neu-pill flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-[14px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#121824]"
            aria-label="Shuffle album">

            <ShuffleIcon size={18} />
            Shuffle
          </button>
        </section> :
        <section className="flex items-center justify-end gap-4 px-5 pt-6 md:px-8">
          <button
            onClick={toggleAlbumFavorite}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1E1E21] transition-[background-color,transform] duration-150 hover:bg-[#2A2A2E] active:scale-[.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
            aria-label={allFavorited ? 'Remove album from favorites' : 'Add album to favorites'}>

            <HeartIcon
              size={21}
              fill={allFavorited ? 'currentColor' : 'none'}
              className={allFavorited ? 'text-[#D6F24B]' : 'text-white/70'} />

          </button>
          <button
            onClick={shuffleAlbum}
            className={`flex h-12 w-12 items-center justify-center rounded-full bg-[#1E1E21] transition-[background-color,transform] duration-150 hover:bg-[#2A2A2E] active:scale-[.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B] ${shuffle ? 'text-[#D6F24B]' : 'text-white/70'}`}
            aria-label="Shuffle album">

            <ShuffleIcon size={21} />
          </button>
          <button
            onClick={() => first && handlePlay(first.id)}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-[#D6F24B] text-[#0A0A0C] shadow-lg shadow-[#D6F24B]/25 transition-transform duration-150 active:scale-[.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label={`Play ${album.title}`}>

            <PlayIcon size={25} fill="currentColor" />
          </button>
        </section>}

        {/* Track list */}
        <section className="px-5 pb-[170px] pt-6 md:px-8">
          {albumTracks.map((track, index) => {
            const isActive = currentTrack.id === track.id;
            return (
              <div key={track.id} className={`group flex min-h-[52px] items-center gap-3${dayMode ? ' px-3' : ''}${dayMode && isActive ? ' neu-row-active' : ''}`}>
                {/* Track number or waveform icon for now-playing */}
                <button
                  onClick={() => handlePlay(track.id)}
                  className="flex w-8 items-center justify-center focus:outline-none"
                  aria-label={`Play ${track.title}`}>

                  {isActive && !dayMode ?
                  <AudioLinesIcon
                    aria-label="Currently playing"
                    size={18}
                    className="text-[#D6F24B]" /> :


                  <span className="text-[13px] text-[#9A9AA0]">
                      {dayMode ? String(index + 1).padStart(2, '0') : index + 1}
                    </span>
                  }
                </button>

                {/* Title and artist · duration */}
                <button
                  onClick={() => handlePlay(track.id)}
                  className="min-w-0 flex-1 text-left focus:outline-none">

                  <span className={`block truncate text-[14px] font-medium leading-tight ${
                  isActive ? 'text-[#D6F24B]' : 'text-white'}`
                  }>
                    {track.title}
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-[#9A9AA0]">
                    {artistName(track)}{track.duration > 0 ? ` · ${formatTime(track.duration)}` : ''}
                  </span>
                </button>
                {dayMode && isActive &&
                <AudioLinesIcon
                  aria-label="Currently playing"
                  size={18}
                  className="shrink-0 text-[#D6F24B]" />
                }
              </div>);

          })}
        </section>
      </div>

      {hasPlayed && <MiniPlayer />}
    </div>);

}
