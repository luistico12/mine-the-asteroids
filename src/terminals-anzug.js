import * as THREE from 'three';
import { alcoveTex } from './terminals-tex.js';

export function buildAnzugBooth(K) {
  const { scene, addCol, m, lbox, lrbox, lcyl, ltor, lplane, lpipe, booth, makeConsole, glow, basic } = K;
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
}
