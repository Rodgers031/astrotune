import type { Mood } from '../types/music';

/**
 * Mood taxonomy — app configuration, not sample content.
 * Songs get moods from the tags the user sets, so nothing here is demo data.
 */
export const moods: Mood[] = [
  { id: 'warm', name: 'Warm', emoji: '☀', description: 'Soft light and easy melodies' },
  { id: 'chill', name: 'Chill', emoji: '◌', description: 'Take the pace down' },
  { id: 'focus', name: 'Focus', emoji: '◎', description: 'A clear space to think' },
  { id: 'night', name: 'Night', emoji: '☾', description: 'For the quieter hours' },
  { id: 'uplifting', name: 'Uplifting', emoji: '↑', description: 'A little more light' },
  { id: 'energy', name: 'Energy', emoji: '↯', description: 'Keep moving forward' },
];
