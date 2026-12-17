import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildLander } from './lander.js';
import { audio } from './audio.js';

// ---------------------------------------------------------------------------
// Walkable inside of space station NA-1. Own scene, flat floor, artificial
// gravity. The lander sits in the hangar; along the walls are the terminals
// (trade rocket, guns, ship, workshop, suit) that open the station terminal.
// Local coordinates: x -14..14, z -12..14, floor at y = 0, window at -z.
// ---------------------------------------------------------------------------
const ROOM = { x0: -14, x1: 14, z0: -12, z1: 14, h: 6.4 };
const EYE = 1.62;
const RADIUS = 0.36;
const WALK = 4.8;
const SPRINT = 7.0;
const SPAWN = { x: 4.2, z: 9.0, yaw: 0.44 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function screenTex(title, sub, accent) {
  return canvasTex(512, 304, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0e1b27'); bg.addColorStop(1, '#16293a');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = accent; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = accent; g.fillRect(34, 44, w - 68, 8);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#f4f8ff'; g.font = '800 50px sans-serif';
    g.fillText(title, w / 2, 132);
    g.fillStyle = accent; g.font = '700 28px sans-serif';
    g.fillText(sub, w / 2, 206);
    g.fillStyle = 'rgba(244,248,255,0.5)'; g.font = '600 20px sans-serif';
    g.fillText('E · BENUTZEN', w / 2, 256);
  });
}

function signTex(title, accent) {
  return canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#141920'; g.fillRect(0, 0, w, h);
    g.fillStyle = accent; g.fillRect(0, h - 10, w, 10);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#f4f8ff'; g.font = '800 46px sans-serif';
    g.fillText(title, w / 2, h / 2 - 6);
  });
}

export function buildStationInterior({ camera, T, hooks }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060c);
  const group = new THREE.Group();
  scene.add(group);

  // --- procedural surface textures ---
  const floorTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3c424b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(20,23,28,0.85)'; g.lineWidth = 5;
    g.strokeRect(0, 0, w, h);
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 6); g.lineTo(w, 6); g.moveTo(6, 0); g.lineTo(6, h); g.stroke();
    g.fillStyle = 'rgba(15,18,22,0.7)';
    for (const [x, y] of [[16, 16], [w - 16, 16], [16, h - 16], [w - 16, h - 16]]) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(7, 6.5);
  const wallTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#d9d5cb'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(0, 0, 3, h); g.fillRect(0, 0, w, 3);
    g.strokeStyle = 'rgba(40,44,52,0.35)'; g.lineWidth = 2;
    g.strokeRect(0, 0, w, h);
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  });
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.repeat.set(6, 2);

  const matWall = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.62, metalness: 0.12 });
  const matFloor = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7, metalness: 0.3 });
  const matHull = new THREE.MeshStandardMaterial({ color: 0xe2ded4, roughness: 0.5, metalness: 0.22 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.5, metalness: 0.6 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.38, metalness: 0.8 });
  const matOrange = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.46, metalness: 0.28, emissive: 0x301000, emissiveIntensity: 0.45 });
  const matSolar = new THREE.MeshStandardMaterial({ color: 0x2b4a82, roughness: 0.28, metalness: 0.6, emissive: 0x0a1a3a, emissiveIntensity: 0.4 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x14202a, roughness: 0.15, metalness: 0.4, emissive: 0x66c8ff, emissiveIntensity: 0.6 });
  const matCeiling = new THREE.MeshStandardMaterial({ color: 0x232730, roughness: 0.8, metalness: 0.2 });
  const matWarm = new THREE.MeshBasicMaterial({ color: 0xfff0d2, toneMapped: false });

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

  // --- room shell ---
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 26), matFloor);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 1); group.add(floor);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(28, 26), matCeiling);
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, ROOM.h, 1); group.add(ceiling);

  // back wall (+z) with hangar gate behind the lander
  box(28, ROOM.h, 0.3, matWall, 0, ROOM.h / 2, 14.15);
  box(28, 0.5, 0.34, matOrange, 0, 2.7, 13.98);
  box(28, 0.45, 0.36, matDark, 0, 0.22, 13.97);
  box(7.6, 4.9, 0.16, matDark, 0, 2.55, 13.82);
  box(0.18, 5.1, 0.2, matOrange, -3.9, 2.6, 13.78);
  box(0.18, 5.1, 0.2, matOrange, 3.9, 2.6, 13.78);
  box(8.0, 0.18, 0.2, matOrange, 0, 5.1, 13.78);
  // side walls
  for (const sx of [-1, 1]) {
    box(0.3, ROOM.h, 26.3, matWall, sx * 14.15, ROOM.h / 2, 1);
    box(0.34, 0.5, 26, matOrange, sx * 13.98, 2.7, 1);
    box(0.36, 0.45, 26, matDark, sx * 13.97, 0.22, 1);
    box(0.6, ROOM.h, 0.6, matDark, sx * 13.8, ROOM.h / 2, -11.8);
    box(0.6, ROOM.h, 0.6, matDark, sx * 13.8, ROOM.h / 2, 13.8);
    box(0.22, 2.2, 0.22, matOrange, sx * 13.72, 1.1, -8.4);
    box(0.22, 2.2, 0.22, matOrange, sx * 13.72, 1.1, 6.6);
  }
  // front wall (-z) with a panoramic window x -6.2..6.2, y 1.3..5.0
  box(7.8, ROOM.h, 0.3, matWall, -10.1, ROOM.h / 2, -12.15);
  box(7.8, ROOM.h, 0.3, matWall, 10.1, ROOM.h / 2, -12.15);
  box(12.4, 1.3, 0.34, matDark, 0, 0.65, -12.15);
  box(12.4, 0.12, 0.36, matOrange, 0, 1.32, -12.14);
  box(12.4, ROOM.h - 5.0, 0.32, matWall, 0, (ROOM.h + 5.0) / 2, -12.15);
  for (const x of [-2.1, 2.1]) box(0.14, 3.7, 0.2, matDark, x, 3.15, -12.06);
  box(12.4, 0.12, 0.2, matDark, 0, 3.15, -12.06);

  // ceiling beams + light strips
  for (const z of [-9, -4.5, 0, 4.5, 9, 13]) {
    box(28, 0.22, 0.35, matDark, 0, ROOM.h - 0.11, z);
    box(5.5, 0.06, 0.16, matWarm, 0, ROOM.h - 0.26, z);
  }

  // --- lights ---
  scene.add(new THREE.HemisphereLight(0xfff3e0, 0x363a42, 0.9));
  const windowLight = new THREE.DirectionalLight(0xbfd4ff, 0.85);
  windowLight.position.set(2, 9, -30); windowLight.target.position.set(0, 1.5, 4);
  scene.add(windowLight, windowLight.target);
  for (const z of [-8, -1, 6, 12]) {
    const l = new THREE.PointLight(0xffe6c2, 22, 24, 1.6);
    l.position.set(0, ROOM.h - 0.6, z);
    scene.add(l);
  }

  // --- space outside the window ---
  {
    const sr = (() => { let s = 4711; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; })();
    const n = 700;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      p[i * 3] = (sr() - 0.5) * 220;
      p[i * 3 + 1] = (sr() - 0.15) * 130;
      p[i * 3 + 2] = -40 - sr() * 240;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, fog: false })));
  }
  let earth = null;
  if (T && T.earth && T.earth.map) {
    earth = new THREE.Mesh(
      new THREE.SphereGeometry(15, 48, 32),
      new THREE.MeshStandardMaterial({
        map: T.earth.map, roughness: 0.92, metalness: 0, emissive: 0x0c2244,
        emissiveIntensity: 0.5, emissiveMap: T.earth.map, fog: false,
      })
    );
    earth.position.set(-10, 14, -88);
    earth.rotation.set(0.18, 2.4, 0.05);
    scene.add(earth);
  }
  let fakeRock = null;
  {
    const g = new THREE.DodecahedronGeometry(7, 1);
    const p = g.attributes.position;
    let s = 991;
    const rr = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < p.count; i++) { const k = 0.82 + rr() * 0.36; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    g.computeVertexNormals();
    fakeRock = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.95, metalness: 0.02, flatShading: true }));
    fakeRock.position.set(11, 3.2, -44);
    fakeRock.scale.set(1.2, 0.9, 1.05);
    scene.add(fakeRock);
  }
  const spaceLight = new THREE.DirectionalLight(0xfff2dd, 1.4);
  spaceLight.position.set(6, 18, 30); spaceLight.target.position.set(0, 4, -50);
  scene.add(spaceLight, spaceLight.target);

  // --- big status board on the front-left wall ---
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 896; boardCanvas.height = 416;
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  boardTex.anisotropy = 4;
  const fmtSpace = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  let boardKey = '';
  const drawBoard = (info) => {
    const remaining = info ? info.remaining : 5000000, day = info ? info.day : 1;
    const impactIn = info ? info.impactIn : 89, shift = info ? info.shiftM3 : 0;
    const key = `${Math.round(remaining)}|${day}|${impactIn}|${Math.round(shift)}`;
    if (key === boardKey) return;
    boardKey = key;
    const g = boardCanvas.getContext('2d'), w = boardCanvas.width, h = boardCanvas.height;
    g.fillStyle = '#07141d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffb14a'; g.lineWidth = 14; g.strokeRect(12, 12, w - 24, h - 24);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#7fcbb9'; g.font = '700 34px sans-serif';
    g.fillText('ASTEROID 2037 XK', w / 2, 62);
    g.fillStyle = '#f6fbff'; g.font = '800 132px sans-serif';
    g.fillText(`${fmtSpace(remaining)} m³`, w / 2, 178);
    g.fillStyle = '#ffb14a'; g.font = '700 42px sans-serif';
    g.fillText(`TAG ${day} · EINSCHLAG IN ${impactIn} TAGEN`, w / 2, 292);
    g.fillStyle = '#9fb6c9'; g.font = '600 32px sans-serif';
    g.fillText(`SCHICHT −${fmtSpace(shift)} m³`, w / 2, 356);
    boardTex.needsUpdate = true;
  };
  drawBoard(null);
  box(5.7, 2.8, 0.12, matDark, -9.9, 3.35, -11.96);
  const boardScreen = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 2.46), new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false }));
  boardScreen.position.set(-9.9, 3.35, -11.89);
  group.add(boardScreen);

  // --- colliders + interaction spots ---
  const colliders = [];
  const addCol = (x0, x1, z0, z1) => colliders.push({ x0, x1, z0, z1 });
  const SPOTS = [
    { id: 'handel', x: 11.4, z: 2.8, r: 2.4, label: 'Handelsrakete · Verkaufen', short: 'Handel' },
    { id: 'werkzeuge', x: -11.6, z: 2.5, r: 2.3, label: 'Werkstatt · Werkzeuge', short: 'Werkstatt' },
    { id: 'anzug', x: -11.6, z: -6.5, r: 2.3, label: 'Anzug', short: 'Anzug' },
    { id: 'geschuetze', x: 11.6, z: -6.5, r: 2.3, label: 'Geschütze', short: 'Geschütze' },
    { id: 'schiff', x: 8.8, z: -9.9, r: 2.2, label: 'Schiffsausbau', short: 'Schiff' },
    { id: 'lander', x: 3.05, z: 10.85, r: 2.8, label: 'Lander besteigen · Zurück zum Asteroiden', short: 'Lander' },
  ];

  // --- consoles along the walls ---
  const makeConsole = ({ title, sub, accent, x, z, ry, kind }) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    scene.add(g);
    const hex = Number.parseInt(accent.slice(1), 16);
    const wide = kind === 'werkzeuge';
    const ped = rbox(wide ? 3.2 : 1.9, 1.0, 0.72, 0.12, matDark, 0, 0.5, 0.6, g);
    rbox(wide ? 3.26 : 1.96, 0.16, 0.78, 0.06, matOrange, 0, 0.88, 0.6, g);
    ped.receiveShadow = false;
    const back = new THREE.Mesh(new RoundedBoxGeometry(1.72, 1.05, 0.1, 2, 0.05), matDark);
    back.position.set(0, 1.4, 0.58); back.rotation.x = -0.55; g.add(back);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.95), new THREE.MeshBasicMaterial({ map: screenTex(title, sub, accent), toneMapped: false }));
    screen.position.set(0, 1.4, 0.64); screen.rotation.x = -0.55; g.add(screen);
    const glow = new THREE.PointLight(hex, 5, 5.5, 2);
    glow.position.set(0, 1.6, 1.0); g.add(glow);
    // wall sign
    box(3.2, 0.66, 0.12, matDark, 0, 3.35, -0.74, g);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.56), new THREE.MeshBasicMaterial({ map: signTex(title, accent), toneMapped: false }));
    sign.position.set(0, 3.35, -0.67); g.add(sign);
    const local = (mesh, px, py, pz, rx = 0, ry2 = 0, rz = 0) => { mesh.position.set(px, py, pz); mesh.rotation.set(rx, ry2, rz); g.add(mesh); return mesh; };
    if (kind === 'werkzeuge') {
      // pegboard with hanging tools
      rbox(3.5, 1.9, 0.1, 0.04, matHull, 0, 2.25, -0.68, g);
      rbox(3.56, 0.1, 0.14, 0.04, matOrange, 0, 3.2, -0.66, g);
      rbox(0.07, 0.95, 0.06, 0.02, matDark, -1.25, 2.28, -0.6, g).rotation.z = 0.3;
      rbox(0.55, 0.14, 0.08, 0.03, matSteel, -1.07, 2.73, -0.6, g).rotation.z = 0.3;
      rbox(0.08, 0.9, 0.07, 0.02, matOrange, -0.35, 2.25, -0.6, g);
      rbox(0.42, 0.26, 0.12, 0.04, matSteel, -0.35, 2.72, -0.6, g);
      rbox(0.34, 0.44, 0.12, 0.04, matOrange, 0.45, 2.48, -0.6, g);
      local(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.55, 12), matSteel), 0.45, 2.0, -0.6);
      local(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 12), matDark), 1.2, 2.35, -0.6, 0, 0, -0.25);
      rbox(0.3, 0.1, 0.1, 0.03, matSteel, 1.13, 2.66, -0.6, g).rotation.z = -0.25;
    } else if (kind === 'geschuetze') {
      for (const gx of [-1.1, 0, 1.1]) {
        rbox(0.5, 0.34, 0.22, 0.06, matDark, gx, 2.95, -0.6, g);
        local(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.25, 12), matSteel), gx, 2.15, -0.6);
        local(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 12), matOrange), gx, 1.5, -0.6);
      }
      rbox(3.3, 0.1, 0.14, 0.04, matOrange, 0, 3.5, -0.66, g);
    } else if (kind === 'anzug') {
      for (const gz of [-1.25, 0, 1.25]) {
        rbox(0.18, 1.9, 0.95, 0.06, matHull, -0.66, 1.95, gz, g);
        rbox(0.06, 0.6, 0.56, 0.03, matGlass, -0.56, 2.3, gz, g);
        rbox(0.2, 0.16, 0.97, 0.05, matOrange, -0.65, 2.96, gz, g);
        rbox(0.06, 0.3, 0.4, 0.03, matDark, -0.56, 1.55, gz, g);
      }
    } else if (kind === 'schiff') {
      // small station model on a stand next to the screen
      local(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.9, 10), matSteel), 0.55, 1.35, 0.55);
      const model = new THREE.Group();
      model.position.set(0.55, 2.0, 0.55); model.rotation.y = 0.5; g.add(model);
      rbox(1.5, 0.34, 0.5, 0.1, matHull, 0, 0, 0, model);
      rbox(0.6, 0.2, 0.9, 0.06, matOrange, 0, 0.16, 0.2, model);
      rbox(1.0, 0.05, 1.7, 0.02, matSolar, 0, 0.05, -0.1, model);
      rbox(0.3, 0.2, 0.5, 0.05, matDark, 0, -0.1, -0.3, model);
    } else if (kind === 'handel') {
      // trade rocket model standing beside the terminal
      local(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 1.1, 14), matHull), 1.45, 0.95, 0.8, 0, 0, 0.14);
      local(new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42, 14), matOrange), 1.36, 1.7, 0.8, 0, 0, 0.14);
      local(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 14), matOrange), 1.49, 0.42, 0.8, 0, 0, 0.14);
      rbox(0.7, 0.14, 0.7, 0.04, matDark, 1.45, 0.07, 0.8, g).rotation.y = 0.2;
    }
    return g;
  };
  makeConsole({ title: 'HANDELSRAKETE', sub: 'Fracht zur Erde', accent: '#5fd0ff', x: 13.15, z: 2.5, ry: -Math.PI / 2, kind: 'handel' });
  makeConsole({ title: 'WERKSTATT', sub: 'Werkzeuge & Bohrer', accent: '#ffb14a', x: -13.15, z: 2.5, ry: Math.PI / 2, kind: 'werkzeuge' });
  makeConsole({ title: 'ANZUG', sub: 'Tank, Jetpack, Fracht', accent: '#cdb8ff', x: -13.15, z: -6.5, ry: Math.PI / 2, kind: 'anzug' });
  makeConsole({ title: 'GESCHÜTZE', sub: 'Turret, Raketen, Railgun', accent: '#ff7a4a', x: 13.15, z: -6.5, ry: -Math.PI / 2, kind: 'geschuetze' });
  makeConsole({ title: 'SCHIFFSAUSBAU', sub: 'Feuerkraft, Kaliber, Rate', accent: '#ff9fd6', x: 8.8, z: -11.15, ry: 0, kind: 'schiff' });
  addCol(12.2, 14, 1.2, 4.5);     // handel
  addCol(-14, -12.4, 0.6, 4.4);   // werkzeuge
  addCol(-14, -12.4, -7.9, -5.1);// anzug
  addCol(12.4, 14, -7.9, -5.1);   // geschuetze
  addCol(7.7, 9.9, -12, -10.5);   // schiff

  // --- the lander in the hangar ---
  const lander = buildLander({ regTex: () => null, scene: group, addCollider: () => {} });
  lander.group.position.set(0, 0, 10);
  addCol(-2.3, 3.1, 7.3, 13.1);

  // --- cargo crates ---
  const addCrate = (x, z, size, orange = false) => {
    rbox(size, size, size, 0.08, orange ? matOrange : matHull, x, size / 2, z);
    rbox(size * 1.02, size * 0.12, size * 1.02, 0.03, matDark, x, size * 0.55, z);
    addCol(x - size / 2, x + size / 2, z - size / 2, z + size / 2);
  };
  addCrate(-11.6, 9.8, 1.3, true);
  addCrate(-12.1, 11.5, 1.0, false);
  addCrate(11.0, 11.6, 1.4, false);
  addCrate(11.2, 9.6, 0.9, true);
  addCrate(-10.9, -9.9, 1.1, true);

  // -------------------------------------------------------------------------
  // First-person controller
  // -------------------------------------------------------------------------
  const state = { active: false, yaw: SPAWN.yaw, pitch: -0.02, nearInteract: null, touchMode: false, moving: false };
  const pos = new THREE.Vector3(SPAWN.x, 0, SPAWN.z);
  const vel = { x: 0, z: 0 };
  const keys = new Set();
  const touch = { x: 0, y: 0 };
  let nearId = null, bobPhase = 0, stepDist = 0;

  const collide = () => {
    for (const b of colliders) {
      const cx = clamp(pos.x, b.x0, b.x1), cz = clamp(pos.z, b.z0, b.z1);
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 > RADIUS * RADIUS) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        pos.x = cx + (dx / d) * RADIUS; pos.z = cz + (dz / d) * RADIUS;
      } else {
        const l = pos.x - b.x0, r = b.x1 - pos.x, t = pos.z - b.z0, bt = b.z1 - pos.z;
        const m = Math.min(l, r, t, bt);
        if (m === l) pos.x = b.x0 - RADIUS; else if (m === r) pos.x = b.x1 + RADIUS;
        else if (m === t) pos.z = b.z0 - RADIUS; else pos.z = b.z1 + RADIUS;
      }
    }
    pos.x = clamp(pos.x, ROOM.x0 + RADIUS + 0.25, ROOM.x1 - RADIUS - 0.25);
    pos.z = clamp(pos.z, ROOM.z0 + RADIUS + 0.25, ROOM.z1 - RADIUS - 0.25);
  };

  const interact = () => {
    if (!state.active || !state.nearInteract) return;
    hooks.useInteract(state.nearInteract.id);
  };

  const onKeyDown = (e) => {
    if (!state.active) return;
    const code = e.code;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(code);
    if (code === 'KeyE' || code === 'Enter') interact();
  };
  const onKeyUp = (e) => { keys.delete(e.code); };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => keys.clear());

  const setActive = (on) => {
    on = !!on;
    state.active = on;
    if (!on) {
      keys.clear();
      touch.x = 0; touch.y = 0;
      vel.x = 0; vel.z = 0;
      nearId = null;
      state.nearInteract = null;
      state.moving = false;
      if (hooks.setPrompt) hooks.setPrompt(null);
    }
  };

  const enter = () => {
    pos.set(SPAWN.x, 0, SPAWN.z);
    vel.x = 0; vel.z = 0;
    state.yaw = SPAWN.yaw; state.pitch = -0.02;
    keys.clear();
    touch.x = 0; touch.y = 0;
    nearId = null; state.nearInteract = null; bobPhase = 0; stepDist = 0;
    state.active = true;
  };

  const onMouseMove = (dx, dy, sens) => {
    if (!state.active) return;
    const k = 0.0022 * sens;
    state.yaw -= dx * k;
    state.pitch = clamp(state.pitch - dy * k, -1.25, 1.25);
  };

  const update = (dt, t, info) => {
    if (info) drawBoard(info);
    if (earth) earth.rotation.y += dt * 0.01;
    if (fakeRock) fakeRock.rotation.y += dt * 0.008;

    if (state.active) {
      let f = 0, s = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
      f = clamp(f + touch.y, -1, 1);
      s = clamp(s + touch.x, -1, 1);
      const sprint = (keys.has('ShiftLeft') || keys.has('ShiftRight') || (state.touchMode && touch.y > 0.85)) && f > 0.1;
      // forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw)
      const fx = -Math.sin(state.yaw), fz = -Math.cos(state.yaw);
      const rx = Math.cos(state.yaw), rz = -Math.sin(state.yaw);
      let wx = fx * f + rx * s, wz = fz * f + rz * s;
      const wl = Math.hypot(wx, wz);
      if (wl > 1) { wx /= wl; wz /= wl; }
      const max = sprint ? SPRINT : WALK;
      const k = 1 - Math.exp(-14 * dt);
      vel.x += (wx * max - vel.x) * k;
      vel.z += (wz * max - vel.z) * k;
      pos.x += vel.x * dt; pos.z += vel.z * dt;
      collide();
      const sp = Math.hypot(vel.x, vel.z);
      state.moving = sp > 0.6;
      if (state.moving && !state.touchMode) {
        stepDist += sp * dt;
        if (stepDist > (sprint ? 2.3 : 1.9)) { stepDist = 0; audio.step(); }
      }
      bobPhase += dt * (6.2 + sp * 0.9);

      // nearest terminal in front of the player
      let best = null, bestD = Infinity;
      for (const sp2 of SPOTS) {
        const dx = sp2.x - pos.x, dz = sp2.z - pos.z;
        const d = Math.hypot(dx, dz);
        if (d > sp2.r) continue;
        if (d > 0.9 && (dx * fx + dz * fz) / d < 0.1) continue;
        if (d < bestD) { bestD = d; best = sp2; }
      }
      const key = best ? best.id : null;
      if (key !== nearId) {
        nearId = key;
        state.nearInteract = best ? { id: best.id, label: best.label, short: best.short } : null;
        if (hooks.setPrompt) hooks.setPrompt(best ? best.label : null);
      }
    }

    const bob = state.active && state.moving ? Math.sin(bobPhase * 2) * 0.03 : 0;
    camera.position.set(pos.x, EYE + bob, pos.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(state.pitch, state.yaw, 0);
  };

  const setTouchMode = (on) => { state.touchMode = !!on; if (!on) { touch.x = 0; touch.y = 0; } };
  const touchMove = (x, y) => { touch.x = clamp(x, -1, 1); touch.y = clamp(y, -1, 1); };
  const touchReset = () => { touch.x = 0; touch.y = 0; };

  return {
    scene, state, pos, update, enter, setActive, interact, onMouseMove,
    setTouchMode, touchMove, touchReset,
    get yaw() { return state.yaw; },
  };
}
