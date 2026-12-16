import * as THREE from 'three';
import { buildStationAndRocket } from './world-station.js';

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

export const AST_TYPES = {
  eisen: { key: 'eisen', name: 'Gesteinsasteroid', tint: 0xdccbb8, hardness: 1.0, hp: 42, loot: [['eisen', 0.72], ['titan', 0.28]], weight: 30, color: 0xc9b59c, metal: 0.08 },
  titan: { key: 'titan', name: 'Titanasteroid', tint: 0xb6d2e4, hardness: 1.25, hp: 52, loot: [['titan', 0.7], ['eisen', 0.3]], weight: 28, color: 0x7fb7c9, metal: 0.35 },
  gold: { key: 'gold', name: 'Goldasteroid', tint: 0xe9cb8c, hardness: 1.5, hp: 62, loot: [['gold', 0.55], ['eisen', 0.45]], weight: 20, color: 0xf4b41a, metal: 0.3 },
  kryo: { key: 'kryo', name: 'Kryoasteroid', tint: 0xffffff, hardness: 1.7, hp: 70, loot: [['kryo', 0.6], ['titan', 0.4]], weight: 14, color: 0x7fe3ff, metal: 0.1 },
  iridium: { key: 'iridium', name: 'Iridiumasteroid', tint: 0xd2c2f0, hardness: 2.0, hp: 82, loot: [['iridium', 0.5], ['titan', 0.5]], weight: 8, color: 0xd9c2ff, metal: 0.5 },
};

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

export function createWorld(renderer, T) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070912);
  scene.fog = new THREE.FogExp2(0x1a1322, 0.0068);

  const colliders = [];
  const targets = [];
  const asteroids = [];
  const crystals = [];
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
  // Terrain
  // -------------------------------------------------------------------------
  const groundGeo = new THREE.PlaneGeometry(260, 260, 170, 170);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, terrainHeight(gp.getX(i), gp.getZ(i)));
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    map: cloneTex(T.ground.map, 22, 22),
    normalMap: cloneTex(T.ground.normalMap, 22, 22),
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughness: 0.94, metalness: 0.02,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  scene.add(ground);

  // Distant rock spires
  const spireMat = new THREE.MeshStandardMaterial({ map: cloneTex(T.rock.map, 2, 2), normalMap: cloneTex(T.rock.normalMap, 2, 2), color: 0x8f7a6a, roughness: 0.95 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rnd() * 0.25;
    const r = 82 + rnd() * 26;
    const h = 9 + rnd() * 20;
    const geo = new THREE.ConeGeometry(7 + rnd() * 9, h, 7, 3);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      pos.setX(k, pos.getX(k) * (0.8 + rnd() * 0.4));
      pos.setZ(k, pos.getZ(k) * (0.8 + rnd() * 0.4));
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, spireMat);
    m.position.set(Math.cos(a) * r, h / 2 - 1.5, Math.sin(a) * r - 8);
    m.rotation.y = rnd() * 6;
    scene.add(m);
  }

  const { beaconGlow, beaconMat, mascot, rocket, rocketBeaconGlow, rocketBeaconMat, rocketMarker, station, termMarker } = buildStationAndRocket({ T, FLOOR_Y, PAD, ROCKET_POINT, addCollider, cloneTex, regTex, scene, terrainHeight });
  // -------------------------------------------------------------------------
  // Asteroids + surface crystals + boulders
  // -------------------------------------------------------------------------
  const rockMatCache = {};
  const getRockMat = (type) => {
    if (rockMatCache[type.key]) return rockMatCache[type.key];
    let mat;
    if (type.key === 'kryo') {
      mat = new THREE.MeshStandardMaterial({
        map: cloneTex(T.rockCrystal.map, 2, 2), normalMap: cloneTex(T.rockCrystal.normalMap, 2, 2),
        emissiveMap: cloneTex(T.rockCrystal.emissiveMap, 2, 2), emissive: 0x7fe3ff, emissiveIntensity: 1.15,
        roughness: 0.72, metalness: 0.2,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        map: cloneTex(T.rock.map, 2, 2), normalMap: cloneTex(T.rock.normalMap, 2, 2),
        normalScale: new THREE.Vector2(1.5, 1.5), color: type.tint, roughness: 0.86, metalness: type.metal,
      });
    }
    rockMatCache[type.key] = mat;
    return mat;
  };
  const goldNuggetMat = new THREE.MeshStandardMaterial({ color: 0xf5b51f, roughness: 0.28, metalness: 0.85, emissive: 0x6b4200, emissiveIntensity: 0.55 });
  const iridCrystalMat = new THREE.MeshStandardMaterial({ color: 0xcbb4ff, roughness: 0.25, metalness: 0.3, emissive: 0x7a4fff, emissiveIntensity: 1.1 });
  const kryoCrystalMat = new THREE.MeshStandardMaterial({ color: 0x7fdcf8, roughness: 0.2, metalness: 0.2, emissive: 0x2fb4f0, emissiveIntensity: 1.05 });

  const pickType = () => {
    const total = Object.values(AST_TYPES).reduce((s, t) => s + t.weight, 0);
    let r = rnd() * total;
    for (const t of Object.values(AST_TYPES)) { r -= t.weight; if (r <= 0) return t; }
    return AST_TYPES.eisen;
  };

  const makeRockGeo = (radius, seed) => {
    const geo = new THREE.IcosahedronGeometry(radius, 3);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = v.clone().normalize();
      const d = 1
        + 0.16 * Math.sin(n.x * 3.1 + seed) * Math.sin(n.y * 2.7 + seed * 1.7)
        + 0.1 * Math.sin(n.z * 4.3 + seed * 0.6)
        + 0.07 * Math.sin((n.x + n.y + n.z) * 6.1 + seed * 2.3);
      v.multiplyScalar(d);
      v.y *= 0.88;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const validAsteroidPos = (minDistFromCenter = 11) => {
    for (let tries = 0; tries < 40; tries++) {
      const x = (rnd() * 2 - 1) * 36;
      const z = -3 + rnd() * 42;
      if (Math.abs(x) < 5.5 && z < 3) continue;
      if (Math.hypot(x - PAD.x, z - PAD.z) < 8) continue;
      if (Math.hypot(x, z + 12) < minDistFromCenter) continue;
      let ok = true;
      for (const a of asteroids) if (a.active && Math.hypot(a.basePos.x - x, a.basePos.z - z) < 5.2) { ok = false; break; }
      if (ok) return { x, z };
    }
    return { x: (rnd() * 2 - 1) * 30, z: 10 + rnd() * 24 };
  };

  const makeAsteroid = (type, radius, x, y, z) => {
    const seed = rnd() * 20;
    const geo = makeRockGeo(radius, seed);
    const mesh = new THREE.Mesh(geo, getRockMat(type));
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.position.set(x, y, z);
    mesh.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
    scene.add(mesh);
    // embedded ore details
    if (type.key === 'gold' || type.key === 'iridium' || type.key === 'kryo') {
      const mat = type.key === 'gold' ? goldNuggetMat : type.key === 'iridium' ? iridCrystalMat : kryoCrystalMat;
      const count = type.key === 'gold' ? 6 : 5;
      for (let i = 0; i < count; i++) {
        const dir = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
        const g = type.key === 'gold'
          ? new THREE.DodecahedronGeometry(0.1 + rnd() * 0.1, 0)
          : new THREE.OctahedronGeometry(0.1 + rnd() * 0.12, 0);
        const nug = new THREE.Mesh(g, mat);
        nug.position.copy(dir).multiplyScalar(radius * 0.86);
        nug.scale.set(1, 1.5, 1);
        nug.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
        nug.castShadow = true;
        mesh.add(nug);
      }
    }
    const hpMax = type.hp * radius;
    const target = {
      kind: 'asteroid', type, mesh, radius, hp: hpMax, hpMax,
      name: type.name, active: true, respawnAt: 0,
      basePos: new THREE.Vector3(x, y, z), phase: rnd() * 6.28, rotSpeed: (rnd() - 0.5) * 0.24,
      bobAmp: 0.18 + rnd() * 0.2,
    };
    mesh.userData.target = target;
    targets.push(mesh);
    asteroids.push(target);
    return target;
  };

  // three starter asteroids close to the station exit so the first haul is quick
  const starters = [
    [AST_TYPES.eisen, 1.25, -5.4, 3.3, -3.4],
    [AST_TYPES.titan, 1.35, 5.9, 3.8, -2.4],
    [AST_TYPES.gold, 1.15, 0.9, 4.4, 2.4],
  ];
  for (const [type, radius, x, y, z] of starters) makeAsteroid(type, radius, x, y, z);
  for (let i = 0; i < 15; i++) {
    const type = pickType();
    const radius = 0.95 + rnd() * 1.65;
    const p = validAsteroidPos();
    const y = 2.4 + Math.pow(rnd(), 1.35) * 11.5 + radius * 0.4;
    makeAsteroid(type, radius, p.x, y, p.z);
  }

  // surface crystal clusters
  const makeCrystalCluster = (kind, x, z) => {
    const group = new THREE.Group();
    const baseY = terrainHeight(x, z);
    group.position.set(x, baseY, z);
    const mat = kind === 'kryo' ? kryoCrystalMat : goldNuggetMat;
    const n = 3 + Math.floor(rnd() * 3);
    const meshes = [];
    for (let i = 0; i < n; i++) {
      const h = 0.55 + rnd() * 0.85;
      const r = 0.13 + rnd() * 0.12;
      const geo = new THREE.ConeGeometry(r, h, 5);
      const m = new THREE.Mesh(geo, mat);
      const a = rnd() * Math.PI * 2;
      const d = i === 0 ? 0 : 0.18 + rnd() * 0.3;
      m.position.set(Math.cos(a) * d, h * 0.42, Math.sin(a) * d);
      m.rotation.set((rnd() - 0.5) * 0.7, rnd() * 3, (rnd() - 0.5) * 0.7);
      m.castShadow = true;
      group.add(m);
      meshes.push(m);
    }
    // base rock
    const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), getRockMat(AST_TYPES.eisen));
    base.scale.set(1.2, 0.5, 1.1);
    base.position.y = 0.08;
    base.castShadow = true; base.receiveShadow = true;
    group.add(base);
    scene.add(group);
    const target = {
      kind: 'crystal', crystalKind: kind, group, meshes, hp: 34, hpMax: 34,
      name: kind === 'kryo' ? 'Kryoader' : 'Goldader', active: true, respawnAt: 0,
      pos: new THREE.Vector3(x, baseY + 0.5, z),
      loot: kind === 'kryo' ? { kryo: 2, titan: 1 } : { gold: 2, eisen: 1 },
    };
    for (const m of meshes) { m.userData.target = target; targets.push(m); }
    crystals.push(target);
  };
  const crystalSpots = [];
  for (let i = 0; i < 18; i++) {
    for (let tries = 0; tries < 30; tries++) {
      const a = rnd() * Math.PI * 2;
      const r = 11 + rnd() * 34;
      const x = Math.cos(a) * r + 1, z = Math.sin(a) * r + 6;
      if (Math.abs(x) < 7 && z < -3) continue;
      if (Math.hypot(x - PAD.x, z - PAD.z) < 6.5) continue;
      if (Math.hypot(x, z + 12) < 9) continue;
      if (crystalSpots.some((s) => Math.hypot(s.x - x, s.z - z) < 4)) continue;
      crystalSpots.push({ x, z });
      makeCrystalCluster(i % 2 === 0 ? 'kryo' : 'gold', x, z);
      break;
    }
  }

  // decorative boulders
  for (let i = 0; i < 22; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 15 + rnd() * 46;
    const x = Math.cos(a) * r, z = Math.sin(a) * r + 4;
    if (Math.abs(x) < 8 && z < -2) continue;
    if (Math.hypot(x - PAD.x, z - PAD.z) < 7) continue;
    const rad = 0.6 + rnd() * 1.5;
    const m = new THREE.Mesh(makeRockGeo(rad, rnd() * 20), getRockMat(AST_TYPES.eisen));
    m.position.set(x, terrainHeight(x, z) + rad * 0.35, z);
    m.rotation.set(rnd() * 3, rnd() * 6, rnd() * 3);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }

  // -------------------------------------------------------------------------
  // Dust, beam, sparks, chunks
  // -------------------------------------------------------------------------
  const dustCount = 520;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rnd() * 2 - 1) * 42;
    dustPos[i * 3 + 1] = 0.5 + rnd() * 16;
    dustPos[i * 3 + 2] = -18 + rnd() * 52;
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
  // Target helpers
  // -------------------------------------------------------------------------
  const raycast = (raycaster, far) => {
    raycaster.far = far;
    const hits = raycaster.intersectObjects(targets, false);
    for (const h of hits) {
      const t = h.object.userData.target;
      if (t && t.active) return { hit: h, target: t };
    }
    return null;
  };

  const breakTarget = (target) => {
    target.active = false;
    target.respawnAt = elapsed + 20 + Math.random() * 12;
    let loot = {};
    let pos = new THREE.Vector3();
    if (target.kind === 'asteroid') {
      target.mesh.visible = false;
      pos.copy(target.mesh.position);
      const count = Math.max(2, Math.round(2.6 + target.radius * 1.9));
      const [p, s] = target.type.loot;
      const primary = Math.max(1, Math.round(count * p[1]));
      loot[p[0]] = primary;
      if (count - primary > 0) loot[s[0]] = count - primary;
      spawnChunks(pos, target.type.tint, 7);
      spawnSparks(pos, target.type.color, 26, 5.5);
    } else {
      target.group.visible = false;
      pos.copy(target.pos);
      loot = { ...target.loot };
      spawnChunks(pos, target.crystalKind === 'kryo' ? 0x7fe3ff : 0xf5b51f, 5);
      spawnSparks(pos, target.crystalKind === 'kryo' ? 0x7fe3ff : 0xffc233, 18, 4.2);
    }
    return { loot, name: target.name, pos };
  };

  // -------------------------------------------------------------------------
  // Update + quality
  // -------------------------------------------------------------------------
  let elapsed = 0;

  const update = (dt, t, playerPos, mode) => {
    elapsed = t;
    // asteroids
    for (const a of asteroids) {
      if (a.active) {
        a.mesh.position.y = a.basePos.y + Math.sin(t * 0.55 + a.phase) * a.bobAmp;
        a.mesh.rotation.y += a.rotSpeed * dt;
        a.mesh.rotation.x += a.rotSpeed * 0.35 * dt;
      } else if (t >= a.respawnAt) {
        // respawn away from the player
        for (let tries = 0; tries < 30; tries++) {
          const p = validAsteroidPos();
          const y = 2.6 + Math.pow(Math.random(), 1.3) * 11;
          if (playerPos && Math.hypot(p.x - playerPos.x, p.z - playerPos.z) < 12) continue;
          a.basePos.set(p.x, y, p.z);
          a.mesh.position.copy(a.basePos);
          a.hp = a.hpMax;
          a.active = true;
          a.mesh.visible = true;
          break;
        }
      }
    }
    // crystals
    for (const c of crystals) {
      if (c.active) {
        c.group.rotation.y += dt * 0.08;
      } else if (t >= c.respawnAt) {
        c.hp = c.hpMax; c.active = true; c.group.visible = true;
      }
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
    kryoCrystalMat.emissiveIntensity = 1.25 + Math.sin(t * 2.2) * 0.35;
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
    scene, sun, hemi, stars, dust, planet, station, rocket, mascot,
    colliders, targets, asteroids, crystals,
    raycast, breakTarget, setBeam, setImpact, spawnSparks, spawnChunks, update, setQuality,
    get elapsed() { return elapsed; },
  };
}
