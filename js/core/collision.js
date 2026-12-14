// Collision and shield rules. Plain numbers so node --test can check them.

export function distanceSquared(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

export function spheresOverlap(a, b) {
  const r = (a.radius || 0) + (b.radius || 0);
  return distanceSquared(a, b) <= r * r;
}

// Closest distance between a laser segment and a sphere centre.
export function segmentSphereHit(from, to, center, radius) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const lengthSq = dx * dx + dy * dy + dz * dz;
  let t = 0;
  if (lengthSq > 1e-9) {
    t = ((center.x - from.x) * dx + (center.y - from.y) * dy + (center.z - from.z) * dz) / lengthSq;
    t = Math.max(0, Math.min(1, t));
  }
  const px = from.x + dx * t;
  const py = from.y + dy * t;
  const pz = from.z + dz * t;
  const ex = px - center.x;
  const ey = py - center.y;
  const ez = pz - center.z;
  return ex * ex + ey * ey + ez * ez <= radius * radius;
}

export function regenShield({ shield, capacity, sinceHit, dt, delay = 3, rate = 18 }) {
  const capped = Math.min(capacity, Math.max(0, shield));
  if (sinceHit < delay) return capped;
  return Math.min(capacity, capped + rate * dt);
}

export function damageShip(ship, amount) {
  const hit = Math.max(0, Number(amount) || 0);
  const shield = Math.max(0, ship.shield || 0);
  const absorbed = Math.min(shield, hit);
  const rest = hit - absorbed;
  const hull = Math.max(0, (ship.hull || 0) - rest);
  return {
    shield: shield - absorbed,
    hull,
    absorbed,
    hullDamage: Math.min(ship.hull || 0, rest),
    dead: hull <= 0,
  };
}
