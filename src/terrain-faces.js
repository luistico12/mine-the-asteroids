import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Asteroid surface grids: six box-projected faces (high-resolution top dig
// field + five coarser faces wrapping the rest of the body). Builds vertex
// grids, position/normal/colour/uv buffers and indices once.
// ---------------------------------------------------------------------------

export function sampleFaceGrid(f, u, v) {
  const fu = Math.min(Math.max((u - f.u0) / f.du, 0), f.na - 1e-6);
  const fv = Math.min(Math.max((v - f.v0) / f.dv, 0), f.nb - 1e-6);
  const i = Math.floor(fu), j = Math.floor(fv);
  const tu = fu - i, tv = fv - j;
  const k = j * f.vx + i;
  const h00 = f.h[k], h10 = f.h[k + 1], h01 = f.h[k + f.vx], h11 = f.h[k + f.vx + 1];
  return (h00 * (1 - tu) + h10 * tu) * (1 - tv) + (h01 * (1 - tu) + h11 * tu) * tv;
}

export function sampleFaceOrigGrid(f, u, v) {
  const fu = Math.min(Math.max((u - f.u0) / f.du, 0), f.na - 1e-6);
  const fv = Math.min(Math.max((v - f.v0) / f.dv, 0), f.nb - 1e-6);
  const i = Math.floor(fu), j = Math.floor(fv);
  const tu = fu - i, tv = fv - j;
  const k = j * f.vx + i;
  const h00 = f.orig[k], h10 = f.orig[k + 1], h01 = f.orig[k + f.vx], h11 = f.orig[k + f.vx + 1];
  return (h00 * (1 - tu) + h10 * tu) * (1 - tv) + (h01 * (1 - tu) + h11 * tu) * tv;
}

export function buildFaceGrids({ R, AST_CENTER, LANDER_Z, terrainHeight, outerHeight, mat, scene, maxDepth, U0, U1, V0, V1, defs }) {
  const U1v = U1, U0v = U0, V0v = V0, V1v = V1;
  const _h = new THREE.Vector3();
  const faceById = {};
  const faces = [];

  const dirOf = (f, u, v, out) => {
    let x, y, z;
    switch (f.id) {
      case 'top': x = u; y = R; z = v; break;
      case 'ny': x = u; y = -R; z = v; break;
      case 'px': x = U1v; y = v; z = u; break;
      case 'nx': x = U0v; y = v; z = u; break;
      case 'pz': x = u; y = v; z = V1v; break;
      default: x = u; y = v; z = V0v; break; // nz
    }
    const l = Math.hypot(x, y, z) || 1;
    return out.set(x / l, y / l, z / l);
  };

  // Unfolded cube-net UVs: the rock texture continues across every face edge.
  const uvOf = (f, u, v, out) => {
    switch (f.id) {
      case 'top': out[0] = u; out[1] = v + LANDER_Z; break;
      case 'px': out[0] = U1v + R - v; out[1] = u + LANDER_Z; break;
      case 'nx': out[0] = -(Math.abs(U0v) + R - v); out[1] = u + LANDER_Z; break;
      case 'pz': out[0] = u; out[1] = U1v + R - v; break;
      case 'nz': out[0] = u; out[1] = -(Math.abs(U0v) + R - v); break;
      default: out[0] = 2 * U1v + 2 * R - u; out[1] = v + LANDER_Z; break; // ny
    }
    out[0] /= 11.8; out[1] /= 11.8;
  };

  const solidTri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    const num = Math.abs(ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx));
    const den = 1 + (ax * bx + ay * by + az * bz) + (bx * cx + by * cy + bz * cz) + (cx * ax + cy * ay + cz * az);
    return 2 * Math.atan2(num, den);
  };

  for (const def of defs) {
    const f = {
      id: def.id, top: !!def.top,
      u0: def.u0, v0: def.v0, na: def.n, nb: def.n,
      du: (def.u1 - def.u0) / def.n, dv: (def.v1 - def.v0) / def.n,
    };
    const vx = f.na + 1, vz = f.nb + 1, count = vx * vz;
    f.vx = vx; f.count = count;
    f.h = new Float32Array(count);
    f.orig = new Float32Array(count);
    f.dirs = new Float32Array(count * 3);
    f.pos = new Float32Array(count * 3);
    f.nor = new Float32Array(count * 3);
    f.col = new Float32Array(count * 3);
    f.uv = new Float32Array(count * 2);
    f.baseArea = new Float32Array(count);
    f.dMinI = f.na; f.dMaxI = 0; f.dMinJ = f.nb; f.dMaxJ = 0;
    const uv2 = [0, 0];
    for (let j = 0; j < vz; j++) {
      for (let i = 0; i < vx; i++) {
        const k = j * vx + i;
        const u = f.u0 + i * f.du, v = f.v0 + j * f.dv;
        dirOf(f, u, v, _h);
        f.dirs[k * 3] = _h.x; f.dirs[k * 3 + 1] = _h.y; f.dirs[k * 3 + 2] = _h.z;
        const baseH = f.top ? terrainHeight(u, v + LANDER_Z) : outerHeight(_h.x, _h.y, _h.z);
        f.h[k] = baseH; f.orig[k] = baseH;
        f.pos[k * 3] = AST_CENTER.x + _h.x * (R + baseH);
        f.pos[k * 3 + 1] = AST_CENTER.y + _h.y * (R + baseH);
        f.pos[k * 3 + 2] = AST_CENTER.z + _h.z * (R + baseH);
        uvOf(f, u, v, uv2);
        f.uv[k * 2] = uv2[0]; f.uv[k * 2 + 1] = uv2[1];
        f.col[k * 3] = 1; f.col[k * 3 + 1] = 1; f.col[k * 3 + 2] = 1;
      }
    }
    // cell area at radius R for every vertex
    for (let j = 0; j < vz; j++) {
      for (let i = 0; i < vx; i++) {
        const ci = Math.min(i, f.na - 1), cj = Math.min(j, f.nb - 1);
        const i00 = (cj * vx + ci) * 3, i10 = (cj * vx + ci + 1) * 3;
        const i11 = ((cj + 1) * vx + ci + 1) * 3, i01 = ((cj + 1) * vx + ci) * 3;
        const d = f.dirs;
        const om = solidTri(d[i00], d[i00 + 1], d[i00 + 2], d[i10], d[i10 + 1], d[i10 + 2], d[i11], d[i11 + 1], d[i11 + 2])
          + solidTri(d[i00], d[i00 + 1], d[i00 + 2], d[i11], d[i11 + 1], d[i11 + 2], d[i01], d[i01 + 1], d[i01 + 2]);
        f.baseArea[j * vx + i] = R * R * om;
      }
    }
    // Smallest world spacing between neighbouring vertices at the deepest
    // allowed dig: safe search range (in cells) for the circular dig footprint.
    let sU = Infinity, sV = Infinity;
    for (let j = 0; j < vz; j++) {
      for (let i = 0; i < vx; i++) {
        const k = j * vx + i;
        if (i < f.na) sU = Math.min(sU, Math.hypot(f.dirs[(k + 1) * 3] - f.dirs[k * 3], f.dirs[(k + 1) * 3 + 1] - f.dirs[k * 3 + 1], f.dirs[(k + 1) * 3 + 2] - f.dirs[k * 3 + 2]));
        if (j < f.nb) sV = Math.min(sV, Math.hypot(f.dirs[(k + vx) * 3] - f.dirs[k * 3], f.dirs[(k + vx) * 3 + 1] - f.dirs[k * 3 + 1], f.dirs[(k + vx) * 3 + 2] - f.dirs[k * 3 + 2]));
      }
    }
    f.stepU = Math.max(0.02, sU * (R - maxDepth));
    f.stepV = Math.max(0.02, sV * (R - maxDepth));
    // indices (winding checked against the outward direction)
    const index = new Uint32Array(f.na * f.nb * 6);
    let ii = 0;
    for (let j = 0; j < f.nb; j++) {
      for (let i = 0; i < f.na; i++) {
        const a = j * vx + i, b = a + 1, c = a + vx, d = c + 1;
        const ax = f.pos[a * 3], ay = f.pos[a * 3 + 1], az = f.pos[a * 3 + 2];
        const e1x = f.pos[b * 3] - ax, e1y = f.pos[b * 3 + 1] - ay, e1z = f.pos[b * 3 + 2] - az;
        const e2x = f.pos[c * 3] - ax, e2y = f.pos[c * 3 + 1] - ay, e2z = f.pos[c * 3 + 2] - az;
        const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
        const out = nx * f.dirs[a * 3] + ny * f.dirs[a * 3 + 1] + nz * f.dirs[a * 3 + 2] >= 0;
        if (out) { index[ii++] = a; index[ii++] = b; index[ii++] = c; index[ii++] = b; index[ii++] = d; index[ii++] = c; }
        else { index[ii++] = a; index[ii++] = c; index[ii++] = b; index[ii++] = b; index[ii++] = c; index[ii++] = d; }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(f.pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(f.nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(f.col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(f.uv, 2));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    f.geo = geo; f.mesh = mesh;
    f.posAttr = geo.attributes.position;
    f.norAttr = geo.attributes.normal;
    f.colAttr = geo.attributes.color;
    faceById[f.id] = f;
    faces.push(f);
  }
  return { faces, faceById, topFace: faceById.top };
}
