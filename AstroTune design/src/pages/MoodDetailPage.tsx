import React, { useState } from 'react';
import {
  ArrowLeftIcon,
  BookmarkIcon,
  PlayIcon,
  ShuffleIcon } from
'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { moods, tracks } from '../data/mockData';
import { Artwork } from '../components/Artwork';
import { FilterChip } from '../components/FilterChip';
import { MiniPlayer } from '../components/MiniPlayer';
import { TrackRow } from '../components/TrackRow';
import { usePlayer } from '../context/PlayerContext';
import { useBack } from '../hooks/useBack';
export function MoodDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { playTrack, favorites } = usePlayer();
  const goBack = useBack('/moods');

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };
  const [filter, setFilter] = useState('All');
  const [saved, setSaved] = useState(false);
  const mood = moods.find((item) => item.id === id) ?? moods[0];
  let matching = tracks.filter((track) => track.moods.includes(mood.id));
  if (filter === 'Favorites')
  matching = matching.filter((track) => favorites.has(track.id));
  if (filter === 'Recently added')
  matching = [...matching].sort((a, b) =>
  b.dateAdded.localeCompare(a.dateAdded)
  );
  return (
    <div className="mx-auto min-h-screen w-full max-w-4xl pb-28">
      <header className="relative h-[340px] overflow-hidden">
        <Artwork
          src={mood.art}
          title={mood.name}
          className="absolute inset-0 h-full w-full rounded-none grayscale" />
        
        <div className="photo-scrim absolute inset-0 bg-black/30" />
        <button
          onClick={goBack}
          className="glass-button-liquid absolute left-5 top-5 flex h-11 w-11 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
          aria-label="Go back">
          
          <ArrowLeftIcon size={20} />
        </button>
        <div className="absolute inset-x-0 bottom-0 p-5 md:p-8">
          <span className="text-3xl">{mood.emoji}</span>
          <h1 className="mt-3 text-[32px] font-bold tracking-[-.04em]">
            {mood.name}
          </h1>
          <p className="mt-2 text-[13px] text-white/70">
            {mood.description} · {matching.length} songs
          </p>
        </div>
      </header>
      <section className="px-5 pb-20 pt-5 md:px-8">
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          <FilterChip
            label="All"
            active={filter === 'All'}
            onClick={() => setFilter('All')} />
          
          <FilterChip
            label="Favorites"
            active={filter === 'Favorites'}
            onClick={() => setFilter('Favorites')} />
          
          <FilterChip
            label="Recently added"
            active={filter === 'Recently added'}
            onClick={() => setFilter('Recently added')} />
          
        </div>
        <div className="my-6 flex gap-3">
          <button
            onClick={() => matching[0] && handlePlay(matching[0].id)}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#F4631E] text-[13px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-white">

            <PlayIcon size={18} fill="currentColor" />
            Play
          </button>
          <button
            onClick={() => {
              if (matching[0])
              handlePlay(
                matching[Math.floor(Math.random() * matching.length)].id
              );
            }}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[#242428] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
            aria-label="Shuffle">
            
            <ShuffleIcon size={19} />
          </button>
          <button
            onClick={() => setSaved((value) => !value)}
            className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border text-[13px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E] ${saved ? 'border-[#F4631E] text-[#F4631E]' : 'border-[#4A4A4F]'}`}>
            
            <BookmarkIcon size={17} fill={saved ? 'currentColor' : 'none'} />
            {saved ? 'Saved' : 'Save'}
          </button>
        </div>
        {matching.length ?
        matching.map((track) => <TrackRow key={track.id} track={track} />) :

        <div className="py-16 text-center">
            <p className="font-semibold">Nothing here yet</p>
            <p className="mt-2 text-[13px] text-[#9A9AA0]">
              Try another filter or tag more songs.
            </p>
          </div>
        }
      </section>
      <MiniPlayer />
    </div>);

}