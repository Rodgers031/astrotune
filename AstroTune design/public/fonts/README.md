# Self-host Poppins before store release (offline APK)

The app currently loads Poppins from Google Fonts (`src/index.css` @import).
That works online, but inside an offline APK the @import fails and text falls
back to system-ui (by design — see font stack in index.css).

Before you ship to Play Store:

1. Download woff2 files (latin 400/500/600/700) from Google Fonts
   (https://fonts.google.com/specimen/Poppins) into this folder as:
   - poppins-400.woff2, poppins-500.woff2, poppins-600.woff2, poppins-700.woff2
2. Add to `src/index.css` (below the Tailwind imports):
   ```css
   @font-face { font-family: 'Poppins'; font-weight: 400; font-display: swap;
     src: url('/fonts/poppins-400.woff2') format('woff2'); }
   /* ... repeat 500/600/700 ... */
   ```
3. Remove the Google Fonts @import line.
4. Files in `public/fonts/` are copied to `dist/fonts/` and bundled into the APK.
