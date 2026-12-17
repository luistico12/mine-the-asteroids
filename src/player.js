import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TOOLS, toolStats } from './data.js';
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
    active: false, pointerLocked: false, respawning: false,
    nearInteract: null, aimInfo: null, jetActive: false, miningActive: false,
    sprinting: false, touchMode: false,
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

  const makeDrill = () => {
    const g = new THREE.Group();
    put(g, rbox(0.26, 0.24, 0.5, 0.07), M.orange, 0, 0, 0.06);
    put(g, rbox(0.2, 0.1, 0.4, 0.03), M.white, 0, 0.16, 0.06);
    put(g, rbox(0.14, 0.16, 0.2, 0.04), M.dark, 0, -0.1, 0.26);
    put(g, rbox(0.1, 0.24, 0.12, 0.035), M.rubber, 0, -0.22, 0.2, 0.25);
    put(g, new THREE.CylinderGeometry(0.075, 0.09, 0.24, 16), M.dark, 0, 0, -0.3, Math.PI / 2);
    put(g, new THREE.TorusGeometry(0.1, 0.024, 8, 20), M.steel, 0, 0, -0.2);
    put(g, rbox(0.08, 0.05, 0.26, 0.015), M.white, 0.14, 0.02, 0.02);
    put(g, rbox(0.05, 0.03, 0.03, 0.01), M.cyan, 0.13, 0.16, 0.18);
    put(g, rbox(0.12, 0.05, 0.14, 0.02), M.dark, 0, 0.24, 0.1);
    const bit = new THREE.Group();
    put(bit, new THREE.CylinderGeometry(0.036, 0.062, 0.5, 12), M.steel, 0, 0, -0.22, Math.PI / 2);
    put(bit, new THREE.ConeGeometry(0.062, 0.2, 12), M.steel, 0, 0, -0.56, -Math.PI / 2);
    for (const z of [-0.06, -0.18, -0.3]) put(bit, new THREE.TorusGeometry(0.064 - Math.abs(z) * 0.05, 0.014, 6, 14), M.dark, 0, 0, z);
    put(bit, new THREE.TorusGeometry(0.078, 0.022, 8, 18), M.orange, 0, 0, -0.42);
    g.add(bit);
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.68); g.add(muzzle);
    return { g, muzzle, spin: bit };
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
    toolViews[idx] = { group: g, basePos: basePos.clone(), baseRot: [...baseRot], muzzle: built.muzzle || null, spin: built.spin || null, scale };
  };
  register(0, makePickaxe(), new THREE.Vector3(0.46, -0.66, -0.92), [0.18, -0.5, 0.36], 0.82);
  register(1, makeSledge(), new THREE.Vector3(0.48, -0.68, -0.95), [0.18, -0.46, 0.32], 0.8);
  register(2, makeDrill(), new THREE.Vector3(0.44, -0.46, -0.98), [0.06, -0.14, 0.03], 0.86);
  register(3, makeLaser(), new THREE.Vector3(0.46, -0.42, -0.98), [0.05, -0.14, 0.03], 0.8);
  register(4, makePlasma(), new THREE.Vector3(0.5, -0.44, -1.02), [0.05, -0.14, 0.03], 0.8);
  register(5, makeSwarm(), new THREE.Vector3(0.46, -0.42, -0.96), [0.06, -0.15, 0.04], 0.82);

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
    swing.active = false;
    landDip = 0; shake = 0;
    world.setBeam(false); world.setImpact(false); world.setMiningRing(false);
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
    world.setBeam(false); world.setImpact(false); world.setMiningRing(false);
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

    // physics substeps
    const wasGround = state.onGround;
    state.onGround = false;
    let landImpact = 0;
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      pos.addScaledVector(vel, h);
      // lander hull boxes (right at the pole, so world axes line up with up)
      for (const b of world.colliders) {
        if (b.kind !== 'box') continue;
        if (!overlapXZ(b)) continue;
        const prevY = pos.y - vel.y * h;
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
      // boulders: push the miner out along the surface
      for (const b of world.colliders) {
        if (b.kind !== 'sphere') continue;
        const dx = pos.x - b.x, dy = pos.y + 0.9 - b.y, dz = pos.z - b.z;
        const d = Math.hypot(dx, dy, dz);
        const minD = b.r + RADIUS;
        if (d >= minD || d < 1e-5) continue;
        const nx = dx / d, ny = dy / d, nz = dz / d;
        const tn = nx * nCur.x + ny * nCur.y + nz * nCur.z;
        let tx = nx - nCur.x * tn, ty = ny - nCur.y * tn, tz = nz - nCur.z * tn;
        const tl = Math.hypot(tx, ty, tz);
        if (tl < 1e-4) continue;
        const push = minD - d;
        pos.x += (tx / tl) * push; pos.y += (ty / tl) * push; pos.z += (tz / tl) * push;
        const vn = vel.x * (tx / tl) + vel.y * (ty / tl) + vel.z * (tz / tl);
        if (vn < 0) { vel.x -= vn * (tx / tl); vel.y -= vn * (ty / tl); vel.z -= vn * (tz / tl); }
      }
      // spherical ground, dug walls and the pull toward the centre
      tmpA.copy(pos).sub(CENTER);
      let rr = tmpA.length();
      nCur.copy(tmpA).divideScalar(rr || 1);
      let surfR = world.radiusAt(pos);
      if (surfR - rr > STEP) {
        // too steep to step up: slide along the tangent instead
        const oldPos = tmpB.copy(pos).addScaledVector(vel, -h);
        const dx = pos.x - oldPos.x, dy = pos.y - oldPos.y, dz = pos.z - oldPos.z;
        const dr = dx * frameRight.x + dy * frameRight.y + dz * frameRight.z;
        const df = dx * frameFwd.x + dy * frameFwd.y + dz * frameFwd.z;
        let slid = false;
        for (const [a, b2] of [[dr, 0], [0, df], [0, 0]]) {
          tmpC.copy(oldPos).addScaledVector(frameRight, a).addScaledVector(frameFwd, b2);
          const r2 = tmpC.distanceTo(CENTER) || 1;
          if (world.radiusAt(tmpC) - r2 <= STEP) {
            pos.copy(tmpC);
            if (b2 === 0) { const vf = vel.dot(frameFwd); vel.addScaledVector(frameFwd, -vf); }
            if (a === 0) { const vr = vel.dot(frameRight); vel.addScaledVector(frameRight, -vr); }
            slid = true;
            break;
          }
        }
        if (!slid) { pos.copy(oldPos); vel.set(0, 0, 0); }
        tmpA.copy(pos).sub(CENTER);
        rr = tmpA.length();
        nCur.copy(tmpA).divideScalar(rr || 1);
        surfR = world.radiusAt(pos);
      }
      if (rr <= surfR) {
        const vn = vel.dot(nCur);
        if (vn < -9) landImpact = Math.max(landImpact, -vn);
        pos.copy(CENTER).addScaledVector(nCur, surfR);
        if (vn < 0) vel.addScaledVector(nCur, -vn);
        state.onGround = true;
      }
    }
    // final settle + parallel transport of the walking frame
    {
      const rr = pos.distanceTo(CENTER);
      const sr = world.radiusAt(pos);
      if (rr <= sr + 0.002) {
        tmpA.copy(pos).sub(CENTER).divideScalar(rr || 1);
        pos.copy(CENTER).addScaledVector(tmpA, sr);
        const vn = vel.dot(tmpA);
        if (vn < 0) vel.addScaledVector(tmpA, -vn);
        state.onGround = true;
      }
      alignToSurface();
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
    if (!state.respawning && world.lander.boards.some((b) => pos.distanceTo(b) < 2.7)) state.nearInteract = 'lander';

    // -----------------------------------------------------------------------
    // Mining with the active tool
    // -----------------------------------------------------------------------
    const tool = TOOLS[state.toolIndex];
    const ts = toolStats(tool, stats);
    const wantMine = (mouseDown || touch.mine) && canControl;
    let miningNow = false;
    let aim = null;
    if (wantMine) {
      setAimRay();
      let res = world.raycastTerrain(raycaster.ray.origin, raycaster.ray.direction, ts.range);
      if (!res && state.touchMode) res = assistRay(ts.range);
      if (res) {
        const vein = res.vein;
        const pct = vein ? Math.max(0, Math.min(1, vein.remaining / vein.total)) : null;
        aim = { name: vein ? vein.name : 'Gestein', color: vein ? `#${vein.type.glow.toString(16).padStart(6, '0')}` : '#b3ada3', pct, full: false };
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
        } else if (tool.kind === 'drill') {
          miningNow = true;
          const power = ts.power * ts.rate;
          const digRes = world.dig(res.point, dt, power, ts.radius);
          hitPoint.copy(res.point);
          world.setBeam(false);
          world.setImpact(false);
          world.setMiningRing(true, hitPoint, ts.radius);
          mineSparkTimer -= dt;
          if (mineSparkTimer <= 0) {
            mineSparkTimer = 0.04;
            const oreKey = vein ? vein.key : null;
            world.spawnSparks(hitPoint, oreKey ? ORE_TYPES[oreKey].spark : 0xffd2a0, 3, 2.8);
            if (Math.random() < 0.5) world.spawnChunks(hitPoint, oreKey ? ORE_TYPES[oreKey].chunk : 0x8d8880, 1, 0.8);
            if (Math.random() < 0.16) world.spawnDust(hitPoint, 1, oreKey ? ORE_TYPES[oreKey].chunk : 0xb5aea3);
          }
          toolKick = Math.max(toolKick, 0.04);
          if (settings.shake) shake = Math.max(shake, 0.028);
          if (digRes.dugM3 > 0 || Object.keys(digRes.ore).length > 0) hooks.onDig(digRes);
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
          world.setMiningRing(true, hitPoint, ts.radius);
          mineSparkTimer -= dt;
          if (mineSparkTimer <= 0) {
            mineSparkTimer = 0.05;
            const oreKey = vein ? vein.key : null;
            world.spawnSparks(hitPoint, oreKey ? ORE_TYPES[oreKey].spark : 0xffd2a0, 3, 3.4);
            if (oreKey && Math.random() < 0.5) world.spawnChunks(hitPoint, ORE_TYPES[oreKey].chunk, 1);
            else if (!oreKey && Math.random() < 0.2) world.spawnChunks(hitPoint, 0x8d8880, 1);
            if (Math.random() < 0.12) world.spawnDust(hitPoint, 1, oreKey ? ORE_TYPES[oreKey].chunk : 0xb5aea3);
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
              world.pulseMiningRing(hit, radius, 0.3);
              world.spawnDust(hit, 3, 0xb5aea3);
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
        setAimRay();
        let fresh = world.raycastTerrain(raycaster.ray.origin, raycaster.ray.direction, ts.range);
        if (!fresh && state.touchMode) fresh = assistRay(ts.range);
        if (fresh) {
          hitPoint.copy(fresh.point);
          const dr = world.dig(hitPoint, 1, ts.power, ts.radius);
          const oreKey = fresh.vein ? fresh.vein.key : null;
          const heavy = tool.id === 'sledge';
          world.spawnSparks(hitPoint, oreKey ? ORE_TYPES[oreKey].spark : 0xffd9a8, heavy ? 24 : 14, heavy ? 5.4 : 4.6);
          world.spawnChunks(hitPoint, oreKey ? ORE_TYPES[oreKey].chunk : 0x8d8880, heavy ? 7 : 4, heavy ? 1.6 : 1.35);
          world.spawnDust(hitPoint, heavy ? 3 : 2, oreKey ? ORE_TYPES[oreKey].chunk : 0xb5aea3);
          world.explode(hitPoint, heavy ? 0.55 : 0.35, 0xffcf9a, 0);
          world.pulseMiningRing(hitPoint, ts.radius, 0.26);
          audio.rockBreak();
          if (settings.shake) shake = Math.max(shake, heavy ? 0.11 : 0.075);
          toolKick = Math.max(toolKick, 0.06);
          if (dr.dugM3 > 0 || Object.keys(dr.ore).length > 0) hooks.onDig(dr);
        }
      }
      if (s >= 1) swing.active = false;
    }
    if (!miningNow) {
      world.setBeam(false);
      world.setImpact(false);
      world.setMiningRing(false);
    }
    state.miningActive = miningNow;
    state.aimInfo = aim;
    audio.setLoop('mine', miningNow && (tool.kind === 'beam' || tool.kind === 'drill') ? 0.11 : 0);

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
    tmpA.copy(pos).sub(CENTER).normalize();
    camera.position.copy(pos)
      .addScaledVector(tmpA, EYE + bobY - landDip + shY)
      .addScaledVector(frameRight, bobX * 0.4 + shX);
    const strafeTilt = clamp(-strafe * 0.012 * speedFactor, -0.02, 0.02);
    qYaw.setFromAxisAngle(AY, state.yaw + shX * 0.4);
    qPitch.setFromAxisAngle(AX, state.pitch + shY * 0.4);
    qRoll.setFromAxisAngle(AZ, strafeTilt + (Math.random() - 0.5) * sh * 0.05);
    camera.quaternion.copy(qBase).multiply(qYaw).multiply(qPitch).multiply(qRoll);
    camera.updateMatrixWorld();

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
    if (vw.spin) vw.spin.rotation.z += dt * (miningNow ? 30 : 4);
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
    swarmTimer = 0;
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
