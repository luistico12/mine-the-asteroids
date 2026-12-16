import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------------------------------------------------------------------------
// Moon rover: parked in front of station MTA-01, drives to the dig field.
// Local forward is +Z; yaw rotates around Y.
// ---------------------------------------------------------------------------
export const ROVER_PARK = { x: 3.6, z: -6.2, yaw: 0 };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createRover(ctx) {
  const { T, scene, cloneTex, regTex, groundAt, colliders } = ctx;

  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  scene.add(group);

  const hullMat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.hull.map, 1.2, 0.8), normalMap: cloneTex(T.hull.normalMap, 1.2, 0.8),
    roughness: 0.6, metalness: 0.22,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2f323a, roughness: 0.48, metalness: 0.72 });
  const midMetal = new THREE.MeshStandardMaterial({ color: 0x565b66, roughness: 0.45, metalness: 0.7 });
  const yellowPaint = new THREE.MeshStandardMaterial({ color: 0xf5b51f, roughness: 0.5, metalness: 0.18 });
  const orangePaint = new THREE.MeshStandardMaterial({ color: 0xe97f33, roughness: 0.5, metalness: 0.18 });
  const tealGlow = new THREE.MeshStandardMaterial({ color: 0x9fe6d6, emissive: 0x3fb8a0, emissiveIntensity: 1.7, roughness: 0.4 });
  const warmGlow = new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffd28a, emissiveIntensity: 2.2, roughness: 0.4 });
  const tailGlow = new THREE.MeshStandardMaterial({ color: 0xff9a8a, emissive: 0xff3b2f, emissiveIntensity: 2.0, roughness: 0.4 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x26282e, roughness: 0.92, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9fe6d6, transparent: true, opacity: 0.3, roughness: 0.12, metalness: 0.3,
    emissive: 0x1c6a60, emissiveIntensity: 0.4, depthWrite: false,
  });
  const crateMat = new THREE.MeshStandardMaterial({ map: cloneTex(T.crate.map, 1, 1), normalMap: cloneTex(T.crate.normalMap, 1, 1), roughness: 0.65, metalness: 0.15 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: cloneTex(T.hazard.map, 2, 0.4), normalMap: cloneTex(T.hazard.normalMap, 2, 0.4), roughness: 0.62, metalness: 0.2 });

  const addBox = (w, h, d, x, y, z, mat, r = 0.05, rx = 0, ry = 0, rz = 0) => {
    const geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45));
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const addCyl = (rt, rb, h, x, y, z, mat, { seg = 16, rx = 0, ry = 0, rz = 0 } = {}) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // chassis
  addBox(1.5, 0.26, 2.9, 0, 0.56, 0, darkMetal, 0.08);
  addBox(1.86, 0.44, 3.3, 0, 0.86, 0, hullMat, 0.14);
  addBox(0.16, 0.3, 2.9, -0.97, 0.8, 0, yellowPaint, 0.06);
  addBox(0.16, 0.3, 2.9, 0.97, 0.8, 0, yellowPaint, 0.06);
  // nose + bumper
  addBox(1.5, 0.26, 0.5, 0, 0.98, 1.5, orangePaint, 0.1);
  addBox(1.9, 0.16, 0.16, 0, 0.66, 1.72, darkMetal, 0.05);
  addBox(1.6, 0.1, 0.05, 0, 0.66, 1.81, hazardMat, 0.02);
  // headlights
  for (const sx of [-0.55, 0.55]) {
    addBox(0.36, 0.24, 0.1, sx, 0.9, 1.7, darkMetal, 0.04);
    addBox(0.28, 0.16, 0.08, sx, 0.9, 1.74, warmGlow, 0.03);
  }
  // tail lights
  for (const sx of [-0.6, 0.6]) addBox(0.22, 0.12, 0.06, sx, 0.9, -1.68, tailGlow, 0.02);
  // cargo rack + crates
  addBox(1.5, 0.08, 0.9, 0, 1.12, -1.25, midMetal, 0.03);
  addBox(0.55, 0.55, 0.55, -0.36, 1.43, -1.3, crateMat, 0.05, 0, 0.15, 0);
  addBox(0.55, 0.55, 0.55, 0.36, 1.43, -1.3, crateMat, 0.05, 0, -0.12, 0);
  // cockpit
  addBox(1.3, 0.08, 1.2, 0, 1.1, -0.1, darkMetal, 0.03);
  addBox(0.64, 0.14, 0.62, 0, 1.2, -0.28, darkMetal, 0.05);
  addBox(0.64, 0.66, 0.14, 0, 1.56, -0.62, darkMetal, 0.05);
  addBox(0.4, 0.18, 0.16, 0, 1.94, -0.62, yellowPaint, 0.05);
  addBox(1.3, 0.2, 0.3, 0, 1.2, 0.5, darkMetal, 0.05);
  addBox(0.5, 0.1, 0.04, 0, 1.26, 0.34, tealGlow, 0.02);
  const wheelSteer = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 20), darkMetal);
  wheelSteer.position.set(0, 1.42, 0.22);
  wheelSteer.rotation.x = -0.55;
  wheelSteer.castShadow = true;
  group.add(wheelSteer);
  addCyl(0.03, 0.03, 0.34, 0, 1.34, 0.36, midMetal, { rx: -0.55, seg: 8 });
  // roll cage + roof
  for (const [px, pz] of [[-0.72, 0.62], [0.72, 0.62], [-0.72, -0.72], [0.72, -0.72]]) {
    addCyl(0.045, 0.045, 0.96, px, 1.58, pz, darkMetal, { seg: 10 });
  }
  addBox(1.66, 0.1, 1.56, 0, 2.06, -0.05, yellowPaint, 0.05);
  addBox(1.0, 0.1, 0.12, 0, 2.14, 0.62, darkMetal, 0.03);
  for (const lx of [-0.3, 0, 0.3]) addBox(0.16, 0.07, 0.06, lx, 2.14, 0.69, warmGlow, 0.02);
  // windshield
  addBox(1.36, 0.62, 0.04, 0, 1.62, 0.6, glassMat, 0.02, -0.22, 0, 0);
  // antenna + beacon
  addCyl(0.025, 0.025, 0.9, -0.62, 2.5, -0.62, midMetal, { seg: 8 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), tailGlow);
  beacon.position.set(-0.62, 2.98, -0.62);
  group.add(beacon);
  const beaconGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xff5a44, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  beaconGlow.position.copy(beacon.position);
  beaconGlow.scale.set(0.9, 0.9, 1);
  group.add(beaconGlow);
  // side decals
  for (const side of [-1, 1]) {
    const mat = new THREE.MeshBasicMaterial({ map: T.decals.mta.map, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), mat);
    decal.position.set(side * 1.06, 0.8, 0.15);
    decal.rotation.y = side * Math.PI / 2;
    group.add(decal);
  }
  // headlight beam
  const headlight = new THREE.SpotLight(0xffe2b0, 34, 26, 0.52, 0.6, 1.2);
  headlight.position.set(0, 1.0, 1.8);
  headlight.target.position.set(0, 0.1, 9);
  group.add(headlight, headlight.target);

  // wheels
  const wheels = [];
  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 20);
  const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.36, 12);
  const capGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.38, 10);
  for (const wz of [1.2, 0, -1.2]) {
    for (const sx of [-1.08, 1.08]) {
      const wg = new THREE.Group();
      wg.position.set(sx, 0.42, wz);
      wg.rotation.order = 'YXZ';
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.rotation.z = Math.PI / 2; tire.castShadow = true; tire.receiveShadow = true;
      wg.add(tire);
      const hub = new THREE.Mesh(hubGeo, yellowPaint);
      hub.rotation.z = Math.PI / 2; hub.castShadow = true;
      wg.add(hub);
      const cap = new THREE.Mesh(capGeo, darkMetal);
      cap.rotation.z = Math.PI / 2;
      wg.add(cap);
      group.add(wg);
      wheels.push({ group: wg, front: wz > 0.5 });
      // suspension arm + fender
      addBox(0.5, 0.08, 0.14, sx * 0.76, 0.5, wz, midMetal, 0.03);
      addBox(0.3, 0.08, 0.92, sx * 0.98, 0.94, wz, yellowPaint, 0.03);
    }
  }

  // -------------------------------------------------------------------------
  // State + driving
  // -------------------------------------------------------------------------
  const pos = new THREE.Vector3(ROVER_PARK.x, 0, ROVER_PARK.z);
  let yaw = ROVER_PARK.yaw;
  let speed = 0;
  let steerVis = 0;
  let pitch = 0, roll = 0, wheelSpin = 0;

  const applyTransform = () => {
    group.position.copy(pos);
    group.rotation.set(pitch, yaw, roll);
    for (const w of wheels) {
      w.group.rotation.x = wheelSpin;
      w.group.rotation.y = w.front ? steerVis : 0;
    }
  };

  const blockedAt = (x, z, y) => {
    if (x < -106 || x > 106 || z < -106 || z > 106) return true;
    // station building (including the door opening), padded by the rover half-length
    if (x > -8.7 && x < 8.7 && z > -24.4 && z < -8.9) return true;
    for (const b of colliders) {
      if (b.maxY < y + 0.6) continue;
      const cx = clamp(x, b.minX, b.maxX), cz = clamp(z, b.minZ, b.maxZ);
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < 1.55 * 1.55) return true;
    }
    return false;
  };

  const reset = () => {
    pos.set(ROVER_PARK.x, groundAt(ROVER_PARK.x, ROVER_PARK.z), ROVER_PARK.z);
    yaw = ROVER_PARK.yaw;
    speed = 0; steerVis = 0; pitch = 0; roll = 0;
    applyTransform();
  };

  const stop = () => { speed = 0; };

  const update = (dt, input) => {
    const fwdIn = input.fwd || 0, steerIn = input.steer || 0;
    if (fwdIn > 0) speed += 9.0 * fwdIn * dt;
    else if (fwdIn < 0) speed += (speed > 0.4 ? -18.0 : -6.5) * dt;
    else speed -= speed * Math.min(1, 1.5 * dt);
    if (input.brake) speed -= speed * Math.min(1, 7 * dt);
    speed = clamp(speed, -5.5, 13.5);
    if (Math.abs(speed) < 0.02 && fwdIn === 0) speed = 0;

    const turn = steerIn * 1.45 * dt * clamp(Math.abs(speed) / 4.5, 0, 1) * Math.sign(speed || 1);
    yaw -= turn;
    steerVis += ((steerIn * 0.45) - steerVis) * (1 - Math.exp(-10 * dt));

    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const nx = pos.x + fx * speed * dt, nz = pos.z + fz * speed * dt;
    if (!blockedAt(nx, nz, pos.y)) { pos.x = nx; pos.z = nz; }
    else if (!blockedAt(nx, pos.z, pos.y)) { pos.x = nx; speed *= 0.6; }
    else if (!blockedAt(pos.x, nz, pos.y)) { pos.z = nz; speed *= 0.6; }
    else { speed = 0; }

    const gy = groundAt(pos.x, pos.z);
    pos.y += (gy - pos.y) * (1 - Math.exp(-14 * dt));

    const hF = groundAt(pos.x + fx * 1.35, pos.z + fz * 1.35);
    const hB = groundAt(pos.x - fx * 1.35, pos.z - fz * 1.35);
    const targetPitch = -Math.atan2(hF - hB, 2.7);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const hX = groundAt(pos.x + rx * 1.0, pos.z + rz * 1.0);
    const hXm = groundAt(pos.x - rx * 1.0, pos.z - rz * 1.0);
    const targetRoll = Math.atan2(hX - hXm, 2.0);
    pitch += (targetPitch - pitch) * (1 - Math.exp(-10 * dt));
    roll += (targetRoll - roll) * (1 - Math.exp(-10 * dt));

    wheelSpin += (speed * dt) / 0.42;
    applyTransform();
  };

  reset();

  return {
    group, pos, wheels,
    update, reset, stop,
    get yaw() { return yaw; },
    get speed() { return speed; },
  };
}
