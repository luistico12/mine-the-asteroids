import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------------------------------------------------------------------------
// The landed ship ("Lander") on the asteroid. It is the home base: workshop,
// cargo sale, air refill and the ship guns that fire at the asteroid.
// Local space: +z points away from the asteroid centre, +y is up.
// ---------------------------------------------------------------------------
export const LANDER_POS = { x: 0, z: -13 };

export function buildLander({ regTex, scene, addCollider }) {
  const group = new THREE.Group();
  group.position.set(LANDER_POS.x, 0, LANDER_POS.z);
  scene.add(group);

  const hullWhite = new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.44, metalness: 0.32 });
  const hullWarm = new THREE.MeshStandardMaterial({ color: 0xbfbbaf, roughness: 0.5, metalness: 0.3 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.46, metalness: 0.28, emissive: 0x2a0f00, emissiveIntensity: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.5, metalness: 0.62 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x858a93, roughness: 0.36, metalness: 0.82 });
  const glassWarm = new THREE.MeshStandardMaterial({ color: 0x18222c, roughness: 0.12, metalness: 0.55, emissive: 0xffc678, emissiveIntensity: 0.85 });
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

  // --- main hull ---
  rb(3.1, 2.2, 4.8, 0.5, hullWhite, 0, 2.5, -0.1);
  rb(2.5, 0.9, 4.2, 0.3, dark, 0, 1.48, 0.0);
  rb(3.16, 0.24, 3.5, 0.09, orange, 0, 3.16, -0.45);
  rb(2.25, 0.72, 2.7, 0.28, hullWhite, 0, 3.56, -0.7);
  rb(2.3, 0.16, 2.2, 0.06, dark, 0, 3.94, -0.7);
  // side panels
  rb(0.1, 1.0, 2.6, 0.04, hullWarm, 1.56, 2.45, -0.4);
  rb(0.1, 1.0, 2.6, 0.04, hullWarm, -1.56, 2.45, -0.4);
  rb(0.12, 0.2, 2.2, 0.04, orange, 1.57, 2.86, -0.4);
  rb(0.12, 0.2, 2.2, 0.04, orange, -1.57, 2.86, -0.4);

  // --- cockpit at the front (+z) ---
  rb(2.35, 1.2, 1.7, 0.42, hullWhite, 0, 3.12, 1.5);
  rb(1.85, 0.6, 0.16, 0.06, glassWarm, 0, 3.3, 2.3, -0.5);
  rb(0.16, 0.5, 1.0, 0.06, glassWarm, 1.06, 3.22, 1.85, 0, 0, 0.12);
  rb(0.16, 0.5, 1.0, 0.06, glassWarm, -1.06, 3.22, 1.85, 0, 0, -0.12);
  rb(2.45, 0.52, 0.8, 0.2, orange, 0, 2.28, 2.38);
  rb(2.0, 0.3, 0.5, 0.12, dark, 0, 1.86, 2.42);
  // nose lights
  const noseLightL = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), glowWarm);
  noseLightL.position.set(-0.8, 2.42, 2.79); group.add(noseLightL);
  const noseLightR = noseLightL.clone(); noseLightR.position.x = 0.8; group.add(noseLightR);

  // --- side engine pods ---
  for (const sx of [-1, 1]) {
    cyl(0.5, 0.5, 2.9, hullWarm, sx * 1.62, 2.05, -0.3, Math.PI / 2, 0, 0);
    cyl(0.53, 0.53, 0.3, orange, sx * 1.62, 2.05, 0.55, Math.PI / 2, 0, 0);
    cyl(0.53, 0.53, 0.22, dark, sx * 1.62, 2.05, -1.3, Math.PI / 2, 0, 0);
  }

  // --- rear engines ---
  for (const ex of [-1.02, 0, 1.02]) {
    const ey = ex === 0 ? 2.35 : 2.2;
    cyl(0.34, 0.5, 0.85, steel, ex, ey, -2.72, Math.PI / 2 - 0.12, 0, 0);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), nozzleGlow);
    inner.position.set(ex, ey - 0.05, -3.13); inner.rotation.y = Math.PI;
    group.add(inner);
  }
  rb(3.4, 0.22, 0.5, 0.08, dark, 0, 1.5, -2.5);

  // --- landing legs ---
  const legFoot = (sx, sz) => {
    const ax = sx * 1.35, ay = 1.45, az = sz * 1.55;
    const bx = sx * 2.15, bz = sz * 2.05;
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, 0.16, bz);
    const len = a.distanceTo(b);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, len, 12), steel);
    strut.position.copy(a).add(b).multiplyScalar(0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    strut.castShadow = true; group.add(strut);
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.25, 10), dark);
    const b0 = new THREE.Vector3(sx * 1.3, 1.0, sz * 1.65), b1 = new THREE.Vector3(bx, 0.35, bz);
    brace.position.copy(b0).add(b1).multiplyScalar(0.5);
    brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b1.clone().sub(b0).normalize());
    group.add(brace);
    cyl(0.46, 0.52, 0.14, dark, bx, 0.09, bz, 0, 0, 0, 18);
    cyl(0.5, 0.5, 0.05, orange, bx, 0.19, bz, 0, 0, 0, 18);
  };
  legFoot(1, 1); legFoot(-1, 1); legFoot(1, -1); legFoot(-1, -1);

  // --- workshop hatch (right side, +x) ---
  rb(0.16, 1.15, 1.75, 0.08, dark, 1.6, 2.0, 0.85);
  rb(0.12, 0.95, 1.5, 0.06, orange, 1.66, 2.0, 0.85);
  rb(0.04, 0.5, 0.7, 0.02, glowWarm, 1.72, 2.2, 0.85);
  rb(0.34, 0.08, 1.5, 0.03, dark, 1.82, 2.66, 0.85);
  rb(0.1, 0.05, 1.2, 0.02, glowCyan, 1.84, 2.6, 0.85);
  // ladder / steps under the hatch
  for (let s = 0; s < 4; s++) {
    rb(0.5, 0.06, 0.7, 0.02, steel, 2.02, 0.42 + s * 0.42, 0.85);
  }
  // --- cargo clamp (left side, -x) ---
  rb(0.55, 1.0, 1.5, 0.12, hullWarm, -1.78, 1.62, 0.85);
  rb(0.08, 0.26, 1.1, 0.02, glowCyan, -2.07, 1.92, 0.85);
  rb(0.42, 0.42, 0.6, 0.06, orange, -1.82, 2.4, 0.6);
  rb(0.42, 0.42, 0.6, 0.06, hullWhite, -1.82, 2.4, 1.25);

  // --- roof details: dish, mast, beacon ---
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.52, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), hullWhite);
  dish.position.set(-0.72, 4.42, -1.25); dish.rotation.set(0.9, 0.4, 0.2);
  dish.material = steel; dish.castShadow = true; group.add(dish);
  cyl(0.045, 0.06, 0.5, dark, -0.72, 4.1, -1.25);
  cyl(0.035, 0.045, 0.95, steel, 0.8, 4.42, -1.5);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff8a7a, emissive: 0xff3b2f, emissiveIntensity: 2.4, roughness: 0.4 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), beaconMat);
  beacon.position.set(0.8, 4.95, -1.5); group.add(beacon);
  const beaconTip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), beaconMat);
  beaconTip.position.set(0, 4.22, 2.55); group.add(beaconTip);
  // vent grilles
  for (let i = 0; i < 3; i++) rb(1.6, 0.06, 0.22, 0.02, dark, 0, 3.72, -1.7 + i * 0.32);

  // --- turrets on the roof ---
  const turretLocal = [[-0.62, 4.14, -0.55], [0.62, 4.14, -0.55], [0, 4.14, 0.75]];
  const turretMats = [];
  for (const [tx, ty, tz] of turretLocal) {
    cyl(0.24, 0.28, 0.2, dark, tx, ty, tz, 0, 0, 0, 16);
    const head = rb(0.34, 0.24, 0.44, 0.08, hullWarm, tx, ty + 0.2, tz);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.85, 10), steel);
    barrel.position.set(tx, ty + 0.22, tz + 0.48); barrel.rotation.x = Math.PI / 2;
    barrel.castShadow = true; group.add(barrel);
    const cap = rb(0.08, 0.08, 0.12, 0.02, orange, tx, ty + 0.22, tz + 0.9);
    turretMats.push(head, barrel, cap);
  }

  // --- lights on the ground ---
  const light = new THREE.PointLight(0xffc27a, 26, 15, 1.8);
  light.position.set(0, 2.8, 2.2);
  group.add(light);
  const hatchGlow = new THREE.PointLight(0xffb060, 8, 7, 1.8);
  hatchGlow.position.set(3.0, 1.8, 0.85);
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
  const cargoRingMat = ringMat(0x7fe3ff);
  const hatchRing = mkRing(3.05, 0.85, hatchRingMat);
  const cargoRing = mkRing(-3.05, 0.85, cargoRingMat);

  // --- world-space anchor points ---
  const wp = (x, y, z) => new THREE.Vector3(LANDER_POS.x + x, y, LANDER_POS.z + z);
  const hatch = wp(3.1, 0.0, 0.85);
  const cargo = wp(-3.1, 0.0, 0.85);
  const turrets = turretLocal.map(([x, y, z]) => wp(x, y + 0.3, z + 0.6));

  // collision box of the main hull
  addCollider(LANDER_POS.x, 2.5, LANDER_POS.z, 3.7, 4.0, 5.9);
  addCollider(LANDER_POS.x + 1.95, 1.4, LANDER_POS.z + 0.85, 0.6, 2.8, 2.0);
  addCollider(LANDER_POS.x - 1.95, 1.4, LANDER_POS.z + 0.85, 0.7, 2.8, 2.0);

  return {
    group, hatch, cargo, turrets, beaconMat, beaconTipMat: beaconMat,
    hatchRingMat, cargoRingMat, hatchRing, cargoRing, light, hatchGlow,
  };
}
