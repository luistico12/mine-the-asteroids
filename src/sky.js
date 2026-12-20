import * as THREE from 'three';
import { buildEarth } from './atmosphere.js';
import { createStarField, createNebulaDome, makeNebulaTexture } from './space-fx.js';
import { earthDayParams, ASTEROID_CENTER, ORBIT_START_THETA } from './orbit.js';
import { IMPACT_DAYS } from './data.js';

export const EARTH_POS = new THREE.Vector3(-230, 210, 560);
export const UP = new THREE.Vector3(0, 1, 0);
const SUN_DIR = new THREE.Vector3(0.46, 0.44, 0.77).normalize();

// Sky: colourful shader stars, layered nebulae, the 3D Earth model and sun.
export function buildSky({ scene, T, regTex }) {
  const stars = createStarField({ count: 8600, radius: 470, seed: 99, sizeMin: 1.0, sizeMax: 3.0, bandBias: 0.36 });
  const bright = createStarField({ count: 520, radius: 455, seed: 4711, sizeMin: 2.4, sizeMax: 5.2, bright: 0.45, bandBias: 0.3 });
  scene.add(stars.points, bright.points);

  const nebula = createNebulaDome({ map: regTex(T.nebula.map), radius: 505, rotation: [0.18, 2.1, 0.32], boost: 0.3, tint: 0x4fd8ff });
  const nebA = createNebulaDome({ map: makeNebulaTexture(2027, 0), radius: 500, rotation: [0.2, 1.15, 0.3], additive: true, opacity: 0.6, boost: 0.35, tint: 0xff5ec8 });
  const nebB = createNebulaDome({ map: makeNebulaTexture(9127, 1), radius: 495, rotation: [-0.35, 4.1, 2.2], additive: true, opacity: 0.4, boost: 0.3, tint: 0x36e0ff });
  scene.add(nebula.mesh, nebA.mesh, nebB.mesh);

  const earthRig = buildEarth({ T, radius: 34, glowMap: regTex(T.glow.map), halo: 3.0, segments: 96, emissive: 0.46, sunDir: SUN_DIR.toArray() });
  earthRig.group.position.copy(EARTH_POS);
  earthRig.group.rotation.set(0.22, 2.4, -0.12);
  earthRig.surface.rotation.y = -1.2;
  scene.add(earthRig.group);
  const earth = earthRig.group;
  // Earth circles the asteroid on its own orbit: its base position turns
  // around the asteroid's vertical axis as the station's orbit phase grows.
  let orbitTheta = ORBIT_START_THETA, dayNow = 1, approaching = true, daysNow = IMPACT_DAYS;
  const _rel = new THREE.Vector3();
  const applyEarth = () => {
    const p = earthDayParams(dayNow, approaching, daysNow);
    _rel.copy(EARTH_POS).sub(ASTEROID_CENTER);
    const d = orbitTheta - ORBIT_START_THETA;
    const c = Math.cos(d), s = Math.sin(d);
    const rx = _rel.x * c + _rel.z * s;
    const rz = -_rel.x * s + _rel.z * c;
    earth.position.set(
      ASTEROID_CENTER.x + rx * p.dist,
      ASTEROID_CENTER.y + _rel.y * p.dist,
      ASTEROID_CENTER.z + rz * p.dist,
    );
    earth.scale.setScalar(p.scale);
  };
  applyEarth();

  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.sun.map), color: 0xfff0cc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sunSprite.position.set(170, 140, 200);
  sunSprite.scale.set(128, 128, 1);
  scene.add(sunSprite);

  return {
    stars, bright, nebula, nebs: [nebA, nebB], earthRig, earth, sunSprite,
    update(dt, t) {
      stars.update(t); bright.update(t);
      nebula.update(t); nebA.update(t); nebB.update(t);
      nebula.mesh.rotation.y += dt * 0.0012; nebA.mesh.rotation.y -= dt * 0.0016; nebB.mesh.rotation.y += dt * 0.001;
    },
    setEarthDay(day, approach = true, days) {
      dayNow = day;
      approaching = approach !== false;
      if (days) daysNow = days;
      applyEarth();
    },
    setEarthOrbit(theta) {
      orbitTheta = theta;
      applyEarth();
    },
    setPixelRatio(pr) { stars.setPixelRatio(pr); bright.setPixelRatio(pr); },
    setQuality(q) {
      const k = q <= 0 ? 0 : q === 1 ? 1 : 2;
      stars.setCount(k === 0 ? 3200 : k === 1 ? 6200 : 8600);
      bright.setCount(k === 0 ? 140 : k === 1 ? 340 : 520);
      nebA.mesh.visible = k > 0; nebB.mesh.visible = k === 2;
    },
  };
}
