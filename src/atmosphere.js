import * as THREE from 'three';

// Soft blue rim glow around a planet, lit from the sun direction with a warm
// sunset band along the terminator. Slightly larger sphere rendered from the
// inside: the planet hides the middle, only the lit limb stays visible.
export function buildAtmosphere(radius, color = 0x52a8ff, sunDir = null) {
  const sun = sunDir
    ? new THREE.Vector3(sunDir[0], sunDir[1], sunDir[2]).normalize()
    : new THREE.Vector3(0.55, 0.35, 0.75).normalize();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uWarm: { value: new THREE.Color(0xffb066) },
      uSun: { value: sun },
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
      'uniform vec3 uColor; uniform vec3 uWarm; uniform vec3 uSun; varying vec3 vN; varying vec3 vV;',
      'void main() {',
      '  vec3 n = normalize(vN);',
      '  float rim = pow(clamp(1.0 - abs(dot(n, normalize(vV))), 0.0, 1.0), 2.6);',
      '  float sun = dot(n, normalize(uSun));',
      '  float day = smoothstep(-0.45, 0.55, sun);',
      '  float dusk = 1.0 - smoothstep(0.0, 0.42, abs(sun));',
      '  vec3 col = mix(uColor, uWarm, dusk * 0.6);',
      '  gl_FragColor = vec4(col * (0.3 + day * 1.15 + rim * (0.25 + day * 0.7)), rim * (0.25 + 0.8 * day));',
      '}',
    ].join('\n'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.055, 48, 32), mat);
  mesh.frustumCulled = false;
  return mesh;
}

// 1x1 fallback so the Earth shader always samples a valid texture.
const FALLBACK_MAP = new THREE.DataTexture(new Uint8Array([28, 74, 150, 255, 16, 48, 110, 255, 40, 100, 180, 255, 12, 36, 90, 255]), 2, 2, THREE.RGBAFormat);
FALLBACK_MAP.needsUpdate = true;

// Complete 3D Earth model: a custom-lit planet shader with day side, warm
// terminator, glossy oceans with sun glint, glowing city lights on the night
// side and a blue atmospheric limb, plus an independently drifting cloud
// shell, an outer atmosphere rim and an optional soft halo sprite. Returns
// handles so the caller can rotate the surface and clouds separately.
export function buildEarth({ T, radius, glowMap = null, halo = 0, segments = 96, emissive = 0.42, sunDir = null }) {
  const group = new THREE.Group();
  const earth = T && T.earth ? T.earth : null;
  const map = (earth && earth.map) || FALLBACK_MAP;
  const lights = (earth && earth.lights) || null;
  const ocean = (earth && earth.ocean) || null;
  const sun = sunDir ? new THREE.Vector3(sunDir[0], sunDir[1], sunDir[2]).normalize() : new THREE.Vector3(0.55, 0.35, 0.75).normalize();
  const surfaceMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uLights: { value: lights || FALLBACK_MAP },
      uOcean: { value: ocean || FALLBACK_MAP },
      uHasLights: { value: lights ? 1 : 0 },
      uHasOcean: { value: ocean ? 1 : 0 },
      uSun: { value: sun },
      uGlow: { value: emissive },
    },
    vertexShader: [
      'varying vec2 vUv; varying vec3 vN; varying vec3 vW;',
      'void main() {',
      '  vUv = uv;',
      '  vec4 wp = modelMatrix * vec4(position, 1.0);',
      '  vW = wp.xyz;',
      '  vN = normalize(mat3(modelMatrix) * normal);',
      '  gl_Position = projectionMatrix * viewMatrix * wp;',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform sampler2D uMap; uniform sampler2D uLights; uniform sampler2D uOcean;',
      'uniform vec3 uSun; uniform float uHasLights; uniform float uHasOcean; uniform float uGlow;',
      'varying vec2 vUv; varying vec3 vN; varying vec3 vW;',
      'void main() {',
      '  vec3 N = normalize(vN); vec3 L = normalize(uSun); vec3 V = normalize(cameraPosition - vW);',
      '  vec3 base = texture2D(uMap, vUv).rgb;',
      '  float ndl = dot(N, L);',
      '  float day = smoothstep(-0.16, 0.34, ndl);',
      '  float lit = clamp(ndl * 1.12 + 0.06, 0.0, 1.0);',
      '  vec3 col = base * (0.04 + 1.12 * lit);',
      '  float term = (1.0 - smoothstep(0.0, 0.34, abs(ndl + 0.04))) * day;',
      '  col *= mix(vec3(1.0), vec3(1.1, 0.93, 0.8), term * 0.55);',
      '  float oceanM = uHasOcean > 0.5 ? texture2D(uOcean, vUv).g : 0.35;',
      '  float smoothM = 1.0 - smoothstep(0.24, 0.62, oceanM);',
      '  vec3 H = normalize(L + V);',
      '  float spec = pow(max(dot(N, H), 0.0), 42.0) * smoothM * day;',
      '  col += vec3(1.0, 0.9, 0.74) * spec * 0.6;',
      '  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);',
      '  col += vec3(0.22, 0.52, 1.0) * fres * (0.1 + 0.6 * day);',
      '  if (uHasLights > 0.5) {',
      '    vec3 city = texture2D(uLights, vUv).rgb;',
      '    float night = smoothstep(0.14, -0.26, ndl);',
      '    col += city * night * (0.8 + uGlow * 1.1);',
      '  }',
      '  gl_FragColor = vec4(col, 1.0);',
      '}',
    ].join('\n'),
    fog: false,
  });
  const surface = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, Math.round(segments * 0.66)), surfaceMat);
  group.add(surface);
  let clouds = null;
  if (earth && earth.clouds) {
    const cloudMat = new THREE.ShaderMaterial({
      uniforms: { uClouds: { value: earth.clouds }, uSun: { value: sun } },
      vertexShader: [
        'varying vec2 vUv; varying vec3 vN;',
        'void main() {',
        '  vUv = uv;',
        '  vN = normalize(mat3(modelMatrix) * normal);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}',
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D uClouds; uniform vec3 uSun; varying vec2 vUv; varying vec3 vN;',
        'void main() {',
        '  vec4 c = texture2D(uClouds, vUv);',
        '  float ndl = dot(normalize(vN), normalize(uSun));',
        '  float day = smoothstep(-0.2, 0.38, ndl);',
        '  vec3 col = mix(vec3(0.035, 0.05, 0.085), vec3(1.0), day);',
        '  float a = c.a * (0.16 + 0.84 * day);',
        '  gl_FragColor = vec4(col, a * 0.94);',
        '}',
      ].join('\n'),
      transparent: true, depthWrite: false, fog: false,
    });
    clouds = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.012, segments, Math.round(segments * 0.66)), cloudMat);
    group.add(clouds);
  }
  const air = buildAtmosphere(radius, 0x5aa8ff, sunDir);
  group.add(air);
  let haloMesh = null;
  if (glowMap && halo > 0) {
    haloMesh = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap, color: 0x4f8fff, transparent: true, opacity: 0.3,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    haloMesh.scale.set(radius * halo, radius * halo, 1);
    group.add(haloMesh);
  }
  return { group, surface, clouds, air, halo: haloMesh };
}
