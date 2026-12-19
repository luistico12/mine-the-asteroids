import * as THREE from 'three';

// Surface markers + glow for shallow ore veins.
export function buildOreMarkers({ T, cloneTex, fx, veins, rnd, surfaceRadius, R, AST_CENTER, ORE_TYPES, UP }) {
  const markerMats = {};
  for (const key of Object.keys(ORE_TYPES)) {
    const t = ORE_TYPES[key];
    const crystal = t.shape === 'crystal';
    const texSet = T.ores && T.ores[key];
    const m = new THREE.MeshStandardMaterial({
      color: texSet ? 0xffffff : t.chunk, roughness: crystal ? 0.22 : 0.42, metalness: key === 'gold' ? 0.8 : 0.3,
      emissive: t.emissive, emissiveIntensity: crystal ? 1.35 : 0.85, flatShading: !texSet,
    });
    if (texSet) {
      m.map = cloneTex(texSet.map, 1, 1);
      m.emissiveMap = cloneTex(texSet.map, 1, 1);
      m.normalMap = cloneTex(texSet.normalMap, 1, 1);
      m.normalScale = new THREE.Vector2(0.9, 0.9);
    }
    markerMats[key] = m;
  }
  const crystalGeo = new THREE.OctahedronGeometry(1, 0);
  const nuggetGeo = new THREE.DodecahedronGeometry(1, 0);
  const markers = [];
  const mDir = new THREE.Vector3(), mTanA = new THREE.Vector3(), mTanB = new THREE.Vector3();
  const qTilt = new THREE.Quaternion(), eTilt = new THREE.Euler();
  for (const v of veins) {
    const d = new THREE.Vector3(v.dx, v.dy, v.dz);
    mTanA.set(0, 1, 0); if (Math.abs(d.y) > 0.9) mTanA.set(1, 0, 0);
    mTanA.cross(d).normalize(); mTanB.crossVectors(d, mTanA).normalize();
    const crx = v.c.x - AST_CENTER.x, cry = v.c.y - AST_CENTER.y, crz = v.c.z - AST_CENTER.z;
    if (v.depth < v.r + 0.7) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: T.glow.map, color: v.type.glow, transparent: true, opacity: 0.2,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      }));
      const liftR = (R + v.surf) + Math.min(v.r - v.depth, 0.3);
      sprite.position.set(AST_CENTER.x + d.x * liftR, AST_CENTER.y + d.y * liftR, AST_CENTER.z + d.z * liftR);
      sprite.scale.set(v.r * 2.6, v.r * 1.3, 1);
      fx.add(sprite);
      v.glow = sprite;
    }
    const n = v.depth < v.r + 0.6 ? 7 : 0;
    for (let m = 0; m < n; m++) {
      const a = rnd() * Math.PI * 2;
      const dist = Math.sqrt(rnd()) * v.r * 0.74;
      mDir.copy(d).multiplyScalar(R).addScaledVector(mTanA, Math.cos(a) * dist).addScaledVector(mTanB, Math.sin(a) * dist).normalize();
      const proj = crx * mDir.x + cry * mDir.y + crz * mDir.z;
      const perp2 = crx * crx + cry * cry + crz * crz - proj * proj;
      if (perp2 >= v.r * v.r) continue;
      const half = Math.sqrt(v.r * v.r - perp2);
      const sr = surfaceRadius(mDir.x, mDir.y, mDir.z);
      if (proj + half < sr - 0.45) continue;
      const crystal = v.type.shape === 'crystal';
      const mesh = new THREE.Mesh(crystal ? crystalGeo : nuggetGeo, markerMats[v.key]);
      const s = 0.16 + rnd() * 0.16;
      mesh.scale.set(s, s * (crystal ? 2.2 : 1.2), s);
      mesh.quaternion.setFromUnitVectors(UP, mDir);
      eTilt.set(rnd() * 0.8 - 0.4, rnd() * 6.28, rnd() * 0.8 - 0.4);
      qTilt.setFromEuler(eTilt);
      mesh.quaternion.multiply(qTilt);
      mesh.position.set(AST_CENTER.x + mDir.x * (sr + s * 0.3), AST_CENTER.y + mDir.y * (sr + s * 0.3), AST_CENTER.z + mDir.z * (sr + s * 0.3));
      mesh.castShadow = true;
      fx.add(mesh);
      const marker = { mesh, dir: mDir.clone(), vein: v, lift: s * 0.3 };
      markers.push(marker);
      v.markers.push(marker);
    }
  }

  return markers;
}
