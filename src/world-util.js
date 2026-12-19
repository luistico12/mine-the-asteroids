import { LANDER_POS } from './lander.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------------------
// Local height of the asteroid surface above the sphere around the lander:
// rolling rock, impact craters and a flat pad for the lander. The curvature
// of the asteroid itself comes from the spherical mapping in terrain.js.
// ---------------------------------------------------------------------------
const CRATERS = [
  { x: 7.5, z: 9.5, r: 5.4, d: 1.9 },
  { x: -9.5, z: 4.0, r: 4.0, d: 1.35 },
  { x: 2.0, z: 19.0, r: 4.4, d: 1.4 },
  { x: -5.0, z: 13.5, r: 2.6, d: 0.8 },
  { x: 13.0, z: 1.5, r: 3.0, d: 0.95 },
  { x: -13.0, z: -1.5, r: 3.2, d: 1.0 },
  { x: 9.0, z: -4.0, r: 2.2, d: 0.6 },
];

export function terrainHeight(x, z) {
  let h = 0.48 * Math.sin(x * 0.19 + 0.5) * Math.cos(z * 0.17)
    + 0.3 * Math.sin(x * 0.41 + 1.3) * Math.sin(z * 0.33 + 0.4)
    + 0.15 * Math.sin(x * 0.85) * Math.cos(z * 0.79 + 2.0);
  for (const c of CRATERS) {
    const dx = x - c.x, dz = z - c.z;
    const dr = Math.hypot(dx, dz) / c.r;
    if (dr < 1.6) {
      const bowl = dr < 1 ? -c.d * Math.pow(1 - dr * dr, 1.4) : 0;
      const rim = c.d * 0.36 * Math.exp(-Math.pow((dr - 1.02) / 0.2, 2));
      h += bowl + rim;
    }
  }
  h += 1.5 * Math.exp(-(Math.pow(x - 15, 2) + Math.pow(z - 14, 2)) / 34)
    + 1.2 * Math.exp(-(Math.pow(x + 15, 2) + Math.pow(z - 15, 2)) / 30);
  const drL = Math.hypot(x - LANDER_POS.x, z - LANDER_POS.z);
  h *= smoothstep(5.0, 11.5, drL);
  return h;
}

export const raySphere = (o, d, s) => {
  const ox = o.x - s.x, oy = o.y - s.y, oz = o.z - s.z;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const c = ox * ox + oy * oy + oz * oz - s.r * s.r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : null;
};

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const rayBox = (o, d, b) => {
  let tmin = 0, tmax = Infinity, t1, t2, tt;
  if (Math.abs(d.x) < 1e-8) { if (o.x < b.minX || o.x > b.maxX) return null; }
  else {
    t1 = (b.minX - o.x) / d.x; t2 = (b.maxX - o.x) / d.x;
    if (t1 > t2) { tt = t1; t1 = t2; t2 = tt; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (Math.abs(d.y) < 1e-8) { if (o.y < b.minY || o.y > b.maxY) return null; }
  else {
    t1 = (b.minY - o.y) / d.y; t2 = (b.maxY - o.y) / d.y;
    if (t1 > t2) { tt = t1; t1 = t2; t2 = tt; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (Math.abs(d.z) < 1e-8) { if (o.z < b.minZ || o.z > b.maxZ) return null; }
  else {
    t1 = (b.minZ - o.z) / d.z; t2 = (b.maxZ - o.z) / d.z;
    if (t1 > t2) { tt = t1; t1 = t2; t2 = tt; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return tmin;
};
