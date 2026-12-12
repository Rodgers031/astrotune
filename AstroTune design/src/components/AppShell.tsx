import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { MiniPlayer } from './MiniPlayer';
import { QueueSheet } from './QueueSheet';
import { UpdateBanner } from './UpdateBanner';
import { usePlayer } from '../context/PlayerContext';
export function AppShell() {
  const location = useLocation();
  const { hasPlayed } = usePlayer();
  const immersive =
  location.pathname === '/now-playing' ||
  location.pathname.startsWith('/album/') ||
  location.pathname.startsWith('/playlist/') ||
  location.pathname.startsWith('/mood/');
  return (
    <div className="min-h-screen w-full bg-[#0E0E10] text-white">
      <main
        className={
        immersive ?
        'min-h-screen' :
        'mx-auto min-h-screen w-full max-w-6xl pb-40'
        }>

          <Outlet />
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