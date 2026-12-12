# Browse Page — Design Spec

## Motivation

Replace streaming features (Jamendo API, Stream page, mock Audius/Jamendo tracks) with a local-only Browse tab focused on search, recently played, and curated playlists. This removes client-side API keys from the bundle and makes the app feel more like a finished offline music player.

## Scope

- **Remove** all streaming infrastructure
- **Create** `BrowsePage` as the Stream tab replacement
- **Add** recently played tracking to PlayerContext
- **Keep** 12 local tracks, 3 playlists, 7 albums (auto-derived)
- **Update** navigation and routing

## Changes

### 1. Type Cleanup (`src/types/music.ts`)

Remove these fields from `Track`:
- `source?: 'audius' | 'jamendo'`
- `onlineBadge?: boolean`
- `audioUrl?: string`

### 2. Mock Data Cleanup (`src/data/mockData.ts`)

Remove streaming mock tracks `st1`-`st10`. Albums auto-derive from remaining 12 tracks via the existing `Array.from(new Set(...))` logic — no manual album changes needed.

### 3. PlayerContext Changes (`src/context/PlayerContext.tsx`)

**Remove:**
- `playExternalTrack` method (and its type declaration)
- `isStream` branching in the audio-loading `useEffect` (the `!!track.audioUrl` check, `format: ['mp3']`, `html5: true`, `loop: false` block)
- `loopDurationRef.current = 0` signaling for streaming mode in the progress interval
- All streaming-specific branches in `seek()` that check `loopDur === 0`

After cleanup: all tracks use synth WAV with loop wrapping, `loop: true`, `html5: false`, `format: ['wav']`.

**Add:**
- `recentlyPlayed: string[]` state — array of track IDs, max 10, most recent first, deduplicated (replaying a track moves it to top)
- Update `recentlyPlayed` inside `playTrack()` — prepend the ID, deduplicate, cap
- Export `recentlyPlayed` from the context value

### 4. BrowsePage (`src/pages/BrowsePage.tsx`)

Single scrollable page with three states:

**Search active (user is typing):**
- Text input at top with search icon, auto-focus on tap, clear button
- Filters all 12 local tracks in real-time by `title`, `artist`, `album` — case-insensitive substring match on each field, OR logic (any field matches)
- Results shown as inline track rows with play buttons (reuse the row pattern from LibraryPage)
- Empty state: "No songs match" text, muted styling
- Tapping a result calls `playTrack(id)`, which also adds to recently played

**Search idle, recently played exists:**
- "Recently Played" section header
- Horizontal scroll of up to 5 cards: circular artwork + track title, tapping plays the track
- Uses existing `Artwork` component with `rounded="full"`

**Search idle, no recently played:**
- Recently Played section is hidden entirely

**Always visible (bottom of page):**
- "Curated Playlists" section
- 3 playlist cards using the same visual pattern as HomePage's "Recent playlists" (artwork + title + description + song count)
- Tapping navigates to `/playlist/:id`

### 5. Navigation & Routing

**BottomNav (`src/components/BottomNav.tsx`):**
- Replace `Stream` tab with `Browse` tab
- Icon: `RadioIcon` → `CompassIcon` (from lucide-react)
- Path: `/stream` → `/browse`

**App.tsx:**
- Remove `StreamPage` import and route
- Add `BrowsePage` import and route at `/browse`

### 6. Files to Delete

- `src/pages/StreamPage.tsx`
- `src/services/jamendoApi.ts`
- `.env` (was only `VITE_JAMENDO_CLIENT_ID`)

### 7. Files to Modify

- `src/types/music.ts` — remove 3 fields
- `src/data/mockData.ts` — remove st1-st10
- `src/context/PlayerContext.tsx` — remove streaming logic, add recently played
- `src/components/BottomNav.tsx` — Stream → Browse
- `src/App.tsx` — route swap
- `src/components/TrackRow.tsx` — check for streaming field references (source/onlineBadge/audioUrl)

## Data Flow

```
User types in search bar
  → BrowsePage filters tracks[] locally (useMemo)
  → renders matching TrackRow items
  → user taps play → playTrack(id)
  → PlayerContext adds to recentlyPlayed, starts audio

User scrolls to Recently Played
  → reads recentlyPlayed[] from PlayerContext
  → maps IDs to track objects
  → renders horizontal scroll

User taps playlist card
  → navigate() to /playlist/:id
  → PlaylistPage renders existing view
```

## Edge Cases

- **Search finds nothing**: Show "No songs match" muted text, no error state needed
- **No recently played tracks**: Don't render the section at all
- **Tapping already-recent track**: Moves it to position 1 in recentlyPlayed
- **Backend-less**: Everything is local, no loading/error states for network

## Verification

1. App loads without errors — no missing imports, no streaming references
2. Browse tab appears in nav with Compass icon
3. Search bar filters tracks as you type
4. Tapping a search result plays the track and adds to recently played
5. Recently played section appears with played tracks, disappears when empty
6. Playlist cards navigate to playlist detail pages
7. All 12 local tracks play correctly via synth WAV
8. No streaming code remains (no Jamendo API calls, no streaming fields in Track type)
