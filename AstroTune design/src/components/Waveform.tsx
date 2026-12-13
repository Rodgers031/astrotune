import { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { formatTime } from '../utils/format';
type WaveformProps = {
  value: number;
  max: number;
  onChange: (value: number) => void;
  compact?: boolean;
};
const bars = [
7, 13, 20, 11, 17, 8, 22, 15, 10, 19, 25, 13, 8, 18, 23, 11, 16, 7, 20, 14, 9,
24, 17, 12, 21, 8, 15, 19, 10, 23, 14, 7, 18, 12, 20, 9, 16, 24, 11, 17, 8,
21, 14, 10, 19, 12, 22, 15];

export function Waveform({
  value,
  max,
  onChange,
  compact = false
}: WaveformProps) {
  const reduced = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  // Live scrub value while dragging; null when following playback.
  const [live, setLive] = useState<number | null>(null);
  const gesture = useRef<{ startX: number; startValue: number } | null>(null);

  // Guard duration 0 / NaN (audio metadata still loading): dividing by it
  // would paint a NaN play position.
  const safeMax = Number.isFinite(max) && max > 0 ? max : 0;
  const shown = Math.min(live ?? value, safeMax);
  const elapsed = safeMax > 0 ? Math.round(shown / safeMax * bars.length) : 0;

  const valueFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el || safeMax <= 0) return 0;
    const rect = el.getBoundingClientRect();
    const g = gesture.current;
    if (g && rect.width > 0) {
      // Relative scrub from the grab point — no jump on touch-down (§2).
      return Math.max(0, Math.min(max, g.startValue + (clientX - g.startX) / rect.width * max));
    }
    const ratio = (clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(max, ratio * max));
  };

  return (
    <div className="w-full">
      <div
        ref={trackRef}
        role="presentation"
        className={`relative flex w-full cursor-ew-resize touch-none select-none items-center gap-[3px] ${compact ? 'h-5' : 'h-12'}`}
        aria-hidden="true"
        onPointerDown={(e) => {
          // Track 1:1 with capture so the finger owns the gesture past bounds.
          e.currentTarget.setPointerCapture(e.pointerId);
          gesture.current = { startX: e.clientX, startValue: value };
        }}
        onPointerMove={(e) => {
          if (!gesture.current) return;
          // Preview only. Seeking on every pointer move wrote the audio
          // element's currentTime dozens of times a second and made the sound
          // stutter, so the real seek happens once, on release.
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
        }}>

        {bars.map((height, index) =>
        <motion.span
          key={index}
          className={`flex-1 rounded-full ${index <= elapsed ? 'bg-[#F4631E]' : 'bg-[#4A4A4F]'}`}
          animate={
          !reduced && index > elapsed - 2 && index < elapsed + 3 ?
          {
            scaleY: [0.7, 1, 0.7]
          } :
          {
            scaleY: 1
          }
          }
          transition={{
            duration: 0.8,
            repeat: Infinity,
            delay: index * 0.04
          }}
          style={{
            height: compact ? Math.max(3, height / 2) : height
          }} />

        )}
        {/* Keyboard / screen-reader path. pointer-events-none so the
            container owns the pointer gesture; still tab-focusable. */}
        <input
          className="pointer-events-none absolute inset-0 h-full w-full cursor-pointer opacity-0"
          type="range"
          min={0}
          max={Math.max(1, safeMax)}
          value={Math.min(shown, Math.max(1, safeMax))}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-label="Seek through track" />

      </div>
      {!compact &&
      <div className="mt-2 flex justify-between text-[12px] text-[#9A9AA0] font-medium">
          <span>{formatTime(shown)}</span>
          <span>-{formatTime(Math.max(0, max - shown))}</span>
        </div>
      }
    </div>);

}
