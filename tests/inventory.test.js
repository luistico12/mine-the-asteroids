import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addOre,
  cargoSpace,
  cargoSummary,
  cargoUnits,
  cargoValue,
  emptyCargo,
} from '../js/core/inventory.js';

test('cargo starts empty', () => {
  const cargo = emptyCargo();
  assert.equal(cargoUnits(cargo), 0);
  assert.equal(cargoValue(cargo), 0);
});

test('ore value depends on the ore type', () => {
  assert.equal(cargoValue({ iron: 1, crystal: 1, rare: 1 }), 30);
});

test('filling a hold stops exactly at the capacity', () => {
  const first = addOre(emptyCargo(), 'iron', 28, 30);
  assert.equal(first.added, 28);
  assert.equal(first.rejected, 0);

  const second = addOre(first.cargo, 'crystal', 5, 30);
  assert.equal(second.added, 2);
  assert.equal(second.rejected, 3);
  assert.equal(cargoUnits(second.cargo), 30);
  assert.equal(second.full, true);
});

test('a full hold rejects everything and keeps the cargo unchanged', () => {
  const cargo = { iron: 30, crystal: 0, rare: 0 };
  const result = addOre(cargo, 'rare', 4, 30);
  assert.equal(result.added, 0);
  assert.equal(result.rejected, 4);
  assert.deepEqual(result.cargo, cargo);
  assert.equal(cargo.rare, 0);
  assert.equal(cargoSpace(cargo, 30), 0);
});

test('cargo input is never mutated', () => {
  const cargo = emptyCargo();
  addOre(cargo, 'rare', 3, 30);
  assert.equal(cargo.rare, 0);
});

test('cargo summary lists only held ore', () => {
  const summary = cargoSummary({ iron: 2, crystal: 0, rare: 1 });
  assert.deepEqual(summary.map((entry) => entry.type), ['iron', 'rare']);
  assert.equal(summary[1].label, 'Selten');
});
