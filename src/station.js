import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { AST_CENTER, ASTEROID_R } from './terrain.js';
import { LANDER_POS } from './lander.js';

// ---------------------------------------------------------------------------
// The space station "NA-1" in orbit above the asteroid. It carries the ship
// guns, the trade rocket and the crew shops. Local space: +Z is the nose
// (orbit direction), +Y points away from the asteroid, -Y (belly) faces the
// rock and carries the gun mounts.
// ---------------------------------------------------------------------------
export const STATION_ORBIT_RADIUS = 46;
export const STATION_ALTITUDE = 16;
const ORBIT_SPEED = 0.07;

const MOUNTS = {
  kanone: [[0, -1.78, 2.9], [-1.6, -1.78, 1.3], [1.6, -1.78, 1.3]],
  raketen: [[-1.6, -1.78, -0.3], [1.6, -1.78, -0.3]],
  railgun: [[-1.6, -1.78, -2.3], [1.6, -1.78, -2.3]],
};
export const STATION_MOUNTS = MOUNTS;

export function buildStation({ scene, T, earthPos }) {
  const group = new THREE.Group();
  scene.add(group);

  const hull = new THREE.MeshStandardMaterial({ color: 0xdedad0, roughness: 0.44, metalness: 0.32 });
  const hullWarm = new THREE.MeshStandardMaterial({ color: 0xb9b5aa, roughness: 0.5, metalness: 0.3 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.46, metalness: 0.28, emissive: 0x301000, emissiveIntensity: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.5, metalness: 0.62 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.36, metalness: 0.82 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x13202c, roughness: 0.12, metalness: 0.55, emissive: 0xffc678, emissiveIntensity: 0.95 });
  const glassCyan = new THREE.MeshStandardMaterial({ color: 0x10202a, roughness: 0.15, metalness: 0.5, emissive: 0x5fd0ff, emissiveIntensity: 1.1 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x2b4a82, roughness: 0.28, metalness: 0.6, emissive: 0x0a1a3a, emissiveIntensity: 0.4 });
  const glowWarm = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x8fe6ff, toneMapped: false });
  const engineMat = new THREE.MeshBasicMaterial({ color: 0x9fe0ff, toneMapped: false });

  const rb = (w, h, d, r, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) * 0.45)), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const cyl = (rt, rb_, h, mat, x, y, z, rx = 0, ry = 0, rz = 0, seg = 18) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb_, h, seg), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // --- main hull ---
  rb(5.4, 2.5, 11.2, 0.6, hull, 0, 0, 0);
  rb(4.7, 0.34, 10.4, 0.12, dark, 0, -1.38, 0);
  rb(5.46, 0.5, 1.6, 0.1, orange, 0, 0.72, 2.9);
  rb(5.46, 0.5, 0.7, 0.1, orange, 0, 0.72, -2.7);
  rb(0.18, 0.34, 8.6, 0.05, orange, -2.72, 0.1, 0.2);
  rb(0.18, 0.34, 8.6, 0.05, orange, 2.72, 0.1, 0.2);
  // belly rails at the gun hardpoints
  rb(0.28, 0.2, 9.4, 0.05, orange, -2.0, -1.62, 0.2);
  rb(0.28, 0.2, 9.4, 0.05, orange, 2.0, -1.62, 0.2);

  // --- bridge at the nose (+z) ---
  rb(3.5, 1.75, 2.8, 0.5, hull, 0, 1.1, 4.0);
  rb(2.7, 0.55, 0.28, 0.12, glass, 0, 1.32, 5.4);
  rb(0.2, 0.5, 1.6, 0.08, glass, 1.7, 1.24, 4.3);
  rb(0.2, 0.5, 1.6, 0.08, glass, -1.7, 1.24, 4.3);
  rb(3.7, 0.42, 1.0, 0.16, orange, 0, 0.38, 5.05);
  rb(3.2, 0.26, 0.5, 0.1, dark, 0, 0.1, 5.42);
  const noseL = new THREE.Mesh(new THREE.CircleGeometry(0.11, 14), glowWarm);
  noseL.position.set(-1.0, 0.72, 5.56); group.add(noseL);
  const noseR = noseL.clone(); noseR.position.x = 1.0; group.add(noseR);

  // --- roof: superstructure, dish, mast, beacons ---
  rb(2.6, 0.85, 4.6, 0.24, dark, 0, 1.66, -1.3);
  rb(1.5, 0.5, 2.4, 0.16, hullWarm, 0, 2.25, -1.6);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), steel);
  dish.position.set(-1.1, 2.95, -2.6); dish.rotation.set(0.9, 0.4, 0.2); dish.castShadow = true; group.add(dish);
  cyl(0.05, 0.06, 0.5, dark, -1.1, 2.58, -2.6);
  cyl(0.04, 0.05, 1.1, steel, 1.25, 2.95, -2.9);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff8a7a, emissive: 0xff3b2f, emissiveIntensity: 2.4, roughness: 0.4 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), beaconMat);
  beacon.position.set(1.25, 3.52, -2.9); group.add(beacon);
  const beacon2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), beaconMat);
  beacon2.position.set(0, 1.55, -5.62); group.add(beacon2);

  // --- side solar wings ---
  for (const sx of [-1, 1]) {
    cyl(0.12, 0.12, 1.9, steel, sx * 3.65, 0.1, -0.5, 0, 0, Math.PI / 2);
    rb(7.4, 0.16, 3.9, 0.05, dark, sx * 8.1, 0.1, -0.5);
    rb(7.1, 0.1, 3.6, 0.04, panel, sx * 8.1, 0.22, -0.5);
    rb(0.3, 0.2, 3.9, 0.05, orange, sx * 4.75, 0.1, -0.5);
    rb(6.9, 0.06, 0.12, 0.02, steel, sx * 8.1, 0.28, -0.5);
    rb(0.12, 0.06, 3.5, 0.02, steel, sx * 8.1, 0.28, -0.5);
  }

  // --- side engine pods ---
  for (const sx of [-1, 1]) {
    cyl(0.72, 0.72, 6.2, hullWarm, sx * 2.55, -0.45, -1.6, Math.PI / 2, 0, 0);
    cyl(0.76, 0.76, 0.34, orange, sx * 2.55, -0.45, 1.2, Math.PI / 2, 0, 0);
    cyl(0.76, 0.76, 0.26, dark, sx * 2.55, -0.45, -3.1, Math.PI / 2, 0, 0);
    const podGlow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 18), engineMat);
    podGlow.position.set(sx * 2.55, -0.45, -4.76); podGlow.rotation.y = Math.PI; group.add(podGlow);
  }

  // --- rear engines ---
  for (const ex of [-1.15, 0, 1.15]) {
    const ey = ex === 0 ? 0.2 : -0.1;
    cyl(0.42, 0.62, 1.1, steel, ex, ey, -5.95, Math.PI / 2, 0, 0);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.44, 18), engineMat);
    inner.position.set(ex, ey, -6.52); inner.rotation.y = Math.PI; group.add(inner);
  }
  rb(5.0, 0.34, 0.5, 0.1, dark, 0, -1.0, -5.6);

  // engine glow sprites
  const engineSprites = [];
  for (const ex of [-1.15, 0, 1.15]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: T.glow.map, color: 0x8fd4ff, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sp.position.set(ex, ex === 0 ? 0.2 : -0.1, -6.9);
    sp.scale.set(2.4, 2.4, 1);
    group.add(sp);
    engineSprites.push(sp);
  }
  const underLight = new THREE.PointLight(0xffc27a, 20, 26, 1.8);
  underLight.position.set(0, -3.0, 1.0);
  group.add(underLight);

  // --- hardpoints + gun models (hidden until bought) ---
  const muzzles = { kanone: [], raketen: [], railgun: [] };
  const gunGroups = { kanone: [], raketen: [], railgun: [] };
  const buildGun = (kind, idx) => {
    const g = new THREE.Group();
    const add = (mesh) => { mesh.castShadow = true; g.add(mesh); return mesh; };
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.22, 16), dark));
    if (kind === 'kanone') {
      add(new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.34, 0.72, 2, 0.08), hullWarm)).position.set(0, -0.24, 0);
      const b = add(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 1.5, 10), steel));
      b.position.set(0, -1.1, 0.05);
      const tip = add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10), orange));
      tip.position.set(0, -1.82, 0.05);
    } else if (kind === 'raketen') {
      add(new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.46, 1.25, 2, 0.1), hullWarm)).position.set(0, -0.34, 0);
      for (const z of [-0.28, 0.28]) {
        const tube = add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.9, 12), dark));
        tube.position.set(0, -0.78, z);
        const tip = add(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 12), orange));
        tip.position.set(0, -1.34, z); tip.rotation.x = Math.PI;
      }
    } else {
      add(new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.4, 1.0, 2, 0.08), dark)).position.set(0, -0.28, 0);
      for (const z of [-0.16, 0.16]) {
        const rail = add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.5, 8), steel));
        rail.position.set(0, -1.5, z);
      }
      for (const y of [-0.7, -1.3, -1.9]) {
        const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 18), orange));
        ring.position.set(0, y, 0); ring.rotation.x = Math.PI / 2;
      }
    }
    g.visible = false;
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, kind === 'railgun' ? -2.8 : kind === 'raketen' ? -1.5 : -1.95, 0);
    g.add(muzzle);
    muzzles[kind].push(muzzle);
    gunGroups[kind].push(g);
    return g;
  };
  for (const kind of Object.keys(MOUNTS)) {
    MOUNTS[kind].forEach(([x, y, z], i) => {
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.16, 14), steel);
      socket.position.set(x, y + 0.05, z);
      group.add(socket);
      const g = buildGun(kind, i);
      g.position.set(x, y, z);
      group.add(g);
    });
  }

  // --- trade rocket (docked under the belly, launches on sale) ---
  const rocket = new THREE.Group();
  const rocketBody = new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.4, metalness: 0.35 });
  const rocketTip = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.42, metalness: 0.3, emissive: 0x3a1500, emissiveIntensity: 0.6 });
  const rBody = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 2.3, 16), rocketBody);
  rBody.rotation.x = Math.PI / 2; rBody.castShadow = true; rocket.add(rBody);
  const rNose = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.9, 16), rocketTip);
  rNose.rotation.x = Math.PI / 2; rNose.position.z = 1.6; rNose.castShadow = true; rocket.add(rNose);
  const rBand = new THREE.Mesh(new THREE.CylinderGeometry(0.395, 0.395, 0.3, 16), rocketTip);
  rBand.rotation.x = Math.PI / 2; rBand.position.z = 0.2; rocket.add(rBand);
  for (let k = 0; k < 3; k++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.6), rocketTip);
    const a = (k / 3) * Math.PI * 2;
    fin.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, -0.95);
    fin.rotation.z = a + Math.PI / 2;
    rocket.add(fin);
  }
  const rWindow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), glassCyan);
  rWindow.position.set(0, 0.34, 0.8); rocket.add(rWindow);
  const rFlame = new THREE.Sprite(new THREE.SpriteMaterial({
    map: T.glow.map, color: 0xffb060, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  rFlame.position.z = -1.65; rFlame.scale.set(2.0, 2.0, 1); rFlame.visible = false;
  rocket.add(rFlame);
  const rocketLight = new THREE.PointLight(0xffa050, 0, 30, 1.6);
  rocket.add(rocketLight);
  const ROCKET_DOCK = { x: 0, y: -2.55, z: -4.3 };
  const rocketState = { flying: false, t: 0, dir: new THREE.Vector3(0, 0, 1), speed: 0 };
  const dockRocket = () => {
    if (rocket.parent !== group) group.add(rocket);
    rocket.position.set(ROCKET_DOCK.x, ROCKET_DOCK.y, ROCKET_DOCK.z);
    rocket.rotation.set(0, Math.PI / 2, 0);
    rFlame.visible = false;
    rocketLight.intensity = 0;
    rocket.visible = true;
  };
  dockRocket();

  // --- tether from the lander up to the station ---
  const tetherPos = new Float32Array(6);
  const tetherGeo = new THREE.BufferGeometry();
  tetherGeo.setAttribute('position', new THREE.BufferAttribute(tetherPos, 3));
  const tether = new THREE.Line(tetherGeo, new THREE.LineBasicMaterial({ color: 0xffb14a, transparent: true, opacity: 0.45 }));
  tether.frustumCulled = false;
  scene.add(tether);
  const landerTop = new THREE.Vector3(LANDER_POS.x - 0.72, 4.6, LANDER_POS.z - 1.25);
  const bellyW = new THREE.Vector3();

  // -------------------------------------------------------------------------
  // Orbit, animation and API
  // -------------------------------------------------------------------------
  const orbitCenter = new THREE.Vector3(AST_CENTER.x, AST_CENTER.y + ASTEROID_R + STATION_ALTITUDE, AST_CENTER.z);
  const _pos = new THREE.Vector3(), _nose = new THREE.Vector3(), _away = new THREE.Vector3(), _right = new THREE.Vector3();
  const _m4 = new THREE.Matrix4(), _earth = new THREE.Vector3();
  let theta = 0.9;
  const state = { theta: 0, position: new THREE.Vector3(), mounted: 0 };

  group.position.set(orbitCenter.x + Math.cos(theta) * STATION_ORBIT_RADIUS, orbitCenter.y, orbitCenter.z + Math.sin(theta) * STATION_ORBIT_RADIUS);

  const setGuns = (ship) => {
    let total = 0;
    for (const kind of Object.keys(gunGroups)) {
      const lv = (ship[kind] && ship[kind].lv) || 0;
      gunGroups[kind].forEach((g, i) => { g.visible = i < lv; });
      total += lv;
    }
    state.mounted = total;
  };

  const launchTradeRocket = () => {
    // restart from the dock every time
    if (rocket.parent !== group) scene.add(rocket);
    group.updateMatrixWorld(true);
    rocket.position.set(ROCKET_DOCK.x, ROCKET_DOCK.y, ROCKET_DOCK.z);
    rocket.rotation.set(0, Math.PI / 2, 0);
    rocket.updateMatrixWorld(true);
    scene.attach(rocket);
    _earth.copy(earthPos).sub(rocket.position).normalize();
    rocketState.flying = true;
    rocketState.t = 0;
    rocketState.speed = 6;
    rocketState.dir.copy(_earth);
    rocket.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _earth);
    rFlame.visible = true;
    rocketLight.intensity = 40;
  };

  const update = (dt, t) => {
    theta += dt * ORBIT_SPEED;
    state.theta = theta;
    _pos.set(
      orbitCenter.x + Math.cos(theta) * STATION_ORBIT_RADIUS,
      orbitCenter.y + Math.sin(t * 0.45) * 0.9,
      orbitCenter.z + Math.sin(theta) * STATION_ORBIT_RADIUS
    );
    state.position.copy(_pos);
    _nose.set(-Math.sin(theta), 0, Math.cos(theta));
    _away.subVectors(_pos, AST_CENTER).normalize();
    _nose.addScaledVector(_away, -_nose.dot(_away)).normalize();
    _right.crossVectors(_away, _nose).normalize();
    _m4.makeBasis(_right, _away, _nose);
    group.quaternion.setFromRotationMatrix(_m4);
    // gentle roll around the vertical body axis for a living silhouette
    group.rotateY(Math.sin(t * 0.35) * 0.12);
    group.position.copy(_pos);

    const pulse = 0.5 + 0.5 * Math.sin(t * 3.1);
    beaconMat.emissiveIntensity = 1.0 + pulse * 2.8;
    underLight.intensity = 16 + Math.sin(t * 5.1) * 3;
    const flick = 0.55 + Math.random() * 0.25;
    for (const sp of engineSprites) sp.material.opacity = flick;

    // tether to the lander
    group.updateMatrixWorld(true);
    bellyW.set(0, -1.9, -1.6).applyMatrix4(group.matrixWorld);
    tetherPos[0] = landerTop.x; tetherPos[1] = landerTop.y; tetherPos[2] = landerTop.z;
    tetherPos[3] = bellyW.x; tetherPos[4] = bellyW.y; tetherPos[5] = bellyW.z;
    tetherGeo.attributes.position.needsUpdate = true;

    // trade rocket flight
    if (rocketState.flying) {
      rocketState.t += dt;
      rocketState.speed = Math.min(46, rocketState.speed + dt * 9);
      rocket.position.addScaledVector(rocketState.dir, rocketState.speed * dt);
      rocketLight.intensity = Math.max(0, rocketLight.intensity - dt * 4);
      const s = 1.7 + Math.random() * 0.8;
      rFlame.scale.set(s, s, 1);
      if (rocketState.t > 16) {
        rocketState.flying = false;
        dockRocket();
      }
    }
    // keep the docked rocket under the belly with the station
    if (!rocketState.flying && rocket.parent === group) {
      rocket.position.set(ROCKET_DOCK.x, ROCKET_DOCK.y, ROCKET_DOCK.z);
    }
  };

  const muzzlePos = new THREE.Vector3();
  const muzzleAt = (kind, index) => {
    const list = muzzles[kind];
    if (!list || !list.length) return null;
    const m = list[index % list.length];
    group.updateMatrixWorld(true);
    return m.getWorldPosition(muzzlePos);
  };

  update(0, 0);

  return {
    group, state, update, setGuns, launchTradeRocket, muzzleAt,
    muzzles, gunGroups, rocket,
    get rocketFlying() { return rocketState.flying; },
    position: state.position,
  };
}
