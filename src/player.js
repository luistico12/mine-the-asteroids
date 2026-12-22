import * as THREE from 'three';
import { TOOLS } from './data.js';
import { audio } from './audio.js';
import { createToolRig, swingPose, applyToolPose } from './player-view.js';
import { createMiner } from './player-mine.js';
import { stepPlayer } from './player-physics.js';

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
const SPAWN = { x: 0, z: -6.7, yaw: Math.PI };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createPlayer(camera, world, hooks) {
  // The asteroid is a sphere: gravity and the walking frame follow its centre.
  const CENTER = world.center;
  const UP = new THREE.Vector3(0, 1, 0);
  const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
  const qBase = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
  const qPitch = new THREE.Quaternion(), qRoll = new THREE.Quaternion();
  const qLook = new THREE.Quaternion(), qDelta = new THREE.Quaternion();
  const lastUp = new THREE.Vector3(0, 1, 0);
  const frameRight = new THREE.Vector3(1, 0, 0), frameFwd = new THREE.Vector3(0, 0, -1);
  const nCur = new THREE.Vector3(), wishDir = new THREE.Vector3();
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();
  const pos = world.groundPointTop(SPAWN.x, SPAWN.z);
  const vel = new THREE.Vector3();
  const state = {
    yaw: SPAWN.yaw, pitch: -0.03, onGround: true, airTime: 0,
    oxygen: 100, jetFuel: 100, toolIndex: 0, flashlightOn: false,
    active: false, pointerLocked: false, respawning: false, freeMouse: false,
    nearInteract: null, aimInfo: null, jetActive: false, miningActive: false,
    sprinting: false, touchMode: false, coolFrac: 0, coolActive: false, heatFrac: 0,
  };

  const keys = new Set();
  let jumpQueued = false;
  let mouseDown = false;
  const touch = { x: 0, y: 0, mine: false, jet: false };
  const resetTouch = () => { touch.x = 0; touch.y = 0; touch.mine = false; touch.jet = false; };
  let bobPhase = 0, bobAmp = 0, stepDist = 0;
  let toolSwayX = 0, toolSwayY = 0;
  // effect/pose state shared with the miner
  const P = {
    swing: { active: false, t: 0, dur: 0.5, hitAt: 0.5, hitDone: false },
    toolKick: 0, launchKick: 0, landDip: 0, hitDip: 0, shake: 0,
    mineSparkTimer: 0, cargoWarnTimer: 0, digTimer: 0, swingRest: 0, coolMax: 1, hold: 0,
  };
  const pose = { x: 0, y: 0, z: 0 };

  // -------------------------------------------------------------------------
  // First-person tool view models + flashlight
  // -------------------------------------------------------------------------
  const rig = createToolRig(camera);
  const { toolViews, flashlight, suitLight } = rig;
  const showToolView = () => rig.showToolView(state);

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const muzzlePos = new THREE.Vector3();
  const hitPoint = new THREE.Vector3();
  const aimAssistDir = new THREE.Vector3();
  const TP = { right: new THREE.Vector3(1, 0, 0), fwd: new THREE.Vector3(0, 0, -1) };

  const setAimRay = () => {
    raycaster.ray.origin.copy(camera.position);
    raycaster.ray.direction.set(0, 0, -1).applyQuaternion(camera.quaternion);
  };

  // Touch helper: when the crosshair points at nothing, dig the ground ahead.
  const assistRay = (range) => {
    tmpB.copy(pos).addScaledVector(frameFwd, 1.9);
    const sr = world.radiusAt(tmpB);
    tmpC.copy(tmpB).sub(CENTER).normalize().multiplyScalar(sr + 0.35).add(CENTER);
    aimAssistDir.copy(tmpC).sub(camera.position).normalize();
    return world.raycastTerrain(camera.position, aimAssistDir, range);
  };

  const overlapXZ = (b) => {
    const cx = clamp(pos.x, b.minX, b.maxX);
    const cz = clamp(pos.z, b.minZ, b.maxZ);
    const dx = pos.x - cx, dz = pos.z - cz;
    return dx * dx + dz * dz < RADIUS * RADIUS;
  };

  // Keep the walking frame parallel transported while the miner moves over the sphere.
  const alignToSurface = () => {
    nCur.copy(pos).sub(CENTER).normalize();
    qDelta.setFromUnitVectors(lastUp, nCur);
    qBase.premultiply(qDelta).normalize();
    lastUp.copy(nCur);
  };

  // Mining: hover ring, drill/beam/swarm and melee swings (player-mine.js)
  const miner = createMiner({
    world, hooks, camera, state, toolViews, raycaster, setAimRay, assistRay, hitPoint, muzzlePos, P,
    isMouseDown: () => mouseDown, isTouchMining: () => touch.mine,
  });

  const respawn = () => {
    pos.copy(world.groundPointTop(SPAWN.x, SPAWN.z));
    vel.set(0, 0, 0);
    nCur.copy(pos).sub(CENTER).normalize();
    qBase.setFromUnitVectors(UP, nCur);
    lastUp.copy(nCur);
    qYaw.setFromAxisAngle(AY, SPAWN.yaw);
    qLook.copy(qBase).multiply(qYaw);
    frameRight.set(1, 0, 0).applyQuaternion(qLook);
    frameFwd.set(0, 0, -1).applyQuaternion(qLook);
    TP.right.copy(frameRight); TP.fwd.copy(frameFwd);
    state.yaw = SPAWN.yaw; state.pitch = -0.03;
    state.onGround = true; state.airTime = 0;
    mouseDown = false;
    P.landDip = 0; P.shake = 0;
    miner.reset();
    showToolView();
  };

  const beginRespawn = () => { state.respawning = true; showToolView(); };
  const endRespawn = () => { state.respawning = false; showToolView(); };

  const interact = () => {
    if (!state.active || state.respawning) return;
    if (state.nearInteract) hooks.onInteract(state.nearInteract);
  };

  const toggleFlashlight = () => {
    state.flashlightOn = !state.flashlightOn;
    flashlight.intensity = state.flashlightOn ? 70 : 0;
    audio.click();
  };

  const setTool = (i) => {
    if (i < 0 || i >= TOOLS.length) return;
    if (i === state.toolIndex) return;
    const stats = hooks.getStats();
    if (!stats.tools[TOOLS[i].id]) { hooks.onToolDenied(i); return; }
    state.toolIndex = i;
    P.swing.active = false;
    P.swingRest = 0;
    P.digTimer = 0;
    P.hold = 0;
    state.coolFrac = 0; state.coolActive = false; state.heatFrac = 0;
    world.setBeam(false); world.setImpact(false); world.setMiningRing(false);
    P.toolKick = 0.1;
    showToolView();
    audio.click();
    hooks.onToolChange(i);
  };

  const cycleTool = () => {
    const stats = hooks.getStats();
    const owned = [];
    for (let i = 0; i < TOOLS.length; i++) if (stats.tools[TOOLS[i].id]) owned.push(i);
    if (owned.length < 2) return;
    const at = owned.indexOf(state.toolIndex);
    setTool(owned[(at + 1) % owned.length]);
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
    if (code === 'KeyQ') cycleTool();
    if (code.startsWith('Digit')) {
      const n = Number(code.slice(5));
      if (n >= 1 && n <= TOOLS.length) setTool(n - 1);
    }
    if (code === 'KeyE' && (state.pointerLocked || state.touchMode)) interact();
  };
  const onKeyUp = (e) => { keys.delete(e.code); };
  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    if (state.active && (state.pointerLocked || state.freeMouse)) mouseDown = true;
  };
  const onMouseUp = (e) => { if (e.button === 0) mouseDown = false; };
  const onWheel = (e) => {
    if (!state.active || !(state.pointerLocked || state.freeMouse)) return;
    if (Math.abs(e.deltaY) > 4) cycleTool();
  };
  const onBlur = () => { keys.clear(); mouseDown = false; resetTouch(); };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('blur', onBlur);

  // -------------------------------------------------------------------------
  // Update
  // -------------------------------------------------------------------------
  const update = (dt, stats, settings) => {
    if (!state.active) {
      audio.setLoop('mine', 0); audio.setLoop('jet', 0);
      return;
    }
    const locked = state.pointerLocked || state.touchMode;
    const canControl = locked && !state.respawning;

    // tangent frame at the current up; yaw turns it, the base follows the sphere
    qYaw.setFromAxisAngle(AY, state.yaw);
    qLook.copy(qBase).multiply(qYaw);
    frameFwd.set(0, 0, -1).applyQuaternion(qLook);
    frameRight.set(1, 0, 0).applyQuaternion(qLook);
    TP.fwd.copy(frameFwd); TP.right.copy(frameRight);
    nCur.copy(pos).sub(CENTER).normalize();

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
    wishDir.set(0, 0, 0).addScaledVector(frameFwd, fwd).addScaledVector(frameRight, strafe);
    const wl = wishDir.length();
    if (wl > 1) wishDir.divideScalar(wl);
    const maxSpeed = (sprintKey ? SPRINT : WALK) * stats.speedMul;
    state.sprinting = sprintKey && wl > 0.1;

    const accel = state.onGround ? 16 : 5.5;
    const k = 1 - Math.exp(-accel * dt);
    vel.x += (wishDir.x * maxSpeed - vel.x) * k;
    vel.y += (wishDir.y * maxSpeed - vel.y) * k;
    vel.z += (wishDir.z * maxSpeed - vel.z) * k;

    // jump + jetpack (along the local up)
    state.jetActive = false;
    if (jumpQueued && canControl && state.onGround) {
      vel.addScaledVector(nCur, JUMP * stats.jumpMul);
      state.onGround = false;
      state.airTime = 0;
      audio.jump();
    }
    jumpQueued = false;
    const spaceHeld = canControl && (keys.has('Space') || touch.jet);
    if (!state.onGround) {
      state.airTime += dt;
      const vr = vel.dot(nCur);
      if (spaceHeld && state.airTime > 0.2 && state.jetFuel > 0 && vr < 5.4) {
        vel.addScaledVector(nCur, JET_THRUST * stats.jetThrustMul * dt);
        const vr2 = vel.dot(nCur);
        if (vr2 > 5.4) vel.addScaledVector(nCur, 5.4 - vr2);
        state.jetFuel = Math.max(0, state.jetFuel - JET_DRAIN * dt);
        state.jetActive = true;
      }
    } else {
      state.jetFuel = Math.min(stats.jetFuelMax, state.jetFuel + JET_REGEN * dt);
    }
    audio.setLoop('jet', state.jetActive ? 0.16 : 0);

    // gravity pulls toward the asteroid centre
    vel.addScaledVector(nCur, -GRAVITY * dt);
    const vr0 = vel.dot(nCur);
    if (vr0 < -32) vel.addScaledVector(nCur, -32 - vr0);

    // physics substeps (player-physics.js) + parallel transport of the frame
    const { wasGround, landImpact } = stepPlayer(dt, {
      pos, vel, nCur, frameRight, frameFwd, world, state, CENTER, RADIUS, STEP, HEIGHT, tmpA, tmpB, tmpC,
    });
    alignToSurface();

    if (landImpact > 0) {
      P.landDip = Math.min(0.22, landImpact * 0.012);
      if (landImpact > 7) {
        audio.land();
        if (settings.shake) P.shake = Math.max(P.shake, Math.min(0.3, landImpact * 0.014));
        hooks.onLand(landImpact);
      }
    }
    if (state.onGround && !wasGround) state.airTime = 0;

    // footsteps
    const hSpeed = vel.length();
    if (state.onGround && hSpeed > 1.2) {
      stepDist += hSpeed * dt;
      if (stepDist > (state.sprinting ? 2.6 : 2.1)) { stepDist = 0; audio.step(); }
    }

    // air: drains everywhere on the asteroid, including next to the lander.
    // Only the space station refills the tanks.
    if (!state.respawning) {
      const drain = (1.0 + (state.sprinting ? 0.35 : 0)) * stats.o2DrainMul;
      state.oxygen = Math.max(0, state.oxygen - drain * dt);
      if (state.oxygen <= 0) hooks.onOxygenEmpty();
    }

    // interaction proximity: every lander airlock takes the miner back to the station
    state.nearInteract = null;
    if (!state.respawning && world.lander.boards.some((b) => pos.distanceTo(b) < 1.3)) state.nearInteract = 'lander';

    // mining / target ring
    const miningNow = miner.update(dt, stats, settings, canControl);

    // -----------------------------------------------------------------------
    // Camera
    // -----------------------------------------------------------------------
    const speedFactor = clamp(hSpeed / SPRINT, 0, 1);
    bobAmp += ((state.onGround ? speedFactor : 0) - bobAmp) * (1 - Math.exp(-10 * dt));
    bobPhase += dt * (6.5 + speedFactor * 5.5);
    const bobY = settings.bob ? Math.sin(bobPhase * 2) * 0.032 * bobAmp : 0;
    const bobX = settings.bob ? Math.cos(bobPhase) * 0.022 * bobAmp : 0;
    P.landDip += (0 - P.landDip) * (1 - Math.exp(-11 * dt));
    P.hitDip += (0 - P.hitDip) * (1 - Math.exp(-15 * dt));
    P.shake = Math.max(0, P.shake - dt * 1.4);
    const sh = settings.shake ? P.shake : 0;
    const shX = (Math.random() - 0.5) * sh * 0.25, shY = (Math.random() - 0.5) * sh * 0.25;
    tmpA.copy(pos).sub(CENTER).normalize();
    camera.position.copy(pos)
      .addScaledVector(tmpA, EYE + bobY - P.landDip - (settings.bob ? P.hitDip : 0) + shY)
      .addScaledVector(frameRight, bobX * 0.4 + shX);
    const strafeTilt = clamp(-strafe * 0.012 * speedFactor, -0.02, 0.02);
    qYaw.setFromAxisAngle(AY, state.yaw + shX * 0.4);
    qPitch.setFromAxisAngle(AX, state.pitch + shY * 0.4);
    qRoll.setFromAxisAngle(AZ, strafeTilt + (Math.random() - 0.5) * sh * 0.05);
        camera.quaternion.copy(qBase).multiply(qYaw).multiply(qPitch).multiply(qRoll);

    // Suit lamp: 0 on open ground, full inside dug holes and tunnels.
    tmpC.copy(camera.position).sub(CENTER);
    const camR = tmpC.length();
    if (camR > 1e-4) {
      const below = world.terrain.origRadius(tmpC.x / camR, tmpC.y / camR, tmpC.z / camR) - camR;
      suitLight.intensity = 4.5 * clamp((below - 0.3) / 1.1, 0, 1);
    }

    camera.updateMatrixWorld();

    // tool sway + bob + swing animation
    toolSwayX += (clamp(-strafe * 0.03, -0.04, 0.04) - toolSwayX) * (1 - Math.exp(-8 * dt));
    toolSwayY += ((state.onGround ? Math.sin(bobPhase * 2) * 0.012 * bobAmp : clamp(-vel.y * 0.004, -0.05, 0.05)) - toolSwayY) * (1 - Math.exp(-8 * dt));
    P.toolKick += (0 - P.toolKick) * (1 - Math.exp(-14 * dt));
    P.launchKick += (0 - P.launchKick) * (1 - Math.exp(-10 * dt));
    const tool = TOOLS[state.toolIndex];
    const vw = toolViews[state.toolIndex];
    swingPose(tool, P.swing.active && tool.kind === 'melee' ? Math.min(1, P.swing.t / P.swing.dur) : null, pose);
    // narrow (portrait phone) screens crop the sides, so bring the tool in closer
    const narrow = window.innerWidth / Math.max(1, window.innerHeight) < 0.85;
    applyToolPose(vw, tool, {
      pose, narrow, miningNow,
      swayX: toolSwayX, swayY: toolSwayY, kick: P.toolKick, launchKick: P.launchKick, landDip: P.landDip,
    });
    if (vw.spin) vw.spin.rotation.z += dt * (miningNow ? 30 : 4);
  };

  // unlocked = true: free-mouse fallback right after closing a menu with Esc,
  // so the view turns before pointer lock is re-acquired.
  const onMouseMove = (dx, dy, sens, unlocked = false) => {
    if (!state.active || state.respawning) return;
    if (!(state.pointerLocked || state.touchMode || (unlocked && !state.touchMode))) return;
    const s = 0.0022 * sens;
    state.yaw -= dx * s;
    state.pitch -= dy * s;
    state.pitch = clamp(state.pitch, -1.48, 1.48);
  };

  const setActive = (on) => {
    state.active = on;
    showToolView();
    if (!on) {
      keys.clear(); mouseDown = false; jumpQueued = false; resetTouch();
      P.swing.active = false;
      world.setBeam(false); world.setImpact(false); world.setMiningRing(false);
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
    P.digTimer = 0;
    P.swingRest = 0;
    P.hold = 0;
    P.coolMax = 1;
    state.coolFrac = 0; state.coolActive = false; state.heatFrac = 0;
    qYaw.setFromAxisAngle(AY, state.yaw);
    qPitch.setFromAxisAngle(AX, state.pitch);
    qRoll.identity();
    camera.position.copy(pos).addScaledVector(lastUp, EYE);
    camera.quaternion.copy(qBase).multiply(qYaw).multiply(qPitch);
    camera.updateMatrixWorld();
    showToolView();
  };

  const setTouchMode = (on) => { state.touchMode = !!on; if (!on) resetTouch(); };
  const touchMove = (x, y) => { touch.x = clamp(x, -1, 1); touch.y = clamp(y, -1, 1); };
  const touchMine = (on) => { touch.mine = !!on; };
  const touchJump = (on) => { if (on) jumpQueued = true; touch.jet = !!on; };

  return {
    state, pos, vel, camera, frame: TP,
    update, onMouseMove, setActive, setTool, cycleTool, respawn, resetForNewGame, beginRespawn, endRespawn,
    setTouchMode, touchMove, touchMine, touchJump, touchReset: resetTouch, interact, toggleFlashlight,
    get oxygen() { return state.oxygen; },
    set oxygen(v) { state.oxygen = v; },
    get jetFuel() { return state.jetFuel; },
    set jetFuel(v) { state.jetFuel = v; },
  };
}
