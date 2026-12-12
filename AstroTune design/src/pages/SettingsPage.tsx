import React from 'react';
import {
  ChevronRightIcon,
  FolderIcon,
  HardDriveIcon,
  InfoIcon,
  LibraryIcon,
  Music2Icon,
  PaletteIcon,
  RefreshCwIcon,
  SmileIcon,
  SubtitlesIcon
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

function Toggle({
  checked,
  onChange,
  label
}: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className="relative h-[31px] w-[51px] shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4631E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1A1A1D]"
    >
      <span
        className="absolute inset-0 rounded-[16px] transition-all duration-200 ease-out"
        style={{
          backgroundColor: checked ? '#F4631E' : 'rgba(58,58,63,1)'
        }}
      />
      <span
        className="absolute rounded-[50%] transition-all duration-200 ease-out shadow-lg"
        style={{
          width: 27,
          height: 27,
          top: 'calc(50% - 13.5px)',
          left: checked
            ? 'calc(50% - 13.5px + 10px)'
            : 'calc(50% - 13.5px - 10px)',
          background: '#FFFFFF',
          boxShadow: '0px 3px 8px rgba(0,0,0,0.15), 0px 3px 1px rgba(0,0,0,0.06)'
        }}
      />
    </button>
  );
}

function Row({
  icon: Icon,
  title,
  detail,
  action
}: { icon: typeof LibraryIcon; title: string; detail?: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-[68px] items-center gap-3 border-b border-white/[0.04] px-1 py-3 last:border-0">
      <span className="glass flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white">
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold tracking-[-.01em]">{title}</span>
        {detail && (
          <span className="mt-0.5 block text-[12px] text-[#9A9AA0]">{detail}</span>
        )}
      </span>
      {action ?? <ChevronRightIcon size={18} className="text-[#6A6A70]" />}
    </div>
  );
}

export function SettingsPage() {
  const { settings, toggleSetting } = usePlayer();
  return (
    <div className="px-5 pt-6 md:px-8 md:pt-9">
      <header>
        <p className="text-[11px] uppercase tracking-[.16em] text-[#9A9AA0]">
          Make it yours
        </p>
        <h1 className="mt-1 text-[28px] font-bold tracking-[-.03em]">
          Settings
        </h1>
      </header>
      <div className="mt-7 grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[.14em] text-[#F4631E]">
            Library
          </h2>
          <div className="rounded-[20px] bg-[#1A1A1D] px-3">
            <Row
              icon={RefreshCwIcon}
              title="Rescan library"
              detail="Last scan: just now"
            />
            <Row
              icon={FolderIcon}
              title="Included folders"
              detail="Music, Downloads"
            />
            <Row
              icon={Music2Icon}
              title="Show short clips"
              detail="Include audio under 30 seconds"
              action={
                <Toggle
                  checked={settings.shortClips}
                  onChange={() => toggleSetting('shortClips')}
                  label="Show short clips"
                />
              }
            />
          </div>
        </section>
        <section>
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[.14em] text-[#F4631E]">
            Playback
          </h2>
          <div className="rounded-[20px] bg-[#1A1A1D] px-3">
            <Row
              icon={Music2Icon}
              title="Gapless playback"
              action={
                <Toggle
                  checked={settings.gapless}
                  onChange={() => toggleSetting('gapless')}
                  label="Gapless playback"
                />
              }
            />
            <Row
              icon={Music2Icon}
              title="Crossfade"
              detail={settings.crossfade ? '5 seconds' : 'Off'}
              action={
                <Toggle
                  checked={settings.crossfade}
                  onChange={() => toggleSetting('crossfade')}
                  label="Crossfade"
                />
              }
            />
            <Row
              icon={RefreshCwIcon}
              title="Resume on launch"
              action={
                <Toggle
                  checked={settings.resume}
                  onChange={() => toggleSetting('resume')}
                  label="Resume on launch"
                />
              }
            />
          </div>
        </section>
        <section>
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[.14em] text-[#F4631E]">
            Lyrics
          </h2>
          <div className="rounded-[20px] bg-[#1A1A1D] px-3">
            <Row
              icon={SubtitlesIcon}
              title="Code-style lyrics"
              detail={settings.codeLyrics ? 'Lyrics type out as Python code' : 'Classic highlighting'}
              action={
                <Toggle
                  checked={settings.codeLyrics}
                  onChange={() => toggleSetting('codeLyrics')}
                  label="Code-style lyrics"
                />
              }
            />
            <Row
              icon={SubtitlesIcon}
              title="Manage lyrics files"
              detail="6 .lrc files attached"
            />
            <Row
              icon={FolderIcon}
              title="Lyrics folder"
              detail="Music / Lyrics"
            />
          </div>
        </section>
        <section>
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[.14em] text-[#F4631E]">
            Personalize
          </h2>
          <div className="rounded-[20px] bg-[#1A1A1D] px-3">
            <Row
              icon={PaletteIcon}
              title="Appearance"
              detail="Dark · Astro Orange"
            />
            <Row
              icon={SmileIcon}
              title="Manage moods"
              detail="Rename, merge, or delete"
            />
          </div>
        </section>
        <section className="md:col-span-2">
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[.14em] text-[#F4631E]">
            About
          </h2>
          <div className="rounded-[20px] bg-[#1A1A1D] px-3">
            <Row
              icon={InfoIcon}
              title="AstroTune"
              detail="Prototype · Version 1.0"
            />
            <Row
              icon={HardDriveIcon}
              title="Storage used"
              detail="1.8 GB · 12 songs · 7 albums · 6 moods"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
