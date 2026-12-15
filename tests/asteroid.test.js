import assert from 'node:assert/strict';
import test from 'node:test';

import { generateAsteroid } from '../js/core/asteroid.js';
import { buildChunkMesh } from '../js/core/voxel.js';

const rock = generateAsteroid({ grid: 112, radius: 40, seed: 7 });

test('Der Asteroid hat Masse', () => {
  assert.ok(rock.volume > 200000);
  assert.ok(rock.volume < 400000);
});

test('Das Gestein enthält alle drei Erzsorten', () => {
  assert.ok(rock.ore.iron > 1000);
  assert.ok(rock.ore.crystal > 100);
  assert.ok(rock.ore.rare > 10);
});

test('Erz sitzt nur in festen Zellen', () => {
  const field = rock.field;
  let ore = 0;
  for (let i = 0; i < field.cells.length; i += 1) {
    if (field.cells[i] > 1) ore += 1;
  }
  assert.equal(ore, rock.ore.iron + rock.ore.crystal + rock.ore.rare);
});

test('Die Landeplattform ist flach und oben', () => {
  const field = rock.field;
  const a = field.topAt(0, 0);
  const b = field.topAt(2, 2);
  const c = field.topAt(-3, 1);
  assert.ok(a !== null);
  assert.ok(Math.abs(a - b) < 1.01);
  assert.ok(Math.abs(a - c) < 1.01);
  assert.ok(Math.abs(a - rock.landing.y) < 1.5);
});

test('Der Startpunkt liegt über der Plattform', () => {
  assert.ok(rock.spawn.y > rock.landing.y);
  assert.ok(Math.hypot(rock.spawn.x - rock.landing.x, rock.spawn.z - rock.landing.z) < 12);
});

test('Gleicher Seed, gleicher Fels', () => {
  const again = generateAsteroid({ grid: 64, radius: 24, seed: 99 });
  const twin = generateAsteroid({ grid: 64, radius: 24, seed: 99 });
  assert.equal(again.volume, twin.volume);
  assert.deepEqual(again.ore, twin.ore);
});

test('Anderer Seed, anderer Fels', () => {
  const a = generateAsteroid({ grid: 64, radius: 24, seed: 1 });
  const b = generateAsteroid({ grid: 64, radius: 24, seed: 2 });
  assert.notEqual(a.volume, b.volume);
});

test('Der Fels mesht ohne Fehler', () => {
  const mesh = buildChunkMesh(rock.field, 3, 5, 3);
  assert.ok(mesh === null || mesh.triangles > 0);
});
