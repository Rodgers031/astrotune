import { Capacitor } from '@capacitor/core';

/** True when running inside the Capacitor Android WebView (APK). */
export const isNative = Capacitor.isNativePlatform();

/** Fire a light haptic on native, no-op on web. */
export async function tapHaptic() {
  if (!isNative) return;
  try {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // haptics unavailable (web / missing plugin) — ignore
  }
}

/**
 * Wire Android hardware back button + immersive status bar.
 * Call once from index.tsx. Safe no-op on web.
 */
export async function initNative() {
  if (!isNative) return;
  try {
    const { App } = await import('@capacitor/app');
    App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) window.history.back();
      else App.exitApp();
    });
  } catch {
    // @capacitor/app not installed yet — ignore until `npm install`
  }
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#0A0A0C' });
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    // status-bar plugin missing — ignore
  }
  await initLiveUpdates();
}

/**
 * Capgo live updates (web-layer OTA only): confirm this bundle works so
 * Capgo does not roll it back, and log update lifecycle events.
 * Native/plugin changes still need a new APK (see UpdateBanner).
 * Safe no-op on web and when the plugin/account is not configured yet.
 */
export async function initLiveUpdates() {
  if (!isNative) return;
  try {
    const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
    CapacitorUpdater.addListener('updaterEvent', (event) => {
      if (event.type === 'downloadComplete' || event.type === 'updateAvailable') {
        console.info(`[AstroTune] live update: ${event.type}`);
      }
    }).catch(() => undefined);
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // Capgo not configured (no account/token yet) — ignore, APK path still works
  }
}
