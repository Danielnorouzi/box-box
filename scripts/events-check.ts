// Checks the race events (safety car, shower, out-lap, rookie gap, setup) move results the way they should.
import { RACES } from '../src/data/calendar';
import { PIT } from '../src/config/balance';
import { deriveClock } from '../src/sim/clock';
import { qualify, standings } from '../src/sim/race';
import { racePlan } from '../src/sim/events';
import { raceConfig, type CareerSnapshot } from '../src/sim/setup';
import { emptyLevels } from '../src/sim/progression';
import type { RaceConfig, RaceEvent, Setup, TyreId } from '../src/types';

const career = (races: number): CareerSnapshot => ({ teamId: 'kestrel', rnd: emptyLevels(), activity: [], archetype: 'racer', wetRaceXp: 0, code: 'YOU', number: 7, races });

/** Finish position for a race with an optional stop at a given race-lap and tyre. */
function finish(cfg: RaceConfig, stop?: { lap: number; tyre: TyreId }) {
  const ev: RaceEvent[] = [{ type: 'start', t: 0 }];
  let t = 0;
  if (stop) {
    t = stop.lap * cfg.lapMs;
    ev.push({ type: 'pit_in', t }, { type: 'pit_out', t: t + PIT.allowanceMs * 0.5, tyre: stop.tyre });
    t += PIT.allowanceMs * 0.5;
  }
  const end = t + cfg.laps * cfg.lapMs + 1;
  const c = deriveClock({ id: 'x', config: cfg, events: ev, updatedAt: 0 }, end);
  const { rows } = standings(cfg, c);
  // seconds behind the leader: finer than the position when you're near the back
  return rows.find(r => r.car.isYou)!.gapToLeaderS;
}

const cfgFor = (round: (typeof RACES)[number], seed: number, laps: number, o: { races?: number; setup?: Setup } = {}) =>
  raceConfig({ career: career(o.races ?? 8), roundId: round.id, laps, seed, weather: 'dry', gridSlot: 12, startTyre: 'medium', weekendId: 'w', setup: o.setup });

let sc = 0, scGain = 0, shower = 0, interGain = 0, rookieGain = 0, setupGood = 0, n = 0;
for (let seed = 1; seed <= 400; seed++) {
  const round = RACES[seed % RACES.length];
  const laps = 12;
  const cfg = cfgFor(round, seed, laps);
  const plan = racePlan(cfg);
  n++;
  if (plan.sc) {
    sc++;
    // the same stop, under the safety car vs two laps after it
    scGain += finish(cfg, { lap: plan.sc.from + 0.6, tyre: 'hard' }) < finish(cfg, { lap: Math.min(laps - 1, plan.sc.to + 2), tyre: 'hard' }) ? 1 : 0;
  }
  if (plan.shower !== null && plan.shower < laps - 1.5) {
    shower++;
    interGain += finish(cfg, { lap: plan.shower + 0.3, tyre: 'inter' }) < finish(cfg, { lap: plan.shower + 0.3, tyre: 'hard' }) ? 1 : 0;
  }
  rookieGain += finish(cfgFor(round, seed, laps, { races: 0 })) - finish(cfg);
  setupGood += finish(cfgFor(round, seed, laps, { setup: 'balanced' })) <= finish(cfg) ? 1 : 0;
}
for (const s of ['downforce', 'balanced', 'speed'] as Setup[]) {
  let sum = 0;
  for (let seed = 1; seed <= 200; seed++) sum += finish(cfgFor(RACES[seed % RACES.length], seed, 12, { setup: s }));
  console.log(`setup ${s.padEnd(9)} avg gap to leader ${(sum / 200).toFixed(2)} s`);
}
console.log(`races ${n}: safety car in ${sc} (${Math.round((100 * sc) / n)}%), stopping under it beat stopping after in ${scGain}/${sc}`);
console.log(`showers in ${shower}: boxing for inters beat staying on slicks in ${interGain}/${shower}`);
console.log(`rookie (0 races) vs 8 races: ${(-rookieGain / n).toFixed(2)} s closer to the leader on average`);
console.log('carPace races 0 vs 8:', cfgFor(RACES[1], 1, 12, { races: 0 }).you.carPace.toFixed(5), cfgFor(RACES[1], 1, 12).you.carPace.toFixed(5));
console.log(`balanced setup at least as good as none: ${setupGood}/${n}`);

// Where a brand-new player finishes, with and without qualifying, by races run.
for (const QUALI of [false, true]) for (const races of [0, 4, 8]) {
  let sum = 0;
  const pos: number[] = [];
  for (let seed = 1; seed <= 200; seed++) {
    const round = RACES[seed % RACES.length];
    const base = { ...cfgFor(round, seed, 10, { races }), startTyre: 'hard' as const };
    const cfg = { ...base, gridSlot: QUALI ? qualify(base, false).grid : 23 };
    const ev: RaceEvent[] = [{ type: 'start', t: 0 }];
    const c = deriveClock({ id: 'x', config: cfg, events: ev, updatedAt: 0 }, cfg.laps * cfg.lapMs + 1);
    const p = standings(cfg, c).rows.find(r => r.car.isYou)!.position;
    sum += p; pos.push(p);
  }
  pos.sort((a, b) => a - b);
  console.log(`new player after ${races} races, ${QUALI ? 'qualified' : 'from P23'}: avg P${(sum / 200).toFixed(1)}, best quarter P${pos[50]}, median P${pos[100]}`);
}
