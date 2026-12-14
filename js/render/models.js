import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/rng.js';
import { ASTEROID_SIZES } from '../core/asteroids.js';

const COLORS = {
  metal: 0x5d6672,
  metalDark: 0x343a42,
  trim: 0x6d5133,
  glass: 0x0f1418,
  rock: 0x4c4842,
  rockDark: 0x4b4740,
  amber: 0xd9a05b,
  crystal: 0x86b4c6,
  iron: 0x9a948a,
  rare: 0xe8c48a,
};

const metal = new THREE.MeshStandardMaterial({ color: COLORS.metal, metalness: 0.85, roughness: 0.45 });
const metalDark = new THREE.MeshStandardMaterial({ color: COLORS.metalDark, metalness: 0.8, roughness: 0.55 });
const trim = new THREE.MeshStandardMaterial({
  color: COLORS.trim,
  metalness: 0.7,
  roughness: 0.5,
  emissive: 0x2a1a08,
  emissiveIntensity: 0.6,
});
const glass = new THREE.MeshStandardMaterial({
  color: COLORS.glass,
  metalness: 0.95,
  roughness: 0.12,
  emissive: COLORS.amber,
  emissiveIntensity: 0.18,
});
const rock = new THREE.MeshStandardMaterial({
  color: COLORS.rock,
  roughness: 1,
  metalness: 0.02,
  flatShading: true,
});

const oreMaterials = {
  iron: new THREE.MeshStandardMaterial({
    color: COLORS.iron,
    metalness: 0.5,
    roughness: 0.55,
    emissive: 0x2c2a26,
    emissiveIntensity: 0.7,
  }),
  crystal: new THREE.MeshStandardMaterial({
    color: COLORS.crystal,
    metalness: 0.2,
    roughness: 0.25,
    emissive: COLORS.crystal,
    emissiveIntensity: 0.45,
  }),
  rare: new THREE.MeshStandardMaterial({
    color: COLORS.rare,
    metalness: 0.3,
    roughness: 0.2,
    emissive: COLORS.amber,
    emissiveIntensity: 0.75,
  }),
};

const oreGeometry = new THREE.OctahedronGeometry(0.34, 0);
const laserGeometry = new THREE.CylinderGeometry(0.09, 0.16, 3.4, 6);
laserGeometry.rotateX(Math.PI / 2);

export { COLORS };

export function createLaserMesh() {
  const group = new THREE.Group();
  const core = new THREE.Mesh(
    laserGeometry,
    new THREE.MeshBasicMaterial({ color: 0xffd9a6, transparent: true, opacity: 0.95 }),
  );
  const halo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.36, 4.2, 6).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: COLORS.amber,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(core, halo);
  return group;
}

export function createOreMesh(type) {
  const mesh = new THREE.Mesh(oreGeometry, oreMaterials[type] || oreMaterials.iron);
  mesh.scale.setScalar(type === 'rare' ? 1.35 : 1);
  return mesh;
}

export function createAsteroidMesh(size, seed, rich = false) {
  const rng = mulberry32(seed);
  const radius = ASTEROID_SIZES[size].radius;
  const detail = size === 'L' ? 2 : 1;

  let geometry = new THREE.IcosahedronGeometry(radius, detail);
  geometry = mergeVertices(geometry);
  const position = geometry.attributes.position;
  const vector = new THREE.Vector3();

  // Two low frequency lobes plus per-vertex noise: a real rock silhouette, not a ball.
  const lobeA = rng() * Math.PI * 2;
  const lobeB = rng() * Math.PI * 2;
  for (let i = 0; i < position.count; i += 1) {
    vector.fromBufferAttribute(position, i);
    vector.multiplyScalar(1 / radius);
    const lump =
      0.16 * Math.sin(vector.x * 2.1 + lobeA) * Math.cos(vector.z * 2.4 + lobeB) +
      0.11 * Math.cos(vector.y * 3.3 + lobeA);
    const factor = 1 + lump + (rng() - 0.5) * 0.16;
    vector.multiplyScalar(radius * factor);
    position.setXYZ(i, vector.x, vector.y, vector.z);
  }
  geometry.computeVertexNormals();

  const group = new THREE.Group();
  const bodyMaterial = rock.clone();
  bodyMaterial.color.offsetHSL(0, 0, (rng() - 0.5) * 0.08);
  group.add(new THREE.Mesh(geometry, bodyMaterial));

  const veinCount = (rich ? 4 : 2) + Math.floor(rng() * 2);
  const veinGeometry = new THREE.OctahedronGeometry(radius * 0.2, 0);
  for (let i = 0; i < veinCount; i += 1) {
    const dir = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    const vein = new THREE.Mesh(veinGeometry, rich ? oreMaterials.rare : oreMaterials.crystal);
    vein.position.copy(dir.multiplyScalar(radius * 0.86));
    vein.scale.setScalar(0.35 + rng() * 0.55);
    group.add(vein);
  }
  return group;
}

export function createShip() {
  const group = new THREE.Group();

  const outline = new THREE.Shape();
  outline.moveTo(0, 3.7);
  outline.lineTo(0.62, 2.4);
  outline.lineTo(1.25, 0.8);
  outline.lineTo(1.7, -1.4);
  outline.lineTo(1.0, -2.5);
  outline.lineTo(0.4, -2.1);
  outline.lineTo(-0.4, -2.1);
  outline.lineTo(-1.0, -2.5);
  outline.lineTo(-1.7, -1.4);
  outline.lineTo(-1.25, 0.8);
  outline.lineTo(-0.62, 2.4);
  outline.closePath();

  const hullGeometry = new THREE.ExtrudeGeometry(outline, {
    depth: 0.8,
    bevelEnabled: true,
    bevelSize: 0.1,
    bevelThickness: 0.1,
    bevelSegments: 1,
    steps: 1,
  });
  hullGeometry.rotateX(-Math.PI / 2);
  hullGeometry.translate(0, -0.4, 0);
  group.add(new THREE.Mesh(hullGeometry, metal));

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 3.8), metalDark);
  spine.position.set(0, 0.45, -0.2);
  group.add(spine);

  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), glass);
  cockpit.scale.set(0.75, 0.5, 1.25);
  cockpit.position.set(0, 0.62, -1.35);
  group.add(cockpit);

  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 1.6), trim);
  scoop.position.set(0, 0.05, -3.0);
  group.add(scoop);

  const block = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.85, 1.5), metalDark);
  block.position.set(0, 0.1, 2.0);
  group.add(block);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 5), trim);
  antenna.position.set(0, 1.25, 0.9);
  group.add(antenna);

  const flames = [];
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 2.6), metal);
    pylon.position.set(side * 1.45, 0.18, 0.1);
    group.add(pylon);

    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 1.7, 8), metalDark);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 1.45, 0.05, -1.1);
    group.add(pod);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.06, 6, 12), trim);
    ring.position.set(side * 1.45, 0.05, -0.35);
    group.add(ring);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.7, 10, 1, true), metalDark);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(side * 0.72, 0.1, 2.85);
    group.add(nozzle);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 1.0), metal);
    fin.position.set(side * 1.55, 0.6, 1.5);
    fin.rotation.z = side * 0.15;
    group.add(fin);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.08, 1.5),
      new THREE.MeshStandardMaterial({
        color: COLORS.amber,
        emissive: COLORS.amber,
        emissiveIntensity: 1.1,
        roughness: 0.4,
      }),
    );
    strip.position.set(side * 1.5, 0.42, 0.1);
    group.add(strip);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 1.7, 8),
      new THREE.MeshBasicMaterial({
        color: COLORS.amber,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    flame.rotation.x = Math.PI / 2;
    flame.position.set(side * 0.72, 0.1, 3.7);
    group.add(flame);
    flames.push(flame);
  }

  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe0b4 }),
  );
  lamp.position.set(0, 0.5, -2.4);
  group.add(lamp);

  group.userData.flames = flames;
  group.userData.lamp = lamp;
  return group;
}
