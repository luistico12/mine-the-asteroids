import test from 'node:test';
import assert from 'node:assert/strict';

import {
  UPGRADE_KEYS,
  UPGRADES,
  canBuy,
  cargoCapacityFor,
  damageFor,
  effectValue,
  maxLevel,
  shieldCapacityFor,
  thrustFor,
  upgradeCost,
} from '../js/core/upgrades.js';

test('the first level costs the base price', () => {
  for (const key of UPGRADE_KEYS) {
    assert.equal(upgradeCost(key, 0), UPGRADES[key].base);
  }
});

test('prices rise with every level and stop at the maximum', () => {
  for (const key of UPGRADE_KEYS) {
    let previous = 0;
    for (let level = 0; level < maxLevel(key); level += 1) {
      const cost = upgradeCost(key, level);
      assert.ok(cost > previous, `${key} level ${level} must cost more than the level before`);
      previous = cost;
    }
    assert.equal(upgradeCost(key, maxLevel(key)), null);
    assert.equal(upgradeCost(key, maxLevel(key) + 3), null);
  }
});

test('all four upgrades have eight levels', () => {
  for (const key of UPGRADE_KEYS) assert.equal(maxLevel(key), 8);
});

test('buying needs enough money and an open level', () => {
  assert.equal(canBuy('laser', 0, 119), false);
  assert.equal(canBuy('laser', 0, 120), true);
  assert.equal(canBuy('laser', 8, 999999), false);
  assert.equal(canBuy('nonsense', 0, 999999), false);
});

test('levels beyond the maximum are clamped in costs and effects', () => {
  assert.equal(upgradeCost('shield', 40), null);
  assert.equal(effectValue('shield', 40), effectValue('shield', 8));
  assert.equal(effectValue('laser', -5), effectValue('laser', 0));
});

test('derived ship stats grow with the level', () => {
  assert.ok(damageFor(1) > damageFor(0));
  assert.ok(cargoCapacityFor(1) > cargoCapacityFor(0));
  assert.ok(shieldCapacityFor(1) > shieldCapacityFor(0));
  assert.ok(thrustFor(1) > thrustFor(0));
  assert.equal(cargoCapacityFor(0), 30);
  assert.equal(shieldCapacityFor(0), 100);
  assert.equal(damageFor(0), 4);
});
