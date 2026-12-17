import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FLOOR_Y, STATION, PAD, SPAWN, TERMINAL_POINT, ROCKET_POINT } from './world.js';
import { ORE_TYPES } from './terrain.js';
import { audio } from './audio.js';

const GRAVITY = 17.5;
const WALK = 5.2;
const SPRINT = 7.8;
const JUMP = 6.7;
const EYE = 1.62;
const RADIUS = 0.36;
const HEIGHT = 1.8;
const STEP = 0.42;
const JET_THRUST = 27;
const JET_DRAIN = 26;
const JET_REGEN = 38;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createPlayer(camera, world, hooks) {
  const rover = world.rover;
  const groundAt = (x, z) => world.groundAt(x, z);
  const pos = new THREE.Vector3(SPAWN.x, SPAWN.y, SPAWN.z);
  const vel = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const state = {
    yaw: SPAWN.yaw, pitch: -0.04, onGround: true, airTime: 0,
    oxygen: 100, jetFuel: 100, toolIndex: 0, flashlightOn: false,
    active: false, pointerLocked: false, respawning: false,
    nearInteract: null, aimInfo: null, jetActive: false, miningActive: false,
    inStation: true, inRover: false, sprinting: false, touchMode: false,
  };

  const keys = new Set();
  let jumpQueued = false;
  let mouseDown = false;
  const touch = { x: 0, y: 0, mine: false, jet: false, brake: false };
  const resetTouch = () => { touch.x = 0; touch.y = 0; touch.mine = false; touch.jet = false; touch.brake = false; };
  let bobPhase = 0, bobAmp = 0, shake = 0, landDip = 0, stepDist = 0;
  let mineSparkTimer = 0, cargoWarnTimer = 0;
  let toolSwayX = 0, toolSwayY = 0, toolKick = 0;

  // -------------------------------------------------------------------------
  // Tool viewmodel
  // -------------------------------------------------------------------------
  const tool = new THREE.Group();
  camera.add(tool);
  const tYellow = new THREE.MeshStandardMaterial({ color: 0xf5b51f, roughness: 0.42, metalness: 0.25 });
  const tDark = new THREE.MeshStandardMaterial({ color: 0x2c2e36, roughness: 0.5, metalness: 0.55 });
  const tMid = new THREE.MeshStandardMaterial({ color: 0x6b707c, roughness: 0.4, metalness: 0.65 });
  const tAccent = new THREE.MeshStandardMaterial({ color: 0xe97f33, roughness: 0.4, metalness: 0.3, emissive: 0x7a3200, emissiveIntensity: 0.5 });
  const tGlow = new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x4fd0c0, emissiveIntensity: 1.6, roughness: 0.3 });
  const tTeal = new THREE.MeshStandardMaterial({ color: 0x3fb8a0, roughness: 0.4, metalness: 0.35 });
  const tHose = new THREE.MeshStandardMaterial({ color: 0x262830, roughness: 0.75, metalness: 0.2 });

  const tAdd = (w, h, d, x, y, z, mat, r = 0.03, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45)), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    tool.add(m); return m;
  };
  // main body
  tAdd(0.17, 0.17, 0.46, 0, 0, 0, tYellow, 0.05);
  tAdd(0.1, 0.05, 0.36, 0, 0.105, -0.02, tDark, 0.02);
  tAdd(0.19, 0.05, 0.1, 0, -0.02, 0.2, tDark, 0.02);
  // rear display
  tAdd(0.13, 0.1, 0.07, 0, 0.115, 0.15, tDark, 0.02);
  tAdd(0.075, 0.04, 0.02, 0, 0.12, 0.19, tTeal, 0.01);
  // hazard stripe
  tAdd(0.175, 0.06, 0.08, 0, 0.0, -0.1, tDark, 0.015);
  // nozzle
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.078, 0.24, 20), tMid);
  nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0, 0, -0.34); tool.add(nozzle);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.022, 10, 24), tAccent);
  ring.position.set(0, 0, -0.26); tool.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 10, 24), tAccent);
  ring2.position.set(0, 0, -0.44); tool.add(ring2);
  const emitter = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20), tGlow);
  emitter.position.set(0, 0, -0.462); emitter.rotation.y = Math.PI; tool.add(emitter);
  // grip
  tAdd(0.09, 0.22, 0.11, 0, -0.17, 0.1, tDark, 0.035, 0.22);
  // side canister
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.2, 16), tTeal);
  can.rotation.x = Math.PI / 2; can.position.set(-0.112, -0.03, 0.03); tool.add(can);
  const canCap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.035, 16), tDark);
  canCap.rotation.x = Math.PI / 2; canCap.position.set(-0.112, -0.03, -0.08); tool.add(canCap);
  const canCap2 = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.035, 16), tDark);
  canCap2.rotation.x = Math.PI / 2; canCap2.position.set(-0.112, -0.03, 0.14); tool.add(canCap2);
  // hose
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.2, 0.2), new THREE.Vector3(0.06, -0.34, 0.34),
    new THREE.Vector3(0.2, -0.44, 0.42), new THREE.Vector3(0.34, -0.52, 0.36),
  ]);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.036, 10, false), tHose);
  tool.add(hose);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0, -0.48);
  tool.add(muzzle);

  const TOOL_BASE = new THREE.Vector3(0.4, -0.34, -0.68);
  tool.position.copy(TOOL_BASE);
  tool.rotation.set(0.05, -0.12, 0.03);
  tool.scale.setScalar(0.92);
  tool.visible = false;
  tool.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });

  // flashlight
  const flashlight = new THREE.SpotLight(0xfff1d6, 0, 46, 0.56, 0.55, 1.1);
  flashlight.position.set(0.18, -0.12, -0.1);
  const flashTarget = new THREE.Object3D();
  flashTarget.position.set(0, -0.05, -6);
  camera.add(flashlight, flashTarget);
  flashlight.target = flashTarget;

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const centerNdc = new THREE.Vector2(0, 0);
  const muzzlePos = new THREE.Vector3();
  const hitPoint = new THREE.Vector3();
  const aimAssistDir = new THREE.Vector3();

  const overlapXZ = (b) => {
    const cx = clamp(pos.x, b.minX, b.maxX);
    const cz = clamp(pos.z, b.minZ, b.maxZ);
    const dx = pos.x - cx, dz = pos.z - cz;
    return dx * dx + dz * dz < RADIUS * RADIUS;
  };

  const insideStation = () => (
    pos.x > STATION.innerMinX && pos.x < STATION.innerMaxX &&
    pos.z > STATION.innerMinZ && pos.z < STATION.innerMaxZ &&
    pos.y < FLOOR_Y + 3.5 && pos.y > FLOOR_Y - 0.5
  );

  const spotFree = (x, z) => {
    if (x > -6.9 && x < 6.9 && z > -22.6 && z < -10.7) return false;
    for (const b of world.colliders) {
      if (b.maxY < groundAt(x, z) + 0.5) continue;
      const cx = clamp(x, b.minX, b.maxX), cz = clamp(z, b.minZ, b.maxZ);
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < (RADIUS + 0.15) * (RADIUS + 0.15)) return false;
    }
    return true;
  };

  const respawn = () => {
    pos.set(SPAWN.x, SPAWN.y, SPAWN.z);
    vel.set(0, 0, 0);
    state.yaw = SPAWN.yaw; state.pitch = -0.04;
    state.onGround = true; state.airTime = 0;
    state.inRover = false;
    mouseDown = false;
    landDip = 0; shake = 0;
    rover.reset();
    tool.visible = state.active;
  };

  const camFree = (x, y, z) => {
    if (x > -6.9 && x < 6.9 && z > -22.6 && z < -10.7 && y < 5.2) return false;
    for (const b of world.colliders) {
      if (x > b.minX - 0.25 && x < b.maxX + 0.25 && y > b.minY - 0.25 && y < b.maxY + 0.25 && z > b.minZ - 0.25 && z < b.maxZ + 0.25) return false;
    }
    return y > groundAt(x, z) + 0.45;
  };
  const _chase = new THREE.Vector3();
  const chaseTarget = (out) => {
    const fx = Math.sin(rover.yaw), fz = Math.cos(rover.yaw);
    const ax = rover.pos.x, ay = rover.pos.y + 2.1, az = rover.pos.z;
    const tx = rover.pos.x - fx * 7.6, ty = rover.pos.y + 3.3, tz = rover.pos.z - fz * 7.6;
    let bestT = 0;
    for (let s = 0.12; s <= 1.0001; s += 0.045) {
      const px = ax + (tx - ax) * s, py = ay + (ty - ay) * s, pz = az + (tz - az) * s;
      if (!camFree(px, py, pz)) break;
      bestT = s;
    }
    // when a wall is close behind, lift the camera above the rover instead of clipping into it
    const lift = (1 - bestT) * 2.6;
    out.set(ax + (tx - ax) * bestT, ay + (ty - ay) * bestT + lift, az + (tz - az) * bestT);
    return out;
  };

  const enterRover = () => {
    if (state.inRover || state.respawning) return;
    state.inRover = true;
    mouseDown = false;
    keys.clear();
    jumpQueued = false;
    touch.mine = false; touch.jet = false; touch.brake = false;
    tool.visible = false;
    state.aimInfo = null;
    state.miningActive = false;
    world.setBeam(false); world.setImpact(false);
    chaseTarget(camPos);
    audio.click();
    hooks.onRover(true);
  };

  const exitRover = () => {
    if (!state.inRover) return;
    state.inRover = false;
    rover.stop();
    keys.clear();
    mouseDown = false;
    touch.mine = false; touch.jet = false; touch.brake = false;
    const cy = Math.cos(rover.yaw), sy = Math.sin(rover.yaw);
    const candidates = [[-2.1, 0], [2.1, 0], [0, -2.9], [0, 2.9]];
    let px = rover.pos.x - cy * 2.1, pz = rover.pos.z + sy * 2.1;
    for (const [lx, lz] of candidates) {
      const wx = rover.pos.x + lx * cy + lz * sy;
      const wz = rover.pos.z - lx * sy + lz * cy;
      if (spotFree(wx, wz)) { px = wx; pz = wz; break; }
    }
    pos.set(px, groundAt(px, pz), pz);
    vel.set(0, 0, 0);
    state.yaw = rover.yaw + Math.PI;
    state.pitch = -0.05;
    state.onGround = true; state.airTime = 0;
    tool.visible = state.active;
    audio.click();
    hooks.onRover(false);
  };

  const interact = () => {
    if (!state.active || state.respawning) return;
    if (state.inRover) exitRover();
    else if (state.nearInteract === 'rover') enterRover();
    else if (state.nearInteract) hooks.onInteract(state.nearInteract);
  };

  const toggleFlashlight = () => {
    state.flashlightOn = !state.flashlightOn;
    flashlight.intensity = state.flashlightOn ? 60 : 0;
    audio.click();
  };

  const setTool = (i) => {
    if (i === 1 && hooks.getStats().beamLevel < 1) { hooks.onToolDenied(1); return; }
    if (i < 0 || i > 1) { hooks.onToolDenied(i); return; }
    if (state.toolIndex === i) return;
    state.toolIndex = i;
    if (i === 1) {
      tAccent.color.setHex(0x3fb8ff); tAccent.emissive.setHex(0x0b4a7a);
      tGlow.emissive.setHex(0x2fa8ff);
    } else {
      tAccent.color.setHex(0xe97f33); tAccent.emissive.setHex(0x7a3200);
      tGlow.emissive.setHex(0x4fd0c0);
    }
    toolKick = 0.08;
    audio.click();
    hooks.onToolChange(i);
  };

  // -------------------------------------------------------------------------
  // Input listeners
  // -------------------------------------------------------------------------
  const onKeyDown = (e) => {
    if (!state.active) return;
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(code);
    if (code === 'Space') jumpQueued = true;
    if (code === 'KeyF') toggleFlashlight();
    if (code === 'Digit1') setTool(0);
    if (code === 'Digit2') setTool(1);
    if (code === 'Digit3' || code === 'Digit4') hooks.onToolDenied(code === 'Digit3' ? 2 : 3);
    if (code === 'KeyE' && (state.pointerLocked || state.touchMode)) interact();
  };
  const onKeyUp = (e) => { keys.delete(e.code); };
  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    if (state.active && state.pointerLocked) mouseDown = true;
  };
  const onMouseUp = (e) => { if (e.button === 0) mouseDown = false; };
  const onBlur = () => { keys.clear(); mouseDown = false; resetTouch(); };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);

  // -------------------------------------------------------------------------
  // Driving
  // -------------------------------------------------------------------------
  const updateDriving = (dt, stats, settings) => {
    const canControl = (state.pointerLocked || state.touchMode) && !state.respawning;
    let fwd = 0, steer = 0;
    if (canControl) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
      fwd = clamp(fwd + touch.y, -1, 1);
      steer = clamp(steer + touch.x, -1, 1);
    }
    rover.update(dt, { fwd, steer, brake: canControl && (keys.has('Space') || touch.brake) });

    // the cabin refills air and jetpack fuel
    state.inStation = false;
    state.oxygen = Math.min(stats.o2Max, state.oxygen + 30 * dt);
    state.jetFuel = Math.min(stats.jetFuelMax, state.jetFuel + 40 * dt);
    state.nearInteract = 'roverExit';
    state.aimInfo = null;
    state.miningActive = false;
    state.jetActive = false;
    state.sprinting = false;
    state.onGround = true;
    jumpQueued = false;
    audio.setLoop('mine', 0);
    audio.setLoop('jet', Math.min(0.1, 0.02 + Math.abs(rover.speed) * 0.006));
    world.setBeam(false); world.setImpact(false);
    tool.visible = false;

    // chase camera (pulled in when a wall or the station is in the way)
    const fx = Math.sin(rover.yaw), fz = Math.cos(rover.yaw);
    chaseTarget(_chase);
    const k = 1 - Math.exp(-7 * dt);
    camPos.x += (_chase.x - camPos.x) * k;
    camPos.y += (_chase.y - camPos.y) * k;
    camPos.z += (_chase.z - camPos.z) * k;
    const cy = Math.max(camPos.y, groundAt(camPos.x, camPos.z) + 0.6);
    camera.position.set(camPos.x, cy, camPos.z);
    camera.lookAt(rover.pos.x + fx * 2.0, rover.pos.y + 1.45, rover.pos.z + fz * 2.0);
  };

  // -------------------------------------------------------------------------
  // Update
  // -------------------------------------------------------------------------
  const update = (dt, stats, settings) => {
    if (!state.active) {
      audio.setLoop('mine', 0); audio.setLoop('jet', 0);
      return;
    }
    if (state.inRover) {
      updateDriving(dt, stats, settings);
      return;
    }
    const locked = state.pointerLocked || state.touchMode;
    const canControl = locked && !state.respawning;

    // look
    camera.rotation.order = 'YXZ';

    // wish direction
    let fwd = 0, strafe = 0;
    if (canControl) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) strafe += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) strafe -= 1;
      fwd = clamp(fwd + touch.y, -1, 1);
      strafe = clamp(strafe + touch.x, -1, 1);
    }
    const sprintKey = canControl && ((keys.has('ShiftLeft') || keys.has('ShiftRight')) || (state.touchMode && touch.y > 0.85)) && fwd > 0;
    const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
    // forward = (-sin, 0, -cos), right = (cos, 0, -sin)
    let wx = -sinY * fwd + cosY * strafe;
    let wz = -cosY * fwd - sinY * strafe;
    const wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }
    const maxSpeed = (sprintKey ? SPRINT : WALK) * stats.speedMul;
    state.sprinting = sprintKey && wl > 0;

    const accel = state.onGround ? 16 : 5.5;
    const k = 1 - Math.exp(-accel * dt);
    vel.x += (wx * maxSpeed - vel.x) * k;
    vel.z += (wz * maxSpeed - vel.z) * k;

    // jump + jetpack
    state.jetActive = false;
    if (jumpQueued && canControl && state.onGround) {
      vel.y = JUMP * stats.jumpMul;
      state.onGround = false;
      state.airTime = 0;
      audio.jump();
    }
    jumpQueued = false;
    const spaceHeld = canControl && (keys.has('Space') || touch.jet);
    if (!state.onGround) {
      state.airTime += dt;
      if (spaceHeld && state.airTime > 0.2 && state.jetFuel > 0 && vel.y < 5.4) {
        vel.y += JET_THRUST * stats.jetThrustMul * dt;
        if (vel.y > 5.4) vel.y = 5.4;
        state.jetFuel = Math.max(0, state.jetFuel - JET_DRAIN * dt);
        state.jetActive = true;
      }
    } else {
      state.jetFuel = Math.min(stats.jetFuelMax, state.jetFuel + JET_REGEN * dt);
    }
    audio.setLoop('jet', state.jetActive ? 0.16 : 0);

    // gravity
    vel.y -= GRAVITY * dt;
    if (vel.y < -30) vel.y = -30;

    // physics substeps
    const wasGround = state.onGround;
    state.onGround = false;
    let landImpact = 0;
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      // vertical
      const prevY = pos.y;
      pos.y += vel.y * h;
      for (const b of world.colliders) {
        if (!overlapXZ(b)) continue;
        if (vel.y <= 0) {
          if (prevY >= b.maxY - STEP - 0.03 && pos.y < b.maxY) {
            pos.y = b.maxY;
            if (vel.y < -9) landImpact = Math.max(landImpact, -vel.y);
            vel.y = 0; state.onGround = true;
          }
        } else if (prevY + HEIGHT <= b.minY + 0.06 && pos.y + HEIGHT > b.minY) {
          pos.y = b.minY - HEIGHT; vel.y = 0;
        }
      }
      // horizontal
      const oldX = pos.x, oldZ = pos.z;
      pos.x += vel.x * h;
      pos.z += vel.z * h;
      for (const b of world.colliders) {
        const bottom = pos.y, top = pos.y + HEIGHT;
        if (top <= b.minY + 0.001 || bottom >= b.maxY - 0.001) continue;
        if (b.maxY - bottom <= STEP && vel.y <= 0.5) continue;
        const cx = clamp(pos.x, b.minX, b.maxX), cz = clamp(pos.z, b.minZ, b.maxZ);
        let dx = pos.x - cx, dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= RADIUS * RADIUS) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2), push = RADIUS - d;
          const nx = dx / d, nz = dz / d;
          pos.x += nx * push; pos.z += nz * push;
          const vn = vel.x * nx + vel.z * nz;
          if (vn < 0) { vel.x -= vn * nx; vel.z -= vn * nz; }
        } else {
          const l = pos.x - b.minX, r = b.maxX - pos.x, f = pos.z - b.minZ, bk = b.maxZ - pos.z;
          const m = Math.min(l, r, f, bk);
          if (m === l) { pos.x = b.minX - RADIUS; if (vel.x > 0) vel.x = 0; }
          else if (m === r) { pos.x = b.maxX + RADIUS; if (vel.x < 0) vel.x = 0; }
          else if (m === f) { pos.z = b.minZ - RADIUS; if (vel.z > 0) vel.z = 0; }
          else { pos.z = b.maxZ + RADIUS; if (vel.z < 0) vel.z = 0; }
        }
      }
      // dug walls are too steep to walk up: block the step (slide along instead)
      if (groundAt(pos.x, pos.z) - pos.y > STEP) {
        const gx = groundAt(pos.x, oldZ);
        const gz = groundAt(oldX, pos.z);
        if (gx - pos.y <= STEP) { pos.z = oldZ; vel.z = 0; }
        else if (gz - pos.y <= STEP) { pos.x = oldX; vel.x = 0; }
        else { pos.x = oldX; pos.z = oldZ; vel.x = 0; vel.z = 0; }
      }
      // terrain / floor / pad
      const gy = groundAt(pos.x, pos.z);
      if (pos.y <= gy) {
        if (vel.y < -9) landImpact = Math.max(landImpact, -vel.y);
        pos.y = gy;
        if (vel.y < 0) vel.y = 0;
        state.onGround = true;
      }
    }
    // settle after horizontal moves (step-up)
    const gyEnd = groundAt(pos.x, pos.z);
    if (pos.y < gyEnd) { pos.y = gyEnd; if (vel.y < 0) vel.y = 0; state.onGround = true; }
    if (pos.y < -8) respawn();

    // keep the player out of the rover body
    {
      const dx = pos.x - rover.pos.x, dz = pos.z - rover.pos.z;
      if (Math.abs(pos.y - rover.pos.y) < 2.4 && Math.abs(dx) < 4 && Math.abs(dz) < 4) {
        const cy = Math.cos(rover.yaw), sy = Math.sin(rover.yaw);
        const lx = dx * cy - dz * sy;
        const lz = dx * sy + dz * cy;
        const hw = 1.32 + RADIUS, hl = 2.05 + RADIUS;
        if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
          let nlx = lx, nlz = lz;
          if (hw - Math.abs(lx) < hl - Math.abs(lz)) nlx = Math.sign(lx || 1) * hw;
          else nlz = Math.sign(lz || 1) * hl;
          pos.x = rover.pos.x + nlx * cy + nlz * sy;
          pos.z = rover.pos.z - nlx * sy + nlz * cy;
        }
      }
    }

    if (landImpact > 0) {
      landDip = Math.min(0.22, landImpact * 0.012);
      if (landImpact > 7) {
        audio.land();
        if (settings.shake) shake = Math.max(shake, Math.min(0.3, landImpact * 0.014));
        hooks.onLand(landImpact);
      }
    }
    if (state.onGround && !wasGround) state.airTime = 0;

    // footsteps
    const hSpeed = Math.hypot(vel.x, vel.z);
    if (state.onGround && hSpeed > 1.2) {
      stepDist += hSpeed * dt;
      if (stepDist > (state.sprinting ? 2.6 : 2.1)) { stepDist = 0; audio.step(); }
    }

    // oxygen
    state.inStation = insideStation();
    if (state.inStation) {
      state.oxygen = Math.min(stats.o2Max, state.oxygen + 32 * dt);
    } else if (!state.respawning) {
      const drain = (1.0 + (state.sprinting ? 0.35 : 0)) * stats.o2DrainMul;
      state.oxygen = Math.max(0, state.oxygen - drain * dt);
      if (state.oxygen <= 0) hooks.onOxygenEmpty();
    }

    // interaction proximity
    state.nearInteract = null;
    if (!state.respawning) {
      const dTerm = Math.hypot(pos.x - TERMINAL_POINT.x, pos.z - TERMINAL_POINT.z);
      const dRocket = Math.hypot(pos.x - ROCKET_POINT.x, pos.z - ROCKET_POINT.z);
      const dRover = Math.hypot(pos.x - rover.pos.x, pos.z - rover.pos.z);
      if (dTerm < 2.3 && pos.y < FLOOR_Y + 1.2) state.nearInteract = 'terminal';
      else if (dRocket < 2.7 && pos.y < 2.2) state.nearInteract = 'rocket';
      else if (dRover < 3.1 && Math.abs(pos.y - rover.pos.y) < 2.6) state.nearInteract = 'rover';
    }

    // -----------------------------------------------------------------------
    // Digging the ground
    // -----------------------------------------------------------------------
    const wantMine = (mouseDown || touch.mine) && canControl;
    let miningNow = false;
    let aim = null;
    const toolId = state.toolIndex === 1 ? 'breitstrahl' : 'laser';
    if (wantMine) {
      raycaster.setFromCamera(centerNdc, camera);
      let res = world.raycastTerrain(raycaster.ray.origin, raycaster.ray.direction, stats.range);
      if (!res && state.touchMode) {
        // touch helper: when the crosshair points at nothing, dig the ground ahead
        const fx = -Math.sin(state.yaw), fz = -Math.cos(state.yaw);
        const ax = pos.x + fx * 3.0, az = pos.z + fz * 3.0;
        aimAssistDir.set(ax - camera.position.x, groundAt(ax, az) + 0.4 - camera.position.y, az - camera.position.z).normalize();
        res = world.raycastTerrain(camera.position, aimAssistDir, stats.range);
      }
      if (res) {
        const vein = res.vein;
        const pct = vein ? Math.max(0, Math.min(1, vein.remaining / vein.total)) : null;
        aim = { name: vein ? vein.name : 'Gestein', pct, full: false };
        if (!hooks.canMine()) {
          aim.full = true;
          cargoWarnTimer -= dt;
          if (cargoWarnTimer <= 0) { cargoWarnTimer = 2.4; hooks.onCargoFull(); }
        } else {
          miningNow = true;
          const power = 1.6 * stats.mineMul * (toolId === 'breitstrahl' ? 1.2 : 1);
          const radius = toolId === 'breitstrahl' ? 1.75 : 1.15;
          const digRes = world.dig(res.point, dt, power, radius);
          hitPoint.copy(res.point);
          muzzle.getWorldPosition(muzzlePos);
          const beamColor = toolId === 'breitstrahl' ? 'cyan' : 'orange';
          world.setBeam(true, muzzlePos, hitPoint, beamColor);
          world.setImpact(true, hitPoint, beamColor);
          mineSparkTimer -= dt;
          if (mineSparkTimer <= 0) {
            mineSparkTimer = 0.055;
            const oreKey = vein ? vein.key : null;
            world.spawnSparks(hitPoint, oreKey ? ORE_TYPES[oreKey].spark : 0xffb347, 3, 3.4);
            if (oreKey && Math.random() < 0.55) world.spawnChunks(hitPoint, ORE_TYPES[oreKey].chunk, 1);
            else if (!oreKey && Math.random() < 0.22) world.spawnChunks(hitPoint, 0x9c8b78, 1);
          }
          toolKick = Math.max(toolKick, 0.03);
          if (settings.shake) shake = Math.max(shake, 0.035);
          if (digRes.dugM3 > 0 || Object.keys(digRes.ore).length > 0) hooks.onDig(digRes);
        }
      }
    }
    if (!miningNow) {
      world.setBeam(false);
      world.setImpact(false);
    }
    state.miningActive = miningNow;
    state.aimInfo = aim;
    audio.setLoop('mine', miningNow ? 0.11 : 0);

    // -----------------------------------------------------------------------
    // Camera
    // -----------------------------------------------------------------------
    const speedFactor = clamp(hSpeed / SPRINT, 0, 1);
    bobAmp += ((state.onGround ? speedFactor : 0) - bobAmp) * (1 - Math.exp(-10 * dt));
    bobPhase += dt * (6.5 + speedFactor * 5.5);
    const bobY = settings.bob ? Math.sin(bobPhase * 2) * 0.032 * bobAmp : 0;
    const bobX = settings.bob ? Math.cos(bobPhase) * 0.022 * bobAmp : 0;
    landDip += (0 - landDip) * (1 - Math.exp(-11 * dt));
    shake = Math.max(0, shake - dt * 1.4);
    const sh = settings.shake ? shake : 0;
    const shX = (Math.random() - 0.5) * sh * 0.25, shY = (Math.random() - 0.5) * sh * 0.25;
    camera.position.set(pos.x + bobX * 0.4 + shX, pos.y + EYE + bobY - landDip + shY, pos.z);
    const strafeTilt = clamp(-strafe * 0.012 * speedFactor, -0.02, 0.02);
    camera.rotation.set(state.pitch + shY * 0.4, state.yaw + shX * 0.4, strafeTilt + (Math.random() - 0.5) * sh * 0.05);

    // tool sway + bob
    toolSwayX += (clamp(-strafe * 0.03, -0.04, 0.04) - toolSwayX) * (1 - Math.exp(-8 * dt));
    toolSwayY += ((state.onGround ? Math.sin(bobPhase * 2) * 0.012 * bobAmp : clamp(-vel.y * 0.004, -0.05, 0.05)) - toolSwayY) * (1 - Math.exp(-8 * dt));
    toolKick += (0 - toolKick) * (1 - Math.exp(-14 * dt));
    tool.position.set(
      TOOL_BASE.x + toolSwayX + (Math.random() - 0.5) * (miningNow ? 0.006 : 0),
      TOOL_BASE.y + toolSwayY - landDip * 0.5 + (Math.random() - 0.5) * (miningNow ? 0.006 : 0),
      TOOL_BASE.z + toolKick
    );
    tool.rotation.set(0.05 + toolKick * 0.8, -0.1 + toolSwayX * 0.6, 0.03);
  };

  const onMouseMove = (dx, dy, sens) => {
    if (!state.active || !(state.pointerLocked || state.touchMode) || state.respawning || state.inRover) return;
    const s = 0.0022 * sens;
    state.yaw -= dx * s;
    state.pitch -= dy * s;
    state.pitch = clamp(state.pitch, -1.48, 1.48);
  };

  const setActive = (on) => {
    state.active = on;
    tool.visible = on && !state.inRover;
    if (!on) {
      keys.clear(); mouseDown = false; jumpQueued = false; resetTouch();
      world.setBeam(false); world.setImpact(false);
      audio.setLoop('mine', 0); audio.setLoop('jet', 0);
      state.nearInteract = null; state.aimInfo = null;
    }
  };

  const resetForNewGame = (stats) => {
    respawn();
    state.respawning = false;
    state.oxygen = stats.o2Max;
    state.jetFuel = stats.jetFuelMax;
    state.toolIndex = 0;
    state.flashlightOn = false;
    flashlight.intensity = 0;
    tAccent.color.setHex(0xe97f33); tAccent.emissive.setHex(0x7a3200); tGlow.emissive.setHex(0x4fd0c0);
    camera.position.set(pos.x, pos.y + EYE, pos.z);
    camera.rotation.set(state.pitch, state.yaw, 0);
  };

  const setTouchMode = (on) => { state.touchMode = !!on; if (!on) resetTouch(); };
  const touchMove = (x, y) => { touch.x = clamp(x, -1, 1); touch.y = clamp(y, -1, 1); };
  const touchMine = (on) => { touch.mine = !!on; };
  const touchJump = (on) => { if (on) jumpQueued = true; touch.jet = !!on; };
  const touchBrake = (on) => { touch.brake = !!on; };

  return {
    state, pos, vel, tool, camera, rover,
    update, onMouseMove, setActive, setTool, respawn, resetForNewGame, enterRover, exitRover,
    setTouchMode, touchMove, touchMine, touchJump, touchBrake, touchReset: resetTouch, interact, toggleFlashlight,
    get oxygen() { return state.oxygen; },
    set oxygen(v) { state.oxygen = v; },
    get jetFuel() { return state.jetFuel; },
    set jetFuel(v) { state.jetFuel = v; },
  };
}
