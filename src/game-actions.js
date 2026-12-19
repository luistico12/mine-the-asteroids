import * as THREE from 'three';
import { audio } from './audio.js';
import { ORE_UNITS_PER_M3, ROCK_UNITS_PER_M3 } from './terrain.js';
import {
  ROCK_ID, ITEMS, ITEM_ORDER, TOOLS, UPGRADE_BY_ID, ASTEROID_TOTAL, PROGRESS_PER_M3,
  upgradeCost, getStats, cargoWeight, cargoValueOf, fmtInt,
} from './data.js';

export const SHIP_KINDS = ['kanone', 'raketen', 'railgun'];
export const SHIP_COLORS = { kanone: '#ffb14a', raketen: '#ff7a4a', railgun: '#7fe3ff' };
// Ship guns are support: each hit chips a shallow column (metres per point of
// gun damage) instead of the full circle the player's tools dig in one hit.
const GUN_DIG_DEPTH = 1.5;

// ---------------------------------------------------------------------------
// Gameplay actions: ore collection, progress, oxygen loss, upgrades, trade
// rocket sales and the station's autonomous ship guns.
// ---------------------------------------------------------------------------
export function createGameActions({ state, env, saveGame, winGame }) {
  const oreAcc = {};
  const oreToastPending = {};
  let oreToastTimer = 0;
  let rockAcc = 0;
  let cargoFullToastTimer = 0;
  const shipTimers = { kanone: 1.2, raketen: 2.0, railgun: 2.6 };
  const shipMount = { kanone: 0, raketen: 0, railgun: 0 };

  function flushOreToasts() {
    oreToastTimer = 0;
    const { ui } = env();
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
    const { ui } = env();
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
    const { player, ui } = env();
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
      const p = env().player;
      p.respawn();
      p.oxygen = stats.o2Max;
      p.jetFuel = stats.jetFuelMax;
      saveGame();
    }, 900);
    setTimeout(() => {
      state.respawning = false;
      env().player.endRespawn();
    }, 2200);
  }

  function buyUpgrade(id) {
    const u = UPGRADE_BY_ID[id];
    if (!u) return false;
    const { player, ui } = env();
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
    if (['kanone', 'raketen', 'railgun'].includes(id)) syncShipGuns();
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
    const { ui, world, interior } = env();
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

  // Ship guns: the station's mounted guns chip away at the asteroid on their own.
  const _shipFrom = new THREE.Vector3();
  function updateShipGuns(dt, stats) {
    if (state.progress >= ASTEROID_TOTAL) return;
    const { world, player } = env();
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
        const r = world.dig(hit, radius, power * GUN_DIG_DEPTH);
        if (r.dugM3 > 0) {
          state.stats.dug = (state.stats.dug || 0) + r.dugM3;
          state.stats.shipDug = (state.stats.shipDug || 0) + r.dugM3;
          collectOre(r);
          addProgress(r.dugM3);
        }
      });
    }
  }

  function syncShipGuns() {
    const { world } = env();
    if (world) world.station.setGuns(getStats(state.upgrades).ship);
  }

  function onCargoFull() {
    env().ui.toast('Frachtraum voll – schick die Handelsrakete an der Raumstation los.', 'warn', 'cargo');
    audio.deny();
  }

  // Called by startGame: fresh accumulators and staggered gun timers.
  function resetRun() {
    for (const k of Object.keys(oreAcc)) delete oreAcc[k];
    for (const k of Object.keys(oreToastPending)) delete oreToastPending[k];
    oreToastTimer = 0;
    rockAcc = 0;
    cargoFullToastTimer = 0;
    for (const k of SHIP_KINDS) shipTimers[k] = 1.0 + Math.random() * 2;
    for (const k of SHIP_KINDS) shipMount[k] = 0;
  }

  function tickToasts(dt, refreshStation = false) {
    if (cargoFullToastTimer > 0) cargoFullToastTimer -= dt;
    oreToastTimer += dt;
    if (oreToastTimer > 0.8 && Object.keys(oreToastPending).length) {
      flushOreToasts();
      if (refreshStation) { const ui = env().ui; if (ui && ui.refreshStation) ui.refreshStation(); }
    }
  }
  return {
    flushOreToasts, addProgress, collectOre, onDig, handleOxygenEmpty, buyUpgrade, totalCargo, cargoValue,
    sendTradeRocket, updateShipGuns, syncShipGuns, onCargoFull, resetRun, tickToasts, shipTimers, shipMount,
  };
}
