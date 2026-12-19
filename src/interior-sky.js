import * as THREE from 'three';
import { buildEarth } from './atmosphere.js';
import { createStarField, createNebulaDome, createRingedPlanet, makeNebulaTexture } from './space-fx.js';
import { earthDayParams } from './orbit.js';

// Space panorama seen through the station windows: layered colourful nebulae,
// shader star fields, sun glow, a ringed gas giant and Earth. Earth drifts as
// NA-1 orbits the asteroid and grows a little closer every day.
export const EARTH_BASE = new THREE.Vector3(-298, 43, -470);
export const EARTH_DRIFT_X = 68, EARTH_DRIFT_Y = 21;
export const EARTH_RADIUS = 54;

export function buildInteriorSky(S) {
  const { T, scene } = S;
  const domes = [];
  if (T && T.nebula && T.nebula.map) {
    domes.push(createNebulaDome({ map: T.nebula.map, radius: 880, rotation: [0.18, 2.1, 0.32], boost: 0.3, tint: 0x4fd8ff }));
  }
  domes.push(createNebulaDome({ map: makeNebulaTexture(2027, 0), radius: 870, rotation: [0.22, 1.05, 0.3], additive: true, opacity: 0.6, boost: 0.35, tint: 0xff5ec8 }));
  domes.push(createNebulaDome({ map: makeNebulaTexture(9127, 2), radius: 860, rotation: [-0.3, 3.9, 2.1], additive: true, opacity: 0.4, boost: 0.3, tint: 0x36e0ff }));
  for (const d of domes) scene.add(d.mesh);

  const stars = createStarField({ count: 6200, radius: 640, seed: 4711, yScale: 1, yOff: 0, sizeMin: 1.3, sizeMax: 3.8, bandBias: 0.3 });
  const bright = createStarField({ count: 420, radius: 630, seed: 8123, yScale: 1, yOff: 0, sizeMin: 2.8, sizeMax: 6.0, bright: 0.4, bandBias: 0.25 });
  scene.add(stars.points, bright.points);

  let sun = null;
  if (T && T.sun && T.sun.map) {
    sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.sun.map, color: 0xfff0cc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sun.position.set(540, 175, -110);
    sun.scale.set(180, 180, 1);
    scene.add(sun);
  }

  const planet = createRingedPlanet({ radius: 20, position: [268, 74, -610], tilt: [0.5, 0.4, 0.2], spin: 0.016, sunDir: [0.86, 0.14, 0.49] });
  scene.add(planet.group);

  let earth = null;
  if (T && T.earth && T.earth.map) {
    earth = buildEarth({ T, radius: EARTH_RADIUS, glowMap: T.glow && T.glow.map ? T.glow.map : null, halo: 2.4, segments: 72, emissive: 0.5, sunDir: [0.86, 0.14, 0.49] });
    earth.group.position.copy(EARTH_BASE);
    earth.surface.rotation.set(0.2, 2.35, 0.04);
    if (earth.clouds) earth.clouds.rotation.y = 0.5;
    scene.add(earth.group);
  }

  return {
    domes, stars, bright, sun, planet, earth,
    update(dt, t) {
      for (const d of domes) d.update(t);
      stars.update(t); bright.update(t);
      planet.update(dt, t);
    },
    setPixelRatio(pr) { stars.setPixelRatio(pr); bright.setPixelRatio(pr); },
  };
}

// Position + scale of Earth for a given orbit phase and mission day.
export function placeInteriorEarth(earth, drift, day, outPos) {
  if (!earth) return 1;
  const p = earthDayParams(day);
  outPos.set(
    (EARTH_BASE.x + drift.x * EARTH_DRIFT_X) * p.dist,
    (EARTH_BASE.y + drift.y * EARTH_DRIFT_Y) * p.dist,
    EARTH_BASE.z * p.dist,
  );
  earth.group.position.copy(outPos);
  earth.group.scale.setScalar(p.scale);
  return p.scale;
}
