import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Menu fly-by camera around the asteroid.
export function updateMenuCamera(camera, t) {
  const a = Math.sin(t * 0.11) * 0.55;
  camera.position.set(6.0 + a, 5.5 + Math.sin(t * 0.23) * 0.18, -28.0 + Math.sin(t * 0.09) * 0.5);
  camera.lookAt(1.0 + a * 0.3, 6.9, -8.64);
}

const wpVec = new THREE.Vector3();
const wpA = new THREE.Vector3();

export function waypointData(world, player, camera) {
  const b = world.lander.board;
  wpA.copy(player.pos).sub(world.center).normalize();
  wpVec.copy(b).addScaledVector(wpA, 2.2);
  const dist = player.pos.distanceTo(b);
  const w = window.innerWidth, h = window.innerHeight;
  wpVec.project(camera);
  const inFront = wpVec.z < 1;
  const nx = inFront ? wpVec.x : -wpVec.x;
  const ny = inFront ? wpVec.y : -wpVec.y;
  return {
    x: clamp((nx * 0.5 + 0.5) * w, 64, w - 64),
    y: clamp((-ny * 0.5 + 0.5) * h, 70, h - 120),
    dist, inFront,
  };
}

// Radar blips in the miner's own tangent frame (forward = up on the radar).
export function radarData(world, player) {
  const f = player.frame;
  const p = player.pos;
  const rel = (x, y, z, out) => {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z;
    out.x = dx * f.right.x + dy * f.right.y + dz * f.right.z;
    out.z = dx * f.fwd.x + dy * f.fwd.y + dz * f.fwd.z;
    return out;
  };
  const tmp = { x: 0, z: 0 };
  const up = { x: p.x - world.center.x, y: p.y - world.center.y, z: p.z - world.center.z };
  const ul = Math.hypot(up.x, up.y, up.z) || 1;
  up.x /= ul; up.y /= ul; up.z /= ul;
  const veins = [];
  for (const v of world.veins) {
    if (v.remaining <= 0.01) continue;
    const dx = v.wx - p.x, dy = v.wy - p.y, dz = v.wz - p.z;
    if (Math.hypot(dx, dy, dz) > 48) continue;
    // skip veins below the horizon on the far side of the asteroid
    if (dx * up.x + dy * up.y + dz * up.z < -3) continue;
    rel(v.wx, v.wy, v.wz, tmp);
    if (Math.hypot(tmp.x, tmp.z) > 48) continue;
    // signed height of the vein centre relative to the miner along local up
    const h = (v.c.x - p.x) * up.x + (v.c.y - p.y) * up.y + (v.c.z - p.z) * up.z;
    veins.push({ x: tmp.x, z: tmp.z, h, remaining: v.remaining, r: v.r, glow: v.type.glow });
  }
  const lp = rel(world.lander.board.x, world.lander.board.y, world.lander.board.z, { x: 0, z: 0 });
  const sp = rel(world.station.position.x, world.station.position.y, world.station.position.z, { x: 0, z: 0 });
  return { veins, lander: lp, station: sp };
}
