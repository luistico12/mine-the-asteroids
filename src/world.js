import * as THREE from 'three';
import { buildStationAndRocket } from './world-station.js';
import { createTerrain, DIG } from './terrain.js';
import { createRover } from './rover.js';

export const FLOOR_Y = 0.14;
export const STATION = {
  minX: -5.6, maxX: 5.6, minZ: -21.2, maxZ: -12.0,
  innerMinX: -5.22, innerMaxX: 5.22, innerMinZ: -20.8, innerMaxZ: -12.2,
  floorY: FLOOR_Y,
};
export const PAD = { x: 10.6, z: -9.2, r: 4.3, top: 0.26 };
export const SPAWN = { x: 0, y: FLOOR_Y, z: -14.4, yaw: Math.PI };
export const TERMINAL_POINT = new THREE.Vector3(-3.95, FLOOR_Y, -16.6);
export const ROCKET_POINT = new THREE.Vector3(8.0, 0.4, -9.2);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function terrainHeight(x, z) {
  const h = 1.7 * Math.sin(x * 0.045) * Math.cos(z * 0.05)
    + 0.9 * Math.sin(x * 0.11 + 1.3) * Math.sin(z * 0.09 + 0.4)
    + 0.35 * Math.sin(x * 0.23) * Math.cos(z * 0.19);
  const dx = Math.abs(x - 2.5) / 14.5;
  const dz = Math.abs(z + 13.5) / 13.5;
  const d = Math.max(dx, dz);
  return h * smoothstep(0.72, 1.3, d);
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function ringTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 40, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,220,170,0)');
  g.addColorStop(0.45, 'rgba(255,214,160,0.05)');
  g.addColorStop(0.62, 'rgba(255,214,160,0.55)');
  g.addColorStop(0.7, 'rgba(255,236,200,0.15)');
  g.addColorStop(0.78, 'rgba(255,206,150,0.45)');
  g.addColorStop(0.92, 'rgba(255,206,150,0.08)');
  g.addColorStop(1, 'rgba(255,206,150,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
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

export function createWorld(renderer, T) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070912);
  scene.fog = new THREE.FogExp2(0x1a1322, 0.0068);

  const colliders = [];
  const textureList = [];
  const rnd = makeRng(20261216);

  const addCollider = (cx, cy, cz, w, h, d) => {
    colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minY: cy - h / 2, maxY: cy + h / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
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
  // Sky: stars, planet, sun, lights
  // -------------------------------------------------------------------------
  const starGeo = new THREE.BufferGeometry();
  const starCount = 2800;
  const sp = new Float32Array(starCount * 3);
  const sc = new Float32Array(starCount * 3);
  const sr = makeRng(99);
  for (let i = 0; i < starCount; i++) {
    const theta = sr() * Math.PI * 2;
    const phi = Math.acos(1 - sr() * 1.25);
    const r = 430;
    sp[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    sp[i * 3 + 1] = Math.cos(phi) * r * 0.9 + 20;
    sp[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    const warm = sr();
    const b = 0.65 + sr() * 0.35;
    sc[i * 3] = b * (warm > 0.7 ? 1 : 0.82);
    sc[i * 3 + 1] = b * 0.9;
    sc[i * 3 + 2] = b * (warm > 0.7 ? 0.78 : 1);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const starMat = new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  // Big bright stars layer
  const brightGeo = new THREE.BufferGeometry();
  const bCount = 90;
  const bp = new Float32Array(bCount * 3);
  for (let i = 0; i < bCount; i++) {
    const theta = sr() * Math.PI * 2;
    const phi = Math.acos(1 - sr() * 1.1);
    const r = 420;
    bp[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    bp[i * 3 + 1] = Math.cos(phi) * r * 0.9 + 20;
    bp[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  brightGeo.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  const brightStars = new THREE.Points(brightGeo, new THREE.PointsMaterial({ size: 3.4, sizeAttenuation: false, color: 0xfff2dc, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  brightStars.frustumCulled = false;
  scene.add(brightStars);

  // Planet
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(46, 48, 32),
    new THREE.MeshBasicMaterial({ map: regTex(T.planet.map), fog: false })
  );
  planet.position.set(-98, 66, -165);
  planet.rotation.set(0.25, 0.4, 0.32);
  scene.add(planet);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(58, 92, 96),
    new THREE.MeshBasicMaterial({ map: ringTexture(), transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, fog: false })
  );
  ring.position.copy(planet.position);
  ring.rotation.set(1.18, 0.1, 0.42);
  scene.add(ring);

  // Sun sprite
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.sun.map), color: 0xfff0cc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sunSprite.position.set(170, 140, 200);
  sunSprite.scale.set(120, 120, 1);
  scene.add(sunSprite);

  const hemi = new THREE.HemisphereLight(0x9db4ff, 0x8a4a2a, 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe0b4, 2.9);
  sun.position.set(58, 78, 66);
  sun.target.position.set(0, 0, -10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -42; sun.shadow.camera.right = 42;
  sun.shadow.camera.top = 42; sun.shadow.camera.bottom = -42;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 220;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);

  const fill = new THREE.DirectionalLight(0x6f86ff, 0.45);
  fill.position.set(-40, 30, -50);
  scene.add(fill);

  // -------------------------------------------------------------------------
  // Terrain: editable heightfield in the play area + far background strips
  // -------------------------------------------------------------------------
  const terrain = createTerrain({ T, cloneTex, scene, terrainHeight });

  const bgMat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.ground.map, 1, 1),
    normalMap: cloneTex(T.ground.normalMap, 1, 1),
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughness: 0.94, metalness: 0.02,
  });
  const makeStrip = (xa, xb, za, zb, segX, segZ) => {
    const geo = new THREE.PlaneGeometry(xb - xa, zb - za, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    const u = geo.attributes.uv;
    const cx = (xa + xb) / 2, cz = (za + zb) / 2;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + cx, z = p.getZ(i) + cz;
      p.setX(i, x); p.setZ(i, z);
      p.setY(i, terrainHeight(x, z) - 0.12);
      u.setXY(i, x / 11.8, z / 11.8);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, bgMat);
    m.receiveShadow = true;
    scene.add(m);
  };
  makeStrip(-130, 130, -130, DIG.z0, 104, 39);
  makeStrip(-130, 130, DIG.z1, 130, 104, 8);
  makeStrip(-130, DIG.x0, DIG.z0, DIG.z1, 33, 58);
  makeStrip(DIG.x1, 130, DIG.z0, DIG.z1, 33, 58);

  // Distant rock spires (north-east and north-west arcs, away from the dig field)
  const spireMat = new THREE.MeshStandardMaterial({ map: cloneTex(T.rock.map, 2, 2), normalMap: cloneTex(T.rock.normalMap, 2, 2), color: 0x8f7a6a, roughness: 0.95 });
  for (let i = 0; i < 16; i++) {
    const half = i < 8 ? 0 : Math.PI;
    const a = ((i % 8) / 7 - 0.5) * 1.1 + half + (rnd() - 0.5) * 0.12;
    const r = 100 + rnd() * 18;
    const x = Math.cos(a) * r, z = Math.sin(a) * r - 8;
    const h = 9 + rnd() * 20;
    const baseR = 7 + rnd() * 9;
    const geo = new THREE.ConeGeometry(baseR, h, 7, 3);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      pos.setX(k, pos.getX(k) * (0.8 + rnd() * 0.4));
      pos.setZ(k, pos.getZ(k) * (0.8 + rnd() * 0.4));
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, spireMat);
    m.position.set(x, terrainHeight(x, z) + h / 2 - 1.5, z);
    m.rotation.y = rnd() * 6;
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    addCollider(x, terrainHeight(x, z) + h / 2 - 1.5, z, baseR * 1.3, h, baseR * 1.3);
  }

  const { beaconGlow, beaconMat, mascot, rocket, rocketBeaconGlow, rocketBeaconMat, rocketMarker, station, termMarker } = buildStationAndRocket({ T, FLOOR_Y, PAD, ROCKET_POINT, addCollider, cloneTex, regTex, scene, terrainHeight });

  // -------------------------------------------------------------------------
  // Ground height (terrain + station floor + rocket pad) and rover
  // -------------------------------------------------------------------------
  const groundAt = (x, z) => {
    let g = terrain.heightAt(x, z);
    if (x >= -6.3 && x <= 6.3 && z >= -21.9 && z <= -11.3) g = Math.max(g, FLOOR_Y);
    if (Math.hypot(x - PAD.x, z - PAD.z) <= PAD.r) g = Math.max(g, PAD.top);
    return g;
  };

  const rover = createRover({ T, scene, cloneTex, regTex, groundAt, colliders });

  // -------------------------------------------------------------------------
  // Dust, beam, sparks, chunks
  // -------------------------------------------------------------------------
  const dustCount = 620;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rnd() * 2 - 1) * 50;
    dustPos[i * 3 + 1] = 0.5 + rnd() * 16;
    dustPos[i * 3 + 2] = -20 + rnd() * 120;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffd9b0, size: 0.075, transparent: true, opacity: 0.55, depthWrite: false }));
  scene.add(dust);

  // beam
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const beamGlowMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const beamCore = new THREE.Mesh(beamGeo, beamCoreMat);
  const beamGlow = new THREE.Mesh(beamGeo, beamGlowMat);
  beamCore.visible = false; beamGlow.visible = false;
  beamCore.frustumCulled = false; beamGlow.frustumCulled = false;
  scene.add(beamCore, beamGlow);
  const beam = { active: false, core: beamCore, glow: beamGlow, coreMat: beamCoreMat, glowMat: beamGlowMat };
  const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3(), _mid = new THREE.Vector3();

  const setBeam = (active, from, to, color) => {
    beam.active = active;
    beamCore.visible = active; beamGlow.visible = active;
    if (!active) return;
    const isCyan = color === 'cyan';
    beamCoreMat.color.setHex(isCyan ? 0xbff4ff : 0xffd27a);
    beamGlowMat.color.setHex(isCyan ? 0x35b8ff : 0xff8a2a);
    _dir.subVectors(to, from);
    const len = _dir.length();
    if (len < 0.01) { beamCore.visible = false; beamGlow.visible = false; return; }
    _mid.addVectors(from, to).multiplyScalar(0.5);
    _dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(_up, _dir);
    for (const [m, r] of [[beamCore, 0.022], [beamGlow, 0.085]]) {
      m.position.copy(_mid);
      m.quaternion.copy(q);
      m.scale.set(r, len, r);
    }
  };

  // impact sprite + light
  const impact = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xffc46a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  impact.visible = false;
  scene.add(impact);
  const impactLight = new THREE.PointLight(0xffa040, 0, 7, 1.8);
  scene.add(impactLight);
  const setImpact = (active, pos, color) => {
    impact.visible = active;
    impactLight.intensity = active ? 9 : 0;
    if (!active) return;
    impact.position.copy(pos);
    impact.scale.setScalar(0.55 + Math.random() * 0.25);
    impact.material.color.setHex(color === 'cyan' ? 0x8fe6ff : 0xffc46a);
    impactLight.color.setHex(color === 'cyan' ? 0x6fd8ff : 0xffa040);
    impactLight.position.copy(pos);
  };

  // sparks pool
  const SPARK_N = 90;
  const sparkPos = new Float32Array(SPARK_N * 3);
  const sparkCol = new Float32Array(SPARK_N * 3);
  const sparkVel = new Float32Array(SPARK_N * 3);
  const sparkLife = new Float32Array(SPARK_N);
  for (let i = 0; i < SPARK_N; i++) sparkPos[i * 3 + 1] = -999;
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 0.11, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  let sparkCursor = 0;
  const _c = new THREE.Color();
  const spawnSparks = (pos, colorHex, count = 8, speed = 3.2) => {
    _c.setHex(colorHex);
    for (let k = 0; k < count; k++) {
      const i = sparkCursor;
      sparkCursor = (sparkCursor + 1) % SPARK_N;
      sparkPos[i * 3] = pos.x; sparkPos[i * 3 + 1] = pos.y; sparkPos[i * 3 + 2] = pos.z;
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2;
      const s = speed * (0.35 + Math.random() * 0.8);
      sparkVel[i * 3] = Math.cos(a) * Math.cos(b) * s;
      sparkVel[i * 3 + 1] = Math.sin(b) * s + 1.2;
      sparkVel[i * 3 + 2] = Math.sin(a) * Math.cos(b) * s;
      sparkCol[i * 3] = _c.r; sparkCol[i * 3 + 1] = _c.g; sparkCol[i * 3 + 2] = _c.b;
      sparkLife[i] = 0.35 + Math.random() * 0.45;
    }
  };

  // rock chunk pool
  const chunkGeo = new THREE.DodecahedronGeometry(0.16, 0);
  const chunks = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(chunkGeo, new THREE.MeshStandardMaterial({ color: 0x9c8b78, roughness: 0.9 }));
    m.visible = false; m.castShadow = true;
    scene.add(m);
    chunks.push({ mesh: m, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, max: 1 });
  }
  let chunkCursor = 0;
  const spawnChunks = (pos, colorHex, count = 6) => {
    for (let k = 0; k < count; k++) {
      const c = chunks[chunkCursor];
      chunkCursor = (chunkCursor + 1) % chunks.length;
      c.mesh.visible = true;
      c.mesh.position.copy(pos);
      c.mesh.material.color.setHex(colorHex);
      c.mesh.scale.setScalar(0.6 + Math.random() * 0.9);
      c.vel.set((Math.random() - 0.5) * 5, 1.5 + Math.random() * 4, (Math.random() - 0.5) * 5);
      c.spin.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.life = 0; c.max = 1.1 + Math.random() * 0.5;
    }
  };

  // -------------------------------------------------------------------------
  // Digging helpers
  // -------------------------------------------------------------------------
  const _hitPoint = new THREE.Vector3();
  const raycastTerrain = (origin, dir, far) => {
    let blockDist = far;
    for (const b of colliders) {
      const t = rayBox(origin, dir, b);
      if (t !== null && t < blockDist) blockDist = t;
    }
    const hit = terrain.raycast(origin, dir, Math.min(far, blockDist));
    if (!hit) return null;
    if (hit.dist >= blockDist - 0.01) return null;
    if (terrain.isProtected(hit.x, hit.z)) return null;
    const rdx = hit.x - rover.pos.x, rdz = hit.z - rover.pos.z;
    if (rdx * rdx + rdz * rdz < 3.0 * 3.0) return null;
    const vein = terrain.oreAt(hit.x, hit.y, hit.z);
    return { point: _hitPoint.set(hit.x, hit.y, hit.z), vein };
  };

  const dig = (point, dt, power, radius) => terrain.dig(point, dt, power, radius);

  // -------------------------------------------------------------------------
  // Update + quality
  // -------------------------------------------------------------------------
  let elapsed = 0;

  const update = (dt, t, playerPos, mode) => {
    elapsed = t;
    terrain.update(dt, t);
    // keep the sun shadow frustum around the player
    if (playerPos) {
      sun.target.position.set(playerPos.x, 0, playerPos.z);
      sun.position.set(playerPos.x + 58, 78, playerPos.z + 76);
    }
    // pulsing glows
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
    beaconMat.emissiveIntensity = 1.2 + pulse * 2.2;
    beaconGlow.material.opacity = 0.35 + pulse * 0.55;
    rocketBeaconMat.emissiveIntensity = 1.2 + (1 - pulse) * 2.2;
    rocketBeaconGlow.material.opacity = 0.35 + (1 - pulse) * 0.55;
    const mp = 0.5 + 0.5 * Math.sin(t * 3);
    termMarker.material.opacity = 0.35 + mp * 0.45;
    termMarker.scale.setScalar(0.94 + mp * 0.1);
    rocketMarker.material.opacity = 0.35 + (1 - mp) * 0.45;
    rocketMarker.scale.setScalar(0.94 + (1 - mp) * 0.1);
    // planet
    planet.rotation.y += dt * 0.004;
    // dust
    if (dust.visible) {
      const dp = dustGeo.attributes.position;
      for (let i = 0; i < dustCount; i++) {
        let y = dp.getY(i) + dt * 0.18;
        if (y > 17) y = 0.4;
        dp.setY(i, y);
        dp.setX(i, dp.getX(i) + Math.sin(t * 0.3 + i) * dt * 0.12);
      }
      dp.needsUpdate = true;
    }
    // sparks
    let sparkDirty = false;
    for (let i = 0; i < SPARK_N; i++) {
      if (sparkLife[i] > 0) {
        sparkLife[i] -= dt;
        sparkVel[i * 3 + 1] -= 9 * dt;
        sparkPos[i * 3] += sparkVel[i * 3] * dt;
        sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
        sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
        if (sparkLife[i] <= 0) sparkPos[i * 3 + 1] = -999;
        sparkDirty = true;
      }
    }
    if (sparkDirty) sparkGeo.attributes.position.needsUpdate = true;
    // chunks
    for (const c of chunks) {
      if (!c.mesh.visible) continue;
      c.life += dt;
      c.vel.y -= 12 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.spin.x * dt; c.mesh.rotation.y += c.spin.y * dt; c.mesh.rotation.z += c.spin.z * dt;
      if (c.life > c.max) c.mesh.visible = false;
    }
    // beam flicker
    if (beam.active) {
      const f = 0.85 + Math.random() * 0.3;
      beamGlow.scale.x = beamGlow.scale.z = 0.085 * f;
      beamCore.scale.x = beamCore.scale.z = 0.022 * (0.8 + Math.random() * 0.5);
    }
    // mascot idle
    if (mascot.visible) {
      mascot.position.y = terrainHeight(mascot.position.x, mascot.position.z) + Math.sin(t * 1.4) * 0.035;
      mascot.rotation.y = 0.5 + Math.sin(t * 0.5) * 0.1;
    }
  };

  const setQuality = (settings) => {
    const q = settings.quality;
    const aniso = [2, 4, 8, 16][q] || 8;
    for (const t of textureList) { t.anisotropy = aniso; t.needsUpdate = true; }
    dust.visible = q >= 1;
    brightStars.visible = q >= 1;
    stars.geometry.setDrawRange(0, [900, 1700, 2800, 2800][q] || 2800);
    const size = q >= 3 ? 4096 : q >= 2 ? 2048 : q >= 1 ? 1024 : 512;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    sun.castShadow = q >= 1;
  };

  return {
    scene, sun, hemi, stars, dust, planet, station, rocket, mascot, rover, terrain,
    colliders, veins: terrain.veins,
    groundAt, heightAt: terrain.heightAt, raycastTerrain, dig, nearestVein: terrain.nearestVein,
    setBeam, setImpact, spawnSparks, spawnChunks, update, setQuality,
    get elapsed() { return elapsed; },
  };
}
