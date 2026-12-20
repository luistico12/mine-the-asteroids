import * as THREE from 'three';
import { AST_CENTER } from './terrain.js';

// ---------------------------------------------------------------------------
// Mining target visuals: a flat ring that matches the dig circle exactly
// (teal-white core at 0.88 R, orange rim at 1.0 R), aligned to the slope of
// the aimed rock, plus a glowing bore column inside a shaft and an expanding
// shockwave ring for melee hits and explosions.
// ---------------------------------------------------------------------------
export function createMiningRingFx({ scene, T, regTex, terrain }) {
  const ringGeo = new THREE.PlaneGeometry(1, 1);
  const ringGroup = new THREE.Group();
  ringGroup.visible = false;
  const makeRingLayer = (map, order, opacity) => {
    const mat = new THREE.MeshBasicMaterial({
      map: regTex(map), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.renderOrder = order;
    ringGroup.add(mesh);
    return mesh;
  };
  const ringFill = makeRingLayer(T.ring.fill, 3, 0.5);
  const ringOuter = makeRingLayer(T.ring.outer, 4, 0.85);
  const ringInner = makeRingLayer(T.ring.inner, 5, 0.95);
  scene.add(ringGroup);

  // bore column: open cylinder standing on the hit point, opening along +normal
  const boreGeo = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true);
  boreGeo.translate(0, 0.5, 0);
  const boreMat = new THREE.MeshBasicMaterial({
    map: regTex(T.ring.bore), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide, toneMapped: false, fog: false,
  });
  const boreMesh = new THREE.Mesh(boreGeo, boreMat);
  boreMesh.renderOrder = 2;
  boreMesh.visible = false;
  boreMesh.frustumCulled = false;
  scene.add(boreMesh);
  const boreRings = [];
  const boreRingGeo = new THREE.TorusGeometry(1, 0.018, 8, 56);
  boreRingGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const bm = new THREE.Mesh(boreRingGeo, new THREE.MeshBasicMaterial({
      color: i === 1 ? 0xffc27a : 0x9feaff, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false,
    }));
    bm.visible = false; bm.renderOrder = 6; bm.frustumCulled = false;
    scene.add(bm);
    boreRings.push(bm);
  }

  // shockwave ring
  const shockMat = new THREE.MeshBasicMaterial({
    map: regTex(T.ring.shock), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide, toneMapped: false, fog: false,
  });
  const shockMesh = new THREE.Mesh(ringGeo, shockMat);
  shockMesh.visible = false; shockMesh.renderOrder = 7; shockMesh.frustumCulled = false;
  scene.add(shockMesh);

  const Z_AXIS = new THREE.Vector3(0, 0, 1), Y_AXIS = new THREE.Vector3(0, 1, 0);
  const RING_SPAN = 1.15; // quad half-size = ring radius * RING_SPAN
  const ring = {
    active: false, t: 0, fade: 0, appear: 0, pulse: 0, pulseMax: 0.28, radius: 1.2, targetRadius: 1.2,
    point: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0),
    boreLen: 0, boreCur: 0,
    shockPoint: new THREE.Vector3(), shockNormal: new THREE.Vector3(0, 1, 0), shockRadius: 1.2,
    showShock: false, shockT: 0, shockDur: 0.36, stale: false,
  };
  const _ringQ = new THREE.Quaternion(), _ringN = new THREE.Vector3(), _boreQ = new THREE.Quaternion(), _boreOrigin = new THREE.Vector3();
  const BORE_MAX = 62; // matches the full dig depth down to the core
  const measureBore = (point, normal) => {
    // Depth of the current hole along the digging axis: how far a ray from the
    // hit point straight down the bore travels before it leaves the untouched
    // rock surface, or reaches rock again across the cavity.
    // The original surface exit is cheap to find and caps the bore depth, so
    // the solid-field ray march only has to cover that short distance (on a
    // fresh surface a few steps instead of marching the full 62 m every frame).
    let d = Infinity;
    const ox = point.x - AST_CENTER.x, oy = point.y - AST_CENTER.y, oz = point.z - AST_CENTER.z;
    for (let t = 0.2; t < BORE_MAX; t += 0.08) {
      const px = ox + normal.x * t, py = oy + normal.y * t, pz = oz + normal.z * t;
      const pr = Math.hypot(px, py, pz) || 1;
      if (pr >= terrain.origRadius(px / pr, py / pr, pz / pr)) { d = t; break; }
    }
    if (d > 0.35) {
      _boreOrigin.copy(point).addScaledVector(normal, 0.12);
      const hit = terrain.raycast(_boreOrigin, normal, Math.min(BORE_MAX, d));
      if (hit) d = Math.min(d, hit.dist + 0.12);
    }
    return d > 0.35 && d < Infinity ? Math.min(BORE_MAX, d) : 0;
  };
  const setMiningRing = (active, point, radius = 1.2) => {
    if (active && point) {
      // The hover ring is refreshed every frame; skip the normal and bore
      // probes while the aim point has not moved.
      const same = ring.active && !ring.stale && ring.point.distanceToSquared(point) < 4e-6;
      if (!same) {
        ring.point.copy(point);
        terrain.surfaceNormalAt(point, ring.normal);
        ring.boreLen = measureBore(ring.point, ring.normal);
      }
      ring.stale = false;
      ring.targetRadius = radius;
      ring.active = true;
    } else {
      ring.active = false;
    }
  };
  const pulseMiningRing = (point, radius = 1.2, dur = 0.28) => {
    if (!point) return;
    ring.point.copy(point);
    terrain.surfaceNormalAt(point, ring.normal);
    ring.targetRadius = radius; ring.radius = radius;
    ring.boreLen = measureBore(ring.point, ring.normal);
    ring.stale = true;
    ring.pulse = dur; ring.pulseMax = dur;
    ring.shockPoint.copy(point);
    ring.shockNormal.copy(ring.normal);
    ring.shockRadius = radius;
    ring.showShock = true; ring.shockT = 0; ring.shockDur = 0.36;
  };
  // Shockwaves (melee hits, missiles, ship guns) keep their own orientation so
  // an explosion never tilts the hover ring or its bore column.
  const showShockAt = (point, radius, dur = 0.42) => {
    terrain.surfaceNormalAt(point, ring.shockNormal);
    ring.shockPoint.copy(point); ring.shockRadius = radius;
    ring.showShock = true; ring.shockT = 0; ring.shockDur = dur;
  };

  const update = (dt) => {
    // target ring (steady size that matches the dug circle)
    if (ring.pulse > 0) ring.pulse = Math.max(0, ring.pulse - dt);
    const ringOn = ring.active || ring.pulse > 0;
    ring.fade += ((ringOn ? 1 : 0) - ring.fade) * (1 - Math.exp(-(ringOn ? 24 : 9) * dt));
    ring.appear += ((ring.active ? 1 : 0) - ring.appear) * (1 - Math.exp(-22 * dt));
    if (ring.fade > 0.01) {
      ring.t += dt;
      ring.radius += (ring.targetRadius - ring.radius) * (1 - Math.exp(-18 * dt));
      ringGroup.visible = true;
      _ringN.copy(ring.normal);
      _ringQ.setFromUnitVectors(Z_AXIS, _ringN);
      ringGroup.quaternion.copy(_ringQ);
      ringGroup.position.copy(ring.point).addScaledVector(_ringN, 0.055);
      const ap = Math.max(0, Math.min(1, ring.appear));
      const grow = 0.7 + 0.3 * (1 - Math.pow(1 - ap, 3));
      ringGroup.scale.setScalar(ring.radius * 2 * RING_SPAN * grow);
      const k = ring.fade;
      const beat = 0.5 + 0.5 * Math.sin(ring.t * 7.0);
      ringInner.material.opacity = 0.95 * k * (0.8 + 0.2 * beat);
      ringOuter.material.opacity = 0.9 * k * (0.7 + 0.3 * beat);
      // In a deep shaft the ring plane would cut through the walls as a hard
      // slab, so the soft fill layer fades out once a bore exists.
      ringFill.material.opacity = (ring.boreLen > 0.45 ? 0 : 0.46 + 0.14 * beat) * k;
      ringOuter.rotation.z = Math.sin(ring.t * 1.3) * 0.22;
      ringInner.rotation.z = Math.sin(ring.t * 0.85) * 0.12;
      ringFill.rotation.z = 0;
    } else if (ringGroup.visible) {
      ringGroup.visible = false;
    }
    // bore column inside a shaft: scrolls upward and carries pulse rings
    const target = ring.active || ring.pulse > 0 ? ring.boreLen : 0;
    ring.boreCur += (target - ring.boreCur) * (1 - Math.exp(-12 * dt));
    const showBore = ring.boreCur > 0.22 && ring.fade > 0.02;
    boreMesh.visible = showBore;
    const showRings = showBore && ring.boreCur > 0.75;
    for (const bm of boreRings) bm.visible = showRings;
    if (showBore) {
      const len = ring.boreCur;
      _ringN.copy(ring.normal);
      _boreQ.setFromUnitVectors(Y_AXIS, _ringN);
      const rr = ring.radius * 0.97;
      boreMesh.position.copy(ring.point).addScaledVector(_ringN, 0.03);
      boreMesh.quaternion.copy(_boreQ);
      boreMesh.scale.set(rr, len, rr);
      boreMat.opacity = 0.5 * ring.fade * (0.72 + 0.28 * Math.sin(ring.t * 5.0)) * Math.min(1, len / 0.9);
      if (boreMat.map) {
        boreMat.map.offset.y = -ring.t * 0.55;
        boreMat.map.repeat.set(1, Math.max(1, len / 0.7));
      }
      if (showRings) {
        for (let i = 0; i < boreRings.length; i++) {
          const bm = boreRings[i];
          const ph = (ring.t * 0.75 + i / boreRings.length) % 1;
          bm.position.copy(ring.point).addScaledVector(_ringN, 0.05 + ph * len);
          bm.quaternion.copy(_boreQ);
          bm.scale.setScalar(rr * 0.985);
          bm.material.opacity = 0.8 * ring.fade * Math.sin(ph * Math.PI) * Math.min(1, len / 0.8);
        }
      }
    }
    // shockwave ring
    if (ring.showShock) {
      ring.shockT += dt;
      const s = ring.shockT / ring.shockDur;
      if (s >= 1) { ring.showShock = false; shockMesh.visible = false; }
      else {
        shockMesh.visible = true;
        _ringN.copy(ring.shockNormal);
        _ringQ.setFromUnitVectors(Z_AXIS, _ringN);
        shockMesh.quaternion.copy(_ringQ);
        shockMesh.position.copy(ring.shockPoint).addScaledVector(_ringN, 0.08);
        const e = 1 - Math.pow(1 - s, 2);
        shockMesh.scale.setScalar(ring.shockRadius * 2 * RING_SPAN * (1.0 + e * 0.95));
        shockMat.opacity = (1 - s) * (1 - s) * 0.95;
      }
    } else if (shockMesh.visible) {
      shockMesh.visible = false;
    }
  };

  return { setMiningRing, pulseMiningRing, showShockAt, update, miningNormal: ring.normal };
}
