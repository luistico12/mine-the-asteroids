// Save format with schemaVersion. Pure functions take and return strings.

import { UPGRADE_KEYS, clampLevel } from './upgrades.js';

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'mta.save.v1';

const QUALITY = ['niedrig', 'mittel', 'hoch'];
const CONTROL = ['auto', 'maus', 'touch'];

export function defaultSave() {
  return {
    schemaVersion: SCHEMA_VERSION,
    money: 0,
    name: '',
    upgrades: { laser: 0, cargo: 0, shield: 0, engine: 0 },
    settings: {
      sound: true,
      music: true,
      quality: 'hoch',
      reducedMotion: false,
      control: 'auto',
      sensitivity: 1,
    },
    best: { money: 0, wave: 0 },
    runsPlayed: 0,
    pendingRuns: [],
  };
}

function number(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function sanitizeName(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, 24);
}

export function isValidName(raw) {
  const name = sanitizeName(raw);
  return name.length >= 2 && name.length <= 24;
}

function normalizeRun(run) {
  if (!run || typeof run !== 'object') return null;
  const money = Math.max(0, Math.floor(number(run.money, 0)));
  if (money <= 0 && !run.wave) return null;
  return {
    money,
    wave: Math.max(1, Math.floor(number(run.wave, 1))),
    ore_mined: Math.max(0, Math.floor(number(run.ore_mined, 0))),
    duration_seconds: Math.max(0, Math.round(number(run.duration_seconds, 0))),
    created_at: typeof run.created_at === 'string' ? run.created_at : new Date().toISOString(),
  };
}

export function normalizeSave(input) {
  const base = defaultSave();
  if (!input || typeof input !== 'object') return base;

  base.money = Math.max(0, Math.floor(number(input.money, 0)));
  base.name = sanitizeName(input.name);
  base.runsPlayed = Math.max(0, Math.floor(number(input.runsPlayed, 0)));

  const upgrades = input.upgrades && typeof input.upgrades === 'object' ? input.upgrades : {};
  for (const key of UPGRADE_KEYS) {
    base.upgrades[key] = clampLevel(key, number(upgrades[key], 0));
  }

  const settings = input.settings && typeof input.settings === 'object' ? input.settings : {};
  base.settings.sound = typeof settings.sound === 'boolean' ? settings.sound : base.settings.sound;
  base.settings.music = typeof settings.music === 'boolean' ? settings.music : base.settings.music;
  base.settings.reducedMotion =
    typeof settings.reducedMotion === 'boolean' ? settings.reducedMotion : base.settings.reducedMotion;
  base.settings.quality = QUALITY.includes(settings.quality) ? settings.quality : base.settings.quality;
  base.settings.control = CONTROL.includes(settings.control) ? settings.control : base.settings.control;
  base.settings.sensitivity = Math.min(2, Math.max(0.4, number(settings.sensitivity, 1)));

  const best = input.best && typeof input.best === 'object' ? input.best : {};
  base.best.money = Math.max(0, Math.floor(number(best.money, 0)));
  base.best.wave = Math.max(0, Math.floor(number(best.wave, 0)));

  if (Array.isArray(input.pendingRuns)) {
    base.pendingRuns = input.pendingRuns
      .map(normalizeRun)
      .filter(Boolean)
      .slice(0, 50);
  }

  base.schemaVersion = SCHEMA_VERSION;
  return base;
}

export function loadSave(raw) {
  let text = raw;
  if (text === undefined && typeof window !== 'undefined' && window.localStorage) {
    try {
      text = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      text = null;
    }
  }
  if (!text) return defaultSave();
  try {
    return normalizeSave(JSON.parse(text));
  } catch {
    return defaultSave();
  }
}

export function serializeSave(save) {
  return JSON.stringify(normalizeSave(save));
}

export function saveToStorage(save) {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeSave(save));
    return true;
  } catch {
    return false;
  }
}

export function queueRun(save, run) {
  const normalized = normalizeRun(run);
  if (!normalized) return save.pendingRuns.slice();
  const next = [...save.pendingRuns, normalized].slice(-50);
  save.pendingRuns = next;
  return next;
}
