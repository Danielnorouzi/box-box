// Does the race map put every car where the timing tower says it is?
import { RACES } from '../src/data/calendar';
import { trackOf } from '../src/data/tracks';
import { deriveClock } from '../src/sim/clock';
import { standings } from '../src/sim/race';
import { raceConfig, type CareerSnapshot } from '../src/sim/setup';
import { emptyLevels } from '../src/sim/progression';
import { distanceAt, lapTrace } from '../src/lib/speedModel';

const career: CareerSnapshot = { teamId: 'kestrel', rnd: emptyLevels(), activity: [], archetype: 'racer', wetRaceXp: 0, code: 'YOU', number: 7, races: 3 };
const round = RACES[10];
const cfg = { ...raceConfig({ career, roundId: round.id, laps: 10, seed: 42, weather: 'dry', gridSlot: 23, startTyre: 'hard', weekendId: 'w' }) };
const track = trackOf(cfg.trackId);
const trace = lapTrace(track);
for (const lapsIn of [0.02, 0.3, 1.5, 4.2]) {
  const c = deriveClock({ id: 'x', config: cfg, events: [{ type: 'start', t: 0 }], updatedAt: 0 }, lapsIn * cfg.lapMs);
  const { rows } = standings(cfg, c);
  const you = rows.find(r => r.car.isYou)!;
  console.log(`\n== ${lapsIn} laps in (you P${you.position}) ==`);
  console.log(' pos code   tower gap to you   map gap to you (laps of track)   shown');
  for (const r of rows) {
    const mapAhead = distanceAt(track.id, trace, r.shown) - distanceAt(track.id, trace, you.shown);
    const towerAheadS = you.gapToLeaderS - r.gapToLeaderS;
    if (r.position <= 3 || Math.abs(r.position - you.position) <= 2 || r.position === rows.length)
      console.log(`${String(r.position).padStart(4)} ${r.car.code.padEnd(5)} ${towerAheadS.toFixed(2).padStart(9)} s ahead   ${mapAhead.toFixed(4).padStart(9)}   ${r.shown.toFixed(4)}`);
  }
  const ordered = rows.filter(r => !r.dnf).every((r, i, a) => i === 0 || distanceAt(track.id, trace, a[i - 1].shown) >= distanceAt(track.id, trace, r.shown) - 1e-9);
  console.log('map order matches the tower:', ordered);
}
