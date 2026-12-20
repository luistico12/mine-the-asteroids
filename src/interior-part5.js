import * as THREE from 'three';
import { audio } from './audio.js';
import { earthDrift, ORBIT_START_THETA } from './orbit.js';
import { signTex as makeSign } from './terminals.js';
import { EYE, RADIUS, ROOM, SPAWN, SPRINT, WALK, HOLO, clamp, signTex } from './interior-tex.js';
import { SEAT_SPOTS, SEAT_BY_ID } from './interior-seats.js';
import { placeInteriorEarth, EARTH_BASE } from './interior-sky.js';

// Part 5 of the station interior: controller, interaction (terminals, beds,
// usable seats) and the per-frame update loop.
export function interiorPart5(S) {
  const { SPOTS, addCol, addRug, box, camera, colliders, cyl, drawBoard, drawHoloScreen, drawPorthole, drawWindowOverlay, group, holoDust, holoEngineGlows, holoGuns, holoScan, holoSpin, hooks, lander, matCushionOchre, matDark, matFabricCream, matFabricNavy, matFabricRust, matFabricTeal, matHull, matOrange, matRed, matRug, matRugWarm, portholes, posterTex, rbox, scene, sky, terminals, torus, vistaSpin, wallPlane, world } = S;
  const earth = sky ? sky.earth : null;
  const ALL_SPOTS = SPOTS.concat(SEAT_SPOTS);

  // ---------------------------------------------------------------------------
  // Furniture & props: two cozy lounge corners, plants, rugs
  // ---------------------------------------------------------------------------
  const addCrate = (x, z, size, orange = false, rot = 0, y0 = 0, solid = true) => {
    const g = new THREE.Group(); g.position.set(x, y0, z); g.rotation.y = rot; group.add(g);
    rbox(size, size, size, 0.08, orange ? matOrange : matHull, 0, size / 2, 0, g);
    rbox(size * 1.02, size * 0.12, size * 1.02, 0.03, matDark, 0, size * 0.55, 0, g);
    rbox(size * 0.46, size * 0.03, size * 0.47, 0.015, matDark, 0, size + 0.005, 0, g);
    rbox(size * 0.2, size * 0.04, size * 0.21, 0.015, orange ? matHull : matOrange, 0, size + 0.03, 0, g);
    if (solid) {
      const half = size / 2 + 0.03;
      addCol(x - half, x + half, z - half, z + half);
    }
  };
  const addBarrel = (x, z, colorMat = matHull, h = 1.05, r = 0.3) => {
    cyl(r, r, h, 16, colorMat, x, h / 2, z);
    torus(r + 0.01, 0.025, matDark, x, h * 0.3, z);
    torus(r + 0.01, 0.025, matDark, x, h * 0.72, z);
    cyl(r * 0.4, r * 0.4, 0.07, 12, matDark, x, h + 0.03, z);
  };

  // No loose floor mats or painted rectangles on the open deck: the floor
  // stays clean deck plating.

  // ---------------------------------------------------------------------------
  // Lounge 1 "Sternen-Lounge": front right, under the info board and porthole
  // ---------------------------------------------------------------------------
  {
    addRug(6.55, -5.85, 3.1, 2.35, matFabricNavy, matFabricTeal, matCushionOchre);
    // (sofa, armchair, lamps, tables and plants are added in part 3 helpers;
    //  the actual furniture placement lives in part 3b below so the rug and
    //  lights are already on S)
    if (S.addSofa) S.addSofa({
      x: 7.1, z: -7.18, rot: 0, w: 2.5, fabric: matFabricTeal, fabricHi: S.matFabricTealHi, accent: matOrange,
      pillows: [[-0.78, -0.16, -0.22, matCushionOchre], [0.82, -0.17, 0.2, matFabricCream], [0.06, -0.18, 0.08, matFabricRust]],
      throwMat: matFabricCream,
    });
    addCol(5.7, 8.48, -7.76, -6.66);
    if (S.addFloorLamp) S.addFloorLamp(5.38, -7.15, 0xffc080, 2.8, 6);
    addCol(5.12, 5.66, -7.42, -6.88);
    if (S.addCoffeeTable) S.addCoffeeTable(6.85, -5.82, 0.52, matHull, true);
    addCol(6.3, 7.4, -6.37, -5.27);
    if (S.addArmchair) S.addArmchair({
      x: 5.22, z: -5.55, rot: 1.72, fabric: matFabricRust, fabricHi: S.matFabricRustHi, accent: matCushionOchre,
      pillows: [[-0.06, -0.16, 0.12, matFabricCream]], throwMat: matFabricNavy,
    });
    addCol(4.6, 5.9, -6.2, -4.95);
    // knitted pouf
    cyl(0.32, 0.36, 0.36, 22, matFabricCream, 7.82, 0.2, -5.48);
    cyl(0.3, 0.32, 0.04, 22, matCushionOchre, 7.82, 0.4, -5.48);
    const poufBand = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.018, 6, 26), matFabricRust);
    poufBand.rotation.x = Math.PI / 2; poufBand.position.set(7.82, 0.2, -5.48); group.add(poufBand);
    addCol(7.48, 8.14, -5.8, -5.16);
    // poster on the right wall + tall plant in the corner
    if (S.addPoster) S.addPoster(posterTex('ORBIT · NA-1', 'ASTEROID 2037 XK · KARTE 04', '#0b1c30', '#123a5c', '#ffb14a', 0), 0.6, 0.84, 9.86, 2.5, -5.36, -Math.PI / 2);
    if (S.addPlant) S.addPlant(9.05, -6.22, 1.05, matOrange, 0.26);
    addCol(8.66, 9.36, -6.54, -5.9);
    // small notice strip on the hull panel under the window
    wallPlane(signTex('CREW DECK · NA-1', '#ffb14a'), 1.7, 0.28, 2.9, 0.62, -7.91, 0);
  }

  // ---------------------------------------------------------------------------
  // Lounge 2 "Crew-Lounge": back left, coffee corner
  // ---------------------------------------------------------------------------
  {
    addCrate(-9.38, 9.92, 1.05, true, 0.08);
    addCrate(-9.36, 9.92, 0.62, false, -0.18, 1.05, false);
    addBarrel(-9.62, 10.62, matOrange, 0.9, 0.24);
    addCol(-9.95, -8.78, 9.36, 10.9);
    addRug(-5.95, 9.2, 3.5, 2.6, matFabricRust, matFabricCream, matFabricTeal);
    if (S.addSofa) S.addSofa({
      x: -5.95, z: 10.22, rot: Math.PI, w: 2.45, fabric: matFabricRust, fabricHi: S.matFabricRustHi, accent: matOrange,
      pillows: [[-0.78, -0.16, 0.2, matCushionOchre], [0.8, -0.17, -0.2, matFabricTeal], [-0.05, -0.18, 0.06, matFabricCream]],
      throwMat: matFabricTeal,
    });
    addCol(-7.8, -4.5, 9.72, 10.76);
    if (S.addFloorLamp) S.addFloorLamp(-7.42, 10.18, 0xffb870, 2.8, 6);
    addCol(-7.68, -7.14, 9.94, 10.46);
    if (S.addCoffeeTable) S.addCoffeeTable(-5.95, 9.32, 0.5, matHull, true);
    addCol(-6.47, -5.43, 8.8, 9.84);
    if (S.addArmchair) S.addArmchair({
      x: -4.28, z: 9.05, rot: -1.42, fabric: matFabricTeal, fabricHi: S.matFabricTealHi, accent: matCushionOchre,
      pillows: [[-0.08, -0.16, -0.1, matFabricCream]], throwMat: matFabricRust,
    });
    addCol(-4.9, -3.66, 8.45, 9.66);
    if (S.addPendantLamp) S.addPendantLamp(-5.95, 9.25, 1.35, 0xffc98a, 2.6, 6);
    if (S.addPlant) S.addPlant(-7.92, 10.5, 0.92, matHull, 0.22);
    addCol(-8.22, -7.62, 10.2, 10.8);
    // wall sign + poster
    rbox(3.24, 0.66, 0.08, 0.04, matDark, -5.95, 3.02, 10.95);
    {
      const sgn = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.58), new THREE.MeshBasicMaterial({ map: makeSign('CREW-LOUNGE · NA-1', 'KAFFEE · FUNK · AUSSICHT', '#ffb14a', 'station'), toneMapped: false }));
      sgn.position.set(-5.95, 3.02, 10.895); sgn.rotation.y = Math.PI; group.add(sgn);
    }
    box(3.1, 0.05, 0.04, matOrange, -5.95, 2.65, 10.9);
    if (S.addPoster) S.addPoster(posterTex('2037 XK', 'CREW-LOUNGE · SCHICHT 03', '#140f1e', '#3a1c3a', '#e7a94a', 1), 0.64, 0.86, -9.93, 2.85, 8.6, Math.PI / 2);
  }

  // wall life: red emergency lamps on the back wall (left and right of the gate)
  for (const x of [-3.75, 3.75]) {
    box(0.28, 0.14, 0.1, matDark, x, 3.35, 10.9);
    box(0.2, 0.08, 0.06, matRed, x, 3.35, 10.84);
  }

  // ---------------------------------------------------------------------------
  // First-person controller (single deck, flat floor)
  // ---------------------------------------------------------------------------
  const state = {
    active: false, yaw: SPAWN.yaw, pitch: -0.02, nearInteract: null, touchMode: false, moving: false,
    sitting: null, sitYaw: 0, sitPitch: -0.05,
  };
  const pos = new THREE.Vector3(SPAWN.x, 0, SPAWN.z);
  const camPos = new THREE.Vector3(SPAWN.x, EYE, SPAWN.z);
  const vel = { x: 0, z: 0 };
  const keys = new Set();
  const touch = { x: 0, y: 0 };
  let nearId = null, bobPhase = 0, stepDist = 0;

  const collide = () => {
    for (const b of colliders) {
      const cx = clamp(pos.x, b.x0, b.x1), cz = clamp(pos.z, b.z0, b.z1);
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 > RADIUS * RADIUS) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        pos.x = cx + (dx / d) * RADIUS; pos.z = cz + (dz / d) * RADIUS;
      } else {
        const l = pos.x - b.x0, r = b.x1 - pos.x, t = pos.z - b.z0, bt = b.z1 - pos.z;
        const m = Math.min(l, r, t, bt);
        if (m === l) pos.x = b.x0 - RADIUS; else if (m === r) pos.x = b.x1 + RADIUS;
        else if (m === t) pos.z = b.z0 - RADIUS; else pos.z = b.z1 + RADIUS;
      }
    }
    pos.x = clamp(pos.x, ROOM.x0 + RADIUS + 0.25, ROOM.x1 - RADIUS - 0.25);
    pos.z = clamp(pos.z, ROOM.z0 + RADIUS + 0.25, ROOM.z1 - RADIUS - 0.25);
  };

  const SIT_PROMPT = 'Aufstehen (E / W) · Umsehen mit der Maus';
  const sitDown = (seat) => {
    state.sitting = seat;
    state.sitYaw = seat.yaw;
    state.sitPitch = -0.05;
    vel.x = 0; vel.z = 0;
    keys.clear();
    state.moving = false;
    nearId = 'aufstehen';
    state.nearInteract = { id: 'aufstehen', label: SIT_PROMPT, short: 'Aufstehen' };
    if (hooks.setPrompt) hooks.setPrompt(SIT_PROMPT);
    audio.click();
  };
  const standUp = () => {
    if (!state.sitting) return;
    const s = state.sitting;
    state.sitting = null;
    pos.set(s.stand.x, 0, s.stand.z);
    collide();
    camPos.set(pos.x, EYE, pos.z);
    vel.x = 0; vel.z = 0;
    state.yaw = state.sitYaw;
    state.pitch = clamp(state.sitPitch, -0.6, 0.6);
    nearId = null;
    state.nearInteract = null;
    if (hooks.setPrompt) hooks.setPrompt(null);
    audio.click();
  };

  const interact = () => {
    if (!state.active) return;
    if (state.sitting) { standUp(); return; }
    if (!state.nearInteract) return;
    const seat = SEAT_BY_ID[state.nearInteract.id];
    if (seat) { sitDown(seat); return; }
    if (state.nearInteract.id === 'aufstehen') { standUp(); return; }
    hooks.useInteract(state.nearInteract.id);
  };

  const onKeyDown = (e) => {
    if (!state.active) return;
    const code = e.code;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
    if (e.repeat) return;
    if (state.sitting) {
      // any sit-up / walk key gets the player back on their feet
      if (['KeyE', 'Enter', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) standUp();
      return;
    }
    keys.add(code);
    if (code === 'KeyE' || code === 'Enter') interact();
  };
  const onKeyUp = (e) => { keys.delete(e.code); };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => keys.clear());

  const setActive = (on) => {
    on = !!on;
    state.active = on;
    if (!on) {
      keys.clear();
      touch.x = 0; touch.y = 0;
      vel.x = 0; vel.z = 0;
      if (!state.sitting) { nearId = null; state.nearInteract = null; }
      state.moving = false;
      if (hooks.setPrompt) hooks.setPrompt(null);
    }
  };

  const enter = () => {
    pos.set(SPAWN.x, 0, SPAWN.z);
    camPos.set(SPAWN.x, EYE, SPAWN.z);
    vel.x = 0; vel.z = 0;
    state.sitting = null;
    state.yaw = SPAWN.yaw; state.pitch = -0.02;
    keys.clear();
    touch.x = 0; touch.y = 0;
    nearId = null; state.nearInteract = null; bobPhase = 0; stepDist = 0;
    state.active = true;
  };

  const onMouseMove = (dx, dy, sens) => {
    if (!state.active) return;
    const k = 0.0022 * sens;
    if (state.sitting) {
      state.sitYaw -= dx * k;
      state.sitPitch = clamp(state.sitPitch - dy * k, -0.8, 0.7);
      return;
    }
    state.yaw -= dx * k;
    state.pitch = clamp(state.pitch - dy * k, -1.25, 1.25);
  };

  let holoSig = '', portTimer = 0;
  let overlayInfo = null;
  let overlayTimer = 0;
  let overlayKey = '';
  const _earthPos = new THREE.Vector3();
  const update = (dt, t, info) => {
    if (info) {
      overlayInfo = info;
      drawBoard(info);
    }
    // NA-1 orbits the asteroid with Earth always on the same side, so Earth
    // stays in place in every window and only grows closer every day. The
    // asteroid itself turns past the panorama window as the station circles
    // it, so the view out of the window changes all the way around.
    const theta = (world && world.station && world.station.state && typeof world.station.state.theta === 'number') ? world.station.state.theta : ORBIT_START_THETA;
    const drift = earthDrift(theta);
    const day = overlayInfo && overlayInfo.day ? overlayInfo.day : 1;
    if (earth) {
      placeInteriorEarth(earth, drift, day, _earthPos);
      earth.surface.rotation.y += dt * 0.007;
      if (earth.clouds) earth.clouds.rotation.y += dt * 0.011;
    }
    if (sky) sky.update(dt, t);
    for (const p of portholes) { p.dx = drift.x; p.dy = drift.y; }
    // The station orbits the asteroid, so the rock turns once per orbit past
    // the panorama window while Earth stays on the same side. The station's
    // guns fire live toward the rock.
    vistaSpin.rotation.y = 0.35 + (theta - ORBIT_START_THETA);
    if (S.updateVistaFx) S.updateVistaFx(dt, t);
    // portholes: live little scene, redrawn about 8 times per second
    portTimer -= dt;
    if (portTimer <= 0) {
      portTimer = 0.12;
      for (const p of portholes) drawPorthole(p, t);
    }
    // terminals (trade window diorama follows the orbit)
    terminals.update(dt, t, theta);
    // lander airlock rings pulse like outside on the asteroid
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
    if (lander && lander.hatchRingMat) lander.hatchRingMat.opacity = 0.45 + pulse * 0.35;
    if (lander && lander.hatchRings) for (const ring of lander.hatchRings) ring.rotation.z = t * 0.6;
    if (lander && lander.beaconMat) lander.beaconMat.emissiveIntensity = 1.1 + pulse * 2.6;
    // freestanding holo terminal animation + gun loadout
    holoSpin.rotation.y += dt * 0.2;
    holoSpin.position.set(HOLO.x, 2.2 + Math.sin(t * 1.1) * 0.035, HOLO.z);
    if (holoScan) holoScan.position.y = 1.62 + ((t * 0.3) % 1) * 1.35;
    if (holoDust) { holoDust.rotation.y = -t * 0.14; holoDust.position.y = 2.25 + Math.sin(t * 0.7) * 0.06; }
    for (let i = 0; i < holoEngineGlows.length; i++) holoEngineGlows[i].material.opacity = 0.4 + 0.22 * Math.sin(t * 5 + i * 1.7);
    const statsNow = hooks.getStats ? hooks.getStats() : null;
    if (statsNow) {
      const shipNow = statsNow.ship || {};
      const sig = `${Object.keys(shipNow).map((k) => `${k}:${shipNow[k] && shipNow[k].lv ? shipNow[k].lv : 0}`).join(',')}|${statsNow.shipUpgrades || 0}|${statsNow.shipLevels || 0}/${statsNow.shipMax || 0}`;
      if (sig !== holoSig) {
        holoSig = sig;
        for (const kind of Object.keys(holoGuns)) {
          const lv = shipNow[kind] && shipNow[kind].lv ? shipNow[kind].lv : 0;
          holoGuns[kind].forEach((g, i) => { g.visible = i < lv; });
        }
        drawHoloScreen(statsNow);
      }
    }
    // live window HUD (progress + ore markers), redrawn a few times per second
    overlayTimer -= dt;
    const key = overlayInfo ? `${Math.round(overlayInfo.remaining)}|${Math.round(overlayInfo.frac * 1000)}|${Math.round(camera.position.x * 10)}|${Math.round(camera.position.z * 10)}|${Math.round(state.yaw * 50)}|${Math.round(state.pitch * 50)}` : 'none';
    if (overlayTimer <= 0 || key !== overlayKey) {
      overlayTimer = 0.11;
      overlayKey = key;
      drawWindowOverlay(overlayInfo);
    }

    if (state.active && !state.sitting) {
      let f = 0, s = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
      f = clamp(f + touch.y, -1, 1);
      s = clamp(s + touch.x, -1, 1);
      const sprint = (keys.has('ShiftLeft') || keys.has('ShiftRight') || (state.touchMode && touch.y > 0.85)) && f > 0.1;
      // forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw)
      const fx = -Math.sin(state.yaw), fz = -Math.cos(state.yaw);
      const rx = Math.cos(state.yaw), rz = -Math.sin(state.yaw);
      let wx = fx * f + rx * s, wz = fz * f + rz * s;
      const wl = Math.hypot(wx, wz);
      if (wl > 1) { wx /= wl; wz /= wl; }
      const max = sprint ? SPRINT : WALK;
      const k = 1 - Math.exp(-14 * dt);
      vel.x += (wx * max - vel.x) * k;
      vel.z += (wz * max - vel.z) * k;
      // Sub-step the move so thin wall colliders resolve cleanly at low frame rates.
      const stepN = Math.max(1, Math.ceil((Math.hypot(vel.x, vel.z) * dt) / 0.09));
      for (let s2 = 0; s2 < stepN; s2++) {
        pos.x += (vel.x * dt) / stepN; pos.z += (vel.z * dt) / stepN;
        collide();
      }
      pos.y = 0;
      const sp = Math.hypot(vel.x, vel.z);
      state.moving = sp > 0.6;
      if (state.moving && !state.touchMode) {
        stepDist += sp * dt;
        if (stepDist > (sprint ? 2.3 : 1.9)) { stepDist = 0; audio.step(); }
      }
      bobPhase += dt * (6.2 + sp * 0.9);

      // nearest terminal / bunk / seat / airlock in front of the player.
      // View-based spots (terminals, beds) win over free spots (lander, holo
      // terminal, seats) when the player actually faces them.
      let best = null, bestScore = Infinity;
      for (const sp2 of ALL_SPOTS) {
        const dx = sp2.x - pos.x, dz = sp2.z - pos.z;
        const d = Math.hypot(dx, dz);
        if (d > sp2.r) continue;
        const freeSpot = sp2.free || sp2.id === 'lander' || sp2.id === 'holo' || sp2.id.startsWith('sitz');
        if (!freeSpot && d > 0.9 && (dx * fx + dz * fz) / d < 0.1) continue;
        const score = d / sp2.r + (freeSpot ? 0.22 : 0);
        if (score < bestScore) { bestScore = score; best = sp2; }
      }
      const key2 = best ? best.id : null;
      if (key2 !== nearId) {
        nearId = key2;
        state.nearInteract = best ? { id: best.id, label: best.label, short: best.short } : null;
        if (hooks.setPrompt) hooks.setPrompt(best ? `${best.label} · E` : null);
      }
    }

    if (state.sitting) {
      // blend the camera smoothly onto the seat, with a light breathing bob
      const st = state.sitting;
      const k = 1 - Math.exp(-13 * dt);
      camPos.x += (st.x - camPos.x) * k;
      camPos.y += (st.eye + Math.sin(t * 1.5) * 0.007 - camPos.y) * k;
      camPos.z += (st.z - camPos.z) * k;
      camera.position.copy(camPos);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(state.sitPitch, state.sitYaw, 0);
    } else {
      const bob = state.active && state.moving ? Math.sin(bobPhase * 2) * 0.03 : 0;
      camPos.set(pos.x, EYE + bob, pos.z);
      camera.position.copy(camPos);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(state.pitch, state.yaw, 0);
    }
  };

  const setTouchMode = (on) => { state.touchMode = !!on; if (!on) { touch.x = 0; touch.y = 0; } };
  const touchMove = (x, y) => { touch.x = clamp(x, -1, 1); touch.y = clamp(y, -1, 1); };
  const touchReset = () => { touch.x = 0; touch.y = 0; };

  return {
    scene, state, pos, update, enter, setActive, interact, onMouseMove, sitDown, standUp,
    setTouchMode, touchMove, touchReset,
    spots: ALL_SPOTS, seats: SEAT_BY_ID, holoSpin, holoGuns, launchTradeRocket: terminals.launchTradeRocket, vistaShot: S.vistaShot, updateVistaFx: S.updateVistaFx, get floorY() { return pos.y; },
    terminals, earthGroup: earth ? earth.group : null, earthBase: EARTH_BASE.clone(),
    get earthTarget() { return terminals.earthTarget; },
    get yaw() { return state.yaw; },
  };
}
