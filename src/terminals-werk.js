import * as THREE from 'three';
import { FONT_B, canvasTex, pegboardTex } from './terminals-tex.js';

export function buildWerkBooth(K) {
  const { scene, addCol, m, lbox, lrbox, lcyl, ltor, lplane, lpipe, booth, makeConsole, glow, basic } = K;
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
}
