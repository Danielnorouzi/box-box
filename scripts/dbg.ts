import { deriveClock } from '../src/sim/clock';
import { standings } from '../src/sim/race';
import { raceConfig } from '../src/sim/setup';
const cfg = raceConfig({ career: { teamId: 'kestrel', rnd: {}, activity: [], archetype: 'racer', wetRaceXp: 0, code: 'YOU', number: 9 } as never, roundId: '2026-italy', laps: 10, seed: 4242, weather: 'dry', gridSlot: 20, startTyre: 'medium', weekendId: 'w' });
const L = cfg.lapMs, tin = 2.35 * L, tout = tin + 7000;
for (const [label, at, ev] of [['before', tin - 500, [{ type: 'start', t: 0 }]], ['after', tout + 3000, [{ type: 'start', t: 0 }, { type: 'pit_in', t: tin }, { type: 'pit_out', t: tout, tyre: 'medium' }]]] as const) {
  const c = deriveClock({ id: 'r', config: cfg, events: ev as never, updatedAt: 0 }, at);
  const s = standings(cfg, c);
  const y = s.rows.find(r => r.car.isYou)!;
  console.log(label, 'P' + y.position, 'projected', s.projected, 'gap to car ahead', s.rows[y.position - 2]?.intervalS.toFixed(2), 'behind', s.rows[y.position]?.intervalS?.toFixed(2));
}
