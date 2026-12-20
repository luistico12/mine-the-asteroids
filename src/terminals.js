import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { earthDrift, ORBIT_START_THETA } from './orbit.js';

// ---------------------------------------------------------------------------
// The four wall terminals of the station hangar. Every terminal is a unique
// little booth: its own wall bay, panelling, conduits, props and screen.
// Local space of a booth: +z points into the room, the wall sits at z = -0.85.
// ---------------------------------------------------------------------------
import { BACKDROP_W, BACKDROP_H, signTex, panelScreen, bayTex, TRADE_EARTH, drawTradeBackdrop, lagerStatusTex } from './terminals-tex.js';
import { onEarthImage } from './earth-tex.js';
export { signTex, TRADE_EARTH, drawTradeBackdrop } from './terminals-tex.js';
import { buildWerkBooth } from './terminals-werk.js';
import { buildAnzugBooth } from './terminals-anzug.js';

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
    // cable tray under the cornice + ribs across the back wall
    lrbox(g, W - 0.4, 0.09, 0.12, 0.03, m.steel, 0, h - 0.42, -0.72);
    lbox(g, W - 0.5, 0.03, 0.13, accentMat, 0, h - 0.42, -0.715);
    for (const sx of [-0.34, 0, 0.34]) lbox(g, 0.08, 0.16, 0.05, m.dark, sx * W, h - 0.42, -0.66);
    // floor plinth + kick vents so the booth sits on the deck
    lrbox(g, W + 0.12, 0.1, 0.42, 0.03, m.dark, 0, 0.05, -0.58);
    lbox(g, W - 0.2, 0.025, 0.04, accentMat, 0, 0.09, -0.365);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) lbox(g, 0.3, 0.035, 0.03, m.steel, sx * (W / 2 - 0.42), 0.3 + i * 0.1, -0.6);
      // rivets along the pillars
      for (let i = 0; i < 6; i++) lbox(g, 0.05, 0.05, 0.04, m.steel, sx * (W / 2 - 0.06), 0.5 + i * 0.72, -0.5);
    }
  };

  // console core: pedestal + tilted screen with custom UI --------------------
  const makeConsole = (g, { kind, accent, accentMat, titleTex, wide = 2.0, screenY = 1.4, z = 0.5, pedMat = m.dark, signY = 3.56, x = 0, signX = 0 }) => {
    const cg = new THREE.Group();
    cg.position.x = x; g.add(cg);
    const pw = wide;
    // shaped pedestal: base plinth, body, chamfered shoulder, padded top
    lrbox(cg, pw + 0.1, 0.12, 0.76, 0.04, m.dark, 0, 0.06, z);
    lrbox(cg, pw, 0.8, 0.64, 0.1, pedMat, 0, 0.5, z);
    lrbox(cg, pw + 0.06, 0.16, 0.74, 0.06, accentMat, 0, 0.94, z);
    lrbox(cg, pw - 0.12, 0.05, 0.68, 0.02, m.hull, 0, 1.035, z);
    lbox(cg, pw * 0.84, 0.045, 0.03, glow(accent), 0, 0.84, z + 0.335);
    // recessed front service hatch with handle + vents + bolts
    lrbox(cg, pw * 0.56, 0.44, 0.06, 0.03, m.hullDim, 0, 0.42, z + 0.32);
    lbox(cg, pw * 0.2, 0.035, 0.04, m.steel, 0, 0.56, z + 0.355);
    for (let i = 0; i < 3; i++) lbox(cg, pw * 0.4, 0.035, 0.04, m.dark, 0, 0.42 - i * 0.08, z + 0.355);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) lcyl(cg, 0.028, 0.028, 0.03, 8, m.steel, sx * (pw * 0.31), 0.42 + sy * 0.19, z + 0.36, Math.PI / 2, 0, 0);
    // side vent grilles on the pedestal flanks
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) lbox(cg, 0.035, 0.03, 0.36, m.dark, sx * (pw / 2 + 0.005), 0.3 + i * 0.09, z);
      lbox(cg, 0.03, 0.4, 0.42, accentMat, sx * (pw / 2 + 0.006), 0.62, z);
    }
    // cable running down the pedestal to the floor
    lpipe(cg, pw * 0.32, 0.9, z + 0.3, pw * 0.38, 0.08, z + 0.34, 0.028, m.rubber, 8);
    // screen housing: outer shell, inner bezel with orange trim, glass screen
    lrbox(cg, 1.84, 1.14, 0.12, 0.06, m.dark, 0, screenY, z + 0.02, -0.52);
    lrbox(cg, 1.72, 1.02, 0.05, 0.03, m.steel, 0, screenY, z + 0.07, -0.52);
    lplane(cg, 1.58, 0.89, basic(panelScreen(kind, accent)), 0, screenY + 0.004, z + 0.103, -0.52);
    lbox(cg, 1.62, 0.035, 0.03, glow(accent), 0, screenY + 0.485, z + 0.1, -0.52);
    lbox(cg, 1.62, 0.035, 0.03, glow(accent), 0, screenY - 0.485, z + 0.1, -0.52);
    lbox(cg, 1.88, 0.08, 0.22, m.dark, 0, screenY + 0.54, z - 0.03, -0.52);
    lbox(cg, 1.5, 0.035, 0.03, glow(accent), 0, screenY + 0.58, z + 0.09, -0.52);
    // hooded glare shield over the screen
    lrbox(cg, 1.7, 0.06, 0.36, 0.02, m.dark, 0, screenY + 0.64, z + 0.16, 0.12);
    // status LEDs + small speaker grille under the screen
    for (let i = 0; i < 4; i++) lbox(cg, 0.07, 0.04, 0.03, glow(i === 0 ? 0xffb14a : accent), -0.24 + i * 0.12, screenY - 0.56, z + 0.13, -0.52);
    for (let i = 0; i < 5; i++) lbox(cg, 0.02, 0.07, 0.03, m.dark, 0.36 + i * 0.05, screenY - 0.56, z + 0.13, -0.52);
    // keypad strip on the desk top
    lrbox(cg, pw * 0.42, 0.04, 0.16, 0.015, m.dark, -pw * 0.22, 1.075, z + 0.12);
    for (let i = 0; i < 6; i++) lbox(cg, 0.055, 0.025, 0.05, i === 0 ? glow(0xffb14a) : (i === 1 ? glow(accent) : m.steel), -pw * 0.22 - 0.15 + i * 0.06, 1.1, z + 0.12);
    // wall name plate above the screen (kept centred on the booth wall)
    const sign = signTex(titleTex[0], titleTex[1], accent, titleTex[2]);
    lrbox(g, 3.2, 0.66, 0.1, 0.05, m.dark, signX, signY, -0.67);
    lplane(g, 3.06, 0.575, basic(sign), signX, signY, -0.615);
    lbox(g, 3.2, 0.06, 0.06, accentMat, signX, signY - 0.34, -0.62);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) lcyl(g, 0.035, 0.035, 0.03, 8, m.steel, signX + sx * 1.52, signY + sy * 0.26, -0.61, Math.PI / 2, 0, 0);
    return { pw, group: cg, x };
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
  // Earth comes from the bundled PNG; repaint the window once it has loaded.
  onEarthImage(() => {
    drawTradeBackdrop(tradeBackdrop.ctx, BACKDROP_W, BACKDROP_H, { x: 0, y: 0 });
    tradeBackdrop.tex.needsUpdate = true;
  });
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
      y + (0.5 - (ey + er * 0.55) / BACKDROP_H) * h,
      -0.56
    );
  };
  updateTradeTarget({ x: 0, y: 0 });

  // =========================================================================
  // 2. LAGERTERMINAL (left wall, middle, mint) – ship storage & tanks
  // =========================================================================
  const landerT = new THREE.Group();
  landerT.position.set(-8.95, 0, 0.3); landerT.rotation.y = Math.PI / 2;
  scene.add(landerT);
  {
    const W = 4.1, accent = '#8fe6a9';
    booth(landerT, 'lander', m.mint, accent, W);
    makeConsole(landerT, {
      kind: 'lander', accent, accentMat: m.mint, z: 0.5, wide: 2.1,
      titleTex: ['LAGERTERMINAL', 'SCHIFFSLAGER · TANKS · SICHERUNG', 'crate'],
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
    lplane(landerT, 0.86, 1.14, basic(lagerStatusTex()), 1.5, 2.02, -0.6);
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
    // equipment case beside the console (the deck stays clean)
    lrbox(landerT, 0.72, 0.52, 0.5, 0.07, m.hullDim, 1.56, 0.26, 0.1);
    lbox(landerT, 0.74, 0.07, 0.52, m.mint, 1.56, 0.42, 0.1);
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
  addCol(-10, -8.08, -1.9, 2.5);

  buildWerkBooth({ scene, addCol, m, lbox, lrbox, lcyl, ltor, lplane, lpipe, booth, makeConsole, glow, basic });

  const anzugCtl = buildAnzugBooth({ scene, addCol, m, lbox, lrbox, lcyl, ltor, lplane, lpipe, booth, makeConsole, glow, basic });

  // =========================================================================
  // Animation: flight of the trade rocket inside the orbit window
  // =========================================================================
  const update = (dt, t, theta = ORBIT_START_THETA) => {
    if (anzugCtl && anzugCtl.update) anzugCtl.update(dt, t);
    // Earth stays on its side of the orbit window while NA-1 circles the
    // asteroid; the backdrop and the rocket's aim point follow the same drift.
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
