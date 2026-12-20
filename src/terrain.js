import * as THREE from 'three';
import { createVeins } from './terrain-veins.js';
import { buildOreMarkers } from './terrain-markers.js';
import { makeRaycast, makeShipTarget } from './terrain-queries.js';
import { buildFaceGrids, sampleFaceGrid, sampleFaceOrigGrid } from './terrain-faces.js';
import { createTerrainDig } from './terrain-dig.js';

// ---------------------------------------------------------------------------
// Spherical, editable asteroid. The rock is a box-projected sphere around
// AST_CENTER with six face grids: a high-resolution top face (the old dig
// field around the lander, same local x/z coordinates) and five coarser faces
// that wrap the rest of the body, so the miner can walk all the way around.
// The rock material samples its texture triplanar in world space, so steep
// walls and dug holes never show stretched textures.
// ---------------------------------------------------------------------------
export const ASTEROID_R = 58;
export const DIG = { x0: -40, x1: 40, z0: -40, z1: 40, cs: 0.8, maxDepth: ASTEROID_R + 4 };
// Lander pad and its landing platform: a flat steel slab (half-size
// platformHalf, platformTop above the pad, platformThick deep) on which the
// lander stands. The rock under the slab is NOT locked: it goes down to the
// core like the rest of the asteroid and can be dug away from the side.
export const LANDER = { x: 0, z: -13, flatR: 5.6, platformHalf: 3.6, platformTop: 0.08, platformThick: 1.0 };
export const ORE_UNITS_PER_M3 = 1.1;
export const ROCK_UNITS_PER_M3 = 0.75;
export const AST_CENTER = new THREE.Vector3(0, -ASTEROID_R, LANDER.z);

// `count` is the number of veins of that ore on the whole asteroid, `depth` is
// the band (in metres below the surface) where the vein centre may sit.
export const ORE_TYPES = {
  eis: { key: 'eis', name: 'Raumeis', tint: [1.05, 1.5, 1.95], spark: 0xbfe9ff, chunk: 0xa8d8f0, emissive: 0x2f8fd0, glow: 0x7fd0ff, count: 34, depth: [1.0, 53], rMin: 1.9, rMax: 3.0, shape: 'crystal', roughness: 0.16, metalness: 0.15, emissiveIntensity: 0.95 },
  eisen: { key: 'eisen', name: 'Meteoreisen', tint: [1.62, 0.98, 0.72], spark: 0xffb070, chunk: 0xb07850, emissive: 0x6a3418, glow: 0xff9a5a, count: 34, depth: [1.0, 53], rMin: 1.8, rMax: 2.9, shape: 'nugget', roughness: 0.5, metalness: 0.62, emissiveIntensity: 0.35 },
  gold: { key: 'gold', name: 'Sternengold', tint: [2.1, 1.55, 0.34], spark: 0xffd24a, chunk: 0xf7b52a, emissive: 0x8a5200, glow: 0xffc23a, count: 24, depth: [1.8, 53], rMin: 1.5, rMax: 2.4, shape: 'nugget', roughness: 0.24, metalness: 0.9, emissiveIntensity: 0.75 },
  kryo: { key: 'kryo', name: 'Raumkristall', tint: [1.45, 0.86, 2.6], spark: 0xc9a8ff, chunk: 0xb98cff, emissive: 0x5a2fd0, glow: 0xb98cff, count: 14, depth: [5.0, 53], rMin: 1.3, rMax: 2.1, shape: 'crystal', roughness: 0.14, metalness: 0.12, emissiveIntensity: 1.1 },
  plasmit: { key: 'plasmit', name: 'Plasmit', tint: [2.3, 0.95, 0.34], spark: 0xffa040, chunk: 0xff8a3c, emissive: 0xb03a00, glow: 0xff7a30, count: 5, depth: [9.0, 53], rMin: 1.2, rMax: 1.9, shape: 'crystal', roughness: 0.26, metalness: 0.28, emissiveIntensity: 1.35 },
  kobalt: { key: 'kobalt', name: 'Kobaltblau', tint: [0.72, 1.15, 2.2], spark: 0x8fc4ff, chunk: 0x4f8cf0, emissive: 0x1a3fa8, glow: 0x5fa8ff, count: 28, depth: [1.2, 53], rMin: 1.7, rMax: 2.8, shape: 'nugget', roughness: 0.34, metalness: 0.5, emissiveIntensity: 0.6 },
  amethyst: { key: 'amethyst', name: 'Amethyst', tint: [1.55, 0.72, 2.3], spark: 0xe0b0ff, chunk: 0xb65cff, emissive: 0x5a1fb0, glow: 0xc070ff, count: 18, depth: [2.6, 53], rMin: 1.3, rMax: 2.1, shape: 'crystal', roughness: 0.15, metalness: 0.12, emissiveIntensity: 1.05 },
  smaragd: { key: 'smaragd', name: 'Sternensmaragd', tint: [0.62, 2.05, 1.12], spark: 0x9dffc4, chunk: 0x3fd882, emissive: 0x0e7a3c, glow: 0x4fe08a, count: 10, depth: [6.0, 53], rMin: 1.3, rMax: 2.1, shape: 'crystal', roughness: 0.15, metalness: 0.12, emissiveIntensity: 1.0 },
  rubin: { key: 'rubin', name: 'Rubin', tint: [2.25, 0.62, 0.82], spark: 0xff9db0, chunk: 0xff4d6a, emissive: 0x9a1030, glow: 0xff5878, count: 7, depth: [7.5, 53], rMin: 1.2, rMax: 1.9, shape: 'crystal', roughness: 0.13, metalness: 0.12, emissiveIntensity: 1.1 },
};

const R = ASTEROID_R;
const CS = DIG.cs;
const TOP_W0 = DIG.z0 - LANDER.z;
const TOP_W1 = DIG.z1 - LANDER.z;
const UP = new THREE.Vector3(0, 1, 0);
const TRI_SCALE = 1 / 11.8;

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Footprint of the landing platform (x/z in top-face coordinates). Ship guns
// leave this square alone; the miner digs the rock under it from the side.
export function onPlatform(x, z) {
  return Math.abs(x - LANDER.x) <= LANDER.platformHalf && Math.abs(z - LANDER.z) <= LANDER.platformHalf;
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

const ORE_KEYS = Object.keys(ORE_TYPES);
const ATLAS_TILE = 256, ATLAS_COLS = 3;

// 3x3 atlas of all ore colour or emissive maps, sampled per ore inside the
// terrain shader so ore cells in the rock show the real mineral texture.
function makeOreAtlas(T, field) {
  const size = ATLAS_TILE * ATLAS_COLS;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.fillStyle = field === 'emissiveMap' ? '#000000' : '#7a746a';
  g.fillRect(0, 0, size, size);
  ORE_KEYS.forEach((key, i) => {
    const set = T && T.ores && T.ores[key];
    const tex = set && (set[field] || (field === 'emissiveMap' ? null : set.map));
    if (!tex || !tex.image) return;
    g.drawImage(tex.image, (i % ATLAS_COLS) * ATLAS_TILE, Math.floor(i / ATLAS_COLS) * ATLAS_TILE, ATLAS_TILE, ATLAS_TILE);
  });
  const out = new THREE.CanvasTexture(canvas);
  out.colorSpace = THREE.SRGBColorSpace;
  out.wrapS = out.wrapT = THREE.ClampToEdgeWrapping;
  out.minFilter = THREE.LinearFilter;
  out.magFilter = THREE.LinearFilter;
  out.generateMipmaps = false;
  out.anisotropy = 4;
  out.needsUpdate = true;
  return out;
}

export function createTerrain(ctx) {
  const { T, cloneTex, scene, terrainHeight } = ctx;
  const fx = ctx.fxGroup || scene; // ore markers + glow sprites (cloned for the station vista)
  const maxDepth = DIG.maxDepth;

  // Triplanar rock material: the base map is sampled in world space on all
  // three axes with normal-dependent weights, so dug walls keep square,
  // unstretched texture detail instead of smeared cube-net UVs. Ore cells
  // (recognised by their tinted vertex colour) blend in that ore's own
  // texture tile in colour and emissive pass, so the rock itself shows real
  // mineral textures (nuggets, ice plates, crystal columns, lava cracks).
  const oreTints = ORE_KEYS.map((k) => {
    const t = ORE_TYPES[k].tint;
    const m = Math.max(t[0], t[1], t[2]) || 1;
    return new THREE.Vector3(t[0] / m, t[1] / m, t[2] / m);
  });
  const oreAtlas = makeOreAtlas(T, 'map');
  const oreEmisAtlas = makeOreAtlas(T, 'emissiveMap');
  const N_ORE = ORE_KEYS.length;
  const mat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.ground.map, 1, 1),
    vertexColors: true,
    roughness: 0.95, metalness: 0.03, envMapIntensity: 0.35,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTriScale = { value: TRI_SCALE };
    shader.uniforms.uOreAtlas = { value: oreAtlas };
    shader.uniforms.uOreEmis = { value: oreEmisAtlas };
    shader.uniforms.uOreGlow = { value: 0.95 };
    shader.uniforms.uOreTints = { value: oreTints };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriNor;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTriPos = (modelMatrix * vec4(position, 1.0)).xyz;\nvTriNor = normalize(mat3(modelMatrix) * normal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'varying vec3 vTriPos;', 'varying vec3 vTriNor;', 'uniform float uTriScale;',
        'uniform sampler2D uOreAtlas;', 'uniform sampler2D uOreEmis;', 'uniform float uOreGlow;',
        `uniform vec3 uOreTints[${N_ORE}];`,
        'float orePick(vec3 c) {',
        '  float best = 1e9; float idx = 0.0;',
        `  for (int i = 0; i < ${N_ORE}; i++) {`,
        '    vec3 d = c - uOreTints[i];', '    float e = dot(d, d);',
        '    if (e < best) { best = e; idx = float(i); }',
        '  }',
        '  return idx;',
        '}',
        'vec3 oreSample(sampler2D t, vec3 p, float idx, vec3 w) {',
        '  float col = mod(idx, 3.0);', '  float row = floor(idx / 3.0);',
        '  vec2 base = vec2(col, 2.0 - row) / 3.0;',
        '  vec2 ax = fract(p.zy * 0.62) * 0.9 + 0.05;',
        '  vec2 ay = fract(p.xz * 0.62) * 0.9 + 0.05;',
        '  vec2 az = fract(p.xy * 0.62) * 0.9 + 0.05;',
        '  vec3 cx = texture2D(t, base + ax / 3.0).rgb;',
        '  vec3 cy = texture2D(t, base + ay / 3.0).rgb;',
        '  vec3 cz = texture2D(t, base + az / 3.0).rgb;',
        '  return cx * w.x + cy * w.y + cz * w.z;',
        '}',
      ].join('\n'))
      .replace('#include <map_fragment>', [
        'vec3 triW = pow(abs(normalize(vTriNor)), vec3(4.0));',
        'triW /= max(triW.x + triW.y + triW.z, 1e-4);',
        'vec4 triX = texture2D(map, vTriPos.zy * uTriScale);',
        'vec4 triY = texture2D(map, vTriPos.xz * uTriScale);',
        'vec4 triZ = texture2D(map, vTriPos.xy * uTriScale);',
        'diffuseColor *= triX * triW.x + triY * triW.y + triZ * triW.z;',
      ].join('\n'))
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        'float oreMx = max(vColor.r, max(vColor.g, vColor.b));',
        'float oreMn = min(vColor.r, min(vColor.g, vColor.b));',
        'float oreSat = (oreMx - oreMn) / max(oreMx, 1e-4);',
        'float oreW = smoothstep(0.14, 0.34, oreSat);',
        'vec3 oreGlowCol = vec3(0.0);',
        'if (oreW > 0.001) {',
        '  vec3 oreNorm = vColor / max(oreMx, 1e-4);',
        '  float oreIdx = orePick(oreNorm);',
        '  vec3 oreTriW = pow(abs(normalize(vTriNor)), vec3(4.0));',
        '  oreTriW /= max(oreTriW.x + oreTriW.y + oreTriW.z, 1e-4);',
        '  vec3 oreC = oreSample(uOreAtlas, vTriPos, oreIdx, oreTriW);',
        '  float oreShade = clamp(oreMx / 1.7, 0.35, 1.05);',
        '  diffuseColor.rgb = mix(diffuseColor.rgb, oreC * oreShade, oreW * 0.94);',
        '  oreGlowCol = oreSample(uOreEmis, vTriPos, oreIdx, oreTriW) * oreW;',
        '}',
      ].join('\n'))
      .replace('#include <emissivemap_fragment>', [
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance += oreGlowCol * uOreGlow;',
      ].join('\n'));
  };
  mat.customProgramCacheKey = () => 'asteroid-triplanar-v2';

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
  const { faces, faceById, topFace } = buildFaceGrids({
    R, AST_CENTER, LANDER_Z: LANDER.z, terrainHeight, outerHeight, mat, scene, maxDepth, U0, U1, V0, V1, defs: DEFS,
  });

  // -------------------------------------------------------------------------
  // Direction lookup, face sampling and surface radius
  // -------------------------------------------------------------------------
  const sampleFace = (f, u, v) => sampleFaceGrid(f, u, v);

  // Which face does a direction from the asteroid centre hit? (box selection)
  const faceForDir = (dx, dy, dz) => {
    if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) < 1e-9) return { face: faceById.top, u: 0, v: 0 };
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
  const origRadius = (dx, dy, dz) => {
    const loc = faceForDir(dx, dy, dz);
    return R + sampleFaceOrigGrid(loc.face, loc.u, loc.v);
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
    const r = _snP.length();
    if (r < 1e-4) { out.set(0, 1, 0); return out; }
    const nx = _snP.x / r, ny = _snP.y / r, nz = _snP.z / r;
    _snA.set(0, 1, 0); if (Math.abs(ny) > 0.9) _snA.set(1, 0, 0);
    _snA.cross(_snP.set(nx, ny, nz)).normalize();
    _snB.crossVectors(_snP, _snA).normalize();
    const h0 = Math.max(0.25, surfaceRadius(nx, ny, nz));
    // Sample about one metre to each side so the normal follows the rock
    // right at the hit point: natural slopes, crater floors and steep dug
    // walls alike (the target ring and the dig circle use this normal).
    const eps = Math.min(1.4, 1.0 / Math.max(0.5, h0));
    const hAt = (du, dv) => {
      const dx = nx + _snA.x * du + _snB.x * dv, dy = ny + _snA.y * du + _snB.y * dv, dz = nz + _snA.z * du + _snB.z * dv;
      const l = Math.hypot(dx, dy, dz) || 1;
      return surfaceRadius(dx / l, dy / l, dz / l);
    };
    const dA = (hAt(eps, 0) - hAt(-eps, 0)) / (2 * eps);
    const dB = (hAt(0, eps) - hAt(0, -eps)) / (2 * eps);
    out.set(nx, ny, nz).addScaledVector(_snA, -dA / h0).addScaledVector(_snB, -dB / h0);
    const ol = out.length();
    if (!(ol > 1e-5)) out.set(nx, ny, nz); else out.divideScalar(ol);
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

  // Vertex updates, digging and height queries (terrain-dig.js)
  const editor = createTerrainDig({
    faces, topFace, R, maxDepth, AST_CENTER, DIG, faceParam,
    oreAtPoint, oreRemovedAt,
  });
  const { dig, redrawAll } = editor;
  const heightAt = (x, z) => {
    if (x < DIG.x0 || x > DIG.x1 || z < DIG.z0 || z > DIG.z1) return terrainHeight(x, z);
    return editor.heightAt(x, z);
  };

  // Distance from the asteroid centre to the surface below a world point.
  const radiusAt = (p) => {
    _h.set(p.x - AST_CENTER.x, p.y - AST_CENTER.y, p.z - AST_CENTER.z);
    const l = _h.length();
    if (l < 1e-4) return 0.45;
    // Keep a tiny stand-off at the very core so gravity, walking frame and
    // camera always have a valid radial direction.
    return Math.max(0.45, surfaceRadius(_h.x / l, _h.y / l, _h.z / l));
  };

  // -------------------------------------------------------------------------
  // Surface markers + glow for shallow veins
  // -------------------------------------------------------------------------
  const markers = buildOreMarkers({ T, cloneTex, fx, veins, rnd, surfaceRadius, R, AST_CENTER, ORE_TYPES, UP });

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

  const shipTarget = makeShipTarget({ AST_CENTER, LANDER, clamp, faceForDir, onPlatform, surfaceRadius });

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
      f.h[k] = Math.max(-R, f.orig[k] - Math.min(maxDepth, dep));
    }
    return true;
  };

  const outerFaces = faces.filter((f) => !f.top);
  // Bumped whenever the vein layout changes, so older saves keep their craters
  // but start the new veins at full volume.
  const VEIN_FORMAT = 6;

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
                f.h[k] = Math.max(-R, f.orig[k] - Math.min(maxDepth, dep));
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

  // Real volume of the whole asteroid (every column down to the core, also
  // under the landing platform) and how much of it is already gone. Uses the
  // exact same shell formula as dig(), so a fully mined asteroid sums up to
  // exactly diggableVolume.
  const shellVolume = (area, topH, botH) => {
    const r1 = Math.max(0, R + topH), r0 = Math.max(0, R + botH);
    return area * (r1 * r1 * r1 - r0 * r0 * r0) / (3 * R * R);
  };
  let diggableVolume = 0;
  for (const f of faces) {
    for (let j = 0; j <= f.nb; j++) {
      for (let i = 0; i <= f.na; i++) {
        const k = j * f.vx + i;
        diggableVolume += shellVolume(f.baseArea[k], f.orig[k], -R);
      }
    }
  }
  const dugVolume = () => {
    let vol = 0;
    for (const f of faces) {
      for (let j = 0; j <= f.nb; j++) {
        for (let i = 0; i <= f.na; i++) {
          const k = j * f.vx + i;
          if (f.h[k] >= f.orig[k] - 1e-4) continue;
          vol += shellVolume(f.baseArea[k], f.orig[k], f.h[k]);
        }
      }
    }
    return vol;
  };

  return {
    faces, topFace, veins, markers, heightAt, dig, raycast, oreAtPoint, nearestVein, update,
    onPlatform, shipTarget, serialize, restore, reset,
    surfaceRadius, origRadius, surfaceNormalAt, radiusAt, topWorld, topCoords,
    diggableVolume, dugVolume,
  };
}
