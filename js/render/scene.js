import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const QUALITY_PIXEL_RATIO = { niedrig: 1, mittel: 1.5, hoch: 2 };

function createStarfield(count) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const radius = 220 + Math.random() * 420;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    color.setHSL(0.09 + Math.random() * 0.02, Math.random() * 0.18, 0.55 + Math.random() * 0.4);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 2.1,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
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
  if (!context) {
    throw new Error('WebGL2 wird von diesem Browser nicht unterstützt.');
  }

  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_PIXEL_RATIO[quality] || 2));

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  scene.background = new THREE.Color(0x07080a);
  scene.fog = new THREE.FogExp2(0x07080a, 0.0055);

  const camera = new THREE.PerspectiveCamera(62, 1, 0.4, 1200);
  camera.position.set(0, 5, 16);

  const stars = createStarfield(1500);
  scene.add(stars);

  const hemi = new THREE.HemisphereLight(0x6a7b8f, 0x171a1f, 1.1);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xd8e2ec, 3.4);
  key.position.set(30, 55, 24);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xd9a05b, 1.2);
  rim.position.set(-18, 22, -30);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0x8a6a44, 1.0);
  fill.position.set(-34, -12, -26);
  scene.add(fill);

  const lamp = new THREE.PointLight(0xd9a05b, 120, 90, 2);
  lamp.position.set(0, 4, 8);
  scene.add(lamp);

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function setQuality(next) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_PIXEL_RATIO[next] || 2));
    resize();
  }

  resize();

  return {
    renderer,
    scene,
    camera,
    lamp,
    resize,
    setQuality,
    render() {
      renderer.render(scene, camera);
    },
  };
}
