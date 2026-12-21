import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const USER_AGENT = 'MahakashDrishti/1.0 (Satellite World Observatory)';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    return null;
  }
  return entry.data as T;
}

function getStale<T>(key: string): T | null {
  const entry = cache.get(key);
  return entry ? (entry.data as T) : null;
}

function setCached<T>(key: string, data: T, ttlMs: number): void {
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 7000, headers: Record<string, string> = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
        ...headers,
      },
    });
    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 7000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

// Curated global radar regions so the entire planet displays real live ADS-B traffic
const FLIGHT_HUBS = [
  { id: 'dhaka', lat: 23.81, lon: 90.41, dist: 250 },
  { id: 'singapore', lat: 1.35, lon: 103.82, dist: 250 },
  { id: 'tokyo', lat: 35.68, lon: 139.77, dist: 250 },
  { id: 'dubai', lat: 25.25, lon: 55.36, dist: 250 },
  { id: 'london', lat: 51.47, lon: -0.45, dist: 250 },
  { id: 'frankfurt', lat: 50.03, lon: 8.56, dist: 200 },
  { id: 'nyc', lat: 40.64, lon: -73.78, dist: 250 },
  { id: 'losangeles', lat: 33.94, lon: -118.41, dist: 250 },
  { id: 'saopaulo', lat: -23.43, lon: -46.47, dist: 220 },
  { id: 'cairo', lat: 30.12, lon: 31.4, dist: 220 },
  { id: 'sydney', lat: -33.94, lon: 151.18, dist: 220 },
  { id: 'delhi', lat: 28.56, lon: 77.1, dist: 250 },
];

interface AdsbAircraft {
  hex?: string;
  flight?: string;
  r?: string;
  t?: string;
  desc?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | 'ground';
  alt_geom?: number;
  gs?: number;
  track?: number;
  baro_rate?: number;
  category?: string;
  squawk?: string;
  seen?: number;
}

interface FlightRecord {
  id: string;
  callsign: string;
  registration: string | null;
  aircraftType: string | null;
  lat: number;
  lon: number;
  altitudeFt: number;
  altitudeM: number;
  speedKts: number;
  speedKmh: number;
  heading: number;
  verticalRateFpm: number;
  onGround: boolean;
  movementState: 'moving' | 'stationary';
  squawk: string | null;
  region: string;
}

function normalizeAdsbAircraft(ac: AdsbAircraft, region: string): FlightRecord | null {
  if (typeof ac.lat !== 'number' || typeof ac.lon !== 'number' || !ac.hex) {
    return null;
  }
  if (!Number.isFinite(ac.lat) || !Number.isFinite(ac.lon)) return null;

  const isGround = ac.alt_baro === 'ground';
  const altFt = isGround ? 0 : typeof ac.alt_baro === 'number' ? ac.alt_baro : typeof ac.alt_geom === 'number' ? ac.alt_geom : 0;
  const gs = typeof ac.gs === 'number' && Number.isFinite(ac.gs) ? ac.gs : 0;
  const onGround = isGround || (altFt <= 150 && gs < 35);
  const movementState: 'moving' | 'stationary' = onGround || gs < 15 ? 'stationary' : 'moving';

  const callsign = (ac.flight || ac.r || ac.hex).trim().toUpperCase();
  return {
    id: ac.hex.toLowerCase(),
    callsign: callsign || ac.hex.toUpperCase(),
    registration: ac.r ? ac.r.trim() : null,
    aircraftType: ac.t ? ac.t.trim() : null,
    lat: ac.lat,
    lon: ac.lon,
    altitudeFt: Math.max(0, Math.round(altFt)),
    altitudeM: Math.max(0, Math.round(altFt * 0.3048)),
    speedKts: Math.round(gs),
    speedKmh: Math.round(gs * 1.852),
    heading: typeof ac.track === 'number' && Number.isFinite(ac.track) ? Math.round(ac.track) : 0,
    verticalRateFpm: typeof ac.baro_rate === 'number' && Number.isFinite(ac.baro_rate) ? Math.round(ac.baro_rate) : 0,
    onGround,
    movementState,
    squawk: ac.squawk ?? null,
    region,
  };
}

// Track curated famous satellites via CelesTrak NORAD catalog IDs
const CURATED_SATELLITES = [
  { catnr: 25544, label: 'ISS (Zarya)', category: 'station' },
  { catnr: 48274, label: 'Tiangong (CSS)', category: 'station' },
  { catnr: 20580, label: 'Hubble Space Telescope', category: 'science' },
  { catnr: 33591, label: 'NOAA 19 (Weather)', category: 'weather' },
  { catnr: 43013, label: 'NOAA 20 (JPSS-1)', category: 'weather' },
  { catnr: 40697, label: 'Sentinel-2A (Earth Obs)', category: 'earth' },
  { catnr: 42063, label: 'Sentinel-2B (Earth Obs)', category: 'earth' },
  { catnr: 49260, label: 'Landsat 9 (Imagery)', category: 'earth' },
  { catnr: 25994, label: 'Terra (EOS AM-1)', category: 'earth' },
  { catnr: 27424, label: 'Aqua (EOS PM-1)', category: 'earth' },
  { catnr: 39084, label: 'Landsat 8 (Imagery)', category: 'earth' },
  { catnr: 41866, label: 'GOES-16 (Geo Weather)', category: 'weather' },
  { catnr: 43226, label: 'GOES-17 (Geo Weather)', category: 'weather' },
  { catnr: 40267, label: 'Himawari-8 (Asia Weather)', category: 'weather' },
  { catnr: 37849, label: 'Suomi NPP (Weather)', category: 'weather' },
  { catnr: 44713, label: 'Starlink-1007', category: 'comms' },
  { catnr: 48692, label: 'Starlink-2664', category: 'comms' },
  { catnr: 53115, label: 'Starlink-4287', category: 'comms' },
];

interface TleEntry {
  catnr: number;
  name: string;
  category: string;
  line1: string;
  line2: string;
}

function parseTleText(text: string, fallbackName: string, catnr: number, category: string): TleEntry | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  const idx1 = lines.findIndex((l) => l.startsWith('1 '));
  if (idx1 === -1 || !lines[idx1 + 1]?.startsWith('2 ')) return null;
  const rawName = idx1 > 0 && !lines[idx1 - 1].startsWith('2 ') ? lines[idx1 - 1].trim() : fallbackName;
  return {
    catnr,
    name: fallbackName || rawName,
    category,
    line1: lines[idx1],
    line2: lines[idx1 + 1],
  };
}

function parseMultiTle(text: string, defaultCategory: string): TleEntry[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  const out: TleEntry[] = [];
  for (let i = 0; i < lines.length - 2; i++) {
    const nameLine = lines[i];
    const l1 = lines[i + 1];
    const l2 = lines[i + 2];
    if (l1.startsWith('1 ') && l2.startsWith('2 ') && !nameLine.startsWith('1 ') && !nameLine.startsWith('2 ')) {
      const catnr = parseInt(l1.slice(2, 7).trim(), 10);
      if (Number.isFinite(catnr)) {
        out.push({
          catnr,
          name: nameLine.trim(),
          category: defaultCategory,
          line1: l1,
          line2: l2,
        });
      }
      i += 2;
    }
  }
  return out;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json());

// Live dual-provider (opendata.adsb.fi + api.adsb.lol) round-robin flight engine
// Fetches one region at a time to avoid rate limits and broadcasts immediately via SSE
const liveFlightStore = new Map<string, FlightRecord & { updatedAtMs: number }>();
const sseClients = new Set<{ res: Response; focusLat: number | null; focusLon: number | null }>();
let roundRobinIdx = 0;
let liveLoopTimer: ReturnType<typeof setTimeout> | null = null;
let lastFlightBroadcastMs = 0;
let activeProviderSource = 'adsb.fi';

function extractAircraftList(data: { aircraft?: AdsbAircraft[]; ac?: AdsbAircraft[] }): AdsbAircraft[] {
  if (Array.isArray(data.aircraft)) return data.aircraft;
  if (Array.isArray(data.ac)) return data.ac;
  return [];
}

async function fetchRegionFlights(lat: number, lon: number, dist: number, region: string): Promise<{ flights: FlightRecord[]; source: string }> {
  const latStr = lat.toFixed(2);
  const lonStr = lon.toFixed(2);
  const candidates = [
    { name: 'adsb.fi', url: `https://opendata.adsb.fi/api/v2/lat/${latStr}/lon/${lonStr}/dist/${dist}` },
    { name: 'adsb.lol', url: `https://api.adsb.lol/v2/lat/${latStr}/lon/${lonStr}/dist/${dist}` },
  ];

  // Alternate primary provider smoothly to halve per-provider request rate
  const startIdx = roundRobinIdx % 2;
  for (let offset = 0; offset < candidates.length; offset++) {
    const provider = candidates[(startIdx + offset) % candidates.length];
    try {
      const data = await fetchJsonWithTimeout<{ aircraft?: AdsbAircraft[]; ac?: AdsbAircraft[] }>(provider.url, 5000);
      const list = extractAircraftList(data);
      const normalized = list
        .map((ac) => normalizeAdsbAircraft(ac, region))
        .filter((x): x is FlightRecord => x !== null);
      const moving = normalized.filter((x) => x.movementState === 'moving').slice(0, 34);
      const stationary = normalized.filter((x) => x.movementState === 'stationary').slice(0, 12);
      return { flights: [...moving, ...stationary], source: provider.name };
    } catch {
      // Fallback to next provider transparently
    }
  }
  return { flights: [], source: 'unavailable' };
}

function getCurrentFlightsSnapshot(): { flights: FlightRecord[]; updatedAt: number; source: string } {
  const now = Date.now();
  const maxAgeMs = 95_000;
  const out: FlightRecord[] = [];
  for (const [id, rec] of liveFlightStore.entries()) {
    if (now - rec.updatedAtMs > maxAgeMs) {
      liveFlightStore.delete(id);
      continue;
    }
    const { updatedAtMs: _ignore, ...publicRec } = rec;
    out.push(publicRec);
  }
  return {
    flights: out.slice(0, 560),
    updatedAt: lastFlightBroadcastMs || now,
    source: out.length > 0 ? activeProviderSource : 'unavailable',
  };
}

function broadcastFlightsSse(): void {
  if (sseClients.size === 0) return;
  const snapshot = getCurrentFlightsSnapshot();
  const message = `data: ${JSON.stringify(snapshot)}\n\n`;
  for (const client of Array.from(sseClients)) {
    try {
      client.res.write(message);
    } catch {
      sseClients.delete(client);
    }
  }
}

async function stepLiveFlightLoop(): Promise<void> {
  if (sseClients.size === 0) {
    liveLoopTimer = null;
    return;
  }

  try {
    // Prioritize refreshing Dhaka / user focus hub every alternate cycle
    let focusTarget: { lat: number; lon: number; dist: number; region: string } | null = null;
    for (const c of sseClients) {
      if (c.focusLat !== null && c.focusLon !== null) {
        focusTarget = { lat: c.focusLat, lon: c.focusLon, dist: 250, region: 'focus' };
        break;
      }
    }

    const useFocus = focusTarget && roundRobinIdx % 2 === 1;
    const hub = useFocus
      ? focusTarget!
      : FLIGHT_HUBS[roundRobinIdx % FLIGHT_HUBS.length];
    const regionName = useFocus ? 'focus' : FLIGHT_HUBS[roundRobinIdx % FLIGHT_HUBS.length].id;

    roundRobinIdx += 1;

    const { flights, source } = await fetchRegionFlights(hub.lat, hub.lon, hub.dist, regionName);
    if (flights.length > 0) {
      const now = Date.now();
      activeProviderSource = source;
      lastFlightBroadcastMs = now;
      for (const fl of flights) {
        liveFlightStore.set(fl.id, { ...fl, updatedAtMs: now });
      }
      broadcastFlightsSse();
    }
  } catch {
    // Keep stream alive gracefully
  }

  if (sseClients.size > 0) {
    liveLoopTimer = setTimeout(() => {
      void stepLiveFlightLoop();
    }, 2200);
  } else {
    liveLoopTimer = null;
  }
}

function ensureLiveFlightLoop(): void {
  if (liveLoopTimer === null && sseClients.size > 0) {
    liveLoopTimer = setTimeout(() => {
      void stepLiveFlightLoop();
    }, 100);
  }
}

// Seed initial global snapshot gently on demand (batches of 3 so we never rate-limit)
let globalSeedPromise: Promise<void> | null = null;
async function ensureInitialFlightsSeeded(): Promise<void> {
  if (liveFlightStore.size >= 40) return;
  if (globalSeedPromise) return globalSeedPromise;

  globalSeedPromise = (async () => {
    const initialHubs = FLIGHT_HUBS.slice(0, 6);
    const results = await Promise.allSettled(
      initialHubs.map((hub, i) => {
        const provider = i % 2 === 0 ? 'adsb.fi' : 'adsb.lol';
        const url =
          provider === 'adsb.fi'
            ? `https://opendata.adsb.fi/api/v2/lat/${hub.lat}/lon/${hub.lon}/dist/${hub.dist}`
            : `https://api.adsb.lol/v2/lat/${hub.lat}/lon/${hub.lon}/dist/${hub.dist}`;
        return fetchJsonWithTimeout<{ aircraft?: AdsbAircraft[]; ac?: AdsbAircraft[] }>(url, 5500).then((d) => ({
          list: extractAircraftList(d),
          hub,
          provider,
        }));
      }),
    );

    const now = Date.now();
    for (const r of results) {
      if (r.status === 'fulfilled') {
        const norm = r.value.list
          .map((ac) => normalizeAdsbAircraft(ac, r.value.hub.id))
          .filter((x): x is FlightRecord => x !== null);
        const moving = norm.filter((x) => x.movementState === 'moving').slice(0, 28);
        const stationary = norm.filter((x) => x.movementState === 'stationary').slice(0, 10);
        for (const fl of [...moving, ...stationary]) {
          liveFlightStore.set(fl.id, { ...fl, updatedAtMs: now });
        }
        activeProviderSource = r.value.provider;
        lastFlightBroadcastMs = now;
      }
    }
    globalSeedPromise = null;
  })();

  return globalSeedPromise;
}

// 1a. Live Flights Server-Sent Events stream (direct push ~every 2.2s, zero polling delay)
app.get('/api/stream/flights', async (req: Request, res: Response) => {
  const focusLatRaw = Number(req.query.lat);
  const focusLonRaw = Number(req.query.lon);
  const hasFocus =
    Number.isFinite(focusLatRaw) &&
    Number.isFinite(focusLonRaw) &&
    focusLatRaw >= -90 &&
    focusLatRaw <= 90 &&
    focusLonRaw >= -180 &&
    focusLonRaw <= 180;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const client = {
    res,
    focusLat: hasFocus ? focusLatRaw : null,
    focusLon: hasFocus ? focusLonRaw : null,
  };
  sseClients.add(client);

  // Send immediate cached/seeded snapshot so browser paints moving aircraft right away
  await ensureInitialFlightsSeeded();
  if (sseClients.has(client)) {
    try {
      res.write(`data: ${JSON.stringify(getCurrentFlightsSnapshot())}\n\n`);
    } catch {
      sseClients.delete(client);
      return;
    }
  }

  // Heartbeat keep-alive comment every 15s for proxies
  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(client);
    }
  }, 15_000);

  ensureLiveFlightLoop();

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(client);
  });
});

// 1b. REST fallback / focus query endpoint
app.get('/api/flights', async (req: Request, res: Response) => {
  try {
    const focusLatRaw = Number(req.query.lat);
    const focusLonRaw = Number(req.query.lon);
    const hasFocus =
      Number.isFinite(focusLatRaw) &&
      Number.isFinite(focusLonRaw) &&
      focusLatRaw >= -90 &&
      focusLatRaw <= 90 &&
      focusLonRaw >= -180 &&
      focusLonRaw <= 180;

    await ensureInitialFlightsSeeded();

    if (hasFocus) {
      const { flights, source } = await fetchRegionFlights(focusLatRaw, focusLonRaw, 220, 'focus');
      if (flights.length > 0) {
        const now = Date.now();
        activeProviderSource = source;
        lastFlightBroadcastMs = now;
        for (const fl of flights) {
          liveFlightStore.set(fl.id, { ...fl, updatedAtMs: now });
        }
        broadcastFlightsSse();
      }
    }

    res.json(getCurrentFlightsSnapshot());
  } catch (err) {
    res.status(502).json({
      flights: [],
      updatedAt: Date.now(),
      source: 'unavailable',
      error: err instanceof Error ? err.message : 'Flight feed error',
    });
  }
});

// 2. Live Satellites (CelesTrak TLEs + WhereTheISS fallback)
app.get('/api/satellites/tles', async (_req: Request, res: Response) => {
  const cacheKey = 'satellites:tles';
  const cached = getCached<{ tles: TleEntry[]; updatedAt: number; source: string }>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const byId = new Map<number, TleEntry>();

    // Batch 1: Fetch curated satellites individually in parallel (small, fast, reliable)
    const curatedResults = await Promise.allSettled(
      CURATED_SATELLITES.map(async (sat) => {
        const text = await fetchTextWithTimeout(
          `https://celestrak.org/NORAD/elements/gp.php?CATNR=${sat.catnr}&FORMAT=TLE`,
          6000,
        );
        return parseTleText(text, sat.label, sat.catnr, sat.category);
      }),
    );

    for (const r of curatedResults) {
      if (r.status === 'fulfilled' && r.value) {
        byId.set(r.value.catnr, r.value);
      }
    }

    // Batch 2: Supplement with additional visual bright satellites from CelesTrak
    try {
      const visualText = await fetchTextWithTimeout(
        'https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=TLE',
        6500,
      );
      const parsed = parseMultiTle(visualText, 'science');
      for (const entry of parsed.slice(0, 26)) {
        if (!byId.has(entry.catnr)) {
          byId.set(entry.catnr, entry);
        }
      }
    } catch {
      // Optional supplemental group
    }

    const tles = Array.from(byId.values());
    if (tles.length > 0) {
      const payload = { tles, updatedAt: Date.now(), source: 'celestrak.org' };
      // TLEs remain highly accurate for hours
      setCached(cacheKey, payload, 4 * 60 * 60 * 1000);
      res.json(payload);
      return;
    }

    throw new Error('No TLE data returned');
  } catch (err) {
    const stale = getStale(cacheKey);
    if (stale) {
      res.json(stale);
      return;
    }
    res.status(502).json({
      tles: [],
      updatedAt: Date.now(),
      source: 'unavailable',
      error: err instanceof Error ? err.message : 'Satellite TLE error',
    });
  }
});

// Direct live ISS telemetry cross-check
app.get('/api/iss', async (_req: Request, res: Response) => {
  const cacheKey = 'iss:live';
  const cached = getCached<Record<string, unknown>>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }
  try {
    const data = await fetchJsonWithTimeout<Record<string, unknown>>(
      'https://api.wheretheiss.at/v1/satellites/25544',
      5000,
    );
    setCached(cacheKey, data, 4_000);
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'ISS feed error' });
  }
});

// 3. Live Earthquakes (USGS 24h M2.5+)
interface UsgsFeature {
  id: string;
  properties: {
    mag: number | null;
    place: string | null;
    time: number;
    url: string | null;
    tsunami: number;
    type: string;
    title: string | null;
  };
  geometry: {
    coordinates: [number, number, number];
  };
}

app.get('/api/earthquakes', async (_req: Request, res: Response) => {
  const cacheKey = 'earthquakes:usgs';
  const cached = getCached<Record<string, unknown>>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }
  try {
    const data = await fetchJsonWithTimeout<{ features?: UsgsFeature[] }>(
      'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
      7000,
    );
    const now = Date.now();
    const quakes = (data.features || []).map((f) => {
      const [lon, lat, depthKm] = f.geometry.coordinates;
      const ageMinutes = Math.max(0, Math.round((now - f.properties.time) / 60000));
      const isActive = ageMinutes <= 180; // Last 3 hours treated as active/recent seismic movement
      return {
        id: f.id,
        title: f.properties.title || f.properties.place || 'Seismic Event',
        place: f.properties.place || 'Unknown region',
        magnitude: typeof f.properties.mag === 'number' ? Number(f.properties.mag.toFixed(1)) : 0,
        depthKm: typeof depthKm === 'number' ? Number(depthKm.toFixed(1)) : 0,
        lat,
        lon,
        timestamp: f.properties.time,
        ageMinutes,
        tsunami: f.properties.tsunami === 1,
        url: f.properties.url || null,
        movementState: isActive ? ('moving' as const) : ('stationary' as const),
      };
    });

    const payload = {
      earthquakes: quakes,
      updatedAt: now,
      source: 'earthquake.usgs.gov',
    };
    setCached(cacheKey, payload, 60_000);
    res.json(payload);
  } catch (err) {
    const stale = getStale(cacheKey);
    if (stale) {
      res.json(stale);
      return;
    }
    res.status(502).json({
      earthquakes: [],
      updatedAt: Date.now(),
      source: 'unavailable',
      error: err instanceof Error ? err.message : 'USGS feed error',
    });
  }
});

// Bounded in-memory binary tile cache for fast same-origin map rendering
interface BinaryTileEntry {
  buffer: Buffer;
  contentType: string;
  expiresAt: number;
}
const tileCache = new Map<string, BinaryTileEntry>();
const MAX_TILE_CACHE = 600;

function getCachedTile(key: string): BinaryTileEntry | null {
  const entry = tileCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    tileCache.delete(key);
    return null;
  }
  return entry;
}

function setCachedTile(key: string, entry: BinaryTileEntry): void {
  if (tileCache.size >= MAX_TILE_CACHE) {
    const oldest = tileCache.keys().next().value;
    if (oldest) tileCache.delete(oldest);
  }
  tileCache.set(key, entry);
}

async function fetchBinaryWithTimeout(
  url: string,
  timeoutMs = 7000,
): Promise<{ buffer: Buffer; contentType: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'image/*,*/*;q=0.8' },
    });
    if (!res.ok) throw new Error(`Tile HTTP ${res.status}`);
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      throw new Error(`Unexpected tile content-type: ${contentType}`);
    }
    const arrayBuf = await res.arrayBuffer();
    return { buffer: Buffer.from(arrayBuf), contentType };
  } finally {
    clearTimeout(timer);
  }
}

// Known SHA-256 hash of Esri's grey "Map data not yet available" / "Zoom level not found" tile (2521 bytes)
const ESRI_MISSING_TILE_SHA256 = '9eafd300d61393184a4abc1d458564cfd1cd9b6f9c4e9c74687045c0a0e5b858';

function isEsriPlaceholderTile(buffer: Buffer): boolean {
  if (buffer.length !== 2521) return false;
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');
  return hash === ESRI_MISSING_TILE_SHA256;
}

const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const ALLOWED_TILE_LAYERS = new Set(['satellite', 'labels', 'topo', 'dark']);

function getUpstreamTileCandidates(layer: string, z: number, x: number, y: number): string[] {
  if (layer === 'satellite') {
    return [
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
      `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`,
    ];
  }
  if (layer === 'labels') {
    return [
      `https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y}/${x}`,
    ];
  }
  if (layer === 'topo') {
    return [
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y}/${x}`,
      `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
    ];
  }
  return [
    `https://a.basemaps.cartocdn.com/dark_all/${z}/${x}/${y}.png`,
    `https://b.basemaps.cartocdn.com/dark_all/${z}/${x}/${y}.png`,
  ];
}

// Same-origin raster tile proxy (eliminates browser CORS / ArcGIS fetch failures & missing-zoom tiles)
app.get('/api/tiles/:layer/:z/:x/:y', async (req: Request, res: Response) => {
  const layer = String(req.params.layer || '');
  const z = Number.parseInt(String(req.params.z || ''), 10);
  const x = Number.parseInt(String(req.params.x || ''), 10);
  const y = Number.parseInt(String(req.params.y || ''), 10);

  if (!ALLOWED_TILE_LAYERS.has(layer) || !Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y)) {
    res.status(400).end();
    return;
  }
  const maxIndex = 2 ** z;
  if (z < 0 || z > 19 || x < 0 || y < 0 || x >= maxIndex || y >= maxIndex) {
    res.status(404).end();
    return;
  }

  // Labels overlay has no useful tiles beyond zoom 15 in many regions
  if (layer === 'labels' && z > 15) {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(TRANSPARENT_PNG);
    return;
  }

  const key = `tile:${layer}:${z}:${x}:${y}`;
  const cached = getCachedTile(key);
  if (cached) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(cached.buffer);
    return;
  }

  const candidates = getUpstreamTileCandidates(layer, z, x, y);
  for (const url of candidates) {
    try {
      const tile = await fetchBinaryWithTimeout(url, 6500);
      // Skip Esri's "Map data not yet available" grey placeholder tile so fallback loads instead
      if (url.includes('arcgisonline.com') && isEsriPlaceholderTile(tile.buffer)) {
        continue;
      }
      setCachedTile(key, { ...tile, expiresAt: Date.now() + 6 * 60 * 60 * 1000 });
      res.setHeader('Content-Type', tile.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(tile.buffer);
      return;
    } catch {
      // Try next fallback provider
    }
  }

  // Transparent tile for overlays or empty ocean tiles prevents broken placeholder text
  if (layer === 'labels') {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(TRANSPARENT_PNG);
    return;
  }

  res.status(404).end();
});

// Track latest RainViewer frame server-side for SSRF-safe radar tile proxying
let latestRadarMeta: { host: string; path: string; time: number } | null = null;

// 4. Live Global Weather Radar Tiles (RainViewer)
app.get('/api/weather-radar', async (_req: Request, res: Response) => {
  const cacheKey = 'radar:rainviewer';
  const cached = getCached<Record<string, unknown>>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }
  try {
    const data = await fetchJsonWithTimeout<{
      host?: string;
      radar?: { past?: Array<{ time: number; path: string }>; nowcast?: Array<{ time: number; path: string }> };
      satellite?: { infrared?: Array<{ time: number; path: string }> };
    }>('https://api.rainviewer.com/public/weather-maps.json', 6000);

    const pastFrames = data.radar?.past || [];
    const latestRadar = pastFrames[pastFrames.length - 1] || null;
    const irFrames = data.satellite?.infrared || [];
    const latestIr = irFrames[irFrames.length - 1] || null;
    const host = data.host || 'https://tilecache.rainviewer.com';

    if (latestRadar) {
      latestRadarMeta = { host, path: latestRadar.path, time: latestRadar.time * 1000 };
    }

    const payload = {
      host,
      radarTileUrl: latestRadar ? `/api/radar-tile/{z}/{x}/{y}?t=${latestRadar.time}` : null,
      radarTime: latestRadar ? latestRadar.time * 1000 : null,
      irTileUrl: latestIr ? `${host}${latestIr.path}/256/{z}/{x}/{y}/0/0_0.png` : null,
      irTime: latestIr ? latestIr.time * 1000 : null,
      updatedAt: Date.now(),
      source: 'rainviewer.com',
    };
    setCached(cacheKey, payload, 180_000);
    res.json(payload);
  } catch (err) {
    const stale = getStale(cacheKey);
    if (stale) {
      res.json(stale);
      return;
    }
    res.status(502).json({ radarTileUrl: null, irTileUrl: null, source: 'unavailable', error: err instanceof Error ? err.message : 'Radar error' });
  }
});

// Same-origin proxy for live RainViewer weather radar tiles
app.get('/api/radar-tile/:z/:x/:y', async (req: Request, res: Response) => {
  const z = Number.parseInt(String(req.params.z || ''), 10);
  const x = Number.parseInt(String(req.params.x || ''), 10);
  const y = Number.parseInt(String(req.params.y || ''), 10);
  if (!latestRadarMeta || !Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y)) {
    res.setHeader('Content-Type', 'image/png');
    res.send(TRANSPARENT_PNG);
    return;
  }
  const maxIndex = 2 ** z;
  if (z < 0 || z > 12 || x < 0 || y < 0 || x >= maxIndex || y >= maxIndex) {
    res.setHeader('Content-Type', 'image/png');
    res.send(TRANSPARENT_PNG);
    return;
  }

  const key = `radar:${latestRadarMeta.time}:${z}:${x}:${y}`;
  const cached = getCachedTile(key);
  if (cached) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('Cache-Control', 'public, max-age=180');
    res.send(cached.buffer);
    return;
  }

  try {
    const url = `${latestRadarMeta.host}${latestRadarMeta.path}/256/${z}/${x}/${y}/2/1_1.png`;
    const tile = await fetchBinaryWithTimeout(url, 5500);
    setCachedTile(key, { ...tile, expiresAt: Date.now() + 3 * 60 * 1000 });
    res.setHeader('Content-Type', tile.contentType);
    res.setHeader('Cache-Control', 'public, max-age=180');
    res.send(tile.buffer);
  } catch {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.send(TRANSPARENT_PNG);
  }
});

// 5. Place Search (Nominatim Geocoding - supports Bengali & English)
app.get('/api/search', async (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim();
  const lang = String(req.query.lang || 'bn').startsWith('en') ? 'en' : 'bn,en';
  if (q.length < 2) {
    res.json({ results: [] });
    return;
  }

  const cacheKey = `search:${lang}:${q.toLowerCase()}`;
  const cached = getCached<Record<string, unknown>>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=${encodeURIComponent(lang)}&q=${encodeURIComponent(q)}`;
    const data = await fetchJsonWithTimeout<
      Array<{
        place_id: number;
        display_name: string;
        name?: string;
        lat: string;
        lon: string;
        type?: string;
        category?: string;
      }>
    >(url, 6000);

    const results = data.map((item) => ({
      id: String(item.place_id),
      name: item.name || item.display_name.split(',')[0],
      displayName: item.display_name,
      lat: Number(item.lat),
      lon: Number(item.lon),
      type: item.type || item.category || 'place',
    }));

    const payload = { results };
    setCached(cacheKey, payload, 10 * 60 * 1000);
    res.json(payload);
  } catch (err) {
    res.status(502).json({ results: [], error: err instanceof Error ? err.message : 'Search error' });
  }
});

// 6. Inspect any coordinate (Reverse Geocode + Live Open-Meteo Weather)
app.get('/api/inspect', async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  const lang = String(req.query.lang || 'bn').startsWith('en') ? 'en' : 'bn,en';
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    res.status(400).json({ error: 'Invalid coordinates' });
    return;
  }

  const cacheKey = `inspect:${lang}:${lat.toFixed(2)}:${lon.toFixed(2)}`;
  const cached = getCached<Record<string, unknown>>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  const [geoRes, weatherRes] = await Promise.allSettled([
    fetchJsonWithTimeout<{ display_name?: string; address?: Record<string, string> }>(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&zoom=10&accept-language=${encodeURIComponent(lang)}`,
      5500,
    ),
    fetchJsonWithTimeout<{
      current?: {
        temperature_2m?: number;
        apparent_temperature?: number;
        relative_humidity_2m?: number;
        precipitation?: number;
        cloud_cover?: number;
        wind_speed_10m?: number;
        wind_direction_10m?: number;
        weather_code?: number;
        is_day?: number;
      };
      elevation?: number;
    }>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,cloud_cover,wind_speed_10m,wind_direction_10m,weather_code,is_day`,
      5500,
    ),
  ]);

  const placeName =
    geoRes.status === 'fulfilled' && geoRes.value.display_name
      ? geoRes.value.display_name
      : null;

  const weather =
    weatherRes.status === 'fulfilled' && weatherRes.value.current
      ? {
          temperatureC: weatherRes.value.current.temperature_2m ?? null,
          feelsLikeC: weatherRes.value.current.apparent_temperature ?? null,
          humidityPct: weatherRes.value.current.relative_humidity_2m ?? null,
          precipitationMm: weatherRes.value.current.precipitation ?? null,
          cloudCoverPct: weatherRes.value.current.cloud_cover ?? null,
          windSpeedKmh: weatherRes.value.current.wind_speed_10m ?? null,
          windDirectionDeg: weatherRes.value.current.wind_direction_10m ?? null,
          weatherCode: weatherRes.value.current.weather_code ?? null,
          isDay: weatherRes.value.current.is_day === 1,
          elevationM: weatherRes.value.elevation ?? null,
        }
      : null;

  const payload = {
    lat,
    lon,
    placeName,
    weather,
    updatedAt: Date.now(),
  };
  setCached(cacheKey, payload, 120_000);
  res.json(payload);
});

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    // Vite 8 injects /@vite/client and unconditionally attempts a WebSocket
    // connection to hmrPort even when hmr/ws are disabled in middlewareMode.
    // Disable that socket handshake while preserving all exported helpers.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR disabled in preview */',
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;',
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;',
          )
          .replace(
            'ws.send(JSON.stringify(data));',
            'ws?.send(JSON.stringify(data));',
          );
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.status(200).send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.endsWith('sw.js')) {
            res.setHeader('Service-Worker-Allowed', '/');
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Satellite Observatory server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
