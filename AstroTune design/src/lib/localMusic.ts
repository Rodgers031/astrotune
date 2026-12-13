import { registerPlugin } from '@capacitor/core';
import { isNative } from './native';

/**
 * Bridge to the native LocalMusic plugin (MediaStore scanner).
 * Registered at module scope; on web the fallback implementation is used
 * and scanDeviceMusic() short-circuits because isNative is false.
 */

type PermissionState = 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale';

type PermissionResult = {
  permissions: Record<string, PermissionState>;
};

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
};

type LocalMusicPlugin = {
  checkPermissions(options?: { alias: string }): Promise<PermissionResult>;
  requestPermissions(options?: { alias: string }): Promise<PermissionResult>;
  scan(): Promise<{ tracks: DeviceTrack[] }>;
};

const webFallback: LocalMusicPlugin = {
  async checkPermissions() {
    return { permissions: {} };
  },
  async requestPermissions() {
    return { permissions: {} };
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

function granted(result: PermissionResult, alias: string): boolean {
  return result.permissions?.[alias] === 'granted';
}

/**
 * Ask for music access, then scan MediaStore.
 * Two aliases (audio = READ_MEDIA_AUDIO on API 33+, storage =
 * READ_EXTERNAL_STORAGE below) are requested sequentially: on any given
 * Android version exactly one of them shows the system prompt and the
 * other auto-denies silently, so the user sees a single prompt.
 * Returns [] on web, when permission is denied, or on any error —
 * callers can treat that as "no device songs".
 */
export async function scanDeviceMusic(): Promise<DeviceTrack[]> {
  if (!isNative) return [];
  try {
    let hasAudio = granted(await LocalMusic.checkPermissions({ alias: 'audio' }), 'audio');
    let hasStorage = granted(await LocalMusic.checkPermissions({ alias: 'storage' }), 'storage');
    if (!hasAudio) {
      hasAudio = granted(await LocalMusic.requestPermissions({ alias: 'audio' }), 'audio');
    }
    if (!hasStorage) {
      hasStorage = granted(await LocalMusic.requestPermissions({ alias: 'storage' }), 'storage');
    }
    if (!hasAudio && !hasStorage) return [];
    const { tracks } = await LocalMusic.scan();
    return tracks ?? [];
  } catch {
    return [];
  }
}
