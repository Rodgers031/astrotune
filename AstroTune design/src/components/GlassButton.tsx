import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { tapHaptic } from '../lib/native';
type GlassButtonProps = {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  active?: boolean;
  badge?: boolean;
  className?: string;
};
export function GlassButton({
  icon: Icon,
  label,
  onClick,
  active = false,
  badge = false,
  className = ''
}: GlassButtonProps) {
  return (
    <button
      type="button"
      onClick={() => {
        void tapHaptic();
        onClick?.();
      }}
      aria-label={label}
      aria-pressed={active || undefined}
      className={`glass-button-liquid relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-white transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E] active:scale-[.97] hover:shadow-[0_0_18px_rgba(244,99,30,0.2)] ${active ? 'text-[#F4631E]' : ''} ${className}`}>
      
      <Icon size={20} strokeWidth={2} />
      {badge &&
      <span
        aria-hidden="true"
        className="absolute right-1 top-1 h-2 w-2 rounded-full border-2 border-[#242428] bg-[#F4631E]" />

      }
    </button>);

}