// craft-allow: raw-colours (material colours for 3D renders, not UI colours)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PartId } from '../types';
import { bend, blade, loft, plate, rod, sweep, wing } from './geom';
import { carbon } from './textures';

/**
 * Component models for the Car R&D screen. Each part is built from its level, so development shows:
 * early parts are machined aluminium or grey primer prototypes, mid levels are painted, late levels go to
 * lacquered carbon with gold heat foil, and every few levels the part grows the detail real development
 * adds (more flap elements, louvres, drilled vents, extra cells, more gears).
 */

type Mats = ReturnType<typeof mats>;

/** 0 prototype (lv 0-2), 1 race spec (3-5), 2 carbon (6-8), 3 final (9-10). */
const tierOf = (lv: number) => (lv <= 2 ? 0 : lv <= 5 ? 1 : lv <= 8 ? 2 : 3);

function mats(color: string, tier: number) {
  const weave = carbon();
  const carbonMat = new THREE.MeshPhysicalMaterial({ color: '#d4d6da', map: weave, roughness: 0.38, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.12 });
  const alu = new THREE.MeshStandardMaterial({ color: '#a9aeb6', metalness: 1, roughness: 0.42 });
  const primer = new THREE.MeshStandardMaterial({ color: '#7e848c', metalness: 0.1, roughness: 0.75 });
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 });
  return {
    /** the team-coloured surfaces: primer on a prototype, lacquered paint after */
    paint: tier === 0 ? primer : paint,
    /** structure: machined aluminium, then painted dark, then carbon */
    body: tier === 0 ? alu : tier === 1 ? new THREE.MeshPhysicalMaterial({ color: '#2a2d33', roughness: 0.4, clearcoat: 0.6 }) : carbonMat,
    carbon: carbonMat,
    alu,
    dark: new THREE.MeshStandardMaterial({ color: '#1a1c20', metalness: 0.5, roughness: 0.5 }),
    ti: new THREE.MeshStandardMaterial({ color: '#8f949b', metalness: 1, roughness: 0.28 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d4a84c', metalness: 1, roughness: 0.22 }),
    disc: new THREE.MeshStandardMaterial({ color: tier === 0 ? '#5d6066' : '#2b2c2f', metalness: tier === 0 ? 0.9 : 0.2, roughness: 0.62 }),
    hv: new THREE.MeshStandardMaterial({ color: '#e8641c', roughness: 0.55 }),
    core: new THREE.MeshStandardMaterial({ color: '#b8bcc2', metalness: 0.9, roughness: 0.35 }),
  };
}

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p: THREE.Vector3Tuple = [0, 0, 0], r: THREE.Vector3Tuple = [0, 0, 0]) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(...p);
  o.rotation.set(...r);
  return o;
};
const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map(g => (g.index ? g.toNonIndexed() : g)))!;
const tube = (pts: THREE.Vector3Tuple[], r: number, seg = 40) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 10);

function frontWing(lv: number, M: Mats, tier: number) {
  const g = new THREE.Group();
  const H = 0.84;
  const flaps = 1 + Math.min(3, Math.floor(lv / 3));
  g.add(mesh(bend(wing(0.34, H * 2, 0.07, 0.05 + tier * 0.01), 0.04 + tier * 0.012, H, 2.2), M.body, [0, 0, 0], [0, 0, 0.04]));
  for (let i = 0; i < flaps; i++) {
    const span = H * 2 - 0.08 * (i + 1);
    const f = sweep(bend(wing(0.2 - i * 0.025, span, 0.06, 0.09), 0.07 + i * 0.03, H, 2), 0.04 + i * 0.02 + tier * 0.01, H);
    g.add(mesh(f, i === flaps - 1 ? M.paint : M.body, [-0.2 - i * 0.12, 0.055 + i * 0.058, 0], [0, 0, 0.3 + i * 0.2]));
  }
  // endplates: a slab at first, then a cut, curved plate with a foot and a canard
  const tall = 0.2 + flaps * 0.04;
  const end = tier === 0
    ? plate([[0.24, -0.04], [-0.42 - flaps * 0.05, -0.04], [-0.42 - flaps * 0.05, tall], [0.24, tall]], 0.012)
    : plate([[0.26, -0.04], [-0.3 - flaps * 0.05, -0.04], [-0.4 - flaps * 0.05, tall * 0.8], [-0.12, tall], [0.18, tall * 0.6]], 0.012);
  for (const s of [1, -1]) {
    g.add(mesh(end, M.body, [0, 0, s * (H + 0.01)]));
    if (tier >= 1) g.add(mesh(plate([[0.24, 0], [-0.36, 0], [-0.36, 0.1], [0.24, 0.04]], 0.008), M.body, [0, -0.04, s * (H - 0.04)], [-Math.PI / 2 * s, 0, 0]));
    if (tier >= 2) g.add(mesh(bend(wing(0.12, 0.14, 0.05, 0.08), 0.02, 0.07), M.paint, [-0.1, tall * 0.7, s * (H + 0.08)], [0, 0, 0.3]));
  }
  // nose tip and pylons
  g.add(mesh(loft([{ x: 0.5, y: 0.24, w: 0.07, h: 0.06 }, { x: 0.12, y: 0.17, w: 0.1, h: 0.07 }, { x: -0.62, y: 0.24, w: 0.15, h: 0.1 }], 24, 4), M.paint));
  for (const s of [1, -1]) g.add(mesh(plate([[0.02, 0.02], [-0.22, 0.02], [-0.28, 0.16], [-0.04, 0.16]], 0.01), M.body, [0, 0, s * 0.05]));
  // adjuster fairings for the moving flaps (from race spec on)
  if (tier >= 1) for (const s of [1, -1]) g.add(mesh(new THREE.CapsuleGeometry(0.014, 0.08, 4, 8), M.ti, [-0.34, 0.16, s * 0.42], [0, 0, 1.2]));
  return g;
}

function rearWing(lv: number, M: Mats, tier: number) {
  const g = new THREE.Group();
  const H = 0.52;
  g.add(mesh(bend(wing(0.36, H * 2, 0.09, 0.08 + tier * 0.012), -0.03, H, 2), M.paint, [0, 0, 0], [0, 0, -0.18]));
  g.add(mesh(bend(wing(0.24, H * 2, 0.07, 0.1), -0.02, H, 2), M.body, [-0.14, 0.13, 0], [0, 0, -0.5]));
  // gurney strip on the flap trailing edge
  if (lv >= 4) g.add(mesh(new THREE.BoxGeometry(0.008, 0.02, H * 2), M.dark, [-0.25, 0.2, 0]));
  const outline: [number, number][] = tier === 0
    ? [[0.22, -0.32], [-0.36, -0.32], [-0.36, 0.26], [0.22, 0.26]]
    : [[0.2, -0.36], [-0.22, -0.38], [-0.3, -0.06], [-0.29, 0.17], [-0.12, 0.24], [0.16, 0.2], [0.23, 0.06]];
  const louvres = tier === 0 ? 0 : 2 + lv;
  for (const s of [1, -1]) {
    g.add(mesh(plate(outline, 0.012), M.body, [0, 0, s * (H + 0.01)]));
    // endplate gills: slots in the leading top corner
    for (let i = 0; i < Math.min(louvres, 8); i++)
      g.add(mesh(new THREE.BoxGeometry(0.1, 0.006, 0.016), M.dark, [0.1, 0.16 - i * 0.022, s * (H + 0.01)], [0, 0, -0.5]));
    if (tier >= 2) g.add(mesh(new THREE.BoxGeometry(0.01, 0.08, 0.016), new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff2a2a', emissiveIntensity: 0.8 }), [-0.29, 0.02, s * (H + 0.012)]));
  }
  // swan-neck pillar(s) and the active-aero actuator
  const pillars = tier === 0 ? [0.12, -0.12] : [0];
  for (const z of pillars) g.add(mesh(plate([[0.14, -0.5], [-0.02, -0.5], [-0.08, 0.02], [0.04, 0.1], [0.08, 0.04]], 0.03), M.body, [0, 0, z]));
  g.add(mesh(new THREE.CapsuleGeometry(0.02, 0.1, 4, 10), tier >= 2 ? M.ti : M.alu, [-0.06, 0.18, 0], [0, 0, Math.PI / 2 - 0.5]));
  return g;
}

function floor(lv: number, M: Mats, tier: number) {
  const g = new THREE.Group();
  // raw carbon has no lacquer, so the floor stays matte instead of mirroring the studio
  const raw = (c: string) => new THREE.MeshStandardMaterial({ color: c, map: carbon(), roughness: 0.78, metalness: 0.1 });
  const skin = tier === 0 ? M.alu : tier === 1 ? new THREE.MeshStandardMaterial({ color: '#3a3e45', roughness: 0.7 }) : raw('#8e9096');
  const fin = tier === 0 ? M.alu : tier === 1 ? new THREE.MeshStandardMaterial({ color: '#5a5f68', roughness: 0.6 }) : raw('#c4c6cc');
  // seen from below and behind: the plate, the edge wing, the tunnel fences and the diffuser
  const base = plate([[1.2, 0.3], [-0.9, 0.56], [-1.3, 0.56], [-1.3, -0.56], [-0.9, -0.56], [1.2, -0.3]], 0.016);
  base.rotateX(Math.PI / 2);
  g.add(mesh(base, skin));
  const fences = 2 + Math.min(3, Math.floor(lv / 3));
  const parts: THREE.BufferGeometry[] = [];
  const fenceGeo: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    for (let i = 0; i < fences; i++) {
      const z = s * (0.12 + i * 0.07);
      const f = plate([[1.15, 0], [0.1, 0], [-0.2, -0.04], [0.3, -0.13 + i * 0.015], [0.95, -0.15 + i * 0.015], [1.15, -0.09]], 0.008);
      f.applyMatrix4(new THREE.Matrix4().makeRotationY(s * (0.06 + i * 0.04)));
      f.translate(0, -0.008, z);
      fenceGeo.push(f);
    }
    // edge wing
    const e = wing(0.1, 0.9, 0.06, 0.08);
    e.rotateY(Math.PI / 2);
    e.translate(-0.4, 0.04 + (tier >= 2 ? 0.03 : 0), s * 0.6);
    parts.push(e);
  }
  // diffuser ramp with strakes
  const ramp = plate([[0, 0.5], [-0.5, 0.5], [-0.5, -0.5], [0, -0.5]], 0.012);
  ramp.rotateX(Math.PI / 2);
  ramp.applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.36));
  ramp.translate(-0.8, 0, 0);
  parts.push(ramp);
  const strakes = 2 + Math.min(6, lv);
  for (let i = 0; i < strakes; i++) {
    const z = -0.46 + (0.92 * i) / (strakes - 1);
    const st = plate([[-0.8, -0.04], [-1.3, 0.0], [-1.3, 0.17], [-0.82, 0.01]], 0.008);
    st.translate(0, 0, z);
    parts.push(st);
  }
  g.add(mesh(merge(parts), skin));
  g.add(mesh(merge(fenceGeo), fin));
  // team colour on the floor edge from race spec on, plank under the middle
  g.add(mesh(new THREE.BoxGeometry(1.9, 0.012, 0.16), tier === 0 ? M.alu : new THREE.MeshStandardMaterial({ color: '#6b5236', roughness: 0.85 }), [0.05, -0.016, 0]));
  if (tier >= 1) for (const s of [1, -1]) g.add(mesh(new THREE.BoxGeometry(0.8, 0.02, 0.02), M.paint, [-0.4, 0.04, s * 0.56]));
  g.rotation.x = Math.PI; // flip so the underside faces the camera
  return g;
}

function ice(lv: number, M: Mats, tier: number) {
  const g = new THREE.Group();
  // 90° V6: crankcase, two banks of three, cam covers, plenum, exhausts and the turbo at the back
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.18, 0.26), M.alu, [0, 0.09, 0]));
  for (const s of [1, -1]) {
    const bank = new THREE.Group();
    bank.position.set(0, 0.2, s * 0.1);
    bank.rotation.x = s * -0.78;
    bank.add(mesh(new THREE.BoxGeometry(0.46, 0.2, 0.15), M.alu, [0, 0.1, 0]));
    bank.add(mesh(new THREE.BoxGeometry(0.44, 0.05, 0.13), M.paint, [0, 0.225, 0]));
    if (tier >= 2) for (let k = 0; k < 3; k++) bank.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 16), M.ti, [-0.14 + k * 0.14, 0.255, 0]));
    g.add(bank);
    // exhaust primaries sweeping back to the turbo
    for (let k = 0; k < 3; k++) {
      const x = -0.14 + k * 0.14;
      g.add(mesh(tube([[x, 0.22, s * 0.25], [x - 0.04, 0.12, s * 0.3], [-0.2, 0.08, s * 0.22], [-0.32, 0.12, s * 0.06]], 0.022), tier === 3 ? M.gold : M.ti));
    }
  }
  // plenum between the banks, with trumpets once developed
  g.add(mesh(new THREE.CapsuleGeometry(0.07, 0.34, 6, 16), tier >= 1 ? M.body : M.alu, [0, 0.36, 0], [0, 0, Math.PI / 2]));
  if (lv >= 4) for (let k = 0; k < 6; k++) g.add(mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.06, 12), M.ti, [-0.15 + (k % 3) * 0.15, 0.3, (k < 3 ? 1 : -1) * 0.05]));
  // turbo: compressor and turbine housings on a shaft
  g.add(mesh(new THREE.TorusGeometry(0.07, 0.04, 12, 28), tier === 3 ? M.gold : M.ti, [-0.37, 0.14, 0], [0, Math.PI / 2, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 20), M.alu, [-0.37, 0.14, 0], [0, 0, Math.PI / 2]));
  if (tier >= 1) g.add(mesh(new THREE.TorusGeometry(0.06, 0.035, 12, 28), M.alu, [0.3, 0.2, 0], [0, Math.PI / 2, 0]));
  if (tier === 3) g.add(mesh(new THREE.BoxGeometry(0.2, 0.004, 0.3), M.gold, [-0.25, 0.3, 0]));
  return g;
}

function ers(lv: number, M: Mats, tier: number) {
  const g = new THREE.Group();
  // battery: an open-topped case showing rows of cells, more and denser as it develops
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.04, 0.34), M.body, [0, 0.02, 0]));
  for (const [x, z, w, d] of [[0, 0.17, 0.5, 0.012], [0, -0.17, 0.5, 0.012], [0.25, 0, 0.012, 0.34], [-0.25, 0, 0.012, 0.34]] as const)
    g.add(mesh(new THREE.BoxGeometry(w, 0.14, d), M.body, [x, 0.09, z]));
  const cols = 4 + Math.floor(lv / 2), rows = 3 + Math.floor(lv / 3);
  const cells: THREE.BufferGeometry[] = [];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const c = new THREE.CylinderGeometry(0.42 / cols / 2.3, 0.42 / cols / 2.3, 0.11, 12);
    c.translate(-0.21 + (0.42 * (i + 0.5)) / cols, 0.095, -0.13 + (0.26 * (j + 0.5)) / rows);
    cells.push(c);
  }
  g.add(mesh(merge(cells), tier >= 2 ? M.ti : M.alu));
  // busbar in team colour
  g.add(mesh(new THREE.BoxGeometry(0.44, 0.012, 0.03), M.paint, [0, 0.155, 0]));
  // MGU-K: finned motor next to it, orange high-voltage cables
  const mx = 0.46;
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 32), M.paint, [mx, 0.1, 0], [Math.PI / 2, 0, 0]));
  const fins = 4 + lv;
  for (let k = 0; k < fins; k++) g.add(mesh(new THREE.TorusGeometry(0.084, 0.006, 6, 32), M.alu, [mx, 0.1, -0.1 + (0.2 * k) / Math.max(1, fins - 1)]));
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 16), M.ti, [mx, 0.1, 0.15], [Math.PI / 2, 0, 0]));
  for (const z of [0.04, -0.04]) g.add(mesh(tube([[0.25, 0.12, z], [0.32, 0.18, z], [0.4, 0.17, z * 1.4], [mx, 0.18, z]], 0.012), M.hv));
  if (tier >= 2) g.add(mesh(new THREE.BoxGeometry(0.18, 0.04, 0.12), M.carbon, [0.47, 0.22, 0]));
  return g;
}

function suspension(lv: number, M: Mats, tier: number) {
  const g = new THREE.Group();
  // one front corner: upright, two wishbones, pushrod, rocker and damper. Round steel tubes at first,
  // then faired blades.
  const arm = (a: THREE.Vector3Tuple, b: THREE.Vector3Tuple) => (tier === 0 ? rod(a, b, 0.016) : blade(a, b, 0.06 + tier * 0.01, 0.018));
  const up: THREE.Vector3Tuple = [0, 0.32, 0.62], lo: THREE.Vector3Tuple = [0, 0.06, 0.64];
  const arms = merge([arm([0.24, 0.3, 0], up), arm([-0.24, 0.28, 0], up), arm([0.22, 0.06, 0], lo), arm([-0.28, 0.08, 0], lo),
    arm([0.06, 0.18, 0.02], [0.06, 0.18, 0.6]), // track rod
  ]);
  g.add(mesh(arms, tier === 0 ? M.alu : M.body));
  // context: a cut-off piece of the chassis side the arms mount to, and a ghosted wheel rim at the hub
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.46, 0.05), new THREE.MeshStandardMaterial({ color: '#30343b', roughness: 0.6, transparent: true, opacity: 0.55 }), [0, 0.2, -0.04]));
  g.add(mesh(new THREE.TorusGeometry(0.23, 0.012, 8, 48), new THREE.MeshStandardMaterial({ color: '#6c727b', metalness: 0.8, roughness: 0.4, transparent: true, opacity: 0.5 }), [0, 0.19, 0.78]));
  // pushrod in team colour
  g.add(mesh(tier === 0 ? rod([-0.02, 0.08, 0.58], [-0.1, 0.42, 0.05], 0.014) : blade([-0.02, 0.08, 0.58], [-0.1, 0.42, 0.05], 0.04, 0.02), M.paint));
  // upright and hub
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.32, 0.06), tier >= 2 ? M.ti : M.alu, [0, 0.19, 0.64]));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 24), M.ti, [0, 0.19, 0.72], [Math.PI / 2, 0, 0]));
  // rocker and damper with a spring that stiffens (more coils) with development
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 3), M.alu, [-0.1, 0.44, 0.04], [Math.PI / 2, 0, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 12), M.ti, [-0.1, 0.46, -0.12], [Math.PI / 2, 0, 0]));
  const coils = 5 + lv;
  const pts: THREE.Vector3Tuple[] = [];
  for (let i = 0; i <= coils * 12; i++) { const a = (i / 12) * Math.PI * 2; pts.push([-0.1 + Math.cos(a) * 0.035, 0.46 + Math.sin(a) * 0.035, -0.02 - (0.2 * i) / (coils * 12)]); }
  g.add(mesh(tube(pts, 0.006, coils * 24), M.paint));
  if (tier >= 2) g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 16), M.carbon, [-0.1, 0.38, -0.1], [Math.PI / 2, 0, 0])); // heave damper
  if (tier === 3) g.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 16), M.gold, [-0.02, 0.4, -0.12], [Math.PI / 2, 0, 0])); // inerter
  return g;
}

function brakes(lv: number, M: Mats, tier: number) {
  const g = new THREE.Group();
  // ventilated carbon disc: more rows of cooling holes as it develops, a bell, the caliper over the top
  const disc = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.2, 64, 1), M.disc);
  const back = disc.clone(); back.position.z = -0.032; back.rotation.y = Math.PI;
  g.add(disc, back);
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.032, 64, 1, true), M.disc, [0, 0, -0.016], [Math.PI / 2, 0, 0]));
  const rows = tier === 0 ? 0 : Math.min(6, 1 + Math.floor(lv / 2));
  const holes: THREE.BufferGeometry[] = [];
  for (let r = 0; r < rows; r++) {
    const rad = 0.125 + (0.065 * (r + 0.5)) / rows, n = Math.round(rad * 220);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + r * 0.3;
      const h = new THREE.CircleGeometry(0.0055, 8);
      h.translate(Math.cos(a) * rad, Math.sin(a) * rad, 0.001);
      holes.push(h);
    }
  }
  if (holes.length) g.add(mesh(merge(holes), new THREE.MeshBasicMaterial({ color: '#08090a' })));
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.07, 40), tier >= 2 ? M.ti : M.alu, [0, 0, 0.035], [Math.PI / 2, 0, 0]));
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 8), M.dark, [Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0.075], [Math.PI / 2, 0, 0])); }
  // caliper straddling the disc at the top
  const caliper = new THREE.Group();
  caliper.position.set(0, 0.165, -0.016);
  caliper.add(mesh(new THREE.BoxGeometry(0.2 + tier * 0.02, 0.06, 0.1), M.paint));
  caliper.add(mesh(new THREE.BoxGeometry(0.16, 0.03, 0.04), M.dark, [0, -0.03, 0]));
  if (tier >= 1) for (const x of [-0.06, 0, 0.06]) caliper.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 12), M.ti, [x, 0.035, 0]));
  g.add(caliper);
  if (tier >= 2) g.add(mesh(tube([[0.1, 0.22, -0.05], [0.02, 0.3, -0.12], [-0.15, 0.32, -0.12]], 0.035), M.carbon));
  g.rotation.y = -0.5;
  return g;
}

function gearbox(lv: number, M: Mats, tier: number) {
  const g = new THREE.Group();
  // casing cut away along the top, showing the gear cluster: eight forward gears once developed
  const casing = loft([{ x: 0.36, y: 0.12, w: 0.13, h: 0.12, n: 4 }, { x: 0, y: 0.12, w: 0.11, h: 0.11, n: 4 }, { x: -0.36, y: 0.1, w: 0.08, h: 0.08, n: 4 }], 24, 3);
  const half = new THREE.Mesh(casing, tier >= 2 ? M.carbon : M.alu);
  half.position.z = -0.12;
  half.scale.z = 0.6;
  g.add(half);
  const gears = Math.min(8, 4 + Math.floor(lv / 2));
  for (let i = 0; i < gears; i++) {
    const x = 0.28 - (0.56 * i) / Math.max(1, gears - 1);
    const r1 = 0.04 + (i / gears) * 0.04, r2 = 0.1 - (i / gears) * 0.04;
    for (const [r, y] of [[r1, 0.2], [r2, 0.06]] as const) {
      const ge = new THREE.CylinderGeometry(r, r, 0.03, Math.max(12, Math.round(r * 300)));
      g.add(mesh(ge, i === gears - 1 && y > 0.1 ? M.paint : M.ti, [x, y, 0.02], [0, 0, Math.PI / 2]));
      // teeth as a lighter ring
      g.add(mesh(new THREE.TorusGeometry(r, 0.006, 4, Math.max(12, Math.round(r * 300))), M.alu, [x, y, 0.02], [0, Math.PI / 2, 0]));
    }
  }
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.74, 12), M.ti, [0, 0.2, 0.02], [0, 0, Math.PI / 2]));
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.74, 12), M.ti, [0, 0.06, 0.02], [0, 0, Math.PI / 2]));
  // driveshaft flanges and the selector barrel
  for (const s of [1, -1]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 24), M.alu, [-0.24, 0.1, s * 0.17], [Math.PI / 2, 0, 0]));
  if (tier >= 1) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 20), M.paint, [0, 0.29, -0.03], [0, 0, Math.PI / 2]));
  if (tier === 3) g.add(mesh(new THREE.BoxGeometry(0.3, 0.004, 0.2), M.gold, [-0.15, 0.24, -0.12]));
  return g;
}

function cooling(lv: number, M: Mats, tier: number) {
  const g = new THREE.Group();
  // radiator core in its duct: thicker core and denser fins as it develops, louvred panel above it
  const depth = 0.06 + tier * 0.02;
  g.add(mesh(new THREE.BoxGeometry(depth, 0.36, 0.5), M.core, [0, 0.2, 0]));
  const fins: THREE.BufferGeometry[] = [];
  const nf = 10 + lv * 3;
  for (let i = 0; i < nf; i++) { const f = new THREE.BoxGeometry(depth + 0.004, 0.36, 0.0025); f.translate(0, 0.2, -0.24 + (0.48 * i) / (nf - 1)); fins.push(f); }
  g.add(mesh(merge(fins), M.dark));
  // header tanks top and bottom, pipes out
  for (const y of [0.02, 0.38]) g.add(mesh(new THREE.CapsuleGeometry(0.025, 0.46, 4, 12), M.alu, [0, y, 0], [Math.PI / 2, 0, 0]));
  g.add(mesh(tube([[0, 0.4, 0.2], [-0.1, 0.48, 0.24], [-0.3, 0.46, 0.22]], 0.02), tier >= 2 ? M.ti : M.alu));
  g.add(mesh(tube([[0, 0.0, -0.2], [-0.12, -0.04, -0.22], [-0.3, -0.02, -0.2]], 0.02), tier >= 2 ? M.ti : M.alu));
  // inlet duct in team colour
  // inlet frame in team colour around the face of the core
  for (const [y, h, z, d] of [[0.39, 0.025, 0, 0.54], [0.01, 0.025, 0, 0.54], [0.2, 0.4, 0.26, 0.025], [0.2, 0.4, -0.26, 0.025]] as const)
    g.add(mesh(new THREE.BoxGeometry(depth + 0.03, h, d), M.paint, [0.01, y, z]));
  // louvre panel over the outlet: more slots with development
  const slots = tier === 0 ? 0 : 3 + lv;
  if (slots) {
    g.add(mesh(new THREE.BoxGeometry(0.34, 0.01, 0.5), M.body, [-0.2, 0.5, 0]));
    for (let i = 0; i < slots; i++) g.add(mesh(new THREE.BoxGeometry(0.012, 0.03, 0.4), M.dark, [-0.06 - (0.28 * i) / slots, 0.51, 0], [0, 0, 0.6]));
  }
  if (tier === 3) g.add(mesh(new THREE.BoxGeometry(0.004, 0.36, 0.5), M.gold, [-depth / 2 - 0.02, 0.2, 0]));
  return g;
}

const BUILD: Record<PartId, (lv: number, M: Mats, tier: number) => THREE.Group> = {
  frontWing, rearWing, floor, ice, ers, suspension, brakes, gearbox, cooling,
};

/** Camera direction per part: wings from the front three-quarter, the floor from below, the rest from above. */
const VIEW: Record<PartId, THREE.Vector3Tuple> = {
  frontWing: [1, 0.55, 0.9], rearWing: [-1, 0.45, 0.85], floor: [-0.9, 0.6, 0.9], ice: [0.8, 0.85, 1],
  ers: [0.6, 0.9, 1], suspension: [1, 0.3, 0.5], brakes: [0.3, 0.3, 1], gearbox: [0.5, 0.7, 1], cooling: [1, 0.5, 0.55],
};

/** Long, flat parts fill less of their bounding sphere, so they get pulled in closer. */
const ZOOM: Partial<Record<PartId, number>> = { floor: 0.66, frontWing: 0.72 };

export function buildPart(part: PartId, level: number, color: string): THREE.Group {
  const tier = tierOf(level);
  return BUILD[part](level, mats(color, tier), tier);
}

let renderer: THREE.WebGLRenderer | null = null;
let env: THREE.Texture | null = null;
const cache = new Map<string, string>();

/**
 * Renders a part to a PNG data URL with one shared offscreen renderer, cached by part, level and colour.
 * The screen shows nine still images rather than nine live WebGL canvases, which phones can't afford.
 */
export async function renderPart(part: PartId, level: number, color: string, w = 480, h = 300): Promise<string> {
  const key = `${part}|${level}|${color}|${w}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (!renderer) {
    const canvas = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
    const pm = new THREE.PMREMGenerator(renderer);
    env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
  }
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.85;
  const key1 = new THREE.DirectionalLight('#ffffff', 2.2); key1.position.set(2, 4, 3);
  const rim = new THREE.DirectionalLight('#cfe0ff', 1.4); rim.position.set(-3, 2, -3);
  scene.add(key1, rim, new THREE.AmbientLight('#ffffff', 0.25));
  const obj = buildPart(part, level, color);
  scene.add(obj);
  // frame the part: centre it and back the camera off until its bounding sphere fits
  const box = new THREE.Box3().setFromObject(obj);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  obj.position.sub(sphere.center);
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.01, 50);
  const dir = new THREE.Vector3(...VIEW[part]).normalize();
  const fit = sphere.radius / Math.sin(THREE.MathUtils.degToRad(Math.min(30, 30 * (w / h)) / 2));
  cam.position.copy(dir.multiplyScalar(fit * (ZOOM[part] ?? 0.8)));
  cam.lookAt(0, 0, 0);
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png');
  // free GPU memory for this part; the renderer and environment stay for the next one
  obj.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      const m = o.material as THREE.Material & { map?: THREE.Texture | null };
      if (m.map !== carbon()) m.dispose();
    }
  });
  cache.set(key, url);
  return url;
}
