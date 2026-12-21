/**
 * Geodesic math, solar day/night terminator calculation, and coordinate formatters.
 */
import type { GeoJsonFeature, GeoJsonFeatureCollection } from '../types/telemetry';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * DEG;
  const dLon = (lon2 - lon1) * DEG;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function totalPathDistanceKm(points: Array<[number, number]>): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) {
    sum += haversineKm(points[i - 1][1], points[i - 1][0], points[i][1], points[i][0]);
  }
  return sum;
}

export function formatCoord(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}°${ns}, ${Math.abs(lon).toFixed(4)}°${ew}`;
}

export function compassDirection(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

export function formatUtcTime(date: Date): string {
  return date.toISOString().slice(11, 19);
}

export function formatDhakaTime(date: Date): string {
  const bst = new Date(date.getTime() + 6 * 60 * 60 * 1000);
  return bst.toISOString().slice(11, 19);
}

/**
 * Generates an astronomically accurate GeoJSON Polygon representing Earth's
 * current night hemisphere (solar terminator) at a given UTC timestamp.
 */
export function buildNightTerminatorGeoJson(date: Date): GeoJsonFeatureCollection<{ type: 'Polygon'; coordinates: Array<Array<[number, number]>> }> {
  const julianDay = date.getTime() / 86400000 + 2440587.5;
  const n = julianDay - 2451545.0;

  // Mean longitude & anomaly of the Sun (degrees)
  const meanLon = (280.46 + 0.9856474 * n) % 360;
  const meanAnomaly = ((357.528 + 0.9856003 * n) % 360) * DEG;

  // Ecliptic longitude
  const eclipticLon = (meanLon + 1.915 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly)) * DEG;
  const obliquity = (23.439 - 0.0000004 * n) * DEG;

  // Sun declination
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLon));

  // Subsolar longitude from Greenwich Mean Sidereal Time
  const gmstHours = (18.697374558 + 24.06570982441908 * n) % 24;
  const rightAscension = Math.atan2(Math.cos(obliquity) * Math.sin(eclipticLon), Math.cos(eclipticLon));
  let subsolarLon = (rightAscension * RAD - gmstHours * 15) % 360;
  if (subsolarLon > 180) subsolarLon -= 360;
  if (subsolarLon < -180) subsolarLon += 360;

  const tanDec = Math.tan(declination);
  const safeTanDec = Math.abs(tanDec) < 1e-4 ? (tanDec >= 0 ? 1e-4 : -1e-4) : tanDec;

  const ring: Array<[number, number]> = [];
  for (let lon = -180; lon <= 180; lon += 3) {
    const ha = (lon - subsolarLon) * DEG;
    const latRad = Math.atan(-Math.cos(ha) / safeTanDec);
    const lat = Math.max(-85, Math.min(85, latRad * RAD));
    ring.push([lon, lat]);
  }

  // Close polygon over the pole experiencing night
  const nightPoleLat = declination >= 0 ? -85 : 85;
  ring.push([180, nightPoleLat]);
  ring.push([-180, nightPoleLat]);
  ring.push(ring[0]);

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'night-hemisphere' },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  };
}

/**
 * Generates a geodesic circle polygon (used for satellite visibility footprint).
 */
export function buildGeodesicCircle(
  centerLon: number,
  centerLat: number,
  radiusKm: number,
  steps = 64,
): GeoJsonFeature<{ type: 'Polygon'; coordinates: Array<Array<[number, number]>> }> {
  const R = 6371;
  const angularDist = Math.min(radiusKm / R, Math.PI / 2 - 0.01);
  const lat1 = centerLat * DEG;
  const lon1 = centerLon * DEG;

  const coords: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const bearing = (i / steps) * 2 * Math.PI;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(angularDist) +
        Math.cos(lat1) * Math.sin(angularDist) * Math.cos(bearing),
    );
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDist) * Math.cos(lat1),
        Math.cos(angularDist) - Math.sin(lat1) * Math.sin(lat2),
      );
    let lonDeg = lon2 * RAD;
    if (lonDeg > 180) lonDeg -= 360;
    if (lonDeg < -180) lonDeg += 360;
    coords.push([lonDeg, Math.max(-85, Math.min(85, lat2 * RAD))]);
  }

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [coords],
    },
  };
}

/**
 * Splits a coordinate sequence whenever it crosses the ±180° antimeridian
 * so orbital tracks never draw horizontal lines across the entire map.
 */
export function splitAntimeridianLine(coords: Array<[number, number]>): Array<Array<[number, number]>> {
  if (coords.length < 2) return [];
  const segments: Array<Array<[number, number]>> = [];
  let current: Array<[number, number]> = [coords[0]];

  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const next = coords[i];
    if (Math.abs(next[0] - prev[0]) > 180) {
      if (current.length > 1) segments.push(current);
      current = [next];
    } else {
      current.push(next);
    }
  }
  if (current.length > 1) segments.push(current);
  return segments;
}
