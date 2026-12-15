// Save format with schemaVersion. Pure functions take and return plain data.

import { maxGunLevel, maxToolLevel } from './economy.js';
import { MUSEUM } from '../config.js';

export const SCHEMA_VERSION = 2;
export const STORAGE_KEY = 'mta.save.v2';

const QUALITY = ['niedrig', 'mittel', 'hoch'];
const CONTROL = ['auto', 'maus', 'touch'];

export function defaultSave() {
  return {
    schemaVersion: SCHEMA_VERSION,
    money: 0,
    name: '',
    upgrades: { tool: 0, gun: 0 },
    museum: [],
    settings: {
      sound: true,
      music: true,
      quality: 'mittel',
      reducedMotion: false,
      control: 'auto',
      sensitivity: 1,
    },
    best: { volume: 0, money: 0, days: 0 },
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

export function normalizeRun(run) {
  if (!run || typeof run !== 'object') return null;
  const volume = Math.max(0, Math.floor(number(run.volume, 0)));
  if (volume <= 0) return null;
  return {
    money: Math.max(0, Math.floor(number(run.money, 0))),
    volume,
    days: Math.max(1, Math.floor(number(run.days, 1))),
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
  base.upgrades.tool = Math.min(maxToolLevel(), Math.max(0, Math.floor(number(upgrades.tool, 0))));
  base.upgrades.gun = Math.min(maxGunLevel(), Math.max(0, Math.floor(number(upgrades.gun, 0))));

  if (Array.isArray(input.museum)) {
    base.museum = [...new Set(input.museum.filter((item) => typeof item === 'string'))].slice(0, MUSEUM.length);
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
  base.best.volume = Math.max(0, Math.floor(number(best.volume, 0)));
  base.best.money = Math.max(0, Math.floor(number(best.money, 0)));
  base.best.days = Math.max(0, Math.floor(number(best.days, 0)));

  if (Array.isArray(input.pendingRuns)) {
    base.pendingRuns = input.pendingRuns.map(normalizeRun).filter(Boolean).slice(-50);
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

export function addExhibit(save, name) {
  if (!MUSEUM.includes(name) || save.museum.includes(name)) return false;
  save.museum.push(name);
  return true;
}
