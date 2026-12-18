import { HomeIcon, LibraryIcon, CompassIcon, SettingsIcon, SparklesIcon } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { tapHaptic } from '../lib/native';
const items = [
{
  label: 'Home',
  path: '/',
  icon: HomeIcon
},
{
  label: 'Browse',
  path: '/browse',
  icon: CompassIcon
},
{
  label: 'Library',
  path: '/library',
  icon: LibraryIcon
},
{
  label: 'Moods',
  path: '/moods',
  icon: SparklesIcon
},
{
  label: 'Settings',
  path: '/settings',
  icon: SettingsIcon
}];

export function BottomNav() {
  return (
    <nav
      aria-label="Main navigation"
      className="glass-nav fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-1/2 z-40 flex w-[calc(100%-24px)] max-w-lg -translate-x-1/2 items-center justify-around rounded-[28px] p-1.5 shadow-2xl md:bottom-[calc(1.25rem+env(safe-area-inset-bottom))]">
      
      {items.map(({ label, path, icon: Icon }) =>
      <NavLink
        key={path}
        to={path}
        end={path === '/'}
        onClick={() => void tapHaptic()}
        className={({ isActive }) =>
        `flex min-h-[52px] min-w-[64px] flex-col items-center justify-center gap-0.5 rounded-3xl text-[10px] tracking-wide transition-[color,transform] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B] active:scale-[.96] ${isActive ? 'text-white' : 'text-[#9A9AA0]'}`
        }>
        
          {({ isActive }) =>
        <>
              <span
            className={`flex h-8 w-12 items-center justify-center rounded-full transition-[background-color,transform] duration-200 ${isActive ? 'nav-pill-active -translate-y-0.5 bg-[#D6F24B] text-[#0A0A0C]' : ''}`}>
            
                <Icon size={19} strokeWidth={isActive ? 2.5 : 1.8} />
              </span>
              <span>{label}</span>
            </>
        }
        </NavLink>
      )}
    </nav>);

}