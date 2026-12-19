import * as THREE from 'three';
import { buildEarth } from './atmosphere.js';
import { makeRng } from './world-util.js';

export const EARTH_POS = new THREE.Vector3(-230, 210, 560);
export const UP = new THREE.Vector3(0, 1, 0);

// Sky: stars, nebula, Earth, sun sprite.
export function buildSky({ scene, T, regTex }) {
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

  const earthRig = buildEarth({ T, radius: 34, glowMap: regTex(T.glow.map), halo: 3.0, segments: 72, emissive: 0.46 });
  earthRig.group.position.copy(EARTH_POS);
  earthRig.group.rotation.set(0.22, 2.4, -0.12);
  earthRig.surface.rotation.y = -1.2;
  scene.add(earthRig.group);
  const earth = earthRig.group;

  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.sun.map), color: 0xfff0cc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sunSprite.position.set(170, 140, 200);
  sunSprite.scale.set(120, 120, 1);
  scene.add(sunSprite);
  return { stars, brightStars, nebula, earthRig, earth, sunSprite };
}
