import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeFlameMaterial } from './space-fx.js';
import { STATION_MOUNTS } from './station-parts.js';

// Station hardpoints, nine ship gun families and the docked trade rocket.
// Every gun is a procedural model hanging under its belly socket, pointing
// down toward the asteroid. Bought guns are shown per mount: count = lv.
export function buildStationGuns(group, M, H, K = null) {
  const {
    hull, hullWarm, hullBlue, hullDark, orange, orangeHot, dark, steel, steelDark, glassCyan, glass, glowWarm, glowCyan, hazard,
  } = M;
  const muzzles = {};
  const gunGroups = {};
  for (const kind of Object.keys(STATION_MOUNTS)) { muzzles[kind] = []; gunGroups[kind] = []; }

  // local extras for the weapon models
  const violet = new THREE.MeshStandardMaterial({ color: 0x5a35b8, roughness: 0.35, metalness: 0.5, emissive: 0x5a24ff, emissiveIntensity: 1.5 });
  const violetHot = new THREE.MeshBasicMaterial({ color: 0xb78cff, toneMapped: false });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc24a, roughness: 0.3, metalness: 0.85, emissive: 0x6a3c00, emissiveIntensity: 0.7 });
  const goldHot = new THREE.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false });
  const redHot = new THREE.MeshBasicMaterial({ color: 0xff6a4a, toneMapped: false });
  const blackCore = new THREE.MeshStandardMaterial({ color: 0x07060d, roughness: 0.18, metalness: 0.5 });

  const buildGun = (kind) => {
    const g = new THREE.Group();
    const add = (mesh) => { mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; };
    const rb = (w, h, d, r, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = add(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45)), mat));
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m;
    };
    const bx = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat));
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m;
    };
    const cy = (rt, rb2, h, mat, x, y, z, rx = 0, ry = 0, rz = 0, seg = 14) => {
      const m = add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb2, h, seg), mat));
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m;
    };
    const to = (radius, tube, mat, x, y, z, rx = 0, ry = 0, rz = 0, seg = 20) => {
      const m = add(new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, seg), mat));
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m;
    };
    const sp = (r, mat, x, y, z, seg = 12) => {
      const m = add(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 2)), mat));
      m.position.set(x, y, z); return m;
    };
    const co = (r, h, mat, x, y, z) => {
      const m = add(new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), mat));
      m.position.set(x, y, z); return m;
    };

    // common swivel socket under the hull hardpoint
    cy(0.34, 0.42, 0.2, dark, 0, 0.0, 0, 0, 0, 0, 16);
    cy(0.27, 0.31, 0.1, orange, 0, -0.13, 0, 0, 0, 0, 14);
    to(0.36, 0.045, steelDark, 0, -0.09, 0, Math.PI / 2, 0, 0, 22);

    let muzzleY = -2.0;

    if (kind === 'kanone') {
      // Turret: armoured housing, single long barrel, cooling rings, ammo drum
      rb(0.74, 0.44, 0.82, 0.13, hullWarm, 0, -0.34, 0);
      rb(0.82, 0.18, 0.88, 0.06, orange, 0, -0.52, 0);
      rb(0.5, 0.2, 0.6, 0.06, hullBlue, 0, -0.2, -0.02);
      cy(0.065, 0.085, 0.95, steel, 0, -1.09, 0.05);
      cy(0.1, 0.1, 0.5, steelDark, 0, -0.82, 0.05);
      for (const ry of [-0.72, -0.94, -1.46]) to(0.095, 0.028, dark, 0, ry, 0.05, Math.PI / 2, 0, 0, 14);
      cy(0.115, 0.115, 0.2, orangeHot, 0, -1.78, 0.05);
      cy(0.085, 0.085, 0.12, dark, 0, -1.92, 0.05);
      cy(0.17, 0.17, 0.3, hullDark, 0.46, -0.4, 0, 0, 0, Math.PI / 2, 16);
      to(0.17, 0.035, orange, 0.46, -0.4, 0, 0, Math.PI / 2, 0, 16);
      sp(0.06, glowCyan, 0, -0.34, 0.42);
      bx(0.1, 0.3, 0.08, steelDark, -0.36, -0.34, 0.3);
      muzzleY = -2.0;
    } else if (kind === 'autocannon') {
      // Twin-barrel autocannon with recoil sleeves and a belt-fed ammo box
      rb(0.88, 0.46, 0.86, 0.13, hullWarm, 0, -0.36, 0);
      rb(0.92, 0.16, 0.62, 0.06, hullBlue, 0, -0.58, 0);
      rb(0.36, 0.4, 0.52, 0.07, hullDark, -0.62, -0.38, 0);
      rb(0.1, 0.2, 0.4, 0.03, orange, -0.82, -0.38, 0);
      for (const sx of [-0.2, 0.2]) {
        cy(0.055, 0.07, 1.0, steel, sx, -1.12, 0.08);
        cy(0.095, 0.095, 0.5, steelDark, sx, -0.86, 0.08);
        to(0.1, 0.028, orange, sx, -0.66, 0.08, Math.PI / 2, 0, 0, 14);
        cy(0.085, 0.085, 0.26, dark, sx, -1.74, 0.08);
        cy(0.09, 0.09, 0.14, orangeHot, sx, -1.94, 0.08);
        bx(0.035, 0.5, 0.08, steelDark, sx, -0.44, 0.08);
      }
      bx(0.52, 0.1, 0.12, dark, 0, -1.32, 0.08);
      bx(0.7, 0.08, 0.1, orange, 0, -0.82, 0.08);
      sp(0.055, glowCyan, 0, -0.36, 0.44);
      muzzleY = -2.08;
    } else if (kind === 'seismic') {
      // Seismic ram: heavy frame, hydraulic pistons, spring coils, tamping plate
      rb(0.92, 0.5, 0.96, 0.14, hullBlue, 0, -0.38, 0);
      bx(0.05, 0.32, 0.84, hazard, 0.47, -0.38, 0);
      bx(0.05, 0.32, 0.84, hazard, -0.47, -0.38, 0);
      rb(0.7, 0.16, 0.78, 0.05, orange, 0, -0.6, 0);
      for (const sx of [-0.31, 0.31]) {
        cy(0.07, 0.07, 1.25, steel, sx, -0.86, 0);
        cy(0.1, 0.1, 0.2, steelDark, sx, -0.62, 0);
        to(0.085, 0.03, orangeHot, sx, -1.4, 0, Math.PI / 2, 0, 0, 14);
      }
      cy(0.22, 0.26, 0.78, dark, 0, -0.94, 0);
      cy(0.13, 0.13, 0.62, steel, 0, -1.56, 0);
      to(0.2, 0.045, orangeHot, 0, -1.12, 0, Math.PI / 2, 0, 0, 18);
      to(0.17, 0.04, steelDark, 0, -1.24, 0, Math.PI / 2, 0, 0, 18);
      to(0.15, 0.035, orangeHot, 0, -1.42, 0, Math.PI / 2, 0, 0, 18);
      cy(0.36, 0.4, 0.16, steelDark, 0, -1.88, 0, 0, 0, 0, 20);
      to(0.36, 0.05, orange, 0, -1.8, 0, Math.PI / 2, 0, 0, 22);
      sp(0.07, redHot, 0.3, -0.32, 0.48);
      muzzleY = -2.05;
    } else if (kind === 'raketen') {
      // Rocket launcher: four launch tubes in a 2x2 pod with orange warheads
      rb(0.94, 0.48, 1.02, 0.13, hullWarm, 0, -0.38, 0);
      rb(1.0, 0.16, 0.6, 0.05, hullBlue, 0, -0.6, 0);
      for (const sx of [-0.25, 0.25]) for (const sz of [-0.26, 0.26]) {
        cy(0.15, 0.15, 0.92, dark, sx, -0.86, sz, 0, 0, 0, 14);
        to(0.16, 0.035, orange, sx, -1.32, sz, Math.PI / 2, 0, 0, 16);
        const tip = co(0.11, 0.26, orangeHot, sx, -1.47, sz);
        tip.rotation.x = Math.PI;
        cy(0.1, 0.1, 0.08, steelDark, sx, -0.44, sz);
      }
      for (const sx of [-0.53, 0.53]) { bx(0.08, 0.86, 0.08, steelDark, sx, -0.96, 0); bx(0.08, 0.08, 0.62, steelDark, sx, -1.28, 0); }
      bx(0.4, 0.1, 0.12, orange, 0, -0.66, 0.48);
      sp(0.055, glowCyan, 0.36, -0.38, 0.5);
      muzzleY = -1.68;
    } else if (kind === 'railgun') {
      // Railgun: twin rails with cross-braces, capacitors and a cyan glow channel
      rb(0.9, 0.5, 0.96, 0.11, dark, 0, -0.34, 0);
      rb(0.62, 0.28, 0.66, 0.07, hullBlue, 0, -0.36, -0.58);
      rb(0.94, 0.14, 0.7, 0.05, orange, 0, -0.6, 0);
      for (const sx of [-0.3, 0.3]) { cy(0.11, 0.11, 0.42, steel, sx, -0.42, -0.6, 0, 0, 0, 12); sp(0.07, glowCyan, sx, -0.64, -0.6); }
      for (const sz of [-0.15, 0.15]) {
        bx(0.12, 2.24, 0.09, steel, 0, -1.76, sz);
        bx(0.045, 2.1, 0.05, glowCyan, 0, -1.76, sz * 0.35);
      }
      for (const sx of [-0.17, 0.17]) bx(0.06, 1.9, 0.34, hullDark, sx, -1.72, 0);
      for (const ry of [-0.8, -1.36, -1.92, -2.48]) to(0.3, 0.055, orange, 0, ry, 0, Math.PI / 2, 0, 0, 22);
      to(0.18, 0.035, glowCyan, 0, -2.86, 0, Math.PI / 2, 0, 0, 18);
      muzzleY = -2.95;
    } else if (kind === 'massdriver') {
      // Mass driver: heavy wide-bore barrel with cooling fins and recoil pistons
      rb(1.02, 0.58, 1.02, 0.15, hullWarm, 0, -0.4, 0);
      rb(1.06, 0.18, 0.72, 0.05, orange, 0, -0.68, 0);
      rb(0.8, 0.24, 0.86, 0.06, hullBlue, 0, -0.2, 0);
      cy(0.26, 0.31, 2.0, hullDark, 0, -1.6, 0, 0, 0, 0, 20);
      for (const ry of [-0.82, -1.14, -1.46, -1.78, -2.1]) to(0.32, 0.055, steelDark, 0, ry, 0, Math.PI / 2, 0, 0, 22);
      cy(0.33, 0.33, 0.24, orange, 0, -1.0, 0, 0, 0, 0, 20);
      cy(0.36, 0.36, 0.16, orangeHot, 0, -2.58, 0, 0, 0, 0, 20);
      const bore = new THREE.Mesh(new THREE.CircleGeometry(0.2, 18), glowCyan);
      bore.position.set(0, -2.67, 0); bore.rotation.x = Math.PI / 2; g.add(bore);
      for (const sx of [-0.43, 0.43]) {
        cy(0.07, 0.07, 1.7, steel, sx, -1.26, 0, 0, 0, 0, 10);
        to(0.09, 0.03, orange, sx, -0.72, 0, Math.PI / 2, 0, 0, 14);
        to(0.09, 0.03, orangeHot, sx, -1.86, 0, Math.PI / 2, 0, 0, 14);
      }
      sp(0.055, glowCyan, 0.36, -0.4, 0.52);
      muzzleY = -2.75;
    } else if (kind === 'laserbeam') {
      // Laser emitter: focusing head, big cyan lens and radiator fins
      rb(0.86, 0.46, 0.96, 0.13, dark, 0, -0.33, 0);
      rb(0.92, 0.16, 0.64, 0.05, hullBlue, 0, -0.56, 0);
      for (const sx of [-1, 1]) {
        rb(0.26, 0.52, 0.72, 0.05, steelDark, sx * 0.5, -0.34, 0);
        for (let k = 0; k < 3; k++) bx(0.3, 0.05, 0.6, hullDark, sx * 0.52, -0.54 + k * 0.2, 0);
      }
      cy(0.3, 0.25, 0.5, hullBlue, 0, -0.74, 0, 0, 0, 0, 18);
      to(0.28, 0.06, orange, 0, -0.96, 0, Math.PI / 2, 0, 0, 22);
      const lens = sp(0.21, glowCyan, 0, -1.06, 0, 18);
      lens.scale.y = 0.7;
      to(0.22, 0.045, steel, 0, -1.16, 0, Math.PI / 2, 0, 0, 20);
      cy(0.12, 0.18, 0.42, steel, 0, -1.38, 0, 0, 0, 0, 14);
      sp(0.08, glowCyan, 0, -1.6, 0);
      sp(0.05, glowWarm, -0.3, -0.33, 0.5);
      muzzleY = -1.7;
    } else if (kind === 'orbital') {
      // Orbital strike cannon: golden accelerator coils and an emitter lens
      rb(1.06, 0.48, 1.1, 0.13, hullBlue, 0, -0.35, 0);
      rb(1.1, 0.16, 0.7, 0.05, orange, 0, -0.6, 0);
      for (const sx of [-0.33, 0.33]) {
        bx(0.09, 2.0, 0.09, gold, sx, -1.56, 0.2);
        bx(0.09, 2.0, 0.09, gold, sx, -1.56, -0.2);
        bx(0.09, 0.07, 0.6, steelDark, sx, -0.62, 0);
        bx(0.09, 0.07, 0.6, steelDark, sx, -2.46, 0);
      }
      cy(0.17, 0.2, 1.86, dark, 0, -1.52, 0, 0, 0, 0, 18);
      for (const ry of [-0.82, -1.22, -1.62, -2.02, -2.42]) to(0.38, 0.055, orangeHot, 0, ry, 0, Math.PI / 2, 0, 0, 24);
      for (const sz of [-0.24, 0.24]) bx(0.5, 0.07, 0.07, gold, 0, -2.48, sz);
      const lens = sp(0.16, goldHot, 0, -2.56, 0, 16);
      lens.scale.y = 0.7;
      to(0.2, 0.045, gold, 0, -2.62, 0, Math.PI / 2, 0, 0, 20);
      sp(0.05, glowWarm, 0.4, -0.35, 0.56);
      muzzleY = -2.72;
    } else if (kind === 'collapsar') {
      // Collapsar: containment ring around a black core with violet coils
      rb(0.92, 0.46, 0.92, 0.14, dark, 0, -0.34, 0);
      rb(0.96, 0.16, 0.62, 0.05, violet, 0, -0.58, 0);
      cy(0.2, 0.26, 0.36, steelDark, 0, -0.72, 0, 0, 0, 0, 16);
      // four support struts down to the containment ring
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4;
        const strut = cy(0.055, 0.055, 0.95, steelDark, Math.cos(a) * 0.42, -1.08, Math.sin(a) * 0.42, 0, 0, 0, 8);
        strut.lookAt(new THREE.Vector3(Math.cos(a) * 0.2, -1.48, Math.sin(a) * 0.2));
        strut.rotateX(Math.PI / 2);
      }
      to(0.66, 0.08, steelDark, 0, -1.48, 0, Math.PI / 2, 0, 0, 28);
      to(0.56, 0.05, violet, 0, -1.48, 0, Math.PI / 2, 0, 0, 28);
      to(0.42, 0.03, violetHot, 0, -1.48, 0, Math.PI / 2, 0, 0, 24);
      sp(0.3, blackCore, 0, -1.48, 0, 20);
      sp(0.1, violetHot, 0, -1.48, 0.26, 12);
      for (let k = 0; k < 3; k++) {
        const a = k * (Math.PI * 2) / 3;
        bx(0.14, 0.18, 0.14, violet, Math.cos(a) * 0.72, -1.48, Math.sin(a) * 0.72);
      }
      sp(0.05, violetHot, 0.34, -0.34, 0.5);
      muzzleY = -1.48;
    } else {
      rb(0.7, 0.4, 0.8, 0.1, hullWarm, 0, -0.32, 0);
      cy(0.07, 0.09, 1.3, steel, 0, -1.12, 0);
      muzzleY = -1.85;
    }

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, muzzleY, kind === 'kanone' ? 0.05 : kind === 'autocannon' ? 0.08 : 0);
    g.add(muzzle);
    g.visible = false;
    return { g, muzzle };
  };

  for (const kind of Object.keys(STATION_MOUNTS)) {
    STATION_MOUNTS[kind].forEach(([x, y, z]) => {
      // hardpoint socket + hazard collar on the belly
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.16, 16), steel);
      socket.position.set(x, y + 0.06, z);
      socket.castShadow = true;
      group.add(socket);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.045, 8, 22), hazard);
      ring.position.set(x, y + 0.08, z);
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
      const { g, muzzle } = buildGun(kind);
      g.position.set(x, y, z);
      // slight outward cant so neighbouring barrels fan out toward the rock
      g.rotation.z = x * -0.06;
      g.rotation.x = z * 0.02;
      group.add(g);
      muzzles[kind].push(muzzle);
      gunGroups[kind].push(g);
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
