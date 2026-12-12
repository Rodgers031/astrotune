import React, { useState } from 'react';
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
  const [failed, setFailed] = useState(false);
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
      onError={() => setFailed(true)}
      className={`object-cover ${radius} ${className}`} />);


}