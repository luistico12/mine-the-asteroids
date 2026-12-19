import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { AST_CENTER, ASTEROID_R } from './terrain.js';
import { LANDER_POS } from './lander.js';
import { ORBIT_SPEED, ORBIT_START_THETA } from './orbit.js';

// ---------------------------------------------------------------------------
// The space station "NA-1" in orbit above the asteroid. It carries the ship
// guns, the trade rocket and the crew shops. Local space: +Z is the nose
// (orbit direction), +Y points away from the asteroid, -Y (belly) faces the
// rock and carries the gun mounts.
// ---------------------------------------------------------------------------
export const STATION_ORBIT_RADIUS = 46;
export const STATION_ALTITUDE = 16;

const MOUNTS = {
  kanone: [[0, -1.78, 2.9], [-1.6, -1.78, 1.3], [1.6, -1.78, 1.3]],
  raketen: [[-1.6, -1.78, -0.3], [1.6, -1.78, -0.3]],
  railgun: [[-1.6, -1.78, -2.3], [1.6, -1.78, -2.3]],
};
export const STATION_MOUNTS = MOUNTS;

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

export function buildStation({ scene, T, earthPos }) {
  const group = new THREE.Group();
  scene.add(group);

  const hull = new THREE.MeshStandardMaterial({ color: 0xe3dfd4, roughness: 0.42, metalness: 0.34 });
  const hullWarm = new THREE.MeshStandardMaterial({ color: 0xb9b5aa, roughness: 0.5, metalness: 0.3 });
  const hullDark = new THREE.MeshStandardMaterial({ color: 0x454b56, roughness: 0.52, metalness: 0.55 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.44, metalness: 0.28, emissive: 0x301000, emissiveIntensity: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.5, metalness: 0.64 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d939c, roughness: 0.34, metalness: 0.84 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x5a616c, roughness: 0.42, metalness: 0.78 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x13202c, roughness: 0.12, metalness: 0.55, emissive: 0xffc678, emissiveIntensity: 0.95 });
  const glassCyan = new THREE.MeshStandardMaterial({ color: 0x10202a, roughness: 0.15, metalness: 0.5, emissive: 0x5fd0ff, emissiveIntensity: 1.1 });
  const panel = new THREE.MeshStandardMaterial({ map: solarTex(), roughness: 0.26, metalness: 0.62, emissive: 0x0a1a3a, emissiveIntensity: 0.35, emissiveMap: null });
  panel.map.repeat.set(1, 1);
  const decal = new THREE.MeshStandardMaterial({ map: decalTex(), transparent: true, roughness: 0.5, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const hazard = new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.6, metalness: 0.2 });
  const glowWarm = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x8fe6ff, toneMapped: false });
  const engineMat = new THREE.MeshBasicMaterial({ color: 0x9fe0ff, toneMapped: false });
  const navRedMat = new THREE.MeshBasicMaterial({ color: 0xff4a3a, toneMapped: false });
  const navGreenMat = new THREE.MeshBasicMaterial({ color: 0x54ff8c, toneMapped: false });
  const navWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });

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

  // -------------------------------------------------------------------------
  // Main hull: stacked armour plates, dark seams, orange belt, greebles
  // -------------------------------------------------------------------------
  rb(5.4, 2.5, 11.2, 0.6, hull, 0, 0, 0);
  // top armour spine + side panels
  rb(4.4, 0.26, 8.8, 0.1, hullWarm, 0, 1.33, 0.1);
  rb(3.2, 0.16, 6.4, 0.07, hull, 0, 1.5, -0.2);
  for (const sx of [-1, 1]) {
    rb(0.16, 1.35, 7.6, 0.06, hullWarm, sx * 2.7, -0.05, 0.1);
    rb(0.2, 0.22, 7.9, 0.06, dark, sx * 2.66, 0.55, 0.1);
    rb(0.2, 0.2, 7.9, 0.06, dark, sx * 2.66, -0.75, 0.1);
    // lit window strips along the flank
    for (let k = 0; k < 9; k++) {
      const lit = k % 3 === 0;
      box(0.05, 0.14, 0.34, lit ? glowCyan : glass, sx * 2.79, 0.17, -2.8 + k * 0.68);
    }
    // side tanks + vents + diagonal pipe
    cyl(0.24, 0.24, 1.9, hullDark, sx * 2.85, -0.3, 3.4, Math.PI / 2, 0, 0, 14);
    cyl(0.24, 0.24, 0.16, orange, sx * 2.85, -0.3, 2.55, Math.PI / 2, 0, 0, 14);
    cyl(0.24, 0.24, 0.16, orange, sx * 2.85, -0.3, 4.25, Math.PI / 2, 0, 0, 14);
    for (let k = 0; k < 4; k++) box(0.1, 0.5, 0.34, dark, sx * 2.78, -0.3, 1.5 + k * 0.5);
    cyl(0.06, 0.06, 2.6, steelDark, sx * 2.8, 0.9, 2.3, Math.PI / 2, 0, 0, 8);
    // hung armour blocks near the rear
    rb(0.34, 0.62, 1.2, 0.08, hullDark, sx * 2.6, 0.1, -3.6);
    rb(0.12, 0.2, 0.9, 0.04, orange, sx * 2.8, 0.1, -3.6);
  }
  // orange belt bands
  rb(5.46, 0.5, 1.6, 0.1, orange, 0, 0.72, 2.9);
  rb(5.46, 0.5, 0.7, 0.1, orange, 0, 0.72, -2.7);
  rb(0.18, 0.34, 8.6, 0.05, orange, -2.76, 0.1, 0.2);
  rb(0.18, 0.34, 8.6, 0.05, orange, 2.76, 0.1, 0.2);
  rb(4.7, 0.34, 10.4, 0.12, dark, 0, -1.38, 0);
  // belly rails at the gun hardpoints + hazard stripes
  rb(0.28, 0.2, 9.4, 0.05, orange, -2.0, -1.62, 0.2);
  rb(0.28, 0.2, 9.4, 0.05, orange, 2.0, -1.62, 0.2);
  box(0.36, 0.06, 1.5, hazard, -2.0, -1.74, 1.8);
  box(0.36, 0.06, 1.5, hazard, 2.0, -1.74, 1.8);
  box(0.36, 0.06, 1.2, hazard, -2.0, -1.74, -1.2);
  box(0.36, 0.06, 1.2, hazard, 2.0, -1.74, -1.2);
  // hull decals on both cheeks
  plane(2.6, 0.82, decal, 2.87, 0.28, 1.8, 0, Math.PI / 2, 0);
  plane(2.6, 0.82, decal, -2.87, 0.28, 1.8, 0, -Math.PI / 2, 0);

  // -------------------------------------------------------------------------
  // Bridge at the nose (+Z)
  // -------------------------------------------------------------------------
  rb(3.5, 1.75, 2.8, 0.5, hull, 0, 1.1, 4.0);
  rb(3.7, 0.24, 2.5, 0.1, hullWarm, 0, 2.02, 3.95);
  rb(2.7, 0.55, 0.28, 0.12, glass, 0, 1.32, 5.4);
  rb(2.86, 0.12, 0.34, 0.05, dark, 0, 1.65, 5.38);
  rb(0.2, 0.5, 1.6, 0.08, glass, 1.7, 1.24, 4.3);
  rb(0.2, 0.5, 1.6, 0.08, glass, -1.7, 1.24, 4.3);
  rb(3.7, 0.42, 1.0, 0.16, orange, 0, 0.38, 5.05);
  rb(3.2, 0.26, 0.5, 0.1, dark, 0, 0.1, 5.42);
  box(2.9, 0.08, 0.1, dark, 0, 1.02, 5.52);
  // sensor pod + chin lens under the nose
  cyl(0.26, 0.32, 0.5, hullWarm, 0, -0.28, 5.3, Math.PI / 2, 0, 0, 14);
  const chinLens = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), glowCyan);
  chinLens.position.set(0, -0.28, 5.56); group.add(chinLens);
  // nose running lights
  for (const sx of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.09, 14), glowWarm);
    l.position.set(sx * 1.0, 0.72, 5.56); group.add(l);
    box(0.12, 0.06, 0.06, navWhiteMat, sx * 1.55, 2.06, 5.08);
  }
  // short forward antenna on the bridge roof
  cyl(0.035, 0.045, 1.0, steel, 1.25, 2.62, 4.3, 0, 0, 0, 10);
  orb(1.25, 3.16, 4.3, navWhiteMat).scale.setScalar(0.07);

  // -------------------------------------------------------------------------
  // Roof: superstructure, dish, mast, tanks, radiators, beacons
  // -------------------------------------------------------------------------
  rb(2.6, 0.85, 4.6, 0.24, dark, 0, 1.66, -1.3);
  rb(1.5, 0.5, 2.4, 0.16, hullWarm, 0, 2.25, -1.6);
  rb(1.2, 0.14, 2.0, 0.06, orange, 0, 2.54, -1.6);
  for (const sx of [-1, 1]) {
    // radiator fins
    rb(0.1, 0.9, 2.6, 0.04, hull, sx * 1.6, 2.15, -2.4);
    for (let k = 0; k < 5; k++) box(0.14, 0.74, 0.06, hullDark, sx * 1.6, 2.15, -3.5 + k * 0.55);
    // spherical tanks
    orb(sx * 1.95, 1.72, 0.9, hull).scale.setScalar(0.42);
    orb(sx * 1.95, 1.72, 0.9, orange).scale.setScalar(0.14);
  }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), steel);
  dish.position.set(-1.1, 2.98, -2.6); dish.rotation.set(0.9, 0.4, 0.2); dish.castShadow = true; group.add(dish);
  cyl(0.05, 0.06, 0.5, dark, -1.1, 2.6, -2.6, 0, 0, 0, 10);
  cyl(0.025, 0.025, 0.55, steel, -0.86, 3.14, -2.28, 0.7, 0.3, 0.2, 8);
  orb(-0.78, 3.26, -2.16, orange).scale.setScalar(0.055);
  cyl(0.04, 0.05, 1.2, steel, 1.25, 3.0, -2.9, 0, 0, 0, 10);
  cyl(0.02, 0.02, 0.5, steelDark, 1.25, 3.7, -2.9, 0, 0, 0, 8);
  // beacon masts
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff8a7a, emissive: 0xff3b2f, emissiveIntensity: 2.4, roughness: 0.4 });
  const beacon = orb(1.25, 3.56, -2.9, beaconMat); beacon.scale.setScalar(0.13);
  const beacon2 = orb(0, 1.55, -5.62, beaconMat); beacon2.scale.setScalar(0.1);
  // antenna whips
  cyl(0.02, 0.03, 0.9, steelDark, -0.55, 3.2, -1.2, 0.15, 0, -0.25, 6);
  cyl(0.018, 0.026, 0.7, steelDark, 0.55, 3.1, -0.9, -0.12, 0, 0.22, 6);

  // -------------------------------------------------------------------------
  // Side solar wings with hinged booms, ribs and nav lights
  // -------------------------------------------------------------------------
  for (const sx of [-1, 1]) {
    cyl(0.13, 0.13, 1.9, steelDark, sx * 3.65, 0.1, -0.5, 0, 0, Math.PI / 2, 14);
    cyl(0.18, 0.18, 0.3, orange, sx * 3.3, 0.1, -0.5, 0, 0, Math.PI / 2, 14);
    cyl(0.18, 0.18, 0.3, orange, sx * 5.1, 0.1, -0.5, 0, 0, Math.PI / 2, 14);
    rb(0.34, 0.24, 3.9, 0.06, orange, sx * 5.25, 0.1, -0.5);
    // panel: frame box + textured solar faces
    rb(6.2, 0.1, 3.5, 0.03, dark, sx * 8.6, 0.1, -0.5);
    plane(6.05, 3.36, panel, sx * 8.6, 0.165, -0.5, -Math.PI / 2, 0, 0);
    plane(6.05, 3.36, panel, sx * 8.6, 0.035, -0.5, Math.PI / 2, 0, 0);
    // ribs + spine
    for (let k = 0; k < 5; k++) box(0.05, 0.16, 3.5, steelDark, sx * (5.85 + k * 1.38), 0.1, -0.5);
    box(6.3, 0.17, 0.14, steelDark, sx * 8.6, 0.1, -0.5);
    box(7.0, 0.07, 0.07, steel, sx * 8.4, 0.2, 1.35);
    box(7.0, 0.07, 0.07, steel, sx * 8.4, 0.2, -2.35);
    // wing tip with nav light (port = red, starboard = green)
    rb(0.26, 0.22, 3.7, 0.06, orange, sx * 11.85, 0.1, -0.5);
    orb(sx * 12.05, 0.1, 1.45, sx < 0 ? navRedMat : navGreenMat).scale.setScalar(0.1);
    orb(sx * 12.05, 0.1, -2.45, navWhiteMat).scale.setScalar(0.07);
    // support struts
    for (const sz of [-1.6, 0.6]) cyl(0.035, 0.035, 2.3, steelDark, sx * 3.9, 0.42, sz, 0, 0, sx * 0.55, 8);
  }

  // -------------------------------------------------------------------------
  // Side engine pods
  // -------------------------------------------------------------------------
  for (const sx of [-1, 1]) {
    cyl(0.72, 0.72, 6.2, hullWarm, sx * 2.55, -0.45, -1.6, Math.PI / 2, 0, 0, 20);
    // intake cone at the front (+z)
    const intake = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.1, 20), hull);
    intake.rotation.x = Math.PI / 2; intake.position.set(sx * 2.55, -0.45, 2.05); intake.castShadow = true; group.add(intake);
    cyl(0.76, 0.76, 0.34, orange, sx * 2.55, -0.45, 1.2, Math.PI / 2, 0, 0, 20);
    cyl(0.76, 0.76, 0.26, dark, sx * 2.55, -0.45, -3.1, Math.PI / 2, 0, 0, 20);
    cyl(0.74, 0.74, 0.2, orange, sx * 2.55, -0.45, -2.3, Math.PI / 2, 0, 0, 20);
    // fins on the pod
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
      const fin = rb(0.08, 0.6, 0.9, 0.03, hullWarm, sx * 2.55 + Math.cos(a) * 0.86, -0.45 + Math.sin(a) * 0.86, -2.7);
      fin.rotation.z = a - Math.PI / 2;
    }
    // nozzle bell + glowing core
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.5, 0.6, 20, 1, true), steelDark);
    bell.rotation.x = Math.PI / 2; bell.position.set(sx * 2.55, -0.45, -4.9); group.add(bell);
    const podGlow = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20), engineMat);
    podGlow.position.set(sx * 2.55, -0.45, -5.12); podGlow.rotation.y = Math.PI; group.add(podGlow);
    box(0.5, 0.34, 1.6, hullDark, sx * 2.1, -0.45, 0.6);
    // pylon strut to the hull
    box(0.9, 0.3, 1.4, hullDark, sx * 2.2, -0.45, 0.4);
  }

  // -------------------------------------------------------------------------
  // Rear engines: three bells with glow sprites
  // -------------------------------------------------------------------------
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
  // rear RCS blocks + vertical tail fin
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

  // -------------------------------------------------------------------------
  // Docking bay under the belly (trade rocket cradle)
  // -------------------------------------------------------------------------
  rb(4.2, 0.34, 2.8, 0.1, dark, 0, -1.55, -4.3);
  rb(4.5, 0.2, 0.34, 0.08, orange, 0, -1.66, -2.95);
  rb(4.5, 0.2, 0.34, 0.08, orange, 0, -1.66, -5.65);
  for (const sx of [-1, 1]) {
    rb(0.22, 0.26, 2.8, 0.06, orange, sx * 2.16, -1.62, -4.3);
    box(0.08, 0.1, 2.3, glowCyan, sx * 1.86, -1.42, -4.3);
    // cradle clamps
    rb(0.3, 0.5, 0.34, 0.08, steelDark, sx * 1.0, -2.1, -4.3);
    rb(0.34, 0.2, 0.5, 0.06, orange, sx * 1.0, -2.38, -4.3);
  }
  box(3.6, 0.05, 0.3, hazard, 0, -1.73, -3.0);
  box(3.6, 0.05, 0.3, hazard, 0, -1.73, -5.6);

  // -------------------------------------------------------------------------
  // Hardpoints + gun models (hidden until bought)
  // -------------------------------------------------------------------------
  const muzzles = { kanone: [], raketen: [], railgun: [] };
  const gunGroups = { kanone: [], raketen: [], railgun: [] };
  const buildGun = (kind, idx) => {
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

  // -------------------------------------------------------------------------
  // Trade rocket (docked under the belly, launches on sale)
  // -------------------------------------------------------------------------
  const rocket = new THREE.Group();
  const rocketBody = new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.38, metalness: 0.36 });
  const rocketTip = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.42, metalness: 0.3, emissive: 0x3a1500, emissiveIntensity: 0.6 });
  const rocketDark = new THREE.MeshStandardMaterial({ color: 0x23272f, roughness: 0.45, metalness: 0.65 });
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
  const rGlow = new THREE.Mesh(new THREE.CircleGeometry(0.26, 18), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }));
  rGlow.position.z = -1.44; rGlow.rotation.y = Math.PI; rocket.add(rGlow);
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
  const rFlame = new THREE.Sprite(new THREE.SpriteMaterial({
    map: T.glow.map, color: 0xffb060, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  rFlame.position.z = -1.85; rFlame.scale.set(2.2, 2.2, 1); rFlame.visible = false;
  rocket.add(rFlame);
  // exhaust plume cone behind the nozzle while flying
  const plumeGeo = new THREE.ConeGeometry(0.42, 4.2, 14, 1, true);
  plumeGeo.rotateX(-Math.PI / 2); // tip points -z (behind), base at +z
  plumeGeo.translate(0, 0, -2.1); // base at z=0 (nozzle), tip 4.2 behind
  const plumeMat = new THREE.MeshBasicMaterial({ color: 0xffa24a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const rPlume = new THREE.Mesh(plumeGeo, plumeMat);
  rPlume.position.z = -1.7; rPlume.visible = false; rocket.add(rPlume);
  const rocketLight = new THREE.PointLight(0xffa050, 0, 30, 1.6);
  rocketLight.position.z = -2.0;
  rocket.add(rocketLight);
  const ROCKET_DOCK = { x: 0, y: -2.55, z: -4.3 };
  const rocketState = { flying: false, t: 0, dir: new THREE.Vector3(0, 0, 1), speed: 0, fade: 1 };
  const dockRocket = () => {
    if (rocket.parent !== group) group.add(rocket);
    rocket.position.set(ROCKET_DOCK.x, ROCKET_DOCK.y, ROCKET_DOCK.z);
    rocket.rotation.set(0, Math.PI / 2, 0);
    rocket.scale.setScalar(1);
    rFlame.visible = false; rPlume.visible = false;
    rocketLight.intensity = 0;
    rocket.visible = true;
  };
  dockRocket();

  // -------------------------------------------------------------------------
  // Tether from the lander up to the station
  // -------------------------------------------------------------------------
  const tetherPos = new Float32Array(6);
  const tetherGeo = new THREE.BufferGeometry();
  tetherGeo.setAttribute('position', new THREE.BufferAttribute(tetherPos, 3));
  const tether = new THREE.Line(tetherGeo, new THREE.LineBasicMaterial({ color: 0xffb14a, transparent: true, opacity: 0.34 }));
  tether.frustumCulled = false;
  scene.add(tether);
  const landerTop = new THREE.Vector3(LANDER_POS.x - 0.72, 4.6, LANDER_POS.z - 1.25);
  const bellyW = new THREE.Vector3();

  // -------------------------------------------------------------------------
  // Orbit, animation and API
  // -------------------------------------------------------------------------
  const orbitCenter = new THREE.Vector3(AST_CENTER.x, AST_CENTER.y + ASTEROID_R + STATION_ALTITUDE, AST_CENTER.z);
  const _pos = new THREE.Vector3(), _nose = new THREE.Vector3(), _away = new THREE.Vector3(), _right = new THREE.Vector3();
  const _m4 = new THREE.Matrix4(), _earth = new THREE.Vector3(), _fwd = new THREE.Vector3(0, 0, 1);
  let theta = ORBIT_START_THETA;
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
    rocket.scale.setScalar(1);
    rocket.visible = true;
    rocket.updateMatrixWorld(true);
    scene.attach(rocket);
    _earth.copy(earthPos).sub(rocket.position).normalize();
    rocketState.flying = true;
    rocketState.t = 0;
    rocketState.speed = 8;
    rocketState.fade = 1;
    rocketState.dir.copy(_earth);
    rocket.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _earth);
    rFlame.visible = true;
    rPlume.visible = true;
    rocketLight.intensity = 60;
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
    // blinking navigation strobes (white) while port/starboard stay steady
    const strobe = Math.sin(t * 4.2) > 0.55 ? 1 : 0.15;
    navWhiteMat.color.setRGB(strobe, strobe, strobe);
    const navPulse = 0.7 + 0.3 * Math.sin(t * 2.6);
    navRedMat.color.setRGB(navPulse, 0.25 * navPulse, 0.2 * navPulse);
    navGreenMat.color.setRGB(0.28 * navPulse, navPulse, 0.48 * navPulse);

    // tether to the lander
    group.updateMatrixWorld(true);
    bellyW.set(0, -1.9, -1.6).applyMatrix4(group.matrixWorld);
    tetherPos[0] = landerTop.x; tetherPos[1] = landerTop.y; tetherPos[2] = landerTop.z;
    tetherPos[3] = bellyW.x; tetherPos[4] = bellyW.y; tetherPos[5] = bellyW.z;
    tetherGeo.attributes.position.needsUpdate = true;

    // trade rocket flight
    if (rocketState.flying) {
      rocketState.t += dt;
      rocketState.speed = Math.min(64, rocketState.speed + dt * 16);
      // Re-aim at Earth's live position every frame: the station keeps moving
      // around the asteroid, so every trade rocket stays on course.
      _earth.copy(earthPos).sub(rocket.position);
      const eLen = _earth.length();
      if (eLen > 1e-3) {
        _earth.multiplyScalar(1 / eLen);
        rocketState.dir.lerp(_earth, 1 - Math.exp(-dt * 3.4)).normalize();
        rocket.quaternion.setFromUnitVectors(_fwd, rocketState.dir);
      }
      rocket.position.addScaledVector(rocketState.dir, rocketState.speed * dt);
      rocketLight.intensity = Math.max(0, rocketLight.intensity - dt * 4);
      const s = 1.7 + Math.random() * 1.0;
      rFlame.scale.set(s, s, 1);
      plumeMat.opacity = 0.4 + Math.random() * 0.25;
      const tail = 0.75 + Math.random() * 0.35;
      rPlume.scale.set(tail, tail, 0.7 + rocketState.speed / 80);
      // fade out as it reaches Earth, then dock again
      if (rocketState.t > 12.4) {
        rocketState.fade = Math.max(0, 1 - (rocketState.t - 12.4) / 1.2);
        rocket.scale.setScalar(0.15 + 0.85 * rocketState.fade);
        rPlume.visible = rocketState.fade > 0.25;
        rFlame.visible = rocketState.fade > 0.25;
      }
      if (rocketState.t > 13.8) {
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
