import * as THREE from 'three';

import {
  CONTRACT,
  MUSEUM,
  MUSEUM_CHANCE,
  PLAYER,
  SHIP,
  TUNING,
  WORLD,
} from './config.js';
import { generateAsteroid } from './core/asteroid.js';
import { addExhibit, MAX_HOLES, queueRun } from './core/save.js';
import { campaignStatus, dayOver, drainAir } from './core/day.js';
import {
  airTier,
  buyAir as buyAirLevel,
  buyGun as buyGunLevel,
  buySpeed as buySpeedLevel,
  buyTool as buyToolLevel,
  gunTier,
  saleValue,
  speedTier,
  toolTier,
} from './core/economy.js';
import { buildSmoothChunkMesh } from './core/smooth.js';
import { Effects } from './render/effects.js';
import { createMoonMaterial, createMoonRockGeometry, loadMoonTextures } from './render/moon.js';
import {
  createBolt,
  createBoulderGeometry,
  createLander,
  createOreGeometry,
  createPatrolShip,
  createTool,
} from './render/models.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const radialUp = (position, target) => target.copy(position).normalize();

const RADIO = [
  'Erde: „Status?“ Du: „Es läuft.“ Erde: „Wie viel?“ Du: „Es läuft.“',
  'Erde: „Wir haben da eine Frage.“ Du: „Nein.“',
  'Erde: „Der Countdown läuft.“ Du: „Ich weiß.“',
  'Erde: „Können wir helfen?“ Du: „Ihr könntet still sein.“',
  'Erde: „Die Ausschreibung war für eine Firma.“ Du: „Und?“',
  'Erde: „Das Gestein sieht von hier klein aus.“ Du: „Von hier auch.“',
  'Erde: „Bleib in der Halle.“ Du: „Es gibt keine Halle.“',
];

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

    this.state = 'menu';
    this.clock = new THREE.Clock();
    this.time = 0;
    this.shake = 0;
    this.bob = 0;
    this.radioTimer = 14;

    this.field = null;
    this.originalCells = null;
    this.radius = WORLD.radius;
    this.chunks = new Map();
    this.dirty = new Set();
    this.buildQueue = [];
    this.queued = new Set();
    this.volumeStart = 0;
    this.remaining = 0;
    this.removed = 0;
    this.runRemoved = 0;
    this.saveTimer = 0;

    this.cargo = { iron: 0, crystal: 0, rare: 0 };
    this.sold = 0;
    this.day = 1;
    this.air = 0;
    this.playTime = 0;

    this.player = {
      pos: new THREE.Vector3(0, 60, 0),
      vel: new THREE.Vector3(),
      grounded: false,
      up: new THREE.Vector3(0, 1, 0),
    };
    this.forward = new THREE.Vector3(0, 0, -1);
    this.pitch = 0;
    this.keys = new Set();
    this.input = { mine: false, jet: false };
    this.touch = {
      x: 0,
      y: 0,
      mine: false,
      jet: false,
      minePulse: 0,
      jetPulse: 0,
      movePulse: 0,
      movePulseX: 0,
      movePulseY: 0,
    };
    this.pointerLocked = false;
    this.mineTimer = 0;
    this.toolSwing = 0;
    this.nearLander = false;
    this.deadlineWarned = false;

    this.effects = new Effects(this.scene, { reducedMotion: save.settings.reducedMotion });
    this.moonTextures = loadMoonTextures(this.space.renderer);
    this.terrainMaterial = createMoonMaterial(this.moonTextures, {
      vertexColors: true,
      bumpScale: 0.5,
      triplanar: true,
    });

    this.camera.add(this.createToolMount());
    this.scene.add(this.camera);

    this.debris = [];
    this.debrisMesh = new THREE.InstancedMesh(
      createBoulderGeometry(11, 1),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }),
      TUNING.debris,
    );
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisMesh.frustumCulled = false;
    this.debrisMesh.castShadow = true;
    this.debrisMesh.receiveShadow = true;
    this.scene.add(this.debrisMesh);
    this.dummy = new THREE.Object3D();

    this.oreMesh = new THREE.InstancedMesh(
      createOreGeometry(),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.35,
        metalness: 0.4,
        emissive: 0x2a1d0c,
        emissiveIntensity: 0.4,
      }),
      TUNING.debris + 20,
    );
    this.oreMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.oreMesh.frustumCulled = false;
    this.oreMesh.count = 0;
    this.scene.add(this.oreMesh);
    this.pickups = [];

    this.bolts = [];
    for (let i = 0; i < TUNING.rockets; i += 1) {
      const mesh = createBolt();
      mesh.visible = false;
      this.scene.add(mesh);
      this.bolts.push({ mesh, active: false, t: 0, duration: 0.4, from: new THREE.Vector3(), to: new THREE.Vector3() });
    }
    this.gunTimer = 0;
    this.gunSide = 0;

    this.lander = createLander();
    this.lander.visible = false;
    this.scene.add(this.lander);

    this.ship = createPatrolShip();
    this.scene.add(this.ship);
    this.shipAngle = 0.9;
    this.shipTimer = SHIP.shotInterval * 0.5;
    this.shipBolts = [];
    for (let i = 0; i < SHIP.tracers; i += 1) {
      const mesh = createBolt();
      mesh.visible = false;
      this.scene.add(mesh);
      this.shipBolts.push({ mesh, active: false, t: 0, duration: 0.6, from: new THREE.Vector3(), to: new THREE.Vector3() });
    }
    this.shipTargetVector = new THREE.Vector3();

    this.bindEvents();
    this.showMenuBackdrop();
  }

  attachUI(ui) {
    this.ui = ui;
    this.applySettings(this.save.settings);
    this.setToolModel();
  }

  createToolMount() {
    this.toolMount = new THREE.Group();
    this.toolMount.position.set(0.3, -0.3, -0.5);
    this.toolMount.scale.setScalar(0.4);
    this.tool = createTool(this.save.upgrades.tool);
    this.tool.rotation.set(-0.12, -0.32, 0.22);
    this.toolMount.add(this.tool);
    return this.toolMount;
  }

  setToolModel() {
    if (this.tool) this.toolMount.remove(this.tool);
    this.tool = createTool(this.save.upgrades.tool);
    this.tool.rotation.set(-0.12, -0.32, 0.22);
    this.toolMount.add(this.tool);
  }

  // ---------- setup and input ----------

  bindEvents() {
    window.addEventListener('resize', () => this.space.resize());

    window.addEventListener('keydown', (event) => {
      if (event.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) {
        return;
      }
      this.keys.add(event.code);
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.input.jet = true;
      if (event.code === 'Escape' && this.state === 'playing') {
        this.pause();
        // Keep the same keypress from reaching the UI handler, which would
        // otherwise see the fresh pause state and resume immediately.
        event.stopImmediatePropagation();
      }
      if (event.code === 'KeyE' && this.state === 'playing') this.tryEnterLander();
      if (event.code === 'Space' && this.state === 'playing') {
        event.preventDefault();
        this.jump();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        this.input.jet = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      }
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.input.mine = false;
      this.input.jet = false;
      if (this.state === 'playing') this.pause();
    });

    const canvas = this.space.renderer.domElement;
    canvas.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      this.audio.ensure();
      if (this.state === 'playing') this.input.mine = true;
      if (!this.pointerLocked && !this.ui?.mobile && this.save.settings.control !== 'touch') this.lockPointer();
    });
    window.addEventListener('mouseup', () => {
      this.input.mine = false;
    });
    document.addEventListener('pointerlockchange', () => {
      const wasLocked = this.pointerLocked;
      this.pointerLocked = document.pointerLockElement === canvas;
      // Esc releases pointer lock before the key reaches the page, so losing
      // the lock during play is the desktop pause gesture.
      if (wasLocked && !this.pointerLocked && this.state === 'playing') this.pause();
    });
    window.addEventListener('mousemove', (event) => {
      if (!this.pointerLocked) return;
      const sens = 0.0022 * (this.save.settings.sensitivity ?? 1);
      this.look(event.movementX * sens, event.movementY * sens);
    });
    window.addEventListener('contextmenu', (event) => event.preventDefault());
    const saveOnLeave = () => {
      if (this.state === 'playing' || this.state === 'paused') this.saveRun();
    };
    window.addEventListener('pagehide', saveOnLeave);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') saveOnLeave();
    });
  }

  lockPointer() {
    const canvas = this.space.renderer.domElement;
    const request = canvas.requestPointerLock?.();
    if (request && typeof request.catch === 'function') request.catch(() => {});
  }

  applySettings(settings) {
    this.effects.setReducedMotion(settings.reducedMotion);
    this.space.setQuality(settings.quality);
    this.effects.setQuality(this.space.view.particles);
    this.audio.setSound(settings.sound);
    this.audio.setMusic(settings.music);
  }

  look(dx, dy) {
    const up = radialUp(this.player.pos, new THREE.Vector3());
    this.forward.applyAxisAngle(up, -dx);
    this.forward.addScaledVector(up, -this.forward.dot(up));
    if (this.forward.lengthSq() < 1e-6) this.forward.set(0, 0, -1);
    this.forward.normalize();
    this.pitch = clamp(this.pitch - dy, -1.45, 1.4);
  }

  pressMine(down) {
    this.touch.mine = Boolean(down);
    if (down) this.touch.minePulse = Math.max(this.touch.minePulse, 0.36);
  }

  pressJet(down) {
    this.touch.jet = Boolean(down);
    if (down) this.touch.jetPulse = Math.max(this.touch.jetPulse, 0.32);
  }

  tapDirection(x, y) {
    this.touch.movePulse = Math.max(this.touch.movePulse, 0.24);
    this.touch.movePulseX = x;
    this.touch.movePulseY = y;
  }

  resetTouch() {
    this.touch.x = 0;
    this.touch.y = 0;
    this.touch.mine = false;
    this.touch.jet = false;
    this.touch.minePulse = 0;
    this.touch.jetPulse = 0;
    this.touch.movePulse = 0;
    this.touch.movePulseX = 0;
    this.touch.movePulseY = 0;
  }

  // ---------- world ----------

  buildWorld() {
    const asteroid = generateAsteroid({ grid: WORLD.grid, radius: WORLD.radius, seed: WORLD.seed });
    this.field = asteroid.field;
    this.originalCells = asteroid.field.cells.slice();
    this.radius = WORLD.radius;
    this.volumeStart = asteroid.volume;
    this.pickups.length = 0;
    this.oreMesh.count = 0;
    this.clearDebris();
    this.clearChunks();
    this.lander.position.set(asteroid.landing.x, asteroid.landing.y, asteroid.landing.z);
    this.lander.visible = true;
    if (this.menuRock) this.menuRock.visible = false;
    this.spawn = asteroid.spawn;
    this.effects.clear();
    this.replayHoles();
  }

  replayHoles() {
    let removed = 0;
    for (const hole of this.save.world.holes) {
      removed += this.field.removeSphere({ x: hole.x, y: hole.y, z: hole.z }, hole.r).removed;
    }
    this.removed = removed;
    this.remaining = Math.max(0, this.volumeStart - removed);
  }

  clearChunks() {
    for (const chunk of this.chunks.values()) {
      if (!chunk.mesh) continue;
      this.scene.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
    }
    this.chunks.clear();
    this.dirty.clear();
    this.buildQueue.length = 0;
    this.queued.clear();
  }

  clearDebris() {
    for (const item of this.debris) item.active = false;
    for (let i = 0; i < TUNING.debris; i += 1) {
      this.dummy.position.set(0, 0, 0);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
  }

  chunkKey(x, y, z) {
    return `${x},${y},${z}`;
  }

  chunkCenter(x, y, z) {
    const size = WORLD.chunk;
    const half = this.field ? this.field.half : WORLD.grid / 2;
    return new THREE.Vector3(
      x * size - half + size / 2,
      y * size - half + size / 2,
      z * size - half + size / 2,
    );
  }

  refreshChunks(budget = 2) {
    if (!this.field) return;
    const size = WORLD.chunk;
    const perAxis = this.field.chunksPerAxis;
    const range = this.space.view.distance;
    const player = this.player.pos;
    const needed = new Set();
    const px = Math.floor((player.x + this.field.half) / size);
    const py = Math.floor((player.y + this.field.half) / size);
    const pz = Math.floor((player.z + this.field.half) / size);
    const reach = Math.ceil(range / size) + 1;

    for (let z = Math.max(0, pz - reach); z <= Math.min(perAxis - 1, pz + reach); z += 1) {
      for (let y = Math.max(0, py - reach); y <= Math.min(perAxis - 1, py + reach); y += 1) {
        for (let x = Math.max(0, px - reach); x <= Math.min(perAxis - 1, px + reach); x += 1) {
          const center = this.chunkCenter(x, y, z);
          if (Math.abs(center.length() - this.radius) > 20) continue;
          if (center.distanceTo(player) > range) continue;
          const key = this.chunkKey(x, y, z);
          needed.add(key);
          if (!this.chunks.has(key) && !this.queued.has(key)) {
            this.queued.add(key);
            this.buildQueue.push({ key, x, y, z });
          }
        }
      }
    }

    for (const [key, chunk] of this.chunks) {
      if (needed.has(key)) continue;
      if (chunk.mesh) {
        this.scene.remove(chunk.mesh);
        chunk.mesh.geometry.dispose();
      }
      this.chunks.delete(key);
    }

    this.buildQueue.sort((a, b) => this.chunkCenter(a.x, a.y, a.z).distanceTo(player) - this.chunkCenter(b.x, b.y, b.z).distanceTo(player));
    let built = 0;
    while (this.buildQueue.length && built < budget) {
      const next = this.buildQueue.shift();
      this.queued.delete(next.key);
      if (this.chunks.has(next.key)) continue;
      this.buildChunk(next.key, next.x, next.y, next.z);
      built += 1;
    }

    let rebuilt = 0;
    for (const key of this.dirty) {
      if (rebuilt >= 3) break;
      const [x, y, z] = key.split(',').map(Number);
      this.rebuildChunk(key, x, y, z);
      this.dirty.delete(key);
      rebuilt += 1;
    }
  }

  buildChunk(key, x, y, z) {
    const data = buildSmoothChunkMesh(this.field, x, y, z);
    if (!data) {
      this.chunks.set(key, { mesh: null });
      return;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
    geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, this.terrainMaterial);
    mesh.castShadow = this.space.view.shadows;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.chunks.set(key, { mesh });
  }

  rebuildChunk(key, x, y, z) {
    const existing = this.chunks.get(key);
    if (existing?.mesh) {
      this.scene.remove(existing.mesh);
      existing.mesh.geometry.dispose();
    }
    this.chunks.delete(key);
    this.buildChunk(key, x, y, z);
  }

  markDirty(center, radius) {
    if (!this.field) return;
    const size = WORLD.chunk;
    const half = this.field.half;
    // The smooth mesh reads one cell of margin on every side, so the
    // neighbouring chunks have to be rebuilt as well.
    const reach = radius + 1.05;
    const minX = Math.max(0, Math.floor((center.x - reach + half) / size));
    const maxX = Math.min(this.field.chunksPerAxis - 1, Math.floor((center.x + reach + half) / size));
    const minY = Math.max(0, Math.floor((center.y - reach + half) / size));
    const maxY = Math.min(this.field.chunksPerAxis - 1, Math.floor((center.y + reach + half) / size));
    const minZ = Math.max(0, Math.floor((center.z - reach + half) / size));
    const maxZ = Math.min(this.field.chunksPerAxis - 1, Math.floor((center.z + reach + half) / size));
    for (let z = minZ; z <= maxZ; z += 1) {
      for (let y = minY; y <= maxY; y += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          const key = this.chunkKey(x, y, z);
          if (this.chunks.has(key)) this.dirty.add(key);
        }
      }
    }
  }

  // ---------- run ----------

  startRun() {
    this.audio.ensure();
    this.save.world.holes = [];
    this.buildWorld();
    this.saveTimer = 0;
    this.save.run = null;
    this.persist();
    this.day = 1;
    this.cargo = { iron: 0, crystal: 0, rare: 0 };
    this.sold = 0;
    this.playTime = 0;
    this.runRemoved = 0;
    this.deadlineWarned = false;
    this.respawn();
    this.state = 'playing';
    this.ui?.enterRun();
    this.ui?.banner('Tag 1', 'Luft rein. Fels raus.');
    this.audio.startMusic();
    this.refreshChunks(24);
  }

  respawn() {
    this.resetTouch();
    this.player.pos.set(this.spawn.x, this.spawn.y + 0.4, this.spawn.z);
    this.player.vel.set(0, 0, 0);
    this.player.up.set(0, 1, 0);
    this.player.grounded = true;
    this.forward.set(0, 0, 1);
    this.pitch = 0;
    this.air = airTier(this.save.upgrades.air).seconds;
    this.gunTimer = 0;
    this.mineTimer = 0;
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.mine = false;
    this.input.jet = false;
    this.resetTouch();
    document.exitPointerLock?.();
    this.audio.stopMusic();
    this.saveRun();
    this.ui?.showPause(this.hudData());
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.audio.startMusic();
    this.ui?.enterRun();
    if (!this.ui?.mobile && this.save.settings.control !== 'touch') this.lockPointer();
  }

  quitToMenu() {
    this.state = 'menu';
    this.resetTouch();
    document.exitPointerLock?.();
    this.audio.stopMusic();
    this.clearChunks();
    this.clearDebris();
    this.effects.clear();
    this.lander.visible = false;
    this.showMenuBackdrop();
    if (this.menuRock) this.menuRock.visible = true;
    this.ui?.showMenu();
  }

  endDay(reason) {
    if (this.state !== 'playing') return;
    this.state = 'lander';
    this.input.mine = false;
    this.input.jet = false;
    this.resetTouch();
    this.audio.stopMusic();
    document.exitPointerLock?.();
    const sale = saleValue(this.cargo);
    const earn = sale.money;
    this.save.money += earn;
    this.sold += earn;
    this.save.best.volume = Math.max(this.save.best.volume, this.runRemoved);
    const sold = this.cargo;
    this.cargo = { iron: 0, crystal: 0, rare: 0 };
    this.saveRun();
    this.ui?.showLander({
      reason,
      day: this.day,
      sold,
      earn,
      air: this.air,
      remaining: this.remaining,
      removed: this.runRemoved,
      success: this.remaining <= 0,
    });
  }

  nextDay() {
    const status = campaignStatus({ removed: this.runRemoved, target: CONTRACT.targetVolume, day: this.day });
    if (status.success) {
      this.finishRun(true, status.reason);
      return;
    }
    if (this.day >= CONTRACT.days) {
      this.finishRun(false, 'deadline');
      return;
    }
    this.day += 1;
    this.respawn();
    this.saveRun();
    this.state = 'playing';
    this.ui?.enterRun();
    this.ui?.banner(`Tag ${this.day}`, `${Math.round(this.air)} Sekunden Luft.`);
    this.audio.startMusic();
    this.refreshChunks(4);
  }

  finishRun(success, reason) {
    this.state = 'over';
    this.input.mine = false;
    this.input.jet = false;
    this.resetTouch();
    this.audio.stopMusic();
    document.exitPointerLock?.();
    if (this.cargo.iron > 0 || this.cargo.crystal > 0 || this.cargo.rare > 0) {
      const sale = saleValue(this.cargo);
      this.save.money += sale.money;
      this.sold += sale.money;
      this.cargo = { iron: 0, crystal: 0, rare: 0 };
    }
    const days = this.day;
    this.save.runsPlayed += 1;
    this.save.best.days = Math.max(this.save.best.days, days);
    this.save.best.money = Math.max(this.save.best.money, this.sold);
    const run = {
      money: this.sold,
      volume: this.runRemoved,
      days,
      duration_seconds: Math.round(this.playTime),
    };
    queueRun(this.save, run);
    this.save.run = null;
    this.persist();
    this.ui?.showResults({
      success,
      reason,
      days,
      volume: this.runRemoved,
      money: this.sold,
      remaining: this.remaining,
      duration: this.playTime,
    });
    this.ui?.flushRuns();
  }

  recordHole(center, radius) {
    const holes = this.save.world.holes;
    holes.push({
      x: Math.round(center.x * 100) / 100,
      y: Math.round(center.y * 100) / 100,
      z: Math.round(center.z * 100) / 100,
      r: Math.round(radius * 100) / 100,
    });
    if (holes.length > MAX_HOLES) holes.splice(0, holes.length - MAX_HOLES);
  }

  saveRun() {
    if (!this.field) return;
    this.save.run = {
      day: this.day,
      removed: this.runRemoved,
      air: this.air,
      playTime: this.playTime,
      sold: this.sold,
      cargo: { ...this.cargo },
    };
    this.saveTimer = 0;
    this.persist();
  }

  resumeRun() {
    const saved = this.save.run;
    if (!saved) {
      this.startRun();
      return;
    }
    this.audio.ensure();
    this.buildWorld();
    this.day = saved.day;
    this.cargo = { ...saved.cargo };
    this.sold = saved.sold;
    this.playTime = saved.playTime;
    this.runRemoved = saved.removed;
    this.deadlineWarned = false;
    this.respawn();
    if (saved.air <= 0.05) {
      if (saved.day >= CONTRACT.days) {
        this.day = saved.day;
        this.air = 0;
        this.state = 'playing';
        const done = this.remaining <= 0;
        this.finishRun(done, done ? 'cleared' : 'deadline');
        return;
      }
      this.day = saved.day + 1;
      this.air = airTier(this.save.upgrades.air).seconds;
    } else {
      this.air = clamp(saved.air, 1, airTier(this.save.upgrades.air).seconds);
    }
    this.state = 'playing';
    this.ui?.enterRun();
    this.ui?.banner(`Tag ${this.day}`, 'Weitergraben.');
    this.audio.startMusic();
    this.refreshChunks(24);
  }

  tryEnterLander() {
    if (this.state !== 'playing' || !this.nearLander) return;
    this.audio.cash();
    this.endDay('lander');
  }

  purchase(kind, buy) {
    const result = buy({ money: this.save.money, level: this.save.upgrades[kind] });
    if (!result.ok) return result.reason;
    this.save.money = result.money;
    this.save.upgrades[kind] = result.level;
    this.persist();
    this.audio.cash();
    return 'ok';
  }

  buyTool() {
    const result = this.purchase('tool', buyToolLevel);
    if (result === 'ok') this.setToolModel();
    return result;
  }

  buyGun() {
    return this.purchase('gun', buyGunLevel);
  }

  buyAir() {
    return this.purchase('air', buyAirLevel);
  }

  buySpeed() {
    return this.purchase('speed', buySpeedLevel);
  }

  // ---------- loop ----------

  start() {
    this.clock.start();
    const frame = () => {
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.time += dt;
      if (this.state === 'playing') {
        this.updatePlaying(dt);
        this.updateShip(dt, true);
      } else if (this.state === 'menu') {
        this.updateMenu(dt);
        this.updateShip(dt, false);
      }
      this.effects.update(dt, this.camera);
      this.space.render();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  showMenuBackdrop() {
    if (this.menuRock) {
      this.menuRock.visible = true;
      return;
    }
    const geometry = createMoonRockGeometry(WORLD.radius, WORLD.seed);
    const material = createMoonMaterial(this.moonTextures, {
      vertexColors: false,
      tint: 0xd2cbc0,
      bumpScale: 0.65,
    });
    this.menuRock = new THREE.Mesh(geometry, material);
    this.menuRock.position.y = -2;
    this.scene.add(this.menuRock);
    this.menuRockFramed = false;
  }

  updateMenu(dt) {
    if (!this.menuRock) return;
    const angle = this.time * 0.045;
    const wide = window.innerWidth > 980;
    const distance = wide ? 118 : 100;
    this.space.camera.position.set(
      Math.sin(angle) * distance,
      34 + Math.sin(this.time * 0.3) * 3,
      Math.cos(angle) * distance,
    );
    if (!this.menuRockFramed) {
      this.menuRock.rotation.set(0.12, -0.55, -0.08);
      this.menuRockFramed = true;
    }
    const forward = new THREE.Vector3(0, 0, 0).sub(this.space.camera.position).normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const target = new THREE.Vector3(0, wide ? -9 : 0, 0).addScaledVector(right, wide ? -22 : 0);
    this.space.camera.lookAt(target);
    this.menuRock.rotation.y += dt * 0.008;
    const sun = this.space.sun;
    sun.target.position.set(0, 0, 0);
    sun.position.set(70, 90, 40);
  }

  updatePlaying(dt) {
    this.playTime += dt;
    this.touch.minePulse = Math.max(0, this.touch.minePulse - dt);
    this.touch.jetPulse = Math.max(0, this.touch.jetPulse - dt);
    this.touch.movePulse = Math.max(0, this.touch.movePulse - dt);
    this.updatePlayer(dt);
    this.updateCamera(dt);
    this.updateMining(dt);
    this.updateCannons(dt);
    this.updateBolts(dt);
    this.updateDebris(dt);
    this.updatePickups(dt);
    this.updateAir(dt);
    this.updateRadio(dt);
    this.refreshChunks(2);

    this.saveTimer += dt;
    if (this.saveTimer >= 4 && (this.removed > 0 || this.day > 1)) this.saveRun();

    this.nearLander = this.player.pos.distanceTo(this.lander.position) < 6.4;
    this.ui?.updateHud(this.hudData());
    if (this.state !== 'playing') return;

    const status = campaignStatus({ removed: this.runRemoved, target: CONTRACT.targetVolume, day: this.day });
    if (status.over && this.state === 'playing') this.finishRun(status.success, status.reason);

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.4);
  }

  updatePlayer(dt) {
    const player = this.player;
    player.up.copy(radialUp(player.pos, new THREE.Vector3()));
    const up = player.up;
    const right = new THREE.Vector3().crossVectors(this.forward, up).normalize();

    let moveZ = 0;
    let moveX = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    const moving = this.touch.movePulse > 0 ? 1 : 0;
    moveZ += this.touch.y + this.touch.movePulseY * moving;
    moveX += this.touch.x + this.touch.movePulseX * moving;
    moveZ = clamp(moveZ, -1, 1);
    moveX = clamp(moveX, -1, 1);

    const wish = new THREE.Vector3()
      .addScaledVector(this.forward, moveZ)
      .addScaledVector(right, moveX);
    if (wish.lengthSq() > 1) wish.normalize();

    const thruster = speedTier(this.save.upgrades.speed);
    const targetSpeed = thruster.speed;
    const blend = 1 - Math.exp(-PLAYER.airControl * dt);
    const wishVel = wish.multiplyScalar(targetSpeed);
    // Steer only the part of the velocity along the surface. The radial part
    // belongs to gravity, jumps and jets and must not be damped away.
    const velUp = player.vel.dot(up);
    const vx = player.vel.x - up.x * velUp;
    const vy = player.vel.y - up.y * velUp;
    const vz = player.vel.z - up.z * velUp;
    player.vel.set(
      vx + (wishVel.x - vx) * blend + up.x * velUp,
      vy + (wishVel.y - vy) * blend + up.y * velUp,
      vz + (wishVel.z - vz) * blend + up.z * velUp,
    );

    player.vel.addScaledVector(up, -PLAYER.gravity * dt);

    const jet = this.input.jet || this.touch.jet || this.touch.jetPulse > 0;
    if (jet) {
      player.vel.addScaledVector(up, thruster.jetSpeed * dt * 4.2);
      const speedUp = player.vel.dot(up);
      if (speedUp > thruster.jetSpeed) player.vel.addScaledVector(up, thruster.jetSpeed - speedUp);
    }

    this.movePlayer(dt);
    this.confineToRock(up);
    this.standOnDebris(up);
  }

  movePlayer(dt) {
    const player = this.player;
    const up = radialUp(player.pos, new THREE.Vector3());
    player.up.copy(up);
    const tangent = this.forward.clone().addScaledVector(up, -this.forward.dot(up)).normalize();
    const start = player.pos.clone();
    const wish = player.vel.clone().multiplyScalar(dt);
    player.pos.add(wish);
    this.resolveBody();

    const progress = player.pos.clone().sub(start).dot(tangent);
    const wanted = wish.dot(tangent);
    if (player.grounded && wanted > 0.001 && progress < wanted * 0.5) {
      const save = player.pos.clone();
      player.pos.addScaledVector(up, PLAYER.stepHeight);
      if (this.resolveBody() === 0) {
        player.vel.addScaledVector(up, 1.6);
      } else {
        player.pos.copy(save);
        player.vel.addScaledVector(tangent, -wanted / Math.max(dt, 0.001) * 0.9);
        this.resolveBody();
      }
    }

    const probe = player.pos.clone().addScaledVector(up, -0.18);
    player.grounded = this.solidNear(probe, 0.35);
  }

  solidNear(point, spread) {
    if (!this.field) return false;
    const x = this.field.worldToCell(point.x);
    const y = this.field.worldToCell(point.y);
    const z = this.field.worldToCell(point.z);
    if (this.field.isSolid(x, y, z)) return true;
    const offsets = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 0, 1],
      [0, 0, -1],
      [0, 1, 0],
      [0, -1, 0],
    ];
    for (const [dx, dy, dz] of offsets) {
      if (this.field.isSolid(x + dx, y + dy, z + dz)) return true;
    }
    return spread <= 0;
  }

  resolveBody() {
    const player = this.player;
    const up = radialUp(player.pos, new THREE.Vector3());
    let hits = 0;
    for (const height of [0.35, 0.95, 1.5]) {
      const center = player.pos.clone().addScaledVector(up, height);
      const push = this.collideSphere(center, PLAYER.radius);
      if (push.lengthSq() > 0) {
        player.pos.add(push);
        hits += 1;
      }
    }
    return hits;
  }

  collideSphere(center, radius) {
    if (!this.field) return new THREE.Vector3();
    const field = this.field;
    const minX = field.worldToCell(center.x - radius);
    const maxX = field.worldToCell(center.x + radius);
    const minY = field.worldToCell(center.y - radius);
    const maxY = field.worldToCell(center.y + radius);
    const minZ = field.worldToCell(center.z - radius);
    const maxZ = field.worldToCell(center.z + radius);
    const push = new THREE.Vector3();
    for (let z = minZ; z <= maxZ; z += 1) {
      for (let y = minY; y <= maxY; y += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          if (!field.isSolid(x, y, z)) continue;
          const cell = {
            x: field.cellCenter(x) - 0.5,
            y: field.cellCenter(y) - 0.5,
            z: field.cellCenter(z) - 0.5,
          };
          const closest = {
            x: clamp(center.x, cell.x, cell.x + 1),
            y: clamp(center.y, cell.y, cell.y + 1),
            z: clamp(center.z, cell.z, cell.z + 1),
          };
          const dx = center.x - closest.x;
          const dy = center.y - closest.y;
          const dz = center.z - closest.z;
          const distance = Math.hypot(dx, dy, dz);
          if (distance >= radius) continue;
          if (distance < 1e-5) {
            push.y += radius;
            continue;
          }
          const depth = radius - distance;
          push.x += (dx / distance) * depth;
          push.y += (dy / distance) * depth;
          push.z += (dz / distance) * depth;
        }
      }
    }
    return push;
  }

  jump() {
    if (!this.player.grounded) return;
    this.player.vel.addScaledVector(this.player.up, PLAYER.jump);
    this.player.grounded = false;
    this.audio.step();
  }

  standOnDebris(up) {
    for (const item of this.debris) {
      if (!item.active) continue;
      const delta = this.player.pos.clone().addScaledVector(up, 0.2).sub(item.pos);
      const reach = item.radius + PLAYER.radius;
      if (delta.length() > reach) continue;
      if (delta.dot(up) > 0) {
        this.player.pos.addScaledVector(up, reach - delta.length());
        this.player.vel.addScaledVector(up, Math.max(0, -this.player.vel.dot(up)) * 0.9);
        const carried = this.player.vel.dot(item.vel);
        if (carried < 3) this.player.vel.addScaledVector(item.vel, 0.35);
        this.player.grounded = true;
      }
    }
  }

  confineToRock(up) {
    const distance = this.player.pos.length();
    if (distance > this.radius + 34) {
      this.endDay('lost');
      return;
    }
    if (distance < 2) {
      this.player.pos.copy(up.multiplyScalar(2));
    }
  }

  updateCamera(dt) {
    const player = this.player;
    const up = radialUp(player.pos, new THREE.Vector3());
    const speed = new THREE.Vector3(player.vel.x, player.vel.y, player.vel.z).length();
    const moving = player.grounded && speed > 0.6 && !this.effects.reducedMotion;
    this.bob += dt * (moving ? speed * 2.1 : 0);
    const bobOffset = moving ? Math.sin(this.bob) * 0.035 : 0;

    const shake = this.effects.reducedMotion ? 0 : this.shake;
    const shakeX = (Math.random() - 0.5) * shake * 0.06;
    const shakeY = (Math.random() - 0.5) * shake * 0.06;

    const eye = player.pos.clone().addScaledVector(up, PLAYER.eye + bobOffset);
    this.camera.position.copy(eye).addScaledVector(up, shakeY);

    const right = new THREE.Vector3().crossVectors(this.forward, up).normalize();
    const look = this.forward
      .clone()
      .multiplyScalar(Math.cos(this.pitch))
      .addScaledVector(up, Math.sin(this.pitch))
      .addScaledVector(right, shakeX)
      .normalize();
    const zAxis = look.clone().negate();
    const xAxis = new THREE.Vector3().crossVectors(up, zAxis).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis);
    const matrix = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    this.camera.quaternion.setFromRotationMatrix(matrix);

    const swing = this.toolSwing;
    this.tool.position.set(0, Math.sin(swing * Math.PI) * 0.06, Math.sin(swing * Math.PI) * 0.12);
    this.tool.rotation.set(-0.12 - Math.sin(swing * Math.PI) * 0.5, -0.32, 0.22);
    this.toolSwing = Math.max(0, this.toolSwing - dt * 3.2);

    const sun = this.space.sun;
    sun.target.position.copy(player.pos);
    sun.position.copy(player.pos).add(new THREE.Vector3(26, 52, 18));
    this.space.sky.position.copy(this.camera.position);
  }

  // ---------- mining ----------

  raycast(maxDistance, overrideDir = null) {
    if (!this.field) return null;
    const origin = this.camera.position.clone();
    const direction = overrideDir || this.camera.getWorldDirection(new THREE.Vector3());
    const step = 0.2;
    for (let t = 0.3; t < maxDistance; t += step) {
      const point = origin.clone().addScaledVector(direction, t);
      const x = this.field.worldToCell(point.x);
      const y = this.field.worldToCell(point.y);
      const z = this.field.worldToCell(point.z);
      if (this.field.isSolid(x, y, z)) {
        return { point, direction, normal: this.cellNormal(x, y, z), cell: { x, y, z } };
      }
    }
    return null;
  }

  cellNormal(x, y, z) {
    const normal = new THREE.Vector3(
      (this.field.isSolid(x + 1, y, z) ? 0 : 1) - (this.field.isSolid(x - 1, y, z) ? 0 : 1),
      (this.field.isSolid(x, y + 1, z) ? 0 : 1) - (this.field.isSolid(x, y - 1, z) ? 0 : 1),
      (this.field.isSolid(x, y, z + 1) ? 0 : 1) - (this.field.isSolid(x, y, z - 1) ? 0 : 1),
    );
    if (normal.lengthSq() === 0) normal.set(0, 1, 0);
    return normal.normalize();
  }

  toolReach() {
    return 6 + this.save.upgrades.tool * 0.5;
  }

  updateMining(dt) {
    this.mineTimer = Math.max(0, this.mineTimer - dt);
    const active = this.input.mine || this.touch.mine || this.touch.minePulse > 0;
    if (!active || this.mineTimer > 0) return;

    const tool = toolTier(this.save.upgrades.tool);
    const craterVolume = (4 / 3) * Math.PI * tool.radius ** 3;
    this.mineTimer = clamp(craterVolume / tool.rate, 0.14, 1.8);

    let hit = this.raycast(this.toolReach());
    if (!hit) {
      const base = this.camera.getWorldDirection(new THREE.Vector3());
      const right = new THREE.Vector3().crossVectors(base, radialUp(this.camera.position, new THREE.Vector3())).normalize();
      const assists = [[-0.16, 0], [0, -0.16], [0, 0.16], [-0.16, -0.16], [-0.16, 0.16], [-0.3, 0]];
      // A touch tap has to hit rock even when the view is level, so the tool
      // also searches the ground inside its reach.
      if (this.touch.mine || this.touch.minePulse > 0) {
        assists.push([-0.5, 0], [-0.7, 0], [-0.5, -0.2], [-0.5, 0.2]);
      }
      for (const [pitch, yaw] of assists) {
        const dir = base.clone().applyAxisAngle(right, pitch).applyAxisAngle(this.camera.up, yaw).normalize();
        hit = this.raycast(this.toolReach(), dir);
        if (hit) break;
      }
    }
    if (!hit) {
      this.toolSwing = 1;
      return;
    }
    const center = hit.point.clone().addScaledVector(hit.direction, tool.radius * 0.45);
    this.mineAt(center, tool.radius, tool);
  }

  mineAt(center, radius, tool) {
    const result = this.field.removeSphere(center, radius);
    if (result.removed === 0) {
      this.effects.sparks.spawn(center, new THREE.Vector3(0, 1, 0), 0.3, new THREE.Color(0xd9a05b), 1);
      return;
    }
    this.remaining = Math.max(0, this.remaining - result.removed);
    this.removed += result.removed;
    this.runRemoved += result.removed;
    this.cargo.iron += result.ore.iron;
    this.cargo.crystal += result.ore.crystal;
    this.cargo.rare += result.ore.rare;
    this.recordHole(center, radius);
    this.markDirty(center, radius + 1);

    const normal = this.camera.getWorldDirection(new THREE.Vector3()).negate();
    this.effects.crater(center, normal, clamp(radius / 3, 0.6, 1.8));
    this.effects.splinters(center, clamp(result.removed / 40, 0.4, 2));
    if (!this.effects.reducedMotion) this.shake += clamp(radius * 0.16, 0.2, 0.9);
    this.audio.mine(tool.kind);

    if (result.removed > 26) this.spawnDebris(center, normal, clamp(Math.cbrt(result.removed) * 0.18, 0.5, 1.9));
    if (result.ore.iron + result.ore.crystal + result.ore.rare > 0) {
      this.spawnPickup(center, result.ore);
      this.audio.ore();
    }
    if (result.ore.rare > 0 && Math.random() < MUSEUM_CHANCE * result.ore.rare) {
      const name = MUSEUM[Math.floor(Math.random() * MUSEUM.length)];
      if (addExhibit(this.save, name)) {
        this.persist();
        this.ui?.toast(`Fundstück geborgen: ${name}`);
      }
    }
    this.ui?.bumpVolume(result.removed);
  }

  spawnPickup(center, ore) {
    const color = ore.rare > 0 ? 0xd9a05b : ore.crystal > 0 ? 0xa9c6cc : 0x9a9184;
    this.effects.pickup(center, color);
    if (this.pickups.length > 40) this.pickups.shift();
    this.pickups.push({
      pos: center.clone(),
      vel: new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(3),
      life: 1.2,
      color: new THREE.Color(color),
    });
  }

  spawnDebris(position, normal, radius) {
    if (this.debris.length >= TUNING.debris) this.debris.shift();
    this.debris.push({
      pos: position.clone().addScaledVector(normal, radius * 0.8),
      vel: normal.clone().multiplyScalar(2 + Math.random() * 3).add(
        new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2.5),
      ),
      spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.4),
      rotation: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
      radius: radius + 0.3,
      active: true,
    });
  }

  updateDebris(dt) {
    let needsUpdate = false;
    for (let i = 0; i < this.debris.length; i += 1) {
      const item = this.debris[i];
      if (!item.active) continue;
      needsUpdate = true;
      item.vel.addScaledVector(item.pos.clone().normalize(), -0.35 * dt);
      item.pos.addScaledVector(item.vel, dt);
      item.rotation.x += item.spin.x * dt;
      item.rotation.y += item.spin.y * dt;
      item.rotation.z += item.spin.z * dt;
      const inside = this.field.isSolid(
        this.field.worldToCell(item.pos.x),
        this.field.worldToCell(item.pos.y),
        this.field.worldToCell(item.pos.z),
      );
      if (inside) {
        item.vel.addScaledVector(item.pos.clone().normalize(), 1.6 * dt);
        item.pos.addScaledVector(item.vel, dt * 2);
      }
      if (item.pos.distanceTo(this.player.pos) > 90) item.active = false;
      this.dummy.position.copy(item.pos);
      this.dummy.rotation.copy(item.rotation);
      this.dummy.scale.setScalar(item.radius);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (needsUpdate) this.debrisMesh.instanceMatrix.needsUpdate = true;
  }

  updatePickups(dt) {
    const eye = this.camera.position;
    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const item = this.pickups[i];
      item.life -= dt;
      const toPlayer = eye.clone().sub(item.pos);
      if (item.life < 0.8) item.vel.addScaledVector(toPlayer.normalize(), 26 * dt);
      item.pos.addScaledVector(item.vel, dt);
      if (item.life <= 0 || toPlayer.length() < 0.8) this.pickups.splice(i, 1);
    }
    this.oreMesh.count = this.pickups.length;
    for (let i = 0; i < this.pickups.length; i += 1) {
      const item = this.pickups[i];
      this.dummy.position.copy(item.pos);
      this.dummy.rotation.set(this.time * 2 + i, this.time * 1.4 + i, 0);
      this.dummy.scale.setScalar(clamp(item.life, 0.3, 1));
      this.dummy.updateMatrix();
      this.oreMesh.setMatrixAt(i, this.dummy.matrix);
      this.oreMesh.setColorAt(i, item.color);
    }
    this.oreMesh.instanceMatrix.needsUpdate = true;
    if (this.oreMesh.instanceColor) this.oreMesh.instanceColor.needsUpdate = true;
  }

  // ---------- cannons ----------

  cannonTarget(distance = 22) {
    if (!this.field) return null;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const dir = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
      ).normalize();
      if (dir.dot(this.player.up) < -0.6) continue;
      const origin = this.player.pos.clone().addScaledVector(this.player.up, 0.6);
      for (let t = 2; t < distance; t += 0.5) {
        const point = origin.clone().addScaledVector(dir, t);
        if (
          this.field.isSolid(
            this.field.worldToCell(point.x),
            this.field.worldToCell(point.y),
            this.field.worldToCell(point.z),
          )
        ) {
          return point;
        }
      }
    }
    return null;
  }

  updateCannons(dt) {
    const gun = gunTier(this.save.upgrades.gun);
    if (!gun.shots) return;
    this.gunTimer -= dt;
    if (this.gunTimer > 0) return;
    this.gunTimer = 1 / gun.shots;
    const target = this.cannonTarget();
    if (!target) return;

    const barrels = this.lander.userData.barrels;
    const barrel = barrels[this.gunSide % barrels.length];
    this.gunSide += 1;
    const muzzle = barrel.muzzle.getWorldPosition(new THREE.Vector3());
    const bolt = this.bolts.find((item) => !item.active);
    if (!bolt) return;
    bolt.active = true;
    bolt.t = 0;
    bolt.from.copy(muzzle);
    bolt.to.copy(target);
    bolt.duration = clamp(muzzle.distanceTo(target) / 65, 0.15, 1.1);
    bolt.mesh.position.copy(muzzle);
    bolt.mesh.lookAt(target);
    bolt.mesh.visible = true;

    this.audio.shot();
    if (!this.effects.reducedMotion) this.shake += 0.12;
  }

  updateBolts(dt) {
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      bolt.t += dt;
      const t = Math.min(1, bolt.t / bolt.duration);
      bolt.mesh.position.lerpVectors(bolt.from, bolt.to, t);
      if (t < 1) continue;
      bolt.active = false;
      bolt.mesh.visible = false;
      this.impact(bolt.to);
    }
  }

  impact(point) {
    if (!this.field) return;
    const gun = gunTier(this.save.upgrades.gun);
    const result = this.field.removeSphere(point, Math.max(1, gun.radius));
    if (result.removed === 0) return;
    this.remaining = Math.max(0, this.remaining - result.removed);
    this.removed += result.removed;
    this.runRemoved += result.removed;
    this.cargo.iron += result.ore.iron;
    this.cargo.crystal += result.ore.crystal;
    this.cargo.rare += result.ore.rare;
    this.recordHole(point, Math.max(1, gun.radius));
    this.markDirty(point, gun.radius + 1);
    this.effects.crater(point, point.clone().normalize(), 1.4);
    this.effects.splinters(point, 1.6);
    this.audio.blast();
    if (result.removed > 60) this.spawnDebris(point, point.clone().normalize(), 1.4);
    this.ui?.bumpVolume(result.removed);
  }

  // ---------- ship ----------

  updateShip(dt, firing) {
    this.shipAngle += dt * SHIP.orbitSpeed;
    const angle = this.shipAngle;
    const radius = SHIP.orbitRadius;
    const tilt = SHIP.orbitTilt;
    const pos = this.shipTargetVector;
    pos.set(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius * Math.sin(tilt),
      Math.sin(angle) * radius * Math.cos(tilt),
    );
    this.ship.position.copy(pos);
    const tangent = new THREE.Vector3(
      -Math.sin(angle),
      Math.cos(angle) * Math.sin(tilt),
      Math.cos(angle) * Math.cos(tilt),
    ).normalize();
    this.ship.lookAt(pos.x + tangent.x, pos.y + tangent.y, pos.z + tangent.z);
    this.ship.rotateZ(Math.sin(angle * 2) * 0.2);

    const plumes = this.ship.userData.plumes || [];
    const flicker = 0.7 + Math.sin(this.time * 40) * 0.12 + Math.sin(this.time * 17 + 1.3) * 0.08;
    for (const plume of plumes) plume.scale.set(1, flicker, 1);

    if (firing) {
      this.shipTimer -= dt;
      if (this.shipTimer <= 0) {
        this.shipTimer = SHIP.shotInterval;
        this.shipFire();
      }
    }
    this.updateShipBolts(dt);
  }

  shipFire() {
    if (!this.field) return;
    const target = this.shipTarget();
    if (!target) return;
    const muzzle = this.ship.userData.muzzle.getWorldPosition(new THREE.Vector3());
    const bolt = this.shipBolts.find((item) => !item.active);
    if (!bolt) return;
    bolt.active = true;
    bolt.t = 0;
    bolt.from.copy(muzzle);
    bolt.to.copy(target);
    bolt.duration = clamp(muzzle.distanceTo(target) / SHIP.boltSpeed, 0.1, 1.4);
    bolt.mesh.position.copy(muzzle);
    bolt.mesh.lookAt(target);
    bolt.mesh.visible = true;
    this.audio.shot();
  }

  shipTarget() {
    const origin = this.ship.position.clone();
    const dir = origin.clone().normalize();
    const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(dir, up).normalize();
    const other = new THREE.Vector3().crossVectors(dir, side).normalize();
    const spread = 14;
    const aim = dir
      .multiplyScalar(WORLD.radius * 0.96)
      .addScaledVector(side, (Math.random() - 0.5) * 2 * spread)
      .addScaledVector(other, (Math.random() - 0.5) * 2 * spread);
    const to = aim.clone().sub(origin);
    const distance = to.length();
    to.normalize();
    for (let t = 8; t < distance; t += 0.6) {
      const point = origin.clone().addScaledVector(to, t);
      if (this.field.isSolid(this.field.worldToCell(point.x), this.field.worldToCell(point.y), this.field.worldToCell(point.z))) {
        return point;
      }
    }
    return null;
  }

  updateShipBolts(dt) {
    for (const bolt of this.shipBolts) {
      if (!bolt.active) continue;
      bolt.t += dt;
      const t = Math.min(1, bolt.t / bolt.duration);
      bolt.mesh.position.lerpVectors(bolt.from, bolt.to, t);
      if (t < 1) continue;
      bolt.active = false;
      bolt.mesh.visible = false;
      this.shipStrike(bolt.to);
    }
  }

  shipStrike(point) {
    if (!this.field) return;
    const result = this.field.removeSphere(point, SHIP.crater);
    if (result.removed === 0) {
      this.effects.sparks.spawn(point, point.clone().normalize(), 0.3, new THREE.Color(0xffe0b0), 1);
      return;
    }
    this.remaining = Math.max(0, this.remaining - result.removed);
    this.removed += result.removed;
    this.runRemoved += result.removed;
    this.recordHole(point, SHIP.crater);
    this.markDirty(point, SHIP.crater + 1);
    this.effects.crater(point, point.clone().normalize(), 0.6);
    this.effects.splinters(point, 0.7);
    this.ui?.bumpVolume(result.removed);
  }

  // ---------- air, radio ----------

  updateAir(dt) {
    const mining = this.input.mine || this.touch.mine || this.touch.minePulse > 0;
    const jet = this.input.jet || this.touch.jet || this.touch.jetPulse > 0;
    this.air = drainAir(this.air, dt, { mining, jetpack: jet });
    if (dayOver({ air: this.air })) this.endDay('air');
  }

  updateRadio(dt) {
    this.radioTimer -= dt;
    if (this.radioTimer > 0) return;
    this.radioTimer = 26 + Math.random() * 14;
    const line = RADIO[Math.floor(Math.random() * RADIO.length)];
    this.ui?.radio(line);
  }

  // Depth below the untouched surface above the player. A fresh run copies the
  // solid mask before any hole is cut, so the top solid cell in a column is the
  // original surface. The player position is at the feet, which rest about
  // 0.07 m above a flat cell top (lowest body sphere: centre 0.35 m, radius
  // 0.42 m), so that offset maps standing on the surface to depth zero.
  depthAt(pos) {
    if (!this.field || !this.originalCells) return 0;
    const { field, originalCells } = this;
    const grid = field.grid;
    const x = field.worldToCell(pos.x);
    const z = field.worldToCell(pos.z);
    if (x < 0 || z < 0 || x >= grid || z >= grid) return 0;
    for (let y = grid - 1; y >= 0; y -= 1) {
      if (originalCells[grid * (y + grid * z) + x] !== 0) {
        const surface = field.cellCenter(y) + 0.5;
        return Math.max(0, surface - pos.y + 0.07);
      }
    }
    return 0;
  }

  hudData() {
    const tool = toolTier(this.save.upgrades.tool);
    const gun = gunTier(this.save.upgrades.gun);
    const airMax = airTier(this.save.upgrades.air).seconds;
    return {
      remaining: Math.round(this.remaining),
      start: this.volumeStart,
      removed: this.runRemoved,
      target: CONTRACT.targetVolume,
      percent: clamp((this.runRemoved / CONTRACT.targetVolume) * 100, 0, 100),
      air: this.air,
      airMax,
      day: this.day,
      days: CONTRACT.days,
      money: this.save.money,
      tool: tool.name,
      gun: gun.name,
      ore: { ...this.cargo },
      nearLander: this.nearLander,
      grounded: this.player.grounded,
      depth: this.depthAt(this.player.pos),
      playTime: this.playTime,
    };
  }
}
