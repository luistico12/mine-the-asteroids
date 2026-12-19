import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------------------------------------------------------------------------
// Station NA-1 model: materials, hull, bridge, roof gear, solar wings, engine
// pods, rear engines, docking bay. Local space: +Z is the nose (orbit
// direction), +Y points away from the asteroid on the pad, -Y (belly) faces the rock
// and carries the gun mounts.
// ---------------------------------------------------------------------------
export const STATION_MOUNTS = {
  kanone: [[0, -1.78, 2.9], [-1.6, -1.78, 1.3], [1.6, -1.78, 1.3]],
  raketen: [[-1.6, -1.78, -0.3], [1.6, -1.78, -0.3]],
  railgun: [[-1.6, -1.78, -2.3], [1.6, -1.78, -2.3]],
};
export const ROCKET_DOCK = { x: 0, y: -2.55, z: -4.3 };

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function solarTex() {
  return canvasTex(512, 256, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#16346a'); bg.addColorStop(0.5, '#244f9a'); bg.addColorStop(1, '#112a5c');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const cols = 12, rows = 6, pad = 4;
    const cw = (w - pad * (cols + 1)) / cols, ch = (h - pad * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * (cw + pad), y = pad + r * (ch + pad);
        const cell = g.createLinearGradient(x, y, x + cw, y + ch);
        const tint = ((r * 13 + c * 7) % 5) * 5;
        cell.addColorStop(0, `rgb(${34 + tint},${78 + tint},${150 + tint})`);
        cell.addColorStop(0.55, `rgb(${22 + tint},${52 + tint},${112 + tint})`);
        cell.addColorStop(1, `rgb(${40 + tint},${88 + tint},${164 + tint})`);
        g.fillStyle = cell;
        g.beginPath(); g.roundRect(x, y, cw, ch, 4); g.fill();
        g.strokeStyle = 'rgba(160,205,255,0.35)'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(x + cw * 0.5, y); g.lineTo(x + cw * 0.5, y + ch); g.stroke();
      }
    }
    g.strokeStyle = 'rgba(200,230,255,0.5)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  });
}

function decalTex() {
  return canvasTex(512, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#e2662a';
    g.beginPath(); g.moveTo(0, 118); g.lineTo(w, 88); g.lineTo(w, 128); g.lineTo(0, 158); g.closePath(); g.fill();
    g.fillStyle = '#2a2e36';
    g.beginPath(); g.moveTo(0, 132); g.lineTo(w, 102); g.lineTo(w, 110); g.lineTo(0, 140); g.closePath(); g.fill();
    g.fillStyle = '#f4f1e8';
    g.font = '900 84px "Arial Black", Impact, sans-serif';
    g.textBaseline = 'middle';
    g.fillText('NA-1', 36, 52);
    g.fillStyle = 'rgba(244,241,232,0.78)';
    g.font = '700 24px sans-serif';
    g.fillText('ORBITAL STATION', 264, 66);
  });
}

function hazardTex() {
  return canvasTex(128, 32, (g, w, h) => {
    g.fillStyle = '#e8b320'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1d22';
    for (let i = -2; i < 8; i++) {
      g.beginPath();
      g.moveTo(i * 24, h); g.lineTo(i * 24 + 22, 0); g.lineTo(i * 24 + 34, 0); g.lineTo(i * 24 + 12, h);
      g.closePath(); g.fill();
    }
  });
}

export function makeStationMats() {
  const hull = new THREE.MeshStandardMaterial({ color: 0xe3dfd4, roughness: 0.4, metalness: 0.38, envMapIntensity: 0.85 });
  const hullWarm = new THREE.MeshStandardMaterial({ color: 0xb9b5aa, roughness: 0.48, metalness: 0.34, envMapIntensity: 0.85 });
  const hullDark = new THREE.MeshStandardMaterial({ color: 0x454b56, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.9 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.42, metalness: 0.3, emissive: 0x301000, emissiveIntensity: 0.5, envMapIntensity: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.48, metalness: 0.68, envMapIntensity: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d939c, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.05 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x5a616c, roughness: 0.4, metalness: 0.82, envMapIntensity: 1.0 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x13202c, roughness: 0.1, metalness: 0.6, emissive: 0xffc678, emissiveIntensity: 0.95 });
  const glassCyan = new THREE.MeshStandardMaterial({ color: 0x10202a, roughness: 0.14, metalness: 0.55, emissive: 0x5fd0ff, emissiveIntensity: 1.15 });
  const panel = new THREE.MeshStandardMaterial({ map: solarTex(), roughness: 0.24, metalness: 0.66, emissive: 0x0a1a3a, emissiveIntensity: 0.35 });
  panel.map.repeat.set(1, 1);
  const decal = new THREE.MeshStandardMaterial({ map: decalTex(), transparent: true, roughness: 0.5, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const hazard = new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.58, metalness: 0.22 });
  const glowWarm = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x8fe6ff, toneMapped: false });
  const engineMat = new THREE.MeshBasicMaterial({ color: 0x9fe0ff, toneMapped: false });
  const navRedMat = new THREE.MeshBasicMaterial({ color: 0xff4a3a, toneMapped: false });
  const navGreenMat = new THREE.MeshBasicMaterial({ color: 0x54ff8c, toneMapped: false });
  const navWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff8a7a, emissive: 0xff3b2f, emissiveIntensity: 2.4, roughness: 0.4 });
  return { hull, hullWarm, hullDark, orange, dark, steel, steelDark, glass, glassCyan, panel, decal, hazard, glowWarm, glowCyan, engineMat, navRedMat, navGreenMat, navWhiteMat, beaconMat };
}

export function stationHelpers(group) {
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
  const box = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    group.add(m);
    return m;
  };
  const orb = (x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };
  const plane = (w, h, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    group.add(m);
    return m;
  };
  return { rb, cyl, box, orb, plane };
}

export function buildStationHull(group, M, H, T, K = null) {
  const { rb, cyl, box, orb, plane } = H;
  const { hull, hullWarm, hullDark, orange, dark, steel, steelDark, glass, glassCyan, panel, decal, hazard, glowWarm, glowCyan, engineMat, navRedMat, navGreenMat, navWhiteMat, beaconMat } = M;

  // Main hull: stacked armour plates, dark seams, orange belt, greebles
  rb(5.4, 2.5, 11.2, 0.6, hull, 0, 0, 0);
  rb(4.4, 0.26, 8.8, 0.1, hullWarm, 0, 1.33, 0.1);
  rb(3.2, 0.16, 6.4, 0.07, hull, 0, 1.5, -0.2);
  for (const sx of [-1, 1]) {
    rb(0.16, 1.35, 7.6, 0.06, hullWarm, sx * 2.7, -0.05, 0.1);
    rb(0.2, 0.22, 7.9, 0.06, dark, sx * 2.66, 0.55, 0.1);
    rb(0.2, 0.2, 7.9, 0.06, dark, sx * 2.66, -0.75, 0.1);
    for (let k = 0; k < 9; k++) {
      const lit = k % 3 === 0;
      box(0.05, 0.14, 0.34, lit ? glowCyan : glass, sx * 2.79, 0.17, -2.8 + k * 0.68);
    }
    cyl(0.24, 0.24, 1.9, hullDark, sx * 2.85, -0.3, 3.4, Math.PI / 2, 0, 0, 14);
    cyl(0.24, 0.24, 0.16, orange, sx * 2.85, -0.3, 2.55, Math.PI / 2, 0, 0, 14);
    cyl(0.24, 0.24, 0.16, orange, sx * 2.85, -0.3, 4.25, Math.PI / 2, 0, 0, 14);
    for (let k = 0; k < 4; k++) box(0.1, 0.5, 0.34, dark, sx * 2.78, -0.3, 1.5 + k * 0.5);
    cyl(0.06, 0.06, 2.6, steelDark, sx * 2.8, 0.9, 2.3, Math.PI / 2, 0, 0, 8);
    rb(0.34, 0.62, 1.2, 0.08, hullDark, sx * 2.6, 0.1, -3.6);
    rb(0.12, 0.2, 0.9, 0.04, orange, sx * 2.8, 0.1, -3.6);
  }
  rb(5.46, 0.5, 1.6, 0.1, orange, 0, 0.72, 2.9);
  rb(5.46, 0.5, 0.7, 0.1, orange, 0, 0.72, -2.7);
  rb(0.18, 0.34, 8.6, 0.05, orange, -2.76, 0.1, 0.2);
  rb(0.18, 0.34, 8.6, 0.05, orange, 2.76, 0.1, 0.2);
  rb(4.7, 0.34, 10.4, 0.12, dark, 0, -1.38, 0);
  rb(0.28, 0.2, 9.4, 0.05, orange, -2.0, -1.62, 0.2);
  rb(0.28, 0.2, 9.4, 0.05, orange, 2.0, -1.62, 0.2);
  box(0.36, 0.06, 1.5, hazard, -2.0, -1.74, 1.8);
  box(0.36, 0.06, 1.5, hazard, 2.0, -1.74, 1.8);
  box(0.36, 0.06, 1.2, hazard, -2.0, -1.74, -1.2);
  box(0.36, 0.06, 1.2, hazard, 2.0, -1.74, -1.2);
  plane(2.6, 0.82, decal, 2.87, 0.28, 1.8, 0, Math.PI / 2, 0);
  plane(2.6, 0.82, decal, -2.87, 0.28, 1.8, 0, -Math.PI / 2, 0);

  // Bridge at the nose (+Z)
  rb(3.5, 1.75, 2.8, 0.5, hull, 0, 1.1, 4.0);
  rb(3.7, 0.24, 2.5, 0.1, hullWarm, 0, 2.02, 3.95);
  rb(2.7, 0.55, 0.28, 0.12, glass, 0, 1.32, 5.4);
  rb(2.86, 0.12, 0.34, 0.05, dark, 0, 1.65, 5.38);
  rb(0.2, 0.5, 1.6, 0.08, glass, 1.7, 1.24, 4.3);
  rb(0.2, 0.5, 1.6, 0.08, glass, -1.7, 1.24, 4.3);
  rb(3.7, 0.42, 1.0, 0.16, orange, 0, 0.38, 5.05);
  rb(3.2, 0.26, 0.5, 0.1, dark, 0, 0.1, 5.42);
  box(2.9, 0.08, 0.1, dark, 0, 1.02, 5.52);
  cyl(0.26, 0.32, 0.5, hullWarm, 0, -0.28, 5.3, Math.PI / 2, 0, 0, 14);
  const chinLens = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), glowCyan);
  chinLens.position.set(0, -0.28, 5.56); group.add(chinLens);
  for (const sx of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.09, 14), glowWarm);
    l.position.set(sx * 1.0, 0.72, 5.56); group.add(l);
    box(0.12, 0.06, 0.06, navWhiteMat, sx * 1.55, 2.06, 5.08);
  }
  cyl(0.035, 0.045, 1.0, steel, 1.25, 2.62, 4.3, 0, 0, 0, 10);
  orb(1.25, 3.16, 4.3, navWhiteMat).scale.setScalar(0.07);

  // Roof: superstructure, dish, mast, tanks, radiators, beacons
  rb(2.6, 0.85, 4.6, 0.24, dark, 0, 1.66, -1.3);
  rb(1.5, 0.5, 2.4, 0.16, hullWarm, 0, 2.25, -1.6);
  rb(1.2, 0.14, 2.0, 0.06, orange, 0, 2.54, -1.6);
  for (const sx of [-1, 1]) {
    rb(0.1, 0.9, 2.6, 0.04, hull, sx * 1.6, 2.15, -2.4);
    for (let k = 0; k < 5; k++) box(0.14, 0.74, 0.06, hullDark, sx * 1.6, 2.15, -3.5 + k * 0.55);
    orb(sx * 1.95, 1.72, 0.9, hull).scale.setScalar(0.42);
    orb(sx * 1.95, 1.72, 0.9, orange).scale.setScalar(0.14);
  }
  const kDish = K && K.satelliteDish_detailed;
  if (kDish) {
    // Kenney satellite dish on a swivel foot on the roof superstructure.
    const dish = kDish.clone(true);
    dish.position.set(-1.02, 2.08, -2.5);
    dish.rotation.y = 0.85;
    dish.scale.setScalar(1.9);
    dish.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.add(dish);
    cyl(0.2, 0.25, 0.14, hullDark, -1.02, 2.02, -2.5, 0, 0, 0, 12);
    orb(-1.02, 2.13, -2.5, orange).scale.setScalar(0.07);
  } else {
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), steel);
    dish.position.set(-1.1, 2.98, -2.6); dish.rotation.set(0.9, 0.4, 0.2); dish.castShadow = true; group.add(dish);
    cyl(0.05, 0.06, 0.5, dark, -1.1, 2.6, -2.6, 0, 0, 0, 10);
    cyl(0.025, 0.025, 0.55, steel, -0.86, 3.14, -2.28, 0.7, 0.3, 0.2, 8);
    orb(-0.78, 3.26, -2.16, orange).scale.setScalar(0.055);
  }
  cyl(0.04, 0.05, 1.2, steel, 1.25, 3.0, -2.9, 0, 0, 0, 10);
  cyl(0.02, 0.02, 0.5, steelDark, 1.25, 3.7, -2.9, 0, 0, 0, 8);
  const beacon = orb(1.25, 3.56, -2.9, beaconMat); beacon.scale.setScalar(0.13);
  const beacon2 = orb(0, 1.55, -5.62, beaconMat); beacon2.scale.setScalar(0.1);
  cyl(0.02, 0.03, 0.9, steelDark, -0.55, 3.2, -1.2, 0.15, 0, -0.25, 6);
  cyl(0.018, 0.026, 0.7, steelDark, 0.55, 3.1, -0.9, -0.12, 0, 0.22, 6);

  // Side solar wings with hinged booms, ribs and nav lights
  for (const sx of [-1, 1]) {
    cyl(0.13, 0.13, 1.9, steelDark, sx * 3.65, 0.1, -0.5, 0, 0, Math.PI / 2, 14);
    cyl(0.18, 0.18, 0.3, orange, sx * 3.3, 0.1, -0.5, 0, 0, Math.PI / 2, 14);
    cyl(0.18, 0.18, 0.3, orange, sx * 5.1, 0.1, -0.5, 0, 0, Math.PI / 2, 14);
    rb(0.34, 0.24, 3.9, 0.06, orange, sx * 5.25, 0.1, -0.5);
    rb(6.2, 0.1, 3.5, 0.03, dark, sx * 8.6, 0.1, -0.5);
    plane(6.05, 3.36, panel, sx * 8.6, 0.165, -0.5, -Math.PI / 2, 0, 0);
    plane(6.05, 3.36, panel, sx * 8.6, 0.035, -0.5, Math.PI / 2, 0, 0);
    for (let k = 0; k < 5; k++) box(0.05, 0.16, 3.5, steelDark, sx * (5.85 + k * 1.38), 0.1, -0.5);
    box(6.3, 0.17, 0.14, steelDark, sx * 8.6, 0.1, -0.5);
    box(7.0, 0.07, 0.07, steel, sx * 8.4, 0.2, 1.35);
    box(7.0, 0.07, 0.07, steel, sx * 8.4, 0.2, -2.35);
    rb(0.26, 0.22, 3.7, 0.06, orange, sx * 11.85, 0.1, -0.5);
    orb(sx * 12.05, 0.1, 1.45, sx < 0 ? navRedMat : navGreenMat).scale.setScalar(0.1);
    orb(sx * 12.05, 0.1, -2.45, navWhiteMat).scale.setScalar(0.07);
    for (const sz of [-1.6, 0.6]) cyl(0.035, 0.035, 2.3, steelDark, sx * 3.9, 0.42, sz, 0, 0, sx * 0.55, 8);
  }

  // Side engine pods
  for (const sx of [-1, 1]) {
    cyl(0.72, 0.72, 6.2, hullWarm, sx * 2.55, -0.45, -1.6, Math.PI / 2, 0, 0, 20);
    const intake = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.1, 20), hull);
    intake.rotation.x = Math.PI / 2; intake.position.set(sx * 2.55, -0.45, 2.05); intake.castShadow = true; group.add(intake);
    cyl(0.76, 0.76, 0.34, orange, sx * 2.55, -0.45, 1.2, Math.PI / 2, 0, 0, 20);
    cyl(0.76, 0.76, 0.26, dark, sx * 2.55, -0.45, -3.1, Math.PI / 2, 0, 0, 20);
    cyl(0.74, 0.74, 0.2, orange, sx * 2.55, -0.45, -2.3, Math.PI / 2, 0, 0, 20);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
      const fin = rb(0.08, 0.6, 0.9, 0.03, hullWarm, sx * 2.55 + Math.cos(a) * 0.86, -0.45 + Math.sin(a) * 0.86, -2.7);
      fin.rotation.z = a - Math.PI / 2;
    }
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.5, 0.6, 20, 1, true), steelDark);
    bell.rotation.x = Math.PI / 2; bell.position.set(sx * 2.55, -0.45, -4.9); group.add(bell);
    const podGlow = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20), engineMat);
    podGlow.position.set(sx * 2.55, -0.45, -5.12); podGlow.rotation.y = Math.PI; group.add(podGlow);
    box(0.5, 0.34, 1.6, hullDark, sx * 2.1, -0.45, 0.6);
    box(0.9, 0.3, 1.4, hullDark, sx * 2.2, -0.45, 0.4);
  }

  // Rear engines: three bells with glow sprites
  rb(4.9, 1.0, 1.1, 0.22, hullWarm, 0, 0.15, -5.5);
  rb(5.0, 0.34, 0.5, 0.1, dark, 0, -1.0, -5.6);
  rb(4.2, 0.16, 0.4, 0.06, orange, 0, 0.72, -5.6);
  const engineSprites = [];
  for (const ex of [-1.15, 0, 1.15]) {
    const ey = ex === 0 ? 0.2 : -0.1;
    cyl(0.42, 0.62, 1.1, steelDark, ex, ey, -6.05, Math.PI / 2, 0, 0, 20);
    cyl(0.66, 0.66, 0.14, dark, ex, ey, -5.55, Math.PI / 2, 0, 0, 20);
    cyl(0.58, 0.58, 0.08, orange, ex, ey, -6.62, Math.PI / 2, 0, 0, 20);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.44, 20), engineMat);
    inner.position.set(ex, ey, -6.68); inner.rotation.y = Math.PI; group.add(inner);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: T.glow.map, color: 0x8fd4ff, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sp.position.set(ex, ey, -7.1);
    sp.scale.set(2.6, 2.6, 1);
    group.add(sp);
    engineSprites.push(sp);
  }
  for (const sx of [-1, 1]) {
    rb(0.3, 0.34, 0.5, 0.08, hullDark, sx * 2.45, 0.9, -4.4);
    orb(sx * 2.62, 0.9, -4.4, sx < 0 ? navRedMat : navGreenMat).scale.setScalar(0.06);
  }
  {
    const fin = rb(0.14, 1.3, 1.5, 0.06, hullWarm, 0, 2.55, -4.6);
    fin.rotation.x = -0.25;
    rb(0.16, 0.34, 1.2, 0.05, orange, 0, 3.2, -4.8, -0.25);
    const t = orb(0, 3.4, -4.95, navWhiteMat); t.scale.setScalar(0.08);
  }
  const underLight = new THREE.PointLight(0xffc27a, 20, 26, 1.8);
  underLight.position.set(0, -3.0, 1.0);
  group.add(underLight);

  // Docking bay under the belly (trade rocket cradle)
  rb(4.2, 0.34, 2.8, 0.1, dark, 0, -1.55, -4.3);
  rb(4.5, 0.2, 0.34, 0.08, orange, 0, -1.66, -2.95);
  rb(4.5, 0.2, 0.34, 0.08, orange, 0, -1.66, -5.65);
  for (const sx of [-1, 1]) {
    rb(0.22, 0.26, 2.8, 0.06, orange, sx * 2.16, -1.62, -4.3);
    box(0.08, 0.1, 2.3, glowCyan, sx * 1.86, -1.42, -4.3);
    rb(0.3, 0.5, 0.34, 0.08, steelDark, sx * 1.0, -2.1, -4.3);
    rb(0.34, 0.2, 0.5, 0.06, orange, sx * 1.0, -2.38, -4.3);
  }
  box(3.6, 0.05, 0.3, hazard, 0, -1.73, -3.0);
  box(3.6, 0.05, 0.3, hazard, 0, -1.73, -5.6);
  return { engineSprites, underLight };
}
