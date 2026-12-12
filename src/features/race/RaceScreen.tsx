import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useRace } from '../../store/raceStore';
import { useNow } from '../../hooks/useNow';
import { useWakeLock } from '../../hooks/useWakeLock';
import { deriveClock } from '../../sim/clock';
import { needsStop, overtakeCharges, standings, stintLaps } from '../../sim/race';
import { trackOf } from '../../data/tracks';
import { roundById } from '../../data/calendar';
import { ABSENCE, OVERTAKE, TYRES } from '../../config/balance';
import { clock as fmt, lapTime } from '../../lib/format';
import { engineer, type RadioMsg } from '../../lib/radio';
import { racePlan, underSafetyCar } from '../../sim/events';
import { buzz } from '../../lib/haptics';
import { engineDie, jackThud, lightBeep, lightsOut, pitEngine, radioChirp, unlock, wheelGun } from '../../lib/sound';
import { hash, rng } from '../../sim/rng';
import { PIT_TIMING, STATIONARY_S, type PitPhase } from '../../three/PitStop';
import { teamById } from '../../data/teams';
import { DEFAULT_HELMET } from '../../lib/helmets';
import type { ActiveRace, TyreId } from '../../types';
import { TrackMap } from './TrackMap';
import { RaceIntro, type Crowd } from './RaceIntro';
import { TimingTower } from './TimingTower';
import { IconBack, IconFlag, IconMap, IconPlay, IconSpeaker, IconStop, IconTower } from '../icons';
import { RaceAudio, type AudioMode } from '../../lib/raceAudio';
import { distanceAt, lapTrace, sample } from '../../lib/speedModel';

const AUDIO_LABEL: Record<AudioMode, string> = { off: 'Sound off', onboard: 'Onboard', trackside: 'Trackside' };

const PitScene = lazy(() => import('../../three/scenes/PitScene'));

const DNF_ANIM_MS = 3200;
const FLAG_MS = 1600;

export function RaceScreen({ race }: { race: ActiveRace }) {
  const { push, settle, leaveGrid, settings } = useRace();
  const reduce = useReducedMotion() ?? false;
  const now = useNow(40);
  const cfg = race.config;
  const track = trackOf(cfg.trackId);
  const round = roundById(cfg.roundId);
  const c = useMemo(() => deriveClock(race, now), [race, now]);
  const { rows, laps, projected } = useMemo(() => standings(cfg, c), [cfg, c]);
  const you = rows.find(r => r.car.isYou)!;
  const om = overtakeCharges(cfg, c);
  const sound = settings.sound;

  // ── Race day arrival: played once per race, before the lights. A reload on the grid doesn't replay it.
  const weekend = useRace(s => s.weekends.find(x => x.id === cfg.weekendId));
  const introKey = `boxbox-intro-${race.id}`;
  const [intro, setIntro] = useState(() => {
    if (race.events.length > 0 || !weekend) return false;
    try { return sessionStorage.getItem(introKey) !== '1'; } catch { return true; }
  });
  const crowdRef = useRef<Crowd | null>(null);
  const endIntro = useCallback(() => {
    setIntro(false);
    try { sessionStorage.setItem(introKey, '1'); } catch { /* private mode: it may replay, that's all */ }
  }, [introKey]);
  // the crowd stays under the grid until the start, roars at lights out, then gives way to the race
  useEffect(() => {
    if (c.phase === 'grid') return;
    const cr = crowdRef.current;
    if (!cr) return;
    crowdRef.current = null;
    cr.cheer(1.3);
    const t = window.setTimeout(() => cr.stop(3), 1800);
    return () => clearTimeout(t);
  }, [c.phase]);
  // leaving the race screen (or React's dev double-mount) stops the crowd and forgets it, so a new one can start
  useEffect(() => () => { crowdRef.current?.stop(0.5); crowdRef.current = null; }, []);

  // ── Laps, sectors, tyres
  const lapPos = c.focusMs / cfg.lapMs;
  const lapNo = Math.min(cfg.laps, Math.floor(lapPos) + 1);
  const lapFrac = lapPos - Math.floor(lapPos);
  const lapLeft = cfg.lapMs * (Math.min(cfg.laps, Math.floor(lapPos) + 1) - lapPos);
  const raceLeft = cfg.laps * cfg.lapMs - c.focusMs;
  const done = laps.slice(0, Math.floor(lapPos + 1e-9));
  const last = done.at(-1);
  const bestSector = [0, 1, 2].map(i => Math.min(...done.filter(l => l.clean).map(l => l.sectors[i]), Infinity));
  const sectorNow = Math.min(2, Math.floor(lapFrac * 3));
  const stint = c.stints[c.stints.length - 1];
  const stintLap = Math.floor((c.focusMs - stint.fromFocusMs) / cfg.lapMs);
  const life = stintLaps(stint.tyre, cfg.laps);
  const wear = Math.min(1.2, (c.focusMs - stint.fromFocusMs) / cfg.lapMs / life);
  const mustStop = needsStop(cfg) && c.stops.length === 0;

  // ── End of race: hold the flag or the DNF sequence, then file the result.
  const endedAt = c.endedAt;
  const dnf = c.phase === 'dnf';
  const dnfT = dnf && endedAt ? Math.min(1, (now - endedAt) / DNF_ANIM_MS) : 0;
  const dnfAtRef = useRef<number | null>(null);
  if (dnf && dnfAtRef.current === null) dnfAtRef.current = you.shown;
  useEffect(() => {
    if (c.phase !== 'finished' && c.phase !== 'dnf') return;
    // A race that ended long ago (app was closed) files straight away.
    const hold = c.phase === 'dnf' ? DNF_ANIM_MS : FLAG_MS;
    const wait = Math.max(0, (endedAt ?? 0) + hold - Date.now());
    const t = setTimeout(() => settle(), Date.now() - (endedAt ?? 0) > 60_000 ? 0 : wait);
    return () => clearTimeout(t);
  }, [c.phase, endedAt, settle]);
  useEffect(() => {
    if (c.phase === 'dnf' && endedAt && Date.now() - endedAt < 10_000) { buzz('dnf'); if (sound) engineDie(); }
  }, [c.phase, endedAt, sound]);

  // ── Leaving the app: yellow flag, strikes, DNF. Only counts while racing.
  const phaseRef = useRef(c.phase);
  phaseRef.current = c.phase;
  useEffect(() => {
    const vis = () => {
      const p = phaseRef.current;
      if (document.visibilityState === 'hidden' && p === 'green') push('away');
      if (document.visibilityState === 'visible' && p === 'away') { push('back'); buzz('warning'); }
    };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [push]);

  // ── Team radio
  const [radio, setRadio] = useState<RadioMsg | null>(null);
  const said = useRef(new Set<string>());
  const msg = engineer(cfg, c, rows, laps, om);
  useEffect(() => {
    if (!msg || said.current.has(msg.id)) return;
    said.current.add(msg.id);
    setRadio(msg);
    if (sound && document.visibilityState === 'visible') radioChirp(msg.urgent);
    buzz(msg.urgent ? 'warning' : 'radio');
    const t = setTimeout(() => setRadio(r => (r?.id === msg.id ? null : r)), msg.urgent ? 9000 : 6000);
    return () => clearTimeout(t);
  }, [msg?.id, msg, sound]);

  useWakeLock(settings.wakeLock && (c.phase === 'green' || c.phase === 'pit'));

  useEffect(() => {
    document.title = c.phase === 'grid' ? 'On the grid · Box Box'
      : c.phase === 'pit' ? `IN PIT · P${you.position} · Box Box`
        : c.phase === 'away' ? '⚠ Yellow flag · Box Box'
          : `L${lapNo}/${cfg.laps} · ${fmt(lapLeft)} · P${you.position}`;
    return () => { document.title = 'Box Box'; };
  }, [c.phase, lapNo, cfg.laps, lapLeft, you.position]);

  // ── Start lights
  const [lights, setLights] = useState(-1);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const startSequence = () => {
    if (sound) unlock();
    setLights(0);
    for (let i = 1; i <= 5; i++) timers.current.push(window.setTimeout(() => { setLights(i); buzz('tap'); if (useRace.getState().settings.sound) lightBeep(i); }, i * 900));
    timers.current.push(window.setTimeout(() => {
      setLights(-1); push('start'); buzz('light');
      if (useRace.getState().settings.sound) lightsOut();
    }, 5 * 900 + 500 + Math.random() * 1800));
  };

  // ── Controls
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(t); }, [armed]);
  const [nextTyre, setNextTyre] = useState<TyreId>(cfg.weather === 'rain' ? 'inter' : stint.tyre === 'hard' ? 'medium' : 'hard');
  const showerAt = racePlan(cfg).shower;
  const rainNear = showerAt !== null && c.simMs / cfg.lapMs >= showerAt - 1.2;
  useEffect(() => { if (rainNear && stint.tyre !== 'inter') setNextTyre('inter'); }, [rainNear, stint.tyre]);
  // ── Pit stop: arrive (car rolls in, jacks up, old wheels off) → hold (your break) → release.
  const driver = useRace(s => s.driver);
  const [pitAnim, setPitAnim] = useState<{ phase: PitPhase; at: number } | null>(null);
  const [lastStop, setLastStop] = useState<{ s: number; tyre: TyreId; at: number } | null>(null);
  const nextTyreRef = useRef(nextTyre);
  nextTyreRef.current = nextTyre;
  const box = () => { push('pit_in'); buzz('pit'); setPitAnim({ phase: 'arrive', at: performance.now() }); };
  useEffect(() => {
    // Reloaded mid-stop: show the car already on the jacks. Left the pit some other way: clear the scene.
    if (c.phase === 'pit' && !pitAnim) setPitAnim({ phase: 'hold', at: performance.now() });
    if (c.phase !== 'pit' && pitAnim && pitAnim.phase !== 'release') setPitAnim(null);
  }, [c.phase, pitAnim]);
  const stationary = useMemo(() => {
    const j = rng(hash(cfg.seed, 909, c.stops.length))();
    return STATIONARY_S + (1 - cfg.you.reliability) * 0.7 + j * 0.3;
  }, [cfg.seed, cfg.you.reliability, c.stops.length]);
  const finishStop = useCallback(() => {
    push('pit_out', nextTyreRef.current);
    setLastStop({ s: stationary, tyre: nextTyreRef.current, at: Date.now() });
    setPitAnim(null);
  }, [push, stationary]);
  const release = () => {
    buzz('light');
    if (reduce) { finishStop(); return; }
    setPitAnim({ phase: 'release', at: performance.now() });
  };
  const onPitPhaseEnd = useCallback((p: PitPhase) => {
    if (p === 'arrive') setPitAnim({ phase: 'hold', at: performance.now() });
    if (p === 'release') finishStop();
  }, [finishStop]);
  const onCue = useCallback((cue: 'limiter' | 'guns' | 'jack' | 'launch' | 'green') => {
    const snd = useRace.getState().settings.sound;
    if (cue === 'guns') { buzz('tap'); if (snd) { wheelGun(-0.6); setTimeout(() => wheelGun(0.6), 40); setTimeout(() => wheelGun(-0.2), 70); setTimeout(() => wheelGun(0.3), 100); } }
    if (cue === 'jack' && snd) jackThud();
    if (cue === 'green') buzz('light');
    if (cue === 'limiter' && snd) pitEngine('limiter');
    if (cue === 'launch' && snd) pitEngine('launch');
  }, []);
  // Phases and sound cues run on timers, not on rendered frames: the 3D view pauses when it is
  // scrolled off screen (common on phones), and the stop must still progress.
  useEffect(() => {
    if (!pitAnim || pitAnim.phase === 'hold') return;
    const { ARRIVE, RELEASE } = PIT_TIMING;
    const elapsed = (performance.now() - pitAnim.at) / 1000;
    const at = (s: number, f: () => void) => window.setTimeout(f, Math.max(0, (s - elapsed) * 1000));
    const ids = pitAnim.phase === 'arrive'
      ? [at(0, () => onCue('limiter')), at(ARRIVE.nutOff[0], () => onCue('guns')), at(ARRIVE.end, () => onPitPhaseEnd('arrive'))]
      : [at(RELEASE.nutOn[0], () => onCue('guns')), at(RELEASE.drop[1], () => onCue('jack')), at(RELEASE.green, () => onCue('green')),
        at(RELEASE.launch[0], () => onCue('launch')), at(RELEASE.end, () => onPitPhaseEnd('release'))];
    return () => ids.forEach(clearTimeout);
  }, [pitAnim, onCue, onPitPhaseEnd]);
  const team = teamById(cfg.teamId);
  const releasing = pitAnim?.phase === 'release';
  const pitLeft = c.pitFreeUntil ? c.pitFreeUntil - now : 0;
  const strikesLeft = ABSENCE.strikesToDnf - c.strikes;

  // ── View: follow camera, pit wall drawer (open by default on wide screens)
  const [follow, setFollow] = useState(() => settings.mapView !== 'overview');
  const [wallOpen, setWallOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 1200);
  useEffect(() => { useRace.getState().setSettings({ mapView: follow ? 'follow' : 'overview' }); }, [follow]);

  // ── Race sound: synthesised V6 onboard, or the grandstand. Off by default; your choice is remembered.
  const audio = useRef<RaceAudio | null>(null);
  const audioMode: AudioMode = settings.raceAudio ?? 'off';
  const trace = useMemo(() => lapTrace(track), [track]);
  const tele = useMemo(() => {
    if (c.phase !== 'green') return { speed: c.phase === 'pit' ? 80 : 0, gear: c.phase === 'pit' ? 2 : 0, rpm: c.phase === 'pit' ? 9000 : 0, throttle: 0 };
    return sample(trace, distanceAt(track.id, trace, lapPos) % 1);
  }, [c.phase, trace, track.id, lapPos]);
  const cycleAudio = () => {
    const next: AudioMode = audioMode === 'off' ? 'onboard' : audioMode === 'onboard' ? 'trackside' : 'off';
    useRace.getState().setSettings({ raceAudio: next });
  };
  useEffect(() => {
    audio.current ??= new RaceAudio();
    // Audio can only start after a tap; the mode button and the start lights both count.
    audio.current.setMode(audioMode);
    return () => { /* keep running across renders */ };
  }, [audioMode]);
  useEffect(() => () => audio.current?.stop(), []);
  useEffect(() => {
    audio.current?.update({ rpm: tele.rpm || 4000, speed: tele.speed, throttle: tele.throttle, gear: tele.gear, active: c.phase === 'green' && document.visibilityState === 'visible' });
  }, [tele, c.phase]);

  // Race events: the safety car and a passing shower, from the race's own plan.
  const plan = racePlan(cfg);
  const fieldLap = c.simMs / cfg.lapMs;
  const scOut = c.phase === 'green' && underSafetyCar(plan, fieldLap);
  const raining = cfg.weather === 'rain' || (plan.shower !== null && fieldLap >= plan.shower);
  const rainSoon = plan.shower !== null && fieldLap >= plan.shower - 1.2;
  const pitChoices: TyreId[] = cfg.weather === 'rain' ? ['inter'] : rainSoon ? ['inter', 'soft', 'medium', 'hard'] : ['soft', 'medium', 'hard'];
  const showFlag = c.phase === 'away' || c.phase === 'pit' || dnf || c.phase === 'finished' || scOut;
  const flagBar = showFlag && (
    <div key={c.phase + (scOut ? '-sc' : '')} className={`flagbar ${scOut ? 'sc' : c.phase}`} role="status">
      {scOut && <><b>Safety car</b><span>The field is bunching up. A stop now costs half the usual time.</span></>}
      {c.phase === 'away' && <><b>Yellow flag</b><span>You left the app. {strikesLeft - 1 > 0 ? `${strikesLeft - 1} more strike${strikesLeft - 1 > 1 ? 's' : ''} and you're out.` : 'One more and you are out.'}</span><em className="num">{fmt((c.awayLimitAt ?? now) - now)}</em></>}
      {c.phase === 'pit' && <><b>{releasing ? 'Releasing' : 'Car on the jacks'}</b><span>{releasing ? 'New tyres on, guns tightening.' : pitLeft > 0 ? 'Take your break. The field is holding.' : 'Over the allowance: the field is racing on.'}</span><em className="num">{pitLeft > 0 ? fmt(pitLeft) : `+${fmt(-pitLeft)}`}</em></>}
      {dnf && <><b>DNF</b><span>{c.dnfReason === 'retired' ? 'Retired from the race.' : c.dnfReason === 'strikes' ? 'Third strike. The stewards have black-flagged the car.' : 'Away too long. The car stopped on track.'}</span></>}
      {c.phase === 'finished' && <><b>Chequered flag</b><span>P{you.position}. Bringing it back to parc fermé.</span></>}
    </div>
  );
  const raceFrac = c.focusMs / (cfg.laps * cfg.lapMs);
  const ahead = you.position > 1 ? rows[you.position - 2] : null;

  return (
    <main className={`race2 phase-${c.phase}${wallOpen ? ' wall-open' : ''}`}>
      <section className="r-stage">
        {pitAnim ? (
          <Suspense fallback={<div className="pit-canvas" />}>
            <PitScene phase={pitAnim.phase} phaseStartedAt={pitAnim.at} oldTyre={stint.tyre} newTyre={nextTyre}
              team={team.color} team2={team.color2} number={driver?.number ?? cfg.you.number} helmet={driver?.helmet ?? DEFAULT_HELMET}
              reduce={reduce} onPhaseEnd={() => {}} />
          </Suspense>
        ) : (
          <TrackMap track={track} rows={rows} phase={c.phase} lapFrac={lapFrac} dnfT={dnfT} dnfAt={dnf ? dnfAtRef.current : null}
            rain={raining} reduce={reduce} follow={follow && c.phase !== 'grid'} />
        )}

        {/* top: where you are, how long is left, the switches */}
        <header className="r-top">
          <div className="r-where">
            <b>{(round?.name ?? track.name).replace(' Grand Prix', '')}</b>
            <span className="num">Lap {c.phase === 'grid' ? 0 : lapNo}/{cfg.laps}, {raining ? (cfg.weather === 'rain' ? 'wet' : 'rain falling') : 'dry'}</span>
          </div>
          <div className="r-clock num" aria-label={`${fmt(raceLeft)} to the flag`}>
            <b>{fmt(raceLeft)}</b>
            <span>{c.phase === 'grid' ? `${cfg.laps} laps · ${fmt(cfg.lapMs)} each` : 'to the chequered flag'}</span>
          </div>
          <div className="r-switches">
            <button className={'r-switch' + (audioMode !== 'off' ? ' on' : '')} onClick={cycleAudio} aria-label={`Race sound: ${AUDIO_LABEL[audioMode]}. Change`}>
              <IconSpeaker /><span>{AUDIO_LABEL[audioMode]}</span>
            </button>
            <button className="r-switch" onClick={() => setFollow(f => !f)} aria-pressed={follow} aria-label={follow ? 'Show the whole circuit' : 'Follow your car'}>
              <IconMap /><span>{follow ? 'Follow' : 'Circuit'}</span>
            </button>
            <button className={'r-switch' + (wallOpen ? ' on' : '')} onClick={() => setWallOpen(o => !o)} aria-expanded={wallOpen} aria-controls="pitwall" aria-label="Pit wall">
              <IconTower /><span>Pit wall</span>
            </button>
          </div>
        </header>
        {flagBar}

        {/* bottom HUD: position, live telemetry, race progress */}
        {!pitAnim && (
          <div className="r-hud num">
            <div className="hud-pos">
              <b className={dnf ? 'red' : undefined}>{dnf ? 'DNF' : `P${you.position}`}</b>
              <span>{c.phase === 'grid' ? `grid slot ${cfg.gridSlot}` : projected && projected !== you.position ? `P${projected} once everyone has stopped` : ahead ? `${ahead.car.code} ahead +${you.intervalS.toFixed(1)}s` : 'leading'}</span>
            </div>
            <div className="hud-tele" aria-label="Your car">
              <div><b>{Math.round(tele.speed)}</b><span>km/h</span></div>
              <div><b>{tele.gear}</b><span>gear</span></div>
              <div className="rpm"><i style={{ transform: `scaleX(${Math.max(0, (tele.rpm - 8500) / 3500)})` }} /><span>{Math.round(tele.rpm / 100) * 100} rpm</span></div>
            </div>
            <div className="hud-sectors" aria-label="Sectors of your last lap">
              {[0, 1, 2].map(i => {
                const v = last?.sectors[i];
                const cls = !v ? '' : v <= bestSector[i] ? 'purple' : last?.clean ? 'green' : 'yellow';
                return <i key={i} className={`sec ${cls}${i === sectorNow && c.phase === 'green' ? ' live' : ''}`}>{v ? (v / 1000).toFixed(1) : `S${i + 1}`}</i>;
              })}
            </div>
            <div className="hud-progress" aria-label={`Race ${Math.round(raceFrac * 100)}% done`}>
              <span>Start</span>
              <div className="track-bar">
                {needsStop(cfg) && <em className="window" style={{ left: '35%', width: '30%' }} title="Pit window" />}
                {c.stops.map((st, i) => <em key={i} className="stopmark" style={{ left: `${(st.inFocusMs / (cfg.laps * cfg.lapMs)) * 100}%` }} />)}
                <i style={{ transform: `scaleX(${raceFrac})` }} />
                <b style={{ left: `${raceFrac * 100}%`, background: you.car.color }} />
              </div>
              <span>Flag</span>
            </div>
          </div>
        )}

        {lastStop && Date.now() - lastStop.at < 8000 && !pitAnim && (
          <div className="stop-time num" role="status"><span>Stationary</span><b>{lastStop.s.toFixed(2)}s</b><i className="tyre-dot sm" style={{ '--tyre': TYRES[lastStop.tyre].color } as React.CSSProperties}>{TYRES[lastStop.tyre].label[0]}</i></div>
        )}
        {lights >= 0 && c.phase === 'grid' && (
          <div className="lights" role="status" aria-label={`${lights} of 5 lights`}>
            <div className="lights-row">{[1, 2, 3, 4, 5].map(i => <span key={i} className={'lamp' + (lights >= i ? ' on' : '')}><i /><i /></span>)}</div>
          </div>
        )}
        {radio && (
          <div key={radio.id} className={'radio' + (radio.urgent ? ' urgent' : '')} role="status" aria-live="polite">
            <span className="radio-from">Team radio</span>
            <p>{radio.text}</p>
            <span className="radio-wave" aria-hidden>{[0, 1, 2, 3, 4].map(i => <i key={i} style={{ animationDelay: `${i * 0.09}s` }} />)}</span>
          </div>
        )}
      </section>

      {/* the pit wall: timing tower and telemetry, in a drawer */}
      <aside id="pitwall" className="r-wall" aria-label="Pit wall" hidden={!wallOpen}>
        <TimingTower rows={rows} lap={Math.min(cfg.laps, Math.max(1, Math.floor(rows[0].distance) + 1))} laps={cfg.laps} phase={c.phase} yourTyre={stint.tyre} youDnf={dnf} />
        <section className="telemetry num" aria-label="Telemetry">
          <div className="tl-tyre" style={{ '--tyre': TYRES[stint.tyre].color } as React.CSSProperties}>
            <span className="tl-label">Tyre</span>
            <b><i className="tyre-dot sm">{TYRES[stint.tyre].label[0]}</i>{TYRES[stint.tyre].label}</b>
            <div className="wear" aria-label={`Tyre life ${Math.round((1 - Math.min(1, wear)) * 100)}%`}><div style={{ transform: `scaleX(${Math.max(0, 1 - wear)})` }} className={wear > 0.85 ? 'hot' : ''} /></div>
            <small>{stintLap} / ~{life} laps{mustStop ? ' · stop due' : ''}</small>
          </div>
          <div>
            <span className="tl-label">Overtake</span>
            <b>{om.available}<small> ready</small></b>
            <small>{om.left} of {OVERTAKE.maxUsesPerRace} left · 1 per {OVERTAKE.cleanLapsPerCharge} clean laps</small>
          </div>
          <div>
            <span className="tl-label">Strikes</span>
            <b className={c.strikes ? 'yellow' : undefined}>{c.strikes}<small>/{ABSENCE.strikesToDnf}</small></b>
            <small>Leave the app over {ABSENCE.graceMs / 1000}s = strike</small>
          </div>
          <div>
            <span className="tl-label">Last lap</span>
            <b className={last && last.f1Ms === Math.min(...done.filter(l => l.clean).map(l => l.f1Ms)) ? 'purple' : undefined}>{last ? lapTime(last.f1Ms) : '–'}</b>
            <small>This lap {c.phase === 'grid' ? fmt(cfg.lapMs) : fmt(lapLeft)} to go</small>
          </div>
          {cfg.plan && <div className="tl-plan"><span className="tl-label">Your plan</span><p>{cfg.plan}</p></div>}
        </section>
      </aside>

      {/* controls */}
      <nav className="r-dock" aria-label="Race controls">
        {c.phase === 'grid' && (
          <>
            <button className="btn btn-primary btn-xl" onClick={startSequence} disabled={lights >= 0}><IconFlag />{lights >= 0 ? 'Lights…' : 'Start the race'}</button>
            <button className="btn btn-ghost" onClick={leaveGrid} disabled={lights >= 0}><IconBack />Back</button>
          </>
        )}
        {c.phase === 'green' && (
          <>
            <button className="btn btn-box btn-xl" onClick={box}>Box, box<small>Pit stop = break</small></button>
            <button className="btn btn-om" disabled={om.available < 1 || om.left < 1} onClick={() => { push('om'); buzz('light'); }}>
              Overtake<small>{om.available ? `${om.available} ready` : 'Earn with clean laps'}</small>
            </button>
          </>
        )}
        {c.phase === 'pit' && (
          <>
            <div className="pit-tyres" role="radiogroup" aria-label="Fit tyres">
              {pitChoices.map(t => (
                <button key={t} role="radio" aria-checked={nextTyre === t} className="tyre-pick compact" disabled={releasing} style={{ '--tyre': TYRES[t as TyreId].color } as React.CSSProperties} onClick={() => setNextTyre(t as TyreId)}>
                  <span className="tyre-dot sm">{TYRES[t as TyreId].label[0]}</span><span className="tp-text"><b>{TYRES[t as TyreId].label}</b><small className="num">~{stintLaps(t as TyreId, cfg.laps)} laps · ×{TYRES[t as TyreId].mult.toFixed(2)}</small></span>
                </button>
              ))}
            </div>
            <button className="btn btn-green btn-xl" onClick={release} disabled={releasing || pitAnim?.phase === 'arrive'}><IconPlay />{releasing ? 'Go, go, go…' : pitAnim?.phase === 'arrive' ? 'Jacking up…' : 'Release the car'}</button>
          </>
        )}
        {(c.phase === 'green' || (c.phase === 'pit' && !releasing)) && (
          <button className={'btn btn-danger' + (armed ? ' armed' : '')} onClick={() => (armed ? push('retire') : setArmed(true))}>
            <IconStop />{armed ? 'Confirm retire' : 'Retire'}
          </button>
        )}
      </nav>
      {intro && weekend && c.phase === 'grid' && (
        <RaceIntro w={weekend} cfg={cfg} rows={rows} teamColor={teamById(cfg.teamId).color} sound={sound} reduce={reduce} onDone={endIntro} crowdRef={crowdRef} />
      )}
    </main>
  );
}
