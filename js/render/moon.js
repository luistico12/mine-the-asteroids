import * as THREE from 'three';
import { mulberry32 } from '../core/rng.js';

const ALBEDO_URL = new URL('../../assets/textures/moon_albedo.jpg', import.meta.url).href;
const BUMP_URL = new URL('../../assets/textures/moon_bump.jpg', import.meta.url).href;

// NASA Solar System Exploration / LROC color map, public domain.
export function loadMoonTextures(renderer) {
  const loader = new THREE.TextureLoader();
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const albedo = loader.load(ALBEDO_URL);
  albedo.colorSpace = THREE.SRGBColorSpace;
  // Mirrored tiling lets the terrain shader repeat the lunar map in both
  // directions without a hard value seam at tile borders or at the poles.
  albedo.wrapS = THREE.MirroredRepeatWrapping;
  albedo.wrapT = THREE.MirroredRepeatWrapping;
  albedo.anisotropy = anisotropy;

  const bump = loader.load(BUMP_URL);
  bump.wrapS = THREE.MirroredRepeatWrapping;
  bump.wrapT = THREE.MirroredRepeatWrapping;
  bump.anisotropy = Math.min(4, anisotropy);
  return { albedo, bump };
}

export function createMoonMaterial(
  textures,
  { vertexColors = true, tint = 0xffffff, bumpScale = 0.65, triplanar = false } = {},
) {
  const material = new THREE.MeshStandardMaterial({
    map: textures.albedo,
    bumpMap: textures.bump,
    bumpScale,
    color: tint,
    vertexColors,
    roughness: 0.96,
    metalness: 0.02,
  });
  if (!triplanar) return material;

  // The playable terrain projects the lunar map from all three world axes.
  // That keeps texel density constant on steep crater walls and flat ground,
  // even though the voxel field is remeshed while mining.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTriPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTriNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTriPos;
        varying vec3 vTriNormal;`,
      )
      .replace(
        '#include <map_pars_fragment>',
        `#include <map_pars_fragment>
        vec3 triMoon(vec3 p, vec3 n) {
          vec3 w = pow(abs(n), vec3(4.0));
          w /= max(w.x + w.y + w.z, 1e-4);
          vec3 x = texture2D(map, vec2(p.z, p.y * 2.0)).rgb;
          vec3 y = texture2D(map, vec2(p.x, p.z * 2.0)).rgb;
          vec3 z = texture2D(map, vec2(p.x, p.y * 2.0)).rgb;
          return x * w.x + y * w.y + z * w.z;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
        diffuseColor.rgb *= triMoon(vTriPos * 0.025, normalize(vTriNormal));
        #endif`,
      );
  };
  material.customProgramCacheKey = () => 'moon-triplanar-1';
  return material;
}

function hash3(x, y, z) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}

function valueNoise(x, y, z) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const tx = x - x0;
  const ty = y - y0;
  const tz = z - z0;
  const fx = tx * tx * (3 - 2 * tx);
  const fy = ty * ty * (3 - 2 * ty);
  const fz = tz * tz * (3 - 2 * tz);
  const lerp = (a, b, t) => a + (b - a) * t;
  const c000 = hash3(x0, y0, z0);
  const c100 = hash3(x0 + 1, y0, z0);
  const c010 = hash3(x0, y0 + 1, z0);
  const c110 = hash3(x0 + 1, y0 + 1, z0);
  const c001 = hash3(x0, y0, z0 + 1);
  const c101 = hash3(x0 + 1, y0, z0 + 1);
  const c011 = hash3(x0, y0 + 1, z0 + 1);
  const c111 = hash3(x0 + 1, y0 + 1, z0 + 1);
  return lerp(
    lerp(lerp(c000, c100, fx), lerp(c010, c110, fx), fy),
    lerp(lerp(c001, c101, fx), lerp(c011, c111, fx), fy),
    fz,
  );
}

// High-resolution rock for the menu backdrop. Built from an indexed sphere so
// normals stay smooth, then displaced with layered noise and impact craters.
// The final rotation moves the texture poles to the sides, away from the top.
export function createMoonRockGeometry(radius = 50, seed = 7314) {
  const geometry = new THREE.SphereGeometry(1, 224, 112);
  const position = geometry.attributes.position;
  const rng = mulberry32(seed ^ 0x6d6f6f6e);
  const sx = (rng() - 0.5) * 40;
  const sy = (rng() - 0.5) * 40;
  const sz = (rng() - 0.5) * 40;

  const craters = [];
  for (let i = 0; i < 54; i += 1) {
    const u = rng() * 2 - 1;
    const phi = rng() * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    const angular = 0.03 + Math.pow(rng(), 2.1) * 0.16;
    craters.push({
      x: s * Math.cos(phi),
      y: u,
      z: s * Math.sin(phi),
      radius: angular,
      depth: angular * (0.16 + rng() * 0.08),
      peak: angular > 0.11 && rng() < 0.6 ? 0.18 + rng() * 0.12 : 0,
    });
  }

  const dir = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    dir.fromBufferAttribute(position, i).normalize();
    let height = 1 +
      valueNoise(dir.x * 1.55 + sx, dir.y * 1.55 + sy, dir.z * 1.55 + sz) * 0.062 +
      valueNoise(dir.x * 3.7 + sy, dir.y * 3.7 + sz, dir.z * 3.7 + sx) * 0.03 +
      valueNoise(dir.x * 8.6 + sz, dir.y * 8.6 + sx, dir.z * 8.6 + sy) * 0.012;

    for (let c = 0; c < craters.length; c += 1) {
      const crater = craters[c];
      const dot = Math.max(-1, Math.min(1, dir.x * crater.x + dir.y * crater.y + dir.z * crater.z));
      const angle = Math.acos(dot);
      const t = angle / crater.radius;
      if (t < 1) {
        height -= crater.depth * Math.pow(1 - t * t, 1.35);
        if (crater.peak && t < 0.32) height += crater.depth * crater.peak * (1 - t / 0.32);
      } else if (t < 1.24) {
        height += crater.depth * 0.22 * Math.sin((Math.PI * (t - 1)) / 0.24);
      }
    }

    position.setXYZ(i, dir.x * height * radius, dir.y * height * radius, dir.z * height * radius);
  }

  geometry.rotateX(Math.PI / 2);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
