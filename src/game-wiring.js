import { audio } from './audio.js';
import { SAVE_KEY, TOOLS, ITEMS, ROCK_ID, getStats, cargoWeight, newSaveState } from './data.js';
import { loadSave, applySave } from './persistence.js';

// UI handlers + player hooks: thin wiring between the UI/player and the game
// flow functions in main.js.
export function createHandlers(ctx) {
  const { state, env, actions, saveInfo, startGame, goToMenu, wakeUp, applySettings, closeStation, resumeFromPause, requestLock, isTouchOn, guardPause } = ctx;
  return {
    getState: () => state,
    getSettings: () => state.settings,
    getStats: () => getStats(state.upgrades, state.custom),
    getOrbitTheta: () => { const w = env().world; return w && w.station && w.station.state ? w.station.state.theta : 0; },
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
        env().ui.showMenu(null);
      }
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
    onStartCustom: (cfg) => {
      const fresh = newSaveState();
      fresh.custom = { deadlineOn: !!cfg.deadlineOn, days: Math.max(1, Math.round(cfg.days || 90)), sizeM3: Math.round(cfg.sizeM3 || 5000000), difficulty: cfg.difficulty || 'normal' };
      applySave(state, fresh);
      state.hasSave = false;
      startGame();
    },
    onBuyUpgrade: (id) => actions.buyUpgrade(id),
    onSendTrade: () => actions.sendTradeRocket(),
    onSellShipLot: (id) => actions.sellShipLot(id),
    onCloseStation: () => closeStation(),
    onPauseAction: (action) => {
      if (action === 'resume') resumeFromPause();
      else if (action === 'menu') goToMenu(true);
    },
    onWinAction: (action) => {
      const { ui, player, touch } = env();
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
      ui.showMenu(state.hasSave ? saveInfo() : null);
    },
  };
}

export function createPlayerHooks(ctx) {
  const { state, actions, enterStation } = ctx;
  return {
    getStats: () => getStats(state.upgrades, state.custom),
    // Stop when not even one more piece of plain rock fits: the hold has to
    // be sold before digging continues (rock is the lightest common load).
    canMine: () => cargoWeight(state.cargo) + ITEMS[ROCK_ID].weight <= getStats(state.upgrades, state.custom).cargoMax + 0.001,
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
