import {
  degreesLat,
  degreesLong,
  eciToGeodetic,
  gstime,
  propagate,
  twoline2satrec,
  type SatRec,
} from 'satellite.js';
import type { GeoJsonFeature, GeoJsonFeatureCollection, SatellitePosition, SatelliteTle } from '../types/telemetry';
import { splitAntimeridianLine } from './geo';

const EARTH_RADIUS_KM = 6371;

export interface PropagatorRecord {
  tle: SatelliteTle;
  satrec: SatRec;
}

export function buildPropagators(tles: SatelliteTle[]): PropagatorRecord[] {
  const out: PropagatorRecord[] = [];
  for (const tle of tles) {
    try {
      const satrec = twoline2satrec(tle.line1, tle.line2);
      out.push({ tle, satrec });
    } catch {
      // Skip malformed TLE entry
    }
  }
  return out;
}

export function propagateSatellite(rec: PropagatorRecord, date: Date): SatellitePosition | null {
  try {
    const posVel = propagate(rec.satrec, date);
    if (!posVel || !posVel.position || !posVel.velocity) return null;

    const positionEci = posVel.position;
    const velocityEci = posVel.velocity;
    const gmst = gstime(date);
    const geo = eciToGeodetic(positionEci, gmst);

    const lat = degreesLat(geo.latitude);
    const lon = degreesLong(geo.longitude);
    const altKm = geo.height;

    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(altKm)) {
      return null;
    }

    const velocityKms = Math.sqrt(velocityEci.x ** 2 + velocityEci.y ** 2 + velocityEci.z ** 2);
    // Approximate radio horizon footprint radius on Earth surface
    const footprintKm =
      altKm > 0
        ? EARTH_RADIUS_KM * Math.acos(Math.max(-1, Math.min(1, EARTH_RADIUS_KM / (EARTH_RADIUS_KM + altKm))))
        : 0;

    return {
      id: `sat-${rec.tle.catnr}`,
      catnr: rec.tle.catnr,
      name: rec.tle.name,
      category: rec.tle.category,
      lat,
      lon,
      altitudeKm: Number(altKm.toFixed(1)),
      velocityKms: Number(velocityKms.toFixed(2)),
      velocityKmh: Math.round(velocityKms * 3600),
      footprintKm: Math.round(footprintKm),
      movementState: 'moving',
      line1: rec.tle.line1,
      line2: rec.tle.line2,
    };
  } catch {
    return null;
  }
}

export function computeOrbitTrack(
  sat: Pick<SatellitePosition, 'line1' | 'line2' | 'catnr'>,
  now: Date,
  minutesSpan = 95,
  stepMinutes = 1.5,
): GeoJsonFeatureCollection<{ type: 'LineString'; coordinates: Array<[number, number]> }> {
  try {
    const satrec = twoline2satrec(sat.line1, sat.line2);
    const pastPoints: Array<[number, number]> = [];
    const futurePoints: Array<[number, number]> = [];

    for (let m = -minutesSpan / 2; m <= minutesSpan; m += stepMinutes) {
      const t = new Date(now.getTime() + m * 60_000);
      const pv = propagate(satrec, t);
      if (!pv || !pv.position) continue;
      const geo = eciToGeodetic(pv.position, gstime(t));
      const lat = degreesLat(geo.latitude);
      const lon = degreesLong(geo.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      if (m <= 0) pastPoints.push([lon, lat]);
      if (m >= 0) futurePoints.push([lon, lat]);
    }

    const features: Array<GeoJsonFeature<{ type: 'LineString'; coordinates: Array<[number, number]> }>> = [];

    for (const seg of splitAntimeridianLine(pastPoints)) {
      features.push({
        type: 'Feature',
        properties: { phase: 'past', catnr: sat.catnr },
        geometry: { type: 'LineString', coordinates: seg },
      });
    }
    for (const seg of splitAntimeridianLine(futurePoints)) {
      features.push({
        type: 'Feature',
        properties: { phase: 'future', catnr: sat.catnr },
        geometry: { type: 'LineString', coordinates: seg },
      });
    }

    return { type: 'FeatureCollection', features };
  } catch {
    return { type: 'FeatureCollection', features: [] };
  }
}
