import type { Track } from '../data/tracks';
import { trackPath } from './trackPath';

/**
 * A lap's speed trace from the circuit's real shape. Corner radius comes from the geometry; each
 * corner's speed is what a car can carry at F1-level lateral grip, then braking and traction limits
 * are applied forwards and backwards along the lap, the way a lap-time simulator does.
 * Gears and RPM follow from speed (eight gears, shifting near the top of the rev range).
 */
export interface Trace { speed: Float32Array; gear: Uint8Array; rpm: Float32Array; throttle: Float32Array; n: number }

const G = 9.81;
const A_LAT = 4.2 * G; // cornering grip
const A_BRAKE = 4.5 * G;
const A_ACCEL = 1.25 * G;
const V_MAX = 335 / 3.6;
const V_MIN = 70 / 3.6;
const GEARS = [0, 100, 140, 170, 205, 240, 275, 305, 340].map(k => k / 3.6); // top speed of each gear
const RPM_LO = 9000, RPM_HI = 11800;

const cache = new Map<string, Trace>();

export function lapTrace(track: Track, n = 600): Trace {
  const hit = cache.get(track.id);
  if (hit) return hit;
  const { at, pts } = trackPath(track);
  // metres per drawing unit, from the circuit's real length
  let units = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; units += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const mPer = (track.lengthKm * 1000) / units;
  const ds = (track.lengthKm * 1000) / n;
  const P = Array.from({ length: n }, (_, i) => at(i / n));
  // curvature from three points spread over ~2% of the lap (smooths the polyline)
  const w = Math.max(2, Math.round(n * 0.012));
  const vCorner = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = P[(i - w + n) % n], b = P[i], c = P[(i + w) % n];
    const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
    const area2 = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    const R = area2 < 1e-6 ? Infinity : ((ab * bc * ca) / (2 * area2)) * mPer;
    vCorner[i] = Math.max(V_MIN, Math.min(V_MAX, Math.sqrt(A_LAT * R)));
  }
  const v = Float32Array.from(vCorner);
  // two laps of passes so the start/finish wraps correctly
  for (let k = 0; k < 2 * n; k++) { const i = k % n, j = (k + 1) % n; v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * A_ACCEL * ds * Math.max(0.25, 1 - v[i] / V_MAX))); }
  for (let k = 2 * n; k > 0; k--) { const i = k % n, j = (k - 1 + n) % n; v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * A_BRAKE * ds)); }
  const speed = new Float32Array(n), gear = new Uint8Array(n), rpm = new Float32Array(n), throttle = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = v[i];
    let g = 1;
    while (g < 8 && s > GEARS[g]) g++;
    const lo = GEARS[g - 1] * 0.82, hi = GEARS[g];
    speed[i] = s * 3.6;
    gear[i] = g;
    rpm[i] = RPM_LO + Math.max(0, Math.min(1, (s - lo) / (hi - lo))) * (RPM_HI - RPM_LO);
    throttle[i] = v[(i + 1) % n] >= s - 0.05 ? 1 : 0;
  }
  const out = { speed, gear, rpm, throttle, n };
  cache.set(track.id, out);
  return out;
}

export function sample(t: Trace, frac: number) {
  const f = ((frac % 1) + 1) % 1;
  const x = f * t.n, i = Math.floor(x) % t.n, j = (i + 1) % t.n, k = x - Math.floor(x);
  return { speed: t.speed[i] + (t.speed[j] - t.speed[i]) * k, gear: t.gear[i], rpm: t.rpm[i] + (t.rpm[j] - t.rpm[i]) * k, throttle: t.throttle[i] };
}

const timeCache = new Map<string, Float32Array>();
/** Cumulative lap-time fraction at each sample: lets the car on screen slow for corners. */
function timeTable(trackId: string, t: Trace) {
  const hit = timeCache.get(trackId);
  if (hit) return hit;
  const cum = new Float32Array(t.n + 1);
  for (let i = 0; i < t.n; i++) cum[i + 1] = cum[i] + 1 / Math.max(1, t.speed[i]);
  for (let i = 0; i <= t.n; i++) cum[i] /= cum[t.n];
  timeCache.set(trackId, cum);
  return cum;
}

/** Converts laps-by-time (how the race clock runs) into laps-by-distance (where the car is). */
export function distanceAt(trackId: string, t: Trace, lapsByTime: number) {
  const whole = Math.floor(lapsByTime), f = lapsByTime - whole;
  const cum = timeTable(trackId, t);
  let lo = 0, hi = t.n;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= f) lo = m; else hi = m; }
  const k = (f - cum[lo]) / Math.max(1e-9, cum[lo + 1] - cum[lo]);
  return whole + (lo + k) / t.n;
}
