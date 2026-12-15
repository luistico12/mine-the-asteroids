import * as THREE from 'three';

const METAL = new THREE.MeshStandardMaterial({
  color: 0x7d858e,
  metalness: 0.35,
  roughness: 0.55,
  emissive: 0x14181c,
  emissiveIntensity: 1,
});
const DARK = new THREE.MeshStandardMaterial({
  color: 0x3b4148,
  metalness: 0.28,
  roughness: 0.72,
  emissive: 0x0e1012,
  emissiveIntensity: 1,
});
const AMBER = new THREE.MeshStandardMaterial({
  color: 0xd9a05b,
  metalness: 0.3,
  roughness: 0.5,
  emissive: 0x6b4718,
  emissiveIntensity: 0.6,
});
const GLASS = new THREE.MeshStandardMaterial({
  color: 0x141a1e,
  metalness: 0.9,
  roughness: 0.18,
  emissive: 0x1d2a30,
  emissiveIntensity: 0.5,
});

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Prospector lander: a squat hopper with four legs, a lit hatch and two
// swivelling barrels. Sits with +Y along the local up.
export function createLander() {
  const group = new THREE.Group();

  const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.1, 2.6, 10), METAL);
  hull.position.y = 2.2;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  const belly = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 1.5, 0.9, 10), DARK);
  belly.position.y = 0.8;
  belly.castShadow = true;
  group.add(belly);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.5, 10), DARK);
  cap.position.y = 4.2;
  cap.castShadow = true;
  group.add(cap);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.09, 6, 18), AMBER);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 3.2;
  group.add(ring);

  const hatch = box(0.9, 1.25, 0.18, AMBER, 0, 1.5, 2.05);
  group.add(hatch);

  const windowSlit = box(0.62, 0.32, 0.14, GLASS, 0, 3.0, 1.72);
  group.add(windowSlit);

  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = box(0.22, 2.0, 0.22, DARK, Math.cos(angle) * 1.9, 0.7, Math.sin(angle) * 1.9);
    leg.rotation.z = Math.cos(angle) * 0.22;
    leg.rotation.x = -Math.sin(angle) * 0.22;
    group.add(leg);
    const foot = box(0.9, 0.16, 0.7, METAL, Math.cos(angle) * 2.5, -0.15, Math.sin(angle) * 2.5);
    foot.rotation.y = -angle;
    group.add(foot);
  }

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 5), METAL);
  mast.position.set(0.9, 5.0, -0.6);
  group.add(mast);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), METAL);
  dish.rotation.x = Math.PI * 0.65;
  dish.position.set(0.9, 6.1, -0.6);
  group.add(dish);

  const barrels = [];
  for (const side of [-1, 1]) {
    const arm = box(0.5, 0.34, 1.2, DARK, side * 1.95, 2.7, 0.6);
    group.add(arm);
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.5, 8), METAL);
    mount.position.set(side * 1.95, 2.7, 1.2);
    mount.rotation.x = Math.PI / 2;
    group.add(mount);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 2.4, 8), DARK, 1);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(side * 1.95, 2.86, 2.35);
    barrel.castShadow = true;
    group.add(barrel);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 5, 10), AMBER);
    collar.position.set(side * 1.95, 2.86, 2.9);
    group.add(collar);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(side * 1.95, 2.86, 3.62);
    group.add(muzzle);
    barrels.push({ mesh: barrel, muzzle, side });
  }

  group.userData.barrels = barrels;
  group.userData.hatch = hatch;
  return group;
}

// Tool in the player's hands. Each tier looks different.
export function createTool(level) {
  const group = new THREE.Group();

  const handleMaterial = new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.3, roughness: 0.85 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.95, 6), handleMaterial);
  shaft.position.set(0, -0.1, 0);
  group.add(shaft);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 6), DARK);
  grip.position.set(0, -0.5, 0);
  group.add(grip);

  if (level === 0) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.62), METAL);
    head.position.set(0, 0.4, 0.04);
    head.rotation.x = 0.08;
    group.add(head);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 4), DARK);
    spike.rotation.x = Math.PI / 2;
    spike.position.set(0, 0.4, 0.42);
    group.add(spike);
  } else if (level === 1) {
    const body = box(0.2, 0.26, 0.5, AMBER, 0, 0.36, 0);
    group.add(body);
    const bit = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.7, 6), METAL);
    bit.rotation.x = Math.PI / 2;
    bit.position.set(0, 0.36, 0.5);
    group.add(bit);
  } else if (level === 2) {
    const body = box(0.24, 0.32, 0.62, DARK, 0, 0.36, 0);
    group.add(body);
    const auger = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.9, 8), METAL);
    auger.rotation.x = Math.PI / 2;
    auger.position.set(0, 0.36, 0.62);
    group.add(auger);
    for (let i = 0; i < 4; i += 1) {
      const flight = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 4, 8), AMBER);
      flight.rotation.y = Math.PI / 2;
      flight.position.set(0, 0.36, 0.4 + i * 0.18);
      group.add(flight);
    }
  } else if (level === 3) {
    const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.55, 8), AMBER);
    canister.position.set(0, 0.42, 0.08);
    group.add(canister);
    const fuse = box(0.05, 0.05, 0.22, DARK, 0, 0.42, 0.4);
    group.add(fuse);
  } else {
    const rack = box(0.42, 0.3, 0.42, DARK, 0, 0.4, 0.1);
    group.add(rack);
    for (let i = 0; i < 6; i += 1) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 6), METAL);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(((i % 3) - 1) * 0.13, 0.4 + Math.floor(i / 3) * 0.11, 0.36);
      group.add(tube);
    }
  }

  group.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });
  return group;
}

// Deformed icosahedron for debris and ore. Flat normals, so it reads as rock.
export function createBoulderGeometry(seed = 1, detail = 1) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const vector = new THREE.Vector3();
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const lobeA = rand() * 6.28;
  const lobeB = rand() * 6.28;
  for (let i = 0; i < position.count; i += 1) {
    vector.fromBufferAttribute(position, i);
    const lump =
      0.18 * Math.sin(vector.x * 2.2 + lobeA) * Math.cos(vector.z * 2.6 + lobeB) +
      0.12 * Math.cos(vector.y * 3.1 + lobeA);
    vector.multiplyScalar(1 + lump + (rand() - 0.5) * 0.22);
    position.setXYZ(i, vector.x, vector.y, vector.z);
    const shade = 0.26 + rand() * 0.1;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade * 0.98;
    colors[i * 3 + 2] = shade * 0.94;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createOreGeometry() {
  const geometry = new THREE.OctahedronGeometry(0.3, 0);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    colors[i * 3] = 0.7;
    colors[i * 3 + 1] = 0.72;
    colors[i * 3 + 2] = 0.74;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

// Short beam with a bright core and a soft additive shell.
export function createBolt() {
  const group = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.6, 5),
    new THREE.MeshBasicMaterial({ color: 0xffe0b0 }),
  );
  core.rotation.x = Math.PI / 2;
  group.add(core);
  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 1.9, 5),
    new THREE.MeshBasicMaterial({
      color: 0xd9a05b,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  shell.rotation.x = Math.PI / 2;
  group.add(shell);
  return group;
}
