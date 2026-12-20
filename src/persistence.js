import {
  SAVE_KEY, SAVE_SLOTS, LAST_SLOT_KEY, SETTINGS_KEY, ITEM_ORDER, TOOLS, UPGRADES, DIFFICULTIES,
  runDeadline, runClock, runTotal, runIsImpact, DEFAULT_SETTINGS, FPS_OPTIONS, SCALE_OPTIONS, newSaveState,
} from './data.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const validSlot = (slot) => Number.isFinite(slot) && slot >= 0 && slot < SAVE_SLOTS;

// Save slot 1 keeps the original key so existing single saves carry over.
export function slotKey(slot) {
  return slot === 0 ? SAVE_KEY : `${SAVE_KEY}-slot-${slot + 1}`;
}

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

function parseSave(slot) {
  try {
    const raw = localStorage.getItem(slotKey(slot));
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return null;
    const base = newSaveState();
    const custom = cleanCustom(d.custom);
    const asteroidLevel = Number.isFinite(d.asteroidLevel) ? clamp(Math.floor(d.asteroidLevel), 0, 1000) : 0;
    const deadlineDays = runDeadline({ custom, asteroidLevel });
    const total = runTotal({ custom, asteroidLevel });
    const progress = Number.isFinite(d.progress) ? clamp(d.progress, 0, total) : 0;
    // A loaded save always keeps at least one day: digging and sleeping together
    // never use up the last day (an expired run is never saved). This also
    // rescues older saves that were past day 90 under the old 120-day rule.
    const digDay = deadlineDays == null ? 0 : Math.floor(Math.min(1, progress / Math.max(1, total)) * Math.max(1, deadlineDays - 1));
    const maxRestDays = deadlineDays == null ? 100000 : Math.max(0, deadlineDays - 2 - digDay);
    const out = {
      slot,
      credits: Number.isFinite(d.credits) ? Math.max(0, d.credits) : 0,
      upgrades: {},
      cargo: {},
      shipCargo: {},
      custom,
      asteroidLevel,
      stats: { ...base.stats },
      progress,
      restDays: Number.isFinite(d.restDays) ? clamp(Math.floor(d.restDays), 0, maxRestDays) : 0,
      tool: Number.isFinite(d.tool) ? clamp(Math.floor(d.tool), 0, TOOLS.length - 1) : 0,
      terrain: d.terrain && typeof d.terrain === 'object' && typeof d.terrain.d === 'string'
        ? {
          d: d.terrain.d, v: Array.isArray(d.terrain.v) ? d.terrain.v : [],
          vr: Number.isFinite(d.terrain.vr) ? d.terrain.vr : 0,
          o: typeof d.terrain.o === 'string' ? d.terrain.o : '',
          c: typeof d.terrain.c === 'string' ? d.terrain.c : '',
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

function rawHasSlot(slot) {
  try { return !!localStorage.getItem(slotKey(slot)); } catch { return false; }
}

function readLastSlot() {
  try {
    const raw = localStorage.getItem(LAST_SLOT_KEY);
    if (raw == null) return null;
    const n = Number(raw);
    return validSlot(n) ? n : null;
  } catch { return null; }
}

// Last played save slot. Falls back to the most recently saved slot when the
// stored slot is empty (for example after a delete), then to the first save.
export function getLastSlot() {
  const stored = readLastSlot();
  if (stored != null && rawHasSlot(stored)) return stored;
  let best = -1, bestAt = -1;
  for (let i = 0; i < SAVE_SLOTS; i++) {
    const s = parseSave(i);
    if (!s) continue;
    const at = s.savedAt || 0;
    if (at > bestAt) { bestAt = at; best = i; }
  }
  if (best >= 0) return best;
  return stored != null ? stored : 0;
}

export function setLastSlot(slot) {
  if (!validSlot(slot)) return;
  try { localStorage.setItem(LAST_SLOT_KEY, String(slot)); } catch { /* ignore */ }
}

// Load one slot (default: the last played save). Returns null if it is empty.
export function loadSave(slot = getLastSlot()) {
  if (!validSlot(slot)) return null;
  return parseSave(slot);
}

// All slots for the slot picker: [{ slot, day, ... }] or null for an empty slot.
export function listSaves() {
  const out = [];
  for (let i = 0; i < SAVE_SLOTS; i++) {
    const s = parseSave(i);
    out.push(s ? { slot: i, ...saveInfo(s) } : null);
  }
  return out;
}

// Summary of the last played save for the main menu card, or null.
export function lastSaveInfo() {
  const slot = getLastSlot();
  const s = parseSave(slot);
  return s ? { slot, ...saveInfo(s) } : null;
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
  state.asteroidLevel = save.asteroidLevel || 0;
  state.savedTool = save.tool || 0;
  state.savedTerrain = save.terrain || null;
  state.savedAt = save.savedAt || null;
  state.slot = validSlot(save.slot) ? save.slot : (validSlot(state.slot) ? state.slot : 0);
}

export function writeSave(state, player, world, inGame, force = false) {
  if (!force && !inGame) return;
  // A failed contract must never overwrite the last playable save (the win
  // save at progress === total is still valid because the rock is done).
  const clock = runClock(state);
  if (clock.impactIn != null && clock.impactIn <= 0 && state.progress < runTotal(state) - 0.5) return;
  const slot = validSlot(state.slot) ? state.slot : 0;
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
    asteroidLevel: state.asteroidLevel || 0,
    tool: player ? player.state.toolIndex : 0,
    terrain: world ? world.serializeTerrain() : null,
    savedAt: Date.now(),
  };
  try {
    localStorage.setItem(slotKey(slot), JSON.stringify(data));
    setLastSlot(slot);
    state.hasSave = true;
    state.savedAt = data.savedAt;
  } catch { /* storage may be full or blocked */ }
}

export function deleteSaveSlot(slot) {
  if (!validSlot(slot)) return;
  try { localStorage.removeItem(slotKey(slot)); } catch { /* ignore */ }
  if (readLastSlot() === slot) {
    let best = -1, bestAt = -1;
    for (let i = 0; i < SAVE_SLOTS; i++) {
      const s = parseSave(i);
      if (!s) continue;
      const at = s.savedAt || 0;
      if (at > bestAt) { bestAt = at; best = i; }
    }
    try {
      if (best >= 0) localStorage.setItem(LAST_SLOT_KEY, String(best));
      else localStorage.removeItem(LAST_SLOT_KEY);
    } catch { /* ignore */ }
  }
}

export function saveInfo(state) {
  const clock = runClock(state);
  return {
    slot: validSlot(state.slot) ? state.slot : 0,
    day: clock.day,
    impactIn: clock.impactIn,
    total: runTotal(state),
    custom: !!state.custom,
    impactEarth: runIsImpact(state),
    playtime: state.stats.playtime,
    credits: state.credits,
    savedAt: state.savedAt,
  };
}
