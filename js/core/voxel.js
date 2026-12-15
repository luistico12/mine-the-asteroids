// Voxel field with one cubic metre per cell. No three.js in here, so the
// tests can run in node.

export const EMPTY = 0;
export const ROCK = 1;
export const IRON = 2;
export const CRYSTAL = 3;
export const RARE = 4;

export const ORE_BY_TYPE = { [IRON]: 'iron', [CRYSTAL]: 'crystal', [RARE]: 'rare' };
export const TYPE_BY_ORE = { iron: IRON, crystal: CRYSTAL, rare: RARE };

export const FACE_SHADE = {
  px: 0.84,
  nx: 0.76,
  py: 1,
  ny: 0.66,
  pz: 0.9,
  nz: 0.8,
};

export class Field {
  constructor({ grid = 112, chunk = 16 } = {}) {
    if (grid % chunk !== 0) throw new Error('grid muss durch chunk teilbar sein');
    this.grid = grid;
    this.chunk = chunk;
    this.half = grid / 2;
    this.chunksPerAxis = grid / chunk;
    this.cells = new Uint8Array(grid * grid * grid);
  }

  index(x, y, z) {
    return x + this.grid * (y + this.grid * z);
  }

  inside(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.grid && y < this.grid && z < this.grid;
  }

  get(x, y, z) {
    if (!this.inside(x, y, z)) return EMPTY;
    return this.cells[this.index(x, y, z)];
  }

  set(x, y, z, value) {
    if (this.inside(x, y, z)) this.cells[this.index(x, y, z)] = value;
  }

  isSolid(x, y, z) {
    return this.get(x, y, z) !== EMPTY;
  }

  worldToCell(value) {
    return Math.floor(value + this.half);
  }

  cellCenter(cell) {
    return cell - this.half + 0.5;
  }

  countSolid() {
    let total = 0;
    for (let i = 0; i < this.cells.length; i += 1) {
      if (this.cells[i] !== EMPTY) total += 1;
    }
    return total;
  }

  countOre() {
    const counts = { iron: 0, crystal: 0, rare: 0 };
    for (let i = 0; i < this.cells.length; i += 1) {
      const type = this.cells[i];
      if (type > ROCK) counts[ORE_BY_TYPE[type]] += 1;
    }
    return counts;
  }

  // Removes every solid cell whose centre is inside the sphere and reports the
  // removed volume in m³ (one cell equals one cubic metre).
  removeSphere(center, radius, { collect = false } = {}) {
    const ox = this.worldToCell(center.x);
    const oy = this.worldToCell(center.y);
    const oz = this.worldToCell(center.z);
    const reach = Math.ceil(radius) + 1;
    const limit = radius * radius;
    const result = { removed: 0, ore: { iron: 0, crystal: 0, rare: 0 }, cells: [] };

    for (let z = oz - reach; z <= oz + reach; z += 1) {
      const dz = this.cellCenter(z) - center.z;
      for (let y = oy - reach; y <= oy + reach; y += 1) {
        const dy = this.cellCenter(y) - center.y;
        for (let x = ox - reach; x <= ox + reach; x += 1) {
          const type = this.get(x, y, z);
          if (type === EMPTY) continue;
          const dx = this.cellCenter(x) - center.x;
          if (dx * dx + dy * dy + dz * dz > limit) continue;
          this.cells[this.index(x, y, z)] = EMPTY;
          result.removed += 1;
          if (type > ROCK) result.ore[ORE_BY_TYPE[type]] += 1;
          if (collect && result.cells.length < 512) result.cells.push({ x, y, z, type });
        }
      }
    }
    return result;
  }

  // Fills solid cells inside the sphere, used by the ore veins.
  paintSphere(center, radius, type) {
    const ox = this.worldToCell(center.x);
    const oy = this.worldToCell(center.y);
    const oz = this.worldToCell(center.z);
    const reach = Math.ceil(radius);
    const limit = radius * radius;
    let painted = 0;
    for (let z = oz - reach; z <= oz + reach; z += 1) {
      const dz = this.cellCenter(z) - center.z;
      for (let y = oy - reach; y <= oy + reach; y += 1) {
        const dy = this.cellCenter(y) - center.y;
        for (let x = ox - reach; x <= ox + reach; x += 1) {
          if (!this.isSolid(x, y, z)) continue;
          const dx = this.cellCenter(x) - center.x;
          if (dx * dx + dy * dy + dz * dz > limit) continue;
          this.cells[this.index(x, y, z)] = type;
          painted += 1;
        }
      }
    }
    return painted;
  }

  // Highest solid cell in a column, or null.
  topAt(worldX, worldZ) {
    const x = this.worldToCell(worldX);
    const z = this.worldToCell(worldZ);
    for (let y = this.grid - 1; y >= 0; y -= 1) {
      if (this.isSolid(x, y, z)) return this.cellCenter(y) + 0.5;
    }
    return null;
  }
}

const FACES = [
  { key: 'px', n: [1, 0, 0], d: [1, 0, 0], q: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { key: 'nx', n: [-1, 0, 0], d: [-1, 0, 0], q: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { key: 'py', n: [0, 1, 0], d: [0, 1, 0], q: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { key: 'ny', n: [0, -1, 0], d: [0, -1, 0], q: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { key: 'pz', n: [0, 0, 1], d: [0, 0, 1], q: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { key: 'nz', n: [0, 0, -1], d: [0, 0, -1], q: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

const BASE_COLOR = { [ROCK]: [0.148, 0.14, 0.128], [IRON]: [0.29, 0.245, 0.185], [CRYSTAL]: [0.17, 0.33, 0.39], [RARE]: [0.5, 0.28, 0.085] };

function hash(x, y, z) {
  let h = x * 374761393 + y * 668265263 + z * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// How many solid cells sit right in front of a face, in the same layer.
// Used as a cheap corner darkening so pits and overhangs read as depth.
function enclosure(field, x, y, z, axis) {
  const offsets = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ].filter((o) => o[0] !== axis[0] || o[1] !== axis[1] || o[2] !== axis[2]);
  let count = 0;
  for (const a of offsets) {
    for (const b of offsets) {
      if (a === b) continue;
      if (
        field.isSolid(
          x + axis[0] + a[0] + b[0],
          y + axis[1] + a[1] + b[1],
          z + axis[2] + a[2] + b[2],
        )
      ) {
        count += 1;
      }
    }
  }
  return 1 - Math.min(0.42, count * 0.06);
}

// Builds the triangles of one chunk. Only faces that touch air are emitted,
// so a mined crater is exact and no hidden geometry is drawn.
export function buildChunkMesh(field, cx, cy, cz) {
  const size = field.chunk;
  const startX = cx * size;
  const startY = cy * size;
  const startZ = cz * size;
  const positions = [];
  const normals = [];
  const colors = [];
  let quads = 0;

  for (let z = startZ; z < startZ + size; z += 1) {
    for (let y = startY; y < startY + size; y += 1) {
      for (let x = startX; x < startX + size; x += 1) {
        const type = field.get(x, y, z);
        if (type === EMPTY) continue;
        const fine = hash(x, y, z);
        const strata = hash(x >> 1, Math.floor(y / 3), z >> 1);
        const grain = hash(x >> 2, y >> 2, z >> 2);
        const shade = 0.58 + fine * 0.44 + (strata - 0.5) * 0.3 + (grain - 0.5) * 0.22;
        const base = BASE_COLOR[type];
        const hx = field.cellCenter(x);
        const hy = field.cellCenter(y);
        const hz = field.cellCenter(z);

        for (let f = 0; f < FACES.length; f += 1) {
          const face = FACES[f];
          if (field.isSolid(x + face.d[0], y + face.d[1], z + face.d[2])) continue;
          const light = shade * FACE_SHADE[face.key] * enclosure(field, x, y, z, face.d);
          quads += 1;
          for (let v = 0; v < 4; v += 1) {
            const corner = face.q[v];
            positions.push(
              hx - 0.5 + corner[0],
              hy - 0.5 + corner[1],
              hz - 0.5 + corner[2],
            );
            normals.push(face.n[0], face.n[1], face.n[2]);
            colors.push(base[0] * light, base[1] * light, base[2] * light);
          }
        }
      }
    }
  }

  if (quads === 0) return null;
  const vertices = quads * 6;
  const pos = new Float32Array(vertices * 3);
  const nor = new Float32Array(vertices * 3);
  const col = new Float32Array(vertices * 3);
  const index = [0, 1, 2, 0, 2, 3];
  let p = 0;
  for (let q = 0; q < quads; q += 1) {
    for (let i = 0; i < 6; i += 1) {
      const src = (q * 4 + index[i]) * 3;
      pos[p * 3] = positions[src];
      pos[p * 3 + 1] = positions[src + 1];
      pos[p * 3 + 2] = positions[src + 2];
      nor[p * 3] = normals[src];
      nor[p * 3 + 1] = normals[src + 1];
      nor[p * 3 + 2] = normals[src + 2];
      col[p * 3] = colors[src];
      col[p * 3 + 1] = colors[src + 1];
      col[p * 3 + 2] = colors[src + 2];
      p += 1;
    }
  }
  return { positions: pos, normals: nor, colors: col, triangles: quads * 2 };
}
