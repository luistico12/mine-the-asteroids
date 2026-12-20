import * as THREE from 'three';
import { buildLander } from './lander.js';
import { STATION_MOUNTS } from './station.js';
import { UPGRADE_BY_ID } from './data.js';
import { buildTerminals, signTex as makeSign } from './terminals.js';
import { HOLO, LANDER_SPOT, canvasTex, floorDecalTex, holoGridTex, signTex as smallSign } from './interior-tex.js';

// Part 4 of the station interior: terminals, hangar lander, freestanding
// 360° holo terminal for the shipyard.
export function interiorPart4(S) {
  const { T, addCol, box, cyl, group, hazardMat, matCyan, matDark, matGlass, matGlassClear, matHull, matHullDim, matLampWarm, matOrange, matRed, matSteel, matWall, matWarm, pos, rbox, scene, torus } = S;
  // ---------------------------------------------------------------------------
  // Interaction spots (aligned with the terminal booths and the open floor)
  // ---------------------------------------------------------------------------
  const SPOTS = [
    { id: 'handel', x: 6.2, z: 8.45, r: 2.2, label: 'Handelsterminal · Fracht verkaufen', short: 'Handel' },
    { id: 'lander_service', x: 7.4, z: 4.4, r: 2.1, label: 'Lander-Service · Frachtraum & Umbau', short: 'Lander' },
    { id: 'werkzeuge', x: -7.45, z: 0.3, r: 2.2, label: 'Werkstatt · Werkzeuge & Upgrades', short: 'Werkstatt' },
    { id: 'anzug', x: 7.4, z: -2.8, r: 2.3, label: 'Anzug · Module & Upgrades', short: 'Anzug' },
    // The holo terminal is a free-standing column: the trigger sits on its
    // centre and works from every side (no view direction needed).
    { id: 'holo', x: HOLO.x, z: HOLO.z, r: 2.85, free: true, label: 'Holo-Terminal · Schiffsbau & Module', short: 'Holo-Terminal' },
    { id: 'bett', x: -7.75, z: -4.95, r: 1.5, label: 'Untere Koje · Schlafen bis zum nächsten Tag', short: 'Koje' },
    { id: 'bett_oben', x: -7.55, z: -6.45, r: 1.4, label: 'Obere Koje · Schlafen bis zum nächsten Tag', short: 'Koje' },
    // The hangar lander can be boarded from every side.
    { id: 'lander', x: LANDER_SPOT.x, z: LANDER_SPOT.z, r: 4.4, free: true, label: 'Lander besteigen · Zurück zum Asteroiden', short: 'Lander' },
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
  // The lander in the hangar, scaled down to leave room for the holo terminal
  // ---------------------------------------------------------------------------
  const LANDER_SCALE = 0.58;
  const lander = buildLander({ regTex: () => null, scene: group, addCollider: () => {} });
  lander.group.position.set(LANDER_SPOT.x, 0, LANDER_SPOT.z);
  lander.group.scale.setScalar(LANDER_SCALE);
  // hull collider (slightly smaller than the original full-size footprint)
  addCol(LANDER_SPOT.x - 1.7, LANDER_SPOT.x + 1.7, LANDER_SPOT.z - 1.85, LANDER_SPOT.z + 1.85);
  // one subtle landing ring under the lander – the only floor marking left
  {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 5.4),
      new THREE.MeshBasicMaterial({ map: floorDecalTex(), transparent: true, opacity: 0.9, depthWrite: false })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(LANDER_SPOT.x, 0.012, LANDER_SPOT.z);
    group.add(pad);
  }

  // ---------------------------------------------------------------------------
  // Freestanding holo terminal (shipyard): a round projector column with four
  // console wings (one for every side) and the NA-1 hologram floating above.
  // There is no old table, no front console block and no fixed viewing side:
  // the terminal can be walked around and used from 360°.
  // ---------------------------------------------------------------------------
  const holoScreenCanvas = document.createElement('canvas');
  holoScreenCanvas.width = 680; holoScreenCanvas.height = 190;
  const holoScreenTex = new THREE.CanvasTexture(holoScreenCanvas);
  holoScreenTex.colorSpace = THREE.SRGBColorSpace;
  holoScreenTex.anisotropy = 4;
  const GUN_LABELS = {
    kanone: 'TURRET', autocannon: 'AUTOCANNON', seismic: 'SEISMISCH', raketen: 'RAKETEN', railgun: 'RAILGUN',
    massdriver: 'MASS DRIVER', laserbeam: 'LASERSTRAHL', orbital: 'ORBITALSCHLAG', collapsar: 'KOLLAPSAR',
  };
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
    g.fillText('HOLO-TERMINAL · SCHIFFSBAU NA-1', 24, 29);
    g.textAlign = 'right'; g.font = '700 18px "Nunito", Arial, sans-serif';
    g.fillText('360°-PROJEKTION', w - 24, 29);
    g.textAlign = 'left';
    if (!stats) {
      g.fillStyle = '#cfe8f8'; g.font = '700 26px "Baloo 2", "Nunito", Arial, sans-serif';
      g.fillText('Module & Geschütze kaufen', 24, 92);
      g.fillStyle = '#8fd4f2'; g.font = '600 20px "Nunito", Arial, sans-serif';
      g.fillText('Rundum bedienbar – von jeder Seite der Konsole.', 24, 132);
      holoScreenTex.needsUpdate = true;
      return;
    }
    const ship = stats.ship || {};
    const kinds = Object.keys(ship);
    g.fillStyle = '#8fd4f2'; g.font = '700 19px "Nunito", Arial, sans-serif';
    g.fillText(`MODULE ${stats.shipLevels || 0} / ${stats.shipMax || 0}`, 24, 70);
    const owned = kinds.filter((k) => ((ship[k] && ship[k].lv) || 0) > 0).sort((a, b) => ship[b].lv - ship[a].lv);
    const rest = kinds.filter((k) => !owned.includes(k));
    const cols = owned.concat(rest).slice(0, 4).map((k, i) => ({ k, x: 24 + i * 162 }));
    for (const { k, x } of cols) {
      const lv = (ship[k] && ship[k].lv) || 0;
      const max = (ship[k] && ship[k].max) || (UPGRADE_BY_ID[k] && UPGRADE_BY_ID[k].max) || 3;
      g.fillStyle = lv > 0 ? '#ffcf8a' : 'rgba(143,180,205,0.6)';
      g.font = '700 17px "Nunito", Arial, sans-serif';
      g.fillText(GUN_LABELS[k] || String(k).toUpperCase(), x, 106);
      g.fillStyle = lv > 0 ? '#f4fbff' : 'rgba(200,220,235,0.45)';
      g.font = '800 30px "Baloo 2", "Nunito", Arial, sans-serif';
      g.fillText(`${lv}/${max}`, x, 140);
      for (let i = 0; i < Math.min(max, 5); i++) {
        g.fillStyle = i < lv ? '#5fd0ff' : 'rgba(120,170,200,0.28)';
        g.beginPath(); g.arc(x + 78 + i * 15, 136, 5.5, 0, Math.PI * 2); g.fill();
      }
    }
    g.fillStyle = '#9fb6c9'; g.font = '600 16px "Nunito", Arial, sans-serif';
    g.fillText(`Ausbau: ${stats.shipUpgrades || 0} Module (Feuerkraft · Kaliber · Feuerrate)`, 24, 172);
    holoScreenTex.needsUpdate = true;
  };
  drawHoloScreen(null);
  const holoGuns = {};
  let holoScan = null, holoDust = null;
  const holoEngineGlows = [];
  const holoSpin = new THREE.Group();
  {
    const hx = HOLO.x, hz = HOLO.z;
    const glowMap = T && T.glow && T.glow.map ? T.glow.map : null;

    // --- freestanding pedestal with four console wings ---------------------
    cyl(1.72, 1.86, 0.12, 48, matDark, hx, 0.06, hz);           // foot
    torus(1.78, 0.05, matOrange, hx, 0.13, hz);
    cyl(0.72, 0.94, 0.56, 36, matSteel, hx, 0.4, hz);           // column
    torus(0.8, 0.04, matOrange, hx, 0.64, hz);
    torus(0.46, 0.028, matCyan, hx, 0.68, hz);
    // four identical console wings at 0°/90°/180°/270° – one per side
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const wg = new THREE.Group();
      wg.position.set(hx, 0, hz);
      wg.rotation.y = -a;
      group.add(wg);
      rbox(0.96, 0.1, 0.62, 0.045, matHull, 1.3, 0.74, 0, wg);
      rbox(0.9, 0.06, 0.56, 0.03, matDark, 1.3, 0.81, 0, wg);
      // touch panel (lit glass) + two buttons, tilted slightly toward the user
      const panel = rbox(0.62, 0.035, 0.4, 0.02, matGlass, 1.24, 0.858, 0, wg);
      panel.rotation.z = 0.08;
      box(0.12, 0.025, 0.08, matOrange, 1.68, 0.87, 0.17, wg);
      box(0.12, 0.025, 0.08, matCyan, 1.68, 0.87, -0.17, wg);
      // orange edge trim + side grip rails
      box(0.05, 0.06, 0.62, matOrange, 1.77, 0.73, 0, wg);
      box(0.86, 0.05, 0.05, matOrange, 1.3, 0.7, 0.3, wg);
      box(0.86, 0.05, 0.05, matOrange, 1.3, 0.7, -0.3, wg);
      // small label plate on each wing so every side reads what it is
      const lbl = new THREE.Mesh(
        new THREE.PlaneGeometry(0.54, 0.155),
        new THREE.MeshBasicMaterial({ map: smallSign('HOLO-TERMINAL', '#5fd0ff'), toneMapped: false })
      );
      lbl.position.set(1.56, 0.9, 0);
      lbl.rotation.set(-Math.PI / 2, 0, 0);
      wg.add(lbl);
    }
    // projector lens in the middle + base ring
    cyl(0.5, 0.6, 0.12, 40, matDark, hx, 0.9, hz);
    torus(0.52, 0.03, matCyan, hx, 0.965, hz);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.94, 56),
      new THREE.MeshBasicMaterial({ map: holoGridTex(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    disc.rotation.x = -Math.PI / 2; disc.position.set(hx, 0.985, hz); group.add(disc);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 1.0, 1.25, 36, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x4fd0ff, transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
    );
    beam.position.set(hx, 1.62, hz); group.add(beam);
    const baseRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.96, 0.02, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    baseRing.rotation.x = Math.PI / 2; baseRing.position.set(hx, 1.0, hz); group.add(baseRing);
    holoScan = torus(0.9, 0.012, matCyan, hx, 1.56, hz, group);

    // --- hologram of station NA-1 -----------------------------------------
    holoSpin.position.set(hx, 2.44, hz);
    group.add(holoSpin);
    const holoTilt = new THREE.Group();
    holoTilt.rotation.x = 0.38;
    holoSpin.add(holoTilt);
    const holoRoot = new THREE.Group();
    holoRoot.scale.setScalar(0.15);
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
    // gun models on the hull hardpoints (shown once bought); every mount key
    // of STATION_MOUNTS gets a model, known kinds keep their custom shapes.
    const addHoloGun = (kind, p) => {
      const x = Array.isArray(p) ? p[0] : p.x, y = Array.isArray(p) ? p[1] : p.y, z = Array.isArray(p) ? p[2] : p.z;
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
      } else if (kind === 'railgun') {
        hb(0.72, 0.42, 1.0, 0, -0.12, 0, mSolid, false, true, gg);
        for (const dz of [-0.16, 0.16]) hc(0.05, 0.07, 2.5, 0, -1.45, dz, 0, 0, 0, mHot, gg);
        for (const y2 of [-0.7, -1.3, -1.9]) hc(0.24, 0.24, 0.06, 0, y2, 0, 0, 0, 0, mWire, gg);
      } else {
        // generic module turret (autocannon, seismic, mass driver, laser beam,
        // orbital strike, collapsar …)
        hb(0.74, 0.42, 0.9, 0, -0.12, 0, mSolid, false, true, gg);
        ho(0.34, 0, -0.02, 0, mWire, gg, 12);
        hc(0.1, 0.14, 1.3, 0, -0.92, 0.06, 0, 0, 0, mHot, gg);
        hc(0.16, 0.16, 0.14, 0, -1.64, 0.06, 0, 0, 0, mHot, gg);
        hb(0.5, 0.14, 0.5, 0, -0.46, 0.06, mFill2, false, true, gg);
      }
      gg.visible = false;
      if (!holoGuns[kind]) holoGuns[kind] = [];
      holoGuns[kind].push(gg);
    };
    const mounts = STATION_MOUNTS || {};
    for (const kind of Object.keys(mounts)) {
      const list = mounts[kind] || [];
      for (let i = 0; i < list.length; i++) addHoloGun(kind, list[i]);
    }
    // floating holo dust around the projection
    {
      const n = 46;
      const pos = new Float32Array(n * 3);
      let s = 4242;
      const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, r = 0.6 + rnd() * 1.3;
        pos[i * 3] = Math.cos(a) * r;
        pos[i * 3 + 1] = (rnd() - 0.5) * 1.7;
        pos[i * 3 + 2] = Math.sin(a) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      holoDust = new THREE.Points(geo, new THREE.PointsMaterial({
        map: glowMap, color: 0x8fe6ff, size: 0.07, transparent: true, opacity: 0.75,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, sizeAttenuation: true,
      }));
      holoDust.position.set(hx, 2.25, hz);
      group.add(holoDust);
    }
    // ring-shaped ceiling fixture + double-sided hanging label
    torus(1.9, 0.035, matCyan, hx, 4.28, hz);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const px = hx + Math.cos(a) * 1.9, pz = hz + Math.sin(a) * 1.9;
      box(0.035, 0.36, 0.035, matSteel, px, 4.46, pz);
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), matCyan);
      sp.position.set(px, 4.27, pz); group.add(sp);
    }
    for (const sx of [-1.25, 1.25]) box(0.045, 0.5, 0.045, matSteel, hx + sx, 4.2, hz);
    rbox(3.3, 0.62, 0.08, 0.04, matDark, hx, 3.92, hz);
    for (const dir of [1, -1]) {
      const sgn = new THREE.Mesh(
        new THREE.PlaneGeometry(3.16, 0.55),
        new THREE.MeshBasicMaterial({ map: makeSign('HOLO-TERMINAL · NA-1', '360° · SCHIFFSBAU · MODULE', '#5fd0ff', 'station'), toneMapped: false })
      );
      sgn.position.set(hx, 3.92, hz + dir * 0.05);
      if (dir < 0) sgn.rotation.y = Math.PI;
      group.add(sgn);
    }
    const hl = new THREE.PointLight(0x5fd0ff, 7, 10, 2);
    hl.position.set(hx, 2.1, hz); group.add(hl);
    // collider: rounded plus shape around the pedestal and its four wings,
    // open on all sides so the player can walk around the terminal freely.
    addCol(hx - 1.25, hx + 1.25, hz - 1.25, hz + 1.25);
    addCol(hx - 1.82, hx + 1.82, hz - 0.36, hz + 0.36);
    addCol(hx - 0.36, hx + 0.36, hz - 1.82, hz + 1.82);
  }

  Object.assign(S, { SPOTS, terminals, lander, holoScreenCanvas, holoScreenTex, drawHoloScreen, holoGuns, holoScan, holoDust, holoEngineGlows, holoSpin, LANDER_SCALE });
}
