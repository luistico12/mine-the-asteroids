import * as THREE from 'three';
import { buildLander } from './lander.js';
import { STATION_MOUNTS, STATION_ORBIT_RADIUS, STATION_ALTITUDE } from './station.js';
import { buildTerminals, signTex as makeSign } from './terminals.js';
import { HOLO, LANDER_SPOT, canvasTex, holoGridTex } from './interior-tex.js';

// Part 4 of the station interior: built on the shared state object S.
export function interiorPart4(S) {
  const { T, addCol, box, cyl, group, hazardMat, matCyan, matDark, matGlass, matGlassClear, matHull, matHullDim, matLampWarm, matOrange, matRed, matSteel, matWall, matWarm, pos, rbox, scene, torus } = S;
  // ---------------------------------------------------------------------------
  // Terminal spots (kept near the consoles / holo table / lander)
  // ---------------------------------------------------------------------------
  const SPOTS = [
    { id: 'handel', x: 6.2, z: 8.6, r: 2.1, label: 'Handelsterminal · Fracht verkaufen', short: 'Handel' },
    { id: 'lander_service', x: 7.45, z: 4.4, r: 2.0, label: 'Lander-Service · Frachtraum & Umbau', short: 'Lander' },
    { id: 'werkzeuge', x: -7.55, z: 0.3, r: 2.2, label: 'Werkstatt · Werkzeuge & Upgrades', short: 'Werkstatt' },
    { id: 'anzug', x: 7.4, z: -2.8, r: 2.3, label: 'Anzug · Module & Upgrades', short: 'Anzug' },
    { id: 'holo', x: HOLO.x, z: HOLO.z + 2.35, r: 2.35, label: 'Holo-Tisch · Schiffsbau & Geschütze', short: 'Holo-Tisch' },
    { id: 'bett', x: -7.75, z: -4.95, r: 1.5, label: 'Untere Koje · Schlafen bis zum nächsten Tag', short: 'Koje' },
    { id: 'bett_oben', x: -7.55, z: -6.45, r: 1.4, label: 'Obere Koje · Schlafen bis zum nächsten Tag', short: 'Koje' },
    // The hangar lander can be boarded from every side.
    { id: 'lander', x: LANDER_SPOT.x, z: LANDER_SPOT.z, r: 5.2, label: 'Lander besteigen · Zurück zum Asteroiden', short: 'Lander' },
  ];

  // ---------------------------------------------------------------------------
  // Terminals along the walls: four unique themed booths (see terminals.js)
  // ---------------------------------------------------------------------------
  const terminals = buildTerminals({
    scene, addCol, hazardMat,
    glowMap: T && T.glow && T.glow.map ? T.glow.map : null,
    M: { matHull, matHullDim, matDark, matSteel, matOrange, matGlass, matGlassClear, matCyan, matWarm, matRed, matLampWarm, matWall },
  });

  // ---------------------------------------------------------------------------
  // The lander in the hangar: compact shuttle with four airlocks
  // ---------------------------------------------------------------------------
  const lander = buildLander({ regTex: () => null, scene: group, addCollider: () => {} });
  lander.group.position.set(LANDER_SPOT.x, 0, LANDER_SPOT.z);
  lander.group.scale.setScalar(0.85);
  addCol(-2.3, 2.3, 2.75, 8.05);

  // ---------------------------------------------------------------------------
  // Holo table (shipyard): round console, big NA-1 hologram, guns, ceiling sign
  // ---------------------------------------------------------------------------
  const holoScreenCanvas = document.createElement('canvas');
  holoScreenCanvas.width = 680; holoScreenCanvas.height = 190;
  const holoScreenTex = new THREE.CanvasTexture(holoScreenCanvas);
  holoScreenTex.colorSpace = THREE.SRGBColorSpace;
  holoScreenTex.anisotropy = 4;
  const drawHoloScreen = (stats) => {
    const g = holoScreenCanvas.getContext('2d'), w = 680, h = 190;
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a1a29'); bg.addColorStop(0.6, '#0b1d2e'); bg.addColorStop(1, '#06101a');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,200,255,0.04)';
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2);
    g.strokeStyle = '#5fd0ff'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = '#5fd0ff'; g.fillRect(6, 6, w - 12, 44);
    g.fillStyle = '#0a121c'; g.font = '800 26px "Baloo 2", "Nunito", Arial, sans-serif';
    g.fillText('HOLO-TISCH · SCHIFFSBAU NA-1', 24, 29);
    g.textAlign = 'right'; g.font = '700 18px "Nunito", Arial, sans-serif';
    g.fillText('ORBIT-KONSOLE', w - 24, 29);
    g.textAlign = 'left';
    if (!stats) {
      g.fillStyle = '#cfe8f8'; g.font = '700 26px "Baloo 2", "Nunito", Arial, sans-serif';
      g.fillText('Geschütze kaufen & montieren', 24, 92);
      g.fillStyle = '#8fd4f2'; g.font = '600 20px "Nunito", Arial, sans-serif';
      g.fillText('Waffenstationen der NA-1 werden hier projiziert.', 24, 132);
      holoScreenTex.needsUpdate = true;
      return;
    }
    const lv = (k) => stats.ship[k].lv;
    g.fillStyle = '#8fd4f2'; g.font = '700 19px "Nunito", Arial, sans-serif';
    g.fillText(`GESCHÜTZE ${stats.shipLevels} / ${stats.shipMax}`, 24, 70);
    const cols = [['TURRET', 'kanone', 3, 24], ['RAKETEN', 'raketen', 2, 240], ['RAILGUN', 'railgun', 2, 444]];
    for (const [label, key, max, x] of cols) {
      g.fillStyle = '#ffcf8a'; g.font = '700 20px "Nunito", Arial, sans-serif';
      g.fillText(label, x, 106);
      g.fillStyle = '#f4fbff'; g.font = '800 34px "Baloo 2", "Nunito", Arial, sans-serif';
      g.fillText(`${lv(key)}/${max}`, x, 140);
      for (let i = 0; i < max; i++) {
        g.fillStyle = i < lv(key) ? '#5fd0ff' : 'rgba(120,170,200,0.28)';
        g.beginPath(); g.arc(x + 82 + i * 22, 136, 7, 0, Math.PI * 2); g.fill();
      }
    }
    g.fillStyle = '#9fb6c9'; g.font = '600 17px "Nunito", Arial, sans-serif';
    g.fillText(`Ausbau: Feuerkraft, Kaliber & Rate auf Stufe ${stats.shipUpgrades || 0}`, 24, 172);
    holoScreenTex.needsUpdate = true;
  };
  drawHoloScreen(null);
  let holoGuns = { kanone: [], raketen: [], railgun: [] };
  let holoScan = null, holoDust = null;
  const holoEngineGlows = [];
  const holoSpin = new THREE.Group();
  {
    const hx = HOLO.x, hz = HOLO.z;
    const glowMap = T && T.glow && T.glow.map ? T.glow.map : null;
    // --- round table: dark plinth, orange ring, steel column, white top ---
    cyl(1.62, 1.88, 0.2, 40, matDark, hx, 0.1, hz);
    torus(1.7, 0.055, matOrange, hx, 0.2, hz);
    cyl(0.8, 1.04, 0.46, 32, matSteel, hx, 0.43, hz);
    torus(0.88, 0.05, matOrange, hx, 0.66, hz);
    torus(0.52, 0.03, matCyan, hx, 0.7, hz);
    cyl(2.0, 2.06, 0.14, 56, matDark, hx, 0.84, hz);
    torus(2.02, 0.06, matOrange, hx, 0.79, hz);
    cyl(1.96, 2.0, 0.13, 56, matHull, hx, 0.955, hz);
    torus(1.97, 0.035, matOrange, hx, 0.895, hz);
    torus(1.92, 0.028, matCyan, hx, 1.025, hz);
    cyl(1.56, 1.56, 0.03, 48, matDark, hx, 1.03, hz);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.2;
      const seg = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.022, 8, 14, 0.5), matOrange);
      seg.rotation.x = Math.PI / 2; seg.rotation.z = -a; seg.position.set(hx, 1.028, hz); group.add(seg);
    }
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 56),
      new THREE.MeshBasicMaterial({ map: holoGridTex(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    disc.rotation.x = -Math.PI / 2; disc.position.set(hx, 1.048, hz); group.add(disc);
    // control pads on the white rim
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      const px = hx + Math.cos(a) * 1.66, pz = hz + Math.sin(a) * 1.66;
      const pad = rbox(0.44, 0.06, 0.28, 0.03, matDark, px, 1.05, pz);
      pad.rotation.y = -a + Math.PI / 2;
      const btn = box(0.18, 0.025, 0.09, i % 2 ? matCyan : matOrange, px, 1.09, pz);
      btn.rotation.y = -a + Math.PI / 2;
    }
    // projection beam + base ring
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 1.45, 1.3, 36, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x4fd0ff, transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
    );
    beam.position.set(hx, 1.68, hz); group.add(beam);
    const baseRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.02, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    baseRing.rotation.x = Math.PI / 2; baseRing.position.set(hx, 1.07, hz); group.add(baseRing);
    holoScan = torus(1.32, 0.012, matCyan, hx, 1.6, hz, group);
    // --- hologram of station NA-1 -------------------------------------------
    holoSpin.position.set(hx, 2.5, hz);
    group.add(holoSpin);
    const holoTilt = new THREE.Group();
    holoTilt.rotation.x = 0.42;
    holoSpin.add(holoTilt);
    const holoRoot = new THREE.Group();
    holoRoot.scale.setScalar(0.165);
    holoTilt.add(holoRoot);
    const mFill = new THREE.MeshBasicMaterial({ color: 0x3fa8f0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const mFill2 = new THREE.MeshBasicMaterial({ color: 0x2a80d8, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const mSolid = new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const mWire = new THREE.MeshBasicMaterial({ color: 0x8fe6ff, wireframe: true, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const mLine = new THREE.LineBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.55, toneMapped: false });
    const mHot = new THREE.MeshBasicMaterial({ color: 0xffb14a, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const mHotLine = new THREE.LineBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.7, toneMapped: false });
    const holoSolarTex = canvasTex(256, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const cols = 8, rows = 4, cw = w / cols, ch = h / rows;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        g.fillStyle = `rgba(80,180,255,${0.1 + ((r * 5 + c * 3) % 4) * 0.03})`;
        g.fillRect(c * cw + 1.5, r * ch + 1.5, cw - 3, ch - 3);
      }
      g.strokeStyle = 'rgba(150,225,255,0.75)'; g.lineWidth = 1.5;
      for (let c = 0; c <= cols; c++) { g.beginPath(); g.moveTo(c * cw, 0); g.lineTo(c * cw, h); g.stroke(); }
      for (let r = 0; r <= rows; r++) { g.beginPath(); g.moveTo(0, r * ch); g.lineTo(w, r * ch); g.stroke(); }
      g.strokeStyle = 'rgba(255,190,110,0.9)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    });
    const hb = (w, h, d, x, y, z, mat = mFill, wire = false, edge = true, parent = holoRoot) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m);
      if (wire) { const wm = new THREE.Mesh(geo, mWire); wm.position.set(x, y, z); parent.add(wm); }
      if (edge) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), mat === mHot ? mHotLine : mLine); e.position.set(x, y, z); parent.add(e); }
      return m;
    };
    const hc = (rt, rb2, h, x, y, z, rx = 0, ry = 0, rz = 0, mat = mWire, parent = holoRoot) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb2, h, 12), mat);
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
    };
    const ho = (r, x, y, z, mat, parent = holoRoot, seg = 10) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), mat); m.position.set(x, y, z); parent.add(m); return m;
    };
    // hull + armour spine + belly deck + orange belts
    hb(5.4, 2.5, 11.2, 0, 0, 0, mFill, true, true);
    hb(4.4, 0.26, 8.8, 0, 1.33, 0.1, mFill2, false, true);
    hb(3.2, 0.16, 6.4, 0, 1.5, -0.2, mFill2, false, false);
    for (const sx of [-1, 1]) {
      hb(0.16, 1.35, 7.6, sx * 2.7, -0.05, 0.1, mFill2, false, true);
      hb(0.2, 0.22, 7.9, sx * 2.66, 0.55, 0.1, mFill2, false, false);
      hb(0.2, 0.2, 7.9, sx * 2.66, -0.75, 0.1, mFill2, false, false);
      for (let k = 0; k < 9; k++) if (k % 3 === 0) hb(0.05, 0.14, 0.34, sx * 2.79, 0.17, -2.8 + k * 0.68, mSolid, false, false);
      hc(0.24, 0.24, 1.9, sx * 2.85, -0.3, 3.4, Math.PI / 2, 0, 0, mWire);
    }
    hb(5.46, 0.5, 1.6, 0, 0.72, 2.9, mHot, false, true);
    hb(5.46, 0.5, 0.7, 0, 0.72, -2.7, mHot, false, true);
    hb(0.18, 0.34, 8.6, -2.76, 0.1, 0.2, mHot, false, false);
    hb(0.18, 0.34, 8.6, 2.76, 0.1, 0.2, mHot, false, false);
    hb(4.7, 0.34, 10.4, 0, -1.38, 0, mFill2, true, true);
    hb(0.28, 0.2, 9.4, -2.0, -1.62, 0.2, mHot, false, false);
    hb(0.28, 0.2, 9.4, 2.0, -1.62, 0.2, mHot, false, false);
    // bridge at the nose (+z)
    hb(3.5, 1.75, 2.8, 0, 1.1, 4.0, mFill, true, true);
    hb(3.7, 0.24, 2.5, 0, 2.02, 3.95, mFill2, false, true);
    hb(2.7, 0.55, 0.24, 0, 1.32, 5.42, mSolid, false, false);
    hb(3.7, 0.42, 1.0, 0, 0.38, 5.05, mHot, false, true);
    hb(3.2, 0.26, 0.5, 0, 0.1, 5.42, mFill2, false, true);
    // roof superstructure, radiators, tanks, dish, masts
    hb(2.6, 0.85, 4.6, 0, 1.66, -1.3, mFill2, true, true);
    hb(1.5, 0.5, 2.4, 0, 2.25, -1.6, mFill, false, true);
    hb(1.2, 0.14, 2.0, 0, 2.54, -1.6, mHot, false, false);
    for (const sx of [-1, 1]) {
      hb(0.1, 0.9, 2.6, sx * 1.6, 2.15, -2.4, mFill2, false, true);
      ho(0.42, sx * 1.95, 1.72, 0.9, mWire);
      ho(0.14, sx * 1.95, 2.05, 0.9, mHot);
    }
    {
      const dish = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.4, 12, 1, true), mSolid);
      dish.position.set(-1.1, 2.98, -2.6); dish.rotation.set(0.9, 0.4, 0.2); holoRoot.add(dish);
      const dishRim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 6, 16), mHot);
      dishRim.position.copy(dish.position); dishRim.rotation.copy(dish.rotation); holoRoot.add(dishRim);
    }
    hc(0.05, 0.06, 0.6, -1.1, 2.68, -2.6, 0, 0, 0, mSolid);
    hc(0.04, 0.05, 1.2, 1.25, 3.0, -2.9, 0, 0, 0, mSolid);
    ho(0.11, 1.25, 3.62, -2.9, mHot);
    ho(0.09, 0, 1.6, -5.62, mHot);
    // solar wings + side engine pods
    for (const sx of [-1, 1]) {
      hc(0.12, 0.12, 1.9, sx * 3.65, 0.1, -0.5, 0, 0, Math.PI / 2, mSolid);
      hb(0.34, 0.24, 3.9, sx * 5.25, 0.1, -0.5, mHot, false, true);
      hb(6.2, 0.08, 3.5, sx * 8.6, 0.1, -0.5, mFill2, false, true);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(6.05, 3.36), new THREE.MeshBasicMaterial({ map: holoSolarTex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      face.rotation.x = -Math.PI / 2; face.position.set(sx * 8.6, 0.16, -0.5); holoRoot.add(face);
      for (let k = 0; k < 5; k++) hb(0.05, 0.16, 3.5, sx * (5.85 + k * 1.38), 0.1, -0.5, mFill2, false, false);
      hb(6.3, 0.17, 0.14, sx * 8.6, 0.1, -0.5, mSolid, false, false);
      hb(0.26, 0.22, 3.7, sx * 11.85, 0.1, -0.5, mHot, false, true);
      ho(0.1, sx * 12.05, 0.1, 1.45, mHot);
      ho(0.07, sx * 12.05, 0.1, -2.45, mSolid);
      hb(0.9, 0.8, 2.4, sx * 3.5, -0.5, -3.9, mFill2, true, true);
      hc(0.34, 0.44, 0.8, sx * 3.5, -0.5, -5.5, Math.PI / 2, 0, 0, mWire);
      hc(0.45, 0.45, 0.07, sx * 3.5, -0.5, -5.94, Math.PI / 2, 0, 0, mHot);
    }
    // rear main engines + glows
    for (const ex of [-1.15, 0, 1.15]) {
      const ey = ex === 0 ? 0.2 : -0.1;
      hc(0.42, 0.62, 1.1, ex, ey, -5.95, Math.PI / 2, 0, 0, mWire);
      hc(0.43, 0.43, 0.07, ex, ey, -6.52, Math.PI / 2, 0, 0, mHot);
      if (glowMap) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: 0xffb45a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        sp.position.set(ex, ey, -6.75); sp.scale.set(2.2, 2.2, 1);
        holoRoot.add(sp); holoEngineGlows.push(sp);
      }
    }
    // gun hardpoints (shown once bought)
    const addHoloGun = (kind, [x, y, z]) => {
      const gg = new THREE.Group(); gg.position.set(x, y - 0.1, z); holoRoot.add(gg);
      if (kind === 'kanone') {
        hb(0.66, 0.36, 0.76, 0, -0.1, 0, mSolid, false, true, gg);
        hc(0.07, 0.09, 1.5, 0, -1.05, 0.05, 0, 0, 0, mHot, gg);
        hc(0.11, 0.11, 0.16, 0, -1.82, 0.05, 0, 0, 0, mHot, gg);
      } else if (kind === 'raketen') {
        hb(0.76, 0.46, 1.25, 0, -0.15, 0, mSolid, false, true, gg);
        for (const dz of [-0.28, 0.28]) {
          hb(0.3, 0.36, 0.3, 0, -0.55, dz, mHot, false, true, gg);
          hc(0.13, 0.13, 0.85, 0, -0.95, dz, 0, 0, 0, mSolid, gg);
        }
      } else {
        hb(0.72, 0.42, 1.0, 0, -0.12, 0, mSolid, false, true, gg);
        for (const dz of [-0.16, 0.16]) hc(0.05, 0.07, 2.5, 0, -1.45, dz, 0, 0, 0, mHot, gg);
        for (const y2 of [-0.7, -1.3, -1.9]) hc(0.24, 0.24, 0.06, 0, y2, 0, 0, 0, 0, mWire, gg);
      }
      gg.visible = false;
      holoGuns[kind].push(gg);
    };
    for (const kind of Object.keys(STATION_MOUNTS)) for (const p of STATION_MOUNTS[kind]) addHoloGun(kind, p);
    // floating holo dust around the projection
    {
      const n = 46;
      const pos = new Float32Array(n * 3);
      let s = 4242;
      const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, r = 0.7 + rnd() * 1.5;
        pos[i * 3] = Math.cos(a) * r;
        pos[i * 3 + 1] = (rnd() - 0.5) * 1.7;
        pos[i * 3 + 2] = Math.sin(a) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      holoDust = new THREE.Points(geo, new THREE.PointsMaterial({
        map: glowMap, color: 0x8fe6ff, size: 0.075, transparent: true, opacity: 0.75,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, sizeAttenuation: true,
      }));
      holoDust.position.set(hx, 2.3, hz);
      group.add(holoDust);
    }
    // ceiling-hung name sign
    for (const sx of [-1.3, 1.3]) box(0.05, 0.66, 0.05, matSteel, hx + sx, 4.44, hz);
    rbox(3.6, 0.66, 0.09, 0.04, matDark, hx, 4.08, hz);
    {
      const sgn = new THREE.Mesh(new THREE.PlaneGeometry(3.46, 0.649), new THREE.MeshBasicMaterial({ map: makeSign('SCHIFFSBAU · NA-1', 'HOLO-TISCH · GESCHÜTZE & AUSBAU', '#5fd0ff', 'station'), toneMapped: false }));
      sgn.position.set(hx, 4.08, hz + 0.055); group.add(sgn);
    }
    box(3.5, 0.05, 0.03, matCyan, hx, 3.72, hz + 0.05);
    // tilted status console on a pedestal in front of the table
    const cz = hz + 2.22;
    rbox(1.74, 0.98, 0.56, 0.1, matDark, hx, 0.49, cz);
    rbox(1.82, 0.14, 0.64, 0.05, matOrange, hx, 0.93, cz);
    box(1.3, 0.05, 0.03, matCyan, hx, 0.8, cz + 0.295);
    rbox(0.5, 0.34, 0.05, 0.03, matHullDim, hx, 0.42, cz + 0.28);
    for (let i = 0; i < 3; i++) box(0.1, 0.04, 0.03, i === 0 ? matWarm : (i === 1 ? matCyan : matRed), hx - 0.14 + i * 0.14, 0.63, cz + 0.29);
    const holoFrame = rbox(1.42, 0.6, 0.1, 0.05, matDark, hx, 1.28, cz - 0.02);
    holoFrame.rotation.x = -0.46;
    const holoScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.369), new THREE.MeshBasicMaterial({ map: holoScreenTex, toneMapped: false }));
    holoScreen.position.set(hx, 1.306, cz + 0.034); holoScreen.rotation.x = -0.46; group.add(holoScreen);
    box(1.1, 0.04, 0.03, matCyan, hx, 1.6, cz - 0.11);
    for (let i = 0; i < 2; i++) {
      rbox(0.24, 0.05, 0.18, 0.02, matDark, hx - 0.5 + i * 1.0, 1.01, cz + 0.02);
      box(0.1, 0.02, 0.06, i ? matOrange : matCyan, hx - 0.5 + i * 1.0, 1.04, cz + 0.02);
    }
    const hl = new THREE.PointLight(0x5fd0ff, 7, 9, 2);
    hl.position.set(hx, 2.15, hz); group.add(hl);
    addCol(hx - 2.06, hx + 2.06, hz - 2.06, hz + 2.58);
  }

  Object.assign(S, { SPOTS, terminals, lander, holoScreenCanvas, holoScreenTex, drawHoloScreen, holoGuns, holoScan, holoDust, holoEngineGlows, holoSpin });
}
