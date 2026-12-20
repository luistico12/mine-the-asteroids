import * as THREE from 'three';

// Ore veins: spheres of ore spread over the whole asteroid, from the surface
// all the way down to the core. Ore gets rarer with depth: every metre deeper
// multiplies the chance of a vein by exp(-1 / DEPTH_SCALE), so shallow rock is
// rich and the deep layers only hold a few scattered veins.
const DEPTH_SCALE = 40;

export function createVeins({ surfaceRadius, dirFromTop, rnd, R, AST_CENTER, LANDER, ORE_TYPES }) {
  const veins = [];
  const oreKeys = Object.keys(ORE_TYPES);

  const addVein = (key, dir, r, depth) => {
    const type = ORE_TYPES[key];
    const sr = surfaceRadius(dir.x, dir.y, dir.z);
    const rc = Math.max(r * 0.25, sr - depth);
    const v = {
      id: veins.length, key, type, name: type.name,
      dx: dir.x, dy: dir.y, dz: dir.z,
      c: new THREE.Vector3(AST_CENTER.x + dir.x * rc, AST_CENTER.y + dir.y * rc, AST_CENTER.z + dir.z * rc),
      r, depth, surf: sr - R,
      wx: AST_CENTER.x + dir.x * sr, wy: AST_CENTER.y + dir.y * sr, wz: AST_CENTER.z + dir.z * sr,
      total: (4 / 3) * Math.PI * r * r * r, remaining: 0, markers: [], glow: null, phase: rnd() * 6.28,
    };
    v.remaining = v.total;
    veins.push(v);
    return v;
  };

  // True 3D distance between vein centres, so veins at different depths along
  // the same direction can coexist without overlapping.
  const nearVein = (dir, r, depth, extra) => {
    const sr = surfaceRadius(dir.x, dir.y, dir.z);
    const rc = Math.max(r * 0.25, sr - depth);
    const cx = AST_CENTER.x + dir.x * rc, cy = AST_CENTER.y + dir.y * rc, cz = AST_CENTER.z + dir.z * rc;
    for (const v of veins) {
      if (Math.hypot(cx - v.c.x, cy - v.c.y, cz - v.c.z) < v.r + r + extra) return true;
    }
    return false;
  };

  // A few shallow starter veins near the spawn so the first minutes have ore.
  const addVeinTop = (key, x, z, r, depth) => addVein(key, dirFromTop(x, z).clone(), r, depth);
  const starters = { eisen: 1, eis: 1, gold: 1 };
  addVeinTop('eisen', -2.6, 0.8, 2.2, 2.2 * 0.62);
  addVeinTop('eis', 3.4, 2.4, 2.4, 2.4 * 0.55);
  addVeinTop('gold', 0.6, 6.2, 1.8, 1.8 * 0.58);

  // Keep the flat pad around the lander free of ore veins.
  const inLanderPad = (dx, dy, dz) => {
    if (dy <= 0.02) return false;
    const k = R / dy;
    const lx = dx * k, lz = dz * k + LANDER.z;
    return Math.hypot(lx - LANDER.x, lz - LANDER.z) < LANDER.flatR + 2.4;
  };

  // Every ore type gets its own veins over the whole ball. Directions are
  // uniform on the sphere. The depth of every vein comes from a fixed target
  // density (amount of ore per cubic metre ∝ exp(-depth / DEPTH_SCALE)): the
  // depth is drawn from the inverse cumulative distribution of
  // (R - depth)² · exp(-depth / DEPTH_SCALE), stratified over each ore type's
  // veins. Shallow rock is dense; every metre deeper gets rarer, smoothly and
  // without random clumps.
  const density = (d) => {
    const rr = Math.max(0, R - d);
    return rr * rr * Math.exp(-d / DEPTH_SCALE);
  };
  const depthFor = (u, dMin, dMax) => {
    const N = 64;
    const ws = new Float64Array(N);
    const dd = (dMax - dMin) / N;
    let sum = 0;
    for (let s = 0; s < N; s++) { ws[s] = density(dMin + (s + 0.5) * dd); sum += ws[s]; }
    let target = Math.max(0, Math.min(0.999999, u)) * sum;
    let s = 0;
    while (s < N - 1 && target > ws[s]) { target -= ws[s]; s++; }
    const frac = ws[s] > 0 ? target / ws[s] : 0;
    return dMin + (s + frac) * dd;
  };
  oreKeys.forEach((key) => {
    const type = ORE_TYPES[key];
    const n = Math.max(0, type.count - (starters[key] || 0));
    const [lo, hiBand] = type.depth;
    let placed = 0;
    for (let i = 0; i < n; i++) {
      for (let tries = 0; tries < 250; tries++) {
        const y = 1 - 2 * rnd();
        const a = rnd() * Math.PI * 2;
        const rr = Math.sqrt(Math.max(0, 1 - y * y));
        const dx = Math.cos(a) * rr, dy = y, dz = Math.sin(a) * rr;
        if (inLanderPad(dx, dy, dz)) continue;
        const r = (type.rMin + rnd() * (type.rMax - type.rMin)) * 1.15;
        const dMin = Math.max(lo, r * 0.45);
        const dMax = Math.min(hiBand, R - r - 1.2);
        if (dMax <= dMin) continue;
        const u = (i + 0.15 + 0.7 * rnd()) / n;
        const depth = depthFor(u, dMin, dMax);
        if (nearVein(dx, dy, dz, r, depth, 0.6)) continue;
        addVein(key, new THREE.Vector3(dx, dy, dz), r, depth);
        placed++;
        break;
      }
    }
  });

  return veins;
}
