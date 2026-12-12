# Browse Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement.

**Goal:** Replace streaming features with a local-only Browse tab (search, recently played, curated playlists).

**Architecture:** Clean up types and mock data first, remove streaming infrastructure, add recently played to PlayerContext, then create BrowsePage. Nav and routing changes last.

**Tech Stack:** Vite + React 18 + TypeScript + Tailwind CSS + Framer Motion

## Global Constraints

- Exactly 12 local tracks after cleanup (delete st1-st10)
- Keep 3 existing playlists unchanged
- Remove all streaming code paths from PlayerContext
- Inline search filters by title/artist/album with substring match

---

### Task 1: Clean up Types

**Files:**
- Modify: `src/types/music.ts`

Remove `source`, `onlineBadge`, `audioUrl` from the Track type.

### Task 2: Clean up Mock Data

**Files:**
- Modify: `src/data/mockData.ts`

Remove st1-st10 from the `tracks` array. Albums auto-derive from remaining 12 tracks.

### Task 3: Remove Streaming Infrastructure

**Files:**
- Delete: `src/pages/StreamPage.tsx`
- Delete: `src/services/jamendoApi.ts`
- Delete: `.env`

### Task 4: Clean up PlayerContext

**Files:**
- Modify: `src/context/PlayerContext.tsx`

Remove:
- `playExternalTrack` method and its type declaration
- `isStream` branching in the audio-loading useEffect
- `loopDurationRef.current = 0` streaming signal in progress interval
- Streaming-specific branches in `seek()` that check `loopDur === 0`

Add:
- `recentlyPlayed: string[]` state (max 10, deduplicated, most-recent-first)
- Update `recentlyPlayed` inside `playTrack()`
- Export `recentlyPlayed` from context value

### Task 5: Create BrowsePage

**Files:**
- Create: `src/pages/BrowsePage.tsx`

Single scrollable page with:
- Search input at top with clear button, auto-filters tracks inline
- "Recently Played" horizontal scroll section (5 circular artwork cards)
- "Curated Playlists" section (3 playlist cards)
- Empty states for no search results and no recently played
- Tapping a track calls `playTrack(id)`
- Tapping a playlist navigates to `/playlist/:id`

### Task 6: Update Navigation and Routing

**Files:**
- Modify: `src/components/BottomNav.tsx` — Stream → Browse, RadioIcon → CompassIcon
- Modify: `src/App.tsx` — replace StreamPage route with BrowsePage route
