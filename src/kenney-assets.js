import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ---------------------------------------------------------------------------
// Kenney 3D asset packs (CC0, https://kenney.nl), loaded once at boot:
//  - Space Kit: rocks, crystals, cargo craft, dish, turrets, rover, barrels
//  - Space Station Kit: containers, cargo skip, planet display, computer
//  - Modular Space Kit: loose floor cables
// Every model is normalised (X/Z centred, bottom at y = 0) and returned as a
// shared template; call sites clone it. A missing file only logs a warning so
// the game falls back to its procedural models.
// ---------------------------------------------------------------------------

const BASE = `${import.meta.env.BASE_URL || './'}kenney/`;

const PACKS = {
  space: [
    'rock_largeA', 'rock_largeB', 'rock_crystals', 'rock_crystalsLargeA', 'rock_crystalsLargeB',
    'rocks_smallA', 'rocks_smallB', 'meteor', 'meteor_detailed',
    'craft_cargoB', 'satelliteDish_detailed', 'turret_single', 'turret_double',
    'rover', 'barrel', 'barrels', 'machine_generator',
  ],
  station: [
    'container-tall', 'container-wide', 'container-flat-open',
    'rocks', 'skip', 'table-display-planet', 'computer-system',
  ],
  modular: ['cables'],
};

// The Space Kit ships with unlit flat colours; turn them into lit PBR
// materials that match the station palette and the grey asteroid regolith.
const ROCK_COLORS = { rock: 0x948e82, rockTrack: 0x7d786d, crystal: 0x9ff4ff };

const SPACE_STYLE = {
  metal: { color: 0xdde2ec, metalness: 0.4, roughness: 0.42 },
  metalDark: { color: 0xaeb6c4, metalness: 0.45, roughness: 0.48 },
  metalRed: { color: 0xf39a3c, metalness: 0.28, roughness: 0.42, emissive: 0x2a1200, emissiveIntensity: 0.32 },
  dark: { color: 0x3b404b, metalness: 0.5, roughness: 0.55 },
  _defaultMat: { color: 0xf0f3f8, metalness: 0.3, roughness: 0.45 },
  rock: { color: ROCK_COLORS.rock, metalness: 0.02, roughness: 0.96 },
  rockTrack: { color: ROCK_COLORS.rockTrack, metalness: 0.02, roughness: 0.96 },
  crystal: { color: ROCK_COLORS.crystal, emissive: 0x27c2e0, emissiveIntensity: 0.95, metalness: 0.1, roughness: 0.22 },
};

function convertSpaceMaterial(mat) {
  const st = SPACE_STYLE[mat.name] || SPACE_STYLE._defaultMat;
  const out = new THREE.MeshStandardMaterial({
    name: mat.name || 'space',
    color: st.color,
    metalness: st.metalness,
    roughness: st.roughness,
    emissive: st.emissive || 0x000000,
    emissiveIntensity: st.emissiveIntensity || 0,
    envMapIntensity: 0.9,
    side: mat.side,
  });
  if (mat.vertexColors) { out.vertexColors = true; out.color.setHex(0xffffff); }
  mat.dispose();
  return out;
}

function dressMaterial(mat, pack) {
  if (!mat) return mat;
  if (pack === 'space') return convertSpaceMaterial(mat);
  // Space Station Kit / Modular kit: textured colour-map materials.
  if (mat.isMeshStandardMaterial) {
    mat.metalness = 0.12;
    mat.roughness = 0.55;
    mat.envMapIntensity = 0.6;
    if (mat.map) {
      mat.map.anisotropy = 4;
      mat.map.needsUpdate = true;
    }
  }
  return mat;
}

function normalize(root, name) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const wrap = new THREE.Group();
  wrap.add(root);
  root.position.x -= center.x;
  root.position.y -= box.min.y;
  root.position.z -= center.z;
  wrap.userData.size = size;
  wrap.userData.source = name;
  return wrap;
}

export async function loadKenneyAssets(onProgress = () => {}) {
  const loader = new GLTFLoader();
  const jobs = [];
  for (const [pack, files] of Object.entries(PACKS)) {
    for (const name of files) jobs.push({ pack, name, url: `${BASE}${pack}/${name}.glb` });
  }
  const out = {};
  let done = 0;
  await Promise.all(jobs.map(async (job) => {
    try {
      const gltf = await loader.loadAsync(job.url);
      const root = gltf.scene;
      const cache = new Map();
      root.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const swap = (mat) => {
          if (!mat) return mat;
          if (cache.has(mat)) return cache.get(mat);
          const next = dressMaterial(mat, job.pack);
          cache.set(mat, next);
          return next;
        };
        o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
        o.castShadow = true;
        o.receiveShadow = true;
      });
      out[job.name] = normalize(root, job.name);
    } catch (err) {
      console.warn(`[kenney] Modell \"${job.name}\" konnte nicht geladen werden – Fallback aktiv.`, err);
    } finally {
      done++;
      onProgress(done / jobs.length, job.name);
    }
  }));
  return out;
}

// Clone a loaded template into a parent with a simple placement.
export function spawnKenney(K, name, {
  parent = null, x = 0, y = 0, z = 0, ry = 0, scale = 1,
} = {}) {
  const tpl = K && K[name];
  if (!tpl) return null;
  const obj = tpl.clone(true);
  obj.position.set(x, y, z);
  obj.rotation.y = ry;
  obj.scale.setScalar(scale);
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  if (parent) parent.add(obj);
  return obj;
}
