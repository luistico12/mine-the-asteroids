import assert from 'node:assert/strict';
import test from 'node:test';

import {
  addExhibit,
  defaultSave,
  isValidName,
  loadSave,
  normalizeRun,
  normalizeSave,
  queueRun,
  sanitizeName,
  serializeSave,
} from '../js/core/save.js';
import { MUSEUM } from '../js/config.js';

test('Ein neuer Spielstand hat Stufe 0 und kein Geld', () => {
  const save = defaultSave();
  assert.equal(save.schemaVersion, 2);
  assert.equal(save.money, 0);
  assert.deepEqual(save.upgrades, { tool: 0, gun: 0, air: 0, speed: 0 });
  assert.deepEqual(save.museum, []);
});

test('Speichern und Laden ergibt denselben Stand', () => {
  const save = defaultSave();
  save.money = 4200;
  save.name = 'Tessa Kern';
  save.upgrades = { tool: 3, gun: 2, air: 1, speed: 2 };
  save.museum = [MUSEUM[0]];
  const loaded = loadSave(serializeSave(save));
  assert.equal(loaded.money, 4200);
  assert.equal(loaded.name, 'Tessa Kern');
  assert.equal(loaded.upgrades.tool, 3);
  assert.equal(loaded.upgrades.gun, 2);
  assert.equal(loaded.upgrades.air, 1);
  assert.equal(loaded.upgrades.speed, 2);
  assert.deepEqual(loaded.museum, [MUSEUM[0]]);
});

test('Stufen werden auf den gültigen Bereich begrenzt', () => {
  const save = normalizeSave({ upgrades: { tool: 99, gun: -4 } });
  assert.equal(save.upgrades.tool, 4);
  assert.equal(save.upgrades.gun, 0);
  assert.equal(save.upgrades.air, 0);
  assert.equal(save.upgrades.speed, 0);
});

test('Ein alter Stand ohne neue Felder wird lesbar', () => {
  const save = normalizeSave({
    schemaVersion: 1,
    money: 300,
    name: 'Alt',
    upgrades: { laser: 4, cargo: 3 },
  });
  assert.equal(save.money, 300);
  assert.equal(save.name, 'Alt');
  assert.deepEqual(save.upgrades, { tool: 0, gun: 0, air: 0, speed: 0 });
});

test('Kaputtes JSON ergibt einen neuen Stand', () => {
  const save = loadSave('{nicht json');
  assert.equal(save.money, 0);
});

test('Einstellungen werden geprüft', () => {
  const save = normalizeSave({
    settings: { quality: 'ultra', control: 'gamepad', sensitivity: 9, reducedMotion: true },
  });
  assert.equal(save.settings.quality, 'mittel');
  assert.equal(save.settings.control, 'auto');
  assert.equal(save.settings.sensitivity, 2);
  assert.equal(save.settings.reducedMotion, true);
});

test('Runs ohne Volumen landen nicht im Puffer', () => {
  assert.equal(normalizeRun({ money: 10 }), null);
  assert.equal(normalizeRun(null), null);
  const run = normalizeRun({ money: 12, volume: 40.7, days: 3, duration_seconds: 91 });
  assert.equal(run.volume, 40);
  assert.equal(run.days, 3);
  assert.equal(run.duration_seconds, 91);
});

test('Der Puffer behält höchstens 50 Runs', () => {
  const save = defaultSave();
  for (let i = 0; i < 60; i += 1) queueRun(save, { volume: i + 1, money: 1, days: 1 });
  assert.equal(save.pendingRuns.length, 50);
  assert.equal(save.pendingRuns[49].volume, 60);
});

test('Museumsstücke sind eindeutig', () => {
  const save = defaultSave();
  assert.equal(addExhibit(save, MUSEUM[1]), true);
  assert.equal(addExhibit(save, MUSEUM[1]), false);
  assert.equal(addExhibit(save, 'Unbekannt'), false);
  assert.equal(save.museum.length, 1);
});

test('Ein laufender Lauf übersteht Speichern und Laden', () => {
  const save = defaultSave();
  save.run = {
    day: 7,
    removed: 1200,
    air: 22.5,
    playTime: 310,
    sold: 900,
    cargo: { iron: 4, crystal: 2, rare: 0 },
  };
  save.world.holes = [
    { x: 1.234, y: 48.987, z: -3.555, r: 2.2 },
    { x: 10, y: 45, z: 4, r: 99 },
    { kaputt: true },
  ];
  const loaded = loadSave(serializeSave(save));
  assert.equal(loaded.run.day, 7);
  assert.equal(loaded.run.removed, 1200);
  assert.equal(loaded.run.air, 22.5);
  assert.equal(loaded.run.playTime, 310);
  assert.equal(loaded.run.sold, 900);
  assert.deepEqual(loaded.run.cargo, { iron: 4, crystal: 2, rare: 0 });
  assert.equal(loaded.world.holes.length, 2);
  assert.deepEqual(loaded.world.holes[0], { x: 1.23, y: 48.99, z: -3.55, r: 2.2 });
  assert.equal(loaded.world.holes[1].r, 8);
});

test('Ohne Lauf im Speicher bleibt das Feld leer', () => {
  assert.equal(defaultSave().run, null);
  assert.equal(normalizeSave({ run: 'quatsch' }).run, null);
  const run = normalizeSave({ run: { day: 999, air: -5, playTime: -3 } }).run;
  assert.equal(run.day, 90);
  assert.equal(run.air, 0);
  assert.equal(run.playTime, 0);
  assert.deepEqual(run.world?.holes ?? [], []);
});

test('Namen werden geprüft und gesäubert', () => {
  assert.equal(sanitizeName('  Tessa   Kern  '), 'Tessa Kern');
  assert.equal(isValidName('A'), false);
  assert.equal(isValidName('Tessa Kern'), true);
  assert.equal(isValidName('x'.repeat(30)), true);
  assert.equal(sanitizeName('x'.repeat(30)).length, 24);
});
