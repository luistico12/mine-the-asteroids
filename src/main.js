import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './style.css';
import './hud-dig.css';
import * as THREE from 'three';
import { generateTextures } from './textures.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createUI } from './ui.js';
import { createTouch } from './touch.js';
import { audio } from './audio.js';
import { ORE_UNITS_PER_M3 } from './terrain.js';
import {
  SAVE_KEY, SETTINGS_KEY, ITEMS, ITEM_ORDER, UPGRADES, UPGRADE_BY_ID,
  upgradeCost, getStats, DEFAULT_SETTINGS, FPS_OPTIONS, SCALE_OPTIONS,
  newSaveState, cargoWeight, fmtInt, fmtKg,
} from './data.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const tick = () => new Promise((r) => setTimeout(r, 0));

const state = {
  credits: 0,
  upgrades: {},
  cargo: {},
  stats: { playtime: 0, sold: 0, mined: 0, dug: 0, lostCargo: 0, deaths: 0, earned: 0 },
  sol: 1,
  clock: 8 * 60,
  settings: { ...DEFAULT_SETTINGS },
  hasSave: false,
  savedAt: null,
  mode: 'loading',
  respawning: false,
  autosaveTimer: 0,
  elapsed: 0,
};

let inGame = false;
let world = null;
let player = null;
let ui = null;
let renderer = null;
let camera = null;
let canvas = null;
let touch = null;
let touchOn = false;

// ---------------------------------------------------------------------------
// Settings + save persistence
// ---------------------------------------------------------------------------
function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return;
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (d[k] !== undefined && typeof d[k] === typeof DEFAULT_SETTINGS[k]) state.settings[k] = d[k];
    }
    state.settings.quality = clamp(Math.floor(state.settings.quality), 0, 3);
    if (!SCALE_OPTIONS.includes(state.settings.renderScale)) state.settings.renderScale = 100;
    if (!FPS_OPTIONS.includes(state.settings.fpsLimit)) state.settings.fpsLimit = 0;
    state.settings.fov = clamp(state.settings.fov, 60, 110);
    state.settings.sensitivity = clamp(state.settings.sensitivity, 0.4, 2);
    state.settings.volume = clamp(state.settings.volume, 0, 100);
  } catch { /* ignore broken settings */ }
}

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings)); } catch { /* ignore */ }
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return null;
    const base = newSaveState();
    const out = {
      credits: Number.isFinite(d.credits) ? Math.max(0, d.credits) : 0,
      upgrades: {},
      cargo: {},
      stats: { ...base.stats },
      sol: Number.isFinite(d.sol) ? Math.max(1, Math.floor(d.sol)) : 1,
      clock: Number.isFinite(d.clock) ? ((d.clock % 1440) + 1440) % 1440 : 480,
      savedAt: d.savedAt || null,
    };
    if (d.stats && typeof d.stats === 'object') {
      for (const k of Object.keys(base.stats)) if (Number.isFinite(d.stats[k])) out.stats[k] = d.stats[k];
    }
    for (const u of UPGRADES) {
      const lv = d.upgrades && d.upgrades[u.id];
      if (Number.isFinite(lv) && lv > 0) out.upgrades[u.id] = clamp(Math.floor(lv), 0, u.max);
    }
    for (const id of ITEM_ORDER) {
      const n = d.cargo && d.cargo[id];
      if (Number.isFinite(n) && n > 0) out.cargo[id] = Math.floor(n);
    }
    return out;
  } catch { return null; }
}

function applySave(save) {
  state.credits = save.credits;
  state.upgrades = { ...save.upgrades };
  state.cargo = { ...save.cargo };
  state.stats = { ...save.stats };
  state.sol = save.sol;
  state.clock = save.clock;
  state.savedAt = save.savedAt || null;
}

function saveGame(force = false) {
  if (!force && !inGame) return;
  const data = {
    v: 1,
    credits: state.credits,
    upgrades: state.upgrades,
    cargo: state.cargo,
    stats: state.stats,
    sol: state.sol,
    clock: state.clock,
    savedAt: Date.now(),
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    state.hasSave = true;
    state.savedAt = data.savedAt;
  } catch { /* storage may be full or blocked */ }
}

function saveInfo() {
  return { sol: state.sol, playtime: state.stats.playtime, credits: state.credits, savedAt: state.savedAt };
}

// ---------------------------------------------------------------------------
// Renderer / settings
// ---------------------------------------------------------------------------
function applySettings() {
  const s = state.settings;
  const q = s.quality;
  const dprCap = [0.8, 1, 1.25, 2][q] ?? 1.25;
  const pr = Math.min(window.devicePixelRatio || 1, dprCap) * (s.renderScale / 100);
  renderer.setPixelRatio(Math.max(0.5, pr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = q >= 1;
  world.setQuality(s);
  audio.setVolume(s.volume / 100);
  audio.setEnabled(s.sfx);
  camera.fov = inGame ? s.fov : 50;
  camera.updateProjectionMatrix();
  saveSettings();
}

function onResize() {
  if (!renderer) return;
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
// Pointer lock + modes
// ---------------------------------------------------------------------------
function detectTouch() {
  try {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
    return (navigator.maxTouchPoints || 0) > 0 && !!window.matchMedia && !window.matchMedia('(any-pointer: fine)').matches;
  } catch { return false; }
}

function hasFinePointer() {
  try { return !!(window.matchMedia && window.matchMedia('(any-pointer: fine)').matches); } catch { return true; }
}

function enableTouchUI(on) {
  on = !!on;
  if (touchOn === on) return;
  touchOn = on;
  document.body.classList.toggle('touch-ui', on);
  window.dispatchEvent(new Event('resize'));
  if (player) player.setTouchMode(on);
  if (touch) touch.setEnabled(on && state.mode === 'playing');
  if (on) {
    clearLockRetry();
    ui.showClickHint(false);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
}

// Chrome blocks pointer lock for about 1.25 s after the user leaves it with Esc.
// Retry for a short window so Enter/Esc in the pause menu always resumes.
const lockRetry = { active: false, until: 0, timer: null };

function clearLockRetry() {
  lockRetry.active = false;
  if (lockRetry.timer) { clearTimeout(lockRetry.timer); lockRetry.timer = null; }
}

function giveUpLock() {
  clearLockRetry();
  if (state.mode === 'playing' && !player.state.pointerLocked && !touchOn) ui.showClickHint(true);
}

function scheduleLockRetry() {
  if (!lockRetry.active || lockRetry.timer) return;
  if (performance.now() >= lockRetry.until) { giveUpLock(); return; }
  lockRetry.timer = setTimeout(() => { lockRetry.timer = null; attemptLock(); }, 140);
}

function attemptLock() {
  if (!lockRetry.active) return;
  if (document.pointerLockElement === canvas) { clearLockRetry(); return; }
  if (state.mode !== 'playing') { clearLockRetry(); return; }
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => { scheduleLockRetry(); });
  } catch { scheduleLockRetry(); }
}

function requestLock() {
  if (touchOn) return;
  if (document.pointerLockElement === canvas) return;
  clearLockRetry();
  lockRetry.active = true;
  lockRetry.until = performance.now() + 2600;
  attemptLock();
}

function showClickHintIfNeeded() {
  setTimeout(() => {
    if (touchOn) return;
    if (state.mode === 'playing' && !player.state.pointerLocked && !lockRetry.active) ui.showClickHint(true);
  }, 260);
}

function openPause() {
  if (state.mode !== 'playing') return;
  clearLockRetry();
  state.mode = 'paused';
  player.setActive(false);
  ui.showClickHint(false);
  if (touch) touch.setEnabled(false);
  ui.openPause();
  audio.open();
}

function resumeFromPause() {
  state.mode = 'playing';
  ui.mode = 'playing';
  ui.closePause();
  player.setActive(true);
  audio.close();
  if (touchOn) touch.setEnabled(true);
  else { requestLock(); showClickHintIfNeeded(); }
}

function openModal(kind) {
  if (state.mode !== 'playing') return;
  state.mode = kind === 'terminal' ? 'terminal' : 'sell';
  player.setActive(false);
  ui.showClickHint(false);
  if (touch) touch.setEnabled(false);
  if (kind === 'terminal') ui.openTerminal(); else ui.openSell();
  audio.open();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}

function onModalClose() {
  state.mode = 'playing';
  ui.mode = 'playing';
  player.setActive(true);
  if (touchOn) touch.setEnabled(true);
  else { requestLock(); showClickHintIfNeeded(); }
}

function startGame() {
  inGame = true;
  state.mode = 'playing';
  state.respawning = false;
  state.autosaveTimer = 0;
  const stats = getStats(state.upgrades);
  player.resetForNewGame(stats);
  player.setActive(true);
  world.mascot.visible = false;
  camera.fov = state.settings.fov;
  camera.updateProjectionMatrix();
  ui.showHUD();
  ui.showClickHint(false);
  if (touch) touch.setEnabled(touchOn);
  if (touchOn) touch.showHint();
  audio.init();
  audio.startLoop('mine', 'mine');
  audio.startLoop('jet', 'jet');
  audio.open();
  if (!touchOn) { requestLock(); showClickHintIfNeeded(); }
  ui.toast('Willkommen auf Station MTA-01', 'good', 'station');
  setTimeout(() => {
    if (state.mode === 'playing') ui.toast('Fahr mit dem Rover ins Abbaufeld und grabe den Boden ab. Achte auf deine Luft!', '', 'o2');
  }, 1400);
}

function goToMenu(save = true) {
  if (save) saveGame(true);
  clearLockRetry();
  inGame = false;
  state.mode = 'menu';
  state.respawning = false;
  player.setActive(false);
  ui.showClickHint(false);
  if (touch) touch.setEnabled(false);
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  world.mascot.visible = true;
  camera.fov = 50;
  camera.updateProjectionMatrix();
  audio.stopAllLoops();
  ui.showMenu(state.hasSave ? saveInfo() : null);
}

// ---------------------------------------------------------------------------
// Gameplay actions
// ---------------------------------------------------------------------------
const oreAcc = {};
const oreToastPending = {};
let oreToastTimer = 0;
let cargoFullToastTimer = 0;

function flushOreToasts() {
  oreToastTimer = 0;
  const ids = Object.keys(oreToastPending);
  if (!ids.length) return;
  const parts = ids.map((id) => `+${oreToastPending[id]} ${ITEMS[id].short}`);
  const first = ids[0];
  for (const id of ids) delete oreToastPending[id];
  ui.toast(parts.join(' · '), 'good', ITEMS[first].icon);
  audio.loot();
}

function onDig(res) {
  state.stats.dug = (state.stats.dug || 0) + res.dugM3;
  const stats = getStats(state.upgrades);
  let weight = cargoWeight(state.cargo);
  let lost = false;
  for (const [id, m3] of Object.entries(res.ore)) {
    const it = ITEMS[id];
    if (!it) continue;
    oreAcc[id] = (oreAcc[id] || 0) + m3 * ORE_UNITS_PER_M3 * stats.yieldMul;
    const n = Math.floor(oreAcc[id]);
    if (n <= 0) continue;
    oreAcc[id] -= n;
    let added = 0;
    for (let k = 0; k < n; k++) {
      if (weight + it.weight <= stats.cargoMax + 0.001) { weight += it.weight; added++; }
      else lost = true;
    }
    if (added > 0) {
      state.cargo[id] = (state.cargo[id] || 0) + added;
      state.stats.mined += added;
      oreToastPending[id] = (oreToastPending[id] || 0) + added;
    }
  }
  if (lost && cargoFullToastTimer <= 0) {
    cargoFullToastTimer = 3.0;
    ui.toast('Frachtraum voll – Erz blieb liegen.', 'warn', 'cargo');
    audio.deny();
  }
}

function handleOxygenEmpty() {
  if (state.respawning) return;
  state.respawning = true;
  player.state.respawning = true;
  // Lose exactly half of the loot (rounded down), starting with the cheapest stacks.
  let total = 0;
  for (const id of ITEM_ORDER) total += state.cargo[id] || 0;
  let toLose = Math.floor(total / 2);
  let lostKg = 0;
  for (const id of ITEM_ORDER) {
    if (toLose <= 0) break;
    const have = state.cargo[id] || 0;
    const take = Math.min(have, toLose);
    if (take <= 0) continue;
    const rest = have - take;
    if (rest > 0) state.cargo[id] = rest; else delete state.cargo[id];
    lostKg += take * ITEMS[id].weight;
    toLose -= take;
  }
  state.stats.lostCargo += lostKg;
  state.stats.deaths += 1;
  audio.respawn();
  audio.alarm();
  ui.showRespawn(lostKg);
  setTimeout(() => {
    const stats = getStats(state.upgrades);
    player.respawn();
    player.oxygen = stats.o2Max;
    player.jetFuel = stats.jetFuelMax;
    saveGame();
  }, 900);
  setTimeout(() => {
    state.respawning = false;
    player.state.respawning = false;
  }, 2200);
}

function buyUpgrade(id) {
  const u = UPGRADE_BY_ID[id];
  if (!u) return false;
  const lv = state.upgrades[id] || 0;
  if (lv >= u.max) return false;
  const cost = upgradeCost(u, lv);
  if (state.credits < cost) return false;
  state.credits -= cost;
  state.upgrades[id] = lv + 1;
  audio.buy();
  ui.toast(`${u.name} auf Stufe ${lv + 1} installiert`, 'good', u.icon);
  if (id === 'breitstrahl' && lv === 0) {
    audio.unlock();
    ui.toast('Neues Werkzeug: Breitstrahl (Taste 2)', 'good', 'beam');
  }
  const stats = getStats(state.upgrades);
  if (id === 'sauerstofftank') player.oxygen = Math.min(stats.o2Max, player.oxygen + 25);
  if (id === 'jetpack') player.jetFuel = Math.min(stats.jetFuelMax, player.jetFuel + 25);
  saveGame();
  return true;
}

function sellItem(id, count) {
  const have = state.cargo[id] || 0;
  const n = Math.min(have, count);
  if (n <= 0) return 0;
  const it = ITEMS[id];
  const gain = n * it.value;
  const rest = have - n;
  if (rest > 0) state.cargo[id] = rest; else delete state.cargo[id];
  state.credits += gain;
  state.stats.earned += gain;
  state.stats.sold += n;
  audio.sell();
  ui.toast(`${n} × ${it.name} verkauft: +${fmtInt(gain)} cr`, 'good', 'coin');
  saveGame();
  return gain;
}

// ---------------------------------------------------------------------------
// UI handlers
// ---------------------------------------------------------------------------
const handlers = {
  getState: () => state,
  getSettings: () => state.settings,
  getStats: () => getStats(state.upgrades),
  onMenuAction: (action) => {
    if (action === 'continue') {
      const save = loadSave();
      if (save) applySave(save);
      startGame();
    } else if (action === 'new') {
      applySave(newSaveState());
      state.hasSave = false;
      startGame();
    } else if (action === 'delete') {
      try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
      state.hasSave = false;
      ui.showMenu(null);
    }
  },
  onSettingsChange: () => { applySettings(); },
  onSettingsClose: (from) => {
    if (from === 'pause') {
      ui.mode = 'paused';
      ui.openPause();
    } else {
      ui.mode = 'menu';
    }
  },
  onBuyUpgrade: (id) => buyUpgrade(id),
  onSell: (id, count) => sellItem(id, count),
  onModalClose: () => onModalClose(),
  onPauseAction: (action) => {
    if (action === 'resume') resumeFromPause();
    else if (action === 'menu') goToMenu(true);
  },
  onQuitBack: () => {
    ui.mode = 'menu';
    ui.showMenu(state.hasSave ? saveInfo() : null);
  },
};

// ---------------------------------------------------------------------------
// Player hooks
// ---------------------------------------------------------------------------
const playerHooks = {
  getStats: () => getStats(state.upgrades),
  canMine: () => cargoWeight(state.cargo) < getStats(state.upgrades).cargoMax - 0.01,
  onCargoFull: () => {
    ui.toast('Frachtraum voll – verkaufe deine Fracht an der Handelsrakete.', 'warn', 'cargo');
    audio.deny();
  },
  onDig: (res) => onDig(res),
  onOxygenEmpty: () => handleOxygenEmpty(),
  onInteract: (kind) => openModal(kind),
  onToolDenied: (i) => {
    audio.deny();
    if (i === 1) ui.toast('Breitstrahl ist gesperrt – installiere die Breitstrahl-Düse im Terminal.', 'warn', 'lock');
    else ui.toast('Dieses Werkzeug ist nicht verfügbar.', 'warn', 'lock');
  },
  onToolChange: () => {},
  onLand: () => {},
  onRover: () => {},
};

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
let lastFrame = performance.now();
let pendingTime = 0;

function updateMenuCamera(t) {
  const a = t * 0.07;
  camera.position.set(14.2 + Math.sin(a) * 1.1, 4.9 + Math.sin(t * 0.21) * 0.2, 10.6 + Math.cos(a) * 0.7);
  camera.lookAt(2.2, 2.75, -11.6);
}

function frame(now) {
  requestAnimationFrame(frame);
  let real = (now - lastFrame) / 1000;
  lastFrame = now;
  if (real <= 0) return;
  if (real > 0.25) real = 0.25;
  pendingTime += real;

  const limit = state.settings.fpsLimit;
  if (limit > 0 && pendingTime < 1 / limit) return;
  // Use the real elapsed time since the last rendered frame so a frame limit
  // never slows down game time.
  const dt = Math.min(pendingTime, 0.1);
  pendingTime = 0;

  state.elapsed += dt;
  const t = state.elapsed;
  const stats = getStats(state.upgrades);

  if (state.mode === 'playing') {
    state.stats.playtime += dt;
    state.clock += dt;
    if (state.clock >= 1440) { state.clock -= 1440; state.sol += 1; }
    player.update(dt, stats, state.settings);
    const inStation = player.state.inStation;
    const inRover = player.state.inRover;
    // while driving, the rover is where the player is
    const viewPos = inRover ? world.rover.pos : player.pos;
    const viewYaw = inRover ? world.rover.yaw + Math.PI : player.state.yaw;
    world.update(dt, t, viewPos, 'play');
    if (cargoFullToastTimer > 0) cargoFullToastTimer -= dt;
    oreToastTimer += dt;
    if (oreToastTimer > 0.8 && Object.keys(oreToastPending).length) flushOreToasts();
    const zone = inRover ? 'ROVER · UNTERWEGS' : inStation ? 'STATION MTA-01' : (viewPos.z < 0 ? 'STATION MTA-01 · VORPLATZ' : 'ABBAUFELD · SEKTOR 7');
    const near = world.nearestVein(viewPos.x, viewPos.z);
    let scanner = 'SCANNER · keine Ader in der Nähe';
    if (near) {
      const depthTxt = near.depth > 0.3 ? `${fmtKg(near.depth)} m tief` : 'Oberfläche';
      scanner = `SCANNER · ${near.vein.name} ${Math.round(near.dist)} m · ${depthTxt}`;
    }
    ui.updateHUD({
      yaw: viewYaw, px: viewPos.x, pz: viewPos.z,
      oxygen: player.oxygen, o2Max: stats.o2Max,
      jetFuel: player.jetFuel, jetMax: stats.jetFuelMax,
      weight: cargoWeight(state.cargo), cargoMax: stats.cargoMax,
      credits: state.credits, sol: state.sol, clock: state.clock, zone,
      toolIndex: player.state.toolIndex, beamLevel: stats.beamLevel,
      flashlightOn: player.state.flashlightOn,
      aimInfo: player.state.aimInfo, nearInteract: player.state.nearInteract, inStation,
      inRover, roverX: world.rover.pos.x, roverZ: world.rover.pos.z,
      dug: state.stats.dug, scanner,
    });
    touch.sync();
    if (state.settings.autosave) {
      state.autosaveTimer += dt;
      if (state.autosaveTimer > 20) { state.autosaveTimer = 0; saveGame(); }
    }
  } else if (state.mode === 'paused' || state.mode === 'terminal' || state.mode === 'sell' || (state.mode === 'settings' && inGame)) {
    world.update(dt, t, player.pos, 'paused');
  } else {
    updateMenuCamera(t);
    world.update(dt, t, null, 'menu');
  }
  renderer.render(world.scene, camera);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function boot() {
  loadSettings();
  const save = loadSave();
  state.hasSave = !!save;

  canvas = document.getElementById('game-canvas');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.05, 900);
  camera.rotation.order = 'YXZ';

  ui = createUI(handlers);
  const tips = [
    'Tipp: An der Handelsrakete verkaufst du dein Erz. Im Versorgungsterminal rüstest du deinen Anzug auf.',
    'Tipp: Ist der Sauerstoff leer, verlierst du die Hälfte deiner Fracht und wachst auf der Station auf.',
    'Tipp: Im Rover füllt sich deine Luft wieder auf. Fahr mit ihm zwischen Station und Abbaufeld.',
    'Tipp: Grabe den Boden ab – farbige Stellen und Kristalle zeigen Erzadern. Tiefer unten warten seltene Erze.',
    'Tipp: Mit dem Breitstrahl (Taste 2) hebst du eine größere Fläche Gestein aus.',
  ];
  document.getElementById('loading-tip').textContent = tips[Math.floor(Math.random() * tips.length)];

  try { await document.fonts.ready; } catch { /* fonts may not be ready; fallback is fine */ }
  const T = await generateTextures((p, text) => ui.setLoading(p * 0.9, text));
  ui.setLoading(0.93, 'Baue Station MTA-01 …');
  await tick();

  world = createWorld(renderer, T);
  world.scene.add(camera);
  player = createPlayer(camera, world, playerHooks);
  touch = createTouch({
    player,
    getStats: () => getStats(state.upgrades),
    getSettings: () => state.settings,
    onPause: () => openPause(),
  });
  applySettings();
  ui.setLoading(1, 'Startklar');
  await tick();

  inGame = false;
  world.mascot.visible = true;
  camera.fov = 50;
  camera.updateProjectionMatrix();
  updateMenuCamera(0);
  state.mode = 'menu';
  ui.showMenu(save ? { sol: save.sol, playtime: save.stats.playtime, credits: save.credits, savedAt: save.savedAt } : null);

  // -------------------------------------------------------------------------
  // Global listeners
  // -------------------------------------------------------------------------
  window.addEventListener('resize', onResize);

  canvas.addEventListener('click', () => {
    if (touchOn) return;
    if (state.mode === 'playing' && !player.state.pointerLocked) {
      audio.init();
      audio.startLoop('mine', 'mine');
      audio.startLoop('jet', 'jet');
      requestLock();
    }
  });

  document.addEventListener('mousemove', (e) => {
    if (state.mode === 'playing' && document.pointerLockElement === canvas) {
      player.onMouseMove(e.movementX || 0, e.movementY || 0, state.settings.sensitivity);
    }
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    player.state.pointerLocked = locked;
    if (locked) {
      clearLockRetry();
      ui.showClickHint(false);
    } else if (state.mode === 'playing' && !state.respawning && !touchOn) {
      clearLockRetry();
      openPause();
    }
  });
  document.addEventListener('pointerlockerror', () => {
    if (state.mode !== 'playing') return;
    if (lockRetry.active) scheduleLockRetry();
    else ui.showClickHint(true);
  });

  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    if (e.code === 'Escape' && state.mode === 'playing' && !player.state.pointerLocked) {
      e.preventDefault();
      openPause();
    }
  });

  window.addEventListener('beforeunload', () => {
    if (inGame) saveGame(true);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'playing' && document.pointerLockElement === canvas) {
      document.exitPointerLock();
    }
  });

  enableTouchUI(detectTouch());
  // Hybrid devices: the last input wins. A touch switches to the touch controls,
  // a mouse press outside the touch buttons switches back to mouse and keyboard.
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') { if (!touchOn) enableTouchUI(true); return; }
    if (e.pointerType === 'mouse' && touchOn && hasFinePointer()) {
      if (e.target && e.target.closest && e.target.closest('.tbtn')) return;
      enableTouchUI(false);
      if (state.mode === 'playing') { requestLock(); showClickHintIfNeeded(); }
    }
  }, true);
  window.addEventListener('contextmenu', (e) => { if (touchOn) e.preventDefault(); });

  window.__mta = { state, player, world, rover: world.rover, ui, touch, openModal, openPause, startGame, goToMenu, applySettings, enableTouchUI };
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  console.error(err);
  const status = document.getElementById('loading-status');
  if (status) {
    status.textContent = 'Fehler beim Start: ' + (err && err.message ? err.message : String(err));
    status.style.color = '#ffb4a8';
  }
});
