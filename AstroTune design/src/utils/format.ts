export function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${Math.floor(seconds % 60).
  toString().
  padStart(2, '0')}`;
}

export function initials(value: string) {
  return value.
  split(' ').
  slice(0, 2).
  map((word) => word[0] ?? '').
  join('').toUpperCase();
}
