import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Editable heightfield of the asteroid surface. The rock can be dug away with
// every tool; ore veins are spheres embedded in the rock. Digging through them
// yields ore.
// ---------------------------------------------------------------------------
export const DIG = { x0: -40, x1: 40, z0: -40, z1: 40, cs: 0.8, maxDepth: 14 };
export const FIELD = { x: 0, z: 4, r: 25 };
export const LANDER = { x: 0, z: -13, flatR: 5.6 };
export const PLAY_RADIUS = 31.5;
export const DIG_RADIUS = 33;
export const ORE_UNITS_PER_M3 = 1.1;

export const ORE_TYPES = {
  eis: { key: 'eis', name: 'Raumeis', tint: [1.05, 1.5, 1.95], spark: 0xbfe9ff, chunk: 0xa8d8f0, emissive: 0x2f8fd0, glow: 0x7fd0ff, weight: 34, rMin: 1.9, rMax: 3.0 },
  eisen: { key: 'eisen', name: 'Meteoreisen', tint: [1.62, 0.98, 0.72], spark: 0xffb070, chunk: 0xb07850, emissive: 0x6a3418, glow: 0xff9a5a, weight: 30, rMin: 1.8, rMax: 2.9 },
  gold: { key: 'gold', name: 'Sternengold', tint: [2.1, 1.55, 0.34], spark: 0xffd24a, chunk: 0xf7b52a, emissive: 0x8a5200, glow: 0xffc23a, weight: 18, rMin: 1.5, rMax: 2.4 },
  kryo: { key: 'kryo', name: 'Raumkristall', tint: [1.45, 0.86, 2.6], spark: 0xc9a8ff, chunk: 0xb98cff, emissive: 0x5a2fd0, glow: 0xb98cff, weight: 11, rMin: 1.3, rMax: 2.1 },
  plasmit: { key: 'plasmit', name: 'Plasmit', tint: [2.3, 0.95, 0.34], spark: 0xffa040, chunk: 0xff8a3c, emissive: 0xb03a00, glow: 0xff7a30, weight: 7, rMin: 1.2, rMax: 1.9 },
};

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function isProtected(x, z) {
  const dx = x - LANDER.x, dz = z - LANDER.z;
  if (dx * dx + dz * dz < LANDER.flatR * LANDER.flatR) return true;
  return x * x + z * z > DIG_RADIUS * DIG_RADIUS;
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
    normalScale: new THREE.Vector2(1.6, 1.6),
    vertexColors: true,
    roughness: 0.96, metalness: 0.02,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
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
      total, remaining: total, markers: [], glow: null, phase: rnd() * 6.28,
    };
    veins.push(v);
    return v;
  };

  // starter veins in front of the lander spawn
  addVein('eisen', -2.6, 0.8, 2.2, 2.2 * 0.62);
  addVein('eis', 3.4, 2.4, 2.4, 2.4 * 0.55);
  addVein('gold', 0.6, 6.2, 1.8, 1.8 * 0.58);

  let guard = 0;
  while (veins.length < 40 && guard++ < 900) {
    const key = pickOre();
    const type = ORE_TYPES[key];
    const r = type.rMin + rnd() * (type.rMax - type.rMin);
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * (FIELD.r - 3);
    const x = FIELD.x + Math.cos(a) * d;
    const z = FIELD.z + Math.sin(a) * d;
    if (isProtected(x, z)) continue;
    if (veins.some((v) => Math.hypot(v.cx - x, v.cz - z) < 4.4)) continue;
    const roll = rnd();
    let depth;
    if (roll < 0.42) depth = r * (0.56 + rnd() * 0.3); // outcrop
    else if (roll < 0.75) depth = r + 0.6 + rnd() * 2.0; // medium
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
  // Surface markers + glow for shallow veins
  // -------------------------------------------------------------------------
  const markerMats = {};
  for (const key of Object.keys(ORE_TYPES)) {
    const t = ORE_TYPES[key];
    const crystal = key === 'eis' || key === 'kryo' || key === 'plasmit';
    markerMats[key] = new THREE.MeshStandardMaterial({
      color: t.chunk, roughness: crystal ? 0.22 : 0.42, metalness: key === 'gold' ? 0.8 : 0.3,
      emissive: t.emissive, emissiveIntensity: crystal ? 1.35 : 0.8, flatShading: true,
    });
  }
  const crystalGeo = new THREE.OctahedronGeometry(1, 0);
  const nuggetGeo = new THREE.DodecahedronGeometry(1, 0);
  const markers = [];
  for (const v of veins) {
    const surf = terrainHeight(v.cx, v.cz);
    if (v.top > surf - 0.7 && v.top < surf + 4) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: T.glow.map, color: v.type.glow, transparent: true, opacity: 0.2,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      }));
      sprite.position.set(v.cx, Math.min(v.top, surf + 0.3), v.cz);
      sprite.scale.set(v.r * 2.6, v.r * 1.3, 1);
      scene.add(sprite);
      v.glow = sprite;
    }
    const n = v.top > surf - 0.6 ? 8 : 0;
    for (let m = 0; m < n; m++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * v.r * 0.74;
      const x = v.cx + Math.cos(a) * d, z = v.cz + Math.sin(a) * d;
      const half = veinHalf(v, x, z);
      if (half <= 0) continue;
      if (v.cy + half < terrainHeight(x, z) - 0.45) continue;
      const crystal = v.key === 'eis' || v.key === 'kryo' || v.key === 'plasmit';
      const mesh = new THREE.Mesh(crystal ? crystalGeo : nuggetGeo, markerMats[v.key]);
      const s = 0.16 + rnd() * 0.16;
      mesh.scale.set(s, s * (crystal ? 2.2 : 1.2), s);
      mesh.rotation.set(rnd() * 0.9 - 0.45, rnd() * 6, rnd() * 0.9 - 0.45);
      mesh.position.set(x, terrainHeight(x, z) + s * 0.3, z);
      mesh.castShadow = true;
      scene.add(mesh);
      const marker = { mesh, x, z, vein: v, lift: s * 0.3 };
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

  const origAt = (x, z) => {
    const fx = (x - x0) / cs, fz = (z - z0) / cs;
    if (fx < 0 || fx > nx || fz < 0 || fz > nz) return terrainHeight(x, z);
    const i = Math.min(nx - 1, Math.floor(fx)), j = Math.min(nz - 1, Math.floor(fz));
    const tx = fx - i, tz = fz - j;
    const k = j * vx + i;
    const h00 = orig[k], h10 = orig[k + 1], h01 = orig[k + vx], h11 = orig[k + vx + 1];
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

  // Pick a surface point for a ship gun: rock must still be there.
  const shipTarget = (playerPos) => {
    for (let tries = 0; tries < 28; tries++) {
      let x, z;
      if (playerPos && tries < 16 && Math.random() < 0.5) {
        const a = Math.random() * Math.PI * 2, d = 7 + Math.random() * 10;
        x = playerPos.x + Math.cos(a) * d; z = playerPos.z + Math.sin(a) * d;
        if (isProtected(x, z)) continue;
      } else {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (FIELD.r - 2);
        x = FIELD.x + Math.cos(a) * d; z = FIELD.z + Math.sin(a) * d;
        if (isProtected(x, z)) continue;
      }
      const hh = heightAt(x, z), oo = origAt(x, z);
      if (oo - hh > 0.45 || tries > 18) return new THREE.Vector3(x, hh, z);
    }
    return null;
  };

  // -------------------------------------------------------------------------
  // Save / restore of the dug shape and remaining ore
  // -------------------------------------------------------------------------
  const redrawAll = () => {
    for (let j = 0; j < vz; j++) for (let i = 0; i < vx; i++) updateVertex(i, j);
    posAttr.needsUpdate = true; norAttr.needsUpdate = true; colAttr.needsUpdate = true;
    dMinI = nx; dMaxI = 0; dMinJ = nz; dMaxJ = 0;
  };

  const serialize = () => {
    const out = new Uint16Array(count);
    for (let k = 0; k < count; k++) out[k] = Math.max(0, Math.min(65535, Math.round((orig[k] - h[k]) * 100)));
    const bytes = new Uint8Array(out.buffer);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x2000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x2000));
    return { d: btoa(bin), v: veins.map((v) => Math.round((v.total > 0 ? v.remaining / v.total : 0) * 1000)) };
  };

  const restore = (data) => {
    if (!data || typeof data.d !== 'string') return false;
    try {
      const bin = atob(data.d);
      if (bin.length !== count * 2) return false;
      for (let k = 0; k < count; k++) {
        const dep = (bin.charCodeAt(k * 2) | (bin.charCodeAt(k * 2 + 1) << 8)) / 100;
        h[k] = orig[k] - Math.min(maxDepth, dep);
      }
      if (Array.isArray(data.v)) {
        for (let i = 0; i < veins.length; i++) {
          const frac = i < data.v.length ? Math.max(0, Math.min(1, data.v[i] / 1000)) : 1;
          veins[i].remaining = veins[i].total * frac;
        }
      }
      redrawAll();
      return true;
    } catch { return false; }
  };

  const reset = () => {
    h.set(orig);
    for (const v of veins) v.remaining = v.total;
    redrawAll();
  };

  const update = (dt, t) => {
    for (const m of markers) {
      const v = m.vein;
      const th = heightAt(m.x, m.z);
      const show = v.remaining > 0.01 && th < v.top + 0.55 && th > v.top - 0.8;
      m.mesh.visible = show;
      if (show) m.mesh.position.y = th + m.lift;
    }
    for (const v of veins) {
      if (!v.glow) continue;
      const show = v.remaining > 0.01;
      v.glow.visible = show;
      if (show) {
        v.glow.material.opacity = 0.14 + 0.1 * (0.5 + 0.5 * Math.sin(t * 2.2 + v.phase));
      }
    }
  };

  return {
    mesh, veins, markers, heightAt, origAt, dig, raycast, oreAt, nearestVein, update,
    isProtected, shipTarget, serialize, restore, reset,
  };
}
