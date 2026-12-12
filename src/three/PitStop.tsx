import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Car } from './Car';
import { DriverFigure } from './DriverFigure';
import { Wheel, WHEELS, TRACK, wheelRadius } from './Wheel';
import type { Helmet, TyreId } from '../types';

/*
 * A pit stop, choreographed on the real sequence (front jack engaged ≈0.3 s, new wheels on ≈1.2 s,
 * ≈0.3 s to gun the nuts, release lights red until every corner is done, ≈2.2 s stationary).
 *
 *   arrive  → car rolls in on the limiter, stops on its marks, jacks up, guns off, old wheels out.
 *   hold    → car sits on the jacks while you take your break. New tyres wait with the wheel-on crew.
 *   release → new wheels on, guns tighten, hands up, jacks drop, light goes green, car launches.
 *
 * Everything is driven imperatively in useFrame from refs so no React render happens per frame.
 */

export type PitPhase = 'arrive' | 'hold' | 'release';

const ARRIVE = { roll: 1.6, jackF: [1.6, 1.85], jackR: [1.65, 1.95], gunsIn: [1.75, 1.95], nutOff: [1.95, 2.2], wheelsOut: [2.2, 2.6], end: 2.65 };
const RELEASE = { wheelsIn: [0, 0.38], nutOn: [0.38, 0.66], hands: 0.66, drop: [0.72, 0.95], green: 0.96, launch: [1.05, 2.5], end: 2.55 };
export const STATIONARY_S = (ARRIVE.end - ARRIVE.roll) + RELEASE.drop[1]; // ≈ 2.0 s of real stop

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const span = (t: number, [a, b]: number[]) => clamp01((t - a) / (b - a));
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

// ───────── crew ─────────

type CrewPose = 'kneel' | 'stand' | 'crouch';

/**
 * A pit crew member: the same realistic body as the drivers (see DriverFigure) in team overalls and a plain
 * white crew helmet, so nobody has a face or a likeness. Local space: faces +z, feet on y = 0, and both hands
 * reach for `hands` (local). `signalRef` is shown when the gunner's nut is done; the figure raises its arm then.
 */
function Crew({ pose, suit, trim, hands = [0, 0.6, 0.45], signalRef, seg }: {
  pose: CrewPose; suit: string; trim: string; hands?: THREE.Vector3Tuple; signalRef?: (el: THREE.Group | null) => void; seg: number;
}) {
  const sig = useRef<THREE.Group | null>(null);
  const helmet = useMemo<Helmet>(() => ({ primary: '#eef0f3', secondary: trim, accent: suit, pattern: 'stripe' }), [suit, trim]);
  return (
    <group>
      <group visible={false} ref={el => { sig.current = el; signalRef?.(el); }} />
      <DriverFigure crew primary={suit} secondary={trim} number={0} helmet={helmet} pose={pose === 'stand' ? 'work' : pose}
        reach={hands} signal={sig} idle={false} seg={seg} />
    </group>
  );
}

/** Wheel gun: body, grip and a hose running back to the floor. */
function Gun({ glow }: { glow: React.Ref<THREE.MeshStandardMaterial> }) {
  const hose = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -0.1), new THREE.Vector3(0, -0.2, -0.45), new THREE.Vector3(0.1, -0.5, -0.8), new THREE.Vector3(0.2, -0.55, -1.4),
  ]), 20, 0.018, 6), []);
  return (
    <group>
      <mesh castShadow><boxGeometry args={[0.13, 0.12, 0.26]} /><meshStandardMaterial color="#2c3038" metalness={0.6} roughness={0.35} /></mesh>
      <mesh position={[0, -0.1, -0.05]}><boxGeometry args={[0.05, 0.14, 0.06]} /><meshStandardMaterial color="#111" /></mesh>
      <mesh position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.04, 0.05, 0.08, 12]} /><meshStandardMaterial color="#9aa1ab" metalness={1} roughness={0.25} /></mesh>
      {/* status light on the gun body: amber while working, green when torqued */}
      <mesh position={[0, 0.07, 0]}><boxGeometry args={[0.05, 0.02, 0.05]} /><meshStandardMaterial ref={glow} color="#333" emissive="#ffb020" emissiveIntensity={0} /></mesh>
      <mesh geometry={hose}><meshStandardMaterial color="#1b1d21" roughness={0.8} /></mesh>
    </group>
  );
}

/** A jack: long handle, wheels and a lifting cradle. `lift` 0..1 tilts it from rest to engaged. */
function Jack({ color, refGroup }: { color: string; refGroup: React.Ref<THREE.Group> }) {
  return (
    <group ref={refGroup}>
      <mesh position={[0.55, 0.42, 0]} rotation={[0, 0, 0.7]} castShadow><boxGeometry args={[1.25, 0.06, 0.06]} /><meshStandardMaterial color={color} metalness={0.4} roughness={0.4} /></mesh>
      <mesh position={[0.08, 0.12, 0]} castShadow><boxGeometry args={[0.32, 0.08, 0.3]} /><meshStandardMaterial color="#2a2d33" metalness={0.5} roughness={0.4} /></mesh>
      {[-0.16, 0.16].map(z => <mesh key={z} position={[0.18, 0.06, z]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.06, 0.06, 0.04, 14]} /><meshStandardMaterial color="#111" /></mesh>)}
      <mesh position={[-0.07, 0.2, 0]}><boxGeometry args={[0.1, 0.06, 0.42]} /><meshStandardMaterial color="#c7ccd4" metalness={0.9} roughness={0.3} /></mesh>
    </group>
  );
}

// ───────── the box ─────────

function PitBox({ team, team2 }: { team: string; team2: string }) {
  const lines = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#26292f'; g.fillRect(0, 0, 1024, 512);
    // asphalt grain
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * 1024, Math.random() * 512, 2, 2); }
    // the box: team-coloured border, white wheel marks, the front-jack T
    g.strokeStyle = team; g.lineWidth = 14; g.strokeRect(150, 90, 724, 332);
    g.fillStyle = '#f2f2f2';
    for (const [x, y] of [[300, 128], [300, 344], [705, 128], [705, 344]]) g.fillRect(x - 40, y - 4, 80, 8);
    g.fillRect(862, 238, 60, 36); g.fillRect(890, 200, 8, 112);
    // fast lane edge
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 470, 1024, 8);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [team, team2]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 7]} />
        <meshStandardMaterial map={lines} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow>
        <planeGeometry args={[60, 30]} />
        <meshStandardMaterial color="#1c1f24" roughness={1} />
      </mesh>
      {/* garage front: team wall with a raised shutter */}
      <group position={[0, 0, -3.6]}>
        <mesh position={[0, 1.8, 0]} receiveShadow><boxGeometry args={[14, 3.6, 0.1]} /><meshStandardMaterial color="#121418" roughness={0.8} /></mesh>
        <mesh position={[0, 3.25, 0.06]}><boxGeometry args={[14, 0.5, 0.02]} /><meshStandardMaterial color={team} roughness={0.5} emissive={team} emissiveIntensity={0.15} /></mesh>
        <mesh position={[0, 1.4, 0.07]}><boxGeometry args={[6.5, 2.6, 0.02]} /><meshStandardMaterial color="#0a0b0d" /></mesh>
        {[-2, 0, 2].map(x => <pointLight key={x} position={[x, 2.4, 0.8]} intensity={0.4} distance={4} color="#dfe8ff" />)}
      </group>
    </group>
  );
}

/** Overhead release light. Red until every corner is done, then green. */
function ReleaseLight({ refMat }: { refMat: React.Ref<THREE.MeshStandardMaterial> }) {
  return (
    <group position={[2.6, 0, -2.3]}>
      <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.04, 0.05, 2.8, 10]} /><meshStandardMaterial color="#2b2e34" metalness={0.6} /></mesh>
      <mesh position={[0.6, 2.75, 0]}><boxGeometry args={[1.3, 0.06, 0.06]} /><meshStandardMaterial color="#2b2e34" metalness={0.6} /></mesh>
      <mesh position={[1.15, 2.45, 0]}><boxGeometry args={[0.32, 0.6, 0.22]} /><meshStandardMaterial color="#0b0c0f" /></mesh>
      <mesh position={[1.15, 2.45, 0.12]}><circleGeometry args={[0.12, 24]} /><meshStandardMaterial ref={refMat} color="#300" emissive="#ff2a2a" emissiveIntensity={2.2} /></mesh>
    </group>
  );
}

// ───────── the stop ─────────

export interface PitStopProps {
  phase: PitPhase;
  phaseStartedAt: number; // performance.now() when the phase began
  oldTyre: TyreId;
  newTyre: TyreId;
  team: string;
  team2: string;
  number: number;
  helmet: Helmet;
  seg: number;
  reduce: boolean;
  onPhaseEnd?: (p: PitPhase) => void; // visual only; the owner should time phases itself
  onCue?: (cue: 'limiter' | 'guns' | 'jack' | 'launch' | 'green') => void;
  freezeAt?: number; // dev preview: pin the timeline at this many seconds
}

export function PitStop({ phase, phaseStartedAt, oldTyre, newTyre, team, team2, number, helmet, seg, reduce, onPhaseEnd, freezeAt, onCue }: PitStopProps) {
  const cues = useRef(new Set<string>());
  const cue = (key: string, at: number, t: number, name: Parameters<NonNullable<typeof onCue>>[0]) => {
    const k = `${phaseStartedAt}:${key}`;
    if (t >= at && !cues.current.has(k) && freezeAt === undefined) { cues.current.add(k); onCue?.(name); }
  };
  const car = useRef<THREE.Group>(null);
  const jackF = useRef<THREE.Group>(null), jackR = useRef<THREE.Group>(null);
  const light = useRef<THREE.MeshStandardMaterial>(null);
  const oldW = useRef<(THREE.Group | null)[]>([]);
  const newW = useRef<(THREE.Group | null)[]>([]);
  const guns = useRef<(THREE.Group | null)[]>([]);
  const gunGlow = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const gunArms = useRef<(THREE.Group | null)[]>([]);
  const ended = useRef<string>('');
  const spin = useRef(0);

  useFrame(() => {
    const t = freezeAt ?? (reduce ? 99 : (performance.now() - phaseStartedAt) / 1000);
    let carX = 0, carY = 0, fJack = 0, rJack = 0, gunIn = 0, nut = 0, outK = 0, inK = 0, green = false, vel = 0, handUp = false, glow = 0;
    if (phase === 'arrive') {
      const r = clamp01(t / ARRIVE.roll);
      carX = -11 * (1 - easeOut(r));
      vel = 11 * 3 * (1 - r) ** 2 / ARRIVE.roll;
      fJack = easeOut(span(t, ARRIVE.jackF));
      rJack = easeOut(span(t, ARRIVE.jackR));
      gunIn = easeOut(span(t, ARRIVE.gunsIn));
      nut = span(t, ARRIVE.nutOff);
      glow = nut > 0 && nut < 1 ? 1 : 0;
      outK = easeInOut(span(t, ARRIVE.wheelsOut));
      cue('lim', 0, t, 'limiter'); cue('gunsOff', ARRIVE.nutOff[0], t, 'guns');
      if (t >= ARRIVE.end && ended.current !== 'arrive' + phaseStartedAt) { ended.current = 'arrive' + phaseStartedAt; onPhaseEnd?.('arrive'); }
    } else if (phase === 'hold') {
      fJack = rJack = 1; gunIn = 0.6; outK = 1;
    } else {
      outK = 1;
      inK = easeOut(span(t, RELEASE.wheelsIn));
      nut = span(t, RELEASE.nutOn);
      gunIn = 1 - easeInOut(span(t, [RELEASE.drop[0], RELEASE.drop[1] + 0.2]));
      glow = nut >= 1 ? 2 : nut > 0 ? 1 : 0;
      handUp = t >= RELEASE.hands && t < RELEASE.launch[1];
      const drop = easeInOut(span(t, RELEASE.drop));
      fJack = rJack = 1 - drop;
      green = t >= RELEASE.green;
      const l = span(t, RELEASE.launch);
      carX = 14 * l * l;
      vel = 28 * l / (RELEASE.launch[1] - RELEASE.launch[0]);
      cue('gunsOn', RELEASE.nutOn[0], t, 'guns'); cue('drop', RELEASE.drop[1], t, 'jack'); cue('green', RELEASE.green, t, 'green'); cue('launch', RELEASE.launch[0], t, 'launch');
      if (t >= RELEASE.end && ended.current !== 'release' + phaseStartedAt) { ended.current = 'release' + phaseStartedAt; onPhaseEnd?.('release'); }
    }
    carY = 0.085 * Math.min(fJack, rJack) + 0.02 * Math.abs(fJack - rJack);
    spin.current -= vel * 0.016 / 0.36;
    if (car.current) { car.current.position.set(carX, carY, 0); car.current.rotation.z = (fJack - rJack) * 0.02; }
    if (jackF.current) jackF.current.rotation.z = -0.35 * (1 - fJack);
    if (jackR.current) jackR.current.rotation.z = -0.35 * (1 - rJack);
    if (light.current) {
      light.current.emissive.set(green ? '#2bff7a' : '#ff2a2a');
      light.current.color.set(green ? '#032' : '#300');
    }
    WHEELS.forEach((w, i) => {
      const hubY = wheelRadius(w.rear) + carY;
      // Old wheel: rides on the car, then is pulled straight out and swung back towards the garage.
      const o = oldW.current[i];
      if (o) {
        o.visible = phase === 'arrive';
        o.position.set(carX + w.x - (outK > 0.5 ? (outK - 0.5) * 1.6 * (w.rear ? -1 : 1) : 0), hubY - outK * 0.12, w.side * (TRACK + outK * 0.75));
        o.rotation.z = spin.current;
      }
      // New wheel: held by the wheel-on mechanic, pushed onto the hub on release, then leaves with the car.
      const n = newW.current[i];
      if (n) {
        n.visible = phase !== 'arrive' || outK > 0.6;
        const held = 1 - inK;
        n.position.set(carX + w.x + held * (w.rear ? 0.55 : -0.55), hubY + held * 0.02, w.side * (TRACK + held * 0.7));
        n.rotation.z = phase === 'release' ? spin.current : 0;
      }
      const g = guns.current[i];
      if (g) {
        g.position.set(w.x, wheelRadius(w.rear) + 0.05, w.side * (TRACK + 0.62 - gunIn * 0.33));
        (g.children[0] as THREE.Object3D).rotation.z = nut > 0 && nut < 1 ? t * 40 : 0;
      }
      const gl = gunGlow.current[i];
      if (gl) { gl.emissive.set(glow === 2 ? '#2bff7a' : '#ffb020'); gl.emissiveIntensity = glow ? 2 : 0; }
      const arm = gunArms.current[i];
      if (arm) arm.visible = handUp;
    });
  });

  const crewSuit = team, crewTrim = team2;
  return (
    <group>
      <PitBox team={team} team2={team2} />
      <ReleaseLight refMat={light} />
      <group ref={car}>
        <Car primary={team} secondary={team2} number={number} helmet={helmet} seg={seg} hideWheels />
      </group>
      {WHEELS.map((w, i) => (
        <group key={w.id}>
          <group ref={el => { oldW.current[i] = el; }}><Wheel rear={w.rear} side={w.side} compound={oldTyre} accent={team2} seg={seg} worn={1} /></group>
          <group ref={el => { newW.current[i] = el; }}><Wheel rear={w.rear} side={w.side} compound={newTyre} accent={team2} seg={seg} /></group>
          {/* gun operator kneels square to the hub; wheel-off behind, wheel-on in front */}
          <group position={[w.x, 0, w.side * (TRACK + 0.98)]} rotation={[0, w.side > 0 ? Math.PI : 0, 0]}>
            <Crew seg={seg} pose="kneel" suit={crewSuit} trim={crewTrim} hands={[0, 0.42, 0.42]} signalRef={el => { gunArms.current[i] = el; }} />
          </group>
          <group ref={el => { guns.current[i] = el; }} rotation={[0, w.side > 0 ? Math.PI : 0, 0]}>
            <group><Gun glow={el => { gunGlow.current[i] = el; }} /></group>
          </group>
          <group position={[w.x + (w.rear ? -0.7 : 0.7), 0, w.side * (TRACK + 1.0)]} rotation={[0, w.side > 0 ? Math.PI + (w.rear ? -0.5 : 0.5) : (w.rear ? 0.5 : -0.5), 0]}>
            <Crew seg={seg} pose="crouch" suit={crewSuit} trim={crewTrim} hands={[0, 0.5, 0.42]} />
          </group>
          <group position={[w.x + (w.rear ? 0.75 : -0.75), 0, w.side * (TRACK + 1.05)]} rotation={[0, w.side > 0 ? Math.PI + (w.rear ? 0.5 : -0.5) : (w.rear ? -0.5 : 0.5), 0]}>
            <Crew seg={seg} pose="crouch" suit={crewSuit} trim={crewTrim} hands={[0, 0.42, 0.5]} />
          </group>
        </group>
      ))}
      {/* front jack: operator ahead of the nose; rear jack behind the gearbox */}
      <group position={[2.75, 0, 0]}><Jack color={team2} refGroup={jackF} /></group>
      <group position={[3.95, 0, 0]} rotation={[0, -Math.PI / 2, 0]}><Crew seg={seg} pose="stand" suit={crewSuit} trim={crewTrim} hands={[0, 0.95, 0.5]} /></group>
      <group position={[-2.35, 0, 0]} rotation={[0, Math.PI, 0]}><Jack color={team2} refGroup={jackR} /></group>
      <group position={[-3.5, 0, 0]} rotation={[0, Math.PI / 2, 0]}><Crew seg={seg} pose="stand" suit={crewSuit} trim={crewTrim} hands={[0, 0.95, 0.5]} /></group>
      {/* stabilisers at the sidepods, release controller by the light */}
      {[1, -1].map(side => (
        <group key={side} position={[0.2, 0, side * 1.35]} rotation={[0, side > 0 ? Math.PI : 0, 0]}>
          <Crew seg={seg} pose="crouch" suit={crewSuit} trim={crewTrim} hands={[0, 0.55, 0.55]} />
        </group>
      ))}
      <group position={[2.2, 0, -2.55]} rotation={[0, 0.4, 0]}><Crew seg={seg} pose="stand" suit={crewSuit} trim={crewTrim} hands={[0, 1.1, 0.35]} /></group>
    </group>
  );
}

export const PIT_TIMING = { ARRIVE, RELEASE };
