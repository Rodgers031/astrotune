import { ArrowRightIcon, PlayIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Artwork } from '../components/Artwork';
import { usePlayer } from '../context/PlayerContext';
import { moods } from '../data/moods';

export function MoodsPage() {
  const navigate = useNavigate();
  const { playTrack, tracks, moodTags } = usePlayer();

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };

  return (
    <div className="px-5 pt-6 md:px-8 md:pt-9">
      <header>
        <p className="text-[11px] uppercase tracking-[.16em] text-[#9A9AA0]">
          Your music, your way
        </p>
        <h1 className="mt-1 text-[28px] font-bold tracking-[-.03em]">Moods</h1>
        <p className="mt-2 max-w-md text-[13px] leading-5 text-[#9A9AA0]">
          Tag any song with a mood and it collects here — like a playlist that builds itself.
        </p>
      </header>

      <section className="mt-7 grid grid-cols-2 gap-3 pb-[180px] md:grid-cols-3 lg:grid-cols-4">
        {moods.map((mood) => {
          const matching = tracks.filter((track) =>
            moodTags[track.id]?.includes(mood.id),
          );
          return (
            <article
              key={mood.id}
              className="relative min-h-[220px] overflow-hidden rounded-[20px] bg-[#17171A]"
            >
              <Artwork
                src={mood.art}
                title={mood.name}
                className="absolute inset-0 h-full w-full rounded-[20px]"
              />
              <div className="absolute inset-0 bg-black/55" />
              <div className="photo-scrim absolute inset-0" />
              <div className="relative flex h-full min-h-[220px] flex-col justify-between p-4">
                <button
                  onClick={() => navigate(`/mood/${mood.id}`)}
                  className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                >
                  <span className="text-2xl text-white" aria-hidden="true">
                    {mood.emoji}
                  </span>
                  <h2 className="mt-3 text-xl font-bold">{mood.name}</h2>
                  <p className="mt-1 text-[11px] text-white/65">
                    {matching.length} song{matching.length === 1 ? '' : 's'}
                  </p>
                </button>
                <div className="flex items-end justify-between">
                  <p className="max-w-[100px] text-[11px] leading-4 text-white/70">
                    {mood.description}
                  </p>
                  <button
                    onClick={() => matching[0] && handlePlay(matching[0].id)}
                    disabled={matching.length === 0}
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-[#D6F24B] text-[#0A0A0C] focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"
                    aria-label={`Play ${mood.name}`}
                  >
                    <PlayIcon size={19} fill="currentColor" />
                  </button>
                </div>
              </div>
              <ArrowRightIcon className="absolute right-4 top-4 text-white" size={18} />
            </article>
          );
        })}
      </section>
    </div>
  );
}
