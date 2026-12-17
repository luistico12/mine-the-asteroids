import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------------------------------------------------------------------------
// The landed ship ("Lander") on the asteroid and in the station hangar.
// Compact shuttle with four airlocks (front, rear, left, right): the miner
// can board it from every side. Ship guns and the trade terminal live on the
// station, not here.
// Local space: +y is up, +z is the nose (cockpit). The hull stands on four legs.
// ---------------------------------------------------------------------------
export const LANDER_POS = { x: 0, z: -13 };

export function buildLander({ regTex, scene, addCollider }) {
  const group = new THREE.Group();
  group.position.set(LANDER_POS.x, 0, LANDER_POS.z);
  scene.add(group);

  const hullWhite = new THREE.MeshStandardMaterial({ color: 0xe8e3d6, roughness: 0.44, metalness: 0.32 });
  const hullWarm = new THREE.MeshStandardMaterial({ color: 0xbfbbaf, roughness: 0.5, metalness: 0.3 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.46, metalness: 0.28, emissive: 0x2a0f00, emissiveIntensity: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.5, metalness: 0.62 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x858a93, roughness: 0.36, metalness: 0.82 });
  const glassWarm = new THREE.MeshStandardMaterial({ color: 0x18222c, roughness: 0.12, metalness: 0.55, emissive: 0xffc678, emissiveIntensity: 0.85 });
  const glassCyan = new THREE.MeshStandardMaterial({ color: 0x10202a, roughness: 0.15, metalness: 0.5, emissive: 0x5fd0ff, emissiveIntensity: 0.9 });
  const glowWarm = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x8fe6ff, toneMapped: false });
  const nozzleGlow = new THREE.MeshStandardMaterial({ color: 0x2a2018, emissive: 0xff7a2a, emissiveIntensity: 1.2, roughness: 0.4 });

  const rb = (w, h, d, r, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) * 0.45)), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const cyl = (rt, rb_, h, mat, x, y, z, rx = 0, ry = 0, rz = 0, seg = 20) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb_, h, seg), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // --- main hull: dark belly, cream cabin, orange belts ---
  rb(2.7, 0.95, 3.7, 0.34, dark, 0, 1.48, 0);
  rb(3.0, 1.7, 4.0, 0.62, hullWhite, 0, 2.55, 0);
  rb(3.08, 0.26, 3.2, 0.09, orange, 0, 3.06, -0.15);
  rb(2.76, 0.16, 3.76, 0.06, orange, 0, 1.83, 0);
  rb(2.3, 0.52, 2.9, 0.24, hullWarm, 0, 3.52, -0.3);
  rb(1.85, 0.14, 2.2, 0.06, dark, 0, 3.84, -0.4);
  // belly pods
  rb(0.46, 0.3, 1.3, 0.12, hullWarm, 0.72, 0.95, -0.1);
  rb(0.46, 0.3, 1.3, 0.12, hullWarm, -0.72, 0.95, -0.1);
  // side panels above the side airlocks
  rb(0.08, 0.66, 1.5, 0.04, hullWarm, 1.49, 2.66, -1.12);
  rb(0.08, 0.66, 1.5, 0.04, hullWarm, -1.49, 2.66, -1.12);
  rb(0.1, 0.12, 1.2, 0.04, orange, 1.53, 2.9, -1.12);
  rb(0.1, 0.12, 1.2, 0.04, orange, -1.53, 2.9, -1.12);

  // --- cockpit at the front (+z) ---
  rb(2.3, 0.98, 1.6, 0.42, hullWhite, 0, 3.0, 1.25);
  rb(1.74, 0.54, 0.14, 0.06, glassWarm, 0, 3.16, 2.0, -0.45);
  rb(0.14, 0.42, 0.9, 0.05, glassWarm, 1.05, 3.14, 1.48, 0, 0, 0.12);
  rb(0.14, 0.42, 0.9, 0.05, glassWarm, -1.05, 3.14, 1.48, 0, 0, -0.12);
  rb(2.44, 0.32, 0.6, 0.16, orange, 0, 2.5, 2.08);
  // nose lights
  const noseLightL = new THREE.Mesh(new THREE.CircleGeometry(0.085, 16), glowWarm);
  noseLightL.position.set(-0.7, 2.5, 2.39); group.add(noseLightL);
  const noseLightR = noseLightL.clone(); noseLightR.position.x = 0.7; group.add(noseLightR);

  // --- RCS pods on the upper corners ---
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    rb(0.42, 0.4, 0.6, 0.14, hullWarm, sx * 1.48, 3.16, sz * 1.35);
    rb(0.2, 0.16, 0.16, 0.04, dark, sx * 1.7, 3.16, sz * 1.35);
  }

  // --- rear engine block (above the rear airlock) ---
  rb(2.15, 0.72, 0.8, 0.22, dark, 0, 3.12, -2.02);
  rb(2.2, 0.16, 0.84, 0.06, orange, 0, 3.38, -2.04);
  for (const ex of [-0.62, 0.62]) {
    cyl(0.3, 0.4, 0.85, steel, ex, 3.1, -2.42, Math.PI / 2 - 0.08, 0, 0);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.31, 20), nozzleGlow);
    inner.position.set(ex, 3.06, -2.86); inner.rotation.y = Math.PI;
    group.add(inner);
  }

  // --- landing legs ---
  const legFoot = (sx, sz) => {
    const ax = sx * 1.28, ay = 1.3, az = sz * 1.32;
    const bx = sx * 2.18, bz = sz * 2.05;
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, 0.16, bz);
    const len = a.distanceTo(b);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, len, 12), steel);
    strut.position.copy(a).add(b).multiplyScalar(0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    strut.castShadow = true; group.add(strut);
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.25, 10), dark);
    const b0 = new THREE.Vector3(sx * 1.24, 1.0, sz * 1.36), b1 = new THREE.Vector3(bx, 0.35, bz);
    brace.position.copy(b0).add(b1).multiplyScalar(0.5);
    brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b1.clone().sub(b0).normalize());
    group.add(brace);
    cyl(0.46, 0.52, 0.14, dark, bx, 0.09, bz, 0, 0, 0, 18);
    cyl(0.5, 0.5, 0.05, orange, bx, 0.19, bz, 0, 0, 0, 18);
  };
  legFoot(1, 1); legFoot(-1, 1); legFoot(1, -1); legFoot(-1, -1);

  // --- four airlocks, one per side ---
  // Side airlocks (+x / -x) with steps and handrails.
  for (const sx of [-1, 1]) {
    rb(0.14, 1.08, 1.16, 0.07, dark, sx * 1.49, 1.6, 0.15);
    rb(0.1, 0.92, 1.0, 0.06, orange, sx * 1.565, 1.6, 0.15);
    rb(0.05, 0.34, 0.34, 0.03, glassCyan, sx * 1.62, 1.82, 0.15);
    rb(0.05, 0.14, 0.06, 0.02, glowWarm, sx * 1.62, 1.54, 0.47);
    rb(0.36, 0.08, 1.3, 0.03, dark, sx * 1.66, 2.3, 0.15);
    rb(0.1, 0.05, 1.05, 0.02, glowCyan, sx * 1.7, 2.26, 0.15);
    for (let s = 0; s < 3; s++) {
      rb(0.44, 0.07, 0.92, 0.03, steel, sx * (2.48 - s * 0.32), 0.32 + s * 0.37, 0.15);
      rb(0.34, 0.28, 0.08, 0.02, dark, sx * (2.48 - s * 0.32), 0.14 + s * 0.37, 0.15 - 0.38);
      rb(0.34, 0.28, 0.08, 0.02, dark, sx * (2.48 - s * 0.32), 0.14 + s * 0.37, 0.15 + 0.38);
    }
    rb(0.055, 1.15, 0.055, 0.02, steel, sx * 2.64, 0.72, -0.36);
    rb(0.055, 1.15, 0.055, 0.02, steel, sx * 2.64, 0.72, 0.66);
    rb(0.05, 0.05, 1.1, 0.02, orange, sx * 2.64, 1.32, 0.15);
    // floor ring for boarding
  }
  // Front (+z) and rear (-z) airlocks with steps and handrails.
  for (const sz of [-1, 1]) {
    rb(1.16, 1.08, 0.14, 0.07, dark, 0, 1.55, sz * 2.02);
    rb(1.0, 0.92, 0.1, 0.06, orange, 0, 1.55, sz * 2.095);
    rb(0.34, 0.34, 0.05, 0.03, glassCyan, 0, 1.77, sz * 2.15);
    rb(0.06, 0.14, 0.05, 0.02, glowWarm, -sz * 0.3, 1.49, sz * 2.15);
    for (let s = 0; s < 3; s++) {
      rb(0.92, 0.07, 0.42, 0.03, steel, 0, 0.32 + s * 0.37, sz * (2.95 - s * 0.31));
      rb(0.08, 0.28, 0.34, 0.02, dark, -0.38, 0.14 + s * 0.37, sz * (2.95 - s * 0.31));
      rb(0.08, 0.28, 0.34, 0.02, dark, 0.38, 0.14 + s * 0.37, sz * (2.95 - s * 0.31));
    }
    rb(0.055, 1.15, 0.055, 0.02, steel, -0.54, 0.72, sz * 3.02);
    rb(0.055, 1.15, 0.055, 0.02, steel, 0.54, 0.72, sz * 3.02);
    rb(0.05, 0.05, 1.1, 0.02, orange, 0, 1.32, sz * 2.65);
  }

  // --- roof details: dish, mast, beacon, vents ---
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), steel);
  dish.position.set(-0.66, 4.16, -1.15); dish.rotation.set(0.9, 0.4, 0.2);
  dish.castShadow = true; group.add(dish);
  cyl(0.045, 0.06, 0.46, dark, -0.66, 3.95, -1.15);
  cyl(0.035, 0.045, 0.95, steel, 0.74, 4.36, -1.35);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff8a7a, emissive: 0xff3b2f, emissiveIntensity: 2.4, roughness: 0.4 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), beaconMat);
  beacon.position.set(0.74, 4.9, -1.35); group.add(beacon);
  const beaconTip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), beaconMat);
  beaconTip.position.set(0, 2.68, 2.46); group.add(beaconTip);
  for (let i = 0; i < 3; i++) rb(1.55, 0.06, 0.22, 0.02, dark, -0.05, 3.92, -1.42 + i * 0.3);

  // --- lights ---
  const light = new THREE.PointLight(0xffc27a, 25, 15, 1.8);
  light.position.set(0, 3.0, 1.2);
  group.add(light);
  const hatchGlow = new THREE.PointLight(0xffb060, 8, 7, 1.8);
  hatchGlow.position.set(0, 1.9, 3.2);
  group.add(hatchGlow);

  // --- floor rings that mark the interaction spots ---
  const ringMat = (hex) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.75, side: THREE.DoubleSide, toneMapped: false });
  const mkRing = (x, z, mat) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.84, 40), mat);
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.06, z);
    group.add(m);
    return m;
  };
  const hatchRingMat = ringMat(0xffa04a);
  const hatchRings = [
    mkRing(3.2, 0.15, hatchRingMat),
    mkRing(-3.2, 0.15, hatchRingMat),
    mkRing(0, 3.45, hatchRingMat),
    mkRing(0, -3.45, hatchRingMat),
  ];

  // --- world-space anchor points (one per airlock) ---
  const wp = (x, y, z) => new THREE.Vector3(LANDER_POS.x + x, y, LANDER_POS.z + z);
  const boards = [wp(3.2, 0, 0.15), wp(-3.2, 0, 0.15), wp(0, 0, 3.45), wp(0, 0, -3.45)];
  const board = boards[0];

  // collision boxes of the hull and the four staircases
  addCollider(LANDER_POS.x, 2.6, LANDER_POS.z, 3.2, 4.0, 4.2);
  addCollider(LANDER_POS.x + 2.1, 0.6, LANDER_POS.z + 0.15, 1.0, 1.2, 1.1);
  addCollider(LANDER_POS.x - 2.1, 0.6, LANDER_POS.z + 0.15, 1.0, 1.2, 1.1);
  addCollider(LANDER_POS.x, 0.6, LANDER_POS.z + 2.6, 1.15, 1.2, 0.85);
  addCollider(LANDER_POS.x, 0.6, LANDER_POS.z - 2.6, 1.15, 1.2, 0.85);

  return {
    group, board, boards, beaconMat, hatchRingMat, hatchRings, light,
  };
}
