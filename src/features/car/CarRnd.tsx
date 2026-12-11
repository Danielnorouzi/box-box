import { useState } from 'react';
import { useRace } from '../../store/raceStore';
import { balance, rndLevels, seasonCapLeft, seasonNumber, seasonSpent, teamOf } from '../../store/derive';
import { RND, TRACK_POWER } from '../../config/balance';
import { PARTS, carPace, leanWeight, partCost, partFrac, partGain } from '../../sim/progression';
import { teamById, markerColor } from '../../data/teams';
import { nextRound, roundById } from '../../data/calendar';
import { trackOf } from '../../data/tracks';
import { buzz } from '../../lib/haptics';
import type { PartId } from '../../types';
import { PartArt } from './PartArt';

/** Shown as seconds per lap at a 90-second circuit, the way an engineer would talk about it. */
const secs = (pace: number) => (pace * 90).toFixed(2);

const GROUPS: { id: string; title: string; parts: PartId[] }[] = [
  { id: 'aero', title: 'Aerodynamics', parts: ['frontWing', 'floor', 'rearWing'] },
  { id: 'pu', title: 'Power unit', parts: ['ice', 'ers'] },
  { id: 'chassis', title: 'Chassis', parts: ['suspension', 'brakes'] },
  { id: 'reliability', title: 'Reliability', parts: ['gearbox', 'cooling'] },
];

export function CarRnd() {
  const s = useRace();
  const team = teamOf(s);
  const t = teamById(team);
  const lv = rndLevels(s, team);
  const bal = balance(s);
  const capLeft = seasonCapLeft(s);
  const round = (s.roundId && roundById(s.roundId)) || nextRound();
  const track = trackOf(round.trackId);
  const power = TRACK_POWER[round.trackId] ?? 0.5;
  const [msg, setMsg] = useState<{ part: PartId; text: string } | null>(null);
  const [fitted, setFitted] = useState<PartId | null>(null);
  const dev = carPace(team, lv, power) - carPace(team, Object.fromEntries(PARTS.map(p => [p, 0])) as never, power);
  const character = power > 0.65 ? 'rewards power and low drag' : power < 0.35 ? 'rewards downforce and grip' : 'is a balanced circuit';
  const color = markerColor(t);

  return (
    <main className="page rnd2" style={{ '--team': color } as React.CSSProperties}>
      <header className="rnd-hero">
        <h2>{t.name} car</h2>
        <p>Upgrades belong to {t.name}. Sign with another team and you develop their car from the start. Only study time earns credits.</p>
      </header>

      <section className="rnd-strip num" aria-label="Budget and development">
        <div><b className="gold">{bal}</b><span>credits</span></div>
        <div className="cap">
          <span>Season {seasonNumber(s)} budget cap</span>
          <div className="bar"><div style={{ transform: `scaleX(${Math.min(1, seasonSpent(s) / RND.seasonCap)})` }} /></div>
          <small>{seasonSpent(s)} of {RND.seasonCap} spent</small>
        </div>
        <div><b className={dev > 0 ? 'green' : undefined}>−{secs(dev)}s</b><span>per lap from your upgrades at {track.name.split(' ')[0]}</span></div>
        <div className="lean-meter" aria-label={`${round.name} ${character}`}>
          <span>Next: {round.name.replace(' Grand Prix', '')} {character}</span>
          <div className="lean"><i style={{ left: `${power * 100}%` }} /></div>
          <small><span>Downforce</span><span>Power</span></small>
        </div>
      </section>

      {GROUPS.map(g => (
        <section key={g.id} className="part-group" aria-labelledby={`g-${g.id}`}>
          <h3 id={`g-${g.id}`}>{g.title}</h3>
          <ul className="parts">
            {g.parts.map(p => {
              const def = RND.parts[p];
              const L = lv[p];
              const maxed = L >= RND.maxLevel;
              const cost = partCost(p, L);
              const reason = maxed ? null : bal < cost ? `${cost - bal} more credits needed` : capLeft < cost ? 'Over this season’s cap' : null;
              const now = partGain(p, L, power), next = partGain(p, L + 1, power) - now;
              const reliability = def.lean === 'none';
              const fits = leanWeight(p, power);
              return (
                <li key={p} className={'part' + (fitted === p ? ' fitted' : '') + (maxed ? ' maxed' : '')}>
                  <PartArt part={p} color={color} level={L} label={def.label} />
                  <div className="part-body">
                    <div className="part-head"><h4>{def.label}</h4><span className="num">Lv {L}<small>/{RND.maxLevel}</small></span></div>
                    <p>{def.blurb}</p>
                    <div className="pips" aria-hidden>{Array.from({ length: RND.maxLevel }, (_, k) => <i key={k} className={k < L ? 'on' : ''} />)}</div>
                    <p className="part-effect num">
                      {reliability ? `${Math.round(partFrac(p, L) * 100)}% of full effect`
                        : <>−{secs(now)}s/lap here{!maxed && <> · next −{secs(next)}s</>} <span className={'fit ' + (fits > 1.1 ? 'good' : fits < 0.9 ? 'weak' : '')}>{fits > 1.1 ? 'strong here' : fits < 0.9 ? 'less useful here' : 'neutral here'}</span></>}
                    </p>
                    <div className="part-foot">
                      <button className="btn btn-primary small" disabled={maxed || !!reason}
                        onClick={() => {
                          const e = s.buyRnd(p);
                          setMsg(e ? { part: p, text: e } : null);
                          if (!e) { buzz('light'); setFitted(p); window.setTimeout(() => setFitted(f => (f === p ? null : f)), 1400); }
                        }}>
                        {maxed ? 'Fully developed' : `Develop · ${cost}`}
                      </button>
                      {reason && <span className="why">{reason}</span>}
                    </div>
                    {msg?.part === p && <p className="inline-error" role="alert">{msg.text}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}
