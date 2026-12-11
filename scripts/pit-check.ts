// Does a pit stop wreck your race? Runs the same race with and without a stop at several points and
// reports your position just after the stop, once rivals have cycled through theirs, and at the flag.
import { deriveClock } from '../src/sim/clock';
import { standings } from '../src/sim/race';
import { raceConfig, type CareerSnapshot } from '../src/sim/setup';
import { RACES } from '../src/data/calendar';
import type { RaceEvent, TeamId } from '../src/types';

const career = (team: TeamId): CareerSnapshot => ({ teamId: team, rnd: { aero: 4, pu: 4, chassis: 4, reliability: 2 } as never, purchases: [], activity: [], archetype: 'racer', wetRaceXp: 0, code: 'YOU', number: 9, studyMin: 600 } as never);
const pos = (cfg: ReturnType<typeof raceConfig>, ev: RaceEvent[], at: number) => standings(cfg, deriveClock({ id: 'r', config: cfg, events: ev, updatedAt: 0 }, at)).rows.find(r => r.car.isYou)!.position;

for (const laps of [5, 10, 20]) {
  const rows: string[] = [];
  for (let s = 1; s <= 30; s++) {
    const round = RACES[s % RACES.length];
    const cfg = { ...raceConfig({ career: career('williams'), roundId: round.id, laps, seed: s * 977, weather: 'dry', gridSlot: 11, startTyre: 'medium', weekendId: 'w' }), weather: 'dry' as const };
    const L = cfg.lapMs;
    const stopLap = Math.max(1, Math.round(laps * 0.4));
    const t0 = 0, tin = stopLap * L, tout = tin + 180_000;
    const noStop: RaceEvent[] = [{ type: 'start', t: t0 }];
    const stop: RaceEvent[] = [{ type: 'start', t: t0 }, { type: 'pit_in', t: tin }, { type: 'pit_out', t: tout, tyre: (process.env.TYRE ?? 'hard') as 'hard' }];
    const before = pos(cfg, noStop, tin - 1000);
    const after = pos(cfg, stop, tout + 0.3 * L);
    const mid = pos(cfg, stop, tout + Math.max(0, laps * 0.75 - stopLap) * L);
    const end = pos(cfg, stop, 1e12), endNo = pos(cfg, noStop, laps * L - 400); // no-stop just before the flag: no missed-stop penalty yet
    rows.push(`${before} ${after} ${mid} ${end} ${endNo}`);
  }
  const parse = (r: string) => r.match(/\d+/g)!.map(Number);
  const avg = (i: number) => (rows.map(parse).reduce((a, x) => a + x[i], 0) / rows.length).toFixed(1);
  console.log(`${laps} laps: before stop P${avg(0)} · just after P${avg(1)} · 75% distance P${avg(2)} · flag P${avg(3)} · same race with no stop (no penalty) P${avg(4)}`);
}
