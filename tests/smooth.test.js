import assert from 'node:assert/strict';
import test from 'node:test';

import { Field, IRON, ROCK } from '../js/core/voxel.js';
import { buildSmoothChunkMesh, moonUV } from '../js/core/smooth.js';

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

const positionKey = (positions, index) => [
  Math.round(positions[index * 3] * 1e4),
  Math.round(positions[index * 3 + 1] * 1e4),
  Math.round(positions[index * 3 + 2] * 1e4),
].join(',');

test('Mondprojektion legt den Landebereich an den Äquator', () => {
  const uv = moonUV(0, 1, 0, [0, 0]);
  assert.ok(Math.abs(uv[0] - 0.75) < 1e-6);
  assert.ok(Math.abs(uv[1] - 0.5) < 1e-6);
  const scaled = moonUV(0, 50, 0, [0, 0]);
  assert.deepEqual(scaled, uv);
});

test('Leerer Chunk liefert kein weiches Mesh', () => {
  const field = new Field({ grid: 32, chunk: 16 });
  assert.equal(buildSmoothChunkMesh(field, 1, 1, 1), null);
});

test('Einzelne Zelle wird ein geschlossener Würfel', () => {
  const field = new Field({ grid: 32, chunk: 16 });
  field.set(18, 18, 18, ROCK);
  const mesh = buildSmoothChunkMesh(field, 1, 1, 1);
  assert.equal(mesh.triangles, 12);
  assert.equal(mesh.positions.length, mesh.triangles * 9);
  assert.equal(mesh.normals.length, mesh.positions.length);
  assert.equal(mesh.uvs.length, (mesh.positions.length / 3) * 2);
  assert.equal(mesh.colors.length, mesh.positions.length);
  for (const value of mesh.positions) assert.ok(Number.isFinite(value));
  for (const value of mesh.uvs) assert.ok(Number.isFinite(value));
  for (let i = 0; i < mesh.normals.length; i += 3) {
    const length = Math.hypot(mesh.normals[i], mesh.normals[i + 1], mesh.normals[i + 2]);
    assert.ok(Math.abs(length - 1) < 1e-5);
  }
});

test('Kugel über Chunkgrenzen ist wasserdicht und glatt', () => {
  const field = new Field({ grid: 96, chunk: 16 });
  fillSphere(field, { x: 0.5, y: 0.5, z: 0.5 }, 12);
  const meshes = [];
  for (const cx of [2, 3]) {
    for (const cy of [2, 3]) {
      for (const cz of [2, 3]) {
        const mesh = buildSmoothChunkMesh(field, cx, cy, cz);
        assert.ok(mesh, `Chunk ${cx},${cy},${cz} sollte Fels enthalten`);
        meshes.push(mesh);
      }
    }
  }

  const edges = new Map();
  let normalSum = 0;
  let normalMin = 1;
  let vertices = 0;
  let triangles = 0;
  for (const mesh of meshes) {
    triangles += mesh.triangles;
    for (let t = 0; t < mesh.triangles; t += 1) {
      const keys = [
        positionKey(mesh.positions, t * 3),
        positionKey(mesh.positions, t * 3 + 1),
        positionKey(mesh.positions, t * 3 + 2),
      ];
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
        const edge = keys[a] < keys[b] ? `${keys[a]}|${keys[b]}` : `${keys[b]}|${keys[a]}`;
        edges.set(edge, (edges.get(edge) || 0) + 1);
      }
    }
    for (let i = 0; i < mesh.positions.length; i += 3) {
      const x = mesh.positions[i] - 0.5;
      const y = mesh.positions[i + 1] - 0.5;
      const z = mesh.positions[i + 2] - 0.5;
      const length = Math.hypot(x, y, z);
      const dot = (x * mesh.normals[i] + y * mesh.normals[i + 1] + z * mesh.normals[i + 2]) / length;
      normalSum += dot;
      normalMin = Math.min(normalMin, dot);
      vertices += 1;
    }
  }

  for (const count of edges.values()) assert.equal(count, 2, 'jede Kante gehört zu genau zwei Dreiecken');
  assert.ok(triangles > 3000);
  assert.ok(normalSum / vertices > 0.85);
  assert.ok(normalMin > 0.4);
});

test('Erz färbt die weichen Vertices', () => {
  const rockField = new Field({ grid: 48, chunk: 16 });
  fillSphere(rockField, { x: 0.5, y: 0.5, z: 0.5 }, 8, ROCK);
  const oreField = new Field({ grid: 48, chunk: 16 });
  fillSphere(oreField, { x: 0.5, y: 0.5, z: 0.5 }, 8, IRON);
  const average = (mesh, channel) => {
    let sum = 0;
    for (let i = channel; i < mesh.colors.length; i += 3) sum += mesh.colors[i];
    return sum / (mesh.colors.length / 3);
  };
  const rock = buildSmoothChunkMesh(rockField, 1, 1, 1);
  const iron = buildSmoothChunkMesh(oreField, 1, 1, 1);
  assert.ok(average(iron, 0) > average(iron, 2) * 1.25);
  assert.ok(average(iron, 0) > average(rock, 0));
});
