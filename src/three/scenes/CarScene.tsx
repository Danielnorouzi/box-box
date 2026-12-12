import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Stage } from '../Stage';
import { Car } from '../Car';
import { useQuality } from '../quality';
import type { Helmet, TyreId } from '../../types';

function Turntable({ children, spin }: { children: React.ReactNode; spin: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (spin && g.current) g.current.rotation.y += dt * 0.22; });
  return <group ref={g} rotation={[0, -0.75, 0]}>{children}</group>;
}

const DIR = new THREE.Vector3(5.4, 2.1, 5.9).normalize();
const TARGET = new THREE.Vector3(0, 0.3, 0);
/**
 * Keeps the whole spinning car in frame on any canvas shape: the camera backs off along a fixed angle until
 * a circle the length of the car fits the narrower of the two fields of view.
 */
function FitCamera({ radius }: { radius: number }) {
  const { camera, size } = useThree();
  useFrame(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const v = THREE.MathUtils.degToRad(cam.fov) / 2;
    const h = Math.atan(Math.tan(v) * (size.width / Math.max(1, size.height)));
    const d = radius / Math.sin(Math.min(v, h));
    if (Math.abs(cam.position.length() - d) > 0.01) {
      cam.position.copy(DIR).multiplyScalar(d).add(TARGET);
      cam.lookAt(TARGET);
    }
  });
  return null;
}

export default function CarScene({ primary, secondary, number, helmet, tyre = 'medium', spin, className }: {
  primary: string; secondary: string; number: number; helmet: Helmet; tyre?: TyreId; spin: boolean; className?: string;
}) {
  const q = useQuality();
  return (
    <Stage camera={{ position: [5.4, 2.1, 5.9], fov: 28, target: [0, 0.3, 0] }} shadowScale={9} className={className} label="Your car">
      <FitCamera radius={3.05} />
      <Turntable spin={spin}><group position={[0.15, 0, 0]}><Car primary={primary} secondary={secondary} number={number} helmet={helmet} tyre={tyre} seg={q.seg} /></group></Turntable>
    </Stage>
  );
}
