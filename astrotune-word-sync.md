# AstroTune — Word-Level Lyric Sync (Spotify-style)

## Context
AstroTune is a Vite/React music player with a dark-orange liquid glass aesthetic, using Howler.js for audio playback, Framer Motion and GSAP for animation, and lrclib.net for synced lyrics. This document specifies how to implement word-by-word ("karaoke") lyric highlighting similar to Spotify, building on the existing lrclib.net integration.

## Goal
Highlight individual words in sync with playback position, not just full lines. Two data paths exist depending on what lrclib.net returns for a given track:

- **Enhanced LRC** (word-level timestamps embedded per word) — preferred, use directly.
- **Standard line-level LRC** — no per-word timestamps; estimate word timing by interpolating within each line's duration, weighted by word length.

## Detection
Enhanced LRC lines look like:
```
[00:12.34]<00:12.34>Some <00:12.80>lyric <00:13.10>line
```
Standard LRC lines look like:
```
[00:12.34]Some lyric line
```
Detect by checking whether the raw lyric string returned from lrclib.net contains `<mm:ss.xx>` tags. If yes, use `parseEnhancedLRC`. If no, fall back to `estimateWordTimings` on the existing line-level parser output.

## File 1: `utils/lyricsParser.js`

```js
// Parses enhanced LRC format: [00:12.34]<00:12.34>word <00:12.80>word2
export function parseEnhancedLRC(rawText) {
  const lines = rawText.split('\n').filter(Boolean);
  const parsed = [];

  const lineTimeRegex = /^\[(\d{2}):(\d{2}\.\d{2,3})\]/;
  const wordTimeRegex = /<(\d{2}):(\d{2}\.\d{2,3})>([^<]*)/g;

  for (const line of lines) {
    const lineMatch = line.match(lineTimeRegex);
    if (!lineMatch) continue;

    const lineStart = toSeconds(lineMatch[1], lineMatch[2]);
    const words = [];
    let match;
    wordTimeRegex.lastIndex = 0;

    while ((match = wordTimeRegex.exec(line)) !== null) {
      const start = toSeconds(match[1], match[2]);
      const text = match[3].trim();
      if (text) words.push({ word: text, start });
    }

    for (let i = 0; i < words.length; i++) {
      words[i].end = words[i + 1]?.start ?? words[i].start + 0.4;
    }

    parsed.push({ start: lineStart, words, hasWordTimings: words.length > 0 });
  }

  return parsed;
}

function toSeconds(min, sec) {
  return parseInt(min, 10) * 60 + parseFloat(sec);
}

// Fallback: estimate word timing from plain line-level LRC
// `lines` = array of { start, text } from the existing line-level parser
export function estimateWordTimings(lines) {
  return lines.map((line, i) => {
    const nextStart = lines[i + 1]?.start ?? line.start + 4;
    const duration = nextStart - line.start;
    const wordsArr = line.text.split(' ').filter(Boolean);
    const totalChars = wordsArr.reduce((sum, w) => sum + w.length, 0) || 1;

    let cursor = line.start;
    const words = wordsArr.map((w) => {
      const wordDuration = (w.length / totalChars) * duration;
      const timing = { word: w, start: cursor, end: cursor + wordDuration };
      cursor += wordDuration;
      return timing;
    });

    return { start: line.start, words, hasWordTimings: false };
  });
}
```

## File 2: `hooks/useLyricSync.js`

```js
import { useEffect, useRef, useState } from 'react';

export function useLyricSync(soundRef, lyricLines) {
  const [activeLineIndex, setActiveLineIndex] = useState(0);
  const [activeWordIndex, setActiveWordIndex] = useState(-1);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!soundRef.current || !lyricLines?.length) return;

    const loop = () => {
      const currentTime = soundRef.current.seek() || 0;

      let lineIdx = lyricLines.findIndex((line, i) => {
        const next = lyricLines[i + 1];
        return currentTime >= line.start && (!next || currentTime < next.start);
      });
      if (lineIdx === -1) lineIdx = 0;

      const line = lyricLines[lineIdx];
      const wordIdx = line.words.findIndex((w) => currentTime >= w.start && currentTime < w.end);

      setActiveLineIndex(lineIdx);
      setActiveWordIndex(wordIdx);

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [soundRef, lyricLines]);

  return { activeLineIndex, activeWordIndex };
}
```

## File 3: `components/SyncedLyrics.jsx`

```jsx
import { motion } from 'framer-motion';
import { useLyricSync } from '../hooks/useLyricSync';

export default function SyncedLyrics({ soundRef, lyricLines }) {
  const { activeLineIndex, activeWordIndex } = useLyricSync(soundRef, lyricLines);

  return (
    <div className="synced-lyrics">
      {lyricLines.map((line, lineIdx) => (
        <p key={lineIdx} className={lineIdx === activeLineIndex ? 'active-line' : ''}>
          {line.words.map((w, wordIdx) => {
            const isActive = lineIdx === activeLineIndex && wordIdx === activeWordIndex;
            const isPast = lineIdx === activeLineIndex && wordIdx < activeWordIndex;
            return (
              <motion.span
                key={wordIdx}
                animate={{
                  opacity: isActive ? 1 : isPast ? 0.6 : 0.35,
                  scale: isActive ? 1.06 : 1,
                }}
                transition={{ duration: 0.12 }}
                style={{ display: 'inline-block', marginRight: 4 }}
              >
                {w.word}
              </motion.span>
            );
          })}
        </p>
      ))}
    </div>
  );
}
```

## Wiring into the existing lrclib.net fetch

```js
import { parseEnhancedLRC, estimateWordTimings } from './utils/lyricsParser';

const raw = await fetchLyricsFromLrclib(trackId); // existing call
const hasEnhanced = raw.includes('<');
const lyricLines = hasEnhanced
  ? parseEnhancedLRC(raw)
  : estimateWordTimings(parseLineLevelLRC(raw)); // existing line-level parser feeds this
```

`soundRef` must point to the `Howl` instance already used for playback in AstroTune.

## Optional enhancement: GSAP fill-sweep effect
For the gradient-fill-through-word effect (Spotify's signature visual), replace the Framer Motion opacity toggle with a GSAP tween per active word: animate `background-position` or `clip-path` on a gradient text span, timed against `word.start`/`word.end` using a calculated duration rather than per-frame polling for that specific word.

## Known limitations / follow-ups
- Estimated word timing (fallback path) is an approximation — character-weighted, not phoneme-accurate.
- Even enhanced LRC can drift depending on audio encoding/trimming; a manual offset control (`currentTime + offsetMs / 1000`) is recommended.
- rAF polling checks only the active line's word array each frame, so performance stays lightweight regardless of song length.
- Gracefully fall back to unsynced scrollable text if a track has no lyrics or only plain (non-synced) lyrics from lrclib.net.
