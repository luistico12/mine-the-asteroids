import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Editable heightfield terrain. The ground can be dug away with the laser.
// Ore veins are spheres embedded in the ground; digging through them yields ore.
// ---------------------------------------------------------------------------
export const DIG = { x0: -48, x1: 48, z0: -32, z1: 112, cs: 0.8, maxDepth: 12 };
export const FIELD = { x: 0, z: 68, r: 30 };
export const PROTECT = { minX: -14, maxX: 18, minZ: -28, maxZ: 0 };
export const ORE_UNITS_PER_M3 = 1.1;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const ORE_TYPES = {
  eisen: { key: 'eisen', name: 'Eisenader', tint: [1.7, 1.9, 2.6], spark: 0xc8d0dc, chunk: 0x9aa3ad, weight: 32, rMin: 1.9, rMax: 3.0 },
  titan: { key: 'titan', name: 'Titanader', tint: [0.9, 3.0, 8.0], spark: 0x7fb7c9, chunk: 0x7fb7c9, weight: 26, rMin: 1.7, rMax: 2.7 },
  gold: { key: 'gold', name: 'Goldader', tint: [4.6, 3.5, 0.25], spark: 0xffc233, chunk: 0xf5b51f, weight: 18, rMin: 1.5, rMax: 2.4 },
  kryo: { key: 'kryo', name: 'Kryoader', tint: [0.8, 5.5, 13.0], spark: 0x7fe3ff, chunk: 0x7fe3ff, weight: 13, rMin: 1.3, rMax: 2.1 },
  iridium: { key: 'iridium', name: 'Iridiumader', tint: [3.0, 1.7, 9.0], spark: 0xd9c2ff, chunk: 0xcbb4ff, weight: 11, rMin: 1.2, rMax: 1.9 },
};

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function isProtected(x, z) {
  return x > PROTECT.minX && x < PROTECT.maxX && z > PROTECT.minZ && z < PROTECT.maxZ;
}

export function createTerrain(ctx) {
  const { T, cloneTex, scene, terrainHeight } = ctx;
  const { x0, x1, z0, z1, cs, maxDepth } = DIG;
  const nx = Math.round((x1 - x0) / cs);
  const nz = Math.round((z1 - z0) / cs);
  const vx = nx + 1, vz = nz + 1;
  const count = vx * vz;
  const h = new Float32Array(count);
  const orig = new Float32Array(count);
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);

  for (let j = 0; j < vz; j++) {
    for (let i = 0; i < vx; i++) {
      const k = j * vx + i;
      const x = x0 + i * cs, z = z0 + j * cs;
      const y = terrainHeight(x, z);
      h[k] = y; orig[k] = y;
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      uv[k * 2] = x / 11.8; uv[k * 2 + 1] = z / 11.8;
      col[k * 3] = 1; col[k * 3 + 1] = 1; col[k * 3 + 2] = 1;
    }
  }

  const index = new Uint32Array(nx * nz * 6);
  let ii = 0;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * vx + i, b = a + 1, c = a + vx, d = c + 1;
      index[ii++] = a; index[ii++] = c; index[ii++] = b;
      index[ii++] = b; index[ii++] = c; index[ii++] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(index, 1));

  const mat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.ground.map, 1, 1),
    normalMap: cloneTex(T.ground.normalMap, 1, 1),
    normalScale: new THREE.Vector2(1.5, 1.5),
    vertexColors: true,
    roughness: 0.94, metalness: 0.02,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const posAttr = geo.attributes.position;
  const norAttr = geo.attributes.normal;
  const colAttr = geo.attributes.color;

  // -------------------------------------------------------------------------
  // Ore veins
  // -------------------------------------------------------------------------
  const veins = [];
  const rnd = makeRng(77123);
  const oreKeys = Object.keys(ORE_TYPES);
  const oreWeight = oreKeys.reduce((s, k) => s + ORE_TYPES[k].weight, 0);
  const pickOre = () => {
    let r = rnd() * oreWeight;
    for (const k of oreKeys) { r -= ORE_TYPES[k].weight; if (r <= 0) return k; }
    return 'eisen';
  };

  const addVein = (key, x, z, r, depth) => {
    const type = ORE_TYPES[key];
    const surf = terrainHeight(x, z);
    const cy = surf - depth;
    const total = (4 / 3) * Math.PI * r * r * r;
    const v = {
      id: veins.length, key, type, name: type.name,
      cx: x, cy, cz: z, r, top: cy + r, bottom: cy - r,
      total, remaining: total, markers: [],
    };
    veins.push(v);
    return v;
  };

  // starter veins near the field entrance (north side, where the rover arrives)
  addVein('eisen', -3.6, 46.5, 2.3, 2.3 * 0.62);
  addVein('titan', 5.6, 48.6, 2.0, 2.0 * 0.7);
  addVein('gold', 0.6, 53.2, 1.7, 1.7 * 0.55);

  let guard = 0;
  while (veins.length < 33 && guard++ < 600) {
    const key = pickOre();
    const type = ORE_TYPES[key];
    const r = type.rMin + rnd() * (type.rMax - type.rMin);
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * (FIELD.r - 3);
    const x = FIELD.x + Math.cos(a) * d;
    const z = FIELD.z + Math.sin(a) * d;
    if (veins.some((v) => Math.hypot(v.cx - x, v.cz - z) < 4.6)) continue;
    const roll = rnd();
    let depth;
    if (roll < 0.4) depth = r * (0.58 + rnd() * 0.34); // outcrop
    else if (roll < 0.75) depth = r + 0.5 + rnd() * 2.0; // medium
    else depth = r + 2.5 + rnd() * 4.0; // deep
    addVein(key, x, z, r, depth);
  }

  const veinHalf = (v, x, z) => {
    const dx = x - v.cx, dz = z - v.cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= v.r * v.r) return -1;
    return Math.sqrt(v.r * v.r - d2);
  };

  const oreAt = (x, y, z) => {
    let best = null, bestHalf = 0;
    for (const v of veins) {
      if (v.remaining <= 0.01) continue;
      const half = veinHalf(v, x, z);
      if (half <= 0) continue;
      if (y <= v.cy + half && y >= v.cy - half && half > bestHalf) { bestHalf = half; best = v; }
    }
    return best;
  };

  const oreRemovedAt = (x, z, newH, oldH, out) => {
    for (const v of veins) {
      if (v.remaining <= 0.01) continue;
      const half = veinHalf(v, x, z);
      if (half < 0) continue;
      const top = v.cy + half, bot = v.cy - half;
      const lo = Math.max(newH, bot), hi = Math.min(oldH, top);
      if (hi <= lo) continue;
      const vol = (hi - lo) * cs * cs;
      out[v.key] = (out[v.key] || 0) + vol;
      v.remaining = Math.max(0, v.remaining - vol);
    }
  };

  // -------------------------------------------------------------------------
  // Normals + vertex colours (ore tint)
  // -------------------------------------------------------------------------
  const updateVertex = (i, j) => {
    const k = j * vx + i;
    const hl = h[j * vx + Math.max(i - 1, 0)];
    const hr = h[j * vx + Math.min(i + 1, nx)];
    const hd = h[Math.max(j - 1, 0) * vx + i];
    const hu = h[Math.min(j + 1, nz) * vx + i];
    let nx_ = -(hr - hl) / (2 * cs), ny_ = 1, nz_ = -(hu - hd) / (2 * cs);
    const len = Math.hypot(nx_, ny_, nz_) || 1;
    nor[k * 3] = nx_ / len; nor[k * 3 + 1] = ny_ / len; nor[k * 3 + 2] = nz_ / len;
    pos[k * 3 + 1] = h[k];
    const x = x0 + i * cs, z = z0 + j * cs;
    const v = oreAt(x, h[k], z);
    if (v) {
      const t = v.type.tint;
      col[k * 3] = t[0]; col[k * 3 + 1] = t[1]; col[k * 3 + 2] = t[2];
    } else {
      col[k * 3] = 1; col[k * 3 + 1] = 1; col[k * 3 + 2] = 1;
    }
  };

  for (let j = 0; j < vz; j++) for (let i = 0; i < vx; i++) updateVertex(i, j);
  posAttr.needsUpdate = true; norAttr.needsUpdate = true; colAttr.needsUpdate = true;

  // -------------------------------------------------------------------------
  // Surface markers for shallow veins
  // -------------------------------------------------------------------------
  const markerMats = {
    eisen: new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.45, metalness: 0.55, emissive: 0x1a1d24, emissiveIntensity: 0.4 }),
    titan: new THREE.MeshStandardMaterial({ color: 0x7fb7c9, roughness: 0.35, metalness: 0.5, emissive: 0x123a4a, emissiveIntensity: 0.6 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xf5b51f, roughness: 0.28, metalness: 0.85, emissive: 0x6b4200, emissiveIntensity: 0.55 }),
    kryo: new THREE.MeshStandardMaterial({ color: 0x7fdcf8, roughness: 0.2, metalness: 0.2, emissive: 0x2fb4f0, emissiveIntensity: 1.05 }),
    iridium: new THREE.MeshStandardMaterial({ color: 0xcbb4ff, roughness: 0.25, metalness: 0.3, emissive: 0x7a4fff, emissiveIntensity: 1.1 }),
  };
  const crystalGeo = new THREE.OctahedronGeometry(1, 0);
  const nuggetGeo = new THREE.DodecahedronGeometry(1, 0);
  const markers = [];
  for (const v of veins) {
    const n = v.top > terrainHeight(v.cx, v.cz) - 0.35 ? 5 : 0;
    for (let m = 0; m < n; m++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * v.r * 0.72;
      const x = v.cx + Math.cos(a) * d, z = v.cz + Math.sin(a) * d;
      const half = veinHalf(v, x, z);
      if (half <= 0) continue;
      if (v.cy + half < terrainHeight(x, z) - 0.3) continue;
      const crystal = v.key === 'kryo' || v.key === 'iridium';
      const mesh = new THREE.Mesh(crystal ? crystalGeo : nuggetGeo, markerMats[v.key]);
      const s = 0.15 + rnd() * 0.14;
      mesh.scale.set(s, s * (crystal ? 2.1 : 1.25), s);
      mesh.rotation.set(rnd() * 0.8 - 0.4, rnd() * 6, rnd() * 0.8 - 0.4);
      mesh.position.set(x, terrainHeight(x, z) + s * 0.35, z);
      mesh.castShadow = true;
      scene.add(mesh);
      const marker = { mesh, x, z, vein: v };
      markers.push(marker);
      v.markers.push(marker);
    }
  }

  // -------------------------------------------------------------------------
  // Height query + digging
  // -------------------------------------------------------------------------
  const heightAt = (x, z) => {
    const fx = (x - x0) / cs, fz = (z - z0) / cs;
    if (fx < 0 || fx > nx || fz < 0 || fz > nz) return terrainHeight(x, z);
    const i = Math.min(nx - 1, Math.floor(fx)), j = Math.min(nz - 1, Math.floor(fz));
    const tx = fx - i, tz = fz - j;
    const k = j * vx + i;
    const h00 = h[k], h10 = h[k + 1], h01 = h[k + vx], h11 = h[k + vx + 1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  };

  let dMinI = nx, dMaxI = 0, dMinJ = nz, dMaxJ = 0;
  const flushDirty = () => {
    if (dMinI > dMaxI) return;
    const i0 = Math.max(0, dMinI - 1), i1 = Math.min(nx, dMaxI + 1);
    const j0 = Math.max(0, dMinJ - 1), j1 = Math.min(nz, dMaxJ + 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) updateVertex(i, j);
    posAttr.needsUpdate = true; norAttr.needsUpdate = true; colAttr.needsUpdate = true;
    dMinI = nx; dMaxI = 0; dMinJ = nz; dMaxJ = 0;
  };

  const dig = (point, dt, power, radius) => {
    const R = radius;
    const i0 = Math.max(1, Math.floor((point.x - R - x0) / cs));
    const i1 = Math.min(nx - 1, Math.ceil((point.x + R - x0) / cs));
    const j0 = Math.max(1, Math.floor((point.z - R - z0) / cs));
    const j1 = Math.min(nz - 1, Math.ceil((point.z + R - z0) / cs));
    let dugM3 = 0;
    const ore = {};
    let touched = false;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = x0 + i * cs, z = z0 + j * cs;
        const dx = x - point.x, dz = z - point.z;
        const d = Math.hypot(dx, dz);
        if (d >= R) continue;
        if (isProtected(x, z)) continue;
        const k = j * vx + i;
        const oldH = h[k];
        const minH = orig[k] - maxDepth;
        if (oldH <= minH + 1e-4) continue;
        const q = d / R;
        const w = Math.pow(1 - q * q, 1.5);
        const drop = power * dt * w;
        if (drop <= 0) continue;
        const newH = Math.max(minH, oldH - drop);
        if (newH >= oldH) continue;
        oreRemovedAt(x, z, newH, oldH, ore);
        h[k] = newH;
        dugM3 += (oldH - newH) * cs * cs;
        touched = true;
        if (i < dMinI) dMinI = i; if (i > dMaxI) dMaxI = i;
        if (j < dMinJ) dMinJ = j; if (j > dMaxJ) dMaxJ = j;
      }
    }
    if (touched) flushDirty();
    return { dugM3, ore };
  };

  // -------------------------------------------------------------------------
  // Ray march against the heightfield
  // -------------------------------------------------------------------------
  const raycast = (origin, dir, maxDist) => {
    const step = 0.1;
    let prevT = 0;
    for (let t = step; t <= maxDist + 1e-6; t += step) {
      const x = origin.x + dir.x * t, y = origin.y + dir.y * t, z = origin.z + dir.z * t;
      if (y <= heightAt(x, z)) {
        let a = prevT, b = t;
        for (let k = 0; k < 7; k++) {
          const m = (a + b) * 0.5;
          const my = origin.y + dir.y * m;
          if (my <= heightAt(origin.x + dir.x * m, origin.z + dir.z * m)) b = m; else a = m;
        }
        const hx = origin.x + dir.x * b, hz = origin.z + dir.z * b;
        return { x: hx, y: heightAt(hx, hz), z: hz, dist: b };
      }
      prevT = t;
    }
    return null;
  };

  const nearestVein = (x, z) => {
    let best = null, bestD = Infinity;
    for (const v of veins) {
      if (v.remaining <= 0.5) continue;
      const d = Math.max(0, Math.hypot(v.cx - x, v.cz - z) - v.r * 0.5);
      if (d < bestD) { bestD = d; best = v; }
    }
    if (!best) return null;
    const surf = heightAt(best.cx, best.cz);
    return { vein: best, dist: bestD, depth: surf - best.top };
  };

  const update = () => {
    for (const m of markers) {
      const v = m.vein;
      const th = heightAt(m.x, m.z);
      const show = v.remaining > 0.01 && th > v.top - 0.35;
      m.mesh.visible = show;
      if (show) m.mesh.position.y = th + m.mesh.scale.y * 0.28;
    }
  };

  return {
    mesh, veins, markers, heightAt, dig, raycast, oreAt, nearestVein, update,
    isProtected,
  };
}
