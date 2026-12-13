// src/utils/album.ts
// Albums are groups of the songs in the library, so their identity is just
// the album tag. The id is URL-safe: album tags on phones contain "/" ("AC/DC
// Live"), "#", "?" and "&", which would otherwise break the /album/:id route
// and land the user on "Album not found".

export const UNKNOWN_ALBUM = 'Unknown album';
export const UNKNOWN_ARTIST = 'Unknown artist';

/**
 * MediaStore and some file tags use placeholders instead of a real album:
 * "<unknown>", "Unknown album", "[Unknown]". Those must display and group
 * as “Unknown album”, never as a literal album name. Mirrors the placeholder
 * check in lyricsApi (isKnownTag).
 */
function isPlaceholderAlbum(name: string): boolean {
  const tag = name.trim().toLowerCase().replace(/^[<\[(]|[>\])]$/g, '').trim();
  return !tag || /^(unknown|unknown album|unknown artist|unknown title)$/.test(tag);
}

/** Album tag, or a readable placeholder when the file has none. */
export function albumName(track: { album?: string }): string {
  const name = track.album?.trim() ?? '';
  return name && !isPlaceholderAlbum(name) ? name : UNKNOWN_ALBUM;
}

/** Artist tag, or a readable placeholder when the file has none. */
export function artistName(track: { artist?: string }): string {
  const name = track.artist?.trim() ?? '';
  return name && !isPlaceholderAlbum(name) ? name : UNKNOWN_ARTIST;
}

/** Stable, URL-safe album id (one path segment, always). */
export function albumId(name: string): string {
  const clean = name.trim();
  return encodeURIComponent(clean && !isPlaceholderAlbum(clean) ? clean : UNKNOWN_ALBUM);
}

/** True when a route param (decoded or still encoded) names this album. */
export function matchesAlbumId(name: string, id: string | undefined): boolean {
  if (!id) return false;
  return id === name || id === albumId(name);
}
