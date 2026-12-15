import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buyGun,
  buyTool,
  gunTier,
  nextGun,
  nextTool,
  percentDone,
  removalRate,
  saleValue,
  toolTier,
} from '../js/core/economy.js';
import { GUNS, TOOLS } from '../js/config.js';

test('Stufe 0 ist die Spitzhacke ohne Bordkanone', () => {
  assert.equal(toolTier(0).id, 'pick');
  assert.equal(gunTier(0).id, 'none');
});

test('Werkzeuge werden mit jeder Stufe teurer und stärker', () => {
  for (let i = 1; i < TOOLS.length; i += 1) {
    assert.ok(TOOLS[i].price > TOOLS[i - 1].price);
    assert.ok(TOOLS[i].rate > TOOLS[i - 1].rate);
  }
});

test('Kauf ohne Geld scheitert', () => {
  const result = buyTool({ money: 10, level: 0 });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'money');
  assert.equal(result.money, 10);
  assert.equal(result.level, 0);
});

test('Werkzeugkauf zieht genau den Preis ab', () => {
  const price = nextTool(0).price;
  const result = buyTool({ money: price + 25, level: 0 });
  assert.equal(result.ok, true);
  assert.equal(result.money, 25);
  assert.equal(result.level, 1);
});

test('Maximale Werkzeugstufe lässt sich nicht kaufen', () => {
  const max = TOOLS.length - 1;
  const result = buyTool({ money: 999999, level: max });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'max');
});

test('Kanonenkauf zieht genau den Preis ab', () => {
  const price = nextGun(0).price;
  const result = buyGun({ money: price, level: 0 });
  assert.equal(result.ok, true);
  assert.equal(result.money, 0);
  assert.equal(result.level, 1);
});

test('Maximale Kanonenstufe lässt sich nicht kaufen', () => {
  const result = buyGun({ money: 999999, level: GUNS.length - 1 });
  assert.equal(result.reason, 'max');
});

test('Erzverkauf rechnet mit den Preisen aus der Konfiguration', () => {
  const sale = saleValue({ iron: 10, crystal: 2, rare: 1 });
  assert.equal(sale.money, 10 * 7 + 2 * 16 + 1 * 40);
  assert.equal(sale.iron, 10);
});

test('Verkauf ohne Erz bringt kein Geld', () => {
  assert.equal(saleValue({}).money, 0);
  assert.equal(saleValue(null).money, 0);
});

test('Abbaurate ist Werkzeug plus Kanone', () => {
  assert.equal(removalRate(0, 0), TOOLS[0].rate);
  assert.equal(removalRate(2, 1), TOOLS[2].rate + GUNS[1].rate);
});

test('Fortschritt bleibt zwischen 0 und 100', () => {
  assert.equal(percentDone(0, 500000), 0);
  assert.equal(percentDone(500000, 500000), 100);
  assert.equal(percentDone(900000, 500000), 100);
});
