import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ROOM, WIN, canvasTex, clamp, hazardTex, signTex } from './interior-tex.js';

// Part 1 of the station interior: built on the shared state object S.
export function interiorPart1(S) {

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060c);
  const group = new THREE.Group();
  scene.add(group);

  // --- procedural surface textures ---
  // Clean deck plates: 2 x 2 lightly bevelled metal tiles per texture tile.
  const floorTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3a4049'; g.fillRect(0, 0, w, h);
    for (const ox of [0, w / 2]) for (const oy of [0, h / 2]) {
      const pw = w / 2, ph = h / 2;
      const grad = g.createLinearGradient(ox, oy, ox + pw, oy + ph);
      grad.addColorStop(0, '#454c56'); grad.addColorStop(0.5, '#3d434c'); grad.addColorStop(1, '#373d45');
      g.fillStyle = grad; g.fillRect(ox + 3, oy + 3, pw - 6, ph - 6);
      g.strokeStyle = 'rgba(16,19,24,0.9)'; g.lineWidth = 3; g.strokeRect(ox + 1.5, oy + 1.5, pw - 3, ph - 3);
      g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1.5; g.strokeRect(ox + 5, oy + 5, pw - 10, ph - 10);
      g.fillStyle = 'rgba(14,17,22,0.55)';
      for (const [rx, ry] of [[13, 13], [pw - 13, 13], [13, ph - 13], [pw - 13, ph - 13]]) { g.beginPath(); g.arc(ox + rx, oy + ry, 2.6, 0, Math.PI * 2); g.fill(); }
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(5, 4.75);
  // Composite wall panels: 2 x 2 bevelled metal plates per tile with deep
  // seams, rivets, vent slots and brushed grain so every wall clearly reads
  // as textured hull plating.
  const wallTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#5d6068'; g.fillRect(0, 0, w, h);
    for (const ox of [0, w / 2]) for (const oy of [0, h / 2]) {
      const pw = w / 2, ph = h / 2;
      // recessed dark seam around each plate
      g.fillStyle = '#6f727a'; g.fillRect(ox + 5, oy + 5, pw - 10, ph - 10);
      g.fillStyle = '#9b9da2'; g.fillRect(ox + 7, oy + 7, pw - 14, 2); g.fillRect(ox + 7, oy + 7, 2, ph - 14);
      // plate face with bevelled gradient
      const inner = g.createLinearGradient(ox, oy, ox + pw, oy + ph);
      inner.addColorStop(0, '#e9e4d8'); inner.addColorStop(0.5, '#dcd6c9'); inner.addColorStop(1, '#c9c3b6');
      g.fillStyle = inner; g.fillRect(ox + 10, oy + 10, pw - 20, ph - 20);
      // inset panel line
      g.strokeStyle = 'rgba(70,72,80,0.55)'; g.lineWidth = 2.5; g.strokeRect(ox + 22, oy + 22, pw - 44, ph - 44);
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.5; g.strokeRect(ox + 24.5, oy + 24.5, pw - 49, ph - 49);
      // brushed grain strokes
      g.strokeStyle = 'rgba(90,92,100,0.13)'; g.lineWidth = 1;
      for (let i = 0; i < 9; i++) {
        const gy = oy + 34 + i * 20;
        g.beginPath(); g.moveTo(ox + 28 + (i % 3) * 6, gy); g.lineTo(ox + pw - 30 - (i % 4) * 5, gy + 2); g.stroke();
      }
      // vent slots in the lower half
      for (let i = 0; i < 3; i++) {
        g.fillStyle = 'rgba(42,46,54,0.55)'; g.fillRect(ox + pw * 0.3, oy + ph * 0.64 + i * 12, pw * 0.4, 5);
        g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(ox + pw * 0.3, oy + ph * 0.64 + i * 12 + 5, pw * 0.4, 1.5);
      }
      // hazard-ish corner bracket detail
      g.fillStyle = 'rgba(226,102,42,0.75)';
      g.fillRect(ox + 14, oy + ph - 22, 26, 5); g.fillRect(ox + 14, oy + ph - 22, 5, 16);
      // rivets in the four corners
      for (const [rx, ry] of [[17, 17], [pw - 17, 17], [17, ph - 17], [pw - 17, ph - 17]]) {
        g.fillStyle = 'rgba(48,52,60,0.8)'; g.beginPath(); g.arc(ox + rx, oy + ry, 4.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(ox + rx - 1.2, oy + ry - 1.2, 1.6, 0, Math.PI * 2); g.fill();
      }
      // small stencilled plate number
      g.fillStyle = 'rgba(80,84,92,0.5)'; g.font = '800 15px sans-serif';
      g.fillText(`${(ox ? 'B' : 'A')}${oy ? '2' : '1'}`, ox + pw - 56, oy + 40);
    }
  });
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  const wallTile = 2.6; // metres per texture tile (two panels wide)
  const makeWallMat = (w, h, tint = 0xffffff) => {
    const t = wallTex.clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(Math.max(0.35, w / wallTile), Math.max(0.35, h / wallTile));
    return new THREE.MeshStandardMaterial({ map: t, color: tint, roughness: 0.62, metalness: 0.14 });
  };
  const matWall = makeWallMat(ROOM.x1 - ROOM.x0, ROOM.h);
  const matWallSide = makeWallMat(ROOM.z1 - ROOM.z0 + 0.3, ROOM.h);
  const matWallFront = makeWallMat(ROOM.x1 - 4.8, ROOM.h);
  const matWallTop = makeWallMat(9.6, ROOM.h - 3.55);
  const matWallRoom = makeWallMat(3.35, ROOM.h, 0xf7f2e8);
  const matFloor = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7, metalness: 0.3 });
  const matHull = new THREE.MeshStandardMaterial({ color: 0xe2ded4, roughness: 0.5, metalness: 0.22 });
  const matHullDim = new THREE.MeshStandardMaterial({ color: 0xb9b5aa, roughness: 0.55, metalness: 0.3 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.5, metalness: 0.6 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.38, metalness: 0.8 });
  const matOrange = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.46, metalness: 0.28, emissive: 0x301000, emissiveIntensity: 0.45 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x14202a, roughness: 0.15, metalness: 0.4, emissive: 0x66c8ff, emissiveIntensity: 0.6 });
  const ceilTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#39414e'; g.fillRect(0, 0, w, h);
    const cg = g.createLinearGradient(0, 0, w, h); cg.addColorStop(0, 'rgba(255,255,255,0.07)'); cg.addColorStop(1, 'rgba(0,0,0,0.12)');
    g.fillStyle = cg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(14,17,24,0.85)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 2; g.strokeRect(9, 9, w - 18, h - 18);
    g.fillStyle = 'rgba(108,120,138,0.22)'; g.fillRect(w * 0.28, h * 0.42, w * 0.44, h * 0.16);
    g.fillStyle = 'rgba(12,15,21,0.6)';
    for (const [x, y] of [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]]) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
  });
  ceilTex.wrapS = ceilTex.wrapT = THREE.RepeatWrapping;
  ceilTex.repeat.set(8, 7.5);
  const matCeiling = new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 0.74, metalness: 0.3 });
  const matWarm = new THREE.MeshBasicMaterial({ color: 0xfff0d2, toneMapped: false });
  const matCyan = new THREE.MeshBasicMaterial({ color: 0x74dcff, toneMapped: false });
  const matRed = new THREE.MeshBasicMaterial({ color: 0xff5a4a, toneMapped: false });
  const matLampWarm = new THREE.MeshStandardMaterial({ color: 0xffe2b8, roughness: 0.6, emissive: 0xffb060, emissiveIntensity: 1.15 });
  const matRug = new THREE.MeshStandardMaterial({ color: 0x2c5a5a, roughness: 0.96 });
  const matRugWarm = new THREE.MeshStandardMaterial({ color: 0x6e4034, roughness: 0.96 });
  const matMattress = new THREE.MeshStandardMaterial({ color: 0x9fb6b0, roughness: 0.92 });
  const matBlanket = new THREE.MeshStandardMaterial({ color: 0xd96a34, roughness: 0.9 });
  const matBlanketTeal = new THREE.MeshStandardMaterial({ color: 0x3a7d86, roughness: 0.9 });
  const matPillow = new THREE.MeshStandardMaterial({ color: 0xece5d6, roughness: 0.95 });
  const matPlant = new THREE.MeshStandardMaterial({ color: 0x448c58, roughness: 0.82 });
  const matGlassClear = new THREE.MeshStandardMaterial({
    color: 0xaad8ff, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.1,
    emissive: 0x163a55, emissiveIntensity: 0.3, side: THREE.DoubleSide, depthWrite: false,
  });
  const hazardMat = new THREE.MeshBasicMaterial({ map: hazardTex(), toneMapped: true });
  // cozy furniture materials
  const matFabricTeal = new THREE.MeshStandardMaterial({ color: 0x3d7c84, roughness: 0.97 });
  const matFabricTealHi = new THREE.MeshStandardMaterial({ color: 0x52989f, roughness: 0.97 });
  const matFabricRust = new THREE.MeshStandardMaterial({ color: 0xb4563a, roughness: 0.97 });
  const matFabricRustHi = new THREE.MeshStandardMaterial({ color: 0xc96a4a, roughness: 0.97 });
  const matFabricCream = new THREE.MeshStandardMaterial({ color: 0xe6d9c0, roughness: 0.97 });
  const matFabricNavy = new THREE.MeshStandardMaterial({ color: 0x2b3f5b, roughness: 0.96 });
  const matCushionOchre = new THREE.MeshStandardMaterial({ color: 0xe3a446, roughness: 0.96 });
  const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x5c4030, roughness: 0.74, metalness: 0.05 });
  const matLeaf = new THREE.MeshStandardMaterial({ color: 0x3d8a52, roughness: 0.82 });
  const matLeafHi = new THREE.MeshStandardMaterial({ color: 0x5fae66, roughness: 0.82 });
  const matShadeWarm = new THREE.MeshStandardMaterial({ color: 0xffe3b8, roughness: 0.72, emissive: 0xffa858, emissiveIntensity: 0.95, side: THREE.DoubleSide });
  const matMirror = new THREE.MeshStandardMaterial({ color: 0xbcd3e2, roughness: 0.08, metalness: 0.92, emissive: 0x1c2c3c, emissiveIntensity: 0.45 });

  const box = (w, h, d, mat, x, y, z, parent = group) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const rbox = (w, h, d, r, mat, x, y, z, parent = group) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45)), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const cyl = (rt, rb, h, seg, mat, x, y, z, parent = group) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const torus = (r, tube, mat, x, y, z, parent = group) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 44), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const pipe = (x0, y0, z0, x1, y1, z1, r, mat, parent = group, seg = 10) => {
    const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1);
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    parent.add(m);
    return m;
  };
  const wallPlane = (tex, w, h, x, y, z, ry, matOpts = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, ...matOpts }));
    m.position.set(x, y, z); m.rotation.y = ry;
    group.add(m);
    return m;
  };

  const colliders = [];
  const addCol = (x0, x1, z0, z1) => colliders.push({ x0, x1, z0, z1 });

  // ---------------------------------------------------------------------------
  // Room shell
  // ---------------------------------------------------------------------------
  const RMW = ROOM.x1 - ROOM.x0, RMD = ROOM.z1 - ROOM.z0, RMZ = (ROOM.z0 + ROOM.z1) / 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RMW + 0.4, RMD + 0.4), matFloor);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, RMZ); group.add(floor);
  // Floor markings were removed on purpose: the deck stays calm and clean.
  const decal = null;
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(RMW + 0.4, RMD + 0.4), matCeiling);
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, ROOM.h, RMZ); group.add(ceiling);

  // --- back wall (+z) with the hangar gate behind the lander ---
  box(RMW, ROOM.h, 0.3, matWall, 0, ROOM.h / 2, 11.15);
  box(RMW, 0.36, 0.34, matOrange, 0, 2.45, 10.98);
  box(RMW, 0.34, 0.36, matDark, 0, 0.17, 10.97);
  box(5.4, 3.4, 0.16, matDark, 0, 1.8, 10.82);
  for (let i = 0; i < 4; i++) box(4.8, 0.08, 0.05, matSteel, 0, 0.8 + i * 0.72, 10.72);
  box(0.16, 3.6, 0.2, matOrange, -2.8, 1.9, 10.78);
  box(0.16, 3.6, 0.2, matOrange, 2.8, 1.9, 10.78);
  box(5.76, 0.16, 0.2, matOrange, 0, 3.7, 10.78);
  box(0.4, 3.4, 0.07, hazardMat, -3.15, 1.8, 10.82);
  box(0.4, 3.4, 0.07, hazardMat, 3.15, 1.8, 10.82);
  wallPlane(signTex('HANGAR 01 · NA-1', '#ffb14a'), 3.4, 0.44, 0, 4.2, 10.82, Math.PI);

  // --- left wall (the crew cabin sits against it) ---
  box(0.3, ROOM.h, RMD + 0.3, matWallSide, -10.15, ROOM.h / 2, RMZ);
  box(0.36, 0.34, RMD, matDark, -9.97, 0.17, RMZ);
  // --- right wall with two round portholes ---
  box(0.3, ROOM.h, RMD + 0.3, matWallSide, 10.15, ROOM.h / 2, RMZ);
  box(0.36, 0.34, RMD, matDark, 9.97, 0.17, RMZ);

  // Portholes show a live little scene: stars, Earth, the asteroid limb and
  // the station orbiting the rock (redrawn a few times per second).
  const portholes = [];
  const drawPorthole = (p, t) => {
    const g = p.ctx, W = 256, H = 256;
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.clip();
    const bg = g.createLinearGradient(0, 0, 60, H);
    bg.addColorStop(0, '#02040c'); bg.addColorStop(1, '#061120');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (const [sx, sy, sr, sa] of p.stars) {
      g.fillStyle = `rgba(225,236,255,${sa * (0.72 + 0.28 * Math.sin(t * 1.6 + sx))})`;
      g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
    }
    // Earth
    const ex = p.earthX + (p.dx || 0) * 16, ey = p.earthY + (p.dy || 0) * 8, er = 27;
    const eg = g.createRadialGradient(ex - er * 0.36, ey - er * 0.36, er * 0.08, ex, ey, er);
    eg.addColorStop(0, '#a6e2ff'); eg.addColorStop(0.42, '#3f8fe0'); eg.addColorStop(1, '#0a2456');
    g.fillStyle = eg; g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.clip();
    g.fillStyle = 'rgba(88,160,92,0.9)';
    g.beginPath(); g.ellipse(ex - 7, ey - 5, 12, 7, 0.4 + p.seed, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(ex + 9, ey + 8, 9, 6, -0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.62)';
    g.beginPath(); g.ellipse(ex - 2, ey + 11, 15, 3.6, 0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(ex + 8, ey - 11, 10, 2.6, -0.2, 0, Math.PI * 2); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(140,200,255,0.5)'; g.lineWidth = 2.5; g.beginPath(); g.arc(ex, ey, er + 2.5, 0, Math.PI * 2); g.stroke();
    // Portholes show only space, Earth and the asteroid limb – never the
    // station itself (you are looking out of it).
    // asteroid limb (lower part of the view)
    const ax = 128, ay = 424, ar = 304;
    const ag = g.createRadialGradient(ax - 80, 150, 30, ax, ay, ar);
    ag.addColorStop(0, '#8f887c'); ag.addColorStop(0.45, '#615c55'); ag.addColorStop(1, '#2a2826');
    g.fillStyle = ag; g.beginPath(); g.arc(ax, ay, ar, 0, Math.PI * 2); g.fill();
    g.save();
    g.beginPath(); g.arc(ax, ay, ar, 0, Math.PI * 2); g.clip();
    for (const [cx0, dy, cr] of [[-56, 26, 15], [8, 42, 10], [62, 30, 18], [-16, 78, 24], [96, 66, 14], [-92, 66, 13]]) {
      const lx = 128 + cx0;
      const ly = ay - Math.sqrt(Math.max(0, ar * ar - cx0 * cx0)) + dy;
      g.fillStyle = 'rgba(20,18,17,0.42)';
      g.beginPath(); g.ellipse(lx, ly, cr, cr * 0.48, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(210,200,185,0.25)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(lx, ly, cr, cr * 0.48, 0, 0.15, Math.PI - 0.15); g.stroke();
    }
    g.restore();
    g.strokeStyle = 'rgba(255,235,205,0.28)'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(ax, ay, ar - 1, Math.PI * 1.18, Math.PI * 1.82); g.stroke();
    // sun glint + rim shading
    const gl = g.createRadialGradient(70, 52, 4, 70, 52, 120);
    gl.addColorStop(0, 'rgba(255,255,255,0.10)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gl; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(8,12,20,0.55)'; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.stroke();
    g.restore();
    p.tex.needsUpdate = true;
  };
  const porthole = (x, y, z, nx, seed) => {
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.075, 12, 36), matDark);
    frame.position.set(x, y, z); frame.rotation.y = Math.PI / 2; group.add(frame);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.028, 10, 32), matOrange);
    rim.position.set(x + nx * 0.01, y, z); rim.rotation.y = Math.PI / 2; group.add(rim);
    const cvs = document.createElement('canvas'); cvs.width = cvs.height = 256;
    const tex = new THREE.CanvasTexture(cvs); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.4, 40), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    glass.position.set(x + nx * 0.014, y, z); glass.rotation.y = nx > 0 ? Math.PI / 2 : -Math.PI / 2; group.add(glass);
    let s = 1337 + seed * 977;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const stars = [];
    for (let i = 0; i < 52; i++) stars.push([rnd() * 256, rnd() * 256, 0.5 + rnd() * 1.3, 0.35 + rnd() * 0.6]);
    const p = { ctx: cvs.getContext('2d'), tex, stars, seed, phase: seed * 2.1, earthX: nx > 0 ? 82 : 176, earthY: 62, dx: 0, dy: 0 };
    portholes.push(p);
    drawPorthole(p, 0);
  };
  porthole(9.97, 2.55, 8.3, -1, 1);
  porthole(9.97, 2.55, -6.35, -1, 2);

  // --- front wall (-z) with the panorama window ---
  const halfW = (ROOM.x1 - WIN.x1);
  box(halfW, ROOM.h, 0.3, matWallFront, WIN.x0 - halfW / 2, ROOM.h / 2, -8.15);
  box(halfW, ROOM.h, 0.3, matWallFront, WIN.x1 + halfW / 2, ROOM.h / 2, -8.15);
  box(9.6, WIN.y0, 0.34, matDark, 0, WIN.y0 / 2, -8.15);
  box(9.6, 0.1, 0.36, matOrange, 0, WIN.y0 + 0.02, -8.05);
  box(9.6, ROOM.h - WIN.y1, 0.32, matWallTop, 0, (ROOM.h + WIN.y1) / 2, -8.15);
  box(9.6, 0.1, 0.36, matOrange, 0, WIN.y1 - 0.02, -8.05);
  for (const x of [-1.6, 1.6]) box(0.14, WIN.y1 - WIN.y0, 0.24, matDark, x, (WIN.y0 + WIN.y1) / 2, -8.0);
  box(9.6, 0.12, 0.24, matDark, 0, 2.32, -8.0);
  box(9.86, 0.16, 0.28, matDark, 0, WIN.y0 - 0.02, -7.99);
  box(9.86, 0.16, 0.28, matDark, 0, WIN.y1 + 0.02, -7.99);
  for (const x of [-4.87, 4.87]) box(0.16, WIN.y1 - WIN.y0 + 0.2, 0.28, matDark, x, (WIN.y0 + WIN.y1) / 2, -7.99);
  {
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(9.6, WIN.y1 - WIN.y0), matGlassClear);
    gl.position.set(0, (WIN.y0 + WIN.y1) / 2, -8.06); group.add(gl);
  }
  box(halfW, 0.34, 0.36, matDark, WIN.x0 - halfW / 2, 0.17, -7.97);
  box(halfW, 0.34, 0.36, matDark, WIN.x1 + halfW / 2, 0.17, -7.97);
  // hull panel with vent grille and orange trim below the panorama window
  box(9.5, 0.8, 0.07, matHullDim, 0, 0.52, -7.96);
  for (let i = 0; i < 7; i++) box(0.72, 0.055, 0.035, matDark, -3.6 + i * 1.2, 0.34, -7.915);
  for (let i = 0; i < 7; i++) box(0.72, 0.055, 0.035, matDark, -3.6 + i * 1.2, 0.5, -7.915);
  box(9.5, 0.055, 0.085, matOrange, 0, 0.91, -7.93);
  box(9.5, 0.09, 0.09, matSteel, 0, 0.105, -7.925);
  for (const vx of [-4.4, 4.4]) rbox(0.72, 0.56, 0.06, 0.03, matDark, vx, 0.5, -7.9);

  // --- ceiling beams, light strips, cove lights, ducts and pipes ---
  for (const z of [-5, 0, 5, 9.5]) {
    box(RMW, 0.24, 0.36, matDark, 0, ROOM.h - 0.12, z);
    box(RMW, 0.06, 0.44, matHullDim, 0, ROOM.h - 0.26, z);
    for (const lx of [-6.4, 0, 5.8]) {
      box(2.3, 0.05, 0.2, matDark, lx, ROOM.h - 0.3, z);
      box(2.1, 0.035, 0.13, matWarm, lx, ROOM.h - 0.335, z);
    }
  }
  // warm cove light strips along the wall tops
  box(RMW - 0.5, 0.05, 0.07, matWarm, 0, 4.4, 10.86);
  box(0.07, 0.05, RMD - 0.5, matWarm, -9.86, 4.4, RMZ);
  box(0.07, 0.05, RMD - 0.5, matWarm, 9.86, 4.4, RMZ);
  // fresh-air duct across the ceiling with orange clamps
  pipe(-9.3, 4.58, -3.3, 9.3, 4.58, -3.3, 0.13, matSteel, group, 14);
  for (const dx of [-6.8, -2.2, 2.4, 7.2]) {
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.14, 16), matOrange);
    clamp.rotation.z = Math.PI / 2; clamp.position.set(dx, 4.58, -3.3); group.add(clamp);
    box(0.06, 0.16, 0.06, matDark, dx, 4.72, -3.3);
  }
  // cable tray over the engine side
  box(RMW - 2.8, 0.07, 0.34, matDark, 0, 4.62, 7.6);
  for (const dx of [-7.4, -4.4, 4.4, 7.4]) box(0.08, 0.2, 0.08, matSteel, dx, 4.7, 7.6);
  pipe(-9.4, 4.45, 2.6, 9.4, 4.45, 2.6, 0.075, matSteel, group, 12);
  pipe(-9.4, 4.56, 2.6, 9.4, 4.56, 2.6, 0.045, matOrange, group, 10);
  pipe(9.6, 4.3, -7.6, 9.6, 4.3, 10.6, 0.065, matSteel, group, 10);
  for (const z of [-6.4, -1.8, 2.8, 7.4]) box(0.16, 0.3, 0.1, matDark, 9.6, 4.3, z);

  // ---------------------------------------------------------------------------
  // Lights (warm, cozy ceiling lamps)
  // ---------------------------------------------------------------------------
  scene.add(new THREE.HemisphereLight(0xfff3e0, 0x4b5568, 0.92));
  const windowLight = new THREE.DirectionalLight(0xbfd4ff, 0.8);
  windowLight.position.set(2, 9, -30); windowLight.target.position.set(0, 1.5, 4);
  scene.add(windowLight, windowLight.target);
  const spaceLight = new THREE.DirectionalLight(0xfff2dd, 1.7);
  spaceLight.position.set(6, 18, 30); spaceLight.target.position.set(0, 4, -50);
  scene.add(spaceLight, spaceLight.target);
  for (const [lx, lz, li] of [[0, -4.6, 15], [4.8, 1.2, 14], [-4.8, 5.0, 13]]) {
    const l = new THREE.PointLight(0xffe6c2, li, 16, 1.7);
    l.position.set(lx, ROOM.h - 0.6, lz);
    scene.add(l);
  }

  Object.assign(S, { scene, group, floorTex, wallTex, wallTile, makeWallMat, matWall, matWallSide, matWallFront, matWallTop, matWallRoom, matFloor, matHull, matHullDim, matDark, matSteel, matOrange, matGlass, ceilTex, matCeiling, matWarm, matCyan, matRed, matLampWarm, matRug, matRugWarm, matMattress, matBlanket, matBlanketTeal, matPillow, matPlant, matGlassClear, hazardMat, matFabricTeal, matFabricTealHi, matFabricRust, matFabricRustHi, matFabricCream, matFabricNavy, matCushionOchre, matWoodDark, matLeaf, matLeafHi, matShadeWarm, matMirror, box, rbox, cyl, torus, pipe, wallPlane, colliders, addCol, RMW, RMD, RMZ, floor, decal, ceiling, portholes, drawPorthole, porthole, halfW, windowLight, spaceLight });
}
