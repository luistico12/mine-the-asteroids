import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FLOOR_Y, STATION, PAD, SPAWN, TERMINAL_POINT, ROCKET_POINT, terrainHeight } from './world.js';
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

function groundAt(x, z) {
  let g = terrainHeight(x, z);
  if (x >= -6.3 && x <= 6.3 && z >= -21.9 && z <= -11.3) g = Math.max(g, FLOOR_Y);
  if (Math.hypot(x - PAD.x, z - PAD.z) <= PAD.r) g = Math.max(g, PAD.top);
  return g;
}

export function createPlayer(camera, world, hooks) {
  const pos = new THREE.Vector3(SPAWN.x, SPAWN.y, SPAWN.z);
  const vel = new THREE.Vector3();
  const state = {
    yaw: SPAWN.yaw, pitch: -0.04, onGround: true, airTime: 0,
    oxygen: 100, jetFuel: 100, toolIndex: 0, flashlightOn: false,
    active: false, pointerLocked: false, respawning: false,
    nearInteract: null, aimInfo: null, jetActive: false, miningActive: false,
    inStation: true, sprinting: false,
  };

  const keys = new Set();
  let jumpQueued = false;
  let mouseDown = false;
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

  const respawn = () => {
    pos.set(SPAWN.x, SPAWN.y, SPAWN.z);
    vel.set(0, 0, 0);
    state.yaw = SPAWN.yaw; state.pitch = -0.04;
    state.onGround = true; state.airTime = 0;
    mouseDown = false;
    landDip = 0; shake = 0;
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
    if (code === 'KeyF') {
      state.flashlightOn = !state.flashlightOn;
      flashlight.intensity = state.flashlightOn ? 60 : 0;
      audio.click();
    }
    if (code === 'Digit1') setTool(0);
    if (code === 'Digit2') setTool(1);
    if (code === 'Digit3' || code === 'Digit4') hooks.onToolDenied(code === 'Digit3' ? 2 : 3);
    if (code === 'KeyE' && state.pointerLocked && state.nearInteract) {
      hooks.onInteract(state.nearInteract);
    }
  };
  const onKeyUp = (e) => { keys.delete(e.code); };
  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    if (state.active && state.pointerLocked) mouseDown = true;
  };
  const onMouseUp = (e) => { if (e.button === 0) mouseDown = false; };
  const onBlur = () => { keys.clear(); mouseDown = false; };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);

  // -------------------------------------------------------------------------
  // Update
  // -------------------------------------------------------------------------
  const update = (dt, stats, settings) => {
    if (!state.active) {
      audio.setLoop('mine', 0); audio.setLoop('jet', 0);
      return;
    }
    const locked = state.pointerLocked;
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
    }
    const sprintKey = canControl && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && fwd > 0;
    const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
    // forward = (-sin, 0, -cos), right = (cos, 0, -sin)
    let wx = -sinY * fwd + cosY * strafe;
    let wz = -cosY * fwd - sinY * strafe;
    const wl = Math.hypot(wx, wz);
    if (wl > 0) { wx /= wl; wz /= wl; }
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
    const spaceHeld = canControl && keys.has('Space');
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
      // terrain / floor / pad
      const gy = groundAt(pos.x, pos.z);
      if (pos.y <= gy) {
        if (vel.y < -9) landImpact = Math.max(landImpact, -vel.y);
        pos.y = gy;
        if (vel.y < 0) vel.y = 0;
        state.onGround = true;
      }
    }
    if (pos.y < -8) respawn();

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
      if (dTerm < 2.3 && pos.y < FLOOR_Y + 1.2) state.nearInteract = 'terminal';
      else if (dRocket < 2.7 && pos.y < 2.2) state.nearInteract = 'rocket';
    }

    // -----------------------------------------------------------------------
    // Mining
    // -----------------------------------------------------------------------
    const wantMine = mouseDown && canControl;
    let miningNow = false;
    let aim = null;
    const toolId = state.toolIndex === 1 ? 'breitstrahl' : 'laser';
    if (wantMine) {
      raycaster.setFromCamera(centerNdc, camera);
      const res = world.raycast(raycaster, stats.range);
      if (res) {
        const target = res.target;
        const pct = Math.max(0, Math.min(1, target.hp / target.hpMax));
        aim = { name: target.name, pct, full: false };
        if (!hooks.canMine()) {
          aim.full = true;
          cargoWarnTimer -= dt;
          if (cargoWarnTimer <= 0) { cargoWarnTimer = 2.4; hooks.onCargoFull(); }
        } else {
          miningNow = true;
          const power = 24 * stats.mineMul * (toolId === 'breitstrahl' ? 0.85 : 1);
          target.hp -= power * dt;
          // secondary target for Breitstrahl
          if (toolId === 'breitstrahl') {
            let best = null, bestD = 3.4;
            for (const t of world.targets) {
              const tt = t.userData.target;
              if (!tt || !tt.active || tt === target) continue;
              const c = tt.kind === 'asteroid' ? tt.mesh.position : tt.pos;
              const d = c.distanceTo(res.hit.point) - (tt.radius || 0.4);
              if (d < bestD) { bestD = d; best = tt; }
            }
            if (best) {
              best.hp -= power * 0.55 * dt;
              if (best.hp <= 0) {
                const r2 = world.breakTarget(best);
                audio.rockBreak();
                hooks.onBreak(r2);
              }
            }
          }
          hitPoint.copy(res.hit.point);
          muzzle.getWorldPosition(muzzlePos);
          world.setBeam(true, muzzlePos, hitPoint, toolId === 'breitstrahl' ? 'cyan' : 'orange');
          world.setImpact(true, hitPoint, toolId === 'breitstrahl' ? 'cyan' : 'orange');
          mineSparkTimer -= dt;
          if (mineSparkTimer <= 0) {
            mineSparkTimer = 0.055;
            world.spawnSparks(hitPoint, toolId === 'breitstrahl' ? 0x7fe3ff : 0xffb347, 3, 3.4);
          }
          toolKick = Math.max(toolKick, 0.03);
          if (settings.shake) shake = Math.max(shake, 0.035);
          if (target.hp <= 0) {
            const r = world.breakTarget(target);
            audio.rockBreak();
            world.setBeam(false);
            world.setImpact(false);
            if (settings.shake) shake = Math.max(shake, 0.16);
            hooks.onBreak(r);
            aim = null;
          }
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
    if (!state.active || !state.pointerLocked || state.respawning) return;
    const s = 0.0022 * sens;
    state.yaw -= dx * s;
    state.pitch -= dy * s;
    state.pitch = clamp(state.pitch, -1.48, 1.48);
  };

  const setActive = (on) => {
    state.active = on;
    tool.visible = on;
    if (!on) {
      keys.clear(); mouseDown = false; jumpQueued = false;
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

  return {
    state, pos, vel, tool, camera,
    update, onMouseMove, setActive, setTool, respawn, resetForNewGame,
    get oxygen() { return state.oxygen; },
    set oxygen(v) { state.oxygen = v; },
    get jetFuel() { return state.jetFuel; },
    set jetFuel(v) { state.jetFuel = v; },
  };
}
