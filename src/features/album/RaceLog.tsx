import { useMemo, useState, type CSSProperties } from 'react';
import { WORLD, CIRCUIT_POS } from '../../data/world';
import { RACES, roundById } from '../../data/calendar';
import { trackOf } from '../../data/tracks';
import type { RaceResult } from '../../types';

const R = 6371;
function km(a: [number, number], b: [number, number]) {
  const toR = Math.PI / 180;
  const [la1, lo1] = [a[0] * toR, a[1] * toR], [la2, lo2] = [b[0] * toR, b[1] * toR];
  const h = Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((lo2 - lo1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/** A gentle arc between two map points, bowed toward the pole like a flight route on a flat map. */
function arc(a: [number, number], b: [number, number]) {
  const [x1, y1] = a, [x2, y2] = b;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, d = Math.hypot(x2 - x1, y2 - y1);
  const lift = Math.min(90, d * 0.28);
  return `M${x1} ${y1}Q${mx} ${my - lift} ${x2} ${y2}`;
}
const posOf = (trackId: string) => CIRCUIT_POS[trackId];

/** Flight-log style map: every circuit you've raced, joined in the order you raced them. */
export function RaceLog({ history }: { history: RaceResult[] }) {
  const legs = useMemo(() => {
    const seq = [...history].sort((a, b) => a.startedAt - b.startedAt).filter(r => posOf(r.trackId));
    const out: { from: RaceResult; to: RaceResult; d: string; km: number }[] = [];
    for (let i = 1; i < seq.length; i++) {
      const a = posOf(seq[i - 1].trackId), b = posOf(seq[i].trackId);
      if (seq[i - 1].trackId === seq[i].trackId) continue;
      out.push({ from: seq[i - 1], to: seq[i], d: arc([a[0], a[1]], [b[0], b[1]]), km: km([a[2], a[3]], [b[2], b[3]]) });
    }
    return { seq, out };
  }, [history]);
  const visited = useMemo(() => {
    const m = new Map<string, { n: number; best: number }>();
    for (const r of history) {
      const v = m.get(r.trackId) ?? { n: 0, best: 99 };
      v.n++;
      if (r.status === 'finished') v.best = Math.min(v.best, r.position);
      m.set(r.trackId, v);
    }
    return m;
  }, [history]);
  const [hover, setHover] = useState<string | null>(null);
  const total = legs.out.reduce((a, l) => a + l.km, 0);
  const last = legs.seq.at(-1);
  const calendarIds = useMemo(() => [...new Set(RACES.map(r => r.trackId))], []);
  const focus = hover ?? last?.trackId ?? null;
  const fi = focus ? visited.get(focus) : undefined;
  // Frame the circuits you've raced (2:1), never tighter than a continent, never wider than the world.
  const view = useMemo(() => {
    const pts = [...visited.keys()].map(posOf).filter(Boolean);
    const full = { x: 0, y: WORLD.h * 0.08, w: WORLD.w, h: WORLD.h * 0.74 };
    if (!pts.length) return full;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    let w = Math.max(360, (Math.max(...xs) - Math.min(...xs)) * 1.25, (Math.max(...ys) - Math.min(...ys)) * 1.6 * 2.2);
    if (w >= full.w * 0.8) return full;
    const h = w / 2.2;
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2 - h * 0.06;
    return { x: Math.max(0, Math.min(WORLD.w - w, cx - w / 2)), y: Math.max(0, Math.min(WORLD.h - h, cy - h / 2)), w, h };
  }, [visited]);
  const k = view.w / WORLD.w; // keep pins and strokes the same on-screen size when zoomed

  return (
    <figure className="racelog" aria-label="Map of the circuits you have raced">
      <div className="racelog-head">
        <div><b className="num">{visited.size}</b><span>of {calendarIds.length} circuits</span></div>
        <div><b className="num">{Math.round(total).toLocaleString()}</b><span>km flown between races</span></div>
        <div><b className="num">{legs.out.length}</b><span>legs</span></div>
      </div>
      <div className="racelog-map">
        <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} role="img" style={{ '--k': k } as CSSProperties}>
          <title>Race log map</title>
          <defs>
            <pattern id="rl-dots" width={6 * Math.max(k, 0.5)} height={6 * Math.max(k, 0.5)} patternUnits="userSpaceOnUse"><circle cx={3 * Math.max(k, 0.5)} cy={3 * Math.max(k, 0.5)} r={1.05 * Math.max(k, 0.5)} /></pattern>
            <clipPath id="rl-land">{[-WORLD.w, 0, WORLD.w].map(dx => <path key={dx} d={WORLD.land} transform={`translate(${dx} 0)`} />)}</clipPath>
          </defs>
          {[-WORLD.w, 0, WORLD.w].map(dx => <path key={dx} className="rl-land" d={WORLD.land} transform={`translate(${dx} 0)`} />)}
          <rect x="0" y="0" width={WORLD.w} height={WORLD.h} fill="url(#rl-dots)" clipPath="url(#rl-land)" />
          {legs.out.map((l, i) => (
            <path key={i} d={l.d} className="rl-leg" pathLength={1} style={{ animationDelay: `${Math.min(i, 20) * 0.12}s` }} />
          ))}
          {calendarIds.map(id => {
            const p = posOf(id);
            if (!p) return null;
            const v = visited.get(id);
            return (
              <g key={id} transform={`translate(${p[0]} ${p[1]}) scale(${k})`} className={'rl-pin' + (v ? ' on' : '') + (id === focus ? ' focus' : '')}
                onPointerEnter={() => v && setHover(id)} onClick={() => v && setHover(id)}>
                {id === last?.trackId && <circle r="9" className="rl-pulse" />}
                <circle r={v ? 3.6 : 2} />
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="racelog-cap">
        {focus && fi ? (
          <><b>{trackOf(focus).name}</b><span>{trackOf(focus).place} · raced {fi.n}× · best {fi.best < 99 ? `P${fi.best}` : 'DNF'}</span></>
        ) : <span>Race a Grand Prix and it lands on the map. Each new circuit draws a route from the last one, like a flight log.</span>}
      </figcaption>
      {legs.out.length > 0 && (
        <ol className="racelog-legs">
          {legs.out.slice(-4).reverse().map((l, i) => (
            <li key={i}>
              <span>{roundById(l.from.roundId)?.name ?? trackOf(l.from.trackId).name}</span>
              <i aria-hidden>→</i>
              <span>{roundById(l.to.roundId)?.name ?? trackOf(l.to.trackId).name}</span>
              <b className="num">{Math.round(l.km).toLocaleString()} km</b>
            </li>
          ))}
        </ol>
      )}
    </figure>
  );
}
