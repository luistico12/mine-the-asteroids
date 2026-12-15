import assert from 'node:assert/strict';
import test from 'node:test';

import {
  airFactor,
  airPercent,
  campaignStatus,
  dayOver,
  daysLeft,
  drainAir,
  nextDay,
  startDay,
} from '../js/core/day.js';
import { AIR, CONTRACT } from '../js/config.js';

test('Ein Tag startet mit vollem Tank', () => {
  const day = startDay(1);
  assert.equal(day.air, AIR.daySeconds);
  assert.equal(day.day, 1);
});

test('Luft läuft mit der Zeit ab', () => {
  assert.ok(Math.abs(drainAir(40, 2) - 38) < 1e-9);
});

test('Der Düsenpack verbraucht mehr Luft', () => {
  assert.ok(airFactor({ jetpack: true }) > 1);
  assert.ok(drainAir(40, 1, { jetpack: true }) < drainAir(40, 1));
});

test('Graben verbraucht mehr Luft', () => {
  assert.ok(drainAir(40, 1, { mining: true }) < 40);
});

test('Luft wird nie negativ', () => {
  assert.equal(drainAir(1, 100), 0);
});

test('Der Tag endet bei leerer Luft', () => {
  assert.equal(dayOver({ air: 0 }), true);
  assert.equal(dayOver({ air: 0.4 }), false);
});

test('Der Tag endet beim Einsteigen', () => {
  assert.equal(dayOver({ air: 20, enteredLander: true }), true);
});

test('Der nächste Tag füllt den Tank', () => {
  const next = nextDay(4);
  assert.equal(next.day, 5);
  assert.equal(next.air, AIR.daySeconds);
});

test('Volle Zielmenge beendet den Lauf mit Erfolg', () => {
  const status = campaignStatus({ removed: CONTRACT.targetVolume, day: 12 });
  assert.equal(status.over, true);
  assert.equal(status.success, true);
  assert.equal(status.reason, 'cleared');
});

test('Nach dem letzten Tag endet der Lauf ohne Erfolg', () => {
  const status = campaignStatus({ removed: 1000, day: CONTRACT.days + 1 });
  assert.equal(status.over, true);
  assert.equal(status.success, false);
  assert.equal(status.reason, 'deadline');
});

test('Am letzten Tag läuft der Lauf weiter', () => {
  const status = campaignStatus({ removed: 1000, day: CONTRACT.days });
  assert.equal(status.over, false);
});

test('Tage links und Luftprozent stimmen', () => {
  assert.equal(daysLeft(1), CONTRACT.days);
  assert.equal(daysLeft(CONTRACT.days), 1);
  assert.equal(airPercent(AIR.daySeconds), 100);
  assert.equal(airPercent(0), 0);
});
