import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bend, blade, loft, plate, sweep, wing } from './geom';
import { FRONT_X, REAR_X, TRACK, WHEELS, Wheel, wheelRadius, wheelWidth } from './Wheel';
import { carbon, helmetMap, liveryMap, numberDecal } from './textures';
import type { Helmet, TyreId } from '../types';

interface Props {
  primary: string;
  secondary: string;
  number: number;
  helmet: Helmet;
  tyre?: TyreId;
  seg?: number;
  hideWheels?: boolean; // the pit stop renders its own wheels so they can come off
}

/*
 * A generic 2026-rules Formula 1 car. Units are metres: +x forward, +y up, z across, ground at y = 0.
 * 2026 dimensions: 3.4 m wheelbase, 1.9 m wide, 18-inch wheels with narrower tyres, a two-flap front wing and
 * a main plane plus big top flap at the rear (both move in straight mode), no beam wing.
 * Body panels are lofted cross-sections; wings are extruded aerofoils bent and swept span-wise; suspension
 * members are faired blades. Static parts that share a material are merged, so the phone tier stays cheap.
 */

const NOSE_TIP = 2.55;

function useGeometries(seg: number) {
  return useMemo(() => {
    const ring = Math.max(18, seg);
    const along = seg >= 32 ? 4 : 3;

    // Monocoque: long narrow nose rising to a high, square cockpit, tapering into the engine bay.
    const tub = loft([
      { x: NOSE_TIP, y: 0.205, w: 0.05, h: 0.035, n: 2.2 },
      { x: 2.3, y: 0.235, w: 0.075, h: 0.055, n: 2.4 },
      { x: 1.95, y: 0.3, w: 0.11, h: 0.085, n: 2.6 },
      { x: 1.5, y: 0.39, w: 0.15, h: 0.115, n: 2.9, bottomFlat: 0.2 },
      { x: 1.0, y: 0.45, w: 0.2, h: 0.15, n: 3.2, bottomFlat: 0.3 },
      { x: 0.5, y: 0.47, w: 0.25, h: 0.18, n: 3.4, bottomFlat: 0.3 },
      { x: 0.0, y: 0.46, w: 0.28, h: 0.19, n: 3.6, bottomFlat: 0.3 },
      { x: -0.5, y: 0.44, w: 0.25, h: 0.19, n: 3.4, bottomFlat: 0.3 },
      { x: -1.1, y: 0.38, w: 0.17, h: 0.15, n: 3 },
      { x: -1.7, y: 0.33, w: 0.1, h: 0.1, n: 2.6 },
      { x: -2.12, y: 0.34, w: 0.06, h: 0.065, n: 2.4 }, // rear crash structure
    ], ring, along);

    // Engine cover: roll-hoop airbox above the driver's head, falling to a narrow spine at the gearbox.
    const cover = loft([
      { x: 0.02, y: 0.66, w: 0.07, h: 0.03, n: 2.4 },
      { x: -0.25, y: 0.79, w: 0.115, h: 0.15, n: 2.6 },
      { x: -0.55, y: 0.74, w: 0.155, h: 0.14, n: 2.8 },
      { x: -1.0, y: 0.6, w: 0.13, h: 0.11, n: 2.6 },
      { x: -1.55, y: 0.47, w: 0.08, h: 0.075, n: 2.4 },
      { x: -1.95, y: 0.41, w: 0.035, h: 0.035, n: 2.2 },
    ], ring, along);

    // Sidepod (left; mirrored for the right): a high, narrow letterbox inlet, a deep undercut beneath and a
    // ramp that drops to the floor in front of the rear wheels (the downwash shape of the 2026 cars).
    const pod = loft([
      { x: 0.68, y: 0.5, w: 0.085, h: 0.06, n: 3.4 },
      { x: 0.5, y: 0.47, w: 0.15, h: 0.1, n: 3.4, bottomFlat: 0.15 },
      { x: 0.1, y: 0.43, w: 0.17, h: 0.13, n: 3.2, bottomFlat: 0.2 },
      { x: -0.45, y: 0.36, w: 0.15, h: 0.15, n: 3 },
      { x: -0.95, y: 0.27, w: 0.11, h: 0.13, n: 2.8 },
      { x: -1.4, y: 0.19, w: 0.06, h: 0.09, n: 2.4 },
    ], ring, along);
    // the sidepod's dark inlet mouth: a flat letterbox just inside the lip
    const inlet = new THREE.CircleGeometry(1, ring);
    inlet.scale(0.08, 0.055, 1);

    // Floor: narrow at the front bulkhead, full width along the sidepods, stepping in ahead of the rear tyres.
    const floorShape: [number, number][] = [[1.15, 0.18], [0.95, 0.42], [0.6, 0.68], [0.2, 0.72], [-1.25, 0.72], [-1.5, 0.6], [-1.62, 0.5],
      [-1.62, -0.5], [-1.5, -0.6], [-1.25, -0.72], [0.2, -0.72], [0.6, -0.68], [0.95, -0.42], [1.15, -0.18]];
    const floor = plate(floorShape, 0.02);
    floor.rotateX(Math.PI / 2);
    floor.translate(0, 0.05, 0);
    // floor edge wing: an upturned lip along the outer edge
    const edges: THREE.BufferGeometry[] = [];
    for (const s of [1, -1]) {
      const e = plate([[0.55, 0], [-1.2, 0], [-1.35, 0.03], [0.35, 0.05]], 0.012);
      e.translate(0, 0.06, s * 0.715);
      edges.push(e);
      // floor fences under the leading edge
      for (const z of [0.3, 0.4, 0.5]) {
        const f = plate([[1.0 - (z - 0.3) * 0.8, 0], [0.62 - (z - 0.3) * 0.5, 0], [0.62 - (z - 0.3) * 0.5, 0.04], [0.95 - (z - 0.3) * 0.8, 0.05]], 0.008);
        f.translate(0, 0.01, s * z);
        edges.push(f);
      }
    }
    // Diffuser: a ramp kicking up behind the rear axle, with side walls and strakes.
    const ramp = plate([[0, 0.5], [-0.62, 0.5], [-0.62, -0.5], [0, -0.5]], 0.014);
    ramp.rotateX(Math.PI / 2);
    ramp.applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.36));
    ramp.translate(-1.6, 0.05, 0);
    const diffParts = [ramp];
    for (const z of [-0.5, -0.32, -0.12, 0.12, 0.32, 0.5]) {
      const st = plate([[-1.6, 0.05], [-2.22, 0.17], [-2.22, 0.28], [-1.62, 0.07]], 0.01);
      st.translate(0, 0, z);
      diffParts.push(st);
    }
    // plank (skid block) down the middle of the underside
    const plank = new THREE.BoxGeometry(2.3, 0.012, 0.3);
    plank.translate(-0.2, 0.034, 0);

    // Front wing: main plane plus two moving flaps, curving up toward the endplates.
    const FW = 0.84;
    const fwMain = bend(wing(0.34, FW * 2, 0.07, 0.06), 0.05, FW, 2.2);
    const fwFlap1 = sweep(bend(wing(0.2, FW * 2 - 0.08, 0.06, 0.09), 0.07, FW, 2), 0.04, FW);
    const fwFlap2 = sweep(bend(wing(0.13, FW * 2 - 0.16, 0.06, 0.1), 0.09, FW, 2), 0.07, FW);
    const fwEnd = plate([[2.86, 0.04], [2.34, 0.04], [2.26, 0.2], [2.46, 0.27], [2.78, 0.17]], 0.012);
    const fwFoot = plate([[2.84, -0.06], [2.36, -0.06], [2.36, 0.06], [2.84, 0.02]], 0.008);
    fwFoot.rotateX(Math.PI / 2);
    // nose pylons carrying the wing
    const pylons = [1, -1].map(s => { const p = plate([[2.6, 0.08], [2.38, 0.08], [2.32, 0.21], [2.52, 0.2]], 0.01); p.translate(0, 0, s * 0.045); return p; });

    // Rear wing: main plane and a big top flap (the straight-mode flap), endplates from the diffuser up,
    // a single swan-neck pillar and a slot gap; no beam wing under 2026 rules.
    const RW = 0.52;
    const rwMain = bend(wing(0.36, RW * 2, 0.09, 0.1), -0.03, RW, 2);
    const rwFlap = bend(wing(0.24, RW * 2, 0.07, 0.1), -0.02, RW, 2);
    const rwEnd = plate([[-2.0, 0.62], [-2.42, 0.6], [-2.5, 0.74], [-2.49, 0.97], [-2.32, 1.03], [-2.04, 1.0], [-1.97, 0.86]], 0.012);
    const swan = plate([[-1.98, 0.36], [-2.14, 0.36], [-2.2, 0.84], [-2.08, 0.9], [-2.04, 0.84]], 0.03);
    const actuator = new THREE.CapsuleGeometry(0.018, 0.08, 4, 10);
    actuator.rotateZ(Math.PI / 2 - 0.5);
    actuator.translate(-2.24, 0.97, 0);

    // Halo: titanium hoop under a carbon fairing, mounted behind the cockpit with a centre pillar in front.
    const haloPath = new THREE.CatmullRomCurve3([
      [-0.3, 0.66, 0.24], [-0.12, 0.81, 0.24], [0.12, 0.86, 0.19], [0.34, 0.86, 0.06], [0.38, 0.86, 0], [0.34, 0.86, -0.06], [0.12, 0.86, -0.19], [-0.12, 0.81, -0.24], [-0.3, 0.66, -0.24],
    ].map(p => new THREE.Vector3(...p)));
    const halo = new THREE.TubeGeometry(haloPath, seg >= 32 ? 64 : 32, 0.026, seg >= 32 ? 12 : 8);
    const pillar = blade([0.38, 0.86, 0], [0.6, 0.63, 0], 0.05, 0.03);

    // Suspension: faired carbon wishbones, push rods and track rods. Front pushrod, rear pullrod.
    const arms: THREE.BufferGeometry[] = [];
    for (const s of [1, -1]) {
      const fz = s * (TRACK - 0.13), rz = s * (TRACK - 0.16);
      arms.push(
        blade([FRONT_X + 0.25, 0.5, s * 0.14], [FRONT_X, 0.5, fz]), blade([FRONT_X - 0.25, 0.48, s * 0.15], [FRONT_X, 0.5, fz]),
        blade([FRONT_X + 0.22, 0.29, s * 0.12], [FRONT_X, 0.24, fz]), blade([FRONT_X - 0.3, 0.3, s * 0.15], [FRONT_X, 0.24, fz]),
        blade([FRONT_X - 0.02, 0.25, s * (TRACK - 0.18)], [FRONT_X - 0.12, 0.55, s * 0.13], 0.03, 0.02), // pushrod
        blade([FRONT_X + 0.08, 0.36, s * 0.13], [FRONT_X + 0.08, 0.36, fz], 0.03, 0.012), // track rod
        blade([REAR_X + 0.3, 0.48, s * 0.13], [REAR_X, 0.5, rz]), blade([REAR_X - 0.18, 0.47, s * 0.1], [REAR_X, 0.5, rz]),
        blade([REAR_X + 0.32, 0.22, s * 0.16], [REAR_X, 0.2, rz]), blade([REAR_X - 0.15, 0.22, s * 0.12], [REAR_X, 0.2, rz]),
        blade([REAR_X + 0.02, 0.5, s * (TRACK - 0.2)], [REAR_X + 0.2, 0.26, s * 0.14], 0.03, 0.02), // pullrod
        blade([REAR_X - 0.12, 0.33, s * 0.12], [REAR_X - 0.12, 0.34, rz], 0.03, 0.012),
      );
      // mirror stalks off the cockpit sides
      arms.push(blade([0.56, 0.6, s * 0.22], [0.6, 0.66, s * 0.42], 0.04, 0.012));
    }
    const armsGeo = mergeGeometries(arms)!;

    // Brake ducts: carbon drums inside each wheel, with a small deflector winglet on the front ones.
    const drum = (rear: boolean) => {
      const r = rear ? 0.2 : 0.19;
      const d = new THREE.CylinderGeometry(r, r * 0.92, 0.1, seg, 1);
      d.rotateX(Math.PI / 2);
      return d;
    };
    const scoop = new THREE.BoxGeometry(0.12, 0.08, 0.06);
    const deflector = plate([[0.18, 0], [-0.2, 0], [-0.24, 0.05], [0.12, 0.06]], 0.008);

    // Mirror housing, airbox mouth, T-camera, shark fin, exhaust and rain light.
    // a flat, wide lozenge facing back, like the real housings
    const mirror = new THREE.SphereGeometry(1, 20, 12);
    mirror.scale(0.045, 0.03, 0.085);
    const fin = plate([[-0.6, 0.86], [-1.55, 0.53], [-1.75, 0.5], [-1.2, 0.62], [-0.7, 0.82]], 0.008);
    const tcam = new THREE.CapsuleGeometry(0.025, 0.1, 4, 8);
    tcam.rotateZ(Math.PI / 2);
    const exhaust = new THREE.CylinderGeometry(0.045, 0.05, 0.14, 16, 1, true);
    exhaust.rotateZ(Math.PI / 2);

    return { tub, cover, pod, inlet, floor, edges: mergeGeometries(edges)!, diffuser: mergeGeometries(diffParts)!, plank,
      fwMain, fwFlap1, fwFlap2, fwEnd, fwFoot, pylons: mergeGeometries(pylons)!, rwMain, rwFlap, rwEnd, swan, actuator,
      halo, pillar, arms: armsGeo, drumF: drum(false), drumR: drum(true), scoop, deflector, mirror, fin, tcam, exhaust };
  }, [seg]);
}

export function Car({ primary, secondary, number, helmet, tyre: compound = 'medium', seg = 40, hideWheels = false }: Props) {
  const G = useGeometries(seg);
  const helmetTex = useMemo(() => helmetMap(helmet, number), [helmet, number]);

  // Shared materials: clearcoat paint (team colours through the livery maps), carbon weave, matte black.
  const M = useMemo(() => {
    const cf = carbon();
    const paint = (map: THREE.Texture) => new THREE.MeshPhysicalMaterial({ map, metalness: 0.15, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 });
    return {
      tub: paint(liveryMap(primary, secondary, 'tub')),
      pod: paint(liveryMap(primary, secondary, 'pod')),
      cover: paint(liveryMap(primary, secondary, 'cover')),
      prim: new THREE.MeshPhysicalMaterial({ color: primary, metalness: 0.15, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 }),
      sec: new THREE.MeshPhysicalMaterial({ color: secondary, metalness: 0.15, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }),
      carbon: new THREE.MeshPhysicalMaterial({ map: cf, color: '#ffffff', roughness: 0.38, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide }),
      // the floor is raw, scuffed carbon: no lacquer, so it doesn't mirror the studio
      floor: new THREE.MeshStandardMaterial({ map: cf, color: '#9a9a9a', roughness: 0.75, metalness: 0.1, side: THREE.DoubleSide }),
      matte: new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: 0.85 }),
      void: new THREE.MeshStandardMaterial({ color: '#030304', roughness: 1, side: THREE.DoubleSide }),
      plank: new THREE.MeshStandardMaterial({ color: '#3a2f22', roughness: 0.9 }),
      metal: new THREE.MeshStandardMaterial({ color: '#9aa0a8', metalness: 1, roughness: 0.3, side: THREE.DoubleSide }),
      mirrorGlass: new THREE.MeshPhysicalMaterial({ color: '#c9d4e0', metalness: 1, roughness: 0.05 }),
      rain: new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff1a1a', emissiveIntensity: 1.6 }),
      visor: new THREE.MeshPhysicalMaterial({ color: '#0b0d12', roughness: 0.05, metalness: 0.6, clearcoat: 1 }),
      helmet: new THREE.MeshPhysicalMaterial({ map: helmetTex, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 }),
    };
  }, [primary, secondary, helmetTex]);
  const num = useMemo(() => numberDecal(number, '#ffffff', 'rgba(0,0,0,0.55)'), [number]);

  return (
    <group>
      {/* body */}
      <mesh geometry={G.tub} material={M.tub} castShadow receiveShadow />
      <mesh geometry={G.cover} material={M.cover} castShadow />
      <mesh geometry={G.fin} material={M.carbon} castShadow />
      {[1, -1].map(s => (
        <group key={s} position={[0, 0, s * 0.33]} scale={[1, 1, s]}>
          <mesh geometry={G.pod} material={M.pod} castShadow receiveShadow />
          <mesh geometry={G.inlet} material={M.void} position={[0.665, 0.5, 0]} rotation={[0, Math.PI / 2, 0]} />
        </group>
      ))}
      {/* cockpit opening, airbox mouth, T-camera */}
      <mesh position={[0.12, 0.645, 0]} scale={[0.4, 0.035, 0.22]} material={M.void}><sphereGeometry args={[1, 24, 10]} /></mesh>
      <mesh position={[-0.12, 0.83, 0]} rotation={[0, Math.PI / 2, 0]} scale={[0.085, 0.09, 1]} material={M.void}><circleGeometry args={[1, 24]} /></mesh>
      <mesh geometry={G.tcam} material={M.sec} position={[-0.3, 0.965, 0]} />
      {/* driver */}
      <group position={[0.05, 0.76, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh material={M.helmet} castShadow><sphereGeometry args={[0.125, 32, 24]} /></mesh>
        <mesh material={M.visor} position={[0, 0.01, 0.004]}><sphereGeometry args={[0.129, 32, 12, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.36, Math.PI * 0.2]} /></mesh>
      </group>
      <mesh geometry={G.halo} material={M.carbon} castShadow />
      <mesh geometry={G.pillar} material={M.carbon} castShadow />
      {/* floor, edge wings, fences, diffuser, plank */}
      <mesh geometry={G.floor} material={M.floor} castShadow receiveShadow />
      <mesh geometry={G.edges} material={M.floor} castShadow />
      <mesh geometry={G.diffuser} material={M.floor} castShadow />
      <mesh geometry={G.plank} material={M.plank} />
      {/* suspension and mirror stalks */}
      <mesh geometry={G.arms} material={M.carbon} castShadow />
      {[1, -1].map(s => (
        <group key={s} position={[0.6, 0.67, s * 0.44]}>
          <mesh geometry={G.mirror} material={M.prim} castShadow />
          <mesh position={[-0.03, 0, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[0.07, 0.022, 1]} material={M.mirrorGlass}><circleGeometry args={[1, 16]} /></mesh>
        </group>
      ))}
      {/* front wing */}
      <mesh geometry={G.fwMain} material={M.carbon} position={[2.6, 0.085, 0]} rotation={[0, 0, 0.04]} castShadow />
      <mesh geometry={G.fwFlap1} material={M.prim} position={[2.38, 0.14, 0]} rotation={[0, 0, 0.32]} castShadow />
      <mesh geometry={G.fwFlap2} material={M.sec} position={[2.24, 0.205, 0]} rotation={[0, 0, 0.55]} castShadow />
      <mesh geometry={G.pylons} material={M.carbon} />
      {[1, -1].map(s => (
        <group key={s} position={[0, 0, s * 0.86]}>
          <mesh geometry={G.fwEnd} material={M.carbon} castShadow />
          <mesh geometry={G.fwFoot} material={M.carbon} position={[0, 0.045, s * -0.04]} />
        </group>
      ))}
      {/* rear wing */}
      <mesh geometry={G.rwMain} material={M.prim} position={[-2.2, 0.8, 0]} rotation={[0, 0, -0.18]} castShadow />
      <mesh geometry={G.rwFlap} material={M.sec} position={[-2.33, 0.93, 0]} rotation={[0, 0, -0.5]} castShadow />
      <mesh geometry={G.actuator} material={M.carbon} />
      <mesh geometry={G.swan} material={M.carbon} castShadow />
      {[1, -1].map(s => (
        <group key={s} position={[0, 0, s * 0.53]}>
          <mesh geometry={G.rwEnd} material={M.carbon} castShadow />
          {/* endplate rain-light strip */}
          <mesh position={[-2.47, 0.8, s * 0.008]} material={M.rain}><boxGeometry args={[0.012, 0.16, 0.006]} /></mesh>
        </group>
      ))}
      {/* exhaust and the main rain light under the crash structure */}
      <mesh geometry={G.exhaust} material={M.metal} position={[-2.02, 0.47, 0]} />
      <mesh position={[-2.19, 0.31, 0]} material={M.rain}><boxGeometry args={[0.02, 0.05, 0.1]} /></mesh>
      {/* brake ducts (stay on the car when the pit crew takes the wheels) */}
      {WHEELS.map(w => (
        <group key={w.id} position={[w.x, wheelRadius(w.rear), w.side * (TRACK - wheelWidth(w.rear) / 2 - 0.05)]}>
          <mesh geometry={w.rear ? G.drumR : G.drumF} material={M.carbon} />
          <mesh geometry={G.scoop} material={M.carbon} position={[w.rear ? -0.05 : 0.17, -0.04, 0]} />
          {!w.rear && <mesh geometry={G.deflector} material={M.prim} position={[0, 0.2, 0]} />}
        </group>
      ))}
      {/* numbers: nose top and engine cover sides */}
      <mesh position={[2.12, 0.326, 0]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
        <planeGeometry args={[0.13, 0.13]} />
        <meshStandardMaterial map={num} transparent roughness={0.3} polygonOffset polygonOffsetFactor={-4} />
      </mesh>
      {[1, -1].map(s => (
        <mesh key={s} position={[-0.72, 0.73, s * 0.152]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[0.2, 0.2]} />
          <meshStandardMaterial map={num} transparent roughness={0.3} polygonOffset polygonOffsetFactor={-4} />
        </mesh>
      ))}
      {!hideWheels && WHEELS.map(w => (
        <group key={w.id} position={[w.x, wheelRadius(w.rear), w.side * TRACK]}>
          <Wheel rear={w.rear} side={w.side} compound={compound} accent={secondary} seg={seg} />
        </group>
      ))}
    </group>
  );
}
