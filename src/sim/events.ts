import type { RaceConfig, Setup } from '../types';
import { RACE_EVENTS as E, ROOKIE, SETUP, TRACK_POWER } from '../config/balance';
import { trackOf } from '../data/tracks';
import { hash, rng } from './rng';

/**
 * What the race has in store, rolled once from its seed so every replay agrees: a safety car period and a
 * shower that turns a dry race wet. Both in race-distance laps (the field's clock).
 */
export interface RacePlan {
  sc: { from: number; to: number } | null;
  shower: number | null; // lap the rain starts; it stays wet to the flag
}

const cache = new Map<string, RacePlan>();

export function racePlan(cfg: Pick<RaceConfig, 'seed' | 'laps' | 'weather' | 'trackId'>): RacePlan {
  const key = `${cfg.seed}:${cfg.laps}:${cfg.weather}:${cfg.trackId}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = rng(hash(cfg.seed, 4242));
  // draw every number in the same order whatever happens, so changing one rule never reshuffles the other
  const [scRoll, scAt, rainRoll, rainAt] = [r(), r(), r(), r()];
  const [a, b] = E.scWindow, [c, d] = E.showerWindow;
  const scFrom = cfg.laps * (a + scAt * (b - a));
  const plan: RacePlan = {
    sc: cfg.laps >= E.scMinLaps && scRoll < E.safetyCarChance ? { from: scFrom, to: Math.min(cfg.laps - 0.5, scFrom + E.scLaps) } : null,
    shower: cfg.weather === 'dry' && cfg.laps >= E.showerMinLaps && rainRoll < trackOf(cfg.trackId).rain * E.showerChanceMult
      ? cfg.laps * (c + rainAt * (d - c)) : null,
  };
  cache.set(key, plan);
  return plan;
}

/** Share of the stretch from lap a to lap b that is wet. */
export const wetShare = (plan: RacePlan, a: number, b: number) =>
  plan.shower === null || b <= plan.shower ? 0 : Math.min(1, (b - Math.max(a, plan.shower)) / Math.max(1e-9, b - a));

export const underSafetyCar = (plan: RacePlan, x: number) => !!plan.sc && x >= plan.sc.from && x < plan.sc.to;

/** Pace from the practice setup: best when it matches how much the circuit rewards top speed. */
export function setupPace(setup: Setup | undefined, trackId: string) {
  if (!setup) return 0;
  const power = TRACK_POWER[trackId] ?? 0.5;
  const fit = 1 - 2.2 * Math.abs(power - SETUP.values[setup]);
  return SETUP.max * Math.max(-0.5, Math.min(1, fit));
}

/** Your team's pace gap, eased in over your first races. */
export const rookieScale = (races: number) => Math.min(1, ROOKIE.start + (1 - ROOKIE.start) * (races / ROOKIE.races));
