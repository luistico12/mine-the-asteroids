import { audio } from './audio.js';
import { SAVE_SLOTS, TOOLS, ITEMS, ROCK_ID, getStats, cargoWeight, cargoMaxFor, newSaveState } from './data.js';
import { loadSave, applySave, deleteSaveSlot, getLastSlot, lastSaveInfo } from './persistence.js';

const slotOf = (slot) => (Number.isFinite(slot) && slot >= 0 && slot < SAVE_SLOTS ? Math.floor(slot) : 0);

// UI handlers + player hooks: thin wiring between the UI/player and the game
// flow functions in main.js.
export function createHandlers(ctx) {
  const { state, env, actions, startGame, goToMenu, wakeUp, applySettings, closeStation, resumeFromPause, requestLock, isTouchOn, guardPause, nextAsteroid } = ctx;
  return {
    getState: () => state,
    getSettings: () => state.settings,
    getStats: () => getStats(state.upgrades, state.custom, state.asteroidLevel),
    getCargoMax: () => cargoMaxFor(getStats(state.upgrades, state.custom, state.asteroidLevel), ctx.getToolId ? ctx.getToolId() : 'pickaxe'),
    getOrbitTheta: () => { const w = env().world; return w && w.station && w.station.state ? w.station.state.theta : 0; },
    onSleepWake: () => wakeUp(),
    onMenuAction: (action) => {
      if (action === 'continue') {
        const save = loadSave(getLastSlot());
        if (save) { applySave(state, save); startGame(); }
      } else if (action === 'delete') {
        deleteSaveSlot(getLastSlot());
        state.hasSave = !!lastSaveInfo();
        env().ui.showMenu(lastSaveInfo());
      }
    },
    onLoadSlot: (slot) => {
      const s = slotOf(slot);
      const save = loadSave(s);
      if (!save) return false;
      applySave(state, save);
      state.slot = s;
      startGame();
      return true;
    },
    onDeleteSlot: (slot) => {
      deleteSaveSlot(slotOf(slot));
      state.hasSave = !!lastSaveInfo();
      env().ui.showMenu(lastSaveInfo());
    },
    // "Neues Spiel": standard or custom rules, written to the chosen slot.
    onStartNew: (slot, customCfg = null) => {
      const s = slotOf(slot);
      const fresh = newSaveState();
      fresh.slot = s;
      if (customCfg) {
        fresh.custom = {
          deadlineOn: !!customCfg.deadlineOn,
          days: Math.max(1, Math.round(customCfg.days || 120)),
          sizeM3: Math.round(customCfg.sizeM3 || 5000000),
          difficulty: customCfg.difficulty || 'normal',
        };
      }
      applySave(state, fresh);
      state.slot = s;
      state.hasSave = false;
      startGame();
    },
    onSettingsChange: () => { applySettings(); },
    onSettingsClose: (from) => {
      const ui = env().ui;
      if (from === 'pause') {
        ui.mode = 'paused';
        ui.openPause();
      } else {
        ui.mode = 'menu';
      }
    },
    onStartCustom: (cfg, slot = 0) => {
      const s = slotOf(slot);
      const fresh = newSaveState();
      fresh.slot = s;
      fresh.custom = { deadlineOn: !!cfg.deadlineOn, days: Math.max(1, Math.round(cfg.days || 120)), sizeM3: Math.round(cfg.sizeM3 || 5000000), difficulty: cfg.difficulty || 'normal' };
      applySave(state, fresh);
      state.slot = s;
      state.hasSave = false;
      startGame();
    },
    onBuyUpgrade: (id) => actions.buyUpgrade(id),
    onSendTrade: (id) => actions.sendTradeRocket(id),
    onSellShipLot: (id) => actions.sellShipLot(id),
    onCloseStation: () => closeStation(),
    onPauseAction: (action) => {
      if (action === 'resume') resumeFromPause();
      else if (action === 'menu') goToMenu(true);
    },
    onWinAction: (action) => {
      const { ui, player, touch } = env();
      if (action === 'next') {
        if (nextAsteroid) nextAsteroid();
        return;
      }
      if (action === 'continue') {
        ui.hideWin();
        state.mode = 'playing';
        guardPause();
        player.setActive(true);
        if (isTouchOn()) touch.setEnabled(true);
        else requestLock();
      } else if (action === 'menu') {
        ui.hideWin();
        goToMenu(true);
      }
    },
    onQuitBack: () => {
      const ui = env().ui;
      ui.mode = 'menu';
      ui.showMenu(lastSaveInfo());
    },
    onFailAction: (action) => {
      const { ui } = env();
      ui.hideFail();
      state.failed = false;
      if (action === 'retry') {
        const save = loadSave(state.slot);
        if (save) { applySave(state, save); startGame(); return; }
      }
      goToMenu(false);
    },
  };
}

export function createPlayerHooks(ctx) {
  const { state, actions, enterStation } = ctx;
  return {
    getStats: () => getStats(state.upgrades, state.custom, state.asteroidLevel),
    // Stop when not even one more piece of plain rock fits: the hold has to
    // be sold before digging continues (rock is the lightest common load).
    canMine: () => {
      const toolId = ctx.getToolId ? ctx.getToolId() : 'pickaxe';
      return cargoWeight(state.cargo) + ITEMS[ROCK_ID].weight <= cargoMaxFor(getStats(state.upgrades, state.custom, state.asteroidLevel), toolId) + 0.001;
    },
    onCargoFull: () => actions.onCargoFull(),
    onDig: (res) => actions.onDig(res),
    onOxygenEmpty: () => actions.handleOxygenEmpty(),
    onInteract: () => enterStation(),
    onToolDenied: (i) => {
      audio.deny();
      const t = TOOLS[i];
      if (t) ctx.ui().toast(`${t.name} ist gesperrt – kaufe es auf der Raumstation.`, 'warn', 'lock');
    },
    onToolChange: () => {},
    onLand: () => {},
  };
}
