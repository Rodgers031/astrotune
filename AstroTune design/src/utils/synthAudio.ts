import type { Track } from '../types/music';

// ---------------------------------------------------------------------------
// Types & Constants
// ---------------------------------------------------------------------------

type WaveType = 'sine' | 'triangle' | 'square' | 'sawtooth';

const SAMPLE_RATE = 44100;

const SCALES: Record<string, number[]> = {
  majorPent: [0, 2, 4, 7, 9],
  minorPent: [0, 3, 5, 7, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mtof(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}

function noteInScale(root: number, scale: number[], degree: number, octaveOffset = 0): number {
  const len = scale.length;
  const idx = ((degree % len) + len) % len;
  const oct = Math.floor(degree / len);
  return root + scale[idx] + (oct + octaveOffset) * 12;
}

// ---------------------------------------------------------------------------
// WAV encoding (16-bit mono)
// ---------------------------------------------------------------------------

function audioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = buffer.numberOfChannels;
  const length = buffer.length;
  const data = buffer.getChannelData(0);
  const byteRate = SAMPLE_RATE * 2;
  const dataLen = length * 2;
  const totalLen = 44 + dataLen;
  const buf = new ArrayBuffer(totalLen);
  const dv = new DataView(buf);

  const w = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) dv.setUint8(offset + i, str.charCodeAt(i));
  };
  w(0, 'RIFF');
  dv.setUint32(4, totalLen - 8, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, numChannels, true);
  dv.setUint32(24, SAMPLE_RATE, true);
  dv.setUint32(28, byteRate, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  w(36, 'data');
  dv.setUint32(40, dataLen, true);

  let off = 44;
  for (let i = 0; i < length; i++) {
    const s = Math.max(-1, Math.min(1, data[i]));
    dv.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    off += 2;
  }
  return buf;
}

// ---------------------------------------------------------------------------
// Track configuration — each gets a unique musical identity
// ---------------------------------------------------------------------------

interface TrackParams {
  waveform: WaveType;
  bpm: number;
  root: number;
  scale: number[];
  bassStyle: 'rootFifth' | 'pedal' | 'walking' | 'arpeggio';
  melodyStyle: 'simple' | 'arpeggio' | 'syncopated' | 'wide' | 'descending' | 'pentUp' | 'pentDown';
  density: number;     // 0-1, how many melody notes fill the space
  patternBars: number;
}

function getTrackParams(track: Track): TrackParams {
  const id = track.id;
  switch (id) {
    case 't1': return { waveform: 'triangle', bpm: 90, root: 60, scale: SCALES.majorPent,   bassStyle: 'rootFifth', melodyStyle: 'simple',    density: 0.6, patternBars: 4 };
    case 't2': return { waveform: 'sine',     bpm: 70, root: 62, scale: SCALES.minorPent,   bassStyle: 'pedal',    melodyStyle: 'wide',     density: 0.4, patternBars: 4 };
    case 't3': return { waveform: 'triangle', bpm: 100, root: 63, scale: SCALES.major,      bassStyle: 'rootFifth', melodyStyle: 'arpeggio', density: 0.7, patternBars: 4 };
    case 't4': return { waveform: 'sawtooth', bpm: 110, root: 66, scale: SCALES.naturalMinor,bassStyle:'arpeggio',  melodyStyle: 'syncopated',density:0.7, patternBars: 4 };
    case 't5': return { waveform: 'sine',     bpm: 80,  root: 67, scale: SCALES.majorPent,   bassStyle: 'rootFifth', melodyStyle: 'simple',    density: 0.5, patternBars: 4 };
    case 't6': return { waveform: 'triangle', bpm: 95,  root: 69, scale: SCALES.major,      bassStyle: 'rootFifth', melodyStyle: 'wide',     density: 0.5, patternBars: 4 };
    case 't7': return { waveform: 'sine',     bpm: 65,  root: 70, scale: SCALES.naturalMinor,bassStyle: 'pedal',    melodyStyle: 'descending',density:0.4, patternBars: 4 };
    case 't8': return { waveform: 'square',   bpm: 120, root: 72, scale: SCALES.mixolydian, bassStyle: 'arpeggio',  melodyStyle: 'pentUp',   density: 0.8, patternBars: 4 };
    case 't9': return { waveform: 'sawtooth', bpm: 130, root: 74, scale: SCALES.harmonicMinor,bassStyle:'arpeggio', melodyStyle:'syncopated',density:0.8, patternBars: 4 };
    case 't10':return { waveform: 'sine',     bpm: 85,  root: 64, scale: SCALES.minorPent,   bassStyle: 'pedal',    melodyStyle: 'pentDown', density: 0.4, patternBars: 4 };
    case 't11':return { waveform: 'triangle', bpm: 115, root: 65, scale: SCALES.lydian,     bassStyle: 'rootFifth', melodyStyle: 'arpeggio', density: 0.7, patternBars: 4 };
    case 't12':return { waveform: 'sine',     bpm: 72,  root: 67, scale: SCALES.minorPent,   bassStyle: 'pedal',    melodyStyle: 'simple',    density: 0.35, patternBars: 4 };
    default:   return { waveform: 'sine',     bpm: 90,  root: 60, scale: SCALES.majorPent,   bassStyle: 'rootFifth', melodyStyle: 'simple',    density: 0.5, patternBars: 4 };
  }
}

// ---------------------------------------------------------------------------
// Note-event generators
// ---------------------------------------------------------------------------

interface NoteEvent {
  time: number;
  frequency: number;
  duration: number;
  velocity: number;
}

/** Compute the total loop duration in seconds */
function loopDurationSec(params: TrackParams): number {
  return (params.patternBars * 4 * 60) / params.bpm;
}

function generateEvents(params: TrackParams): NoteEvent[] {
  const { root, scale, bpm, bassStyle, melodyStyle, density, patternBars } = params;
  const totalBeats = patternBars * 4;          // quarter-note beats
  const beatSec = 60 / bpm;
  const events: NoteEvent[] = [];

  // ---- Bass line ----
  const bassInterval = bassStyle === 'pedal' ? 4 : 2; // beats between bass notes
  for (let beat = 0; beat < totalBeats; beat += bassInterval) {
    let degree: number;
    switch (bassStyle) {
      case 'rootFifth': degree = beat % 4 === 0 ? 0 : 3; break;
      case 'pedal':     degree = 0; break;
      case 'walking':   degree = [0, 7, 3, 5][beat % 4]; break;
      case 'arpeggio':  degree = [0, 2, 4, 3][beat % 4]; break;
      default:          degree = 0;
    }
    const freq = mtof(noteInScale(root, scale, degree, -1)); // bass octave
    const dur = Math.min(bassInterval * 0.9, beatSec * bassInterval * 0.9);
    events.push({ time: beat * beatSec, frequency: freq, duration: dur, velocity: 0.25 });
  }

  // ---- Melody line ----
  // 16th-note grid spacing
  const spacing = 0.25; // quarter note = 4 sixteenths
  const totalSlots = totalBeats / spacing; // e.g. 64 for 4 bars
  const threshold = density; // probability a slot gets a note

  // Melody sequence generators (return scale degree)
  const seqSimple      = [0, 2, 4, 3, 4, 2, 1, 0];
  const seqArpeggio    = [0, 2, 4, 7, 4, 2, 0, 2, 4, 7, 9, 7, 4, 2, 0, 2];
  const seqWide        = [0, 7, 4, 9, 3, 7, 1, 4, 0, 7, 4, 9, 3, 7, 2, 4];
  const seqSyncopated  = [3, 4, 0, 1, 4, 3, 2, 0, 3, 4, 0, 1, 4, 3, 7, 0];
  const seqDescending  = [7, 6, 5, 4, 3, 2, 1, 0, 7, 6, 5, 4, 3, 2, 1, 0];
  const seqPentUp      = [0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1];
  const seqPentDown    = [4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3];

  let seq: number[];
  let octaveOffset: number;
  switch (melodyStyle) {
    case 'simple':     seq = seqSimple; octaveOffset = 1; break;
    case 'arpeggio':   seq = seqArpeggio; octaveOffset = 1; break;
    case 'syncopated': seq = seqSyncopated; octaveOffset = 1; break;
    case 'wide':       seq = seqWide; octaveOffset = 1; break;
    case 'descending': seq = seqDescending; octaveOffset = 1; break;
    case 'pentUp':     seq = seqPentUp; octaveOffset = 2; break;
    case 'pentDown':   seq = seqPentDown; octaveOffset = 2; break;
    default:           seq = seqSimple; octaveOffset = 1; break;
  }

  // Map 16th slots to actual melody notes (skip some based on density)
  for (let slot = 0; slot < totalSlots; slot++) {
    // Use a deterministic hash to decide if this slot gets a note
    // This ensures every track sounds the same every time
    const hash = Math.sin(root * (slot + 1) * 7.3 + bpm * 0.17);
    const shouldPlay = Math.abs(hash) < (threshold * 2 - 0.3);
    if (!shouldPlay) continue;

    const degree = seq[slot % seq.length];
    // Slight velocity variation for expressiveness
    const vel = 0.12 + 0.10 * (Math.abs(Math.sin(degree * 3.7 + slot * 1.3)));

    const freq = mtof(noteInScale(root, scale, degree, octaveOffset));
    const time = slot * spacing * beatSec;
    const dur = spacing * beatSec * 0.85;
    events.push({ time, frequency: freq, duration: dur, velocity: vel });
  }

  // ---- Pad drones (for ambient tracks - sine/triangle only) ----
  if (params.waveform === 'sine' || params.waveform === 'triangle') {
    const padDensity = params.bpm < 80 ? 1 : 0;
    if (padDensity > 0) {
      for (let beat = 0; beat < totalBeats; beat += 4) {
        const chordDegrees = [0, 2, 4]; // root, third, fifth
        for (const d of chordDegrees) {
          const freq = mtof(noteInScale(root, scale, d, -1)); // lower octave for pad
          const time = beat * beatSec;
          events.push({
            time,
            frequency: freq,
            duration: beatSec * 3.8,
            velocity: 0.06,
          });
        }
      }
    }
  }

  // Sort events by time
  events.sort((a, b) => a.time - b.time);
  return events;
}

// ---------------------------------------------------------------------------
// Offline rendering
// ---------------------------------------------------------------------------

function scheduleEvents(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  events: NoteEvent[],
  waveform: WaveType,
): void {
  const vol = 0.4;
  for (const evt of events) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = waveform;
    osc.frequency.value = evt.frequency;

    const a = Math.min(0.005, evt.duration * 0.15);
    const r = Math.min(0.015, evt.duration * 0.2);
    gain.gain.setValueAtTime(0, evt.time);
    gain.gain.linearRampToValueAtTime(evt.velocity * vol, evt.time + a);
    gain.gain.setValueAtTime(evt.velocity * vol, evt.time + evt.duration - r);
    gain.gain.linearRampToValueAtTime(0, evt.time + evt.duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(evt.time);
    osc.stop(evt.time + evt.duration + 0.01);
  }
}

async function renderTrack(track: Track): Promise<string> {
  const params = getTrackParams(track);
  const totalDuration = loopDurationSec(params);

  // Use a reasonable loop length — at least 8 seconds for short patterns
  const renderDuration = Math.max(totalDuration, 8);

  const ctx = new OfflineAudioContext(1, Math.ceil(SAMPLE_RATE * renderDuration), SAMPLE_RATE);

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.75;
  masterGain.connect(ctx.destination);

  const events = generateEvents(params);
  scheduleEvents(ctx, masterGain, events, params.waveform);

  // Add a touch of reverb via convolution with a short delay line
  // This creates a simple "room" feel
  // We do this by adding a delayed copy of the signal with reduced volume
  // (Simplified approach — use a feedback delay network)
  const delayGain = ctx.createGain();
  delayGain.gain.value = 0.15;
  const delay = ctx.createDelay(0.1);
  delay.delayTime.value = 0.045;
  masterGain.connect(delay);
  delay.connect(delayGain);
  delayGain.connect(ctx.destination);

  const buffer = await ctx.startRendering();

  // Apply fade in/out at loop boundaries to prevent clicks
  const channelData = buffer.getChannelData(0);
  const fadeLen = Math.min(Math.floor(SAMPLE_RATE * 0.008), buffer.length / 2);
  for (let i = 0; i < fadeLen; i++) {
    const t = i / fadeLen;
    channelData[i] *= t;
    channelData[buffer.length - 1 - i] *= t;
  }

  const wav = audioBufferToWav(buffer);
  const blob = new Blob([wav], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

// ---------------------------------------------------------------------------
// Cached access
// ---------------------------------------------------------------------------

const audioCache = new Map<string, string>();
const pendingCache = new Map<string, Promise<string>>();

/**
 * Returns a Blob URL for the given track's generated synth audio.
 * Generation is lazy — first call triggers it, subsequent calls return cached.
 */
export function getAudioUrl(track: Track): Promise<string> {
  const cached = audioCache.get(track.id);
  if (cached) return Promise.resolve(cached);

  const pending = pendingCache.get(track.id);
  if (pending) return pending;

  const promise = renderTrack(track).then((url) => {
    audioCache.set(track.id, url);
    return url;
  }).finally(() => {
    if (pendingCache.get(track.id) === promise) pendingCache.delete(track.id);
  });
  pendingCache.set(track.id, promise);
  return promise;
}

/** Kick off preloading for all tracks in background */
export function preloadAll(tracks: Track[]): void {
  for (const track of tracks) {
    getAudioUrl(track).catch(() => {
      /* background preload — swallow errors */
    });
  }
}

/** Release all generated URLs to free memory */
export function releaseAll(): void {
  for (const url of audioCache.values()) {
    URL.revokeObjectURL(url);
  }
  audioCache.clear();
  pendingCache.clear();
}
