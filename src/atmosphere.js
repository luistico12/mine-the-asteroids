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
