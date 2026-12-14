import * as THREE from 'three';

const MAX = 420;

function sparkTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class Effects {
  constructor(scene, { reducedMotion = false } = {}) {
    this.scene = scene;
    this.reducedMotion = reducedMotion;
    this.particles = [];
    this.positions = new Float32Array(MAX * 3);
    this.colors = new Float32Array(MAX * 3);
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setDrawRange(0, 0);
    this.material = new THREE.PointsMaterial({
      size: 1.1,
      map: sparkTexture(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  setReducedMotion(value) {
    this.reducedMotion = value;
  }

  burst(position, { count = 14, color = 0xd9a05b, speed = 14, life = 0.7, spread = 1 } = {}) {
    const total = this.reducedMotion ? Math.ceil(count * 0.4) : count;
    const tint = new THREE.Color(color);
    for (let i = 0; i < total; i += 1) {
      if (this.particles.length >= MAX) this.particles.shift();
      const dir = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5,
      ).normalize();
      this.particles.push({
        pos: new THREE.Vector3(position.x, position.y, position.z),
        vel: dir.multiplyScalar(speed * (0.35 + Math.random() * 0.9) * spread),
        life,
        maxLife: life,
        color: tint.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.15),
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const particle = this.particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      particle.pos.addScaledVector(particle.vel, dt);
      particle.vel.multiplyScalar(1 - Math.min(0.9, dl(dt)));
    }
    const count = Math.min(this.particles.length, MAX);
    for (let i = 0; i < count; i += 1) {
      const particle = this.particles[i];
      const fade = Math.max(0, particle.life / particle.maxLife);
      this.positions[i * 3] = particle.pos.x;
      this.positions[i * 3 + 1] = particle.pos.y;
      this.positions[i * 3 + 2] = particle.pos.z;
      this.colors[i * 3] = particle.color.r * fade;
      this.colors[i * 3 + 1] = particle.color.g * fade;
      this.colors[i * 3 + 2] = particle.color.b * fade;
    }
    this.geometry.setDrawRange(0, count);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }

  clear() {
    this.particles.length = 0;
    this.geometry.setDrawRange(0, 0);
  }
}

function dl(dt) {
  return Math.min(0.9, dt * 2.2);
}
