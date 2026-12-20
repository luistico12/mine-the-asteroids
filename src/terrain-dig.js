import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Vertex editing + digging for the asteroid faces. One hit removes the whole
// target circle at once, as a column along the circle's normal (the surface
// normal at the hit point, same as the target ring):
// - On ground that lies across the radial direction (floor, slopes, the outer
//   sides) the circle on the surface is dug straight in to the radial dig
//   limit: core at full depth, rim fading out to the edge of the circle.
// - On steep walls (normal across the radial direction, e.g. the wall of a
//   shaft) the circle is cut sideways into the wall: every column that crosses
//   the bore cylinder drops to the bottom of the cylinder, so horizontal
//   tunnels and trenches open in one hit.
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

  const DIG_EDGE = 0.88;
  const _digN = new THREE.Vector3();
  const _axis = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _ref = new THREE.Vector3();

  // `radius` is the target circle. `maxLen` is how far the bore reaches into
  // the rock along the circle normal (default: the full dig depth).
  const dig = (point, radius, maxLen = maxDepth) => {
    const px = point.x - AST_CENTER.x, py = point.y - AST_CENTER.y, pz = point.z - AST_CENTER.z;
    const pl = Math.hypot(px, py, pz) || 1;
    const hx = px / pl, hy = py / pl, hz = pz / pl;
    surfaceNormalAt(point, _digN);
    const aX = -_digN.x, aY = -_digN.y, aZ = -_digN.z;           // bore axis, pointing into the rock
    const Px = point.x, Py = point.y, Pz = point.z;
    const depth = Math.max(0.05, Math.min(maxLen, maxDepth));
    const rad2 = radius * radius, edge = radius * DIG_EDGE, rim = Math.max(1e-4, radius - edge);
    const rimWeight = (d) => {
      if (d <= edge) return 1;
      if (d >= radius) return 0;
      const t = (d - edge) / rim;
      return 1 - t * t * (3 - 2 * t);
    };
    // 1 = radial dig (the circle lies on the ground around the hit point),
    // 0 = sideways cut into a steep wall (normal across the radial direction)
    const align = Math.max(0, Math.min(1, _digN.x * hx + _digN.y * hy + _digN.z * hz));
    const bt = Math.max(0, Math.min(1, (align - 0.35) / 0.3));
    const beta = bt * bt * (3 - 2 * bt);
    const useRadial = beta > 1e-4, useTrench = beta < 1 - 1e-4;

    _axis.set(aX, aY, aZ);
    _ref.set(0, 1, 0); if (Math.abs(aY) > 0.9) _ref.set(1, 0, 0);
    _u.crossVectors(_axis, _ref).normalize();
    _v.crossVectors(_axis, _u).normalize();
    const ringR = radius + 0.5, steps = Math.max(1, Math.ceil(depth / 1.6));

    let dugM3 = 0, oreVol = 0, touched = false;
    const ore = {};
    for (const f of faces) {
      const padI = Math.ceil((radius + 0.6) / f.stepU) + 2, padJ = Math.ceil((radius + 0.6) / f.stepV) + 2;
      let wi0 = f.na, wi1 = -1, wj0 = f.nb, wj1 = -1;
      const addDir = (dx, dy, dz) => {
        const l = Math.hypot(dx, dy, dz);
        if (l < 1e-6) return;
        const pr = faceParam(f, dx / l, dy / l, dz / l);
        if (!pr) return;
        const ci = Math.floor((pr[0] - f.u0) / f.du), cj = Math.floor((pr[1] - f.v0) / f.dv);
        if (ci + padI < 0 || ci - padI > f.na || cj + padJ < 0 || cj - padJ > f.nb) return;
        if (ci - padI < wi0) wi0 = ci - padI;
        if (ci + padI > wi1) wi1 = ci + padI;
        if (cj - padJ < wj0) wj0 = cj - padJ;
        if (cj + padJ > wj1) wj1 = cj + padJ;
      };
      // Walk the bore segment and project it (plus its cross-section) into the
      // face's parameter space: every radial column the bore can touch is in
      // the resulting window.
      for (let s = 0; s <= steps; s++) {
        const d = (depth * s) / steps;
        const qx = Px + aX * d, qy = Py + aY * d, qz = Pz + aZ * d;
        addDir(qx - AST_CENTER.x, qy - AST_CENTER.y, qz - AST_CENTER.z);
        if (useTrench) {
          for (let j = 0; j < 8; j++) {
            const ang = j * (Math.PI / 4), c = Math.cos(ang) * ringR, sn = Math.sin(ang) * ringR;
            addDir(
              qx + _u.x * c + _v.x * sn - AST_CENTER.x,
              qy + _u.y * c + _v.y * sn - AST_CENTER.y,
              qz + _u.z * c + _v.z * sn - AST_CENTER.z,
            );
          }
        }
      }
      if (wi1 < wi0) continue;
      const i0 = Math.max(0, wi0), i1 = Math.min(f.na, wi1);
      const j0 = Math.max(0, wj0), j1 = Math.min(f.nb, wj1);
      const vx = f.vx, coarse = !f.top, dirs = f.dirs;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const k = j * vx + i;
          if (f.top && isProtected(f.u0 + i * f.du, f.v0 + j * f.dv + LANDER.z)) continue;
          const oldH = f.h[k];
          const minH = f.orig[k] - maxDepth;
          if (oldH <= minH + 1e-4) continue;
          const dX = dirs[k * 3], dY = dirs[k * 3 + 1], dZ = dirs[k * 3 + 2];
          const sX = AST_CENTER.x + dX * (R + oldH) - Px;
          const sY = AST_CENTER.y + dY * (R + oldH) - Py;
          const sZ = AST_CENTER.z + dZ * (R + oldH) - Pz;
          let cutC = 0, cutT = 0;
          if (useRadial) {
            // Only the rock the target circle actually covers is cut: the
            // column's surface point must lie inside the circle and at (or
            // just behind) the aimed spot. Columns whose surface sits above
            // the aimed spot – the rock overhanging a shaft or the wall of
            // a hole – are never touched, so a pit does not widen itself by
            // pulling everything above the aim point down.
            const al = sX * aX + sY * aY + sZ * aZ;
            const qx = sX - aX * al, qy = sY - aY * al, qz = sZ - aZ * al;
            const td = Math.hypot(qx, qy, qz);
            if (td < radius && al >= -0.02 && al < depth) {
              const w = rimWeight(td);
              if (w > 0) cutC = Math.min(oldH - minH, Math.max(0, depth - al)) * w;
            }
          }
          if (useTrench) {
            // The radial column crosses the bore cylinder: drop it to the
            // bottom of the cylinder (the part in front of the circle plane
            // is open, which makes horizontal cuts possible on a height field).
            const A0 = sX * aX + sY * aY + sZ * aZ, A1 = dX * aX + dY * aY + dZ * aZ;
            let tLo = minH - oldH, tHi = 0;
            if (Math.abs(A1) > 1e-9) {
              let e1 = -A0 / A1, e2 = (depth - A0) / A1;
              if (e1 > e2) { const tt = e1; e1 = e2; e2 = tt; }
              if (e1 > tLo) tLo = e1;
              if (e2 < tHi) tHi = e2;
            } else if (A0 < 0 || A0 > depth) {
              tLo = 1; tHi = 0;
            }
            if (tHi > tLo) {
              const p0x = sX - aX * A0, p0y = sY - aY * A0, p0z = sZ - aZ * A0;
              const p1x = dX - aX * A1, p1y = dY - aY * A1, p1z = dZ - aZ * A1;
              const q2 = p1x * p1x + p1y * p1y + p1z * p1z;
              const q1 = p0x * p1x + p0y * p1y + p0z * p1z;
              const q0 = p0x * p0x + p0y * p0y + p0z * p0z - rad2;
              let ok = true;
              if (q2 < 1e-12) {
                if (q0 >= 0) ok = false;
              } else {
                const disc = q1 * q1 - q2 * q0;
                if (disc <= 0) ok = false;
                else {
                  const sq = Math.sqrt(disc);
                  const r1 = (-q1 - sq) / q2, r2 = (-q1 + sq) / q2;
                  if (r1 > tLo) tLo = r1;
                  if (r2 < tHi) tHi = r2;
                }
              }
              // Only cut where the rock surface itself lies inside the aimed
              // circle: the cut starts at the wall surface and ends at the
              // bottom of the bore. Columns whose surface sits outside the
              // circle (the rim around the aim point) stay untouched, so the
              // rock above and beside the aimed spot is not pulled down.
              const sd = Math.hypot(p0x, p0y, p0z);
              if (ok && tHi >= -1e-5 && tHi > tLo + 1e-6 && sd < radius) {
                const w = rimWeight(sd);
                if (w > 0) cutT = -tLo * w;
              }
            }
          }
          const cut = beta * cutC + (1 - beta) * cutT;
          if (cut <= 1e-4) continue;
          const newH = Math.max(minH, oldH - cut);
          if (newH >= oldH - 1e-5) continue;
          const midH = (oldH + newH) * 0.5;
          const area = f.baseArea[k] * Math.pow((R + midH) / R, 2);
          if (coarse) {
            const ka = Math.min(j, f.nb - 1) * vx + Math.min(i, f.na - 1);
            const kb = ka + 1, kc = ka + vx, kd = kc + 1;
            let ax = dirs[ka * 3] + dirs[kb * 3] + dirs[kc * 3] + dirs[kd * 3];
            let ay = dirs[ka * 3 + 1] + dirs[kb * 3 + 1] + dirs[kc * 3 + 1] + dirs[kd * 3 + 1];
            let az = dirs[ka * 3 + 2] + dirs[kb * 3 + 2] + dirs[kc * 3 + 2] + dirs[kd * 3 + 2];
            const sl = Math.hypot(ax, ay, az) || 1;
            ax /= sl; ay /= sl; az /= sl;
            // Sample the cell centre and its four corners so ore that sits in a
            // corner of a coarse cell is still counted when that cell is dug.
            const a5 = area * 0.2;
            oreVol += oreRemovedAt(ax, ay, az, a5, newH, oldH, ore);
            for (const kk of [ka, kb, kc, kd]) {
              oreVol += oreRemovedAt(dirs[kk * 3], dirs[kk * 3 + 1], dirs[kk * 3 + 2], a5, newH, oldH, ore);
            }
          } else {
            oreVol += oreRemovedAt(dX, dY, dZ, area, newH, oldH, ore);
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
