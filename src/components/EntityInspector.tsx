import { Crosshair, ExternalLink, Navigation, X } from 'lucide-react';
import type { Language, SelectedEntity } from '../types/telemetry';
import { compassDirection, formatCoord } from '../utils/geo';
import type { Translations } from '../utils/i18n';

interface EntityInspectorProps {
  t: Translations;
  lang: Language;
  selected: SelectedEntity | null;
  followTargetId: string | null;
  onClose: () => void;
  onCenter: (lat: number, lon: number, zoom?: number) => void;
  onToggleFollow: (targetId: string) => void;
}

export function EntityInspector({
  t,
  lang,
  selected,
  followTargetId,
  onClose,
  onCenter,
  onToggleFollow,
}: EntityInspectorProps) {
  if (!selected) return null;

  const isFollowing =
    (selected.kind === 'flight' && followTargetId === selected.data.id) ||
    (selected.kind === 'satellite' && followTargetId === selected.data.id);

  return (
    <section className="absolute right-3 top-3 z-20 w-[calc(100vw-24px)] max-w-[330px] overflow-hidden rounded-md border border-slate-700/85 bg-[#0C111C]/95 backdrop-blur-md">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-800/90 px-4 py-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-slate-400">
            {selected.kind === 'flight' && t.flightTitle}
            {selected.kind === 'satellite' && t.satTitle}
            {selected.kind === 'earthquake' && t.quakeTitle}
            {selected.kind === 'hub' && t.hubTitle}
            {selected.kind === 'point' && t.inspectTitle}
          </div>
          <h3 className="mt-0.5 truncate text-base font-semibold text-slate-50">
            {selected.kind === 'flight' && selected.data.callsign}
            {selected.kind === 'satellite' && selected.data.name}
            {selected.kind === 'earthquake' && `M${selected.data.magnitude.toFixed(1)} · ${selected.data.place}`}
            {selected.kind === 'hub' && (lang === 'bn' ? selected.data.nameBn : selected.data.nameEn)}
            {selected.kind === 'point' &&
              (selected.data.loading
                ? t.searching
                : selected.data.placeName
                  ? selected.data.placeName.split(',').slice(0, 2).join(', ')
                  : formatCoord(selected.data.lat, selected.data.lon))}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="shrink-0 rounded p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="panel-scroll max-h-[55vh] space-y-3 overflow-y-auto px-4 py-3 text-xs">
        {/* Flight Telemetry */}
        {selected.kind === 'flight' && (
          <>
            <StatusLine
              tone={selected.data.movementState === 'moving' ? 'cyan' : 'slate'}
              glyph={selected.data.movementState === 'moving' ? '●' : '■'}
              label={selected.data.movementState === 'moving' ? t.statusMoving : t.statusStationary}
              note={selected.data.onGround ? t.groundedNote : t.inFlightNote}
            />
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-800/80 pt-3">
              <Metric label={t.altitude} value={`${selected.data.altitudeM.toLocaleString()} m`} sub={`${selected.data.altitudeFt.toLocaleString()} ft`} />
              <Metric label={t.speed} value={`${selected.data.speedKmh} km/h`} sub={`${selected.data.speedKts} kts`} />
              <Metric label={t.heading} value={`${selected.data.heading}° ${compassDirection(selected.data.heading)}`} />
              <Metric label={t.verticalRate} value={`${selected.data.verticalRateFpm > 0 ? '+' : ''}${selected.data.verticalRateFpm} fpm`} />
              {selected.data.registration && <Metric label={t.registration} value={selected.data.registration} />}
              {selected.data.aircraftType && <Metric label={t.aircraftType} value={selected.data.aircraftType} />}
            </div>
            <CoordRow label={t.coordinates} lat={selected.data.lat} lon={selected.data.lon} source="ADSB.lol" />
            <div className="flex gap-2 pt-1">
              <ActionBtn
                active={isFollowing}
                icon={<Navigation className="h-3.5 w-3.5" />}
                label={isFollowing ? t.stopFollow : t.follow}
                onClick={() => onToggleFollow(selected.data.id)}
              />
              <ActionBtn
                icon={<Crosshair className="h-3.5 w-3.5" />}
                label={t.centerHere}
                onClick={() => onCenter(selected.data.lat, selected.data.lon, 7)}
              />
            </div>
          </>
        )}

        {/* Satellite Telemetry */}
        {selected.kind === 'satellite' && (
          <>
            <StatusLine tone="cyan" glyph="●" label={t.statusMoving} note={t.orbitNote} />
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-800/80 pt-3">
              <Metric label={t.altitude} value={`${selected.data.altitudeKm.toFixed(1)} km`} />
              <Metric label={t.speed} value={`${selected.data.velocityKmh.toLocaleString()} km/h`} sub={`${selected.data.velocityKms} km/s`} />
              <Metric label={t.footprint} value={`${selected.data.footprintKm.toLocaleString()} km`} />
              <Metric label={t.noradId} value={String(selected.data.catnr)} />
            </div>
            <CoordRow label={t.coordinates} lat={selected.data.lat} lon={selected.data.lon} source="CelesTrak / SGP4" />
            <div className="flex gap-2 pt-1">
              <ActionBtn
                active={isFollowing}
                icon={<Navigation className="h-3.5 w-3.5" />}
                label={isFollowing ? t.stopFollow : t.follow}
                onClick={() => onToggleFollow(selected.data.id)}
              />
              <ActionBtn
                icon={<Crosshair className="h-3.5 w-3.5" />}
                label={t.centerHere}
                onClick={() => onCenter(selected.data.lat, selected.data.lon, 3.2)}
              />
            </div>
          </>
        )}

        {/* Earthquake Telemetry */}
        {selected.kind === 'earthquake' && (
          <>
            <StatusLine
              tone={selected.data.movementState === 'moving' ? 'amber' : 'slate'}
              glyph={selected.data.movementState === 'moving' ? '▲' : '■'}
              label={selected.data.movementState === 'moving' ? t.statusActiveQuake : t.statusSettledQuake}
            />
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-800/80 pt-3">
              <Metric label={t.magnitude} value={`M ${selected.data.magnitude.toFixed(1)}`} />
              <Metric label={t.depth} value={`${selected.data.depthKm} km`} />
              <Metric
                label={t.age}
                value={
                  selected.data.ageMinutes < 60
                    ? `${selected.data.ageMinutes} ${t.minutesAgo}`
                    : `${(selected.data.ageMinutes / 60).toFixed(1)} ${t.hoursAgo}`
                }
              />
              <Metric label={t.tsunamiFlag} value={selected.data.tsunami ? t.yes : t.no} />
            </div>
            <CoordRow label={t.coordinates} lat={selected.data.lat} lon={selected.data.lon} source="USGS" />
            <div className="flex gap-2 pt-1">
              <ActionBtn
                icon={<Crosshair className="h-3.5 w-3.5" />}
                label={t.centerHere}
                onClick={() => onCenter(selected.data.lat, selected.data.lon, 6)}
              />
              {selected.data.url && (
                <a
                  href={selected.data.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/60 hover:text-amber-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{t.openUsgs}</span>
                </a>
              )}
            </div>
          </>
        )}

        {/* Stationary Hub / Port / Landmark */}
        {selected.kind === 'hub' && (
          <>
            <StatusLine tone="slate" glyph="■" label={t.statusStationary} note={t.stationaryNote} />
            <p className="border-t border-slate-800/80 pt-3 leading-relaxed text-slate-300">
              {lang === 'bn' ? selected.data.detailBn : selected.data.detailEn}
            </p>
            <div className="text-[11px] text-slate-400">
              {lang === 'bn' ? selected.data.countryBn : selected.data.countryEn}
            </div>
            <CoordRow label={t.coordinates} lat={selected.data.lat} lon={selected.data.lon} source="Static Hub" />
            <ActionBtn
              icon={<Crosshair className="h-3.5 w-3.5" />}
              label={t.centerHere}
              onClick={() => onCenter(selected.data.lat, selected.data.lon, 11.5)}
            />
          </>
        )}

        {/* Arbitrary Map Point + Live Open-Meteo Weather */}
        {selected.kind === 'point' && (
          <>
            {selected.data.placeName && (
              <p className="leading-relaxed text-slate-300">{selected.data.placeName}</p>
            )}
            {selected.data.weather ? (
              <div className="space-y-2 border-t border-slate-800/80 pt-3">
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
                  <span>{t.weatherTitle}</span>
                  <span>{selected.data.weather.isDay ? t.daytime : t.nighttime}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                  <Metric
                    label={t.temperature}
                    value={selected.data.weather.temperatureC !== null ? `${selected.data.weather.temperatureC}°C` : '—'}
                  />
                  <Metric
                    label={t.wind}
                    value={
                      selected.data.weather.windSpeedKmh !== null
                        ? `${selected.data.weather.windSpeedKmh} km/h`
                        : '—'
                    }
                    sub={
                      selected.data.weather.windDirectionDeg !== null
                        ? compassDirection(selected.data.weather.windDirectionDeg)
                        : undefined
                    }
                  />
                  <Metric
                    label={t.clouds}
                    value={selected.data.weather.cloudCoverPct !== null ? `${selected.data.weather.cloudCoverPct}%` : '—'}
                  />
                  <Metric
                    label={t.humidity}
                    value={selected.data.weather.humidityPct !== null ? `${selected.data.weather.humidityPct}%` : '—'}
                  />
                  <Metric
                    label={t.precipitation}
                    value={
                      selected.data.weather.precipitationMm !== null
                        ? `${selected.data.weather.precipitationMm} mm`
                        : '—'
                    }
                  />
                  <Metric
                    label={t.elevation}
                    value={
                      selected.data.weather.elevationM !== null
                        ? `${Math.round(selected.data.weather.elevationM)} m`
                        : '—'
                    }
                  />
                </div>
              </div>
            ) : selected.data.loading ? (
              <div className="border-t border-slate-800/80 pt-3 text-slate-400">{t.loadingLive}</div>
            ) : null}
            <CoordRow label={t.coordinates} lat={selected.data.lat} lon={selected.data.lon} source="Open-Meteo / OSM" />
          </>
        )}
      </div>
    </section>
  );
}

function StatusLine({
  tone,
  glyph,
  label,
  note,
}: {
  tone: 'cyan' | 'amber' | 'slate';
  glyph: string;
  label: string;
  note?: string;
}) {
  const color =
    tone === 'cyan' ? 'text-cyan-300' : tone === 'amber' ? 'text-amber-300' : 'text-slate-300';
  return (
    <div className="space-y-1">
      <div className={`flex items-center gap-1.5 text-xs font-medium ${color}`}>
        <span>{glyph}</span>
        <span>{label}</span>
      </div>
      {note && <p className="text-[11px] leading-snug text-slate-400">{note}</p>}
    </div>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="text-[10px] text-slate-400">{label}</div>
      <div className="mt-0.5 flex items-baseline gap-1.5 font-mono text-sm font-medium tabular-nums text-slate-100">
        <span>{value}</span>
        {sub && <span className="text-[10px] font-normal text-slate-400">{sub}</span>}
      </div>
    </div>
  );
}

function CoordRow({ label, lat, lon, source }: { label: string; lat: number; lon: number; source: string }) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px]">
      <span className="text-slate-400">{label}</span>
      <span className="font-mono tabular-nums text-slate-200">{formatCoord(lat, lon)}</span>
      <span className="sr-only">{source}</span>
    </div>
  );
}

function ActionBtn({
  icon,
  label,
  onClick,
  active,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
        active
          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
          : 'border-slate-700 bg-slate-900/70 text-slate-200 hover:border-cyan-500/60 hover:text-cyan-200'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
