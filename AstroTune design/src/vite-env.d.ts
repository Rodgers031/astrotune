/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public URL of version.json published by GitHub Actions (APK checker). */
  readonly VITE_UPDATE_URL?: string;
  /** Numeric versionCode baked into this build (APK checker comparison). */
  readonly VITE_VERSION_CODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
