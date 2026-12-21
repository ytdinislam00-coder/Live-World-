import {
  Anchor,
  ChevronLeft,
  CloudRain,
  Compass,
  MoonStar,
  Plane,
  RefreshCw,
  Ruler,
  Satellite,
  Search,
  SlidersHorizontal,
  Waves,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { BOOKMARK_PRESETS } from '../data/ports';
import type {
  BasemapStyle,
  BookmarkPreset,
  Language,
  LayerVisibility,
  MotionFilter,
  ProjectionMode,
  SearchResult,
} from '../types/telemetry';
import type { Translations } from '../utils/i18n';
import { PWAInstallButton } from './PWAInstallButton';

interface ControlPanelProps {
  t: Translations;
  lang: Language;
  open: boolean;
  onToggleOpen: () => void;
  projection: ProjectionMode;
  onChangeProjection: (mode: ProjectionMode) => void;
  measureMode: boolean;
  onToggleMeasure: () => void;
  motionFilter: MotionFilter;
  onChangeMotionFilter: (filter: MotionFilter) => void;
  layers: LayerVisibility;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  basemap: BasemapStyle;
  onChangeBasemap: (style: BasemapStyle) => void;
  radarOpacity: number;
  onChangeRadarOpacity: (val: number) => void;
  radarAvailable: boolean;
  radarTimeLabel: string | null;
  counts: {
    movingFlights: number;
    stationaryFlights: number;
    satellites: number;
    activeQuakes: number;
    settledQuakes: number;
    hubs: number;
    totalMoving: number;
    totalStationary: number;
  };
  loading: boolean;
  hasError: boolean;
  lastUpdatedLabel: string;
  onRefresh: () => void;
  onSelectSearchResult: (result: SearchResult) => void;
  onSelectBookmark: (preset: BookmarkPreset) => void;
  onToggleLanguage: () => void;
}

export function ControlPanel({
  t,
  lang,
  open,
  onToggleOpen,
  projection,
  onChangeProjection,
  measureMode,
  onToggleMeasure,
  motionFilter,
  onChangeMotionFilter,
  layers,
  onToggleLayer,
  basemap,
  onChangeBasemap,
  radarOpacity,
  onChangeRadarOpacity,
  radarAvailable,
  radarTimeLabel,
  counts,
  loading,
  hasError,
  lastUpdatedLabel,
  onRefresh,
  onSelectSearchResult,
  onSelectBookmark,
  onToggleLanguage,
}: ControlPanelProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}&lang=${lang}`);
        if (!res.ok) throw new Error('Search failed');
        const data = (await res.json()) as { results?: SearchResult[] };
        setResults(data.results || []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [query, lang]);

  const handlePickResult = (item: SearchResult) => {
    onSelectSearchResult(item);
    setQuery(item.name);
    setSearchFocused(false);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        className="absolute left-3 top-3 z-20 inline-flex items-center gap-2 rounded-md border border-slate-700/80 bg-[#0D121D]/92 px-3.5 py-2 text-xs font-medium text-slate-100 backdrop-blur-md transition-colors hover:border-cyan-500/60 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-400" />
        <span>{t.showPanel}</span>
      </button>
    );
  }

  return (
    <aside className="absolute inset-x-0 bottom-0 z-20 flex max-h-[68vh] flex-col border-t border-slate-800 bg-[#0B1019]/96 backdrop-blur-md md:inset-y-0 md:left-0 md:right-auto md:max-h-none md:w-[324px] md:border-r md:border-t-0">
      {/* Header row inside console */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
          <span>{t.controlsTitle}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="rounded px-2 py-1 font-mono text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-cyan-300"
          >
            {lang === 'bn' ? 'EN' : 'বাংলা'}
          </button>
          <button
            type="button"
            onClick={onToggleOpen}
            aria-label={t.hidePanel}
            className="rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
          >
            <ChevronLeft className="hidden h-4 w-4 md:block" />
            <X className="h-4 w-4 md:hidden" />
          </button>
        </div>
      </div>

      {/* Scrollable console content */}
      <div className="panel-scroll flex-1 space-y-5 overflow-y-auto px-4 py-4">
        {/* Mobile quick view toggles (desktop has them in TopBar) */}
        <div className="grid grid-cols-3 gap-1 rounded-md bg-slate-900/90 p-1 md:hidden">
          <button
            type="button"
            onClick={() => onChangeProjection('globe')}
            className={`rounded px-2 py-1.5 text-xs font-medium transition-colors ${
              projection === 'globe' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400'
            }`}
          >
            {t.navGlobe}
          </button>
          <button
            type="button"
            onClick={() => onChangeProjection('mercator')}
            className={`rounded px-2 py-1.5 text-xs font-medium transition-colors ${
              projection === 'mercator' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400'
            }`}
          >
            {t.navFlat}
          </button>
          <button
            type="button"
            onClick={onToggleMeasure}
            className={`inline-flex items-center justify-center gap-1 rounded px-2 py-1.5 text-xs font-medium transition-colors ${
              measureMode ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400'
            }`}
          >
            <Ruler className="h-3 w-3" />
            <span>{t.navMeasure}</span>
          </button>
        </div>

        {/* Place Search */}
        <div className="relative">
          <label className="sr-only" htmlFor="place-search-input">
            {t.searchPlaceholder}
          </label>
          <div className="flex items-center gap-2 rounded-md border border-slate-700/80 bg-[#070B12] px-3 py-2 focus-within:border-cyan-500/80">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              id="place-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              placeholder={t.searchPlaceholder}
              className="w-full bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none md:text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                }}
                className="text-slate-500 hover:text-slate-300"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {searchFocused && query.trim().length >= 2 && (
            <div className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-md border border-slate-700 bg-[#0D1320] shadow-lg">
              {searching ? (
                <div className="px-3 py-2.5 text-xs text-slate-400">{t.searching}</div>
              ) : results.length === 0 ? (
                <div className="px-3 py-2.5 text-xs text-slate-400">{t.noResults}</div>
              ) : (
                <ul className="divide-y divide-slate-800/80">
                  {results.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onMouseDown={() => handlePickResult(item)}
                        className="flex w-full flex-col px-3 py-2 text-left transition-colors hover:bg-slate-800/80"
                      >
                        <span className="truncate text-xs font-medium text-slate-100">{item.name}</span>
                        <span className="truncate text-[11px] text-slate-400">{item.displayName}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Live Moving vs Stationary Overview Counters */}
        <section className="grid grid-cols-2 gap-3 border-b border-slate-800/80 pb-4">
          <div>
            <div className="text-[11px] text-slate-400">{t.movingSummary}</div>
            <div className="mt-0.5 flex items-baseline gap-1.5 font-mono text-xl font-semibold tabular-nums text-cyan-300">
              <span>{counts.totalMoving}</span>
              <span className="font-sans text-[11px] font-normal text-slate-400">●</span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">{t.stationarySummary}</div>
            <div className="mt-0.5 flex items-baseline gap-1.5 font-mono text-xl font-semibold tabular-nums text-slate-200">
              <span>{counts.totalStationary}</span>
              <span className="font-sans text-[11px] font-normal text-slate-500">■</span>
            </div>
          </div>
        </section>

        {/* Motion State Filter */}
        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-slate-300">{t.motionFilterTitle}</h2>
          <div className="grid grid-cols-3 gap-1 rounded-md bg-slate-900 p-1">
            {(
              [
                { id: 'all', label: t.filterAll },
                { id: 'moving', label: t.filterMoving },
                { id: 'stationary', label: t.filterStationary },
              ] as Array<{ id: MotionFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeMotionFilter(opt.id)}
                className={`whitespace-nowrap rounded px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                  motionFilter === opt.id
                    ? opt.id === 'moving'
                      ? 'bg-cyan-500/20 text-cyan-200'
                      : opt.id === 'stationary'
                        ? 'bg-slate-700 text-slate-100'
                        : 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Layers Checklist */}
        <section className="space-y-2 border-t border-slate-800/80 pt-4">
          <h2 className="text-xs font-semibold text-slate-300">{t.layersTitle}</h2>
          <div className="divide-y divide-slate-800/60">
            <LayerRow
              active={layers.flights}
              icon={<Plane className="h-4 w-4 text-cyan-400" />}
              title={t.layerFlights}
              desc={t.layerFlightsDesc}
              meta={`${counts.movingFlights} / ${counts.stationaryFlights}`}
              onToggle={() => onToggleLayer('flights')}
            />
            <LayerRow
              active={layers.satellites}
              icon={<Satellite className="h-4 w-4 text-sky-400" />}
              title={t.layerSatellites}
              desc={t.layerSatellitesDesc}
              meta={`${counts.satellites}`}
              onToggle={() => onToggleLayer('satellites')}
            />
            <LayerRow
              active={layers.earthquakes}
              icon={<Waves className="h-4 w-4 text-amber-400" />}
              title={t.layerEarthquakes}
              desc={t.layerEarthquakesDesc}
              meta={`${counts.activeQuakes} / ${counts.settledQuakes}`}
              onToggle={() => onToggleLayer('earthquakes')}
            />
            <LayerRow
              active={layers.hubs}
              icon={<Anchor className="h-4 w-4 text-slate-300" />}
              title={t.layerHubs}
              desc={t.layerHubsDesc}
              meta={`${counts.hubs}`}
              onToggle={() => onToggleLayer('hubs')}
            />
            <LayerRow
              active={layers.radar}
              icon={<CloudRain className="h-4 w-4 text-teal-400" />}
              title={t.layerRadar}
              desc={radarAvailable && radarTimeLabel ? `${t.layerRadarDesc} · ${radarTimeLabel}` : t.layerRadarDesc}
              meta={radarAvailable ? 'LIVE' : '—'}
              onToggle={() => onToggleLayer('radar')}
            />
            {layers.radar && radarAvailable && (
              <div className="py-2.5 pl-6">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{t.radarOpacity}</span>
                  <span className="font-mono tabular-nums">{Math.round(radarOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={0.9}
                  step={0.05}
                  value={radarOpacity}
                  onChange={(e) => onChangeRadarOpacity(Number(e.target.value))}
                  className="mt-1.5 h-1.5 w-full cursor-pointer accent-cyan-400"
                />
              </div>
            )}
            <LayerRow
              active={layers.terminator}
              icon={<MoonStar className="h-4 w-4 text-indigo-300" />}
              title={t.layerTerminator}
              desc={t.layerTerminatorDesc}
              onToggle={() => onToggleLayer('terminator')}
            />
          </div>
        </section>

        {/* Basemap Switcher */}
        <section className="space-y-2 border-t border-slate-800/80 pt-4">
          <h2 className="text-xs font-semibold text-slate-300">{t.basemapTitle}</h2>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'satellite', label: t.baseSatellite },
                { id: 'hybrid', label: t.baseHybrid },
                { id: 'topo', label: t.baseTopo },
                { id: 'dark', label: t.baseDark },
              ] as Array<{ id: BasemapStyle; label: string }>
            ).map((style) => (
              <button
                key={style.id}
                type="button"
                onClick={() => onChangeBasemap(style.id)}
                className={`rounded-md border px-2.5 py-2 text-xs font-medium transition-colors ${
                  basemap === style.id
                    ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {style.label}
              </button>
            ))}
          </div>
        </section>

        {/* Quick Global Bookmarks */}
        <section className="space-y-2 border-t border-slate-800/80 pt-4">
          <h2 className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Compass className="h-3.5 w-3.5 text-slate-400" />
            <span>{t.bookmarksTitle}</span>
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {BOOKMARK_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectBookmark(preset)}
                className={`rounded border px-2.5 py-1 text-xs transition-colors ${
                  preset.followIss
                    ? 'border-cyan-500/50 bg-cyan-500/10 font-medium text-cyan-200 hover:bg-cyan-500/20'
                    : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                {lang === 'bn' ? preset.labelBn : preset.labelEn}
              </button>
            ))}
          </div>
        </section>

        {/* Install App (PWA) */}
        <section className="border-t border-slate-800/80 pt-4">
          <PWAInstallButton lang={lang} />
        </section>
      </div>

      {/* Footer refresh bar */}
      <div className="flex shrink-0 items-center justify-between border-t border-slate-800/80 bg-[#080C14] px-4 py-2.5 text-[11px] text-slate-400">
        <div className="min-w-0 truncate">
          {loading ? (
            <span className="text-cyan-300">{t.loadingLive}</span>
          ) : hasError ? (
            <span className="text-amber-300">{t.feedError}</span>
          ) : (
            <span className="font-mono tabular-nums">
              {t.updatedAt}: {lastUpdatedLabel}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="ml-2 inline-flex shrink-0 items-center gap-1.5 rounded border border-slate-700/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-200 disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          <span>{t.refreshData}</span>
        </button>
      </div>
    </aside>
  );
}

interface LayerRowProps {
  active: boolean;
  icon: React.ReactNode;
  title: string;
  desc: string;
  meta?: string;
  onToggle: () => void;
}

function LayerRow({ active, icon, title, desc, meta, onToggle }: LayerRowProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-start justify-between gap-3 py-2.5 text-left transition-colors hover:bg-slate-900/40"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <div className={`mt-0.5 shrink-0 ${active ? 'opacity-100' : 'opacity-35'}`}>{icon}</div>
        <div className="min-w-0">
          <div className={`flex items-baseline gap-2 text-xs font-medium ${active ? 'text-slate-100' : 'text-slate-400'}`}>
            <span className="truncate">{title}</span>
            {meta && (
              <span className="shrink-0 font-mono text-[10px] tabular-nums text-slate-500">{meta}</span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{desc}</p>
        </div>
      </div>
      <span
        aria-hidden="true"
        className={`mt-0.5 inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-colors ${
          active ? 'border-cyan-400/70 bg-cyan-500/25' : 'border-slate-700 bg-slate-900'
        }`}
      >
        <span
          className={`h-2.5 w-2.5 rounded-full transition-transform ${
            active ? 'translate-x-3.5 bg-cyan-300' : 'translate-x-0.5 bg-slate-500'
          }`}
        />
      </span>
    </button>
  );
}
