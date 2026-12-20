// Movement integration on the spherical asteroid: lander hull boxes, boulder
// spheres, dug walls (slide or stop), ground contact, gravity toward the
// centre. Pure geometry helpers shared scratch vectors come from the caller.
export function stepPlayer(dt, o) {
  const { pos, vel, nCur, frameRight, frameFwd, world, state, CENTER, RADIUS, STEP, HEIGHT, tmpA, tmpB, tmpC } = o;
  const wasGround = state.onGround;
  state.onGround = false;
  let landImpact = 0;
  const steps = Math.max(1, Math.ceil(dt / 0.012));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    const prevX = pos.x, prevY = pos.y, prevZ = pos.z;
    pos.addScaledVector(vel, h);
    // lander hull boxes (right at the pole, so world axes line up with up)
    for (const b of world.colliders) {
      if (b.kind !== 'box') continue;
      const cx = Math.min(Math.max(pos.x, b.minX), b.maxX);
      const cz = Math.min(Math.max(pos.z, b.minZ), b.maxZ);
      const ddx = pos.x - cx, ddz = pos.z - cz;
      if (ddx * ddx + ddz * ddz >= RADIUS * RADIUS) continue;
      const prevY = pos.y - vel.y * h;
      if (vel.y <= 0) {
        if (prevY >= b.maxY - STEP - 0.03 && pos.y < b.maxY) {
          pos.y = b.maxY;
          if (vel.y < -9) landImpact = Math.max(landImpact, -vel.y);
          vel.y = 0; state.onGround = true;
        }
      } else if (prevY + HEIGHT <= b.minY + 0.06 && pos.y + HEIGHT > b.minY) {
        pos.y = b.minY - HEIGHT; vel.y = 0;
      }
      // Solid side walls: the lander hull and its stairs block the miner
      // instead of letting them walk straight through the ship. When the
      // miner stands on top of a box (pos.y at maxY) this is skipped.
      if (pos.y < b.maxY - STEP && pos.y + HEIGHT > b.minY + 0.05) {
        const px = Math.min(Math.max(pos.x, b.minX), b.maxX);
        const pz = Math.min(Math.max(pos.z, b.minZ), b.maxZ);
        const ddx = pos.x - px, ddz = pos.z - pz;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 < RADIUS * RADIUS) {
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2), push = RADIUS - d;
            const nx = ddx / d, nz = ddz / d;
            pos.x += nx * push; pos.z += nz * push;
            const vn = vel.x * nx + vel.z * nz;
            if (vn < 0) { vel.x -= vn * nx; vel.z -= vn * nz; }
          } else {
            const l = pos.x - b.minX, r = b.maxX - pos.x, t = pos.z - b.minZ, bt = b.maxZ - pos.z;
            const m = Math.min(l, r, t, bt);
            if (m === l) pos.x = b.minX - RADIUS; else if (m === r) pos.x = b.maxX + RADIUS;
            else if (m === t) pos.z = b.minZ - RADIUS; else pos.z = b.maxZ + RADIUS;
            vel.x = 0; vel.z = 0;
          }
        }
      }
    }
    // boulders: push the miner out along the surface
    for (const b of world.colliders) {
      if (b.kind !== 'sphere') continue;
      const dx = pos.x - b.x, dy = pos.y + 0.9 - b.y, dz = pos.z - b.z;
      const d = Math.hypot(dx, dy, dz);
      const minD = b.r + RADIUS;
      if (d >= minD || d < 1e-5) continue;
      const nx = dx / d, ny = dy / d, nz = dz / d;
      const tn = nx * nCur.x + ny * nCur.y + nz * nCur.z;
      const tx = nx - nCur.x * tn, ty = ny - nCur.y * tn, tz = nz - nCur.z * tn;
      const tl = Math.hypot(tx, ty, tz);
      if (tl < 1e-4) continue;
      const push = minD - d;
      pos.x += (tx / tl) * push; pos.y += (ty / tl) * push; pos.z += (tz / tl) * push;
      const vn = vel.x * (tx / tl) + vel.y * (ty / tl) + vel.z * (tz / tl);
      if (vn < 0) { vel.x -= vn * (tx / tl); vel.y -= vn * (ty / tl); vel.z -= vn * (tz / tl); }
    }
    // spherical ground, dug walls and the pull toward the centre
    tmpA.copy(pos).sub(CENTER);
    let rr = tmpA.length();
    if (rr < 0.05) {
      // Center of a fully dug shaft: keep a tiny stand-off so gravity and
      // the walking frame always have a valid radial direction.
      pos.set(CENTER.x, CENTER.y + 0.45, CENTER.z);
      tmpA.set(0, 0.45, 0); rr = 0.45;
      nCur.set(0, 1, 0);
    } else {
      nCur.copy(tmpA).divideScalar(rr);
    }
    let surfR = world.radiusAt(pos);
    // How far the ground rose during this substep compared with the distance
    // the miner actually walked. Gentle slopes can be walked up, but the
    // steep wall of a dug shaft or a cliff blocks the step: the miner slides
    // along it or stops instead of running up the side of a deep hole.
    const oldPos = tmpB.copy(pos).addScaledVector(vel, -h);
    const stepX = pos.x - oldPos.x, stepY = pos.y - oldPos.y, stepZ = pos.z - oldPos.z;
    const walked = Math.hypot(stepX, stepY, stepZ);
    const climbLimit = (dist) => dist * 1.15 + 0.025;
    if (surfR - rr > climbLimit(walked)) {
      // too steep to walk up: slide along the tangent instead
      const dr = stepX * frameRight.x + stepY * frameRight.y + stepZ * frameRight.z;
      const df = stepX * frameFwd.x + stepY * frameFwd.y + stepZ * frameFwd.z;
      let slid = false;
      for (const [a, b2] of [[dr, 0], [0, df], [0, 0]]) {
        tmpC.copy(oldPos).addScaledVector(frameRight, a).addScaledVector(frameFwd, b2);
        const r2 = tmpC.distanceTo(CENTER) || 1;
        if (world.radiusAt(tmpC) - r2 <= climbLimit(Math.hypot(a, b2))) {
          pos.copy(tmpC);
          if (b2 === 0) { const vf = vel.dot(frameFwd); vel.addScaledVector(frameFwd, -vf); }
          if (a === 0) { const vr = vel.dot(frameRight); vel.addScaledVector(frameRight, -vr); }
          slid = true;
          break;
        }
      }
      if (!slid) { pos.copy(oldPos); vel.set(0, 0, 0); }
      tmpA.copy(pos).sub(CENTER);
      rr = tmpA.length();
      nCur.copy(tmpA).divideScalar(rr || 1);
      surfR = world.radiusAt(pos);
    }
    if (rr <= surfR) {
      const vn = vel.dot(nCur);
      if (vn < -9) landImpact = Math.max(landImpact, -vn);
      pos.copy(CENTER).addScaledVector(nCur, surfR);
      if (vn < 0) vel.addScaledVector(nCur, -vn);
      state.onGround = true;
    }
    // Tunnel ceiling: keep the head under the rock above. Tunnels lower
    // than the miner are blocked (step back to the previous position).
    if (world.ceilingAt) {
      const ceilR = world.ceilingAt(pos);
      if (ceilR < Infinity) {
        const floorR = world.radiusAt(pos);
        if (ceilR - floorR < HEIGHT - 0.04) {
          pos.set(prevX, prevY, prevZ);
          vel.set(0, 0, 0);
          tmpA.copy(pos).sub(CENTER);
          const rr2 = tmpA.length();
          if (rr2 > 1e-4) nCur.copy(tmpA).divideScalar(rr2);
          state.onGround = false;
        } else {
          tmpA.copy(pos).sub(CENTER);
          const pr = tmpA.length() || 1;
          if (pr + HEIGHT > ceilR) {
            pos.copy(CENTER).addScaledVector(tmpA, (ceilR - HEIGHT) / pr);
            const vn = vel.dot(nCur);
            if (vn > 0) vel.addScaledVector(nCur, -vn);
          }
        }
      }
    }
  }
  // final settle onto the surface
  const rr = pos.distanceTo(CENTER);
  const sr = world.radiusAt(pos);
  if (rr <= sr + 0.002) {
    tmpA.copy(pos).sub(CENTER).divideScalar(rr || 1);
    pos.copy(CENTER).addScaledVector(tmpA, sr);
    const vn = vel.dot(tmpA);
    if (vn < 0) vel.addScaledVector(tmpA, -vn);
    state.onGround = true;
  }
  // final ceiling clamp inside tunnels (only when there is enough headroom)
  if (world.ceilingAt) {
    const ceilR = world.ceilingAt(pos);
    if (ceilR < Infinity && ceilR - sr >= HEIGHT - 0.04) {
      const pr = pos.distanceTo(CENTER) || 1;
      if (pr + HEIGHT > ceilR) {
        tmpA.copy(pos).sub(CENTER).divideScalar(pr);
        pos.copy(CENTER).addScaledVector(tmpA, ceilR - HEIGHT);
        const vn = vel.dot(tmpA);
        if (vn > 0) vel.addScaledVector(tmpA, -vn);
      }
    }
  }
  return { wasGround, landImpact };
}
