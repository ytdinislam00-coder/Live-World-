/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomHud } from './components/BottomHud';
import { ControlPanel } from './components/ControlPanel';
import { EntityInspector } from './components/EntityInspector';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { type CameraTarget, SatelliteMap } from './components/SatelliteMap';
import { TopBar } from './components/TopBar';
import { STATIONARY_HUBS } from './data/ports';
import type {
  BasemapStyle,
  BookmarkPreset,
  EarthquakeRecord,
  FlightRecord,
  InspectResult,
  Language,
  LayerVisibility,
  MotionFilter,
  ProjectionMode,
  SatellitePosition,
  SatelliteTle,
  SearchResult,
  SelectedEntity,
  WeatherRadarPayload,
} from './types/telemetry';
import { formatDhakaTime, formatUtcTime, totalPathDistanceKm } from './utils/geo';
import { getT } from './utils/i18n';
import { buildPropagators, propagateSatellite, type PropagatorRecord } from './utils/satellites';

export default function App() {
  const [lang, setLang] = useState<Language>('bn');
  const [projection, setProjection] = useState<ProjectionMode>('globe');
  const [basemap, setBasemap] = useState<BasemapStyle>('hybrid');
  const [motionFilter, setMotionFilter] = useState<MotionFilter>('all');
  const [panelOpen, setPanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true,
  );
  const [layers, setLayers] = useState<LayerVisibility>({
    flights: true,
    satellites: true,
    earthquakes: true,
    hubs: true,
    radar: true,
    terminator: true,
  });
  const [radarOpacity, setRadarOpacity] = useState(0.5);

  const [flights, setFlights] = useState<FlightRecord[]>([]);
  const [earthquakes, setEarthquakes] = useState<EarthquakeRecord[]>([]);
  const [radar, setRadar] = useState<WeatherRadarPayload | null>(null);
  const [propagators, setPropagators] = useState<PropagatorRecord[]>([]);
  const [satellites, setSatellites] = useState<SatellitePosition[]>([]);

  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  const [selected, setSelected] = useState<SelectedEntity | null>(null);
  const [followTargetId, setFollowTargetId] = useState<string | null>(null);
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);
  const [locating, setLocating] = useState(false);

  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<Array<[number, number]>>([]);
  const [cursor, setCursor] = useState<{ lat: number; lon: number } | null>(null);
  const [zoom, setZoom] = useState(2.3);

  const t = useMemo(() => getT(lang), [lang]);
  const nonceRef = useRef(1);

  const flyTo = useCallback((lat: number, lon: number, targetZoom: number, pitch = 0) => {
    nonceRef.current += 1;
    setCameraTarget({ lat, lon, zoom: targetZoom, pitch, nonce: nonceRef.current });
  }, []);

  // Track optional focus region so the live SSE stream prioritizes the user's current area
  const [focusRegion, setFocusRegion] = useState<{ lat: number; lon: number } | null>({
    lat: 23.81,
    lon: 90.41,
  });

  // Fetch earthquakes, weather radar, and optional focused flights on demand
  const fetchLiveFeeds = useCallback(async (focus?: { lat: number; lon: number }) => {
    if (focus) {
      setFocusRegion(focus);
    }
    setLoading(true);
    setHasError(false);

    const flightUrl = focus
      ? `/api/flights?lat=${focus.lat.toFixed(2)}&lon=${focus.lon.toFixed(2)}`
      : '/api/flights';

    const [flRes, eqRes, radRes] = await Promise.allSettled([
      fetch(flightUrl).then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
      fetch('/api/earthquakes').then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
      fetch('/api/weather-radar').then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
    ]);

    let anyFail = false;

    if (flRes.status === 'fulfilled' && Array.isArray(flRes.value.flights)) {
      setFlights(flRes.value.flights);
    } else {
      anyFail = true;
    }

    if (eqRes.status === 'fulfilled' && Array.isArray(eqRes.value.earthquakes)) {
      setEarthquakes(eqRes.value.earthquakes);
    } else {
      anyFail = true;
    }

    if (radRes.status === 'fulfilled') {
      setRadar(radRes.value as WeatherRadarPayload);
    }

    setHasError(anyFail);
    setLastUpdated(new Date());
    setLoading(false);
  }, []);

  // Fetch satellite TLEs once (and every 30 min)
  const fetchTles = useCallback(async () => {
    try {
      const res = await fetch('/api/satellites/tles');
      if (!res.ok) return;
      const data = (await res.json()) as { tles?: SatelliteTle[] };
      if (Array.isArray(data.tles) && data.tles.length > 0) {
        setPropagators(buildPropagators(data.tles));
      }
    } catch {
      // Non-fatal
    }
  }, []);

  // Initial load & periodic slower feeds (earthquakes / radar / TLEs)
  useEffect(() => {
    void fetchLiveFeeds();
    void fetchTles();

    const secondaryInterval = window.setInterval(async () => {
      const [eqRes, radRes] = await Promise.allSettled([
        fetch('/api/earthquakes').then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
        fetch('/api/weather-radar').then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
      ]);
      if (eqRes.status === 'fulfilled' && Array.isArray(eqRes.value.earthquakes)) {
        setEarthquakes(eqRes.value.earthquakes);
      }
      if (radRes.status === 'fulfilled') {
        setRadar(radRes.value as WeatherRadarPayload);
      }
    }, 45_000);

    const tleInterval = window.setInterval(() => {
      void fetchTles();
    }, 30 * 60_000);

    return () => {
      window.clearInterval(secondaryInterval);
      window.clearInterval(tleInterval);
    };
  }, [fetchLiveFeeds, fetchTles]);

  // Direct Server-Sent Events live flight stream (~every 2.2s, zero polling delay)
  useEffect(() => {
    if (typeof EventSource === 'undefined') {
      const fallback = window.setInterval(() => {
        void fetch('/api/flights')
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data && Array.isArray(data.flights)) {
              setFlights(data.flights);
              setLastUpdated(new Date());
            }
          })
          .catch(() => undefined);
      }, 4000);
      return () => window.clearInterval(fallback);
    }

    const qs = focusRegion
      ? `?lat=${focusRegion.lat.toFixed(2)}&lon=${focusRegion.lon.toFixed(2)}`
      : '';
    const es = new EventSource(`/api/stream/flights${qs}`);

    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as { flights?: FlightRecord[]; updatedAt?: number };
        if (Array.isArray(data.flights) && data.flights.length > 0) {
          setFlights(data.flights);
          setLastUpdated(new Date(data.updatedAt || Date.now()));
          setHasError(false);
          setLoading(false);
        }
      } catch {
        // Ignore malformed SSE packet
      }
    };

    es.onerror = () => {
      // Browser EventSource automatically reconnects cleanly
    };

    return () => {
      es.close();
    };
  }, [focusRegion?.lat, focusRegion?.lon]);

  // 1-second orbital propagation & live clock tick
  useEffect(() => {
    const tick = () => {
      const current = new Date();
      setNow(current);
      if (propagators.length > 0) {
        const nextSats = propagators
          .map((rec) => propagateSatellite(rec, current))
          .filter((x): x is SatellitePosition => x !== null);
        setSatellites(nextSats);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [propagators]);

  // Keep selected moving entity's telemetry card updated in real time
  useEffect(() => {
    if (!selected) return;
    if (selected.kind === 'satellite') {
      const fresh = satellites.find((s) => s.id === selected.data.id);
      if (fresh) {
        setSelected({ kind: 'satellite', data: fresh });
      }
    } else if (selected.kind === 'flight') {
      const fresh = flights.find((f) => f.id === selected.data.id);
      if (fresh) {
        setSelected({ kind: 'flight', data: fresh });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [satellites, flights]);

  const followLabel = useMemo(() => {
    if (!followTargetId) return null;
    const sat = satellites.find((s) => s.id === followTargetId);
    if (sat) return sat.name.split(' (')[0];
    const fl = flights.find((f) => f.id === followTargetId);
    if (fl) return fl.callsign;
    return null;
  }, [followTargetId, satellites, flights]);

  // Summary live counts
  const counts = useMemo(() => {
    const movingFlights = flights.filter((f) => f.movementState === 'moving').length;
    const stationaryFlights = flights.filter((f) => f.movementState === 'stationary').length;
    const activeQuakes = earthquakes.filter((q) => q.movementState === 'moving').length;
    const settledQuakes = earthquakes.filter((q) => q.movementState === 'stationary').length;
    const hubs = STATIONARY_HUBS.length;
    return {
      movingFlights,
      stationaryFlights,
      satellites: satellites.length,
      activeQuakes,
      settledQuakes,
      hubs,
      totalMoving: movingFlights + satellites.length + activeQuakes,
      totalStationary: stationaryFlights + settledQuakes + hubs,
    };
  }, [flights, earthquakes, satellites]);

  const measureDistanceKm = useMemo(() => totalPathDistanceKm(measurePoints), [measurePoints]);

  const radarTimeLabel = useMemo(() => {
    if (!radar?.radarTime) return null;
    const d = new Date(radar.radarTime);
    return lang === 'bn' ? `${formatDhakaTime(d)} BST` : `${formatUtcTime(d)} UTC`;
  }, [radar, lang]);

  const lastUpdatedLabel = useMemo(() => {
    if (!lastUpdated) return '—';
    return lang === 'bn' ? formatDhakaTime(lastUpdated) : `${formatUtcTime(lastUpdated)} UTC`;
  }, [lastUpdated, lang]);

  // Handlers
  const handleToggleLayer = useCallback((key: keyof LayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleToggleMeasure = useCallback(() => {
    setMeasureMode((prev) => {
      if (prev) setMeasurePoints([]);
      return !prev;
    });
  }, []);

  const handleAddMeasurePoint = useCallback((lon: number, lat: number) => {
    setMeasurePoints((prev) => [...prev, [lon, lat]]);
  }, []);

  const handleInspectPoint = useCallback(
    async (lat: number, lon: number, presetPlaceName?: string) => {
      const initial: InspectResult = {
        lat,
        lon,
        placeName: presetPlaceName || null,
        weather: null,
        updatedAt: Date.now(),
        loading: true,
      };
      setSelected({ kind: 'point', data: initial });

      try {
        const res = await fetch(`/api/inspect?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&lang=${lang}`);
        if (!res.ok) throw new Error('Inspect error');
        const data = (await res.json()) as InspectResult;
        setSelected((curr) =>
          curr?.kind === 'point' && Math.abs(curr.data.lat - lat) < 0.001 && Math.abs(curr.data.lon - lon) < 0.001
            ? { kind: 'point', data: { ...data, loading: false } }
            : curr,
        );
      } catch {
        setSelected((curr) =>
          curr?.kind === 'point'
            ? { kind: 'point', data: { ...curr.data, loading: false } }
            : curr,
        );
      }
    },
    [lang],
  );

  const handleSelectSearchResult = useCallback(
    (result: SearchResult) => {
      setFollowTargetId(null);
      flyTo(result.lat, result.lon, 10.5, 22);
      void handleInspectPoint(result.lat, result.lon, result.displayName);
      void fetchLiveFeeds({ lat: result.lat, lon: result.lon });
    },
    [flyTo, handleInspectPoint, fetchLiveFeeds],
  );

  const handleSelectBookmark = useCallback(
    (preset: BookmarkPreset) => {
      if (preset.followIss) {
        const iss = satellites.find((s) => s.catnr === 25544);
        if (iss) {
          setSelected({ kind: 'satellite', data: iss });
          setFollowTargetId(iss.id);
          flyTo(iss.lat, iss.lon, preset.zoom, 0);
        }
        return;
      }
      setFollowTargetId(null);
      flyTo(preset.lat, preset.lon, preset.zoom, preset.pitch ?? 0);
      void fetchLiveFeeds({ lat: preset.lat, lon: preset.lon });
    },
    [satellites, flyTo, fetchLiveFeeds],
  );

  const handleResetView = useCallback(() => {
    setFollowTargetId(null);
    setSelected(null);
    setMeasureMode(false);
    setMeasurePoints([]);
    flyTo(23.81, 90.41, 2.3, 0);
  }, [flyTo]);

  const handleLocateMe = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setFollowTargetId(null);
        flyTo(latitude, longitude, 11.5, 25);
        void handleInspectPoint(latitude, longitude);
        void fetchLiveFeeds({ lat: latitude, lon: longitude });
        setLocating(false);
      },
      () => {
        setLocating(false);
        // Fallback smoothly to Bangladesh overview if geolocation permission denied
        flyTo(23.8103, 90.4125, 7.2, 10);
      },
      { timeout: 8000, enableHighAccuracy: false },
    );
  }, [flyTo, handleInspectPoint, fetchLiveFeeds]);

  const handleToggleFollow = useCallback((targetId: string) => {
    setFollowTargetId((prev) => (prev === targetId ? null : targetId));
  }, []);

  const handleCenter = useCallback(
    (lat: number, lon: number, targetZoom?: number) => {
      flyTo(lat, lon, targetZoom ?? Math.max(zoom, 6), 0);
    },
    [flyTo, zoom],
  );

  const handleSelectEntity = useCallback((entity: SelectedEntity) => {
    setSelected(entity);
    if (entity.kind !== 'satellite' && entity.kind !== 'flight') {
      setFollowTargetId(null);
    }
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#07090E] text-slate-100">
      <TopBar
        t={t}
        projection={projection}
        measureMode={measureMode}
        locating={locating}
        onChangeProjection={setProjection}
        onToggleMeasure={handleToggleMeasure}
        onResetView={handleResetView}
        onLocateMe={handleLocateMe}
      />

      <main className="relative flex-1 overflow-hidden">
        <SatelliteMap
          lang={lang}
          projection={projection}
          basemap={basemap}
          motionFilter={motionFilter}
          layers={layers}
          radarTileUrl={radar?.radarTileUrl ?? null}
          radarOpacity={radarOpacity}
          flights={flights}
          satellites={satellites}
          propagators={propagators}
          earthquakes={earthquakes}
          selected={selected}
          followTargetId={followTargetId}
          measureMode={measureMode}
          measurePoints={measurePoints}
          cameraTarget={cameraTarget}
          now={now}
          onSelectEntity={handleSelectEntity}
          onMapClickPoint={(lat, lon) => void handleInspectPoint(lat, lon)}
          onAddMeasurePoint={handleAddMeasurePoint}
          onCursorMove={setCursor}
          onZoomChange={setZoom}
          onUserDrag={() => setFollowTargetId(null)}
        />

        <ControlPanel
          t={t}
          lang={lang}
          open={panelOpen}
          onToggleOpen={() => setPanelOpen((o) => !o)}
          projection={projection}
          onChangeProjection={setProjection}
          measureMode={measureMode}
          onToggleMeasure={handleToggleMeasure}
          motionFilter={motionFilter}
          onChangeMotionFilter={setMotionFilter}
          layers={layers}
          onToggleLayer={handleToggleLayer}
          basemap={basemap}
          onChangeBasemap={setBasemap}
          radarOpacity={radarOpacity}
          onChangeRadarOpacity={setRadarOpacity}
          radarAvailable={Boolean(radar?.radarTileUrl)}
          radarTimeLabel={radarTimeLabel}
          counts={counts}
          loading={loading}
          hasError={hasError}
          lastUpdatedLabel={lastUpdatedLabel}
          onRefresh={() => void fetchLiveFeeds()}
          onSelectSearchResult={handleSelectSearchResult}
          onSelectBookmark={handleSelectBookmark}
          onToggleLanguage={() => setLang((prev) => (prev === 'bn' ? 'en' : 'bn'))}
        />

        <EntityInspector
          t={t}
          lang={lang}
          selected={selected}
          followTargetId={followTargetId}
          onClose={() => setSelected(null)}
          onCenter={handleCenter}
          onToggleFollow={handleToggleFollow}
        />

        <BottomHud
          t={t}
          now={now}
          cursor={cursor}
          zoom={zoom}
          measureMode={measureMode}
          measureCount={measurePoints.length}
          measureDistanceKm={measureDistanceKm}
          onClearMeasure={() => setMeasurePoints([])}
          followLabel={followLabel}
          onStopFollow={() => setFollowTargetId(null)}
        />

        <PWAInstallButton lang={lang} variant="floating" />
      </main>
      <OfflineIndicator lang={lang} />
    </div>
  );
}
