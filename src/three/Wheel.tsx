import { useMemo } from 'react';
import * as THREE from 'three';
import { tyre } from './geom';
import { TYRES } from '../config/balance';
import type { TyreId } from '../types';

// Wheel layout, shared by the car and the pit stop. Units ≈ metres, +x forward.
export const FRONT_X = 1.75, REAR_X = -1.85, TRACK = 0.8;
export const WHEELS = [
  { id: 'FL', x: FRONT_X, side: 1, rear: false },
  { id: 'FR', x: FRONT_X, side: -1, rear: false },
  { id: 'RL', x: REAR_X, side: 1, rear: true },
  { id: 'RR', x: REAR_X, side: -1, rear: true },
] as const;
export type WheelId = typeof WHEELS[number]['id'];
export const wheelRadius = (rear: boolean) => (rear ? 0.37 : 0.36);

const geoCache = new Map<string, THREE.BufferGeometry>();
const tyreGeo = (rear: boolean, seg: number) => {
  const k = `${rear}:${seg}`;
  if (!geoCache.has(k)) geoCache.set(k, rear ? tyre(0.37, 0.4, 0.24, seg + 8) : tyre(0.36, 0.3, 0.24, seg + 8));
  return geoCache.get(k)!;
};

/**
 * One complete wheel: lathe-profiled tyre, compound band on both sidewalls (the colour coding real
 * tyres carry), a five-spoke rim and the single centre-lock nut the wheel gun spins.
 * `spin` rotates the wheel about its axle; `nutSpin` turns only the nut (for the gun).
 */
export function Wheel({ rear, side, compound, accent, seg = 40, spin = 0, nutSpin = 0, worn = 0 }: {
  rear: boolean; side: number; compound: TyreId; accent: string; seg?: number; spin?: number; nutSpin?: number; worn?: number;
}) {
  const r = wheelRadius(rear);
  const w = rear ? 0.4 : 0.3;
  const band = TYRES[compound].color;
  const spokes = useMemo(() => [0, 1, 2, 3, 4].map(i => (i / 5) * Math.PI * 2), []);
  return (
    <group rotation={[0, 0, spin]}>
      <mesh geometry={tyreGeo(rear, seg)} castShadow receiveShadow>
        <meshStandardMaterial color={worn > 0.5 ? '#18181a' : '#121214'} roughness={0.9 - worn * 0.15} metalness={0} />
      </mesh>
      {[1, -1].map(face => (
        <group key={face} position={[0, 0, face * (w / 2 - 0.01)]}>
          <mesh>
            <torusGeometry args={[r * 0.8, 0.013, 6, 48]} />
            <meshStandardMaterial color={band} roughness={0.45} emissive={band} emissiveIntensity={0.08} />
          </mesh>
          {/* three short sidewall dashes, read as the compound marking from a distance */}
          {[0.4, 2.5, 4.6].map(a => (
            <mesh key={a} position={[Math.cos(a) * r * 0.89, Math.sin(a) * r * 0.89, face * 0.002]} rotation={[0, 0, a + Math.PI / 2]}>
              <boxGeometry args={[0.07, 0.012, 0.004]} />
              <meshStandardMaterial color="#e9eaec" roughness={0.6} />
            </mesh>
          ))}
        </group>
      ))}
      {/* rim barrel */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.235, 0.235, w * 0.86, 32, 1, true]} />
        <meshStandardMaterial color="#25282e" metalness={0.85} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      {/* outer face: spokes, hub, nut */}
      <group position={[0, 0, side * (w / 2 - 0.035)]}>
        {spokes.map(a => (
          <mesh key={a} rotation={[0, 0, a]} position={[Math.cos(a) * 0.115, Math.sin(a) * 0.115, 0]}>
            <boxGeometry args={[0.2, 0.035, 0.02]} />
            <meshStandardMaterial color="#3a3e46" metalness={0.9} roughness={0.28} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.04, 24]} />
          <meshStandardMaterial color={accent} metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh rotation={[Math.PI / 2, nutSpin, 0]} position={[0, 0, side * 0.03]}>
          <cylinderGeometry args={[0.042, 0.042, 0.04, 6]} />
          <meshStandardMaterial color="#c7ccd4" metalness={1} roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}
