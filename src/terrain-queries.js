import * as THREE from 'three';

// Ray march against the spherical terrain surface.
export function makeRaycast({ AST_CENTER, surfaceRadius }) {
  return (origin, dir, maxDist) => {
    const step = 0.09;
    let prevT = 0;
    let hx = 0, hy = 0, hz = 0;
    const radAt = (vx, vy, vz) => {
      const r = Math.hypot(vx, vy, vz);
      if (r < 1e-6) return 0;
      return surfaceRadius(vx / r, vy / r, vz / r);
    };
    for (let t = step; t <= maxDist + 1e-6; t += step) {
      hx = origin.x + dir.x * t; hy = origin.y + dir.y * t; hz = origin.z + dir.z * t;
      let vx = hx - AST_CENTER.x, vy = hy - AST_CENTER.y, vz = hz - AST_CENTER.z;
      const rr = Math.hypot(vx, vy, vz);
      const sr = radAt(vx, vy, vz);
      if (rr <= sr) {
        let a = prevT, b = t;
        for (let k = 0; k < 8; k++) {
          const m = (a + b) * 0.5;
          const mx = origin.x + dir.x * m, my = origin.y + dir.y * m, mz = origin.z + dir.z * m;
          vx = mx - AST_CENTER.x; vy = my - AST_CENTER.y; vz = mz - AST_CENTER.z;
          const mr = Math.hypot(vx, vy, vz);
          if (mr <= radAt(vx, vy, vz)) b = m; else a = m;
        }
        vx = origin.x + dir.x * b - AST_CENTER.x;
        vy = origin.y + dir.y * b - AST_CENTER.y;
        vz = origin.z + dir.z * b - AST_CENTER.z;
        const mr = Math.hypot(vx, vy, vz) || 1;
        const sr2 = radAt(vx, vy, vz);
        return {
          x: AST_CENTER.x + (vx / mr) * sr2,
          y: AST_CENTER.y + (vy / mr) * sr2,
          z: AST_CENTER.z + (vz / mr) * sr2,
          dist: b,
        };
      }
      prevT = t;
    }
    return null;
  };
}

// Pick a surface point for a ship gun: rock must still be there.
export function makeShipTarget({ AST_CENTER, R, LANDER, clamp, faceForDir, isProtected, surfaceRadius }) {
  const _stDir = new THREE.Vector3(), _stA = new THREE.Vector3(), _stB = new THREE.Vector3(), _stTarget = new THREE.Vector3();
  return (playerPos) => {
    if (playerPos) _stDir.copy(playerPos).sub(AST_CENTER).normalize(); else _stDir.set(0, 1, 0);
    _stA.set(0, 1, 0); if (Math.abs(_stDir.y) > 0.9) _stA.set(1, 0, 0);
    _stA.cross(_stDir).normalize(); _stB.crossVectors(_stDir, _stA).normalize();
    for (let tries = 0; tries < 30; tries++) {
      const ang = tries < 20 ? 0.04 + Math.random() * 0.24 : 0.02 + Math.random() * 2.6;
      const spin = Math.random() * Math.PI * 2;
      const dir = new THREE.Vector3().copy(_stDir).multiplyScalar(Math.cos(ang))
        .addScaledVector(_stA, Math.sin(ang) * Math.cos(spin))
        .addScaledVector(_stB, Math.sin(ang) * Math.sin(spin)).normalize();
      const loc = faceForDir(dir.x, dir.y, dir.z);
      const f = loc.face;
      const ci = clamp(Math.floor((loc.u - f.u0) / f.du), 0, f.na - 1);
      const cj = clamp(Math.floor((loc.v - f.v0) / f.dv), 0, f.nb - 1);
      if (f.top && isProtected(f.u0 + ci * f.du, f.v0 + cj * f.dv + LANDER.z)) continue;
      const k = cj * f.vx + ci;
      if (f.orig[k] - f.h[k] <= 0.45 && tries < 22) continue;
      const sr = surfaceRadius(dir.x, dir.y, dir.z);
      return _stTarget.set(AST_CENTER.x + dir.x * sr, AST_CENTER.y + dir.y * sr, AST_CENTER.z + dir.z * sr);
    }
    return null;
  };
}
