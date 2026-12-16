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

// Escort gunship that circles the asteroid. Nose points along +Z.
export function createPatrolShip() {
  const group = new THREE.Group();
  const hullMap = createHullTexture();
  const hull = new THREE.MeshStandardMaterial({
    map: hullMap,
    metalness: 0.55,
    roughness: 0.46,
    emissive: 0x0e0d0b,
    emissiveIntensity: 0.7,
  });
  const trim = new THREE.MeshStandardMaterial({
    map: hullMap,
    color: 0x6f6a60,
    metalness: 0.6,
    roughness: 0.5,
  });
  const signal = new THREE.MeshStandardMaterial({
    color: 0xf0b400,
    metalness: 0.3,
    roughness: 0.45,
    emissive: 0x4a3800,
    emissiveIntensity: 0.7,
  });
  const flame = new THREE.MeshBasicMaterial({
    color: 0xffc45a,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.35, 9, 16), hull);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.05, 3.4, 16), hull);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 6.2;
  group.add(nose);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.12, 6, 18), trim);
  collar.position.z = -3.6;
  group.add(collar);

  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10), GLASS);
  cockpit.scale.set(1, 0.72, 1.9);
  cockpit.position.set(0, 0.82, 2.7);
  group.add(cockpit);

  const spine = box(0.72, 0.42, 5.2, trim, 0, 1.02, -1.4);
  group.add(spine);

  for (const side of [-1, 1]) {
    const wing = box(6.4, 0.24, 3.4, hull, side * 3.9, -0.05, -1.3);
    wing.rotation.y = side * 0.3;
    group.add(wing);
    const stripe = box(6.2, 0.3, 0.55, signal, 0, 0.02, 0.85);
    wing.add(stripe);

    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 2.6, 8), trim);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 7.1, 0, -2.3);
    group.add(pod);

    const nav = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 6),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xd94a2a : 0x4ad07a }),
    );
    nav.position.set(side * 7.1, 0.18, -0.8);
    group.add(nav);

    const fin = box(0.22, 2.0, 1.8, hull, side * 1.2, 1.5, -4.3);
    fin.rotation.z = side * -0.42;
    group.add(fin);

    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 2.4, 10), trim);
    engine.rotation.x = Math.PI / 2;
    engine.position.set(side * 0.95, -0.1, -5.4);
    group.add(engine);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.72, 0.7, 10), DARK);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(side * 0.95, -0.1, -6.85);
    group.add(nozzle);

    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.6, 8, 1, true), flame);
    plume.rotation.x = -Math.PI / 2;
    plume.position.set(side * 0.95, -0.1, -8.4);
    group.add(plume);
    group.userData = group.userData || {};
    group.userData.plumes = group.userData.plumes || [];
    group.userData.plumes.push(plume);
  }

  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.5, 10), trim);
  turret.position.set(0, -1.35, 1.4);
  group.add(turret);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 2.6, 8), DARK);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, -1.55, 2.9);
  group.add(barrel);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -1.55, 4.2);
  group.add(muzzle);

  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), signal);
  lamp.position.set(0, -1.1, 0.4);
  group.add(lamp);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 5), trim);
  antenna.position.set(-0.6, 1.9, 0.4);
  group.add(antenna);

  group.traverse((child) => {
    if (child.isMesh && child.material !== flame) {
      child.castShadow = true;
      child.receiveShadow = false;
    }
  });
  group.userData = { muzzle, plumes: group.userData.plumes || [] };
  return group;
}

function createHullTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  let s = 1207;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  ctx.fillStyle = '#8e897d';
  ctx.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 4;
  const pw = size / cols;
  const ph = size / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const tone = 150 + Math.floor(rand() * 34);
      const replace = rand() < 0.16;
      ctx.fillStyle = replace
        ? `rgb(${tone - 34}, ${tone - 38}, ${tone - 46})`
        : `rgb(${tone}, ${tone - 5}, ${tone - 15})`;
      ctx.fillRect(col * pw + 2, row * ph + 2, pw - 4, ph - 4);
      ctx.fillStyle = 'rgba(28, 26, 22, 0.55)';
      for (const [rx, ry] of [[8, 8], [pw - 8, 8], [8, ph - 8], [pw - 8, ph - 8]]) {
        ctx.beginPath();
        ctx.arc(col * pw + rx, row * ph + ry, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      const streak = ctx.createLinearGradient(0, row * ph, 0, row * ph + ph * 0.7);
      streak.addColorStop(0, 'rgba(22, 20, 16, 0.28)');
      streak.addColorStop(1, 'rgba(22, 20, 16, 0)');
      ctx.fillStyle = streak;
      ctx.fillRect(col * pw + 10 + rand() * (pw - 40), row * ph + 3, 10 + rand() * 22, ph * 0.7);
    }
  }

  ctx.strokeStyle = 'rgba(24, 22, 18, 0.85)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= cols; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * pw, 0);
    ctx.lineTo(i * pw, size);
    ctx.stroke();
  }
  for (let i = 0; i <= rows; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, i * ph);
    ctx.lineTo(size, i * ph);
    ctx.stroke();
  }

  const bandY = size - 70;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, bandY, size, 70);
  ctx.clip();
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, bandY, size, 70);
  ctx.fillStyle = '#d9a05b';
  for (let x = -80; x < size + 80; x += 72) {
    ctx.beginPath();
    ctx.moveTo(x, bandY + 70);
    ctx.lineTo(x + 34, bandY + 70);
    ctx.lineTo(x + 34 + 44, bandY);
    ctx.lineTo(x + 44, bandY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#0a0b0d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, bandY);
  ctx.lineTo(size, bandY);
  ctx.stroke();

  ctx.fillStyle = 'rgba(24, 22, 18, 0.82)';
  ctx.font = '700 84px \"Barlow Condensed\", \"Arial Narrow\", sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('RS-07', 28, 24);
  ctx.font = '600 26px \"IBM Plex Sans\", sans-serif';
  ctx.fillText('ERDE · BERGUNG 7', 32, 114);

  ctx.strokeStyle = 'rgba(240, 236, 224, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 26; i += 1) {
    const x = rand() * size;
    const y = rand() * (bandY - 20);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 12 + rand() * 40, y + (rand() - 0.5) * 10);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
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
