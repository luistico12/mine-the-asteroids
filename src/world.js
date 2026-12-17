import * as THREE from 'three';
import { buildLander, LANDER_POS } from './lander.js';
import { createTerrain, ORE_TYPES, AST_CENTER, ASTEROID_R, dirFromTop, topWorld } from './terrain.js';
import { buildStation } from './station.js';
import { buildAtmosphere } from './atmosphere.js';
import { audio } from './audio.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------------------
// Local height of the asteroid surface above the sphere around the lander:
// rolling rock, impact craters and a flat pad for the lander. The curvature
// of the asteroid itself comes from the spherical mapping in terrain.js.
// ---------------------------------------------------------------------------
const CRATERS = [
  { x: 7.5, z: 9.5, r: 5.4, d: 1.9 },
  { x: -9.5, z: 4.0, r: 4.0, d: 1.35 },
  { x: 2.0, z: 19.0, r: 4.4, d: 1.4 },
  { x: -5.0, z: 13.5, r: 2.6, d: 0.8 },
  { x: 13.0, z: 1.5, r: 3.0, d: 0.95 },
  { x: -13.0, z: -1.5, r: 3.2, d: 1.0 },
  { x: 9.0, z: -4.0, r: 2.2, d: 0.6 },
];

export function terrainHeight(x, z) {
  let h = 0.48 * Math.sin(x * 0.19 + 0.5) * Math.cos(z * 0.17)
    + 0.3 * Math.sin(x * 0.41 + 1.3) * Math.sin(z * 0.33 + 0.4)
    + 0.15 * Math.sin(x * 0.85) * Math.cos(z * 0.79 + 2.0);
  for (const c of CRATERS) {
    const dx = x - c.x, dz = z - c.z;
    const dr = Math.hypot(dx, dz) / c.r;
    if (dr < 1.6) {
      const bowl = dr < 1 ? -c.d * Math.pow(1 - dr * dr, 1.4) : 0;
      const rim = c.d * 0.36 * Math.exp(-Math.pow((dr - 1.02) / 0.2, 2));
      h += bowl + rim;
    }
  }
  h += 1.5 * Math.exp(-(Math.pow(x - 15, 2) + Math.pow(z - 14, 2)) / 34)
    + 1.2 * Math.exp(-(Math.pow(x + 15, 2) + Math.pow(z - 15, 2)) / 30);
  const drL = Math.hypot(x - LANDER_POS.x, z - LANDER_POS.z);
  h *= smoothstep(5.0, 11.5, drL);
  return h;
}

const raySphere = (o, d, s) => {
  const ox = o.x - s.x, oy = o.y - s.y, oz = o.z - s.z;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const c = ox * ox + oy * oy + oz * oz - s.r * s.r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : null;
};

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const rayBox = (o, d, b) => {
  let tmin = 0, tmax = Infinity, t1, t2, tt;
  if (Math.abs(d.x) < 1e-8) { if (o.x < b.minX || o.x > b.maxX) return null; }
  else {
    t1 = (b.minX - o.x) / d.x; t2 = (b.maxX - o.x) / d.x;
    if (t1 > t2) { tt = t1; t1 = t2; t2 = tt; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (Math.abs(d.y) < 1e-8) { if (o.y < b.minY || o.y > b.maxY) return null; }
  else {
    t1 = (b.minY - o.y) / d.y; t2 = (b.maxY - o.y) / d.y;
    if (t1 > t2) { tt = t1; t1 = t2; t2 = tt; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (Math.abs(d.z) < 1e-8) { if (o.z < b.minZ || o.z > b.maxZ) return null; }
  else {
    t1 = (b.minZ - o.z) / d.z; t2 = (b.maxZ - o.z) / d.z;
    if (t1 > t2) { tt = t1; t1 = t2; t2 = tt; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return tmin;
};

const EARTH_POS = new THREE.Vector3(-230, 210, 560);
const UP = new THREE.Vector3(0, 1, 0);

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
  const sr = makeRng(99);
  const starGeo = new THREE.BufferGeometry();
  const starCount = 3200;
  const sp = new Float32Array(starCount * 3);
  const sc = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = sr() * Math.PI * 2;
    const phi = Math.acos(1 - sr() * 1.3);
    const r = 430;
    sp[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    sp[i * 3 + 1] = Math.cos(phi) * r * 0.9 + 20;
    sp[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    const warm = sr();
    const b = 0.6 + sr() * 0.4;
    sc[i * 3] = b * (warm > 0.72 ? 1 : 0.82);
    sc[i * 3 + 1] = b * 0.92;
    sc[i * 3 + 2] = b * (warm > 0.72 ? 0.8 : 1);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const starMat = new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  const brightGeo = new THREE.BufferGeometry();
  const bCount = 120;
  const bp = new Float32Array(bCount * 3);
  for (let i = 0; i < bCount; i++) {
    const theta = sr() * Math.PI * 2;
    const phi = Math.acos(1 - sr() * 1.15);
    const r = 420;
    bp[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    bp[i * 3 + 1] = Math.cos(phi) * r * 0.9 + 20;
    bp[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  brightGeo.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  const brightStars = new THREE.Points(brightGeo, new THREE.PointsMaterial({ size: 3.4, sizeAttenuation: false, color: 0xfff2dc, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  brightStars.frustumCulled = false;
  scene.add(brightStars);

  const nebula = new THREE.Mesh(
    new THREE.SphereGeometry(400, 48, 24),
    new THREE.MeshBasicMaterial({ map: regTex(T.nebula.map), side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })
  );
  nebula.rotation.set(0.18, 2.1, 0.32);
  scene.add(nebula);

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(30, 64, 40),
    new THREE.MeshStandardMaterial({
      map: regTex(T.earth.map), roughness: 0.92, metalness: 0.0,
      emissive: 0x0c2244, emissiveIntensity: 0.42, fog: false,
      emissiveMap: regTex(T.earth.map),
    })
  );
  earth.position.copy(EARTH_POS);
  earth.rotation.set(0.18, 2.4, 0.05);
  scene.add(earth);
  const earthAir = buildAtmosphere(30, 0x58a8ff);
  earthAir.position.copy(EARTH_POS);
  scene.add(earthAir);
  const earthHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0x4f8fff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  earthHalo.position.copy(EARTH_POS);
  earthHalo.scale.set(96, 96, 1);
  scene.add(earthHalo);

  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.sun.map), color: 0xfff0cc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sunSprite.position.set(170, 140, 200);
  sunSprite.scale.set(120, 120, 1);
  scene.add(sunSprite);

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
  const terrain = createTerrain({ T, cloneTex, scene, terrainHeight });

  // -------------------------------------------------------------------------
  // Boulders
  // -------------------------------------------------------------------------
  const rockMat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.rock.map, 1.5, 1.5), normalMap: cloneTex(T.rock.normalMap, 1.5, 1.5),
    color: 0xb6b0a6, roughness: 0.95, metalness: 0.02,
  });
  const boulderGeos = [];
  for (let v = 0; v < 5; v++) {
    const g = new THREE.DodecahedronGeometry(1, 1);
    const p = g.attributes.position;
    const rr = makeRng(900 + v * 31);
    for (let i = 0; i < p.count; i++) {
      const k = 0.78 + rr() * 0.44;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.86, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    boulderGeos.push(g);
  }
  const placeBoulderAt = (pos, normal, size, collide) => {
    const geo = boulderGeos[Math.floor(rnd() * boulderGeos.length)];
    const m = new THREE.Mesh(geo, rockMat);
    m.position.copy(pos).addScaledVector(normal, size * 0.22);
    m.quaternion.setFromUnitVectors(UP, normal);
    m.rotateY(rnd() * 6.28);
    m.scale.set(size, size * (0.75 + rnd() * 0.3), size);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    if (collide && size >= 0.8) {
      addSphereCollider(pos.x + normal.x * size * 0.3, pos.y + normal.y * size * 0.3, pos.z + normal.z * size * 0.3, size * 0.7);
    }
  };
  const nearSpot = (x, z, px, pz, d) => Math.hypot(x - px, z - pz) < d;
  // small and medium boulders in the field around the lander
  for (let i = 0; i < 110; i++) {
    const a = rnd() * Math.PI * 2, d = 7 + Math.sqrt(rnd()) * 24;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (nearSpot(x, z, LANDER_POS.x, LANDER_POS.z, 8)) continue;
    if (nearSpot(x, z, 0, 1.5, 4.5)) continue;
    const size = 0.22 + Math.pow(rnd(), 1.8) * 0.95;
    const n = dirFromTop(x, z).clone();
    placeBoulderAt(topWorld(x, z, terrainHeight(x, z)), n, size, true);
  }
  // boulders all around the rest of the asteroid
  for (let i = 0; i < 130; i++) {
    const a = rnd() * Math.PI * 2, y = rnd() * 1.7 - 0.85;
    const rr = Math.sqrt(Math.max(0, 1 - y * y));
    const n = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
    const surfP = new THREE.Vector3().copy(AST_CENTER).addScaledVector(n, terrain.surfaceRadius(n.x, n.y, n.z));
    const tc = terrain.topCoords(surfP);
    if (tc && (nearSpot(tc.x, tc.z, LANDER_POS.x, LANDER_POS.z, 9) || nearSpot(tc.x, tc.z, 0, 1.5, 5))) continue;
    const size = 0.3 + Math.pow(rnd(), 1.7) * 1.9;
    placeBoulderAt(surfP, n, size, true);
  }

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

  // mining target ring: teal-white inner ring + soft fill + orange outer rim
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
  const ringFill = makeRingLayer(T.ring.fill, 3, 0.6);
  const ringOuter = makeRingLayer(T.ring.outer, 4, 0.85);
  const ringInner = makeRingLayer(T.ring.inner, 5, 0.95);
  scene.add(ringGroup);
  const Z_AXIS = new THREE.Vector3(0, 0, 1);
  const ring = {
    active: false, t: 0, fade: 0, pulse: 0, pulseMax: 0.28, radius: 1.2, targetRadius: 1.2,
    point: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0),
  };
  const _ringQ = new THREE.Quaternion(), _ringN = new THREE.Vector3();
  const setMiningRing = (active, point, radius = 1.2) => {
    if (active && point) {
      ring.point.copy(point);
      terrain.surfaceNormalAt(point, ring.normal);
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
    ring.radius = radius; ring.targetRadius = radius;
    ring.pulse = dur; ring.pulseMax = dur;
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
  const spawnSparks = (pos, colorHex, count = 8, speed = 3.2) => {
    _c.setHex(colorHex);
    for (let k = 0; k < count; k++) {
      const i = sparkCursor;
      sparkCursor = (sparkCursor + 1) % SPARK_N;
      sparkPos[i * 3] = pos.x; sparkPos[i * 3 + 1] = pos.y + 0.05; sparkPos[i * 3 + 2] = pos.z;
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * 0.5;
      const s = speed * (0.35 + Math.random() * 0.85);
      sparkVel[i * 3] = Math.cos(a) * Math.cos(b) * s;
      sparkVel[i * 3 + 1] = Math.abs(Math.sin(b)) * s + 1.4;
      sparkVel[i * 3 + 2] = Math.sin(a) * Math.cos(b) * s;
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
  const spawnChunks = (pos, colorHex, count = 6, speed = 1) => {
    for (let k = 0; k < count; k++) {
      const c = chunks[chunkCursor];
      chunkCursor = (chunkCursor + 1) % chunks.length;
      c.mesh.visible = true;
      c.mesh.position.copy(pos);
      c.mesh.material.color.setHex(colorHex);
      c.mesh.scale.setScalar((0.55 + Math.random() * 1.0) * (0.8 + speed * 0.35));
      c.vel.set((Math.random() - 0.5) * 4.5 * speed, 1.4 + Math.random() * 3.4 * speed, (Math.random() - 0.5) * 4.5 * speed);
      c.spin.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.life = 0; c.max = 1.2 + Math.random() * 0.6;
    }
  };

  // -------------------------------------------------------------------------
  // Explosions (flash sprites + light)
  // -------------------------------------------------------------------------
  // dust puffs (soft sprites that bloom out of the broken rock)
  const dustPuffs = [];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xb5aea3, transparent: true, opacity: 0, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    dustPuffs.push({ sprite: s, life: 0, max: 0.8, base: 1 });
  }
  let dustCursor = 0;
  const spawnDust = (pos, count = 2, colorHex = 0xb5aea3) => {
    for (let k = 0; k < count; k++) {
      const d = dustPuffs[dustCursor];
      dustCursor = (dustCursor + 1) % dustPuffs.length;
      d.sprite.visible = true;
      d.sprite.position.copy(pos);
      d.sprite.position.x += (Math.random() - 0.5) * 0.9;
      d.sprite.position.y += (Math.random() - 0.5) * 0.9;
      d.sprite.position.z += (Math.random() - 0.5) * 0.9;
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
    // Earth + nebula drift
    earth.rotation.y += dt * 0.0035;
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
    // mining target ring
    if (ring.pulse > 0) ring.pulse = Math.max(0, ring.pulse - dt);
    const ringOn = ring.active || ring.pulse > 0;
    ring.fade += ((ringOn ? 1 : 0) - ring.fade) * (1 - Math.exp(-(ringOn ? 24 : 9) * dt));
    if (ring.fade > 0.01) {
      ring.t += dt;
      ring.radius += (ring.targetRadius - ring.radius) * (1 - Math.exp(-18 * dt));
      ringGroup.visible = true;
      _ringN.copy(ring.normal);
      _ringQ.setFromUnitVectors(Z_AXIS, _ringN);
      ringGroup.quaternion.copy(_ringQ);
      ringGroup.position.copy(ring.point).addScaledVector(_ringN, 0.12);
      const pulse = 0.88 + 0.12 * Math.sin(ring.t * 9.0);
      const burst = ring.pulse > 0 ? 1 + 0.3 * (1 - ring.pulse / Math.max(0.01, ring.pulseMax)) : 1;
      ringGroup.scale.setScalar(ring.radius * 2.6 * pulse * burst);
      const k = ring.fade;
      ringInner.material.opacity = 0.95 * k * (0.82 + 0.18 * Math.sin(ring.t * 12.0));
      ringOuter.material.opacity = 0.95 * k * (0.8 + 0.2 * Math.sin(ring.t * 7.3 + 1.1));
      ringFill.material.opacity = 0.62 * k;
      ringInner.rotation.z = ring.t * 0.55;
      ringOuter.rotation.z = -ring.t * 0.35;
      ringFill.rotation.z = ring.t * 0.2;
    } else if (ringGroup.visible) {
      ringGroup.visible = false;
    }
    // dust puffs
    for (const d of dustPuffs) {
      if (!d.sprite.visible) continue;
      d.life += dt;
      const k2 = d.life / d.max;
      if (k2 >= 1) { d.sprite.visible = false; continue; }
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
