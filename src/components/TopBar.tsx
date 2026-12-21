import { LocateFixed } from 'lucide-react';
import type { ProjectionMode } from '../types/telemetry';
import type { Translations } from '../utils/i18n';

interface TopBarProps {
  t: Translations;
  projection: ProjectionMode;
  measureMode: boolean;
  locating: boolean;
  onChangeProjection: (mode: ProjectionMode) => void;
  onToggleMeasure: () => void;
  onResetView: () => void;
  onLocateMe: () => void;
}

export function TopBar({
  t,
  projection,
  measureMode,
  locating,
  onChangeProjection,
  onToggleMeasure,
  onResetView,
  onLocateMe,
}: TopBarProps) {
  return (
    <header className="relative z-30 flex h-12 shrink-0 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#0A0E17]/95 px-4 backdrop-blur-md md:gap-8 md:px-6">
      {/* Zone 1: Single-element brand wordmark */}
      <button
        type="button"
        onClick={onResetView}
        className="shrink-0 whitespace-nowrap text-left text-base font-bold tracking-tight text-slate-50 transition-colors hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/60 md:text-lg"
      >
        {t.brand}
      </button>

      {/* Zone 2: Concise single-line navigation links */}
      <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
        <button
          type="button"
          onClick={() => onChangeProjection('globe')}
          className={`shrink-0 whitespace-nowrap border-b-2 py-3 transition-colors focus-visible:outline-none ${
            projection === 'globe'
              ? 'border-cyan-400 text-cyan-300'
              : 'border-transparent text-slate-400 hover:text-slate-100'
          }`}
        >
          {t.navGlobe}
        </button>
        <button
          type="button"
          onClick={() => onChangeProjection('mercator')}
          className={`shrink-0 whitespace-nowrap border-b-2 py-3 transition-colors focus-visible:outline-none ${
            projection === 'mercator'
              ? 'border-cyan-400 text-cyan-300'
              : 'border-transparent text-slate-400 hover:text-slate-100'
          }`}
        >
          {t.navFlat}
        </button>
        <button
          type="button"
          onClick={onToggleMeasure}
          className={`shrink-0 whitespace-nowrap border-b-2 py-3 transition-colors focus-visible:outline-none ${
            measureMode
              ? 'border-amber-400 text-amber-300'
              : 'border-transparent text-slate-400 hover:text-slate-100'
          }`}
        >
          {t.navMeasure}
        </button>
        <button
          type="button"
          onClick={onResetView}
          className="shrink-0 whitespace-nowrap border-b-2 border-transparent py-3 text-slate-400 transition-colors hover:text-slate-100 focus-visible:outline-none"
        >
          {t.navReset}
        </button>
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={onLocateMe}
          disabled={locating}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 md:text-sm"
        >
          <LocateFixed className="h-3.5 w-3.5 shrink-0" />
          <span>{t.locateMe}</span>
        </button>
      </div>
    </header>
  );
}
