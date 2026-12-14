// Asteroid sizes, hit points, splitting and ore drops.

import { ORE_TABLE } from './inventory.js';
import { pickWeighted, range } from './rng.js';

export const ASTEROID_SIZES = {
  L: { hp: 12, radius: 6, oreChunks: 1, children: ['M', 'M'], speed: 2.4 },
  M: { hp: 6, radius: 3.6, oreChunks: 2, children: ['S', 'S'], speed: 3.2 },
  S: { hp: 2, radius: 2.2, oreChunks: 3, children: null, speed: 4.1 },
};

export const SPAWN_WEIGHTS = [
  { value: 'L', weight: 34 },
  { value: 'M', weight: 40 },
  { value: 'S', weight: 26 },
];

export function createAsteroid(size, rng, position = { x: 0, y: 0, z: 0 }) {
  const def = ASTEROID_SIZES[size];
  if (!def) throw new Error(`Unbekannte Asteroidengroesse: ${size}`);
  return {
    id: `a${Math.floor(rng() * 1e9).toString(36)}`,
    size,
    hp: def.hp,
    maxHp: def.hp,
    radius: def.radius,
    position: { ...position },
    drift: def.speed,
    spin: range(rng, 0.1, 0.5),
    seed: Math.floor(rng() * 1e6),
    rich: rng() < 0.12,
  };
}

export function applyDamage(asteroid, damage) {
  const amount = Math.max(0, Number(damage) || 0);
  const hp = Math.max(0, asteroid.hp - amount);
  return { hp, destroyed: hp <= 0, applied: asteroid.hp - hp };
}

export function breakDown(asteroid, rng) {
  const def = ASTEROID_SIZES[asteroid.size];
  const children = def.children ? def.children.slice() : [];
  const ore = [];
  for (let i = 0; i < def.oreChunks; i += 1) {
    ore.push({
      type: pickWeighted(rng, ORE_TABLE),
      units: 1,
    });
  }
  return {
    size: asteroid.size,
    children,
    ore,
    splits: children.length > 0,
  };
}

export function spawnSize(rng, wave) {
  if (wave > 4) {
    return pickWeighted(rng, [
      { value: 'L', weight: 30 },
      { value: 'M', weight: 38 },
      { value: 'S', weight: 32 },
    ]);
  }
  return pickWeighted(rng, SPAWN_WEIGHTS);
}
