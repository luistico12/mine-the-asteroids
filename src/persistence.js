import {
  SAVE_KEY, SETTINGS_KEY, ITEM_ORDER, TOOLS, UPGRADES, DIFFICULTIES,
  IMPACT_DAYS, runClock, runTotal, DEFAULT_SETTINGS, FPS_OPTIONS, SCALE_OPTIONS, newSaveState,
} from './data.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------------------
// Settings + save persistence
// ---------------------------------------------------------------------------
export function loadSettings(settings) {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return;
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (d[k] !== undefined && typeof d[k] === typeof DEFAULT_SETTINGS[k]) settings[k] = d[k];
    }
    settings.quality = clamp(Math.floor(settings.quality), 0, 3);
    if (!SCALE_OPTIONS.includes(settings.renderScale)) settings.renderScale = 100;
    if (!FPS_OPTIONS.includes(settings.fpsLimit)) settings.fpsLimit = 0;
    settings.fov = clamp(settings.fov, 60, 110);
    settings.sensitivity = clamp(settings.sensitivity, 0.4, 2);
    settings.volume = clamp(settings.volume, 0, 100);
  } catch { /* ignore broken settings */ }
}

export function saveSettings(settings) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
}

function cleanCustom(c) {
  if (!c || typeof c !== 'object') return null;
  const diffIds = DIFFICULTIES.map((d) => d.id);
  return {
    deadlineOn: c.deadlineOn !== false,
    days: Number.isFinite(c.days) ? clamp(Math.round(c.days), 1, 3650) : 90,
    sizeM3: Number.isFinite(c.sizeM3) ? clamp(Math.round(c.sizeM3), 10000, 100000000) : 5000000,
    difficulty: diffIds.includes(c.difficulty) ? c.difficulty : 'normal',
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return null;
    const base = newSaveState();
    const custom = cleanCustom(d.custom);
    const out = {
      credits: Number.isFinite(d.credits) ? Math.max(0, d.credits) : 0,
      upgrades: {},
      cargo: {},
      shipCargo: {},
      custom,
      stats: { ...base.stats },
      progress: Number.isFinite(d.progress) ? clamp(d.progress, 0, custom ? custom.sizeM3 : 5000000) : 0,
      restDays: Number.isFinite(d.restDays) ? clamp(Math.floor(d.restDays), 0, custom && !custom.deadlineOn ? 100000 : Math.max(1, (custom ? custom.days : IMPACT_DAYS) - 1)) : 0,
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
      const sn = d.shipCargo && d.shipCargo[id];
      if (Number.isFinite(sn) && sn > 0) out.shipCargo[id] = Math.floor(sn);
    }
    return out;
  } catch { return null; }
}

export function applySave(state, save) {
  state.credits = save.credits;
  state.upgrades = { ...save.upgrades };
  state.cargo = { ...save.cargo };
  state.shipCargo = { ...(save.shipCargo || {}) };
  state.custom = save.custom ? { ...save.custom } : null;
  state.stats = { ...save.stats };
  state.progress = save.progress || 0;
  state.restDays = save.restDays || 0;
  state.savedTool = save.tool || 0;
  state.savedTerrain = save.terrain || null;
  state.savedAt = save.savedAt || null;
}

export function writeSave(state, player, world, inGame, force = false) {
  if (!force && !inGame) return;
  const data = {
    v: 3,
    credits: state.credits,
    upgrades: state.upgrades,
    cargo: state.cargo,
    shipCargo: state.shipCargo || {},
    custom: state.custom || null,
    stats: state.stats,
    progress: state.progress,
    restDays: state.restDays,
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

export function saveInfo(state) {
  const clock = runClock(state);
  return {
    day: clock.day,
    impactIn: clock.impactIn,
    total: runTotal(state),
    custom: !!state.custom,
    playtime: state.stats.playtime,
    credits: state.credits,
    savedAt: state.savedAt,
  };
}
