import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Outlet, useLocation } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { MiniPlayer } from './MiniPlayer';
import { QueueSheet } from './QueueSheet';
import { UpdateBanner } from './UpdateBanner';
import { usePlayer } from '../context/PlayerContext';
export function AppShell() {
  const location = useLocation();
  const reduced = useReducedMotion();
  const { hasPlayed, settings } = usePlayer();
  const dayMode = settings.dayMode;
  useEffect(() => {
    document.documentElement.classList.toggle('day-root', dayMode);
    return () => document.documentElement.classList.remove('day-root');
  }, [dayMode]);
  const immersive =
  location.pathname === '/now-playing' ||
  location.pathname.startsWith('/album/') ||
  location.pathname.startsWith('/mood/');
  return (
    <div className={`min-h-screen w-full bg-[#0A0A0C] text-white${dayMode ? ' day-mode' : ''}`}>
      <main
        className={
        immersive ?
        'min-h-screen' :
        'mx-auto min-h-screen w-full max-w-6xl pb-40'
        }>

        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={location.pathname}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0, transition: { duration: 0.08 } } : { opacity: 0, y: -8, transition: { duration: 0.12, ease: 'easeIn' } }}
            transition={reduced ? { duration: 0.15 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
            <Outlet />
          </motion.div>
        </AnimatePresence>
        </main>
      {!immersive &&
      <>
          {hasPlayed && <MiniPlayer />}
          <BottomNav />
        </>
      }
      <QueueSheet />
      <UpdateBanner />
    </div>);

}