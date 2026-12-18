import { useRef, useState } from 'react';
import { formatTime } from '../utils/format';

type ProgressLineProps = {
  value: number;
  max: number;
  onChange: (value: number) => void;
};

/** Slim play timeline with a lime fill and round thumb (Now Playing style). */
export function ProgressLine({ value, max, onChange }: ProgressLineProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<number | null>(null);
  const gesture = useRef<{ startX: number; startValue: number } | null>(null);

  const safeMax = Number.isFinite(max) && max > 0 ? max : 0;
  const shown = Math.min(live ?? value, safeMax);
  const ratio = safeMax > 0 ? shown / safeMax : 0;

  const valueFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el || safeMax <= 0) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const g = gesture.current;
    if (g) {
      return Math.max(0, Math.min(safeMax, g.startValue + ((clientX - g.startX) / rect.width) * safeMax));
    }
    const r = (clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(safeMax, r * safeMax));
  };

  return (
    <div className="w-full">
      <div
        ref={trackRef}
        role="presentation"
        className="relative flex h-6 w-full cursor-ew-resize touch-none select-none items-center"
        aria-hidden="true"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          gesture.current = { startX: e.clientX, startValue: shown };
        }}
        onPointerMove={(e) => {
          if (!gesture.current) return;
          setLive(valueFromClientX(e.clientX));
        }}
        onPointerUp={(e) => {
          if (!gesture.current) return;
          const v = valueFromClientX(e.clientX);
          gesture.current = null;
          setLive(null);
          onChange(v);
        }}
        onPointerCancel={() => {
          gesture.current = null;
          setLive(null);
        }}
      >
        <span className="absolute left-0 right-0 h-[3px] rounded-full bg-white/15" />
        <span
          className="absolute left-0 h-[3px] rounded-full bg-[#D6F24B]"
          style={{ width: `${ratio * 100}%` }}
        />
        <span
          className="absolute h-3 w-3 -translate-x-1/2 rounded-full bg-[#D6F24B] shadow-[0_0_8px_rgba(214,242,75,0.5)]"
          style={{ left: `${ratio * 100}%` }}
        />
        <input
          className="pointer-events-none absolute inset-0 h-full w-full cursor-pointer opacity-0"
          type="range"
          min={0}
          max={Math.max(1, safeMax)}
          value={Math.min(shown, Math.max(1, safeMax))}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-label="Seek through track"
        />
      </div>
      <div className="mt-1 flex justify-between text-[11px] font-medium text-white/45">
        <span>{formatTime(shown)}</span>
        <span>-{formatTime(Math.max(0, max - shown))}</span>
      </div>
    </div>
  );
}
