import * as THREE from 'three';
import { FONT_B, canvasTex, pegboardTex } from './terminals-tex.js';

// ---------------------------------------------------------------------------
// 3. WERKSTATT (left wall, middle, orange)
// Sales console in the middle, plus a machined tool wall above it with six
// real 3D tool models (pickaxe, sledge, drill, laser, plasma cutter, missile
// swarm) on dark mounting rails, each with its own lit name plate. Tool chest,
// gas bottles, pipes and an industrial pendant lamp finish the booth.
// ---------------------------------------------------------------------------
export function buildWerkBooth(K) {
  const { scene, addCol, m, lbox, lrbox, lcyl, ltor, lplane, lpipe, booth, makeConsole, glow, basic } = K;
  const werk = new THREE.Group();
  werk.position.set(-8.95, 0, 0.3); werk.rotation.y = Math.PI / 2;
  scene.add(werk);

  const gbox = (g, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => lbox(g, w, h, d, mat, x, y, z, rx, ry, rz);
  const grbox = (g, w, h, d, r, mat, x, y, z, rx = 0, ry = 0, rz = 0) => lrbox(g, w, h, d, r, mat, x, y, z, rx, ry, rz);
  const gcyl = (g, rt, rb, h, seg, mat, x, y, z, rx = 0, ry = 0, rz = 0) => lcyl(g, rt, rb, h, seg, mat, x, y, z, rx, ry, rz);
  const screw = (g, x, y, z, r = 0.03) => gcyl(g, r, r, 0.025, 8, m.steel, x, y, z, Math.PI / 2, 0, 0);

  {
    const W = 4.2, accent = '#ffb14a';
    booth(werk, 'werkzeuge', m.warmOrange, accent, W);
    makeConsole(werk, {
      kind: 'werkzeuge', accent, accentMat: m.warmOrange, z: 0.5, wide: 2.2,
      titleTex: ['WERKSTATT', 'WERKZEUGE · BOHRER · UPGRADES', 'tools'],
    });

    // --- machined tool wall above the console --------------------------------
    const WALL_Y = 2.3, WALL_Z = -0.735;
    grbox(werk, 3.58, 1.62, 0.09, 0.05, m.dark, 0, WALL_Y, WALL_Z);
    lplane(werk, 3.44, 1.48, basic(pegboardTex()), 0, WALL_Y, WALL_Z + 0.05);
    // top glow strip + two steel mounting rails + corner screws
    gbox(werk, 3.36, 0.035, 0.05, glow(0xffb14a), 0, WALL_Y + 0.76, WALL_Z + 0.08);
    for (const ry of [WALL_Y + 0.42, WALL_Y - 0.42]) grbox(werk, 3.36, 0.07, 0.07, 0.02, m.steel, 0, ry, WALL_Z + 0.085);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(werk, sx * 1.7, WALL_Y + sy * 0.72, WALL_Z + 0.05);
    // small orange side chevrons on the board
    for (const sx of [-1, 1]) gbox(werk, 0.05, 1.3, 0.04, m.warmOrange, sx * 1.64, WALL_Y, WALL_Z + 0.085);

    // --- tool name plates ----------------------------------------------------
    const makePlate = (g, label, x, y) => {
      const tex = canvasTex(256, 64, (c, w, h) => {
        c.fillStyle = '#0b1119'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#ffb14a'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
        c.fillStyle = '#ffb14a'; c.fillRect(10, h - 12, 44, 5);
        c.fillStyle = '#f2f7fc'; c.font = `800 26px ${FONT_B}`; c.textBaseline = 'middle'; c.textAlign = 'left';
        c.fillText(label, 14, h * 0.44);
        c.fillStyle = '#62d6f5'; c.beginPath(); c.arc(w - 22, h / 2, 6, 0, Math.PI * 2); c.fill();
      });
      grbox(g, 0.5, 0.13, 0.04, 0.02, m.dark, x, y, WALL_Z + 0.09);
      lplane(g, 0.46, 0.115, basic(tex), x, y, WALL_Z + 0.115);
    };

    // --- 3D tool models on the wall ------------------------------------------
    const TOOL_X = [-1.38, -0.83, -0.28, 0.27, 0.82, 1.37];
    const TOOL_Y = WALL_Y + 0.02;

    // shared: metal peg hooks that carry each tool
    for (const tx of TOOL_X) {
      for (const sx of [-0.15, 0.15]) {
        gcyl(werk, 0.022, 0.022, 0.14, 8, m.steel, tx + sx, TOOL_Y + 0.34, WALL_Z + 0.14, Math.PI / 2, 0, 0);
        gcyl(werk, 0.04, 0.04, 0.03, 10, m.dark, tx + sx, TOOL_Y + 0.34, WALL_Z + 0.075, Math.PI / 2, 0, 0);
      }
    }

    // 1. Spitzhacke -------------------------------------------------------------
    {
      const g = new THREE.Group(); g.position.set(TOOL_X[0], TOOL_Y, WALL_Z + 0.17); werk.add(g);
      gcyl(g, 0.036, 0.042, 0.74, 12, m.rubber, 0, -0.06, 0);
      for (let i = 0; i < 4; i++) ltor(g, 0.044, 0.014, m.dark, 0, -0.32 + i * 0.1, 0, Math.PI / 2);
      gcyl(g, 0.055, 0.055, 0.12, 12, m.steel, 0, 0.26, 0);
      gcyl(g, 0.075, 0.075, 0.07, 12, m.warmOrange, 0, 0.33, 0);
      // curved double head built from two swept arms
      for (const sx of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.048, 10, 16, 1.05), m.steel);
        arm.position.set(sx * 0.02, 0.3, 0); arm.rotation.set(Math.PI / 2, 0, sx > 0 ? -0.52 : Math.PI - 0.53);
        arm.scale.set(1, 1, 0.8); g.add(arm);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 10), m.warmOrange);
        tip.position.set(sx * 0.36, 0.22, 0); tip.rotation.z = sx > 0 ? Math.PI / 2 + 0.25 : -Math.PI / 2 - 0.25; g.add(tip);
      }
      gcyl(g, 0.055, 0.055, 0.16, 12, m.steel, 0, 0.36, 0, 0, 0, Math.PI / 2);
      makePlate(werk, 'SPITZHACKE', TOOL_X[0], WALL_Y - 0.62);
    }

    // 2. Vorschlaghammer --------------------------------------------------------
    {
      const g = new THREE.Group(); g.position.set(TOOL_X[1], TOOL_Y, WALL_Z + 0.17); werk.add(g);
      gcyl(g, 0.036, 0.042, 0.78, 12, m.rubber, 0, -0.08, 0);
      gcyl(g, 0.046, 0.046, 0.26, 12, m.warmOrange, 0, -0.34, 0);
      gcyl(g, 0.06, 0.06, 0.2, 12, m.steel, 0, 0.28, 0);
      grbox(g, 0.42, 0.18, 0.2, 0.04, m.steel, 0, 0.36, 0);
      for (const sx of [-1, 1]) grbox(g, 0.07, 0.2, 0.22, 0.025, m.warmOrange, sx * 0.18, 0.36, 0);
      gbox(g, 0.3, 0.035, 0.21, m.dark, 0, 0.36, 0);
      makePlate(werk, 'VORSCHLAGHAMMER', TOOL_X[1], WALL_Y - 0.62);
    }

    // 3. Bohrer ----------------------------------------------------------------
    {
      const g = new THREE.Group(); g.position.set(TOOL_X[2], TOOL_Y + 0.06, WALL_Z + 0.17); werk.add(g);
      grbox(g, 0.3, 0.3, 0.2, 0.07, m.warmOrange, -0.02, 0.16, 0);
      gbox(g, 0.32, 0.05, 0.22, m.dark, -0.02, 0.29, 0);
      grbox(g, 0.12, 0.32, 0.13, 0.045, m.rubber, -0.08, -0.14, 0, 0, 0, 0.2);
      gbox(g, 0.05, 0.08, 0.04, m.steel, -0.02, -0.02, 0.105);
      gcyl(g, 0.065, 0.075, 0.14, 14, m.dark, 0.2, 0.16, 0);
      gcyl(g, 0.04, 0.04, 0.18, 12, m.steel, 0.34, 0.16, 0);
      gcyl(g, 0.0, 0.05, 0.24, 12, m.steel, 0.53, 0.16, 0, 0, 0, -Math.PI / 2);
      for (let i = 0; i < 3; i++) ltor(g, 0.052 - i * 0.008, 0.012, m.dark, 0.42 + i * 0.07, 0.16, 0, 0, Math.PI / 2, 0);
      grbox(g, 0.16, 0.1, 0.16, 0.03, m.dark, -0.02, 0.34, 0);
      gbox(g, 0.06, 0.03, 0.03, glow(0xffb14a), -0.02, 0.35, 0.09);
      makePlate(werk, 'BOHRER', TOOL_X[2], WALL_Y - 0.62);
    }

    // 4. Laser ------------------------------------------------------------------
    {
      const g = new THREE.Group(); g.position.set(TOOL_X[3], TOOL_Y + 0.08, WALL_Z + 0.17); werk.add(g);
      grbox(g, 0.44, 0.2, 0.18, 0.055, m.dark, 0.02, 0.16, 0);
      grbox(g, 0.18, 0.09, 0.19, 0.03, m.warmOrange, 0.02, 0.285, 0);
      gbox(g, 0.3, 0.03, 0.19, m.warmOrange, 0.02, 0.22, 0);
      gcyl(g, 0.07, 0.085, 0.2, 14, m.steel, 0.3, 0.16, 0, 0, 0, -Math.PI / 2);
      gcyl(g, 0.075, 0.02, 0.14, 14, m.dark, 0.47, 0.16, 0, 0, 0, -Math.PI / 2);
      gcyl(g, 0.04, 0.04, 0.03, 12, glow(0xff7ad0), 0.55, 0.16, 0, 0, 0, -Math.PI / 2);
      grbox(g, 0.13, 0.32, 0.13, 0.045, m.rubber, -0.12, -0.1, 0, 0, 0, 0.18);
      grbox(g, 0.1, 0.15, 0.14, 0.03, m.dark, -0.1, -0.16, -0.18);
      gcyl(g, 0.035, 0.035, 0.16, 10, m.steel, 0.06, 0.3, 0, 0, 0, Math.PI / 2);
      gbox(g, 0.03, 0.03, 0.03, glow(0x8fe6ff), 0.14, 0.3, 0.07);
      makePlate(werk, 'LASER', TOOL_X[3], WALL_Y - 0.62);
    }

    // 5. Plasmaschneider --------------------------------------------------------
    {
      const g = new THREE.Group(); g.position.set(TOOL_X[4], TOOL_Y + 0.08, WALL_Z + 0.17); werk.add(g);
      grbox(g, 0.4, 0.2, 0.2, 0.06, m.steel, 0, 0.14, 0);
      gbox(g, 0.34, 0.05, 0.21, m.warmOrange, 0, 0.24, 0);
      // twin magenta coils around the barrel
      gcyl(g, 0.085, 0.085, 0.42, 14, m.dark, 0.16, 0.14, 0, 0, 0, -Math.PI / 2);
      for (let i = 0; i < 3; i++) ltor(g, 0.102, 0.026, glow(0xff5ec8), -0.02 + i * 0.14, 0.14, 0, 0, Math.PI / 2, 0);
      gcyl(g, 0.06, 0.025, 0.16, 14, m.steel, 0.45, 0.14, 0, 0, 0, -Math.PI / 2);
      gcyl(g, 0.03, 0.03, 0.04, 10, glow(0xff7ad0), 0.54, 0.14, 0, 0, 0, -Math.PI / 2);
      grbox(g, 0.12, 0.3, 0.13, 0.04, m.rubber, -0.14, -0.12, 0, 0, 0, 0.2);
      gcyl(g, 0.055, 0.055, 0.26, 12, m.warmOrange, -0.12, 0.04, -0.2);
      lpipe(g, -0.12, 0.17, -0.2, 0.14, 0.14, -0.16, 0.025, m.dark, 8);
      gbox(g, 0.08, 0.06, 0.03, glow(0x8fe6ff), 0.02, 0.29, 0.085);
      makePlate(werk, 'PLASMASCHNEIDER', TOOL_X[4], WALL_Y - 0.62);
    }

    // 6. Raketenschwarm ---------------------------------------------------------
    {
      const g = new THREE.Group(); g.position.set(TOOL_X[5], TOOL_Y + 0.06, WALL_Z + 0.17); werk.add(g);
      grbox(g, 0.44, 0.22, 0.16, 0.05, m.dark, 0, 0.22, 0);
      grbox(g, 0.48, 0.06, 0.18, 0.02, m.warmOrange, 0, 0.34, 0);
      for (const sx of [-0.12, 0.12]) {
        // pod tubes
        gcyl(g, 0.085, 0.085, 0.36, 14, m.hull, sx, 0.04, 0);
        ltor(g, 0.085, 0.022, m.warmOrange, sx, 0.21, 0, Math.PI / 2);
        ltor(g, 0.085, 0.022, m.warmOrange, sx, -0.12, 0, Math.PI / 2);
        // mini missile sitting inside the pod
        gcyl(g, 0.0, 0.06, 0.14, 12, m.suit, sx, 0.3, 0);
        gcyl(g, 0.06, 0.06, 0.16, 12, m.suit, sx, 0.16, 0);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + 0.5;
          gbox(g, 0.015, 0.1, 0.06, m.warmOrange, sx + Math.cos(a) * 0.065, 0.05, Math.sin(a) * 0.065, 0, -a, 0);
        }
        gcyl(g, 0.0, 0.045, 0.1, 10, glow(0xffb14a), sx, 0.38, 0);
      }
      gbox(g, 0.2, 0.12, 0.03, glow(0x8fe6ff), 0, 0.24, 0.09);
      gbox(g, 0.05, 0.16, 0.05, m.steel, -0.23, 0.24, 0.02);
      makePlate(werk, 'RAKETENSCHWARM', TOOL_X[5], WALL_Y - 0.62);
    }

    // --- gas bottles at the left end, tool chest at the right ----------------
    for (let i = 0; i < 2; i++) {
      const bx = -1.62 + i * 0.26, bz = -0.12 + i * 0.12;
      gcyl(werk, 0.11, 0.11, 0.86, 18, i ? m.warmOrange : m.hull, bx, 0.47, bz);
      gcyl(werk, 0.11, 0.07, 0.12, 18, i ? m.hull : m.warmOrange, bx, 0.96, bz);
      gcyl(werk, 0.035, 0.035, 0.1, 10, m.steel, bx, 1.06, bz);
      ltor(werk, 0.115, 0.018, m.dark, bx, 0.28, bz, Math.PI / 2);
      ltor(werk, 0.115, 0.018, m.dark, bx, 0.72, bz, Math.PI / 2);
      for (const sy of [0.34, 0.66]) grbox(werk, 0.24, 0.045, 0.045, 0.015, m.dark, bx, sy, bz + 0.1);
    }
    // rolling tool chest (right of console) with drawers, handles and wheels
    const TX = 1.58, TZ = 0.02;
    grbox(werk, 0.62, 0.86, 0.46, 0.05, m.red, TX, 0.55, TZ);
    grbox(werk, 0.66, 0.06, 0.5, 0.02, m.dark, TX, 1.0, TZ);
    for (let i = 0; i < 3; i++) {
      grbox(werk, 0.54, 0.2, 0.04, 0.02, m.dark, TX, 0.26 + i * 0.25, TZ + 0.235);
      gbox(werk, 0.3, 0.035, 0.04, m.steel, TX, 0.33 + i * 0.25, TZ + 0.265);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) gcyl(werk, 0.055, 0.055, 0.05, 12, m.rubber, TX + sx * 0.24, 0.055, TZ + sz * 0.16, 0, 0, Math.PI / 2);
    // crate with lid on the tool chest
    grbox(werk, 0.42, 0.24, 0.34, 0.04, m.hullDim, TX - 0.02, 1.15, TZ - 0.02);
    grbox(werk, 0.44, 0.06, 0.36, 0.02, m.warmOrange, TX - 0.02, 1.28, TZ - 0.02);
    gbox(werk, 0.14, 0.05, 0.03, m.steel, TX - 0.02, 1.2, TZ + 0.16);

    // --- pipes, valve and junction box on the right ---------------------------
    lpipe(werk, 1.86, 0.15, -0.62, 1.86, 4.45, -0.62, 0.06, m.steel, 10);
    lpipe(werk, 1.7, 4.2, -0.62, 1.7, 4.45, -0.62, 0.05, m.warmOrange, 10);
    lpipe(werk, 1.86, 3.1, -0.62, 1.86, 3.1, -0.8, 0.06, m.steel, 10);
    ltor(werk, 0.14, 0.035, m.red, 1.86, 2.82, -0.52, 0, 0, 0);
    gbox(werk, 0.06, 0.4, 0.06, m.steel, 1.86, 2.82, -0.54);
    grbox(werk, 0.34, 0.44, 0.14, 0.04, m.dark, 1.86, 1.5, -0.6);
    gbox(werk, 0.24, 0.08, 0.03, glow(0xffb14a), 1.86, 1.58, -0.52);
    for (let i = 0; i < 3; i++) gbox(werk, 0.06, 0.05, 0.03, glow(i === 0 ? 0x8fe6ff : 0xffb14a), 1.78 + i * 0.08, 1.42, -0.52);

    // --- hanging industrial lamp over the desk --------------------------------
    lpipe(werk, 0.95, 4.7, 0.05, 0.95, 3.62, 0.05, 0.02, m.dark, 6);
    grbox(werk, 0.34, 0.12, 0.34, 0.04, m.dark, 0.95, 3.56, 0.05);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.3, 22, 1, true), m.orange);
    shade.position.set(0.95, 3.42, 0.05); werk.add(shade);
    gcyl(werk, 0.11, 0.11, 0.06, 14, glow(0xffe2b0), 0.95, 3.3, 0.05);
    ltor(werk, 0.34, 0.02, m.dark, 0.95, 3.28, 0.05, Math.PI / 2);
    const lamp = new THREE.PointLight(0xffc98a, 3.4, 5, 2);
    lamp.position.set(0.95, 3.2, 0.25); werk.add(lamp);

    // --- console props: vise, blueprint, tool rack, button --------------------
    grbox(werk, 0.42, 0.16, 0.34, 0.04, m.steel, -1.06, 1.13, 0.44);
    grbox(werk, 0.16, 0.28, 0.2, 0.04, m.dark, -1.2, 1.32, 0.44);
    grbox(werk, 0.08, 0.2, 0.3, 0.03, m.steel, -1.03, 1.3, 0.38);
    gcyl(werk, 0.03, 0.03, 0.34, 8, m.steel, -1.06, 1.09, 0.64, Math.PI / 2, 0, 0);
    gcyl(werk, 0.03, 0.03, 0.24, 8, m.red, -1.06, 1.09, 0.7, 0, 0, 0);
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
    lplane(werk, 0.44, 0.31, basic(bpTex), -0.76, 1.04, 0.44, -Math.PI / 2, 0, 0);
    grbox(werk, 0.3, 0.13, 0.2, 0.04, m.dark, 1.02, 1.08, 0.46);
    gcyl(werk, 0.085, 0.085, 0.08, 12, m.warmOrange, 1.02, 1.18, 0.46);
    gcyl(werk, 0.07, 0.07, 0.035, 12, glow(0xffb14a), 1.02, 1.225, 0.46);
    for (let i = 0; i < 3; i++) {
      gcyl(werk, 0.022, 0.022, 0.4, 8, i === 1 ? m.warmOrange : m.steel, 0.82 + i * 0.09, 1.13, 0.5, 0.35, 0, 0);
    }
  }
  addCol(-10, -8.08, -1.9, 2.5);
}
