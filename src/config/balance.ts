// Every tuning number in the game. Change balance here, then run `npm run balance:check`,
// which simulates a typical player and reports hours to each milestone.
//
// Paces are fractions of lap distance per lap: +0.010 means 1% quicker than a neutral car.
// Targets (brief): first points ~5 h, first podium ~15-20 h, first win ~40-60 h, title fight ~200 h.

import type { TeamId } from '../types';

export const TIME = {
  /** Study minutes per lap = real lap time in seconds / 30, so real ms per lap = F1 lap ms × 2. */
  studyPerF1: 2,
  lapPresets: [5, 10, 15, 20],
  minLaps: 3,
};

/** Car pace deficit to the quickest car, before upgrades. A game ladder, not a claim about real teams. */
export const TEAM_DEFICIT: Record<TeamId, number> = {
  mclaren: 0,
  ferrari: 0.0019,
  redbull: 0.0026,
  mercedes: 0.004,
  audi: 0.0098,
  aston: 0.0103,
  williams: 0.0107,
  rb: 0.0112,
  alpine: 0.0117,
  haas: 0.0122,
  cadillac: 0.0128,
  kestrel: 0.0134,
};

/** How much each team's car improves from round 1 to the finale. */
export const RIVAL_DEV: Record<TeamId, number> = {
  mclaren: 0.0015, ferrari: 0.0018, redbull: 0.0016, mercedes: 0.0018, audi: 0.0014, aston: 0.0016,
  williams: 0.0016, rb: 0.0014, alpine: 0.0014, haas: 0.0014, cadillac: 0.0024, kestrel: 0,
};

export const RIVALS = {
  driverSpread: 0.0026, // ± per-driver skill on top of the car
  raceForm: 0.0014, // sd of each car's pace on the day
  lapNoise: 0.004, // per-lap variation
  errorChancePerLap: 0.012,
  errorCostLaps: 0.012,
  dnfChancePerRace: 0.13, // per car, scaled by race length
  pitLapWindow: [0.35, 0.65] as [number, number], // share of race distance where rivals stop
};

export const GRID = {
  gapLaps: 0.0016, // ~8 m between slots
  noQualiSlot: 'back' as const,
};

export const RND = {
  // Nine real components. `max` is pace at full development; `lean` says where it pays off:
  // power parts help most at high-speed circuits, downforce parts at twisty ones, reliability everywhere.
  parts: {
    frontWing: { label: 'Front wing', group: 'aero', lean: 'downforce', max: 0.000595, rate: 0.28, cost: 1.0,
      blurb: 'Sets the airflow for the whole car and the front end grip in slow corners.' },
    floor: { label: 'Floor', group: 'aero', lean: 'downforce', max: 0.000765, rate: 0.26, cost: 1.25,
      blurb: 'The Venturi tunnels underneath make most of the downforce.' },
    rearWing: { label: 'Rear wing', group: 'aero', lean: 'power', max: 0.000425, rate: 0.3, cost: 0.9,
      blurb: 'Balance and drag. 2026 cars open it on the straights (active aero).' },
    ice: { label: 'Power unit (ICE)', group: 'pu', lean: 'power', max: 0.000935, rate: 0.25, cost: 1.4,
      blurb: 'The 1.6-litre turbo V6. More power, better fuel use.' },
    ers: { label: 'Energy recovery', group: 'pu', lean: 'power', max: 0.00068, rate: 0.27, cost: 1.2,
      blurb: 'MGU-K and battery: half of a 2026 power unit\'s output, deployed on the straights.' },
    suspension: { label: 'Suspension', group: 'chassis', lean: 'downforce', max: 0.00051, rate: 0.3, cost: 0.95,
      blurb: 'Keeps the floor at the right height and the tyres in their window.' },
    brakes: { label: 'Brakes', group: 'chassis', lean: 'downforce', max: 0.00034, rate: 0.32, cost: 0.8,
      blurb: 'Carbon discs and brake-by-wire. Later braking, fewer lock-ups.' },
    gearbox: { label: 'Gearbox', group: 'reliability', lean: 'none', max: 0, rate: 0.3, cost: 0.85,
      blurb: 'Eight-speed seamless shift. Fewer errors and steadier pit stops.' },
    cooling: { label: 'Cooling', group: 'reliability', lean: 'none', max: 0, rate: 0.3, cost: 0.8,
      blurb: 'Radiators and sidepod inlets. Less tyre and component wear.' },
  },
  maxLevel: 10,
  baseCost: 10,
  costGrowth: 1.42,
  seasonCap: 9000, // credits that can be spent on R&D in one season
  reliabilityWearCut: 0.45, // at full reliability, tyre wear × (1 - this)
  reliabilityErrorCut: 0.4,
};

export const CREDITS = {
  perFocusMinute: 1,
  finishBonus: 10,
  pointsToCredits: 1, // + championship points scored
  cleanBonus: 0.15, // no strikes, no over-long stops
  streakPerDay: 0.02,
  streakCap: 0.2,
  rainBonus: 0.25,
  practice: 5,
  quali: 5,
};

export const TYRES = {
  soft: { label: 'Soft', color: '#ff4b4b', stint: 0.33, pace: 0.0028, mult: 1.15 },
  medium: { label: 'Medium', color: '#ffd23f', stint: 0.55, pace: 0, mult: 1.0 },
  hard: { label: 'Hard', color: '#f2f2f2', stint: 0.85, pace: -0.0012, mult: 0.9 },
  inter: { label: 'Intermediate', color: '#39d07b', stint: 1.2, pace: 0, mult: 1.0 },
} as const;
export const TYRE_RULES = {
  cliffPerLap: 0.011, // pace lost per lap past the stint length
  wearBeforeCliff: 0.0004, // gentle fade across the stint, per lap
  mandatoryStopLaps: 10, // dry races this long need one stop
  missedStopPenaltyS: 30,
};

export const PIT = {
  allowanceMs: 5 * 60_000, // a normal break; the field waits for you
  lossS: 22, // F1 seconds lost in the pit lane
  extraLossVarS: 1.5, // reduced by reliability
};

export const ABSENCE = {
  graceMs: 15_000, // a glance at a notification is free
  strikesToDnf: 3,
  longMs: 3 * 60_000, // one absence this long is a DNF
};

export const OVERTAKE = {
  cleanLapsPerCharge: 3,
  maxCharges: 2,
  maxUsesPerRace: 3,
  boost: 0.012,
};

export const DRIVER = {
  // XP is minutes; skill = 100 × (1 − e^(−xp / scale)).
  skills: {
    fitness: { label: 'Fitness', scale: 3200, blurb: 'Holds pace late in the race.' },
    consistency: { label: 'Consistency', scale: 14000, blurb: 'Fewer mistakes, tighter laps.' },
    racecraft: { label: 'Racecraft', scale: 2600, blurb: 'Better at passing and defending.' },
    reflexes: { label: 'Reflexes', scale: 3000, blurb: 'Sharper starts and qualifying laps.' },
    wet: { label: 'Wet weather', scale: 1000, blurb: 'Confidence when it rains.' },
  },
  activities: {
    gym: { label: 'Gym', skill: 'fitness', dailyCapMin: 90, unit: 'min' },
    sleep: { label: 'Sleep', skill: 'consistency', dailyCapMin: 540, unit: 'h' },
    reading: { label: 'Reading', skill: 'racecraft', dailyCapMin: 60, unit: 'min' },
    sport: { label: 'Sport', skill: 'reflexes', dailyCapMin: 120, unit: 'min' },
    // runs outside in any weather, which is what builds the feel for a wet track
    run: { label: 'Run', skill: 'wet', dailyCapMin: 60, unit: 'min' },
  },
  rainRaceWetXpPerMin: 0.5,
  /** XP per focused study minute, so studying builds the driver as well as the car. */
  studyXpPerMin: { fitness: 0.25, consistency: 0.9, racecraft: 0.5, reflexes: 0.35, wet: 0 } as Record<string, number>,
  presets: { gym: [30, 45, 60], sleep: [420, 480, 540], reading: [20, 30, 45], sport: [30, 60, 90], run: [20, 30, 45] } as Record<string, number[]>,
  effects: {
    base: 0.0012, // pace at full average skill
    raceForm: 0.0018, // sd of your pace on the day, cut by consistency
    fitnessFade: 0.002, // late-race pace vs an average-fitness field, per 0.5 of skill
    consistencyNoise: 0.004,
    errorChancePerLap: 0.03,
    errorCostLaps: 0.015,
    racecraftClose: 0.0015, // extra pace when within a second of the car ahead
    reflexesStart: 0.003, // lap-1 gain
    reflexesQuali: 0.0015,
    wetRange: 0.008, // rain pace from 0 to 100 wet skill spans this
  },
  archetypes: {
    racer: { label: 'Racer', blurb: 'Lives for wheel-to-wheel.', boost: { racecraft: 400, reflexes: 200 } },
    qualifier: { label: 'Qualifier', blurb: 'One lap, all in.', boost: { reflexes: 500, consistency: 300 } },
    tyreWhisperer: { label: 'Tyre whisperer', blurb: 'Makes a stint last.', boost: { consistency: 1200, fitness: 200 } },
    rainmaster: { label: 'Rainmaster', blurb: 'Smiles when the clouds roll in.', boost: { wet: 400, racecraft: 150 } },
  },
};

export const WEATHER = {
  rainPaceAll: -0.0, // everyone slows equally; relative pace is what matters
  rainNoiseMult: 1.8,
  rainErrorMult: 2,
};

/** Contract ladder. Offers arrive when hours and recent form are both good enough. */
export const LADDER: { team: TeamId; hours: number; avgFinish: number; label: string }[] = [
  { team: 'kestrel', hours: 0, avgFinish: 99, label: 'Kestrel Racing' },
  { team: 'cadillac', hours: 2, avgFinish: 22, label: 'Cadillac' },
  { team: 'haas', hours: 5, avgFinish: 19, label: 'Haas' },
  { team: 'alpine', hours: 9, avgFinish: 17, label: 'Alpine' },
  { team: 'rb', hours: 13, avgFinish: 15, label: 'Racing Bulls' },
  { team: 'williams', hours: 18, avgFinish: 13, label: 'Williams' },
  { team: 'aston', hours: 25, avgFinish: 11, label: 'Aston Martin' },
  { team: 'audi', hours: 30, avgFinish: 9, label: 'Audi' },
  { team: 'mercedes', hours: 180, avgFinish: 5, label: 'Mercedes' },
  { team: 'redbull', hours: 200, avgFinish: 4, label: 'Red Bull' },
  { team: 'ferrari', hours: 215, avgFinish: 3.5, label: 'Ferrari' },
  { team: 'mclaren', hours: 230, avgFinish: 3, label: 'McLaren' },
];
export const LADDER_FORM_RACES = 5;

export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export const pointsFor = (pos: number) => POINTS[pos - 1] ?? 0;

// ───────── v2: circuits and team character (no fixed pecking order) ─────────

/** How much a circuit rewards power (1) over downforce (0). Rough real-world character. */
export const TRACK_POWER: Record<string, number> = {
  'au-1953': 0.55, 'cn-2004': 0.5, 'jp-1962': 0.35, 'bh-2002': 0.55, 'sa-2021': 0.85, 'us-2022': 0.6,
  'ca-1978': 0.7, 'mc-1929': 0.05, 'es-1991': 0.3, 'at-1969': 0.65, 'gb-1948': 0.45, 'be-1925': 0.8,
  'hu-1986': 0.15, 'nl-1948': 0.25, 'it-1922': 1.0, 'es-2026': 0.5, 'az-2016': 0.9, 'sg-2008': 0.1,
  'us-2012': 0.45, 'mx-1962': 0.6, 'br-1940': 0.5, 'us-2023': 0.95, 'qa-2004': 0.4, 'ae-2009': 0.55,
};

/** Each team's lean: positive = strong power unit / low drag, negative = strong downforce. A game model. */
export const TEAM_LEAN: Record<TeamId, number> = {
  mclaren: -0.6, ferrari: 0.5, redbull: -0.1, mercedes: 0.7, audi: 0.2, aston: -0.5,
  williams: 0.8, rb: -0.2, alpine: -0.3, haas: 0.1, cadillac: 0.3, kestrel: 0,
};

export const FORM = {
  leanEffect: 0.0032, // pace swing between a team's best and worst circuit type
  roundSd: 0.0011, // a team's form on the weekend (setup, upgrades landing, luck)
  devSpread: 0.6, // season development multiplier ranges 1 ± this: some teams improve, some stall
};

export const PIT_SCALE = {
  /** Pit loss shrinks with race length so a stop costs about what it would in a full race. */
  min: 0.18,
  shortRace: 0.06, // races too short to need a stop: a break costs ~1.5 s of pit lane
  rivalStopLaps: 10, // rivals stop when a stop is mandatory (same rule as you)
};

export const RIVAL_TYRES = { wearPerLap: 0.0004 }; // same wear model as yours, so fresh tyres can undercut

/** Things that happen during a race: a safety car and a passing shower. Both are rolled from the race seed. */
export const RACE_EVENTS = {
  safetyCarChance: 0.25, // per race of at least scMinLaps (balance:check: more often stalls title fights)
  scMinLaps: 6,
  scWindow: [0.25, 0.7] as [number, number], // share of race distance where it can come out
  scLaps: 1.5, // race laps it stays out
  scGapKeep: 0.5, // share of each gap left once the field has bunched up behind it
  scPitCost: 0.5, // a stop under the safety car costs this share of a normal one
  showerChanceMult: 0.9, // × the circuit's rain chance, for races that start dry
  showerMinLaps: 6,
  showerWindow: [0.35, 0.75] as [number, number],
  slickInRain: 0.035, // pace lost on slicks in the wet
  interInDry: 0.012, // and on intermediates on a dry track
  rivalReactLaps: 0.6, // rivals box for inters this long after the rain starts
};

/** The first lap after a stop is on cold tyres. */
export const OUT_LAP = { cold: 0.004 };

/** New players: your team's pace gap starts smaller and grows to its full size over the first races. */
export const ROOKIE = { races: 8, start: 0.55 };

/** Car setup chosen in practice. Pays most when it matches the circuit (downforce vs top speed). */
export const SETUP = { max: 0.0016, values: { downforce: 0.2, balanced: 0.5, speed: 0.8 } };
