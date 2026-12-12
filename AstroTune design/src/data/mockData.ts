import type { Album, Mood, Playlist, Track } from '../types/music';

const images = {
  horizon:
  'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=900&q=85',
  blueHour:
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85',
  coast:
  'https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=900&q=85',
  city: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=900&q=85',
  field:
  'https://images.unsplash.com/photo-1497250681960-ef046c08a56e?auto=format&fit=crop&w=900&q=85',
  desert:
  'https://images.unsplash.com/photo-1509316785289-025f5b846b35?auto=format&fit=crop&w=900&q=85'
};

export const localTracks: Track[] = [
{
  id: 'local-headlights',
  title: 'Headlights (Flipside Deep House Remix)',
  artist: 'Alok & Alan Walker feat. KIDDO',
  album: 'Local Files',
  duration: 525,
  art: images.city,
  year: 2026,
  dateAdded: '2026-09-16',
  moods: ['energy', 'night'],
  audioUrl: '/music/headlights-alan-walker.mp3',
},
{
  id: 'local-despacito',
  title: 'Despacito ft. Daddy Yankee',
  artist: 'Luis Fonsi',
  album: 'Local Files',
  duration: 281,
  art: images.coast,
  year: 2026,
  dateAdded: '2026-09-16',
  moods: ['warm', 'uplifting'],
  audioUrl: '/music/despacito.mp3',
},
{
  id: 'local-am-i-dreaming',
  title: 'Am I Dreaming',
  artist: 'Metro Boomin x A$AP Rocky x Roisee',
  album: 'Local Files',
  duration: 196,
  art: images.blueHour,
  year: 2026,
  dateAdded: '2026-09-16',
  moods: ['chill', 'night'],
  audioUrl: '/music/am-i-dreaming.mp3',
},
];

export const tracks: Track[] = [...localTracks, {
  id: 't1',
  title: 'Orange Skies',
  artist: 'Maya Sol',
  album: 'Daybreak',
  duration: 238,
  art: images.horizon,
  year: 2025,
  dateAdded: '2026-07-11',
  moods: ['warm', 'focus'],
  lyrics: [
  { time: 0, text: 'The day begins in quiet light' },
  { time: 17, text: 'Gold settles on the avenue' },
  { time: 38, text: 'I hear the city start to breathe' },
  { time: 61, text: 'And every road leads back to you' },
  { time: 86, text: 'Under these orange skies' },
  { time: 112, text: 'We leave the noise behind' },
  { time: 146, text: 'Hold on to this little hour' },
  { time: 178, text: 'Before the stars arrive' }]

},
{
  id: 't2',
  title: 'Slow Motion',
  artist: 'The Polaroids',
  album: 'Blue Hour',
  duration: 204,
  art: images.blueHour,
  year: 2024,
  dateAdded: '2026-07-10',
  moods: ['chill', 'night']
},
{
  id: 't3',
  title: 'Silver Lining',
  artist: 'Noah June',
  album: 'Tidal',
  duration: 222,
  art: images.coast,
  year: 2025,
  dateAdded: '2026-07-06',
  moods: ['uplifting', 'warm']
},
{
  id: 't4',
  title: 'After Midnight',
  artist: 'Velvet Arcade',
  album: 'After Midnight',
  duration: 256,
  art: images.city,
  year: 2023,
  dateAdded: '2026-06-28',
  moods: ['night', 'energy']
},
{
  id: 't5',
  title: 'Soft Focus',
  artist: 'June & Eli',
  album: 'Daybreak',
  duration: 189,
  art: images.horizon,
  year: 2025,
  dateAdded: '2026-06-20',
  moods: ['focus', 'chill']
},
{
  id: 't6',
  title: 'Open Windows',
  artist: 'Maya Sol',
  album: 'Daybreak',
  duration: 214,
  art: images.horizon,
  year: 2025,
  dateAdded: '2026-06-18',
  moods: ['uplifting', 'warm']
},
{
  id: 't7',
  title: 'Low Tide',
  artist: 'Noah June',
  album: 'Tidal',
  duration: 247,
  art: images.coast,
  year: 2025,
  dateAdded: '2026-05-30',
  moods: ['chill', 'night']
},
{
  id: 't8',
  title: 'Green Room',
  artist: 'Sage Motel',
  album: 'Field Notes',
  duration: 196,
  art: images.field,
  year: 2024,
  dateAdded: '2026-05-20',
  moods: ['focus', 'energy']
},
{
  id: 't9',
  title: 'Static Hearts',
  artist: 'Velvet Arcade',
  album: 'After Midnight',
  duration: 231,
  art: images.city,
  year: 2023,
  dateAdded: '2026-05-12',
  moods: ['energy', 'night']
},
{
  id: 't10',
  title: 'No Signal',
  artist: 'Canyon Echo',
  album: 'Far From Here',
  duration: 273,
  art: images.desert,
  year: 2022,
  dateAdded: '2026-04-02',
  moods: ['focus']
},
{
  id: 't11',
  title: 'Paper Planes',
  artist: 'The Polaroids',
  album: 'Blue Hour',
  duration: 208,
  art: images.blueHour,
  year: 2024,
  dateAdded: '2026-03-11',
  moods: ['uplifting']
},
{
  id: 't12',
  title: 'Untitled Memory',
  artist: 'Local Recording',
  album: 'Voice Notes',
  duration: 148,
  year: 2026,
  dateAdded: '2026-07-12',
  moods: ['chill']
}];


export const albums: Album[] = Array.from(
  new Set(tracks.map((track) => track.album))
).map((title) => {
  const albumTracks = tracks.filter((track) => track.album === title);
  return {
    id: title.toLowerCase().replace(/\s/g, '-'),
    title,
    artist: albumTracks[0].artist,
    art: albumTracks[0].art,
    year: albumTracks[0].year,
    trackIds: albumTracks.map((track) => track.id)
  };
});

export const moods: Mood[] = [
{
  id: 'warm',
  name: 'Warm',
  emoji: '☀',
  description: 'Soft light and easy melodies',
  art: images.horizon
},
{
  id: 'chill',
  name: 'Chill',
  emoji: '◌',
  description: 'Take the pace down',
  art: images.coast
},
{
  id: 'focus',
  name: 'Focus',
  emoji: '◎',
  description: 'A clear space to think',
  art: images.field
},
{
  id: 'night',
  name: 'Night',
  emoji: '☾',
  description: 'For the quieter hours',
  art: images.city
},
{
  id: 'uplifting',
  name: 'Uplifting',
  emoji: '↑',
  description: 'A little more light',
  art: images.blueHour
},
{
  id: 'energy',
  name: 'Energy',
  emoji: '↯',
  description: 'Keep moving forward',
  art: images.desert
}];


export const playlists: Playlist[] = [
{ id: 'soft-landings', title: 'Soft Landings', description: 'A quiet reset for slower evenings', art: images.blueHour, trackIds: ['t2', 't5', 't7', 't12'] },
{ id: 'long-way-home', title: 'Long Way Home', description: 'Warm roads and windows down', art: images.horizon, trackIds: ['t1', 't3', 't6', 't11'] },
{ id: 'deep-work', title: 'Deep Work', description: 'Low-distraction songs for focus', art: images.field, trackIds: ['t8', 't10', 't5'] }];


export const recentSearches = [
'Maya Sol',
'Daybreak',
'Chill',
'After Midnight'];