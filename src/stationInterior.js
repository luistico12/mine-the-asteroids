import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildLander } from './lander.js';
import { STATION_MOUNTS } from './station.js';
import { AST_CENTER } from './terrain.js';
import { buildAtmosphere } from './atmosphere.js';
import { audio } from './audio.js';

// ---------------------------------------------------------------------------
// Walkable inside of space station NA-1. Own scene, flat floor, artificial
// gravity. The hangar has a panorama window with a live view of the real
// asteroid, a holo table for the shipyard, a spiral staircase up to a gallery
// with observation windows, and the terminals along the walls.
// Local coordinates: x -14..14, z -12..14, floor at y = 0, window at -z.
// ---------------------------------------------------------------------------
const ROOM = { x0: -14, x1: 14, z0: -12, z1: 14, h: 6.4 };
const EYE = 1.62;
const RADIUS = 0.36;
const WALK = 4.8;
const SPRINT = 7.0;
const SPAWN = { x: 5.8, z: 8.6, yaw: 0.15 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Upper gallery along the right wall, spiral staircase at its back end.
const GAL = { x0: 9.6, x1: 13.82, z0: -11.55, z1: 5.6, y: 3.2, t: 0.22 };
const LAND = { x0: 11.72, x1: 13.45, z0: 5.45, z1: 7.55 };
// Spiral staircase: 18 steps over 1.25 turns. Bottom entry is on the south side
// of the column, top arrives at the east side of the landing.
const ST = { cx: 11.5, cz: 7.1, rIn: 0.34, rOut: 1.78, rw: 1.05, rWalkIn: 0.7, rWalkOut: 1.42, steps: 18, y: 3.2, sweep: Math.PI * 2.5 };
const WIN = { x0: -6.2, x1: 6.2, y0: 1.25, y1: 5.9 };
const HOLO = { x: 5.2, z: 0.8 };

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
    g.fillStyle = '#f4f8ff'; g.font = `800 ${title.length > 12 ? 38 : 48}px sans-serif`;
    g.fillText(title, w / 2, 132);
    g.fillStyle = accent; g.font = '700 27px sans-serif';
    g.fillText(sub, w / 2, 204);
    g.fillStyle = 'rgba(244,248,255,0.5)'; g.font = '600 20px sans-serif';
    g.fillText('E · BENUTZEN', w / 2, 256);
  });
}

function signTex(title, accent) {
  return canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#141920'; g.fillRect(0, 0, w, h);
    g.fillStyle = accent; g.fillRect(0, h - 10, w, 10);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 42;
    g.font = `800 ${fs}px sans-serif`;
    while (fs > 15 && g.measureText(title).width > w - 56) { fs -= 2; g.font = `800 ${fs}px sans-serif`; }
    g.fillStyle = '#f4f8ff';
    g.fillText(title, w / 2, h / 2 - 6);
  });
}

function stencilTex(text, color = 'rgba(28,32,40,0.78)') {
  return canvasTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = color; g.font = '900 190px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 8);
  });
}

function hazardTex() {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#e8b320'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1d22';
    for (let i = -4; i < 10; i++) {
      g.beginPath();
      g.moveTo(0, i * 44); g.lineTo(w, i * 44 - 64); g.lineTo(w, i * 44 - 42); g.lineTo(0, i * 44 + 22);
      g.closePath(); g.fill();
    }
  });
}

function holoGridTex() {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    g.strokeStyle = 'rgba(95,208,255,0.55)'; g.lineWidth = 2;
    for (let r = 44; r <= 248; r += 44) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = 'rgba(95,208,255,0.28)'; g.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30); g.lineTo(cx + Math.cos(a) * 246, cy + Math.sin(a) * 246); g.stroke();
    }
    g.strokeStyle = 'rgba(255,177,74,0.8)'; g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy, 240, -0.5, 0.7); g.stroke();
    g.beginPath(); g.arc(cx, cy, 240, 2.2, 3.2); g.stroke();
  });
  return t;
}

function floorDecalTex() {
  return canvasTex(1120, 1040, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const X = (x) => ((x + 14) / 28) * w;
    const Y = (z) => ((z + 12) / 26) * h;
    const S = w / 28; // px per metre

    // outer safety lane
    g.strokeStyle = 'rgba(236,192,64,0.5)'; g.lineWidth = 5; g.setLineDash([26, 18]);
    g.strokeRect(X(-13.1), Y(-11.1), X(13.1) - X(-13.1), Y(13.1) - Y(-11.1));
    g.setLineDash([]);

    // lander pad: hazard ring + orange ring + labels
    const lx = X(0), ly = Y(10);
    for (let i = 0; i < 56; i++) {
      g.beginPath(); g.moveTo(lx, ly);
      g.arc(lx, ly, 4.55 * S, (i / 56) * Math.PI * 2, ((i + 0.5) / 56) * Math.PI * 2);
      g.closePath();
      g.fillStyle = i % 2 ? '#e8b320' : '#1b1d22'; g.globalAlpha = 0.82; g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#3c424b'; g.beginPath(); g.arc(lx, ly, 4.12 * S, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(226,102,42,0.85)'; g.lineWidth = 7;
    g.beginPath(); g.arc(lx, ly, 4.02 * S, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(95,208,255,0.45)'; g.lineWidth = 3; g.setLineDash([14, 12]);
    g.beginPath(); g.arc(lx, ly, 3.6 * S, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);

    // holo table ring
    const hx = X(HOLO.x), hy = Y(HOLO.z);
    g.strokeStyle = 'rgba(95,208,255,0.7)'; g.lineWidth = 5;
    g.beginPath(); g.arc(hx, hy, 2.42 * S, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,177,74,0.7)'; g.lineWidth = 4;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(hx, hy, 2.62 * S, i * Math.PI / 2 + 0.25, i * Math.PI / 2 + 1.15); g.stroke(); }
    g.fillStyle = 'rgba(143,212,242,0.7)'; g.font = `700 ${Math.round(S * 0.3)}px sans-serif`;
    g.textAlign = 'center'; g.fillText('HOLO-TISCH', hx, hy + 3.15 * S);

    // walkway arrows from the lander toward the panorama window
    const ax = X(-3.4);
    for (const z of [6.1, 2.9, -0.3, -3.5]) {
      const ay = Y(z);
      g.fillStyle = 'rgba(236,192,64,0.5)';
      g.beginPath();
      g.moveTo(ax, ay - 0.7 * S); g.lineTo(ax + 0.42 * S, ay - 0.1 * S); g.lineTo(ax + 0.16 * S, ay - 0.1 * S);
      g.lineTo(ax + 0.16 * S, ay + 0.62 * S); g.lineTo(ax - 0.16 * S, ay + 0.62 * S); g.lineTo(ax - 0.16 * S, ay - 0.1 * S);
      g.lineTo(ax - 0.42 * S, ay - 0.1 * S); g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(143,212,242,0.62)'; g.font = `800 ${Math.round(S * 0.36)}px sans-serif`;
    g.textAlign = 'center'; g.fillText('PANORAMA · ASTEROID', ax, Y(-8.7));

    // stair hint
    g.fillStyle = 'rgba(255,177,74,0.75)'; g.font = `800 ${Math.round(S * 0.32)}px sans-serif`;
    g.fillText('OBERGESCHOSS', X(11.6), Y(10.6));
    g.beginPath(); g.moveTo(X(11.5), Y(9.2)); g.lineTo(X(11.15), Y(9.85)); g.lineTo(X(11.85), Y(9.85)); g.closePath(); g.fill();

    // corner hazard blocks
    g.fillStyle = 'rgba(232,179,32,0.5)';
    for (const [cx, cz] of [[-13.3, -11.3], [13.3, -11.3], [-13.3, 13.3], [13.3, 13.3]]) {
      g.fillRect(X(cx) - 0.45 * S, Y(cz) - 0.45 * S, 0.9 * S, 0.9 * S);
    }
    // floor lettering
    g.fillStyle = 'rgba(190,200,210,0.2)'; g.font = `900 ${Math.round(S * 1.15)}px sans-serif`;
    g.textAlign = 'left'; g.fillText('HANGAR A', X(-12.6), Y(4.2));
  });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function fmtSpace(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function buildStationInterior({ camera, T, world, hooks }) {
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
  const deckTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#333941'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(14,16,20,0.9)'; g.lineWidth = 6; g.strokeRect(0, 0, w, h);
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 8; i++) g.fillRect(8, 10 + i * 30, w - 16, 3);
  });
  deckTex.wrapS = deckTex.wrapT = THREE.RepeatWrapping;
  deckTex.repeat.set(2, 8);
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
  const matDeck = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.55, metalness: 0.45 });
  const matHull = new THREE.MeshStandardMaterial({ color: 0xe2ded4, roughness: 0.5, metalness: 0.22 });
  const matHullDim = new THREE.MeshStandardMaterial({ color: 0xb9b5aa, roughness: 0.55, metalness: 0.3 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.5, metalness: 0.6 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.38, metalness: 0.8 });
  const matOrange = new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.46, metalness: 0.28, emissive: 0x301000, emissiveIntensity: 0.45 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x14202a, roughness: 0.15, metalness: 0.4, emissive: 0x66c8ff, emissiveIntensity: 0.6 });
  const matCeiling = new THREE.MeshStandardMaterial({ color: 0x232730, roughness: 0.8, metalness: 0.2 });
  const matWarm = new THREE.MeshBasicMaterial({ color: 0xfff0d2, toneMapped: false });
  const matCyan = new THREE.MeshBasicMaterial({ color: 0x74dcff, toneMapped: false });
  const matRed = new THREE.MeshBasicMaterial({ color: 0xff5a4a, toneMapped: false });
  const matGlassClear = new THREE.MeshStandardMaterial({
    color: 0xaad8ff, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.1,
    emissive: 0x163a55, emissiveIntensity: 0.3, side: THREE.DoubleSide, depthWrite: false,
  });
  const hazardMat = new THREE.MeshBasicMaterial({ map: hazardTex(), toneMapped: true });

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

  // Colliders have a vertical range so furniture on the floor never blocks the
  // gallery above, and the gallery rails never block the hangar floor.
  const colliders = [];
  const addCol = (x0, x1, z0, z1, y0 = 0, y1 = 2.5) => colliders.push({ x0, x1, z0, z1, y0, y1 });

  // ---------------------------------------------------------------------------
  // Room shell
  // ---------------------------------------------------------------------------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28.4, 26.4), matFloor);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 1); group.add(floor);
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 26),
    new THREE.MeshBasicMaterial({ map: floorDecalTex(), transparent: true, depthWrite: false })
  );
  decal.rotation.x = -Math.PI / 2; decal.position.set(0, 0.014, 1); group.add(decal);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(28.4, 26.4), matCeiling);
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, ROOM.h, 1); group.add(ceiling);

  // --- back wall (+z) with the hangar gate behind the lander ---
  box(28, ROOM.h, 0.3, matWall, 0, ROOM.h / 2, 14.15);
  box(28, 0.5, 0.34, matOrange, 0, 2.7, 13.98);
  box(28, 0.45, 0.36, matDark, 0, 0.22, 13.97);
  box(7.6, 4.9, 0.16, matDark, 0, 2.55, 13.82);
  for (let i = 0; i < 5; i++) box(7.0, 0.1, 0.05, matSteel, 0, 0.95 + i * 0.88, 13.72);
  box(0.18, 5.1, 0.2, matOrange, -3.9, 2.6, 13.78);
  box(0.18, 5.1, 0.2, matOrange, 3.9, 2.6, 13.78);
  box(8.0, 0.18, 0.2, matOrange, 0, 5.1, 13.78);
  box(0.5, 4.8, 0.08, hazardMat, -4.35, 2.5, 13.82);
  box(0.5, 4.8, 0.08, hazardMat, 4.35, 2.5, 13.82);
  wallPlane(signTex('HANGAR 01 · NA-1', '#ffb14a'), 4.6, 0.62, 0, 5.5, 13.82, Math.PI);

  // --- left wall (no windows) ---
  box(0.3, ROOM.h, 26.3, matWall, -14.15, ROOM.h / 2, 1);
  // --- right wall with four tall gallery windows ---
  const RWIN = [
    { z0: -10.4, z1: -6.9 },
    { z0: -5.7, z1: -2.2 },
    { z0: -1.0, z1: 2.5 },
    { z0: 3.7, z1: 5.0 },
  ];
  const RWY0 = 4.1, RWY1 = 5.9;
  {
    const gaps = [];
    let cursor = -12.15;
    for (const w of RWIN) { gaps.push([cursor, w.z0]); cursor = w.z1; }
    gaps.push([cursor, 14.15]);
    for (const [a, b] of gaps) box(0.3, ROOM.h, b - a, matWall, 14.15, ROOM.h / 2, (a + b) / 2);
    for (const w of RWIN) {
      const zm = (w.z0 + w.z1) / 2, len = w.z1 - w.z0;
      box(0.3, RWY0, len, matWall, 14.15, RWY0 / 2, zm);
      box(0.3, ROOM.h - RWY1, len, matWall, 14.15, (ROOM.h + RWY1) / 2, zm);
      // frame
      box(0.16, 0.14, len + 0.26, matDark, 13.95, RWY0 - 0.05, zm);
      box(0.16, 0.14, len + 0.26, matDark, 13.95, RWY1 + 0.05, zm);
      box(0.16, RWY1 - RWY0 + 0.2, 0.16, matDark, 13.95, (RWY0 + RWY1) / 2, w.z0 - 0.05);
      box(0.16, RWY1 - RWY0 + 0.2, 0.16, matDark, 13.95, (RWY0 + RWY1) / 2, w.z1 + 0.05);
      box(0.1, RWY1 - RWY0, 0.07, matSteel, 13.94, (RWY0 + RWY1) / 2, zm);
      box(0.1, 0.06, len, matSteel, 13.94, (RWY0 + RWY1) / 2, zm);
      box(0.2, 0.07, len + 0.3, matOrange, 13.9, RWY0 - 0.16, zm);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(len, RWY1 - RWY0), matGlassClear);
      gl.rotation.y = -Math.PI / 2; gl.position.set(14.01, (RWY0 + RWY1) / 2, zm); group.add(gl);
    }
  }
  for (const sx of [-1, 1]) {
    box(0.34, 0.5, 26, matOrange, sx * 13.98, 2.7, 1);
    box(0.36, 0.45, 26, matDark, sx * 13.97, 0.22, 1);
    box(0.6, ROOM.h, 0.6, matDark, sx * 13.8, ROOM.h / 2, -11.8);
    box(0.6, ROOM.h, 0.6, matDark, sx * 13.8, ROOM.h / 2, 13.8);
    box(0.22, 2.2, 0.22, matOrange, sx * 13.72, 1.1, -8.4);
    box(0.22, 2.2, 0.22, matOrange, sx * 13.72, 1.1, 6.6);
  }

  // --- front wall (-z) with the big panorama window ---
  box(7.8, ROOM.h, 0.3, matWall, -10.1, ROOM.h / 2, -12.15);
  box(7.8, ROOM.h, 0.3, matWall, 10.1, ROOM.h / 2, -12.15);
  box(12.4, WIN.y0, 0.34, matDark, 0, WIN.y0 / 2, -12.15);
  box(12.4, 0.12, 0.36, matOrange, 0, WIN.y0 + 0.02, -12.05);
  box(12.4, ROOM.h - WIN.y1, 0.32, matWall, 0, (ROOM.h + WIN.y1) / 2, -12.15);
  box(12.4, 0.12, 0.36, matOrange, 0, WIN.y1 - 0.02, -12.05);
  // window frame + mullions
  for (const x of [-2.1, 2.1]) box(0.16, WIN.y1 - WIN.y0, 0.24, matDark, x, (WIN.y0 + WIN.y1) / 2, -12.0);
  for (const y of [3.22, 4.62]) box(12.4, 0.14, 0.24, matDark, 0, y, -12.0);
  box(12.66, 0.18, 0.28, matDark, 0, WIN.y0 - 0.02, -11.99);
  box(12.66, 0.18, 0.28, matDark, 0, WIN.y1 + 0.02, -11.99);
  for (const x of [-6.27, 6.27]) box(0.18, WIN.y1 - WIN.y0 + 0.24, 0.28, matDark, x, (WIN.y0 + WIN.y1) / 2, -11.99);
  {
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(12.4, WIN.y1 - WIN.y0), matGlassClear);
    gl.position.set(0, (WIN.y0 + WIN.y1) / 2, -12.06); group.add(gl);
  }

  // ceiling beams + light strips
  for (const z of [-9, -4.5, 0, 4.5, 9, 13]) {
    box(28, 0.22, 0.35, matDark, 0, ROOM.h - 0.11, z);
    box(5.5, 0.06, 0.16, matWarm, 0, ROOM.h - 0.26, z);
  }
  // ceiling pipes and ducts
  pipe(-13.3, 6.08, 8.6, 13.3, 6.08, 8.6, 0.11, matSteel, group, 12);
  pipe(-13.3, 6.12, -6.8, 13.3, 6.12, -6.8, 0.08, matOrange, group, 10);
  pipe(6.2, 6.02, -11.4, 6.2, 6.02, 13.2, 0.09, matSteel, group, 10);
  pipe(-7.6, 6.04, -11.4, -7.6, 6.04, 13.2, 0.07, matOrange, group, 10);
  for (const z of [-7.5, -1.5, 4.2, 10.4]) {
    box(0.2, 0.3, 0.4, matDark, 6.2, 6.06, z);
    box(0.2, 0.26, 0.4, matDark, -7.6, 6.06, z);
  }
  // hanging vent unit above the lander
  rbox(2.0, 0.5, 1.3, 0.08, matHullDim, 0, 5.62, 6.2);
  box(1.4, 0.08, 0.8, matDark, 0, 5.34, 6.2);
  for (const dx of [-0.7, 0.7]) pipe(dx, 5.87, 6.2, dx, ROOM.h, 6.2, 0.05, matSteel);

  // ---------------------------------------------------------------------------
  // Lights
  // ---------------------------------------------------------------------------
  scene.add(new THREE.HemisphereLight(0xfff3e0, 0x363a42, 0.95));
  const windowLight = new THREE.DirectionalLight(0xbfd4ff, 0.8);
  windowLight.position.set(2, 9, -30); windowLight.target.position.set(0, 1.5, 4);
  scene.add(windowLight, windowLight.target);
  const spaceLight = new THREE.DirectionalLight(0xfff2dd, 1.8);
  spaceLight.position.set(6, 18, 30); spaceLight.target.position.set(0, 4, -50);
  scene.add(spaceLight, spaceLight.target);
  for (const z of [-8, -1, 6, 12]) {
    const l = new THREE.PointLight(0xffe6c2, 19, 24, 1.6);
    l.position.set(0, ROOM.h - 0.6, z);
    scene.add(l);
  }
  // warm strips under the gallery deck + on the gallery ceiling
  for (const z of [-9.4, -5.2, -0.8, 3.4]) box(0.18, 0.05, 2.6, matWarm, 11.7, 2.955, z);
  {
    const gl = new THREE.PointLight(0xcfe6ff, 9, 16, 1.8);
    gl.position.set(11.7, 5.5, -3.2);
    scene.add(gl);
  }

  // ---------------------------------------------------------------------------
  // Space outside: nebula dome, stars, sun glow, distant Earth
  // ---------------------------------------------------------------------------
  if (T && T.nebula && T.nebula.map) {
    const nebula = new THREE.Mesh(
      new THREE.SphereGeometry(780, 48, 24),
      new THREE.MeshBasicMaterial({ map: T.nebula.map, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })
    );
    nebula.rotation.set(0.18, 2.1, 0.32);
    scene.add(nebula);
  }
  {
    const sr = (() => { let s = 4711; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; })();
    const n = 1700;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = sr() * Math.PI * 2;
      const ph = Math.acos(1 - sr() * 2);
      const r = 620 + sr() * 60;
      p[i * 3] = Math.sin(ph) * Math.cos(th) * r;
      p[i * 3 + 1] = Math.cos(ph) * r;
      p[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
    stars.frustumCulled = false;
    scene.add(stars);
    const bn = 130;
    const bp = new Float32Array(bn * 3);
    for (let i = 0; i < bn; i++) {
      const th = sr() * Math.PI * 2;
      const ph = Math.acos(1 - sr() * 2);
      const r = 630;
      bp[i * 3] = Math.sin(ph) * Math.cos(th) * r;
      bp[i * 3 + 1] = Math.cos(ph) * r;
      bp[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    const bgeo = new THREE.BufferGeometry();
    bgeo.setAttribute('position', new THREE.BufferAttribute(bp, 3));
    const bstars = new THREE.Points(bgeo, new THREE.PointsMaterial({ size: 3.2, sizeAttenuation: false, color: 0xfff2dc, transparent: true, opacity: 0.92, depthWrite: false, fog: false }));
    bstars.frustumCulled = false;
    scene.add(bstars);
  }
  if (T && T.sun && T.sun.map) {
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.sun.map, color: 0xfff0cc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sun.position.set(540, 175, -110);
    sun.scale.set(170, 170, 1);
    scene.add(sun);
  }

  // Redesigned Earth, far away in the upper-left of the panorama window.
  let earth = null;
  if (T && T.earth && T.earth.map) {
    const ER = 30;
    const earthMat = new THREE.MeshStandardMaterial({
      map: T.earth.map, roughness: 0.95, metalness: 0,
      emissive: 0x2a4f80, emissiveIntensity: 0.42, emissiveMap: T.earth.map, fog: false,
    });
    earth = new THREE.Mesh(new THREE.SphereGeometry(ER, 64, 40), earthMat);
    earth.position.set(-155, 60, -485);
    earth.rotation.set(0.18, 2.4, 0.05);
    scene.add(earth);
    const air = buildAtmosphere(ER, 0x58a8ff);
    air.position.copy(earth.position);
    scene.add(air);
  }
  // ---------------------------------------------------------------------------
  // Live vista: the real asteroid (shared geometry) + lander outside the window
  // ---------------------------------------------------------------------------
  const VISTA_POS = new THREE.Vector3(40, 46, -500);
  const VISTA_SCALE = 1.42;
  const vista = new THREE.Group();
  vista.position.copy(VISTA_POS);
  vista.rotation.order = 'YXZ';
  vista.rotation.set(0.82, -0.36, 0);
  vista.scale.setScalar(VISTA_SCALE);
  scene.add(vista);
  const vistaInner = new THREE.Group();
  vistaInner.position.copy(AST_CENTER).multiplyScalar(-1);
  vista.add(vistaInner);
  // faint self-illumination so the asteroid reads clearly against the night sky
  // (materials are cloned; the real terrain on the surface stays untouched)
  const vistaLight = (root) => root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const one = (m) => {
      const c = m.clone();
      if (c.emissive) {
        if (!c.emissiveMap && c.map) { c.emissiveMap = c.map; c.emissive = new THREE.Color(0x8fa6bd); c.emissiveIntensity = 0.5; }
        else if (!c.emissiveMap) { c.emissive = new THREE.Color(0x2c3440); c.emissiveIntensity = 0.6; }
      }
      return c;
    };
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
  if (world && world.terrain && world.terrain.faces) {
    for (const f of world.terrain.faces) {
      if (!f.mesh) continue;
      const m = f.mesh.clone();
      m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false;
      vistaInner.add(m);
    }
    if (world.lander && world.lander.group) {
      const lc = world.lander.group.clone(true);
      lc.traverse((o) => { if (o.isLight) o.visible = false; });
      vistaInner.add(lc);
    }
    vistaLight(vistaInner);
  }
  // shallow ore veins still present -> AR labels in the window
  const oreWatch = [];
  if (world && world.terrain && world.terrain.veins) {
    for (const v of world.terrain.veins) {
      // heightAt = current rock surface at the vein centre (same check as the
      // in-world vein markers); only veins near the surface get an AR label.
      const surf = world.terrain.heightAt ? world.terrain.heightAt(v.cx, v.cz) : v.wy;
      if (v.top > surf - 0.8) {
        oreWatch.push({ v, lx: v.wx, ly: v.wy + 1.1, lz: v.wz });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Board on the front-left wall: remaining rock, day count, shift
  // ---------------------------------------------------------------------------
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 896; boardCanvas.height = 416;
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  boardTex.anisotropy = 4;
  let boardKey = '';
  const drawBoard = (info) => {
    const remaining = info ? info.remaining : 5000000, day = info ? info.day : 1;
    const impactIn = info ? info.impactIn : 89, shift = info ? info.shiftM3 : 0;
    const frac = info && info.frac != null ? info.frac : 0;
    const key = `${Math.round(remaining)}|${day}|${impactIn}|${Math.round(shift)}`;
    if (key === boardKey) return;
    boardKey = key;
    const g = boardCanvas.getContext('2d'), w = boardCanvas.width, h = boardCanvas.height;
    g.fillStyle = '#07141d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffb14a'; g.lineWidth = 14; g.strokeRect(12, 12, w - 24, h - 24);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#7fcbb9'; g.font = '700 32px sans-serif';
    g.fillText('ASTEROID 2037 XK · PANORAMAFENSTER', w / 2, 58);
    g.fillStyle = '#f6fbff'; g.font = '800 112px sans-serif';
    g.fillText(`${fmtSpace(remaining)} m³`, w / 2, 152);
    g.fillStyle = '#ffb14a'; g.font = '700 36px sans-serif';
    g.fillText(`TAG ${day} · EINSCHLAG IN ${impactIn} TAGEN`, w / 2, 240);
    g.fillStyle = '#25405a'; roundRect(g, 110, 280, w - 220, 26, 12); g.fill();
    const fw = Math.max(18, (w - 220) * clamp(frac, 0, 1));
    g.fillStyle = '#ffb14a'; roundRect(g, 110, 280, fw, 26, 12); g.fill();
    g.fillStyle = '#9fb6c9'; g.font = '700 28px sans-serif';
    g.fillText(`ABGEBAUT ${(frac * 100).toFixed(1).replace('.', ',')} % · SCHICHT −${fmtSpace(shift)} m³`, w / 2, 342);
    boardTex.needsUpdate = true;
  };
  drawBoard(null);
  box(5.7, 2.8, 0.12, matDark, -9.9, 3.35, -11.96);
  const boardScreen = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 2.46), new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false }));
  boardScreen.position.set(-9.9, 3.35, -11.89);
  group.add(boardScreen);

  // ---------------------------------------------------------------------------
  // Window HUD: progress bar + projected ore markers drawn on the glass
  // ---------------------------------------------------------------------------
  const overlayW = 1240, overlayH = 465;
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = overlayW; overlayCanvas.height = overlayH;
  const overlayCtx = overlayCanvas.getContext('2d');
  const overlayTex = new THREE.CanvasTexture(overlayCanvas);
  overlayTex.colorSpace = THREE.SRGBColorSpace;
  overlayTex.anisotropy = 4;
  const overlayPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(12.4, WIN.y1 - WIN.y0),
    new THREE.MeshBasicMaterial({ map: overlayTex, transparent: true, depthWrite: false, toneMapped: false })
  );
  overlayPlane.position.set(0, (WIN.y0 + WIN.y1) / 2, -11.82);
  overlayPlane.renderOrder = 2;
  group.add(overlayPlane);

  const GLASS_Z = -11.82;
  const _vp = new THREE.Vector3(), _vn = new THREE.Vector3();
  let overlayInfo = null;
  let overlayTimer = 0;
  let overlayKey = '';

  const drawWindowOverlay = (info) => {
    const g = overlayCtx, W = overlayW, H = overlayH;
    g.clearRect(0, 0, W, H);
    if (!info) { overlayTex.needsUpdate = true; return; }
    const frac = clamp(info.frac != null ? info.frac : 0, 0, 1);
    // top strip: progress
    const grd = g.createLinearGradient(0, 0, 0, 92);
    grd.addColorStop(0, 'rgba(4,12,20,0.82)'); grd.addColorStop(1, 'rgba(4,12,20,0)');
    g.fillStyle = grd; g.fillRect(0, 0, W, 96);
    g.fillStyle = 'rgba(95,208,255,0.9)'; g.fillRect(66, 16, 4, 44);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = '700 16px "Nunito", Arial, sans-serif'; g.fillStyle = '#8fd4f2';
    g.fillText('ZIEL · ASTEROID 2037 XK', 82, 30);
    g.font = '800 36px "Nunito", Arial, sans-serif'; g.fillStyle = '#f4fbff';
    g.fillText(`${fmtSpace(info.remaining)} m³`, 82, 68);
    const bx = 646, bw = 530, by = 44, bh = 12;
    g.font = '700 16px "Nunito", Arial, sans-serif'; g.fillStyle = '#8fd4f2'; g.textAlign = 'left';
    g.fillText('ABGEBAUT', bx, 29);
    g.textAlign = 'right'; g.fillStyle = '#ffcf8a';
    g.fillText(`${(frac * 100).toFixed(1).replace('.', ',')} %`, bx + bw, 29);
    g.fillStyle = 'rgba(120,170,200,0.25)'; roundRect(g, bx, by, bw, bh, 6); g.fill();
    g.fillStyle = '#ffb14a'; roundRect(g, bx, by, Math.max(10, bw * Math.max(0.012, frac)), bh, 6); g.fill();
    g.textAlign = 'left'; g.font = '600 15px "Nunito", Arial, sans-serif'; g.fillStyle = '#a9c2d4';
    g.fillText(`TAG ${info.day} · EINSCHLAG IN ${info.impactIn} TAGEN · SCHICHT −${fmtSpace(info.shiftM3)} m³`, bx, 80);
    g.textAlign = 'right'; g.font = '700 15px "Nunito", Arial, sans-serif'; g.fillStyle = 'rgba(143,212,242,0.8)';
    g.fillText('NA-1 · PANORAMAFENSTER', W - 30, H - 26);

    // corner brackets
    g.strokeStyle = 'rgba(143,212,242,0.45)'; g.lineWidth = 3;
    const cb = 18, cl = 30;
    for (const [cx, cy, sx, sy] of [[cb, 104, 1, 1], [W - cb, 104, -1, 1], [cb, H - cb, 1, -1], [W - cb, H - cb, -1, -1]]) {
      g.beginPath(); g.moveTo(cx + sx * cl, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * cl); g.stroke();
    }

    // ore markers projected onto the glass plane
    const cx0 = camera.position.x, cy0 = camera.position.y, cz0 = camera.position.z;
    const placed = [];
    g.font = '700 16px "Nunito", Arial, sans-serif';
    const labels = [];
    const seenOre = new Set();
    for (const o of oreWatch) {
      const v = o.v;
      if (v.remaining <= 0.02 || seenOre.has(v.name)) continue;
      // world position of the vein marker (vista rotation + offset)
      _vp.set(o.lx - AST_CENTER.x, o.ly - AST_CENTER.y, o.lz - AST_CENTER.z).multiplyScalar(VISTA_SCALE).applyQuaternion(vista.quaternion).add(vista.position);
      _vn.set(o.lx - AST_CENTER.x, o.ly - AST_CENTER.y, o.lz - AST_CENTER.z).normalize().applyQuaternion(vista.quaternion);
      const dx = cx0 - _vp.x, dy = cy0 - _vp.y, dz = cz0 - _vp.z;
      const dLen = Math.hypot(dx, dy, dz) || 1;
      if ((_vn.x * dx + _vn.y * dy + _vn.z * dz) / dLen < 0.06) continue;
      // ray from camera to marker, intersect the glass plane
      const rdx = _vp.x - cx0, rdy = _vp.y - cy0, rdz = _vp.z - cz0;
      if (rdz > -0.2) continue;
      const t = (GLASS_Z - cz0) / rdz;
      if (t <= 0 || t >= 1) continue;
      const gx = cx0 + rdx * t, gy = cy0 + rdy * t;
      if (gx < WIN.x0 + 0.25 || gx > WIN.x1 - 0.25 || gy < WIN.y0 + 0.3 || gy > 4.55) continue;
      const px = ((gx - WIN.x0) / (WIN.x1 - WIN.x0)) * W;
      const py = ((WIN.y1 - gy) / (WIN.y1 - WIN.y0)) * H;
      const pct = Math.round((v.remaining / v.total) * 100);
      const text = `${v.name} ${pct} %`;
      const tw = g.measureText(text).width;
      seenOre.add(v.name);
      labels.push({ px, py, tw, text, color: v.type.glow || '#7fd0ff' });
      if (labels.length >= 5) break;
    }
    labels.sort((a, b) => a.py - b.py);
    for (const l of labels) {
      const lw = l.tw + 34, lh = 26;
      let lx = clamp(l.px - lw / 2, 14, W - lw - 14), ly = l.py - 36;
      let ok = false;
      for (let tries = 0; tries < 4; tries++) {
        const rect = { x0: lx - 4, x1: lx + lw + 4, y0: ly - 2, y1: ly + lh + 2 };
        const hit = placed.some((r) => !(rect.x1 < r.x0 || rect.x0 > r.x1 || rect.y1 < r.y0 || rect.y0 > r.y1));
        if (!hit && rect.y0 > 100 && rect.y1 < H - 12) { ok = true; break; }
        ly -= lh + 5;
      }
      if (!ok) continue;
      placed.push({ x0: lx - 4, x1: lx + lw + 4, y0: ly - 2, y1: ly + lh + 2 });
      // anchor dot + connector
      g.strokeStyle = l.color; g.globalAlpha = 0.7; g.lineWidth = 2;
      g.beginPath(); g.moveTo(l.px, l.py); g.lineTo(clamp(l.px, lx + 16, lx + lw - 16), ly + lh); g.stroke();
      g.beginPath(); g.arc(l.px, l.py, 3.8, 0, Math.PI * 2); g.fillStyle = l.color; g.fill();
      g.globalAlpha = 1;
      // pill
      g.fillStyle = 'rgba(6,16,26,0.72)'; roundRect(g, lx, ly, lw, lh, 8); g.fill();
      g.strokeStyle = l.color; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = l.color;
      g.beginPath(); g.moveTo(lx + 14, ly + lh / 2 - 5); g.lineTo(lx + 19, ly + lh / 2); g.lineTo(lx + 14, ly + lh / 2 + 5); g.lineTo(lx + 9, ly + lh / 2); g.closePath(); g.fill();
      g.fillStyle = '#eef8ff'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(l.text, lx + 25, ly + lh / 2 + 1);
    }
    overlayTex.needsUpdate = true;
  };

  // ---------------------------------------------------------------------------
  // Gallery, spiral staircase, railings
  // ---------------------------------------------------------------------------
  {
    // deck
    const deck = box(GAL.x1 - GAL.x0, GAL.t, GAL.z1 - GAL.z0, matDeck, (GAL.x0 + GAL.x1) / 2, GAL.y - GAL.t / 2, (GAL.z0 + GAL.z1) / 2);
    deck.material = matDeck;
    // landing next to the stair top (thin slab: keeps headroom for the lower flight)
    box(1.71, 0.12, 2.12, matDeck, 12.585, GAL.y - 0.06, 6.5);
    // fascia + under-deck beam
    box(0.16, 0.32, GAL.z1 - GAL.z0, matOrange, GAL.x0 - 0.02, GAL.y - 0.26, (GAL.z0 + GAL.z1) / 2);
    box(0.2, 0.18, GAL.z1 - GAL.z0, matDark, GAL.x0 + 0.08, GAL.y - 0.48, (GAL.z0 + GAL.z1) / 2);
    box(1.71, 0.24, 0.12, matOrange, 12.585, GAL.y - 0.18, 7.5);
    box(0.14, 0.22, 2.08, matDark, 11.82, GAL.y - 0.23, 6.5);
    // support columns
    for (const z of [-10.9, -6.6, -2.3, 2.0, 5.1]) {
      box(0.22, GAL.y, 0.22, matDark, 9.78, GAL.y / 2, z);
      box(0.28, 0.16, 0.28, matOrange, 9.78, 0.08, z);
      box(0.34, 0.12, 0.34, matOrange, 9.78, GAL.y - 0.36, z);
      addCol(9.64, 9.92, z - 0.14, z + 0.14, 0, 2.9);
    }
    // ceiling lights under the deck (emissive strips already added above)
  }

  const addRail = (ax, az, bx, bz, yBase) => {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const ang = Math.atan2(-dz, dx);
    const cx = (ax + bx) / 2, cz = (az + bz) / 2;
    const rail = (w, h, d, mat, off, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(cx + off * Math.cos(ang), yBase + y, cz - off * Math.sin(ang));
      m.rotation.y = ang;
      group.add(m);
      return m;
    };
    rail(len, 0.085, 0.1, matOrange, 0, 1.05);
    rail(len, 0.05, 0.06, matSteel, 0, 0.56);
    const n = Math.max(2, Math.round(len / 1.6) + 1);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      box(0.075, 1.05, 0.075, matDark, ax + dx * t, yBase + 0.525, az + dz * t);
    }
  };
  addRail(9.62, GAL.z0, 9.62, GAL.z1, GAL.y);          // gallery open edge
  addRail(9.62, 5.58, 11.72, 5.58, GAL.y);              // gallery end, left of the landing
  addRail(9.62, GAL.z0, 13.78, GAL.z0, GAL.y);          // gallery front end
  addRail(13.48, 5.52, 13.48, 7.5, GAL.y);              // landing, wall side
  addRail(11.72, 5.58, 11.72, 7.47, GAL.y);             // landing, west side over the stair well
  addRail(11.74, 7.47, 11.94, 7.47, GAL.y);             // landing, short guard by the top step
  addCol(9.42, 9.74, GAL.z0, GAL.z1, 3.0, 4.6);
  addCol(9.42, 11.78, 5.50, 5.66, 3.0, 4.6);
  addCol(9.42, 13.9, GAL.z0 - 0.14, GAL.z0 + 0.06, 3.0, 4.6);
  addCol(13.34, 13.96, 5.42, 7.6, 3.0, 4.6);
  addCol(11.66, 11.80, 5.50, 7.56, 3.0, 4.6);
  addCol(11.66, 11.98, 7.42, 7.56, 3.0, 4.6);

  // spiral staircase: parameter phi from -2.5pi (bottom, south) to 0 (top, east)
  {
    // center column + collars
    cyl(0.3, 0.34, ST.y, 20, matDark, ST.cx, ST.y / 2, ST.cz);
    for (const y of [0.5, 1.55, 2.6, 3.12]) torus(0.33, 0.045, matOrange, ST.cx, y, ST.cz);
    cyl(0.46, 0.52, 0.16, 20, matDark, ST.cx, 0.08, ST.cz);
    addCol(ST.cx - 0.36, ST.cx + 0.36, ST.cz - 0.36, ST.cz + 0.36, 0, ST.y);
    // steps
    const rise = ST.y / ST.steps;
    for (let k = 0; k < ST.steps; k++) {
      const phi = -ST.sweep + (k + 0.5) * (ST.sweep / ST.steps);
      const rMid = (ST.rIn + ST.rOut) / 2;
      const top = (k + 1) * rise;
      const step = box(ST.rOut - ST.rIn, 0.075, 0.56, matSteel, ST.cx + Math.cos(phi) * rMid, top - 0.038, ST.cz - Math.sin(phi) * rMid);
      step.rotation.y = phi;
      const nose = box(0.06, 0.02, 0.56, matOrange, ST.cx + Math.cos(phi) * (ST.rOut - 0.05), top + 0.01, ST.cz - Math.sin(phi) * (ST.rOut - 0.05));
      nose.rotation.y = phi;
      // underside bracket toward the column
      const brace = box(0.5, 0.06, 0.2, matDark, ST.cx + Math.cos(phi) * 0.62, top - 0.12, ST.cz - Math.sin(phi) * 0.62);
      brace.rotation.y = phi;
    }
    // outer handrail: posts on every step + two rails following the helix.
    // Node 0 is left open: that is where the bottom step is entered.
    const railR = ST.rOut + 0.08;
    const pts = [];
    for (let k = 1; k <= ST.steps; k++) {
      const phi = -ST.sweep + (k / ST.steps) * ST.sweep;
      const baseY = (k / ST.steps) * ST.y;
      const px = ST.cx + Math.cos(phi) * railR, pz = ST.cz - Math.sin(phi) * railR;
      const topY = baseY + 0.98;
      pipe(px, baseY, pz, px, topY, pz, 0.028, matDark, group, 6);
      if (pts.length) {
        const prev = pts[pts.length - 1];
        pipe(prev.x, prev.y, prev.z, px, topY, pz, 0.036, matOrange, group, 8);
        pipe(prev.x, prev.y - 0.46, prev.z, px, topY - 0.46, pz, 0.022, matSteel, group, 6);
      }
      pts.push({ x: px, z: pz, y: topY });
    }
  }

  // ---------------------------------------------------------------------------
  // Terminal spots (kept near the consoles / holo table / lander)
  // ---------------------------------------------------------------------------
  const SPOTS = [
    { id: 'handel', x: 10.4, z: 11.25, r: 2.1, label: 'Handelsterminal · Fracht verkaufen', short: 'Handel' },
    { id: 'lander_service', x: 6.3, z: 11.25, r: 2.0, label: 'Lander-Service · Frachtraum & Umbau', short: 'Lander' },
    { id: 'werkzeuge', x: -11.55, z: 2.5, r: 2.3, label: 'Werkstatt · Werkzeuge & Upgrades', short: 'Werkstatt' },
    { id: 'anzug', x: -11.55, z: -6.5, r: 2.3, label: 'Anzug · Module & Upgrades', short: 'Anzug' },
    { id: 'holo', x: HOLO.x, z: HOLO.z + 2.35, r: 2.35, label: 'Holo-Tisch · Schiffsbau & Geschütze', short: 'Holo-Tisch' },
    { id: 'lander', x: 3.05, z: 10.85, r: 2.3, label: 'Lander besteigen · Zurück zum Asteroiden', short: 'Lander' },
  ];

  // ---------------------------------------------------------------------------
  // Consoles along the walls
  // ---------------------------------------------------------------------------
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
    const glow = new THREE.PointLight(hex, 4.5, 5.5, 2);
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
    } else if (kind === 'anzug') {
      // two suit cabinets flat against the wall, flanking the terminal
      for (const sx of [-1, 1]) {
        const gx = sx * 1.62;
        rbox(1.02, 2.1, 0.34, 0.06, matHull, gx, 1.3, -0.5, g);
        rbox(0.76, 0.62, 0.04, 0.02, matGlass, gx, 1.75, -0.32, g);
        rbox(1.04, 0.16, 0.38, 0.04, matOrange, gx, 2.42, -0.5, g);
        rbox(0.5, 0.24, 0.04, 0.02, matDark, gx, 1.16, -0.32, g);
        rbox(0.14, 0.56, 0.26, 0.03, matOrange, gx + sx * 0.3, 0.38, -0.5, g);
        rbox(0.2, 0.12, 0.05, 0.02, matCyan, gx - sx * 0.28, 2.42, -0.3, g);
      }
      // hanging pressure suits above the console
      for (const sx of [-1, 1]) {
        rbox(0.46, 0.62, 0.3, 0.12, matHull, sx * 0.72, 2.5, -0.56, g);
        rbox(0.34, 0.22, 0.3, 0.1, matGlass, sx * 0.72, 2.86, -0.56, g);
        rbox(0.5, 0.14, 0.34, 0.06, matOrange, sx * 0.72, 2.21, -0.56, g);
      }
    } else if (kind === 'handel') {
      // trade rocket model standing beside the terminal
      local(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 1.1, 14), matHull), 1.45, 0.95, 0.8, 0, 0, 0.14);
      local(new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42, 14), matOrange), 1.36, 1.7, 0.8, 0, 0, 0.14);
      local(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 14), matOrange), 1.49, 0.42, 0.8, 0, 0, 0.14);
      rbox(0.7, 0.14, 0.7, 0.04, matDark, 1.45, 0.07, 0.8, g).rotation.y = 0.2;
    } else if (kind === 'lander') {
      // cargo module rack beside the screen
      rbox(1.15, 0.12, 0.62, 0.04, matDark, -1.35, 0.92, 0.5, g);
      rbox(0.44, 0.5, 0.5, 0.07, matHull, -1.62, 1.24, 0.5, g);
      rbox(0.44, 0.5, 0.5, 0.07, matOrange, -1.12, 1.24, 0.5, g);
      rbox(0.46, 0.08, 0.52, 0.03, matDark, -1.62, 1.34, 0.5, g);
      rbox(0.46, 0.08, 0.52, 0.03, matDark, -1.12, 1.34, 0.5, g);
      rbox(0.8, 0.3, 0.08, 0.03, matSteel, -1.37, 1.78, 0.36, g);
      local(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), matSteel), -1.37, 1.3, 0.22);
    }
    return g;
  };
  makeConsole({ title: 'HANDELSTERMINAL', sub: 'Fracht · Verkauf', accent: '#5fd0ff', x: 10.4, z: 13.15, ry: Math.PI, kind: 'handel' });
  makeConsole({ title: 'LANDER-SERVICE', sub: 'Frachtraum & Umbau', accent: '#8fe6a9', x: 6.3, z: 13.15, ry: Math.PI, kind: 'lander' });
  makeConsole({ title: 'WERKSTATT', sub: 'Werkzeuge & Bohrer', accent: '#ffb14a', x: -13.15, z: 2.5, ry: Math.PI / 2, kind: 'werkzeuge' });
  makeConsole({ title: 'ANZUG', sub: 'Tank, Jetpack, Module', accent: '#cdb8ff', x: -13.15, z: -6.5, ry: Math.PI / 2, kind: 'anzug' });
  addCol(8.55, 11.55, 12.2, 14);      // handel (incl. rocket model)
  addCol(4.85, 8.0, 12.2, 14);        // lander service (incl. module rack)
  addCol(-14, -12.35, 0.5, 4.5);     // werkzeuge
  addCol(-14, -12.3, -8.3, -4.7);    // anzug (incl. suit cabinets)

  // ---------------------------------------------------------------------------
  // The lander in the hangar
  // ---------------------------------------------------------------------------
  const lander = buildLander({ regTex: () => null, scene: group, addCollider: () => {} });
  lander.group.position.set(0, 0, 10);
  addCol(-2.35, 3.1, 7.25, 13.15);

  // ---------------------------------------------------------------------------
  // Holo table (shipyard): holographic station, gun hardpoints, console
  // ---------------------------------------------------------------------------
  const holoScreenCanvas = document.createElement('canvas');
  holoScreenCanvas.width = 512; holoScreenCanvas.height = 140;
  const holoScreenTex = new THREE.CanvasTexture(holoScreenCanvas);
  holoScreenTex.colorSpace = THREE.SRGBColorSpace;
  const drawHoloScreen = (stats) => {
    const g = holoScreenCanvas.getContext('2d'), w = 512, h = 140;
    g.fillStyle = '#07131d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5fd0ff'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    if (!stats) {
      g.fillStyle = '#8fd4f2'; g.font = '700 26px sans-serif'; g.fillText('SCHIFFSBAU · HOLO-TISCH', 22, 44);
      g.fillStyle = '#9fb6c9'; g.font = '600 20px sans-serif'; g.fillText('Geschütze kaufen & montieren', 22, 86);
      return;
    }
    const lv = (k) => stats.ship[k].lv;
    g.fillStyle = '#8fd4f2'; g.font = '700 22px sans-serif';
    g.fillText(`GESCHÜTZE ${stats.shipLevels} / ${stats.shipMax}`, 22, 32);
    g.fillStyle = '#ffcf8a'; g.font = '700 24px sans-serif';
    g.fillText('TURRET', 22, 70); g.fillText('RAKETEN', 190, 70); g.fillText('RAILGUN', 356, 70);
    g.fillStyle = '#f4fbff'; g.font = '800 26px sans-serif';
    g.fillText(`${lv('kanone')}/3`, 22, 100); g.fillText(`${lv('raketen')}/2`, 190, 100); g.fillText(`${lv('railgun')}/2`, 356, 100);
    g.fillStyle = '#9fb6c9'; g.font = '600 19px sans-serif';
    g.fillText(`Ausbau: Feuerkraft, Kaliber & Rate auf Stufe ${stats.shipUpgrades || 0}`, 22, 126);
    holoScreenTex.needsUpdate = true;
  };
  drawHoloScreen(null);
  let holoGuns = { kanone: [], raketen: [], railgun: [] };
  const holoSpin = new THREE.Group();
  {
    const hx = HOLO.x, hz = HOLO.z, ty = 0.94;
    cyl(1.72, 1.94, 0.22, 24, matDark, hx, 0.11, hz);
    torus(1.76, 0.06, matOrange, hx, 0.22, hz);
    cyl(0.76, 0.96, 0.42, 24, matSteel, hx, 0.43, hz);
    torus(0.8, 0.05, matOrange, hx, 0.64, hz);
    cyl(1.9, 2.0, 0.14, 44, matDark, hx, 0.87, hz);
    torus(1.95, 0.055, matOrange, hx, 0.81, hz);
    torus(1.92, 0.028, matCyan, hx, 0.945, hz);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.86, 48),
      new THREE.MeshBasicMaterial({ map: holoGridTex(), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    disc.rotation.x = -Math.PI / 2; disc.position.set(hx, 0.947, hz); group.add(disc);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      const px = hx + Math.cos(a) * 1.66, pz = hz + Math.sin(a) * 1.66;
      rbox(0.16, 0.3, 0.16, 0.04, matDark, px, 1.09, pz);
      box(0.065, 0.06, 0.065, matCyan, px, 1.27, pz);
    }
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 1.35, 1.4, 36, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x4fd0ff, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
    );
    beam.position.set(hx, 1.64, hz); group.add(beam);
    const beam2 = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 0.14, 36, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
    );
    beam2.position.set(hx, 1.3, hz); group.add(beam2);
    // hologram
    holoSpin.position.set(hx, 1.88, hz);
    group.add(holoSpin);
    const holoRoot = new THREE.Group();
    holoRoot.scale.setScalar(0.16);
    holoSpin.add(holoRoot);
    const mHolo = new THREE.MeshBasicMaterial({ color: 0x3fb6ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const mHoloSolid = new THREE.MeshBasicMaterial({ color: 0x66d8ff, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false });
    const mHoloLine = new THREE.LineBasicMaterial({ color: 0xc2f2ff, transparent: true, opacity: 0.95, toneMapped: false });
    const mHoloWire = new THREE.MeshBasicMaterial({ color: 0x8fe6ff, wireframe: true, transparent: true, opacity: 0.62, toneMapped: false });
    const mHoloHot = new THREE.MeshBasicMaterial({ color: 0xffcf8a, transparent: true, opacity: 0.95, toneMapped: false });
    const hBox = (w, h, d, x, y, z, mat = mHolo, parent = holoRoot) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), mHoloLine); e.position.set(x, y, z); parent.add(e);
      return m;
    };
    const hCyl = (rt, rb, h, x, y, z, rx = 0, ry = 0, rz = 0, mat = mHoloWire, parent = holoRoot) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 14), mat);
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
    };
    const hSphere = (r, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat); m.position.set(x, y, z); holoRoot.add(m); return m;
    };
    hBox(5.4, 2.5, 11.2, 0, 0, 0);
    hBox(4.7, 0.34, 10.4, 0, -1.38, 0);
    hBox(5.5, 0.3, 1.6, 0, 0.72, 2.9, mHoloHot);
    hBox(5.5, 0.3, 0.7, 0, 0.72, -2.7, mHoloHot);
    hBox(3.5, 1.75, 2.8, 0, 1.1, 4.0);
    hBox(2.7, 0.5, 0.18, 0, 1.34, 5.42, mHoloHot);
    hBox(2.6, 0.85, 4.6, 0, 1.66, -1.3);
    hBox(1.5, 0.5, 2.4, 0, 2.25, -1.6);
    hCyl(0.5, 0.62, 0.25, -1.1, 2.95, -2.6, 0.9, 0.4, 0.2);
    hCyl(0.05, 0.05, 1.2, -1.1, 2.55, -2.6, 0, 0, 0, mHoloSolid);
    hCyl(0.04, 0.05, 1.1, 1.25, 2.95, -2.9, 0, 0, 0, mHoloSolid);
    hSphere(0.14, 1.25, 3.52, -2.9, mHoloHot);
    hSphere(0.11, 0, 1.55, -5.62, mHoloHot);
    for (const sx of [-1, 1]) {
      hCyl(0.1, 0.1, 1.9, sx * 3.65, 0.1, -0.5, 0, 0, Math.PI / 2, mHoloSolid);
      hBox(7.1, 0.1, 3.6, sx * 8.1, 0.22, -0.5);
      hBox(7.3, 0.14, 0.14, sx * 8.1, 0.24, 1.25, mHoloHot);
      hBox(7.3, 0.14, 0.14, sx * 8.1, 0.24, -2.25, mHoloHot);
      hBox(0.14, 0.16, 3.5, sx * 8.1, 0.26, -0.5, mHoloSolid);
      hCyl(0.72, 0.72, 6.2, sx * 2.55, -0.45, -1.6, Math.PI / 2, 0, 0);
      hCyl(0.75, 0.75, 0.3, sx * 2.55, -0.45, 1.2, Math.PI / 2, 0, 0, mHoloSolid);
    }
    for (const ex of [-1.15, 0, 1.15]) {
      const ey = ex === 0 ? 0.2 : -0.1;
      hCyl(0.42, 0.62, 1.1, ex, ey, -5.95, Math.PI / 2, 0, 0);
      hCyl(0.43, 0.43, 0.06, ex, ey, -6.52, Math.PI / 2, 0, 0, mHoloHot);
    }
    // gun hardpoints (shown once bought)
    const addHoloGun = (kind, [x, y, z]) => {
      const gg = new THREE.Group(); gg.position.set(x, y - 0.12, z); holoRoot.add(gg);
      if (kind === 'kanone') {
        hBox(0.62, 0.32, 0.72, 0, -0.1, 0, mHoloSolid, gg);
        hCyl(0.07, 0.085, 1.5, 0, -1.0, 0.05, 0, 0, 0, mHoloHot, gg);
        hCyl(0.11, 0.11, 0.16, 0, -1.8, 0.05, 0, 0, 0, mHoloHot, gg);
      } else if (kind === 'raketen') {
        hBox(0.72, 0.44, 1.25, 0, -0.15, 0, mHoloSolid, gg);
        for (const dz of [-0.28, 0.28]) {
          hBox(0.28, 0.34, 0.3, 0, -0.55, dz, mHoloHot, gg);
          hCyl(0.12, 0.12, 0.8, 0, -0.95, dz, 0, 0, 0, mHoloSolid, gg);
        }
      } else {
        hBox(0.7, 0.4, 1.0, 0, -0.12, 0, mHoloSolid, gg);
        for (const dz of [-0.16, 0.16]) hCyl(0.05, 0.06, 2.2, 0, -1.3, dz, 0, 0, 0, mHoloHot, gg);
      }
      gg.visible = false;
      holoGuns[kind].push(gg);
    };
    for (const kind of Object.keys(STATION_MOUNTS)) for (const p of STATION_MOUNTS[kind]) addHoloGun(kind, p);
    // scanner ring around the holo model
    const scan = torus(1.1, 0.012, matCyan, hx, 1.56, hz, group);
    scan.name = 'holoScan';
    // compact name plate on the front rim, below the projection (keeps the model clear)
    box(2.3, 0.4, 0.07, matDark, hx, 1.09, hz + 1.88);
    wallPlane(signTex('HOLO-TISCH · SCHIFFSBAU', '#5fd0ff'), 2.2, 0.4125, hx, 1.09, hz + 1.92, 0);
    // tilted status console built into the pedestal front
    const holoFrame = rbox(1.36, 0.5, 0.1, 0.04, matDark, hx, 0.585, hz + 0.87, group);
    holoFrame.rotation.x = -0.2;
    const holoScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.336), new THREE.MeshBasicMaterial({ map: holoScreenTex, toneMapped: false }));
    holoScreen.position.set(hx, 0.597, hz + 0.925); holoScreen.rotation.x = -0.2; group.add(holoScreen);
    const hl = new THREE.PointLight(0x5fd0ff, 9, 8, 2);
    hl.position.set(hx, 2.05, hz); group.add(hl);
    addCol(hx - 1.98, hx + 1.98, hz - 1.98, hz + 2.0);
  }

  // ---------------------------------------------------------------------------
  // Furniture & props
  // ---------------------------------------------------------------------------
  const addCrate = (x, z, size, orange = false, rot = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; group.add(g);
    rbox(size, size, size, 0.08, orange ? matOrange : matHull, 0, size / 2, 0, g);
    rbox(size * 1.02, size * 0.12, size * 1.02, 0.03, matDark, 0, size * 0.55, 0, g);
    rbox(size * 0.46, size * 0.03, size * 0.47, 0.015, matDark, 0, size + 0.005, 0, g);
    rbox(size * 0.2, size * 0.04, size * 0.21, 0.015, orange ? matHull : matOrange, 0, size + 0.03, 0, g);
    const half = size / 2 + 0.03;
    addCol(x - half, x + half, z - half, z + half);
  };
  const addBench = (x, z, len, rot, yBase = 0) => {
    const g = new THREE.Group(); g.position.set(x, yBase, z); g.rotation.y = rot; group.add(g);
    rbox(len, 0.1, 0.52, 0.04, matHull, 0, 0.5, 0, g);
    rbox(len, 0.12, 0.56, 0.04, matOrange, 0, 0.43, 0, g);
    rbox(len, 0.62, 0.1, 0.04, matHull, 0, 0.82, -0.26, g);
    for (const sx of [-1, 1]) {
      box(0.08, 0.42, 0.44, matDark, sx * (len / 2 - 0.18), 0.21, 0, g);
      box(0.06, 0.5, 0.06, matSteel, sx * (len / 2 - 0.18), 0.72, -0.24, g);
    }
  };
  const addBarrel = (x, z, colorMat = matHull, h = 1.05, r = 0.3) => {
    cyl(r, r, h, 16, colorMat, x, h / 2, z);
    torus(r + 0.01, 0.025, matDark, x, h * 0.3, z);
    torus(r + 0.01, 0.025, matDark, x, h * 0.72, z);
    cyl(r * 0.4, r * 0.4, 0.07, 12, matDark, x, h + 0.03, z);
  };

  // ------- under the gallery: lockers, workbench, shelves, gas bottles -------
  {
    // crew lockers along right wall (z -10.8 .. -6.1)
    for (let i = 0; i < 4; i++) {
      const z = -10.35 + i * 1.05;
      rbox(0.58, 2.16, 1.0, 0.06, matHull, 13.52, 1.08, z);
      rbox(0.04, 1.95, 0.86, 0.03, i % 2 ? matOrange : matHullDim, 13.21, 1.08, z);
      for (let s = 0; s < 3; s++) box(0.03, 0.045, 0.5, matDark, 13.18, 1.72 + s * 0.09, z);
      box(0.035, 0.22, 0.05, matDark, 13.17, 1.08, z + (i % 2 ? 0.32 : -0.32));
      rbox(0.62, 0.1, 1.04, 0.03, matDark, 13.5, 2.2, z);
    }
    addCol(13.1, 14, -11.0, -5.9);

    // workbench (z -5.5 .. -1.8)
    rbox(0.95, 0.1, 3.6, 0.04, matDark, 13.42, 0.95, -3.65);
    for (const z of [-5.3, -3.65, -2.0]) rbox(0.8, 0.86, 0.1, 0.03, matDark, 13.42, 0.47, z);
    rbox(0.82, 0.36, 3.2, 0.04, matOrange, 13.42, 0.3, -3.65);
    rbox(0.08, 1.25, 3.4, 0.04, matHull, 13.86, 1.78, -3.65);
    rbox(0.06, 0.1, 3.46, 0.03, matOrange, 13.82, 2.42, -3.65);
    // pegboard tools
    for (let i = 0; i < 5; i++) {
      const z = -5.05 + i * 0.42;
      box(0.03, 0.5 + (i % 3) * 0.14, 0.05, i % 2 ? matSteel : matDark, 13.8, 1.86, z);
      box(0.04, 0.14, 0.16, matOrange, 13.79, 2.16, z);
    }
    // small diagnostic monitor on the bench
    rbox(0.1, 0.52, 0.84, 0.03, matDark, 13.75, 1.34, -4.55);
    const mon = wallPlane(screenTex('DIAGNOSE', 'Werkstatt', '#ffb14a'), 0.74, 0.42, 13.69, 1.32, -4.55, -Math.PI / 2);
    mon.renderOrder = 1;
    rbox(0.5, 0.18, 0.9, 0.04, matOrange, 13.32, 1.09, -2.55);
    rbox(0.4, 0.3, 0.5, 0.04, matHullDim, 13.4, 1.15, -3.2);
    cyl(0.1, 0.1, 0.24, 12, matSteel, 13.35, 1.12, -5.15);
    addCol(12.88, 14, -5.55, -1.72);

    // shelves with parts (z -1.2 .. 2.5)
    for (const z of [-1.02, 0.65, 2.32]) rbox(0.08, 2.1, 0.08, 0.02, matDark, 13.78, 1.05, z);
    for (const y of [0.42, 1.02, 1.62, 2.1]) rbox(0.56, 0.07, 3.4, 0.02, matHullDim, 13.55, y, 0.65);
    for (let i = 0; i < 4; i++) {
      const z = -0.6 + i * 0.82;
      rbox(0.4, 0.34, 0.56, 0.03, i % 2 ? matOrange : matHull, 13.52, 1.24, z);
      if (i < 3) rbox(0.36, 0.3, 0.48, 0.03, matHullDim, 13.55, 0.64, z + 0.15);
      rbox(0.32, 0.26, 0.44, 0.03, matDark, 13.56, 1.84, z);
      if (i % 2 === 0) rbox(0.26, 0.26, 0.36, 0.03, matSteel, 13.55, 0.64, z + 0.45);
    }
    addCol(13.1, 14, -1.3, 2.6);

    // gas cylinders rack (z 2.95 .. 4.65)
    rbox(0.1, 1.5, 1.8, 0.04, matDark, 13.82, 0.85, 3.8);
    for (const [z, m] of [[3.25, matHull], [3.8, matOrange], [4.35, matHull]]) {
      cyl(0.2, 0.22, 1.3, 14, m, 13.52, 0.68, z);
      cyl(0.09, 0.12, 0.16, 12, matSteel, 13.52, 1.41, z);
      box(0.2, 0.05, 0.5, matSteel, 13.52, 0.92, z);
    }
    addCol(13.15, 14, 2.85, 4.72);

    // pipes and cable tray along the right wall under the gallery
    pipe(13.9, 2.55, -11.2, 13.9, 2.55, 5.2, 0.09, matSteel);
    pipe(13.88, 2.8, -11.2, 13.88, 2.8, 5.2, 0.055, matOrange);
    for (let z = -10.6; z < 5.2; z += 2.3) box(0.16, 0.34, 0.08, matDark, 13.88, 2.68, z);
    // small under-deck work lamp above the lockers
    box(0.1, 0.06, 0.9, matWarm, 12.95, 2.7, -8.2);
  }

  // ------- gallery furniture -------
  {
    // low wall lockers under the second window
    for (let i = 0; i < 3; i++) {
      const z = -9.2 + i * 1.05;
      rbox(0.46, 1.12, 1.0, 0.05, matHullDim, 13.62, GAL.y + 0.56, z);
      rbox(0.36, 0.86, 0.84, 0.04, matHull, 13.38, GAL.y + 0.58, z);
      box(0.03, 0.4, 0.06, matSteel, 13.19, GAL.y + 0.6, z + (i % 2 ? 0.26 : -0.26));
      rbox(0.5, 0.08, 1.04, 0.03, matOrange, 13.6, GAL.y + 1.16, z);
    }
    addCol(13.1, 14, -9.9, -6.5, GAL.y, GAL.y + 1.4);

    // telescope at the gallery front end, aimed at the asteroid window
    const tz = -10.35, tx = 10.45;
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3 + 0.4;
      pipe(tx, GAL.y + 0.92, tz, tx + Math.cos(a) * 0.4, GAL.y + 0.02, tz + Math.sin(a) * 0.4, 0.025, matDark, group, 6);
    }
    cyl(0.08, 0.1, 0.18, 12, matSteel, tx, GAL.y + 0.98, tz);
    const tube = cyl(0.11, 0.13, 1.15, 16, matHull, tx, GAL.y + 1.28, tz);
    tube.rotation.set(-0.95, -0.5, 0.3);
    cyl(0.14, 0.14, 0.14, 16, matOrange, tx - 0.2, GAL.y + 1.72, tz - 0.42).rotation.copy(tube.rotation);
    addCol(tx - 0.42, tx + 0.42, tz - 0.42, tz + 0.42, GAL.y, GAL.y + 1.4);

    // bench on the gallery facing the hall
    addBench(13.35, -4.0, 1.9, -Math.PI / 2, GAL.y);
    addCol(13.0, 13.9, -5.0, -3.0, GAL.y, GAL.y + 1.3);

    // small crate stack at the gallery back corner
    rbox(0.62, 0.6, 0.62, 0.05, matHull, 12.9, GAL.y + 0.3, 4.55);
    rbox(0.64, 0.08, 0.64, 0.03, matDark, 12.9, GAL.y + 0.52, 4.55);
    rbox(0.46, 0.42, 0.46, 0.05, matOrange, 12.9, GAL.y + 0.82, 4.55);
    addCol(12.55, 13.25, 4.2, 4.9, GAL.y, GAL.y + 1.1);
  }

  // ------- left side: sliding door, bench, pipes, vents -------
  {
    // sliding blast door with "A2" stencil
    rbox(0.16, 3.1, 3.8, 0.05, matDark, -13.9, 1.56, 7.7);
    rbox(0.08, 2.7, 1.78, 0.04, matHull, -13.8, 1.42, 6.78);
    rbox(0.08, 2.7, 1.78, 0.04, matHull, -13.8, 1.42, 8.62);
    box(0.1, 0.26, 3.5, matOrange, -13.76, 2.86, 7.7);
    box(0.04, 0.5, 0.08, matDark, -13.74, 1.42, 7.68);
    box(0.06, 0.34, 2.78, hazardMat, -13.866, 0.19, 7.7);
    box(0.24, 0.1, 0.5, matCyan, -13.7, 3.42, 7.7);
    wallPlane(stencilTex('A2'), 2.4, 1.2, -13.93, 4.72, 7.7, Math.PI / 2);
    addCol(-14, -13.55, 5.6, 9.8);

    // wall pipes + brackets between the terminals
    pipe(-13.9, 4.05, -4.6, -13.9, 4.05, 5.4, 0.075, matSteel);
    pipe(-13.88, 4.28, -4.6, -13.88, 4.28, 5.4, 0.055, matOrange);
    pipe(-13.9, 4.05, 9.9, -13.9, 4.05, 13.0, 0.075, matSteel);
    for (const z of [-4.2, -1.6, 1.0, 3.8, 5.2]) box(0.18, 0.38, 0.1, matDark, -13.9, 4.16, z);
    // vents / hatches on the left wall
    rbox(0.1, 0.5, 1.3, 0.04, matDark, -13.9, 3.45, 11.4);
    for (let i = 0; i < 4; i++) box(0.06, 0.05, 1.1, matSteel, -13.84, 3.27 + i * 0.12, 11.4);
    rbox(0.1, 0.9, 0.7, 0.04, matHullDim, -13.9, 1.55, 12.0);
    box(0.06, 0.08, 0.3, matRed, -13.84, 1.86, 12.0);

    // bench left, between suit stand and workshop
    addBench(-13.5, -2.6, 1.8, Math.PI / 2);
    addCol(-14, -13.1, -3.6, -1.6);

    // front-right rest bench under the wall, facing the panorama window
    addBench(7.75, -11.15, 2.4, 0);
    addCol(6.5, 9.0, -11.75, -10.8);

    // wall panel with station emblem right of the window (below gallery)
    rbox(0.1, 1.7, 1.5, 0.05, matHullDim, 7.9, 4.35, -11.94);
    wallPlane(signTex('NA-1 · ORBIT', '#5fd0ff'), 1.36, 0.3, 7.9, 4.5, -11.88, 0);
    for (let i = 0; i < 3; i++) box(0.9, 0.08, 0.05, matDark, 7.9, 4.05 + i * 0.12, -11.88);
  }

  // ------- crates in the back-left cargo corner -------
  addCrate(-11.6, 9.8, 1.3, true, 0.1);
  addCrate(-12.1, 11.5, 1.0, false, -0.08);
  addCrate(-9.4, 12.7, 1.15, false, 0.06);
  addCrate(-8.0, 11.9, 0.85, true, -0.12);
  addCrate(-10.3, 11.2, 0.7, false, 0.3);
  addBarrel(-7.0, 13.3, matOrange, 1.0, 0.28);
  addBarrel(-6.35, 13.25, matHull, 1.0, 0.28);
  addCol(-7.42, -5.95, 12.95, 13.72);
  // free-standing supply crates near the stair entry (left of it, clear of the walkway)
  addCrate(8.45, 8.35, 0.8, false, 0.2);
  addBarrel(8.35, 9.25, matOrange, 0.95, 0.26);
  addCol(8.02, 8.72, 8.95, 9.55);

  // extra wall life: red emergency lamps and wall clocks on the back wall
  for (const x of [-5.4, 5.4]) {
    box(0.3, 0.16, 0.1, matDark, x, 3.9, 13.92);
    box(0.22, 0.09, 0.06, matRed, x, 3.9, 13.86);
  }

  // back wall: service gantry and hanging work lights above the two consoles
  {
    box(7.9, 0.26, 0.32, matDark, 8.55, 4.78, 13.82);
    box(7.9, 0.07, 0.05, matOrange, 8.55, 4.74, 13.65);
    for (const x of [5.0, 11.9]) box(0.16, 4.3, 0.16, matDark, x, 4.4, 13.86);
    for (const x of [6.3, 8.35, 10.4]) {
      box(0.1, 0.5, 0.1, matDark, x, 4.4, 13.72);
      cyl(0.24, 0.14, 0.32, 14, matDark, x, 4.03, 13.68);
      cyl(0.16, 0.16, 0.04, 14, matWarm, x, 3.86, 13.68);
    }
    pipe(4.62, 2.95, 13.86, 4.62, 6.3, 13.86, 0.045, matSteel);
    pipe(5.1, 2.95, 13.86, 5.1, 5.6, 13.86, 0.03, matOrange);
    pipe(12.32, 2.95, 13.86, 12.32, 6.3, 13.86, 0.045, matSteel);
    box(0.24, 0.34, 0.12, matHullDim, 12.85, 3.5, 13.9);
    box(0.1, 0.07, 0.04, matRed, 12.85, 3.56, 13.83);
  }

  // ---------------------------------------------------------------------------
  // First-person controller
  // ---------------------------------------------------------------------------
  const state = { active: false, yaw: SPAWN.yaw, pitch: -0.02, nearInteract: null, touchMode: false, moving: false };
  const pos = new THREE.Vector3(SPAWN.x, 0, SPAWN.z);
  const vel = { x: 0, z: 0 };
  const keys = new Set();
  const touch = { x: 0, y: 0 };
  let nearId = null, bobPhase = 0, stepDist = 0;

  const rectIn = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
  const onUpper = (x, z) => rectIn(GAL, x, z) || rectIn(LAND, x, z);

  // Height of the spiral staircase at (x, z) that the player can step onto.
  // phi runs from -2.5pi (bottom, south) to 0 (top, east).
  const stairAt = (x, z, feetY) => {
    const dx = x - ST.cx, dz = z - ST.cz;
    const rr = Math.hypot(dx, dz);
    if (rr < ST.rIn - 0.08 || rr > ST.rOut + 0.22) return null;
    if (rectIn(LAND, x, z) && feetY > 2.2) return null;
    const rel = Math.atan2(-(z - ST.cz), x - ST.cx);
    const stepH = ST.y / ST.steps;
    let best = null;
    for (let k = 0; k < 3; k++) {
      const cand = rel - k * Math.PI * 2;
      if (cand < -ST.sweep - 1e-6 || cand > 1e-6) continue;
      const tt = clamp((cand + ST.sweep) / ST.sweep, 0, 0.999999);
      const step = Math.min(ST.steps - 1, Math.floor(tt * ST.steps));
      const h = (step + 1) * stepH;
      if (h <= feetY + 0.47 && (best === null || h > best)) best = h;
    }
    return best;
  };

  // Resolves the floor under the player and keeps them on the stairs.
  const resolveFloor = () => {
    // gallery / landing deck
    if (onUpper(pos.x, pos.z) && pos.y > 2.2) return ST.y;
    const sf = stairAt(pos.x, pos.z, pos.y);
    const dx = pos.x - ST.cx, dz = pos.z - ST.cz;
    const rr = Math.hypot(dx, dz);
    if (sf !== null) {
      // From the second step up, stay between the column and the outer handrail.
      // The two bottom steps are open so the entry / exit works radially.
      if (sf > 0.45) {
        if (rr < ST.rWalkIn || rr > ST.rWalkOut) {
          const k = clamp(rr, ST.rWalkIn, ST.rWalkOut) / (rr || 1);
          pos.x = ST.cx + dx * k;
          pos.z = ST.cz + dz * k;
        }
      }
      return sf;
    }
    if (pos.y > 0.2) return 0; // stepped off somewhere: settle back on the hangar floor
    // At ground level the stair footprint is solid; only the bottom entry
    // (south / south-east of the column) is open.
    if (rr < ST.rOut + 0.32) {
      const rel = Math.atan2(-(pos.z - ST.cz), pos.x - ST.cx);
      const inEntry = rel >= -2.0 && rel <= -0.8;
      if (!inEntry) {
        const k = (ST.rOut + 0.32) / (rr || 1);
        pos.x = ST.cx + dx * k;
        pos.z = ST.cz + dz * k;
      }
    }
    return 0;
  };

  const collide = () => {
    for (const b of colliders) {
      if (pos.y + 1.55 < b.y0 || pos.y + 0.12 > b.y1) continue;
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

  let holoSig = '';
  let pulseT = 0;
  const update = (dt, t, info) => {
    if (info) {
      overlayInfo = info;
      drawBoard(info);
    }
    if (earth) earth.rotation.y += dt * 0.006;
    // holo table animation + gun loadout
    pulseT += dt;
    holoSpin.rotation.y += dt * 0.22;
    holoSpin.position.y = 1.88 + Math.sin(t * 1.1) * 0.025;
    const statsNow = hooks.getStats ? hooks.getStats() : null;
    if (statsNow) {
      const sig = `${statsNow.ship.kanone.lv}|${statsNow.ship.raketen.lv}|${statsNow.ship.railgun.lv}|${statsNow.shipUpgrades}`;
      if (sig !== holoSig) {
        holoSig = sig;
        for (const kind of Object.keys(holoGuns)) holoGuns[kind].forEach((g, i) => { g.visible = i < statsNow.ship[kind].lv; });
        drawHoloScreen(statsNow);
      }
    }
    // live window HUD (progress + ore markers), redrawn a few times per second
    overlayTimer -= dt;
    const key = overlayInfo ? `${Math.round(overlayInfo.remaining)}|${overlayInfo.frac}|${Math.round(camera.position.x * 10)}|${Math.round(camera.position.z * 10)}|${Math.round(state.yaw * 50)}|${Math.round(state.pitch * 50)}|${Math.round(state.y)}` : 'none';
    if (overlayTimer <= 0 || key !== overlayKey) {
      overlayTimer = 0.11;
      overlayKey = key;
      drawWindowOverlay(overlayInfo);
    }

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
      // Sub-step the move so floors, stairs and rails resolve cleanly even at
      // low frame rates (never jump across the gallery edge or a step).
      const stepN = Math.max(1, Math.ceil((Math.hypot(vel.x, vel.z) * dt) / 0.09));
      let floorY = pos.y;
      for (let s = 0; s < stepN; s++) {
        pos.x += (vel.x * dt) / stepN; pos.z += (vel.z * dt) / stepN;
        floorY = resolveFloor();
        collide();
      }
      // smooth vertical motion for the stair steps
      const kf = 1 - Math.exp(-15 * dt);
      pos.y += (floorY - pos.y) * kf;
      if (Math.abs(floorY - pos.y) < 0.003) pos.y = floorY;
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
      const key2 = best ? best.id : null;
      if (key2 !== nearId) {
        nearId = key2;
        state.nearInteract = best ? { id: best.id, label: best.label, short: best.short } : null;
        if (hooks.setPrompt) hooks.setPrompt(best ? best.label : null);
      }
    }

    const bob = state.active && state.moving ? Math.sin(bobPhase * 2) * 0.03 : 0;
    camera.position.set(pos.x, pos.y + EYE + bob, pos.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(state.pitch, state.yaw, 0);
  };

  const setTouchMode = (on) => { state.touchMode = !!on; if (!on) { touch.x = 0; touch.y = 0; } };
  const touchMove = (x, y) => { touch.x = clamp(x, -1, 1); touch.y = clamp(y, -1, 1); };
  const touchReset = () => { touch.x = 0; touch.y = 0; };

  return {
    scene, state, pos, update, enter, setActive, interact, onMouseMove,
    setTouchMode, touchMove, touchReset,
    spots: SPOTS, holoSpin, holoGuns, get floorY() { return pos.y; },
    get yaw() { return state.yaw; },
  };
}
