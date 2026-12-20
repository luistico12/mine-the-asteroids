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

  // Tunnel carve grid: voxel air cells for horizontal / underground digging.
  // One byte per cell (255 = air) is packed 1:1 into a 2048 x 1024 single
  // channel texture (cell index = ix + nx * (iz + nz * iy)); the terrain
  // shader discards fragments inside air cells, so tunnel mouths open
  // through the rock surface without lowering the heightfield above.
  const CG = { x0: -42, y0: -58, z0: -54, cs: 0.6, nx: 140, ny: 105, nz: 135 };
  const CG_CELL_VOL = CG.cs * CG.cs * CG.cs;
  const CG_TEX_W = 2048, CG_TEX_H = 1024;
  const carve = new Uint8Array(CG.nx * CG.ny * CG.nz);
  const carveData = new Uint8Array(CG_TEX_W * CG_TEX_H);
  const airCells = [];
  let carveDirty = false;
  const carveTex = new THREE.DataTexture(carveData, CG_TEX_W, CG_TEX_H, THREE.RedFormat, THREE.UnsignedByteType);
  carveTex.magFilter = THREE.NearestFilter; carveTex.minFilter = THREE.NearestFilter;
  carveTex.generateMipmaps = false; carveTex.unpackAlignment = 1; carveTex.needsUpdate = true;
  const carveUniforms = {
    uCarveTex: { value: carveTex },
    uCarveOrigin: { value: new THREE.Vector3(CG.x0, CG.y0, CG.z0) },
    uCarveCell: { value: CG.cs },
    uCarveDims: { value: new THREE.Vector3(CG.nx, CG.ny, CG.nz) },
    uCarveTexSize: { value: new THREE.Vector2(CG_TEX_W, CG_TEX_H) },
  };

  const mat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.ground.map, 1, 1),
    vertexColors: true,
    roughness: 0.95, metalness: 0.03, envMapIntensity: 0.35,
  });
  const rockOnBeforeCompile = (useDiscard) => (shader) => {
    if (useDiscard) Object.assign(shader.uniforms, carveUniforms);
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
        ...(useDiscard ? [
          'uniform sampler2D uCarveTex;', 'uniform vec3 uCarveOrigin;', 'uniform float uCarveCell;',
          'uniform vec3 uCarveDims;', 'uniform vec2 uCarveTexSize;',
        ] : []),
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
        ...(useDiscard ? [
          'vec3 cRel = vTriPos - uCarveOrigin;',
          'vec3 cIdx = floor(cRel / uCarveCell);',
          'if (cIdx.x >= 0.0 && cIdx.x < uCarveDims.x && cIdx.y >= 0.0 && cIdx.y < uCarveDims.y && cIdx.z >= 0.0 && cIdx.z < uCarveDims.z) {',
          '  float cLin = cIdx.x + uCarveDims.x * (cIdx.z + uCarveDims.z * cIdx.y);',
          '  vec2 cUv = (vec2(mod(cLin, uCarveTexSize.x), floor(cLin / uCarveTexSize.x)) + 0.5) / uCarveTexSize;',
          '  if (texture2D(uCarveTex, cUv).r > 0.5) discard;',
          '}',
        ] : []),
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
  mat.onBeforeCompile = rockOnBeforeCompile(true);
  mat.customProgramCacheKey = () => 'asteroid-triplanar-v3';
  // Tunnel walls use the same triplanar rock look without the carve discard.
  const caveMat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.ground.map, 1, 1),
    vertexColors: true,
    roughness: 0.95, metalness: 0.03, envMapIntensity: 0.2,
  });
  caveMat.onBeforeCompile = rockOnBeforeCompile(false);
  caveMat.customProgramCacheKey = () => 'asteroid-triplanar-cave-v1';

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
    // Tunnel walls / floors below the rock surface: normal from the voxel
    // solid field (points from solid rock into the open tunnel air).
    if (r < surfaceRadius(nx, ny, nz) - 0.12 && carveCell(p.x, p.y, p.z) >= 0) {
      const eps = 0.2;
      let gx = 0, gy = 0, gz = 0;
      _snA.set(p.x + eps, p.y, p.z); gx += solidAtPoint(_snA) ? 1 : 0;
      _snA.set(p.x - eps, p.y, p.z); gx -= solidAtPoint(_snA) ? 1 : 0;
      _snA.set(p.x, p.y + eps, p.z); gy += solidAtPoint(_snA) ? 1 : 0;
      _snA.set(p.x, p.y - eps, p.z); gy -= solidAtPoint(_snA) ? 1 : 0;
      _snA.set(p.x, p.y, p.z + eps); gz += solidAtPoint(_snA) ? 1 : 0;
      _snA.set(p.x, p.y, p.z - eps); gz -= solidAtPoint(_snA) ? 1 : 0;
      out.set(-gx, -gy, -gz);
      if (out.lengthSq() > 1e-6) return out.normalize();
    }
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
      let vol = (hi - lo) * area;
      if (vol > v.remaining) vol = v.remaining;
      if (vol <= 1e-6) continue;
      out[v.key] = (out[v.key] || 0) + vol;
      oreVol += vol;
      v.remaining = Math.max(0, v.remaining - vol);
    }
    return oreVol;
  };

  // -------------------------------------------------------------------------
  // Carve grid helpers: solid tests, tunnel carving, cave wall mesh, save data
  // -------------------------------------------------------------------------
  const _solidDir = new THREE.Vector3();
  const _caveCell = new THREE.Vector3(), _caveN = new THREE.Vector3(), _caveTmp = new THREE.Vector3();
  const _carveP = new THREE.Vector3(), _carveN = new THREE.Vector3(), _carveU = new THREE.Vector3();
  const _carveUp = new THREE.Vector3(), _carveSide = new THREE.Vector3(), _carveD = new THREE.Vector3();
  const _rayP = new THREE.Vector3();
  const carveCell = (x, y, z) => {
    const ix = Math.floor((x - CG.x0) / CG.cs), iy = Math.floor((y - CG.y0) / CG.cs), iz = Math.floor((z - CG.z0) / CG.cs);
    if (ix < 0 || ix >= CG.nx || iy < 0 || iy >= CG.ny || iz < 0 || iz >= CG.nz) return -1;
    return ix + CG.nx * (iz + CG.nz * iy);
  };
  const isCarveAir = (x, y, z) => { const idx = carveCell(x, y, z); return idx >= 0 && carve[idx] === 255; };
  const cellCenter = (lin, out) => {
    const ix = lin % CG.nx, iz = Math.floor(lin / CG.nx) % CG.nz, iy = Math.floor(lin / (CG.nx * CG.nz));
    return out.set(CG.x0 + (ix + 0.5) * CG.cs, CG.y0 + (iy + 0.5) * CG.cs, CG.z0 + (iz + 0.5) * CG.cs);
  };
  const solidAtPoint = (p) => {
    _solidDir.copy(p).sub(AST_CENTER);
    const r = _solidDir.length();
    if (r < 1e-4) return true;
    _solidDir.multiplyScalar(1 / r);
    const sr = surfaceRadius(_solidDir.x, _solidDir.y, _solidDir.z);
    if (r > sr) return false;
    const idx = carveCell(p.x, p.y, p.z);
    if (idx < 0) return true;
    return carve[idx] === 0;
  };

  // Ore inside a newly carved tunnel cell: sphere overlap sampled at 8 points.
  const carveOre = (cx, cy, cz, ore) => {
    let oreVol = 0;
    const q = CG.cs * 0.25;
    for (const v of veins) {
      if (v.remaining <= 0.01) continue;
      const dx = v.c.x - cx, dy = v.c.y - cy, dz = v.c.z - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      const lim = v.r + CG.cs * 0.9;
      if (d2 > lim * lim) continue;
      let inside = 0;
      for (let sx = -1; sx <= 1; sx += 2) for (let sy = -1; sy <= 1; sy += 2) for (let sz = -1; sz <= 1; sz += 2) {
        const px = cx + sx * q - v.c.x, py = cy + sy * q - v.c.y, pz = cz + sz * q - v.c.z;
        if (px * px + py * py + pz * pz < v.r * v.r) inside++;
      }
      if (!inside) continue;
      const take = Math.min(v.remaining, CG_CELL_VOL * (inside / 8));
      if (take <= 1e-4) continue;
      v.remaining -= take;
      ore[v.key] = (ore[v.key] || 0) + take;
      oreVol += take;
    }
    return oreVol;
  };

  // Remove rock cells around a hit on a wall / tunnel face: a compact pocket
  // of half-width `radius` that reaches `depth` into the rock along -normal.
  // On side walls the pocket is at least 2.5 m tall so the tunnel is walkable.
  const carveAt = (P, radius, depth, normal) => {
    const res = { dugM3: 0, ore: {} };
    if (!(radius > 0.05) || !(depth > 0.01)) return res;
    _carveN.copy(normal);
    if (_carveN.lengthSq() < 1e-6) _carveN.copy(P).sub(AST_CENTER);
    if (_carveN.lengthSq() < 1e-6) _carveN.set(0, 1, 0);
    _carveN.normalize();
    _carveU.copy(P).sub(AST_CENTER);
    if (_carveU.lengthSq() < 1e-6) _carveU.set(0, 1, 0);
    _carveU.normalize();
    _carveUp.copy(_carveU).addScaledVector(_carveN, -_carveU.dot(_carveN));
    const upLen = _carveUp.length();
    const tall = upLen > 0.35;
    if (tall) {
      _carveUp.multiplyScalar(1 / upLen);
      _carveSide.crossVectors(_carveN, _carveUp).normalize();
    } else {
      _carveUp.set(0, 1, 0);
      if (Math.abs(_carveN.y) > 0.9) _carveUp.set(1, 0, 0);
      _carveUp.addScaledVector(_carveN, -_carveUp.dot(_carveN)).normalize();
      _carveSide.crossVectors(_carveN, _carveUp).normalize();
    }
    const rSide = radius, rUp = tall ? Math.max(radius, 1.25) : radius;
    const reach = Math.max(rSide, rUp) + depth + CG.cs;
    const ix0 = Math.max(0, Math.floor((P.x - reach - CG.x0) / CG.cs));
    const ix1 = Math.min(CG.nx - 1, Math.floor((P.x + reach - CG.x0) / CG.cs));
    const iy0 = Math.max(0, Math.floor((P.y - reach - CG.y0) / CG.cs));
    const iy1 = Math.min(CG.ny - 1, Math.floor((P.y + reach - CG.y0) / CG.cs));
    const iz0 = Math.max(0, Math.floor((P.z - reach - CG.z0) / CG.cs));
    const iz1 = Math.min(CG.nz - 1, Math.floor((P.z + reach - CG.z0) / CG.cs));
    const edge = 0.88;
    for (let iy = iy0; iy <= iy1; iy++) {
      const cy = CG.y0 + (iy + 0.5) * CG.cs;
      for (let iz = iz0; iz <= iz1; iz++) {
        const cz = CG.z0 + (iz + 0.5) * CG.cs;
        for (let ix = ix0; ix <= ix1; ix++) {
          const cx = CG.x0 + (ix + 0.5) * CG.cs;
          _carveD.set(cx - P.x, cy - P.y, cz - P.z);
          const along = _carveD.dot(_carveN); // outward = open-air side
          // Allow one cell in front of the hit too, so the mouth opens cleanly
          // through the heightfield ramp and rays can enter the tunnel.
          if (along > CG.cs * 0.8) continue;
          const depthInto = Math.max(0, -along);
          if (depthInto > depth + CG.cs) continue;
          const lUp = _carveD.dot(_carveUp), lSide = _carveD.dot(_carveSide);
          const e2 = (lUp / rUp) * (lUp / rUp) + (lSide / rSide) * (lSide / rSide);
          if (e2 >= 1) continue;
          const e = Math.sqrt(e2);
          let w = 1;
          if (e > edge) { const tt = (e - edge) / (1 - edge); w = 1 - tt * tt * (3 - 2 * tt); }
          if (depthInto > depth * w + CG.cs * 0.5) continue;
          // Only cells below the current heightfield become tunnel air; rock
          // that the heightfield already removed is handled by the cut above.
          _carveD.set(cx, cy, cz).sub(AST_CENTER);
          const rr = _carveD.length();
          if (rr < 1e-4) continue;
          if (rr > surfaceRadius(_carveD.x / rr, _carveD.y / rr, _carveD.z / rr) + CG.cs * 0.8) continue;
          const lin = ix + CG.nx * (iz + CG.nz * iy);
          if (carve[lin] !== 0) continue;
          carve[lin] = 255; carveData[lin] = 255; airCells.push(lin); carveDirty = true;
          res.dugM3 += CG_CELL_VOL;
          carveOre(cx, cy, cz, res.ore);
        }
      }
    }
    return res;
  };

  // Tunnel wall mesh: every face between a carved air cell and solid rock.
  // Normals face into the tunnel; winding matches (u x v = n table below).
  const CAVE_FACES = [
    { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
    { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
    { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
    { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
    { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
    { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
  ];
  let caveMesh = null, caveGeo = null;
  const rebuildCave = () => {
    const pos = [], nor = [], col = [], uv = [];
    const half = CG.cs * 0.5;
    const pushVert = (x, y, z, nx, ny, nz, r, g, b) => {
      pos.push(x, y, z); nor.push(nx, ny, nz); col.push(r, g, b); uv.push(0, 0);
    };
    for (let ai = 0; ai < airCells.length; ai++) {
      cellCenter(airCells[ai], _caveCell);
      _caveN.copy(_caveCell).sub(AST_CENTER);
      const rr = _caveN.length();
      if (rr < 1e-4) continue;
      _caveN.multiplyScalar(1 / rr);
      // cells that the heightfield has since dug away are covered by the crater
      if (rr > surfaceRadius(_caveN.x, _caveN.y, _caveN.z) - 0.02) continue;
      for (const f of CAVE_FACES) {
        const nx = f.n[0], ny = f.n[1], nz = f.n[2];
        _caveTmp.set(_caveCell.x + nx * CG.cs, _caveCell.y + ny * CG.cs, _caveCell.z + nz * CG.cs);
        if (!solidAtPoint(_caveTmp)) continue;
        const fx = _caveCell.x + nx * half, fy = _caveCell.y + ny * half, fz = _caveCell.z + nz * half;
        _caveTmp.set(fx, fy, fz);
        const v = oreAtPoint(_caveTmp);
        let cr = 0.86, cg = 0.85, cb = 0.82;
        if (v) { const t = v.type.tint; cr = t[0]; cg = t[1]; cb = t[2]; }
        const ux = f.u[0] * half, uy = f.u[1] * half, uz = f.u[2] * half;
        const vx = f.v[0] * half, vy = f.v[1] * half, vz = f.v[2] * half;
        const c0x = fx - ux - vx, c0y = fy - uy - vy, c0z = fz - uz - vz;
        const c1x = fx + ux - vx, c1y = fy + uy - vy, c1z = fz + uz - vz;
        const c2x = fx + ux + vx, c2y = fy + uy + vy, c2z = fz + uz + vz;
        const c3x = fx - ux + vx, c3y = fy - uy + vy, c3z = fz - uz + vz;
        const ox = -nx, oy = -ny, oz = -nz;
        // triangles (c0, c2, c1) and (c0, c3, c2): geometric normal = -n
        pushVert(c0x, c0y, c0z, ox, oy, oz, cr, cg, cb);
        pushVert(c2x, c2y, c2z, ox, oy, oz, cr, cg, cb);
        pushVert(c1x, c1y, c1z, ox, oy, oz, cr, cg, cb);
        pushVert(c0x, c0y, c0z, ox, oy, oz, cr, cg, cb);
        pushVert(c3x, c3y, c3z, ox, oy, oz, cr, cg, cb);
        pushVert(c2x, c2y, c2z, ox, oy, oz, cr, cg, cb);
      }
    }
    if (caveGeo) caveGeo.dispose();
    caveGeo = new THREE.BufferGeometry();
    caveGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    caveGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    caveGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    caveGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (!caveMesh) {
      caveMesh = new THREE.Mesh(caveGeo, caveMat);
      caveMesh.frustumCulled = false;
      caveMesh.receiveShadow = true;
      scene.add(caveMesh);
    } else {
      caveMesh.geometry = caveGeo;
    }
    caveMesh.visible = pos.length > 0;
    carveDirty = false;
  };

  const encodeCarve = () => {
    if (!airCells.length) return '';
    const arr = new Uint32Array(airCells);
    const bytes = new Uint8Array(arr.buffer);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x2000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x2000));
    return btoa(bin);
  };
  const decodeCarve = (str) => {
    carve.fill(0); carveData.fill(0); airCells.length = 0;
    if (typeof str === 'string' && str.length >= 8) {
      try {
        const bin = atob(str);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        if (bytes.length % 4 === 0) {
          const arr = new Uint32Array(bytes.buffer);
          for (let i = 0; i < arr.length; i++) {
            const lin = arr[i];
            if (lin < carve.length && carve[lin] === 0) {
              carve[lin] = 255; carveData[lin] = 255; airCells.push(lin);
            }
          }
        }
      } catch { /* keep the grid empty on broken data */ }
    }
    carveTex.needsUpdate = true;
  };

  // Vertex updates, digging and height queries (terrain-dig.js)
  const editor = createTerrainDig({
    faces, topFace, R, maxDepth, AST_CENTER, DIG, faceParam,
    oreAtPoint, oreRemovedAt,
  });
  const { dig: digHeightField, redrawAll } = editor;

  // How far the aim point sits below the heightfield top of its own radial
  // column. Small = normal surface hit (the heightfield cut handles it);
  // large = wall / overhang / tunnel hit (the carve grid takes over).
  const topSurfaceGap = (p) => {
    const dx = p.x - AST_CENTER.x, dy = p.y - AST_CENTER.y, dz = p.z - AST_CENTER.z;
    if (dy <= 0.02) return Infinity;
    const k = R / dy;
    const lx = dx * k, lz = dz * k + LANDER.z;
    if (lx < DIG.x0 || lx > DIG.x1 || lz < DIG.z0 || lz > DIG.z1) return Infinity;
    const h = editor.heightAt(lx, lz);
    const l = Math.hypot(dx, dy, dz);
    return Math.abs(R + h - l);
  };
  // Local steepness of the top-face heightfield at a world point. Flat ground
  // digs with the heightfield cut only; steep walls / ramps also open a
  // carved tunnel pocket so the rock above and around stays in place.
  const heightSlope = (p) => {
    const dx = p.x - AST_CENTER.x, dy = p.y - AST_CENTER.y, dz = p.z - AST_CENTER.z;
    if (dy <= 0.02) return 0;
    const k = R / dy;
    const lx = dx * k, lz = dz * k + LANDER.z;
    if (lx < DIG.x0 + 0.4 || lx > DIG.x1 - 0.4 || lz < DIG.z0 + 0.4 || lz > DIG.z1 - 0.4) return 0;
    const e = 0.55;
    const gx = (editor.heightAt(lx + e, lz) - editor.heightAt(lx - e, lz)) / (2 * e);
    const gz = (editor.heightAt(lx, lz + e) - editor.heightAt(lx, lz - e)) / (2 * e);
    return Math.hypot(gx, gz);
  };
  const _digNormal = new THREE.Vector3();
  const dig = (point, radius, maxLen = maxDepth) => {
    const depth = Math.max(0.05, Math.min(maxLen, maxDepth));
    const gap = topSurfaceGap(point);
    // Below the heightfield top (tunnel / overhang) or on a steep wall ramp:
    // carve a real tunnel. Flat surface hits stay pure heightfield cuts.
    const wallHit = Number.isFinite(gap) && (gap >= 0.35 || heightSlope(point) > 0.85);
    surfaceNormalAt(point, _digNormal);
    if (wallHit) {
      // Walls, overhangs and tunnels: only the carve grid removes rock. The
      // heightfield (and everything above the hit) stays exactly as it is.
      const cr = carveAt(point, radius, depth, _digNormal);
      let ov = 0;
      for (const k of Object.keys(cr.ore)) ov += cr.ore[k];
      return { dugM3: cr.dugM3, ore: cr.ore, rockM3: Math.max(0, cr.dugM3 - ov) };
    }
    return digHeightField(point, radius, maxLen);
  };
  const heightAt = (x, z) => {
    if (x < DIG.x0 || x > DIG.x1 || z < DIG.z0 || z > DIG.z1) return terrainHeight(x, z);
    return editor.heightAt(x, z);
  };

  // Distance from the asteroid centre to the walkable ground below a world
  // point: the heightfield surface outside, or the tunnel floor (first solid
  // boundary below) when the miner stands inside a carved tunnel.
  const radiusAt = (p) => {
    _h.set(p.x - AST_CENTER.x, p.y - AST_CENTER.y, p.z - AST_CENTER.z);
    const l = _h.length();
    if (l < 1e-4) return 0.45;
    // Keep a tiny stand-off at the very core so gravity, walking frame and
    // camera always have a valid radial direction.
    const dx = _h.x / l, dy = _h.y / l, dz = _h.z / l;
    const sr = surfaceRadius(dx, dy, dz);
    if (l >= sr - 0.05) return Math.max(0.45, sr);
    const idx = carveCell(p.x, p.y, p.z);
    if (idx >= 0 && carve[idx] === 255) {
      let rr = l;
      const step = 0.15;
      while (rr > 0.45) {
        const nr = Math.max(0.45, rr - step);
        _rayP.set(AST_CENTER.x + dx * nr, AST_CENTER.y + dy * nr, AST_CENTER.z + dz * nr);
        if (solidAtPoint(_rayP)) {
          let a = nr, b = rr; // a solid, b air
          for (let k = 0; k < 5; k++) {
            const m = (a + b) * 0.5;
            _rayP.set(AST_CENTER.x + dx * m, AST_CENTER.y + dy * m, AST_CENTER.z + dz * m);
            if (solidAtPoint(_rayP)) a = m; else b = m;
          }
          return Math.max(0.45, b);
        }
        rr = nr;
      }
      return 0.45;
    }
    // Feet a hair below the tunnel floor (still inside the floor cell): if
    // there is tunnel air just above, snap up to the floor boundary. Solid
    // rock all around (tunnel wall) keeps the heightfield value so the climb
    // check blocks the step.
    if (idx >= 0) {
      const lift = 0.4;
      _rayP.set(AST_CENTER.x + dx * (l + lift), AST_CENTER.y + dy * (l + lift), AST_CENTER.z + dz * (l + lift));
      const iu = carveCell(_rayP.x, _rayP.y, _rayP.z);
      if (iu >= 0 && carve[iu] === 255) {
        let a = l, b = l + lift; // a solid, b air
        for (let k = 0; k < 6; k++) {
          const m = (a + b) * 0.5;
          _rayP.set(AST_CENTER.x + dx * m, AST_CENTER.y + dy * m, AST_CENTER.z + dz * m);
          if (solidAtPoint(_rayP)) a = m; else b = m;
        }
        return Math.max(0.45, b);
      }
    }
    return Math.max(0.45, sr);
  };

  // Radius of the rock ceiling above a point inside a tunnel (Infinity when
  // the point is outside or the tunnel opens to the sky).
  const ceilingAt = (p) => {
    const dx = p.x - AST_CENTER.x, dy = p.y - AST_CENTER.y, dz = p.z - AST_CENTER.z;
    const l = Math.hypot(dx, dy, dz);
    if (l < 1e-4) return Infinity;
    const nx = dx / l, ny = dy / l, nz = dz / l;
    const sr = surfaceRadius(nx, ny, nz);
    if (l >= sr - 0.05) return Infinity;
    const idx = carveCell(p.x, p.y, p.z);
    if (idx < 0 || carve[idx] !== 255) return Infinity;
    let rr = l;
    const step = 0.15;
    while (rr < sr + 0.05) {
      const nr = rr + step;
      if (nr > sr + 0.05) return Infinity;
      _rayP.set(AST_CENTER.x + nx * nr, AST_CENTER.y + ny * nr, AST_CENTER.z + nz * nr);
      if (solidAtPoint(_rayP)) {
        let a = rr, b = nr; // a air, b solid
        for (let k = 0; k < 5; k++) {
          const m = (a + b) * 0.5;
          _rayP.set(AST_CENTER.x + nx * m, AST_CENTER.y + ny * m, AST_CENTER.z + nz * m);
          if (solidAtPoint(_rayP)) b = m; else a = m;
        }
        return b;
      }
      rr = nr;
    }
    return Infinity;
  };

  // -------------------------------------------------------------------------
  // Surface markers + glow for shallow veins
  // -------------------------------------------------------------------------
  const markers = buildOreMarkers({ T, cloneTex, fx, veins, rnd, surfaceRadius, R, AST_CENTER, ORE_TYPES, UP });

  // -------------------------------------------------------------------------
  // Ray march against the spherical surface
  // -------------------------------------------------------------------------
  const raycast = makeRaycast({ AST_CENTER, surfaceRadius, isSolid: (x, y, z) => { _rayP.set(x, y, z); return solidAtPoint(_rayP); } });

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
      c: encodeCarve(),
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
      decodeCarve(data.c);
      redrawAll();
      rebuildCave();
      return true;
    } catch { return false; }
  };

  const reset = () => {
    for (const f of faces) f.h.set(f.orig);
    for (const v of veins) v.remaining = v.total;
    decodeCarve('');
    redrawAll();
    rebuildCave();
  };

  const update = (dt, t) => {
    if (carveDirty) { carveTex.needsUpdate = true; rebuildCave(); }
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
    let vol = airCells.length * CG_CELL_VOL;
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
    surfaceRadius, origRadius, surfaceNormalAt, radiusAt, ceilingAt, solidAtPoint, isCarveAir, topWorld, topCoords,
    diggableVolume, dugVolume, airCellCount: () => airCells.length,
  };
}
