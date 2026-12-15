import * as THREE from 'three';

const MAX_DUST = 420;
const MAX_SPARK = 260;
const RINGS = 8;

function sparkTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

class PointPool {
  constructor(scene, capacity, size, texture, blending) {
    this.capacity = capacity;
    this.items = [];
    this.positions = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geometry.setDrawRange(0, 0);
    const material = new THREE.PointsMaterial({
      size,
      map: texture,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.geometry = geometry;
    scene.add(this.points);
  }

  spawn(position, velocity, life, color, drag) {
    if (this.items.length >= this.capacity) this.items.shift();
    this.items.push({
      pos: position.clone(),
      vel: velocity.clone(),
      life,
      maxLife: life,
      color: color.clone(),
      drag,
    });
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const item = this.items[i];
      item.life -= dt;
      if (item.life <= 0) {
        this.items.splice(i, 1);
        continue;
      }
      item.pos.addScaledVector(item.vel, dt);
      item.vel.multiplyScalar(1 - Math.min(0.95, item.drag * dt));
      item.vel.y -= dt * 0.6;
    }
    const count = this.items.length;
    for (let i = 0; i < count; i += 1) {
      const item = this.items[i];
      const fade = Math.max(0, item.life / item.maxLife);
      this.positions[i * 3] = item.pos.x;
      this.positions[i * 3 + 1] = item.pos.y;
      this.positions[i * 3 + 2] = item.pos.z;
      this.colors[i * 3] = item.color.r * fade;
      this.colors[i * 3 + 1] = item.color.g * fade;
      this.colors[i * 3 + 2] = item.color.b * fade;
    }
    this.geometry.setDrawRange(0, count);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }

  clear() {
    this.items.length = 0;
    this.geometry.setDrawRange(0, 0);
  }
}

const ROCK_COLOR = new THREE.Color(0xa39a8d);
const DUST_COLOR = new THREE.Color(0xa89f93);
const SPARK_COLOR = new THREE.Color(0xd9a05b);

export class Effects {
  constructor(scene, { reducedMotion = false } = {}) {
    this.reducedMotion = reducedMotion;
    this.scene = scene;
    const texture = sparkTexture();
    this.dust = new PointPool(scene, MAX_DUST, 0.22, texture, THREE.NormalBlending);
    this.sparks = new PointPool(scene, MAX_SPARK, 0.16, texture, THREE.AdditiveBlending);
    this.rings = [];
    const ringGeometry = new THREE.RingGeometry(0.7, 0.95, 24);
    for (let i = 0; i < RINGS; i += 1) {
      const mesh = new THREE.Mesh(
        ringGeometry,
        new THREE.MeshBasicMaterial({
          color: 0xd9a05b,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      mesh.visible = false;
      scene.add(mesh);
      this.rings.push({ mesh, life: 0, maxLife: 1 });
    }
    this.ringIndex = 0;
  }

  setReducedMotion(value) {
    this.reducedMotion = Boolean(value);
  }

  setQuality(count) {
    this.budget = Math.max(40, Math.floor(count * 0.35));
  }

  // Rock dust and splinters at an impact point.
  crater(position, normal, strength = 1) {
    const amount = this.reducedMotion ? 6 : Math.round(14 * strength);
    for (let i = 0; i < amount; i += 1) {
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 4,
      ).addScaledVector(normal, 2 + Math.random() * 4 * strength);
      this.dust.spawn(position, velocity, 0.7 + Math.random() * 1.1, DUST_COLOR, 1.6);
    }
    for (let i = 0; i < Math.round(8 * strength); i += 1) {
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9,
      ).addScaledVector(normal, 4 + Math.random() * 9);
      this.sparks.spawn(position, velocity, 0.3 + Math.random() * 0.35, SPARK_COLOR, 2.2);
    }
  }

  splinters(position, strength = 1) {
    const amount = this.reducedMotion ? 4 : Math.round(10 * strength);
    for (let i = 0; i < amount; i += 1) {
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
      );
      this.sparks.spawn(position, velocity, 0.35 + Math.random() * 0.4, ROCK_COLOR, 1.2);
    }
  }

  pickup(position, color = 0xd9a05b) {
    this.ring(position, color, 1.1);
    for (let i = 0; i < 6; i += 1) {
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 2.4,
        Math.random() * 2.2,
        (Math.random() - 0.5) * 2.4,
      );
      this.sparks.spawn(position, velocity, 0.4, new THREE.Color(color), 1.4);
    }
  }

  ring(position, color = 0xd9a05b, life = 0.5, scale = 1) {
    const ring = this.rings[this.ringIndex];
    this.ringIndex = (this.ringIndex + 1) % this.rings.length;
    ring.mesh.position.copy(position);
    ring.mesh.material.color.set(color);
    ring.mesh.material.opacity = 0.8;
    ring.mesh.scale.setScalar(scale);
    ring.mesh.visible = true;
    ring.maxLife = life;
    ring.life = life;
    ring.mesh.quaternion.identity();
  }

  update(dt, camera) {
    this.dust.update(dt);
    this.sparks.update(dt);
    for (const ring of this.rings) {
      if (ring.life <= 0) continue;
      ring.life -= dt;
      const t = 1 - Math.max(0, ring.life / ring.maxLife);
      ring.mesh.scale.setScalar(0.4 + t * 2.2);
      ring.mesh.material.opacity = 0.8 * (1 - t);
      if (camera) ring.mesh.quaternion.copy(camera.quaternion);
      if (ring.life <= 0) ring.mesh.visible = false;
    }
  }

  clear() {
    this.dust.clear();
    this.sparks.clear();
    for (const ring of this.rings) {
      ring.life = 0;
      ring.mesh.visible = false;
    }
  }
}
