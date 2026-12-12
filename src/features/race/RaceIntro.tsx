import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { RaceConfig, Weekend } from '../../types';
import type { Row } from '../../sim/race';
import { trackOf } from '../../data/tracks';
import { roundById } from '../../data/calendar';
import { trackPath } from '../../lib/trackPath';
import { crowd, radioChirp, scanBeep } from '../../lib/sound';
import { buzz } from '../../lib/haptics';
import { hash, rng } from '../../sim/rng';
import { StubFace } from '../weekend/Ticket';

/** What the crowd sound hands back, so the race screen can cheer at lights out and fade it away. */
export type Crowd = NonNullable<ReturnType<typeof crowd>>;

type Scene = 'gate' | 'circuit' | 'grid';
const ORDER: Scene[] = ['gate', 'circuit', 'grid'];
/** When each scene starts and when the intro hands over to the start lights, in ms. */
const AT = { gate: 0, circuit: 2700, grid: 5900, done: 9600 };
const ease = [0.22, 1, 0.36, 1] as const;

/** Conditions on the day, from the race seed: believable numbers for the weather the race already has. */
function conditions(cfg: RaceConfig) {
  const r = rng(hash(cfg.seed, 515));
  const wet = cfg.weather === 'rain';
  const air = Math.round(wet ? 12 + r() * 7 : 18 + r() * 13);
  const track = Math.round(air + (wet ? 2 + r() * 3 : 8 + r() * 14));
  const wind = Math.round(3 + r() * (wet ? 22 : 14));
  return { air, track, wind, wet };
}

/**
 * Race day arrival, played once between the race setup and the start lights:
 * the turnstile scans your stub, the circuit draws itself under its name, then the grid fills down to your
 * slot while the engineer checks the radio. About ten seconds, skippable, and a still card under reduced motion.
 */
export function RaceIntro({ w, cfg, rows, teamColor, sound, reduce, onDone, crowdRef }: {
  w: Weekend; cfg: RaceConfig; rows: Row[]; teamColor: string; sound: boolean; reduce: boolean;
  onDone: () => void; crowdRef: React.RefObject<Crowd | null>;
}) {
  const [scene, setScene] = useState<Scene>(reduce ? 'grid' : 'gate');
  const round = roundById(cfg.roundId)!;
  const track = trackOf(cfg.trackId);
  const path = useMemo(() => trackPath(track), [track]);
  const cond = useMemo(() => conditions(cfg), [cfg]);
  const done = useRef(false);
  const finish = () => { if (!done.current) { done.current = true; onDone(); } };

  // The timeline. Sound and haptics follow the pictures; everything is on timers so a paused frame loop can't stall it.
  useEffect(() => {
    if (reduce) return;
    if (sound && !crowdRef.current) crowdRef.current = crowd(0.6);
    const ids = [
      window.setTimeout(() => { if (sound) scanBeep(); buzz('tap'); }, 1150),
      window.setTimeout(() => crowdRef.current?.cheer(0.7), 1500),
      window.setTimeout(() => setScene('circuit'), AT.circuit),
      window.setTimeout(() => setScene('grid'), AT.grid),
      window.setTimeout(() => { if (sound) radioChirp(false); buzz('radio'); }, AT.grid + 1500),
      window.setTimeout(() => crowdRef.current?.cheer(1), AT.grid + 2600),
      window.setTimeout(finish, AT.done),
    ];
    return () => ids.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') finish(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const grid = [...rows].sort((a, b) => a.car.gridSlot - b.car.gridSlot);
  const you = grid.find(r => r.car.isYou)!;
  const [vw, vh] = track.geometry.viewBox;
  const t = w.ticket;

  return (
    <div className={`intro scene-${scene}${reduce ? ' still' : ''}`} style={{ '--team': teamColor } as React.CSSProperties}
      role="dialog" aria-modal="false" aria-label={`Race day at the ${round.name}`}>
      <div className="intro-light" aria-hidden />
      <AnimatePresence mode="wait">
        {scene === 'gate' && (
          <motion.section key="gate" className="intro-gate" exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.35, ease }}>
            <div className="turnstile" aria-hidden>
              <motion.div className="intro-stub" initial={{ x: 240, rotate: 6 }} animate={{ x: 0, rotate: -2 }} transition={{ duration: 0.9, ease }}>
                <StubFace w={w} />
              </motion.div>
              <span className="scan-beam" />
              <span className="scan-lamp" />
            </div>
            <motion.p className="gate-read num" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.15, duration: 0.2 }}>
              <b>Admitted</b><span>Gate {t.gate}, {t.grandstand}</span>
            </motion.p>
          </motion.section>
        )}

        {scene === 'circuit' && (
          <motion.section key="circuit" className="intro-circuit" exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.35, ease }}>
            <svg className="intro-map" viewBox={`0 0 ${vw} ${vh}`} aria-hidden>
              <motion.path d={path.d} fill="none" stroke="var(--ink)" strokeWidth={Math.max(vw, vh) / 90} strokeLinejoin="round" strokeLinecap="round"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, ease: 'easeInOut' }} />
              <motion.path d={path.d} fill="none" stroke="var(--team)" strokeWidth={Math.max(vw, vh) / 70} strokeLinecap="round"
                initial={{ pathLength: 0, pathOffset: 0 }} animate={{ pathLength: 0.06, pathOffset: 1 }} transition={{ duration: 1.8, ease: 'easeInOut' }} />
            </svg>
            <motion.div className="intro-title" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.6, ease }}>
              <span className="num">Round {t.round}</span>
              <h1>{round.name}</h1>
              <p>{track.name}, {track.place}</p>
            </motion.div>
            <motion.dl className="intro-facts num" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3, duration: 0.5 }}>
              <div><dt>Air</dt><dd>{cond.air}°</dd></div>
              <div><dt>Track</dt><dd>{cond.track}°</dd></div>
              <div><dt>Wind</dt><dd>{cond.wind} km/h</dd></div>
              <div><dt>Laps</dt><dd>{cfg.laps}</dd></div>
            </motion.dl>
          </motion.section>
        )}

        {scene === 'grid' && (
          <motion.section key="grid" className="intro-grid" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
            <div className="intro-grid-head">
              <h1>{reduce ? round.name : 'The grid'}</h1>
              <p className="num">You start <b>P{you.car.gridSlot}</b>{reduce ? `. ${cond.wet ? 'Wet' : 'Dry'}, ${cond.air}° air, ${cond.track}° track.` : ''}</p>
            </div>
            <ol className="grid-slots num" aria-label="Starting grid">
              {grid.map((r, i) => (
                <motion.li key={r.car.code + r.car.number} className={(r.car.isYou ? 'you ' : '') + (i % 2 ? 'right' : 'left')}
                  style={{ '--car': r.car.color } as React.CSSProperties}
                  initial={reduce ? false : { opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduce ? 0 : 0.15 + i * 0.07, duration: 0.3, ease }}>
                  <span className="p">{r.car.gridSlot}</span><i /><span>{r.car.code}</span>
                </motion.li>
              ))}
            </ol>
            {!reduce && (
              <motion.p className="intro-radio" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.5, duration: 0.35, ease }}>
                <span>Team radio</span>Radio check. Formation lap done, line it up in P{you.car.gridSlot}.
              </motion.p>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <div className="intro-foot">
        {!reduce && (
          <div className="intro-steps" aria-hidden>
            {ORDER.map(s => <i key={s} className={ORDER.indexOf(s) <= ORDER.indexOf(scene) ? 'on' : ''} />)}
          </div>
        )}
        <button className={'btn ' + (reduce ? 'btn-primary btn-xl' : 'btn-ghost small')} onClick={finish}>{reduce ? 'To the grid' : 'Skip'}</button>
      </div>
    </div>
  );
}
