export type Language = 'bn' | 'en';
export type ProjectionMode = 'globe' | 'mercator';
export type BasemapStyle = 'satellite' | 'hybrid' | 'topo' | 'dark';
export type MotionFilter = 'all' | 'moving' | 'stationary';
export type MovementState = 'moving' | 'stationary';

export interface FlightRecord {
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
  movementState: MovementState;
  squawk: string | null;
  region: string;
}

export interface SatelliteTle {
  catnr: number;
  name: string;
  category: string;
  line1: string;
  line2: string;
}

export interface SatellitePosition {
  id: string;
  catnr: number;
  name: string;
  category: string;
  lat: number;
  lon: number;
  altitudeKm: number;
  velocityKms: number;
  velocityKmh: number;
  footprintKm: number;
  movementState: MovementState;
  line1: string;
  line2: string;
}

export interface EarthquakeRecord {
  id: string;
  title: string;
  place: string;
  magnitude: number;
  depthKm: number;
  lat: number;
  lon: number;
  timestamp: number;
  ageMinutes: number;
  tsunami: boolean;
  url: string | null;
  movementState: MovementState;
}

export type HubKind = 'port' | 'strait' | 'airport' | 'spaceport' | 'landmark';

export interface StationaryHub {
  id: string;
  nameBn: string;
  nameEn: string;
  countryBn: string;
  countryEn: string;
  kind: HubKind;
  lat: number;
  lon: number;
  detailBn: string;
  detailEn: string;
  movementState: 'stationary';
}

export interface WeatherRadarPayload {
  host?: string;
  radarTileUrl: string | null;
  radarTime: number | null;
  irTileUrl: string | null;
  irTime: number | null;
  updatedAt?: number;
  source: string;
}

export interface SearchResult {
  id: string;
  name: string;
  displayName: string;
  lat: number;
  lon: number;
  type: string;
}

export interface InspectWeather {
  temperatureC: number | null;
  feelsLikeC: number | null;
  humidityPct: number | null;
  precipitationMm: number | null;
  cloudCoverPct: number | null;
  windSpeedKmh: number | null;
  windDirectionDeg: number | null;
  weatherCode: number | null;
  isDay: boolean;
  elevationM: number | null;
}

export interface InspectResult {
  lat: number;
  lon: number;
  placeName: string | null;
  weather: InspectWeather | null;
  updatedAt: number;
  loading?: boolean;
}

export interface LayerVisibility {
  flights: boolean;
  satellites: boolean;
  earthquakes: boolean;
  hubs: boolean;
  radar: boolean;
  terminator: boolean;
}

export type SelectedEntity =
  | { kind: 'flight'; data: FlightRecord }
  | { kind: 'satellite'; data: SatellitePosition }
  | { kind: 'earthquake'; data: EarthquakeRecord }
  | { kind: 'hub'; data: StationaryHub }
  | { kind: 'point'; data: InspectResult };

export interface BookmarkPreset {
  id: string;
  labelBn: string;
  labelEn: string;
  lat: number;
  lon: number;
  zoom: number;
  pitch?: number;
  followIss?: boolean;
}

export interface GeoJsonGeometry {
  type: 'Point' | 'LineString' | 'Polygon';
  coordinates: unknown;
}

export interface GeoJsonFeature<G extends GeoJsonGeometry = GeoJsonGeometry> {
  type: 'Feature';
  properties: Record<string, unknown>;
  geometry: G;
}

export interface GeoJsonFeatureCollection<G extends GeoJsonGeometry = GeoJsonGeometry> {
  type: 'FeatureCollection';
  features: Array<GeoJsonFeature<G>>;
}
