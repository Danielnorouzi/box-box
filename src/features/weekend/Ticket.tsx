import { useEffect, useMemo, useRef, useState } from 'react';
import { useMotionValueEvent, useReducedMotion } from 'framer-motion';
import qrcode from 'qrcode-generator';
import type { Weekend } from '../../types';
import { roundById, weekendLabel } from '../../data/calendar';
import { trackOf } from '../../data/tracks';
import { trackPath } from '../../lib/trackPath';
import { buzz } from '../../lib/haptics';
import { paperSwish, paperTear, stampThud, unlock } from '../../lib/sound';
import { useRace } from '../../store/raceStore';
import { hash, rng } from '../../sim/rng';
import { useTilt, askTiltPermission } from '../../hooks/useTilt';

// Each Grand Prix prints in its own ink, like a real event's ticket run. Deep, print-like tones.
// Printing inks: reds, blues, greens and earth tones. No purple or pink.
const INKS = ['#b0322a', '#1f4f9c', '#1d6b4f', '#8a6a1f', '#b5651d', '#0f6b78', '#5c3a2a', '#36507a'];
export const inkFor = (roundId: string) => INKS[hash(...[...roundId].map(c => c.charCodeAt(0))) % INKS.length];
const serialSeed = (w: Weekend) => hash(...[...w.ticket.serial].map(c => c.charCodeAt(0)));

// ───────── security printing ─────────

/** A guilloche rosette: overlapping hypotrochoids, the fine-line pattern banknotes and tickets use. */
function Guilloche({ ink, seed }: { ink: string; seed: number }) {
  const paths = useMemo(() => {
    const r = rng(seed);
    const out: string[] = [];
    for (let k = 0; k < 4; k++) {
      const R = 120 + r() * 40, rr = 30 + r() * 30, d = 40 + r() * 40, rot = r() * Math.PI;
      let p = '';
      for (let i = 0; i <= 900; i++) {
        const t = (i / 900) * Math.PI * 2 * 7;
        const x = (R - rr) * Math.cos(t) + d * Math.cos(((R - rr) / rr) * t);
        const y = (R - rr) * Math.sin(t) - d * Math.sin(((R - rr) / rr) * t);
        const X = x * Math.cos(rot) - y * Math.sin(rot), Y = x * Math.sin(rot) + y * Math.cos(rot);
        p += `${i ? 'L' : 'M'}${(X + 300).toFixed(1)} ${(Y + 200).toFixed(1)}`;
      }
      out.push(p);
    }
    return out;
  }, [seed]);
  return (
    <svg className="tk-guilloche" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {paths.map((d, i) => <path key={i} d={d} fill="none" stroke={ink} strokeWidth={0.7} opacity={0.2 + i * 0.03} vectorEffect="non-scaling-stroke" />)}
    </svg>
  );
}

function QR({ text, size = 88 }: { text: string; size?: number }) {
  const cells = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    const n = q.getModuleCount();
    const out: [number, number][] = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) out.push([c, r]);
    return { n, out };
  }, [text]);
  return (
    <svg viewBox={`-2 -2 ${cells.n + 4} ${cells.n + 4}`} width={size} height={size} className="qr" aria-label="Ticket QR code" role="img">
      <rect x={-2} y={-2} width={cells.n + 4} height={cells.n + 4} fill="#fbf8f1" />
      <path d={cells.out.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')} fill="#16130f" />
    </svg>
  );
}

/** A linear barcode of the serial. Bars are derived from the serial, so the same ticket always prints the same. */
function Barcode({ text, vertical = false }: { text: string; vertical?: boolean }) {
  const bars = useMemo(() => {
    const r = rng(hash(...[...text].map(c => c.charCodeAt(0))));
    const out: [number, number][] = [];
    let x = 0;
    while (x < 96) { const w = 1 + Math.floor(r() * 3); if (r() > 0.35) out.push([x, w]); x += w + 1; }
    return out;
  }, [text]);
  return (
    <svg className={'barcode' + (vertical ? ' v' : '')} viewBox="0 0 100 30" preserveAspectRatio="none" aria-label={`Barcode ${text}`} role="img">
      {bars.map(([x, w]) => <rect key={x} x={x + 2} y={0} width={w} height={30} fill="#16130f" />)}
    </svg>
  );
}

/** Circuit map with a dot where your grandstand is. The spot is seeded from the ticket. */
function SeatMap({ w, ink }: { w: Weekend; ink: string }) {
  const round = roundById(w.roundId)!;
  const t = trackOf(round.trackId);
  const { d, at } = trackPath(t);
  const [vw, vh] = t.geometry.viewBox;
  const ga = w.ticket.tier === 'General Admission';
  const [x, y] = at(ga ? 0.5 : rng(serialSeed(w))() * 0.9 + 0.05);
  const [sx, sy] = at(0);
  return (
    <svg className="tk-seatmap" viewBox={`-60 -60 ${vw + 120} ${vh + 120}`} aria-label={`Map of ${t.name} showing your grandstand`} role="img">
      <path d={d} fill="none" stroke="#2b261d" strokeWidth={26} strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#f6f1e6" strokeWidth={10} strokeLinejoin="round" />
      <rect x={sx - 26} y={sy - 26} width={52} height={52} fill="#2b261d" />
      <circle cx={x} cy={y} r={120} fill={ink} opacity={0.2} />
      <circle cx={x} cy={y} r={64} fill={ink} stroke="#f6f1e6" strokeWidth={16} />
    </svg>
  );
}

/** Foil hologram strip. Its rainbow shifts with device tilt (or drifts slowly where tilt isn't available). */
function Holo() {
  const { x, y } = useTilt();
  const el = useRef<HTMLDivElement>(null);
  const set = () => {
    if (!el.current) return;
    el.current.style.setProperty('--hx', `${50 + x.get() * 50}%`);
    el.current.style.setProperty('--hy', `${50 + y.get() * 50}%`);
  };
  useMotionValueEvent(x, 'change', set);
  useMotionValueEvent(y, 'change', set);
  return (
    <div className="tk-holo" ref={el} aria-hidden>
      <span>2026 ✦ Race Day ✦ 2026 ✦ Race Day ✦ 2026 ✦ Race Day ✦ 2026 ✦ Race Day ✦ 2026</span>
    </div>
  );
}

// ───────── faces ─────────

export function TicketFace({ w, stub = true, torn = false, stamped = false }: { w: Weekend; stub?: boolean; torn?: boolean; stamped?: boolean }) {
  const round = roundById(w.roundId)!;
  const track = trackOf(round.trackId);
  const t = w.ticket;
  const ink = inkFor(round.id);
  const date = new Date(round.race + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const r = rng(serialSeed(w));
  const gates = `${String(8 + Math.floor(r() * 2)).padStart(2, '0')}:${r() > 0.5 ? '00' : '30'}`;
  const micro = `BOXBOX·R${t.round}·${t.serial}·`.repeat(8);
  return (
    <div className={'ticket-face' + (torn ? ' torn' : '')} style={{ '--tk-ink': ink } as React.CSSProperties}>
      <div className="ticket-main">
        <Guilloche ink={ink} seed={serialSeed(w)} />
        <span className="tk-watermark num" aria-hidden>{String(t.round).padStart(2, '0')}</span>
        <div className="tk-top num">
          <span>Round {String(t.round).padStart(2, '0')} · 2026 season</span>
          <span className="tk-tier">{t.tier}</span>
          <span>Admit one</span>
        </div>
        <div className="tk-gp">
          <h3>{round.name.replace(' Grand Prix', '')}<span>Grand Prix</span></h3>
          <div className="tk-map-wrap">
            <SeatMap w={w} ink={ink} />
            <small>{t.tier === 'General Admission' ? 'Your area' : 'Your grandstand'}</small>
          </div>
        </div>
        {/* craft-allow: middle-dots (printed on the ticket itself, like a real admission ticket) */}
        <p className="tk-circuit">{track.name} · {track.place} · {track.lengthKm.toFixed(3)} km</p>
        <div className="tk-day"><b>Race Day – Sunday</b><span>{date}</span><em className="num">Gates {gates}</em></div>
        <dl className="tk-grid num">
          <div><dt>Gate</dt><dd>{t.gate}</dd></div>
          <div className="wide"><dt>Grandstand</dt><dd>{t.grandstand}</dd></div>
          <div><dt>Row</dt><dd>{t.row}</dd></div>
          <div><dt>Seat</dt><dd>{t.seat || '—'}</dd></div>
        </dl>
        <div className="tk-foot">
          <div className="tk-foot-left">
            <Holo />
            <p className="tk-micro" aria-hidden>{micro}</p>
            <p className="tk-small">
              €{t.price}.00 incl. VAT · Serial <span className="num">{t.serial}</span>. Valid for one person on race day only; keep the stub. Not for resale.
              Gates open {gates}. Entry subject to the circuit's conditions, including bag checks. Ear protection advised.
            </p>
          </div>
          <QR text={`BOXBOX-${t.serial}-R${t.round}-${t.gate}-${t.row}${t.seat}`} />
        </div>
        {stamped && (
          <div className="tk-stamp" role="img" aria-label={`Admitted at gate ${t.gate}`}>
            <b>Admitted</b><span className="num">Gate {t.gate} · {weekendLabel(round)}</span>
          </div>
        )}
      </div>
      {stub && <StubFace w={w} />}
    </div>
  );
}

/** Jagged tear line as a polygon edge, so the stub and the body each keep half the teeth. */
function jag(seed: number, h: number) {
  const r = rng(seed);
  const pts: string[] = [];
  for (let y = 0; y <= h; y += 5) pts.push(`${(r() * 6).toFixed(1)}px ${y}px`);
  return pts;
}

export function StubFace({ w, jagSeed }: { w: Weekend; jagSeed?: number }) {
  const round = roundById(w.roundId)!;
  const t = w.ticket;
  return (
    <div className="ticket-stub" style={{ '--tk-ink': inkFor(round.id), clipPath: jagSeed ? `polygon(${jag(jagSeed, 700).join(',')}, 100% 700px, 100% 0)` : undefined } as React.CSSProperties}>
      <span className="stub-round num">R{String(t.round).padStart(2, '0')}</span>
      <span className="stub-name">{round.name.replace(' Grand Prix', '')}</span>
      <span className="stub-seat num">{t.gate} · {t.row}{t.seat ? `-${t.seat}` : ''}</span>
      <Barcode text={t.serial} vertical />
      <span className="stub-serial num">{t.serial}</span>
      <span className="stub-date num">{weekendLabel(round)}</span>
    </div>
  );
}

// ───────── the flow ─────────

type Stage = 'sealed' | 'opening' | 'inspect' | 'torn' | 'admitted';

/** Jagged, fibrous gap drawn down the perforation as you tear. `p` is 0..1. */
function TearGap({ p, seed }: { p: number; seed: number }) {
  const pts = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: 61 }, (_, i) => ({ y: i / 60, l: r() * 0.35, rr: r() * 0.35 }));
  }, [seed]);
  if (p <= 0) return null;
  const vis = pts.filter(q => q.y <= p);
  const left = vis.map(q => `${(0.5 - 0.18 - q.l).toFixed(3)},${q.y.toFixed(3)}`);
  const right = vis.map(q => `${(0.5 + 0.18 + q.rr).toFixed(3)},${q.y.toFixed(3)}`).reverse();
  return (
    <svg className="tear-gap" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden>
      <polygon points={[...left, ...right].join(' ')} fill="var(--bg)" />
      <polyline points={left.join(' ')} fill="none" stroke="#fffaf0" strokeWidth={0.06} strokeDasharray="0.04 0.02" vectorEffect="non-scaling-stroke" />
      <polyline points={right.join(' ')} fill="none" stroke="#fffaf0" strokeWidth={0.06} strokeDasharray="0.03 0.025" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * The ticket experience: a sealed race-day wallet opens, the ticket slides out, you tilt it to catch
 * the foil, drag down the perforation to tear off the stub (which flies into your album), and the gate
 * stamps it. All transitions are CSS so nothing depends on the animation loop; Enter tears via keyboard.
 */
export function TicketRip({ w, onTorn }: { w: Weekend; onTorn: () => void }) {
  const reduce = useReducedMotion() ?? false;
  const sound = useRace(s => s.settings.sound);
  const [stage, setStage] = useState<Stage>(reduce ? 'inspect' : 'sealed');
  const [p, setP] = useState(0);
  const [grab, setGrab] = useState(false);
  const line = useRef<HTMLDivElement>(null);
  const lastTick = useRef(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, reduce ? 0 : ms));
  const round = roundById(w.roundId)!;
  const seed = serialSeed(w);

  const open = () => {
    if (stage !== 'sealed') return;
    if (sound) { unlock(); paperSwish(); }
    void askTiltPermission();
    buzz('tap');
    setStage('opening');
    later(1250, () => setStage('inspect'));
  };

  const finish = () => {
    if (stage !== 'inspect') return;
    setP(1);
    setStage('torn');
    buzz('light');
    if (sound) paperTear(1);
    later(750, () => { setStage('admitted'); buzz('pit'); if (sound) stampThud(); });
  };

  const track = (clientY: number) => {
    const r = line.current?.getBoundingClientRect();
    if (!r || stage !== 'inspect') return;
    const next = Math.max(p, Math.min(1, (clientY - r.top) / r.height));
    if (next - lastTick.current > 0.07) {
      lastTick.current = next;
      buzz('tap');
      if (sound) paperTear(0.3 + next * 0.5);
    }
    setP(next);
    if (next > 0.9) finish();
  };

  const torn = stage === 'torn' || stage === 'admitted';
  return (
    <div className={`rip stage-${stage}`} style={{ '--tk-ink': inkFor(round.id) } as React.CSSProperties}>
      {(stage === 'sealed' || stage === 'opening') && (
        <button className="tk-wallet" onClick={open} aria-label={`Open your ticket for the ${round.name}`}>
          <span className="tk-wallet-flap" aria-hidden />
          <span className="tk-wallet-body">
            <span className="tk-wallet-kicker num">Round {String(w.ticket.round).padStart(2, '0')} · Race day admission</span>
            <b>{round.name}</b>
            <span className="tk-wallet-seal" aria-hidden>Open</span>
          </span>
        </button>
      )}
      {stage !== 'sealed' && (
        <div className="ticket-stage">
          <div className="ticket-wrap">
            <TicketFace w={w} stub={false} torn={torn} stamped={stage === 'admitted'} />
            <div
              ref={line}
              className={'perforation' + (grab ? ' grabbing' : '') + (torn ? ' gone' : '')}
              role="slider" tabIndex={stage === 'inspect' ? 0 : -1}
              aria-label="Tear off the stub: drag down the dotted line, or press Enter"
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(); } }}
              onPointerDown={e => { if (stage !== 'inspect') return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setGrab(true); track(e.clientY); }}
              onPointerMove={e => grab && track(e.clientY)}
              onPointerUp={() => setGrab(false)}
              onPointerCancel={() => setGrab(false)}
            >
              <TearGap p={p} seed={seed} />
              {stage === 'inspect' && p < 0.05 && <span className="grip" aria-hidden>Tear</span>}
            </div>
            <div className="stub-hinge" style={{ '--p': p } as React.CSSProperties}>
              <StubFace w={w} jagSeed={torn ? seed + 1 : undefined} />
            </div>
          </div>
        </div>
      )}
      <div className="rip-foot" role="status">
        {stage === 'sealed' && <p>Your ticket has arrived. Tap the wallet to open it.</p>}
        {stage === 'opening' && <p>&nbsp;</p>}
        {stage === 'inspect' && <p>{p > 0 ? 'Keep going, all the way down.' : 'Tilt it to catch the foil. Then drag down the dotted line to tear off your stub.'}</p>}
        {stage === 'torn' && <p>Stub saved to your album.</p>}
        {stage === 'admitted' && (
          <>
            <p>Stub saved to your album. You're through gate <b className="num">{w.ticket.gate}</b>.</p>
            <button className="btn btn-primary btn-xl" onClick={onTorn}>Enter the circuit</button>
          </>
        )}
      </div>
      {torn && <span className="album-badge" aria-hidden>+1 stub</span>}
    </div>
  );
}
