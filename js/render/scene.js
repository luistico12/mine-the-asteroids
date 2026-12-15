import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAMERA, VIEW } from '../config.js';

const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = `
  varying vec3 vDir;
  void main() {
    float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 low = vec3(0.031, 0.035, 0.043);
    vec3 mid = vec3(0.059, 0.066, 0.082);
    vec3 high = vec3(0.021, 0.023, 0.027);
    vec3 col = mix(low, mid, smoothstep(0.0, 0.55, h));
    col = mix(col, high, smoothstep(0.55, 1.0, h));
    float glow = pow(max(0.0, dot(normalize(vDir), normalize(vec3(0.55, 0.78, -0.32)))), 5.0);
    col += vec3(0.11, 0.07, 0.035) * glow;
    float haze = pow(max(0.0, dot(normalize(vDir), normalize(vec3(-0.7, -0.2, 0.45)))), 2.2);
    col += vec3(0.035, 0.045, 0.06) * haze;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function createStars(count) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const radius = 260;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    const warm = Math.random();
    color.setRGB(0.75 + warm * 0.2, 0.72 + warm * 0.18, 0.7 + warm * 0.12);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 1.9,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  return new THREE.Points(geometry, material);
}

export function createSpace(canvas, { quality = 'hoch' } = {}) {
  const context = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  if (!context) throw new Error('WebGL2 wird von diesem Browser nicht unterstützt.');

  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07080a);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.28;

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 16),
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  sky.frustumCulled = false;
  scene.add(sky);
  scene.add(createStars(1400));

  const sun = new THREE.DirectionalLight(0xf2e6d2, 2.2);
  sun.position.set(38, 52, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 160;
  sun.shadow.camera.left = -34;
  sun.shadow.camera.right = 34;
  sun.shadow.camera.top = 34;
  sun.shadow.camera.bottom = -34;
  sun.shadow.bias = -0.0016;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.HemisphereLight(0x6b7a8c, 0x12141a, 0.6);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xd9a05b, 0.65);
  rim.position.set(-30, 18, -34);
  scene.add(rim);

  let current = VIEW[quality] ? quality : 'hoch';
  let composer = null;
  let bloomPass = null;

  function ensureComposer() {
    if (composer) return composer;
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.24, 0.5, 1.05);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    return composer;
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(width, height);
    if (bloomPass) bloomPass.setSize(width, height);
  }

  function setQuality(next) {
    if (!VIEW[next]) return;
    current = next;
    const view = VIEW[current];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = view.shadows;
    sun.castShadow = view.shadows;
    scene.traverse((object) => {
      if (object.material) object.material.needsUpdate = true;
    });
    resize();
  }

  function render() {
    const view = VIEW[current];
    if (view.bloom) {
      ensureComposer().render();
    } else {
      renderer.render(scene, camera);
    }
  }

  setQuality(quality);
  resize();

  return {
    renderer,
    scene,
    camera,
    sun,
    sky,
    resize,
    setQuality,
    render,
    get view() {
      return VIEW[current];
    },
  };
}
