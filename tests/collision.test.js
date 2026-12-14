import test from 'node:test';
import assert from 'node:assert/strict';

import { damageShip, regenShield, segmentSphereHit, spheresOverlap } from '../js/core/collision.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test('spheres overlap only inside the summed radius', () => {
  assert.equal(spheresOverlap({ x: 0, y: 0, z: 0, radius: 2 }, { x: 3, y: 0, z: 0, radius: 2 }), true);
  assert.equal(spheresOverlap({ x: 0, y: 0, z: 0, radius: 2 }, { x: 3.1, y: 0, z: 0, radius: 1 }), false);
});

test('laser segment catches a fast projectile that would tunnel past the centre', () => {
  const from = { x: 0, y: 0, z: 40 };
  const to = { x: 0, y: 0, z: 0 };
  assert.equal(segmentSphereHit(from, to, { x: 0, y: 0, z: 20 }, 2.2), true);

  const sideways = { x: 30, y: 0, z: 0 };
  assert.equal(segmentSphereHit(from, sideways, { x: 0, y: 0, z: 20 }, 2.2), false);
});

test('shield starts to regenerate only after three seconds without a hit', () => {
  close(regenShield({ shield: 40, capacity: 100, sinceHit: 2.9, dt: 1 }), 40);
  close(regenShield({ shield: 40, capacity: 100, sinceHit: 3.1, dt: 1 }), 58);
  close(regenShield({ shield: 40, capacity: 100, sinceHit: 20, dt: 1 }), 58);
});

test('shield regeneration never passes the capacity', () => {
  close(regenShield({ shield: 99, capacity: 100, sinceHit: 10, dt: 1 }), 100);
});

test('damage eats the shield first and the rest hits the hull', () => {
  const result = damageShip({ shield: 10, hull: 100 }, 25);
  close(result.shield, 0);
  close(result.hull, 85);
  close(result.absorbed, 10);
  assert.equal(result.dead, false);
});

test('a hit that empties the hull ends the run', () => {
  const result = damageShip({ shield: 0, hull: 8 }, 30);
  close(result.hull, 0);
  assert.equal(result.dead, true);
});
