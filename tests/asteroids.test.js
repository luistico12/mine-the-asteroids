import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ASTEROID_SIZES,
  applyDamage,
  breakDown,
  createAsteroid,
  spawnSize,
} from '../js/core/asteroids.js';
import { ORE_TYPES } from '../js/core/inventory.js';
import { mulberry32 } from '../js/core/rng.js';

function hitUntilBroken(size, damage) {
  const rng = mulberry32(7);
  const asteroid = createAsteroid(size, rng);
  let hits = 0;
  let hp = asteroid.hp;
  while (hp > 0 && hits < 50) {
    const result = applyDamage({ ...asteroid, hp }, damage);
    hp = result.hp;
    hits += 1;
    if (result.destroyed) break;
  }
  return { asteroid, hp, hits };
}

test('base laser needs three hits on a large rock, two on medium, one on small', () => {
  assert.equal(hitUntilBroken('L', 4).hits, 3);
  assert.equal(hitUntilBroken('M', 4).hits, 2);
  assert.equal(hitUntilBroken('S', 4).hits, 1);
});

test('damage never drops hit points below zero', () => {
  const rng = mulberry32(3);
  const asteroid = createAsteroid('S', rng);
  const result = applyDamage(asteroid, 99);
  assert.equal(result.hp, 0);
  assert.equal(result.destroyed, true);
});

test('large and medium rocks split into two smaller rocks', () => {
  const rng = mulberry32(11);
  const large = breakDown(createAsteroid('L', rng), rng);
  assert.deepEqual(large.children, ['M', 'M']);
  assert.equal(large.splits, true);

  const medium = breakDown(createAsteroid('M', rng), rng);
  assert.deepEqual(medium.children, ['S', 'S']);
});

test('small rocks break into ore and no children', () => {
  const rng = mulberry32(5);
  const result = breakDown(createAsteroid('S', rng), rng);
  assert.equal(result.splits, false);
  assert.deepEqual(result.children, []);
  assert.equal(result.ore.length, ASTEROID_SIZES.S.oreChunks);
  for (const chunk of result.ore) {
    assert.ok(ORE_TYPES[chunk.type]);
    assert.equal(chunk.units, 1);
  }
});

test('ore drops on every break, more from smaller rocks', () => {
  const rng = mulberry32(21);
  assert.equal(breakDown(createAsteroid('L', rng), rng).ore.length, 1);
  assert.equal(breakDown(createAsteroid('M', rng), rng).ore.length, 2);
  assert.equal(breakDown(createAsteroid('S', rng), rng).ore.length, 3);
});

test('spawn sizes stay inside the known set for early and late waves', () => {
  const rng = mulberry32(99);
  for (let i = 0; i < 200; i += 1) {
    assert.ok(['L', 'M', 'S'].includes(spawnSize(rng, 1)));
    assert.ok(['L', 'M', 'S'].includes(spawnSize(rng, 9)));
  }
});

test('unknown asteroid sizes are rejected', () => {
  const rng = mulberry32(1);
  assert.throws(() => createAsteroid('XL', rng), /Unbekannte/);
});
