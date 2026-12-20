import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Walkable inside of space station NA-1. Own scene, flat floor, artificial
// gravity. The compact hangar has a panorama window with a live view of the
// real asteroid, a holo table for the shipyard, the terminals along the walls,
// a small crew cabin and two lounge corners. Everything sits on one cozy deck:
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
// Freestanding holo terminal for the shipyard: open floor left of centre,
// clear on all sides so it can be walked around and used from every direction.
export const HOLO = { x: -4.4, z: 0.9 };
export const LANDER_SPOT = { x: 0, z: 6.9 };
// Small crew cabin along the left wall with an open doorway.
export const CABIN_DOOR = { z0: -4.7, z1: -3.5 };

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

// Single subtle landing ring under the hangar lander. All other floor
// markings (arrows, lanes, lettering, warning blocks) were removed.
export function floorDecalTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    g.strokeStyle = 'rgba(226,102,42,0.8)'; g.lineWidth = 9;
    g.beginPath(); g.arc(cx, cy, 228, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(95,208,255,0.42)'; g.lineWidth = 3; g.setLineDash([20, 16]);
    g.beginPath(); g.arc(cx, cy, 202, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(255,177,74,0.75)'; g.lineWidth = 7;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g.beginPath(); g.arc(cx, cy, 240, a - 0.13, a + 0.13); g.stroke();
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
