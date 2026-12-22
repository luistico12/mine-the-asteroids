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
// Fine 0.5 m top grid: each hit cuts a round, smooth crater instead of a
// blocky one (the coarse outer faces wrap the rest of the body).
export const DIG = { x0: -40, x1: 40, z0: -40, z1: 40, cs: 0.5, maxDepth: ASTEROID_R + 4 };
// Lander pad and its floating landing platform: a steel deck slab (half-size
// platformHalf, platformTop above the pad, platformThick deep) that hovers
// platformHover above the ground on four glow thrusters. It is low enough to
// reach with the jetpack, but high enough that a plain jump is not enough.
// The rock under the slab is NOT locked: it goes down to the core like the
// rest of the asteroid and can be dug away from the side.
export const LANDER = { x: 0, z: -13, flatR: 5.6, platformHalf: 3.6, platformTop: 0.08, platformThick: 1.0, platformHover: 1.4 };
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
// leave this square (plus a safety margin) alone; the miner digs the rock
// under it from the side.
export function onPlatform(x, z, margin = 0) {
  const half = LANDER.platformHalf + margin;
  return Math.abs(x - LANDER.x) <= half && Math.abs(z - LANDER.z) <= half;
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

  // Smooth tunnel field: a signed-distance style byte field on a 0.5 m grid
  // (0 = solid, 255 = open air, 128 = wall surface). It is uploaded as a
  // trilinear 3D texture; the terrain shader discards fragments where the
  // interpolated field is above 0.78 (a little inside the tunnel wall), so
  // tunnel mouths become smooth round holes in the outer rock (no voxel
  // squares). Tunnel walls are meshed with surface nets from the same field
  // and cut slightly larger than that hole, so the rock always overlaps the
  // mouth edge.
  const CG = { x0: -42, y0: -58, z0: -54, cs: 0.25, nx: 336, ny: 252, nz: 376 };
  // Grid of older saves (0.5 m). Their carve nodes are resampled onto the
  // finer grid when loaded.
  const OLD_CG = { x0: -42, y0: -58, z0: -54, cs: 0.5, nx: 168, ny: 126, nz: 188 };
  const CG_CELL_VOL = CG.cs * CG.cs * CG.cs;
  // How far a carve cylinder reaches out in front of the aim point. It only
  // has to open the entrance in the heightfield; a long pipe would cut
  // unrelated rock surfaces around the mouth (visible holes).
  const CARVE_OUT = 0.6;
  const field = new Uint8Array(CG.nx * CG.ny * CG.nz);
  const fieldNodes = [];
  let carveDirty = false;
  const carveTex = new THREE.Data3DTexture(field, CG.nx, CG.ny, CG.nz);
  carveTex.format = THREE.RedFormat;
  carveTex.type = THREE.UnsignedByteType;
  carveTex.magFilter = THREE.LinearFilter; carveTex.minFilter = THREE.LinearFilter;
  carveTex.wrapS = carveTex.wrapT = carveTex.wrapR = THREE.ClampToEdgeWrapping;
  carveTex.generateMipmaps = false; carveTex.unpackAlignment = 1; carveTex.needsUpdate = true;
  const carveUniforms = {
    uCarveTex: { value: carveTex },
    uCarveOrigin: { value: new THREE.Vector3(CG.x0, CG.y0, CG.z0) },
    uCarveCell: { value: CG.cs },
    uCarveDims: { value: new THREE.Vector3(CG.nx, CG.ny, CG.nz) },
  };

  const mat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.ground.map, 1, 1),
    vertexColors: true,
    roughness: 0.95, metalness: 0.03, envMapIntensity: 0.35,
  });
  // The tunnel opening in the rock is cut by alpha (coverage) instead of a
  // hard discard, so MSAA antialiases the rim on phones.
  mat.alphaToCoverage = true;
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
          'uniform sampler3D uCarveTex;', 'uniform vec3 uCarveOrigin;', 'uniform float uCarveCell;',
          'uniform vec3 uCarveDims;',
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
          'vec3 cUvw = (vTriPos - uCarveOrigin) / (uCarveCell * uCarveDims);',
          'if (cUvw.x >= 0.0 && cUvw.x <= 1.0 && cUvw.y >= 0.0 && cUvw.y <= 1.0 && cUvw.z >= 0.0 && cUvw.z <= 1.0) {',
          '  float carveV = texture(uCarveTex, cUvw).r;',
          '  float carveAA = fwidth(carveV) * 0.75 + 0.0002;',
          '  float carveA = 1.0 - smoothstep(0.85 - carveAA, 0.85 + carveAA, carveV);',
          '  diffuseColor.a *= carveA;',
          '  if (diffuseColor.a < 0.01) discard;',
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
  mat.customProgramCacheKey = () => 'asteroid-triplanar-v4';
  // Tunnel walls use the same triplanar rock look without the carve discard.
  const caveMat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.ground.map, 1, 1),
    vertexColors: true,
    roughness: 0.95, metalness: 0.03, envMapIntensity: 0.2,
    side: THREE.DoubleSide,
  });
  caveMat.onBeforeCompile = rockOnBeforeCompile(false);
  caveMat.customProgramCacheKey = () => 'asteroid-triplanar-cave-v2';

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
  // Neighbouring faces share the same nodes and cell counts along every box
  // edge (top field: TOP_N cells per edge; sides: TOP_N along the horizontal
  // axis; bottom: TOP_N per edge). With mismatched grids a dig at a face
  // border cut only one side's edge nodes and opened a slit to space.
  const TOP_N = Math.round((U1 - U0) / DIG.cs);
  const DEFS = [
    { id: 'top', top: true, u0: U0, u1: U1, v0: V0, v1: V1, nu: TOP_N, nv: TOP_N },
    { id: 'px', u0: V0, u1: V1, v0: -R, v1: R, nu: TOP_N, nv: 128 },
    { id: 'nx', u0: V0, u1: V1, v0: -R, v1: R, nu: TOP_N, nv: 128 },
    { id: 'pz', u0: U0, u1: U1, v0: -R, v1: R, nu: TOP_N, nv: 128 },
    { id: 'nz', u0: U0, u1: U1, v0: -R, v1: R, nu: TOP_N, nv: 128 },
    { id: 'ny', u0: U0, u1: U1, v0: V0, v1: V1, nu: TOP_N, nv: TOP_N },
  ];
  // Square grids outer faces had before the shared-node layout.
  const OLD_OUTER_N = { px: 128, nx: 128, pz: 128, nz: 192, ny: 96 };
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

  // Distance from the centre to the *rendered* heightfield mesh along a unit
  // direction: the two triangles of the face cell (same diagonal as
  // buildFaceGrids), so clipped cave walls meet the visible rock exactly.
  // Ray from the centre along (dx, dy, dz) against one cell triangle of a
  // face grid; returns the hit distance or 0 when the ray misses it.
  const caveTriHit = (d, h, ka, kb, kc, dx, dy, dz) => {
    const ra = R + h[ka], rb = R + h[kb], rc = R + h[kc];
    const ax = d[ka * 3] * ra, ay = d[ka * 3 + 1] * ra, az = d[ka * 3 + 2] * ra;
    const bx = d[kb * 3] * rb, by = d[kb * 3 + 1] * rb, bz = d[kb * 3 + 2] * rb;
    const cx = d[kc * 3] * rc, cy = d[kc * 3 + 1] * rc, cz = d[kc * 3 + 2] * rc;
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const den = nx * dx + ny * dy + nz * dz;
    if (Math.abs(den) < 1e-9) return 0;
    const t = (nx * ax + ny * ay + nz * az) / den;
    if (!(t > R - 80 && t < R + 80)) return 0;
    const px = dx * t - ax, py = dy * t - ay, pz = dz * t - az;
    const d00 = e1x * e1x + e1y * e1y + e1z * e1z;
    const d01 = e1x * e2x + e1y * e2y + e1z * e2z;
    const d11 = e2x * e2x + e2y * e2y + e2z * e2z;
    const det = d00 * d11 - d01 * d01;
    if (Math.abs(det) < 1e-9) return 0;
    const d20 = px * e1x + py * e1y + pz * e1z;
    const d21 = px * e2x + py * e2y + pz * e2z;
    const v = (d11 * d20 - d01 * d21) / det;
    const w = (d00 * d21 - d01 * d20) / det;
    if (v < -0.02 || w < -0.02 || v + w > 1.02) return 0;
    return t;
  };
  const meshSurfaceRadius = (dx, dy, dz) => {
    const loc = faceForDir(dx, dy, dz);
    const f = loc.face;
    const fu = Math.min(Math.max((loc.u - f.u0) / f.du, 0), f.na - 1e-6);
    const fv = Math.min(Math.max((loc.v - f.v0) / f.dv, 0), f.nb - 1e-6);
    const i = Math.floor(fu), j = Math.floor(fv);
    const k = j * f.vx + i;
    const ka = k, kb = k + 1, kc = k + f.vx, kd = kc + 1;
    const r = caveTriHit(f.dirs, f.h, ka, kb, kc, dx, dy, dz) || caveTriHit(f.dirs, f.h, kb, kd, kc, dx, dy, dz);
    if (r > 0) return r;
    // Degenerate cell: bilinear grid height like sampleFaceGrid.
    return R + sampleFace(f, loc.u, loc.v);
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
    // Tunnel walls / floors below the rock surface: normal from the smooth
    // carve field (points from solid rock into the open tunnel air).
    if (r < surfaceRadius(nx, ny, nz) - 0.12 && fieldAt(p.x, p.y, p.z) > 24) {
      const eps = 0.16;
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
  const _fieldTmp = new THREE.Vector3(), _carveD = new THREE.Vector3();
  const _rayP = new THREE.Vector3();
  const fieldIdx = (ix, iy, iz) => ix + CG.nx * (iy + CG.ny * iz);
  // True when a whole carve cylinder fits inside the 3D field, so no part of
  // the hole gets clipped at the field border.
  const canCarveAt = (P, radius, depth, N) => {
    const outLen = CARVE_OUT;
    const ax = P.x + N.x * outLen, ay = P.y + N.y * outLen, az = P.z + N.z * outLen;
    const bx = P.x - N.x * depth, by = P.y - N.y * depth, bz = P.z - N.z * depth;
    const pad = radius + CG.cs;
    const x0 = CG.x0 + pad, x1 = CG.x0 + CG.nx * CG.cs - pad;
    const y0 = CG.y0 + pad, y1 = CG.y0 + CG.ny * CG.cs - pad;
    const z0 = CG.z0 + pad, z1 = CG.z0 + CG.nz * CG.cs - pad;
    return Math.min(ax, bx) >= x0 && Math.max(ax, bx) <= x1
      && Math.min(ay, by) >= y0 && Math.max(ay, by) <= y1
      && Math.min(az, bz) >= z0 && Math.max(az, bz) <= z1;
  };
  // Trilinear sample of the smooth carve field (0..255, > 127.5 = air).
  const fieldAt = (x, y, z) => {
    const gx = (x - CG.x0) / CG.cs - 0.5, gy = (y - CG.y0) / CG.cs - 0.5, gz = (z - CG.z0) / CG.cs - 0.5;
    if (gx <= -0.5 || gy <= -0.5 || gz <= -0.5 || gx >= CG.nx - 0.5 || gy >= CG.ny - 0.5 || gz >= CG.nz - 0.5) return 0;
    const ix = Math.floor(gx), iy = Math.floor(gy), iz = Math.floor(gz);
    const tx = gx - ix, ty = gy - iy, tz = gz - iz;
    const x0 = Math.max(0, ix), x1 = Math.min(CG.nx - 1, ix + 1);
    const y0 = Math.max(0, iy), y1 = Math.min(CG.ny - 1, iy + 1);
    const z0 = Math.max(0, iz), z1 = Math.min(CG.nz - 1, iz + 1);
    const nx = CG.nx;
    const i000 = x0 + nx * (y0 + CG.ny * z0), i100 = x1 + nx * (y0 + CG.ny * z0);
    const i010 = x0 + nx * (y1 + CG.ny * z0), i110 = x1 + nx * (y1 + CG.ny * z0);
    const i001 = x0 + nx * (y0 + CG.ny * z1), i101 = x1 + nx * (y0 + CG.ny * z1);
    const i011 = x0 + nx * (y1 + CG.ny * z1), i111 = x1 + nx * (y1 + CG.ny * z1);
    const c00 = field[i000] * (1 - tx) + field[i100] * tx;
    const c10 = field[i010] * (1 - tx) + field[i110] * tx;
    const c01 = field[i001] * (1 - tx) + field[i101] * tx;
    const c11 = field[i011] * (1 - tx) + field[i111] * tx;
    return (c00 * (1 - ty) + c10 * ty) * (1 - tz) + (c01 * (1 - ty) + c11 * ty) * tz;
  };
  const isCarveAir = (x, y, z) => fieldAt(x, y, z) > 127.5;
  const insideRockPoint = (x, y, z) => {
    _fieldTmp.set(x, y, z).sub(AST_CENTER);
    const r = _fieldTmp.length();
    if (r < 1e-4) return true;
    return r < surfaceRadius(_fieldTmp.x / r, _fieldTmp.y / r, _fieldTmp.z / r);
  };
  const solidAtPoint = (p) => {
    _solidDir.copy(p).sub(AST_CENTER);
    const r = _solidDir.length();
    if (r < 1e-4) return true;
    _solidDir.multiplyScalar(1 / r);
    const sr = surfaceRadius(_solidDir.x, _solidDir.y, _solidDir.z);
    if (r > sr) return false;
    return fieldAt(p.x, p.y, p.z) <= 127.5;
  };

  // Ore inside newly opened field volume: sphere overlap sampled at 8 points
  // inside the cell, scaled by the newly opened fraction of that cell.
  const carveOre = (cx, cy, cz, frac, ore) => {
    let oreVol = 0;
    if (!(frac > 1e-4)) return 0;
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
      const take = Math.min(v.remaining, CG_CELL_VOL * (inside / 8) * frac);
      if (take <= 1e-4) continue;
      v.remaining -= take;
      ore[v.key] = (ore[v.key] || 0) + take;
      oreVol += take;
    }
    return oreVol;
  };

  // Hollow a round hole into a wall / tunnel face. One hit removes exactly the
  // target circle (a cylinder of half-width `radius`) and reaches `depth` into
  // the rock along -normal – the same way a hit on flat ground lowers the
  // target circle by `depth`. Nothing beside the circle is touched. The SDF
  // values are unioned into the smooth field, so walls stay curved and layers
  // connect seamlessly over many hits.
  const carveAt = (P, radius, depth, normal) => {
    const res = { dugM3: 0, ore: {} };
    if (!(radius > 0.05) || !(depth > 0.01)) return res;
    _carveD.copy(normal);
    if (_carveD.lengthSq() < 1e-6) _carveD.copy(P).sub(AST_CENTER);
    if (_carveD.lengthSq() < 1e-6) _carveD.set(0, 1, 0);
    _carveD.normalize();
    const Nx = _carveD.x, Ny = _carveD.y, Nz = _carveD.z; // outward normal
    // The cylinder starts a little outside the surface, so no cap is created
    // at the tunnel mouth; the heightfield shader opens the round entrance.
    const outLen = CARVE_OUT;
    const reach = radius + Math.max(depth, outLen) + CG.cs * 2;
    const ix0 = Math.max(0, Math.floor((P.x - reach - CG.x0) / CG.cs));
    const ix1 = Math.min(CG.nx - 1, Math.floor((P.x + reach - CG.x0) / CG.cs));
    const iy0 = Math.max(0, Math.floor((P.y - reach - CG.y0) / CG.cs));
    const iy1 = Math.min(CG.ny - 1, Math.floor((P.y + reach - CG.y0) / CG.cs));
    const iz0 = Math.max(0, Math.floor((P.z - reach - CG.z0) / CG.cs));
    const iz1 = Math.min(CG.nz - 1, Math.floor((P.z + reach - CG.z0) / CG.cs));
    let changed = false, oreVol = 0;
    for (let iz = iz0; iz <= iz1; iz++) {
      const cz = CG.z0 + (iz + 0.5) * CG.cs;
      for (let iy = iy0; iy <= iy1; iy++) {
        const cy = CG.y0 + (iy + 0.5) * CG.cs;
        for (let ix = ix0; ix <= ix1; ix++) {
          const cx = CG.x0 + (ix + 0.5) * CG.cs;
          const dx = cx - P.x, dy = cy - P.y, dz = cz - P.z;
          const s = dx * Nx + dy * Ny + dz * Nz; // along outward normal
          if (s < -depth - CG.cs || s > outLen + CG.cs) continue;
          const rx = dx - Nx * s, ry = dy - Ny * s, rz = dz - Nz * s;
          const rho = Math.hypot(rx, ry, rz);
          const dr = rho - radius; // < 0 inside the target circle
          const dAxis = Math.max(-depth - s, s - outLen); // < 0 between P-depth and outside
          if (dr >= CG.cs * 0.5 || dAxis >= CG.cs * 0.5) continue;
          // Signed distance to the capped cylinder in the (rho, s) plane.
          const sdf = Math.min(Math.max(dr, dAxis), 0) + Math.hypot(Math.max(dr, 0), Math.max(dAxis, 0));
          if (sdf >= CG.cs * 0.5) continue;
          const lin = ix + CG.nx * (iy + CG.ny * iz);
          const old = field[lin];
          let val = Math.round(255 * Math.max(0, Math.min(1, 0.5 - sdf / CG.cs)));
          if (val <= 0 || val <= old) continue;
          if (old > 0) {
            // Smooth union with the tunnel already there: overlapping bores
            // blend into one rounded wall instead of stacked sharp rings.
            const os = (0.5 - old / 255) * CG.cs;
            const K = 0.2;
            const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (sdf - os) / K));
            const u = sdf + (os - sdf) * h - K * h * (1 - h);
            val = Math.round(255 * Math.max(0, Math.min(1, 0.5 - u / CG.cs)));
            if (val <= old) continue;
          }
          if (old === 0) fieldNodes.push(lin);
          field[lin] = val;
          changed = true;
          // Only rock inside the asteroid adds to the dug volume and ore.
          _fieldTmp.set(cx, cy, cz).sub(AST_CENTER);
          const rr = _fieldTmp.length();
          if (rr > 1e-4 && rr < surfaceRadius(_fieldTmp.x / rr, _fieldTmp.y / rr, _fieldTmp.z / rr)) {
            const delta = (val - old) / 255;
            res.dugM3 += delta * CG_CELL_VOL;
            oreVol += carveOre(cx, cy, cz, delta, res.ore);
          }
        }
      }
    }
    if (changed) {
      carveTex.needsUpdate = true;
      carveDirty = true;
    }
    res.rockM3 = Math.max(0, res.dugM3 - oreVol);
    return res;
  };

  // Cave wall mesh: smooth surface nets over the same field. Every cell with
  // a sign change gets one vertex where the field crosses 127.5; grid edges
  // with a sign change connect the four neighbouring cell vertices into a
  // quad, so walls, floors and ceilings are curved and connected (no cubes).
  const SN_CX = CG.nx - 1, SN_CY = CG.ny - 1, SN_CZ = CG.nz - 1;
  const SN_ISO = 127.5;
  const SN_EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const SN_DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const _caveP = new THREE.Vector3();
  let caveMesh = null, caveGeo = null;
  const rebuildCave = () => {
    const pos = [], nor = [], col = [], uv = [], indices = [];
    if (fieldNodes.length) {
      const candidates = new Set();
      for (let n = 0; n < fieldNodes.length; n++) {
        const lin = fieldNodes[n];
        const ix = lin % CG.nx, iy = Math.floor(lin / CG.nx) % CG.ny, iz = Math.floor(lin / (CG.nx * CG.ny));
        for (let dx = -1; dx <= 0; dx++) for (let dy = -1; dy <= 0; dy++) for (let dz = -1; dz <= 0; dz++) {
          const cx = ix + dx, cy = iy + dy, cz = iz + dz;
          if (cx < 0 || cy < 0 || cz < 0 || cx >= SN_CX || cy >= SN_CY || cz >= SN_CZ) continue;
          candidates.add(cx + SN_CX * (cy + SN_CY * cz));
        }
      }
      const vmap = new Map();
      const fv = new Float32Array(8);
      for (const key of candidates) {
        const cx = key % SN_CX, cy = Math.floor(key / SN_CX) % SN_CY, cz = Math.floor(key / (SN_CX * SN_CY));
        let above = 0, below = 0;
        for (let c = 0; c < 8; c++) {
          const v = field[fieldIdx(cx + (c & 1), cy + ((c >> 1) & 1), cz + ((c >> 2) & 1))];
          fv[c] = v;
          if (v > SN_ISO) above++; else below++;
        }
        if (!above || !below) continue;
        let sx = 0, sy = 0, sz = 0, cnt = 0;
        for (let e = 0; e < 12; e++) {
          const a = SN_EDGES[e][0], b = SN_EDGES[e][1], va = fv[a], vb = fv[b];
          if ((va > SN_ISO) === (vb > SN_ISO)) continue;
          const t = (SN_ISO - va) / (vb - va);
          const ax = a & 1, ay = (a >> 1) & 1, az = (a >> 2) & 1;
          const bx = b & 1, by = (b >> 1) & 1, bz = (b >> 2) & 1;
          sx += ax + (bx - ax) * t; sy += ay + (by - ay) * t; sz += az + (bz - az) * t; cnt++;
        }
        if (!cnt) continue;
        sx /= cnt; sy /= cnt; sz /= cnt;
        let px = CG.x0 + (cx + 0.5 + sx) * CG.cs;
        let py = CG.y0 + (cy + 0.5 + sy) * CG.cs;
        let pz = CG.z0 + (cz + 0.5 + sz) * CG.cs;
        // Pull the vertex onto the smooth trilinear iso-surface (field = 127.5).
        // The heightfield hole is cut from that same smooth field, so the cave
        // wall follows the hole edge instead of the coarser cell average.
        for (let it = 0; it < 3; it++) {
          const f0 = fieldAt(px, py, pz) - SN_ISO;
          if (Math.abs(f0) < 0.5) break;
          const hh = 0.2;
          const gx = (fieldAt(px + hh, py, pz) - fieldAt(px - hh, py, pz)) / (2 * hh);
          const gy = (fieldAt(px, py + hh, pz) - fieldAt(px, py - hh, pz)) / (2 * hh);
          const gz = (fieldAt(px, py, pz + hh) - fieldAt(px, py, pz - hh)) / (2 * hh);
          const g2 = gx * gx + gy * gy + gz * gz;
          if (g2 < 1e-6) break;
          let s = -f0 / g2;
          const gl = Math.sqrt(g2);
          if (Math.abs(s * gl) > 0.2) s = Math.sign(s) * 0.2 / gl;
          px += gx * s; py += gy * s; pz += gz * s;
        }
        // Surface normal points toward the air side = positive field gradient,
        // sampled on the smooth field at the projected vertex so tunnel walls
        // shade without the 0.25 m voxel bands.
        const nh = 0.18;
        const gx = fieldAt(px + nh, py, pz) - fieldAt(px - nh, py, pz);
        const gy = fieldAt(px, py + nh, pz) - fieldAt(px, py - nh, pz);
        const gz = fieldAt(px, py, pz + nh) - fieldAt(px, py, pz - nh);
        let gl = Math.hypot(gx, gy, gz), nx, ny, nz;
        if (gl > 1e-6) { nx = gx / gl; ny = gy / gl; nz = gz / gl; }
        else { _caveP.set(px, py, pz).sub(AST_CENTER).normalize(); nx = _caveP.x; ny = _caveP.y; nz = _caveP.z; }
        _caveP.set(px, py, pz);
        const v = oreAtPoint(_caveP);
        let cr = 0.86, cg = 0.85, cb = 0.82;
        if (v) { const t = v.type.tint; cr = t[0]; cg = t[1]; cb = t[2]; }
        vmap.set(key, pos.length / 3);
        pos.push(px, py, pz); nor.push(nx, ny, nz); col.push(cr, cg, cb); uv.push(0, 0);
      }
      // One quad per grid edge where air meets solid rock. The whole field
      // surface is meshed; the clip below cuts off what pokes out of the rock.
      const emitQuad = (ka, kb, kc, kd, ax, ay, az, bx, by, bz) => {
        const i0 = vmap.get(ka), i1 = vmap.get(kb), i2 = vmap.get(kc), i3 = vmap.get(kd);
        if (i0 === undefined || i1 === undefined || i2 === undefined || i3 === undefined) return;
        const o0 = i0 * 3, o1 = i1 * 3, o2 = i2 * 3;
        const e1x = pos[o1] - pos[o0], e1y = pos[o1 + 1] - pos[o0 + 1], e1z = pos[o1 + 2] - pos[o0 + 2];
        const e2x = pos[o2] - pos[o0], e2y = pos[o2 + 1] - pos[o0 + 1], e2z = pos[o2 + 2] - pos[o0 + 2];
        const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
        if (nx * nx + ny * ny + nz * nz < 1e-10) return;
        // normal must point from the solid node toward the air node
        const dx = ax - bx, dy = ay - by, dz = az - bz;
        if (nx * dx + ny * dy + nz * dz < 0) {
          indices.push(i0, i2, i1, i0, i3, i2);
        } else {
          indices.push(i0, i1, i2, i0, i2, i3);
        }
      };
      const inCell = (cx, cy, cz) => cx >= 0 && cy >= 0 && cz >= 0 && cx < SN_CX && cy < SN_CY && cz < SN_CZ;
      for (let n = 0; n < fieldNodes.length; n++) {
        const lin = fieldNodes[n];
        if (field[lin] <= SN_ISO) continue;
        const x = lin % CG.nx, y = Math.floor(lin / CG.nx) % CG.ny, z = Math.floor(lin / (CG.nx * CG.ny));
        const ax = CG.x0 + (x + 0.5) * CG.cs, ay = CG.y0 + (y + 0.5) * CG.cs, az = CG.z0 + (z + 0.5) * CG.cs;
        for (const [dx, dy, dz] of SN_DIRS) {
          const nx2 = x + dx, ny2 = y + dy, nz2 = z + dz;
          if (nx2 < 0 || ny2 < 0 || nz2 < 0 || nx2 >= CG.nx || ny2 >= CG.ny || nz2 >= CG.nz) continue;
          if (field[fieldIdx(nx2, ny2, nz2)] > SN_ISO) continue;
          const bx = ax + dx * CG.cs, by = ay + dy * CG.cs, bz = az + dz * CG.cs;
          if (dx !== 0) {
            if (y < 1 || z < 1 || y > SN_CY - 1 || z > SN_CZ - 1) continue;
            const ex = Math.min(x, nx2);
            if (!inCell(ex, y - 1, z - 1) || !inCell(ex, y, z)) continue;
            const ka = ex + SN_CX * ((y - 1) + SN_CY * (z - 1));
            const kb = ex + SN_CX * (y + SN_CY * (z - 1));
            const kc = ex + SN_CX * (y + SN_CY * z);
            const kd = ex + SN_CX * ((y - 1) + SN_CY * z);
            emitQuad(ka, kb, kc, kd, ax, ay, az, bx, by, bz);
          } else if (dy !== 0) {
            if (x < 1 || z < 1 || x > SN_CX - 1 || z > SN_CZ - 1) continue;
            const ey = Math.min(y, ny2);
            if (!inCell(x - 1, ey, z - 1) || !inCell(x, ey, z)) continue;
            const ka = (x - 1) + SN_CX * (ey + SN_CY * (z - 1));
            const kb = x + SN_CX * (ey + SN_CY * (z - 1));
            const kc = x + SN_CX * (ey + SN_CY * z);
            const kd = (x - 1) + SN_CX * (ey + SN_CY * z);
            emitQuad(ka, kb, kc, kd, ax, ay, az, bx, by, bz);
          } else {
            if (x < 1 || y < 1 || x > SN_CX - 1 || y > SN_CY - 1) continue;
            const ez = Math.min(z, nz2);
            if (!inCell(x - 1, y - 1, ez) || !inCell(x, y, ez)) continue;
            const ka = (x - 1) + SN_CX * ((y - 1) + SN_CY * ez);
            const kb = x + SN_CX * ((y - 1) + SN_CY * ez);
            const kc = x + SN_CX * (y + SN_CY * ez);
            const kd = (x - 1) + SN_CX * (y + SN_CY * ez);
            emitQuad(ka, kb, kc, kd, ax, ay, az, bx, by, bz);
          }
        }
      }
    }
    // Cut the cave surface at the rendered heightfield mesh. The heightfield
    // shader discards its rock fragments inside the carve air, so the cave
    // wall has to reach that exact surface around tunnel mouths – otherwise a
    // gap shows space through the asteroid. A positive overlap pokes out as a
    // dark collar around the hole, so the cut sits exactly on the surface.
    // Steep walls (dug pit walls are one cell wide cliffs) change the height
    // by metres across a single cave triangle, so the cut is refined by
    // subdividing crossing triangles and re-sampling the real heightfield at
    // every new midpoint; a plain linear cut along the long edge landed up to
    // a metre off and left pinholes at the tunnel rim seen from some angles.
    const CAVE_OVERLAP = 0.0;
    const outPos = [], outNor = [], outCol = [], outUv = [];
    if (indices.length) {
      const phiAt = (px, py, pz) => {
        const dx = px - AST_CENTER.x, dy = py - AST_CENTER.y, dz = pz - AST_CENTER.z;
        const r = Math.hypot(dx, dy, dz) || 1;
        return meshSurfaceRadius(dx / r, dy / r, dz / r) - r + CAVE_OVERLAP;
      };
      const phi = new Float32Array(pos.length / 3).fill(NaN);
      const phiOf = (i) => {
        let v = phi[i];
        if (Number.isNaN(v)) { v = phiAt(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); phi[i] = v; }
        return v;
      };
      const rawV = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], col[i * 3], col[i * 3 + 1], col[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]];
      const putV = (v) => { outPos.push(v[0], v[1], v[2]); outNor.push(v[3], v[4], v[5]); outCol.push(v[6], v[7], v[8]); outUv.push(v[9], v[10]); };
      const mixV = (a, b, tt) => {
        const mv = new Array(11);
        for (let k = 0; k < 11; k++) mv[k] = a[k] + (b[k] - a[k]) * tt;
        const nl = Math.hypot(mv[3], mv[4], mv[5]) || 1;
        mv[3] /= nl; mv[4] /= nl; mv[5] /= nl;
        return mv;
      };
      const edge2 = (a, b) => { const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2]; return dx * dx + dy * dy + dz * dz; };
      const CLIP_EDGE2 = 0.06 * 0.06;
      const emitClipped = (v0, v1, v2, s0, s1, s2, depth) => {
        const in0 = s0 >= 0, in1 = s1 >= 0, in2 = s2 >= 0;
        if (in0 && in1 && in2) { putV(v0); putV(v1); putV(v2); return; }
        let force = false;
        if (!in0 && !in1 && !in2) {
          // A cliff can poke into a triangle whose corners are all outside.
          if (phiAt((v0[0] + v1[0] + v2[0]) / 3, (v0[1] + v1[1] + v2[1]) / 3, (v0[2] + v1[2] + v2[2]) / 3) < 0) return;
          force = true;
        }
        if (depth < 5 && (force || edge2(v0, v1) > CLIP_EDGE2 || edge2(v1, v2) > CLIP_EDGE2 || edge2(v2, v0) > CLIP_EDGE2)) {
          const m01 = mixV(v0, v1, 0.5), m12 = mixV(v1, v2, 0.5), m20 = mixV(v2, v0, 0.5);
          const s01 = phiAt(m01[0], m01[1], m01[2]), s12 = phiAt(m12[0], m12[1], m12[2]), s20 = phiAt(m20[0], m20[1], m20[2]);
          emitClipped(v0, m01, m20, s0, s01, s20, depth + 1);
          emitClipped(m01, v1, m12, s01, s1, s12, depth + 1);
          emitClipped(m20, m12, v2, s20, s12, s2, depth + 1);
          emitClipped(m01, m12, m20, s01, s12, s20, depth + 1);
          return;
        }
        if (force) return;
        const vs = [v0, v1, v2], ss = [s0, s1, s2], ins = [in0, in1, in2];
        const poly = [];
        for (let e = 0; e < 3; e++) {
          const a = e, b = (e + 1) % 3;
          if (ins[a]) poly.push(vs[a]);
          if (ins[a] !== ins[b]) poly.push(mixV(vs[a], vs[b], ss[a] / (ss[a] - ss[b])));
        }
        for (let k = 1; k + 1 < poly.length; k++) { putV(poly[0]); putV(poly[k]); putV(poly[k + 1]); }
      };
      for (let t = 0; t < indices.length; t += 3) {
        const i0 = indices[t], i1 = indices[t + 1], i2 = indices[t + 2];
        emitClipped(rawV(i0), rawV(i1), rawV(i2), phiOf(i0), phiOf(i1), phiOf(i2), 0);
      }
    }
    if (caveGeo) caveGeo.dispose();
    caveGeo = new THREE.BufferGeometry();
    caveGeo.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
    caveGeo.setAttribute('normal', new THREE.Float32BufferAttribute(outNor, 3));
    caveGeo.setAttribute('color', new THREE.Float32BufferAttribute(outCol, 3));
    caveGeo.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
    if (!caveMesh) {
      caveMesh = new THREE.Mesh(caveGeo, caveMat);
      caveMesh.frustumCulled = false;
      caveMesh.castShadow = false;
      caveMesh.receiveShadow = true;
      scene.add(caveMesh);
    } else {
      caveMesh.geometry = caveGeo;
    }
    caveMesh.visible = outPos.length > 0;
    carveDirty = false;
  };

  const b64Of = (bytes) => {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x2000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x2000));
    return btoa(bin);
  };
  const bytesOf = (str) => {
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  const encodeCarve = () => {
    if (!fieldNodes.length) return '';
    const inds = new Uint32Array(fieldNodes.length);
    const vals = new Uint8Array(fieldNodes.length);
    for (let i = 0; i < fieldNodes.length; i++) { inds[i] = fieldNodes[i]; vals[i] = field[fieldNodes[i]]; }
    return `f3:${b64Of(new Uint8Array(inds.buffer))}:${b64Of(vals)}`;
  };
  const oldFieldAt = (oldField, x, y, z) => {
    const gx = (x - OLD_CG.x0) / OLD_CG.cs - 0.5, gy = (y - OLD_CG.y0) / OLD_CG.cs - 0.5, gz = (z - OLD_CG.z0) / OLD_CG.cs - 0.5;
    if (gx <= -0.5 || gy <= -0.5 || gz <= -0.5 || gx >= OLD_CG.nx - 0.5 || gy >= OLD_CG.ny - 0.5 || gz >= OLD_CG.nz - 0.5) return 0;
    const ix = Math.floor(gx), iy = Math.floor(gy), iz = Math.floor(gz);
    const tx = gx - ix, ty = gy - iy, tz = gz - iz;
    const x0 = Math.max(0, ix), x1 = Math.min(OLD_CG.nx - 1, ix + 1);
    const y0 = Math.max(0, iy), y1 = Math.min(OLD_CG.ny - 1, iy + 1);
    const z0 = Math.max(0, iz), z1 = Math.min(OLD_CG.nz - 1, iz + 1);
    const nx = OLD_CG.nx, ny = OLD_CG.ny;
    const g = (a, b, c) => oldField[a + nx * (b + ny * c)];
    const c00 = g(x0, y0, z0) * (1 - tx) + g(x1, y0, z0) * tx;
    const c10 = g(x0, y1, z0) * (1 - tx) + g(x1, y1, z0) * tx;
    const c01 = g(x0, y0, z1) * (1 - tx) + g(x1, y0, z1) * tx;
    const c11 = g(x0, y1, z1) * (1 - tx) + g(x1, y1, z1) * tx;
    return (c00 * (1 - ty) + c10 * ty) * (1 - tz) + (c01 * (1 - ty) + c11 * ty) * tz;
  };
  const decodeCarve = (str) => {
    field.fill(0); fieldNodes.length = 0;
    const put = (lin, val) => {
      if (lin < 0 || lin >= field.length || !(val > 0)) return;
      if (field[lin] === 0) fieldNodes.push(lin);
      if (val > field[lin]) field[lin] = val;
    };
    const fine = /^f[23]:/.test(str);
    if (typeof str === 'string' && fine) {
      try {
        const parts = str.split(':');
        if (parts.length === 3) {
          const ib = bytesOf(parts[1]), vb = bytesOf(parts[2]);
          if (ib.length % 4 === 0) {
            const inds = new Uint32Array(ib.buffer, ib.byteOffset, ib.byteLength / 4);
            const n = Math.min(inds.length, vb.length);
            if (str.startsWith('f3:')) {
              for (let i = 0; i < n; i++) put(inds[i], vb[i]);
            } else {
              // Older saves stored the 0.5 m carve grid. Rebuild that grid
              // and sample it onto the 0.25 m nodes around every stored node,
              // so tunnels, shafts and their mouths survive the upgrade.
              const oldField = new Uint8Array(OLD_CG.nx * OLD_CG.ny * OLD_CG.nz);
              for (let i = 0; i < n; i++) { const lin = inds[i]; if (lin < oldField.length && vb[i] > oldField[lin]) oldField[lin] = vb[i]; }
              const nx = CG.nx, ny = CG.ny;
              for (let i = 0; i < n; i++) {
                const lin = inds[i], val = vb[i];
                if (lin >= oldField.length || !(val > 0)) continue;
                const ox = lin % OLD_CG.nx, oy = Math.floor(lin / OLD_CG.nx) % OLD_CG.ny, oz = Math.floor(lin / (OLD_CG.nx * OLD_CG.ny));
                const wx = OLD_CG.x0 + (ox + 0.5) * OLD_CG.cs, wy = OLD_CG.y0 + (oy + 0.5) * OLD_CG.cs, wz = OLD_CG.z0 + (oz + 0.5) * OLD_CG.cs;
                const cx = Math.round((wx - CG.x0) / CG.cs - 0.5), cy = Math.round((wy - CG.y0) / CG.cs - 0.5), cz = Math.round((wz - CG.z0) / CG.cs - 0.5);
                for (let dz = -1; dz <= 2; dz++) for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) {
                  const jx = cx + dx, jy = cy + dy, jz = cz + dz;
                  if (jx < 0 || jy < 0 || jz < 0 || jx >= nx || jy >= ny || jz >= CG.nz) continue;
                  const px = CG.x0 + (jx + 0.5) * CG.cs, py = CG.y0 + (jy + 0.5) * CG.cs, pz = CG.z0 + (jz + 0.5) * CG.cs;
                  const v = Math.round(oldFieldAt(oldField, px, py, pz));
                  if (v > 0) put(jx + nx * (jy + ny * jz), v);
                }
              }
            }
          }
        }
      } catch { /* keep the field empty on broken data */ }
    } else if (typeof str === 'string' && str.length >= 8) {
      // Legacy saves stored a base64 list of full air cells.
      try {
        const ib = bytesOf(str);
        if (ib.length % 4 === 0) {
          const inds = new Uint32Array(ib.buffer, ib.byteOffset, ib.byteLength / 4);
          const nx = CG.nx, ny = CG.ny;
          for (let i = 0; i < inds.length; i++) {
            const lin = inds[i];
            if (lin >= OLD_CG.nx * OLD_CG.ny * OLD_CG.nz) continue;
            const ox = lin % OLD_CG.nx, oy = Math.floor(lin / OLD_CG.nx) % OLD_CG.ny, oz = Math.floor(lin / (OLD_CG.nx * OLD_CG.ny));
            for (let dz = 0; dz <= 2; dz++) for (let dy = 0; dy <= 2; dy++) for (let dx = 0; dx <= 2; dx++) {
              const jx = ox * 2 + dx, jy = oy * 2 + dy, jz = oz * 2 + dz;
              if (jx < nx && jy < ny && jz < CG.nz) put(jx + nx * (jy + ny * jz), 255);
            }
          }
        }
      } catch { /* keep the field empty on broken data */ }
    }
    carveTex.needsUpdate = true;
    carveDirty = true;
  };

  // Vertex updates, digging and height queries (terrain-dig.js)
  const editor = createTerrainDig({
    faces, topFace, R, maxDepth, AST_CENTER, DIG, faceParam,
    oreAtPoint, oreRemovedAt,
  });
  const { dig: digHeightField, redrawAll } = editor;

  // How far the aim point sits below the rock surface along its own radial
  // column. Small = normal surface hit (the heightfield cut handles it);
  // large = the ray reached rock behind an opening (wall / tunnel / overhang).
  const topSurfaceGap = (p) => {
    const dx = p.x - AST_CENTER.x, dy = p.y - AST_CENTER.y, dz = p.z - AST_CENTER.z;
    const l = Math.hypot(dx, dy, dz);
    if (l < 1e-4) return Infinity;
    return surfaceRadius(dx / l, dy / l, dz / l) - l;
  };
  const _digNormal = new THREE.Vector3(), _digUp = new THREE.Vector3();
  // Angle between the surface normal and the local "down into the rock"
  // direction. Flat ground = 1, a vertical wall = 0.
  const normalRadialDot = (p, n) => {
    _digUp.copy(p).sub(AST_CENTER);
    const l = _digUp.length();
    if (l < 1e-4) return 1;
    return (n.x * _digUp.x + n.y * _digUp.y + n.z * _digUp.z) / l;
  };
  const dig = (point, radius, maxLen = maxDepth) => {
    const depth = Math.max(0.05, Math.min(maxLen, maxDepth));
    surfaceNormalAt(point, _digNormal);
    const gap = topSurfaceGap(point);
    const intoWall = normalRadialDot(point, _digNormal) < 0.78;
    // A wall / buried rock face is hollowed with a round cylinder that goes
    // `depth` into the rock along the circle direction; flat ground is cut by
    // the heightfield (same circle, lowered by `depth`).
    if ((gap > 0.22 || intoWall) && canCarveAt(point, radius, depth, _digNormal)) {
      const cr = carveAt(point, radius, depth, _digNormal);
      let ov = 0;
      for (const k of Object.keys(cr.ore)) ov += cr.ore[k];
      return { dugM3: cr.dugM3, ore: cr.ore, rockM3: Math.max(0, cr.dugM3 - ov) };
    }
    const res = digHeightField(point, radius, maxLen);
    if (res.dugM3 > 0 && fieldNodes.length) carveDirty = true;
    return res;
  };
  // Ship guns only ever strip the outer rock skin with the heightfield cut.
  // They never carve tunnels or pockets, and refuse hits that are already in
  // a carved hole or on a steep face (where a cut would look odd).
  const digGun = (point, radius, maxLen = 0.55) => {
    surfaceNormalAt(point, _digNormal);
    if (topSurfaceGap(point) > 0.22 || normalRadialDot(point, _digNormal) < 0.70) {
      return { dugM3: 0, ore: {}, rockM3: 0 };
    }
    const res = digHeightField(point, radius, maxLen);
    if (res.dugM3 > 0 && fieldNodes.length) carveDirty = true;
    return res;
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
    if (fieldAt(p.x, p.y, p.z) > 127.5) {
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
    // Feet a hair below the tunnel floor: if there is tunnel air just above,
    // snap up to the smooth floor boundary. Solid rock all around (tunnel
    // wall) keeps the heightfield value so the climb check blocks the step.
    const lift = 0.4;
    if (fieldAt(AST_CENTER.x + dx * (l + lift), AST_CENTER.y + dy * (l + lift), AST_CENTER.z + dz * (l + lift)) > 127.5) {
      let a = l, b = l + lift; // a solid, b air
      for (let k = 0; k < 6; k++) {
        const m = (a + b) * 0.5;
        _rayP.set(AST_CENTER.x + dx * m, AST_CENTER.y + dy * m, AST_CENTER.z + dz * m);
        if (solidAtPoint(_rayP)) a = m; else b = m;
      }
      return Math.max(0.45, b);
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
    if (fieldAt(p.x, p.y, p.z) <= 127.5) return Infinity;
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

  const shipTarget = makeShipTarget({ AST_CENTER, LANDER, clamp, faceForDir, onPlatform, surfaceRadius, surfaceNormalAt, fieldAt });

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
    if (bin.length === f.count * 2) {
      for (let k = 0; k < f.count; k++) {
        const dep = (bin.charCodeAt(k * 2) | (bin.charCodeAt(k * 2 + 1) << 8)) / 100;
        f.h[k] = Math.max(-R, f.orig[k] - Math.min(maxDepth, dep));
      }
      return true;
    }
    // Legacy saves used a coarser top grid (100 cells instead of the current
    // 160). Resample the stored depth field bilinearly onto the fine grid so
    // old craters, tunnels and progress survive the upgrade.
    if (!f.top) return false;
    const oldCount = bin.length / 2;
    const side = Math.round(Math.sqrt(oldCount));
    if (bin.length % 2 !== 0 || side < 2 || side * side !== oldCount) return false;
    const oldN = side - 1;
    const oldDep = new Float32Array(oldCount);
    for (let k = 0; k < oldCount; k++) {
      oldDep[k] = Math.min(maxDepth, (bin.charCodeAt(k * 2) | (bin.charCodeAt(k * 2 + 1) << 8)) / 100);
    }
    const vx = f.vx;
    for (let j = 0; j <= f.nb; j++) {
      const v = (j / f.nb) * oldN;
      const j0 = Math.min(oldN - 1, Math.floor(v)), j1 = j0 + 1, tv = v - j0;
      for (let i = 0; i <= f.na; i++) {
        const u = (i / f.na) * oldN;
        const i0 = Math.min(oldN - 1, Math.floor(u)), i1 = i0 + 1, tu = u - i0;
        const d00 = oldDep[j0 * side + i0], d10 = oldDep[j0 * side + i1];
        const d01 = oldDep[j1 * side + i0], d11 = oldDep[j1 * side + i1];
        const dep = (d00 * (1 - tu) + d10 * tu) * (1 - tv) + (d01 * (1 - tu) + d11 * tu) * tv;
        const k = j * vx + i;
        f.h[k] = Math.max(-R, f.orig[k] - Math.min(maxDepth, dep));
      }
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
          } else {
            // Older saves store the square outer grids: resample those depths
            // onto the shared-node grids so their outer craters survive.
            const oldTotal = outerFaces.reduce((s, f) => s + (OLD_OUTER_N[f.id] + 1) * (OLD_OUTER_N[f.id] + 1), 0);
            if (bin.length === oldTotal * 2) {
              let o = 0;
              for (const f of outerFaces) {
                const on = OLD_OUTER_N[f.id], ovx = on + 1;
                const dep = (i, j) => {
                  const k = o + j * ovx + i;
                  return (bin.charCodeAt(k * 2) | (bin.charCodeAt(k * 2 + 1) << 8)) / 100;
                };
                for (let j = 0; j <= f.nb; j++) {
                  const gj = (j * on) / f.nb, j0 = Math.min(on - 1, Math.floor(gj)), tv = gj - j0;
                  for (let i = 0; i <= f.na; i++) {
                    const gi = (i * on) / f.na, i0 = Math.min(on - 1, Math.floor(gi)), tu = gi - i0;
                    const top = dep(i0, j0) * (1 - tu) + dep(i0 + 1, j0) * tu;
                    const bot = dep(i0, j0 + 1) * (1 - tu) + dep(i0 + 1, j0 + 1) * tu;
                    const k = j * f.vx + i;
                    f.h[k] = Math.max(-R, f.orig[k] - Math.min(maxDepth, top * (1 - tv) + bot * tv));
                  }
                }
                o += ovx * ovx;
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
    let vol = 0;
    for (let i = 0; i < fieldNodes.length; i++) {
      const lin = fieldNodes[i];
      const val = field[lin];
      if (val <= 0) continue;
      const ix = lin % CG.nx, iy = Math.floor(lin / CG.nx) % CG.ny, iz = Math.floor(lin / (CG.nx * CG.ny));
      const cx = CG.x0 + (ix + 0.5) * CG.cs, cy = CG.y0 + (iy + 0.5) * CG.cs, cz = CG.z0 + (iz + 0.5) * CG.cs;
      if (insideRockPoint(cx, cy, cz)) vol += (val / 255) * CG_CELL_VOL;
    }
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
    faces, topFace, veins, markers, heightAt, dig, digGun, raycast, oreAtPoint, nearestVein, update,
    onPlatform, shipTarget, serialize, restore, reset,
    surfaceRadius, origRadius, surfaceNormalAt, radiusAt, ceilingAt, solidAtPoint, isCarveAir, topWorld, topCoords, fieldAt,
    diggableVolume, dugVolume, airCellCount: () => { let n = 0; for (let i = 0; i < fieldNodes.length; i++) if (field[fieldNodes[i]] > 127.5) n++; return n; },
  };
}
