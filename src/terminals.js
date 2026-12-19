import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { earthDrift, ORBIT_START_THETA } from './orbit.js';

// ---------------------------------------------------------------------------
// The four wall terminals of the station hangar. Every terminal is a unique
// little booth: its own wall bay, panelling, conduits, props and screen.
// Local space of a booth: +z points into the room, the wall sits at z = -0.85.
// ---------------------------------------------------------------------------
import { FONT_B, BACKDROP_W, BACKDROP_H, signTex, panelScreen, bayTex, TRADE_EARTH, drawTradeBackdrop, canvasTex, pegboardTex, alcoveTex, landerStatusTex } from './terminals-tex.js';
export { signTex, TRADE_EARTH, drawTradeBackdrop } from './terminals-tex.js';

export function buildTerminals(ctx) {
  const { scene, addCol, M, hazardMat } = ctx;
  const rect = (hex, rough = 0.46, metal = 0.3, emissive = 0x000000, ei = 0) =>
    new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, emissive, emissiveIntensity: ei });
  const m = {
    dark: M.matDark, hull: M.matHull, hullDim: M.matHullDim, steel: M.matSteel, orange: M.matOrange,
    glassClear: M.matGlassClear, cyan: M.matCyan, red: M.matRed,
    mint: rect(0x8fe6a9, 0.42, 0.25, 0x153524, 0.7),
    lilac: rect(0xcdb8ff, 0.4, 0.25, 0x241a3d, 0.7),
    warmOrange: rect(0xffb14a, 0.44, 0.25, 0x3a2200, 0.6),
    rubber: rect(0x191b20, 0.85, 0.1),
    suit: rect(0xe9e4d8, 0.56, 0.18),
    suitShade: rect(0xb8b2a4, 0.6, 0.22),
    visor: new THREE.MeshStandardMaterial({ color: 0x1a1440, roughness: 0.12, metalness: 0.7, emissive: 0x7f6bff, emissiveIntensity: 0.9 }),
  };
  const glow = (hex, opacity = 1) => new THREE.MeshBasicMaterial({ color: hex, transparent: opacity < 1, opacity, toneMapped: false });
  const basic = (tex, opts = {}) => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, ...opts });

  // local mesh helpers ------------------------------------------------------
  const lbox = (g, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
  };
  const lrbox = (g, w, h, d, r, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45)), mat);
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
  };
  const lcyl = (g, rt, rb, h, seg, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
  };
  const ltor = (g, R, tube, mat, x, y, z, rx = Math.PI / 2, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 10, 36), mat);
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
  };
  const lplane = (g, w, h, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o;
  };
  const lpipe = (g, x0, y0, z0, x1, y1, z1, r, mat, seg = 10) => {
    const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1);
    const len = a.distanceTo(b);
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(o); return o;
  };

  // shared booth shell: patterned back wall, kick plate, pillars, cornice -----
  const booth = (g, kind, accentMat, accentHex, W, h = 4.7) => {
    const wallMat = basic(bayTex(kind, accentHex));
    lplane(g, W, h, wallMat, 0, h / 2, -0.79);
    lrbox(g, W + 0.2, 0.24, 0.24, 0.06, m.dark, 0, h - 0.1, -0.7);
    lrbox(g, W + 0.1, 0.96, 0.18, 0.05, m.dark, 0, 0.48, -0.68);
    lrbox(g, W + 0.06, 0.1, 0.2, 0.04, accentMat, 0, 1.0, -0.66);
    for (const sx of [-1, 1]) {
      lrbox(g, 0.2, h, 0.26, 0.06, m.dark, sx * (W / 2 - 0.06), h / 2, -0.64);
      lbox(g, 0.045, 2.9, 0.05, glow(accentHex), sx * (W / 2 - 0.24), 2.4, -0.7);
      lrbox(g, 0.24, 0.5, 0.3, 0.06, accentMat, sx * (W / 2 - 0.06), 1.24, -0.62);
    }
    // small ceiling spot lamps on the cornice
    for (const sx of [-1, 1]) {
      lbox(g, 0.34, 0.1, 0.16, m.dark, sx * W * 0.28, h - 0.26, -0.56);
      lbox(g, 0.26, 0.03, 0.1, glow(accentHex), sx * W * 0.28, h - 0.32, -0.56);
    }
  };

  // console core: pedestal + tilted screen with custom UI --------------------
  const makeConsole = (g, { kind, accent, accentMat, titleTex, wide = 2.0, screenY = 1.4, z = 0.5, pedMat = m.dark, signY = 3.56 }) => {
    const pw = wide;
    lrbox(g, pw, 0.88, 0.66, 0.12, pedMat, 0, 0.44, z);
    lrbox(g, pw + 0.08, 0.16, 0.72, 0.06, accentMat, 0, 0.88, z);
    lbox(g, pw * 0.82, 0.05, 0.03, glow(accent), 0, 0.76, z + 0.335);
    // front service hatch + vents
    lrbox(g, pw * 0.5, 0.4, 0.05, 0.03, m.hullDim, 0, 0.4, z + 0.33);
    lbox(g, pw * 0.36, 0.04, 0.04, m.dark, 0, 0.46, z + 0.36);
    lbox(g, pw * 0.36, 0.04, 0.04, m.dark, 0, 0.36, z + 0.36);
    lbox(g, pw - 0.16, 0.06, 0.04, m.steel, 0, 0.11, z + 0.34);
    // screen housing + screen
    lrbox(g, 1.72, 1.04, 0.1, 0.05, m.dark, 0, screenY, z + 0.04, -0.52);
    lplane(g, 1.6, 0.9, basic(panelScreen(kind, accent)), 0, screenY + 0.005, z + 0.1, -0.52);
    lbox(g, 1.8, 0.07, 0.2, m.dark, 0, screenY + 0.5, z - 0.02, -0.52);
    lbox(g, 1.5, 0.035, 0.03, glow(accent), 0, screenY + 0.53, z + 0.11, -0.52);
    // accent status LEDs on the screen frame
    for (let i = 0; i < 3; i++) lbox(g, 0.07, 0.04, 0.03, glow(i === 0 ? 0xffb14a : accent), -0.72 + i * 0.12, screenY - 0.5, z + 0.14, -0.52);
    // wall name plate above the screen
    const sign = signTex(titleTex[0], titleTex[1], accent, titleTex[2]);
    lrbox(g, 3.2, 0.66, 0.1, 0.05, m.dark, 0, signY, -0.67);
    lplane(g, 3.06, 0.575, basic(sign), 0, signY, -0.615);
    lbox(g, 3.2, 0.06, 0.06, accentMat, 0, signY - 0.34, -0.62);
    return { pw };
  };

  // =========================================================================
  // 1. HANDELSTERMINAL (back wall, cyan) – with the orbit window to Earth
  // =========================================================================
  const TRADE_WIN = { w: 2.56, h: 1.15, y: 2.67, z: -0.702 };
  const tradeBackdrop = {
    canvas: document.createElement('canvas'), ctx: null, tex: null, mat: null,
  };
  tradeBackdrop.canvas.width = BACKDROP_W; tradeBackdrop.canvas.height = BACKDROP_H;
  tradeBackdrop.ctx = tradeBackdrop.canvas.getContext('2d');
  tradeBackdrop.tex = new THREE.CanvasTexture(tradeBackdrop.canvas);
  tradeBackdrop.tex.colorSpace = THREE.SRGBColorSpace;
  tradeBackdrop.tex.anisotropy = 4;
  drawTradeBackdrop(tradeBackdrop.ctx, BACKDROP_W, BACKDROP_H, { x: 0, y: 0 });
  tradeBackdrop.mat = new THREE.MeshBasicMaterial({ map: tradeBackdrop.tex, toneMapped: false });
  const handel = new THREE.Group();
  handel.position.set(6.2, 0, 9.95); handel.rotation.y = Math.PI;
  scene.add(handel);
  {
    const W = 4.2, accent = '#5fd0ff';
    booth(handel, 'handel', m.cyan, accent, W);
    makeConsole(handel, {
      kind: 'handel', accent, accentMat: m.cyan, z: 0.5, wide: 3.1, signY: 3.72,
      titleTex: ['HANDELSTERMINAL', 'FRACHT · VERKAUF · KURS ERDE', 'rocket'],
    });
    // --- orbit window above the desk ---
    const winW = TRADE_WIN.w, winH = TRADE_WIN.h, winY = TRADE_WIN.y, winZ = TRADE_WIN.z;
    lrbox(handel, winW + 0.24, winH + 0.24, 0.1, 0.05, m.dark, 0, winY, -0.76);
    lplane(handel, winW, winH, tradeBackdrop.mat, 0, winY, winZ);
    // frame bars + orange inner trim + mullions
    for (const [bw, bh, bx, by] of [[winW + 0.3, 0.12, 0, winY + winH / 2 + 0.06], [winW + 0.3, 0.12, 0, winY - winH / 2 - 0.06], [0.12, winH + 0.24, -winW / 2 - 0.06, winY], [0.12, winH + 0.24, winW / 2 + 0.06, winY]]) {
      lrbox(handel, bw, bh, 0.16, 0.04, m.dark, bx, by, -0.69);
    }
    lbox(handel, winW, 0.04, 0.05, m.orange, 0, winY + winH / 2 - 0.04, -0.655);
    lbox(handel, winW, 0.04, 0.05, m.orange, 0, winY - winH / 2 + 0.04, -0.655);
    lbox(handel, 0.05, winH - 0.06, 0.05, m.orange, -winW / 2 + 0.04, winY, -0.655);
    lbox(handel, 0.05, winH - 0.06, 0.05, m.orange, winW / 2 - 0.04, winY, -0.655);
    lbox(handel, 0.05, winH, 0.08, m.dark, -winW / 6, winY, -0.66);
    lbox(handel, 0.05, winH, 0.08, m.dark, winW / 6, winY, -0.66);
    // glass
    lplane(handel, winW, winH, m.glassClear, 0, winY, -0.63);
    // launch pad rail inside the window (bottom-left)
    const padX = -1.0, padY = 2.2;
    lrbox(handel, 0.5, 0.08, 0.12, 0.03, m.dark, padX, padY - 0.02, -0.6);
    lbox(handel, 0.44, 0.025, 0.06, glow(0xffb14a), padX, padY + 0.03, -0.56);
    for (const sx of [-0.2, 0.2]) lbox(handel, 0.04, 0.16, 0.05, m.steel, padX + sx, padY + 0.06, -0.6);
    // mini trade rocket (flies across the window to Earth)
    const mini = new THREE.Group();
    lcyl(mini, 0.036, 0.042, 0.2, 14, m.hull, 0, 0.0, 0);
    lcyl(mini, 0.0, 0.04, 0.11, 14, m.orange, 0, 0.155, 0);
    lcyl(mini, 0.044, 0.044, 0.045, 14, m.orange, 0, 0.02, 0);
    lcyl(mini, 0.03, 0.02, 0.05, 12, m.dark, 0, -0.12, 0);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const fin = lbox(mini, 0.012, 0.09, 0.05, m.orange, Math.cos(a) * 0.055, -0.075, Math.sin(a) * 0.055);
      fin.rotation.y = -a;
    }
    lbox(mini, 0.03, 0.03, 0.03, glow(0x8fe6ff), 0, 0.035, 0.036);
    const miniFlame = new THREE.Sprite(new THREE.SpriteMaterial({
      map: ctx.glowMap, color: 0xffb060, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    miniFlame.position.set(0, -0.22, 0); miniFlame.scale.set(0.3, 0.3, 1); miniFlame.visible = false;
    mini.add(miniFlame);
    mini.position.set(padX, padY + 0.21, -0.58);
    mini.rotation.z = -0.82;
    handel.add(mini);
    const padLight = new THREE.PointLight(0xffb060, 0, 3.2, 2);
    padLight.position.set(padX, padY + 0.25, -0.35);
    handel.add(padLight);
    // desk gadgets: scanner pad, card reader, scale, rocket figurine
    lrbox(handel, 0.56, 0.07, 0.46, 0.03, m.dark, -1.16, 1.04, 0.46);
    lbox(handel, 0.44, 0.03, 0.34, glow(0x5fd0ff, 0.85), -1.16, 1.085, 0.46);
    lrbox(handel, 0.36, 0.2, 0.2, 0.05, m.dark, 1.14, 1.1, 0.46, -0.3);
    lbox(handel, 0.26, 0.1, 0.02, glow(0x8fe6ff), 1.14, 1.15, 0.57, -0.3);
    for (let i = 0; i < 3; i++) lbox(handel, 0.06, 0.03, 0.04, glow(i === 0 ? 0xffb14a : 0x5fd0ff), 0.98 + i * 0.1, 1.02, 0.62);
    // cargo crates at the right end of the counter
    for (let i = 0; i < 2; i++) {
      lrbox(handel, 0.5, 0.44, 0.46, 0.06, i ? m.hullDim : m.hull, 1.66, 1.2 + i * 0.46, 0.32, 0, 0.1 * i);
      lbox(handel, 0.52, 0.07, 0.48, i ? m.hull : m.orange, 1.66, 1.2 + i * 0.46, 0.32, 0, 0.1 * i);
    }
    // small rocket figurine on the left
    lcyl(handel, 0.045, 0.055, 0.2, 12, m.hull, 0, 1.2, 0, 0, 0, 0.14);
    lcyl(handel, 0, 0.045, 0.1, 12, m.orange, -0.014, 1.35, 0, 0, 0, 0.14);
    // ceiling conduits
    lpipe(handel, -1.7, 4.45, -0.6, -1.7, 3.1, -0.72, 0.05, m.steel);
    lpipe(handel, -1.7, 3.1, -0.72, -0.9, 3.1, -0.72, 0.05, m.steel);
    lpipe(handel, 1.7, 4.45, -0.66, 1.7, 3.05, -0.66, 0.04, m.orange);
    lpipe(handel, 1.6, 4.45, -0.66, 1.6, 4.0, -0.66, 0.055, m.orange);
  }
  addCol(4.05, 8.35, 9.08, 10.6);

  // window animation state
  const trade = {
    rocket: null, flying: false, t: 0, dur: 6.4, padLight: null, flame: null,
    driftKey: 'init', target: new THREE.Vector3(0.34, 2.58, -0.56),
  };
  {
    // find the mini rocket + light again deterministically
    let mini = null, flame = null, light = null;
    handel.traverse((o) => {
      if (o.isSprite && !flame) flame = o;
      if (o.isPointLight && o.color.getHex() === 0xffb060) light = o;
    });
    mini = flame && flame.parent;
    trade.rocket = mini; trade.flame = flame; trade.padLight = light;
  }
  const TRADE_A = new THREE.Vector3(-1.0, 2.41, -0.58);
  const TRADE_C = new THREE.Vector3(-0.35, 2.52, -0.57);
  // Earth's current spot in the orbit window -> aim point of the next rocket
  const updateTradeTarget = (drift) => {
    const { w, h, y } = TRADE_WIN;
    const ex = BACKDROP_W * TRADE_EARTH.fx + drift.x * BACKDROP_W * TRADE_EARTH.ax;
    const ey = BACKDROP_H * TRADE_EARTH.fy + drift.y * BACKDROP_H * TRADE_EARTH.ay;
    const er = BACKDROP_H * TRADE_EARTH.fr;
    trade.target.set(
      ((ex - er * 0.72) / BACKDROP_W - 0.5) * w,
      y + (5 - (ey + er * 0.55) / BACKDROP_H) * h,
      -0.56
    );
  };
  updateTradeTarget({ x: 0, y: 0 });

  // =========================================================================
  // 2. LANDER-SERVICE (right wall, back, mint)
  // =========================================================================
  const landerT = new THREE.Group();
  landerT.position.set(8.95, 0, 4.4); landerT.rotation.y = -Math.PI / 2;
  scene.add(landerT);
  {
    const W = 4.1, accent = '#8fe6a9';
    booth(landerT, 'lander', m.mint, accent, W);
    makeConsole(landerT, {
      kind: 'lander', accent, accentMat: m.mint, z: 0.5, wide: 2.1,
      titleTex: ['LANDER-SERVICE', 'FRACHTRAUM · UMBAU · SICHERUNG', 'crate'],
    });
    // cargo rack left of the console with three pods
    lrbox(landerT, 0.92, 2.5, 0.34, 0.06, m.dark, -1.52, 1.42, -0.56);
    lbox(landerT, 0.84, 0.05, 0.38, m.mint, -1.52, 2.68, -0.56);
    for (let i = 0; i < 3; i++) {
      const y = 0.6 + i * 0.72;
      lbox(landerT, 0.84, 0.05, 0.4, m.steel, -1.52, y - 0.31, -0.52);
      lrbox(landerT, 0.64, 0.52, 0.46, 0.07, i === 1 ? m.mint : (i === 0 ? m.hull : m.hullDim), -1.52, y - 0.02, -0.42);
      lbox(landerT, 0.66, 0.08, 0.48, i === 1 ? m.hull : m.orange, -1.52, y - 0.02, -0.42);
      lbox(landerT, 0.1, 0.2, 0.03, glow(i === 2 ? 0xffb14a : 0x8fe6a9), -1.52, y + 0.04, -0.18);
    }
    // status board right of the console
    lrbox(landerT, 0.98, 1.26, 0.1, 0.05, m.dark, 1.5, 2.02, -0.66);
    lplane(landerT, 0.86, 1.14, basic(landerStatusTex()), 1.5, 2.02, -0.6);
    // overhead gantry + hazard beam + beacons
    lrbox(landerT, 3.5, 0.16, 0.22, 0.05, m.dark, 0, 3.26, -0.5);
    lbox(landerT, 3.44, 0.07, 0.24, hazardMat, 0, 3.26, -0.5);
    for (const sx of [-1.35, 1.35]) {
      lcyl(landerT, 0.09, 0.11, 0.1, 12, m.dark, sx, 3.14, -0.5);
      lcyl(landerT, 0.06, 0.06, 0.04, 12, glow(0xffb14a), sx, 3.08, -0.5);
    }
    // hoist cable + small hanging cargo pod at the gantry end
    lpipe(landerT, 1.2, 3.2, -0.5, 1.2, 2.72, -0.5, 0.018, m.steel, 6);
    lrbox(landerT, 0.34, 0.3, 0.3, 0.05, m.mint, 1.2, 2.56, -0.5);
    lbox(landerT, 0.36, 0.06, 0.32, m.dark, 1.2, 2.56, -0.5);
    // equipment case + hazard mat on the floor
    lrbox(landerT, 0.72, 0.52, 0.5, 0.07, m.hullDim, 1.56, 0.26, 0.1);
    lbox(landerT, 0.74, 0.07, 0.52, m.mint, 1.56, 0.42, 0.1);
    lbox(landerT, 2.3, 0.02, 0.42, hazardMat, 0, 0.03, 1.12);
    // console props: scale platform with a crate + lever
    lrbox(landerT, 0.5, 0.06, 0.42, 0.03, m.dark, 1.12, 1.04, 0.46);
    lrbox(landerT, 0.3, 0.26, 0.28, 0.05, m.hull, 1.12, 1.2, 0.46);
    lbox(landerT, 0.32, 0.05, 0.3, m.orange, 1.12, 1.2, 0.46);
    lbox(landerT, 0.26, 0.05, 0.18, glow(0x8fe6a9), 1.12, 1.075, 0.47);
    lrbox(landerT, 0.16, 0.3, 0.22, 0.04, m.dark, -1.16, 1.1, 0.46);
    lcyl(landerT, 0.025, 0.025, 0.34, 8, m.steel, -1.16, 1.3, 0.46, 0, 0, 0.35);
    lcyl(landerT, 0.055, 0.055, 0.07, 12, m.orange, -1.215, 1.46, 0.46, 0, 0, 0.35);
    // conduits
    lpipe(landerT, -1.85, 4.42, -0.62, -1.85, 3.35, -0.62, 0.055, m.steel);
    lpipe(landerT, -1.85, 3.35, -0.62, -1.2, 3.35, -0.62, 0.055, m.steel);
    lpipe(landerT, 1.88, 4.42, -0.66, 1.88, 3.3, -0.66, 0.045, m.mint);
  }
  addCol(8.08, 10, 2.26, 6.54);

  // =========================================================================
  // 3. WERKSTATT (left wall, middle, orange)
  // =========================================================================
  const werk = new THREE.Group();
  werk.position.set(-8.95, 0, 0.3); werk.rotation.y = Math.PI / 2;
  scene.add(werk);
  {
    const W = 4.2, accent = '#ffb14a';
    booth(werk, 'werkzeuge', m.warmOrange, accent, W);
    makeConsole(werk, {
      kind: 'werkzeuge', accent, accentMat: m.warmOrange, z: 0.5, wide: 2.2,
      titleTex: ['WERKSTATT', 'WERKZEUGE · BOHRER · UPGRADES', 'tools'],
    });
    // pegboard + hanging tools
    lbox(werk, 2.66, 1.42, 0.06, m.dark, 0, 2.36, -0.74);
    lplane(werk, 2.52, 1.3, basic(pegboardTex()), 0, 2.36, -0.705);
    // wrench
    lbox(werk, 0.075, 0.72, 0.05, m.steel, -0.92, 2.32, -0.66, 0, 0, 0.22);
    lrbox(werk, 0.24, 0.14, 0.07, 0.04, m.steel, -1.0, 2.66, -0.66, 0, 0, 0.22);
    lbox(werk, 0.1, 0.12, 0.08, m.dark, -0.99, 2.68, -0.63, 0, 0, 0.22);
    lrbox(werk, 0.18, 0.12, 0.07, 0.04, m.steel, -0.84, 1.97, -0.66, 0, 0, 0.22);
    // hammer
    lbox(werk, 0.07, 0.74, 0.05, m.rubber, -0.38, 2.28, -0.66);
    lrbox(werk, 0.4, 0.17, 0.12, 0.04, m.steel, -0.38, 2.62, -0.66);
    lbox(werk, 0.12, 0.19, 0.13, m.warmOrange, -0.38, 2.62, -0.66);
    // drill
    lrbox(werk, 0.34, 0.22, 0.14, 0.06, m.warmOrange, 0.16, 2.46, -0.64);
    lrbox(werk, 0.1, 0.32, 0.1, 0.04, m.rubber, 0.06, 2.24, -0.63, 0, 0, 0.2);
    lcyl(werk, 0.045, 0.045, 0.26, 10, m.steel, 0.4, 2.46, -0.64, 0, 0, Math.PI / 2);
    lcyl(werk, 0.0, 0.045, 0.14, 10, m.dark, 0.6, 2.46, -0.64, 0, 0, -Math.PI / 2);
    // saw
    lrbox(werk, 0.58, 0.2, 0.04, 0.02, m.steel, 0.92, 2.5, -0.66, 0, 0, -0.18);
    lrbox(werk, 0.26, 0.24, 0.08, 0.05, m.warmOrange, 0.58, 2.55, -0.64, 0, 0, -0.18);
    // screwdrivers
    for (let i = 0; i < 3; i++) {
      const x = 0.78 + i * 0.2;
      lcyl(werk, 0.035, 0.035, 0.24, 10, i === 1 ? m.warmOrange : m.rubber, x, 2.14, -0.66);
      lcyl(werk, 0.014, 0.014, 0.28, 8, m.steel, x, 1.9, -0.66);
    }
    // coiled air hose on a hook
    for (const r of [0.16, 0.11]) ltor(werk, r, 0.03, m.rubber, -1.15, 1.95, -0.64, 0, 0, 0);
    // shelf unit left with cans + toolbox
    lrbox(werk, 0.66, 2.3, 0.3, 0.05, m.hullDim, -1.7, 1.2, -0.56);
    for (let i = 0; i < 3; i++) {
      lbox(werk, 0.6, 0.05, 0.32, m.dark, -1.7, 0.52 + i * 0.62, -0.54);
      lcyl(werk, 0.11, 0.11, 0.26, 12, i === 1 ? m.warmOrange : m.hull, -1.82, 0.68 + i * 0.62, -0.52);
      lcyl(werk, 0.09, 0.09, 0.22, 12, m.steel, -1.56, 0.66 + i * 0.62, -0.52);
      lcyl(werk, 0.1, 0.1, 0.08, 12, m.dark, -1.82, 0.85 + i * 0.62, -0.52);
    }
    lrbox(werk, 0.52, 0.26, 0.32, 0.06, m.red, -1.7, 1.52, -0.5);
    lbox(werk, 0.3, 0.05, 0.06, m.steel, -1.7, 1.68, -0.5);
    // vertical pipes + valve right of the sign
    lpipe(werk, 1.76, 0.9, -0.62, 1.76, 4.45, -0.62, 0.06, m.steel, 10);
    lpipe(werk, 1.6, 4.2, -0.62, 1.6, 4.45, -0.62, 0.045, m.warmOrange, 10);
    ltor(werk, 0.13, 0.03, m.red, 1.76, 2.9, -0.58, 0, 0, 0);
    lbox(werk, 0.3, 0.3, 0.12, m.dark, 1.76, 1.3, -0.62);
    lbox(werk, 0.2, 0.06, 0.04, glow(0xffb14a), 1.76, 1.36, -0.55);
    // hanging industrial lamp over the desk
    lpipe(werk, 0.95, 4.7, 0.05, 0.95, 3.55, 0.05, 0.02, m.dark, 6);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.3, 20, 1, true), m.orange);
    shade.position.set(0.95, 3.45, 0.05); werk.add(shade);
    lcyl(werk, 0.1, 0.1, 0.06, 14, glow(0xffe2b0), 0.95, 3.32, 0.05);
    const lamp = new THREE.PointLight(0xffc98a, 3.2, 4.5, 2);
    lamp.position.set(0.95, 3.2, 0.2); werk.add(lamp);
    // console props: vise + blueprint + tool rack + button
    lrbox(werk, 0.42, 0.2, 0.36, 0.04, m.steel, -1.12, 1.14, 0.44);
    lrbox(werk, 0.16, 0.3, 0.2, 0.04, m.dark, -1.26, 1.34, 0.44);
    lrbox(werk, 0.08, 0.2, 0.3, 0.03, m.steel, -1.08, 1.32, 0.38);
    lcyl(werk, 0.03, 0.03, 0.34, 8, m.steel, -1.12, 1.1, 0.64, Math.PI / 2, 0, 0);
    lcyl(werk, 0.03, 0.03, 0.24, 8, m.red, -1.12, 1.1, 0.7, 0, 0, 0);
    const bpTex = canvasTex(256, 180, (g, w, h) => {
      g.fillStyle = '#12324c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(150,220,255,0.75)'; g.lineWidth = 2;
      g.strokeRect(10, 10, w - 20, h - 20);
      g.strokeStyle = 'rgba(180,235,255,0.9)'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(70, 90, 34, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(70, 90, 14, 0, Math.PI * 2); g.stroke();
      g.moveTo(70, 40); g.lineTo(70, 56); g.moveTo(70, 124); g.lineTo(70, 140); g.moveTo(20, 90); g.lineTo(36, 90); g.moveTo(104, 90); g.lineTo(120, 90); g.stroke();
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(140, 50 + i * 18); g.lineTo(230 - (i % 2) * 30, 50 + i * 18); g.stroke(); }
      g.fillStyle = 'rgba(255,177,74,0.9)'; g.font = `700 14px ${FONT_B}`; g.fillText('W-07 BOHRKOPF', 138, 158);
    });
    lplane(werk, 0.44, 0.31, basic(bpTex), -0.82, 1.02, 0.44, -Math.PI / 2 + 0.0, 0, 0);
    lrbox(werk, 0.3, 0.14, 0.2, 0.04, m.dark, 1.14, 1.06, 0.46);
    lcyl(werk, 0.09, 0.09, 0.08, 12, m.warmOrange, 1.14, 1.17, 0.46);
    for (let i = 0; i < 2; i++) {
      lcyl(werk, 0.022, 0.022, 0.4, 8, m.steel, 0.94 + i * 0.1, 1.12, 0.5, 0.35, 0, 0);
    }
  }
  addCol(-10, -8.08, -1.9, 2.5);

  // =========================================================================
  // 4. ANZUG (right wall, front, lilac)
  // =========================================================================
  const anzug = new THREE.Group();
  anzug.position.set(8.95, 0, -2.8); anzug.rotation.y = -Math.PI / 2;
  scene.add(anzug);
  {
    const W = 4.3, accent = '#cdb8ff';
    booth(anzug, 'anzug', m.lilac, accent, W);
    makeConsole(anzug, {
      kind: 'anzug', accent, accentMat: m.lilac, z: 0.5, wide: 2.0, pedMat: m.hullDim,
      titleTex: ['ANZUG', 'TANK · JETPACK · MODULE', 'helmet'],
    });
    // lit suit alcove behind the desk
    lplane(anzug, 1.9, 2.75, basic(alcoveTex()), 0, 1.92, -0.76);
    for (const sx of [-1, 1]) lrbox(anzug, 0.16, 2.8, 0.14, 0.05, m.lilac, sx * 0.98, 1.94, -0.72);
    lrbox(anzug, 2.12, 0.16, 0.14, 0.05, m.lilac, 0, 3.3, -0.72);
    // shared suit builder (used for the display suit and the locker silhouettes)
    const buildSuit = (parent, x, y, z, sc = 1) => {
      const s = new THREE.Group();
      s.position.set(x, y, z); s.scale.setScalar(sc);
      parent.add(s);
      lrbox(s, 0.66, 0.16, 0.56, 0.06, m.dark, 0, 0.08, 0);
      ltor(s, 0.42, 0.03, m.lilac, 0, 0.17, 0);
      for (const sx of [-1, 1]) {
        lrbox(s, 0.22, 0.82, 0.26, 0.08, m.suit, sx * 0.17, 0.62, 0);
        lrbox(s, 0.25, 0.18, 0.34, 0.06, m.dark, sx * 0.17, 0.19, 0.04);
        lbox(s, 0.24, 0.06, 0.28, m.orange, sx * 0.17, 0.42, 0);
        // arms with cuffs and gloves
        lrbox(s, 0.2, 0.72, 0.24, 0.08, m.suit, sx * 0.46, 1.42, 0, 0, 0, sx * -0.14);
        lrbox(s, 0.22, 0.08, 0.26, 0.03, m.orange, sx * 0.52, 1.12, 0);
        lrbox(s, 0.19, 0.2, 0.22, 0.07, m.dark, sx * 0.56, 0.98, 0.02);
      }
      lrbox(s, 0.66, 0.82, 0.4, 0.16, m.suit, 0, 1.42, 0);
      lrbox(s, 0.7, 0.16, 0.44, 0.06, m.orange, 0, 1.06, 0);
      lrbox(s, 0.28, 0.22, 0.06, 0.03, m.dark, 0, 1.5, 0.2);
      lbox(s, 0.16, 0.06, 0.02, glow(0x8fe6ff), 0, 1.54, 0.235);
      lcyl(s, 0.055, 0.055, 0.03, 12, glow(0xcdb8ff), -0.06, 1.44, 0.235, Math.PI / 2, 0, 0);
      // backpack + tanks
      lrbox(s, 0.5, 0.64, 0.24, 0.08, m.suitShade, 0, 1.48, -0.28);
      for (const sx of [-1, 1]) lcyl(s, 0.07, 0.07, 0.44, 12, m.steel, sx * 0.13, 1.52, -0.43);
      lbox(s, 0.1, 0.06, 0.06, glow(0xcdb8ff), 0, 1.78, -0.4);
      // neck ring + helmet + visor
      ltor(s, 0.17, 0.045, m.orange, 0, 1.9, 0, 0, 0, 0);
      lrbox(s, 0.46, 0.24, 0.3, 0.12, m.suitShade, 0, 1.9, -0.04);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 16), m.suit);
      helm.position.set(0, 2.16, 0); s.add(helm);
      const visor = new THREE.Mesh(new THREE.SphereGeometry(0.205, 20, 14), m.visor);
      visor.position.set(0, 2.17, 0.075); visor.scale.set(1, 0.74, 0.62); s.add(visor);
      ltor(s, 0.205, 0.02, m.dark, 0, 2.17, 0.03, Math.PI / 2, 0, 0);
      lcyl(s, 0.02, 0.02, 0.16, 8, m.steel, 0.22, 2.28, 0, 0, 0, -0.4);
      lcyl(s, 0.035, 0.035, 0.04, 10, glow(0x8fe6ff), 0.268, 2.34, 0, 0, 0, -0.4);
      return s;
    };
    buildSuit(anzug, 0, 0.22, -0.42, 1.0);
    // suit lockers flanking the alcove
    for (const sx of [-1, 1]) {
      const gx = sx * 1.62;
      lrbox(anzug, 0.78, 2.2, 0.36, 0.07, m.hull, gx, 1.34, -0.54);
      lrbox(anzug, 0.62, 1.34, 0.05, 0.03, m.glass, gx, 1.66, -0.34);
      lrbox(anzug, 0.8, 0.16, 0.4, 0.05, m.lilac, gx, 2.5, -0.54);
      lrbox(anzug, 0.6, 0.26, 0.05, 0.03, m.dark, gx, 0.86, -0.34);
      lbox(anzug, 0.16, 0.05, 0.03, glow(sx < 0 ? 0x8fe6ff : 0xcdb8ff), gx, 0.86, -0.31);
      lbox(anzug, 0.04, 0.22, 0.05, m.steel, gx - sx * 0.3, 1.5, -0.32);
      // small suit silhouette inside the frosted glass
      lrbox(anzug, 0.3, 0.56, 0.03, 0.06, m.lilac, gx, 1.76, -0.37);
      lrbox(anzug, 0.36, 0.26, 0.03, 0.08, m.suit, gx, 1.34, -0.37);
      lrbox(anzug, 0.22, 0.42, 0.03, 0.06, m.suit, gx, 2.1, -0.37);
      lcyl(anzug, 0.1, 0.1, 0.3, 12, m.hullDim, gx + sx * 0.24, 0.42, 0.06);
      lcyl(anzug, 0.06, 0.06, 0.2, 12, m.steel, gx - sx * 0.16, 0.36, 0.12);
    }
    // console props: O2 tank tube + helmet model
    lrbox(anzug, 0.24, 0.46, 0.24, 0.08, m.dark, -1.1, 1.26, 0.44);
    lcyl(anzug, 0.08, 0.08, 0.32, 14, glow(0x8fe6ff, 0.85), -1.1, 1.27, 0.44);
    lcyl(anzug, 0.1, 0.1, 0.06, 14, m.steel, -1.1, 1.47, 0.44);
    lcyl(anzug, 0.1, 0.1, 0.06, 14, m.steel, -1.1, 1.07, 0.44);
    const h2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), m.suit);
    h2.position.set(1.12, 1.22, 0.46); anzug.add(h2);
    const v2 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), m.visor);
    v2.position.set(1.12, 1.225, 0.51); v2.scale.set(1, 0.72, 0.6); anzug.add(v2);
    lcyl(anzug, 0.15, 0.17, 0.06, 16, m.dark, 1.12, 1.03, 0.46);
    // ceiling conduits + soft lilac lamp
    lpipe(anzug, -1.9, 4.42, -0.62, -1.9, 3.36, -0.62, 0.05, m.steel);
    lpipe(anzug, 1.9, 4.42, -0.66, 1.9, 3.36, -0.66, 0.04, m.lilac);
    const al = new THREE.PointLight(0xb9a4ff, 3.4, 6, 2);
    al.position.set(0, 2.9, 0.1); anzug.add(al);
  }
  addCol(8.08, 10, -5.05, -0.55);

  // =========================================================================
  // Animation: flight of the trade rocket inside the orbit window
  // =========================================================================
  const update = (dt, t, theta = ORBIT_START_THETA) => {
    // Earth drifts in the orbit window while NA-1 circles the asteroid; the
    // backdrop and the rocket's aim point are recalculated together.
    const drift = earthDrift(theta);
    const dk = `${drift.x.toFixed(2)}|${drift.y.toFixed(2)}`;
    if (dk !== trade.driftKey) {
      trade.driftKey = dk;
      drawTradeBackdrop(tradeBackdrop.ctx, BACKDROP_W, BACKDROP_H, drift);
      tradeBackdrop.tex.needsUpdate = true;
      updateTradeTarget(drift);
    }
    // window glass shimmer + pad light pulse
    if (trade.padLight) {
      const idle = 0.6 + 0.4 * Math.sin(t * 2.2);
      trade.padLight.intensity = trade.flying ? 7 + Math.sin(t * 38) * 2 : idle * 1.1;
    }
    if (!trade.rocket) return;
    if (trade.flying) {
      trade.t += dt;
      const s = Math.min(1, trade.t / trade.dur);
      const e = s * s * (3 - 2 * s);
      const u = 1 - e;
      const B = trade.target; // live aim point: follows Earth's drift
      const x = u * u * TRADE_A.x + 2 * u * e * TRADE_C.x + e * e * B.x;
      const y = u * u * TRADE_A.y + 2 * u * e * TRADE_C.y + e * e * B.y;
      const dx = 2 * u * (TRADE_C.x - TRADE_A.x) + 2 * e * (B.x - TRADE_C.x);
      const dy = 2 * u * (TRADE_C.y - TRADE_A.y) + 2 * e * (B.y - TRADE_C.y);
      trade.rocket.position.set(x, y, TRADE_A.z);
      trade.rocket.rotation.z = -Math.atan2(dx, dy);
      trade.rocket.scale.setScalar(1 - 0.8 * e);
      trade.rocket.visible = s < 0.94;
      if (trade.flame) {
        trade.flame.visible = s < 0.9;
        const fs = (0.24 + Math.random() * 0.14) * (1 - 0.5 * e);
        trade.flame.scale.set(fs, fs * 1.8, 1);
      }
      if (s >= 1) {
        trade.flying = false;
        trade.rocket.visible = true;
        trade.rocket.position.copy(TRADE_A);
        trade.rocket.rotation.z = -0.82;
        trade.rocket.scale.setScalar(1);
        if (trade.flame) trade.flame.visible = false;
      }
    } else if (trade.rocket) {
      trade.rocket.position.set(TRADE_A.x, TRADE_A.y + Math.sin(t * 1.6) * 0.006, TRADE_A.z);
      trade.rocket.rotation.z = -0.82 + Math.sin(t * 1.1) * 0.03;
    }
  };

  const launchTradeRocket = () => {
    trade.flying = true;
    trade.t = 0;
    if (trade.flame) trade.flame.visible = true;
    if (trade.rocket) trade.rocket.visible = true;
  };

  return { update, launchTradeRocket, get earthTarget() { return trade.target; } };
}
