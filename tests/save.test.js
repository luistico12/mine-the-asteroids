import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SCHEMA_VERSION,
  STORAGE_KEY,
  defaultSave,
  isValidName,
  loadSave,
  normalizeSave,
  queueRun,
  sanitizeName,
  serializeSave,
} from '../js/core/save.js';

test('the default save carries the schema version', () => {
  assert.equal(defaultSave().schemaVersion, SCHEMA_VERSION);
  assert.equal(STORAGE_KEY, 'mta.save.v1');
});

test('a save survives a round trip', () => {
  const save = defaultSave();
  save.money = 640;
  save.name = 'Tessa Kern';
  save.upgrades.laser = 3;
  save.settings.music = false;
  const loaded = loadSave(serializeSave(save));
  assert.equal(loaded.money, 640);
  assert.equal(loaded.name, 'Tessa Kern');
  assert.equal(loaded.upgrades.laser, 3);
  assert.equal(loaded.settings.music, false);
  assert.equal(loaded.schemaVersion, SCHEMA_VERSION);
});

test('broken or empty storage falls back to the default save', () => {
  assert.equal(loadSave(null).money, 0);
  assert.equal(loadSave('').money, 0);
  assert.equal(loadSave('{ kaputt').money, 0);
  assert.equal(loadSave('[]').money, 0);
});

test('out of range values are clamped, unknown keys dropped', () => {
  const save = normalizeSave({
    money: -50,
    name: '   Ada   Lovelace   ',
    upgrades: { laser: 99, cargo: -4, shield: 2.7, hyper: 5 },
    settings: { quality: 'ultra', control: 'gamepad', sensitivity: 9 },
    best: { money: 100, wave: -2 },
  });
  assert.equal(save.money, 0);
  assert.equal(save.name, 'Ada Lovelace');
  assert.equal(save.upgrades.laser, 8);
  assert.equal(save.upgrades.cargo, 0);
  assert.equal(save.upgrades.shield, 2);
  assert.equal(save.upgrades.hyper, undefined);
  assert.equal(save.settings.quality, 'hoch');
  assert.equal(save.settings.control, 'auto');
  assert.equal(save.settings.sensitivity, 2);
  assert.equal(save.best.wave, 0);
});

test('names are trimmed to 24 characters and checked on length', () => {
  assert.equal(sanitizeName('  a  b  '), 'a b');
  assert.equal(sanitizeName('x'.repeat(40)).length, 24);
  assert.equal(isValidName('a'), false);
  assert.equal(isValidName('ab'), true);
  assert.equal(isValidName('  ab  '), true);
  assert.equal(isValidName(42), false);
});

test('pending runs are kept, cleaned and capped', () => {
  const save = defaultSave();
  queueRun(save, { money: 120, wave: 3, ore_mined: 14, duration_seconds: 61.4 });
  assert.equal(save.pendingRuns.length, 1);
  assert.equal(save.pendingRuns[0].duration_seconds, 61);
  assert.equal(typeof save.pendingRuns[0].created_at, 'string');

  for (let i = 0; i < 60; i += 1) queueRun(save, { money: 10, wave: 1, ore_mined: 1, duration_seconds: 1 });
  assert.equal(save.pendingRuns.length, 50);

  const reloaded = loadSave(serializeSave(save));
  assert.equal(reloaded.pendingRuns.length, 50);
  assert.equal(reloaded.pendingRuns.at(-1).money, 10);
});
