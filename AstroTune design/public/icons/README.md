# App icons — replace before store release

`manifest.webmanifest` references:
- icon-192.png (192x192)
- icon-512.png (512x512 maskable)
- icon-180.png (180x180 apple-touch-icon)

`icon.svg` here is a placeholder (orange ring on #0E0E10).
Export PNGs from it at the sizes above into this folder.
After `npx cap add android`, also place adaptive icons via
Android Studio (mipmap-anydpi-v26) — Capacitor docs cover this.
