// Smooth surface extraction (Surface Nets) for the voxel field. The field stays
// one cubic metre per cell for mining and saves; the renderer turns it into a
// continuous mesh without the blocky cube faces.

import { EMPTY, ORE_BY_TYPE, ROCK } from './voxel.js';

const CORNERS = [
  [0, 0, 0],
  [1, 0, 0],
  [0, 1, 0],
  [1, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [0, 1, 1],
  [1, 1, 1],
];

const CROSSING_EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

// Linear RGB tints multiplied with the moon albedo map.
const TINTS = {
  rock: [0.92, 0.88, 0.82],
  iron: [1.0, 0.84, 0.64],
  crystal: [0.58, 0.92, 1.0],
  rare: [1.0, 0.6, 0.24],
};

// Bump mapping still uses the spherical UVs; two maps around the equator keep
// the relief detail high without loading an 8K texture on mobile.
const TERRAIN_TILE_U = 2;

const wrap = (value) => value - Math.floor(value);

function tone(x, y, z) {
  return 0.9 + wrap(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453) * 0.1;
}

// Rotated spherical projection: the landing area at +Y sits on the lunar
// equator of the map instead of the pinched texture pole.
export function moonUV(x, y, z, target) {
  const length = Math.hypot(x, y, z) || 1;
  const u = Math.atan2(y, x) / (Math.PI * 2) + 0.5;
  const v = 0.5 + Math.asin(Math.max(-1, Math.min(1, z / length))) / Math.PI;
  target[0] = u;
  target[1] = v;
  return target;
}

function vertexColor(types, x, y, z, out) {
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let i = 0; i < 8; i += 1) {
    const type = types[i];
    if (type === EMPTY) continue;
    const tint = type === ROCK
      ? TINTS.rock
      : TINTS[ORE_BY_TYPE[type]] || TINTS.rock;
    r += tint[0];
    g += tint[1];
    b += tint[2];
    count += 1;
  }
  const shade = tone(x, y, z);
  out[0] = (r / count) * shade;
  out[1] = (g / count) * shade;
  out[2] = (b / count) * shade;
}

// Builds one chunk of the smooth asteroid surface. Every chunk owns the
// lattice cubes inside its bounds and reads a one-cell margin for the smooth
// stitching, so neighbouring chunks meet without cracks.
export function buildSmoothChunkMesh(field, cx, cy, cz) {
  const size = field.chunk;
  const startX = cx * size;
  const startY = cy * size;
  const startZ = cz * size;
  const half = field.half;
  const side = size + 1;
  const vertexAt = new Int32Array(side * side * side).fill(-1);

  const vx = [];
  const vy = [];
  const vz = [];
  const vnx = [];
  const vny = [];
  const vnz = [];
  const vcr = [];
  const vcg = [];
  const vcb = [];

  const cubeX = new Float32Array(2);
  const cubeY = new Float32Array(2);
  const cubeZ = new Float32Array(2);
  const types = new Uint8Array(8);
  const solid = new Uint8Array(8);
  const color = new Float32Array(3);

  const cornerIndex = (ox, oy, oz) => ox + 2 * (oy + 2 * oz);
  const cubeSlot = (x, y, z) => {
    const ox = x - startX + 1;
    const oy = y - startY + 1;
    const oz = z - startZ + 1;
    if (ox < 0 || oy < 0 || oz < 0 || ox >= side || oy >= side || oz >= side) return -1;
    return ox + side * (oy + side * oz);
  };

  // 1. One vertex per surface cube, in a one-cube halo around the chunk.
  for (let z = startZ - 1; z < startZ + size; z += 1) {
    cubeZ[0] = z - half + 0.5;
    cubeZ[1] = z - half + 1.5;
    for (let y = startY - 1; y < startY + size; y += 1) {
      cubeY[0] = y - half + 0.5;
      cubeY[1] = y - half + 1.5;
      for (let x = startX - 1; x < startX + size; x += 1) {
        let count = 0;
        for (let i = 0; i < 8; i += 1) {
          const c = CORNERS[i];
          const type = field.get(x + c[0], y + c[1], z + c[2]);
          types[i] = type;
          solid[i] = type === EMPTY ? 0 : 1;
          count += solid[i];
        }
        if (count === 0 || count === 8) continue;

        cubeX[0] = x - half + 0.5;
        cubeX[1] = x - half + 1.5;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let crossings = 0;
        for (let e = 0; e < CROSSING_EDGES.length; e += 1) {
          const a = CROSSING_EDGES[e][0];
          const b = CROSSING_EDGES[e][1];
          if (solid[a] === solid[b]) continue;
          const ca = CORNERS[a];
          const cb = CORNERS[b];
          sx += (cubeX[ca[0]] + cubeX[cb[0]]) * 0.5;
          sy += (cubeY[ca[1]] + cubeY[cb[1]]) * 0.5;
          sz += (cubeZ[ca[2]] + cubeZ[cb[2]]) * 0.5;
          crossings += 1;
        }
        if (crossings === 0) continue;

        // Density gradient from the eight corner samples points inward; the
        // negative gradient is the outward normal. It depends only on corner
        // data, so normals stay seamless across chunk borders.
        const gx =
          solid[cornerIndex(1, 0, 0)] + solid[cornerIndex(1, 1, 0)] +
          solid[cornerIndex(1, 0, 1)] + solid[cornerIndex(1, 1, 1)] -
          solid[cornerIndex(0, 0, 0)] - solid[cornerIndex(0, 1, 0)] -
          solid[cornerIndex(0, 0, 1)] - solid[cornerIndex(0, 1, 1)];
        const gy =
          solid[cornerIndex(0, 1, 0)] + solid[cornerIndex(1, 1, 0)] +
          solid[cornerIndex(0, 1, 1)] + solid[cornerIndex(1, 1, 1)] -
          solid[cornerIndex(0, 0, 0)] - solid[cornerIndex(1, 0, 0)] -
          solid[cornerIndex(0, 0, 1)] - solid[cornerIndex(1, 0, 1)];
        const gz =
          solid[cornerIndex(0, 0, 1)] + solid[cornerIndex(1, 0, 1)] +
          solid[cornerIndex(0, 1, 1)] + solid[cornerIndex(1, 1, 1)] -
          solid[cornerIndex(0, 0, 0)] - solid[cornerIndex(1, 0, 0)] -
          solid[cornerIndex(0, 1, 0)] - solid[cornerIndex(1, 1, 0)];
        let nx = -gx;
        let ny = -gy;
        let nz = -gz;
        const length = Math.hypot(nx, ny, nz);
        if (length > 0) {
          nx /= length;
          ny /= length;
          nz /= length;
        } else {
          nx = 0;
          ny = 1;
          nz = 0;
        }

        vertexColor(types, x, y, z, color);
        const slot = cubeSlot(x, y, z);
        vertexAt[slot] = vx.length;
        vx.push(sx / crossings);
        vy.push(sy / crossings);
        vz.push(sz / crossings);
        vnx.push(nx);
        vny.push(ny);
        vnz.push(nz);
        vcr.push(color[0]);
        vcg.push(color[1]);
        vcb.push(color[2]);
      }
    }
  }

  if (vx.length === 0) return null;

  // 2. Connect vertices around every sign-changing lattice edge.
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const uvA = [0, 0];
  const uvB = [0, 0];
  const uvC = [0, 0];

  const emitTriangle = (a, b, c) => {
    moonUV(vx[a], vy[a], vz[a], uvA);
    moonUV(vx[b], vy[b], vz[b], uvB);
    moonUV(vx[c], vy[c], vz[c], uvC);
    const spread = Math.max(uvA[0], uvB[0], uvC[0]) - Math.min(uvA[0], uvB[0], uvC[0]);
    const shift = spread > 0.5 ? 1 : 0;
    const ids = [a, b, c];
    const verts = [uvA, uvB, uvC];
    for (let i = 0; i < 3; i += 1) {
      const id = ids[i];
      positions.push(vx[id], vy[id], vz[id]);
      normals.push(vnx[id], vny[id], vnz[id]);
      colors.push(vcr[id], vcg[id], vcb[id]);
      const u = verts[i][0] + (shift && verts[i][0] < 0.5 ? 1 : 0);
      uvs.push(u * TERRAIN_TILE_U, verts[i][1]);
    }
  };

  const emitQuad = (ids) => {
    const [a, b, c, d] = ids;
    const ex = vx[b] - vx[a];
    const ey = vy[b] - vy[a];
    const ez = vz[b] - vz[a];
    const fx = vx[c] - vx[a];
    const fy = vy[c] - vy[a];
    const fz = vz[c] - vz[a];
    const qx = ey * fz - ez * fy;
    const qy = ez * fx - ex * fz;
    const qz = ex * fy - ey * fx;
    const dot = qx * (vnx[a] + vnx[b] + vnx[c] + vnx[d]) +
      qy * (vny[a] + vny[b] + vny[c] + vny[d]) +
      qz * (vnz[a] + vnz[b] + vnz[c] + vnz[d]);
    if (dot < 0) {
      emitTriangle(a, d, c);
      emitTriangle(a, c, b);
    } else {
      emitTriangle(a, b, c);
      emitTriangle(a, c, d);
    }
  };

  const quadIds = [0, 0, 0, 0];
  for (let z = startZ; z < startZ + size; z += 1) {
    for (let y = startY; y < startY + size; y += 1) {
      for (let x = startX; x < startX + size; x += 1) {
        const own = field.isSolid(x, y, z);
        if (own !== field.isSolid(x + 1, y, z)) {
          quadIds[0] = vertexAt[cubeSlot(x, y, z)];
          quadIds[1] = vertexAt[cubeSlot(x, y - 1, z)];
          quadIds[2] = vertexAt[cubeSlot(x, y - 1, z - 1)];
          quadIds[3] = vertexAt[cubeSlot(x, y, z - 1)];
          if (quadIds[0] >= 0 && quadIds[1] >= 0 && quadIds[2] >= 0 && quadIds[3] >= 0) emitQuad(quadIds);
        }
        if (own !== field.isSolid(x, y + 1, z)) {
          quadIds[0] = vertexAt[cubeSlot(x, y, z)];
          quadIds[1] = vertexAt[cubeSlot(x - 1, y, z)];
          quadIds[2] = vertexAt[cubeSlot(x - 1, y, z - 1)];
          quadIds[3] = vertexAt[cubeSlot(x, y, z - 1)];
          if (quadIds[0] >= 0 && quadIds[1] >= 0 && quadIds[2] >= 0 && quadIds[3] >= 0) emitQuad(quadIds);
        }
        if (own !== field.isSolid(x, y, z + 1)) {
          quadIds[0] = vertexAt[cubeSlot(x, y, z)];
          quadIds[1] = vertexAt[cubeSlot(x - 1, y, z)];
          quadIds[2] = vertexAt[cubeSlot(x - 1, y - 1, z)];
          quadIds[3] = vertexAt[cubeSlot(x, y - 1, z)];
          if (quadIds[0] >= 0 && quadIds[1] >= 0 && quadIds[2] >= 0 && quadIds[3] >= 0) emitQuad(quadIds);
        }
      }
    }
  }

  if (positions.length === 0) return null;
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    colors: new Float32Array(colors),
    triangles: positions.length / 9,
  };
}
