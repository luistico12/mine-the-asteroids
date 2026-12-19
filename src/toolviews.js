import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// First-person tool view models (pickaxe, sledge, drill, laser, plasma, swarm).
export function createToolViewModels() {
  const M = {
    white: new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.4, metalness: 0.35 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xe2662a, roughness: 0.45, metalness: 0.3, emissive: 0x3a1500, emissiveIntensity: 0.45 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x22252c, roughness: 0.5, metalness: 0.55 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc2c7cf, roughness: 0.4, metalness: 0.45 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x191b20, roughness: 0.8, metalness: 0.15 }),
    cyan: new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x2fb4e8, emissiveIntensity: 1.9, roughness: 0.3 }),
    pink: new THREE.MeshStandardMaterial({ color: 0xffd0ff, emissive: 0xff2fe0, emissiveIntensity: 2.0, roughness: 0.3 }),
  };
  const rbox = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45));
  const put = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  const makePickaxe = () => {
    const g = new THREE.Group();
    put(g, new THREE.CylinderGeometry(0.034, 0.042, 1.3, 14), M.rubber, 0, -0.1, 0);
    put(g, new THREE.CylinderGeometry(0.048, 0.05, 0.3, 14), M.dark, 0, -0.52, 0);
    put(g, new THREE.CylinderGeometry(0.047, 0.047, 0.05, 14), M.orange, 0, -0.2, 0);
    put(g, new THREE.CylinderGeometry(0.047, 0.047, 0.05, 14), M.orange, 0, 0.12, 0);
    put(g, new THREE.CylinderGeometry(0.047, 0.047, 0.04, 14), M.steel, 0, -0.68, 0);
    put(g, rbox(0.2, 0.2, 0.17, 0.05), M.steel, 0, 0.57, 0);
    put(g, rbox(0.18, 0.15, 0.21, 0.04), M.orange, 0, 0.44, 0);
    put(g, rbox(0.06, 0.11, 0.02, 0.01), M.dark, 0, 0.57, 0.095);
    put(g, new THREE.TorusGeometry(0.06, 0.015, 8, 18), M.steel, 0, 0.3, 0, Math.PI / 2);
    put(g, new THREE.TorusGeometry(0.06, 0.015, 8, 18), M.steel, 0, 0.36, 0, Math.PI / 2);
    const left = put(g, new THREE.ConeGeometry(0.092, 0.56, 4), M.steel, -0.32, 0.56, 0, 0, 0, Math.PI / 2);
    left.scale.set(1, 1, 0.42);
    const right = put(g, new THREE.ConeGeometry(0.092, 0.56, 4), M.steel, 0.32, 0.56, 0, 0, 0, -Math.PI / 2);
    right.scale.set(1, 1, 0.42);
    return g;
  };

  const makeSledge = () => {
    const g = new THREE.Group();
    put(g, new THREE.CylinderGeometry(0.036, 0.044, 1.28, 14), M.rubber, 0, -0.12, 0);
    put(g, new THREE.CylinderGeometry(0.05, 0.052, 0.32, 14), M.dark, 0, -0.54, 0);
    put(g, new THREE.CylinderGeometry(0.048, 0.048, 0.06, 14), M.orange, 0, -0.2, 0);
    put(g, new THREE.CylinderGeometry(0.048, 0.048, 0.06, 14), M.orange, 0, 0.1, 0);
    put(g, rbox(0.5, 0.26, 0.26, 0.06), M.dark, 0, 0.54, 0);
    put(g, rbox(0.09, 0.29, 0.29, 0.04), M.steel, -0.27, 0.54, 0);
    put(g, rbox(0.09, 0.29, 0.29, 0.04), M.steel, 0.27, 0.54, 0);
    put(g, rbox(0.12, 0.32, 0.32, 0.04), M.orange, -0.34, 0.54, 0);
    put(g, rbox(0.12, 0.32, 0.32, 0.04), M.orange, 0.34, 0.54, 0);
    put(g, rbox(0.19, 0.19, 0.21, 0.05), M.orange, 0, 0.39, 0);
    put(g, rbox(0.09, 0.09, 0.02, 0.01), M.cyan, 0, 0.54, 0.14);
    return g;
  };

  const makeDrill = () => {
    const g = new THREE.Group();
    put(g, rbox(0.26, 0.24, 0.5, 0.07), M.orange, 0, 0, 0.06);
    put(g, rbox(0.2, 0.1, 0.4, 0.03), M.white, 0, 0.16, 0.06);
    put(g, rbox(0.14, 0.16, 0.2, 0.04), M.dark, 0, -0.1, 0.26);
    put(g, rbox(0.1, 0.24, 0.12, 0.035), M.rubber, 0, -0.22, 0.2, 0.25);
    put(g, new THREE.CylinderGeometry(0.075, 0.09, 0.24, 16), M.dark, 0, 0, -0.3, Math.PI / 2);
    put(g, new THREE.TorusGeometry(0.1, 0.024, 8, 20), M.steel, 0, 0, -0.2);
    put(g, rbox(0.08, 0.05, 0.26, 0.015), M.white, 0.14, 0.02, 0.02);
    put(g, rbox(0.05, 0.03, 0.03, 0.01), M.cyan, 0.13, 0.16, 0.18);
    put(g, rbox(0.12, 0.05, 0.14, 0.02), M.dark, 0, 0.24, 0.1);
    const bit = new THREE.Group();
    put(bit, new THREE.CylinderGeometry(0.036, 0.062, 0.5, 12), M.steel, 0, 0, -0.22, Math.PI / 2);
    put(bit, new THREE.ConeGeometry(0.062, 0.2, 12), M.steel, 0, 0, -0.56, -Math.PI / 2);
    for (const z of [-0.06, -0.18, -0.3]) put(bit, new THREE.TorusGeometry(0.064 - Math.abs(z) * 0.05, 0.014, 6, 14), M.dark, 0, 0, z);
    put(bit, new THREE.TorusGeometry(0.078, 0.022, 8, 18), M.orange, 0, 0, -0.42);
    g.add(bit);
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.68); g.add(muzzle);
    return { g, muzzle, spin: bit };
  };

  const makeLaser = () => {
    const g = new THREE.Group();
    put(g, rbox(0.17, 0.17, 0.5, 0.05), M.white, 0, 0, 0);
    put(g, rbox(0.1, 0.05, 0.36, 0.02), M.dark, 0, 0.108, -0.02);
    put(g, rbox(0.185, 0.06, 0.32, 0.02), M.orange, 0, -0.095, 0.03);
    put(g, rbox(0.13, 0.09, 0.07, 0.02), M.dark, 0, 0.112, 0.16);
    put(g, rbox(0.075, 0.04, 0.02, 0.01), M.cyan, 0, 0.118, 0.2);
    put(g, new THREE.CylinderGeometry(0.062, 0.07, 0.3, 20), M.steel, 0, 0, -0.36, Math.PI / 2);
    for (const z of [-0.26, -0.34, -0.42]) put(g, new THREE.TorusGeometry(0.075, 0.019, 10, 24), M.cyan, 0, 0, z);
    put(g, new THREE.TorusGeometry(0.088, 0.022, 10, 24), M.orange, 0, 0, -0.5);
    put(g, new THREE.CircleGeometry(0.05, 20), M.cyan, 0, 0, -0.518, 0, Math.PI, 0);
    put(g, rbox(0.09, 0.22, 0.11, 0.035), M.rubber, 0, -0.17, 0.12, 0.22);
    put(g, new THREE.CylinderGeometry(0.042, 0.042, 0.2, 16), M.cyan, -0.112, -0.03, 0.03, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.048, 0.048, 0.035, 16), M.dark, -0.112, -0.03, -0.08, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.048, 0.048, 0.035, 16), M.dark, -0.112, -0.03, 0.14, Math.PI / 2);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.2, 0.2), new THREE.Vector3(0.06, -0.34, 0.34),
      new THREE.Vector3(0.2, -0.44, 0.42), new THREE.Vector3(0.34, -0.52, 0.36),
    ]);
    put(g, new THREE.TubeGeometry(curve, 18, 0.036, 10, false), M.rubber);
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.54); g.add(muzzle);
    return { g, muzzle };
  };

  const makePlasma = () => {
    const g = new THREE.Group();
    put(g, rbox(0.2, 0.2, 0.56, 0.06), M.orange, 0, 0, 0);
    put(g, rbox(0.06, 0.17, 0.42, 0.02), M.white, 0.118, -0.01, -0.02);
    put(g, rbox(0.06, 0.17, 0.42, 0.02), M.white, -0.118, -0.01, -0.02);
    put(g, rbox(0.11, 0.06, 0.3, 0.02), M.white, 0, 0.13, 0.06);
    put(g, rbox(0.15, 0.12, 0.1, 0.03), M.dark, 0, 0.02, 0.3);
    put(g, new THREE.CylinderGeometry(0.05, 0.05, 0.46, 16), M.dark, 0, 0, -0.44, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.034, 0.034, 0.42, 12), M.pink, 0, 0, -0.45, Math.PI / 2);
    for (const z of [-0.28, -0.38, -0.48, -0.58]) put(g, new THREE.TorusGeometry(0.088, 0.027, 10, 24), M.pink, 0, 0, z);
    put(g, new THREE.CylinderGeometry(0.042, 0.05, 0.2, 14), M.dark, 0.1, 0.02, -0.34, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.042, 0.05, 0.2, 14), M.dark, -0.1, 0.02, -0.34, Math.PI / 2);
    put(g, new THREE.TorusGeometry(0.1, 0.028, 10, 24), M.steel, 0, 0, -0.66);
    put(g, rbox(0.1, 0.24, 0.12, 0.035), M.rubber, 0, -0.2, 0.12, 0.2);
    put(g, new THREE.CylinderGeometry(0.05, 0.05, 0.26, 16), M.white, 0.13, -0.05, 0.16, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.056, 0.056, 0.04, 16), M.orange, 0.13, -0.05, 0.02, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.056, 0.056, 0.04, 16), M.orange, 0.13, -0.05, 0.3, Math.PI / 2);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.22, 0.26), new THREE.Vector3(0.08, -0.38, 0.36),
      new THREE.Vector3(0.24, -0.48, 0.42), new THREE.Vector3(0.4, -0.56, 0.34),
    ]);
    put(g, new THREE.TubeGeometry(curve, 18, 0.04, 10, false), M.rubber);
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.7); g.add(muzzle);
    return { g, muzzle };
  };

  const makeSwarm = () => {
    const g = new THREE.Group();
    put(g, rbox(0.36, 0.22, 0.58, 0.07), M.white, 0, 0, 0);
    put(g, rbox(0.3, 0.06, 0.44, 0.02), M.orange, 0, 0.125, 0.02);
    put(g, rbox(0.38, 0.24, 0.06, 0.02), M.dark, 0, 0, -0.29);
    for (const x of [-0.11, 0, 0.11]) {
      put(g, new THREE.CylinderGeometry(0.06, 0.06, 0.14, 14), M.dark, x, 0.0, -0.31, Math.PI / 2);
      put(g, new THREE.CylinderGeometry(0.044, 0.044, 0.1, 12), M.orange, x, 0.0, -0.34, Math.PI / 2);
      put(g, new THREE.ConeGeometry(0.04, 0.1, 12), M.orange, x, 0.0, -0.4, Math.PI / 2);
    }
    put(g, rbox(0.12, 0.05, 0.24, 0.02), M.dark, 0.0, 0.17, 0.1);
    put(g, rbox(0.05, 0.06, 0.05, 0.01), M.cyan, 0.0, 0.2, -0.02);
    put(g, rbox(0.12, 0.2, 0.16, 0.04), M.rubber, 0, -0.16, 0.14, 0.2);
    put(g, rbox(0.16, 0.1, 0.3, 0.04), M.dark, 0, -0.12, -0.06);
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.46); g.add(muzzle);
    return { g, muzzle };
  };
  return [makePickaxe(), makeSledge(), makeDrill(), makeLaser(), makePlasma(), makeSwarm()];
}
