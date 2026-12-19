import * as THREE from 'three';
import { spawnKenney } from './kenney-assets.js';

// Kenney props inside station NA-1 (Space Station Kit, Space Kit, Modular
// Space Kit):
//  - cargo bay along the left hull wall (containers, skip, ore rocks, rover,
//    loose cables)
//  - cargo nook on the right wall between lander service and trade terminal
//    (containers, generator, terminal computer)
//  - small orrery planet display on a plinth beside the panorama window
// A section (props, collider, platform) is only built when at least one of
// its models loaded, so a failed asset request never leaves invisible walls.
export function interiorKenney(S) {
  const { K, group, addCol, cyl, rbox, torus, matDark, matSteel, matOrange, matCyan } = S;
  if (!K) return;
  const has = (...names) => names.some((n) => K[n]);

  // -------------------------------------------------------------------------
  // Cargo bay on the left wall (between the workshop booth and crew lounge)
  // -------------------------------------------------------------------------
  if (has('container-tall', 'container-flat-open', 'skip', 'rocks', 'cables', 'rover', 'barrels')) {
    rbox(1.5, 0.09, 3.85, 0.03, matDark, -9.17, 0.035, 5.3);
    rbox(1.38, 0.025, 3.7, 0.012, matOrange, -9.17, 0.092, 5.3);
    spawnKenney(K, 'container-tall', { parent: group, x: -9.42, y: 0.09, z: 6.3, ry: 0.05, scale: 1.3 });
    spawnKenney(K, 'container-tall', { parent: group, x: -9.42, y: 0.09, z: 5.2, ry: -0.12, scale: 1.12 });
    spawnKenney(K, 'container-flat-open', { parent: group, x: -9.35, y: 0.09, z: 4.05, ry: 0.06, scale: 1.22 });
    spawnKenney(K, 'skip', { parent: group, x: -8.62, y: 0.09, z: 6.45, ry: -0.25, scale: 1.05 });
    spawnKenney(K, 'rocks', { parent: group, x: -8.8, y: 0.07, z: 3.45, ry: 0.5, scale: 0.78 });
    spawnKenney(K, 'cables', { parent: group, x: -8.42, y: 0.02, z: 4.85, ry: 0.6, scale: 0.48 });
    spawnKenney(K, 'rover', { parent: group, x: -8.25, y: 0.07, z: 5.5, ry: 0.75, scale: 1.9 });
    spawnKenney(K, 'barrels', { parent: group, x: -8.42, y: 0.07, z: 6.15, ry: 0.3, scale: 1.3 });
    addCol(-10, -7.95, 3.2, 7.35);
  }

  // -------------------------------------------------------------------------
  // Cargo nook on the right wall (z 6.6 .. 10.4, behind the lander)
  // -------------------------------------------------------------------------
  if (has('machine_generator', 'container-tall', 'container-wide', 'computer-system', 'barrel')) {
    spawnKenney(K, 'machine_generator', { parent: group, x: 9.35, y: 0, z: 6.85, ry: 0.02, scale: 1.22 });
    spawnKenney(K, 'container-tall', { parent: group, x: 9.42, y: 0, z: 7.9, ry: 0.04, scale: 1.3 });
    spawnKenney(K, 'container-wide', { parent: group, x: 9.4, y: 0, z: 8.9, ry: -0.08, scale: 1.12 });
    spawnKenney(K, 'computer-system', { parent: group, x: 9.3, y: 0, z: 9.75, ry: -Math.PI / 2, scale: 1.25 });
    spawnKenney(K, 'barrel', { parent: group, x: 8.82, y: 0, z: 7.45, ry: 0.4, scale: 2.1 });
    addCol(8.55, 10, 6.6, 10.55);
  }

  // -------------------------------------------------------------------------
  // Orrery planet display on a plinth beside the panorama window
  // -------------------------------------------------------------------------
  if (has('table-display-planet')) {
    const px = -5.75, pz = -6.45;
    cyl(0.36, 0.44, 0.09, 26, matDark, px, 0.045, pz);
    torus(0.38, 0.022, matOrange, px, 0.1, pz);
    cyl(0.12, 0.16, 0.56, 18, matSteel, px, 0.38, pz);
    cyl(0.34, 0.36, 0.09, 26, matDark, px, 0.7, pz);
    torus(0.35, 0.022, matCyan, px, 0.75, pz);
    const globe = spawnKenney(K, 'table-display-planet', { parent: group, x: px, y: 0.75, z: pz, ry: 0.55, scale: 1.55 });
    globe.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
    const glow = new THREE.PointLight(0x9fe6ff, 2.2, 3.4, 2);
    glow.position.set(px, 1.45, pz);
    group.add(glow);
    addCol(px - 0.52, px + 0.52, pz - 0.52, pz + 0.52);
  }
}
