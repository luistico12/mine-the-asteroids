import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Walkable inside of space station NA-1. Own scene, flat floor, artificial
// gravity. The compact hangar has a panorama window with a live view of the
// real asteroid, a holo table for the shipyard, the terminals along the walls,
// a small crew cabin and a ship engine room. Everything sits on one cozy deck:
// no gallery and no staircase.
// Local coordinates: x -10..10, z -8..11, floor at y = 0, window at -z.
// ---------------------------------------------------------------------------
export const ROOM = { x0: -10, x1: 10, z0: -8, z1: 11, h: 4.8 };
export const EYE = 1.62;
export const RADIUS = 0.36;
export const WALK = 4.6;
export const SPRINT = 6.6;
export const SPAWN = { x: 2.9, z: 1.5, yaw: 0.12 };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Compact panorama window on the front wall (-z).
export const WIN = { x0: -4.8, x1: 4.8, y0: 1.1, y1: 3.55 };
export const HOLO = { x: -2.7, z: -1.6 };
export const LANDER_SPOT = { x: 0, z: 5.4 };
// Small rooms along the left wall, each with an open doorway.
export const CABIN_DOOR = { z0: -4.7, z1: -3.5 };
export const ENGINE_DOOR = { z0: 5.9, z1: 7.1 };

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function screenTex(title, sub, accent) {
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

export function signTex(title, accent) {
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

export function stencilTex(text, color = 'rgba(28,32,40,0.78)') {
  return canvasTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = color; g.font = '900 190px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 8);
  });
}

export function hazardTex() {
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

export function holoGridTex() {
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

export function floorDecalTex() {
  return canvasTex(1000, 950, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const X = (x) => ((x - ROOM.x0) / (ROOM.x1 - ROOM.x0)) * w;
    const Y = (z) => ((z - ROOM.z0) / (ROOM.z1 - ROOM.z0)) * h;
    const S = w / (ROOM.x1 - ROOM.x0); // px per metre

    // outer safety lane
    g.strokeStyle = 'rgba(236,192,64,0.5)'; g.lineWidth = 5; g.setLineDash([24, 16]);
    g.strokeRect(X(-9.2), Y(-7.2), X(9.2) - X(-9.2), Y(10.2) - Y(-7.2));
    g.setLineDash([]);

    // lander pad: hazard ring + orange ring + dashed inner circle
    const lx = X(LANDER_SPOT.x), ly = Y(LANDER_SPOT.z);
    for (let i = 0; i < 56; i++) {
      g.beginPath(); g.moveTo(lx, ly);
      g.arc(lx, ly, 4.18 * S, (i / 56) * Math.PI * 2, ((i + 0.5) / 56) * Math.PI * 2);
      g.closePath();
      g.fillStyle = i % 2 ? '#e8b320' : '#1b1d22'; g.globalAlpha = 0.82; g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#3c424b'; g.beginPath(); g.arc(lx, ly, 3.78 * S, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(226,102,42,0.85)'; g.lineWidth = 7;
    g.beginPath(); g.arc(lx, ly, 3.68 * S, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(95,208,255,0.45)'; g.lineWidth = 3; g.setLineDash([14, 12]);
    g.beginPath(); g.arc(lx, ly, 3.28 * S, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);

    // holo table ring
    const hx = X(HOLO.x), hy = Y(HOLO.z);
    g.strokeStyle = 'rgba(95,208,255,0.7)'; g.lineWidth = 5;
    g.beginPath(); g.arc(hx, hy, 2.42 * S, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,177,74,0.7)'; g.lineWidth = 4;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(hx, hy, 2.62 * S, i * Math.PI / 2 + 0.25, i * Math.PI / 2 + 1.15); g.stroke(); }
    g.fillStyle = 'rgba(143,212,242,0.7)'; g.font = `700 ${Math.round(S * 0.3)}px sans-serif`;
    g.textAlign = 'center'; g.fillText('HOLO-TISCH', hx, hy + 3.15 * S);

    // walkway arrows from the lander toward the panorama window
    const ax = X(1.9);
    for (const z of [0.3, -2.3, -4.7, -6.1]) {
      const ay = Y(z);
      g.fillStyle = 'rgba(236,192,64,0.5)';
      g.beginPath();
      g.moveTo(ax, ay - 0.66 * S); g.lineTo(ax + 0.4 * S, ay - 0.08 * S); g.lineTo(ax + 0.15 * S, ay - 0.08 * S);
      g.lineTo(ax + 0.15 * S, ay + 0.58 * S); g.lineTo(ax - 0.15 * S, ay + 0.58 * S); g.lineTo(ax - 0.15 * S, ay - 0.08 * S);
      g.lineTo(ax - 0.4 * S, ay - 0.08 * S); g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(143,212,242,0.66)'; g.font = `800 ${Math.round(S * 0.3)}px sans-serif`;
    g.textAlign = 'center'; g.fillText('PANORAMA · ASTEROID', ax, Y(-7.35));

    // room labels
    g.fillStyle = 'rgba(255,177,74,0.72)'; g.font = `800 ${Math.round(S * 0.26)}px sans-serif`;
    g.fillText('SCHLAFKABINE', X(-5.05), Y(-4.1));
    g.fillStyle = 'rgba(143,212,242,0.68)';
    g.fillText('MASCHINENRAUM', X(-4.95), Y(6.5));
    // floor lettering
    g.fillStyle = 'rgba(190,200,210,0.2)'; g.font = `900 ${Math.round(S * 0.95)}px sans-serif`;
    g.textAlign = 'left'; g.fillText('HANGAR A', X(4.2), Y(2.2));

    // corner hazard blocks
    g.fillStyle = 'rgba(232,179,32,0.5)';
    for (const [cx, cz] of [[-9.35, -7.35], [9.35, -7.35], [-9.35, 10.35], [9.35, 10.35]]) {
      g.fillRect(X(cx) - 0.4 * S, Y(cz) - 0.4 * S, 0.8 * S, 0.8 * S);
    }
  });
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function fmtSpace(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
