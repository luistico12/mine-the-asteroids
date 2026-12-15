import assert from 'node:assert/strict';
import test from 'node:test';

import { Field, ROCK } from '../js/core/voxel.js';
import { saleValue } from '../js/core/economy.js';
import { campaignStatus } from '../js/core/day.js';
import { CONTRACT } from '../js/config.js';

function boulder(grid = 24) {
  const field = new Field({ grid, chunk: 8 });
  for (let z = 0; z < grid; z += 1) {
    for (let y = 0; y < grid; y += 1) {
      for (let x = 0; x < grid; x += 1) {
        const dx = field.cellCenter(x);
        const dy = field.cellCenter(y);
        const dz = field.cellCenter(z);
        if (dx * dx + dy * dy + dz * dz <= 36) field.set(x, y, z, ROCK);
      }
    }
  }
  return field;
}

test('Ein Tag am Fels reduziert das Volumen um die abgebaute Menge', () => {
  const field = boulder();
  let remaining = field.countSolid();
  const start = remaining;
  for (let i = 0; i < 5; i += 1) {
    const hit = field.removeSphere({ x: 0, y: 0, z: 0 }, 1.8);
    remaining -= hit.removed;
  }
  assert.ok(remaining < start);
  assert.equal(remaining, field.countSolid());
});

test('Der Lauf endet erst, wenn das Ziel erreicht ist', () => {
  assert.equal(campaignStatus({ removed: CONTRACT.targetVolume - 1, day: 5 }).over, false);
  assert.equal(campaignStatus({ removed: CONTRACT.targetVolume, day: 5 }).success, true);
});

test('Erzverkauf und Erfolg sind getrennt', () => {
  const sale = saleValue({ iron: 4, crystal: 1, rare: 0 });
  assert.equal(sale.money, 4 * 7 + 16);
  assert.equal(campaignStatus({ removed: 100, day: 91 }).success, false);
});

test('Ein voller Lauf braucht mehr als einen Tag', () => {
  const perDay = 6000;
  const days = Math.ceil(CONTRACT.targetVolume / perDay);
  assert.ok(days > 1);
  assert.ok(days < CONTRACT.days);
});

test('Werkzeugstufen reichen für das Ziel in der Frist', () => {
  const endgame = 400 + 220;
  const seconds = CONTRACT.targetVolume / endgame;
  assert.ok(seconds < 60 * 30);
});
