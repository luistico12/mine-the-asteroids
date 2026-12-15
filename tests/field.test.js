import assert from 'node:assert/strict';
import test from 'node:test';

import { Field, ROCK, IRON, CRYSTAL, buildChunkMesh } from '../js/core/voxel.js';

function fillSphere(field, center, radius, type = ROCK) {
  for (let z = 0; z < field.grid; z += 1) {
    for (let y = 0; y < field.grid; y += 1) {
      for (let x = 0; x < field.grid; x += 1) {
        const dx = field.cellCenter(x) - center.x;
        const dy = field.cellCenter(y) - center.y;
        const dz = field.cellCenter(z) - center.z;
        if (dx * dx + dy * dy + dz * dz <= radius * radius) field.set(x, y, z, type);
      }
    }
  }
}

test('Ein neues Feld ist leer', () => {
  const field = new Field({ grid: 32, chunk: 16 });
  assert.equal(field.countSolid(), 0);
  assert.equal(field.isSolid(3, 4, 5), false);
});

test('set und get arbeiten auf derselben Zelle', () => {
  const field = new Field({ grid: 32, chunk: 16 });
  field.set(2, 3, 4, ROCK);
  assert.equal(field.get(2, 3, 4), ROCK);
  assert.equal(field.isSolid(2, 3, 4), true);
  assert.equal(field.get(31, 31, 31), 0);
  assert.equal(field.get(-1, 0, 0), 0);
});

test('Zellzentren liegen in Weltkoordinaten um den Nullpunkt', () => {
  const field = new Field({ grid: 32, chunk: 16 });
  assert.equal(field.cellCenter(0), -15.5);
  assert.equal(field.cellCenter(16), 0.5);
  assert.equal(field.worldToCell(0), 16);
});

test('Abbau entfernt genau die Kugel im Fels', () => {
  const field = new Field({ grid: 32, chunk: 16 });
  fillSphere(field, { x: 0, y: 0, z: 0 }, 8);
  const before = field.countSolid();
  let expected = 0;
  for (let z = 0; z < field.grid; z += 1) {
    for (let y = 0; y < field.grid; y += 1) {
      for (let x = 0; x < field.grid; x += 1) {
        if (!field.isSolid(x, y, z)) continue;
        const dx = field.cellCenter(x) - 0.5;
        const dy = field.cellCenter(y) - 0.5;
        const dz = field.cellCenter(z) - 0.5;
        if (dx * dx + dy * dy + dz * dz <= 9) expected += 1;
      }
    }
  }
  const result = field.removeSphere({ x: 0.5, y: 0.5, z: 0.5 }, 3);
  assert.ok(result.removed > 0);
  assert.equal(result.removed, expected);
  assert.equal(before - field.countSolid(), result.removed);
});

test('Volumen sinkt um genau den gemeldeten Abbau', () => {
  const field = new Field({ grid: 32, chunk: 16 });
  fillSphere(field, { x: 0, y: 0, z: 0 }, 7);
  let volume = field.countSolid();
  const hit = field.removeSphere({ x: 4, y: 0, z: 0 }, 2.2);
  volume -= hit.removed;
  assert.ok(hit.removed > 0);
  assert.equal(volume, field.countSolid());
});

test('Abbau zählt Erz nach Sorte', () => {
  const field = new Field({ grid: 32, chunk: 16 });
  fillSphere(field, { x: 0, y: 0, z: 0 }, 5, IRON);
  field.set(16, 16, 16, CRYSTAL);
  const result = field.removeSphere({ x: 0.5, y: 0.5, z: 0.5 }, 1.6, { collect: true });
  assert.equal(result.ore.iron, result.removed - 1);
  assert.equal(result.ore.crystal, 1);
  assert.equal(result.ore.rare, 0);
  assert.ok(result.cells.length === result.removed);
});

test('Abbau ausserhalb des Feldes bleibt folgenlos', () => {
  const field = new Field({ grid: 16, chunk: 16 });
  const result = field.removeSphere({ x: -200, y: 0, z: 0 }, 5);
  assert.equal(result.removed, 0);
});

test('Chunk-Mesh erzeugt nur Aussenflächen', () => {
  const field = new Field({ grid: 32, chunk: 16 });
  field.set(4, 4, 4, ROCK);
  const mesh = buildChunkMesh(field, 0, 0, 0);
  assert.equal(mesh.triangles, 12);
  assert.equal(mesh.positions.length, 36 * 3);
});

test('Leerer Chunk liefert kein Mesh', () => {
  const field = new Field({ grid: 32, chunk: 16 });
  assert.equal(buildChunkMesh(field, 1, 1, 1), null);
});

test('Zwei benachbarte Zellen sparen die innere Fläche', () => {
  const field = new Field({ grid: 32, chunk: 16 });
  field.set(4, 4, 4, ROCK);
  field.set(5, 4, 4, ROCK);
  const mesh = buildChunkMesh(field, 0, 0, 0);
  assert.equal(mesh.triangles, 20);
});
