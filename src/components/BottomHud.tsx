import { Trash2 } from 'lucide-react';
import { formatCoord, formatDhakaTime, formatUtcTime } from '../utils/geo';
import type { Translations } from '../utils/i18n';

interface BottomHudProps {
  t: Translations;
  now: Date;
  cursor: { lat: number; lon: number } | null;
  zoom: number;
  measureMode: boolean;
  measureCount: number;
  measureDistanceKm: number;
  onClearMeasure: () => void;
  followLabel: string | null;
  onStopFollow: () => void;
}

export function BottomHud({
  t,
  now,
  cursor,
  zoom,
  measureMode,
  measureCount,
  measureDistanceKm,
  onClearMeasure,
  followLabel,
  onStopFollow,
}: BottomHudProps) {
  return (
    <>
      {/* Active measure distance banner */}
      {measureMode && (
        <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-3 rounded-md border border-amber-500/60 bg-[#141008]/95 px-4 py-2 text-xs text-amber-100 backdrop-blur-md">
          {measureCount < 2 ? (
            <span>{t.measureActive}</span>
          ) : (
            <span className="font-mono tabular-nums">
              {t.measureDistance}:{' '}
              <strong className="text-amber-300">{measureDistanceKm.toFixed(2)} km</strong>{' '}
              <span className="text-amber-200/70">
                ({(measureDistanceKm * 0.539957).toFixed(1)} nm · {measureCount} {t.measurePoints})
              </span>
            </span>
          )}
          {measureCount > 0 && (
            <button
              type="button"
              onClick={onClearMeasure}
              className="inline-flex items-center gap-1 rounded border border-amber-500/40 px-2 py-0.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20"
            >
              <Trash2 className="h-3 w-3" />
              <span>{t.clearMeasure}</span>
            </button>
          )}
        </div>
      )}

      {/* Active Follow Mode indicator */}
      {followLabel && !measureMode && (
        <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-3 rounded-md border border-cyan-500/60 bg-[#07151B]/95 px-3.5 py-1.5 text-xs text-cyan-100 backdrop-blur-md">
          <span className="truncate max-w-[200px]">
            ● {t.following}: <strong className="font-mono">{followLabel}</strong>
          </span>
          <button
            type="button"
            onClick={onStopFollow}
            className="shrink-0 rounded border border-cyan-500/40 px-2 py-0.5 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20"
          >
            {t.stopFollow}
          </button>
        </div>
      )}

      {/* Desktop bottom-right compact readout & legend */}
      <div className="pointer-events-none absolute bottom-6 right-3 z-10 hidden flex-col items-end gap-1.5 md:flex">
        <div className="flex items-center gap-3 rounded border border-slate-800/80 bg-[#090D16]/88 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-sm">
          <span>
            <span className="text-cyan-400">●</span> {t.legendMoving}
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span>
            <span className="text-amber-400">▲</span> {t.legendSeismic}
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span>
            <span className="text-slate-400">■</span> {t.legendStationary}
          </span>
        </div>

        <div className="flex items-center gap-3 rounded border border-slate-800/80 bg-[#090D16]/88 px-3 py-1 font-mono text-[11px] tabular-nums text-slate-300 backdrop-blur-sm">
          <span>
            {t.cursorLabel}: {cursor ? formatCoord(cursor.lat, cursor.lon) : '—'}
          </span>
          <span className="text-slate-700" aria-hidden="true">|</span>
          <span>
            {t.zoomLabel}: {zoom.toFixed(1)}
          </span>
          <span className="text-slate-700" aria-hidden="true">|</span>
          <span>
            {t.utcTime} {formatUtcTime(now)}
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span className="text-cyan-300">
            {t.bstTime} {formatDhakaTime(now)}
          </span>
        </div>
      </div>
    </>
  );
}
