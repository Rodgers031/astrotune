import { registerPlugin } from '@capacitor/core';
import { isNative } from './native';

/**
 * Bridge to the native LocalMusic plugin (MediaStore scanner).
 * Registered at module scope; on web the fallback implementation is used
 * and scanDeviceMusicDetailed() short-circuits because isNative is false.
 */

type PermissionState = 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale';

export type DeviceTrack = {
  id: number;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  year: number;
  mime: string;
  uri: string;
  path: string;
  url: string;
  /** Album art as a small JPEG data URL, when the file has embedded art. */
  art?: string;
};

type LocalMusicPlugin = {
  // Capacitor 6 built-ins resolve a FLAT alias -> state map (not wrapped
  // in { permissions: ... }), and requestPermissions expects
  // { permissions: ['audio'] } -- an array of aliases, not a singular alias.
  checkPermissions(): Promise<Record<string, PermissionState>>;
  requestPermissions(options: { permissions: string[] }): Promise<Record<string, PermissionState>>;
  scan(): Promise<{ tracks: DeviceTrack[] }>;
};

const webFallback: LocalMusicPlugin = {
  async checkPermissions() {
    return {};
  },
  async requestPermissions() {
    return {};
  },
  async scan() {
    return { tracks: [] };
  },
};

const LocalMusic = registerPlugin<LocalMusicPlugin>('LocalMusic', {
  web: webFallback,
});

/** Map a MediaStore MIME type to a Howler-friendly format hint. */
export function audioFormatFromMime(mime: string): string | undefined {
  const m = (mime || '').toLowerCase();
  if (m.includes('mpeg') || m.includes('mp3')) return 'mp3';
  if (m.includes('ogg') || m.includes('oga')) return 'ogg';
  if (m.includes('wav')) return 'wav';
  if (m.includes('flac')) return 'flac';
  if (m.includes('mp4') || m.includes('m4a') || m.includes('aac')) return 'm4a';
  return undefined;
}

/**
 * Read an alias state from a permission result, tolerating both the flat
 * map Capacitor 6 actually returns and the older wrapped { permissions }
 * shape, so a state lookup can never silently fail on format alone.
 */
function stateOf(result: unknown, alias: string): string | undefined {
  if (!result || typeof result !== 'object') return undefined;
  const record = result as Record<string, unknown>;
  const map = (record.permissions && typeof record.permissions === 'object'
    ? (record.permissions as Record<string, unknown>)
    : record);
  const value = map[alias];
  return typeof value === 'string' ? value : undefined;
}

function granted(result: unknown, alias: string): boolean {
  return stateOf(result, alias) === 'granted';
}

export type ScanResult =
  | { status: 'ok'; tracks: DeviceTrack[] }
  | { status: 'unsupported' }
  | { status: 'denied' }
  | { status: 'error'; message: string };

/**
 * Ask for music access, then scan MediaStore, reporting WHY it failed
 * instead of silently returning nothing.
 * Two aliases (audio = READ_MEDIA_AUDIO on API 33+, storage =
 * READ_EXTERNAL_STORAGE below) are requested sequentially as arrays:
 * on any given Android version exactly one shows the system prompt and
 * the other auto-denies silently, so the user sees a single prompt.
 */
export async function scanDeviceMusicDetailed(): Promise<ScanResult> {
  if (!isNative) return { status: 'unsupported' };
  // One permission request can REJECT on a given Android version (e.g.
  // the storage alias is absent from the manifest on API 33+), even when
  // the other alias was granted. Handle each request separately so a
  // single rejection never aborts the whole scan.
  const safeGranted = async (call: Promise<unknown>, alias: string): Promise<boolean> => {
    try {
      return granted(await call, alias);
    } catch (err) {
      const m = err instanceof Error ? err.message : String((err as { message?: unknown })?.message ?? err);
      console.warn(`[AstroTune] ${alias} permission check failed:`, m);
      return false;
    }
  };
  try {
    let hasAudio = await safeGranted(LocalMusic.checkPermissions(), 'audio');
    let hasStorage = await safeGranted(LocalMusic.checkPermissions(), 'storage');
    if (!hasAudio) {
      hasAudio = await safeGranted(LocalMusic.requestPermissions({ permissions: ['audio'] }), 'audio');
    }
    if (!hasStorage) {
      hasStorage = await safeGranted(LocalMusic.requestPermissions({ permissions: ['storage'] }), 'storage');
    }
    if (!hasAudio && !hasStorage) {
      console.warn('[AstroTune] music permission denied — phone songs not scanned');
      return { status: 'denied' };
    }
    const { tracks } = await LocalMusic.scan();
    console.log(`[AstroTune] phone scan found ${tracks?.length ?? 0} songs`);
    return { status: 'ok', tracks: tracks ?? [] };
  } catch (err) {
    const message = err instanceof Error ? err.message : String((err as { message?: unknown })?.message ?? err);
    console.warn('[AstroTune] phone scan failed:', message);
    return { status: 'error', message };
  }
}
