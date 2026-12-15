import { Field, ROCK, TYPE_BY_ORE } from './voxel.js';
import { mulberry32 } from './rng.js';

function lattice(seed) {
  const table = new Float32Array(4096);
  const rng = mulberry32(seed);
  for (let i = 0; i < table.length; i += 1) table[i] = rng() * 2 - 1;
  const wrap = 16;
  return (x, y, z) => table[((x & 15) + wrap * ((y & 15) + wrap * (z & 15))) & 4095];
}

const fade = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function makeNoise(seed) {
  const sample = lattice(seed);
  return function noise(x, y, z) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const z0 = Math.floor(z);
    const tx = fade(x - x0);
    const ty = fade(y - y0);
    const tz = fade(z - z0);
    const c00 = lerp(sample(x0, y0, z0), sample(x0 + 1, y0, z0), tx);
    const c10 = lerp(sample(x0, y0 + 1, z0), sample(x0 + 1, y0 + 1, z0), tx);
    const c01 = lerp(sample(x0, y0, z0 + 1), sample(x0 + 1, y0, z0 + 1), tx);
    const c11 = lerp(sample(x0, y0 + 1, z0 + 1), sample(x0 + 1, y0 + 1, z0 + 1), tx);
    return lerp(lerp(c00, c10, ty), lerp(c01, c11, ty), tz);
  };
}

// Builds one big rock. The body is a lumpy sphere, the top is flattened into a
// landing plateau, and ore sits in veins that reach the surface.
export function generateAsteroid({ grid = 112, radius = 47, seed = 1 } = {}) {
  const field = new Field({ grid, chunk: 16 });
  const noise = makeNoise(seed);
  const half = grid / 2;
  const limit = Math.ceil(radius * 1.45);

  for (let z = half - limit; z <= half + limit; z += 1) {
    const pz = z - half + 0.5;
    for (let y = half - limit; y <= half + limit; y += 1) {
      const py = y - half + 0.5;
      for (let x = half - limit; x <= half + limit; x += 1) {
        const px = x - half + 0.5;
        const distance = Math.sqrt(px * px + py * py + pz * pz);
        if (distance > radius * 1.4) continue;
        const nx = px / (distance || 1);
        const ny = py / (distance || 1);
        const nz = pz / (distance || 1);
        const lumps =
          noise(px * 0.035, py * 0.035, pz * 0.035) * 0.075 +
          noise(px * 0.09, py * 0.09, pz * 0.09) * 0.04 +
          noise(px * 0.2, py * 0.2, pz * 0.2) * 0.016 +
          noise(px * 0.42 + 3.1, py * 0.42, pz * 0.42) * 0.008;
        const crater = Math.max(0, noise(nx * 2.4 + 9, ny * 2.4, nz * 2.4)) * 2.4;
        const surface = radius * (1 + lumps) - crater;
        if (distance <= surface) field.set(x, y, z, ROCK);
      }
    }
  }

  // Landing pad at the north pole: a small flat core, a rough apron of
  // boulders and shallow pits around it, and a cleared lane to the spawn.
  const padRadius = 6.5;
  const flatCore = 3.7;
  const poleTop = field.topAt(0, 0);
  const padTop = field.worldToCell((poleTop ?? radius) - 0.5);
  const rngPad = mulberry32(seed ^ 0x77a1c3);
  const raise = (center, r, type = ROCK) => {
    const ox = field.worldToCell(center.x);
    const oy = field.worldToCell(center.y);
    const oz = field.worldToCell(center.z);
    const reach = Math.ceil(r);
    const limit = r * r;
    for (let z = oz - reach; z <= oz + reach; z += 1) {
      const dz = field.cellCenter(z) - center.z;
      for (let y = oy - reach; y <= oy + reach; y += 1) {
        const dy = field.cellCenter(y) - center.y;
        for (let x = ox - reach; x <= ox + reach; x += 1) {
          const dx = field.cellCenter(x) - center.x;
          if (dx * dx + dy * dy + dz * dz > limit) continue;
          if (type === ROCK && field.isSolid(x, y, z)) continue;
          field.set(x, y, z, type);
        }
      }
    }
  };
  const inLane = (dx, dz) => Math.abs(dx) < 1.3 && dz > 0 && dz < 8.5;
  const inCore = (dx, dz) => dx * dx + dz * dz <= flatCore * flatCore || inLane(dx, dz);

  for (let z = half - padRadius; z <= half + padRadius; z += 1) {
    for (let x = half - padRadius; x <= half + padRadius; x += 1) {
      const dx = x - half + 0.5;
      const dz = z - half + 0.5;
      if (dx * dx + dz * dz > padRadius * padRadius) continue;
      const core = inCore(dx, dz);
      const cutFrom = core ? padTop : padTop + 1;
      for (let y = cutFrom; y < half + radius + 12; y += 1) field.set(x, y, z, 0);
      if (!field.isSolid(x, padTop - 1, z)) field.set(x, padTop - 1, z, ROCK);
    }
  }

  // Boulders that break the apron silhouette.
  for (let i = 0; i < 34; i += 1) {
    const angle = rngPad() * Math.PI * 2;
    const distance = padRadius - 1.2 + rngPad() * 4.6;
    const bx = Math.cos(angle) * distance;
    const bz = Math.sin(angle) * distance;
    if (inCore(bx, bz)) continue;
    const ground = field.topAt(bx, bz);
    if (ground === null) continue;
    const r = 0.65 + rngPad() * 0.95;
    raise({ x: bx, y: ground + r * 0.15, z: bz }, r);
  }

  // Shallow pits between the boulders.
  for (let i = 0; i < 12; i += 1) {
    const angle = rngPad() * Math.PI * 2;
    const distance = padRadius + 0.4 + rngPad() * 5.5;
    const px = Math.cos(angle) * distance;
    const pz = Math.sin(angle) * distance;
    if (inCore(px, pz)) continue;
    const ground = field.topAt(px, pz);
    if (ground === null) continue;
    const r = 0.9 + rngPad() * 1.5;
    raise({ x: px, y: ground - r * 0.35, z: pz }, r, 0);
  }

  const solid = field.countSolid();
  const target = {
    iron: Math.floor(solid * 0.11),
    crystal: Math.floor(solid * 0.04),
    rare: Math.floor(solid * 0.015),
  };
  const placed = { iron: 0, crystal: 0, rare: 0 };
  const veins = { iron: 0, crystal: 0, rare: 0 };
  let attempts = 0;
  const rngVein = mulberry32(seed ^ 0x51ed270b);

  while (attempts < 4000) {
    attempts += 1;
    const typeKey = placed.iron < target.iron
      ? 'iron'
      : placed.crystal < target.crystal
        ? 'crystal'
        : placed.rare < target.rare
          ? 'rare'
          : null;
    if (!typeKey) break;
    const dir = {
      x: rngVein() * 2 - 1,
      y: rngVein() * 2 - 1,
      z: rngVein() * 2 - 1,
    };
    const length = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const depth = radius * (0.35 + rngVein() * 0.6);
    const center = {
      x: (dir.x / length) * depth,
      y: (dir.y / length) * depth,
      z: (dir.z / length) * depth,
    };
    const veinRadius = 0.9 + rngVein() * 2.4;
    const painted = field.paintSphere(center, veinRadius, TYPE_BY_ORE[typeKey]);
    if (painted > 0) {
      placed[typeKey] += painted;
      veins[typeKey] += 1;
    }
  }

  // Guaranteed veins around the landing site, so the first day pays out.
  const rngNear = mulberry32(seed ^ 0x2f6e2b1);
  const nearTypes = ['iron', 'iron', 'iron', 'crystal', 'iron', 'iron', 'crystal', 'rare'];
  for (let i = 0; i < nearTypes.length; i += 1) {
    const key = nearTypes[i];
    const angle = (i / nearTypes.length) * Math.PI * 2 + (rngNear() - 0.5) * 0.5;
    const distance = 4.5 + rngNear() * 3;
    const center = {
      x: Math.cos(angle) * distance,
      y: (poleTop ?? radius) - 1.5 - rngNear() * 4,
      z: Math.sin(angle) * distance,
    };
    const reach = radius * 0.98;
    const length = Math.hypot(center.x, center.y, center.z) || 1;
    if (length > reach) {
      center.x *= reach / length;
      center.y *= reach / length;
      center.z *= reach / length;
    }
    field.paintSphere(center, 1.3 + rngNear() * 1.6, TYPE_BY_ORE[key]);
  }

  const counts = field.countOre();
  const padSurface = field.topAt(0, 0);
  const landing = { x: 0, y: padSurface ?? padTop - half + 1, z: 0 };
  const spawn = { x: 0, y: landing.y + 0.2, z: 5.4 };

  return {
    field,
    volume: field.countSolid(),
    ore: counts,
    veins,
    landing,
    spawn,
    seed,
  };
}
