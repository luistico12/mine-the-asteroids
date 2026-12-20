import * as THREE from 'three';
import { alcoveTex, FONT_D, FONT_B } from './terminals-tex.js';
import { UPGRADE_BY_ID } from './data.js';

// ---------------------------------------------------------------------------
// 4. ANZUG (right wall, front, lilac)
// Left half: lit suit alcove with the real display suit on a turntable and the
// sales console. Right half: freestanding holo-blueprint column with a cyan
// wireframe suit that shows the miner's character colour and every cosmetic
// module bought so far (jetpack tanks, air flasks, scanner lens, boots ...).
// ---------------------------------------------------------------------------
const MODULES = [
  { id: 'sauerstofftank', label: 'Lufttanks', max: 3 },
  { id: 'sauerstofffilter', label: 'Helmfilter', max: 2 },
  { id: 'anzugmotor', label: 'Servo-Stiefel', max: 3 },
  { id: 'magnetstiefel', label: 'Haftsohlen', max: 2 },
  { id: 'jetpack', label: 'Jetpack', max: 3 },
  { id: 'scanner', label: 'Mineralienscanner', max: 6 },
  { id: 'helmlampe', label: 'Helmlampe', max: 3 },
  { id: 'tether', label: 'Sicherungsseil', max: 4 },
];
const OPTIONAL = new Set(['scanner', 'helmlampe', 'tether']);
const moduleMax = (mod) => {
  const u = UPGRADE_BY_ID[mod.id];
  return u && Number.isFinite(u.max) ? u.max : mod.max;
};

const readUpgrades = () => {
  try {
    const st = typeof window !== 'undefined' && window.__mta ? window.__mta.state : null;
    return st && st.upgrades ? st.upgrades : {};
  } catch { return {}; }
};

const HOLO_FILL = 0x36a8f0;
const HOLO_LINE = 0x9fe8ff;
const CHAR_COLOR = 0xffb14a;
const CHAR_DIM = 0xff8a3c;

export function buildAnzugBooth(K) {
  const { scene, addCol, m, lbox, lrbox, lcyl, ltor, lplane, lpipe, booth, makeConsole, glow, basic } = K;

  const anzug = new THREE.Group();
  anzug.position.set(8.95, 0, -2.8); anzug.rotation.y = -Math.PI / 2;
  scene.add(anzug);

  // Local mesh helpers that add into an arbitrary group ----------------------
  const gbox = (g, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => lbox(g, w, h, d, mat, x, y, z, rx, ry, rz);
  const grbox = (g, w, h, d, r, mat, x, y, z, rx = 0, ry = 0, rz = 0) => lrbox(g, w, h, d, r, mat, x, y, z, rx, ry, rz);
  const gcyl = (g, rt, rb, h, seg, mat, x, y, z, rx = 0, ry = 0, rz = 0) => lcyl(g, rt, rb, h, seg, mat, x, y, z, rx, ry, rz);

  let holoUpdate = () => {};

  {
    const W = 4.3, accent = '#cdb8ff';
    booth(anzug, 'anzug', m.lilac, accent, W);

    // --- sales console, shifted left so the holo column gets the right half --
    makeConsole(anzug, {
      kind: 'anzug', accent, accentMat: m.lilac, x: -0.78, wide: 1.86, pedMat: m.hullDim,
      titleTex: ['ANZUG-BLUEPRINT', 'TANK · JETPACK · MODULE · HOLO-SCAN', 'helmet'],
    });

    // --- lit suit alcove with the real display suit --------------------------
    const AX = -0.78;
    lplane(anzug, 1.56, 2.7, basic(alcoveTex()), AX, 1.9, -0.765);
    for (const sx of [-1, 1]) grbox(anzug, 0.14, 2.82, 0.16, 0.045, m.lilac, AX + sx * 0.83, 1.9, -0.71);
    grbox(anzug, 1.82, 0.14, 0.16, 0.045, m.lilac, AX, 3.28, -0.71);
    gbox(anzug, 1.52, 0.035, 0.06, glow(0xcdb8ff), AX, 3.19, -0.68);
    // turntable pedestal
    gcyl(anzug, 0.36, 0.44, 0.14, 28, m.dark, AX, 0.07, -0.3);
    ltor(anzug, 0.4, 0.022, m.lilac, AX, 0.145, -0.3, Math.PI / 2);
    gcyl(anzug, 0.3, 0.34, 0.05, 24, m.hull, AX, 0.165, -0.3);

    // --- real suit builder (shared with the locker silhouettes) --------------
    const buildSuit = (parent, x, y, z, sc = 1) => {
      const s = new THREE.Group();
      s.position.set(x, y, z); s.scale.setScalar(sc);
      parent.add(s);
      // boots + legs
      for (const sx of [-1, 1]) {
        grbox(s, 0.24, 0.86, 0.28, 0.09, m.suit, sx * 0.17, 0.62, 0);
        grbox(s, 0.27, 0.19, 0.38, 0.06, m.dark, sx * 0.17, 0.19, 0.045);
        gbox(s, 0.28, 0.06, 0.4, m.dark, sx * 0.17, 0.085, 0.05);
        gbox(s, 0.26, 0.07, 0.3, m.orange, sx * 0.17, 0.43, 0);
        gcyl(s, 0.13, 0.13, 0.04, 12, m.steel, sx * 0.17, 0.75, 0.145, Math.PI / 2);
        // arms, cuffs, gloves
        grbox(s, 0.2, 0.7, 0.24, 0.09, m.suit, sx * 0.46, 1.42, 0, 0, 0, sx * -0.13);
        grbox(s, 0.23, 0.09, 0.27, 0.03, m.orange, sx * 0.52, 1.11, 0);
        grbox(s, 0.2, 0.22, 0.24, 0.08, m.dark, sx * 0.56, 0.96, 0.02);
        grbox(s, 0.22, 0.2, 0.06, 0.03, m.lilac, sx * 0.46, 1.62, 0.12, 0, 0, sx * -0.13);
        gbox(s, 0.1, 0.05, 0.03, glow(0x8fe6ff), sx * 0.46, 1.64, 0.155, 0, 0, sx * -0.13);
      }
      // torso, chest rig, belt
      grbox(s, 0.68, 0.84, 0.4, 0.17, m.suit, 0, 1.42, 0);
      grbox(s, 0.72, 0.17, 0.45, 0.06, m.orange, 0, 1.06, 0);
      gbox(s, 0.1, 0.12, 0.05, m.steel, 0, 1.06, 0.23);
      gbox(s, 0.05, 0.05, 0.03, glow(0xffb14a), 0, 1.07, 0.26);
      grbox(s, 0.3, 0.24, 0.07, 0.04, m.dark, 0, 1.5, 0.2);
      gbox(s, 0.18, 0.06, 0.02, glow(0x8fe6ff), 0, 1.55, 0.24);
      gcyl(s, 0.055, 0.055, 0.03, 12, glow(0xffb14a), -0.07, 1.44, 0.235, Math.PI / 2, 0, 0);
      grbox(s, 0.24, 0.07, 0.05, 0.02, m.orange, 0.1, 1.37, 0.21);
      // chest hose to the pack
      lpipe(s, -0.3, 1.62, 0.06, -0.4, 1.3, -0.12, 0.03, m.dark, 8);
      // backpack + tanks
      grbox(s, 0.52, 0.68, 0.26, 0.09, m.suitShade, 0, 1.48, -0.29);
      for (const sx of [-1, 1]) {
        gcyl(s, 0.075, 0.075, 0.46, 12, m.steel, sx * 0.135, 1.52, -0.45);
        gcyl(s, 0.08, 0.08, 0.05, 12, m.orange, sx * 0.135, 1.74, -0.45);
        gcyl(s, 0.06, 0.06, 0.04, 12, glow(0xbfe8ff), sx * 0.135, 1.78, -0.45);
      }
      // neck ring, helmet, visor, antenna lamp
      ltor(s, 0.17, 0.05, m.orange, 0, 1.9, 0, 0, 0, 0);
      grbox(s, 0.46, 0.24, 0.3, 0.12, m.suitShade, 0, 1.9, -0.04);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.255, 22, 16), m.suit);
      helm.position.set(0, 2.17, 0); s.add(helm);
      const visor = new THREE.Mesh(new THREE.SphereGeometry(0.21, 22, 14), m.visor);
      visor.position.set(0, 2.18, 0.075); visor.scale.set(1, 0.74, 0.62); s.add(visor);
      ltor(s, 0.21, 0.022, m.dark, 0, 2.18, 0.03, Math.PI / 2, 0, 0);
      gcyl(s, 0.02, 0.02, 0.17, 8, m.steel, 0.22, 2.29, 0, 0, 0, -0.4);
      gcyl(s, 0.04, 0.04, 0.045, 10, glow(0x8fe6ff), 0.272, 2.35, 0, 0, 0, -0.4);
      return s;
    };
    const realSuit = buildSuit(anzug, AX, 0.19, -0.3, 0.98);
    const al = new THREE.PointLight(0xb9a4ff, 3.0, 5.5, 2);
    al.position.set(AX, 2.85, 0.2); anzug.add(al);

    // small suit lockers at the far left edge
    const LX = -1.86;
    grbox(anzug, 0.52, 2.1, 0.34, 0.06, m.hull, LX, 1.3, -0.55);
    grbox(anzug, 0.4, 1.24, 0.05, 0.02, m.glass, LX, 1.62, -0.35);
    grbox(anzug, 0.56, 0.14, 0.38, 0.04, m.lilac, LX, 2.42, -0.55);
    grbox(anzug, 0.36, 0.24, 0.05, 0.02, m.dark, LX, 0.82, -0.35);
    gbox(anzug, 0.14, 0.045, 0.03, glow(0x8fe6ff), LX, 0.82, -0.32);
    grbox(anzug, 0.24, 0.62, 0.03, 0.06, m.lilac, LX, 1.84, -0.37);
    grbox(anzug, 0.32, 0.28, 0.03, 0.07, m.suit, LX, 1.36, -0.37);
    grbox(anzug, 0.19, 0.32, 0.03, 0.06, m.suit, LX, 2.12, -0.37);
    gcyl(anzug, 0.1, 0.1, 0.26, 12, m.hullDim, LX + 0.22, 0.36, 0.02);
    gcyl(anzug, 0.06, 0.06, 0.2, 12, m.steel, LX - 0.16, 0.32, 0.08);

    // =========================================================================
    // Holo-blueprint column (right half of the booth)
    // =========================================================================
    const HX = 1.34, HZ = 0.02;
    // floor plinth + column
    gcyl(anzug, 0.46, 0.54, 0.14, 32, m.dark, HX, 0.07, HZ);
    ltor(anzug, 0.5, 0.025, m.lilac, HX, 0.145, HZ, Math.PI / 2);
    gcyl(anzug, 0.32, 0.4, 0.72, 28, m.steel, HX, 0.5, HZ);
    for (let i = 0; i < 3; i++) ltor(anzug, 0.345 + i * 0.012, 0.022, i === 1 ? m.lilac : m.dark, HX, 0.24 + i * 0.22, HZ, Math.PI / 2);
    gcyl(anzug, 0.48, 0.44, 0.1, 36, m.dark, HX, 0.91, HZ);
    ltor(anzug, 0.47, 0.028, glowCyan(), HX, 0.965, HZ, Math.PI / 2);
    gcyl(anzug, 0.4, 0.4, 0.03, 32, m.hull, HX, 0.975, HZ);
    // glowing holo emitter grid on top
    {
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(0.36, 40),
        new THREE.MeshBasicMaterial({ color: 0x4fd0ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
      );
      disc.rotation.x = -Math.PI / 2; disc.position.set(HX, 0.995, HZ); anzug.add(disc);
    }
    // projection cone
    {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.44, 1.15, 28, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x4fd0ff, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
      );
      beam.position.set(HX, 1.56, HZ); anzug.add(beam);
    }
    const scanRing = ltor(anzug, 0.52, 0.014, glowCyan(), HX, 1.1, HZ, Math.PI / 2);
    scanRing.material = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

    // --- blueprint readout (canvas, updated live) ----------------------------
    const bpCanvas = document.createElement('canvas');
    bpCanvas.width = 640; bpCanvas.height = 480;
    const bpCtx = bpCanvas.getContext('2d');
    const bpTex = new THREE.CanvasTexture(bpCanvas);
    bpTex.colorSpace = THREE.SRGBColorSpace;
    bpTex.anisotropy = 4;
    const MODULE_BY_ID = Object.fromEntries(MODULES.map((mod) => [mod.id, mod]));

    const visibleModules = () => MODULES.filter((mod) => !OPTIONAL.has(mod.id) || UPGRADE_BY_ID[mod.id] || readUpgrades()[mod.id] > 0);

    const drawBlueprint = (up) => {
      const g = bpCtx, w = 640, h = 480;
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#081827'); bg.addColorStop(0.55, '#0a1e30'); bg.addColorStop(1, '#050e17');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(120,210,255,0.045)';
      for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2);
      g.fillStyle = 'rgba(120,210,255,0.08)';
      for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 1, h);
      for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 1);
      g.strokeStyle = '#5fd0ff'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#5fd0ff'; g.fillRect(5, 5, w - 10, 52);
      g.fillStyle = '#06121d'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = `800 28px ${FONT_D}`;
      g.fillText('ANZUG-BLUEPRINT · NA-1', 20, 32);
      g.textAlign = 'right'; g.font = `700 17px ${FONT_B}`;
      g.fillText('LIVE-SCAN', w - 20, 33);

      const mods = visibleModules();
      const rowH = Math.min(38, Math.floor((h - 112) / mods.length));
      g.textAlign = 'left';
      mods.forEach((mod, i) => {
        const lv = Math.max(0, Math.min(moduleMax(mod), up[mod.id] || 0));
        const y = 84 + i * rowH;
        g.fillStyle = i % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.055)';
        g.fillRect(16, y - rowH / 2 + 2, w - 32, rowH - 4);
        // status pip
        g.fillStyle = lv > 0 ? '#ffb14a' : 'rgba(120,170,200,0.32)';
        g.beginPath(); g.arc(32, y, 6, 0, Math.PI * 2); g.fill();
        g.fillStyle = lv > 0 ? '#eaf6ff' : 'rgba(170,200,225,0.6)';
        g.font = `700 19px ${FONT_B}`;
        g.fillText(mod.label, 48, y);
        // count as quantity x/max
        g.textAlign = 'right';
        g.fillStyle = lv > 0 ? '#ffcf8a' : '#8fa8be';
        g.font = `800 21px ${FONT_D}`;
        g.fillText(`${lv}/${moduleMax(mod)}`, w - 20, y);
        g.textAlign = 'left';
        // bar
        const bx = 258, bw = w - 20 - 76 - bx;
        g.fillStyle = 'rgba(120,170,200,0.2)'; g.fillRect(bx, y - 4, bw, 8);
        if (lv > 0) {
          g.fillStyle = '#5fd0ff'; g.fillRect(bx, y - 4, Math.max(6, (bw * lv) / moduleMax(mod)), 8);
          g.fillStyle = '#ffb14a'; g.fillRect(bx, y - 4, 3, 8);
        }
      });
      // footer: character colour
      g.fillStyle = '#132b3f'; g.fillRect(14, h - 40, w - 28, 27);
      g.fillStyle = '#8fd4f2'; g.font = `700 16px ${FONT_B}`;
      g.fillText('CHARAKTERFARBE', 24, h - 26);
      g.fillStyle = '#ffb14a'; g.beginPath(); g.arc(196, h - 26, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffcf8a'; g.fillText('ORANGE · NA-1', 214, h - 26);
      g.textAlign = 'right'; g.fillStyle = '#8fb3cc';
      g.fillText('HOLO-PROJEKTION', w - 24, h - 26);
      bpTex.needsUpdate = true;
    };
    drawBlueprint(readUpgrades());

    // kiosk screen on the front of the column
    grbox(anzug, 0.92, 0.7, 0.08, 0.04, m.dark, HX, 1.02, HZ + 0.44, -0.5);
    const bpScreen = lplane(anzug, 0.84, 0.63, basic(bpTex), HX, 1.03, HZ + 0.49, -0.5);
    gbox(anzug, 0.74, 0.03, 0.03, glow(0xcdb8ff), HX, 1.36, HZ + 0.34, -0.5);
    gbox(anzug, 1.0, 0.05, 0.12, m.lilac, HX, 0.66, HZ + 0.36);
    for (let i = 0; i < 3; i++) gbox(anzug, 0.07, 0.04, 0.03, glow(i === 0 ? 0xffb14a : 0x8fe6ff), HX - 0.24 + i * 0.12, 1.29, HZ + 0.42, -0.5);

    // --- hologram suit -------------------------------------------------------
    const holo = new THREE.Group();
    holo.position.set(HX, 1.0, HZ - 0.04);
    holo.scale.setScalar(0.84);
    anzug.add(holo);

    const hFill = new THREE.MeshBasicMaterial({ color: HOLO_FILL, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    const hFill2 = new THREE.MeshBasicMaterial({ color: 0x2a80d8, transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    const hLine = new THREE.LineBasicMaterial({ color: HOLO_LINE, transparent: true, opacity: 0.7, toneMapped: false });
    const hChar = new THREE.MeshBasicMaterial({ color: CHAR_COLOR, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    const hCharLine = new THREE.LineBasicMaterial({ color: 0xffd9a6, transparent: true, opacity: 0.8, toneMapped: false });
    const hCharDim = new THREE.MeshBasicMaterial({ color: CHAR_DIM, transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    const hVisor = new THREE.MeshBasicMaterial({ color: 0x6fe0ff, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });

    // dotted point cloud: every hologram mesh contributes a sparse vertex dust
    const dotPos = [];
    const addEdges = (mesh, geo, matLine) => {
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 22), matLine || hLine);
      edges.position.copy(mesh.position); edges.rotation.copy(mesh.rotation); edges.scale.copy(mesh.scale);
      mesh.parent.add(edges);
      return edges;
    };
    const sampleDots = (geo, matrix) => {
      const p = geo.attributes.position;
      const v = new THREE.Vector3();
      const step = Math.max(1, Math.floor(p.count / 26));
      for (let i = 0; i < p.count; i += step) {
        v.fromBufferAttribute(p, i).applyMatrix4(matrix);
        dotPos.push(v.x, v.y, v.z);
      }
    };
    const hbox = (parent, w, h, d, x, y, z, mat = hFill, matLine = hLine, rx = 0, ry = 0, rz = 0) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
      parent.add(mesh);
      addEdges(mesh, geo, matLine);
      mesh.updateMatrix();
      sampleDots(geo, mesh.matrix);
      return mesh;
    };
    const hcyl = (parent, rt, rb, h, x, y, z, mat = hFill, matLine = hLine, rx = 0, ry = 0, rz = 0, seg = 14) => {
      const geo = new THREE.CylinderGeometry(rt, rb, h, seg);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
      parent.add(mesh);
      addEdges(mesh, geo, matLine);
      mesh.updateMatrix();
      sampleDots(geo, mesh.matrix);
      return mesh;
    };
    const hsphere = (parent, r, x, y, z, mat = hFill, matLine = hLine, sy = 1, sz = 1) => {
      const geo = new THREE.SphereGeometry(r, 16, 12);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z); mesh.scale.set(1, sy, sz);
      parent.add(mesh);
      addEdges(mesh, geo, matLine);
      mesh.updateMatrix();
      sampleDots(geo, mesh.matrix);
      return mesh;
    };

    // base figure ------------------------------------------------------------
    const body = new THREE.Group(); holo.add(body);
    // legs
    for (const sx of [-1, 1]) {
      hcyl(body, 0.125, 0.14, 0.78, sx * 0.17, 0.62, 0, hFill, hLine, 0, 0, 0, 12);
      hbox(body, 0.21, 0.2, 0.3, sx * 0.17, 0.12, 0.03, hFill, hLine);
    }
    hbox(body, 0.62, 0.16, 0.4, 0, 1.08, 0, hChar, hCharLine);
    hbox(body, 0.66, 0.6, 0.4, 0, 1.42, 0, hFill, hLine);
    hbox(body, 0.36, 0.22, 0.06, 0, 1.5, 0.21, hFill2, hLine);
    // character colour stripes: chest + shoulders
    hbox(body, 0.5, 0.07, 0.42, 0, 1.7, 0, hChar, hCharLine);
    hbox(body, 0.16, 0.2, 0.32, -0.4, 1.62, 0, hChar, hCharLine);
    hbox(body, 0.16, 0.2, 0.32, 0.4, 1.62, 0, hChar, hCharLine);
    // arms
    for (const sx of [-1, 1]) {
      hcyl(body, 0.095, 0.105, 0.7, sx * 0.45, 1.38, 0, hFill, hLine, 0, 0, sx * -0.12, 12);
      hbox(body, 0.19, 0.2, 0.22, sx * 0.55, 0.95, 0.02, hFill, hLine);
    }
    // neck + helmet + visor
    hcyl(body, 0.17, 0.19, 0.1, 0, 1.88, 0, hCharDim, hCharLine, 0, 0, 0, 16);
    hsphere(body, 0.26, 0, 2.17, 0, hFill, hLine, 1, 1);
    const visor = hsphere(body, 0.215, 0, 2.185, 0.075, hVisor, hCharLine, 0.72, 0.6);
    visor.renderOrder = 2;

    // cosmetic groups (shown/hidden and scaled with the purchased counts) -----
    const cosmetics = {};
    const group = (name) => { const g = new THREE.Group(); g.name = name; holo.add(g); cosmetics[name] = g; return g; };

    // jetpack: pack + tanks + nozzles
    {
      const g = group('jetpack');
      hbox(g, 0.5, 0.66, 0.24, 0, 1.48, -0.32, hCharDim, hCharLine);
      for (const sx of [-1, 1]) {
        hcyl(g, 0.085, 0.085, 0.5, sx * 0.15, 1.5, -0.48, hFill, hCharLine, 0, 0, 0, 12);
        hcyl(g, 0.06, 0.08, 0.12, sx * 0.15, 1.16, -0.48, hChar, hCharLine, 0, 0, 0, 10);
        hbox(g, 0.12, 0.1, 0.12, sx * 0.15, 1.76, -0.48, hChar, hCharLine);
      }
    }
    // air flasks: two bigger tanks at the hips
    {
      const g = group('air');
      for (const sx of [-1, 1]) {
        hcyl(g, 0.095, 0.095, 0.46, sx * 0.4, 1.14, 0.1, hFill, hCharLine, 0, 0, sx * 0.14, 12);
        hcyl(g, 0.045, 0.045, 0.1, sx * 0.42, 1.4, 0.1, hChar, hCharLine, 0, 0, sx * 0.14, 8);
        hbox(g, 0.08, 0.06, 0.06, sx * 0.4, 0.9, 0.1, hChar, hCharLine);
      }
    }
    // helmet filter
    {
      const g = group('filter');
      hbox(g, 0.18, 0.14, 0.12, 0.12, 2.02, 0.2, hCharDim, hCharLine);
      hcyl(g, 0.05, 0.055, 0.14, 0.24, 2.0, 0.14, hChar, hCharLine, 0, 0, 0.5, 10);
      hbox(g, 0.1, 0.12, 0.05, 0, 1.42, 0.24, hCharDim, hCharLine);
    }
    // boots / servo legs
    {
      const g = group('boots');
      for (const sx of [-1, 1]) {
        hbox(g, 0.25, 0.2, 0.38, sx * 0.17, 0.13, 0.05, hChar, hCharLine);
        hbox(g, 0.06, 0.34, 0.1, sx * 0.3, 0.52, 0.06, hCharDim, hCharLine);
        hcyl(g, 0.06, 0.06, 0.06, sx * 0.31, 0.72, 0.02, hChar, hCharLine, 0, 0, Math.PI / 2, 10);
        hbox(g, 0.2, 0.05, 0.1, sx * 0.17, 0.3, 0.26, hCharDim, hCharLine);
      }
    }
    // magnetic soles
    {
      const g = group('magnet');
      for (const sx of [-1, 1]) {
        hbox(g, 0.27, 0.05, 0.4, sx * 0.17, 0.025, 0.055, hChar, hCharLine);
        hbox(g, 0.05, 0.08, 0.08, sx * 0.31, 0.09, 0.05, hChar, hCharLine);
      }
    }
    // mineral scanner
    {
      const g = group('scanner');
      hbox(g, 0.14, 0.12, 0.14, -0.25, 2.22, 0.06, hChar, hCharLine);
      hcyl(g, 0.07, 0.07, 0.05, -0.31, 2.22, 0.12, hFill, hCharLine, 0, 0, Math.PI / 2, 12);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false }));
      lens.position.set(-0.34, 2.22, 0.125); lens.rotation.y = -Math.PI / 2; g.add(lens);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14 + i * 0.07, 0.008, 6, 28), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.4 - i * 0.09, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        ring.position.set(-0.38, 2.22, 0.13); ring.rotation.y = Math.PI / 2; ring.name = 'scanwave'; g.add(ring);
      }
    }
    // helmet lamp
    {
      const g = group('lamp');
      hcyl(g, 0.06, 0.07, 0.14, 0.12, 2.38, 0.16, hChar, hCharLine, 1.0, 0, 0, 12);
      const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), new THREE.MeshBasicMaterial({ color: 0xfff3c8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false }));
      glowDisc.position.set(0.12, 2.32, 0.24); glowDisc.rotation.x = 1.0; g.add(glowDisc);
    }
    // safety tether
    {
      const g = group('tether');
      const coil = hcyl(g, 0.13, 0.13, 0.08, -0.42, 1.06, 0.02, hCharDim, hCharLine, 0, 0, Math.PI / 2, 16);
      coil.rotation.z = Math.PI / 2;
      hbox(g, 0.07, 0.16, 0.07, -0.56, 0.9, 0.02, hChar, hCharLine);
      hbox(g, 0.12, 0.06, 0.06, -0.56, 0.8, 0.02, hChar, hCharLine);
    }

    // dot cloud from all hologram geometry
    {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(dotPos, 3));
      const dots = new THREE.Points(geo, new THREE.PointsMaterial({
        color: 0xbfefff, size: 0.022, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, sizeAttenuation: true,
      }));
      dots.name = 'holoDots';
      holo.add(dots);
    }
    // ambient holo light
    const hl = new THREE.PointLight(0x5fd0ff, 4.5, 5.5, 2);
    hl.position.set(HX, 2.2, HZ + 0.3); anzug.add(hl);

    // --- live update: cosmetics + readout ------------------------------------
    const shown = {};
    let lastSig = '';
    const applyStats = (up) => {
      const lv = (id) => Math.max(0, Math.min(moduleMax(MODULE_BY_ID[id] || { max: 5 }), up[id] || 0));
      const setPart = (name, visible, scale = 1) => {
        const g = cosmetics[name];
        if (!g) return;
        g.visible = visible;
        g.scale.setScalar(scale);
      };
      const jet = lv('jetpack');
      setPart('jetpack', jet > 0, 0.9 + Math.min(3, jet) * 0.09);
      const air = lv('sauerstofftank');
      setPart('air', air > 0, 0.86 + Math.min(3, air) * 0.11);
      const flt = lv('sauerstofffilter');
      setPart('filter', flt > 0, 0.9 + Math.min(2, flt) * 0.12);
      const boot = lv('anzugmotor');
      setPart('boots', boot > 0, 0.92 + Math.min(3, boot) * 0.06);
      const mag = lv('magnetstiefel');
      setPart('magnet', mag > 0, 1);
      const scan = lv('scanner');
      setPart('scanner', scan > 0, 0.88 + Math.min(6, scan) * 0.045);
      const lampLv = lv('helmlampe');
      setPart('lamp', lampLv > 0, 0.9 + Math.min(3, lampLv) * 0.08);
      const teth = lv('tether');
      setPart('tether', teth > 0, 1);
      // signature -> redraw readout only on change
      const sig = MODULES.map((mod) => up[mod.id] || 0).join('|') + `|${Object.keys(UPGRADE_BY_ID).length}`;
      if (sig !== lastSig) {
        lastSig = sig;
        drawBlueprint(up);
      }
      return { scan, teth };
    };
    // first pass
    applyStats(readUpgrades());

    holoUpdate = (dt, t) => {
      const up = readUpgrades();
      const info = applyStats(up);
      holo.rotation.y = Math.sin(t * 0.42) * 0.5 + 0.35;
      holo.position.y = 1.0 + Math.sin(t * 1.25) * 0.018;
      // scan ring travels up the projection
      scanRing.position.y = 1.12 + ((t * 0.24) % 1) * 1.9;
      scanRing.material.opacity = 0.55 * Math.sin(((t * 0.24) % 1) * Math.PI);
      scanRing.rotation.z = t * 0.3;
      // scanner waves pulse when the scanner module exists
      for (const ring of cosmetics.scanner.children) {
        if (ring.name === 'scanwave') {
          const ph = (t * 0.7 + ring.position.x * 4) % 1;
          const s = 0.7 + ((ph + 1) % 1) * 1.6;
          ring.scale.setScalar(s);
          ring.material.opacity = 0.45 * (1 - ((ph + 1) % 1));
        }
      }
      hFill.opacity = 0.15 + 0.03 * Math.sin(t * 2.2);
      hl.intensity = 4.0 + 0.8 * Math.sin(t * 1.8);
      // suit turntable rotates slowly in front of the alcove
      realSuit.rotation.y = Math.sin(t * 0.5) * 0.55;
      return info;
    };
  }

  addCol(8.08, 10, -5.05, -0.55);
  return { update: (dt, t) => { holoUpdate(dt, t); } };
}

// tiny helper kept outside to keep the material list readable
function glowCyan() { return new THREE.MeshStandardMaterial({ color: 0x9fe8ff, roughness: 0.3, metalness: 0.1, emissive: 0x3fb8f0, emissiveIntensity: 2.2 }); }
