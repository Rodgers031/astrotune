import { registerPlugin, type Plugin, type PluginListenerHandle } from '@capacitor/core';
import { isNative } from './native';

/**
 * Bridge to the native MediaPlayback plugin: a foreground media service
 * that keeps the WebView audio playing when the app is backgrounded or
 * the screen is off, and shows prev / play-pause / next controls in the
 * notification panel and on the lock screen.
 *
 * JS -> native: updateState() / stop() / requestNotificationPermission()
 * Native -> JS: 'mediaAction' events ({ action, positionMs }) for
 * togglePlay | next | previous | seek | stop.
 *
 * On web every function is a safe no-op.
 */

export type MediaState = {
  title: string;
  artist: string;
  album: string;
  isPlaying: boolean;
  durationMs: number;
  positionMs: number;
};

export type MediaActionEvent = {
  action: string;
  positionMs?: number;
};

type MediaPlaybackPluginMethods = {
  updateState(state: MediaState): Promise<void>;
  stop(): Promise<void>;
  requestNotificationPermission(): Promise<{ notifications: string }>;
};

const webFallback: MediaPlaybackPluginMethods = {
  async updateState() {
    // no-op on web
  },
  async stop() {
    // no-op on web
  },
  async requestNotificationPermission() {
    return { notifications: 'granted' };
  },
};

const MediaPlayback = registerPlugin<MediaPlaybackPluginMethods>('MediaPlayback', {
  web: webFallback,
});

/** Tell the notification/lock-screen controls what is playing now. */
export async function updateMediaState(state: MediaState): Promise<void> {
  if (!isNative) return;
  try {
    await MediaPlayback.updateState(state);
  } catch (err) {
    console.warn('[AstroTune] media state update failed:', err);
  }
}

/** Remove the notification and stop the foreground service. */
export async function stopMediaState(): Promise<void> {
  if (!isNative) return;
  try {
    await MediaPlayback.stop();
  } catch (err) {
    console.warn('[AstroTune] media stop failed:', err);
  }
}

/**
 * Ask for POST_NOTIFICATIONS on Android 13+ so the media controls are
 * actually visible. Without it playback still works, but the
 * notification stays hidden. Safe no-op on web / older Android.
 */
export async function ensureNotificationPermission(): Promise<void> {
  if (!isNative) return;
  try {
    await MediaPlayback.requestNotificationPermission();
  } catch (err) {
    console.warn('[AstroTune] notification permission request failed:', err);
  }
}

/**
 * Listen for taps on the notification / lock-screen buttons.
 * Returns a cleanup function that removes the listener.
 */
export function addMediaActionListener(
  callback: (event: MediaActionEvent) => void,
): () => void {
  if (!isNative) return () => undefined;
  let handle: PluginListenerHandle | null = null;
  let removed = false;
  (MediaPlayback as MediaPlaybackPluginMethods & Plugin)
    .addListener('mediaAction', callback)
    .then((listenerHandle) => {
      handle = listenerHandle;
      if (removed) void handle.remove().catch(() => undefined);
    })
    .catch(() => undefined);
  return () => {
    removed = true;
    const current = handle;
    handle = null;
    if (current) void current.remove().catch(() => undefined);
  };
}
