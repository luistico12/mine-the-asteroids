import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeFlameMaterial } from './space-fx.js';
import { STATION_MOUNTS, ROCKET_DOCK } from './station-parts.js';

// Station hardpoints, ship gun models and the docked trade rocket.
// Kanone, Raketen and the trade rocket use Kenney models when loaded; the
// railgun and every missing model fall back to the procedural build.
export function buildStationGuns(group, M, H, K = null) {
  const { rb, box } = H;
  const { hullWarm, orange, dark, steel, steelDark, glassCyan } = M;
  const muzzles = { kanone: [], raketen: [], railgun: [] };
  const gunGroups = { kanone: [], raketen: [], railgun: [] };
  const kenneyTurret = { kanone: K && K.turret_single, raketen: K && K.turret_double };

  const buildKenneyGun = (kind) => {
    const g = new THREE.Group();
    const add = (mesh) => { mesh.castShadow = true; g.add(mesh); return mesh; };
    // swivel ring under the hull mount
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.2, 16), dark));
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.1, 14), orange)).position.set(0, -0.13, 0);
    const inner = new THREE.Group();
    inner.add(kenneyTurret[kind].clone(true));
    inner.scale.setScalar(kind === 'kanone' ? 1.85 : 1.7);
    // Kenney turrets stand upright: hang them upside down under the belly
    // and tilt the barrels forward-down so they read as ventral guns.
    inner.rotation.set(Math.PI + 0.42, 0, 0);
    g.add(inner);
    inner.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(inner);
    inner.position.y -= bounds.max.y + 0.06;
    inner.position.x -= (bounds.min.x + bounds.max.x) / 2;
    inner.position.z -= (bounds.min.z + bounds.max.z) / 2;
    inner.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, kind === 'kanone' ? -1.75 : -1.6, 0.3);
    g.add(muzzle);
    muzzles[kind].push(muzzle);
    gunGroups[kind].push(g);
    g.visible = false;
    return g;
  };

  const buildGun = (kind) => {
    if (kenneyTurret[kind]) return buildKenneyGun(kind);
    const g = new THREE.Group();
    const add = (mesh) => { mesh.castShadow = true; g.add(mesh); return mesh; };
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.22, 16), dark));
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.1, 14), orange)).position.set(0, -0.14, 0);
    if (kind === 'kanone') {
      add(new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.34, 0.72, 2, 0.08), hullWarm)).position.set(0, -0.24, 0);
      const b = add(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 1.5, 10), steel));
      b.position.set(0, -1.1, 0.05);
      add(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 14), orange)).position.set(0, -0.62, 0.05);
      add(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 14), dark)).position.set(0, -1.3, 0.05);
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
  for (const kind of Object.keys(STATION_MOUNTS)) {
    STATION_MOUNTS[kind].forEach(([x, y, z], i) => {
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.16, 14), steel);
      socket.position.set(x, y + 0.05, z);
      group.add(socket);
      const g = buildGun(kind, i);
      g.position.set(x, y, z);
      group.add(g);
    });
  }
  return { muzzles, gunGroups };
}

export function buildTradeRocket(T, M, H, K = null) {
  const { orange, dark, glassCyan } = M;
  const rocket = new THREE.Group();
  const kCraft = K && K.craft_cargoB;
  let tailZ = -1.7;

  if (kCraft) {
    // Kenney cargo craft as the trade shuttle: nose +Z, belly docked, flame
    // anchors follow the real rear end of the model.
    const scale = 1.55;
    const craft = kCraft.clone(true);
    craft.scale.setScalar(scale);
    craft.position.y = -0.45 * scale; // hull centre on the rocket origin
    craft.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    rocket.add(craft);
    tailZ = -1.25 * scale;
    // warm cabin glow so the dark windows read at night
    const cabin = new THREE.PointLight(0x8fd8ff, 6, 8, 2);
    cabin.position.set(0, 0.35, 1.25);
    rocket.add(cabin);
  } else {
    const rocketBody = new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.36, metalness: 0.4, envMapIntensity: 0.9 });
    const rocketTip = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.4, metalness: 0.32, emissive: 0x3a1500, emissiveIntensity: 0.6 });
    const rocketDark = new THREE.MeshStandardMaterial({ color: 0x23272f, roughness: 0.42, metalness: 0.7, envMapIntensity: 0.9 });
    const rBody = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 2.3, 20), rocketBody);
    rBody.rotation.x = Math.PI / 2; rBody.castShadow = true; rocket.add(rBody);
    const rNose = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.95, 20), rocketTip);
    rNose.rotation.x = Math.PI / 2; rNose.position.z = 1.62; rNose.castShadow = true; rocket.add(rNose);
    const rTip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.35, 8), rocketTip);
    rTip.rotation.x = Math.PI / 2; rTip.position.z = 2.22; rocket.add(rTip);
    const rBand = new THREE.Mesh(new THREE.CylinderGeometry(0.395, 0.395, 0.3, 20), rocketTip);
    rBand.rotation.x = Math.PI / 2; rBand.position.z = 0.2; rocket.add(rBand);
    const rBand2 = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.1, 20), rocketDark);
    rBand2.rotation.x = Math.PI / 2; rBand2.position.z = -0.55; rocket.add(rBand2);
    const rEngine = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.42, 20, 1, true), rocketDark);
    rEngine.rotation.x = Math.PI / 2; rEngine.position.z = -1.33; rocket.add(rEngine);
    const rNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.36, 0.26, 20, 1, true), rocketDark);
    rNozzle.rotation.x = Math.PI / 2; rNozzle.position.z = -1.62; rocket.add(rNozzle);
    for (let k = 0; k < 3; k++) {
      const fin = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.72, 0.72, 2, 0.03), rocketTip);
      const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
      fin.position.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, -1.0);
      fin.rotation.z = a + Math.PI / 2;
      rocket.add(fin);
    }
    const rWindow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), glassCyan);
    rWindow.position.set(0, 0.35, 0.85); rocket.add(rWindow);
    const rWindowRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 8, 16), rocketDark);
    rWindowRim.position.set(0, 0.35, 0.85); rocket.add(rWindowRim);
    for (const sx of [-1, 1]) {
      const rcs = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.22), rocketDark);
      rcs.position.set(sx * 0.4, 0.06, 1.05); rocket.add(rcs);
    }
    void orange; void dark;
  }

  const rFlame = new THREE.Sprite(new THREE.SpriteMaterial({
    map: T.glow.map, color: 0xffb060, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  rFlame.position.z = tailZ - 0.3; rFlame.scale.set(2.2, 2.2, 1); rFlame.visible = false;
  rocket.add(rFlame);
  // shader exhaust plume cone behind the nozzle while flying
  const plumeGeo = new THREE.ConeGeometry(kCraft ? 0.64 : 0.46, kCraft ? 5.8 : 5.0, 16, 1, true);
  plumeGeo.rotateX(-Math.PI / 2); // tip points -z (behind), base at +z
  plumeGeo.translate(0, 0, -(kCraft ? 5.8 : 5.0)); // base at z=0 (nozzle), tip behind
  const plumeMat = makeFlameMaterial({ speed: 17, opacity: 0.95 });
  const rPlume = new THREE.Mesh(plumeGeo, plumeMat);
  rPlume.position.z = tailZ - 0.1; rPlume.visible = false; rocket.add(rPlume);
  // thin white-hot inner core
  const coreGeo = new THREE.ConeGeometry(kCraft ? 0.3 : 0.2, kCraft ? 3.6 : 3.2, 12, 1, true);
  coreGeo.rotateX(-Math.PI / 2); coreGeo.translate(0, 0, -(kCraft ? 3.6 : 3.2));
  const coreMat = makeFlameMaterial({ core: 0xffffff, mid: 0xbfe6ff, edge: 0x6fb8ff, speed: 24, opacity: 0.85 });
  const rCore = new THREE.Mesh(coreGeo, coreMat);
  rCore.position.z = tailZ - 0.1; rCore.visible = false; rocket.add(rCore);
  const rocketLight = new THREE.PointLight(0xffa050, 0, 30, 1.6);
  rocketLight.position.z = tailZ - 0.4;
  rocket.add(rocketLight);
  return { rocket, rFlame, rPlume, rCore, plumeMat, coreMat, rocketLight };
}
