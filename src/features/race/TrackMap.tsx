import { useMemo } from 'react';
import type { Track } from '../../data/tracks';
import { trackPath } from '../../lib/trackPath';
import { distanceAt, lapTrace } from '../../lib/speedModel';
import type { Row } from '../../sim/race';
import type { Phase } from '../../sim/clock';

interface Props {
  track: Track;
  rows: Row[];
  phase: Phase;
  lapFrac: number;
  dnfT: number; // 0..1 progress of your DNF animation, 0 when not retiring
  dnfAt: number | null; // your track position when it happened
  rain: boolean;
  reduce: boolean;
  follow: boolean; // camera follows your car (Focus Flight style) or shows the whole circuit
}

/** Smoke puffs that rise and spread from a stopped car. Pure SVG, driven by the animation clock. */
function Smoke({ x, y, t, s }: { x: number; y: number; t: number; s: number }) {
  const puffs = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ dx: (i % 3 - 1) * 14, ph: i / 9 })), []);
  return (
    <g aria-hidden>
      {puffs.map((p, i) => {
        const k = (t * 1.6 + p.ph) % 1;
        return <circle key={i} cx={x + p.dx * k * s} cy={y - 70 * k * s} r={(10 + 34 * k) * s} fill="#c9ccd2" opacity={(1 - k) * 0.45 * Math.min(1, t * 3)} />;
      })}
    </g>
  );
}

/** A top-down single-seater, nose along +x. Drawn in a 40×16 box around its centre. */
function CarShape({ color, you }: { color: string; you: boolean }) {
  return (
    <g>
      <path d="M-18 -2.6 L6 -3.4 L16 -1.4 L20 0 L16 1.4 L6 3.4 L-18 2.6 Z" fill={color} stroke="#0a0b0d" strokeWidth={1.4} />
      <rect x={-19} y={-6.5} width={4} height={13} rx={1} fill={you ? '#fff' : '#22252b'} />
      <rect x={17} y={-6.8} width={3} height={13.6} rx={1} fill={you ? '#fff' : '#22252b'} />
      {[[-12, -6.2], [-12, 6.2], [10, -6], [10, 6]].map(([x, y], i) => <rect key={i} x={x - 3} y={y - 2} width={6} height={4} rx={1.2} fill="#0d0e11" />)}
      <circle cx={-2} cy={0} r={2.2} fill={you ? '#fff' : '#0d0e11'} />
    </g>
  );
}

/**
 * A rival's name tag, pushed out on the side away from your car so the two never overlap. A car that is
 * practically on top of yours gets no tag at all: the timing tower and the HUD line name it.
 */
function RivalTag({ x, y, yx, yy, k, text }: { x: number; y: number; yx: number; yy: number; k: number; text: string }) {
  const dx = x - yx, dy = y - yy, dist = Math.hypot(dx, dy);
  if (dist < 24 * k) return null;
  const off = 28 * k;
  return (
    <text x={(dx / dist) * off} y={(dy / dist) * off} className="car-tag" textAnchor="middle" dominantBaseline="middle"
      style={k > 1 ? { fontSize: 13 * k * 1.5 } : undefined}>{text}</text>
  );
}

export function TrackMap({ track, rows, phase, lapFrac, dnfT, dnfAt, rain, reduce, follow }: Props) {
  const { d, at } = trackPath(track);
  const trace = useMemo(() => lapTrace(track), [track]);
  const [w, h] = track.geometry.viewBox;
  const you = rows.find(r => r.car.isYou)!;
  const others = rows.filter(r => !r.car.isYou).slice().reverse();
  // Laps run on study time; on screen each lap is re-timed by the speed trace so cars brake for corners.
  const place = (laps: number) => distanceAt(track.id, trace, laps);
  const youLaps = dnfAt !== null ? dnfAt + 0.018 * (1 - (1 - Math.min(1, dnfT / 0.4)) ** 3) : you.shown;
  const youD = place(youLaps);
  const [yx, yy] = at(youD);
  const [ax, ay] = at(youD + 0.004);
  const heading = (Math.atan2(ay - yy, ax - yx) * 180) / Math.PI;
  const [sx, sy] = at(0);
  const [nx, ny] = at(0.004);
  const ang = (Math.atan2(ny - sy, nx - sx) * 180) / Math.PI;
  const progress = place(Math.floor(you.shown) + lapFrac) % 1;

  // Follow camera: a window around your car. Scale UI marks so they stay a constant size on screen.
  const span = follow ? Math.max(w, h) * 0.42 : Math.max(w, h) + 80;
  // the car sits a little above centre so the bottom HUD never covers it
  const vb = follow ? `${yx - span / 2} ${yy - span * 0.42} ${span} ${span}` : `-40 -40 ${w + 80} ${h + 80}`;
  // label only the cars you're racing: directly ahead and behind
  const near = (r: Row) => !r.dnf && Math.abs(r.position - you.position) === 1;
  // The whole-circuit view squeezes ~1080 track units into a few hundred pixels: draw its marks bigger.
  const k = follow ? 1 : 1.8;

  return (
    <svg viewBox={vb} className={`map ${phase}${rain ? ' rain' : ''}${follow ? ' follow' : ''}`} preserveAspectRatio="xMidYMid meet"
      role="img" aria-label={`${track.name}. You are P${you.position}.`} style={reduce ? undefined : { transition: 'none' }}>
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
        <radialGradient id="youGlow"><stop offset="0" stopColor={you.car.color} stopOpacity=".55" /><stop offset="1" stopColor={you.car.color} stopOpacity="0" /></radialGradient>
      </defs>
      <path d={d} className="circuit-run" strokeWidth={60} />
      <path d={d} className="circuit-edge" strokeWidth={36} />
      <path d={d} className="circuit-surface" strokeWidth={28} />
      <path d={d} className="circuit-line" strokeWidth={2} />
      {phase !== 'grid' && <path d={d} className="circuit-progress" strokeWidth={5} pathLength={1} strokeDasharray={`${progress} 1`} />}
      <g transform={`translate(${sx} ${sy}) rotate(${ang + 90})`}>
        {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={-18 + i * 6} y={-4} width={6} height={4} fill={i % 2 ? '#111' : '#fff'} />)}
        {[0, 1, 2, 3, 4, 5].map(i => <rect key={`b${i}`} x={-18 + i * 6} y={0} width={6} height={4} fill={i % 2 ? '#fff' : '#111'} />)}
      </g>
      {others.map(r => {
        const pd = place(r.shown);
        const [x, y] = at(pd);
        const [bx, by] = at(pd + 0.004);
        const hd = (Math.atan2(by - y, bx - x) * 180) / Math.PI;
        return (
          <g key={r.car.code} opacity={r.dnf ? 0.3 : 1} transform={`translate(${x} ${y})`}>
            {follow ? <g transform={`rotate(${hd}) scale(${0.9})`}><CarShape color={r.car.color} you={false} /></g>
              : <circle r={10 * k} fill={r.car.color} stroke="#0b0c0f" strokeWidth={3 * k} />}
            {near(r) && <RivalTag x={x} y={y} yx={yx} yy={yy} k={k} text={`${r.car.code} · P${r.position}`} />}
          </g>
        );
      })}
      {dnfAt !== null && <Smoke x={yx} y={yy} t={reduce ? 0.3 : dnfT} s={follow ? 0.6 : 1} />}
      <circle cx={yx} cy={yy} r={60 * (follow ? 0.7 : 1)} fill="url(#youGlow)" opacity={phase === 'green' ? 1 : 0.4} />
      <g transform={`translate(${yx} ${yy})`}>
        {follow ? <g transform={`rotate(${heading}) scale(1.2)`}><CarShape color={you.car.color} you /></g>
          : <circle r={14 * k} fill={you.car.color} stroke="#fff" strokeWidth={4 * k} />}
        <text x={follow ? 0 : 40} y={follow ? -24 : 14} textAnchor={follow ? 'middle' : 'start'} className="car-label" style={{ fontSize: follow ? 19.5 : 44 }}>
          {phase === 'pit' ? 'IN PIT' : dnfAt !== null ? 'DNF' : `YOU · P${you.position}`}
        </text>
      </g>
    </svg>
  );
}
