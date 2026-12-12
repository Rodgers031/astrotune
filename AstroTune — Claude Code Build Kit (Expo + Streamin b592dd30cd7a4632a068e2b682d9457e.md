# AstroTune — Claude Code Build Kit (Expo + Streaming)

<aside>
⚡

**This is your Claude Code hand-off.** Open an empty project folder, start Claude Code, and paste the **Master Build Prompt** below as your first message. It carries over the full AstroTune concept and the **dark + orange liquid-glass** design — but built as an **Expo (React Native + TypeScript)** app, now with a **hybrid model**: your offline local library **plus** a free online **Discover/Stream** tab (Audius + Jamendo). Setup, streaming APIs, and build tips are underneath.

</aside>

## Why Expo + Claude Code fits you

- **Light on your ~6 GB PC.** Use **EAS Build (cloud)** to compile the APK / dev build — no local Android SDK or heavy emulator required. Claude Code just edits a TypeScript repo.
- **Near-native power.** React Native + a few native modules gives you real background playback, lock-screen controls, and device audio scanning — things a plain PWA can't do.
- **Claude Code shines here.** A file-based TS/React repo is exactly the kind of codebase Claude Code iterates on well.
- **Free streaming, no licensing headaches.** Audius (no API key) and Jamendo (free key) stream full Creative-Commons / independent tracks. Mainstream top-40 still can't be streamed legally for free — that's fine for a personal app.

## The hybrid model (important)

AstroTune keeps its **offline local player** as the core, and adds an **online layer** that is clearly separated:

- **Local** — device files via MediaStore/expo-media-library. Works with no internet. This is the heart of the app.
- **Stream** — a Discover tab powered by **Audius** + **Jamendo**. Requires internet; clearly labeled so it never masquerades as your offline library.
- Moods, favorites, playlists, and play counts work across **both** local and streamed tracks (unified track model in the DB).

## How to use this

1. Create an empty folder for the project and open it in your terminal.
2. Start **Claude Code** in that folder.
3. Paste the **entire** Master Build Prompt below as your first message.
4. Let it scaffold the Expo app, then build in the layers it lists — **one phase at a time**.
5. Because playback + library scanning need native modules, you'll run a **development build** (EAS or local prebuild), not plain Expo Go. See *Running it* below.

> Tip: iterate in small steps. If a generation gets buggy, ask Claude Code to fix just the next phase rather than regenerating everything.
> 

---

## ✅ Recommended stack (Expo)

| Piece | Use | Why |
| --- | --- | --- |
| Framework | **Expo (SDK 52+) + TypeScript** | Managed RN with cloud builds; light on your PC |
| Navigation | **Expo Router** | File-based routing; clean tab + stack setup |
| Playback | **react-native-track-player** | Background + lock-screen/notification controls, queue, repeat/shuffle; handles both local URIs and remote stream URLs (needs a dev build) |
| Local scan | **expo-media-library** | Query device audio (mp3, m4a, flac, wav, ogg, opus) |
| Streaming | **Audius API**  • **Jamendo API** | Free full-track streaming (CC / indie). Audius needs no key; Jamendo needs a free client_id |
| Persistence | **expo-sqlite** (+ Drizzle ORM optional) | Moods, favorites, playlists, recents, play counts — for local + streamed tracks |
| Files | **expo-file-system** | Read .lrc lyrics, cache artwork |
| Glass UI | **expo-blur** (BlurView) | The frosted liquid-glass chrome |
| Images | **expo-image** | Fast artwork with initials fallback |
| Lists | **@shopify/flash-list** | Smooth long song lists |
| Motion | **react-native-reanimated** | Waveform + tap/blur animations |
| State | **Zustand** | Lightweight player + UI state |
| Fonts | **@expo-google-fonts/poppins** | Rounded geometric type |
| Build | **EAS Build (cloud)** | Compile APK/dev build off-device — key for a 6 GB PC |

> ⚠️ Home-screen widget: Android widgets aren't supported out of the box in Expo. Do it later via a config plugin like `react-native-android-widget`. Treat it as an optional final phase.
> 

---

## 🎨 Design craft (elevate within your design system)

<aside>
🎨

**Your design.md is the source of truth.** The colors, tokens, and screen layouts you already defined stay exactly as specified — this section does NOT re-theme the app. It tells Claude Code to raise the *execution quality* so the finished build looks intentional and premium, not just functionally correct.

</aside>

- **Hierarchy first.** One clear focal point per screen — usually the orange play button / primary CTA. Everything else is quieter. Don't let chrome compete with content.
- **Spacing rhythm.** Use the 4/8/12/16/20/24 scale deliberately: group related items tight (8–12), separate major regions generously (24–32). Consistent rhythm reads as "designed."
- **Glass with restraint.** Blur belongs only on chrome (nav, mini-player, icon buttons, Lyrics pill) — never behind body text. Keep a subtle dark scrim under blur so white icons stay legible. Prefer 1px borders over heavy shadows.
- **Motion with intent.** 200–280ms ease; tap scale 0.97; a shared-element transition from the mini-player up to Now Playing; waveform + EQ bars animate only while playing. Respect reduce-motion.
- **Let artwork breathe.** Album art is the ONLY source of color — make it large, rounded/circular, and crisp (expo-image). Use one consistent initials-on-dark-gray fallback (no hue) everywhere art is missing.
- **Design every state.** Empty, loading (skeletons, not spinners), offline, and error states for each screen — especially the Stream tab. No dead ends, no raw error text.
- **Purposeful variation.** Home, Library, Stream, Moods, and Now Playing should each feel distinct in rhythm — avoid every screen being an identical vertical list.
- **Accessibility as polish.** WCAG AA (≥4.5:1 text); never signal state by color alone (active track = orange **plus** EQ icon); tap targets ≥ 44.

> Design QA: after each phase, Claude Code should screenshot the running screen and check it against this list — no overlapping/overflowing elements, enough breathing room, legible glass, and a single clear focal point — then fix before moving on.
> 

---

## 📋 Master prompt (copy everything in this block)

```
You are building a complete, production-quality cross-platform mobile app called "AstroTune"
using EXPO (React Native + TypeScript). Target Android first. Generate a real, clean, modular
Expo project and build it in layers in the order under "BUILD ORDER". Comment the code.

========================================
WHAT THE APP IS
========================================
AstroTune is a PERSONAL music player with a HYBRID model:
- OFFLINE CORE: plays audio files already stored on the phone. No sign-in, no backend.
- ONLINE LAYER: an optional "Stream" (Discover) tab that plays FREE, legal full tracks from
  Audius and Jamendo (Creative Commons / independent artists). This requires internet and is
  clearly separated from the offline library — it must never pretend a streamed track is local.
There are NO accounts, NO paid licensing, NO server of your own, and NO mainstream/top-40
catalog. Local playback works fully offline.

========================================
TECH STACK (use exactly this)
========================================
- Expo (SDK 52+) + TypeScript, Expo Router (file-based tabs + stacks).
- Playback: react-native-track-player (background playback, lock-screen/notification controls,
  queue, repeat/shuffle). It must handle BOTH local file URIs and remote HTTPS stream URLs.
- Local library: expo-media-library (scan device audio: mp3, m4a, flac, wav, ogg, opus).
- Streaming: Audius API (no API key; resolve a discovery node from https://api.audius.co, then
  use /v1/tracks/search and /v1/tracks/{id}/stream) and Jamendo API (free client_id;
  https://api.jamendo.com/v3.0 tracks endpoint with audio stream URLs).
- Persistence: expo-sqlite (store moods, mood tags, favorites, playlists, recently played,
  play counts) with a UNIFIED track model so local and streamed tracks share moods/favorites.
- Files: expo-file-system (read .lrc lyrics, cache remote artwork).
- UI: expo-blur (liquid glass), expo-image (artwork + fallback), @shopify/flash-list,
  react-native-reanimated (waveform/motion), Zustand (state), @expo-google-fonts/poppins.
- No other backend/network libraries beyond fetch for the two music APIs.

========================================
PERMISSIONS
========================================
- Request audio read permission on first launch (READ_MEDIA_AUDIO on Android 13+,
  READ_EXTERNAL_STORAGE fallback for older). Request notification permission for playback.
- Friendly rationale screen if denied, with a retry / open-settings button.
- The Stream tab works without media permission (it only needs internet).

========================================
FEATURES (v1 scope)
========================================
Playback (shared by local + streamed):
- Play/pause, next/previous, seek (scrub). Shuffle and repeat (off/all/one).
- Play queue (view, reorder, remove). Gapless + optional crossfade (setting).
- Background playback with lock-screen/notification controls.
- Resume last session on launch (setting).
- Persistent glass mini-player above the bottom nav; tap to expand to Now Playing.

Local library:
- Auto-scan device with expo-media-library; pull-to-refresh + manual rescan.
- Browse by Songs, Albums, Artists. Sort (title, artist, date added, duration) and search.
- Favorites (heart). Recently played. Play counts. Album/playlist detail with full track list.
- User playlists (create, add/remove, reorder).

Stream (Discover) tab:
- Clearly labeled online tab. Search across Audius + Jamendo; grouped results.
- Curated rows: Trending (Audius), Featured/CC picks (Jamendo).
- Play streamed tracks through the same player + mini-player + Now Playing.
- Streamed tracks can be favorited, mood-tagged, and added to playlists (stored by source+id).
- Graceful offline state: if no internet, the tab shows an "offline" message; local library
  keeps working.

Moods (signature feature, works across local + streamed):
- Quick mood-tag chips on Now Playing. Create custom moods (name + emoji). Multiple per track.
- Moods tab shows mood tiles; opening one plays/sorts that mood (local + saved streamed).
- Within a mood: filter by favorites, shuffle, recently added; Play and Save actions.

Lyrics:
- Now Playing "Lyrics" pill opens a lyrics sheet. Show synced (.lrc) or plain lyrics from the
  file's embedded tags or a matching .lrc file for local tracks; for streamed tracks show any
  lyrics the API provides, else an "Add lyrics file" action. Manage lyrics folder in Settings.

Settings:
- Library (rescan, included folders, show/hide short clips),
- Streaming (enable/disable Stream tab, Jamendo client_id field, data-saver/audio quality),
- Playback (gapless, crossfade, resume on launch),
- Lyrics (manage .lrc files/folder, add lyrics file),
- Appearance (dark theme + orange accent, fixed for v1),
- Moods (rename/merge/delete),
- About (version, storage used, counts: songs/albums/moods).

Home-screen widget (LAST, optional):
- Android App Widget via react-native-android-widget: current art, title, artist, thin
  waveform, prev / play-pause / next. Sizes compact (1x4) and medium (2x4).

========================================
DESIGN SYSTEM (match this exactly)
========================================
Warm, premium, photo-rich DARK UI with a SINGLE vivid ORANGE accent and frosted "liquid glass"
controls. Friendly geometric rounded sans (Poppins). Rounded & soft. Warmth comes ONLY from
album/artist artwork. No purples, no rainbow palettes, no second accent, no gradients except
subtle photo scrims.

Colors:
- bg #0E0E10 | surface #1A1A1D | surface-2 #242428
- glass fill rgba(255,255,255,0.10) over ~24 blur | glass border rgba(255,255,255,0.18) 1px
- accent #F4631E (orange: play, active chip/track, links, active nav, bell dot, online badge)
- on-accent #FFFFFF | text #FFFFFF | text-muted #9A9AA0 | hairline #242428

Liquid glass (expo-blur): translucent fill + ~24 backdrop blur + 1px white border + soft low
shadow. Use on: circular icon buttons (back, more, search, bell, heart), bottom nav, mini-player,
and the "Lyrics" pill.

Typography (Poppins; fallback Inter):
- Display 32/Bold | H1 26/Bold | Section 18/Semibold | Row title 15/Semibold
- Body/meta 13/Regular muted | Caption 11/Regular muted

Spacing/radius/size: spacing 4/8/12/16/20/24; screen padding 20; card radius 20; image radius 12;
nav radius 28; chips full pill; glass icon button 40; orange play 56-64; active nav circle 48;
row thumbnail 52; now-playing art ~260 CIRCLE; min tap target 44.

Motion: 200-280ms ease-in-out; tap scale 0.97; waveform animates with playback; glass fades/blurs in.

Components: glass icon button; filter chip (active = solid orange + white); featured card
(rounded-square art + title block + orange play + heart, horizontally scrollable); list row
(52 thumbnail + title + muted subtitle + 3-dot); track row (active = orange title + EQ-bars icon;
streamed tracks get a tiny "online" glyph); album header (full-bleed photo + scrim + glass back/more
+ big orange play); glass mini-player; liquid-glass bottom nav; waveform scrubber (elapsed bright,
remaining muted); Lyrics pill; artwork fallback = title initials over a dark-gray gradient (no hue).

========================================
CRAFT & POLISH (elevate execution; do NOT re-theme)
========================================
The tokens above are FIXED. Do not add new colors, gradients, or a second accent. Raise quality
through spacing, hierarchy, depth, motion, and complete states — not new styles.
- Hierarchy: one clear focal point per screen (the orange play/CTA); keep chrome quiet.
- Rhythm: use the 4/8/12/16/20/24 scale deliberately; group related items tight (8-12), separate
  regions generously (24-32).
- Glass with restraint: blur only on chrome (nav, mini-player, icon buttons, Lyrics pill); keep a
  subtle dark scrim under blur for legible white icons; borders before heavy shadows.
- Motion with intent: 200-280ms ease; tap scale 0.97; shared-element transition from mini-player to
  Now Playing; waveform + EQ bars animate only while playing; respect reduce-motion.
- Imagery: album art is the only source of color -- make it large and crisp; consistent initials
  fallback (no hue) when art is missing.
- States: design empty, loading (skeletons), offline, and error states for every screen (especially
  the Stream tab). No dead ends.
- Accessibility: WCAG AA (>=4.5:1 text); never signal state by color alone (orange + EQ icon);
  tap targets >= 44.
- Purposeful variation: Home, Library, Stream, Moods, and Now Playing should each feel distinct in
  rhythm -- not identical vertical lists.
- After each build phase, screenshot the screen and self-check: no overlap/overflow, enough spacing,
  legible glass, single clear focal point; fix before continuing.

========================================
SCREENS
========================================
Bottom nav (5 tabs): Home, Library, Stream, Moods, Settings. Search is a top-bar icon.
1) Home: avatar (L) + glass search + glass bell w/ orange dot (R); "Hi, astro" (H1);
   filter chips (All/Songs/Albums/Artists/Moods); "Recently added" featured cards;
   "Recent playlists" list with orange "See all"; glass bottom nav (Home active).
2) Album/Playlist detail: full-bleed photo header + glass back/more; big title overlay; meta;
   artist row; heart/shuffle/big orange play; track list (active track orange + EQ icon); mini-player.
3) Now Playing: glass back / "Now Playing" / glass heart; large CIRCULAR art; title + muted artist;
   waveform scrubber w/ times; shuffle/prev/big orange play-pause/next/repeat; mood-tag chips; Lyrics pill.
4) Library: "library" + glass search; chips Songs/Albums/Artists; songs = rows, albums/artists = 2-col grid.
5) Stream (Discover): "discover" + glass search; source toggle chips (All/Audius/Jamendo);
   Trending + Featured rows; grouped results; every online item has a subtle orange "online" badge;
   offline state message if no internet.
6) Moods: 2-col grid of dark mood tiles (name + emoji + count over grayscale collage; orange for
   selected + Play); open a mood -> filter chips + orange Play + outline Save.
7) Search: glass full-width field; recent chips; grouped results (local + online sections).
8) Settings: grouped rows as listed under FEATURES > Settings.
9) Persistent glass mini-player above the nav on every tab.

========================================
BUILD ORDER (do in layers; get each working before the next)
========================================
1. Expo + TS scaffold: Expo Router tabs (Home/Library/Stream/Moods/Settings), Material-dark theme
   with the exact color/type tokens, Poppins fonts, persistent mini-player slot, glass nav (expo-blur).
2. Permissions flow + expo-media-library scan -> Library (Songs list with real device audio).
3. react-native-track-player setup + Now Playing + mini-player (play/pause, next/prev, seek, waveform).
4. Background playback + lock-screen/notification controls; shuffle/repeat; queue.
5. Albums/Artists grouping, album/playlist detail, sorting, local search.
6. expo-sqlite: unified track model (source: local|audius|jamendo), favorites, recents, play counts, playlists.
7. Stream tab: Audius (no key) search + trending + stream URLs; then Jamendo (client_id) search + featured.
   Route streamed tracks through the same player; add online badges + offline state.
8. Moods across local + streamed: tagging chips on Now Playing, custom moods, Moods tab, filters.
9. Lyrics sheet (.lrc/embedded for local; API lyrics or add-file for streamed).
10. Settings screen (incl. Streaming settings + Jamendo client_id field).
11. Polish: gapless/crossfade, empty/error states, animations. THEN optional: home-screen widget.

========================================
ACCEPTANCE CRITERIA
========================================
- Local library plays fully offline; no network calls needed for local playback.
- Stream tab plays full Audius/Jamendo tracks; clearly labeled online; degrades gracefully offline.
- One player handles local + remote; background playback + lock-screen controls work for both.
- Moods/favorites/playlists work across local and streamed tracks (unified model).
- UI matches the design system (dark + single orange accent + liquid glass; no other colors).
- No crashes on: no music found, missing art, missing lyrics, no internet, headphone unplug, incoming call.
- Accessibility: strong contrast; active track shown by orange + EQ icon (not color alone); tap targets >= 44.
- Runs via an Expo development build; buildable with EAS (cloud).
```

---

## Running it (low-RAM friendly)

1. Let Claude Code scaffold, then create a **development build** — either `eas build --profile development --platform android` (cloud, recommended for your PC) or `npx expo prebuild` + local build if you ever want it.
2. Install the dev build APK on your phone; run `npx expo start --dev-client` to load JS over Wi-Fi.
3. Iterate with Claude Code editing TS; most changes hot-reload without rebuilding. Only rebuild when native modules change.
4. For a shareable APK later: `eas build --profile preview --platform android`.

---

## 🎧 Free streaming API reference

### Audius (no API key)

- Resolve a host: `GET https://api.audius.co` returns a list of discovery nodes; pick one as your base URL.
- Search: `GET {host}/v1/tracks/search?query=...&app_name=AstroTune`
- Trending: `GET {host}/v1/tracks/trending?app_name=AstroTune`
- Stream URL: `GET {host}/v1/tracks/{track_id}/stream` (full track audio) — feed straight to track-player.
- Full independent-artist catalog, free, client-side friendly, no key. Best default source.

### Jamendo (free client_id)

- Register a free app at [developer.jamendo.com](http://developer.jamendo.com) to get a `client_id`.
- Tracks: `GET https://api.jamendo.com/v3.0/tracks/?client_id=...&format=json&limit=50&search=...`
- Each track includes an `audio` stream URL and `image` artwork — Creative Commons, commercial-friendly.

### Reality check

- Mainstream top-40 (Spotify/Apple catalog) can't be streamed legally for free in your own player — those need paid licensing. Spotify/Deezer only give metadata + 30-second previews.
- Optional metadata boosters (search/covers/recommendations, no audio): MusicBrainz, TheAudioDB, [Last.fm](http://Last.fm).

---

## After it generates — good follow-up prompts

- “The waveform scrubber doesn't move while playing — make it track playback position.”
- “Wire the Stream tab to Audius: resolve a discovery node, add trending + search, and play the /stream URL through track-player.”
- “Add Jamendo as a second source in the Stream tab using my client_id from Settings.”
- “Make moods and favorites work for streamed tracks too, keyed by source + track id.”
- “The bottom nav isn't frosted glass — give it the expo-blur translucent blur + 1px white border.”
- “Add the offline state to the Stream tab and keep the local library fully working with no internet.”

> The full visual reference lives in the [design.md](http://design.md) page if you need to re-paste any part.
>