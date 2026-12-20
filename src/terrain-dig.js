import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Vertex editing + digging for the asteroid faces. One hit removes ONLY the
// rock inside the target circle (same radius as the target ring): every
// height column whose current surface – its top or an exposed shaft wall –
// comes within the circle radius of the aim point in 3D is pushed toward the
// core by the hit depth, fading out to zero at the rim. No column is ever cut
// deeper than the hit depth, and columns farther away in any direction (the
// rest of a wall, the rim beside the aim point or the mountain above) are
// never touched, whatever the slope is.
// ---------------------------------------------------------------------------
export function createTerrainDig({
  faces, topFace, R, maxDepth, AST_CENTER, DIG, faceParam,
  oreAtPoint, oreRemovedAt,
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
    const shade = 1 - 0.55 * Math.min(1, dep / 32);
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
  const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _ref = new THREE.Vector3();

  // `radius` is the target circle. `maxLen` is how deep one hit cuts into
  // the rock along the surface normal (default: the full dig depth).
  const dig = (point, radius, maxLen = maxDepth) => {
    const Px = point.x, Py = point.y, Pz = point.z;
    const depth = Math.max(0.05, Math.min(maxLen, maxDepth));
    const rad2 = radius * radius, edge = radius * DIG_EDGE, rim = Math.max(1e-4, radius - edge);
    const rimWeight = (d) => {
      if (d <= edge) return 1;
      if (d >= radius) return 0;
      const t = (d - edge) / rim;
      return 1 - t * t * (3 - 2 * t);
    };
    // Direction from the asteroid centre to the aim point. Every height
    // column is a radial line; the window only has to contain the columns
    // whose rock is within `radius` of the aim point in 3D, so their radial
    // directions lie close to this one.
    const px0 = Px - AST_CENTER.x, py0 = Py - AST_CENTER.y, pz0 = Pz - AST_CENTER.z;
    const pl0 = Math.hypot(px0, py0, pz0) || 1;
    const ux = px0 / pl0, uy = py0 / pl0, uz = pz0 / pl0;
    _ref.set(0, 1, 0); if (Math.abs(uy) > 0.9) _ref.set(1, 0, 0);
    _u.set(ux, uy, uz).cross(_ref).normalize();
    _v.set(ux, uy, uz).cross(_u).normalize();
    const reach = radius + 1.2;
    const windowOffsets = [[0, 0], [reach, 0], [-reach, 0], [0, reach], [0, -reach],
      [reach * 0.707, reach * 0.707], [-reach * 0.707, reach * 0.707],
      [reach * 0.707, -reach * 0.707], [-reach * 0.707, -reach * 0.707]];

    const changes = [];
    for (const f of faces) {
      const pad = 2;
      let wi0 = f.na, wi1 = -1, wj0 = f.nb, wj1 = -1;
      for (const [ou, ov] of windowOffsets) {
        const qx = Px + _u.x * ou + _v.x * ov - AST_CENTER.x;
        const qy = Py + _u.y * ou + _v.y * ov - AST_CENTER.y;
        const qz = Pz + _u.z * ou + _v.z * ov - AST_CENTER.z;
        const l = Math.hypot(qx, qy, qz);
        if (l < 1e-6) continue;
        const pr = faceParam(f, qx / l, qy / l, qz / l);
        if (!pr) continue;
        const ci = Math.floor((pr[0] - f.u0) / f.du), cj = Math.floor((pr[1] - f.v0) / f.dv);
        if (ci + pad < wi0) wi0 = ci - pad;
        if (ci - pad > wi1) wi1 = ci + pad;
        if (cj + pad < wj0) wj0 = cj - pad;
        if (cj - pad > wj1) wj1 = cj + pad;
      }
      if (wi1 < wi0) continue;
      const i0 = Math.max(0, wi0), i1 = Math.min(f.na, wi1);
      const j0 = Math.max(0, wj0), j1 = Math.min(f.nb, wj1);
      const vx = f.vx, dirs = f.dirs;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const k = j * vx + i;
          const oldH = f.h[k];
          const minH = Math.max(-R, f.orig[k] - maxDepth);
          if (oldH <= minH + 1e-4) continue;
          const dX = dirs[k * 3], dY = dirs[k * 3 + 1], dZ = dirs[k * 3 + 2];
          // Exposed rock of this column: its top (radial height oldH) down to
          // a neighbour that is clearly lower – a real shaft wall. Gentle
          // natural slopes do not count as walls, so only the top is tested
          // there and nothing uphill is shaved off.
          let lowH = oldH;
          const cliff = (nh, step) => { if (nh < lowH && oldH - nh > step * 1.2) lowH = nh; };
          if (i > 0) cliff(f.h[k - 1], f.du);
          if (i < f.na) cliff(f.h[k + 1], f.du);
          if (j > 0) cliff(f.h[k - vx], f.dv);
          if (j < f.nb) cliff(f.h[k + vx], f.dv);
          if (lowH < minH) lowH = minH;
          // Closest point of that radial rock face to the aim point.
          const hP = (Px - AST_CENTER.x) * dX + (Py - AST_CENTER.y) * dY + (Pz - AST_CENTER.z) * dZ - R;
          const hc = hP < lowH ? lowH : hP > oldH ? oldH : hP;
          const sR = R + hc;
          const qx = AST_CENTER.x + dX * sR - Px;
          const qy = AST_CENTER.y + dY * sR - Py;
          const qz = AST_CENTER.z + dZ * sR - Pz;
          // Only rock within the target circle (3D radius around the aim
          // point) is touched. The rest of a wall, the rim beside the aim
          // point and the mountain above the circle stay untouched.
          const td2 = qx * qx + qy * qy + qz * qz;
          if (td2 >= rad2) continue;
          const w = rimWeight(Math.sqrt(td2));
          if (w <= 1e-4) continue;
          const cut = Math.min(oldH - minH, depth * w);
          if (cut <= 1e-4) continue;
          const newH = Math.max(minH, oldH - cut);
          if (newH >= oldH - 1e-5) continue;
          changes.push({ f, k, i, j, oldH, newH });
        }
      }
    }
    // Apply the stored cuts only after every column was tested against the
    // same pre-hit surface: a freshly cut neighbour must not turn the next
    // column into a "cliff" and spread the hit uphill across the scan order.
    let dugM3 = 0, oreVol = 0;
    const ore = {};
    for (const ch of changes) {
      const { f, k, i, j, oldH, newH } = ch;
      const vx = f.vx, dirs = f.dirs;
      const oldR = R + oldH, newR = Math.max(0, R + newH);
      const shell = f.baseArea[k] * (oldR * oldR * oldR - newR * newR * newR) / (3 * R * R);
      const area = shell / (oldH - newH);
      if (!f.top) {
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
        oreVol += oreRemovedAt(dirs[k * 3], dirs[k * 3 + 1], dirs[k * 3 + 2], area, newH, oldH, ore);
      }
      f.h[k] = newH;
      dugM3 += shell;
      if (i < f.dMinI) f.dMinI = i; if (i > f.dMaxI) f.dMaxI = i;
      if (j < f.dMinJ) f.dMinJ = j; if (j > f.dMaxJ) f.dMaxJ = j;
    }
    if (changes.length) for (const f of faces) flushDirty(f);
    return { dugM3, ore, rockM3: Math.max(0, dugM3 - oreVol) };
  };

  return { dig, heightAt, redrawAll, flushDirty };
}
