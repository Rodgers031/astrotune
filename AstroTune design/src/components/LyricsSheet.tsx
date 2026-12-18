import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'framer-motion';
import { FilePlus2Icon, Loader2Icon, XIcon } from 'lucide-react';
import type { Track } from '../types/music';
import { usePlayer } from '../context/PlayerContext';
import {
  clearOverride,
  getOffset,
  hasOverride,
  saveOverride,
  setOffset,
  withEstimatedWords,
  type LyricWord,
} from '../utils/lyricsApi';
import { CodeLyrics } from './CodeLyrics';

type LyricsSheetProps = {
  open: boolean;
  onClose: () => void;
  track: Track;
  progress: number;
};

type LineWithWords = { time: number; text: string; words?: LyricWord[]; estimated?: boolean };

function formatOffset(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}s`;
}

const LyricLine = memo(function LyricLine({
  line,
  index,
  isActive,
  wordSync,
  progress,
  offset,
  onSeekLine,
  registerRef,
}: {
  line: LineWithWords;
  index: number;
  isActive: boolean;
  wordSync: boolean;
  progress: number;
  offset: number;
  onSeekLine: (index: number) => void;
  registerRef: (index: number, el: HTMLButtonElement | null) => void;
}) {
  const showWords = isActive && wordSync && !!line.words && line.words.length > 0;
  return (
    <button
      ref={(el) => registerRef(index, el)}
      onClick={() => onSeekLine(index)}
      aria-label={`Seek to "${line.text}"`}
      className={`block w-full py-3 text-left text-[22px] font-semibold leading-[1.45] transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B] ${isActive ? 'text-[#D6F24B]' : 'text-white/40'}`}
    >
      {showWords
        ? line.words!.map((word, i) => {
            const sung = word.time + offset <= progress;
            return (
              <span key={`${word.time}-${i}`} className={sung ? 'text-[#D6F24B]' : 'text-white/50'}>
                {word.text}
                {i < line.words!.length - 1 ? ' ' : ''}
              </span>
            );
          })
        : line.text}
    </button>
  );
});

export function LyricsSheet({
  open,
  onClose,
  track,
  progress
}: LyricsSheetProps) {
  const reduced = useReducedMotion();
  const dragControls = useDragControls();
  const lrcInputRef = useRef<HTMLInputElement>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const prevActiveRef = useRef(-1);
  const { lyrics, lyricsStatus, lyricsSynced, lyricsSource, retryLyrics, seek, settings } = usePlayer();
  const [offset, setOffsetState] = useState(() => getOffset(track.id));
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Reset per-track UI state when the track changes.
  useEffect(() => {
    setOffsetState(getOffset(track.id));
    setUploadError(null);
    lineRefs.current = [];
    prevActiveRef.current = -1;
  }, [track.id]);

  const rawLines = useMemo(() => (lyrics ?? []) as LineWithWords[], [lyrics]);
  // Standard line-level LRC gets character-weighted estimated word timing
  // so every synced track gets karaoke; enhanced LRC passes through untouched.
  const lines = useMemo(
    () => (lyricsSynced && settings.wordSync ? withEstimatedWords(rawLines) : rawLines),
    [rawLines, lyricsSynced, settings.wordSync],
  );
  const isEstimated = settings.wordSync && lines.some((line) => line.estimated);
  const active = !lyricsSynced
    ? -1
    : (() => {
        let lo = 0;
        let hi = lines.length - 1;
        let found = -1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (lines[mid].time + offset <= progress) {
            found = mid;
            lo = mid + 1;
          } else {
            hi = mid - 1;
          }
        }
        return found;
      })();

  // Spotify-style: keep the active line centered while the sheet is open.
  useEffect(() => {
    if (!open || active < 0) return;
    const jumped = prevActiveRef.current >= 0 && Math.abs(active - prevActiveRef.current) > 1;
    prevActiveRef.current = active;
    lineRefs.current[active]?.scrollIntoView({
      block: 'center',
      behavior: reduced || jumped ? 'auto' : 'smooth',
    });
  }, [active, open, reduced]);

  const handleSeekLine = useCallback(
    (index: number) => {
      const line = lines[index];
      if (line) seek(Math.max(0, line.time + offset + 0.01));
    },
    [lines, offset, seek],
  );
  const registerLineRef = useCallback((index: number, el: HTMLButtonElement | null) => {
    lineRefs.current[index] = el;
  }, []);

  const nudge = (delta: number) => {
    setOffsetState((prev) => setOffset(track.id, prev + delta));
  };

  const resetOffset = () => {
    setOffsetState(setOffset(track.id, 0));
  };

  const handleFile = async (file: File) => {
    setUploadError(null);
    try {
      const text = await file.text();
      const parsed = saveOverride(track.id, text);
      if (!parsed) {
        setUploadError('No timed lines found in that file. It should look like [mm:ss.xx] lyric.');
        return;
      }
      retryLyrics();
    } catch {
      setUploadError('Could not read that file. Try another .lrc file.');
    }
  };

  const handleRemoveFile = () => {
    clearOverride(track.id);
    retryLyrics();
  };

  // Attach/replace-row for a user .lrc file, shown in every lyrics state so
  // wrong server lyrics can be replaced without waiting for a miss.
  const lyricFileRow = (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <input
        ref={lrcInputRef}
        type="file"
        accept=".lrc,.txt"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = '';
        }}
      />
      <button
        onClick={() => lrcInputRef.current?.click()}
        className="min-h-11 rounded-full bg-[#17171A] px-4 text-[13px] font-semibold text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
      >
        {hasOverride(track.id) ? 'Replace .lrc file' : 'Attach .lrc file'}
      </button>
      {hasOverride(track.id) && (
        <button
          onClick={handleRemoveFile}
          className="min-h-11 px-2 text-[13px] font-semibold text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
        >
          Remove attached file
        </button>
      )}
      {uploadError && (
        <p role="alert" className="w-full text-[13px] leading-5 text-[#D6F24B]">
          {uploadError}
        </p>
      )}
    </div>
  );

  const offsetControls = (
    <div className="mb-2 flex items-center gap-2" aria-label="Lyric sync offset">
      <span className="text-[12px] text-[#9A9AA0]">
        Sync {offset !== 0 ? formatOffset(offset) : 'in sync'}
      </span>
      <button
        onClick={() => nudge(-0.5)}
        className="min-h-11 min-w-11 rounded-full bg-[#17171A] px-3 text-[13px] font-semibold text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
        aria-label="Shift lyrics earlier by half a second"
      >
        −0.5s
      </button>
      <button
        onClick={() => nudge(0.5)}
        className="min-h-11 min-w-11 rounded-full bg-[#17171A] px-3 text-[13px] font-semibold text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
        aria-label="Shift lyrics later by half a second"
      >
        +0.5s
      </button>
      {offset !== 0 && (
        <button
          onClick={resetOffset}
          className="min-h-11 rounded-full px-3 text-[13px] font-semibold text-[#D6F24B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
        >
          Reset
        </button>
      )}
    </div>
  );

  return (
    <AnimatePresence>
      {open &&
      <>
          <motion.button
          aria-label="Close lyrics"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/80"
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
          aria-labelledby="lyrics-title"
          className="fixed bottom-0 left-0 right-0 z-50 mx-auto flex w-full max-w-xl sheet-panel flex-col overflow-hidden rounded-t-[28px] border border-white/[0.12] glass-frost [will-change:transform]"
          drag={reduced ? false : 'y'}
          dragListener={false}
          dragControls={dragControls}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={0.18}
          onDragEnd={(_, info) => {
            if (info.velocity.y > 500 || info.offset.y > 120) onClose();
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

            <header className="sheet-header flex items-center justify-between px-5 py-5">
              <div
                onPointerDown={(e) => dragControls.start(e)}
                className="absolute left-1/2 top-2 h-6 w-24 -translate-x-1/2 cursor-grab touch-none"
                aria-hidden="true">
                <span className="mx-auto mt-1 block h-1 w-10 rounded-full bg-white/20" />
              </div>
              <div>
                <p className="text-[12px] font-medium text-[#D6F24B]">{track.title}</p>
                <h2 id="lyrics-title" className="mt-1 text-xl font-bold">
                  Lyrics
                </h2>
              </div>
              <motion.button
              whileTap={reduced ? undefined : { scale: 0.93 }}
              onClick={onClose}
              className="flex h-11 w-11 items-center justify-center rounded-full glass-button-liquid text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
              aria-label="Close">

                <XIcon size={20} />
              </motion.button>
            </header>
            {lyricsStatus === 'ready' && lyrics && lyricsSynced && settings.codeLyrics ?
          <div className="sheet-code-body flex flex-1 flex-col overflow-hidden px-5 pb-[calc(4rem+env(safe-area-inset-bottom))] md:px-8">
                <CodeLyrics
                  track={track}
                  lines={lines}
                  progress={progress}
                  offset={offset}
                  reduced={!!reduced}
                  onSeek={(s) => seek(s)}
                />
                {offsetControls}
                {lyricFileRow}
              </div> :
            lyricsStatus === 'ready' && lyrics ?
          <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-[calc(4rem+env(safe-area-inset-bottom))] md:px-8 [mask-image:linear-gradient(to_bottom,black_90%,transparent_100%)]">
                {lyricsSynced ? (
                  <>
                    {offsetControls}
                    {lines.map((line, index) => (
                      <LyricLine
                        key={index}
                        line={line}
                        index={index}
                        isActive={index === active}
                        wordSync={settings.wordSync}
                        progress={index === active ? progress : 0}
                        offset={offset}
                        onSeekLine={handleSeekLine}
                        registerRef={registerLineRef}
                      />
                    ))}
                    <p className="mt-4 text-[12px] text-[#9A9AA0]">
                      {lyricsSource === 'lrclib'
                        ? 'Synced lyrics by LRCLIB — tap a line to jump there.'
                        : lyricsSource === 'file'
                          ? 'From your .lrc file — tap a line to jump there.'
                          : 'Tap a line to jump there.'}
                      {isEstimated ? ' Word timing estimated.' : ''}
                    </p>
                    {lyricFileRow}
                  </>
                ) : (
                  <>
                    {lines.map((line, index) => (
                      <p
                        key={index}
                        className="py-2 text-[18px] font-medium leading-[1.5] text-white/70"
                      >
                        {line.text}
                      </p>
                    ))}
                    <p className="mt-4 text-[12px] text-[#9A9AA0]">
                      Untimed lyrics — attach a matching .lrc file for Spotify-style sync.
                    </p>
                    {lyricFileRow}
                  </>
                )}
              </div> :
            lyricsStatus === 'loading' || lyricsStatus === 'idle' ?
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <Loader2Icon size={28} className="animate-spin text-[#D6F24B]" aria-hidden="true" />
                <p className="mt-4 text-[13px] text-[#9A9AA0]">Loading lyrics…</p>
              </div> :
            lyricsStatus === 'error' ?
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <h3 className="text-lg font-semibold">Couldn't load lyrics</h3>
                <p className="mt-2 max-w-xs text-[13px] leading-5 text-[#9A9AA0]">
                  Check your connection and try again.
                </p>
                <motion.button
                whileTap={reduced ? undefined : { scale: 0.97 }}
                onClick={retryLyrics}
                className="mt-6 min-h-12 rounded-full bg-[#D6F24B] px-6 text-[13px] font-semibold text-[#0A0A0C] focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
                  Try again
                </motion.button>
              </div> :

          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full glass-button-liquid text-[#9A9AA0]">
                  <FilePlus2Icon size={26} />
                </span>
                <h3 className="mt-5 text-lg font-semibold">No lyrics found</h3>
                <p className="mt-2 max-w-xs text-[13px] leading-5 text-[#9A9AA0]">
                  Attach a matching .lrc file to see synchronized lyrics while
                  this track plays.
                </p>
                {uploadError && (
                  <p role="alert" className="mt-3 max-w-xs text-[13px] leading-5 text-[#D6F24B]">
                    {uploadError}
                  </p>
                )}
                <input
                  ref={lrcInputRef}
                  type="file"
                  accept=".lrc,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFile(f);
                    e.target.value = '';
                  }}
                />
                <motion.button
                whileTap={reduced ? undefined : { scale: 0.97 }}
                onClick={() => lrcInputRef.current?.click()}
                className="mt-6 min-h-12 rounded-full bg-[#D6F24B] px-6 text-[13px] font-semibold text-[#0A0A0C] focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
                  Add lyrics file
                </motion.button>
                {/* A "no lyrics" answer is cached, so give the user a real
                    way to ask the server again (new upload, fixed tags). */}
                <button
                  onClick={retryLyrics}
                  className="mt-2 min-h-11 px-4 text-[13px] font-semibold text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]">
                  Search again
                </button>
                {hasOverride(track.id) && (
                  <button
                    onClick={handleRemoveFile}
                    className="mt-3 min-h-11 px-4 text-[13px] font-semibold text-[#9A9AA0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
                  >
                    Remove attached file
                  </button>
                )}
              </div>
          }
          </motion.section>
        </>
      }
    </AnimatePresence>);

}
