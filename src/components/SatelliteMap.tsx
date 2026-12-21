import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, MapMouseEvent } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useMemo, useRef, useState } from 'react';
import { STATIONARY_HUBS } from '../data/ports';
import type {
  BasemapStyle,
  EarthquakeRecord,
  FlightRecord,
  GeoJsonFeature,
  GeoJsonFeatureCollection,
  Language,
  LayerVisibility,
  MotionFilter,
  ProjectionMode,
  SatellitePosition,
  SelectedEntity,
} from '../types/telemetry';
import { buildGeodesicCircle, buildNightTerminatorGeoJson } from '../utils/geo';
import {
  type SmoothFlightState,
  stepSmoothFlights,
  syncSmoothFlights,
} from '../utils/motion';
import {
  computeOrbitTrack,
  propagateSatellite,
  type PropagatorRecord,
} from '../utils/satellites';

maplibregl.setWorkerUrl(workerUrl);

export interface CameraTarget {
  lat: number;
  lon: number;
  zoom: number;
  pitch?: number;
  nonce: number;
}

interface SatelliteMapProps {
  lang: Language;
  projection: ProjectionMode;
  basemap: BasemapStyle;
  motionFilter: MotionFilter;
  layers: LayerVisibility;
  radarTileUrl: string | null;
  radarOpacity: number;
  flights: FlightRecord[];
  satellites: SatellitePosition[];
  propagators: PropagatorRecord[];
  earthquakes: EarthquakeRecord[];
  selected: SelectedEntity | null;
  followTargetId: string | null;
  measureMode: boolean;
  measurePoints: Array<[number, number]>;
  cameraTarget: CameraTarget | null;
  now: Date;
  onSelectEntity: (entity: SelectedEntity) => void;
  onMapClickPoint: (lat: number, lon: number) => void;
  onAddMeasurePoint: (lon: number, lat: number) => void;
  onCursorMove: (coords: { lat: number; lon: number } | null) => void;
  onZoomChange: (zoom: number) => void;
  onUserDrag: () => void;
}

function loadSvgIcon(map: maplibregl.Map, name: string, svg: string, size = 48): void {
  if (map.hasImage(name)) return;
  const img = new Image(size, size);
  img.onload = () => {
    if (!map.hasImage(name)) {
      map.addImage(name, img, { pixelRatio: 2 });
    }
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const ICONS = {
  planeMoving: `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
    <path d="M24 4 L27.5 19 L43 26 L43 30 L27.5 26.5 L27.5 37 L33 41 L33 44 L24 41.5 L15 44 L15 41 L20.5 37 L20.5 26.5 L5 30 L5 26 L20.5 19 Z" fill="#22d3ee" stroke="#082f49" stroke-width="2" stroke-linejoin="round"/>
  </svg>`,
  planeStationary: `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
    <path d="M24 6 L27 20 L40 26 L40 29.5 L27 26.5 L27 36 L31.5 39.5 L31.5 42 L24 40 L16.5 42 L16.5 39.5 L21 36 L21 26.5 L8 29.5 L8 26 L21 20 Z" fill="#94a3b8" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
  </svg>`,
  satStation: `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
    <rect x="4" y="18" width="12" height="12" rx="1" fill="#38bdf8" stroke="#082f49" stroke-width="2"/>
    <rect x="32" y="18" width="12" height="12" rx="1" fill="#38bdf8" stroke="#082f49" stroke-width="2"/>
    <line x1="16" y1="24" x2="32" y2="24" stroke="#f8fafc" stroke-width="3"/>
    <rect x="19" y="17" width="10" height="14" rx="2" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
    <circle cx="24" cy="24" r="2.2" fill="#06b6d4"/>
  </svg>`,
  satCraft: `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
    <circle cx="24" cy="24" r="9" fill="#06b6d4" fill-opacity="0.28"/>
    <rect x="10" y="20" width="8" height="8" rx="1" fill="#7dd3fc" stroke="#082f49" stroke-width="1.5"/>
    <rect x="30" y="20" width="8" height="8" rx="1" fill="#7dd3fc" stroke="#082f49" stroke-width="1.5"/>
    <circle cx="24" cy="24" r="5" fill="#f8fafc" stroke="#082f49" stroke-width="2"/>
  </svg>`,
  hubSquare: `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
    <rect x="9" y="9" width="18" height="18" rx="3" fill="#1e293b" stroke="#cbd5e1" stroke-width="2.5"/>
    <rect x="15" y="15" width="6" height="6" rx="1" fill="#e2e8f0"/>
  </svg>`,
};

const EMPTY_FC: GeoJsonFeatureCollection = { type: 'FeatureCollection', features: [] };

export function SatelliteMap({
  lang,
  projection,
  basemap,
  motionFilter,
  layers,
  radarTileUrl,
  radarOpacity,
  flights,
  satellites,
  propagators,
  earthquakes,
  selected,
  followTargetId,
  measureMode,
  measurePoints,
  cameraTarget,
  now,
  onSelectEntity,
  onMapClickPoint,
  onAddMeasurePoint,
  onCursorMove,
  onZoomChange,
  onUserDrag,
}: SatelliteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Smooth animation state stored outside React renders for zero-jank gliding
  const smoothFlightsRef = useRef<Map<string, SmoothFlightState>>(new Map());
  const flyUntilRef = useRef<number>(0);

  // Refs for latest callbacks & state inside MapLibre listeners and rAF loop
  const latestRef = useRef({
    flights,
    satellites,
    propagators,
    earthquakes,
    layers,
    motionFilter,
    selected,
    followTargetId,
    measureMode,
    onSelectEntity,
    onMapClickPoint,
    onAddMeasurePoint,
    onCursorMove,
    onZoomChange,
    onUserDrag,
  });

  useEffect(() => {
    latestRef.current = {
      flights,
      satellites,
      propagators,
      earthquakes,
      layers,
      motionFilter,
      selected,
      followTargetId,
      measureMode,
      onSelectEntity,
      onMapClickPoint,
      onAddMeasurePoint,
      onCursorMove,
      onZoomChange,
      onUserDrag,
    };
  }, [
    flights,
    satellites,
    propagators,
    earthquakes,
    layers,
    motionFilter,
    selected,
    followTargetId,
    measureMode,
    onSelectEntity,
    onMapClickPoint,
    onAddMeasurePoint,
    onCursorMove,
    onZoomChange,
    onUserDrag,
  ]);

  // Initialize MapLibre GL map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        center: [90.41, 23.81], // Start centered over Bangladesh / South Asia from space
        zoom: 2.3,
        minZoom: 1.0,
        maxZoom: 18,
        pitch: 0,
        bearing: 0,
        attributionControl: false,
        style: {
          version: 8,
          glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
          sky: {
            'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 5, 0.6, 8, 0],
          },
          sources: {
            'esri-satellite': {
              type: 'raster',
              tiles: ['/api/tiles/satellite/{z}/{x}/{y}'],
              tileSize: 256,
              maxzoom: 17,
              attribution: 'Esri World Imagery · Maxar · Earthstar Geographics · Sentinel-2',
            },
            'esri-labels': {
              type: 'raster',
              tiles: ['/api/tiles/labels/{z}/{x}/{y}'],
              tileSize: 256,
              maxzoom: 15,
            },
            'esri-topo': {
              type: 'raster',
              tiles: ['/api/tiles/topo/{z}/{x}/{y}'],
              tileSize: 256,
              maxzoom: 16,
              attribution: 'Esri Topographic · OpenStreetMap',
            },
            'carto-dark': {
              type: 'raster',
              tiles: ['/api/tiles/dark/{z}/{x}/{y}'],
              tileSize: 256,
              maxzoom: 17,
              attribution: 'CARTO · OpenStreetMap',
            },
            'terminator-src': { type: 'geojson', data: EMPTY_FC },
            'sat-footprint-src': { type: 'geojson', data: EMPTY_FC },
            'sat-orbit-src': { type: 'geojson', data: EMPTY_FC },
            'hubs-src': { type: 'geojson', data: EMPTY_FC },
            'quakes-src': { type: 'geojson', data: EMPTY_FC },
            'flights-src': { type: 'geojson', data: EMPTY_FC },
            'sats-src': { type: 'geojson', data: EMPTY_FC },
            'measure-src': { type: 'geojson', data: EMPTY_FC },
            'inspect-pin-src': { type: 'geojson', data: EMPTY_FC },
          },
          layers: [
            {
              id: 'space-bg',
              type: 'background',
              paint: { 'background-color': '#05080f' },
            },
            {
              id: 'base-satellite',
              type: 'raster',
              source: 'esri-satellite',
              layout: { visibility: 'visible' },
            },
            {
              id: 'base-topo',
              type: 'raster',
              source: 'esri-topo',
              layout: { visibility: 'none' },
            },
            {
              id: 'base-dark',
              type: 'raster',
              source: 'carto-dark',
              layout: { visibility: 'none' },
            },
            {
              id: 'base-labels',
              type: 'raster',
              source: 'esri-labels',
              layout: { visibility: 'visible' },
              paint: { 'raster-opacity': 0.9 },
            },
            {
              id: 'terminator-layer',
              type: 'fill',
              source: 'terminator-src',
              paint: {
                'fill-color': '#020617',
                'fill-opacity': 0.42,
              },
            },
            {
              id: 'sat-footprint-fill',
              type: 'fill',
              source: 'sat-footprint-src',
              paint: {
                'fill-color': '#06b6d4',
                'fill-opacity': 0.12,
              },
            },
            {
              id: 'sat-footprint-line',
              type: 'line',
              source: 'sat-footprint-src',
              paint: {
                'line-color': '#22d3ee',
                'line-width': 1.2,
                'line-dasharray': [3, 2],
                'line-opacity': 0.75,
              },
            },
            {
              id: 'sat-orbit-past',
              type: 'line',
              source: 'sat-orbit-src',
              filter: ['==', ['get', 'phase'], 'past'],
              paint: {
                'line-color': '#64748b',
                'line-width': 1.4,
                'line-opacity': 0.65,
              },
            },
            {
              id: 'sat-orbit-future',
              type: 'line',
              source: 'sat-orbit-src',
              filter: ['==', ['get', 'phase'], 'future'],
              paint: {
                'line-color': '#22d3ee',
                'line-width': 1.8,
                'line-dasharray': [4, 2.5],
                'line-opacity': 0.92,
              },
            },
            {
              id: 'hubs-layer',
              type: 'symbol',
              source: 'hubs-src',
              layout: {
                'icon-image': 'hub-square',
                'icon-size': 0.65,
                'icon-allow-overlap': true,
                'text-field': ['get', 'label'],
                'text-size': 11,
                'text-offset': [0, 1.3],
                'text-anchor': 'top',
                'text-optional': true,
              },
              paint: {
                'text-color': '#e2e8f0',
                'text-halo-color': '#07090e',
                'text-halo-width': 1.4,
              },
            },
            {
              id: 'quakes-ring',
              type: 'circle',
              source: 'quakes-src',
              paint: {
                'circle-radius': ['interpolate', ['linear'], ['get', 'mag'], 2.5, 9, 5, 16, 7.5, 28],
                'circle-color': [
                  'case',
                  ['==', ['get', 'state'], 'moving'],
                  'rgba(245, 158, 11, 0.22)',
                  'rgba(148, 163, 184, 0.14)',
                ],
                'circle-stroke-width': 1.5,
                'circle-stroke-color': [
                  'case',
                  ['==', ['get', 'state'], 'moving'],
                  '#f59e0b',
                  '#94a3b8',
                ],
              },
            },
            {
              id: 'quakes-core',
              type: 'circle',
              source: 'quakes-src',
              paint: {
                'circle-radius': ['interpolate', ['linear'], ['get', 'mag'], 2.5, 3, 6, 6],
                'circle-color': [
                  'case',
                  ['==', ['get', 'state'], 'moving'],
                  '#fbbf24',
                  '#cbd5e1',
                ],
              },
            },
            {
              id: 'flights-layer',
              type: 'symbol',
              source: 'flights-src',
              layout: {
                'icon-image': [
                  'case',
                  ['==', ['get', 'state'], 'moving'],
                  'plane-moving',
                  'plane-stationary',
                ],
                'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 0.55, 6, 0.72, 10, 0.85],
                'icon-rotate': ['get', 'heading'],
                'icon-rotation-alignment': 'map',
                'icon-allow-overlap': true,
              },
            },
            {
              id: 'sats-layer',
              type: 'symbol',
              source: 'sats-src',
              layout: {
                'icon-image': [
                  'case',
                  ['==', ['get', 'category'], 'station'],
                  'sat-station',
                  'sat-craft',
                ],
                'icon-size': ['case', ['==', ['get', 'category'], 'station'], 0.92, 0.65],
                'icon-allow-overlap': true,
                'text-field': [
                  'case',
                  ['==', ['get', 'featured'], true],
                  ['get', 'label'],
                  '',
                ],
                'text-size': 11,
                'text-offset': [0, 1.45],
                'text-anchor': 'top',
                'text-optional': true,
              },
              paint: {
                'text-color': '#67e8f9',
                'text-halo-color': '#05080f',
                'text-halo-width': 1.6,
              },
            },
            {
              id: 'measure-line',
              type: 'line',
              source: 'measure-src',
              filter: ['==', ['geometry-type'], 'LineString'],
              paint: {
                'line-color': '#fbbf24',
                'line-width': 2.2,
                'line-dasharray': [3, 2],
              },
            },
            {
              id: 'measure-pts',
              type: 'circle',
              source: 'measure-src',
              filter: ['==', ['geometry-type'], 'Point'],
              paint: {
                'circle-radius': 5,
                'circle-color': '#fbbf24',
                'circle-stroke-width': 2,
                'circle-stroke-color': '#0f172a',
              },
            },
            {
              id: 'inspect-pin-layer',
              type: 'circle',
              source: 'inspect-pin-src',
              paint: {
                'circle-radius': 8,
                'circle-color': 'rgba(34, 211, 238, 0.25)',
                'circle-stroke-width': 2,
                'circle-stroke-color': '#22d3ee',
              },
            },
          ],
        },
      });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL initialization failed');
      return;
    }

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-left');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-left');
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

    map.on('error', (evt) => {
      const msg = String(evt?.error?.message || '');
      // Ignore transient cancelled tile requests during rapid pan/zoom
      if (msg.includes('abort') || msg.includes('Failed to fetch') || msg.includes('AJAXError')) {
        return;
      }
      console.warn('MapLibre warning:', evt?.error || evt);
    });

    map.on('load', () => {
      loadSvgIcon(map, 'plane-moving', ICONS.planeMoving, 48);
      loadSvgIcon(map, 'plane-stationary', ICONS.planeStationary, 48);
      loadSvgIcon(map, 'sat-station', ICONS.satStation, 48);
      loadSvgIcon(map, 'sat-craft', ICONS.satCraft, 48);
      loadSvgIcon(map, 'hub-square', ICONS.hubSquare, 36);
      try {
        map.setProjection({ type: projection });
      } catch {
        // Fallback silently to mercator if globe projection unavailable
      }
      setMapReady(true);
    });

    map.on('mousemove', (e: MapMouseEvent) => {
      latestRef.current.onCursorMove({ lat: e.lngLat.lat, lon: e.lngLat.lng });
      const hits = map.queryRenderedFeatures(e.point, {
        layers: ['sats-layer', 'flights-layer', 'quakes-ring', 'hubs-layer'],
      });
      map.getCanvas().style.cursor = latestRef.current.measureMode
        ? 'crosshair'
        : hits.length > 0
          ? 'pointer'
          : 'grab';
    });

    map.on('mouseout', () => {
      latestRef.current.onCursorMove(null);
    });

    map.on('zoom', () => {
      latestRef.current.onZoomChange(map.getZoom());
    });

    map.on('dragstart', () => {
      latestRef.current.onUserDrag();
    });

    map.on('click', (e: MapMouseEvent) => {
      if (latestRef.current.measureMode) {
        latestRef.current.onAddMeasurePoint(e.lngLat.lng, e.lngLat.lat);
        return;
      }

      const hits = map.queryRenderedFeatures(e.point, {
        layers: ['sats-layer', 'flights-layer', 'quakes-ring', 'hubs-layer'],
      });

      if (hits.length > 0) {
        const top = hits[0];
        const props = top.properties || {};
        const layerId = top.layer.id;
        if (layerId === 'sats-layer') {
          const sat = latestRef.current.satellites.find((s) => s.id === props.id);
          if (sat) {
            latestRef.current.onSelectEntity({ kind: 'satellite', data: sat });
            return;
          }
        }
        if (layerId === 'flights-layer') {
          const fl = latestRef.current.flights.find((f) => f.id === props.id);
          if (fl) {
            latestRef.current.onSelectEntity({ kind: 'flight', data: fl });
            return;
          }
        }
        if (layerId === 'quakes-ring') {
          const eq = latestRef.current.earthquakes.find((q) => q.id === props.id);
          if (eq) {
            latestRef.current.onSelectEntity({ kind: 'earthquake', data: eq });
            return;
          }
        }
        if (layerId === 'hubs-layer') {
          const hub = STATIONARY_HUBS.find((h) => h.id === props.id);
          if (hub) {
            latestRef.current.onSelectEntity({ kind: 'hub', data: hub });
            return;
          }
        }
      }

      latestRef.current.onMapClickPoint(e.lngLat.lat, e.lngLat.lng);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch between 3D Globe and 2D Flat Mercator projection
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    try {
      map.setProjection({ type: projection });
    } catch {
      // Ignore if unsupported
    }
  }, [projection, mapReady]);

  // Instant basemap switching without destroying live layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.setLayoutProperty('base-satellite', 'visibility', basemap === 'satellite' || basemap === 'hybrid' ? 'visible' : 'none');
    map.setLayoutProperty('base-labels', 'visibility', basemap === 'hybrid' ? 'visible' : 'none');
    map.setLayoutProperty('base-topo', 'visibility', basemap === 'topo' ? 'visible' : 'none');
    map.setLayoutProperty('base-dark', 'visibility', basemap === 'dark' ? 'visible' : 'none');
  }, [basemap, mapReady]);

  // Live RainViewer precipitation radar overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const existingLayer = map.getLayer('radar-layer');
    const existingSource = map.getSource('radar-src');

    if (!layers.radar || !radarTileUrl) {
      if (existingLayer) map.setLayoutProperty('radar-layer', 'visibility', 'none');
      return;
    }

    if (existingSource) {
      if (existingLayer) {
        map.setLayoutProperty('radar-layer', 'visibility', 'visible');
        map.setPaintProperty('radar-layer', 'raster-opacity', radarOpacity);
      }
      return;
    }

    map.addSource('radar-src', {
      type: 'raster',
      tiles: [radarTileUrl],
      tileSize: 256,
      maxzoom: 12,
      attribution: 'RainViewer',
    });
    map.addLayer(
      {
        id: 'radar-layer',
        type: 'raster',
        source: 'radar-src',
        paint: {
          'raster-opacity': radarOpacity,
          'raster-fade-duration': 200,
        },
      },
      'terminator-layer',
    );
  }, [radarTileUrl, layers.radar, radarOpacity, mapReady]);

  // Update radar opacity smoothly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer('radar-layer')) return;
    map.setPaintProperty('radar-layer', 'raster-opacity', radarOpacity);
  }, [radarOpacity, mapReady]);

  // Update Day / Night Solar Terminator (refresh every minute)
  const minuteBucket = Math.floor(now.getTime() / 60_000);
  const terminatorGeoJson = useMemo(
    () => buildNightTerminatorGeoJson(new Date(minuteBucket * 60_000)),
    [minuteBucket],
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('terminator-src') as GeoJSONSource | undefined;
    if (src) {
      src.setData(layers.terminator ? terminatorGeoJson : EMPTY_FC);
    }
  }, [terminatorGeoJson, layers.terminator, mapReady]);

  // Reconcile incoming live ADS-B flight positions with smooth animation state
  useEffect(() => {
    syncSmoothFlights(smoothFlightsRef.current, flights, performance.now());
  }, [flights]);

  // Continuous smooth animation loop (~30 FPS directly onto MapLibre GPU sources):
  // - Dead-reckons moving aircraft smoothly along real heading & speed
  // - Glides satellites continuously along exact SGP4 orbits
  // - Updates selected satellite visibility footprint smoothly
  // - Tracks followTargetId smoothly without stutter
  useEffect(() => {
    if (!mapReady) return;
    let rafId = 0;
    let lastFrameMs = performance.now();
    let lastPushMs = 0;
    let lastFootprintMs = 0;

    const tick = (frameMs: number) => {
      rafId = window.requestAnimationFrame(tick);
      const map = mapRef.current;
      if (!map) return;

      const dtSec = (frameMs - lastFrameMs) / 1000;
      lastFrameMs = frameMs;

      // Step dead-reckoning every frame for butter-smooth 60 FPS motion
      stepSmoothFlights(smoothFlightsRef.current, dtSec, frameMs);

      // Push GeoJSON updates at full ~60fps (15ms) directly on GPU source with zero React re-renders
      if (frameMs - lastPushMs < 15) return;
      lastPushMs = frameMs;

      const {
        layers: curLayers,
        motionFilter: curFilter,
        propagators: curProps,
        selected: curSelected,
        followTargetId: curFollowId,
      } = latestRef.current;

      // 1. Update smooth aircraft positions
      const flightsSrc = map.getSource('flights-src') as GeoJSONSource | undefined;
      if (flightsSrc) {
        if (!curLayers.flights) {
          flightsSrc.setData(EMPTY_FC);
        } else {
          const features: GeoJsonFeature[] = [];
          for (const st of smoothFlightsRef.current.values()) {
            if (curFilter === 'moving' && st.movementState !== 'moving') continue;
            if (curFilter === 'stationary' && st.movementState !== 'stationary') continue;
            features.push({
              type: 'Feature',
              properties: {
                id: st.id,
                state: st.movementState,
                heading: st.heading,
                callsign: st.callsign,
              },
              geometry: {
                type: 'Point',
                coordinates: [st.renderLon, st.renderLat],
              },
            });
          }
          flightsSrc.setData({ type: 'FeatureCollection', features });
        }
      }

      // 2. Propagate real SGP4 satellite positions continuously
      const nowDate = new Date();
      let liveSats: SatellitePosition[] = [];
      const satsSrc = map.getSource('sats-src') as GeoJSONSource | undefined;
      if (satsSrc) {
        if (!curLayers.satellites || curFilter === 'stationary' || curProps.length === 0) {
          satsSrc.setData(EMPTY_FC);
        } else {
          liveSats = curProps
            .map((rec) => propagateSatellite(rec, nowDate))
            .filter((x): x is SatellitePosition => x !== null);
          satsSrc.setData({
            type: 'FeatureCollection',
            features: liveSats.map((s) => ({
              type: 'Feature',
              properties: {
                id: s.id,
                label: s.name.split(' (')[0],
                category: s.category,
                featured: s.catnr === 25544 || s.catnr === 48274 || s.catnr === 20580,
              },
              geometry: {
                type: 'Point',
                coordinates: [s.lon, s.lat],
              },
            })),
          });
        }
      }

      // 3. Smoothly update selected satellite (or ISS) footprint ring (~10 FPS)
      if (frameMs - lastFootprintMs >= 100) {
        lastFootprintMs = frameMs;
        const footSrc = map.getSource('sat-footprint-src') as GeoJSONSource | undefined;
        if (footSrc) {
          const targetSat =
            !curLayers.satellites || curFilter === 'stationary'
              ? null
              : curSelected?.kind === 'satellite'
                ? liveSats.find((s) => s.id === curSelected.data.id) || null
                : liveSats.find((s) => s.catnr === 25544) || null;
          if (targetSat && targetSat.footprintKm > 0) {
            footSrc.setData({
              type: 'FeatureCollection',
              features: [buildGeodesicCircle(targetSat.lon, targetSat.lat, targetSat.footprintKm, 56)],
            });
          } else {
            footSrc.setData(EMPTY_FC);
          }
        }
      }

      // 4. Smoothly lock camera on followed target (moving airplane or satellite)
      if (curFollowId && frameMs > flyUntilRef.current) {
        const satFollow = liveSats.find((s) => s.id === curFollowId);
        if (satFollow) {
          map.jumpTo({ center: [satFollow.lon, satFollow.lat] });
        } else {
          const flFollow = smoothFlightsRef.current.get(curFollowId);
          if (flFollow) {
            map.jumpTo({ center: [flFollow.renderLon, flFollow.renderLat] });
          }
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [mapReady]);

  // Selected satellite (or ISS by default) orbital trajectory line (refresh every minute)
  const orbitTargetSat = useMemo(() => {
    if (!layers.satellites || motionFilter === 'stationary') return null;
    if (selected?.kind === 'satellite') {
      return satellites.find((s) => s.id === selected.data.id) || selected.data;
    }
    return satellites.find((s) => s.catnr === 25544) || null;
  }, [selected, satellites, layers.satellites, motionFilter]);

  const orbitTrackGeo = useMemo(() => {
    if (!orbitTargetSat) return EMPTY_FC;
    return computeOrbitTrack(orbitTargetSat, new Date(minuteBucket * 60_000), 95, 1.5);
  }, [orbitTargetSat?.catnr, orbitTargetSat?.line1, minuteBucket]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const orbitSrc = map.getSource('sat-orbit-src') as GeoJSONSource | undefined;
    if (orbitSrc) orbitSrc.setData(orbitTrackGeo);
  }, [orbitTrackGeo, mapReady]);

  // Sync Earthquakes GeoJSON layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('quakes-src') as GeoJSONSource | undefined;
    if (!src) return;

    if (!layers.earthquakes) {
      src.setData(EMPTY_FC);
      return;
    }

    const filtered = earthquakes.filter((q) => {
      if (motionFilter === 'moving') return q.movementState === 'moving';
      if (motionFilter === 'stationary') return q.movementState === 'stationary';
      return true;
    });

    src.setData({
      type: 'FeatureCollection',
      features: filtered.map((q) => ({
        type: 'Feature',
        properties: {
          id: q.id,
          mag: q.magnitude,
          state: q.movementState,
        },
        geometry: {
          type: 'Point',
          coordinates: [q.lon, q.lat],
        },
      })),
    });
  }, [earthquakes, layers.earthquakes, motionFilter, mapReady]);

  // Sync Stationary Hubs layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('hubs-src') as GeoJSONSource | undefined;
    if (!src) return;

    if (!layers.hubs || motionFilter === 'moving') {
      src.setData(EMPTY_FC);
      return;
    }

    src.setData({
      type: 'FeatureCollection',
      features: STATIONARY_HUBS.map((h) => ({
        type: 'Feature',
        properties: {
          id: h.id,
          label: lang === 'bn' ? h.nameBn : h.nameEn,
          kind: h.kind,
        },
        geometry: {
          type: 'Point',
          coordinates: [h.lon, h.lat],
        },
      })),
    });
  }, [layers.hubs, motionFilter, lang, mapReady]);

  // Sync Distance Measurement line & nodes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('measure-src') as GeoJSONSource | undefined;
    if (!src) return;

    const features: GeoJsonFeature[] = measurePoints.map((pt, idx) => ({
      type: 'Feature',
      properties: { idx },
      geometry: { type: 'Point', coordinates: pt },
    }));
    if (measurePoints.length >= 2) {
      features.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: measurePoints },
      });
    }
    src.setData({ type: 'FeatureCollection', features });
  }, [measurePoints, mapReady]);

  // Sync Clicked Inspect Coordinate pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('inspect-pin-src') as GeoJSONSource | undefined;
    if (!src) return;
    if (selected?.kind === 'point') {
      src.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: { type: 'Point', coordinates: [selected.data.lon, selected.data.lat] },
          },
        ],
      });
    } else {
      src.setData(EMPTY_FC);
    }
  }, [selected, mapReady]);

  // One-shot smooth camera fly-to
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !cameraTarget) return;
    flyUntilRef.current = performance.now() + 1450;
    map.flyTo({
      center: [cameraTarget.lon, cameraTarget.lat],
      zoom: cameraTarget.zoom,
      pitch: cameraTarget.pitch ?? 0,
      duration: 1400,
      essential: true,
    });
  }, [cameraTarget, mapReady]);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#07090E] p-6 text-center text-sm text-slate-300">
        <div className="max-w-md space-y-2 rounded-md border border-slate-800 bg-[#0F141E] p-6">
          <div className="text-base font-semibold text-slate-100">Satellite Viewport Unavailable</div>
          <p className="text-xs text-slate-400">
            WebGL is required to render the interactive 3D satellite globe. ({webglError})
          </p>
        </div>
      </div>
    );
  }

  return <div ref={containerRef} className="h-full w-full" />;
}
