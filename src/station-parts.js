import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------------------------------------------------------------------------
// Station NA-1 model: materials, hull, bridge, observation dome, roof gear,
// radiator + solar wings, engine pods, four main engines, docking bay.
// Local space: +Z is the nose (orbit direction), +Y points away from the
// asteroid, -Y (belly) faces the rock and carries the gun hardpoints.
// ---------------------------------------------------------------------------
// Nine gun families, three hardpoints each. All mounts sit on the belly
// (y = -1.8) in a grid that keeps neighbouring guns apart and leaves the
// docking bay (z -2.9 .. -5.7) free for the trade rocket.
export const STATION_MOUNTS = {
  kanone: [[-1.95, -1.8, 3.9], [1.95, -1.8, 3.9], [0, -1.8, 2.0]],
  autocannon: [[-0.95, -1.8, 3.9], [0.95, -1.8, 3.9], [0, -1.8, 0.9]],
  seismic: [[-0.95, -1.8, 2.0], [0.95, -1.8, 2.0], [0, -1.8, -0.2]],
  raketen: [[-1.95, -1.8, 2.0], [1.95, -1.8, 2.0], [1.95, -1.8, -0.2]],
  railgun: [[-1.95, -1.8, 1.0], [1.95, -1.8, 1.0], [0, -1.8, -1.3]],
  massdriver: [[-0.95, -1.8, 1.0], [0.95, -1.8, 1.0], [0, -1.8, -2.6]],
  laserbeam: [[-0.95, -1.8, 0.0], [0.95, -1.8, 0.0], [-1.95, -1.8, 0.0]],
  orbital: [[-0.95, -1.8, -1.7], [0.95, -1.8, -1.7], [-1.95, -1.8, -2.5]],
  collapsar: [[-1.95, -1.8, -1.0], [1.95, -1.8, -1.2], [1.95, -1.8, -2.5]],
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

// Orange radiator panel with dark cooling fins and hot seam lines.
function radiatorTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#d95f24'); bg.addColorStop(0.5, '#f07a30'); bg.addColorStop(1, '#b84c1a');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const x = 8 + i * ((w - 16) / 16);
      g.fillStyle = 'rgba(52,22,10,0.55)';
      g.fillRect(x, 10, 5, h - 20);
      g.fillStyle = 'rgba(255,196,120,0.35)';
      g.fillRect(x + 6, 10, 2, h - 20);
    }
    g.strokeStyle = 'rgba(40,18,10,0.85)'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = 'rgba(30,32,38,0.85)';
    for (const y of [10, h / 2 - 4, h - 20]) g.fillRect(0, y, w, 10);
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
  const hullBlue = new THREE.MeshStandardMaterial({ color: 0x5f6f86, roughness: 0.42, metalness: 0.45, envMapIntensity: 0.9 });
  const hullDark = new THREE.MeshStandardMaterial({ color: 0x3c424e, roughness: 0.5, metalness: 0.62, envMapIntensity: 0.9 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.42, metalness: 0.3, emissive: 0x301000, emissiveIntensity: 0.5, envMapIntensity: 0.8 });
  const orangeHot = new THREE.MeshStandardMaterial({ color: 0xff8a3a, roughness: 0.38, metalness: 0.3, emissive: 0x7a2800, emissiveIntensity: 0.85, envMapIntensity: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.48, metalness: 0.68, envMapIntensity: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d939c, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.05 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x5a616c, roughness: 0.4, metalness: 0.82, envMapIntensity: 1.0 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x13202c, roughness: 0.1, metalness: 0.6, emissive: 0xffc678, emissiveIntensity: 0.95 });
  const glassCyan = new THREE.MeshStandardMaterial({ color: 0x10202a, roughness: 0.14, metalness: 0.55, emissive: 0x5fd0ff, emissiveIntensity: 1.15 });
  const glassTurquoise = new THREE.MeshStandardMaterial({ color: 0x0e3a44, roughness: 0.08, metalness: 0.5, emissive: 0x2fc8d8, emissiveIntensity: 0.85, transparent: true, opacity: 0.9 });
  const panel = new THREE.MeshStandardMaterial({ map: solarTex(), roughness: 0.24, metalness: 0.66, emissive: 0x0a1a3a, emissiveIntensity: 0.35 });
  const radiator = new THREE.MeshStandardMaterial({ map: radiatorTex(), roughness: 0.46, metalness: 0.3, emissive: 0x3a1400, emissiveIntensity: 0.4 });
  const decal = new THREE.MeshStandardMaterial({ map: decalTex(), transparent: true, roughness: 0.5, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const hazard = new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.58, metalness: 0.22 });
  const glowWarm = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x8fe6ff, toneMapped: false });
  const engineMat = new THREE.MeshBasicMaterial({ color: 0x9fe0ff, toneMapped: false });
  const navRedMat = new THREE.MeshBasicMaterial({ color: 0xff4a3a, toneMapped: false });
  const navGreenMat = new THREE.MeshBasicMaterial({ color: 0x54ff8c, toneMapped: false });
  const navWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff8a7a, emissive: 0xff3b2f, emissiveIntensity: 2.4, roughness: 0.4 });
  return {
    hull, hullWarm, hullBlue, hullDark, orange, orangeHot, dark, steel, steelDark, glass, glassCyan, glassTurquoise,
    panel, radiator, decal, hazard, glowWarm, glowCyan, engineMat, navRedMat, navGreenMat, navWhiteMat, beaconMat,
  };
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
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat);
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
  const torus = (radius, tube, mat, x, y, z, rx = 0, ry = 0, rz = 0, seg = 28) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, seg), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    group.add(m);
    return m;
  };
  return { rb, cyl, box, orb, plane, torus };
}

export function buildStationHull(group, M, H, T, K = null) {
  const { rb, cyl, box, orb, plane, torus } = H;
  const {
    hull, hullWarm, hullBlue, hullDark, orange, orangeHot, dark, steel, steelDark, glass, glassCyan, glassTurquoise,
    panel, radiator, decal, hazard, glowWarm, glowCyan, engineMat, navRedMat, navGreenMat, navWhiteMat, beaconMat,
  } = M;

  // -------------------------------------------------------------------------
  // Main hull: layered armour, dark keel, blue-grey frame bands, panel insets
  // -------------------------------------------------------------------------
  rb(5.4, 2.5, 11.2, 0.62, hull, 0, 0, 0);
  rb(5.1, 0.42, 10.9, 0.16, hullBlue, 0, -1.2, 0);
  rb(4.6, 0.5, 10.2, 0.18, hullDark, 0, -1.42, 0);
  rb(4.4, 0.26, 8.8, 0.1, hullWarm, 0, 1.33, 0.1);
  rb(3.2, 0.16, 6.4, 0.07, hull, 0, 1.5, -0.2);
  // hull seam trims
  for (const z of [-3.4, -1.1, 1.2, 3.1]) {
    box(5.46, 0.07, 0.09, hullDark, 0, 0.45, z);
    box(5.46, 0.07, 0.09, hullDark, 0, -0.45, z);
  }
  for (const sx of [-1, 1]) {
    // blue-grey frame belt + raised armour plates along the flanks
    rb(0.14, 1.5, 9.4, 0.05, hullBlue, sx * 2.69, 0.0, 0.1);
    for (let k = 0; k < 5; k++) {
      const pz = -3.7 + k * 1.85;
      rb(0.1, 0.82, 1.45, 0.05, hullWarm, sx * 2.78, 0.48, pz);
      rb(0.08, 0.5, 1.25, 0.04, hull, sx * 2.82, -0.45, pz);
      for (const bz of [-0.58, 0.58]) for (const by of [0.78, -0.12, -0.68]) orb(sx * 2.85, by, pz + bz, steelDark).scale.setScalar(0.035);
    }
    rb(0.2, 0.22, 7.9, 0.06, dark, sx * 2.72, 0.95, 0.1);
    rb(0.2, 0.2, 7.9, 0.06, dark, sx * 2.72, -0.95, 0.1);
    // lit window strip set into the armour plates
    box(0.05, 0.24, 7.7, hullDark, sx * 2.845, 0.42, 0.2);
    for (let k = 0; k < 12; k++) {
      const lit = k % 4 === 1 || k % 7 === 3;
      box(0.05, 0.15, 0.36, lit ? glowCyan : glass, sx * 2.875, 0.42, -3.2 + k * 0.62);
    }
    // cable trays + hydraulic pipes
    box(0.07, 0.07, 8.4, steelDark, sx * 2.88, 1.05, 0.2);
    box(0.07, 0.07, 8.4, steelDark, sx * 2.88, -1.0, 0.2);
    cyl(0.055, 0.055, 7.4, steel, sx * 2.86, -0.15, 0.4, Math.PI / 2, 0, 0, 8);
    for (let k = 0; k < 5; k++) torus(0.07, 0.022, orange, sx * 2.86, -0.15, -2.9 + k * 1.65, 0, Math.PI / 2, 0, 10);
    // big intake cowls at the front corners
    cyl(0.24, 0.24, 1.9, hullDark, sx * 2.85, -0.3, 3.4, Math.PI / 2, 0, 0, 14);
    cyl(0.24, 0.24, 0.16, orange, sx * 2.85, -0.3, 2.55, Math.PI / 2, 0, 0, 14);
    cyl(0.24, 0.24, 0.16, orange, sx * 2.85, -0.3, 4.25, Math.PI / 2, 0, 0, 14);
    for (let k = 0; k < 4; k++) box(0.1, 0.5, 0.34, dark, sx * 2.78, -0.3, 1.5 + k * 0.5);
    // cargo capsules along the flank
    rb(0.42, 0.72, 1.35, 0.12, hullBlue, sx * 2.74, 0.1, -3.55);
    rb(0.12, 0.24, 0.95, 0.04, orange, sx * 2.95, 0.1, -3.55);
    box(0.1, 0.5, 0.06, hullDark, sx * 2.96, 0.1, -3.55);
    box(0.05, 0.7, 0.5, glowCyan, sx * 2.9, -0.3, 3.4);
  }
  // orange belts around the hull
  rb(5.46, 0.5, 1.6, 0.1, orange, 0, 0.72, 2.9);
  rb(5.46, 0.5, 0.7, 0.1, orange, 0, 0.72, -2.7);
  rb(0.18, 0.34, 8.6, 0.05, orange, -2.76, 0.1, 0.2);
  rb(0.18, 0.34, 8.6, 0.05, orange, 2.76, 0.1, 0.2);
  rb(0.3, 0.24, 9.4, 0.06, hullDark, -2.1, -1.6, 0.3);
  rb(0.3, 0.24, 9.4, 0.06, hullDark, 2.1, -1.6, 0.3);
  rb(0.24, 0.16, 9.0, 0.04, orangeHot, -1.7, -1.66, 0.3);
  rb(0.24, 0.16, 9.0, 0.04, orangeHot, 1.7, -1.66, 0.3);
  for (const z of [2.0, 0.4, -1.2, -2.4]) {
    box(0.36, 0.06, 0.9, hazard, -1.85, -1.74, z);
    box(0.36, 0.06, 0.9, hazard, 1.85, -1.74, z);
  }
  // hull lettering on both sides and on the upper deck
  plane(2.5, 0.79, decal, 2.92, 0.78, 1.5, 0, Math.PI / 2, 0);
  plane(2.5, 0.79, decal, -2.92, 0.78, 1.5, 0, -Math.PI / 2, 0);
  plane(2.4, 0.75, decal, 0, 2.175, 3.95, -Math.PI / 2, 0, Math.PI);

  // -------------------------------------------------------------------------
  // Bridge at the nose (+Z): panoramic glazing, visor, chin sensor, dock ring
  // -------------------------------------------------------------------------
  rb(3.7, 1.9, 3.0, 0.58, hull, 0, 1.02, 4.05);
  rb(3.86, 0.26, 2.6, 0.1, hullWarm, 0, 2.04, 3.95);
  rb(2.9, 0.72, 0.4, 0.16, glass, 0, 1.38, 5.42, -0.22);
  box(2.96, 0.07, 0.1, dark, 0, 1.77, 5.5);
  box(2.96, 0.07, 0.1, dark, 0, 1.0, 5.6);
  for (const sx of [-0.5, 0.5]) box(0.07, 0.72, 0.12, dark, sx, 1.38, 5.6);
  rb(0.22, 0.62, 1.9, 0.09, glass, 1.86, 1.36, 4.3);
  rb(0.22, 0.62, 1.9, 0.09, glass, -1.86, 1.36, 4.3);
  rb(3.82, 0.34, 0.34, 0.12, dark, 0, 2.22, 5.04);
  rb(3.8, 0.46, 1.0, 0.16, orange, 0, 0.36, 5.12);
  rb(3.2, 0.28, 0.5, 0.1, dark, 0, 0.08, 5.5);
  box(2.9, 0.08, 0.1, dark, 0, 1.0, 5.5);
  // chin sensor turret + lidar
  cyl(0.28, 0.34, 0.5, hullWarm, 0, -0.42, 5.32, Math.PI / 2, 0, 0, 16);
  const chinLens = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), glowCyan);
  chinLens.position.set(0, -0.42, 5.6); group.add(chinLens);
  torus(0.27, 0.05, dark, 0, -0.42, 5.56, 0, 0, 0, 18);
  for (const sx of [-1, 1]) {
    for (const lx of [0.62, 1.22]) {
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.085, 14), glowWarm);
      l.position.set(sx * lx, 0.74, 5.62); group.add(l);
    }
    box(0.14, 0.06, 0.08, navWhiteMat, sx * 1.62, 2.1, 5.05);
    // docking clamps beside the collar
    rb(0.34, 0.3, 0.55, 0.08, steelDark, sx * 1.25, 0.36, 5.25);
  }
  // docking collar at the nose tip
  cyl(0.62, 0.68, 0.3, hullWarm, 0, -0.05, 5.72, Math.PI / 2, 0, 0, 24);
  torus(0.6, 0.09, orange, 0, -0.05, 5.88, 0, 0, 0, 26);
  cyl(0.44, 0.44, 0.06, dark, 0, -0.05, 5.89, Math.PI / 2, 0, 0, 20);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    box(0.12, 0.12, 0.2, steel, Math.cos(a) * 0.62, -0.05 + Math.sin(a) * 0.62, 5.82);
  }
  // bridge antenna mast + strobe
  cyl(0.035, 0.05, 1.1, steel, 1.25, 2.66, 4.3, 0, 0, 0, 10);
  orb(1.25, 3.26, 4.3, navWhiteMat).scale.setScalar(0.075);
  cyl(0.02, 0.03, 0.7, steelDark, -1.3, 2.5, 4.5, 0.1, 0, 0.2, 6);

  // -------------------------------------------------------------------------
  // Roof: superstructure, observatory dome, tanks, radiators, dish, beacons
  // -------------------------------------------------------------------------
  rb(2.9, 0.8, 5.2, 0.24, hullBlue, 0, 1.66, -0.9);
  rb(2.2, 0.5, 3.4, 0.16, hullWarm, 0, 2.2, -1.4);
  rb(1.5, 0.16, 2.4, 0.06, orange, 0, 2.52, -1.6);
  for (let k = 0; k < 6; k++) box(0.9, 0.06, 0.08, dark, 0, 2.58, -2.5 + k * 0.36);

  // turquoise observation dome on the forward roof
  {
    const dx = 0, dz = 1.05, dy = 1.72;
    cyl(0.86, 0.94, 0.34, hullWarm, dx, dy + 0.17, dz, 0, 0, 0, 24);
    torus(0.86, 0.06, orange, dx, dy + 0.34, dz, Math.PI / 2, 0, 0, 28);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), glassTurquoise);
    dome.position.set(dx, dy + 0.32, dz); dome.castShadow = true; group.add(dome);
    for (let k = 0; k < 4; k++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.805, 0.025, 6, 22, Math.PI), steelDark);
      rib.position.set(dx, dy + 0.32, dz); rib.rotation.set(0, (k * Math.PI) / 4, 0); group.add(rib);
    }
    cyl(0.16, 0.2, 0.12, dark, dx, dy + 1.12, dz, 0, 0, 0, 14);
    orb(dx, dy + 1.22, dz, glowCyan).scale.setScalar(0.07);
  }

  // roof tanks (two pressure spheres, partly sunk into cradles)
  for (const sx of [-1, 1]) {
    cyl(0.44, 0.44, 2.2, hullWarm, sx * 1.62, 2.0, -2.6, Math.PI / 2, 0, 0, 18);
    cyl(0.46, 0.46, 0.16, orange, sx * 1.62, 2.0, -3.3, Math.PI / 2, 0, 0, 18);
    cyl(0.46, 0.46, 0.16, orange, sx * 1.62, 2.0, -1.9, Math.PI / 2, 0, 0, 18);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), hullWarm);
    cap.position.set(sx * 1.62, 2.0, -3.7); cap.rotation.x = Math.PI / 2; group.add(cap);
    const cap2 = cap.clone(); cap2.position.z = -1.5; cap2.rotation.x = -Math.PI / 2; group.add(cap2);
    box(0.1, 0.4, 2.0, hullDark, sx * 1.62, 1.62, -2.6);
  }
  // upright orange radiator fins on the roof
  for (const sx of [-1, 1]) {
    rb(0.08, 1.0, 2.3, 0.03, orangeHot, sx * 1.05, 2.86, -1.6);
    for (let k = 0; k < 5; k++) box(0.12, 0.86, 0.06, dark, sx * 1.05, 2.86, -2.6 + k * 0.5);
    box(0.12, 0.1, 2.4, steelDark, sx * 1.05, 2.34, -1.6);
  }

  const kDish = K && K.satelliteDish_detailed;
  if (kDish) {
    const dish = kDish.clone(true);
    dish.position.set(-0.95, 2.62, -3.4);
    dish.rotation.y = 0.85;
    dish.scale.setScalar(1.7);
    dish.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.add(dish);
    cyl(0.2, 0.25, 0.4, hullDark, -0.95, 2.4, -3.4, 0, 0, 0, 12);
  } else {
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.66, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), steel);
    dish.position.set(-0.95, 3.1, -3.4); dish.rotation.set(0.85, 0.5, 0.2); dish.castShadow = true; group.add(dish);
    torus(0.63, 0.035, steelDark, -0.95, 3.1, -3.4, 0.85, 0.5, 0.2, 22);
    cyl(0.06, 0.075, 0.62, dark, -0.95, 2.68, -3.4, 0, 0, 0, 10);
    cyl(0.025, 0.03, 0.6, steel, -0.68, 3.3, -3.05, 0.7, 0.3, 0.2, 8);
    orb(-0.6, 3.42, -2.96, orange).scale.setScalar(0.06);
  }
  // main mast with beacon + whip antennas
  cyl(0.05, 0.075, 1.5, steel, 1.28, 3.0, -3.0, 0, 0, 0, 10);
  cyl(0.022, 0.03, 0.6, steelDark, 1.28, 3.85, -3.0, 0, 0, 0, 8);
  const beacon = orb(1.28, 3.62, -3.0, beaconMat); beacon.scale.setScalar(0.14);
  const beacon2 = orb(0, 1.55, -5.62, beaconMat); beacon2.scale.setScalar(0.1);
  cyl(0.02, 0.03, 0.95, steelDark, -0.4, 3.15, -0.6, 0.15, 0, -0.25, 6);
  cyl(0.018, 0.026, 0.8, steelDark, 0.35, 3.05, -0.1, -0.12, 0, 0.22, 6);

  // -------------------------------------------------------------------------
  // Side wings: orange radiator (inner) + blue solar array (outer)
  // -------------------------------------------------------------------------
  for (const sx of [-1, 1]) {
    // truss boom
    cyl(0.14, 0.14, 2.0, steelDark, sx * 3.6, 0.1, -0.5, 0, 0, Math.PI / 2, 14);
    cyl(0.2, 0.2, 0.32, orange, sx * 3.3, 0.1, -0.5, 0, 0, Math.PI / 2, 14);
    cyl(0.2, 0.2, 0.28, steelDark, sx * 4.75, 0.1, -0.5, 0, 0, Math.PI / 2, 14);
    for (const dx of [3.7, 4.2]) cyl(0.035, 0.035, 1.2, steelDark, sx * dx, 0.52, -0.5, 0, 0, sx * 0.6, 8);
    // inner radiator pair
    rb(0.32, 0.2, 3.8, 0.06, orange, sx * 5.35, 0.1, -0.5);
    rb(1.6, 0.08, 3.4, 0.03, dark, sx * 6.15, 0.1, -0.5);
    plane(1.5, 3.3, radiator, sx * 6.15, 0.15, -0.5, -Math.PI / 2, 0, 0);
    plane(1.5, 3.3, radiator, sx * 6.15, 0.05, -0.5, Math.PI / 2, 0, 0);
    // outer solar array
    rb(0.3, 0.22, 3.8, 0.06, steelDark, sx * 7.1, 0.1, -0.5);
    rb(6.4, 0.1, 3.6, 0.03, dark, sx * 10.5, 0.1, -0.5);
    plane(6.2, 3.45, panel, sx * 10.5, 0.165, -0.5, -Math.PI / 2, 0, 0);
    plane(6.2, 3.45, panel, sx * 10.5, 0.035, -0.5, Math.PI / 2, 0, 0);
    for (let k = 0; k < 5; k++) {
      box(0.05, 0.17, 3.6, steelDark, sx * (7.95 + k * 1.3), 0.1, -0.5);
      box(0.9, 0.06, 0.05, steelDark, sx * (7.95 + k * 1.3), 0.1, 1.3);
    }
    box(6.4, 0.17, 0.14, steelDark, sx * 10.5, 0.1, -0.5);
    box(6.4, 0.17, 0.14, steelDark, sx * 10.5, 0.1, 1.3);
    box(6.4, 0.17, 0.14, steelDark, sx * 10.5, 0.1, -2.3);
    // wingtip cap with nav lights
    rb(0.3, 0.24, 3.8, 0.06, orange, sx * 13.85, 0.1, -0.5);
    orb(sx * 14.05, 0.1, 1.45, sx < 0 ? navRedMat : navGreenMat).scale.setScalar(0.11);
    orb(sx * 14.05, 0.1, -2.45, navWhiteMat).scale.setScalar(0.075);
    orb(sx * 14.05, 0.32, -0.5, navWhiteMat).scale.setScalar(0.06);
  }

  // -------------------------------------------------------------------------
  // Side engine pods
  // -------------------------------------------------------------------------
  const engineSprites = [];
  for (const sx of [-1, 1]) {
    cyl(0.72, 0.72, 6.2, hullWarm, sx * 2.55, -0.45, -1.6, Math.PI / 2, 0, 0, 22);
    const intake = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.15, 22), hull);
    intake.rotation.x = Math.PI / 2; intake.position.set(sx * 2.55, -0.45, 2.05); intake.castShadow = true; group.add(intake);
    cyl(0.76, 0.76, 0.34, orange, sx * 2.55, -0.45, 1.2, Math.PI / 2, 0, 0, 22);
    cyl(0.78, 0.78, 0.2, hullBlue, sx * 2.55, -0.45, 0.55, Math.PI / 2, 0, 0, 22);
    cyl(0.78, 0.78, 0.26, dark, sx * 2.55, -0.45, -3.1, Math.PI / 2, 0, 0, 22);
    cyl(0.76, 0.76, 0.2, orange, sx * 2.55, -0.45, -2.3, Math.PI / 2, 0, 0, 22);
    // intake louvres
    for (let k = 0; k < 4; k++) box(0.12, 1.1, 0.12, dark, sx * 2.55 + Math.cos(k * 0.8) * 0.62, -0.45 + Math.sin(k * 0.8) * 0.62, 1.5);
    // cooling ribs along the pod
    for (let k = 0; k < 6; k++) torus(0.735, 0.035, hullDark, sx * 2.55, -0.45, 0.0 - k * 0.45, 0, 0, 0, 20);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
      const fin = rb(0.08, 0.62, 0.95, 0.03, hullBlue, sx * 2.55 + Math.cos(a) * 0.86, -0.45 + Math.sin(a) * 0.86, -2.75);
      fin.rotation.z = a - Math.PI / 2;
      fin.rotation.y = sx * 0.12;
    }
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.52, 0.7, 22, 1, true), steelDark);
    bell.rotation.x = Math.PI / 2; bell.position.set(sx * 2.55, -0.45, -4.95); bell.castShadow = true; group.add(bell);
    const bellLip = torus(0.66, 0.06, orangeHot, sx * 2.55, -0.45, -5.28, 0, 0, 0, 24);
    void bellLip;
    const podGlow = new THREE.Mesh(new THREE.CircleGeometry(0.47, 22), engineMat);
    podGlow.position.set(sx * 2.55, -0.45, -5.3); podGlow.rotation.y = Math.PI; group.add(podGlow);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: T.glow.map, color: 0x8fd4ff, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sp.position.set(sx * 2.55, -0.45, -5.7); sp.scale.set(1.9, 1.9, 1); group.add(sp); engineSprites.push(sp);
    // pylon connecting the pod to the hull
    box(0.6, 0.4, 1.7, hullDark, sx * 2.15, -0.3, 0.6);
    box(0.9, 0.3, 1.4, hullDark, sx * 2.3, -0.2, 0.4);
  }

  // -------------------------------------------------------------------------
  // Rear engine block: four main bells with orange heat shields and grates
  // -------------------------------------------------------------------------
  rb(5.0, 1.2, 1.2, 0.24, hullBlue, 0, 0.0, -5.55);
  rb(5.1, 0.34, 0.5, 0.1, dark, 0, -1.0, -5.65);
  rb(4.4, 0.18, 0.45, 0.06, orange, 0, 0.76, -5.65);
  const rearEx = [-1.7, -0.57, 0.57, 1.7];
  for (const ex of rearEx) {
    const ey = Math.abs(ex) > 1.3 ? -0.12 : 0.08;
    // mounting collar + orange heat shield + bell + inner glow
    cyl(0.44, 0.5, 0.34, dark, ex, ey, -5.9, Math.PI / 2, 0, 0, 20);
    cyl(0.48, 0.48, 0.14, orangeHot, ex, ey, -6.08, Math.PI / 2, 0, 0, 20);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.52, 0.95, 20, 1, true), orange);
    bell.rotation.x = Math.PI / 2; bell.position.set(ex, ey, -6.55); bell.castShadow = true; group.add(bell);
    torus(0.5, 0.055, orangeHot, ex, ey, -7.0, 0, 0, 0, 22);
    // protective grate across the bell mouth
    for (const gy of [-0.24, 0, 0.24]) box(0.82, 0.05, 0.05, steelDark, ex, ey + gy, -7.06);
    box(0.05, 0.82, 0.05, steelDark, ex, ey, -7.06);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), engineMat);
    inner.position.set(ex, ey, -6.74); inner.rotation.y = Math.PI; group.add(inner);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: T.glow.map, color: 0x9fdcff, transparent: true, opacity: 0.7,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sp.position.set(ex, ey, -7.55); sp.scale.set(2.5, 2.5, 1); group.add(sp);
    engineSprites.push(sp);
  }
  for (const sx of [-1, 1]) {
    rb(0.3, 0.36, 0.55, 0.08, hullDark, sx * 2.45, 0.95, -4.4);
    orb(sx * 2.62, 0.95, -4.4, sx < 0 ? navRedMat : navGreenMat).scale.setScalar(0.065);
    // rear stabiliser fins
    const fin = rb(0.16, 1.4, 1.5, 0.06, hullWarm, sx * 1.6, 1.8, -4.7);
    fin.rotation.x = -0.28; fin.rotation.z = sx * 0.15;
    rb(0.18, 0.36, 1.2, 0.05, orange, sx * 1.72, 2.44, -4.92, -0.28, 0, sx * 0.15);
  }
  {
    const fin = rb(0.16, 1.6, 1.7, 0.06, hull, 0, 2.45, -4.7);
    fin.rotation.x = -0.26;
    rb(0.18, 0.4, 1.4, 0.05, orange, 0, 3.12, -4.92, -0.26);
    const t = orb(0, 3.32, -5.02, navWhiteMat); t.scale.setScalar(0.085);
  }

  const underLight = new THREE.PointLight(0xffc27a, 20, 26, 1.8);
  underLight.position.set(0, -3.2, 1.2);
  group.add(underLight);
  const bayLight = new THREE.PointLight(0x6fd8ff, 10, 10, 2);
  bayLight.position.set(0, -2.2, -4.3);
  group.add(bayLight);

  // -------------------------------------------------------------------------
  // Belly: cargo bay doors, docking cradle for the trade rocket, guide lights
  // -------------------------------------------------------------------------
  // forward cargo doors with seams + handles
  rb(4.2, 0.14, 2.3, 0.05, hullBlue, 0, -1.7, 2.4);
  box(0.08, 0.06, 2.2, hullDark, -0.06, -1.78, 2.4);
  box(0.08, 0.06, 2.2, hullDark, 0.06, -1.78, 2.4);
  for (const sx of [-1, 1]) {
    box(1.7, 0.05, 0.08, hullDark, sx * 1.0, -1.78, 1.3);
    box(1.7, 0.05, 0.08, hullDark, sx * 1.0, -1.78, 3.5);
    orb(sx * 0.7, -1.6, 2.4, glowWarm).scale.setScalar(0.07);
  }
  // docking bay under the belly (trade rocket cradle)
  rb(4.3, 0.34, 2.9, 0.1, dark, 0, -1.55, -4.3);
  rb(4.5, 0.2, 0.34, 0.08, orange, 0, -1.66, -2.85);
  rb(4.5, 0.2, 0.34, 0.08, orange, 0, -1.66, -5.75);
  for (const sx of [-1, 1]) {
    rb(0.22, 0.26, 2.9, 0.06, orange, sx * 2.16, -1.62, -4.3);
    box(0.08, 0.1, 2.4, glowCyan, sx * 1.86, -1.42, -4.3);
    rb(0.3, 0.5, 0.34, 0.08, steelDark, sx * 1.0, -2.1, -4.3);
    rb(0.34, 0.2, 0.5, 0.06, orange, sx * 1.0, -2.38, -4.3);
  }
  box(3.7, 0.05, 0.3, hazard, 0, -1.73, -2.92);
  box(3.7, 0.05, 0.3, hazard, 0, -1.73, -5.68);
  // guide lights along the bay edges (small, not floor decals)
  for (const z of [-3.4, -4.3, -5.2]) for (const sx of [-1, 1]) orb(sx * 1.95, -1.7, z, glowCyan).scale.setScalar(0.05);

  return { engineSprites, underLight };
}
