# AstroTune — Project State

## What This Is
A dark + orange liquid-glass music player web app (Vite + React + TypeScript + Tailwind). Design mockup at `AstroTune design/`. Build kit at the root markdown file.

## Current State (2026-07-22)

### What's Done
- **Real audio playback** — Howler.js plays real files only: songs scanned from the phone (native MediaStore plugin) or picked with "Add music". The library starts empty; no bundled, mock or synth audio remains.
- **All pages:** Home, Browse, Library, Moods, Mood Detail, Now Playing, Album, Playlist, Search, Settings
- **Player context:** Full state management (play/pause, seek, next/prev, shuffle, repeat, queue, favorites, moods, settings, recently played)
- **Browse tab:** Replaced Stream tab. Inline search (filters by title/artist/album), recently played section (horizontal scroll, last 10), curated playlists section. Search-as-you-type with clear button and empty state.
- **Recently played:** Tracks last 10 played tracks in PlayerContext, deduplicated, most-recent-first. Exposed via `recentlyPlayed` on context.
- **Streaming removed:** Deleted Jamendo API service (`jamendoApi.ts`), StreamPage, `.env` (was VITE_JAMENDO_CLIENT_ID). Removed 10 mock streaming tracks (st1-st10). Stripped `source`, `onlineBadge`, `audioUrl` from Track type. Removed `playExternalTrack`, all streaming code branches (html5, mp3, isStream) from PlayerContext. All 12 remaining tracks use synth WAV with loop wrapping.
- **AnimatePresence fix:** Changed `mode="wait"` to `mode="popLayout"` in AppShell to prevent blank screen when navigating back from Now Playing page.
- **Mini-player:** Persistent glass bar with live waveform animation, orange glow pulse, progress tracking
- **Bottom nav:** 5 tabs (Home, Browse, Library, Moods, Settings) with orange active pill, liquid glass. Browse uses CompassIcon.
- **Mobile responsive:** Fixed scrolling on small screens, toggle visibility, safe area padding
- **Settings toggles:** Redesigned with Uiverse.io pattern (51x31 track, 27px thumb, calc-based positioning, AstroTune orange accent)
- **Queue/Lyrics sheets:** Fixed height using 85vh with dvh fallback, flex layout, safe area padding
- **UI polish:** Framer Motion page transitions, staggered list entrances, hover scale effects, vinyl spin on Now Playing, GSAP smooth rotation, glass micro-interactions, orange glow hover states
- **Liquid glass enhancements:** glass-liquid, glass-frost, glass-nav, glass-button-liquid CSS classes with radial gradient overlays
- **Accessibility:** aria-labels, focus-visible rings, tap targets >=44px, reduced-motion support throughout

### Dev Server
`http://localhost:5174/` (or LAN IP for phone testing, or check terminal output for the actual port if 5173/5174 are in use). Double-click `AstroTune design/start-dev.bat` to launch, or run:
```powershell
cd "AstroTune design"
npx vite --host
```
```powershell
cd "AstroTune design"
npx vite --host
```

## Design Tokens
- bg: #0E0E10 | surface: #1A1A1D | surface-2: #242428
- accent: #F4631E (orange)
- text: #FFFFFF | text-muted: #9A9AA0 | hairline: #242428
- glass: rgba(36,36,40,.82) + 24px blur + 1px rgba(255,255,255,.18) border
- Font: Poppins (via Google Fonts)

## Tech Stack
Vite 5, React 18, TypeScript, Tailwind CSS 3, Framer Motion, Howler.js, GSAP, Lucide Icons, Jamendo API

## What's Next / Left To Do
- [ ] Add local persistence for favorites/moods/playlists/recently-played (localStorage or IndexedDB)
- [ ] Build as Expo React Native app (per the build kit master prompt)
- [ ] Home-screen Android widget (optional final phase)
- [ ] Settings > Library (rescan, included folders)
- [ ] Settings > Manage moods (rename/merge/delete)


## PWA Requirements (for Vercel hosting)

### Core Requirements (non-negotiable)
1. HTTPS — required for service worker + install prompt (Vercel provides free)
2. Web App Manifest (manifest.json)
3. Registered Service Worker
4. Engagement heuristic met before install prompt fires (some user interaction)

### manifest.json must include
- name, short_name, description
- start_url (usually "/")
- display: "standalone" | "fullscreen" | "minimal-ui"
- background_color, theme_color
- icons: minimum 512x512 PNG (Chrome's true minimum), include 192x192 too
- maskable icon variant recommended
- DO NOT set prefer_related_applications: true (suppresses install prompt)
- Linked in index.html: `<link rel="manifest" href="/manifest.json">`

### Service Worker
- Register via vite-plugin-pwa or manual registration
- Choose caching strategy: CacheFirst (static assets), NetworkFirst (API data), or StaleWhileRevalidate
- Implement update strategy: skipWaiting + clientsClaim OR prompt-user-to-refresh
- Must control the page on first load (check in DevTools)

### Icons
- 512x512 (required), 192x192 (recommended)
- apple-touch-icon 180x180 (iOS home screen)
- Standard favicon set

### Offline
- Cached fallback page/route for total network failure

### Meta Tags
- `<meta name="viewport" content="width=device-width, initial-scale=1">`
- apple-mobile-web-app-capable
- apple-mobile-web-app-status-bar-style
- apple-mobile-web-app-title
(iOS 26 defaults home-screen sites to web-app mode — these matter more now)

### vercel.json
- SPA rewrite: all routes → index.html
- Cache-Control: no-cache on sw.js, long-cache on static assets

### Verification
- Chrome DevTools → Application → Manifest (no red errors)
- Lighthouse PWA audit category is DEPRECATED — use DevTools manifest panel instead

## Recent Changes (2026-12-13)
- **All mock data removed**: deleted `src/data/mockData.ts` (12 demo tracks, derived albums/playlists/recent searches), `src/utils/synthAudio.ts`, `public/music/*.mp3` (~40 MB), `PlaylistPage` + `/playlist/:id` route, unused `LiquidGlassCard` and `src/lib/utils.ts`. Mood taxonomy lives in `src/data/moods.ts`.
- **Lyrics fix for phone songs**: Android MediaStore often reports `<unknown>` / "Unknown artist", which made every LRCLib lookup 404. `isKnownTag()` now drops placeholder artist/album tags, title-only lookups use `/search?q=`, and the strict `/get` step is skipped without a real artist.
- **Fixed**: importing/scanning into an empty library set `currentIndex` past the end (nothing selected); Library songs list memo missed `tracks` so new songs didn't show until re-sorting; `formatTime`/mini-player progress divided by zero durations; queue/now-playing/album/mood pages now have empty and not-found states. Settings shows real counts, a working Rescan, and only settings that do something.
- **Typecheck clean**: removed unused React imports, fixed GSAP effect return type and the liquid-glass variant typing (`npx tsc --noEmit -p tsconfig.json` passes; 37 tests pass).
- **Second bug pass (player + lyrics)**: a cached "no lyrics" answer blocked every retry (now `retryLyrics` forces a real re-query, with a "Search again" button); LRCLib 400s from missing album/duration aborted the whole lookup chain (now treated as a miss so `/search` still runs); title-only searches for songs with no artist tag could attach a different song's lyrics (results are now title- and duration-checked); replaying after the queue finished hung at the last second (`endHandledRef` was never cleared by play/retry); album links broke on tags containing `/` (`AC/DC Live`) — ids are now URL-safe via `src/utils/album.ts`; "Favorite album" now hearts every song in it and "Shuffle album" actually starts the album; removed unused `isLoading` state from the player context.
- **Third bug pass (state + touch)**: favourites, mood tags, settings and recently played now survive an app restart (`src/lib/storage.ts`, validated reads so a corrupt entry can't break launch). The seek bar only commits on release — writing `currentTime` on every pointer move made the audio stutter. Lyrics are cleared when a lookup starts, so a slow search can't show the previous song's words under a new title. `Artwork` remembers *which* source failed instead of a sticky flag (one broken image hid every later cover). Queue hides its delete button for a single-song queue; Mood Detail dropped its fake "Save" button and its shuffle now actually enables shuffle. Fixed a flaky import test that read the library before React committed it.
- **Fourth bug pass (more paths + leaks)**: placeholder album/artist tags from the phone (`<unknown>`, "Unknown artist") are grouped under one clean "Unknown" label everywhere (display, search, sorting, navigation — raw tags remain only in the lyrics lookup). Adding the same picked file twice is now a no-op (fingerprint dedupe before creating object URLs) and removing it from the queue frees the object URL instead of leaking one per removed file. Songs with unknown year/duration no longer display a fake year or `0:00`. Tapping a synced lyric in code mode now honours the sync offset. Corrupt persisted lyrics cache/offsets are ignored and re-fetched instead of trusted. Title-only lyrics lookups verify the duration too, so the wrong song's lyrics can't attach by title alone. The Library tab now reacts when Home navigates to it with a `view` tab. The lyrics force-retry flag is consumed at lookup start, so a retry on one song can't leak into the next song's lookup.

## Recent Changes (2026-07-20)
- **Jamendo API integration**: Created `src/services/jamendoApi.ts` with 4 API functions (tracks, search, artist, tag). Maps Jamendo responses to Track type with mood detection from tags. Configured `.env` with `VITE_JAMENDO_CLIENT_ID=[REDACTED]`. Added `src/vite-env.d.ts` for Vite client types.
- **Track type**: Added `audioUrl?: string` field for streaming source URLs.
- **PlayerContext**: Added `playExternalTrack()` to handle streaming tracks not in the queue. Dual-mode playback: synth tracks loop with wrap-detection, streaming tracks play full-length with direct seek. `handleTrackEnd` works for both modes.
- **StreamPage**: Replaced mock Jamendo tracks with real API data. Fetches 30 popular tracks from Jamendo on mount. "From Jamendo" section shows real tracks with artwork, artists, durations, and source badges. Graceful fallback to mock Audius-only when API unavailable. Uses `playExternalTrack` for streaming track playback.
- **Bug fix**: Fixed stale closure bug in `playExternalTrack` — now uses single functional `setQueue` updater instead of `setTimeout`.
- **Bug fix**: Fixed missing closing brace in `StreamPage` export function.
- **Cleanup**: Removed unused `searchJamendoTracks` import, `handlePlayJamendo` dead code, unused `jamendoError` state, unused `index` parameter, unused `React` import from StreamPage.

## MCP Servers
Gemini Vision MCP is configured at `~/.claude/.mcp.json`:
- Tool: `analyze_image(image_path, prompt, model)` — uses Gemini for image analysis
- Restart Claude Code to connect it
