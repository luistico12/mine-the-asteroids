import * as THREE from 'three';

import { TUNING } from './config.js';
import { ASTEROID_SIZES, applyDamage, breakDown, createAsteroid, spawnSize } from './core/asteroids.js';
import { damageShip, regenShield, segmentSphereHit } from './core/collision.js';
import { addOre, cargoUnits, cargoValue, emptyCargo } from './core/inventory.js';
import { mulberry32 } from './core/rng.js';
import { queueRun } from './core/save.js';
import { cargoCapacityFor, damageFor, shieldCapacityFor, thrustFor } from './core/upgrades.js';
import { nextWave, waveConfig } from './core/waves.js';
import { Effects } from './render/effects.js';
import { createAsteroidMesh, createLaserMesh, createOreMesh, createShip } from './render/models.js';

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, -1);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export class Game {
  constructor({ space, save, persist, audio, net }) {
    this.space = space;
    this.scene = space.scene;
    this.camera = space.camera;
    this.save = save;
    this.persist = persist;
    this.audio = audio;
    this.net = net;
    this.ui = null;

    this.rng = mulberry32(1);
    this.effects = new Effects(this.scene, { reducedMotion: save.settings.reducedMotion });

    this.ship = {
      pos: new THREE.Vector3(0, 0, 0),
      vel: new THREE.Vector3(),
      dir: new THREE.Vector3(0, 0, -1),
      quat: new THREE.Quaternion(),
    };
    this.shipModel = createShip();
    this.shipModel.position.copy(this.ship.pos);
    this.scene.add(this.shipModel);

    this.cameraTarget = new THREE.Vector3(0, 4.6, 15);
    this.lookTarget = new THREE.Vector3(0, 0, -10);
    this.shake = 0;
    this.state = 'menu';
    this.clock = new THREE.Clock();
    this.time = 0;

    this.asteroids = [];
    this.lasers = [];
    this.oreChunks = [];

    this.keys = new Set();
    this.pointer = { x: 0, y: 0, has: false };
    this.touch = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, aimActive: false, fire: false, boost: false };
    this.input = { fire: false, boost: false };

    this.cargo = emptyCargo();
    this.capacity = cargoCapacityFor(save.upgrades.cargo);
    this.wave = 1;
    this.waveKills = 0;
    this.kills = 0;
    this.elapsed = 0;
    this.spawnTimer = 0;
    this.fireTimer = 0;
    this.boost = TUNING.boostCapacity;
    this.boosting = false;
    this.shield = shieldCapacityFor(save.upgrades.shield);
    this.shieldMax = this.shield;
    this.hull = 100;
    this.sinceHit = 99;
    this.pendingEnd = null;

    this.seedDecor();
    this.bindEvents();
  }

  attachUI(ui) {
    this.ui = ui;
    this.applySettings(this.save.settings);
  }

  // ---------- setup ----------

  bindEvents() {
    window.addEventListener('resize', () => this.space.resize());

    window.addEventListener('keydown', (event) => {
      if (event.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
      const code = event.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        if (this.state === 'playing') event.preventDefault();
      }
      if (code === 'Escape') {
        if (this.state === 'playing') this.pause();
        else if (this.state === 'paused') this.resume();
        return;
      }
      if (code === 'KeyF') {
        this.toggleFullscreen();
        return;
      }
      this.keys.add(code);
      if (code === 'Space' && this.state === 'playing') this.input.fire = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.boost = true;
    });

    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
      if (event.code === 'Space') this.input.fire = false;
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.input.boost = false;
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.input.fire = false;
      this.input.boost = false;
      if (this.state === 'playing') this.pause();
    });

    const canvas = this.space.renderer.domElement;
    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
      this.pointer.has = true;
    });
    canvas.addEventListener('pointerdown', (event) => {
      this.audio.ensure();
      if (event.pointerType === 'touch') return;
      if (this.state === 'playing') {
        this.input.fire = true;
        this.pointer.x = event.clientX;
        this.pointer.y = event.clientY;
        this.pointer.has = true;
      }
    });
    window.addEventListener('pointerup', (event) => {
      if (event.pointerType === 'touch') return;
      this.input.fire = false;
    });
  }

  seedDecor() {
    const rng = mulberry32(2026);
    for (let i = 0; i < 7; i += 1) {
      const angle = (i / 7) * Math.PI * 2 + rng() * 0.6;
      const radius = 40 + rng() * 30;
      const position = new THREE.Vector3(
        Math.cos(angle) * radius,
        (rng() - 0.5) * 22,
        Math.sin(angle) * radius - 18,
      );
      const size = ['L', 'M', 'S'][i % 3];
      const asteroid = createAsteroid(size, rng, position);
      asteroid.mesh = createAsteroidMesh(size, asteroid.seed, asteroid.rich);
      asteroid.mesh.position.copy(position);
      asteroid.mesh.rotation.set(rng() * 6, rng() * 6, rng() * 6);
      asteroid.velocity = new THREE.Vector3(0, 0, 0);
      asteroid.axis = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
      this.scene.add(asteroid.mesh);
      this.asteroids.push(asteroid);
    }
  }

  applySettings(settings) {
    this.effects.setReducedMotion(Boolean(settings.reducedMotion));
    this.space.setQuality(settings.quality);
    this.sensitivity = settings.sensitivity ?? 1;
    this.audio.setSound(settings.sound);
    this.audio.setMusic(settings.music);
    if (settings.music && this.state === 'playing') this.audio.startMusic();
  }

  toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      /* the browser may refuse fullscreen without a gesture */
    }
  }

  // ---------- screen state ----------

  showMenuBackdrop() {
    this.state = 'menu';
    this.clearRunObjects();
    this.shipModel.visible = true;
    this.shipModel.position.set(0, 0, 0);
    this.shipModel.rotation.set(0, 0, 0);
    this.effects.clear();
    this.seedDecor();
    this.audio.stopMusic();
  }

  startRun() {
    this.audio.ensure();
    this.clearRunObjects();
    this.rng = mulberry32((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);

    this.state = 'playing';
    this.ship.pos.set(0, 0, 0);
    this.ship.vel.set(0, 0, 0);
    this.ship.dir.set(0, 0, -1);
    this.ship.quat.identity();
    this.shipModel.visible = true;
    this.shipModel.position.set(0, 0, 0);
    this.shipModel.quaternion.identity();

    this.capacity = cargoCapacityFor(this.save.upgrades.cargo);
    this.shieldMax = shieldCapacityFor(this.save.upgrades.shield);
    this.shield = this.shieldMax;
    this.hull = 100;
    this.sinceHit = 99;
    this.cargo = emptyCargo();
    this.wave = 1;
    this.waveKills = 0;
    this.kills = 0;
    this.elapsed = 0;
    this.spawnTimer = 0.4;
    this.fireTimer = 0;
    this.boost = TUNING.boostCapacity;
    this.boosting = false;
    this.shake = 0;
    this.pendingEnd = null;
    this.input.fire = false;
    this.pointer.has = false;
    this.cameraTarget.set(0, TUNING.cameraUp, TUNING.cameraBack);
    this.effects.clear();

    for (let i = 0; i < 4; i += 1) this.spawnFromShell();
    this.audio.startMusic();
    this.ui?.enterRun();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.fire = false;
    this.audio.stopMusic();
    this.ui?.showPause(this.snapshot());
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.audio.startMusic();
    this.ui?.resumeRun();
  }

  endRun(reason = 'hull') {
    if (this.state !== 'playing' && this.state !== 'paused') return;
    const earned = cargoValue(this.cargo);
    const ore = cargoUnits(this.cargo);
    const duration = Math.round(this.elapsed);

    this.save.money += earned;
    this.save.runsPlayed += 1;
    this.save.best.money = Math.max(this.save.best.money, earned);
    this.save.best.wave = Math.max(this.save.best.wave, this.wave);

    const run = { money: earned, wave: this.wave, ore_mined: ore, duration_seconds: duration };
    queueRun(this.save, run);
    this.persist();

    this.state = 'over';
    this.input.fire = false;
    this.audio.stopMusic();
    this.shipModel.visible = false;
    this.effects.burst(this.ship.pos, { count: 40, color: 0xd9a05b, speed: 26, life: 1.1 });
    this.ui?.showResults({
      reason,
      earned,
      wave: this.wave,
      ore,
      duration,
      total: this.save.money,
      pending: this.save.pendingRuns.length,
    });
    this.ui?.flushRuns();
  }

  quitToMenu() {
    this.state = 'menu';
    this.shipModel.visible = true;
    this.audio.stopMusic();
    this.showMenuBackdrop();
    this.ui?.showMenu();
  }

  clearRunObjects() {
    for (const asteroid of this.asteroids) this.scene.remove(asteroid.mesh);
    for (const laser of this.lasers) this.scene.remove(laser.mesh);
    for (const chunk of this.oreChunks) this.scene.remove(chunk.mesh);
    this.asteroids = [];
    this.lasers = [];
    this.oreChunks = [];
    this.effects.clear();
  }

  // ---------- loop ----------

  start() {
    this.clock.start();
    const frame = () => {
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.time += dt;
      if (this.state === 'playing') this.updatePlaying(dt);
      else if (this.state === 'paused') this.updatePaused(dt);
      else this.updateBackground(dt);
      this.effects.update(dt);
      this.space.render();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  updatePaused(dt) {
    this.shake = Math.max(0, this.shake - dt * 2);
  }

  updateBackground(dt) {
    for (const asteroid of this.asteroids) {
      asteroid.mesh.position.addScaledVector(asteroid.velocity, dt);
      asteroid.mesh.rotation.x += asteroid.spin * dt * 0.25;
      asteroid.mesh.rotation.y += asteroid.spin * dt * 0.18;
    }
    if (this.state === 'menu') {
      this.shipModel.rotation.y += dt * 0.12;
      const radius = 13.5;
      const angle = this.time * 0.07;
      this.camera.position.set(Math.sin(angle) * radius, 4.4 + Math.sin(this.time * 0.4) * 0.6, Math.cos(angle) * radius);
      this.camera.lookAt(0, 0.4, 0);
      this.shipModel.position.set(0, Math.sin(this.time * 0.7) * 0.25, 0);
    }
    this.space.lamp.position.set(0, 4, 8);
  }

  snapshot() {
    return {
      shield: this.shield,
      shieldMax: this.shieldMax,
      hull: this.hull,
      money: this.save.money + cargoValue(this.cargo),
      ore: cargoUnits(this.cargo),
      capacity: this.capacity,
      wave: this.wave,
      boost: this.boost / TUNING.boostCapacity,
    };
  }

  updatePlaying(dt) {
    this.elapsed += dt;
    this.updateAim(dt);
    this.updateShip(dt);
    this.updateCamera(dt);
    this.updateWeapons(dt);
    this.updateAsteroids(dt);
    this.updateOre(dt);
    this.updateWaves(dt);
    this.updateShield(dt);
    this.updateFlames();
    this.space.lamp.position.copy(this.ship.pos).add(new THREE.Vector3(0, 4, 8));
    this.ui?.updateHud(this.snapshot());

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.8);
  }

  updateAim(dt) {
    let ndcX = 0;
    let ndcY = 0;
    const sensitivity = this.sensitivity ?? 1;

    if (this.touch.aimActive) {
      ndcX = this.touch.aimX * 0.9;
      ndcY = this.touch.aimY * 0.9;
    } else if (this.pointer.has) {
      ndcX = ((this.pointer.x / window.innerWidth) * 2 - 1) * sensitivity;
      ndcY = (-(this.pointer.y / window.innerHeight) * 2 + 1) * sensitivity;
    }

    this.camera.updateMatrixWorld();
    const target = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(this.camera);
    const ray = target.sub(this.camera.position).normalize();
    const aimPoint = this.camera.position.clone().addScaledVector(ray, 60);
    this.ship.dir.copy(aimPoint.sub(this.ship.pos));
    if (this.ship.dir.lengthSq() < 0.001) this.ship.dir.set(0, 0, -1);
    this.ship.dir.normalize();

    const desired = new THREE.Quaternion().setFromUnitVectors(FORWARD, this.ship.dir);
    const turn = 1 - Math.exp(-10 * dt);
    this.ship.quat.slerp(desired, turn);
    this.shipModel.quaternion.copy(this.ship.quat);
  }

  updateShip(dt) {
    const forwardInput = clamp(
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
        this.touch.moveY,
      -1,
      1,
    );
    const strafeInput = clamp(
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
        this.touch.moveX,
      -1,
      1,
    );

    const wantsBoost = this.input.boost || this.touch.boost;
    this.boosting = wantsBoost && this.boost > 0.02 && forwardInput >= 0;

    if (this.boosting) {
      this.boost = Math.max(0, this.boost - dt);
    } else {
      this.boost = Math.min(TUNING.boostCapacity, this.boost + TUNING.boostRecharge * dt);
    }

    const thrust = thrustFor(this.save.upgrades.engine) * (this.boosting ? TUNING.boostFactor : 1);
    const forward = this.ship.dir;
    const right = new THREE.Vector3().crossVectors(forward, UP).normalize();

    const accel = new THREE.Vector3()
      .addScaledVector(forward, forwardInput)
      .addScaledVector(right, strafeInput);
    if (accel.lengthSq() > 0) accel.normalize().multiplyScalar(thrust);

    this.ship.vel.addScaledVector(accel, dt);
    this.ship.vel.multiplyScalar(Math.exp(-1.15 * dt));
    const speed = this.ship.vel.length();
    if (speed > TUNING.maxSpeed) this.ship.vel.multiplyScalar(TUNING.maxSpeed / speed);
    this.ship.pos.addScaledVector(this.ship.vel, dt);

    const distance = this.ship.pos.length();
    if (distance > TUNING.shipLimit) {
      this.ship.pos.setLength(TUNING.shipLimit);
      const normal = this.ship.pos.clone().normalize();
      const outward = this.ship.vel.dot(normal);
      if (outward > 0) this.ship.vel.addScaledVector(normal, -outward);
    }

    this.shipModel.position.copy(this.ship.pos);
    const bank = -strafeInput * 0.3;
    const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), bank);
    this.shipModel.quaternion.copy(this.ship.quat).multiply(roll);
    this.fireTimer -= dt;
  }

  updateCamera(dt) {
    const portrait = window.innerWidth < 720;
    const back = portrait ? TUNING.cameraBack + 7 : TUNING.cameraBack;
    const up = portrait ? TUNING.cameraUp + 1.5 : TUNING.cameraUp;
    const desired = this.ship.pos.clone().add(new THREE.Vector3(0, up, back));
    const blend = 1 - Math.exp(-7 * dt);
    this.cameraTarget.lerp(desired, blend);

    const shakeAmount = this.effects.reducedMotion ? 0 : this.shake;
    const offset = new THREE.Vector3(
      (Math.random() - 0.5) * shakeAmount,
      (Math.random() - 0.5) * shakeAmount,
      (Math.random() - 0.5) * shakeAmount * 0.5,
    );
    this.camera.position.copy(this.cameraTarget).add(offset);
    this.lookTarget.copy(this.cameraTarget).add(new THREE.Vector3(0, -4.2, -20));
    this.camera.lookAt(this.lookTarget);
    this.camera.updateMatrixWorld();
  }

  updateWeapons(dt) {
    if (this.input.fire && this.fireTimer <= 0) {
      this.fireTimer = TUNING.fireCooldown;
      this.shoot();
    }
    if (this.fireTimer < 0) this.fireTimer = 0;

    for (let i = this.lasers.length - 1; i >= 0; i -= 1) {
      const laser = this.lasers[i];
      laser.prev.copy(laser.pos);
      laser.pos.addScaledVector(laser.vel, dt);
      laser.life -= dt;
      laser.mesh.position.copy(laser.pos);
      laser.mesh.quaternion.copy(laser.quat);

      let hit = false;
      for (const asteroid of this.asteroids) {
        if (segmentSphereHit(laser.prev, laser.pos, asteroid.mesh.position, asteroid.radius + 0.9)) {
          this.damageAsteroid(asteroid, laser.damage, laser.pos);
          hit = true;
          break;
        }
      }
      if (hit || laser.life <= 0) {
        this.scene.remove(laser.mesh);
        this.lasers.splice(i, 1);
      }
    }
  }

  shoot() {
    const mesh = createLaserMesh();
    const dir = this.ship.dir.clone();
    const pos = this.ship.pos.clone().addScaledVector(dir, 3.4);
    mesh.position.copy(pos);
    mesh.quaternion.setFromUnitVectors(FORWARD, dir);
    this.scene.add(mesh);
    this.lasers.push({
      mesh,
      pos,
      prev: pos.clone(),
      vel: dir.clone().multiplyScalar(TUNING.laserSpeed),
      quat: mesh.quaternion.clone(),
      life: TUNING.laserLife,
      damage: damageFor(this.save.upgrades.laser),
    });
    this.audio.laser();
  }

  damageAsteroid(asteroid, damage, point) {
    const result = applyDamage(asteroid, damage);
    asteroid.hp = result.hp;
    this.effects.burst(point, { count: 6, color: 0xffc978, speed: 11, life: 0.3 });
    if (result.destroyed) {
      this.breakAsteroid(asteroid);
    } else {
      asteroid.mesh.scale.setScalar(0.93 + 0.07 * (asteroid.hp / asteroid.maxHp));
    }
  }

  breakAsteroid(asteroid) {
    const position = asteroid.mesh.position.clone();
    this.removeAsteroid(asteroid);

    const result = breakDown(asteroid, this.rng);
    const size = asteroid.size;
    this.audio.impact(size);
    this.effects.burst(position, {
      count: size === 'L' ? 26 : size === 'M' ? 16 : 10,
      color: 0xb4a894,
      speed: size === 'L' ? 18 : 13,
      life: 0.75,
    });
    this.shake += size === 'L' ? 0.55 : size === 'M' ? 0.32 : 0.18;

    for (const childSize of result.children) {
      const offset = new THREE.Vector3(
        (this.rng() - 0.5) * asteroid.radius,
        (this.rng() - 0.5) * asteroid.radius,
        (this.rng() - 0.5) * asteroid.radius,
      );
      const childAsteroid = createAsteroid(childSize, this.rng, position.clone().add(offset));
      childAsteroid.velocity = asteroid.velocity
        ? asteroid.velocity.clone().multiplyScalar(0.6).add(offset.clone().normalize().multiplyScalar(4.5))
        : new THREE.Vector3(0, 0, 3);
      this.addAsteroid(childAsteroid);
    }

    for (const chunk of result.ore) {
      this.spawnOre(position, chunk.type);
    }

    this.kills += 1;
    this.waveKills += 1;
  }

  updateAsteroids(dt) {
    for (let i = this.asteroids.length - 1; i >= 0; i -= 1) {
      const asteroid = this.asteroids[i];
      asteroid.mesh.position.addScaledVector(asteroid.velocity, dt);
      asteroid.mesh.rotation.x += asteroid.spin * dt;
      asteroid.mesh.rotation.y += asteroid.spin * dt * 0.7;

      const toShip = asteroid.mesh.position.distanceTo(this.ship.pos);
      if (toShip < asteroid.radius * 0.82 + TUNING.shipRadius) {
        this.ramShip(asteroid);
        continue;
      }
      if (asteroid.mesh.position.length() > 240) {
        this.removeAsteroid(asteroid);
      }
    }
  }

  ramShip(asteroid) {
    const size = asteroid.size;
    const damage = 8 + ASTEROID_SIZES[size].radius * 2;
    const point = asteroid.mesh.position.clone();
    this.removeAsteroid(asteroid);

    this.effects.burst(point, { count: 18, color: 0xc2543f, speed: 16, life: 0.6 });
    this.shake += 0.9;
    this.sinceHit = 0;
    const result = damageShip({ shield: this.shield, hull: this.hull }, damage);
    this.shield = result.shield;
    this.hull = result.hull;
    this.audio.impact('L');
    this.ui?.flashDamage(result.hullDamage > 0);

    if (result.dead) {
      this.endRun('hull');
    }
  }

  spawnOre(position, type) {
    const mesh = createOreMesh(type);
    const offset = new THREE.Vector3(
      (this.rng() - 0.5) * 3,
      (this.rng() - 0.5) * 3,
      (this.rng() - 0.5) * 3,
    );
    const start = position.clone().add(offset);
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.oreChunks.push({
      mesh,
      pos: start,
      vel: new THREE.Vector3((this.rng() - 0.5) * 5, (this.rng() - 0.5) * 5, (this.rng() - 0.5) * 5),
      type,
      delay: TUNING.oreHomingDelay,
      life: 12,
    });
  }

  updateOre(dt) {
    for (let i = this.oreChunks.length - 1; i >= 0; i -= 1) {
      const chunk = this.oreChunks[i];
      chunk.life -= dt;
      chunk.delay -= dt;
      const toShip = this.ship.pos.clone().sub(chunk.pos);
      const distance = toShip.length();

      if (chunk.delay <= 0) {
        toShip.normalize();
        chunk.vel.addScaledVector(toShip, 60 * dt);
        const speed = chunk.vel.length();
        if (speed > TUNING.oreSpeed) chunk.vel.multiplyScalar(TUNING.oreSpeed / speed);
        chunk.vel.multiplyScalar(1 - 0.6 * dt);
      }
      chunk.pos.addScaledVector(chunk.vel, dt);
      chunk.mesh.position.copy(chunk.pos);
      chunk.mesh.rotation.y += dt * 3;
      chunk.mesh.rotation.x += dt * 1.6;

      if (distance < 4) {
        const result = addOre(this.cargo, chunk.type, 1, this.capacity);
        if (result.added > 0) {
          this.cargo = result.cargo;
          this.audio.ore();
          this.effects.burst(this.ship.pos, { count: 4, color: 0xd9a05b, speed: 5, life: 0.3 });
        } else {
          this.ui?.toast('Frachtraum voll. Erst Run beenden oder Hangar ausbauen.');
        }
        this.scene.remove(chunk.mesh);
        this.oreChunks.splice(i, 1);
        continue;
      }
      if (chunk.life <= 0) {
        this.scene.remove(chunk.mesh);
        this.oreChunks.splice(i, 1);
      }
    }
  }

  updateWaves(dt) {
    const config = waveConfig(this.wave);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.asteroids.length < config.maxAsteroids) {
      for (let i = 0; i < config.batch; i += 1) {
        if (this.asteroids.length < config.maxAsteroids) this.spawnFromShell();
      }
      this.spawnTimer = config.interval;
    }

    const advanced = nextWave(this.wave, this.waveKills);
    if (advanced.advanced) {
      this.wave = advanced.wave;
      this.waveKills = 0;
      this.spawnTimer = 0.6;
      this.ui?.banner(`Welle ${this.wave}`, 'Das Feld wird dichter.');
      this.audio.alarm();
    }
  }

  updateShield(dt) {
    this.sinceHit += dt;
    this.shield = regenShield({
      shield: this.shield,
      capacity: this.shieldMax,
      sinceHit: this.sinceHit,
      dt,
      delay: TUNING.shieldRegenDelay,
      rate: TUNING.shieldRegenRate,
    });
  }

  updateFlames() {
    const power = this.boosting ? 1.5 : this.ship.vel.length() / 22;
    this.shipModel.userData.flames?.forEach((flame) => {
      const amount = clamp(0.15 + power, 0, 2);
      flame.scale.set(1, 1, amount);
      flame.material.opacity = clamp(0.12 + power * 0.55, 0, 0.9);
    });
  }

  spawnFromShell() {
    const config = waveConfig(this.wave);
    const radius = Math.min(86, 46 + this.wave * 3);
    const direction = new THREE.Vector3(
      Math.random() * 2 - 1,
      Math.random() * 2 - 1,
      Math.random() * 1.4 - 1.2,
    );
    if (direction.lengthSq() < 1e-4) direction.set(0, 0, -1);
    direction.normalize();
    // Most rock comes from ahead of the ship, a few from the sides.
    if (direction.z > 0.35 && Math.random() < 0.7) direction.z *= -1;

    const position = this.ship.pos.clone().add(direction.clone().multiplyScalar(radius));
    const size = spawnSize(this.rng, this.wave);
    const asteroid = createAsteroid(size, this.rng, position);
    const aim = this.ship.pos.clone();
    const inward = aim.sub(position).normalize();
    const speed = Math.min(9, 4.5 + this.wave * 0.35) + Math.random() * config.driftMax;
    asteroid.velocity = inward.multiplyScalar(speed).add(
      new THREE.Vector3(
        (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 1.4,
      ),
    );
    this.addAsteroid(asteroid);
  }

  addAsteroid(asteroid) {
    asteroid.mesh = createAsteroidMesh(asteroid.size, asteroid.seed, asteroid.rich);
    asteroid.mesh.position.copy(asteroid.position);
    asteroid.mesh.rotation.set(this.rng() * 6.28, this.rng() * 6.28, this.rng() * 6.28);
    this.scene.add(asteroid.mesh);
    this.asteroids.push(asteroid);
  }

  removeAsteroid(asteroid) {
    const index = this.asteroids.indexOf(asteroid);
    if (index >= 0) this.asteroids.splice(index, 1);
    this.scene.remove(asteroid.mesh);
  }
}
