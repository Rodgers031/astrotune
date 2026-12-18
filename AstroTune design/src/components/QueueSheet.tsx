import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'framer-motion';
import { Repeat1Icon, Repeat2Icon, Trash2Icon, XIcon } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { Artwork } from './Artwork';
import { artistName } from '../utils/album';
export function QueueSheet() {
  const navigate = useNavigate();
  const {
    tracks,
    currentTrack,
    queueOpen,
    setQueueOpen,
    removeFromQueue,
    playTrack,
    repeat,
    cycleRepeat
  } = usePlayer();
  const reduced = useReducedMotion();
  const dragControls = useDragControls();

  const handlePlay = (id: string) => {
    playTrack(id);
    navigate('/now-playing');
  };
  return (
    <AnimatePresence>
      {queueOpen &&
      <>
          <motion.button
          aria-label="Close queue"
          className="fixed inset-0 z-40 bg-black/80"
          onClick={() => setQueueOpen(false)}
          initial={{
            opacity: 0
          }}
          animate={{
            opacity: 1
          }}
          exit={{
            opacity: 0,
            transition: { type: 'tween', duration: 0.12 },
          }} />

          <motion.section
          role="dialog"
          aria-modal="true"
          aria-labelledby="queue-title"
          className="fixed bottom-0 left-0 right-0 z-50 mx-auto flex w-full max-w-xl sheet-panel flex-col overflow-hidden rounded-t-[28px] border border-white/[0.12] glass-frost shadow-2xl [will-change:transform]"
          drag={reduced ? false : 'y'}
          dragListener={false}
          dragControls={dragControls}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={0.18}
          onDragEnd={(_, info) => {
            // Commit on velocity (flick) or distance — Apple momentum projection.
            if (info.velocity.y > 500 || info.offset.y > 120) setQueueOpen(false);
          }}
          initial={
          reduced ?
          {
            opacity: 0
          } :
          {
            y: '100%'
          }
          }
          animate={
          reduced ?
          {
            opacity: 1
          } :
          {
            y: 0
          }
          }
          exit={
          reduced ?
          {
            opacity: 0,
            transition: { type: 'tween', duration: 0.12 },
          } :
          {
            y: '100%',
            transition: { type: 'tween', duration: 0.15, ease: 'easeIn' },
          }
          }
          transition={reduced ? { duration: 0.2 } : {
            type: 'spring',
            stiffness: 380,
            damping: 38,
          }}>

            <header className="flex items-center justify-between px-5 pb-3 pt-5">
              <div
                onPointerDown={(e) => dragControls.start(e)}
                className="absolute left-1/2 top-2 h-6 w-24 -translate-x-1/2 cursor-grab touch-none"
                aria-hidden="true">
                <span className="mx-auto mt-1 block h-1 w-10 rounded-full bg-white/20" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[.18em] text-[#D6F24B]">
                  Up next
                </p>
                <h2 id="queue-title" className="mt-1 text-xl font-bold">
                  Play queue
                </h2>
              </div>
              <div className="flex items-center gap-1">
                <motion.button
                whileTap={reduced ? undefined : { scale: 0.93 }}
                onClick={cycleRepeat}
                aria-label={`Repeat ${repeat}`}
                className={`flex h-11 w-11 items-center justify-center rounded-full glass-button-liquid focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B] ${repeat !== 'off' ? 'text-[#D6F24B]' : 'text-[#9A9AA0]'}`}>
                  {repeat === 'one' ? <Repeat1Icon size={20} /> : <Repeat2Icon size={20} />}
                </motion.button>
                <motion.button
                whileTap={reduced ? undefined : { scale: 0.93 }}
                onClick={() => setQueueOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-full glass-button-liquid text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                aria-label="Close">

                  <XIcon size={20} />
                </motion.button>
              </div>
            </header>
            <div className="flex-1 overflow-y-auto px-3 pb-[calc(2rem+env(safe-area-inset-bottom))] [mask-image:linear-gradient(to_bottom,black_92%,transparent_100%)]">
              {tracks.length === 0 &&
              <p className="px-4 py-12 text-center text-[13px] leading-5 text-[#9A9AA0]">
                  Your queue is empty. Scan your library to add songs.
                </p>
              }
              {tracks.map((track) =>
            <div
              key={track.id}
              className="flex items-center gap-2 rounded-2xl px-2 py-2">

                  <motion.button
                whileTap={reduced ? undefined : { scale: 0.98 }}
                onClick={() => handlePlay(track.id)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]">

                    <Artwork
                  src={track.art}
                  title={track.title}
                  className="h-11 w-11" />

                    <span className="min-w-0">
                      <span
                    className={`block truncate text-sm font-semibold ${currentTrack.id === track.id ? 'text-[#D6F24B]' : ''}`}>

                        {track.title}
                      </span>
                      <span className="block truncate text-xs text-[#9A9AA0]">
                        {artistName(track)}
                      </span>
                    </span>
                  </motion.button>
                  {/* A one-song queue cannot be emptied — no dead button. */}
                  {tracks.length > 1 &&
                <motion.button
                whileTap={reduced ? undefined : { scale: 0.93 }}
                onClick={() => removeFromQueue(track.id)}
                className="flex h-11 w-11 items-center justify-center rounded-full glass-button-liquid text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                aria-label={`Remove ${track.title} from queue`}>

                    <Trash2Icon size={18} />
                  </motion.button>
                }
                </div>
            )}
            </div>
          </motion.section>
        </>
      }
    </AnimatePresence>);

}
