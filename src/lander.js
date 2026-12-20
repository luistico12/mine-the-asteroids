import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LANDER } from './terrain.js';

// ---------------------------------------------------------------------------
// The landed ship ("Lander") on the asteroid and in the station hangar.
// Compact shuttle with four airlocks (front, rear, left, right) so the miner
// can board it from every side. No floor rings or ground markings: the
// airlocks have their own steps, handrails and light bars.
// Local space: +y is up, +z is the nose (cockpit). The hull stands on four legs.
// ---------------------------------------------------------------------------
export const LANDER_POS = { x: LANDER.x, z: LANDER.z };

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function decalTex() {
  return canvasTex(512, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#e2662a';
    g.beginPath(); g.moveTo(0, 116); g.lineTo(w, 90); g.lineTo(w, 126); g.lineTo(0, 154); g.closePath(); g.fill();
    g.fillStyle = '#22262e';
    g.beginPath(); g.moveTo(0, 130); g.lineTo(w, 104); g.lineTo(w, 111); g.lineTo(0, 137); g.closePath(); g.fill();
    g.fillStyle = '#2b2f38';
    g.font = '900 82px "Arial Black", Impact, sans-serif';
    g.textBaseline = 'middle';
    g.fillText('NA-01', 28, 50);
    g.fillStyle = 'rgba(43,47,56,0.8)';
    g.font = '700 22px sans-serif';
    g.fillText('ASTEROID SHUTTLE', 258, 62);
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

export function buildLander({ regTex, scene, addCollider, platform = false }) {
  const group = new THREE.Group();
  // The asteroid platform hovers above the rock: the whole ship + deck is
  // lifted by platformHover, so a normal jump is not enough – use the jetpack.
  const lift = platform ? LANDER.platformHover : 0;
  group.position.set(LANDER_POS.x, lift, LANDER_POS.z);
  scene.add(group);
  let hoverMat = null, hoverLight = null;

  const hullWhite = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.4, metalness: 0.34, envMapIntensity: 0.85 });
  const hullWarm = new THREE.MeshStandardMaterial({ color: 0xbfbbaf, roughness: 0.48, metalness: 0.32, envMapIntensity: 0.85 });
  const hullBlue = new THREE.MeshStandardMaterial({ color: 0x5c6a7c, roughness: 0.42, metalness: 0.45, envMapIntensity: 0.9 });
  const hullDark = new THREE.MeshStandardMaterial({ color: 0x3c424e, roughness: 0.5, metalness: 0.62, envMapIntensity: 0.9 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.44, metalness: 0.3, emissive: 0x2a0f00, emissiveIntensity: 0.5, envMapIntensity: 0.8 });
  const orangeHot = new THREE.MeshStandardMaterial({ color: 0xff8a3a, roughness: 0.38, metalness: 0.3, emissive: 0x7a2800, emissiveIntensity: 0.8, envMapIntensity: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.5, metalness: 0.62, envMapIntensity: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.34, metalness: 0.85, envMapIntensity: 1.0 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x565c66, roughness: 0.42, metalness: 0.8, envMapIntensity: 0.95 });
  const glassWarm = new THREE.MeshStandardMaterial({ color: 0x16232e, roughness: 0.1, metalness: 0.6, emissive: 0xffc678, emissiveIntensity: 0.9 });
  const glassCyan = new THREE.MeshStandardMaterial({ color: 0x10202a, roughness: 0.14, metalness: 0.55, emissive: 0x5fd0ff, emissiveIntensity: 1.0 });
  const glowWarm = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x8fe6ff, toneMapped: false });
  const nozzleGlow = new THREE.MeshBasicMaterial({ color: 0xff8a3a, toneMapped: false });
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.58, metalness: 0.2 });
  const decalMat = new THREE.MeshStandardMaterial({ map: decalTex(), transparent: true, roughness: 0.5, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });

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
  const box = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    group.add(m);
    return m;
  };
  const torus = (radius, tube, mat, x, y, z, rx = 0, ry = 0, rz = 0, seg = 24) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, seg), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    group.add(m);
    return m;
  };
  const orb = (r, mat, x, y, z, seg = 14) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 2)), mat);
    m.position.set(x, y, z); m.castShadow = true;
    group.add(m);
    return m;
  };
  const plane = (w, h, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    group.add(m);
    return m;
  };
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const beam = (a, b, w, d, mat) => {
    const dir = b.clone().sub(a);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, d), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(Y_AXIS, dir.normalize());
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // -------------------------------------------------------------------------
  // Landing platform (asteroid only): a solid steel deck slab under the
  // lander. It is a thin plate, not a pillar – the rock below it stays
  // diggable from the side, so the platform can float over a hole.
  // -------------------------------------------------------------------------
  if (platform) {
    const ph = LANDER.platformHalf, pt = LANDER.platformTop, pk = LANDER.platformThick;
    // structural slab (top flush with the underside of the deck plate)
    rb(ph * 2 + 0.14, pk - 0.12, ph * 2 + 0.14, 0.12, hullDark, 0, pt - 0.12 - (pk - 0.12) / 2, 0);
    // light deck plate, top exactly at platformTop
    rb(ph * 2, 0.12, ph * 2, 0.045, hullWarm, 0, pt - 0.06, 0);
    // steel tread plates around the lander
    for (const s of [-1, 1]) {
      rb(ph * 2 - 1.2, 0.04, 0.72, 0.025, steelDark, 0, pt + 0.015, s * (ph - 0.95));
      rb(0.72, 0.04, ph * 2 - 1.2, 0.025, steelDark, s * (ph - 0.95), pt + 0.015, 0);
    }
    // orange trim frame
    for (const s of [-1, 1]) {
      rb(ph * 2 - 0.9, 0.03, 0.075, 0.012, orange, 0, pt + 0.02, s * (ph - 0.56));
      rb(0.075, 0.03, ph * 2 - 0.9, 0.012, orange, s * (ph - 0.56), pt + 0.02, 0);
    }
    // hazard-striped corner plates
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      box(0.5, 0.025, 0.5, hazardMat, sx * (ph - 0.3), pt + 0.016, sz * (ph - 0.3));
    }
    // deck beacons on the four corners
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      cyl(0.085, 0.1, 0.075, dark, sx * (ph - 0.3), pt + 0.04, sz * (ph - 0.3), 0, 0, 0, 12);
      orb(0.048, sx * sz > 0 ? glowCyan : glowWarm, sx * (ph - 0.3), pt + 0.105, sz * (ph - 0.3), 10);
    }
    // hover thrusters under the four corners (cyan glow onto the rock)
    hoverMat = new THREE.MeshBasicMaterial({ color: 0x6fe8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.36, 22), hoverMat);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(sx * (ph - 0.66), pt - pk - 0.02, sz * (ph - 0.66));
      group.add(disc);
      const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.28, 16, 1, true), hoverMat);
      beamMesh.position.set(sx * (ph - 0.66), pt - pk - 0.15, sz * (ph - 0.66));
      group.add(beamMesh);
    }
    hoverLight = new THREE.PointLight(0x6fe8ff, 22, 11, 1.8);
    hoverLight.position.set(0, pt - pk - 0.35, 0);
    group.add(hoverLight);
    // solid slab collision for the miner; dig rays pass under it
    addCollider(LANDER_POS.x, lift + pt - pk / 2, LANDER_POS.z, ph * 2, pk, ph * 2, { digThrough: true });
  }

  // -------------------------------------------------------------------------
  // Main hull: dark belly, cream cabin, orange belts, blue-grey panel insets
  // -------------------------------------------------------------------------
  rb(2.56, 0.82, 3.55, 0.3, dark, 0, 1.42, 0);
  rb(1.9, 0.2, 3.0, 0.1, steelDark, 0, 0.97, 0);
  rb(2.98, 1.56, 3.92, 0.6, hullWhite, 0, 2.42, 0);
  rb(3.02, 0.26, 3.24, 0.09, orange, 0, 3.08, -0.12);
  rb(2.82, 0.16, 3.68, 0.06, orange, 0, 1.85, 0);
  rb(2.2, 0.5, 3.0, 0.24, hullWarm, 0, 3.4, -0.32);
  rb(1.72, 0.14, 2.3, 0.06, hullBlue, 0, 3.7, -0.4);
  // belly pods + keel boxes
  for (const sx of [-1, 1]) {
    rb(0.52, 0.32, 1.35, 0.12, hullWarm, sx * 0.72, 0.98, -0.1);
    rb(0.54, 0.08, 1.1, 0.03, orange, sx * 0.72, 0.82, -0.1);
    rb(0.3, 0.24, 0.5, 0.06, dark, sx * 0.72, 0.88, 0.85);
  }
  // flank panels, seams and bolts
  for (const sx of [-1, 1]) {
    // raised plates forward and aft of the side airlock
    rb(0.1, 0.74, 0.95, 0.05, hullWarm, sx * 1.49, 2.56, 1.42);
    rb(0.1, 0.74, 0.95, 0.05, hullWarm, sx * 1.49, 2.56, -1.25);
    rb(0.08, 0.5, 0.85, 0.04, hullBlue, sx * 1.52, 2.2, -1.25);
    for (const bz of [-0.4, 0.4]) for (const by of [2.86, 2.26]) orb(0.035, steelDark, sx * 1.55, by, 1.42 + bz, 8);
    // vertical panel seams
    box(0.04, 1.3, 0.05, hullWarm, sx * 1.505, 2.42, -1.88);
    box(0.04, 1.3, 0.05, hullWarm, sx * 1.505, 2.42, 1.9);
    // blue accent stripe under the belt
    rb(0.06, 0.14, 3.7, 0.03, hullBlue, sx * 1.5, 2.05, 0);
    // side RCS blocks + small thruster ports
    rb(0.36, 0.4, 0.56, 0.13, hullWarm, sx * 1.14, 3.42, 1.2);
    for (const dz of [-0.16, 0.16]) cyl(0.06, 0.08, 0.16, dark, sx * 1.43, 3.42, 1.2 + dz, 0, 0, Math.PI / 2, 10);
    // cargo clamps on the flank
    box(0.06, 0.34, 0.2, orange, sx * 1.53, 1.62, -0.9);
    box(0.06, 0.34, 0.2, orange, sx * 1.53, 1.62, 0.95);
  }
  // top deck plates, seams, vents
  for (const sx of [-1, 1]) {
    rb(0.46, 0.12, 2.2, 0.05, hullWhite, sx * 0.82, 3.7, -0.55, 0, 0, sx * 0.06);
    for (let k = 0; k < 5; k++) box(0.34, 0.05, 0.06, dark, sx * 0.82, 3.77, -1.35 + k * 0.4);
  }
  // roof hatch with handle
  rb(0.72, 0.1, 0.82, 0.05, hullBlue, 0.52, 3.73, 0.98);
  torus(0.16, 0.035, steel, 0.52, 3.82, 0.98, Math.PI / 2, 0, 0, 16);
  box(0.06, 0.08, 0.5, orange, 0.14, 3.8, 0.98);
  // hull lettering (both flanks + top deck)
  plane(1.2, 0.375, decalMat, 1.505, 2.52, 1.42, 0, Math.PI / 2, 0);
  plane(1.2, 0.375, decalMat, -1.505, 2.52, 1.42, 0, -Math.PI / 2, 0);
  plane(1.5, 0.47, decalMat, 0, 3.775, -0.86, -Math.PI / 2, 0, Math.PI);
  plane(0.36, 0.09, hazardMat, 1.512, 1.68, -0.52, 0, Math.PI / 2, 0);
  plane(0.36, 0.09, hazardMat, -1.512, 1.68, -0.52, 0, -Math.PI / 2, 0);

  // -------------------------------------------------------------------------
  // Cockpit at the front (+z): sloped glazing, mullions, bumper, sensor boom
  // -------------------------------------------------------------------------
  rb(2.36, 1.04, 1.52, 0.42, hullWhite, 0, 2.84, 1.44);
  rb(2.46, 0.16, 0.5, 0.06, hullBlue, 0, 3.3, 1.62, -0.24);
  rb(1.86, 0.66, 0.2, 0.08, glassWarm, 0, 3.02, 2.17, -0.42);
  rb(1.96, 0.1, 0.3, 0.04, dark, 0, 3.34, 2.08, -0.42);
  rb(1.96, 0.12, 0.32, 0.04, dark, 0, 2.7, 2.27, -0.42);
  for (const sx of [-0.62, 0.62]) rb(0.09, 0.64, 0.18, 0.03, dark, sx, 3.02, 2.2, -0.42);
  for (const sx of [-1, 1]) {
    rb(0.15, 0.46, 0.95, 0.05, glassWarm, sx * 1.17, 2.98, 1.58, 0, 0, sx * 0.14);
    rb(0.08, 0.5, 1.05, 0.03, dark, sx * 1.2, 2.75, 1.56, 0, 0, sx * 0.14);
  }
  rb(2.46, 0.32, 0.66, 0.16, orange, 0, 2.34, 2.18);
  rb(2.2, 0.16, 0.4, 0.08, dark, 0, 2.14, 2.34);
  for (const sx of [-0.74, 0.74]) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), glowWarm);
    l.position.set(sx, 2.36, 2.52); group.add(l);
    torus(0.11, 0.03, dark, sx, 2.36, 2.51, 0, 0, 0, 16);
  }
  // sensor boom + pitot tubes
  cyl(0.04, 0.05, 0.5, steel, 0, 2.14, 2.6, Math.PI / 2, 0, 0, 10);
  orb(0.06, orangeHot, 0, 2.14, 2.86, 10);
  for (const sx of [-0.98, 0.98]) cyl(0.02, 0.03, 0.5, steelDark, sx, 2.62, 2.28, Math.PI / 2, 0, 0, 8);
  // chin antenna plate
  box(1.4, 0.07, 0.3, steelDark, 0, 2.08, 1.7);

  // -------------------------------------------------------------------------
  // RCS pods on the upper corners
  // -------------------------------------------------------------------------
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    rb(0.42, 0.38, 0.58, 0.14, hullWarm, sx * 1.42, 3.2, sz * 1.36);
    rb(0.2, 0.16, 0.18, 0.04, dark, sx * 1.66, 3.2, sz * 1.36);
    rb(0.3, 0.08, 0.42, 0.03, orange, sx * 1.42, 3.42, sz * 1.36);
  }

  // -------------------------------------------------------------------------
  // Rear engine block, nozzles and fins
  // -------------------------------------------------------------------------
  rb(2.1, 0.92, 0.82, 0.24, hullBlue, 0, 3.0, -1.96);
  rb(2.18, 0.16, 0.86, 0.05, orangeHot, 0, 3.42, -2.0);
  rb(1.7, 0.3, 0.3, 0.08, dark, 0, 2.44, -1.96);
  for (const ex of [-0.56, 0.56]) {
    cyl(0.23, 0.34, 0.9, steelDark, ex, 2.96, -2.45, Math.PI / 2 - 0.08, 0, 0, 20);
    torus(0.33, 0.055, orange, ex, 2.92, -2.88, 0, 0, 0, 22);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.25, 20), nozzleGlow);
    inner.position.set(ex, 2.88, -2.9); inner.rotation.y = Math.PI;
    group.add(inner);
    box(0.62, 0.05, 0.05, steelDark, ex, 2.92, -2.94);
    box(0.05, 0.62, 0.05, steelDark, ex, 2.92, -2.94);
  }
  for (const sx of [-0.98, 0.98]) {
    cyl(0.07, 0.1, 0.28, steel, sx, 3.3, -2.38, Math.PI / 2, 0, 0, 12);
    orb(0.07, orangeHot, sx, 3.3, -2.54, 10);
  }
  // vertical stabiliser + canted winglets with orange tips
  rb(0.14, 1.2, 1.25, 0.06, hullWhite, 0, 3.98, -1.52, -0.22);
  rb(0.16, 0.32, 1.05, 0.05, orange, 0, 4.48, -1.67, -0.22);
  orb(0.06, glowWarm, 0, 4.66, -1.73, 10);
  for (const sx of [-1, 1]) {
    rb(0.12, 0.66, 1.05, 0.05, hullWhite, sx * 1.42, 3.5, -1.48, -0.22, 0, sx * 0.28);
    rb(0.14, 0.22, 0.9, 0.04, orange, sx * 1.56, 3.86, -1.54, -0.22, 0, sx * 0.28);
    orb(0.05, sx < 0 ? glowCyan : glowWarm, sx * 1.66, 3.98, -1.56, 10);
  }

  // -------------------------------------------------------------------------
  // Landing legs: articulation, piston, sleeve, foot pads with orange rim
  // -------------------------------------------------------------------------
  const legFoot = (sx, sz) => {
    const hip = V(sx * 1.28, 1.34, sz * 1.3);
    const knee = V(sx * 1.72, 0.9, sz * 1.7);
    const foot = V(sx * 2.14, 0.2, sz * 2.04);
    rb(0.36, 0.36, 0.44, 0.09, hullDark, hip.x, hip.y, hip.z);
    beam(hip, knee, 0.18, 0.18, hullWarm);
    beam(hip.clone().lerp(knee, 0.5), knee, 0.22, 0.22, steelDark);
    orb(0.17, steelDark, knee.x, knee.y, knee.z, 14);
    beam(knee, foot, 0.12, 0.12, steel);
    const braceA = V(sx * 1.26, 1.0, sz * 1.36);
    const braceB = V(sx * 1.72, 0.62, sz * 1.7);
    beam(braceA, braceB, 0.08, 0.08, dark);
    cyl(0.46, 0.52, 0.14, dark, foot.x, 0.09, foot.z, 0, 0, 0, 20);
    torus(0.47, 0.05, orange, foot.x, 0.19, foot.z, Math.PI / 2, 0, 0, 24);
    cyl(0.2, 0.24, 0.12, orangeHot, foot.x, 0.24, foot.z, 0, 0, 0, 14);
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI * 2 / 3 + 0.5;
      box(0.16, 0.08, 0.28, steelDark, foot.x + Math.cos(a) * 0.5, 0.07, foot.z + Math.sin(a) * 0.5, 0, -a, 0);
    }
  };
  legFoot(1, 1); legFoot(-1, 1); legFoot(1, -1); legFoot(-1, -1);

  // -------------------------------------------------------------------------
  // Four airlocks with proper stairs, handrails and light bars (no floor rings)
  // -------------------------------------------------------------------------
  // Side airlocks (+x / -x)
  for (const sx of [-1, 1]) {
    rb(0.14, 1.2, 1.26, 0.07, dark, sx * 1.5, 1.62, 0.15);
    rb(0.1, 0.98, 1.02, 0.06, orange, sx * 1.565, 1.62, 0.15);
    rb(0.04, 0.24, 0.6, 0.03, hullBlue, sx * 1.62, 1.32, 0.15);
    rb(0.05, 0.38, 0.44, 0.03, glassCyan, sx * 1.63, 1.88, 0.15);
    rb(0.05, 0.13, 0.2, 0.02, glowWarm, sx * 1.63, 1.62, 0.52);
    torus(0.1, 0.03, steel, sx * 1.65, 1.62, -0.22, 0, Math.PI / 2, 0, 14);
    rb(0.42, 0.07, 1.4, 0.03, hullDark, sx * 1.62, 2.42, 0.15);
    rb(0.08, 0.1, 1.1, 0.03, glowCyan, sx * 1.8, 2.37, 0.15);
    plane(0.24, 0.06, hazardMat, sx * 1.62, 2.22, 0.15, 0, sx * Math.PI / 2, 0);
    // stairs: three treads down to the ground
    for (let s = 0; s < 3; s++) {
      const sxPos = sx * (1.92 + s * 0.3);
      const syPos = 0.98 - s * 0.33;
      rb(0.42, 0.07, 0.94, 0.03, steel, sxPos, syPos, 0.15);
      rb(0.38, 0.06, 0.9, 0.02, hullDark, sxPos, syPos - 0.07, 0.15);
      box(0.3, 0.05, 0.1, orange, sxPos, syPos - 0.04, 0.15 + 0.4);
      box(0.3, 0.05, 0.1, orange, sxPos, syPos - 0.04, 0.15 - 0.4);
    }
    // sloped stringers
    for (const dz of [-0.48, 0.48]) {
      beam(V(sx * 1.8, 1.08, 0.15 + dz), V(sx * 2.68, 0.12, 0.15 + dz), 0.07, 0.08, dark);
      // handrail: post + sloped rail
      cyl(0.035, 0.04, 1.1, steel, sx * 2.64, 0.64, 0.15 + dz, 0, 0, 0, 10);
      beam(V(sx * 2.64, 1.18, 0.15 + dz), V(sx * 1.82, 2.1, 0.15 + dz), 0.05, 0.05, orange);
      beam(V(sx * 1.9, 0.9, 0.15 + dz), V(sx * 1.82, 2.08, 0.15 + dz), 0.04, 0.04, steel);
    }
    box(0.5, 0.06, 1.1, steelDark, sx * 2.46, 0.04, 0.15);
  }
  // Front (+z) and rear (-z) airlocks
  for (const sz of [-1, 1]) {
    rb(1.24, 1.2, 0.14, 0.07, dark, 0, 1.58, sz * 2.03);
    rb(1.0, 0.98, 0.1, 0.06, orange, 0, 1.58, sz * 2.095);
    rb(0.6, 0.24, 0.04, 0.03, hullBlue, 0, 1.28, sz * 2.15);
    rb(0.44, 0.38, 0.05, 0.03, glassCyan, 0, 1.84, sz * 2.15);
    rb(0.2, 0.13, 0.05, 0.02, glowWarm, sz * 0.28, 1.58, sz * 2.15);
    torus(0.09, 0.028, steel, -sz * 0.24, 1.58, sz * 2.17, 0, 0, 0, 14);
    rb(1.4, 0.07, 0.42, 0.03, hullDark, 0, 2.4, sz * 2.06);
    box(1.1, 0.1, 0.08, glowCyan, 0, 2.35, sz * 2.26);
    plane(0.24, 0.06, hazardMat, 0, 2.2, sz * 2.12, 0, sz > 0 ? 0 : Math.PI, 0);
    for (let s = 0; s < 3; s++) {
      const szPos = sz * (2.32 + s * 0.29);
      const syPos = 0.98 - s * 0.33;
      rb(0.94, 0.07, 0.4, 0.03, steel, 0, syPos, szPos);
      rb(0.9, 0.06, 0.36, 0.02, hullDark, 0, syPos - 0.07, szPos);
      box(0.1, 0.05, 0.28, orange, 0.4, syPos - 0.04, szPos);
      box(0.1, 0.05, 0.28, orange, -0.4, syPos - 0.04, szPos);
    }
    for (const dx of [-0.52, 0.52]) {
      beam(V(dx, 1.08, sz * 2.2), V(dx, 0.12, sz * 3.12), 0.07, 0.08, dark);
      cyl(0.035, 0.04, 1.1, steel, dx, 0.64, sz * 3.08, 0, 0, 0, 10);
      beam(V(dx, 1.18, sz * 3.08), V(dx, 2.08, sz * 2.22), 0.05, 0.05, orange);
      beam(V(dx, 0.9, sz * 2.3), V(dx, 2.06, sz * 2.22), 0.04, 0.04, steel);
    }
    box(1.1, 0.06, 0.48, steelDark, 0, 0.04, sz * 2.92);
  }

  // -------------------------------------------------------------------------
  // Roof: dish, masts, beacon, vents
  // -------------------------------------------------------------------------
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.48, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), steel);
  dish.position.set(-0.62, 4.04, -1.08); dish.rotation.set(0.9, 0.4, 0.2);
  dish.castShadow = true; group.add(dish);
  torus(0.46, 0.035, steelDark, -0.62, 4.04, -1.08, 0.9, 0.4, 0.2, 22);
  cyl(0.045, 0.06, 0.5, dark, -0.62, 3.86, -1.08);
  cyl(0.02, 0.025, 0.4, steel, -0.45, 4.24, -0.84, 0.7, 0.3, 0.2, 8);
  orb(0.05, orangeHot, -0.38, 4.34, -0.74, 10);
  // roof tank
  cyl(0.24, 0.24, 1.1, hullWarm, 0.72, 3.88, -0.28, Math.PI / 2, 0, 0, 14);
  cyl(0.26, 0.26, 0.12, orange, 0.72, 3.88, -0.6, Math.PI / 2, 0, 0, 14);
  cyl(0.26, 0.26, 0.12, orange, 0.72, 3.88, 0.04, Math.PI / 2, 0, 0, 14);
  // main beacon mast + whip
  cyl(0.035, 0.05, 1.0, steel, 0.74, 4.36, -1.35);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff8a7a, emissive: 0xff3b2f, emissiveIntensity: 2.4, roughness: 0.4 });
  orb(0.115, beaconMat, 0.74, 4.9, -1.35, 14);
  torus(0.13, 0.025, steelDark, 0.74, 4.9, -1.35, Math.PI / 2, 0, 0, 14);
  const beaconTip = orb(0.075, beaconMat, 0, 2.72, 2.5, 12);
  void beaconTip;
  cyl(0.018, 0.024, 0.85, steelDark, -0.08, 4.2, -1.5, -0.1, 0, 0.18, 6);
  for (let i = 0; i < 3; i++) rb(1.5, 0.06, 0.2, 0.02, dark, -0.04, 3.82, -1.42 + i * 0.28);
  // grab rails on the roof
  for (const sz of [0.3, 1.35]) {
    cyl(0.025, 0.025, 0.5, steel, -0.72, 3.86, sz, Math.PI / 2, 0, 0, 8);
    for (const dz of [-0.22, 0.22]) cyl(0.025, 0.025, 0.16, steelDark, -0.72, 3.8, sz + dz, 0, 0, 0, 8);
  }

  // -------------------------------------------------------------------------
  // Lights
  // -------------------------------------------------------------------------
  const light = new THREE.PointLight(0xffc27a, 25, 15, 1.8);
  light.position.set(0, 3.0, 1.2);
  group.add(light);
  const hatchGlow = new THREE.PointLight(0xffb060, 8, 7, 1.8);
  hatchGlow.position.set(0, 1.9, 3.2);
  group.add(hatchGlow);

  // -------------------------------------------------------------------------
  // No floor rings / ground markings anymore. Keep a dummy material so the
  // world update loop (opacity pulse) and the empty ring list stay valid.
  // -------------------------------------------------------------------------
  const hatchRingMat = new THREE.MeshBasicMaterial({ color: 0xffa04a, transparent: true, opacity: 0.45, side: THREE.DoubleSide, toneMapped: false });
  const hatchRings = [];

  // --- world-space anchor points on the deck (one per airlock) ---
  const wp = (x, y, z) => new THREE.Vector3(LANDER_POS.x + x, y, LANDER_POS.z + z);
  const deckY = lift + LANDER.platformTop;
  const boards = platform
    ? [wp(3.25, deckY, 0.15), wp(-3.25, deckY, 0.15), wp(0, deckY, 3.25), wp(0, deckY, -3.25)]
    : [wp(3.2, 0, 0.15), wp(-3.2, 0, 0.15), wp(0, 0, 3.45), wp(0, 0, -3.45)];
  const board = boards[0];

  // collision boxes of the hull (covering the landing legs too) and the four
  // staircases so the miner cannot walk through the ship
  addCollider(LANDER_POS.x, lift + 2.25, LANDER_POS.z, 4.3, 4.5, 4.5);
  addCollider(LANDER_POS.x + 2.1, lift + 0.6, LANDER_POS.z + 0.15, 1.0, 1.2, 1.1);
  addCollider(LANDER_POS.x - 2.1, lift + 0.6, LANDER_POS.z + 0.15, 1.0, 1.2, 1.1);
  addCollider(LANDER_POS.x, lift + 0.6, LANDER_POS.z + 2.6, 1.15, 1.2, 0.85);
  addCollider(LANDER_POS.x, lift + 0.6, LANDER_POS.z - 2.6, 1.15, 1.2, 0.85);

  return {
    group, board, boards, beaconMat, hatchRingMat, hatchRings, light, hoverMat, hoverLight, deckY,
  };
}
