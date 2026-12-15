import { GUNS, ORE, TOOLS } from '../config.js';

const clampLevel = (level, max) => Math.min(max, Math.max(0, Math.floor(Number(level) || 0)));

export function toolTier(level) {
  return TOOLS[clampLevel(level, TOOLS.length - 1)];
}

export function gunTier(level) {
  return GUNS[clampLevel(level, GUNS.length - 1)];
}

export function maxToolLevel() {
  return TOOLS.length - 1;
}

export function maxGunLevel() {
  return GUNS.length - 1;
}

export function nextTool(level) {
  const next = level + 1;
  return next < TOOLS.length ? TOOLS[next] : null;
}

export function nextGun(level) {
  const next = level + 1;
  return next < GUNS.length ? GUNS[next] : null;
}

export function buyTool(state) {
  const next = nextTool(state.level);
  if (!next) return { ok: false, reason: 'max', money: state.money, level: state.level };
  if (state.money < next.price) {
    return { ok: false, reason: 'money', money: state.money, level: state.level };
  }
  return { ok: true, money: state.money - next.price, level: state.level + 1 };
}

export function buyGun(state) {
  const next = nextGun(state.level);
  if (!next) return { ok: false, reason: 'max', money: state.money, level: state.level };
  if (state.money < next.price) {
    return { ok: false, reason: 'money', money: state.money, level: state.level };
  }
  return { ok: true, money: state.money - next.price, level: state.level + 1 };
}

// Ore is sold at the lander. The result also carries the money per ore type.
export function saleValue(ore) {
  const counts = {
    iron: Math.max(0, Math.floor(Number(ore?.iron) || 0)),
    crystal: Math.max(0, Math.floor(Number(ore?.crystal) || 0)),
    rare: Math.max(0, Math.floor(Number(ore?.rare) || 0)),
  };
  const money =
    counts.iron * ORE.iron.price +
    counts.crystal * ORE.crystal.price +
    counts.rare * ORE.rare.price;
  return { ...counts, money };
}

export function removalRate(toolLevel, gunLevel) {
  return toolTier(toolLevel).rate + gunTier(gunLevel).rate;
}

export function emptied(volume, target) {
  return volume >= target;
}

export function percentDone(removed, target) {
  if (target <= 0) return 100;
  return Math.min(100, Math.max(0, (removed / target) * 100));
}
