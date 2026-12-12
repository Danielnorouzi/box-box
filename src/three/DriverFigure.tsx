import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { helmetMap } from './textures';
import type { Helmet } from '../types';
import fullUrl from '../assets/models/driver.glb?url';
import liteUrl from '../assets/models/driver-lite.glb?url';

interface Props {
  primary: string;
  secondary: string;
  number: number;
  helmet: Helmet;
  pose?: Pose;
  idle?: boolean;
  seg?: number;
  /** Put a champagne bottle in the right hand; the object is placed at its mouth for the spray. */
  bottleMouth?: React.RefObject<THREE.Object3D | null>;
  /** A soft shadow under the feet, for figures that stand above the stage floor (the podium). */
  footShadow?: boolean;
  /** Pit crew: no race number and no HANS device. */
  crew?: boolean;
  /** Crew poses: where both hands reach, in the figure's own space (feet at y = 0, facing +z); hands sit 0.24 apart. */
  reach?: THREE.Vector3Tuple;
  /** Crew poses: while this object is visible, the right arm goes straight up (the gunner's "done" signal). */
  signal?: React.RefObject<THREE.Object3D | null>;
}

export type Pose = 'stand' | 'celebrate' | 'spray' | 'fists' | 'clap' | 'wave' | 'kneel' | 'crouch' | 'work';

const DARK = '#15171c';
const BALACLAVA = '#1d1f24';

/**
 * A realistic, generic driver: a MakeHuman body (CC0, built by scripts/driver/build_driver.py) in a race suit,
 * gloves and boots tinted from the driver's colours, with the helmet from the helmet designer on the head bone.
 * The body is set to average sliders, so it is nobody in particular, and the helmet always covers the head.
 * Faces +z. Feet at y = 0, about 1.8 units tall. `seg` comes from the quality tier: phones load a simplified mesh.
 */
export function DriverFigure(props: Props) {
  return (
    <Suspense fallback={null}>
      <Driver {...props} />
    </Suspense>
  );
}

function Driver({ primary, secondary, number, helmet, pose = 'stand', idle = true, seg = 32, bottleMouth, footShadow = true, crew = false, reach, signal }: Props) {
  const hi = seg >= 32;
  const gltf = useGLTF(hi ? fullUrl : liteUrl, false, true);
  const root = useRef<THREE.Group>(null);
  const shadows = useRef<(THREE.Mesh | null)[]>([]);
  const posed = useRef('');

  // One clone per figure so each driver poses on its own skeleton.
  const { scene, bones, anchor, neck, handR, wristL, wristR } = useMemo(() => {
    const scene = cloneSkinned(gltf.scene) as THREE.Group;
    scene.updateMatrixWorld(true);
    const bones: Record<string, THREE.Bone> = {};
    scene.traverse(o => { if ((o as THREE.Bone).isBone) bones[o.name] = o as THREE.Bone; });
    // Helmet anchor: on the head bone, upright in world space at rest, centred on the skull.
    const head = bones.head;
    const anchor = new THREE.Group();
    const hp = head.getWorldPosition(new THREE.Vector3());
    head.worldToLocal(anchor.position.copy(hp.add(new THREE.Vector3(0, 0.105, 0.012))));
    anchor.quaternion.copy(head.getWorldQuaternion(new THREE.Quaternion()).invert());
    head.add(anchor);
    const upright = (bone: THREE.Bone, offset: THREE.Vector3) => {
      const g = new THREE.Group();
      bone.worldToLocal(g.position.copy(bone.getWorldPosition(new THREE.Vector3()).add(offset)));
      g.quaternion.copy(bone.getWorldQuaternion(new THREE.Quaternion()).invert());
      bone.add(g);
      return g;
    };
    const neck = upright(bones.neck_01, new THREE.Vector3(0, 0.0, 0.005));
    const handR = new THREE.Group();
    bones.hand_r.add(handR);
    // Wrist anchors for the gauntlet cuffs. The rig's wrist joint sits off the middle of the arm, so centre and size
    // each cuff on the mesh's own cross-section a little up the forearm, in hand-bone space (y toward the fingers).
    const rest = new THREE.Vector3();
    const verts: THREE.Vector3[] = [];
    scene.traverse(o => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      for (let i = 0; i < m.geometry.attributes.position.count; i++) verts.push(m.getVertexPosition(i, rest).applyMatrix4(m.matrixWorld).clone());
    });
    const wrist = (bone: THREE.Bone) => {
      const g = new THREE.Group();
      const local = verts.map(v => bone.worldToLocal(v.clone())).filter(v => Math.abs(v.y + 0.015) < 0.008 && Math.hypot(v.x, v.z) < 0.08);
      const c = local.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(Math.max(1, local.length));
      const rx = Math.max(0.02, ...local.map(v => Math.abs(v.x - c.x)));
      const rz = Math.max(0.015, ...local.map(v => Math.abs(v.z - c.z)));
      g.position.set(c.x, 0, c.z);
      g.scale.set(rx / 0.036, 1, rz / 0.036).divide(bone.getWorldScale(new THREE.Vector3()));
      bone.add(g);
      return g;
    };
    const wristL = wrist(bones.hand_l), wristR = wrist(bones.hand_r);
    // Suit projection uses rest-pose positions in the model's own space, so it doesn't depend on where the figure stands.
    const p = new THREE.Vector3();
    // the suit artwork is laid out for a body whose collar is at 1.52 m; scale heights to this body
    const k = 1.52 / bones.neck_01.getWorldPosition(new THREE.Vector3()).y;
    scene.traverse(o => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh || (m.material as THREE.Material).name !== 'suit') return;
      const pos = m.geometry.attributes.position;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld); // skinned rest pose, in the model's space
        const front = p.z >= 0;
        const u = THREE.MathUtils.clamp((front ? p.x : -p.x) / 0.62 + 0.5, 0, 1);
        uv[i * 2] = front ? u * 0.5 : 0.5 + u * 0.5;
        uv[i * 2 + 1] = (p.y * k) / 1.8;
      }
      m.geometry = m.geometry.clone();
      m.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    });
    return { scene, bones, anchor, neck, handR, wristL, wristR };
  }, [gltf.scene]);

  const suitTex = useMemo(() => suitMap(primary, secondary, crew ? 0 : number), [primary, secondary, number, crew]);
  const folds = useMemo(() => foldMap(), []);
  const helmetTex = useMemo(() => helmetMap(helmet, crew ? 0 : number), [helmet, number, crew]);

  // Materials: the suit gets a texture projected front and back from the rest pose (see suitMap); the rest are tints.
  useLayoutEffect(() => {
    scene.traverse(o => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      m.castShadow = true;
      m.frustumCulled = false; // skinned bounds don't follow poses
      const name = (m.material as THREE.Material).name;
      const old = m.material as THREE.Material;
      if (name === 'suit') m.material = new THREE.MeshStandardMaterial({ name, map: suitTex, bumpMap: folds, bumpScale: 1.5, roughness: 0.78, metalness: 0.02 });
      else if (name === 'glove') m.material = new THREE.MeshStandardMaterial({ name, color: secondary, roughness: 0.6 });
      else if (name === 'boot') m.material = new THREE.MeshStandardMaterial({ name, color: DARK, roughness: 0.45 });
      else m.material = new THREE.MeshStandardMaterial({ name, color: BALACLAVA, roughness: 0.85 });
      if (old !== m.material && !(gltf.materials as Record<string, THREE.Material>)[old.name]) old.dispose();
    });
  }, [scene, suitTex, folds, secondary]);

  const rest = useMemo(() => {
    const r: Record<string, THREE.Quaternion> = {};
    for (const [k, b] of Object.entries(bones)) r[k] = b.quaternion.clone();
    return r;
  }, [bones]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (idle && root.current) {
      root.current.rotation.y = Math.sin(t * 0.6) * 0.05;
      root.current.position.y = Math.sin(t * 1.6) * 0.003;
    }
    if (CREW_POSES.has(pose)) {
      const key = `${pose}|${reach?.join()}|${signal?.current?.visible ? 1 : 0}`;
      if (posed.current !== key) { posed.current = key; applyCrewPose(bones, rest, pose, scene, reach ?? [0, 0.9, 0.45], !!signal?.current?.visible); }
    } else applyPose(bones, rest, pose, idle ? t : 0, scene);
    // contact shadows follow the boots
    for (const [i, k] of (['foot_l', 'foot_r'] as const).entries()) {
      const m = shadows.current[i];
      if (!m || !root.current) continue;
      root.current.worldToLocal(bones[k].getWorldPosition(m.position));
      m.position.y = 0.016;
      m.position.z += 0.05;
    }
  });

  return (
    <group ref={root}>
      <primitive object={scene} />
      {createPortal(<HelmetShell tex={helmetTex} seg={seg} />, anchor)}
      {createPortal(<Collar primary={primary} secondary={secondary} seg={seg} hans={!crew} />, neck)}
      {createPortal(<Cuff color={secondary} seg={seg} />, wristL)}
      {createPortal(<Cuff color={secondary} seg={seg} />, wristR)}
      {bottleMouth && createPortal(<Bottle mouth={bottleMouth} />, handR)}
      {footShadow && <FootShadow refs={shadows} />}
    </group>
  );
}

function HelmetShell({ tex, seg }: { tex: THREE.Texture; seg: number }) {
  const visor = useMemo(() => visorMask(), []);
  return (
    <group scale={[0.9, 0.99, 0.93]} position={[0, -0.05, 0.006]}>
      <mesh castShadow>
        <sphereGeometry args={[0.152, seg, Math.round(seg * 0.75)]} />
        <meshPhysicalMaterial map={tex} roughness={0.22} clearcoat={1} clearcoatRoughness={0.04} />
      </mesh>
      {/* visor: a curved, tinted, mirror-glossy shell cut to a real visor outline; it reflects the studio */}
      <mesh scale={[1, 1, 1.02]}>
        <sphereGeometry args={[0.1555, seg + 8, seg]} />
        <meshPhysicalMaterial color="#0b1018" alphaMap={visor} transparent alphaTest={0.02} roughness={0.04} metalness={0.55}
          clearcoat={1} clearcoatRoughness={0.02} envMapIntensity={2.6} iridescence={0.55} iridescenceIOR={1.6}
          iridescenceThicknessRange={[180, 520]} />
      </mesh>
      {/* reflection streaks: a bright slanted highlight across the visor, like a studio softbox */}
      <group rotation={[0, 0, -0.42]} scale={[1, 1, 1.02]}>
        <mesh>
          <sphereGeometry args={[0.1575, 12, 4, Math.PI / 2 - 0.62, 0.16, 1.28, 0.3]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.1575, 8, 4, Math.PI / 2 - 0.41, 0.05, 1.3, 0.26]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>
      <mesh position={[0, 0.15, -0.01]} rotation={[0.12, 0, 0]}>
        <boxGeometry args={[0.028, 0.011, 0.12]} />
        <meshStandardMaterial color={DARK} roughness={0.55} />
      </mesh>
    </group>
  );
}

/** High fireproof collar in suit colours, with the HANS device sitting on the shoulders over it. */
function Collar({ primary, secondary, seg, hans = true }: { primary: string; secondary: string; seg: number; hans?: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.064, 0.082, 0.115, seg, 1, true]} />
        <meshStandardMaterial color={primary} roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.107, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.064, 0.007, 6, seg]} />
        <meshStandardMaterial color={secondary} roughness={0.7} />
      </mesh>
      {hans && <mesh position={[0, 0.0, -0.025]} rotation={[Math.PI / 2 - 0.2, 0, 0]}>
        <torusGeometry args={[0.105, 0.026, 8, 24, Math.PI * 1.3]} />
        <meshStandardMaterial color={DARK} roughness={0.5} />
      </mesh>}
    </group>
  );
}

/** Glove gauntlet: a flared cuff over the suit sleeve with a darker strap, like a racing glove's wrist closure. */
function Cuff({ color, seg }: { color: string; seg: number }) {
  const n = Math.max(12, Math.round(seg * 0.6));
  return (
    <group position={[0, -0.022, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.041, 0.048, 0.07, n, 1, true]} />
        <meshStandardMaterial color={color} roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.006, 0]}>
        <cylinderGeometry args={[0.0445, 0.0465, 0.016, n, 1, true]} />
        <meshStandardMaterial color={DARK} roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** A champagne bottle in the right fist, neck pointing away from the palm. */
function Bottle({ mouth }: { mouth: React.RefObject<THREE.Object3D | null> }) {
  const geo = useMemo(() => new THREE.LatheGeometry([
    [0, 0], [0.036, 0], [0.038, 0.01], [0.038, 0.15], [0.03, 0.19], [0.014, 0.23], [0.014, 0.29], [0.016, 0.3], [0, 0.3],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 20), []);
  return (
    <group position={[0, 0.06, 0.03]} rotation={[0.4, 0, 0]}>
      <mesh geometry={geo} position={[0, -0.12, 0]} castShadow>
        <meshPhysicalMaterial color="#123b26" roughness={0.08} metalness={0.1} clearcoat={1} transparent opacity={0.92} />
      </mesh>
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.0165, 0.0165, 0.07, 14]} />
        <meshStandardMaterial color="#d9b45a" metalness={1} roughness={0.3} />
      </mesh>
      <group ref={o => { mouth.current = o; }} position={[0, 0.18, 0]} />
    </group>
  );
}

function FootShadow({ refs }: { refs: React.RefObject<(THREE.Mesh | null)[]> }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    r.addColorStop(0, 'rgba(0,0,0,0.75)'); r.addColorStop(0.5, 'rgba(0,0,0,0.35)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  // drawn after the floor and pulled toward the camera so it never sinks into the podium top
  const mat = <meshBasicMaterial map={tex} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />;
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0.03]} scale={[0.7, 0.45, 1]} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
        {mat}
      </mesh>
      {[0, 1].map(i => (
        <mesh key={i} ref={m => { refs.current[i] = m; }} rotation={[-Math.PI / 2, 0, 0]} scale={[0.17, 0.3, 1]} renderOrder={3}>
          <planeGeometry args={[1, 1]} />
          {mat}
        </mesh>
      ))}
    </>
  );
}

// ---- posing ----------------------------------------------------------------------------------------------

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vd = new THREE.Vector3();

/** The figure's own orientation: pose directions are given facing +z with the model's left at +x. */
const frame = new THREE.Quaternion();
/** Rotate `bone` so the direction from it to `child` points along `dir`, in the figure's own frame. */
function aim(bone: THREE.Bone, child: THREE.Bone, dir: THREE.Vector3) {
  aimW(bone, child, dir.applyQuaternion(frame));
}

/** Rotate a bone by `angle` about an axis given in the figure's own frame. */
function turn(bone: THREE.Bone, axis: THREE.Vector3, angle: number) {
  bone.updateMatrixWorld(true);
  qa.setFromAxisAngle(axis.applyQuaternion(frame).normalize(), angle);
  bone.getWorldQuaternion(qb).premultiply(qa);
  (bone.parent as THREE.Object3D).getWorldQuaternion(qc).invert();
  bone.quaternion.copy(qc.multiply(qb));
  bone.updateMatrixWorld(true);
}

/** Rotate `bone` so the direction from it to `child` points along `dir` (world space). */
function aimW(bone: THREE.Bone, child: THREE.Bone, dir: THREE.Vector3) {
  bone.updateMatrixWorld(true);
  const from = vb.copy(child.getWorldPosition(va)).sub(bone.getWorldPosition(vd)).normalize();
  qa.setFromUnitVectors(from, vd.copy(dir).normalize());
  bone.getWorldQuaternion(qb);
  qb.premultiply(qa);
  (bone.parent as THREE.Object3D).getWorldQuaternion(qc).invert();
  bone.quaternion.copy(qc.multiply(qb));
  bone.updateMatrixWorld(true);
}

/** Roll `bone` about its own length (towards `child`) by `angle`, in world terms. */
function twist(bone: THREE.Bone, child: THREE.Bone, angle: number) {
  const axis = vb.copy(child.getWorldPosition(va)).sub(bone.getWorldPosition(vd)).normalize();
  qa.setFromAxisAngle(axis, angle);
  bone.getWorldQuaternion(qb).premultiply(qa);
  (bone.parent as THREE.Object3D).getWorldQuaternion(qc).invert();
  bone.quaternion.copy(qc.multiply(qb));
  bone.updateMatrixWorld(true);
}

const FINGERS = ['index', 'middle', 'ring', 'pinky'];
const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Curl the fingers: 0 is open, 1 a fist. Thumb follows at half strength. */
const vf = new THREE.Vector3(), vm = new THREE.Vector3();
function hand(b: Record<string, THREE.Bone>, s: 'l' | 'r', curl: number) {
  // close the rest pose's splayed fingers: each knuckle leans most of the way toward the middle finger
  const m1 = b[`middle_01_${s}`], m2 = b[`middle_02_${s}`];
  if (m1 && m2) {
    m1.updateMatrixWorld(true);
    m2.getWorldPosition(vm).sub(m1.getWorldPosition(vf)).normalize();
    for (const f of ['index', 'ring', 'pinky']) {
      const f1 = b[`${f}_01_${s}`], f2 = b[`${f}_02_${s}`];
      if (!f1 || !f2) continue;
      f2.getWorldPosition(vf).sub(f1.getWorldPosition(va)).normalize();
      aimW(f1, f2, vf.lerp(vm, 0.75));
    }
  }
  for (const f of FINGERS) {
    b[`${f}_01_${s}`]?.rotateX(curl * 0.9);
    b[`${f}_02_${s}`]?.rotateX(curl * 1.35);
    b[`${f}_03_${s}`]?.rotateX(curl * 0.9);
  }
  b[`thumb_02_${s}`]?.rotateX(curl * 0.5);
  b[`thumb_03_${s}`]?.rotateX(curl * 0.6);
}

const footRest = { l: new THREE.Vector3(), r: new THREE.Vector3() };
const vg = new THREE.Vector3();
/** Lowest of the foot and toe joints, in world y: used to keep the boots on the floor after posing. */
function footFloor(b: Record<string, THREE.Bone>) {
  let y = Infinity;
  for (const k of ['foot_l', 'foot_r', 'ball_l', 'ball_r']) y = Math.min(y, b[k].getWorldPosition(vg).y);
  return y;
}

/** Which leg carries the weight in each pose (1 = the model's left). */
const WEIGHT: Record<string, number> = { fists: -1, celebrate: -1, clap: 1, wave: -1, spray: 1, stand: 1 };

function applyPose(b: Record<string, THREE.Bone>, rest: Record<string, THREE.Quaternion>, pose: Props['pose'], t: number, scene: THREE.Object3D) {
  scene.position.y = 0;
  for (const k in rest) b[k].quaternion.copy(rest[k]);
  scene.updateMatrixWorld(true);
  (scene.parent ?? scene).getWorldQuaternion(frame);
  const floor0 = footFloor(b);
  for (const s of ['l', 'r'] as const) b[`ball_${s}`].getWorldPosition(footRest[s]).sub(b[`foot_${s}`].getWorldPosition(vg));

  // Relaxed contrapposto: weight on one leg, that hip a little higher, shoulders turned against the hips,
  // the free leg out wider with a softer knee, and a slow sway so nobody stands like a mannequin.
  const w = WEIGHT[pose ?? 'stand'] ?? 1;
  const sway = Math.sin(t * 0.9) * 0.012;
  turn(b.pelvis, dir(0, 0, 1), w * (0.055 + sway));
  turn(b.pelvis, dir(0, 1, 0), w * 0.07);
  turn(b.spine_01, dir(0, 0, 1), -w * 0.035);
  turn(b.spine_02, dir(0, 0, 1), -w * 0.02);
  turn(b.spine_03, dir(0, 1, 0), -w * (0.1 + sway));
  turn(b.neck_01, dir(0, 1, 0), w * 0.05);
  for (const s of ['l', 'r'] as const) {
    const side = s === 'l' ? 1 : -1;
    const thigh = b[`thigh_${s}`], calf = b[`calf_${s}`], foot = b[`foot_${s}`], ball = b[`ball_${s}`];
    if (side === w) { // standing leg: under the body, knee just off locked
      aim(thigh, calf, dir(side * 0.03, -1, 0.07));
      aim(calf, foot, dir(side * 0.03, -1, -0.03));
    } else { // free leg: out to the side, knee bent and forward
      aim(thigh, calf, dir(side * 0.2, -1, 0.17));
      aim(calf, foot, dir(side * 0.13, -1, -0.1));
    }
    // feet stay flat on the floor; the free foot turns out a little
    aimW(foot, ball, vg.copy(footRest[s]).applyAxisAngle(va.set(0, 1, 0).applyQuaternion(frame), side === w ? side * 0.08 : side * 0.3));
  }
  for (const s of ['l', 'r'] as const) {
    const side = s === 'l' ? 1 : -1; // the model's left is +x (it faces +z)
    const up = b[`upperarm_${s}`], low = b[`lowerarm_${s}`], hd = b[`hand_${s}`];
    let curl = 0.32;
    if (pose === 'fists' || pose === 'celebrate') {
      const pump = pose === 'fists' ? Math.max(0, Math.sin(t * 3.2 + (s === 'l' ? 0 : 0.6))) * 0.18 : Math.sin(t * 5 + (s === 'l' ? 0 : 1)) * 0.12;
      aim(up, low, dir(side * (0.5 - pump * 0.5), 1, 0.12));
      aim(low, hd, dir(side * (0.12 + pump), 1, 0.1));
      twist(low, hd, side * -0.6);
      curl = pose === 'fists' ? 1 : 0.7;
    } else if (pose === 'clap') {
      // a clear clap: palms face each other in front of the chest and never cross; the beat opens them wide
      const open = 0.06 + Math.abs(Math.sin(t * 4.5)) * 0.24;
      aim(up, low, dir(side * 0.18, -0.8, 0.5));
      aim(low, hd, dir(-side * (0.42 - open), 0.35, 0.85));
      twist(low, hd, side * 2.7);
      curl = 0.06;
    } else if (pose === 'wave' && s === 'r') {
      const w = Math.sin(t * 4.2) * 0.32;
      aim(up, low, dir(side * 0.85, 0.55, 0.15));
      aim(low, hd, dir(side * 0.1 + w, 1, 0.1));
      twist(low, hd, side * -1.3);
      curl = 0.22;
    } else if (pose === 'wave') { // the other hand hangs loose
      aim(up, low, dir(side * 0.13, -1, -0.02));
      aim(low, hd, dir(side * 0.05, -1, 0.2));
      twist(low, hd, side * 1.1);
      curl = 0.14;
    } else if (pose === 'spray') {
      aim(up, low, dir(side * 0.3, 0.45, 0.85));
      aim(low, hd, dir(side * 0.05, 0.75, 0.6));
      curl = 0.95;
    } else {
      aim(up, low, dir(side * 0.1, -1, 0.02));
      aim(low, hd, dir(side * 0.04, -1, 0.26)); // a slight elbow bend
      twist(low, hd, side * 0.9); // palms in toward the legs
      curl = 0.2;
    }
    hand(b, s, curl);
  }
  // put the lower boot back on the floor
  scene.updateMatrixWorld(true);
  const sy = (scene.parent ?? scene).getWorldScale(vg).y || 1;
  scene.position.y = (floor0 - footFloor(b)) / sy;
}

// ---- pit crew poses ----------------------------------------------------------------------------------------

const CREW_POSES = new Set<Pose>(['kneel', 'crouch', 'work']);
const vS = new THREE.Vector3(), vT = new THREE.Vector3(), vE = new THREE.Vector3(), vP = new THREE.Vector3(), vQ = new THREE.Vector3();

/** Lowest ground contact: boots, and the knees when kneeling (the knee joint sits ~4 cm above the kneecap). */
function contact(b: Record<string, THREE.Bone>, knees: boolean) {
  let y = footFloor(b);
  if (knees) for (const k of ['calf_l', 'calf_r']) y = Math.min(y, b[k].getWorldPosition(vg).y - 0.04);
  return y;
}

/**
 * Two-bone arm IK: puts the hand on `target` (world), with the elbow bending out and down like a mechanic's.
 */
function reachTo(b: Record<string, THREE.Bone>, s: 'l' | 'r', target: THREE.Vector3) {
  const side = s === 'l' ? 1 : -1;
  const up = b[`upperarm_${s}`], low = b[`lowerarm_${s}`], hd = b[`hand_${s}`];
  up.updateMatrixWorld(true);
  const S = up.getWorldPosition(vS);
  const L1 = low.getWorldPosition(va).distanceTo(S), L2 = hd.getWorldPosition(vb).distanceTo(va);
  const toT = vT.copy(target).sub(S);
  const d = THREE.MathUtils.clamp(toT.length(), 0.05, (L1 + L2) * 0.995);
  toT.normalize();
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const pole = vP.set(side * 0.7, -1, -0.3).applyQuaternion(frame);
  pole.sub(vQ.copy(toT).multiplyScalar(pole.dot(toT))).normalize();
  const E = vE.copy(S).addScaledVector(toT, a).addScaledVector(pole, h);
  // aimW uses va/vb/vd internally, so directions go in vQ
  aimW(up, low, vQ.copy(E).sub(S));
  aimW(low, hd, vQ.copy(target).sub(low.getWorldPosition(vT)));
  twist(low, hd, side * 1.1); // palms in and down, onto the gun grip or the wheel
}

/**
 * Pit crew: kneeling on one knee (wheel guns), a deep squat (wheel off and on, stabilisers), or a working stance
 * (jacks, release). Legs and back are set first and the body dropped to the floor; then the hands are put on `reach`.
 */
function applyCrewPose(b: Record<string, THREE.Bone>, rest: Record<string, THREE.Quaternion>, pose: Pose, scene: THREE.Object3D,
  reach: THREE.Vector3Tuple, signal: boolean) {
  scene.position.y = 0;
  for (const k in rest) b[k].quaternion.copy(rest[k]);
  scene.updateMatrixWorld(true);
  const parent = scene.parent ?? scene;
  parent.getWorldQuaternion(frame);
  const floor0 = footFloor(b);
  for (const sd of ['l', 'r'] as const) b[`ball_${sd}`].getWorldPosition(footRest[sd]).sub(b[`foot_${sd}`].getWorldPosition(vg));
  const flat = (sd: 'l' | 'r', out: number) => aimW(b[`foot_${sd}`], b[`ball_${sd}`], vg.copy(footRest[sd]).applyAxisAngle(va.set(0, 1, 0).applyQuaternion(frame), out));

  const lean = pose === 'kneel' ? 0.3 : pose === 'crouch' ? 0.55 : 0.16;
  turn(b.pelvis, dir(1, 0, 0), lean * 0.4);
  turn(b.spine_01, dir(1, 0, 0), lean * 0.35);
  turn(b.spine_02, dir(1, 0, 0), lean * 0.3);
  turn(b.spine_03, dir(1, 0, 0), lean * 0.2);
  turn(b.neck_01, dir(1, 0, 0), -lean * 0.8); // eyes stay on the job

  for (const sd of ['l', 'r'] as const) {
    const side = sd === 'l' ? 1 : -1;
    const thigh = b[`thigh_${sd}`], calf = b[`calf_${sd}`], foot = b[`foot_${sd}`], ball = b[`ball_${sd}`];
    if (pose === 'kneel' && side === 1) { // knee down, shin flat behind, toes tucked
      aim(thigh, calf, dir(0.12, -1, 0.18));
      aim(calf, foot, dir(0.02, -0.1, -1));
      aim(foot, ball, dir(0, -0.85, -0.5));
    } else if (pose === 'kneel') { // front leg: foot planted ahead, knee up
      aim(thigh, calf, dir(-0.2, -0.12, 1));
      aim(calf, foot, dir(-0.04, -1, -0.05));
      flat(sd, -0.15);
    } else if (pose === 'crouch') { // deep squat, knees out over the toes
      aim(thigh, calf, dir(side * 0.17, -0.45, 1));
      aim(calf, foot, dir(side * 0.04, -1, -0.3));
      flat(sd, side * 0.22);
    } else { // working stance: feet apart, knees soft
      aim(thigh, calf, dir(side * 0.16, -1, 0.14));
      aim(calf, foot, dir(side * 0.08, -1, -0.08));
      flat(sd, side * 0.25);
    }
  }
  // drop the body onto the floor before placing the hands, so the reach targets are measured from the ground
  scene.updateMatrixWorld(true);
  const sy = parent.getWorldScale(vg).y || 1;
  scene.position.y = (floor0 - contact(b, pose === 'kneel')) / sy;
  scene.updateMatrixWorld(true);

  for (const sd of ['l', 'r'] as const) {
    const side = sd === 'l' ? 1 : -1;
    if (signal && sd === 'r') { // the gunner's free arm straight up, fist closed
      aim(b.upperarm_r, b.lowerarm_r, dir(-0.2, 1, 0.05));
      aim(b.lowerarm_r, b.hand_r, dir(-0.05, 1, 0.05));
      hand(b, sd, 1);
      continue;
    }
    // reach points are relative to the floor under the figure, which is the parent's origin
    reachTo(b, sd, parent.localToWorld(vg.set(reach[0] + side * 0.12, reach[1], reach[2])).clone());
    hand(b, sd, 0.7);
  }
}

// ---- suit ------------------------------------------------------------------------------------------------

const FONT = '"Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif';
const suitCache = new Map<string, THREE.Texture>();

/**
 * Suit texture in the projection set up above: the left half is the front, the right half the back (seen from
 * behind), u spans 0.62 m across the body, v is height over 1.8 m.
 */
function suitMap(primary: string, secondary: string, number: number) {
  const key = `${primary}:${secondary}:${number}`;
  const hit = suitCache.get(key);
  if (hit) return hit;
  const S = 1024, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const X = (half: number, x: number) => (half * 0.5 + (x / 0.62 + 0.5) * 0.5) * S; // metres across → px
  const Y = (y: number) => (1 - y / 1.8) * S; // metres up → px
  g.fillStyle = primary; g.fillRect(0, 0, S, S);
  for (const half of [0, 1]) {
    g.fillStyle = secondary;
    // flank panels, tapering from the armpit to the hip, and a stripe down the outside of each leg
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(X(half, sx * 0.13), Y(1.36)); g.lineTo(X(half, sx * 0.2), Y(1.36));
      g.lineTo(X(half, sx * 0.17), Y(0.98)); g.lineTo(X(half, sx * 0.11), Y(0.98)); g.closePath(); g.fill();
      g.fillRect(Math.min(X(half, sx * 0.135), X(half, sx * 0.165)), Y(0.94), Math.abs(X(half, 0.03) - X(half, 0)), Y(0.1) - Y(0.94));
      // shoulder strap (the real ones are rescue handles), front to back over the shoulder
      g.fillRect(Math.min(X(half, sx * 0.12), X(half, sx * 0.165)), Y(1.62), Math.abs(X(half, 0.045) - X(half, 0)), Y(1.42) - Y(1.62));
    }
    // belt line
    g.fillStyle = 'rgba(0,0,0,0.32)';
    g.fillRect(X(half, -0.31), Y(1.09), X(half, 0.31) - X(half, -0.31), Y(1.03) - Y(1.09));
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(X(half, -0.31), Y(1.09), X(half, 0.31) - X(half, -0.31), 2);
    if (half === 0) {
      // zip from the collar to the belt, with its pull
      g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(X(0, -0.006), Y(1.52), X(0, 0.006) - X(0, -0.006), Y(1.09) - Y(1.52));
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(X(0, -0.0015), Y(1.52), 2, Y(1.09) - Y(1.52));
      g.fillStyle = '#c9ced6'; g.fillRect(X(0, -0.007), Y(1.5), X(0, 0.007) - X(0, -0.007), Y(1.46) - Y(1.5));
    }
    // number: on the chest beside the zip, bigger between the shoulders on the back
    g.font = `800 ${half ? 96 : 58}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ny = Y(half ? 1.3 : 1.33), nx = X(half, half ? 0 : 0.085);
    if (number > 0) {
      g.lineWidth = half ? 8 : 6; g.strokeStyle = secondary; g.strokeText(String(number), nx, ny);
      g.fillStyle = '#ffffff'; g.fillText(String(number), nx, ny);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  suitCache.set(key, t);
  return t;
}


/**
 * Fabric folds as a bump map, in the suit projection: bunching at the waist under the belt, at the knees and
 * at the elbows (arms hang at about 0.2–0.3 m out from the centre), plus a faint weave.
 */
function foldMap() {
  const S = 1024, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  g.filter = 'blur(2px)';
  const X = (half: number, x: number) => (half * 0.5 + (x / 0.62 + 0.5) * 0.5) * S;
  const Y = (y: number) => (1 - y / 1.8) * S;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const fold = (x0: number, x1: number, y: number, half: number, sag: number) => {
    const a = X(half, x0), b = X(half, x1), yy = Y(y);
    const grd = g.createLinearGradient(0, yy - 5, 0, yy + 5);
    grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.35)');
    grd.addColorStop(0.55, 'rgba(0,0,0,0.3)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.strokeStyle = grd; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(a, yy); g.quadraticCurveTo((a + b) / 2, yy + sag, b, yy - sag * 0.3); g.stroke();
  };
  for (const half of [0, 1]) {
    for (let i = 0; i < 3; i++) fold(-0.18 + rnd() * 0.1, 0.18 - rnd() * 0.1, 1.08 + i * 0.03 + rnd() * 0.02, half, (rnd() - 0.5) * 18); // waist
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i++) fold(sx * (0.05 + rnd() * 0.03), sx * (0.15 - rnd() * 0.03), 0.45 + i * 0.035 + rnd() * 0.015, half, (rnd() - 0.3) * 14); // knees
      for (let i = 0; i < 3; i++) fold(sx * (0.2 + rnd() * 0.02), sx * (0.3 - rnd() * 0.03), 1.03 + i * 0.03 + rnd() * 0.015, half, (rnd() - 0.3) * 12); // elbows
      for (let i = 0; i < 2; i++) fold(sx * 0.04, sx * (0.16 - rnd() * 0.03), 0.86 - i * 0.035, half, 10 + rnd() * 6); // hip crease
    }
  }
  g.filter = 'none';
  // fabric: a fine diagonal twill like Nomex, plus a little slub so it isn't printed-looking
  g.globalAlpha = 0.09;
  g.lineWidth = 1;
  for (let i = -S; i < S; i += 3) {
    g.strokeStyle = (i / 3) % 2 ? '#fff' : '#000';
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke();
  }
  g.globalAlpha = 0.07;
  for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() > 0.5 ? '#fff' : '#000'; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 3, 1); }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** Visor outline on the helmet sphere's UVs (front at u = 0.25): straight brow, curved lower edge, rounded ends. */
function visorMask() {
  const W = 1024, H = 512, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const cx = W * 0.25, half = W * 0.17, top = H * 0.37, bottom = H * 0.6;
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(cx - half, top + 14);
  g.quadraticCurveTo(cx - half, top, cx - half + 20, top);
  g.lineTo(cx + half - 20, top);
  g.quadraticCurveTo(cx + half, top, cx + half, top + 14);
  g.quadraticCurveTo(cx + half * 0.95, bottom - 22, cx + half * 0.55, bottom - 6);
  g.quadraticCurveTo(cx, bottom + 12, cx - half * 0.55, bottom - 6);
  g.quadraticCurveTo(cx - half * 0.95, bottom - 22, cx - half, top + 14);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
