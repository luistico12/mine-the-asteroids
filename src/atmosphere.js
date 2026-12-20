import * as THREE from 'three';
import { earthImage, onEarthImage, EARTH_IMG_PER_R } from './earth-tex.js';

// ---------------------------------------------------------------------------
// Earth: Kenney "Planets" artwork (CC0) as a billboarded planet that always
// faces the camera, surrounded by a layered, physically inspired atmosphere.
// The inner shell is a bright blue limb with a warm sunset band along the
// terminator, the outer shell adds soft scattering haze, and an optional
// additive halo widens the glow into space.
// ---------------------------------------------------------------------------

// Shared planet texture (Kenney Planets pack, planet00.png, CC0): the very
// same image the canvas windows, portholes and the menu save card draw.
let planetTexture = null;
function getPlanetTexture() {
  if (!planetTexture) {
    planetTexture = new THREE.Texture(earthImage);
    planetTexture.colorSpace = THREE.SRGBColorSpace;
    planetTexture.anisotropy = 8;
    planetTexture.needsUpdate = true;
    onEarthImage(() => { planetTexture.needsUpdate = true; });
  }
  return planetTexture;
}

export function buildAtmosphere(radius, color = 0x52a8ff, sunDir = null, thickness = 1.05, strength = 1) {
  const sun = sunDir
    ? new THREE.Vector3(sunDir[0], sunDir[1], sunDir[2]).normalize()
    : new THREE.Vector3(0.55, 0.35, 0.75).normalize();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uWarm: { value: new THREE.Color(0xffb066) },
      uSun: { value: sun },
      uStrength: { value: strength },
    },
    vertexShader: [
      'varying vec3 vN; varying vec3 vV;',
      'void main() {',
      '  vec4 wp = modelMatrix * vec4(position, 1.0);',
      '  vN = normalize(mat3(modelMatrix) * normal);',
      '  vV = normalize(cameraPosition - wp.xyz);',
      '  gl_Position = projectionMatrix * viewMatrix * wp;',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uColor; uniform vec3 uWarm; uniform vec3 uSun; uniform float uStrength;',
      'varying vec3 vN; varying vec3 vV;',
      'void main() {',
      '  vec3 n = normalize(vN);',
      '  vec3 v = normalize(vV);',
      '  float mu = dot(n, v);',
      '  // grazing rays near the limb scatter strongest (thicker air path)',
      '  float limb = pow(clamp(1.0 - abs(mu), 0.0, 1.0), 3.0);',
      '  float haze = pow(clamp(1.0 - abs(mu), 0.0, 1.0), 1.4);',
      '  float sun = dot(n, normalize(uSun));',
      '  float day = smoothstep(-0.55, 0.48, sun);',
      '  float dusk = 1.0 - smoothstep(0.0, 0.4, abs(sun));',
      '  vec3 col = mix(uColor, uWarm, dusk * 0.7);',
      '  float glow = (limb * (0.35 + 0.95 * day) + haze * 0.16 * (0.2 + day)) * uStrength;',
      '  gl_FragColor = vec4(col * (0.65 + day * 1.15), clamp(glow, 0.0, 1.0));',
      '}',
    ].join('\n'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius * thickness, 48, 32), mat);
  mesh.frustumCulled = false;
  return mesh;
}

// Complete Earth model: the Kenney planet billboard with its baked ocean,
// land and cloud detail, plus two atmosphere shells (bright limb + soft haze)
// and an optional wide halo sprite. Returns the same handles as before so the
// callers can animate/position the group.
export function buildEarth({ T, radius, glowMap = null, halo = 0, sunDir = null }) {
  void T;
  const group = new THREE.Group();
  const sun = sunDir
    ? new THREE.Vector3(sunDir[0], sunDir[1], sunDir[2]).normalize()
    : new THREE.Vector3(0.55, 0.35, 0.75).normalize();

  const planetMat = new THREE.SpriteMaterial({
    map: getPlanetTexture(),
    transparent: true,
    depthWrite: false,
    fog: false,
    color: 0xffffff,
  });
  const surface = new THREE.Sprite(planetMat);
  // The artwork has ~10 % transparent padding around the sphere.
  const size = radius * EARTH_IMG_PER_R;
  surface.scale.set(size, size, 1);
  surface.renderOrder = 2;
  group.add(surface);

  // Sun-facing sparkle/halo behind the planet.
  let haloMesh = null;
  if (glowMap && halo > 0) {
    haloMesh = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap, color: 0x4f9dff, transparent: true, opacity: 0.4,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    haloMesh.scale.set(radius * halo * 1.35, radius * halo * 1.35, 1);
    haloMesh.renderOrder = 0;
    group.add(haloMesh);
  }

  const airOuter = buildAtmosphere(radius, 0x3a82ea, sun.toArray(), 1.24, 0.42);
  airOuter.renderOrder = 1;
  group.add(airOuter);
  const airInner = buildAtmosphere(radius, 0x5fb9ff, sun.toArray(), 1.045, 1.0);
  airInner.renderOrder = 3;
  group.add(airInner);

  return { group, surface, clouds: null, air: airInner, airOuter, halo: haloMesh };
}
