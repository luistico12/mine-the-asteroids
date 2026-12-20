import * as THREE from 'three';
import { buildLander } from './lander.js';
import { createTerrain, ORE_TYPES, AST_CENTER, ASTEROID_R, LANDER } from './terrain.js';
import { buildStation } from './station.js';
import { terrainHeight, raySphere, rayBox, makeRng } from './world-util.js';
import { buildSky, EARTH_POS } from './sky.js';
import { audio } from './audio.js';
import { createWorldFx } from './world-fx.js';
import { makeSpaceEnvTexture } from './space-fx.js';

export { terrainHeight };

export function createWorld(renderer, T, K = null) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03040a);
  scene.fog = new THREE.FogExp2(0x06070e, 0.0028);

  const colliders = [];
  const textureList = [];
  const rnd = makeRng(20371216);

  const addCollider = (cx, cy, cz, w, h, d, extra = null) => {
    colliders.push({ kind: 'box', minX: cx - w / 2, maxX: cx + w / 2, minY: cy - h / 2, maxY: cy + h / 2, minZ: cz - d / 2, maxZ: cz + d / 2, ...(extra || {}) });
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

  // PBR environment: teal / magenta nebula, warm sun key and cool space fill
  // so metal hulls, tools and ore glints get real reflections.
  scene.environment = makeSpaceEnvTexture();
  scene.environmentIntensity = 0.42;

  // -------------------------------------------------------------------------
  // Sky: colourful stars, layered nebulae, 3D Earth, sun
  // -------------------------------------------------------------------------
  const sky = buildSky({ scene, T, regTex });
  const { earthRig, earth } = sky;

  const hemi = new THREE.HemisphereLight(0xa8bcff, 0x4a4038, 0.66);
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
  sun.shadow.intensity = 0.82;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0x6280ff, 0.42);
  fill.position.set(-40, 30, -60);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0x7fe0ff, 0.26);
  rim.position.set(-30, -20, 70);
  scene.add(rim);

  // -------------------------------------------------------------------------
  // Spherical, diggable asteroid (six face grids)
  // -------------------------------------------------------------------------
  const markerGroup = new THREE.Group();
  markerGroup.name = 'oreMarkers';
  scene.add(markerGroup);
  const terrain = createTerrain({ T, cloneTex, scene, terrainHeight, fxGroup: markerGroup });

  // -------------------------------------------------------------------------
  // No loose boulders on the surface: the asteroid stays clean for digging.
  // Empty group kept for callers that still reference it.
  // -------------------------------------------------------------------------
  const boulderGroup = new THREE.Group();
  boulderGroup.name = 'boulders';
  scene.add(boulderGroup);
  const rockMat = null;
  const lander = buildLander({ regTex, scene, addCollider, platform: true });
  const station = buildStation({ scene, T, earthPos: earth.position, K });

  // -------------------------------------------------------------------------
  // Dust motes drifting around the miner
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

  // Mining ring, beam, sparks, dust, explosions, missiles, ship shots
  const fx = createWorldFx({ scene, T, regTex, terrain, audio });

  // -------------------------------------------------------------------------
  // Digging helpers
  // -------------------------------------------------------------------------
  const _hitPoint = new THREE.Vector3();
  // Solid slab of the landing platform (same box as its player collider).
  const PLATFORM_BOX = {
    minX: LANDER.x - LANDER.platformHalf, maxX: LANDER.x + LANDER.platformHalf,
    minY: LANDER.platformHover + LANDER.platformTop - LANDER.platformThick, maxY: LANDER.platformHover + LANDER.platformTop,
    minZ: LANDER.z - LANDER.platformHalf, maxZ: LANDER.z + LANDER.platformHalf,
  };
  const raycastTerrain = (origin, dir, far) => {
    let blockDist = far;
    for (const b of colliders) {
      if (b.digThrough) continue; // landing platform is handled below
      const t = b.kind === 'sphere' ? raySphere(origin, dir, b) : rayBox(origin, dir, b);
      if (t !== null && t < blockDist) blockDist = t;
    }
    const hit = terrain.raycast(origin, dir, Math.min(far, blockDist));
    if (!hit) return null;
    if (hit.dist >= blockDist - 0.01) return null;
    // The platform slab blocks the view of the rock behind it. A ray that
    // passes under the slab can still mine the rock below it from the side.
    const tPlat = rayBox(origin, dir, PLATFORM_BOX);
    if (tPlat !== null && tPlat < hit.dist - 0.01) return null;
    _hitPoint.set(hit.x, hit.y, hit.z);
    const vein = terrain.oreAtPoint(_hitPoint);
    return { point: _hitPoint.clone(), vein };
  };

  // Terrain edits change what the sun shadow map has to show: refresh it on the
  // next frame, even while the miner stands still.
  const dig = (point, radius, maxLen) => {
    const res = terrain.dig(point, radius, maxLen);
    if (res.dugM3 > 0) renderer.shadowMap.needsUpdate = true;
    return res;
  };
  const digGun = (point, radius, maxLen) => {
    const res = terrain.digGun(point, radius, maxLen);
    if (res.dugM3 > 0) renderer.shadowMap.needsUpdate = true;
    return res;
  };
  const groundPointTop = (x, z) => terrain.topWorld(x, z, terrain.heightAt(x, z));

  // -------------------------------------------------------------------------
  // Update + quality
  // -------------------------------------------------------------------------
  let elapsed = 0;
  let shadowTimer = 0;
  const SHADOW_REFRESH = 0.2; // seconds between shadow updates while nothing moves

  const update = (dt, t, playerPos, mode) => {
    elapsed = t;
    terrain.update(dt, t);
    station.update(dt, t, mode);
    sky.setEarthOrbit(station.state.theta);
    let shadowMoved = false;
    if (playerPos) {
      // The sun follows the miner: its shadow camera only moves with the
      // player, not with the view direction.
      shadowMoved = sun.target.position.distanceToSquared(playerPos) > 1e-4;
      if (shadowMoved) {
        sun.target.position.set(playerPos.x, playerPos.y, playerPos.z);
        sun.position.set(playerPos.x + 48, playerPos.y + 64, playerPos.z + 44);
      }
      dust.position.set(playerPos.x, playerPos.y - 2, playerPos.z);
    }
    // Shadow map on demand: every frame while the player moves (the sun
    // shifts), otherwise only a few times a second so the orbiting station,
    // rockets and pulses still cast fresh shadows. Looking around no longer
    // pays for a full extra render pass of the asteroid.
    shadowTimer += dt;
    if (shadowMoved || shadowTimer >= SHADOW_REFRESH) {
      shadowTimer = 0;
      renderer.shadowMap.needsUpdate = true;
    }
    // Earth (surface + clouds) + sky drift
    earthRig.surface.rotation.y += dt * 0.012;
    if (earthRig.clouds) earthRig.clouds.rotation.y += dt * 0.018;
    sky.update(dt, t);
    fx.update(dt, t);
    // lander beacons + rings
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
    lander.beaconMat.emissiveIntensity = 1.1 + pulse * 2.6;
    lander.hatchRingMat.opacity = 0.45 + pulse * 0.35;
    for (const ring of lander.hatchRings) ring.rotation.z = t * 0.6;
    lander.light.intensity = 24 + Math.sin(t * 5.3) * 2;
    if (lander.hoverMat) lander.hoverMat.opacity = 0.42 + 0.2 * pulse;
    if (lander.hoverLight) lander.hoverLight.intensity = 16 + pulse * 12;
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
  };

  const setQuality = (settings) => {
    const q = settings.quality;
    const aniso = [2, 4, 8, 16][q] || 8;
    for (const t of textureList) { t.anisotropy = aniso; t.needsUpdate = true; }
    dust.visible = q >= 1;
    sky.setQuality(q);
    const size = q >= 3 ? 4096 : q >= 2 ? 2048 : q >= 1 ? 1024 : 512;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    sun.castShadow = q >= 1;
    renderer.shadowMap.needsUpdate = true;
  };

  const stationMuzzle = (kind, index) => station.muzzleAt(kind, index);

  return {
    scene, sun, hemi, earth, lander, station, terrain, colliders, veins: terrain.veins, fx,
    markerGroup, boulderGroup, rockMat, earthPos: earth.position, miningNormal: fx.miningNormal,
    center: AST_CENTER, radius: ASTEROID_R,
    groundPointTop, heightAt: terrain.heightAt, topCoords: terrain.topCoords, topWorld: terrain.topWorld,
    radiusAt: terrain.radiusAt, ceilingAt: terrain.ceilingAt, surfaceRadius: terrain.surfaceRadius,
    raycastTerrain, dig, nearestVein: terrain.nearestVein,
    shipTarget: terrain.shipTarget,
    digGun,
    serializeTerrain: terrain.serialize,
    restoreTerrain: (data) => { const ok = terrain.restore(data); renderer.shadowMap.needsUpdate = true; return ok; },
    resetTerrain: () => { terrain.reset(); renderer.shadowMap.needsUpdate = true; },
    setBeam: fx.setBeam, setImpact: fx.setImpact, setMiningRing: fx.setMiningRing, pulseMiningRing: fx.pulseMiningRing,
    spawnSparks: fx.spawnSparks, spawnDust: fx.spawnDust, explode: fx.explode, launchMissile: fx.launchMissile, fireShipShot: fx.fireShipShot,
    stationMuzzle, update, setQuality,
    setEarthDay(day, approaching = true, days) { sky.setEarthDay(day, approaching, days); },
    oreTypes: ORE_TYPES,
    get elapsed() { return elapsed; },
  };
}
