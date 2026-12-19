import * as THREE from 'three';

// Ore veins: spheres of ore spread over the whole asteroid surface.
export function createVeins({ surfaceRadius, dirFromTop, rnd, R, AST_CENTER, LANDER, ORE_TYPES }) {
  const veins = [];
  const oreKeys = Object.keys(ORE_TYPES);

  const addVein = (key, dir, r, depth) => {
    const type = ORE_TYPES[key];
    const sr = surfaceRadius(dir.x, dir.y, dir.z);
    const rc = sr - depth;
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

  const nearVein = (dir, r, extra) => {
    const sr = surfaceRadius(dir.x, dir.y, dir.z);
    const px = AST_CENTER.x + dir.x * sr, py = AST_CENTER.y + dir.y * sr, pz = AST_CENTER.z + dir.z * sr;
    for (const v of veins) {
      if (Math.hypot(px - v.wx, py - v.wy, pz - v.wz) < v.r + r + extra) return true;
    }
    return false;
  };

  // Vein centre depth below the surface in metres. Cheap ore sits in shallow
  // outcrops; valuable crystals appear only in deeper rock layers.
  const rollDepth = (type, r) => {
    const [lo, hi] = type.depth;
    const d = lo + rnd() * (hi - lo);
    return Math.min(hi, Math.max(d, r * 0.45));
  };

  // A few shallow starter veins near the spawn so the first minutes have ore.
  const addVeinTop = (key, x, z, r, depth) => addVein(key, dirFromTop(x, z).clone(), r, depth);
  const starters = { eisen: 1, eis: 1, gold: 1 };
  addVeinTop('eisen', -2.6, 0.8, 2.2, 2.2 * 0.62);
  addVeinTop('eis', 3.4, 2.4, 2.4, 2.4 * 0.55);
  addVeinTop('gold', 0.6, 6.2, 1.8, 1.8 * 0.58);

  // Shuffled bag of all remaining veins: valuable ores get fewer veins.
  const bag = [];
  for (const key of oreKeys) {
    const n = Math.max(0, ORE_TYPES[key].count - (starters[key] || 0));
    for (let i = 0; i < n; i++) bag.push(key);
  }
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = bag[i]; bag[i] = bag[j]; bag[j] = t;
  }

  // Keep the flat pad around the lander free of ore veins.
  const inLanderPad = (dx, dy, dz) => {
    if (dy <= 0.02) return false;
    const k = R / dy;
    const lx = dx * k, lz = dz * k + LANDER.z;
    return Math.hypot(lx - LANDER.x, lz - LANDER.z) < LANDER.flatR + 2.4;
  };

  // Scatter the veins evenly over the whole sphere surface (all six faces)
  // along a golden-angle spiral with a little jitter, so every side of the
  // asteroid gets veins and single veins stay distinct.
  const _vdir = new THREE.Vector3();
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  const N = bag.length;
  for (let bi = 0; bi < N; bi++) {
    const key = bag[bi];
    const type = ORE_TYPES[key];
    const y0 = 1 - (bi + 0.5) * 2 / N;
    const a0 = bi * GOLDEN;
    for (let tries = 0; tries < 200; tries++) {
      const r = (type.rMin + rnd() * (type.rMax - type.rMin)) * 1.15;
      const y = Math.max(-0.98, Math.min(0.98, y0 + (rnd() - 0.5) * 0.055));
      const a = a0 + (rnd() - 0.5) * 0.42;
      const rr = Math.sqrt(Math.max(0, 1 - y * y));
      _vdir.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
      if (inLanderPad(_vdir.x, _vdir.y, _vdir.z)) continue;
      if (nearVein(_vdir, r, 1.6)) continue;
      addVein(key, _vdir.clone(), r, rollDepth(type, r));
      break;
    }
  }

  return veins;
}
