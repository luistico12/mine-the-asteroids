import * as THREE from 'three';

// Surface markers + glow for shallow ore veins.
export function buildOreMarkers({ T, cloneTex, fx, veins, rnd, surfaceRadius, R, AST_CENTER, ORE_TYPES, UP }) {
  const markerMats = {};
  for (const key of Object.keys(ORE_TYPES)) {
    const t = ORE_TYPES[key];
    const crystal = t.shape === 'crystal';
    const texSet = T.ores && T.ores[key];
    // White base colour so the ore's own colour map and emissive map show
    // unmodified; PBR values come from the ore type.
    const m = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: t.roughness ?? (crystal ? 0.18 : 0.45), metalness: t.metalness ?? (key === 'gold' ? 0.85 : 0.3),
      emissive: 0xffffff, emissiveIntensity: t.emissiveIntensity ?? (crystal ? 0.9 : 0.45), flatShading: false,
      envMapIntensity: 1.15,
    });
    if (texSet) {
      m.map = cloneTex(texSet.map, 1, 1);
      m.emissiveMap = cloneTex(texSet.emissiveMap || texSet.map, 1, 1);
      m.normalMap = cloneTex(texSet.normalMap, 1, 1);
      m.normalScale = new THREE.Vector2(1.1, 1.1);
    } else {
      m.color.setHex(t.chunk); m.emissive.setHex(t.emissive);
    }
    markerMats[key] = m;
  }
  // pointed crystal columns for crystal ores, irregular nuggets for the rest
  const crystalGeo = new THREE.ConeGeometry(0.62, 2.2, 5, 1);
  crystalGeo.translate(0, 0.25, 0);
  const nuggetGeo = new THREE.IcosahedronGeometry(1, 0);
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
      mesh.scale.set(s * (crystal ? 0.95 : 1.0), s * (crystal ? 1.25 : 1.2), s * (crystal ? 0.95 : 1.0));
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
