import { useState } from 'react';
import { initials } from '../utils/format';
type ArtworkProps = {
  src?: string;
  title: string;
  className?: string;
  rounded?: 'md' | 'full';
};
export function Artwork({
  src,
  title,
  className = '',
  rounded = 'md'
}: ArtworkProps) {
  // Remember WHICH source failed, not just that something failed: these
  // components are reused as the current song changes, and a sticky flag hid
  // the artwork of every later track after one broken image.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(src) && failedSrc === src;
  const radius = rounded === 'full' ? 'rounded-full' : 'rounded-xl';
  if (!src || failed)
  return (
    <div
      role="img"
      aria-label={`${title} artwork fallback`}
      className={`art-fallback flex items-center justify-center ${radius} text-lg font-bold text-white ${className}`}>
      
        {initials(title)}
      </div>);

  return (
    <img
      src={src}
      alt={`${title} artwork`}
      onError={() => setFailedSrc(src)}
      loading={rounded === 'full' ? 'eager' : 'lazy'}
      decoding="async"
      className={`object-cover ${radius} ${className}`} />);


}