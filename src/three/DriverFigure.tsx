import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { loft } from './geom';
import { helmetMap, suitMap } from './textures';
import type { Helmet } from '../types';

interface Props {
  primary: string;
  secondary: string;
  number: number;
  helmet: Helmet;
  pose?: 'stand' | 'celebrate' | 'spray';
  idle?: boolean;
  seg?: number;
}

const DARK = '#15171c'; // boots, palms, HANS
const GRIP = '#2a2d34'; // silicone grip patches
const SOLE = '#0b0c0f';

/**
 * A stylised driver, about 5½ helmets tall: race suit and helmet in team colours with the race number.
 * No face and no likeness; every driver shares the build, only colours and numbers change.
 * Proportions and kit details: docs/design/research-brief.md.
 * Faces +z. Feet at y = 0, about 1.82 units tall. `seg` comes from the quality tier: the silhouette is
 * the same on phones, only the segment counts drop.
 */
export function DriverFigure({ primary, secondary, number, helmet, pose = 'stand', idle = true, seg = 32 }: Props) {
  const root = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const hi = seg >= 32;
  const rs = hi ? 16 : 12; // radial segments for limbs (fewer than 12 shows saw-tooth joins)
  const cs = hi ? 6 : 4; // capsule cap segments
  const sm = hi ? 4 : 2; // rounded-box smoothness

  const torsoGeo = useMemo(() => {
    // x = height, w = depth, h = half-width (after standing it up)
    const g = loft([
      { x: 0.86, y: 0, w: 0.118, h: 0.165, n: 2.6 }, // hips
      { x: 1.02, y: 0, w: 0.112, h: 0.152, n: 2.6 }, // waist
      { x: 1.22, y: 0, w: 0.135, h: 0.2, n: 2.8 }, // chest
      { x: 1.36, y: 0, w: 0.128, h: 0.25, n: 3.6 }, // shoulders
      { x: 1.45, y: 0, w: 0.098, h: 0.17, n: 2.6 },
      { x: 1.52, y: 0, w: 0.058, h: 0.058, n: 2 }, // neck
    ], seg, 4, Math.PI);
    g.rotateZ(Math.PI / 2); // loft runs along x; stand it up
    // phase π puts the suit map's centre (chest number) at +z, the front
    return g;
  }, [seg]);
  const suit = useMemo(() => suitMap(primary, secondary, number), [primary, secondary, number]);
  const helmetTex = useMemo(() => helmetMap(helmet, number), [helmet, number]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (idle && root.current) {
      root.current.rotation.y = Math.sin(t * 0.6) * 0.06;
      root.current.position.y = Math.sin(t * 1.6) * 0.004;
    }
    if (pose === 'celebrate' && armL.current && armR.current) {
      armL.current.rotation.z = -2.5 - Math.sin(t * 5) * 0.15;
      armR.current.rotation.z = 2.5 + Math.sin(t * 5 + 1) * 0.15;
    }
  });

  const suitMat = <meshStandardMaterial color={primary} roughness={0.72} metalness={0.04} />;
  const trimMat = <meshStandardMaterial color={secondary} roughness={0.68} metalness={0.04} />;
  const darkMat = <meshStandardMaterial color={DARK} roughness={0.55} />;
  const gripMat = <meshStandardMaterial color={GRIP} roughness={0.9} />;
  const armRot = pose === 'stand' ? 0.1 : pose === 'spray' ? 1.7 : 2.5;
  const elbow = pose === 'stand' ? -0.32 : pose === 'spray' ? -0.5 : -0.12; // negative bends the forearm forward

  return (
    <group ref={root}>
      {/* boots: slim racing boots with a thin sole and a tall ankle collar in the second colour */}
      {[-1, 1].map(side => (
        <group key={side} position={[side * 0.1, 0, 0.025]} rotation={[0, side * 0.06, 0]}>
          {/* sole tucked under the upper, same rounded footprint, so it shows as a thin dark line */}
          <RoundedBox args={[0.078, 0.016, 0.2]} radius={0.007} smoothness={sm} position={[0, 0.008, 0.035]} castShadow><meshStandardMaterial color={SOLE} roughness={0.9} /></RoundedBox>
          <RoundedBox args={[0.092, 0.08, 0.232]} radius={0.034} smoothness={sm} position={[0, 0.054, 0.035]} castShadow>{darkMat}</RoundedBox>
          <mesh position={[0, 0.13, -0.02]} castShadow>
            <cylinderGeometry args={[0.083, 0.072, 0.09, rs]} />
            {trimMat}
          </mesh>
        </group>
      ))}
      {/* legs: shin, knee, thigh */}
      {[-1, 1].map(side => (
        <group key={side}>
          <mesh position={[side * 0.1, 0.34, 0]} castShadow><capsuleGeometry args={[0.075, 0.34, cs, rs]} />{suitMat}</mesh>
          <mesh position={[side * 0.097, 0.7, 0]} castShadow><capsuleGeometry args={[0.084, 0.34, cs, rs]} />{suitMat}</mesh>
        </group>
      ))}
      {/* pelvis: a flattened capsule bridging the legs and the torso */}
      <mesh position={[0, 0.88, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.74]} castShadow><capsuleGeometry args={[0.1, 0.13, cs, rs]} />{suitMat}</mesh>
      {/* torso */}
      <mesh geometry={torsoGeo} castShadow>
        <meshStandardMaterial map={suit} roughness={0.72} metalness={0.04} />
      </mesh>
      {/* epaulettes (on a real suit, rescue handles) */}
      {[-1, 1].map(side => (
        <RoundedBox key={side} args={[0.13, 0.02, 0.07]} radius={0.008} smoothness={sm} position={[side * 0.19, 1.425, 0]} rotation={[0, 0, side * -0.32]}>{trimMat}</RoundedBox>
      ))}
      {/* arms, pivoting at the shoulders, bending at the elbow */}
      {([[-1, armL], [1, armR]] as const).map(([side, ref]) => (
        <group key={side} ref={ref} position={[side * 0.285, 1.385, -0.005]} rotation={[0, 0, side * armRot]}>
          <mesh position={[0, -0.02, 0]}><sphereGeometry args={[0.07, rs, Math.round(rs * 0.75)]} />{suitMat}</mesh>
          <mesh position={[0, -0.155, 0]} castShadow><capsuleGeometry args={[0.06, 0.2, cs, rs]} />{suitMat}</mesh>
          <mesh position={[0, -0.3, 0]}><sphereGeometry args={[0.054, rs, Math.round(rs * 0.75)]} />{suitMat}</mesh>
          <group position={[0, -0.3, 0]} rotation={[elbow, 0, 0]}>
            <mesh position={[0, -0.12, 0]} castShadow><capsuleGeometry args={[0.052, 0.19, cs, rs]} />{suitMat}</mesh>
            <Glove side={side} trim={trimMat} dark={darkMat} grip={gripMat} rs={rs} sm={sm} />
          </group>
        </group>
      ))}
      {/* HANS collar */}
      <mesh position={[0, 1.49, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.105, 0.032, hi ? 10 : 6, hi ? 28 : 16, Math.PI * 1.4]} />
        {darkMat}
      </mesh>
      {/* helmet: shell, visor, top spoiler */}
      <group position={[0, 1.655, 0.005]}>
        <mesh castShadow>
          <sphereGeometry args={[0.168, seg, Math.round(seg * 0.75)]} />
          <meshPhysicalMaterial map={helmetTex} roughness={0.22} clearcoat={1} clearcoatRoughness={0.04} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.172, seg, 12, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.36, Math.PI * 0.22]} />
          <meshPhysicalMaterial color="#0a0c11" roughness={0.04} metalness={0.7} clearcoat={1} />
        </mesh>
        <mesh position={[0, 0.165, -0.02]} rotation={[0.12, 0, 0]}>
          <boxGeometry args={[0.03, 0.012, 0.13]} />
          {darkMat}
        </mesh>
      </group>
    </group>
  );
}

/**
 * A racing glove in forearm space (hand hangs along -y, palm faces the body along -side·x):
 * flared gauntlet cuff in the trim colour, dark hand with a silicone grip patch, pre-curved fingers as one block, thumb.
 */
function Glove({ side, trim, dark, grip, rs, sm }: { side: number; trim: React.ReactNode; dark: React.ReactNode; grip: React.ReactNode; rs: number; sm: number }) {
  return (
    <group position={[0, -0.25, 0]} scale={1.12}>
      {/* gauntlet cuff, wider toward the elbow */}
      <mesh position={[0, 0.005, 0]} castShadow>
        <cylinderGeometry args={[0.066, 0.052, 0.07, rs]} />
        {trim}
      </mesh>
      {/* back of hand */}
      <RoundedBox args={[0.054, 0.1, 0.092]} radius={0.024} smoothness={sm} position={[0, -0.07, 0.004]} castShadow>{dark}</RoundedBox>
      {/* grip patch on the palm side */}
      <RoundedBox args={[0.006, 0.07, 0.068]} radius={0.003} smoothness={1} position={[-side * 0.026, -0.075, 0.004]}>{grip}</RoundedBox>
      {/* fingers, pre-curved toward the palm, overlapping the hand so it reads as one mitten */}
      <group position={[0, -0.098, 0.004]} rotation={[0, 0, side * 0.2]}>
        <RoundedBox args={[0.05, 0.072, 0.09]} radius={0.024} smoothness={sm} position={[0, -0.02, 0]} castShadow>{dark}</RoundedBox>
      </group>
      {/* thumb lies along the front of the palm */}
      <mesh position={[-side * 0.01, -0.068, 0.05]} rotation={[0.22, 0, side * 0.18]} castShadow>
        <capsuleGeometry args={[0.018, 0.04, 3, Math.max(6, rs - 6)]} />
        {dark}
      </mesh>
    </group>
  );
}
