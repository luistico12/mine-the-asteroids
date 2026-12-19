import * as THREE from 'three';
import { CABIN_DOOR, ENGINE_DOOR, ROOM, canvasTex, screenTex, signTex, stencilTex } from './interior-tex.js';

// Part 3 of the station interior: built on the shared state object S.
export function interiorPart3(S) {
  const { addCol, box, cyl, group, hazardMat, matBlanket, matBlanketTeal, matCushionOchre, matCyan, matDark, matFabricCream, matFabricNavy, matFabricRust, matFabricTeal, matHull, matHullDim, matLeaf, matLeafHi, matMattress, matMirror, matOrange, matPillow, matRed, matRugWarm, matShadeWarm, matSteel, matWallRoom, matWarm, matWoodDark, pipe, porthole, rbox, scene, torus, wallPlane } = S;
  // ---------------------------------------------------------------------------
  // Small crew cabin (front-left): cozy bunk bed to sleep in, dresser, mirror,
  // warm lamps, rug and porthole
  // ---------------------------------------------------------------------------
  {
    // partition wall along x = -6.73 with an open doorway (z -4.7..-3.5)
    box(0.16, ROOM.h, 3.3, matWallRoom, -6.73, ROOM.h / 2, -6.35);
    box(0.16, ROOM.h - 2.4, CABIN_DOOR.z1 - CABIN_DOOR.z0, matWallRoom, -6.73, (ROOM.h + 2.4) / 2, -4.1);
    box(0.16, ROOM.h, 0.85, matWallRoom, -6.73, ROOM.h / 2, -3.075);
    box(3.35, ROOM.h, 0.16, matWallRoom, -8.325, ROOM.h / 2, -2.73);
    // doorway frame + sign
    for (const z of [CABIN_DOOR.z0 - 0.04, CABIN_DOOR.z1 + 0.04]) box(0.24, 2.48, 0.14, matDark, -6.73, 1.24, z);
    box(0.24, 0.14, 1.44, matDark, -6.73, 2.4, -4.1);
    box(0.04, 0.12, 3.3, matOrange, -6.63, 0.07, -6.35);
    wallPlane(signTex('SCHLAFKABINE', '#ffb14a'), 1.9, 0.36, -6.62, 2.86, -4.1, Math.PI / 2);
    addCol(-10, -6.65, -2.83, -2.63);
    addCol(-6.83, -6.63, -8, CABIN_DOOR.z0);
    addCol(-6.83, -6.63, CABIN_DOOR.z1, -2.63);

    // layered cozy rug by the bed
    rbox(2.25, 0.03, 1.45, 0.02, matRugWarm, -8.05, 0.02, -3.95);
    rbox(1.95, 0.022, 1.15, 0.02, matFabricNavy, -8.05, 0.045, -3.95);
    rbox(1.6, 0.016, 0.1, 0.01, matCushionOchre, -8.05, 0.062, -3.95);

    // --- bunk bed along the outer left wall --------------------------------
    const bx = -9.12, bz = -6.48;
    for (const px of [-9.74, -8.5]) for (const pz of [-7.64, -5.32]) {
      rbox(0.11, 2.5, 0.11, 0.035, matDark, px, 1.25, pz);
      cyl(0.075, 0.09, 0.05, 10, matSteel, px, 2.52, pz);
    }
    // headboard (full height) + footboards
    rbox(1.34, 2.34, 0.08, 0.04, matHull, bx, 1.22, -7.68);
    rbox(0.86, 0.52, 0.07, 0.04, matHull, bx, 0.86, -5.26);
    rbox(0.86, 0.5, 0.07, 0.04, matHull, bx, 1.9, -5.26);
    rbox(1.36, 0.06, 0.1, 0.03, matOrange, bx, 2.4, -7.68);
    // lower bunk: frame, mattress, sheet, pillow, rust duvet
    rbox(1.3, 0.12, 2.42, 0.05, matHullDim, bx, 0.55, bz);
    rbox(1.14, 0.2, 2.2, 0.09, matMattress, bx, 0.7, bz);
    rbox(1.16, 0.08, 0.78, 0.04, matPillow, bx, 0.82, -6.6);
    rbox(0.78, 0.17, 0.44, 0.08, matPillow, bx, 0.9, -7.28);
    rbox(1.17, 0.16, 1.44, 0.07, matBlanket, bx, 0.86, -5.92);
    rbox(1.19, 0.05, 0.22, 0.025, matPillow, bx, 0.95, -6.66);
    // upper bunk
    rbox(1.3, 0.11, 2.42, 0.05, matHullDim, bx, 1.7, bz);
    rbox(1.14, 0.2, 2.2, 0.09, matMattress, bx, 1.86, bz);
    rbox(1.16, 0.08, 0.78, 0.04, matPillow, bx, 1.97, -6.6);
    rbox(0.78, 0.16, 0.44, 0.08, matPillow, bx, 2.05, -7.28);
    rbox(1.17, 0.16, 1.44, 0.07, matBlanketTeal, bx, 2.01, -5.92);
    rbox(1.19, 0.05, 0.22, 0.025, matPillow, bx, 2.1, -6.66);
    // guard rail + folded blanket on the upper bunk
    for (const pz of [-7.3, -6.5, -5.7]) rbox(0.055, 0.42, 0.055, 0.02, matSteel, -8.49, 2.2, pz);
    pipe(-8.49, 2.41, -7.42, -8.49, 2.41, -5.45, 0.032, matSteel, group, 8);
    pipe(-8.49, 2.2, -7.42, -8.49, 2.2, -5.45, 0.022, matSteel, group, 8);
    rbox(0.5, 0.1, 0.42, 0.04, matCushionOchre, -9.0, 2.06, -5.5);
    // ladder on the aisle side
    for (const lz of [-5.62, -5.22]) pipe(-8.44, 0.32, lz, -8.44, 2.02, lz, 0.032, matSteel, group, 8);
    for (let i = 0; i < 4; i++) rbox(0.07, 0.055, 0.42, 0.025, matHull, -8.44, 0.6 + i * 0.38, -5.42);
    // privacy curtain rod + tied-back teal curtains
    pipe(-8.47, 2.36, -7.62, -8.47, 2.36, -5.28, 0.022, matSteel, group, 8);
    for (const cz of [-7.35, -5.95]) {
      rbox(0.05, 0.66, 0.44, 0.03, matFabricTeal, -8.47, 2.02, cz);
      rbox(0.075, 0.07, 0.46, 0.03, matOrange, -8.47, 1.86, cz);
    }
    // under-bed drawers
    for (const dz of [-7.1, -6.2]) {
      rbox(1.04, 0.26, 0.76, 0.04, matHullDim, -9.08, 0.26, dz);
      rbox(0.2, 0.045, 0.05, 0.02, matSteel, -8.54, 0.27, dz);
    }
    // reading lamps above the headboard
    for (const ly of [1.28, 2.48]) {
      rbox(0.06, 0.14, 0.14, 0.03, matDark, -9.93, ly, -7.2);
      pipe(-9.9, ly, -7.2, -9.62, ly + 0.12, -7.2, 0.018, matSteel, group, 6);
      const sh = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 14, 1, true), matShadeWarm);
      sh.position.set(-9.58, ly + 0.08, -7.2); sh.rotation.z = -1.05; group.add(sh);
    }
    // slippers + folded loungewear on the rug
    rbox(0.12, 0.05, 0.28, 0.03, matFabricNavy, -8.42, 0.08, -4.9);
    rbox(0.12, 0.05, 0.28, 0.03, matFabricNavy, -8.24, 0.08, -4.82);
    rbox(0.42, 0.12, 0.34, 0.04, matFabricCream, -7.45, 0.11, -4.55);
    rbox(0.4, 0.1, 0.32, 0.04, matFabricTeal, -7.45, 0.21, -4.55);
    addCol(-10, -8.38, -7.82, -5.16);

    // --- dresser with mirror, lamp and small things -------------------------
    rbox(0.72, 0.8, 0.9, 0.06, matHull, -7.32, 0.43, -7.35);
    rbox(0.78, 0.055, 0.96, 0.03, matWoodDark, -7.32, 0.86, -7.35);
    for (const px of [-7.6, -7.04]) for (const pz of [-7.72, -6.98]) cyl(0.03, 0.035, 0.07, 8, matDark, px, 0.035, pz);
    for (let i = 0; i < 3; i++) {
      rbox(0.035, 0.21, 0.78, 0.015, matHullDim, -6.955, 0.26 + i * 0.24, -7.35);
      rbox(0.03, 0.03, 0.26, 0.012, matSteel, -6.93, 0.3 + i * 0.24, -7.35);
    }
    // mirror on the wall above the dresser
    rbox(0.82, 0.9, 0.06, 0.04, matDark, -7.3, 1.72, -7.95);
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.76), matMirror);
    mirror.position.set(-7.3, 1.72, -7.915); group.add(mirror);
    rbox(0.86, 0.05, 0.08, 0.025, matOrange, -7.3, 2.18, -7.94);
    // warm lamp on the dresser
    cyl(0.085, 0.11, 0.06, 14, matDark, -7.3, 0.92, -7.44);
    cyl(0.022, 0.026, 0.26, 10, matSteel, -7.3, 1.07, -7.44);
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.17, 0.2, 18, 1, true), matShadeWarm);
    lampShade.position.set(-7.3, 1.26, -7.44); group.add(lampShade);
    cyl(0.16, 0.16, 0.025, 16, matSteel, -7.3, 1.365, -7.44);
    const cabinLamp = new THREE.PointLight(0xffb877, 3.6, 6, 2);
    cabinLamp.position.set(-7.28, 1.32, -6.95);
    scene.add(cabinLamp);
    // books, mug and a little succulent on the dresser top
    rbox(0.3, 0.045, 0.22, 0.015, matFabricRust, -7.52, 0.91, -7.1);
    rbox(0.27, 0.04, 0.2, 0.015, matFabricTeal, -7.52, 0.955, -7.12);
    rbox(0.25, 0.035, 0.18, 0.015, matCushionOchre, -7.52, 0.995, -7.1);
    cyl(0.04, 0.034, 0.085, 12, matOrange, -7.03, 0.935, -7.05);
    cyl(0.06, 0.045, 0.08, 12, matHull, -7.04, 0.93, -7.5);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26;
      const lf = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), matLeafHi);
      lf.scale.set(0.03, 0.075, 0.045); lf.position.set(-7.04 + Math.cos(a) * 0.035, 1.02, -7.5 + Math.sin(a) * 0.035); lf.rotation.z = Math.cos(a) * 0.7; lf.rotation.x = Math.sin(a) * 0.7; group.add(lf);
    }
    addCol(-7.74, -6.9, -7.86, -6.86);
    // hooks with jacket + helmet on the partition wall next to the door
    rbox(0.06, 0.1, 0.62, 0.025, matWoodDark, -6.84, 1.88, -3.08);
    for (const pz of [-3.26, -3.08, -2.9]) { const peg = cyl(0.02, 0.02, 0.1, 8, matSteel, -6.79, 1.86, pz); peg.rotation.z = Math.PI / 2; }
    rbox(0.16, 0.62, 0.4, 0.07, matOrange, -6.94, 1.5, -3.16);
    rbox(0.12, 0.2, 0.34, 0.05, matFabricCream, -6.93, 1.74, -3.16);
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), matCushionOchre);
    hat.position.set(-6.94, 1.62, -2.88); hat.rotation.x = Math.PI / 2; group.add(hat);
    const hatBrim = cyl(0.155, 0.155, 0.025, 16, matCushionOchre, -6.94, 1.62, -2.86); hatBrim.rotation.x = Math.PI / 2;
    // porthole in the cabin
    porthole(-9.97, 2.55, -4.15, 1, 3);
  }

  // ---------------------------------------------------------------------------
  // Ship engine room (left wall): main thruster, pump, control board
  // ---------------------------------------------------------------------------
  {
    box(0.16, ROOM.h, 2.9, matWallRoom, -6.73, ROOM.h / 2, 4.45);
    box(0.16, ROOM.h - 2.4, ENGINE_DOOR.z1 - ENGINE_DOOR.z0, matWallRoom, -6.73, (ROOM.h + 2.4) / 2, 6.5);
    box(0.16, ROOM.h, 0.9, matWallRoom, -6.73, ROOM.h / 2, 7.55);
    box(3.35, ROOM.h, 0.16, matWallRoom, -8.325, ROOM.h / 2, 3.08);
    box(3.35, ROOM.h, 0.16, matWallRoom, -8.325, ROOM.h / 2, 7.92);
    for (const z of [ENGINE_DOOR.z0 - 0.04, ENGINE_DOOR.z1 + 0.04]) box(0.24, 2.48, 0.14, matDark, -6.73, 1.24, z);
    box(0.24, 0.14, 1.44, matDark, -6.73, 2.4, 6.5);
    box(0.04, 0.12, 2.9, matOrange, -6.63, 0.07, 4.45);
    wallPlane(signTex('MASCHINENRAUM', '#5fd0ff'), 2.0, 0.36, -6.62, 2.86, 6.5, Math.PI / 2);
    addCol(-10, -6.65, 2.98, 3.18);
    addCol(-10, -6.65, 7.82, 8.02);
    addCol(-6.83, -6.63, 3.0, ENGINE_DOOR.z0);
    addCol(-6.83, -6.63, ENGINE_DOOR.z1, 8.02);

    // hazard strip on the floor in front of the thruster
    box(2.6, 0.02, 0.24, hazardMat, -8.55, 0.025, 5.55);
    // main thruster
    cyl(0.9, 1.0, 0.32, 24, matDark, -8.55, 0.16, 4.45);
    torus(0.92, 0.06, matOrange, -8.55, 0.33, 4.45);
    cyl(0.62, 0.72, 1.7, 24, matSteel, -8.55, 1.18, 4.45);
    torus(0.68, 0.06, matOrange, -8.55, 0.62, 4.45);
    torus(0.66, 0.045, matDark, -8.55, 1.18, 4.45);
    torus(0.64, 0.06, matOrange, -8.55, 1.74, 4.45);
    // glowing inspection window facing the room
    rbox(0.1, 1.04, 0.44, 0.04, matDark, -7.93, 1.2, 4.45);
    rbox(0.06, 0.86, 0.22, 0.03, matWarm, -7.88, 1.2, 4.45);
    // top cap + exhaust pipe to the ceiling
    cyl(0.5, 0.62, 0.28, 20, matDark, -8.55, 2.18, 4.45);
    torus(0.62, 0.055, matOrange, -8.55, 2.33, 4.45);
    pipe(-8.55, 2.32, 4.45, -8.55, 4.7, 4.45, 0.09, matSteel);
    pipe(-9.05, 2.0, 4.45, -9.85, 2.0, 4.45, 0.065, matOrange);
    pipe(-9.85, 2.0, 4.45, -9.85, 4.7, 4.45, 0.065, matOrange);
    // stencil marking on the base
    wallPlane(stencilTex('M-1', 'rgba(232,179,32,0.78)'), 0.9, 0.45, -8.55, 1.02, 5.13, 0);
    addCol(-9.5, -7.55, 3.5, 5.42);

    // pump unit against the back wall
    rbox(1.3, 0.95, 1.45, 0.12, matHullDim, -9.1, 0.48, 6.6);
    const pumpDir = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.25, 18), matSteel);
    pumpDir.rotation.z = Math.PI / 2; pumpDir.position.set(-9.1, 1.22, 6.6); group.add(pumpDir);
    for (const px of [-9.62, -8.58]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.14, 18), matOrange);
      band.rotation.z = Math.PI / 2; band.position.set(px, 1.22, 6.6); group.add(band);
    }
    pipe(-9.1, 1.52, 6.6, -9.1, 1.8, 5.3, 0.06, matOrange);
    pipe(-9.1, 1.8, 5.3, -9.45, 1.8, 5.3, 0.06, matOrange);
    addCol(-9.85, -8.35, 5.85, 7.35);

    // control board on the end wall
    rbox(1.3, 0.9, 0.14, 0.05, matDark, -7.75, 1.6, 7.8);
    const mon = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.62), new THREE.MeshBasicMaterial({ map: screenTex('TRIEBWERK', 'Schiffmaschine', '#5fd0ff'), toneMapped: false }));
    mon.position.set(-7.75, 1.66, 7.715); mon.rotation.y = Math.PI; group.add(mon);
    rbox(1.2, 0.28, 0.34, 0.05, matDark, -7.75, 0.98, 7.68);
    for (const [i, m] of [[-0.38, matCyan], [0, matWarm], [0.38, matRed]]) box(0.1, 0.06, 0.04, m, -7.75 + i, 1.0, 7.5);

    const engLamp = new THREE.PointLight(0xffbf8a, 4.2, 6.5, 2);
    engLamp.position.set(-8.1, 2.7, 5.9);
    scene.add(engLamp);
  }

  // ---------------------------------------------------------------------------
  // Cozy seating helpers: sofas, armchairs, coffee tables, lamps, plants, rugs
  // ---------------------------------------------------------------------------
  const posterTex = (title, sub, bgA, bgB, accent, kind = 0) => canvasTex(384, 512, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, bgA); bg.addColorStop(1, bgB);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = accent; g.lineWidth = 10; g.strokeRect(16, 16, w - 32, h - 32);
    g.save(); g.beginPath(); g.rect(26, 26, w - 52, h - 150); g.clip();
    if (kind === 0) {
      const pg = g.createRadialGradient(w * 0.42, 150, 10, w * 0.5, 180, 110);
      pg.addColorStop(0, '#ffd9a0'); pg.addColorStop(0.45, '#f08a4a'); pg.addColorStop(1, '#7a2e1e');
      g.fillStyle = pg; g.beginPath(); g.arc(w * 0.5, 180, 92, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,225,180,0.85)'; g.lineWidth = 10;
      g.beginPath(); g.ellipse(w * 0.5, 180, 150, 34, -0.32, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#1a2436';
      g.beginPath(); g.moveTo(0, 340); g.lineTo(90, 250); g.lineTo(160, 300); g.lineTo(240, 220); g.lineTo(320, 290); g.lineTo(w, 250); g.lineTo(w, 380); g.lineTo(0, 380); g.closePath(); g.fill();
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + (i % 3) * 0.2})`; g.beginPath(); g.arc((i * 97) % w, 40 + (i * 53) % 150, 1.6, 0, Math.PI * 2); g.fill(); }
    } else {
      const pg = g.createRadialGradient(w * 0.4, 170, 20, w * 0.5, 200, 190);
      pg.addColorStop(0, '#9a9388'); pg.addColorStop(0.6, '#55504a'); pg.addColorStop(1, '#15161c');
      g.fillStyle = pg; g.beginPath(); g.arc(w * 0.5, 200, 128, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(20,18,18,0.4)';
      for (const [cx, cy, cr] of [[150, 180, 26], [232, 236, 20], [196, 130, 15], [128, 258, 17], [252, 160, 11]]) { g.beginPath(); g.ellipse(cx, cy, cr, cr * 0.55, 0.3, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#e9e4d8'; g.fillRect(w * 0.5 - 26, 66, 52, 22); g.fillStyle = '#3f74c8'; g.fillRect(w * 0.5 - 86, 70, 52, 12); g.fillRect(w * 0.5 + 34, 70, 52, 12); g.fillStyle = '#e2662a'; g.fillRect(w * 0.5 - 26, 80, 52, 6);
    }
    g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#f6fbff'; g.font = '800 40px "Baloo 2", Arial, sans-serif';
    if (g.measureText(title).width > w - 70) g.font = '800 28px "Baloo 2", Arial, sans-serif';
    g.fillText(title, w / 2, h - 96);
    g.fillStyle = accent; g.font = '700 21px "Nunito", Arial, sans-serif';
    g.fillText(sub, w / 2, h - 52);
  });
  const addSofa = ({ x, z, rot = 0, w = 2.3, fabric, fabricHi, accent = matOrange, pillows = [], throwMat = null }) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; group.add(g);
    const d = 0.9;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(0.035, 0.03, 0.1, 8, matSteel, sx * (w / 2 - 0.16), 0.05, sz * (d / 2 - 0.14), g);
    rbox(w - 0.1, 0.2, d - 0.12, 0.05, matDark, 0, 0.2, 0, g);
    rbox(w, 0.72, 0.2, 0.09, fabric, 0, 0.64, -d / 2 + 0.1, g);
    const n = w >= 2.0 ? 3 : (w >= 1.3 ? 2 : 1);
    const cw = (w - 0.46) / n;
    for (let i = 0; i < n; i++) {
      const cx = -(w - 0.46) / 2 + cw / 2 + i * cw;
      const back = rbox(cw - 0.045, 0.47, 0.19, 0.08, fabricHi, cx, 0.74, -d / 2 + 0.27, g);
      back.rotation.x = -0.14;
      rbox(cw - 0.045, 0.17, d - 0.28, 0.075, fabricHi, cx, 0.44, 0.1, g);
      rbox(cw - 0.08, 0.028, 0.035, 0.012, accent, cx, 0.37, d / 2 - 0.07, g);
    }
    for (const sx of [-1, 1]) {
      rbox(0.22, 0.57, d, 0.09, fabric, sx * (w / 2 - 0.09), 0.5, 0, g);
      rbox(0.24, 0.055, d - 0.1, 0.025, fabricHi, sx * (w / 2 - 0.09), 0.8, 0, g);
    }
    for (const [px, pz, tilt, pm] of pillows) {
      const p = rbox(0.4, 0.4, 0.14, 0.07, pm, px, 0.74, pz, g);
      p.rotation.x = -0.26; p.rotation.z = tilt;
    }
    if (throwMat) {
      const th = rbox(0.46, 0.045, d - 0.32, 0.02, throwMat, w / 2 - 0.4, 0.56, 0.08, g);
      th.rotation.z = -0.05;
    }
    return g;
  };
  const addArmchair = (opts) => addSofa({ w: 1.04, ...opts });
  const addCoffeeTable = (x, z, radius = 0.5, topMat = matHull, items = true) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
    cyl(radius * 0.6, radius * 0.72, 0.05, 24, matDark, 0, 0.025, 0, g);
    cyl(0.07, 0.09, 0.42, 14, matSteel, 0, 0.25, 0, g);
    cyl(radius, radius, 0.07, 36, topMat, 0, 0.48, 0, g);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.005, 0.03, 8, 40), matOrange);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.47; g.add(rim);
    cyl(radius - 0.17, radius - 0.17, 0.022, 30, matWoodDark, 0, 0.52, 0, g);
    if (items) {
      rbox(0.42, 0.03, 0.28, 0.015, matSteel, -0.08, 0.548, 0.03, g);
      for (const [mx, mz, mc] of [[-0.17, 0.0, matOrange], [-0.01, 0.07, matHull]]) {
        cyl(0.05, 0.04, 0.1, 12, mc, mx, 0.615, mz, g);
        const hnd = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 6, 12, Math.PI), matDark);
        hnd.position.set(mx + 0.058, 0.62, mz); hnd.rotation.z = -Math.PI / 2; g.add(hnd);
      }
      const tab = rbox(0.3, 0.022, 0.2, 0.01, matDark, 0.14, 0.56, -0.13, g); tab.rotation.y = 0.32;
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.15), new THREE.MeshBasicMaterial({ color: 0x5fd0ff, toneMapped: false }));
      scr.rotation.set(-Math.PI / 2, 0, 0.32); scr.position.set(0.14, 0.575, -0.13); g.add(scr);
      cyl(0.105, 0.07, 0.06, 16, matFabricCream, -0.02, 0.565, 0.22, g);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26;
        const snack = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), matCushionOchre);
        snack.position.set(-0.02 + Math.cos(a) * 0.048, 0.605, 0.22 + Math.sin(a) * 0.048); g.add(snack);
      }
    }
    return g;
  };
  const addFloorLamp = (x, z, color = 0xffc080, intensity = 2.6, dist = 5.5) => {
    cyl(0.2, 0.24, 0.035, 18, matDark, x, 0.02, z);
    cyl(0.022, 0.028, 1.5, 10, matSteel, x, 0.77, z);
    cyl(0.2, 0.2, 0.03, 16, matSteel, x, 1.72, z);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.27, 0.34, 22, 1, true), matShadeWarm);
    sh.position.set(x, 1.56, z); group.add(sh);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), matWarm); bulb.position.set(x, 1.5, z); group.add(bulb);
    const l = new THREE.PointLight(color, intensity, dist, 2); l.position.set(x, 1.5, z); group.add(l);
    return l;
  };
  const addPendantLamp = (x, z, drop = 1.35, color = 0xffc98a, intensity = 2.4, dist = 5.5) => {
    pipe(x, ROOM.h, z, x, ROOM.h - drop, z, 0.014, matDark, group, 6);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.27, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), matOrange);
    sh.position.set(x, ROOM.h - drop, z); group.add(sh);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), matShadeWarm);
    inner.position.set(x, ROOM.h - drop - 0.02, z); group.add(inner);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), matWarm); bulb.position.set(x, ROOM.h - drop - 0.09, z); group.add(bulb);
    const l = new THREE.PointLight(color, intensity, dist, 2); l.position.set(x, ROOM.h - drop - 0.16, z); group.add(l);
    return l;
  };
  const addPlant = (x, z, s = 1, potMat = matOrange, potRadius = 0.24) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); group.add(g);
    cyl(potRadius, potRadius * 0.75, 0.36, 18, potMat, 0, 0.18, 0, g);
    cyl(potRadius + 0.022, potRadius + 0.022, 0.055, 18, potMat, 0, 0.375, 0, g);
    cyl(potRadius - 0.03, potRadius - 0.03, 0.03, 18, matWoodDark, 0, 0.4, 0, g);
    const leafGeo = new THREE.SphereGeometry(1, 10, 8);
    let seed = Math.round(Math.abs(x) * 100 + Math.abs(z) * 37) || 7;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.4;
      const tilt = 0.42 + rnd() * 0.45;
      const len = 0.32 + rnd() * 0.2;
      const lf = new THREE.Mesh(leafGeo, i % 2 ? matLeaf : matLeafHi);
      lf.scale.set(0.07, len, 0.17 + rnd() * 0.06);
      lf.position.set(Math.cos(a) * (potRadius - 0.08), 0.46 + len * 0.72, Math.sin(a) * (potRadius - 0.08));
      lf.rotation.order = 'YXZ';
      lf.rotation.y = -a;
      lf.rotation.x = -tilt;
      g.add(lf);
    }
    for (let i = 0; i < 2; i++) {
      const a = 0.8 + i * 2.5;
      const st = cyl(0.018, 0.024, 0.6 + i * 0.18, 8, matLeaf, Math.cos(a) * 0.06, 0.66 + i * 0.09, Math.sin(a) * 0.06, g);
      st.rotation.z = (i ? -1 : 1) * 0.14;
      const top = new THREE.Mesh(leafGeo, matLeafHi);
      top.scale.set(0.085, 0.32, 0.17);
      top.position.set(st.position.x + (i ? 0.06 : -0.06), 0.98 + i * 0.17, st.position.z);
      top.rotation.z = (i ? 1 : -1) * 0.5;
      g.add(top);
    }
    return g;
  };
  const addRug = (x, z, w, d, baseMat, innerMat, accentMat = matCushionOchre, rot = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; group.add(g);
    rbox(w, 0.03, d, 0.02, baseMat, 0, 0.022, 0, g);
    rbox(w - 0.26, 0.022, d - 0.26, 0.02, innerMat, 0, 0.042, 0, g);
    rbox(w - 0.6, 0.016, 0.1, 0.01, accentMat, 0, 0.056, 0, g);
  };
  const addPoster = (tex, w, h, x, y, z, ry) => {
    const fr = rbox(w + 0.12, h + 0.12, 0.06, 0.03, matDark, x, y, z, group);
    fr.rotation.y = ry;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    p.position.set(x + Math.sin(ry) * 0.035, y, z + Math.cos(ry) * 0.035); p.rotation.y = ry; group.add(p);
  };

  Object.assign(S, { posterTex, addSofa, addArmchair, addCoffeeTable, addFloorLamp, addPendantLamp, addPlant, addRug, addPoster });
}
