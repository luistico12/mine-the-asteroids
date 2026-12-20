import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './style.css';
import './hud-dig.css';
import './menu.css';
import * as THREE from 'three';
import { generateTextures } from './textures.js';
import { loadKenneyAssets } from './kenney-assets.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createUI } from './ui.js';
import { createTouch } from './touch.js';
import { loadSettings, saveSettings, applySave, writeSave, saveInfo as saveInfoOf, lastSaveInfo, getLastSlot } from './persistence.js';
import { buildStationInterior } from './stationInterior.js';
import { audio } from './audio.js';
import {
  TOOLS, getStats, runClock, runTotal, runDeadline, runIsImpact, DEFAULT_SETTINGS, fmtSpace, moneyMultiplier,
} from './data.js';
import { updateMenuCamera } from './hud-data.js';
import { createGameActions } from './game-actions.js';
import { createPointerLock } from './game-lock.js';
import { createLoop } from './game-loop.js';
import { createHandlers, createPlayerHooks } from './game-wiring.js';
import { createWormhole } from './wormhole.js';

const tick = () => new Promise((r) => setTimeout(r, 0));

const state = {
  credits: 0,
  upgrades: {},
  cargo: {},
  shipCargo: {},
  custom: null,
  progress: 0,
  restDays: 0,
  asteroidLevel: 0,
  sleepPending: false,
  savedTool: 0,
  savedTerrain: null,
  shiftM3: 0,
  stats: { playtime: 0, sold: 0, mined: 0, dug: 0, shipDug: 0, lostCargo: 0, deaths: 0, earned: 0 },
  settings: { ...DEFAULT_SETTINGS },
  hasSave: false,
  slot: 0,
  savedAt: null,
  mode: 'loading',
  inside: false,
  respawning: false,
  won: false,
  failed: false,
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
let wormhole = null;
let touchOn = false;
// Set while the game itself releases the mouse (station terminal); the unlock
// event must not open the pause menu then.
let suppressUnlock = false;
// Short guard after resuming from pause: key repeats or a late unlock event must
// not reopen the pause menu that was just closed with Esc.
let pauseGuardUntil = 0;
let sleepTimer = 0;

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
  // Shadows are refreshed by the game loop (see world.update); make sure the
  // first frame after a quality change renders them with the new map size.
  renderer.shadowMap.needsUpdate = true;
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

const lock = createPointerLock({
  getCanvas: () => canvas,
  isTouchOn: () => touchOn,
  getState: () => state,
  setSuppress: (v) => { suppressUnlock = !!v; },
});
const { clearLockRetry, releaseLock, requestLock } = lock;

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
  pauseGuardUntil = performance.now() + 450;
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
  const stats = getStats(state.upgrades, state.custom, state.asteroidLevel);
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

const SPOT_TAB = { holo: 'schiff' };

function useInteract(id) {
  if (id === 'lander') exitStation();
  else if (id === 'bett' || id === 'bett_oben') sleepInBed();
  else openStation(SPOT_TAB[id] || id);
}

// Sleep in the crew cabin's bunks: refills oxygen and jetpack, moves the
// calendar one day ahead and saves the game.
function sleepInBed() {
  if (state.mode !== 'inside' || state.sleepPending) return;
  const dlCheck = runDeadline(state);
  const clockNow = runClock(state);
  if (dlCheck && clockNow.impactIn != null && clockNow.impactIn <= 0 && state.progress < runTotal(state) - 0.5) {
    contractFailed();
    return;
  }
  state.sleepPending = true;
  state.mode = 'sleeping';
  interior.setActive(false);
  if (touch) touch.setEnabled(false);
  ui.setPrompt(null);
  const before = clockNow.day;
  const afterDay = dlCheck ? Math.min(dlCheck, before + 1) : before + 1;
  ui.openSleep(before, afterDay);
  clearTimeout(sleepTimer);
  sleepTimer = setTimeout(wakeUp, 3400);
}

function wakeUp() {
  if (!state.sleepPending) return;
  state.sleepPending = false;
  clearTimeout(sleepTimer);
  sleepTimer = 0;
  const stats = getStats(state.upgrades, state.custom, state.asteroidLevel);
  player.oxygen = stats.o2Max;
  player.jetFuel = stats.jetFuelMax;
  const beforeClock = runClock(state);
  const before = beforeClock.day;
  const dl = runDeadline(state);
  if (!dl || before < dl) state.restDays = Math.min(dl ? dl - 1 : 100000, (state.restDays || 0) + 1);
  const afterClock = runClock(state);
  const after = afterClock.day;
  ui.closeSleep();
  // The contract ends when the last day is over and the rock is still not
  // fully mined: fail without saving so the previous save stays retryable.
  if (afterClock.impactIn != null && afterClock.impactIn <= 0 && state.progress < runTotal(state) - 0.5) {
    if (state.mode === 'menu' || state.mode === 'loading') return;
    contractFailed();
    return;
  }
  if (state.mode === 'menu' || state.mode === 'loading') return;
  ui.mode = 'inside';
  state.mode = 'inside';
  pauseGuardUntil = performance.now() + 450;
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
  // Ignore the late unlock event and key repeat that belong to the Esc press.
  pauseGuardUntil = performance.now() + 450;
  ui.closeStation();
  interior.setActive(true);
  if (touchOn) { touch.setEnabled(true); touch.sync(); }
  else requestLock();
  saveGame();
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
  ui.showWin({
    playtime: state.stats.playtime, shipDug: state.stats.shipDug || 0, dug: state.stats.dug || 0, earned: state.stats.earned || 0,
    total: runTotal(state), custom: !!state.custom, level: state.asteroidLevel || 0,
    days: runDeadline(state),
  });
}

// Countdown or contract expired (90 days on the first asteroid, 120 days on
// later contracts) before the asteroid was fully mined. The run is lost;
// nothing is saved, so the last save stays playable from the menus.
function contractFailed() {
  if (state.failed) return;
  state.failed = true;
  state.mode = 'lost';
  clearTimeout(sleepTimer); sleepTimer = 0; state.sleepPending = false;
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
  audio.close();
  audio.alarm();
  if (ui.stopTradeView) ui.stopTradeView();
  ui.closeAllModals();
  ui.setPrompt(null);
  const clock = runClock(state);
  ui.showFail({
    day: clock.day, days: runDeadline(state), impactEarth: runIsImpact(state), playtime: state.stats.playtime, dug: state.stats.dug || 0,
    earned: state.stats.earned || 0, remaining: Math.max(0, runTotal(state) - state.progress),
    level: state.asteroidLevel || 0, hasSave: !!lastSaveInfo(),
  });
}

// After a finished asteroid: the next one is 50 % bigger. A wormhole pulls
// the miner through to it: at the midpoint ALL upgrades, cargo, ship lots and
// credits are lost; only the permanent money multiplier (×1.25 per asteroid)
// stays. The rock, progress and contract calendar start fresh.
function nextAsteroid() {
  if (state.mode === 'wormhole') return;
  clearTimeout(sleepTimer); sleepTimer = 0; state.sleepPending = false;
  if (ui) { ui.closeSleep(); ui.hideWin(); ui.closeAllModals(); ui.setPrompt(null); ui.setInterior(false); }
  if (interior) interior.setActive(false);
  if (state.inside) { state.inside = false; world.scene.add(camera); }
  state.won = false;
  state.failed = false;
  state.respawning = false;
  state.mode = 'wormhole';
  player.setActive(false);
  world.setBeam(false); world.setImpact(false);
  if (touch) touch.setEnabled(false);
  clearLockRetry();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  audio.setLoop('mine', 0); audio.setLoop('jet', 0);
  audio.open();
  audio.wormhole();
  wormhole.start({
    onMid: () => {
      state.asteroidLevel = (state.asteroidLevel || 0) + 1;
      state.credits = 0;
      state.upgrades = {};
      state.cargo = {};
      state.shipCargo = {};
      state.progress = 0;
      state.restDays = 0;
      state.shiftM3 = 0;
      state.savedTool = 0;
      state.won = false;
      world.resetTerrain();
      world.setEarthDay(1, false);
      A.resetRun();
      const stats = getStats(state.upgrades, state.custom, state.asteroidLevel);
      player.resetForNewGame(stats);
      A.syncProgress();
      A.syncShipGuns();
    },
    onDone: () => {
      if (state.mode !== 'wormhole') return;
      state.mode = 'playing';
      state.won = false;
      ui.showHUD();
      player.setActive(true);
      if (touch) { touch.setEnabled(touchOn); touch.sync(); }
      if (!touchOn) requestLock();
      saveGame(true);
      const mult = moneyMultiplier(state.asteroidLevel).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      ui.toast(`Neuer Asteroid · ${fmtSpace(runTotal(state))} m³ · Geld-Multiplikator ×${mult}`, 'good', 'rocket');
      setTimeout(() => {
        if (state.mode === 'playing') ui.toast('Upgrades, Waren und Credits sind weg – nur der Geld-Multiplikator bleibt.', '', 'pickaxe');
      }, 2400);
    },
  });
}

// ---------------------------------------------------------------------------
// Gameplay actions (game-actions.js)
// ---------------------------------------------------------------------------
const env = () => ({ world, player, ui, interior, camera, renderer, touch, wormhole });
const A = createGameActions({ state, env, saveGame, winGame });

function startGame() {
  inGame = true;
  state.mode = 'playing';
  state.inside = false;
  state.respawning = false;
  state.won = false;
  state.failed = false;
  clearTimeout(sleepTimer); sleepTimer = 0; state.sleepPending = false;
  if (ui) ui.closeSleep();
  if (interior) interior.setActive(false);
  world.scene.add(camera);
  ui.setInterior(false);
  state.autosaveTimer = 0;
  state.shiftM3 = 0;
  A.resetRun();
  const stats = getStats(state.upgrades, state.custom, state.asteroidLevel);
  player.resetForNewGame(stats);
  // Never keep the terrain of another slot when a save cannot be restored.
  let terrainOk = false;
  if (state.savedTerrain) terrainOk = world.restoreTerrain(state.savedTerrain);
  if (!terrainOk) world.resetTerrain();
  state.savedTerrain = null;
  // The HUD counter follows the real dug volume: syncing here also fixes
  // progress from older saves, where the 5,000,000 m³ were far off.
  A.syncProgress();
  A.syncShipGuns();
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
  // An already expired (legacy) save must not overwrite itself before the
  // failure is shown.
  const startClock = runClock(state);
  const expired = startClock.impactIn != null && startClock.impactIn <= 0 && state.progress < runTotal(state) - 0.5;
  // Persist the chosen slot right away so the new game shows up in the
  // save-slot picker (and "Weiterspielen" points at it from now on).
  if (!expired) saveGame(true);
  if (state.progress >= runTotal(state)) { winGame(); return; }
  if (expired) { contractFailed(); return; }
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
  state.failed = false;
  if (interior) interior.setActive(false);
  world.scene.add(camera);
  ui.setInterior(false);
  player.setActive(false);
  if (touch) touch.setEnabled(false);
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  camera.fov = menuFov();
  camera.updateProjectionMatrix();
  audio.stopAllLoops();
  ui.showMenu(lastSaveInfo());
}

// ---------------------------------------------------------------------------
// UI handlers + player hooks (game-wiring.js)
// ---------------------------------------------------------------------------
const getToolId = () => {
  const idx = player && player.state ? player.state.toolIndex : 0;
  return (TOOLS[idx] || TOOLS[0]).id;
};
const handlers = createHandlers({
  state, env, actions: A, saveInfo, startGame, goToMenu, wakeUp, applySettings, closeStation, resumeFromPause, requestLock, getToolId, nextAsteroid,
  isTouchOn: () => touchOn, guardPause: () => { pauseGuardUntil = performance.now() + 450; },
});
const playerHooks = createPlayerHooks({ state, actions: A, enterStation, ui: () => ui, getToolId });

// ---------------------------------------------------------------------------
// Main loop (game-loop.js)
// ---------------------------------------------------------------------------
const loop = createLoop({
  state, actions: A, saveGame, env, contractFailed,
  isTouchOn: () => touchOn,
  getCanvas: () => canvas,
  inGame: () => inGame,
});

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function boot() {
  loadSettings(state.settings);
  const lastInfo = lastSaveInfo();
  state.hasSave = !!lastInfo;
  state.slot = lastInfo ? lastInfo.slot : getLastSlot();

  canvas = document.getElementById('game-canvas');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // The sun only moves with the miner and the orbiting station changes slowly,
  // so the shadow pass runs on demand (every frame while moving, otherwise a
  // few times per second) instead of re-rendering the whole asteroid each
  // frame while the player only looks around. This keeps Firefox/Zen smooth.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  camera = new THREE.PerspectiveCamera(menuFov(), window.innerWidth / window.innerHeight, 0.05, 900);
  camera.rotation.order = 'YXZ';

  ui = createUI(handlers);
  const tips = [
    'Tipp: Mit E an einer der vier Lander-Luken fliegst du zur Raumstation NA-1. Dort läufst du durch den Hangar zu den Terminals: Handel, Lager, Werkstatt, Anzug und Schiffsbau.',
    'Tipp: Der erste Asteroid rast in 90 Tagen auf die Erde zu. Jeder weitere Asteroid ist ein Bergbauvertrag über 120 Tage (4 Monate) – er bleibt weit draußen, die Erde kommt ihm nicht näher.',
    'Tipp: Die Luft geht überall auf dem Asteroiden aus – nur an Bord der Raumstation wird sie wieder aufgefüllt.',
    'Tipp: Ist die Luft leer, verlierst du die Hälfte deiner Fracht und wachst am Lander auf.',
    'Tipp: An Bord der Station verkauft die Handelsrakete mit einem Klick die gesamte Fracht – Gestein und alle Erz-Sorten auf einmal – zum Tageskurs an die Erde. Die Preise beim Handelsterminal ändern sich jeden Tag; ein Blick auf die Pfeile lohnt sich.',
    'Tipp: Die Geschütze der Raumstation kreisen mit der Station um den Asteroiden und feuern von allein, sobald du sie kaufst. Ist ein Asteroid vollständig abgebaut, zieht dich ein Wurmloch zum nächsten, noch größeren Asteroiden – Upgrades, Waren und Credits sind dann weg, nur der Geld-Multiplikator bleibt.',
    'Tipp: Der Ring auf dem Fels zeigt genau den Bereich, den dein Werkzeug abbaut. Triffst du eine Wand oder den Boden eines Stollens, gräbst du Tunnel in den Fels – der Fels darüber bleibt stehen. Halte die Maustaste gedrückt: Nach kurzer Zeit wird der Cooldown des Werkzeugs immer kürzer.',
    'Tipp: Der Vorschlaghammer und die weiteren Werkzeuge stehen in der Werkstatt schon ab dem ersten Tag zum Kauf bereit – du musst nicht erst mit der Spitzhacke anfangen.',
    'Tipp: Am freistehenden Holo-Terminal im Hangar kaufst du Geschütze und baust sie direkt an die Raumstation. Sie feuern dann von allein – alles, was sie abbauen, landet im Schiffslager und wird als großer Posten verkauft.',
    'Tipp: Am Lagerterminal lagerst und verkaufst du alles, was die Schiffsgeschütze abbauen – in Kilogramm. Die Lagertanks fassen Stufe für Stufe viele Tonnen mehr. Jeder Werkzeug-Tank vergrößert die Frachtkapazität deines Anzugs. Ein abgebauter Kubikmeter bringt 1 kg Fracht.',
    'Tipp: Das Panoramafenster zeigt den echten Asteroiden mit deinem Fortschritt. Die Raumstation NA-1 umkreist den Fels auf einer sichtbaren Bahn, und die Erde wandert auf ihrer eigenen Bahn um ihn herum – nur auf dem ersten Asteroiden kommt sie ihm jeden Tag näher.',
    'Tipp: Lauf ruhig einmal um den Asteroiden herum – die Erzadern sind über die ganze Oberfläche verstreut, wertvolle Erze sind selten und stecken tief im Fels.',
  ];
  document.getElementById('loading-tip').textContent = tips[Math.floor(Math.random() * tips.length)];

  try { await document.fonts.ready; } catch { /* fonts may not be ready; fallback is fine */ }
  const [T, K] = await Promise.all([
    generateTextures((p, text) => ui.setLoading(p * 0.86, text)),
    loadKenneyAssets(),
  ]);
  ui.setLoading(0.93, 'Baue Asteroid 2037 XK …');
  await tick();

  wormhole = createWormhole();
  world = createWorld(renderer, T, K);
  world.scene.add(camera);
  player = createPlayer(camera, world, playerHooks);
  interior = buildStationInterior({
    camera, T, world, K,
    hooks: { useInteract, setPrompt: (text) => ui.setPrompt(text), getStats: () => getStats(state.upgrades, state.custom, state.asteroidLevel) },
  });
  touch = createTouch({
    player,
    interior,
    isInside: () => state.inside,
    getStats: () => getStats(state.upgrades, state.custom, state.asteroidLevel),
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
  ui.showMenu(lastInfo);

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
    const locked = document.pointerLockElement === canvas;
    const sens = state.settings.sensitivity;
    const dx = e.movementX || 0, dy = e.movementY || 0;
    if (locked) {
      if (state.mode === 'playing') player.onMouseMove(dx, dy, sens);
      else if (state.mode === 'inside') interior.onMouseMove(dx, dy, sens);
    } else if (!touchOn && state.mode === 'playing') {
      // Free-mouse fallback right after closing a menu with Esc: the view keeps
      // turning even while the browser's pointer-lock cooldown lasts.
      player.onMouseMove(dx, dy, sens, true);
    } else if (!touchOn && state.mode === 'inside') {
      // Same fallback inside the station right after closing a terminal.
      interior.onMouseMove(dx, dy, sens);
    }
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    player.state.pointerLocked = locked;
    if (locked) {
      clearLockRetry();
    } else if (suppressUnlock) {
      suppressUnlock = false;
    } else if ((state.mode === 'playing' && !state.respawning && !touchOn) || (state.mode === 'inside' && !touchOn)) {
      if (performance.now() < pauseGuardUntil) return;
      clearLockRetry();
      openPause();
    }
  });
  document.addEventListener('pointerlockerror', () => {
    if (state.mode === 'playing' || state.mode === 'inside') lock.scheduleLockRetry();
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
    state, player, world, ui, touch, interior, wormhole, openStation, closeStation, enterStation, exitStation, openPause, startGame, goToMenu, applySettings, enableTouchUI, nextAsteroid, contractFailed,
    addProgress: A.addProgress, sendTrade: A.sendTradeRocket, buyUpgrade: A.buyUpgrade, totalCargo: A.totalCargo, cargoValue: A.cargoValue, getStats: () => getStats(state.upgrades, state.custom, state.asteroidLevel), sleepInBed, wakeUp,
    actions: A, loop, lock,
  };
  loop.start();
}

boot().catch((err) => {
  console.error(err);
  const status = document.getElementById('loading-status');
  if (status) {
    status.textContent = 'Fehler beim Start: ' + (err && err.message ? err.message : String(err));
    status.style.color = '#ffb4a8';
  }
});
