import * as THREE from 'three';
import { LANDER_POS } from './lander.js';
import { AST_CENTER, dirFromTop, topWorld } from './terrain.js';
import { terrainHeight, makeRng } from './world-util.js';

const UP = new THREE.Vector3(0, 1, 0);

// Boulders scattered around the lander pad and over the whole asteroid.
// Uses the recoloured Kenney rock models (rocks, crystal clusters, meteors)
// when they were loaded; the procedural dodecahedron rocks are the fallback.
export function buildBoulders({ scene, T, cloneTex, rnd, terrain, addSphereCollider, K }) {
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
  const pickTemplate = (names) => {
    const list = names.map((n) => K && K[n]).filter(Boolean);
    return list.length ? list[Math.floor(rnd() * list.length)] : null;
  };
  const rockTemplates = ['rock_largeA', 'rock_largeB', 'meteor', 'meteor_detailed'].map((n) => K && K[n]).filter(Boolean);
  const smallTemplates = ['rocks_smallA', 'rocks_smallB'].map((n) => K && K[n]).filter(Boolean);
  const crystalTemplates = ['rock_crystals', 'rock_crystalsLargeA', 'rock_crystalsLargeB'].map((n) => K && K[n]).filter(Boolean);
  const useKenney = rockTemplates.length + crystalTemplates.length > 0;
  const boulderGroup = new THREE.Group();
  boulderGroup.name = 'boulders';
  scene.add(boulderGroup);
  const addCollider = (pos, normal, size) => {
    addSphereCollider(pos.x + normal.x * size * 0.3, pos.y + normal.y * size * 0.3, pos.z + normal.z * size * 0.3, size * 0.7);
  };
  const placeBoulderAt = (pos, normal, size, collide) => {
    if (useKenney) {
      const roll = rnd();
      let tpl = null, scale = 1;
      if (roll < 0.16 && crystalTemplates.length) {
        tpl = pickTemplate(['rock_crystals', 'rock_crystalsLargeA', 'rock_crystalsLargeB']);
        scale = size * 2.15;
      } else if (size < 0.5 && smallTemplates.length) {
        tpl = pickTemplate(['rocks_smallA', 'rocks_smallB']);
        scale = Math.max(1.1, size * 2.6);
      } else if (rockTemplates.length) {
        tpl = pickTemplate(['rock_largeA', 'rock_largeB', 'meteor', 'meteor_detailed']);
        scale = size * 2.2;
      }
      if (tpl) {
        const m = tpl.clone(true);
        m.position.copy(pos).addScaledVector(normal, -size * 0.04);
        m.quaternion.setFromUnitVectors(UP, normal);
        m.rotateY(rnd() * 6.28);
        m.scale.set(scale, scale * (0.9 + rnd() * 0.22), scale);
        m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        boulderGroup.add(m);
        if (collide && size >= 0.8) addCollider(pos, normal, size);
        return;
      }
    }
    const geo = boulderGeos[Math.floor(rnd() * boulderGeos.length)];
    const m = new THREE.Mesh(geo, rockMat);
    m.position.copy(pos).addScaledVector(normal, size * 0.22);
    m.quaternion.setFromUnitVectors(UP, normal);
    m.rotateY(rnd() * 6.28);
    m.scale.set(size, size * (0.75 + rnd() * 0.3), size);
    m.castShadow = true; m.receiveShadow = true;
    boulderGroup.add(m);
    if (collide && size >= 0.8) addCollider(pos, normal, size);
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

  return { boulderGroup, rockMat };
}
