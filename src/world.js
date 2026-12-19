import * as THREE from 'three';
import { buildLander, LANDER_POS } from './lander.js';
import { createTerrain, ORE_TYPES, AST_CENTER, ASTEROID_R, dirFromTop, topWorld } from './terrain.js';
import { buildStation } from './station.js';
import { terrainHeight, raySphere, rayBox, makeRng } from './world-util.js';
import { buildSky, EARTH_POS } from './sky.js';
import { buildBoulders } from './boulders.js';
import { audio } from './audio.js';

const UP = new THREE.Vector3(0, 1, 0);

export { terrainHeight };

export function createWorld(renderer, T) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03040a);
  scene.fog = new THREE.FogExp2(0x06070e, 0.0028);

  const colliders = [];
  const textureList = [];
  const rnd = makeRng(20371216);

  const addCollider = (cx, cy, cz, w, h, d) => {
    colliders.push({ kind: 'box', minX: cx - w / 2, maxX: cx + w / 2, minY: cy - h / 2, maxY: cy + h / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
  };
  const addSphereCollider = (x, y, z, r) => {
    colliders.push({ kind: 'sphere', x, y, z, r });
  };
  const cloneTex = (t, rx = 1, ry = 1) => {
    if (!t) return null;
    const c = t.clone();
    c.repeat.set(rx, ry);
    c.needsUpdate = true;
    textureList.push(c);
    return c;
  };
  const regTex = (t) => { if (t) textureList.push(t); return t; };

  // -------------------------------------------------------------------------
  // Sky: stars, nebula, Earth, sun
  // -------------------------------------------------------------------------
  const { stars, brightStars, nebula, earthRig, earth, sunSprite } = buildSky({ scene, T, regTex });

  const hemi = new THREE.HemisphereLight(0xa8bcff, 0x4a4038, 0.72);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0dc, 3.15);
  sun.position.set(48, 64, 44);
  sun.target.position.set(0, 0, -8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 220;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0x6280ff, 0.38);
  fill.position.set(-40, 30, -60);
  scene.add(fill);

  // -------------------------------------------------------------------------
  // Spherical, diggable asteroid (six face grids)
  // -------------------------------------------------------------------------
  const markerGroup = new THREE.Group();
  markerGroup.name = 'oreMarkers';
  scene.add(markerGroup);
  const terrain = createTerrain({ T, cloneTex, scene, terrainHeight, fxGroup: markerGroup });

  // -------------------------------------------------------------------------
  // Boulders
  // -------------------------------------------------------------------------
  const { boulderGroup, rockMat } = buildBoulders({ scene, T, cloneTex, rnd, terrain, addSphereCollider });

  // -------------------------------------------------------------------------
  // Lander, orbiting station
  // -------------------------------------------------------------------------
  const lander = buildLander({ regTex, scene, addCollider });
  const station = buildStation({ scene, T, earthPos: EARTH_POS });

  // -------------------------------------------------------------------------
  // Dust motes, beam, impact, sparks, chunks
  // -------------------------------------------------------------------------
  const dustCount = 420;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rnd() * 2 - 1) * 24;
    dustPos[i * 3 + 1] = rnd() * 11;
    dustPos[i * 3 + 2] = (rnd() * 2 - 1) * 24;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xd6dce8, size: 0.055, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(dust);

  // beam
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xeaf8ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const beamGlowMat = new THREE.MeshBasicMaterial({ color: 0x6fd0ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const beamCore = new THREE.Mesh(beamGeo, beamCoreMat);
  const beamGlow = new THREE.Mesh(beamGeo, beamGlowMat);
  beamCore.visible = false; beamGlow.visible = false;
  beamCore.frustumCulled = false; beamGlow.frustumCulled = false;
  scene.add(beamCore, beamGlow);
  const beam = { active: false, core: beamCore, glow: beamGlow, coreMat: beamCoreMat, glowMat: beamGlowMat };
  const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3(), _mid = new THREE.Vector3();
  const BEAM_STYLES = {
    laser: { core: 0xeaf8ff, glow: 0x6fd0ff, rCore: 0.024, rGlow: 0.09 },
    plasma: { core: 0xffd6ff, glow: 0xff3bff, rCore: 0.036, rGlow: 0.14 },
    cyan: { core: 0xbff4ff, glow: 0x35b8ff, rCore: 0.026, rGlow: 0.095 },
    orange: { core: 0xffd27a, glow: 0xff8a2a, rCore: 0.024, rGlow: 0.09 },
  };
  const setBeam = (active, from, to, style = 'laser') => {
    beam.active = active;
    beamCore.visible = active; beamGlow.visible = active;
    if (!active) return;
    const st = BEAM_STYLES[style] || BEAM_STYLES.laser;
    beam.style = st;
    beamCoreMat.color.setHex(st.core);
    beamGlowMat.color.setHex(st.glow);
    _dir.subVectors(to, from);
    const len = _dir.length();
    if (len < 0.01) { beamCore.visible = false; beamGlow.visible = false; return; }
    _mid.addVectors(from, to).multiplyScalar(0.5);
    _dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(_up, _dir);
    for (const [m, r] of [[beamCore, st.rCore], [beamGlow, st.rGlow]]) {
      m.position.copy(_mid);
      m.quaternion.copy(q);
      m.scale.set(r, len, r);
    }
  };

  // impact sprite + light
  const impact = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xa8e6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  impact.visible = false;
  scene.add(impact);
  const impactLight = new THREE.PointLight(0x9fd8ff, 0, 8, 1.8);
  scene.add(impactLight);
  const IMPACT_COLORS = {
    laser: [0xa8e6ff, 0x6fd8ff],
    plasma: [0xff8ae6, 0xff4ad8],
    orange: [0xffc46a, 0xffa040],
    cyan: [0x8fe6ff, 0x6fd8ff],
  };
  const setImpact = (active, pos, style = 'laser') => {
    impact.visible = active;
    impactLight.intensity = active ? 10 : 0;
    if (!active) return;
    const cols = IMPACT_COLORS[style] || IMPACT_COLORS.laser;
    impact.position.copy(pos);
    impact.scale.setScalar(0.55 + Math.random() * 0.3);
    impact.material.color.setHex(cols[0]);
    impactLight.color.setHex(cols[1]);
    impactLight.position.copy(pos);
  };

  // Mining target: a flat ring that matches the dig circle exactly (teal-white
  // core at 0.88 R, orange rim at 1.0 R) plus a glowing bore column that runs
  // from the hit point up the hole along the normal. In a shaft the column
  // shows how deep the bore already is, and pulse rings travel up it.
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

  // shockwave ring for melee hits and explosions
  const shockMat = new THREE.MeshBasicMaterial({
    map: regTex(T.ring.shock), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide, toneMapped: false, fog: false,
  });
  const shockMesh = new THREE.Mesh(ringGeo, shockMat);
  shockMesh.visible = false; shockMesh.renderOrder = 7; shockMesh.frustumCulled = false;
  scene.add(shockMesh);

  const Z_AXIS = new THREE.Vector3(0, 0, 1), Y_AXIS = new THREE.Vector3(0, 1, 0);
  const RING_SPAN = 1.15; // quad half-size = ring radius * RING_SPAN (see makeMiningRing)
  const ring = {
    active: false, t: 0, fade: 0, appear: 0, pulse: 0, pulseMax: 0.28, radius: 1.2, targetRadius: 1.2,
    point: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0),
    boreLen: 0, boreCur: 0,
    shockPoint: new THREE.Vector3(), shockNormal: new THREE.Vector3(0, 1, 0), shockRadius: 1.2,
    showShock: false, shockT: 0, shockDur: 0.36,
  };
  const _ringQ = new THREE.Quaternion(), _ringN = new THREE.Vector3(), _boreQ = new THREE.Quaternion(), _boreOrigin = new THREE.Vector3();
  const measureBore = (point, normal) => {
    // Depth of the current hole along the digging axis: how far a ray from the
    // hit point straight up the bore travels before it leaves the untouched
    // rock surface, or reaches rock again across the cavity (capped).
    let d = Infinity;
    _boreOrigin.copy(point).addScaledVector(normal, 0.12);
    const hit = terrain.raycast(_boreOrigin, normal, 7.5);
    if (hit) d = hit.dist + 0.12;
    const ox = point.x - AST_CENTER.x, oy = point.y - AST_CENTER.y, oz = point.z - AST_CENTER.z;
    for (let t = 0.2; t < 7.5 && t < d; t += 0.08) {
      const px = ox + normal.x * t, py = oy + normal.y * t, pz = oz + normal.z * t;
      const pr = Math.hypot(px, py, pz) || 1;
      if (pr >= terrain.origRadius(px / pr, py / pr, pz / pr)) { d = t; break; }
    }
    return d > 0.35 && d < Infinity ? Math.min(5.0, d) : 0;
  };
  const setMiningRing = (active, point, radius = 1.2) => {
    if (active && point) {
      ring.point.copy(point);
      terrain.surfaceNormalAt(point, ring.normal);
      ring.targetRadius = radius;
      ring.boreLen = measureBore(ring.point, ring.normal);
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
    ring.pulse = dur; ring.pulseMax = dur;
    ring.shockPoint.copy(point);
    ring.shockNormal.copy(ring.normal);
    ring.shockRadius = radius;
    ring.showShock = true; ring.shockT = 0; ring.shockDur = 0.36;
  };

  // sparks pool
  const SPARK_N = 140;
  const sparkPos = new Float32Array(SPARK_N * 3);
  const sparkCol = new Float32Array(SPARK_N * 3);
  const sparkVel = new Float32Array(SPARK_N * 3);
  const sparkLife = new Float32Array(SPARK_N);
  for (let i = 0; i < SPARK_N; i++) sparkPos[i * 3 + 1] = -999;
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  let sparkCursor = 0;
  const _c = new THREE.Color();
  const _n0 = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _ax = new THREE.Vector3();
  // Debris always bursts out of the rock along the local surface normal (the
  // mining ring normal when given), so it works on every side of the asteroid
  // and at the bottom of a shaft just as well as on the top.
  const normalBasis = (pos, normal) => {
    if (normal && normal.lengthSq() > 1e-4) _n0.copy(normal).normalize();
    else _n0.copy(pos).sub(AST_CENTER).normalize();
    _ax.set(0, 1, 0); if (Math.abs(_n0.y) > 0.9) _ax.set(1, 0, 0);
    _t1.crossVectors(_n0, _ax).normalize();
    _t2.crossVectors(_n0, _t1).normalize();
  };
  const spawnSparks = (pos, colorHex, count = 8, speed = 3.2, normal = null) => {
    _c.setHex(colorHex);
    normalBasis(pos, normal);
    for (let k = 0; k < count; k++) {
      const i = sparkCursor;
      sparkCursor = (sparkCursor + 1) % SPARK_N;
      sparkPos[i * 3] = pos.x + _n0.x * 0.06; sparkPos[i * 3 + 1] = pos.y + _n0.y * 0.06; sparkPos[i * 3 + 2] = pos.z + _n0.z * 0.06;
      const a = Math.random() * Math.PI * 2;
      const out = speed * (0.55 + Math.random() * 0.95);
      const tan = speed * (0.15 + Math.random() * 0.55);
      const cx = Math.cos(a) * tan, cy = Math.sin(a) * tan;
      sparkVel[i * 3] = _n0.x * out + _t1.x * cx + _t2.x * cy;
      sparkVel[i * 3 + 1] = _n0.y * out + _t1.y * cx + _t2.y * cy;
      sparkVel[i * 3 + 2] = _n0.z * out + _t1.z * cx + _t2.z * cy;
      sparkCol[i * 3] = _c.r; sparkCol[i * 3 + 1] = _c.g; sparkCol[i * 3 + 2] = _c.b;
      sparkLife[i] = 0.35 + Math.random() * 0.5;
    }
  };

  // rock chunk pool
  const chunkGeo = new THREE.DodecahedronGeometry(0.17, 0);
  const chunks = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(chunkGeo, new THREE.MeshStandardMaterial({ color: 0x8d8880, roughness: 0.92 }));
    m.visible = false; m.castShadow = true;
    scene.add(m);
    chunks.push({ mesh: m, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, max: 1 });
  }
  let chunkCursor = 0;
  const spawnChunks = (pos, colorHex, count = 6, speed = 1, normal = null) => {
    normalBasis(pos, normal);
    for (let k = 0; k < count; k++) {
      const c = chunks[chunkCursor];
      chunkCursor = (chunkCursor + 1) % chunks.length;
      c.mesh.visible = true;
      c.mesh.position.copy(pos).addScaledVector(_n0, 0.16);
      c.mesh.material.color.setHex(colorHex);
      c.mesh.scale.setScalar((0.55 + Math.random() * 1.0) * (0.8 + speed * 0.35));
      const out = (1.2 + Math.random() * 2.6) * speed;
      const a = Math.random() * Math.PI * 2, tan = (Math.random() - 0.5) * 3.2 * speed;
      c.vel.set(
        _n0.x * out + _t1.x * Math.cos(a) * tan + _t2.x * Math.sin(a) * tan,
        _n0.y * out + _t1.y * Math.cos(a) * tan + _t2.y * Math.sin(a) * tan,
        _n0.z * out + _t1.z * Math.cos(a) * tan + _t2.z * Math.sin(a) * tan,
      );
      c.spin.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.life = 0; c.max = 1.2 + Math.random() * 0.6;
    }
  };

  // -------------------------------------------------------------------------
  // Explosions (flash sprites + light)
  // -------------------------------------------------------------------------
  // dust puffs (soft sprites that bloom out of the broken rock)
  const dustPuffs = [];
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xb5aea3, transparent: true, opacity: 0, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    dustPuffs.push({ sprite: s, life: 0, max: 0.8, base: 1, vel: new THREE.Vector3() });
  }
  let dustCursor = 0;
  const spawnDust = (pos, count = 2, colorHex = 0xb5aea3, normal = null) => {
    normalBasis(pos, normal);
    for (let k = 0; k < count; k++) {
      const d = dustPuffs[dustCursor];
      dustCursor = (dustCursor + 1) % dustPuffs.length;
      d.sprite.visible = true;
      d.sprite.position.copy(pos).addScaledVector(_n0, 0.28 + Math.random() * 0.5);
      d.sprite.position.addScaledVector(_t1, (Math.random() - 0.5) * 0.7).addScaledVector(_t2, (Math.random() - 0.5) * 0.7);
      const a = Math.random() * Math.PI * 2, side = 0.25 + Math.random() * 0.4;
      d.vel.copy(_n0).multiplyScalar(0.55 + Math.random() * 0.75).addScaledVector(_t1, Math.cos(a) * side).addScaledVector(_t2, Math.sin(a) * side);
      d.sprite.material.color.setHex(colorHex);
      d.sprite.material.opacity = 0.5;
      d.life = 0; d.max = 0.65 + Math.random() * 0.45; d.base = 0.9 + Math.random() * 0.7;
      d.sprite.scale.setScalar(d.base);
    }
  };

  const flashes = [];
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xffa040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    flashes.push({ sprite: s, life: 0, max: 0.45, base: 2 });
  }
  let flashCursor = 0;
  const boomLight = new THREE.PointLight(0xffb060, 0, 30, 1.6);
  scene.add(boomLight);

  const explode = (pos, radius = 1.5, color = 0xffa040, chunkCount = 6) => {
    const f = flashes[flashCursor];
    flashCursor = (flashCursor + 1) % flashes.length;
    f.sprite.visible = true;
    f.sprite.position.copy(pos);
    f.sprite.position.y += 0.25;
    f.life = 0; f.max = 0.42; f.base = radius * 2.4;
    f.sprite.material.color.setHex(color);
    f.sprite.material.opacity = 0.95;
    f.sprite.scale.setScalar(radius * 0.9);
    spawnSparks(pos, color, 24, 8 + radius * 1.5);
    spawnChunks(pos, 0x8d8880, chunkCount, 1.2 + radius * 0.35);
    spawnDust(pos, Math.min(4, 1 + Math.ceil(radius)), 0xb5aea3);
    boomLight.position.copy(pos);
    boomLight.position.y += 1.2;
    boomLight.color.setHex(color);
    boomLight.intensity = 55;
    audio.explode();
  };

  // -------------------------------------------------------------------------
  // Missiles (Raketenschwarm) + ship gun tracers
  // -------------------------------------------------------------------------
  const missileBody = new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.4, metalness: 0.4 });
  const missileTip = new THREE.MeshStandardMaterial({ color: 0xff7a2a, roughness: 0.4, metalness: 0.3, emissive: 0x7a2a00, emissiveIntensity: 0.8 });
  const missiles = [];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.34, 8), missileBody);
    body.rotation.x = Math.PI / 2; g.add(body);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), missileTip);
    tip.rotation.x = Math.PI / 2; tip.position.z = -0.24; g.add(tip);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xffa040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(0.55, 0.55, 1); glow.position.z = 0.24; g.add(glow);
    g.visible = false;
    scene.add(g);
    missiles.push({ group: g, active: false, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, dur: 0.3, arc: 0.6, onHit: null });
  }
  let missileCursor = 0;
  const _mp = new THREE.Vector3(), _md = new THREE.Vector3();
  const launchMissile = (from, to, onHit) => {
    const m = missiles[missileCursor];
    missileCursor = (missileCursor + 1) % missiles.length;
    m.active = true;
    m.from.copy(from); m.to.copy(to);
    m.t = 0;
    m.dur = clamp(from.distanceTo(to) / 36, 0.18, 0.55);
    m.arc = 0.5 + Math.random() * 0.9;
    m.onHit = onHit;
    m.group.visible = true;
    m.group.position.copy(from);
  };

  const shots = [];
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xfff0b0, toneMapped: false, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    shots.push({ mesh, mat, active: false, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, dur: 0.2, kind: 'kanone', radius: 1.5, onHit: null, arc: 0, len: 1.4, rail: false });
  }
  let shotCursor = 0;
  const SHOT_STYLE = {
    kanone: { color: 0xfff2b8, thick: 0.085, len: 1.6, speed: 90, arc: 0.25 },
    raketen: { color: 0xffa040, thick: 0.16, len: 2.1, speed: 46, arc: 0.9 },
    railgun: { color: 0x9fe8ff, thick: 0.07, len: 1, speed: 340, arc: 0, rail: true },
  };
  const fireShipShot = (kind, from, target, radius, onHit) => {
    const st = SHOT_STYLE[kind] || SHOT_STYLE.kanone;
    const s = shots[shotCursor];
    shotCursor = (shotCursor + 1) % shots.length;
    s.active = true;
    s.kind = kind;
    s.from.copy(from); s.to.copy(target);
    s.t = 0;
    const dist = s.from.distanceTo(s.to);
    s.dur = clamp(dist / st.speed, 0.06, 0.7);
    s.radius = radius;
    s.onHit = onHit;
    s.arc = st.arc;
    s.rail = !!st.rail;
    s.len = st.len;
    s.mat.color.setHex(st.color);
    s.mat.opacity = 0.95;
    s.mesh.visible = true;
    s.mesh.scale.set(st.thick, st.thick, s.rail ? dist : st.len);
    if (s.rail) {
      s.mesh.position.copy(s.from).add(s.to).multiplyScalar(0.5);
      s.mesh.lookAt(s.to);
    } else {
      s.mesh.position.copy(s.from);
      s.mesh.lookAt(s.to);
    }
  };

  // -------------------------------------------------------------------------
  // Digging helpers
  // -------------------------------------------------------------------------
  const _hitPoint = new THREE.Vector3();
  const raycastTerrain = (origin, dir, far) => {
    let blockDist = far;
    for (const b of colliders) {
      const t = b.kind === 'sphere' ? raySphere(origin, dir, b) : rayBox(origin, dir, b);
      if (t !== null && t < blockDist) blockDist = t;
    }
    const hit = terrain.raycast(origin, dir, Math.min(far, blockDist));
    if (!hit) return null;
    if (hit.dist >= blockDist - 0.01) return null;
    _hitPoint.set(hit.x, hit.y, hit.z);
    const tc = terrain.topCoords(_hitPoint);
    if (tc && terrain.isProtected(tc.x, tc.z)) return null;
    const vein = terrain.oreAtPoint(_hitPoint);
    return { point: _hitPoint.clone(), vein };
  };

  const dig = (point, dt, power, radius) => terrain.dig(point, dt, power, radius);
  const groundPointTop = (x, z) => terrain.topWorld(x, z, terrain.heightAt(x, z));

  // -------------------------------------------------------------------------
  // Update + quality
  // -------------------------------------------------------------------------
  let elapsed = 0;

  const update = (dt, t, playerPos, mode) => {
    elapsed = t;
    terrain.update(dt, t);
    station.update(dt, t, mode);
    if (playerPos) {
      sun.target.position.set(playerPos.x, playerPos.y, playerPos.z);
      sun.position.set(playerPos.x + 48, playerPos.y + 64, playerPos.z + 44);
      dust.position.set(playerPos.x, playerPos.y - 2, playerPos.z);
    }
    // Earth (surface + clouds) + nebula drift
    earthRig.surface.rotation.y += dt * 0.012;
    if (earthRig.clouds) earthRig.clouds.rotation.y += dt * 0.018;
    nebula.rotation.y += dt * 0.0012;
    // lander beacons + rings
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
    lander.beaconMat.emissiveIntensity = 1.1 + pulse * 2.6;
    lander.hatchRingMat.opacity = 0.45 + pulse * 0.35;
    for (const ring of lander.hatchRings) ring.rotation.z = t * 0.6;
    lander.light.intensity = 24 + Math.sin(t * 5.3) * 2;
    // dust drift
    if (dust.visible) {
      const dp = dustGeo.attributes.position;
      for (let i = 0; i < dustCount; i++) {
        let y = dp.getY(i) + dt * 0.12;
        if (y > 12) y = 0.5;
        dp.setY(i, y);
        dp.setX(i, dp.getX(i) + Math.sin(t * 0.3 + i) * dt * 0.1);
      }
      dp.needsUpdate = true;
    }
    // sparks (pulled toward the asteroid centre)
    let sparkDirty = false;
    for (let i = 0; i < SPARK_N; i++) {
      if (sparkLife[i] > 0) {
        sparkLife[i] -= dt;
        const gx = sparkPos[i * 3] - AST_CENTER.x, gy = sparkPos[i * 3 + 1] - AST_CENTER.y, gz = sparkPos[i * 3 + 2] - AST_CENTER.z;
        const gl = Math.hypot(gx, gy, gz) || 1;
        const gk = (6 * dt) / gl;
        sparkVel[i * 3] -= gx * gk; sparkVel[i * 3 + 1] -= gy * gk; sparkVel[i * 3 + 2] -= gz * gk;
        sparkPos[i * 3] += sparkVel[i * 3] * dt;
        sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
        sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
        if (sparkLife[i] <= 0) sparkPos[i * 3 + 1] = -999;
        sparkDirty = true;
      }
    }
    if (sparkDirty) sparkGeo.attributes.position.needsUpdate = true;
    // chunks (pulled toward the asteroid centre)
    for (const c of chunks) {
      if (!c.mesh.visible) continue;
      c.life += dt;
      const gx = c.mesh.position.x - AST_CENTER.x, gy = c.mesh.position.y - AST_CENTER.y, gz = c.mesh.position.z - AST_CENTER.z;
      const gl = Math.hypot(gx, gy, gz) || 1;
      const gk = (5.5 * dt) / gl;
      c.vel.x -= gx * gk; c.vel.y -= gy * gk; c.vel.z -= gz * gk;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.spin.x * dt; c.mesh.rotation.y += c.spin.y * dt; c.mesh.rotation.z += c.spin.z * dt;
      if (c.life > c.max) c.mesh.visible = false;
    }
    // beam flicker
    if (beam.active && beam.style) {
      const f = 0.84 + Math.random() * 0.32;
      beamGlow.scale.x = beamGlow.scale.z = beam.style.rGlow * f;
      beamCore.scale.x = beamCore.scale.z = beam.style.rCore * (0.8 + Math.random() * 0.5);
    }
    // mining target ring (steady size that matches the dug circle)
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
      ringFill.material.opacity = (0.46 + 0.14 * beat) * k;
      ringOuter.rotation.z = Math.sin(ring.t * 1.3) * 0.22;
      ringInner.rotation.z = Math.sin(ring.t * 0.85) * 0.12;
      ringFill.rotation.z = 0;
    } else if (ringGroup.visible) {
      ringGroup.visible = false;
    }
    // bore column inside a shaft: scrolls upward and carries pulse rings
    {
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
    }
    // shockwave ring (melee hits, explosions)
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
    // dust puffs (drift out of the hole along the surface normal)
    for (const d of dustPuffs) {
      if (!d.sprite.visible) continue;
      d.life += dt;
      const k2 = d.life / d.max;
      if (k2 >= 1) { d.sprite.visible = false; continue; }
      d.sprite.position.addScaledVector(d.vel, dt);
      d.vel.multiplyScalar(Math.max(0, 1 - dt * 2.2));
      d.sprite.material.opacity = (1 - k2) * (1 - k2) * 0.5;
      d.sprite.scale.setScalar(d.base * (1 + k2 * 1.9));
    }
    // explosion flashes
    for (const f of flashes) {
      if (!f.sprite.visible) continue;
      f.life += dt;
      const s = f.life / f.max;
      if (s >= 1) { f.sprite.visible = false; continue; }
      f.sprite.material.opacity = (1 - s) * (1 - s) * 0.95;
      f.sprite.scale.setScalar(f.base * (0.45 + s * 1.15));
    }
    if (boomLight.intensity > 0) boomLight.intensity = Math.max(0, boomLight.intensity - dt * 240);
    // missiles
    for (const m of missiles) {
      if (!m.active) continue;
      m.t += dt;
      const s = Math.min(1, m.t / m.dur);
      _mp.lerpVectors(m.from, m.to, s);
      _mp.y += Math.sin(Math.PI * s) * m.arc * 0.5;
      _md.copy(_mp).sub(m.group.position);
      if (_md.lengthSq() > 1e-6) m.group.lookAt(_mp); // body points +z; cone tip is at -z -> flip below
      m.group.rotation.y += Math.PI;
      m.group.position.copy(_mp);
      if (s >= 1) {
        m.active = false;
        m.group.visible = false;
        const cb = m.onHit; m.onHit = null;
        if (cb) cb(m.to);
      }
    }
    // ship shots
    for (const s of shots) {
      if (!s.active) continue;
      s.t += dt;
      const k = Math.min(1, s.t / s.dur);
      if (s.rail) {
        s.mat.opacity = 0.95 * (1 - k);
        if (k >= 1) s.mesh.visible = false;
      } else {
        _mp.lerpVectors(s.from, s.to, k);
        _mp.y += Math.sin(Math.PI * k) * s.arc * 0.5;
        s.mesh.position.copy(_mp);
        if (k >= 0.99) s.mesh.visible = false;
      }
      if (k >= 1) {
        s.active = false;
        explode(s.to, s.radius, s.kind === 'railgun' ? 0x9fe8ff : s.kind === 'raketen' ? 0xff9a40 : 0xffc46a, s.kind === 'kanone' ? 4 : 7);
        const cb = s.onHit; s.onHit = null;
        if (cb) cb(s.to, s.kind);
      }
    }
  };

  const setQuality = (settings) => {
    const q = settings.quality;
    const aniso = [2, 4, 8, 16][q] || 8;
    for (const t of textureList) { t.anisotropy = aniso; t.needsUpdate = true; }
    dust.visible = q >= 1;
    brightStars.visible = q >= 1;
    stars.geometry.setDrawRange(0, [1200, 2000, 3200, 3200][q] || 3200);
    const size = q >= 3 ? 4096 : q >= 2 ? 2048 : q >= 1 ? 1024 : 512;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    sun.castShadow = q >= 1;
  };

  const stationMuzzle = (kind, index) => station.muzzleAt(kind, index);

  return {
    scene, sun, hemi, stars, dust, earth, nebula, lander, station, terrain, colliders, veins: terrain.veins,
    markerGroup, boulderGroup, rockMat, earthPos: EARTH_POS, miningNormal: ring.normal,
    center: AST_CENTER, radius: ASTEROID_R,
    groundPointTop, heightAt: terrain.heightAt, topCoords: terrain.topCoords, topWorld: terrain.topWorld,
    radiusAt: terrain.radiusAt, surfaceRadius: terrain.surfaceRadius,
    raycastTerrain, dig, nearestVein: terrain.nearestVein,
    shipTarget: terrain.shipTarget,
    serializeTerrain: terrain.serialize, restoreTerrain: terrain.restore, resetTerrain: terrain.reset,
    setBeam, setImpact, setMiningRing, pulseMiningRing, spawnSparks, spawnChunks, spawnDust, explode, launchMissile, fireShipShot, stationMuzzle,
    update, setQuality,
    oreTypes: ORE_TYPES,
    get elapsed() { return elapsed; },
  };
}
