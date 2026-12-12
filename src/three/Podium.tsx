import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DriverFigure } from './DriverFigure';
import type { Helmet } from '../types';
import { useQuality } from './quality';
import { numberDecal } from './textures';

export interface PodiumDriver { primary: string; secondary: string; number: number; helmet: Helmet; you: boolean }

const BLOCKS: { pos: 1 | 2 | 3; x: number; h: number }[] = [
  { pos: 2, x: -1.15, h: 0.55 }, { pos: 1, x: 0, h: 0.8 }, { pos: 3, x: 1.15, h: 0.4 },
];

/**
 * Champagne from the winner's bottle: elongated droplets that stretch along their velocity and fall under gravity,
 * plus a puff of foam at the mouth that swells and fades.
 */
function Champagne({ mouth, count, reduce }: { mouth: React.RefObject<THREE.Object3D | null>; count: number; reduce: boolean }) {
  const drops = useRef<THREE.InstancedMesh>(null);
  const foam = useRef<THREE.InstancedMesh>(null);
  const nFoam = Math.round(count * 0.35);
  const state = useMemo(() => Array.from({ length: count }, (_, i) => ({ t: -(i / count) * 1.4, v: new THREE.Vector3(), p: new THREE.Vector3() })), [count]);
  const fstate = useMemo(() => Array.from({ length: nFoam }, (_, i) => ({ t: -(i / nFoam) * 0.6, v: new THREE.Vector3(), p: new THREE.Vector3(), s: 1 })), [nFoam]);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), sc: new THREE.Vector3(), o: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), d: new THREE.Vector3() }), []);
  useFrame(({ clock }, dt) => {
    if (!drops.current || !foam.current || !mouth.current) return;
    const { m, q, sc, o, up, d } = tmp;
    mouth.current.getWorldPosition(o);
    const t = clock.getElapsedTime();
    const aim = Math.sin(t * 1.3) * 0.8; // the bottle sweeps across the podium
    state.forEach((p, i) => {
      p.t += reduce ? 0 : dt;
      if (p.t > 1.4) {
        p.t = 0.0001;
        p.p.copy(o);
        const spread = (Math.random() - 0.5) * 0.3;
        p.v.set(Math.sin(aim + spread) * 1.9, 2.6 + Math.random() * 0.9, Math.cos(aim + spread) * 1.2 + 0.5);
      }
      if (p.t <= 0) sc.setScalar(0);
      else {
        p.v.y -= 9.8 * dt * 0.55;
        p.p.addScaledVector(p.v, dt);
        const speed = p.v.length();
        q.setFromUnitVectors(up, d.copy(p.v).normalize());
        const r = (0.0035 + 0.003 * Math.min(1, p.t * 3)) * (0.6 + (i % 5) * 0.2);
        sc.set(r, r * (1.4 + Math.min(speed, 4) * 0.5), r);
      }
      m.compose(p.p, q, sc);
      drops.current!.setMatrixAt(i, m);
    });
    q.identity();
    fstate.forEach((f, i) => {
      f.t += reduce ? 0 : dt;
      if (f.t > 0.6) {
        f.t = 0.0001;
        f.p.copy(o);
        f.v.set(Math.sin(aim) * 0.5 + (Math.random() - 0.5) * 0.4, 0.5 + Math.random() * 0.5, 0.3 + (Math.random() - 0.5) * 0.4);
        f.s = 0.6 + Math.random() * 0.8;
      }
      if (f.t <= 0) sc.setScalar(0);
      else {
        f.p.addScaledVector(f.v, dt);
        f.v.multiplyScalar(0.94);
        const life = f.t / 0.6;
        sc.setScalar(f.s * (0.012 + 0.03 * Math.sqrt(life)) * (1 - life * 0.6));
      }
      m.compose(f.p, q, sc);
      foam.current!.setMatrixAt(i, m);
    });
    drops.current.instanceMatrix.needsUpdate = true;
    foam.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={drops} args={[undefined, undefined, count]}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshPhysicalMaterial color="#f3dc8c" roughness={0.04} metalness={0} clearcoat={1}
          emissive="#6e5418" emissiveIntensity={0.25} transparent opacity={0.7} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={foam} args={[undefined, undefined, nFoam]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#fffaf0" roughness={1} transparent opacity={0.6} depthWrite={false} />
      </instancedMesh>
    </>
  );
}

function Confetti({ count, reduce }: { count: number; reduce: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => Array.from({ length: count }, () => ({ x: (Math.random() - 0.5) * 6, z: (Math.random() - 0.5) * 3, s: 0.4 + Math.random() * 0.6, ph: Math.random() * 10, c: Math.random() })), [count]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const e = useMemo(() => new THREE.Euler(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const colors = useMemo(() => {
    const arr = new Float32Array(count * 3);
    const pal = ['#f4d27a', '#ffffff', '#ff5a5a', '#9fd2ff'].map(c => new THREE.Color(c));
    seeds.forEach((sd, i) => pal[Math.floor(sd.c * pal.length)].toArray(arr, i * 3));
    return arr;
  }, [count, seeds]);
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const t = reduce ? 2 : clock.getElapsedTime();
    seeds.forEach((sd, i) => {
      const y = 4.5 - ((t * sd.s * 0.8 + sd.ph) % 5);
      e.set(t * 2 * sd.s + sd.ph, t * 1.3 + sd.ph, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(sd.x + Math.sin(t + sd.ph) * 0.2, y, sd.z), q, new THREE.Vector3(0.05, 0.03, 0.003));
      mesh.current!.setMatrixAt(i, m);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]}>
      <boxGeometry args={[1, 1, 1]}>
        <instancedBufferAttribute attach="attributes-color" args={[colors, 3]} />
      </boxGeometry>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.4} metalness={0.3} />
    </instancedMesh>
  );
}

export function Podium({ drivers, reduce }: { drivers: [PodiumDriver, PodiumDriver, PodiumDriver]; reduce: boolean }) {
  const q = useQuality();
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock, camera }) => {
    if (reduce) return;
    const t = clock.getElapsedTime();
    camera.position.x = Math.sin(t * 0.15) * 1.2;
    camera.lookAt(0, 1.2, 0);
  });
  const mouth = useRef<THREE.Object3D>(null);
  return (
    <group ref={group}>
      {BLOCKS.map(b => {
        const d = drivers[b.pos - 1];
        return (
          <group key={b.pos} position={[b.x, 0, 0]}>
            <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.05, b.h, 0.9]} />
              <meshPhysicalMaterial color="#17191d" roughness={0.35} clearcoat={0.8} />
            </mesh>
            <mesh position={[0, b.h / 2, 0.452]}>
              <planeGeometry args={[0.42, 0.42]} />
              <meshStandardMaterial map={numberDecal(b.pos, '#f4f5f7', 'rgba(0,0,0,0)')} transparent />
            </mesh>
            <mesh position={[0, b.h + 0.005, 0]}>
              <boxGeometry args={[1.06, 0.01, 0.91]} />
              <meshStandardMaterial color={b.pos === 1 ? '#d9b45a' : b.pos === 2 ? '#c9ced6' : '#c07a45'} metalness={1} roughness={0.25} />
            </mesh>
            <group position={[0, b.h + 0.01, 0]} rotation={[0, b.pos === 2 ? 0.25 : b.pos === 3 ? -0.25 : 0, 0]}>
              <DriverFigure {...d} pose={b.pos === 1 ? 'fists' : b.pos === 2 ? 'clap' : 'wave'} idle={!reduce} seg={q.seg}
                footShadow bottleMouth={b.pos === 1 ? mouth : undefined} />
            </group>
          </group>
        );
      })}
      {/* rim light from behind and above: separates the suits from the dark backdrop */}
      {/* steep, so it catches shoulders and helmets without glaring off the metal podium tops toward the camera */}
      <directionalLight position={[-1, 6, -2.6]} intensity={1.8} color="#cfe0ff" />
      <directionalLight position={[1.4, 5, -2.4]} intensity={0.9} color="#ffe6c8" />
      <Champagne mouth={mouth} count={reduce ? 0 : Math.round(q.particles * 0.6)} reduce={reduce} />
      <Confetti count={reduce ? 0 : Math.round(q.particles * 0.5)} reduce={reduce} />
    </group>
  );
}
