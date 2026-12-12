import type { PartId, RaceResult, SkillId, Tab, TyreId, Weather } from '../types';
import { DRIVER, RND, TRACK_POWER, TYRE_RULES, TYRES } from '../config/balance';
import { needsStop, stintLaps } from './race';
import { PARTS, SKILLS, leanWeight, partCost, partGain, type RndLevels } from './progression';

/**
 * The engineer's suggestions outside the race itself: which tyre to start on, and what to do after a race.
 * Pure functions of the game state, so they never invent anything the player can't check.
 */

export interface TyreAdvice { tyre: TyreId; why: string }

/** The softest tyre that does the job: the whole race when no stop is needed, half of it when one is. */
export function tyreAdvice(laps: number, weather: Weather): TyreAdvice {
  if (weather === 'rain') return { tyre: 'inter', why: 'Wet track: intermediates are the only choice.' };
  const stop = needsStop({ laps, weather });
  const target = stop ? Math.ceil(laps / 2) : laps;
  const order: TyreId[] = ['soft', 'medium', 'hard'];
  const tyre = order.find(t => stintLaps(t, laps) >= target) ?? 'hard';
  const life = stintLaps(tyre, laps);
  const name = TYRES[tyre].label.toLowerCase();
  if (!stop) {
    return { tyre, why: tyre === 'soft'
      ? `Engineer’s pick: softs. They last the full ${laps} laps and pay the most credits.`
      : `Engineer’s pick: ${name}s. Softs would fade before the flag; these last about ${life} laps.` };
  }
  return { tyre, why: `Engineer’s pick: start on ${name}s and box around lap ${Math.min(life, laps - 1)}. That’s your break.` };
}

export interface Tip { id: string; text: string; tab?: Tab; action?: string }

interface DebriefCtx {
  /** Whether the weekend behind this result had a qualifying session. */
  qualified: boolean;
  skills: Record<SkillId, number>; // 0..1
  credits: number;
  capLeft: number;
  levels: RndLevels;
  /** The circuit of the next round, for picking the part that pays off there. */
  nextTrackId: string;
  nextName: string;
}

const SKILL_ACTIVITY: Record<SkillId, string> = Object.fromEntries(
  Object.values(DRIVER.activities).map(a => [a.skill, a.label.toLowerCase()]),
) as Record<SkillId, string>;

/**
 * Up to three things to do next, most useful first. Each one names the cause in this race and a step the
 * player can take today.
 */
export function debrief(r: RaceResult, ctx: DebriefCtx): Tip[] {
  const tips: Tip[] = [];
  const dnf = r.status === 'dnf';

  if (dnf && r.dnfReason !== 'retired') {
    tips.push({ id: 'away', text: 'The race ended because the app was closed too long. Keep the screen on in Settings and leave the phone face down.', tab: 'settings', action: 'Open settings' });
  } else if (r.strikes > 0) {
    tips.push({ id: 'strikes', text: `${r.strikes} ${r.strikes === 1 ? 'strike' : 'strikes'} this race. Each one resets your Overtake Mode charge, so a quick glance away costs more than it looks.` });
  }
  if (!ctx.qualified && r.gridSlot >= 12) {
    tips.push({ id: 'quali', text: `You started P${r.gridSlot} because qualifying was skipped. Five focused minutes before the race puts you higher on the grid.` });
  }
  if (!dnf && needsStop({ laps: r.laps, weather: r.weather }) && r.stops === 0) {
    tips.push({ id: 'stop', text: `No pit stop in a ${r.laps}-lap race cost ${TYRE_RULES.missedStopPenaltyS} seconds. Take your break in the pits; the field waits for you.` });
  }

  // The part that buys the most pace at the next circuit for what you can afford right now.
  const power = TRACK_POWER[ctx.nextTrackId] ?? 0.5;
  const affordable = PARTS
    .filter(p => ctx.levels[p] < RND.maxLevel && RND.parts[p].lean !== 'none')
    .map(p => ({ p, cost: partCost(p, ctx.levels[p]), gain: partGain(p, ctx.levels[p] + 1, power) - partGain(p, ctx.levels[p], power) }))
    .filter(x => x.cost <= ctx.credits && x.cost <= ctx.capLeft)
    .sort((a, b) => b.gain / b.cost - a.gain / a.cost)[0] as { p: PartId; cost: number } | undefined;
  if (affordable) {
    const fits = leanWeight(affordable.p, power) > 1.1 ? ', and it suits that circuit' : '';
    tips.push({ id: 'rnd', text: `You have ${ctx.credits} credits. The ${RND.parts[affordable.p].label.toLowerCase()} is the best value for ${ctx.nextName} (${affordable.cost}${fits}).`, tab: 'car', action: 'Develop it' });
  }

  // The weakest skill, and the training that grows it. Wet weather only matters before a wet race.
  const weakest = SKILLS.filter(k => k !== 'wet' || r.weather === 'rain').sort((a, b) => ctx.skills[a] - ctx.skills[b])[0];
  if (weakest && ctx.skills[weakest] < 0.6) {
    tips.push({ id: 'skill', text: `${DRIVER.skills[weakest].label} is your weakest skill at ${Math.round(ctx.skills[weakest] * 100)}. ${DRIVER.skills[weakest].blurb} Logging ${SKILL_ACTIVITY[weakest]} builds it.`, tab: 'driver', action: 'Log training' });
  }
  return tips.slice(0, 3);
}
