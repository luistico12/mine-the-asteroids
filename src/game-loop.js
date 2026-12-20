import {
  ITEMS, ITEM_ORDER, TOOLS, SHIP_GUNS, getStats, toolStats, runClock, runTotal, runDeadline, runIsImpact, CONTRACT_DAYS,
  cargoWeight, cargoMaxFor, shipCargoKg, shipCargoValue,
} from './data.js';
import { updateMenuCamera, waypointData, radarData } from './hud-data.js';
import { SHIP_KINDS, SHIP_COLORS } from './game-actions.js';
import { RADAR_RANGE } from './ui-prelude.js';

// Main loop: fixed clamped delta from real elapsed time, per-mode updates and
// HUD data assembly. Everything else is reached through ctx getters.
export function createLoop(ctx) {
  const { state, actions, saveGame, env, isTouchOn, getCanvas, contractFailed } = ctx;
  let lastFrame = performance.now();
  let pendingTime = 0;

  function shipHud(stats) {
    return SHIP_KINDS.map((kind) => ({ lv: stats.ship[kind].lv, max: SHIP_GUNS[kind].max, color: SHIP_COLORS[kind] }));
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
    const stats = getStats(state.upgrades, state.custom, state.asteroidLevel);
    const approaching = (state.asteroidLevel || 0) === 0;
    const impactEarth = runIsImpact(state);
    const deadlineDays = runDeadline(state) || CONTRACT_DAYS;
    const { world, player, interior, ui, touch, camera, renderer } = env();
    if (!world || !renderer) return;
    if (player) player.state.freeMouse = state.mode === 'playing' && !isTouchOn() && document.pointerLockElement !== getCanvas();
    const tool = TOOLS[(player && player.state && player.state.toolIndex) || 0] || TOOLS[0];
    const cargoMax = cargoMaxFor(stats, tool.id);
    const clock = runClock(state);
    const total = runTotal(state);
    const radarRange = RADAR_RANGE * (stats.scannerMul || 1);

    // Countdown or contract expired (90 days on the first asteroid, 120 days on
    // later contracts) while the rock is still not fully mined: the run fails.
    if ((state.mode === 'playing' || state.mode === 'inside' || state.mode === 'station')
      && clock.impactIn != null && clock.impactIn <= 0 && state.progress < total - 0.5) {
      if (contractFailed) contractFailed();
      else renderer.render(state.inside ? interior.scene : world.scene, camera);
      return;
    }

    if (state.mode === 'playing') {
      state.stats.playtime += dt;
      player.update(dt, stats, state.settings);
      world.setEarthDay(clock.day, approaching, deadlineDays);
      world.update(dt, t, player.pos, 'play');
      actions.tickToasts(dt);
      actions.updateShipGuns(dt, stats);
      const weight = cargoWeight(state.cargo);
      const ts = toolStats(tool, stats);
      const near = world.nearestVein(player.pos);
      const ores = ITEM_ORDER.filter((id) => (state.cargo[id] || 0) > 0).map((id) => ({ color: ITEMS[id].color, count: state.cargo[id] }));
      const ship = shipHud(stats);
      // Compass heading: 0° = north (spawn view), rising clockwise as the view turns right.
      const heading = ((((Math.PI - player.state.yaw) * 180) / Math.PI) % 360 + 360) % 360;
      ui.updateHUD({
        remaining: total - state.progress, day: clock.day, impactIn: clock.impactIn, impactEarth,
        shiftM3: state.shiftM3, credits: state.credits, heading,
        cool: { frac: player.state.coolFrac || 0, active: !!player.state.coolActive, heat: player.state.heatFrac || 0 },
        airTime: player.oxygen / Math.max(0.05, 1.0 * stats.o2DrainMul), airFrac: player.oxygen / stats.o2Max,
        jetFrac: player.jetFuel / stats.jetFuelMax,
        tool, toolStats: ts, toolIndex: player.state.toolIndex, flashlightOn: player.state.flashlightOn,
        cargoWeight: weight, cargoMax, ores,
        shipCargo: { kg: shipCargoKg(state.shipCargo), max: stats.shipHoldKg, value: shipCargoValue(state.shipCargo, clock.day, stats.contractMul || 1) },
        ship, shipLevels: stats.shipLevels, shipMax: stats.shipMax, contractMul: stats.contractMul || 1,
        radar: radarData(world, player), radarRange,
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
      actions.updateShipGuns(dt, stats);
      world.setEarthDay(clock.day, approaching, deadlineDays);
      world.update(dt, t, player.pos, 'station');
      const board = { remaining: total - state.progress, day: clock.day, impactIn: clock.impactIn, impactEarth, days: deadlineDays, shiftM3: state.shiftM3, frac: state.progress / Math.max(1, total), approach: approaching, mult: stats.contractMul || 1, contractMul: stats.contractMul || 1 };
      interior.update(dt, t, board);
      if (state.mode === 'inside') {
        const weight = cargoWeight(state.cargo);
        const ores = ITEM_ORDER.filter((id) => (state.cargo[id] || 0) > 0).map((id) => ({ color: ITEMS[id].color, count: state.cargo[id] }));
        const ship = shipHud(stats);
        ui.updateInsideHUD({
          ...board, credits: state.credits, airTime: player.oxygen / Math.max(0.05, 1.0 * stats.o2DrainMul),
          cargoWeight: weight, cargoMax, ores,
          shipCargo: { kg: shipCargoKg(state.shipCargo), max: stats.shipHoldKg, value: shipCargoValue(state.shipCargo, clock.day, stats.contractMul || 1) },
          ship, shipLevels: stats.shipLevels, shipMax: stats.shipMax,
        });
        touch.sync();
        actions.tickToasts(dt);
        if (state.settings.autosave) {
          state.autosaveTimer += dt;
          if (state.autosaveTimer > 20) { state.autosaveTimer = 0; saveGame(); }
        }
      } else {
        actions.tickToasts(dt, true);
      }
    } else if (state.mode === 'wormhole') {
      world.update(dt, t, player.pos, 'paused');
      const wh = env().wormhole;
      if (wh) wh.update(dt);
    } else if (state.mode === 'paused' || state.mode === 'sleeping' || state.mode === 'won' || (state.mode === 'settings' && ctx.inGame())) {
      world.update(dt, t, player.pos, 'paused');
      if (state.inside) interior.update(dt, t, null);
    } else {
      updateMenuCamera(camera, t);
      world.update(dt, t, null, 'menu');
    }
    renderer.render(state.inside ? interior.scene : world.scene, camera);
  }

  function start() {
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }

  return { frame, start };
}
