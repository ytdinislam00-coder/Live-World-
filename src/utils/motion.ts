/**
 * Spherical dead-reckoning and smooth interpolation helpers for continuous
 * aircraft & satellite motion between live telemetry updates.
 */

const EARTH_RADIUS_M = 6_371_000;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const KTS_TO_MPS = 0.514444;

export function wrapLon(lon: number): number {
  let out = lon;
  while (out > 180) out -= 360;
  while (out < -180) out += 360;
  return out;
}

export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  return ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
}

/**
 * Advances a geographic coordinate along a true bearing by distanceMeters
 * using the spherical forward geodesic equation.
 */
export function advanceAlongBearing(
  latDeg: number,
  lonDeg: number,
  bearingDeg: number,
  distanceMeters: number,
): { lat: number; lon: number } {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) {
    return { lat: latDeg, lon: lonDeg };
  }

  const phi1 = latDeg * DEG_TO_RAD;
  const lambda1 = lonDeg * DEG_TO_RAD;
  const theta = bearingDeg * DEG_TO_RAD;
  const delta = distanceMeters / EARTH_RADIUS_M;

  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const sinDelta = Math.sin(delta);
  const cosDelta = Math.cos(delta);

  const sinPhi2 = sinPhi1 * cosDelta + cosPhi1 * sinDelta * Math.cos(theta);
  const phi2 = Math.asin(Math.max(-1, Math.min(1, sinPhi2)));

  const y = Math.sin(theta) * sinDelta * cosPhi1;
  const x = cosDelta - sinPhi1 * sinPhi2;
  const lambda2 = lambda1 + Math.atan2(y, x);

  return {
    lat: Math.max(-85, Math.min(85, phi2 * RAD_TO_DEG)),
    lon: wrapLon(lambda2 * RAD_TO_DEG),
  };
}

export interface SmoothFlightState {
  id: string;
  callsign: string;
  movementState: 'moving' | 'stationary';
  renderLat: number;
  renderLon: number;
  anchorLat: number;
  anchorLon: number;
  anchorTimeMs: number;
  corrLat: number;
  corrLon: number;
  heading: number;
  targetHeading: number;
  speedMps: number;
  lastSeenMs: number;
}

/**
 * Reconciles incoming live ADS-B flight positions with the active smooth
 * animation map so updated positions glide smoothly instead of jumping.
 */
export function syncSmoothFlights(
  map: Map<string, SmoothFlightState>,
  incoming: Array<{
    id: string;
    callsign: string;
    lat: number;
    lon: number;
    heading: number;
    speedKts: number;
    movementState: 'moving' | 'stationary';
  }>,
  nowMs: number,
): void {
  const seenIds = new Set<string>();

  for (const f of incoming) {
    seenIds.add(f.id);
    const speedMps = f.movementState === 'moving' ? Math.max(0, f.speedKts) * KTS_TO_MPS : 0;
    const existing = map.get(f.id);

    if (!existing) {
      map.set(f.id, {
        id: f.id,
        callsign: f.callsign,
        movementState: f.movementState,
        renderLat: f.lat,
        renderLon: f.lon,
        anchorLat: f.lat,
        anchorLon: f.lon,
        anchorTimeMs: nowMs,
        corrLat: 0,
        corrLon: 0,
        heading: f.heading,
        targetHeading: f.heading,
        speedMps,
        lastSeenMs: nowMs,
      });
      continue;
    }

    // Preserve current visual position via smooth correction offset if close (< ~60km)
    const dLat = existing.renderLat - f.lat;
    const dLon = wrapLon(existing.renderLon - f.lon);
    const tooFar = Math.abs(dLat) > 0.6 || Math.abs(dLon) > 0.6;

    existing.callsign = f.callsign;
    existing.movementState = f.movementState;
    existing.anchorLat = f.lat;
    existing.anchorLon = f.lon;
    existing.anchorTimeMs = nowMs;
    existing.speedMps = speedMps;
    existing.targetHeading = f.heading;
    existing.lastSeenMs = nowMs;

    if (tooFar || f.movementState === 'stationary') {
      existing.renderLat = f.lat;
      existing.renderLon = f.lon;
      existing.corrLat = 0;
      existing.corrLon = 0;
      existing.heading = f.heading;
    } else {
      existing.corrLat = dLat;
      existing.corrLon = dLon;
    }
  }

  for (const id of Array.from(map.keys())) {
    if (!seenIds.has(id)) {
      map.delete(id);
    }
  }
}

/**
 * Advances all smooth flight positions forward by elapsed seconds.
 */
export function stepSmoothFlights(
  map: Map<string, SmoothFlightState>,
  dtSec: number,
  nowMs: number,
): void {
  const safeDt = Math.max(0, Math.min(dtSec, 0.25));
  const headingBlend = 1 - Math.exp(-safeDt * 2.5);
  const corrDecay = Math.exp(-safeDt * 1.15);

  for (const st of map.values()) {
    if (st.movementState !== 'moving' || st.speedMps <= 0) {
      st.renderLat = st.anchorLat;
      st.renderLon = st.anchorLon;
      st.heading = st.targetHeading;
      continue;
    }

    // Smoothly rotate heading along shortest angular path
    const hDelta = shortestAngleDelta(st.heading, st.targetHeading);
    st.heading = (st.heading + hDelta * headingBlend + 360) % 360;

    // Predict current position from latest server fix (cap extrapolation to 45s)
    const elapsedSinceFix = Math.min(45, Math.max(0, (nowMs - st.anchorTimeMs) / 1000));
    const projected = advanceAlongBearing(
      st.anchorLat,
      st.anchorLon,
      st.targetHeading,
      st.speedMps * elapsedSinceFix,
    );

    // Smoothly decay visual offset from previous position to zero (zero jump)
    st.corrLat *= corrDecay;
    st.corrLon *= corrDecay;

    st.renderLat = Math.max(-85, Math.min(85, projected.lat + st.corrLat));
    st.renderLon = wrapLon(projected.lon + st.corrLon);
  }
}
