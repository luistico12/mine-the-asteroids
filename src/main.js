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
import { loadSettings, saveSettings, loadSave, applySave, writeSave, saveInfo as saveInfoOf } from './persistence.js';
import { updateMenuCamera, waypointData, radarData } from './hud-data.js';
import { buildStationInterior } from './stationInterior.js';
import { audio } from './audio.js';
import { ORE_UNITS_PER_M3, ROCK_UNITS_PER_M3 } from './terrain.js';
import {
  SAVE_KEY, SETTINGS_KEY, ROCK_ID, ITEMS, ITEM_ORDER, TOOLS, UPGRADES, UPGRADE_BY_ID,
  ASTEROID_TOTAL, PROGRESS_PER_M3, IMPACT_DAYS, upgradeCost, getStats, toolStats, asteroidClock,
  DEFAULT_SETTINGS, FPS_OPTIONS, SCALE_OPTIONS, newSaveState, cargoWeight, cargoValueOf, fmtInt,
} from './data.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const tick = () => new Promise((r) => setTimeout(r, 0));
const SHIP_KINDS = ['kanone', 'raketen', 'railgun'];
const SHIP_COLORS = { kanone: '#ffb14a', raketen: '#ff7a4a', railgun: '#7fe3ff' };

const state = {
  credits: 0,
  upgrades: {},
  cargo: {},
  progress: 0,
  restDays: 0,
  sleepPending: false,
  savedTool: 0,
  savedTerrain: null,
  shiftM3: 0,
  stats: { playtime: 0, sold: 0, mined: 0, dug: 0, shipDug: 0, lostCargo: 0, deaths: 0, earned: 0 },
  settings: { ...DEFAULT_SETTINGS },
  hasSave: false,
  savedAt: null,
  mode: 'loading',
  inside: false,
  respawning: false,
  won: false,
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
let interior = null;
let touchOn = false;
// Set while the game itself releases the mouse (station terminal); the unlock
// event must not open the pause menu then.
let suppressUnlock = false;
// Short guard after resuming from pause: key repeats or a late unlock event must
// not reopen the pause menu that was just closed with Esc.
let pauseGuardUntil = 0;
let sleepTimer = 0;
const shipTimers = { kanone: 1.2, raketen: 2.0, railgun: 2.6 };

// ---------------------------------------------------------------------------
// Settings + save persistence
// ---------------------------------------------------------------------------
const saveGame = (force = false) => writeSave(state, player, world, inGame, force);
const saveInfo = () => saveInfoOf(state);

// ---------------------------------------------------------------------------
// Renderer / settings
// ---------------------------------------------------------------------------
const menuFov = () => (window.innerWidth / Math.max(1, window.innerHeight) < 0.85 ? 70 : 50);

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
  camera.fov = inGame ? s.fov : menuFov();
  camera.updateProjectionMatrix();
  saveSettings(state.settings);
}

function onResize() {
  if (!renderer) return;
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  if (!inGame) camera.fov = menuFov();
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
  if (interior) interior.setTouchMode(on);
  if (touch) touch.setEnabled(on && (state.mode === 'playing' || state.mode === 'inside'));
  if (on) {
    clearLockRetry();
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

function releaseLock() {
  if (document.pointerLockElement !== canvas) return;
  suppressUnlock = true;
  document.exitPointerLock();
}

function scheduleLockRetry() {
  if (!lockRetry.active || lockRetry.timer) return;
  if (performance.now() >= lockRetry.until) { clearLockRetry(); return; }
  lockRetry.timer = setTimeout(() => { lockRetry.timer = null; attemptLock(); }, 140);
}

function attemptLock() {
  if (!lockRetry.active) return;
  if (document.pointerLockElement === canvas) { clearLockRetry(); return; }
  if (state.mode !== 'playing' && state.mode !== 'inside') { clearLockRetry(); return; }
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

function openPause() {
  if (state.mode !== 'playing' && state.mode !== 'inside') return;
  if (performance.now() < pauseGuardUntil) return;
  clearLockRetry();
  state.mode = 'paused';
  player.setActive(false);
  if (state.inside) interior.setActive(false);
  if (touch) touch.setEnabled(false);
  ui.openPause();
  audio.open();
}

function resumeFromPause() {
  pauseGuardUntil = performance.now() + 400;
  state.mode = state.inside ? 'inside' : 'playing';
  ui.mode = 'playing';
  ui.closePause();
  if (state.inside) interior.setActive(true);
  else player.setActive(true);
  audio.close();
  if (touchOn) touch.setEnabled(true);
  else requestLock();
}

// ---------------------------------------------------------------------------
// Space station NA-1: board the lander (E), walk through the hangar inside,
// use the terminals there. Only inside the station the tanks refill.
// ---------------------------------------------------------------------------
function enterStation() {
  if (state.mode !== 'playing' || state.inside) return;
  state.inside = true;
  state.mode = 'inside';
  player.setActive(false);
  if (player.state.flashlightOn) player.toggleFlashlight();
  // Docking at the station refills the tanks and starts a new shift.
  const stats = getStats(state.upgrades);
  player.oxygen = stats.o2Max;
  player.jetFuel = stats.jetFuelMax;
  state.shiftM3 = 0;
  world.setBeam(false); world.setImpact(false);
  interior.scene.add(camera);
  camera.fov = state.settings.fov;
  camera.updateProjectionMatrix();
  interior.enter();
  ui.setInterior(true);
  audio.startLoop('mine', 'mine');
  audio.startLoop('jet', 'jet');
  audio.open();
  if (touch) { touch.setEnabled(touchOn); touch.sync(); }
  else if (document.pointerLockElement !== canvas) requestLock();
  saveGame();
  ui.toast('An Bord von Raumstation NA-1 – Luft und Jetpack voll', 'good', 'rocket');
}

function exitStation() {
  if (!state.inside || state.mode === 'station') return;
  state.inside = false;
  state.mode = 'playing';
  interior.setActive(false);
  world.scene.add(camera);
  ui.setInterior(false);
  camera.fov = state.settings.fov;
  camera.updateProjectionMatrix();
  player.setActive(true);
  if (touchOn) touch.setEnabled(true);
  else requestLock();
  audio.close();
  saveGame();
  ui.toast('Zurück auf Asteroid 2037 XK', '', 'pickaxe');
}

const SPOT_TAB = { holo: 'schiff', lander_service: 'lander' };

function useInteract(id) {
  if (id === 'lander') exitStation();
  else if (id === 'bett') sleepInBed();
  else openStation(SPOT_TAB[id] || id);
}

// Sleep in the crew cabin's bunk: refills oxygen and jetpack, moves the
// calendar one day ahead and saves the game.
function sleepInBed() {
  if (state.mode !== 'inside' || state.sleepPending) return;
  state.sleepPending = true;
  state.mode = 'sleeping';
  interior.setActive(false);
  if (touch) touch.setEnabled(false);
  ui.setPrompt(null);
  const before = asteroidClock(state.progress, state.restDays).day;
  ui.openSleep(before, Math.min(IMPACT_DAYS, before + 1));
  clearTimeout(sleepTimer);
  sleepTimer = setTimeout(wakeUp, 3400);
}

function wakeUp() {
  if (!state.sleepPending) return;
  state.sleepPending = false;
  clearTimeout(sleepTimer);
  sleepTimer = 0;
  const stats = getStats(state.upgrades);
  player.oxygen = stats.o2Max;
  player.jetFuel = stats.jetFuelMax;
  const before = asteroidClock(state.progress, state.restDays).day;
  if (before < IMPACT_DAYS) state.restDays = Math.min(IMPACT_DAYS - 1, (state.restDays || 0) + 1);
  const after = asteroidClock(state.progress, state.restDays).day;
  ui.closeSleep();
  if (state.mode === 'menu' || state.mode === 'loading') return;
  ui.mode = 'inside';
  state.mode = 'inside';
  interior.setActive(true);
  if (touch) { touch.setEnabled(touchOn); touch.sync(); }
  else if (document.pointerLockElement !== canvas) requestLock();
  saveGame(true);
  audio.open();
  ui.toast(after > before ? `Ausgeschlafen – TAG ${after}. Luft und Jetpack sind voll.` : 'Ausgeschlafen – Luft und Jetpack sind voll.', 'good', 'moon');
}

function openStation(tab = 'handel') {
  if (!state.inside || state.mode !== 'inside') return;
  state.mode = 'station';
  interior.setActive(false);
  ui.setPrompt(null);
  if (touch) touch.setEnabled(false);
  releaseLock();
  ui.openStation(tab);
  audio.open();
  saveGame();
}

function closeStation() {
  if (state.mode !== 'station') return;
  state.mode = 'inside';
  ui.closeStation();
  interior.setActive(true);
  if (touchOn) { touch.setEnabled(true); touch.sync(); }
  else requestLock();
  saveGame();
}

function syncShipGuns() {
  if (!world) return;
  world.station.setGuns(getStats(state.upgrades).ship);
}

function winGame() {
  if (state.won) return;
  state.won = true;
  state.mode = 'won';
  if (state.inside) {
    state.inside = false;
    interior.setActive(false);
    world.scene.add(camera);
    ui.setInterior(false);
  }
  player.setActive(false);
  if (touch) touch.setEnabled(false);
  clearLockRetry();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  audio.unlock();
  saveGame(true);
  ui.closeAllModals();
  ui.showWin({ playtime: state.stats.playtime, shipDug: state.stats.shipDug || 0, dug: state.stats.dug || 0, earned: state.stats.earned || 0 });
}

function startGame() {
  inGame = true;
  state.mode = 'playing';
  state.inside = false;
  state.respawning = false;
  state.won = false;
  clearTimeout(sleepTimer); sleepTimer = 0; state.sleepPending = false;
  if (ui) ui.closeSleep();
  if (interior) interior.setActive(false);
  world.scene.add(camera);
  ui.setInterior(false);
  state.autosaveTimer = 0;
  state.shiftM3 = 0;
  for (const k of Object.keys(oreAcc)) delete oreAcc[k];
  for (const k of Object.keys(oreToastPending)) delete oreToastPending[k];
  oreToastTimer = 0;
  rockAcc = 0;
  cargoFullToastTimer = 0;
  for (const k of SHIP_KINDS) shipTimers[k] = 1.0 + Math.random() * 2;
  for (const k of SHIP_KINDS) shipMount[k] = 0;
  const stats = getStats(state.upgrades);
  player.resetForNewGame(stats);
  if (state.savedTerrain) world.restoreTerrain(state.savedTerrain); else world.resetTerrain();
  state.savedTerrain = null;
  syncShipGuns();
  if (state.savedTool > 0 && stats.tools[TOOLS[state.savedTool].id]) player.setTool(state.savedTool);
  state.savedTool = 0;
  player.setActive(true);
  camera.fov = state.settings.fov;
  camera.updateProjectionMatrix();
  ui.showHUD();
  if (touch) touch.setEnabled(touchOn);
  if (touchOn) touch.showHint();
  audio.init();
  audio.startLoop('mine', 'mine');
  audio.startLoop('jet', 'jet');
  audio.open();
  if (!touchOn) requestLock();
  if (state.progress >= ASTEROID_TOTAL) { winGame(); return; }
  ui.toast('Willkommen auf Asteroid 2037 XK', 'good', 'rocket');
  setTimeout(() => {
    if (state.mode === 'playing') ui.toast('Grabe Gestein und Erz ab. Mit E an einer Lander-Luke fliegst du zur Raumstation.', '', 'pickaxe');
  }, 1600);
}

function goToMenu(save = true) {
  if (save) saveGame(true);
  clearLockRetry();
  clearTimeout(sleepTimer); sleepTimer = 0; state.sleepPending = false;
  if (ui) { ui.closeSleep(); ui.mode = 'menu'; }
  inGame = false;
  state.mode = 'menu';
  state.inside = false;
  state.respawning = false;
  if (interior) interior.setActive(false);
  world.scene.add(camera);
  ui.setInterior(false);
  player.setActive(false);
  if (touch) touch.setEnabled(false);
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  camera.fov = menuFov();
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
let rockAcc = 0;
let cargoFullToastTimer = 0;
const shipMount = { kanone: 0, raketen: 0, railgun: 0 };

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

function addProgress(m3) {
  if (m3 <= 0 || state.progress >= ASTEROID_TOTAL) return;
  const before = state.progress;
  state.progress = Math.min(ASTEROID_TOTAL, state.progress + m3 * PROGRESS_PER_M3);
  state.shiftM3 += state.progress - before;
  if (state.progress >= ASTEROID_TOTAL) winGame();
}

function collectOre(res) {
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
  // Plain rock fills the space that is left. When the hold is full it is simply
  // left behind (no warning: rock is cheap and everywhere).
  if (res.rockM3 > 0) {
    const it = ITEMS[ROCK_ID];
    rockAcc += res.rockM3 * ROCK_UNITS_PER_M3;
    const n = Math.floor(rockAcc);
    if (n > 0) {
      rockAcc = 0;
      let added = 0;
      let full = false;
      for (let k = 0; k < n; k++) {
        if (weight + it.weight <= stats.cargoMax + 0.001) { weight += it.weight; added++; }
        else { full = true; break; }
      }
      if (added > 0) {
        state.cargo[ROCK_ID] = (state.cargo[ROCK_ID] || 0) + added;
        state.stats.mined += added;
        oreToastPending[ROCK_ID] = (oreToastPending[ROCK_ID] || 0) + added;
      }
      if (full && res.rockM3 > 0.6) audio.deny();
    }
  }
  if (lost && cargoFullToastTimer <= 0) {
    cargoFullToastTimer = 3.0;
    ui.toast('Frachtraum voll – Erz blieb liegen. Verkaufe an der Raumstation.', 'warn', 'cargo');
    audio.deny();
  }
}

function onDig(res) {
  state.stats.dug = (state.stats.dug || 0) + res.dugM3;
  addProgress(res.dugM3);
  collectOre(res);
}

function handleOxygenEmpty() {
  if (state.respawning) return;
  state.respawning = true;
  player.beginRespawn();
  // Lose a share of the loot (rounded down), starting with the cheapest stacks.
  // The Lander-Service "Sicherungsnetz" lowers that share.
  const lossStats = getStats(state.upgrades);
  const lossFrac = lossStats.cargoLossFrac != null ? lossStats.cargoLossFrac : 0.5;
  let total = 0;
  for (const id of ITEM_ORDER) total += state.cargo[id] || 0;
  let toLose = Math.floor(total * lossFrac);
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
  ui.showRespawn(lostKg, lossFrac);
  setTimeout(() => {
    const stats = getStats(state.upgrades);
    player.respawn();
    player.oxygen = stats.o2Max;
    player.jetFuel = stats.jetFuelMax;
    saveGame();
  }, 900);
  setTimeout(() => {
    state.respawning = false;
    player.endRespawn();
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
  if (u.cat === 'geschuetze' && ui && ui.refreshStation) ui.refreshStation();
  if (u.tool) {
    audio.unlock();
    const idx = TOOLS.findIndex((t) => t.id === id);
    if (idx >= 0) player.setTool(idx);
    ui.toast(`Neues Werkzeug: ${u.name} – ausgerüstet (Taste ${idx + 1})`, 'good', u.icon);
  } else {
    ui.toast(`${u.name} auf Stufe ${lv + 1} installiert`, 'good', u.icon);
  }
  const stats = getStats(state.upgrades);
  if (id === 'sauerstofftank') player.oxygen = Math.min(stats.o2Max, player.oxygen + 25);
  if (id === 'jetpack') player.jetFuel = Math.min(stats.jetFuelMax, player.jetFuel + 25);
  if (UPGRADE_BY_ID[id] && ['kanone', 'raketen', 'railgun'].includes(id)) syncShipGuns();
  saveGame();
  return true;
}

function totalCargo() {
  let total = 0;
  for (const id of ITEM_ORDER) total += state.cargo[id] || 0;
  return total;
}

function cargoValue() {
  return cargoValueOf(state.cargo, getStats(state.upgrades).sellMul || 1);
}

// Sell the whole hold to Earth with the station's trade rocket.
function sendTradeRocket() {
  if (state.mode !== 'station') return 0;
  const total = totalCargo();
  if (total <= 0) {
    ui.toast('Frachtraum leer – grabe zuerst Gestein oder Erz ab.', 'warn', 'cargo');
    audio.deny();
    return 0;
  }
  const sellMul = getStats(state.upgrades).sellMul || 1;
  for (const id of ITEM_ORDER) {
    const n = state.cargo[id] || 0;
    if (n > 0) state.stats.sold += n;
  }
  const gain = cargoValueOf(state.cargo, sellMul);
  state.cargo = {};
  for (const k of Object.keys(oreAcc)) delete oreAcc[k];
  rockAcc = 0;
  state.credits += gain;
  state.stats.earned += gain;
  world.station.launchTradeRocket();
  if (interior && interior.launchTradeRocket) interior.launchTradeRocket();
  audio.sell();
  audio.rocket();
  ui.toast(`Handelsrakete gestartet: +${fmtInt(gain)} cr`, 'good', 'rocket');
  saveGame();
  return gain;
}

// ---------------------------------------------------------------------------
// Ship guns: the station's mounted guns chip away at the asteroid on their own.
// ---------------------------------------------------------------------------
const _shipFrom = new THREE.Vector3();
function updateShipGuns(dt, stats) {
  if (state.progress >= ASTEROID_TOTAL) return;
  for (const kind of SHIP_KINDS) {
    const g = stats.ship[kind];
    if (!g || !g.interval) { shipTimers[kind] = 1.0 + Math.random() * 2.5; continue; }
    shipTimers[kind] -= dt;
    if (shipTimers[kind] > 0) continue;
    shipTimers[kind] = g.interval * (0.9 + Math.random() * 0.2);
    const muzzle = world.stationMuzzle(kind, shipMount[kind]++);
    if (!muzzle) continue;
    _shipFrom.copy(muzzle);
    const target = world.shipTarget(player.pos);
    if (!target) continue;
    const radius = g.radius, power = g.power;
    world.fireShipShot(kind, _shipFrom, target, radius, (hit) => {
      const r = world.dig(hit, 1, power, radius);
      if (r.dugM3 > 0) {
        state.stats.dug = (state.stats.dug || 0) + r.dugM3;
        state.stats.shipDug = (state.stats.shipDug || 0) + r.dugM3;
        collectOre(r);
        addProgress(r.dugM3);
      }
    });
  }
}

// ---------------------------------------------------------------------------
// UI handlers
// ---------------------------------------------------------------------------
const handlers = {
  getState: () => state,
  getSettings: () => state.settings,
  getStats: () => getStats(state.upgrades),
  getOrbitTheta: () => (world && world.station && world.station.state ? world.station.state.theta : 0),
  onSleepWake: () => wakeUp(),
  onMenuAction: (action) => {
    if (action === 'continue') {
      const save = loadSave();
      if (save) applySave(state, save);
      startGame();
    } else if (action === 'new') {
      applySave(state, newSaveState());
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
  onSendTrade: () => sendTradeRocket(),
  onCloseStation: () => closeStation(),
  onPauseAction: (action) => {
    if (action === 'resume') resumeFromPause();
    else if (action === 'menu') goToMenu(true);
  },
  onWinAction: (action) => {
    if (action === 'continue') {
      ui.hideWin();
      state.mode = 'playing';
      player.setActive(true);
      if (touchOn) touch.setEnabled(true);
      else requestLock();
    } else if (action === 'menu') {
      ui.hideWin();
      goToMenu(true);
    }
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
    ui.toast('Frachtraum voll – schick die Handelsrakete an der Raumstation los.', 'warn', 'cargo');
    audio.deny();
  },
  onDig: (res) => onDig(res),
  onOxygenEmpty: () => handleOxygenEmpty(),
  onInteract: () => enterStation(),
  onToolDenied: (i) => {
    audio.deny();
    const t = TOOLS[i];
    if (t) ui.toast(`${t.name} ist gesperrt – kaufe es auf der Raumstation.`, 'warn', 'lock');
  },
  onToolChange: () => {},
  onLand: () => {},
};

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
let lastFrame = performance.now();
let pendingTime = 0;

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
    player.update(dt, stats, state.settings);
    world.update(dt, t, player.pos, 'play');
    if (cargoFullToastTimer > 0) cargoFullToastTimer -= dt;
    oreToastTimer += dt;
    if (oreToastTimer > 0.8 && Object.keys(oreToastPending).length) flushOreToasts();
    updateShipGuns(dt, stats);
    const clock = asteroidClock(state.progress, state.restDays);
    const weight = cargoWeight(state.cargo);
    const tool = TOOLS[player.state.toolIndex];
    const ts = toolStats(tool, stats);
    const near = world.nearestVein(player.pos);
    const ores = ITEM_ORDER.filter((id) => (state.cargo[id] || 0) > 0).map((id) => ({ color: ITEMS[id].color, count: state.cargo[id] }));
    const ship = SHIP_KINDS.map((kind) => ({ lv: stats.ship[kind].lv, max: UPGRADE_BY_ID[kind].max, color: SHIP_COLORS[kind] }));
    ui.updateHUD({
      remaining: ASTEROID_TOTAL - state.progress, day: clock.day, impactIn: clock.impactIn,
      shiftM3: state.shiftM3,
      airTime: player.oxygen / Math.max(0.05, 1.0 * stats.o2DrainMul), airFrac: player.oxygen / stats.o2Max,
      jetFrac: player.jetFuel / stats.jetFuelMax,
      tool, toolStats: ts, toolIndex: player.state.toolIndex, flashlightOn: player.state.flashlightOn,
      cargoWeight: weight, cargoMax: stats.cargoMax, ores,
      ship, shipLevels: stats.shipLevels, shipMax: stats.shipMax,
      radar: radarData(world, player),
      waypoint: waypointData(world, player, camera),
      aimInfo: player.state.aimInfo, nearInteract: player.state.nearInteract,
      scannerDist: near ? near.dist : null,
      scannerHeight: near ? near.height : null,
      dug: state.stats.dug || 0,
    });
    touch.sync();
    if (state.settings.autosave) {
      state.autosaveTimer += dt;
      if (state.autosaveTimer > 20) { state.autosaveTimer = 0; saveGame(); }
    }
  } else if (state.mode === 'inside' || state.mode === 'station') {
    state.stats.playtime += dt;
    updateShipGuns(dt, stats);
    world.update(dt, t, player.pos, 'station');
    const clock = asteroidClock(state.progress, state.restDays);
    const board = { remaining: ASTEROID_TOTAL - state.progress, day: clock.day, impactIn: clock.impactIn, shiftM3: state.shiftM3, frac: state.progress / ASTEROID_TOTAL };
    interior.update(dt, t, board);
    if (state.mode === 'inside') {
      const weight = cargoWeight(state.cargo);
      const ores = ITEM_ORDER.filter((id) => (state.cargo[id] || 0) > 0).map((id) => ({ color: ITEMS[id].color, count: state.cargo[id] }));
      const ship = SHIP_KINDS.map((kind) => ({ lv: stats.ship[kind].lv, max: UPGRADE_BY_ID[kind].max, color: SHIP_COLORS[kind] }));
      ui.updateInsideHUD({
        ...board, airTime: player.oxygen / Math.max(0.05, 1.0 * stats.o2DrainMul),
        cargoWeight: weight, cargoMax: stats.cargoMax, ores, ship, shipLevels: stats.shipLevels, shipMax: stats.shipMax,
      });
      touch.sync();
      oreToastTimer += dt;
      if (oreToastTimer > 0.8 && Object.keys(oreToastPending).length) flushOreToasts();
      if (state.settings.autosave) {
        state.autosaveTimer += dt;
        if (state.autosaveTimer > 20) { state.autosaveTimer = 0; saveGame(); }
      }
    } else {
      oreToastTimer += dt;
      if (oreToastTimer > 0.8 && Object.keys(oreToastPending).length) { flushOreToasts(); if (ui.refreshStation) ui.refreshStation(); }
    }
  } else if (state.mode === 'paused' || state.mode === 'sleeping' || state.mode === 'won' || (state.mode === 'settings' && inGame)) {
    world.update(dt, t, player.pos, 'paused');
    if (state.inside) interior.update(dt, t, null);
  } else {
    updateMenuCamera(camera, t);
    world.update(dt, t, null, 'menu');
  }
  renderer.render(state.inside ? interior.scene : world.scene, camera);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function boot() {
  loadSettings(state.settings);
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

  camera = new THREE.PerspectiveCamera(menuFov(), window.innerWidth / window.innerHeight, 0.05, 900);
  camera.rotation.order = 'YXZ';

  ui = createUI(handlers);
  const tips = [
    'Tipp: Mit E an einer der vier Lander-Luken fliegst du zur Raumstation NA-1. Dort läufst du durch den Hangar zu den Terminals.',
    'Tipp: Die Luft geht überall auf dem Asteroiden aus – nur an Bord der Raumstation wird sie wieder aufgefüllt.',
    'Tipp: Ist die Luft leer, verlierst du die Hälfte deiner Fracht und wachst am Lander auf.',
    'Tipp: An Bord der Station verkauft die Handelsrakete deine ganze Fracht – Gestein und Erz.',
    'Tipp: Die Geschütze der Raumstation feuern von allein auf den Asteroiden, sobald du sie kaufst.',
    'Tipp: Beim Graben fliegen nur Gesteinsplitter und Staub. Der Bohrer frisst sich ohne Pause in den Fels.',
    'Tipp: Am Holo-Tisch im Hangar kaufst du Geschütze und baust sie direkt an die Raumstation. Sie feuern dann von allein.',
    'Tipp: Das Panoramafenster zeigt den echten Asteroiden mit deinem Fortschritt und den Erzadern. In der Schlafkabine kannst du in der Koje schlafen, in den Sitzecken mit Sofa und Kaffee durchatmen.',
    'Tipp: Lauf ruhig einmal um den Asteroiden herum – die Erzadern sind über die ganze Oberfläche verstreut, wertvolle Erze sind selten und stecken tief im Fels.',
  ];
  document.getElementById('loading-tip').textContent = tips[Math.floor(Math.random() * tips.length)];

  try { await document.fonts.ready; } catch { /* fonts may not be ready; fallback is fine */ }
  const T = await generateTextures((p, text) => ui.setLoading(p * 0.9, text));
  ui.setLoading(0.93, 'Baue Asteroid 2037 XK …');
  await tick();

  world = createWorld(renderer, T);
  world.scene.add(camera);
  player = createPlayer(camera, world, playerHooks);
  interior = buildStationInterior({
    camera, T, world,
    hooks: { useInteract, setPrompt: (text) => ui.setPrompt(text), getStats: () => getStats(state.upgrades) },
  });
  touch = createTouch({
    player,
    interior,
    isInside: () => state.inside,
    getStats: () => getStats(state.upgrades),
    getSettings: () => state.settings,
    onPause: () => openPause(),
  });
  applySettings();
  ui.setLoading(1, 'Startklar');
  await tick();

  inGame = false;
  camera.fov = menuFov();
  camera.updateProjectionMatrix();
  updateMenuCamera(camera, 0);
  state.mode = 'menu';
  ui.showMenu(save ? { day: asteroidClock(save.progress, save.restDays || 0).day, playtime: save.stats.playtime, credits: save.credits, savedAt: save.savedAt } : null);

  // -------------------------------------------------------------------------
  // Global listeners
  // -------------------------------------------------------------------------
  window.addEventListener('resize', onResize);

  canvas.addEventListener('click', () => {
    if (touchOn) return;
    if ((state.mode === 'playing' || state.mode === 'inside') && !player.state.pointerLocked) {
      audio.init();
      audio.startLoop('mine', 'mine');
      audio.startLoop('jet', 'jet');
      requestLock();
    }
  });

  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) return;
    if (state.mode === 'playing') player.onMouseMove(e.movementX || 0, e.movementY || 0, state.settings.sensitivity);
    else if (state.mode === 'inside') interior.onMouseMove(e.movementX || 0, e.movementY || 0, state.settings.sensitivity);
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    player.state.pointerLocked = locked;
    if (locked) {
      clearLockRetry();
    } else if (suppressUnlock) {
      suppressUnlock = false;
    } else if ((state.mode === 'playing' && !state.respawning && !touchOn) || (state.mode === 'inside' && !touchOn)) {
      clearLockRetry();
      openPause();
    }
  });
  document.addEventListener('pointerlockerror', () => {
    if (state.mode !== 'playing') return;
    if (lockRetry.active) scheduleLockRetry();
  });

  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    if (e.code === 'Escape' && (state.mode === 'playing' || state.mode === 'inside') && !player.state.pointerLocked) {
      if (e.repeat || performance.now() < pauseGuardUntil) return;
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
      if (state.mode === 'playing') requestLock();
    }
  }, true);
  window.addEventListener('contextmenu', (e) => { if (touchOn) e.preventDefault(); });

  window.__mta = {
    state, player, world, ui, touch, interior, openStation, closeStation, enterStation, exitStation, openPause, startGame, goToMenu, applySettings, enableTouchUI,
    addProgress, sendTrade: sendTradeRocket, buyUpgrade, totalCargo, cargoValue, getStats: () => getStats(state.upgrades), sleepInBed, wakeUp,
  };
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
