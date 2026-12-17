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
import { buildStationInterior } from './stationInterior.js';
import { audio } from './audio.js';
import { ORE_UNITS_PER_M3, ROCK_UNITS_PER_M3 } from './terrain.js';
import {
  SAVE_KEY, SETTINGS_KEY, ROCK_ID, ITEMS, ITEM_ORDER, TOOLS, UPGRADES, UPGRADE_BY_ID,
  ASTEROID_TOTAL, PROGRESS_PER_M3, upgradeCost, getStats, toolStats, asteroidClock,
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
const shipTimers = { kanone: 1.2, raketen: 2.0, railgun: 2.6 };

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
      progress: Number.isFinite(d.progress) ? clamp(d.progress, 0, ASTEROID_TOTAL) : 0,
      tool: Number.isFinite(d.tool) ? clamp(Math.floor(d.tool), 0, TOOLS.length - 1) : 0,
      terrain: d.terrain && typeof d.terrain === 'object' && typeof d.terrain.d === 'string'
        ? {
          d: d.terrain.d, v: Array.isArray(d.terrain.v) ? d.terrain.v : [],
          vr: Number.isFinite(d.terrain.vr) ? d.terrain.vr : 0,
          o: typeof d.terrain.o === 'string' ? d.terrain.o : '',
        }
        : null,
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
  state.progress = save.progress || 0;
  state.savedTool = save.tool || 0;
  state.savedTerrain = save.terrain || null;
  state.savedAt = save.savedAt || null;
}

function saveGame(force = false) {
  if (!force && !inGame) return;
  const data = {
    v: 2,
    credits: state.credits,
    upgrades: state.upgrades,
    cargo: state.cargo,
    stats: state.stats,
    progress: state.progress,
    tool: player ? player.state.toolIndex : 0,
    terrain: world ? world.serializeTerrain() : null,
    savedAt: Date.now(),
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    state.hasSave = true;
    state.savedAt = data.savedAt;
  } catch { /* storage may be full or blocked */ }
}

function saveInfo() {
  return {
    day: asteroidClock(state.progress).day,
    playtime: state.stats.playtime,
    credits: state.credits,
    savedAt: state.savedAt,
  };
}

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
  saveSettings();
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

function releaseLock() {
  if (document.pointerLockElement !== canvas) return;
  suppressUnlock = true;
  document.exitPointerLock();
}

function giveUpLock() {
  clearLockRetry();
  if ((state.mode === 'playing' || state.mode === 'inside') && !player.state.pointerLocked && !touchOn) ui.showClickHint(true);
}

function scheduleLockRetry() {
  if (!lockRetry.active || lockRetry.timer) return;
  if (performance.now() >= lockRetry.until) { giveUpLock(); return; }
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

function showClickHintIfNeeded() {
  setTimeout(() => {
    if (touchOn) return;
    if ((state.mode === 'playing' || state.mode === 'inside') && !player.state.pointerLocked && !lockRetry.active) ui.showClickHint(true);
  }, 260);
}

function openPause() {
  if (state.mode !== 'playing' && state.mode !== 'inside') return;
  if (performance.now() < pauseGuardUntil) return;
  clearLockRetry();
  state.mode = 'paused';
  player.setActive(false);
  if (state.inside) interior.setActive(false);
  ui.showClickHint(false);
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
  else { requestLock(); showClickHintIfNeeded(); }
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
  ui.showClickHint(false);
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
  else if (document.pointerLockElement !== canvas) { requestLock(); showClickHintIfNeeded(); }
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
  else { requestLock(); showClickHintIfNeeded(); }
  audio.close();
  saveGame();
  ui.toast('Zurück auf Asteroid 2037 XK', '', 'pickaxe');
}

const SPOT_TAB = { holo: 'schiff', lander_service: 'lander' };

function useInteract(id) {
  if (id === 'lander') exitStation();
  else openStation(SPOT_TAB[id] || id);
}

function openStation(tab = 'handel') {
  if (!state.inside || state.mode !== 'inside') return;
  state.mode = 'station';
  interior.setActive(false);
  ui.showClickHint(false);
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
  else { requestLock(); showClickHintIfNeeded(); }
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
  ui.showClickHint(false);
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
  ui.showClickHint(false);
  if (touch) touch.setEnabled(touchOn);
  if (touchOn) touch.showHint();
  audio.init();
  audio.startLoop('mine', 'mine');
  audio.startLoop('jet', 'jet');
  audio.open();
  if (!touchOn) { requestLock(); showClickHintIfNeeded(); }
  if (state.progress >= ASTEROID_TOTAL) { winGame(); return; }
  ui.toast('Willkommen auf Asteroid 2037 XK', 'good', 'rocket');
  setTimeout(() => {
    if (state.mode === 'playing') ui.toast('Grabe Gestein und Erz ab. Mit E an einer Lander-Luke fliegst du zur Raumstation.', '', 'pickaxe');
  }, 1600);
}

function goToMenu(save = true) {
  if (save) saveGame(true);
  clearLockRetry();
  inGame = false;
  state.mode = 'menu';
  state.inside = false;
  state.respawning = false;
  if (interior) interior.setActive(false);
  world.scene.add(camera);
  ui.setInterior(false);
  player.setActive(false);
  ui.showClickHint(false);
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
      else { requestLock(); showClickHintIfNeeded(); }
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
const wpVec = new THREE.Vector3();
const wpA = new THREE.Vector3();

function updateMenuCamera(t) {
  const a = Math.sin(t * 0.11) * 0.55;
  camera.position.set(6.0 + a, 5.5 + Math.sin(t * 0.23) * 0.18, -28.0 + Math.sin(t * 0.09) * 0.5);
  camera.lookAt(1.0 + a * 0.3, 6.9, -8.64);
}

function waypointData() {
  const b = world.lander.board;
  wpA.copy(player.pos).sub(world.center).normalize();
  wpVec.copy(b).addScaledVector(wpA, 2.2);
  const dist = player.pos.distanceTo(b);
  const w = window.innerWidth, h = window.innerHeight;
  wpVec.project(camera);
  const inFront = wpVec.z < 1;
  const nx = inFront ? wpVec.x : -wpVec.x;
  const ny = inFront ? wpVec.y : -wpVec.y;
  return {
    x: clamp((nx * 0.5 + 0.5) * w, 64, w - 64),
    y: clamp((-ny * 0.5 + 0.5) * h, 70, h - 120),
    dist, inFront,
  };
}

// Radar blips in the miner's own tangent frame (forward = up on the radar).
function radarData() {
  const f = player.frame;
  const p = player.pos;
  const rel = (x, y, z, out) => {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z;
    out.x = dx * f.right.x + dy * f.right.y + dz * f.right.z;
    out.z = dx * f.fwd.x + dy * f.fwd.y + dz * f.fwd.z;
    return out;
  };
  const tmp = { x: 0, z: 0 };
  const up = { x: p.x - world.center.x, y: p.y - world.center.y, z: p.z - world.center.z };
  const ul = Math.hypot(up.x, up.y, up.z) || 1;
  up.x /= ul; up.y /= ul; up.z /= ul;
  const veins = [];
  for (const v of world.veins) {
    if (v.remaining <= 0.01) continue;
    const dx = v.wx - p.x, dy = v.wy - p.y, dz = v.wz - p.z;
    if (Math.hypot(dx, dy, dz) > 48) continue;
    // skip veins below the horizon on the far side of the asteroid
    if (dx * up.x + dy * up.y + dz * up.z < -3) continue;
    rel(v.wx, v.wy, v.wz, tmp);
    if (Math.hypot(tmp.x, tmp.z) > 48) continue;
    veins.push({ x: tmp.x, z: tmp.z, remaining: v.remaining, r: v.r, glow: v.type.glow });
  }
  const lp = rel(world.lander.board.x, world.lander.board.y, world.lander.board.z, { x: 0, z: 0 });
  const sp = rel(world.station.position.x, world.station.position.y, world.station.position.z, { x: 0, z: 0 });
  return { veins, lander: lp, station: sp };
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
    player.update(dt, stats, state.settings);
    world.update(dt, t, player.pos, 'play');
    if (cargoFullToastTimer > 0) cargoFullToastTimer -= dt;
    oreToastTimer += dt;
    if (oreToastTimer > 0.8 && Object.keys(oreToastPending).length) flushOreToasts();
    updateShipGuns(dt, stats);
    const clock = asteroidClock(state.progress);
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
      radar: radarData(),
      waypoint: waypointData(),
      aimInfo: player.state.aimInfo, nearInteract: player.state.nearInteract,
      scannerDist: near ? near.dist : null,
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
    const clock = asteroidClock(state.progress);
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
  } else if (state.mode === 'paused' || state.mode === 'won' || (state.mode === 'settings' && inGame)) {
    world.update(dt, t, player.pos, 'paused');
    if (state.inside) interior.update(dt, t, null);
  } else {
    updateMenuCamera(t);
    world.update(dt, t, null, 'menu');
  }
  renderer.render(state.inside ? interior.scene : world.scene, camera);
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
    'Tipp: Das Panoramafenster zeigt den echten Asteroiden mit deinem Fortschritt und den Erzadern. In der Schlafkabine und im Maschinenraum kannst du kurz durchatmen.',
    'Tipp: Lauf ruhig einmal um den Asteroiden herum – die Erzadern verteilen sich über die ganze Oberfläche, auch bunte wie Amethyst, Kobalt, Smaragd und Rubin.',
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
  updateMenuCamera(0);
  state.mode = 'menu';
  ui.showMenu(save ? { day: asteroidClock(save.progress).day, playtime: save.stats.playtime, credits: save.credits, savedAt: save.savedAt } : null);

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
      ui.showClickHint(false);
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
    else ui.showClickHint(true);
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
      if (state.mode === 'playing') { requestLock(); showClickHintIfNeeded(); }
    }
  }, true);
  window.addEventListener('contextmenu', (e) => { if (touchOn) e.preventDefault(); });

  window.__mta = {
    state, player, world, ui, touch, interior, openStation, closeStation, enterStation, exitStation, openPause, startGame, goToMenu, applySettings, enableTouchUI,
    addProgress, sendTrade: sendTradeRocket, buyUpgrade, totalCargo, cargoValue, getStats: () => getStats(state.upgrades),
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
