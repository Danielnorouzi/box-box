import type { ActivityEntry, Archetype, RaceConfig, TeamId, TyreId, Weather } from '../types';
import { TIME } from '../config/balance';
import { trackOf } from '../data/tracks';
import { roundById, seasonProgress } from '../data/calendar';
import { carPace, reliabilityOf, skillLevels, skillXp, type RndLevels } from './progression';
import { teamOnTheDay } from './race';
import { TEAM_DEFICIT, TRACK_POWER } from '../config/balance';
import { hash, rng } from './rng';

export interface CareerSnapshot {
  teamId: TeamId;
  rnd: RndLevels;
  activity: ActivityEntry[];
  archetype: Archetype;
  wetRaceXp: number;
  code: string;
  number: number;
  studyMin?: number; // focused minutes so far: feeds driver skills
}

export const lapMsFor = (trackId: string) => trackOf(trackId).refLapMs * TIME.studyPerF1;

export function weatherFor(trackId: string, seed: number): Weather {
  return rng(hash(seed, 33))() < trackOf(trackId).rain ? 'rain' : 'dry';
}

export function youFrom(c: CareerSnapshot, trackId?: string): RaceConfig['you'] {
  return {
    code: c.code, number: c.number, carPace: carPace(c.teamId, c.rnd, trackId ? TRACK_POWER[trackId] ?? 0.5 : 0.5),
    skills: skillLevels(skillXp(c.activity, c.archetype, c.wetRaceXp, c.studyMin ?? 0)),
    reliability: reliabilityOf(c.rnd),
  };
}

export function raceConfig(o: {
  career: CareerSnapshot; roundId: string; laps: number; seed: number; weather: Weather; gridSlot: number; startTyre: TyreId;
  weekendId: string; plan?: string; season?: number;
}): RaceConfig {
  const round = roundById(o.roundId)!;
  return {
    weekendId: o.weekendId, roundId: round.id, trackId: round.trackId, laps: o.laps, lapMs: lapMsFor(round.trackId),
    seed: o.seed, gridSlot: o.gridSlot, weather: o.weather, startTyre: o.weather === 'rain' ? 'inter' : o.startTyre,
    teamId: o.career.teamId, seasonProgress: seasonProgress(round.id), plan: o.plan, season: o.season ?? 1,
    you: (() => {
      // Your team's car shares its rivals' weekend: circuit fit, form and development, on top of your upgrades.
      const y = youFrom(o.career, round.trackId);
      const day = teamOnTheDay(o.career.teamId, { trackId: round.trackId, roundId: round.id, seasonProgress: seasonProgress(round.id), season: o.season ?? 1 });
      return { ...y, carPace: y.carPace + day + TEAM_DEFICIT[o.career.teamId] };
    })(),
  };
}
