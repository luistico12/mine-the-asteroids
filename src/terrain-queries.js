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

// Pick a surface point for a ship gun: rock must still be there, the lander
// pad is off limits and every shot lands away from the previous one so a
// battery of guns spreads its fire over the whole rock instead of one hole.
const MIN_TARGET_DOT = 0.985; // about 10° between consecutive hits
export function makeShipTarget({ AST_CENTER, LANDER, clamp, faceForDir, isProtected, surfaceRadius }) {
  const _stDir = new THREE.Vector3(), _stA = new THREE.Vector3(), _stB = new THREE.Vector3(), _stTarget = new THREE.Vector3();
  const _stLast = new THREE.Vector3(0, 1, 0);
  let hasLast = false;
  return (playerPos) => {
    if (playerPos) _stDir.copy(playerPos).sub(AST_CENTER).normalize(); else _stDir.set(0, 1, 0);
    _stA.set(0, 1, 0); if (Math.abs(_stDir.y) > 0.9) _stA.set(1, 0, 0);
    _stA.cross(_stDir).normalize(); _stB.crossVectors(_stDir, _stA).normalize();
    for (let tries = 0; tries < 48; tries++) {
      // Wide cone around the miner; late tries reach the rest of the asteroid.
      const ang = tries < 32 ? 0.15 + Math.random() * 0.95 : 0.05 + Math.random() * 2.5;
      const spin = Math.random() * Math.PI * 2;
      const sa = Math.sin(ang), ca = Math.cos(ang), cs = Math.cos(spin), ss = Math.sin(spin);
      const dx = _stDir.x * ca + (_stA.x * cs + _stB.x * ss) * sa;
      const dy = _stDir.y * ca + (_stA.y * cs + _stB.y * ss) * sa;
      const dz = _stDir.z * ca + (_stA.z * cs + _stB.z * ss) * sa;
      const dl = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / dl, uy = dy / dl, uz = dz / dl;
      if (hasLast && ux * _stLast.x + uy * _stLast.y + uz * _stLast.z > MIN_TARGET_DOT) continue;
      const sr = surfaceRadius(ux, uy, uz);
      // The core keeps a tiny stand-off, so anything below that is mined out.
      if (sr < 1.6) continue;
      const loc = faceForDir(ux, uy, uz);
      const f = loc.face;
      const ci = clamp(Math.floor((loc.u - f.u0) / f.du), 0, f.na - 1);
      const cj = clamp(Math.floor((loc.v - f.v0) / f.dv), 0, f.nb - 1);
      if (f.top && isProtected(f.u0 + ci * f.du, f.v0 + cj * f.dv + LANDER.z)) continue;
      _stLast.set(ux, uy, uz); hasLast = true;
      return _stTarget.set(AST_CENTER.x + ux * sr, AST_CENTER.y + uy * sr, AST_CENTER.z + uz * sr);
    }
    return null;
  };
}
