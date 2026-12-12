import React, { useEffect, useState } from 'react';
import { isNative } from '../lib/native';

/**
 * APK checker (Option A): compares this build against version.json
 * published by GitHub Actions. Native-only, silent no-op when
 * VITE_UPDATE_URL is unset, offline, or no newer build exists.
 * Android never installs silently — tapping opens the APK download,
 * then the user taps Install (Android asks once for install permission).
 */
type UpdateInfo = {
  versionCode: number;
  versionName?: string;
  apkUrl: string;
};

const CURRENT_VERSION_CODE = Number(import.meta.env.VITE_VERSION_CODE ?? '1') || 1;
const UPDATE_URL = import.meta.env.VITE_UPDATE_URL as string | undefined;

export function UpdateBanner() {
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!isNative || !UPDATE_URL) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    fetch(UPDATE_URL, { signal: ctrl.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        let isSafeApkUrl = false;
        if (data && typeof data.apkUrl === 'string') {
          try {
            const url = new URL(data.apkUrl);
            isSafeApkUrl =
              url.protocol === 'https:' &&
              url.hostname === 'github.com' &&
              url.pathname.toLowerCase().endsWith('.apk');
          } catch {
            isSafeApkUrl = false;
          }
        }
        if (
          data &&
          isSafeApkUrl &&
          typeof data.versionCode === 'number' &&
          typeof data.apkUrl === 'string' &&
          data.versionCode > CURRENT_VERSION_CODE
        ) {
          setUpdate(data as UpdateInfo);
        }
      })
      .catch(() => undefined)
      .finally(() => clearTimeout(timer));
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, []);

  if (!update || dismissed) return null;

  const openApk = async () => {
    try {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url: update.apkUrl });
    } catch {
      window.open(update.apkUrl, '_blank');
    }
  };

  return (
    <div
      role="status"
      className="fixed inset-x-3 top-3 z-50 flex min-h-[44px] items-center gap-3 rounded-2xl border border-white/20 bg-[#1A1A1D]/90 px-4 py-3 shadow-lg backdrop-blur-xl"
    >
      <p className="flex-1 text-sm text-white">
        New version{update.versionName ? ` ${update.versionName}` : ''} ready
      </p>
      <button
        type="button"
        onClick={openApk}
        className="min-h-[44px] rounded-full bg-[#F4631E] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E]"
      >
        Download
      </button>
      <button
        type="button"
        aria-label="Dismiss update"
        onClick={() => setDismissed(true)}
        className="min-h-[44px] min-w-[44px] rounded-full text-lg text-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
      >
        ×
      </button>
    </div>
  );
}
