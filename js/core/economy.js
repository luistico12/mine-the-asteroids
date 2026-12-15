import { AIR_TANKS, GUNS, ORE, THRUSTERS, TOOLS } from '../config.js';

const clampLevel = (level, max) => Math.min(max, Math.max(0, Math.floor(Number(level) || 0)));
const tierOf = (list, level) => list[clampLevel(level, list.length - 1)];
const nextOf = (list, level) => {
  const next = clampLevel(level, list.length - 1) + 1;
  return next < list.length ? list[next] : null;
};

export function toolTier(level) {
  return tierOf(TOOLS, level);
}

export function gunTier(level) {
  return tierOf(GUNS, level);
}

export function airTier(level) {
  return tierOf(AIR_TANKS, level);
}

export function speedTier(level) {
  return tierOf(THRUSTERS, level);
}

export function maxToolLevel() {
  return TOOLS.length - 1;
}

export function maxGunLevel() {
  return GUNS.length - 1;
}

export function maxAirLevel() {
  return AIR_TANKS.length - 1;
}

export function maxSpeedLevel() {
  return THRUSTERS.length - 1;
}

export function nextTool(level) {
  return nextOf(TOOLS, level);
}

export function nextGun(level) {
  return nextOf(GUNS, level);
}

export function nextAir(level) {
  return nextOf(AIR_TANKS, level);
}

export function nextSpeed(level) {
  return nextOf(THRUSTERS, level);
}

function buyNext(list, state) {
  const current = clampLevel(state.level, list.length - 1);
  const next = current + 1 < list.length ? list[current + 1] : null;
  if (!next) return { ok: false, reason: 'max', money: state.money, level: current };
  if (state.money < next.price) return { ok: false, reason: 'money', money: state.money, level: current };
  return { ok: true, money: state.money - next.price, level: current + 1 };
}

export function buyTool(state) {
  return buyNext(TOOLS, state);
}

export function buyGun(state) {
  return buyNext(GUNS, state);
}

export function buyAir(state) {
  return buyNext(AIR_TANKS, state);
}

export function buySpeed(state) {
  return buyNext(THRUSTERS, state);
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
