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

// Complete Earth: textured surface, slowly drifting cloud layer, atmosphere
// rim and an optional soft halo sprite. Returns handles so the caller can
// rotate the surface and clouds independently.
export function buildEarth({ T, radius, glowMap = null, halo = 0, segments = 72, emissive = 0.42, sunDir = null }) {
  const group = new THREE.Group();
  const map = T && T.earth ? T.earth.map : null;
  const surfaceMat = new THREE.MeshStandardMaterial({
    map, roughness: 0.86, metalness: 0.0,
    emissive: 0x1b3c6a, emissiveIntensity: emissive, emissiveMap: map,
  });
  const surface = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, Math.round(segments * 0.66)), surfaceMat);
  group.add(surface);
  let clouds = null;
  if (T && T.earth && T.earth.clouds) {
    const cloudMat = new THREE.MeshStandardMaterial({
      map: T.earth.clouds, transparent: true, opacity: 0.94, depthWrite: false,
      roughness: 1, metalness: 0, emissive: 0xffffff, emissiveMap: T.earth.clouds, emissiveIntensity: 0.2,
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
