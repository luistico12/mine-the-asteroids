import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TOOLS, toolStats } from './data.js';
import { ORE_TYPES, PLAY_RADIUS } from './terrain.js';
import { LANDER_POS } from './lander.js';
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
const SPAWN = { x: 0, z: -6.7, yaw: Math.PI };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createPlayer(camera, world, hooks) {
  const groundAt = (x, z) => world.groundAt(x, z);
  const pos = new THREE.Vector3(SPAWN.x, groundAt(SPAWN.x, SPAWN.z), SPAWN.z);
  const vel = new THREE.Vector3();
  const state = {
    yaw: SPAWN.yaw, pitch: -0.03, onGround: true, airTime: 0,
    oxygen: 100, jetFuel: 100, toolIndex: 0, flashlightOn: false,
    active: false, pointerLocked: false, respawning: false,
    nearInteract: null, aimInfo: null, jetActive: false, miningActive: false,
    sprinting: false, touchMode: false, atLander: false,
  };

  const keys = new Set();
  let jumpQueued = false;
  let mouseDown = false;
  const touch = { x: 0, y: 0, mine: false, jet: false };
  const resetTouch = () => { touch.x = 0; touch.y = 0; touch.mine = false; touch.jet = false; };
  let bobPhase = 0, bobAmp = 0, shake = 0, landDip = 0, stepDist = 0;
  let mineSparkTimer = 0, cargoWarnTimer = 0, swarmTimer = 0, launchKick = 0;
  let toolSwayX = 0, toolSwayY = 0, toolKick = 0;
  const swing = { active: false, t: 0, dur: 0.5, hitAt: 0.5, hitDone: false };

  // -------------------------------------------------------------------------
  // First-person tool view models
  // -------------------------------------------------------------------------
  const M = {
    white: new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.4, metalness: 0.35 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.45, metalness: 0.3, emissive: 0x3a1500, emissiveIntensity: 0.45 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x22252c, roughness: 0.5, metalness: 0.55 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc2c7cf, roughness: 0.4, metalness: 0.45 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x191b20, roughness: 0.8, metalness: 0.15 }),
    cyan: new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x2fb4e8, emissiveIntensity: 1.9, roughness: 0.3 }),
    pink: new THREE.MeshStandardMaterial({ color: 0xffd0ff, emissive: 0xff2fe0, emissiveIntensity: 2.0, roughness: 0.3 }),
  };
  const rbox = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45));
  const put = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  const makePickaxe = () => {
    const g = new THREE.Group();
    put(g, new THREE.CylinderGeometry(0.034, 0.042, 1.3, 14), M.rubber, 0, -0.1, 0);
    put(g, new THREE.CylinderGeometry(0.048, 0.05, 0.3, 14), M.dark, 0, -0.52, 0);
    put(g, new THREE.CylinderGeometry(0.047, 0.047, 0.05, 14), M.orange, 0, -0.2, 0);
    put(g, new THREE.CylinderGeometry(0.047, 0.047, 0.05, 14), M.orange, 0, 0.12, 0);
    put(g, new THREE.CylinderGeometry(0.047, 0.047, 0.04, 14), M.steel, 0, -0.68, 0);
    put(g, rbox(0.2, 0.2, 0.17, 0.05), M.steel, 0, 0.57, 0);
    put(g, rbox(0.18, 0.15, 0.21, 0.04), M.orange, 0, 0.44, 0);
    put(g, rbox(0.06, 0.11, 0.02, 0.01), M.dark, 0, 0.57, 0.095);
    put(g, new THREE.TorusGeometry(0.06, 0.015, 8, 18), M.steel, 0, 0.3, 0, Math.PI / 2);
    put(g, new THREE.TorusGeometry(0.06, 0.015, 8, 18), M.steel, 0, 0.36, 0, Math.PI / 2);
    const left = put(g, new THREE.ConeGeometry(0.092, 0.56, 4), M.steel, -0.32, 0.56, 0, 0, 0, Math.PI / 2);
    left.scale.set(1, 1, 0.42);
    const right = put(g, new THREE.ConeGeometry(0.092, 0.56, 4), M.steel, 0.32, 0.56, 0, 0, 0, -Math.PI / 2);
    right.scale.set(1, 1, 0.42);
    return g;
  };

  const makeSledge = () => {
    const g = new THREE.Group();
    put(g, new THREE.CylinderGeometry(0.036, 0.044, 1.28, 14), M.rubber, 0, -0.12, 0);
    put(g, new THREE.CylinderGeometry(0.05, 0.052, 0.32, 14), M.dark, 0, -0.54, 0);
    put(g, new THREE.CylinderGeometry(0.048, 0.048, 0.06, 14), M.orange, 0, -0.2, 0);
    put(g, new THREE.CylinderGeometry(0.048, 0.048, 0.06, 14), M.orange, 0, 0.1, 0);
    put(g, rbox(0.5, 0.26, 0.26, 0.06), M.dark, 0, 0.54, 0);
    put(g, rbox(0.09, 0.29, 0.29, 0.04), M.steel, -0.27, 0.54, 0);
    put(g, rbox(0.09, 0.29, 0.29, 0.04), M.steel, 0.27, 0.54, 0);
    put(g, rbox(0.12, 0.32, 0.32, 0.04), M.orange, -0.34, 0.54, 0);
    put(g, rbox(0.12, 0.32, 0.32, 0.04), M.orange, 0.34, 0.54, 0);
    put(g, rbox(0.19, 0.19, 0.21, 0.05), M.orange, 0, 0.39, 0);
    put(g, rbox(0.09, 0.09, 0.02, 0.01), M.cyan, 0, 0.54, 0.14);
    return g;
  };

  const makeLaser = () => {
    const g = new THREE.Group();
    put(g, rbox(0.17, 0.17, 0.5, 0.05), M.white, 0, 0, 0);
    put(g, rbox(0.1, 0.05, 0.36, 0.02), M.dark, 0, 0.108, -0.02);
    put(g, rbox(0.185, 0.06, 0.32, 0.02), M.orange, 0, -0.095, 0.03);
    put(g, rbox(0.13, 0.09, 0.07, 0.02), M.dark, 0, 0.112, 0.16);
    put(g, rbox(0.075, 0.04, 0.02, 0.01), M.cyan, 0, 0.118, 0.2);
    put(g, new THREE.CylinderGeometry(0.062, 0.07, 0.3, 20), M.steel, 0, 0, -0.36, Math.PI / 2);
    for (const z of [-0.26, -0.34, -0.42]) put(g, new THREE.TorusGeometry(0.075, 0.019, 10, 24), M.cyan, 0, 0, z);
    put(g, new THREE.TorusGeometry(0.088, 0.022, 10, 24), M.orange, 0, 0, -0.5);
    put(g, new THREE.CircleGeometry(0.05, 20), M.cyan, 0, 0, -0.518, 0, Math.PI, 0);
    put(g, rbox(0.09, 0.22, 0.11, 0.035), M.rubber, 0, -0.17, 0.12, 0.22);
    put(g, new THREE.CylinderGeometry(0.042, 0.042, 0.2, 16), M.cyan, -0.112, -0.03, 0.03, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.048, 0.048, 0.035, 16), M.dark, -0.112, -0.03, -0.08, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.048, 0.048, 0.035, 16), M.dark, -0.112, -0.03, 0.14, Math.PI / 2);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.2, 0.2), new THREE.Vector3(0.06, -0.34, 0.34),
      new THREE.Vector3(0.2, -0.44, 0.42), new THREE.Vector3(0.34, -0.52, 0.36),
    ]);
    put(g, new THREE.TubeGeometry(curve, 18, 0.036, 10, false), M.rubber);
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.54); g.add(muzzle);
    return { g, muzzle };
  };

  const makePlasma = () => {
    const g = new THREE.Group();
    put(g, rbox(0.2, 0.2, 0.56, 0.06), M.orange, 0, 0, 0);
    put(g, rbox(0.06, 0.17, 0.42, 0.02), M.white, 0.118, -0.01, -0.02);
    put(g, rbox(0.06, 0.17, 0.42, 0.02), M.white, -0.118, -0.01, -0.02);
    put(g, rbox(0.11, 0.06, 0.3, 0.02), M.white, 0, 0.13, 0.06);
    put(g, rbox(0.15, 0.12, 0.1, 0.03), M.dark, 0, 0.02, 0.3);
    put(g, new THREE.CylinderGeometry(0.05, 0.05, 0.46, 16), M.dark, 0, 0, -0.44, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.034, 0.034, 0.42, 12), M.pink, 0, 0, -0.45, Math.PI / 2);
    for (const z of [-0.28, -0.38, -0.48, -0.58]) put(g, new THREE.TorusGeometry(0.088, 0.027, 10, 24), M.pink, 0, 0, z);
    put(g, new THREE.CylinderGeometry(0.042, 0.05, 0.2, 14), M.dark, 0.1, 0.02, -0.34, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.042, 0.05, 0.2, 14), M.dark, -0.1, 0.02, -0.34, Math.PI / 2);
    put(g, new THREE.TorusGeometry(0.1, 0.028, 10, 24), M.steel, 0, 0, -0.66);
    put(g, rbox(0.1, 0.24, 0.12, 0.035), M.rubber, 0, -0.2, 0.12, 0.2);
    put(g, new THREE.CylinderGeometry(0.05, 0.05, 0.26, 16), M.white, 0.13, -0.05, 0.16, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.056, 0.056, 0.04, 16), M.orange, 0.13, -0.05, 0.02, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.056, 0.056, 0.04, 16), M.orange, 0.13, -0.05, 0.3, Math.PI / 2);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.22, 0.26), new THREE.Vector3(0.08, -0.38, 0.36),
      new THREE.Vector3(0.24, -0.48, 0.42), new THREE.Vector3(0.4, -0.56, 0.34),
    ]);
    put(g, new THREE.TubeGeometry(curve, 18, 0.04, 10, false), M.rubber);
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.7); g.add(muzzle);
    return { g, muzzle };
  };

  const makeSwarm = () => {
    const g = new THREE.Group();
    put(g, rbox(0.36, 0.22, 0.58, 0.07), M.white, 0, 0, 0);
    put(g, rbox(0.3, 0.06, 0.44, 0.02), M.orange, 0, 0.125, 0.02);
    put(g, rbox(0.38, 0.24, 0.06, 0.02), M.dark, 0, 0, -0.29);
    for (const x of [-0.11, 0, 0.11]) {
      put(g, new THREE.CylinderGeometry(0.06, 0.06, 0.14, 14), M.dark, x, 0.0, -0.31, Math.PI / 2);
      put(g, new THREE.CylinderGeometry(0.044, 0.044, 0.1, 12), M.orange, x, 0.0, -0.34, Math.PI / 2);
      put(g, new THREE.ConeGeometry(0.04, 0.1, 12), M.orange, x, 0.0, -0.4, Math.PI / 2);
    }
    put(g, rbox(0.12, 0.05, 0.24, 0.02), M.dark, 0.0, 0.17, 0.1);
    put(g, rbox(0.05, 0.06, 0.05, 0.01), M.cyan, 0.0, 0.2, -0.02);
    put(g, rbox(0.12, 0.2, 0.16, 0.04), M.rubber, 0, -0.16, 0.14, 0.2);
    put(g, rbox(0.16, 0.1, 0.3, 0.04), M.dark, 0, -0.12, -0.06);
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.46); g.add(muzzle);
    return { g, muzzle };
  };

  const toolViews = [];
  const register = (idx, built, basePos, baseRot, scale = 0.95) => {
    const g = built.g || built;
    g.position.copy(basePos);
    g.rotation.set(baseRot[0], baseRot[1], baseRot[2]);
    g.scale.setScalar(scale);
    g.visible = false;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    camera.add(g);
    toolViews[idx] = { group: g, basePos: basePos.clone(), baseRot: [...baseRot], muzzle: built.muzzle || null, scale };
  };
  register(0, makePickaxe(), new THREE.Vector3(0.46, -0.66, -0.92), [0.18, -0.5, 0.36], 0.82);
  register(1, makeSledge(), new THREE.Vector3(0.48, -0.68, -0.95), [0.18, -0.46, 0.32], 0.8);
  register(2, makeLaser(), new THREE.Vector3(0.46, -0.42, -0.98), [0.05, -0.14, 0.03], 0.8);
  register(3, makePlasma(), new THREE.Vector3(0.5, -0.44, -1.02), [0.05, -0.14, 0.03], 0.8);
  register(4, makeSwarm(), new THREE.Vector3(0.46, -0.42, -0.96), [0.06, -0.15, 0.04], 0.82);

  const showToolView = () => {
    for (let i = 0; i < toolViews.length; i++) {
      toolViews[i].group.visible = state.active && !state.respawning && i === state.toolIndex;
    }
  };

  // flashlight
  const flashlight = new THREE.SpotLight(0xfff1d6, 0, 48, 0.56, 0.55, 1.1);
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

  const respawn = () => {
    pos.set(SPAWN.x, groundAt(SPAWN.x, SPAWN.z), SPAWN.z);
    vel.set(0, 0, 0);
    state.yaw = SPAWN.yaw; state.pitch = -0.03;
    state.onGround = true; state.airTime = 0;
    mouseDown = false;
    swing.active = false;
    landDip = 0; shake = 0;
    world.setBeam(false); world.setImpact(false);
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
    swing.active = false;
    world.setBeam(false); world.setImpact(false);
    toolKick = 0.1;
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
    if (state.active && state.pointerLocked) mouseDown = true;
  };
  const onMouseUp = (e) => { if (e.button === 0) mouseDown = false; };
  const onWheel = (e) => {
    if (!state.active || !state.pointerLocked) return;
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
      const oldX = pos.x, oldZ = pos.z;
      pos.x += vel.x * h;
      pos.z += vel.z * h;
      for (const b of world.colliders) {
        const bottom = pos.y, top = pos.y + HEIGHT;
        if (top <= b.minY + 0.001 || bottom >= b.maxY - 0.001) continue;
        if (b.maxY - bottom <= STEP && vel.y <= 0.5) continue;
        const cx = clamp(pos.x, b.minX, b.maxX), cz = clamp(pos.z, b.minZ, b.maxZ);
        const dx = pos.x - cx, dz = pos.z - cz;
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
      const gy = groundAt(pos.x, pos.z);
      if (pos.y <= gy) {
        if (vel.y < -9) landImpact = Math.max(landImpact, -vel.y);
        pos.y = gy;
        if (vel.y < 0) vel.y = 0;
        state.onGround = true;
      }
    }
    // keep the miner on the asteroid (rim)
    {
      const rr = Math.hypot(pos.x, pos.z);
      if (rr > PLAY_RADIUS) {
        const nx = pos.x / rr, nz = pos.z / rr;
        pos.x = nx * PLAY_RADIUS; pos.z = nz * PLAY_RADIUS;
        const vn = vel.x * nx + vel.z * nz;
        if (vn > 0) { vel.x -= vn * nx; vel.z -= vn * nz; }
      }
    }
    // settle after horizontal moves (step-up)
    const gyEnd = groundAt(pos.x, pos.z);
    if (pos.y < gyEnd) { pos.y = gyEnd; if (vel.y < 0) vel.y = 0; state.onGround = true; }
    if (pos.y < -12) respawn();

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

    // air: refills at the lander, drains outside
    state.atLander = Math.hypot(pos.x - LANDER_POS.x, pos.z - LANDER_POS.z) < 5.6;
    if (state.atLander) {
      state.oxygen = Math.min(stats.o2Max, state.oxygen + 32 * dt);
      state.jetFuel = Math.min(stats.jetFuelMax, state.jetFuel + 24 * dt);
    } else if (!state.respawning) {
      const drain = (1.0 + (state.sprinting ? 0.35 : 0)) * stats.o2DrainMul;
      state.oxygen = Math.max(0, state.oxygen - drain * dt);
      if (state.oxygen <= 0) hooks.onOxygenEmpty();
    }

    // interaction proximity
    state.nearInteract = null;
    if (!state.respawning) {
      const hatch = world.lander.hatch, cargoP = world.lander.cargo;
      const dh = Math.hypot(pos.x - hatch.x, pos.z - hatch.z);
      const dc = Math.hypot(pos.x - cargoP.x, pos.z - cargoP.z);
      if (Math.abs(pos.y - hatch.y) < 2.4) {
        if (dh < 2.2) state.nearInteract = 'werkstatt';
        else if (dc < 2.2) state.nearInteract = 'cargo';
      }
    }

    // -----------------------------------------------------------------------
    // Mining with the active tool
    // -----------------------------------------------------------------------
    const tool = TOOLS[state.toolIndex];
    const ts = toolStats(tool, stats);
    const wantMine = (mouseDown || touch.mine) && canControl;
    let miningNow = false;
    let aim = null;
    if (wantMine) {
      raycaster.setFromCamera(centerNdc, camera);
      let res = world.raycastTerrain(raycaster.ray.origin, raycaster.ray.direction, ts.range);
      if (!res && state.touchMode) {
        // touch helper: when the crosshair points at nothing, dig the ground ahead
        const fx = -Math.sin(state.yaw), fz = -Math.cos(state.yaw);
        const ax = pos.x + fx * 1.9, az = pos.z + fz * 1.9;
        aimAssistDir.set(ax - camera.position.x, groundAt(ax, az) + 0.3 - camera.position.y, az - camera.position.z).normalize();
        res = world.raycastTerrain(camera.position, aimAssistDir, ts.range);
      }
      if (res) {
        const vein = res.vein;
        const pct = vein ? Math.max(0, Math.min(1, vein.remaining / vein.total)) : null;
        aim = { name: vein ? vein.name : 'Gestein', color: vein ? `#${vein.type.glow.toString(16).padStart(6, '0')}` : '#cfcac0', pct, full: false };
        if (!hooks.canMine()) {
          aim.full = true;
          cargoWarnTimer -= dt;
          if (cargoWarnTimer <= 0) { cargoWarnTimer = 2.4; hooks.onCargoFull(); }
        } else if (tool.kind === 'melee') {
          if (!swing.active) {
            swing.active = true; swing.t = 0;
            swing.dur = tool.swing / ts.rate;
            swing.hitAt = tool.hitAt;
            swing.hitDone = false;
            audio.swing(tool.id);
          }
          miningNow = true;
        } else if (tool.kind === 'beam') {
          miningNow = true;
          const power = ts.power * ts.rate;
          const digRes = world.dig(res.point, dt, power, ts.radius);
          hitPoint.copy(res.point);
          const vw = toolViews[state.toolIndex];
          vw.muzzle.getWorldPosition(muzzlePos);
          const style = tool.id === 'plasma' ? 'plasma' : 'laser';
          world.setBeam(true, muzzlePos, hitPoint, style);
          world.setImpact(true, hitPoint, style);
          mineSparkTimer -= dt;
          if (mineSparkTimer <= 0) {
            mineSparkTimer = 0.05;
            const oreKey = vein ? vein.key : null;
            world.spawnSparks(hitPoint, oreKey ? ORE_TYPES[oreKey].spark : 0xffd2a0, 3, 3.4);
            if (oreKey && Math.random() < 0.5) world.spawnChunks(hitPoint, ORE_TYPES[oreKey].chunk, 1);
            else if (!oreKey && Math.random() < 0.2) world.spawnChunks(hitPoint, 0x8d8880, 1);
          }
          toolKick = Math.max(toolKick, tool.id === 'plasma' ? 0.05 : 0.035);
          if (settings.shake) shake = Math.max(shake, tool.id === 'plasma' ? 0.05 : 0.032);
          if (digRes.dugM3 > 0 || Object.keys(digRes.ore).length > 0) hooks.onDig(digRes);
        } else if (tool.kind === 'swarm') {
          miningNow = true;
          swarmTimer -= dt;
          if (swarmTimer <= 0) {
            swarmTimer = tool.interval / ts.rate;
            const vw = toolViews[state.toolIndex];
            vw.muzzle.getWorldPosition(muzzlePos);
            const target = res.point.clone();
            const power = ts.power, radius = ts.radius;
            world.launchMissile(muzzlePos, target, (hit) => {
              world.explode(hit, radius, 0xffa040, 6);
              const dr = world.dig(hit, 1, power, radius);
              if (settings.shake) shake = Math.max(shake, 0.07);
              if (dr.dugM3 > 0 || Object.keys(dr.ore).length > 0) hooks.onDig(dr);
            });
            audio.launch();
            toolKick = 0.14;
            launchKick = 1;
          }
        }
      }
    }
    // melee swing resolution (continues even if the button was released)
    if (swing.active) {
      swing.t += dt;
      const s = Math.min(1, swing.t / swing.dur);
      if (!swing.hitDone && s >= swing.hitAt) {
        swing.hitDone = true;
        raycaster.setFromCamera(centerNdc, camera);
        let fresh = world.raycastTerrain(raycaster.ray.origin, raycaster.ray.direction, ts.range);
        if (!fresh && state.touchMode) {
          const fx = -Math.sin(state.yaw), fz = -Math.cos(state.yaw);
          const ax = pos.x + fx * 1.9, az = pos.z + fz * 1.9;
          aimAssistDir.set(ax - camera.position.x, groundAt(ax, az) + 0.3 - camera.position.y, az - camera.position.z).normalize();
          fresh = world.raycastTerrain(camera.position, aimAssistDir, ts.range);
        }
        if (fresh) {
          hitPoint.copy(fresh.point);
          const dr = world.dig(hitPoint, 1, ts.power, ts.radius);
          const oreKey = fresh.vein ? fresh.vein.key : null;
          world.spawnSparks(hitPoint, oreKey ? ORE_TYPES[oreKey].spark : 0xffd9a8, 14, 4.6);
          world.spawnChunks(hitPoint, oreKey ? ORE_TYPES[oreKey].chunk : 0x8d8880, 4, 1.35);
          world.explode(hitPoint, 0.35, 0xffcf9a, 0);
          audio.rockBreak();
          if (settings.shake) shake = Math.max(shake, tool.id === 'sledge' ? 0.11 : 0.075);
          toolKick = Math.max(toolKick, 0.06);
          if (dr.dugM3 > 0 || Object.keys(dr.ore).length > 0) hooks.onDig(dr);
        }
      }
      if (s >= 1) swing.active = false;
    }
    if (!miningNow) {
      world.setBeam(false);
      world.setImpact(false);
    }
    state.miningActive = miningNow;
    state.aimInfo = aim;
    audio.setLoop('mine', miningNow && tool.kind === 'beam' ? 0.11 : 0);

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

    // tool sway + bob + swing animation
    toolSwayX += (clamp(-strafe * 0.03, -0.04, 0.04) - toolSwayX) * (1 - Math.exp(-8 * dt));
    toolSwayY += ((state.onGround ? Math.sin(bobPhase * 2) * 0.012 * bobAmp : clamp(-vel.y * 0.004, -0.05, 0.05)) - toolSwayY) * (1 - Math.exp(-8 * dt));
    toolKick += (0 - toolKick) * (1 - Math.exp(-14 * dt));
    launchKick += (0 - launchKick) * (1 - Math.exp(-10 * dt));
    const vw = toolViews[state.toolIndex];
    let poseX = 0, poseY = 0;
    if (swing.active && tool.kind === 'melee') {
      const s = Math.min(1, swing.t / swing.dur);
      if (s < 0.32) {
        const k = Math.sin((s / 0.32) * Math.PI / 2);
        poseX = -0.55 * k; poseY = 0.14 * k;
      } else if (s < 0.56) {
        const k = (s - 0.32) / 0.24; const e = k * k;
        poseX = -0.55 + 1.95 * e; poseY = 0.14 * (1 - e) - 0.12 * e;
      } else {
        const k = (s - 0.56) / 0.44; const e = 1 - Math.pow(1 - k, 2);
        poseX = 1.4 * (1 - e); poseY = -0.12 * (1 - e);
      }
    }
    const jitter = miningNow && tool.kind === 'beam' ? 0.005 : 0;
    // narrow (portrait phone) screens crop the sides, so bring the tool in closer
    const narrow = window.innerWidth / Math.max(1, window.innerHeight) < 0.85;
    vw.group.scale.setScalar(vw.scale * (narrow ? 0.72 : 1));
    vw.group.position.set(
      vw.basePos.x + (narrow ? 0.03 : 0) + toolSwayX + (Math.random() - 0.5) * jitter,
      vw.basePos.y + (narrow ? -0.04 : 0) + toolSwayY - landDip * 0.5 + poseY + (Math.random() - 0.5) * jitter - launchKick * 0.03,
      vw.basePos.z + toolKick + launchKick * 0.06
    );
    vw.group.rotation.set(
      vw.baseRot[0] + poseX + toolKick * 0.9,
      vw.baseRot[1] + toolSwayX * 0.6,
      vw.baseRot[2] + (tool.kind === 'melee' ? -poseX * 0.16 : 0)
    );
  };

  const onMouseMove = (dx, dy, sens) => {
    if (!state.active || !(state.pointerLocked || state.touchMode) || state.respawning) return;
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
      swing.active = false;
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
    swarmTimer = 0;
    camera.position.set(pos.x, pos.y + EYE, pos.z);
    camera.rotation.set(state.pitch, state.yaw, 0);
    showToolView();
  };

  const setTouchMode = (on) => { state.touchMode = !!on; if (!on) resetTouch(); };
  const touchMove = (x, y) => { touch.x = clamp(x, -1, 1); touch.y = clamp(y, -1, 1); };
  const touchMine = (on) => { touch.mine = !!on; };
  const touchJump = (on) => { if (on) jumpQueued = true; touch.jet = !!on; };

  return {
    state, pos, vel, camera,
    update, onMouseMove, setActive, setTool, cycleTool, respawn, resetForNewGame, beginRespawn, endRespawn,
    setTouchMode, touchMove, touchMine, touchJump, touchReset: resetTouch, interact, toggleFlashlight,
    get oxygen() { return state.oxygen; },
    set oxygen(v) { state.oxygen = v; },
    get jetFuel() { return state.jetFuel; },
    set jetFuel(v) { state.jetFuel = v; },
  };
}
