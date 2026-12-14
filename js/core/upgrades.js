// Upgrade table and derived ship stats. Pure data, no DOM, no three.js.

export const UPGRADE_KEYS = ['laser', 'cargo', 'shield', 'engine'];

export const UPGRADES = {
  laser: { name: 'Laser', base: 120, growth: 1.55, maxLevel: 8, unit: 'Schaden' },
  cargo: { name: 'Frachtraum', base: 100, growth: 1.4, maxLevel: 8, unit: 'Einheiten' },
  shield: { name: 'Schild', base: 140, growth: 1.5, maxLevel: 8, unit: 'Schildpunkte' },
  engine: { name: 'Triebwerk', base: 110, growth: 1.45, maxLevel: 8, unit: 'Schub' },
};

export function clampLevel(key, level) {
  const def = UPGRADES[key];
  if (!def) return 0;
  const n = Math.floor(Number(level));
  if (!Number.isFinite(n)) return 0;
  return Math.min(def.maxLevel, Math.max(0, n));
}

export function maxLevel(key) {
  return UPGRADES[key] ? UPGRADES[key].maxLevel : 0;
}

export function upgradeCost(key, level) {
  const def = UPGRADES[key];
  if (!def) return null;
  const current = clampLevel(key, level);
  if (current >= def.maxLevel) return null;
  return Math.ceil(def.base * Math.pow(def.growth, current));
}

export function canBuy(key, level, money) {
  const cost = upgradeCost(key, level);
  return cost !== null && Number(money) >= cost;
}

export function damageFor(level) {
  return 4 + 1.5 * clampLevel('laser', level);
}

export function cargoCapacityFor(level) {
  return 30 + 12 * clampLevel('cargo', level);
}

export function shieldCapacityFor(level) {
  return 100 + 15 * clampLevel('shield', level);
}

export function thrustFor(level) {
  return 22 * (1 + 0.06 * clampLevel('engine', level));
}

export function effectValue(key, level) {
  switch (key) {
    case 'laser':
      return damageFor(level);
    case 'cargo':
      return cargoCapacityFor(level);
    case 'shield':
      return shieldCapacityFor(level);
    case 'engine':
      return thrustFor(level);
    default:
      return 0;
  }
}

export function formatEffect(key, level) {
  const value = effectValue(key, level);
  const rounded = Math.round(value * 10) / 10;
  if (key === 'engine') return `${rounded} Schub`;
  if (key === 'laser') return `${rounded} Schaden`;
  if (key === 'cargo') return `${rounded} Einheiten`;
  return `${rounded} Punkte`;
}
