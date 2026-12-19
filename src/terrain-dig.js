import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Vertex editing + digging for the asteroid faces. Digging removes exactly
// what lies inside the target circle on the rock: a column extruded along the
// circle's normal (the surface normal at the hit point, same as the target
// ring). The inner part of the circle sinks at full speed and the rim fades
// out, so the hole matches the visible circle and keeps going down -- also
// straight down when the player aims steeply at the ground.
// ---------------------------------------------------------------------------
export function createTerrainDig({
  faces, topFace, R, maxDepth, AST_CENTER, DIG, LANDER, isProtected, faceParam,
  oreAtPoint, oreRemovedAt, surfaceNormalAt,
}) {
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

  const redrawAll = () => {
    for (const f of faces) {
      for (let k = 0; k < f.count; k++) updatePos(f, k);
      for (let j = 0; j <= f.nb; j++) for (let i = 0; i <= f.na; i++) updateColor(f, i, j);
      updateNormalsRect(f, 0, f.na, 0, f.nb);
      f.posAttr.needsUpdate = true; f.norAttr.needsUpdate = true; f.colAttr.needsUpdate = true;
      f.dMinI = f.na; f.dMaxI = 0; f.dMinJ = f.nb; f.dMaxJ = 0;
    }
  };

  // initial colours (ore tint) + normals
  for (const f of faces) {
    for (let j = 0; j <= f.nb; j++) for (let i = 0; i <= f.na; i++) updateColor(f, i, j);
    updateNormalsRect(f, 0, f.na, 0, f.nb);
    f.norAttr.needsUpdate = true; f.colAttr.needsUpdate = true;
  }

  const heightAt = (x, z) => {
    const fx = (x - DIG.x0) / DIG.cs, fz = (z - DIG.z0) / DIG.cs;
    const f = topFace;
    const i = Math.min(f.na - 1, Math.floor(fx)), j = Math.min(f.nb - 1, Math.floor(fz));
    const tx = fx - i, tz = fz - j;
    const k = j * f.vx + i;
    const h00 = f.h[k], h10 = f.h[k + 1], h01 = f.h[k + f.vx], h11 = f.h[k + f.vx + 1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  };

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

  return { dig, heightAt, redrawAll, flushDirty };
}
