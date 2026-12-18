import { useMemo, useState, type ReactNode } from 'react';
import {
  ChevronRightIcon,
  InfoIcon,
  LibraryIcon,
  MicIcon,
  Music2Icon,
  PaletteIcon,
  RefreshCwIcon,
  SubtitlesIcon,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { isNative } from '../lib/native';
import { hasOverride } from '../utils/lyricsApi';
import { albumName } from '../utils/album';

const VERSION_CODE = Number(import.meta.env.VITE_VERSION_CODE ?? '1') || 1;

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className="relative h-[31px] w-[51px] shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#17171A]"
    >
      <span
        className="absolute inset-0 rounded-[16px] transition-[background-color] duration-200 ease-out"
        style={{ backgroundColor: checked ? '#D6F24B' : 'rgba(58,58,63,1)' }}
      />
      <span
        className="absolute rounded-[50%] shadow-lg transition-[left] duration-200 ease-out"
        style={{
          width: 27,
          height: 27,
          top: 'calc(50% - 13.5px)',
          left: checked ? 'calc(50% - 13.5px + 10px)' : 'calc(50% - 13.5px - 10px)',
          background: checked ? '#0A0A0C' : '#FFFFFF',
          boxShadow: '0px 3px 8px rgba(0,0,0,0.15), 0px 3px 1px rgba(0,0,0,0.06)',
        }}
      />
    </button>
  );
}

function Row({
  icon: Icon,
  title,
  detail,
  action,
  onClick,
}: {
  icon: typeof LibraryIcon;
  title: string;
  detail?: string;
  action?: ReactNode;
  onClick?: () => void;
}) {
  const content = (
    <>
      <span className="glass flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white">
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold tracking-[-.01em]">{title}</span>
        {detail && <span className="mt-0.5 block text-[12px] text-[#9A9AA0]">{detail}</span>}
      </span>
      {action ?? (onClick ? <ChevronRightIcon size={18} className="text-[#6A6A70]" /> : null)}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-[68px] w-full items-center gap-3 border-b border-white/[0.04] px-1 py-3 text-left last:border-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6F24B]"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="flex min-h-[68px] items-center gap-3 border-b border-white/[0.04] px-1 py-3 last:border-0">
      {content}
    </div>
  );
}

export function SettingsPage() {
  const { settings, toggleSetting, tracks, favorites, rescanDeviceMusic } = usePlayer();
  const [scanLine, setScanLine] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const albumCount = useMemo(
    () => new Set(tracks.map((track) => albumName(track))).size,
    [tracks],
  );
  const lyricsFileCount = useMemo(
    () => tracks.filter((track) => hasOverride(track.id)).length,
    [tracks],
  );

  const handleRescan = async () => {
    if (scanning) return;
    setScanning(true);
    setScanLine('Scanning…');
    try {
      const result = await rescanDeviceMusic();
      if (result.status === 'ok') {
        setScanLine(
          result.found > 0
            ? `Found ${result.found} song${result.found === 1 ? '' : 's'}.`
            : 'No songs found on this device.',
        );
      } else if (result.status === 'denied') {
        setScanLine('Permission denied — allow Music/Audio in phone Settings, then try again.');
      } else if (result.status === 'error') {
        setScanLine(`Scan failed: ${result.message}`);
      } else {
        setScanLine('Scanning works in the installed app only.');
      }
    } catch {
      setScanLine('Scan failed. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="px-5 pt-6 md:px-8 md:pt-9">
      <header>
        <p className="text-[11px] uppercase tracking-[.16em] text-[#9A9AA0]">Make it yours</p>
        <h1 className="mt-1 text-[28px] font-bold tracking-[-.03em]">Settings</h1>
      </header>

      <div className="mt-7 grid gap-6 pb-[180px] md:grid-cols-2">
        <section>
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[.14em] text-[#D6F24B]">
            Library
          </h2>
          <div className="rounded-[20px] bg-[#17171A] px-3">
            <Row
              icon={RefreshCwIcon}
              title={scanning ? 'Scanning…' : 'Rescan library'}
              detail={scanLine ?? `${tracks.length} song${tracks.length === 1 ? '' : 's'} · ${albumCount} album${albumCount === 1 ? '' : 's'}`}
              onClick={isNative && !scanning ? handleRescan : undefined}
            />
            <Row
              icon={Music2Icon}
              title="Songs in library"
              detail={`${tracks.length} songs · ${favorites.size} favorite${favorites.size === 1 ? '' : 's'}`}
            />
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[.14em] text-[#D6F24B]">
            Lyrics
          </h2>
          <div className="rounded-[20px] bg-[#17171A] px-3">
            <Row
              icon={SubtitlesIcon}
              title="Code-style lyrics"
              detail={
                settings.codeLyrics
                  ? 'Lyrics type out as Python code'
                  : 'Classic synced highlighting'
              }
              action={
                <Toggle
                  checked={settings.codeLyrics}
                  onChange={() => toggleSetting('codeLyrics')}
                  label="Code-style lyrics"
                />
              }
            />
            <Row
              icon={MicIcon}
              title="Word-by-word highlight"
              detail={
                settings.wordSync
                  ? 'Karaoke — words light up as they are sung'
                  : 'Normal — only the whole current line highlights'
              }
              action={
                <Toggle
                  checked={settings.wordSync}
                  onChange={() => toggleSetting('wordSync')}
                  label="Word-by-word highlight"
                />
              }
            />
            <Row
              icon={SubtitlesIcon}
              title="Attached .lrc files"
              detail={`${lyricsFileCount} file${lyricsFileCount === 1 ? '' : 's'} attached`}
            />
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[.14em] text-[#D6F24B]">
            Personalize
          </h2>
          <div className="rounded-[20px] bg-[#17171A] px-3">
            <Row
              icon={PaletteIcon}
              title="Appearance"
              detail={settings.dayMode ? 'Day · Light neumorphic' : 'Dark · Lime'}
              action={
                <Toggle
                  checked={settings.dayMode}
                  onChange={() => toggleSetting('dayMode')}
                  label="Day mode"
                />
              }
            />
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[.14em] text-[#D6F24B]">
            About
          </h2>
          <div className="rounded-[20px] bg-[#17171A] px-3">
            <Row icon={InfoIcon} title="AstroTune" detail={`Build ${VERSION_CODE}`} />
          </div>
        </section>
      </div>
    </div>
  );
}
