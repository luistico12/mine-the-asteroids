import * as THREE from 'three';

// Soft blue rim glow around a planet. Uses a slightly larger sphere rendered
// from the inside: the planet hides the middle, only the lit limb stays visible.
export function buildAtmosphere(radius, color = 0x52a8ff) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) } },
    vertexShader: [
      'varying vec3 vN; varying vec3 vV;',
      'void main() {',
      '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
      '  vN = normalize(normalMatrix * normal);',
      '  vV = normalize(-mv.xyz);',
      '  gl_Position = projectionMatrix * mv;',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uColor; varying vec3 vN; varying vec3 vV;',
      'void main() {',
      '  float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));',
      '  rim = pow(clamp(rim, 0.0, 1.0), 2.6);',
      '  gl_FragColor = vec4(uColor * (0.35 + rim * 1.25), rim * 0.9);',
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
export function buildEarth({ T, radius, glowMap = null, halo = 0, segments = 72, emissive = 0.42 }) {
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
  const air = buildAtmosphere(radius, 0x5aa8ff);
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
