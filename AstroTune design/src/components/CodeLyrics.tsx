import { useEffect, useMemo, useRef } from 'react';
import type { Track } from '../types/music';
import { buildCommentPieces, buildTypingPieces, type TypingPiece } from '../utils/lyricsCode';
import type { LyricWord } from '../utils/lyricsApi';

type LineWithWords = { time: number; text: string; words?: LyricWord[]; estimated?: boolean };

type CodeLyricsProps = {
  track: Track;
  lines: LineWithWords[];
  progress: number;
  offset: number;
  reduced: boolean;
  /** Seek to a line's start time (same affordance the classic sheet offers). */
  onSeek: (seconds: number) => void;
};

/** VS Code token palette (dark+). */
const CLS_CLASS: Record<string, string> = {
  w: 'text-[#CE9178]',
  kw: 'text-[#C586C0] font-semibold',
  fn: 'text-[#DCDCAA]',
  ws: 'text-white',
  sym: 'text-[#C586C0]',
  sym2: 'text-[#569CD6]',
  cm: 'text-[#6A9955] italic',
};

function slugFileName(title: string): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return `${slug || 'lyrics'}.py`;
}

type Entry = { kind: 'line' | 'comment'; seekTime: number; pieces: TypingPiece[] };

/** Typing runs ahead of the anchor so the last char of a word lands at the sung note. */
const LEAD_SECONDS = 0.12;

function visibleOf(pieces: TypingPiece[], progress: number, offset: number): TypingPiece[] {
  // Apple causality: land chars slightly EAGER of the sung word, never trailing it.
  const target = progress + LEAD_SECONDS - offset;
  if (pieces.length === 0 || pieces[pieces.length - 1].time <= target) return pieces;
  let lo = 0;
  let hi = pieces.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pieces[mid].time <= target) lo = mid + 1;
    else hi = mid;
  }
  return pieces.slice(0, lo);
}

export function CodeLyrics({ track, lines, progress, offset, reduced, onSeek }: CodeLyricsProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);
  const tabName = slugFileName(track.title);

  // Typing fragments per line + gap comments (long instrumental breaks type a
  // green "# [comment]" line). Depends only on the lyrics, not playback time.
  const typedEntries = useMemo<Entry[]>(() => {
    const out: Entry[] = [];
    lines.forEach((line, i) => {
      const nextStart = lines[i + 1]?.time ?? line.time + 4;
      const pieces = buildTypingPieces(line, Math.max(nextStart, line.time + 0.5));
      out.push({ kind: 'line', seekTime: line.time, pieces });
      const commentStart = (pieces[pieces.length - 1]?.time ?? line.time) + 0.6;
      if (nextStart - commentStart > 5.5) {
        out.push({
          kind: 'comment',
          seekTime: line.time,
          pieces: buildCommentPieces(commentStart, Math.max(commentStart + 0.4, nextStart - 0.2), `${track.id}:${i}`),
        });
      }
    });
    return out;
  }, [lines, track.id]);

  // Reduced motion: no typing — render the whole woven script, active line hot.
  const rendered = useMemo(() => {
    if (reduced) {
      return typedEntries
        .filter((e) => e.kind === 'line')
        .map((e) => ({ entry: e, visible: e.pieces, done: true }));
    }
    const out: { entry: Entry; visible: TypingPiece[]; done: boolean }[] = [];
    for (const entry of typedEntries) {
      const vis = visibleOf(entry.pieces, progress, offset);
      if (vis.length === 0) break; // future lines simply don't exist yet
      out.push({ entry, visible: vis, done: vis.length === entry.pieces.length });
    }
    return out;
  }, [typedEntries, progress, offset, reduced]);

  // Anchor the typing line ~centered: old above, empty future below. Re-runs on
  // every rendered frame — comments typing during instrumental gaps grow the
  // content without changing `active`, so scrollIndex must track that too.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const pad = spacerRef.current?.offsetHeight ?? 0;
    const target = el.scrollHeight - pad - el.clientHeight * 0.5;
    const maxScroll = el.scrollHeight - el.clientHeight;
    const next = Math.max(0, Math.min(target, maxScroll));
    if (Math.abs(el.scrollTop - next) > 1) el.scrollTop = next;
  }, [rendered]);

  const caret = (
    <span aria-hidden="true" className="ml-px inline-block h-[1.05em] w-[8px] translate-y-[2px] bg-[#F4631E]" />
  );
  const caretIndex = reduced ? -1 : rendered.length - 1;

  return (
    <div className="flex flex-1 flex-col min-h-0 font-mono text-[13px]" aria-live="off">
      <div className="mb-1">
        <span className="inline-block border-t-2 border-[#F4631E] px-3 py-1 text-[11px] text-white/85">
          {tabName} <span className="text-white/40">●</span>
        </span>
      </div>
      <div
        ref={scrollerRef}
        className="no-scrollbar flex-1 overflow-y-auto py-2 [mask-image:linear-gradient(to_bottom,black_88%,transparent_100%)]"
      >
        {rendered.map((item, i) => {
          const age = rendered.length - 1 - i;
          const dim = item.done ? Math.max(0.2, 0.4 - age * 0.08) : 1;
          return (
            <div key={i} className="flex pb-1.5" style={reduced ? undefined : { opacity: dim }}>
              <span className="w-11 shrink-0 select-none pr-4 text-right text-[12px] leading-[1.85] text-white/25">{i + 1}</span>
              <button
                type="button"
                onClick={() => onSeek(Math.max(0, item.entry.seekTime + offset + 0.01))}
                aria-label={item.entry.kind === 'comment' ? undefined : `Seek to line ${i + 1}`}
                className="min-h-6 flex-1 cursor-pointer select-text whitespace-pre-wrap break-words text-left text-[1.25rem] font-medium leading-[1.6] transition-opacity active:opacity-75 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4631E]"
              >
                {item.visible.map((p, j) => (
                  <span key={j} className={CLS_CLASS[p.cls] ?? CLS_CLASS.w}>
                    {p.text}
                  </span>
                ))}
                {caretIndex === i ? caret : null}
              </button>
            </div>
          );
        })}
        {caretIndex < 0 && (
          <div className="flex">
            <span className="w-11 shrink-0 select-none pr-4 text-right text-[12px] leading-[1.85] text-white/25">1</span>
            <span className="flex-1 text-[1.25rem] font-medium leading-[1.6]">{caret}</span>
          </div>
        )}
        <div ref={spacerRef} aria-hidden="true" style={{ height: '40vh' }} />
        {rendered.length === 0 && (
          <p className="px-2 text-[1rem] text-white/40"># waiting for the drop…</p>
        )}
      </div>
    </div>
  );
}
