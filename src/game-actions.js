import * as THREE from 'three';
import { audio } from './audio.js';
import { ORE_UNITS_PER_M3, ROCK_UNITS_PER_M3 } from './terrain.js';
import {
  ROCK_ID, ITEMS, ITEM_ORDER, TOOLS, UPGRADE_BY_ID, SHIP_GUN_IDS, SHIP_GUNS,
  runTotal, runClock, upgradeCost, isUnlocked, getStats, cargoWeight, cargoValueOf, cargoMaxFor, fmtInt,
  shipCargoKg, shipCargoValue, shipDayPrice, progressPerM3,
} from './data.js';

export const SHIP_KINDS = SHIP_GUN_IDS;
export const SHIP_COLORS = {
  kanone: '#ffb14a', autocannon: '#ffd27a', seismic: '#ff8a5a', raketen: '#ff7a4a', railgun: '#7fe3ff',
  massdriver: '#c7d2e0', laserbeam: '#ff6ac8', orbital: '#ffe08a', collapsar: '#b39bff',
};
// Ship guns are support: each hit chips only a shallow layer (metres per point
// of gun damage) instead of hollowing out the whole target circle at once.
const GUN_DIG_DEPTH = 0.55;

// ---------------------------------------------------------------------------
// Gameplay actions: ore collection, progress, oxygen loss, upgrades, trade
// rocket sales, ship cargo lots and the station's autonomous ship guns.
// ---------------------------------------------------------------------------
export function createGameActions({ state, env, saveGame, winGame }) {
  const oreAcc = {};
  const oreToastPending = {};
  let oreToastTimer = 0;
  let rockAcc = 0;
  const shipAcc = {};
  const shipToastPending = {};
  let shipToastTimer = 0;
  let cargoFullToastTimer = 0;
  const shipTimers = {};
  const shipMount = {};
  for (const kind of SHIP_KINDS) { shipTimers[kind] = 1.0 + Math.random() * 2.5; shipMount[kind] = 0; }

  const stats = () => getStats(state.upgrades, state.custom, state.asteroidLevel);
  const activeToolId = () => {
    const { player } = env();
    const idx = player && player.state ? player.state.toolIndex : 0;
    return (TOOLS[idx] || TOOLS[0]).id;
  };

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

  function flushShipToasts() {
    shipToastTimer = 0;
    const { ui } = env();
    const ids = Object.keys(shipToastPending);
    if (!ids.length) return;
    const parts = ids.map((id) => `+${shipToastPending[id]} ${ITEMS[id].short}`);
    const first = ids[0];
    for (const id of ids) delete shipToastPending[id];
    ui.toast(`Schiffslager: ${parts.join(' · ')}`, 'good', ITEMS[first].icon);
  }

  // Every real m³ dug counts for its share of the whole asteroid, so the
  // 5,000,000 m³ counter only reaches zero once the asteroid is fully mined.
  function progressScale() {
    const { world } = env();
    const t = world && world.terrain;
    return progressPerM3(state, t && t.diggableVolume);
  }
  function addProgress(m3) {
    if (m3 <= 0 || state.progress >= runTotal(state)) return;
    const total = runTotal(state);
    const before = state.progress;
    state.progress = Math.min(total, state.progress + m3 * progressScale());
    // The very last chunk finishes the asteroid even with float round-off.
    if (state.progress >= total - 0.5) state.progress = total;
    state.shiftM3 += state.progress - before;
    if (state.progress >= total) winGame();
  }
  // Recompute the counter from the dug shape (called on load so old saves
  // and saved progress match the real asteroid again).
  function syncProgress() {
    const { world } = env();
    const t = world && world.terrain;
    if (!t || typeof t.dugVolume !== 'function' || !(t.diggableVolume > 1)) return;
    const total = runTotal(state);
    const frac = Math.min(1, Math.max(0, t.dugVolume() / t.diggableVolume));
    state.progress = frac >= 0.99995 ? total : total * frac;
  }

  // Material dug by the station's guns goes to the ship's own hold. It never
  // touches the suit cargo, and the hold is measured in kilograms.
  function collectShipOre(res) {
    const s = stats();
    let kg = shipCargoKg(state.shipCargo);
    const cap = s.shipHoldKg;
    const push = (id, amount) => {
      const it = ITEMS[id];
      if (!it) return;
      shipAcc[id] = (shipAcc[id] || 0) + amount;
      const n = Math.floor(shipAcc[id]);
      if (n <= 0) return;
      shipAcc[id] -= n;
      // Fit as many whole pieces as the remaining hold (in kg) allows.
      const room = Math.max(0, Math.floor((cap - kg + 1e-6) / it.weight));
      const take = Math.min(n, room);
      if (take > 0) {
        kg += take * it.weight;
        state.shipCargo[id] = (state.shipCargo[id] || 0) + take;
        shipToastPending[id] = (shipToastPending[id] || 0) + take;
      }
    };
    for (const [id, m3] of Object.entries(res.ore || {})) {
      if (!ITEMS[id]) continue;
      push(id, m3 * ORE_UNITS_PER_M3 * s.yieldMul);
    }
    if (res.rockM3 > 0) push(ROCK_ID, res.rockM3 * ROCK_UNITS_PER_M3);
  }

  function collectOre(res, toShip = false, gainMul = 1) {
    if (toShip) { collectShipOre(res); return; }
    const { ui } = env();
    const s = stats();
    const cargoMax = cargoMaxFor(s, activeToolId());
    let weight = cargoWeight(state.cargo);
    let lost = false;
    for (const [id, m3] of Object.entries(res.ore)) {
      const it = ITEMS[id];
      if (!it) continue;
      oreAcc[id] = (oreAcc[id] || 0) + m3 * ORE_UNITS_PER_M3 * s.yieldMul * gainMul;
      const n = Math.floor(oreAcc[id]);
      if (n <= 0) continue;
      oreAcc[id] -= n;
      let added = 0;
      for (let k = 0; k < n; k++) {
        if (weight + it.weight <= cargoMax + 0.001) { weight += it.weight; added++; }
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
          if (weight + it.weight <= cargoMax + 0.001) { weight += it.weight; added++; }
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

  // Tool tank bonus: every hit lets the tank in the tool take in extra ore
  // (up to its kg rating) out of the vein that was hit. The share comes off
  // the vein's remaining ore, so tanks never create ore out of nothing; on
  // plain rock the tank adds the same weight in stone.
  function applyTankBonus(res, tankKg, s) {
    if (!(tankKg > 0)) return;
    const { world } = env();
    const veins = world && world.terrain && world.terrain.veins;
    const ore = res.ore || {};
    let totalM3 = 0;
    for (const id of Object.keys(ore)) if (ITEMS[id] && ore[id] > 0) totalM3 += ore[id];
    if (totalM3 > 0) {
      const unitPerM3 = ORE_UNITS_PER_M3 * (s.yieldMul || 1);
      for (const id of Object.keys(ore)) {
        const it = ITEMS[id];
        if (!it || !(ore[id] > 0)) continue;
        // share of the tank that matches this hit's ore mix, in pieces → m³ of vein
        let m3 = (tankKg * (ore[id] / totalM3) / it.weight) / unitPerM3;
        if (veins) {
          let avail = 0;
          for (const v of veins) if (v.key === id && v.remaining > 0.01) avail += v.remaining;
          if (m3 > avail) m3 = avail;
          let take = m3;
          for (const v of veins) {
            if (take <= 0) break;
            if (v.key !== id || v.remaining <= 0.01) continue;
            const d = Math.min(v.remaining, take);
            v.remaining -= d; take -= d;
          }
        }
        if (m3 > 1e-4) ore[id] += m3;
      }
    } else if (res.rockM3 > 0) {
      const rock = ITEMS[ROCK_ID];
      res.rockM3 += (tankKg / rock.weight) / ROCK_UNITS_PER_M3;
    }
  }

  function onDig(res) {
    state.stats.dug = (state.stats.dug || 0) + res.dugM3;
    addProgress(res.dugM3);
    // The tank built into the active tool takes in extra ore from the hit vein.
    const s = stats();
    applyTankBonus(res, (s.toolTanks && s.toolTanks[activeToolId()]) || 0, s);
    collectOre(res, false, 1);
  }

  function handleOxygenEmpty() {
    if (state.respawning) return;
    const { player, ui } = env();
    state.respawning = true;
    player.beginRespawn();
    // Lose a share of the loot (rounded down), starting with the cheapest stacks.
    // The "Sicherungsnetz" from the Lagerterminal lowers that share.
    const lossStats = stats();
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
      const s = stats();
      const p = env().player;
      p.respawn();
      p.oxygen = s.o2Max;
      p.jetFuel = s.jetFuelMax;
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
    if (!isUnlocked(u, state.upgrades)) return false;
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
      ui.toast(`${u.name}: ${lv + 1}/${u.max} installiert`, 'good', u.icon);
    }
    const s = stats();
    if (id === 'sauerstofftank') player.oxygen = Math.min(s.o2Max, player.oxygen + 25);
    if (id === 'jetpack') player.jetFuel = Math.min(s.jetFuelMax, player.jetFuel + 25);
    if (u.gun) syncShipGuns();
    if (ui && ui.refreshStation) ui.refreshStation();
    saveGame();
    return true;
  }

  function totalCargo() {
    let total = 0;
    for (const id of ITEM_ORDER) total += state.cargo[id] || 0;
    return total;
  }

  function cargoValue() {
    return cargoValueOf(state.cargo, stats().sellMul || 1, runClock(state).day);
  }

  // Sell everything to Earth at once with the station's trade rocket: the
  // whole suit hold AND every big ship-cargo lot (what the guns mined).
  // An optional item id sells only that one suit material (test hook).
  function sendTradeRocket(itemId = null) {
    if (state.mode !== 'station') return 0;
    const { ui, world, interior } = env();
    const only = itemId && ITEMS[itemId] ? itemId : null;
    const suitTotal = only ? (state.cargo[only] || 0) : totalCargo();
    const shipIds = ITEM_ORDER.filter((id) => ((state.shipCargo && state.shipCargo[id]) || 0) > 0);
    const shipPieces = shipIds.reduce((n, id) => n + state.shipCargo[id], 0);
    if (suitTotal <= 0 && (only || shipPieces <= 0)) {
      ui.toast(only ? `${ITEMS[only].name} ist nicht im Frachtraum.` : 'Frachtraum und Schiffslager sind leer – grabe zuerst Gestein oder Erz ab.', 'warn', 'cargo');
      audio.deny();
      return 0;
    }
    const s = stats();
    const day = runClock(state).day;
    const sellMul = s.sellMul || 1;
    let gain = 0, shipGain = 0;
    if (suitTotal > 0) {
      const sold = only ? { [only]: suitTotal } : { ...state.cargo };
      for (const id of ITEM_ORDER) {
        const n = sold[id] || 0;
        if (n > 0) state.stats.sold += n;
      }
      gain += cargoValueOf(sold, sellMul, day);
      if (only) {
        delete state.cargo[only];
        delete oreAcc[only];
        if (only === ROCK_ID) rockAcc = 0;
      } else {
        state.cargo = {};
        for (const k of Object.keys(oreAcc)) delete oreAcc[k];
        rockAcc = 0;
      }
    }
    if (!only && shipPieces > 0) {
      shipGain = shipCargoValue(state.shipCargo, day, s.contractMul || 1);
      state.stats.sold += shipPieces;
      state.shipCargo = {};
      for (const k of Object.keys(shipToastPending)) delete shipToastPending[k];
    }
    const totalGain = gain + shipGain;
    state.credits += totalGain;
    state.stats.earned += totalGain;
    world.station.launchTradeRocket();
    if (interior && interior.launchTradeRocket) interior.launchTradeRocket();
    audio.sell();
    audio.rocket();
    const label = only
      ? `${ITEMS[only].name} +${fmtInt(totalGain)} cr`
      : (shipGain > 0 && gain > 0 ? `Fracht +${fmtInt(gain)} cr · Großposten +${fmtInt(shipGain)} cr` : `+${fmtInt(totalGain)} cr`);
    ui.toast(`Handelsrakete gestartet: ${label}`, 'good', 'rocket');
    if (ui && ui.refreshStation) ui.refreshStation();
    saveGame();
    return totalGain;
  }

  // Sell one whole ship cargo lot (a big post from the station's guns).
  function sellShipLot(id) {
    if (state.mode !== 'station') return 0;
    const { ui } = env();
    const n = (state.shipCargo && state.shipCargo[id]) || 0;
    if (n <= 0) return 0;
    const s = stats();
    const gain = n * shipDayPrice(id, runClock(state).day, s.contractMul || 1);
    delete state.shipCargo[id];
    state.credits += gain;
    state.stats.earned += gain;
    state.stats.sold += n;
    audio.sell();
    ui.toast(`Schiffsposten ${ITEMS[id].name} verkauft: +${fmtInt(gain)} cr`, 'good', ITEMS[id].icon);
    if (ui && ui.refreshStation) ui.refreshStation();
    saveGame();
    return gain;
  }

  // Ship guns: the station's mounted guns chip away at the asteroid on their own.
  const _shipFrom = new THREE.Vector3();
  function updateShipGuns(dt, sIn = null) {
    if (state.progress >= runTotal(state)) return;
    const { world, player, interior } = env();
    const s = sIn || stats();
    for (const kind of SHIP_KINDS) {
      const g = s.ship[kind];
      if (!g || !g.interval) { shipTimers[kind] = 1.0 + Math.random() * 2.5; continue; }
      shipTimers[kind] -= dt;
      if (shipTimers[kind] > 0) continue;
      shipTimers[kind] = g.interval * (0.9 + Math.random() * 0.2);
      const mounts = (SHIP_GUNS[kind] && SHIP_GUNS[kind].max) || 3;
      const mountIdx = shipMount[kind]++ % Math.max(1, g.lv || 1);
      const muzzle = world.stationMuzzle(kind, Math.min(mountIdx, mounts - 1));
      if (!muzzle) continue;
      _shipFrom.copy(muzzle);
      const target = world.shipTarget(player.pos);
      if (!target) continue;
      const radius = g.radius, power = g.power;
      // Mirror the shot in the panorama window: the station fires at the
      // asteroid while you look out of its window.
      if (interior && interior.vistaShot) interior.vistaShot(kind, target, _shipFrom);
      world.fireShipShot(kind, _shipFrom, target, radius, (hit) => {
        const r = world.digGun(hit, radius, power * GUN_DIG_DEPTH);
        if (r.dugM3 > 0) {
          state.stats.dug = (state.stats.dug || 0) + r.dugM3;
          state.stats.shipDug = (state.stats.shipDug || 0) + r.dugM3;
          collectOre(r, true);
          addProgress(r.dugM3);
        }
      });
    }
  }

  function syncShipGuns() {
    const { world } = env();
    if (world) world.station.setGuns(stats().ship);
  }

  function onCargoFull() {
    env().ui.toast('Frachtraum voll – schick die Handelsrakete an der Raumstation los.', 'warn', 'cargo');
    audio.deny();
  }

  // Called by startGame: fresh accumulators and staggered gun timers.
  function resetRun() {
    for (const k of Object.keys(oreAcc)) delete oreAcc[k];
    for (const k of Object.keys(oreToastPending)) delete oreToastPending[k];
    for (const k of Object.keys(shipAcc)) delete shipAcc[k];
    for (const k of Object.keys(shipToastPending)) delete shipToastPending[k];
    oreToastTimer = 0;
    shipToastTimer = 0;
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
    shipToastTimer += dt;
    if (shipToastTimer > 2.4 && Object.keys(shipToastPending).length) flushShipToasts();
  }
  return {
    flushOreToasts, addProgress, collectOre, onDig, handleOxygenEmpty, buyUpgrade, totalCargo, cargoValue,
    sendTradeRocket, sellShipLot, updateShipGuns, syncShipGuns, onCargoFull, resetRun, tickToasts, syncProgress, shipTimers, shipMount,
  };
}
