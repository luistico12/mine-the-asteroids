import * as THREE from 'three';
import { createVeins } from './terrain-veins.js';
import { buildOreMarkers } from './terrain-markers.js';
import { makeRaycast, makeShipTarget } from './terrain-queries.js';

// ---------------------------------------------------------------------------
// Spherical, editable asteroid. The rock is a box-projected sphere around
// AST_CENTER with six face grids: a high-resolution top face (the old dig
// field around the lander, same local x/z coordinates) and five coarser faces
// that wrap the rest of the body, so the miner can walk all the way around.
// ---------------------------------------------------------------------------
export const DIG = { x0: -40, x1: 40, z0: -40, z1: 40, cs: 0.8, maxDepth: 14 };
export const LANDER = { x: 0, z: -13, flatR: 5.6 };
export const ASTEROID_R = 58;
export const ORE_UNITS_PER_M3 = 1.1;
export const ROCK_UNITS_PER_M3 = 0.75;
export const AST_CENTER = new THREE.Vector3(0, -ASTEROID_R, LANDER.z);

// `count` is the number of veins of that ore on the whole asteroid, `depth` is
// the band (in metres below the surface) where the vein centre may sit.
export const ORE_TYPES = {
  eis: { key: 'eis', name: 'Raumeis', tint: [1.05, 1.5, 1.95], spark: 0xbfe9ff, chunk: 0xa8d8f0, emissive: 0x2f8fd0, glow: 0x7fd0ff, count: 15, depth: [1.0, 3.2], rMin: 1.9, rMax: 3.0, shape: 'crystal' },
  eisen: { key: 'eisen', name: 'Meteoreisen', tint: [1.62, 0.98, 0.72], spark: 0xffb070, chunk: 0xb07850, emissive: 0x6a3418, glow: 0xff9a5a, count: 14, depth: [1.0, 3.6], rMin: 1.8, rMax: 2.9, shape: 'nugget' },
  gold: { key: 'gold', name: 'Sternengold', tint: [2.1, 1.55, 0.34], spark: 0xffd24a, chunk: 0xf7b52a, emissive: 0x8a5200, glow: 0xffc23a, count: 8, depth: [1.8, 5.2], rMin: 1.5, rMax: 2.4, shape: 'nugget' },
  kryo: { key: 'kryo', name: 'Raumkristall', tint: [1.45, 0.86, 2.6], spark: 0xc9a8ff, chunk: 0xb98cff, emissive: 0x5a2fd0, glow: 0xb98cff, count: 5, depth: [5.8, 7.8], rMin: 1.3, rMax: 2.1, shape: 'crystal' },
  plasmit: { key: 'plasmit', name: 'Plasmit', tint: [2.3, 0.95, 0.34], spark: 0xffa040, chunk: 0xff8a3c, emissive: 0xb03a00, glow: 0xff7a30, count: 2, depth: [10.0, 11.6], rMin: 1.2, rMax: 1.9, shape: 'crystal' },
  kobalt: { key: 'kobalt', name: 'Kobaltblau', tint: [0.72, 1.15, 2.2], spark: 0x8fc4ff, chunk: 0x4f8cf0, emissive: 0x1a3fa8, glow: 0x5fa8ff, count: 12, depth: [1.2, 4.4], rMin: 1.7, rMax: 2.8, shape: 'nugget' },
  amethyst: { key: 'amethyst', name: 'Amethyst', tint: [1.55, 0.72, 2.3], spark: 0xe0b0ff, chunk: 0xb65cff, emissive: 0x5a1fb0, glow: 0xc070ff, count: 6, depth: [2.6, 6.2], rMin: 1.3, rMax: 2.1, shape: 'crystal' },
  smaragd: { key: 'smaragd', name: 'Sternensmaragd', tint: [0.62, 2.05, 1.12], spark: 0x9dffc4, chunk: 0x3fd882, emissive: 0x0e7a3c, glow: 0x4fe08a, count: 4, depth: [7.2, 9.0], rMin: 1.3, rMax: 2.1, shape: 'crystal' },
  rubin: { key: 'rubin', name: 'Rubin', tint: [2.25, 0.62, 0.82], spark: 0xff9db0, chunk: 0xff4d6a, emissive: 0x9a1030, glow: 0xff5878, count: 3, depth: [8.6, 10.2], rMin: 1.2, rMax: 1.9, shape: 'crystal' },
};

const R = ASTEROID_R;
const CS = DIG.cs;
const TOP_W0 = DIG.z0 - LANDER.z;
const TOP_W1 = DIG.z1 - LANDER.z;
const UP = new THREE.Vector3(0, 1, 0);

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Only the small flat pad around the lander is protected; the whole rest of
// the asteroid surface can be mined freely.
export function isProtected(x, z) {
  const dx = x - LANDER.x, dz = z - LANDER.z;
  return dx * dx + dz * dz < LANDER.flatR * LANDER.flatR;
}

// --- Top-face coordinate helpers (local x/z around the lander) --------------
const _h = new THREE.Vector3();

export function dirFromTop(x, z, out = _h) {
  const w = z - LANDER.z;
  const l = Math.hypot(x, R, w) || 1;
  return out.set(x / l, R / l, w / l);
}

export function topWorld(x, z, hval, out = new THREE.Vector3()) {
  dirFromTop(x, z, _h);
  return out.copy(AST_CENTER).addScaledVector(_h, R + hval);
}

export function topCoords(p) {
  const dx = p.x - AST_CENTER.x, dy = p.y - AST_CENTER.y, dz = p.z - AST_CENTER.z;
  if (dy <= 0.02) return null;
  const k = R / dy;
  const x = dx * k, z = dz * k + LANDER.z;
  if (x < DIG.x0 || x > DIG.x1 || z < DIG.z0 || z > DIG.z1) return null;
  return { x, z };
}

export function createTerrain(ctx) {
  const { T, cloneTex, scene, terrainHeight } = ctx;
  const fx = ctx.fxGroup || scene; // ore markers + glow sprites (cloned for the station vista)
  const maxDepth = DIG.maxDepth;

  const mat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.ground.map, 1, 1),
    normalMap: cloneTex(T.ground.normalMap, 1, 1),
    normalScale: new THREE.Vector2(1.6, 1.6),
    vertexColors: true,
    roughness: 0.96, metalness: 0.02,
  });

  // Smooth procedural rock for the five faces outside the dig field.
  const proc = (x, y, z) => 1.9 * Math.sin(x * 6.3 + 0.8) * Math.cos(y * 5.1 + 0.4) * Math.sin(z * 5.9 + 1.3)
    + 1.0 * Math.sin(x * 12.7 + z * 10.3 + 2.1)
    + 0.55 * Math.cos(y * 16.3 + x * 8.9 + 0.6);

  const outerHeight = (x, y, z) => {
    if (y > 0.02) {
      const k = R / y;
      const lx = x * k, lz = z * k + LANDER.z;
      const ex = Math.max(0, Math.abs(lx) - 40), ez = Math.max(0, Math.abs(lz) - 40);
      const dOut = Math.hypot(ex, ez);
      if (dOut < 9) {
        const t = smoothstep(0, 9, dOut);
        return terrainHeight(clamp(lx, -40, 40), clamp(lz, -40, 40)) * (1 - t) + proc(x, y, z) * t;
      }
    }
    return proc(x, y, z);
  };

  // -------------------------------------------------------------------------
  // Faces
  // -------------------------------------------------------------------------
  const U0 = DIG.x0, U1 = DIG.x1, V0 = TOP_W0, V1 = TOP_W1;
  const DEFS = [
    { id: 'top', top: true, u0: U0, u1: U1, v0: V0, v1: V1, n: 100 },
    { id: 'px', u0: V0, u1: V1, v0: -R, v1: R, n: 128 },
    { id: 'nx', u0: V0, u1: V1, v0: -R, v1: R, n: 128 },
    { id: 'pz', u0: U0, u1: U1, v0: -R, v1: R, n: 128 },
    { id: 'nz', u0: U0, u1: U1, v0: -R, v1: R, n: 192 },
    { id: 'ny', u0: U0, u1: U1, v0: V0, v1: V1, n: 96 },
  ];
  const faceById = {};
  const faces = [];

  const dirOf = (f, u, v, out) => {
    let x, y, z;
    switch (f.id) {
      case 'top': x = u; y = R; z = v; break;
      case 'ny': x = u; y = -R; z = v; break;
      case 'px': x = U1; y = v; z = u; break;
      case 'nx': x = U0; y = v; z = u; break;
      case 'pz': x = u; y = v; z = V1; break;
      default: x = u; y = v; z = V0; break; // nz
    }
    const l = Math.hypot(x, y, z) || 1;
    return out.set(x / l, y / l, z / l);
  };

  // Unfolded cube-net UVs: the rock texture continues across every face edge.
  const uvOf = (f, u, v, out) => {
    switch (f.id) {
      case 'top': out[0] = u; out[1] = v + LANDER.z; break;
      case 'px': out[0] = U1 + R - v; out[1] = u + LANDER.z; break;
      case 'nx': out[0] = -(Math.abs(U0) + R - v); out[1] = u + LANDER.z; break;
      case 'pz': out[0] = u; out[1] = U1 + R - v; break;
      case 'nz': out[0] = u; out[1] = -(Math.abs(U0) + R - v); break;
      default: out[0] = 2 * U1 + 2 * R - u; out[1] = v + LANDER.z; break; // ny
    }
    out[0] /= 11.8; out[1] /= 11.8;
  };

  const solidTri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    const num = Math.abs(ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx));
    const den = 1 + (ax * bx + ay * by + az * bz) + (bx * cx + by * cy + bz * cz) + (cx * ax + cy * ay + cz * az);
    return 2 * Math.atan2(num, den);
  };

  for (const def of DEFS) {
    const f = {
      id: def.id, top: !!def.top,
      u0: def.u0, v0: def.v0, na: def.n, nb: def.n,
      du: (def.u1 - def.u0) / def.n, dv: (def.v1 - def.v0) / def.n,
    };
    const vx = f.na + 1, vz = f.nb + 1, count = vx * vz;
    f.vx = vx; f.count = count;
    f.h = new Float32Array(count);
    f.orig = new Float32Array(count);
    f.dirs = new Float32Array(count * 3);
    f.pos = new Float32Array(count * 3);
    f.nor = new Float32Array(count * 3);
    f.col = new Float32Array(count * 3);
    f.uv = new Float32Array(count * 2);
    f.baseArea = new Float32Array(count);
    f.dMinI = f.na; f.dMaxI = 0; f.dMinJ = f.nb; f.dMaxJ = 0;
    const uv2 = [0, 0];
    for (let j = 0; j < vz; j++) {
      for (let i = 0; i < vx; i++) {
        const k = j * vx + i;
        const u = f.u0 + i * f.du, v = f.v0 + j * f.dv;
        dirOf(f, u, v, _h);
        f.dirs[k * 3] = _h.x; f.dirs[k * 3 + 1] = _h.y; f.dirs[k * 3 + 2] = _h.z;
        const baseH = f.top ? terrainHeight(u, v + LANDER.z) : outerHeight(_h.x, _h.y, _h.z);
        f.h[k] = baseH; f.orig[k] = baseH;
        f.pos[k * 3] = AST_CENTER.x + _h.x * (R + baseH);
        f.pos[k * 3 + 1] = AST_CENTER.y + _h.y * (R + baseH);
        f.pos[k * 3 + 2] = AST_CENTER.z + _h.z * (R + baseH);
        uvOf(f, u, v, uv2);
        f.uv[k * 2] = uv2[0]; f.uv[k * 2 + 1] = uv2[1];
        f.col[k * 3] = 1; f.col[k * 3 + 1] = 1; f.col[k * 3 + 2] = 1;
      }
    }
    // cell area at radius R for every vertex
    for (let j = 0; j < vz; j++) {
      for (let i = 0; i < vx; i++) {
        const ci = Math.min(i, f.na - 1), cj = Math.min(j, f.nb - 1);
        const i00 = (cj * vx + ci) * 3, i10 = (cj * vx + ci + 1) * 3;
        const i11 = ((cj + 1) * vx + ci + 1) * 3, i01 = ((cj + 1) * vx + ci) * 3;
        const d = f.dirs;
        const om = solidTri(d[i00], d[i00 + 1], d[i00 + 2], d[i10], d[i10 + 1], d[i10 + 2], d[i11], d[i11 + 1], d[i11 + 2])
          + solidTri(d[i00], d[i00 + 1], d[i00 + 2], d[i11], d[i11 + 1], d[i11 + 2], d[i01], d[i01 + 1], d[i01 + 2]);
        f.baseArea[j * vx + i] = R * R * om;
      }
    }
    // Smallest world spacing between neighbouring vertices at the deepest
    // allowed dig: safe search range (in cells) for the circular dig footprint.
    let sU = Infinity, sV = Infinity;
    for (let j = 0; j < vz; j++) {
      for (let i = 0; i < vx; i++) {
        const k = j * vx + i;
        if (i < f.na) sU = Math.min(sU, Math.hypot(f.dirs[(k + 1) * 3] - f.dirs[k * 3], f.dirs[(k + 1) * 3 + 1] - f.dirs[k * 3 + 1], f.dirs[(k + 1) * 3 + 2] - f.dirs[k * 3 + 2]));
        if (j < f.nb) sV = Math.min(sV, Math.hypot(f.dirs[(k + vx) * 3] - f.dirs[k * 3], f.dirs[(k + vx) * 3 + 1] - f.dirs[k * 3 + 1], f.dirs[(k + vx) * 3 + 2] - f.dirs[k * 3 + 2]));
      }
    }
    f.stepU = Math.max(0.02, sU * (R - maxDepth));
    f.stepV = Math.max(0.02, sV * (R - maxDepth));
    // indices (winding checked against the outward direction)
    const index = new Uint32Array(f.na * f.nb * 6);
    let ii = 0;
    for (let j = 0; j < f.nb; j++) {
      for (let i = 0; i < f.na; i++) {
        const a = j * vx + i, b = a + 1, c = a + vx, d = c + 1;
        const ax = f.pos[a * 3], ay = f.pos[a * 3 + 1], az = f.pos[a * 3 + 2];
        const e1x = f.pos[b * 3] - ax, e1y = f.pos[b * 3 + 1] - ay, e1z = f.pos[b * 3 + 2] - az;
        const e2x = f.pos[c * 3] - ax, e2y = f.pos[c * 3 + 1] - ay, e2z = f.pos[c * 3 + 2] - az;
        const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
        const out = nx * f.dirs[a * 3] + ny * f.dirs[a * 3 + 1] + nz * f.dirs[a * 3 + 2] >= 0;
        if (out) { index[ii++] = a; index[ii++] = b; index[ii++] = c; index[ii++] = b; index[ii++] = d; index[ii++] = c; }
        else { index[ii++] = a; index[ii++] = c; index[ii++] = b; index[ii++] = b; index[ii++] = c; index[ii++] = d; }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(f.pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(f.nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(f.col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(f.uv, 2));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    f.geo = geo; f.mesh = mesh;
    f.posAttr = geo.attributes.position;
    f.norAttr = geo.attributes.normal;
    f.colAttr = geo.attributes.color;
    faceById[f.id] = f;
    faces.push(f);
  }
  const topFace = faceById.top;

  // -------------------------------------------------------------------------
  // Direction lookup, face sampling and surface radius
  // -------------------------------------------------------------------------
  const sampleFace = (f, u, v) => {
    const fu = clamp((u - f.u0) / f.du, 0, f.na - 1e-6);
    const fv = clamp((v - f.v0) / f.dv, 0, f.nb - 1e-6);
    const i = Math.floor(fu), j = Math.floor(fv);
    const tu = fu - i, tv = fv - j;
    const k = j * f.vx + i;
    const h00 = f.h[k], h10 = f.h[k + 1], h01 = f.h[k + f.vx], h11 = f.h[k + f.vx + 1];
    return (h00 * (1 - tu) + h10 * tu) * (1 - tv) + (h01 * (1 - tu) + h11 * tu) * tv;
  };

  // Which face does a direction from the asteroid centre hit? (box selection)
  const faceForDir = (dx, dy, dz) => {
    let best = Infinity, id = 'top';
    if (dx > 0) { const t = U1 / dx; if (t < best) { best = t; id = 'px'; } }
    else if (dx < 0) { const t = U0 / dx; if (t < best) { best = t; id = 'nx'; } }
    if (dy > 0) { const t = R / dy; if (t < best) { best = t; id = 'top'; } }
    else if (dy < 0) { const t = -R / dy; if (t < best) { best = t; id = 'ny'; } }
    if (dz > 0) { const t = V1 / dz; if (t < best) { best = t; id = 'pz'; } }
    else if (dz < 0) { const t = V0 / dz; if (t < best) { best = t; id = 'nz'; } }
    const c = best;
    const f = faceById[id];
    if (id === 'top' || id === 'ny') return { face: f, u: dx * c, v: dz * c };
    if (id === 'px' || id === 'nx') return { face: f, u: dz * c, v: dy * c };
    return { face: f, u: dx * c, v: dy * c };
  };

  // Distance from the asteroid centre to the surface along a unit direction.
  const surfaceRadius = (dx, dy, dz) => {
    const loc = faceForDir(dx, dy, dz);
    return R + sampleFace(loc.face, loc.u, loc.v);
  };
  const sampleFaceOrig = (f, u, v) => {
    const fu = clamp((u - f.u0) / f.du, 0, f.na - 1e-6);
    const fv = clamp((v - f.v0) / f.dv, 0, f.nb - 1e-6);
    const i = Math.floor(fu), j = Math.floor(fv);
    const tu = fu - i, tv = fv - j;
    const k = j * f.vx + i;
    const h00 = f.orig[k], h10 = f.orig[k + 1], h01 = f.orig[k + f.vx], h11 = f.orig[k + f.vx + 1];
    return (h00 * (1 - tu) + h10 * tu) * (1 - tv) + (h01 * (1 - tu) + h11 * tu) * tv;
  };
  // Distance from the centre to the untouched surface along a unit direction.
  const origRadius = (dx, dy, dz) => {
    const loc = faceForDir(dx, dy, dz);
    return R + sampleFaceOrig(loc.face, loc.u, loc.v);
  };

  // Direction projected into a face's parameter space. Also works across face
  // seams: the neighbouring face returns the cell just beyond its shared edge.
  const faceParam = (f, dx, dy, dz) => {
    let c;
    switch (f.id) {
      case 'top': if (dy <= 1e-6) return null; c = R / dy; return [dx * c, dz * c];
      case 'ny': if (dy >= -1e-6) return null; c = -R / dy; return [dx * c, dz * c];
      case 'px': if (dx <= 1e-6) return null; c = U1 / dx; return [dz * c, dy * c];
      case 'nx': if (dx >= -1e-6) return null; c = U0 / dx; return [dz * c, dy * c];
      case 'pz': if (dz <= 1e-6) return null; c = V1 / dz; return [dx * c, dy * c];
      default: if (dz >= -1e-6) return null; c = V0 / dz; return [dx * c, dy * c];
    }
  };

  // Real surface normal at a world point (finite differences on the height grid).
  const _snA = new THREE.Vector3(), _snB = new THREE.Vector3(), _snP = new THREE.Vector3();
  const surfaceNormalAt = (p, out = new THREE.Vector3()) => {
    _snP.copy(p).sub(AST_CENTER);
    const r = _snP.length() || 1;
    const nx = _snP.x / r, ny = _snP.y / r, nz = _snP.z / r;
    _snA.set(0, 1, 0); if (Math.abs(ny) > 0.9) _snA.set(1, 0, 0);
    _snA.cross(_snP.set(nx, ny, nz)).normalize();
    _snB.crossVectors(_snP, _snA).normalize();
    const eps = 0.35;
    const hAt = (du, dv) => {
      const dx = nx + _snA.x * du + _snB.x * dv, dy = ny + _snA.y * du + _snB.y * dv, dz = nz + _snA.z * du + _snB.z * dv;
      const l = Math.hypot(dx, dy, dz) || 1;
      return surfaceRadius(dx / l, dy / l, dz / l);
    };
    const h0 = hAt(0, 0);
    const dA = (hAt(eps, 0) - hAt(-eps, 0)) / (2 * eps);
    const dB = (hAt(0, eps) - hAt(0, -eps)) / (2 * eps);
    out.set(nx, ny, nz).addScaledVector(_snA, -dA / Math.max(1, h0)).addScaledVector(_snB, -dB / Math.max(1, h0)).normalize();
    return out;
  };

  // -------------------------------------------------------------------------
  // Ore veins: spheres of ore spread over the whole asteroid surface
  // -------------------------------------------------------------------------
  const rnd = makeRng(77123);
  const veins = createVeins({ surfaceRadius, dirFromTop, rnd, R, AST_CENTER, LANDER, ORE_TYPES });

  const oreAtPoint = (p) => {
    let best = null, bestD = Infinity;
    for (const v of veins) {
      if (v.remaining <= 0.01) continue;
      const dx = p.x - v.c.x, dy = p.y - v.c.y, dz = p.z - v.c.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < v.r * v.r && d2 < bestD) { bestD = d2; best = v; }
    }
    return best;
  };

  // Removed ore volume for a radial shell [R+newH, R+oldH] along unit dir s with area A.
  const oreRemovedAt = (sx, sy, sz, area, newH, oldH, out) => {
    const loR = R + newH, hiR = R + oldH;
    let oreVol = 0;
    for (const v of veins) {
      if (v.remaining <= 0.01) continue;
      const crx = v.c.x - AST_CENTER.x, cry = v.c.y - AST_CENTER.y, crz = v.c.z - AST_CENTER.z;
      const proj = crx * sx + cry * sy + crz * sz;
      const perp2 = crx * crx + cry * cry + crz * crz - proj * proj;
      if (perp2 >= v.r * v.r) continue;
      const half = Math.sqrt(v.r * v.r - perp2);
      const lo = Math.max(loR, proj - half), hi = Math.min(hiR, proj + half);
      if (hi <= lo) continue;
      const vol = (hi - lo) * area;
      out[v.key] = (out[v.key] || 0) + vol;
      oreVol += vol;
      v.remaining = Math.max(0, v.remaining - vol);
    }
    return oreVol;
  };

  // -------------------------------------------------------------------------
  // Vertex updates: positions, normals, ore colours on every face
  // -------------------------------------------------------------------------
  const updatePos = (f, k) => {
    const rr = R + f.h[k];
    f.pos[k * 3] = AST_CENTER.x + f.dirs[k * 3] * rr;
    f.pos[k * 3 + 1] = AST_CENTER.y + f.dirs[k * 3 + 1] * rr;
    f.pos[k * 3 + 2] = AST_CENTER.z + f.dirs[k * 3 + 2] * rr;
  };

  const _cp = new THREE.Vector3();
  const updateColor = (f, i, j) => {
    const k = j * f.vx + i;
    const dep = Math.max(0, f.orig[k] - f.h[k]);
    const shade = 1 - 0.55 * Math.min(1, dep / maxDepth);
    const rr = R + f.h[k];
    const dx = f.dirs[k * 3], dy = f.dirs[k * 3 + 1], dz = f.dirs[k * 3 + 2];
    _cp.set(AST_CENTER.x + dx * rr, AST_CENTER.y + dy * rr, AST_CENTER.z + dz * rr);
    const v = oreAtPoint(_cp);
    if (v) {
      const t = v.type.tint;
      f.col[k * 3] = t[0] * shade; f.col[k * 3 + 1] = t[1] * shade; f.col[k * 3 + 2] = t[2] * shade;
    } else if (f.top) {
      f.col[k * 3] = shade; f.col[k * 3 + 1] = shade; f.col[k * 3 + 2] = shade;
    } else {
      const s = (0.9 + 0.1 * (0.5 + 0.5 * Math.sin(dx * 13 + dy * 9 + dz * 15))) * shade;
      f.col[k * 3] = s; f.col[k * 3 + 1] = s * 0.985; f.col[k * 3 + 2] = s * 0.955;
    }
  };

  const updateNormalsRect = (f, i0, i1, j0, j1) => {
    const vx = f.vx, na = f.na, nb = f.nb, p = f.pos, d = f.dirs, n = f.nor;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * vx + i;
        const ia = Math.max(i - 1, 0), ib = Math.min(i + 1, na);
        const ja = Math.max(j - 1, 0), jb = Math.min(j + 1, nb);
        const a0 = (j * vx + ia) * 3, a1 = (j * vx + ib) * 3;
        const b0 = (ja * vx + i) * 3, b1 = (jb * vx + i) * 3;
        const ax = p[a1] - p[a0], ay = p[a1 + 1] - p[a0 + 1], az = p[a1 + 2] - p[a0 + 2];
        const bx = p[b1] - p[b0], by = p[b1 + 1] - p[b0 + 1], bz = p[b1 + 2] - p[b0 + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        if (nx * d[k * 3] + ny * d[k * 3 + 1] + nz * d[k * 3 + 2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = Math.hypot(nx, ny, nz) || 1;
        n[k * 3] = nx / l; n[k * 3 + 1] = ny / l; n[k * 3 + 2] = nz / l;
      }
    }
  };

  // initial colours (ore tint) + normals
  for (const f of faces) {
    for (let j = 0; j <= f.nb; j++) for (let i = 0; i <= f.na; i++) updateColor(f, i, j);
    updateNormalsRect(f, 0, f.na, 0, f.nb);
    f.norAttr.needsUpdate = true; f.colAttr.needsUpdate = true;
  }

  const flushDirty = (f) => {
    if (f.dMinI > f.dMaxI) return;
    const i0 = Math.max(0, f.dMinI - 1), i1 = Math.min(f.na, f.dMaxI + 1);
    const j0 = Math.max(0, f.dMinJ - 1), j1 = Math.min(f.nb, f.dMaxJ + 1);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * f.vx + i;
        updatePos(f, k);
        updateColor(f, i, j);
      }
    }
    updateNormalsRect(f, i0, i1, j0, j1);
    f.posAttr.needsUpdate = true; f.norAttr.needsUpdate = true; f.colAttr.needsUpdate = true;
    f.dMinI = f.na; f.dMaxI = 0; f.dMinJ = f.nb; f.dMaxJ = 0;
  };

  // -------------------------------------------------------------------------
  // Surface markers + glow for shallow veins
  // -------------------------------------------------------------------------
  const markers = buildOreMarkers({ T, cloneTex, fx, veins, rnd, surfaceRadius, R, AST_CENTER, ORE_TYPES, UP });

  // -------------------------------------------------------------------------
  // Height query + digging
  // -------------------------------------------------------------------------
  const heightAt = (x, z) => {
    if (x < DIG.x0 || x > DIG.x1 || z < DIG.z0 || z > DIG.z1) return terrainHeight(x, z);
    const fx = (x - DIG.x0) / CS, fz = (z - DIG.z0) / CS;
    const f = topFace;
    const i = Math.min(f.na - 1, Math.floor(fx)), j = Math.min(f.nb - 1, Math.floor(fz));
    const tx = fx - i, tz = fz - j;
    const k = j * f.vx + i;
    const h00 = f.h[k], h10 = f.h[k + 1], h01 = f.h[k + f.vx], h11 = f.h[k + f.vx + 1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  };

  // Distance from the asteroid centre to the surface below a world point.
  const radiusAt = (p) => {
    _h.set(p.x - AST_CENTER.x, p.y - AST_CENTER.y, p.z - AST_CENTER.z);
    const l = _h.length() || 1;
    return surfaceRadius(_h.x / l, _h.y / l, _h.z / l);
  };

  // Digging removes exactly what lies inside the target circle on the rock: a
  // column extruded along the circle's normal (the surface normal at the hit
  // point, same as the target ring). The inner part of the circle sinks at
  // full speed and the rim fades out, so the hole matches the visible circle
  // and keeps going down. DIG_FILL keeps the removed volume per second equal
  // to the old spherical falloff (0.4 / 0.8843).
  const DIG_EDGE = 0.88, DIG_FILL = 0.452;
  const _digN = new THREE.Vector3();
  const dig = (point, dt, power, radius) => {
    const px = point.x - AST_CENTER.x, py = point.y - AST_CENTER.y, pz = point.z - AST_CENTER.z;
    const pl = Math.hypot(px, py, pz) || 1;
    const hx = px / pl, hy = py / pl, hz = pz / pl;
    surfaceNormalAt(point, _digN);
    const nX = _digN.x, nY = _digN.y, nZ = _digN.z;
    const rad2 = radius * radius, edge = radius * DIG_EDGE, rim = Math.max(1e-4, radius - edge);
    const bound = radius * 1.5 + 0.5;
    let dugM3 = 0, oreVol = 0;
    const ore = {};
    let touched = false;
    for (const f of faces) {
      const pr = faceParam(f, hx, hy, hz);
      if (!pr) continue;
      const ci = Math.floor((pr[0] - f.u0) / f.du), cj = Math.floor((pr[1] - f.v0) / f.dv);
      const ru = Math.ceil(bound / f.stepU) + 2, rv = Math.ceil(bound / f.stepV) + 2;
      const i0 = Math.max(0, ci - ru), i1 = Math.min(f.na, ci + ru);
      const j0 = Math.max(0, cj - rv), j1 = Math.min(f.nb, cj + rv);
      const vx = f.vx, coarse = !f.top, dirs = f.dirs;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const k = j * vx + i;
          if (f.top && isProtected(f.u0 + i * f.du, f.v0 + j * f.dv + LANDER.z)) continue;
          const oldH = f.h[k];
          const minH = f.orig[k] - maxDepth;
          if (oldH <= minH + 1e-4) continue;
          const rr = R + oldH;
          const dx = AST_CENTER.x + dirs[k * 3] * rr - point.x;
          const dy = AST_CENTER.y + dirs[k * 3 + 1] * rr - point.y;
          const dz = AST_CENTER.z + dirs[k * 3 + 2] * rr - point.z;
          // Only the offset across the circle normal counts: the column below
          // the circle is dug too, so aiming down keeps sinking the hole.
          const along = dx * nX + dy * nY + dz * nZ;
          const tx = dx - nX * along, ty = dy - nY * along, tz = dz - nZ * along;
          const td2 = tx * tx + ty * ty + tz * tz;
          if (td2 >= rad2) continue;
          let w = 1;
          const td = Math.sqrt(td2);
          if (td > edge) { const s = (td - edge) / rim; w = 1 - s * s * (3 - 2 * s); }
          const drop = power * dt * DIG_FILL * w;
          if (drop <= 0) continue;
          const newH = Math.max(minH, oldH - drop);
          if (newH >= oldH) continue;
          const midH = (oldH + newH) * 0.5;
          const area = f.baseArea[k] * Math.pow((R + midH) / R, 2);
          let sx = dirs[k * 3], sy = dirs[k * 3 + 1], sz = dirs[k * 3 + 2];
          if (coarse) {
            const ka = Math.min(j, f.nb - 1) * vx + Math.min(i, f.na - 1);
            const kb = ka + 1, kc = ka + vx, kd = kc + 1;
            sx = dirs[ka * 3] + dirs[kb * 3] + dirs[kc * 3] + dirs[kd * 3];
            sy = dirs[ka * 3 + 1] + dirs[kb * 3 + 1] + dirs[kc * 3 + 1] + dirs[kd * 3 + 1];
            sz = dirs[ka * 3 + 2] + dirs[kb * 3 + 2] + dirs[kc * 3 + 2] + dirs[kd * 3 + 2];
            const sl = Math.hypot(sx, sy, sz) || 1;
            sx /= sl; sy /= sl; sz /= sl;
            // Sample the cell centre and its four corners so ore that sits in a
            // corner of a coarse cell is still counted when that cell is dug.
            const a5 = area * 0.2;
            oreVol += oreRemovedAt(sx, sy, sz, a5, newH, oldH, ore);
            for (const kk of [ka, kb, kc, kd]) {
              oreVol += oreRemovedAt(dirs[kk * 3], dirs[kk * 3 + 1], dirs[kk * 3 + 2], a5, newH, oldH, ore);
            }
          } else {
            oreVol += oreRemovedAt(sx, sy, sz, area, newH, oldH, ore);
          }
          f.h[k] = newH;
          dugM3 += (oldH - newH) * area;
          touched = true;
          if (i < f.dMinI) f.dMinI = i; if (i > f.dMaxI) f.dMaxI = i;
          if (j < f.dMinJ) f.dMinJ = j; if (j > f.dMaxJ) f.dMaxJ = j;
        }
      }
    }
    if (touched) for (const f of faces) flushDirty(f);
    return { dugM3, ore, rockM3: Math.max(0, dugM3 - oreVol) };
  };

  // -------------------------------------------------------------------------
  // Ray march against the spherical surface
  // -------------------------------------------------------------------------
  const raycast = makeRaycast({ AST_CENTER, surfaceRadius });

  const nearestVein = (p) => {
    if (!p) return null;
    const ux = p.x - AST_CENTER.x, uy = p.y - AST_CENTER.y, uz = p.z - AST_CENTER.z;
    const ul = Math.hypot(ux, uy, uz) || 1;
    let best = null, bestD = Infinity;
    for (const v of veins) {
      if (v.remaining <= 0.5) continue;
      // ignore veins below the horizon on the far side of the asteroid
      if (((v.wx - AST_CENTER.x) * ux + (v.wy - AST_CENTER.y) * uy + (v.wz - AST_CENTER.z) * uz) / ul < -v.r * 0.5) continue;
      const d = Math.max(0, Math.hypot(p.x - v.wx, p.y - v.wy, p.z - v.wz) - v.r * 0.5);
      if (d < bestD) { bestD = d; best = v; }
    }
    if (!best) return null;
    // Signed height of the vein centre relative to the miner (feet) along the
    // local up direction: negative = below, positive = above.
    const height = ((best.c.x - p.x) * ux + (best.c.y - p.y) * uy + (best.c.z - p.z) * uz) / ul;
    return { vein: best, dist: bestD, depth: best.depth, height };
  };

  const shipTarget = makeShipTarget({ AST_CENTER, R, LANDER, clamp, faceForDir, isProtected, surfaceRadius });

  // -------------------------------------------------------------------------
  // Save / restore of the dug shape and remaining ore
  // -------------------------------------------------------------------------
  const encodeDepths = (f) => {
    const out = new Uint16Array(f.count);
    for (let k = 0; k < f.count; k++) out[k] = Math.max(0, Math.min(65535, Math.round((f.orig[k] - f.h[k]) * 100)));
    const bytes = new Uint8Array(out.buffer);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x2000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x2000));
    return btoa(bin);
  };

  const decodeDepths = (f, str) => {
    const bin = atob(str);
    if (bin.length !== f.count * 2) return false;
    for (let k = 0; k < f.count; k++) {
      const dep = (bin.charCodeAt(k * 2) | (bin.charCodeAt(k * 2 + 1) << 8)) / 100;
      f.h[k] = f.orig[k] - Math.min(maxDepth, dep);
    }
    return true;
  };

  const redrawAll = () => {
    for (const f of faces) {
      for (let k = 0; k < f.count; k++) updatePos(f, k);
      for (let j = 0; j <= f.nb; j++) for (let i = 0; i <= f.na; i++) updateColor(f, i, j);
      updateNormalsRect(f, 0, f.na, 0, f.nb);
      f.posAttr.needsUpdate = true; f.norAttr.needsUpdate = true; f.colAttr.needsUpdate = true;
      f.dMinI = f.na; f.dMaxI = 0; f.dMinJ = f.nb; f.dMaxJ = 0;
    }
  };

  const outerFaces = faces.filter((f) => !f.top);
  // Bumped whenever the vein layout changes, so older saves keep their craters
  // but start the new veins at full volume.
  const VEIN_FORMAT = 4;

  const serialize = () => {
    const outerTotal = outerFaces.reduce((s, f) => s + f.count, 0);
    const out = new Uint16Array(outerTotal);
    let o = 0;
    for (const f of outerFaces) {
      for (let k = 0; k < f.count; k++, o++) out[o] = Math.max(0, Math.min(65535, Math.round((f.orig[k] - f.h[k]) * 100)));
    }
    const bytes = new Uint8Array(out.buffer);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x2000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x2000));
    return {
      d: encodeDepths(topFace),
      v: veins.map((v) => Math.round((v.total > 0 ? v.remaining / v.total : 0) * 1000)),
      vr: VEIN_FORMAT,
      o: btoa(bin),
    };
  };

  const restore = (data) => {
    if (!data || typeof data.d !== 'string') return false;
    try {
      if (!decodeDepths(topFace, data.d)) return false;
      if (typeof data.o === 'string') {
        try {
          const bin = atob(data.o);
          const outerTotal = outerFaces.reduce((s, f) => s + f.count, 0);
          if (bin.length === outerTotal * 2) {
            let o = 0;
            for (const f of outerFaces) {
              for (let k = 0; k < f.count; k++, o++) {
                const dep = (bin.charCodeAt(o * 2) | (bin.charCodeAt(o * 2 + 1) << 8)) / 100;
                f.h[k] = f.orig[k] - Math.min(maxDepth, dep);
              }
            }
          }
        } catch { /* keep the outer faces as they are */ }
      }
      // Older saves used a different vein layout: keep the dug shape, reset ore.
      if (data.vr === VEIN_FORMAT && Array.isArray(data.v)) {
        for (let i = 0; i < veins.length; i++) {
          const frac = i < data.v.length ? Math.max(0, Math.min(1, data.v[i] / 1000)) : 1;
          veins[i].remaining = veins[i].total * frac;
        }
      } else {
        for (const v of veins) v.remaining = v.total;
      }
      redrawAll();
      return true;
    } catch { return false; }
  };

  const reset = () => {
    for (const f of faces) f.h.set(f.orig);
    for (const v of veins) v.remaining = v.total;
    redrawAll();
  };

  const update = (dt, t) => {
    for (const m of markers) {
      const v = m.vein;
      const sr = surfaceRadius(m.dir.x, m.dir.y, m.dir.z);
      const th = sr - R;
      const crx = v.c.x - AST_CENTER.x, cry = v.c.y - AST_CENTER.y, crz = v.c.z - AST_CENTER.z;
      const proj = crx * m.dir.x + cry * m.dir.y + crz * m.dir.z;
      const perp2 = crx * crx + cry * cry + crz * crz - proj * proj;
      const half = Math.sqrt(Math.max(0, v.r * v.r - perp2));
      const topLocal = proj + half - R;
      const show = v.remaining > 0.01 && th < topLocal + 0.55 && th > topLocal - 0.8;
      m.mesh.visible = show;
      if (show) {
        const rr = sr + m.lift;
        m.mesh.position.set(AST_CENTER.x + m.dir.x * rr, AST_CENTER.y + m.dir.y * rr, AST_CENTER.z + m.dir.z * rr);
      }
    }
    for (const v of veins) {
      if (!v.glow) continue;
      const show = v.remaining > 0.01;
      v.glow.visible = show;
      if (show) v.glow.material.opacity = 0.14 + 0.1 * (0.5 + 0.5 * Math.sin(t * 2.2 + v.phase));
    }
  };

  return {
    faces, topFace, veins, markers, heightAt, dig, raycast, oreAtPoint, nearestVein, update,
    isProtected, shipTarget, serialize, restore, reset,
    surfaceRadius, origRadius, surfaceNormalAt, radiusAt, topWorld, topCoords,
  };
}
