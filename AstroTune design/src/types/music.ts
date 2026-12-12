export type Track = {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  art?: string;
  year: number;
  dateAdded: string;
  moods: string[];
  lyrics?: {time: number;text: string;}[];
  audioUrl?: string;
  audioFormat?: string;
};

export type Album = {
  id: string;
  title: string;
  artist: string;
  art?: string;
  year: number;
  trackIds: string[];
};

export type Playlist = {
  id: string;
  title: string;
  description: string;
  art?: string;
  trackIds: string[];
};

export type Mood = {
  id: string;
  name: string;
  emoji: string;
  description: string;
  art?: string;
};

export type RepeatMode = 'off' | 'all' | 'one';
export type LibraryView = 'songs' | 'albums' | 'artists' | 'favorites';
export type SortMode = 'title' | 'artist' | 'dateAdded' | 'duration';