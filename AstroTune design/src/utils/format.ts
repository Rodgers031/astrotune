export function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${Math.floor(seconds % 60).
  toString().
  padStart(2, '0')}`;
}

export function initials(value: string) {
  return value.
  split(' ').
  slice(0, 2).
  map((word) => word[0]).
  join('').
  toUpperCase();
}