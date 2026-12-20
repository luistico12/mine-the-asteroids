import * as THREE from 'three';
import { AST_CENTER } from './terrain.js';
import { makeBeamMaterial } from './space-fx.js';
import { createMiningRingFx } from './world-ring.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------------------
// World visual effects: mining beam, impact flash, sparks, dust puffs,
// explosions, swarm missiles and ship shots. The mining target ring, bore
// column and shockwave live in world-ring.js.
// ---------------------------------------------------------------------------
export function createWorldFx({ scene, T, regTex, terrain, audio }) {
  const ringFx = createMiningRingFx({ scene, T, regTex, terrain });

  // beam (shader pulses along the beam)
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
  const beamCoreMat = makeBeamMaterial({ core: 0xffffff, glow: 0xeaf8ff, opacity: 1.0 });
  const beamGlowMat = makeBeamMaterial({ core: 0x6fd0ff, glow: 0x6fd0ff, opacity: 0.6 });
  const beamCore = new THREE.Mesh(beamGeo, beamCoreMat);
  const beamGlow = new THREE.Mesh(beamGeo, beamGlowMat);
  beamCore.visible = false; beamGlow.visible = false;
  beamCore.frustumCulled = false; beamGlow.frustumCulled = false;
  beamCore.renderOrder = 8; beamGlow.renderOrder = 8;
  scene.add(beamCore, beamGlow);
  const beam = { active: false, core: beamCore, glow: beamGlow };
  const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3(), _mid = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const BEAM_STYLES = {
    laser: { core: 0xeaf8ff, glow: 0x6fd0ff, rCore: 0.024, rGlow: 0.09 },
    plasma: { core: 0xffd6ff, glow: 0xff3bff, rCore: 0.036, rGlow: 0.14 },
    cyan: { core: 0xbff4ff, glow: 0x35b8ff, rCore: 0.026, rGlow: 0.095 },
    orange: { core: 0xffd27a, glow: 0xff8a2a, rCore: 0.024, rGlow: 0.09 },
  };
  const setBeam = (active, from, to, style = 'laser') => {
    beam.active = active;
    beamCore.visible = active; beamGlow.visible = active;
    if (!active) return;
    const st = BEAM_STYLES[style] || BEAM_STYLES.laser;
    beam.style = st;
    beamCoreMat.uniforms.uGlow.value.setHex(st.core);
    beamGlowMat.uniforms.uCore.value.setHex(st.glow);
    beamGlowMat.uniforms.uGlow.value.setHex(st.glow);
    _dir.subVectors(to, from);
    const len = _dir.length();
    if (len < 0.01) { beamCore.visible = false; beamGlow.visible = false; return; }
    _mid.addVectors(from, to).multiplyScalar(0.5);
    _dir.normalize();
    _q.setFromUnitVectors(_up, _dir);
    for (const [m, r] of [[beamCore, st.rCore], [beamGlow, st.rGlow]]) {
      m.position.copy(_mid);
      m.quaternion.copy(_q);
      m.scale.set(r, len, r);
    }
  };

  // impact sprite + light
  const impact = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xa8e6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  impact.visible = false;
  scene.add(impact);
  const impactLight = new THREE.PointLight(0x9fd8ff, 0, 8, 1.8);
  scene.add(impactLight);
  const IMPACT_COLORS = {
    laser: [0xa8e6ff, 0x6fd8ff],
    plasma: [0xff8ae6, 0xff4ad8],
    orange: [0xffc46a, 0xffa040],
    cyan: [0x8fe6ff, 0x6fd8ff],
  };
  const setImpact = (active, pos, style = 'laser') => {
    impact.visible = active;
    impactLight.intensity = active ? 10 : 0;
    if (!active) return;
    const cols = IMPACT_COLORS[style] || IMPACT_COLORS.laser;
    impact.position.copy(pos);
    impact.scale.setScalar(0.55 + Math.random() * 0.3);
    impact.material.color.setHex(cols[0]);
    impactLight.color.setHex(cols[1]);
    impactLight.position.copy(pos);
  };

  // sparks pool
  const SPARK_N = 140;
  const sparkPos = new Float32Array(SPARK_N * 3);
  const sparkCol = new Float32Array(SPARK_N * 3);
  const sparkVel = new Float32Array(SPARK_N * 3);
  const sparkLife = new Float32Array(SPARK_N);
  for (let i = 0; i < SPARK_N; i++) sparkPos[i * 3 + 1] = -999;
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  let sparkCursor = 0;
  const _c = new THREE.Color();
  const _n0 = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _ax = new THREE.Vector3();
  // Debris always bursts out of the rock along the local surface normal (the
  // mining ring normal when given), so it works on every side of the asteroid
  // and at the bottom of a shaft just as well as on the top.
  const normalBasis = (pos, normal) => {
    if (normal && normal.lengthSq() > 1e-4) _n0.copy(normal).normalize();
    else _n0.copy(pos).sub(AST_CENTER).normalize();
    _ax.set(0, 1, 0); if (Math.abs(_n0.y) > 0.9) _ax.set(1, 0, 0);
    _t1.crossVectors(_n0, _ax).normalize();
    _t2.crossVectors(_n0, _t1).normalize();
  };
  const spawnSparks = (pos, colorHex, count = 8, speed = 3.2, normal = null) => {
    _c.setHex(colorHex);
    normalBasis(pos, normal);
    for (let k = 0; k < count; k++) {
      const i = sparkCursor;
      sparkCursor = (sparkCursor + 1) % SPARK_N;
      sparkPos[i * 3] = pos.x + _n0.x * 0.06; sparkPos[i * 3 + 1] = pos.y + _n0.y * 0.06; sparkPos[i * 3 + 2] = pos.z + _n0.z * 0.06;
      const a = Math.random() * Math.PI * 2;
      const out = speed * (0.55 + Math.random() * 0.95);
      const tan = speed * (0.15 + Math.random() * 0.55);
      const cx = Math.cos(a) * tan, cy = Math.sin(a) * tan;
      sparkVel[i * 3] = _n0.x * out + _t1.x * cx + _t2.x * cy;
      sparkVel[i * 3 + 1] = _n0.y * out + _t1.y * cx + _t2.y * cy;
      sparkVel[i * 3 + 2] = _n0.z * out + _t1.z * cx + _t2.z * cy;
      sparkCol[i * 3] = _c.r; sparkCol[i * 3 + 1] = _c.g; sparkCol[i * 3 + 2] = _c.b;
      sparkLife[i] = 0.35 + Math.random() * 0.5;
    }
  };

  // dust puffs (soft sprites that bloom out of the broken rock)
  const dustPuffs = [];
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xb5aea3, transparent: true, opacity: 0, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    dustPuffs.push({ sprite: s, life: 0, max: 0.8, base: 1, vel: new THREE.Vector3() });
  }
  let dustCursor = 0;
  const spawnDust = (pos, count = 2, colorHex = 0xb5aea3, normal = null) => {
    normalBasis(pos, normal);
    for (let k = 0; k < count; k++) {
      const d = dustPuffs[dustCursor];
      dustCursor = (dustCursor + 1) % dustPuffs.length;
      d.sprite.visible = true;
      d.sprite.position.copy(pos).addScaledVector(_n0, 0.28 + Math.random() * 0.5);
      d.sprite.position.addScaledVector(_t1, (Math.random() - 0.5) * 0.7).addScaledVector(_t2, (Math.random() - 0.5) * 0.7);
      const a = Math.random() * Math.PI * 2, side = 0.25 + Math.random() * 0.4;
      d.vel.copy(_n0).multiplyScalar(0.55 + Math.random() * 0.75).addScaledVector(_t1, Math.cos(a) * side).addScaledVector(_t2, Math.sin(a) * side);
      d.sprite.material.color.setHex(colorHex);
      d.sprite.material.opacity = 0.5;
      d.life = 0; d.max = 0.65 + Math.random() * 0.45; d.base = 0.9 + Math.random() * 0.7;
      d.sprite.scale.setScalar(d.base);
    }
  };

  // explosions (flash sprites + light)
  const flashes = [];
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xffa040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    flashes.push({ sprite: s, life: 0, max: 0.45, base: 2 });
  }
  let flashCursor = 0;
  const boomLight = new THREE.PointLight(0xffb060, 0, 30, 1.6);
  scene.add(boomLight);

  const explode = (pos, radius = 1.5, color = 0xffa040) => {
    const f = flashes[flashCursor];
    flashCursor = (flashCursor + 1) % flashes.length;
    f.sprite.visible = true;
    f.sprite.position.copy(pos);
    f.sprite.position.y += 0.25;
    f.life = 0; f.max = 0.42; f.base = radius * 2.4;
    f.sprite.material.color.setHex(color);
    f.sprite.material.opacity = 0.95;
    f.sprite.scale.setScalar(radius * 0.9);
    spawnSparks(pos, color, 24, 8 + radius * 1.5);
    spawnDust(pos, Math.min(4, 1 + Math.ceil(radius)), 0xb5aea3);
    ringFx.showShockAt(pos, radius, 0.42);
    boomLight.position.copy(pos);
    boomLight.position.y += 1.2;
    boomLight.color.setHex(color);
    boomLight.intensity = 55;
    audio.explode();
  };

  // Missiles (Raketenschwarm) + ship gun tracers
  const missileBody = new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.4, metalness: 0.4 });
  const missileTip = new THREE.MeshStandardMaterial({ color: 0xff7a2a, roughness: 0.4, metalness: 0.3, emissive: 0x7a2a00, emissiveIntensity: 0.8 });
  const missiles = [];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.34, 8), missileBody);
    body.rotation.x = Math.PI / 2; g.add(body);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), missileTip);
    tip.rotation.x = Math.PI / 2; tip.position.z = -0.24; g.add(tip);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: regTex(T.glow.map), color: 0xffa040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(0.55, 0.55, 1); glow.position.z = 0.24; g.add(glow);
    g.visible = false;
    scene.add(g);
    missiles.push({ group: g, active: false, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, dur: 0.3, arc: 0.6, onHit: null });
  }
  let missileCursor = 0;
  const _mp = new THREE.Vector3(), _md = new THREE.Vector3();
  const launchMissile = (from, to, onHit) => {
    const m = missiles[missileCursor];
    missileCursor = (missileCursor + 1) % missiles.length;
    m.active = true;
    m.from.copy(from); m.to.copy(to);
    m.t = 0;
    m.dur = clamp(from.distanceTo(to) / 36, 0.18, 0.55);
    m.arc = 0.5 + Math.random() * 0.9;
    m.onHit = onHit;
    m.group.visible = true;
    m.group.position.copy(from);
  };

  // Shot body from z=0 (tail) to z=1 (nose): the tail sits right at the muzzle
  // when fired, so a shot never pokes out of the barrel before it launches.
  const shotGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5);
  const shots = [];
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xfff0b0, toneMapped: false, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(shotGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    shots.push({ mesh, mat, active: false, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, dur: 0.2, kind: 'kanone', radius: 1.5, onHit: null, arc: 0, len: 1.4, rail: false });
  }
  let shotCursor = 0;
  const SHOT_STYLE = {
    kanone: { color: 0xfff2b8, thick: 0.085, len: 1.6, speed: 90, arc: 0.25 },
    autocannon: { color: 0xffd27a, thick: 0.06, len: 1.2, speed: 150, arc: 0.12 },
    seismic: { color: 0xff8a5a, thick: 0.16, len: 2.0, speed: 70, arc: 0.55 },
    raketen: { color: 0xffa040, thick: 0.16, len: 2.1, speed: 46, arc: 0.9 },
    railgun: { color: 0x9fe8ff, thick: 0.07, len: 1, speed: 340, arc: 0, rail: true },
    massdriver: { color: 0xd8e2ee, thick: 0.2, len: 2.6, speed: 120, arc: 0.3 },
    laserbeam: { color: 0xff6ac8, thick: 0.09, len: 1, speed: 420, arc: 0, rail: true },
    orbital: { color: 0xffe08a, thick: 0.34, len: 4.2, speed: 210, arc: 0, rail: true },
    collapsar: { color: 0xb39bff, thick: 0.4, len: 2.8, speed: 60, arc: 0.7 },
  };
  const fireShipShot = (kind, from, target, radius, onHit) => {
    const st = SHOT_STYLE[kind] || SHOT_STYLE.kanone;
    const s = shots[shotCursor];
    shotCursor = (shotCursor + 1) % shots.length;
    s.active = true;
    s.kind = kind;
    s.from.copy(from); s.to.copy(target);
    s.t = 0;
    const dist = s.from.distanceTo(s.to);
    s.dur = clamp(dist / st.speed, 0.06, 0.7);
    s.radius = radius;
    s.onHit = onHit;
    s.arc = st.arc;
    s.rail = !!st.rail;
    s.len = st.len;
    s.mat.color.setHex(st.color);
    s.mat.opacity = 0.95;
    s.mesh.visible = true;
    s.mesh.scale.set(st.thick, st.thick, s.rail ? dist : st.len);
    s.mesh.position.copy(s.from);
    s.mesh.lookAt(s.to);
  };

  const update = (dt, t) => {
    beamCoreMat.uniforms.uTime.value = t;
    beamGlowMat.uniforms.uTime.value = t;
    ringFx.update(dt);
    // sparks (pulled toward the asteroid centre)
    let sparkDirty = false;
    for (let i = 0; i < SPARK_N; i++) {
      if (sparkLife[i] > 0) {
        sparkLife[i] -= dt;
        const gx = sparkPos[i * 3] - AST_CENTER.x, gy = sparkPos[i * 3 + 1] - AST_CENTER.y, gz = sparkPos[i * 3 + 2] - AST_CENTER.z;
        const gl = Math.hypot(gx, gy, gz) || 1;
        const gk = (6 * dt) / gl;
        sparkVel[i * 3] -= gx * gk; sparkVel[i * 3 + 1] -= gy * gk; sparkVel[i * 3 + 2] -= gz * gk;
        sparkPos[i * 3] += sparkVel[i * 3] * dt;
        sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
        sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
        if (sparkLife[i] <= 0) sparkPos[i * 3 + 1] = -999;
        sparkDirty = true;
      }
    }
    if (sparkDirty) sparkGeo.attributes.position.needsUpdate = true;
    // beam flicker
    if (beam.active && beam.style) {
      const f = 0.84 + Math.random() * 0.32;
      beamGlow.scale.x = beamGlow.scale.z = beam.style.rGlow * f;
      beamCore.scale.x = beamCore.scale.z = beam.style.rCore * (0.8 + Math.random() * 0.5);
    }
    // dust puffs (drift out of the hole along the surface normal)
    for (const d of dustPuffs) {
      if (!d.sprite.visible) continue;
      d.life += dt;
      const k2 = d.life / d.max;
      if (k2 >= 1) { d.sprite.visible = false; continue; }
      d.sprite.position.addScaledVector(d.vel, dt);
      d.vel.multiplyScalar(Math.max(0, 1 - dt * 2.2));
      d.sprite.material.opacity = (1 - k2) * (1 - k2) * 0.5;
      d.sprite.scale.setScalar(d.base * (1 + k2 * 1.9));
    }
    // explosion flashes
    for (const f of flashes) {
      if (!f.sprite.visible) continue;
      f.life += dt;
      const s = f.life / f.max;
      if (s >= 1) { f.sprite.visible = false; continue; }
      f.sprite.material.opacity = (1 - s) * (1 - s) * 0.95;
      f.sprite.scale.setScalar(f.base * (0.45 + s * 1.15));
    }
    if (boomLight.intensity > 0) boomLight.intensity = Math.max(0, boomLight.intensity - dt * 240);
    // missiles
    for (const m of missiles) {
      if (!m.active) continue;
      m.t += dt;
      const s = Math.min(1, m.t / m.dur);
      _mp.lerpVectors(m.from, m.to, s);
      _mp.y += Math.sin(Math.PI * s) * m.arc * 0.5;
      _md.copy(_mp).sub(m.group.position);
      if (_md.lengthSq() > 1e-6) m.group.lookAt(_mp); // body points +z; cone tip is at -z -> flip below
      m.group.rotation.y += Math.PI;
      m.group.position.copy(_mp);
      if (s >= 1) {
        m.active = false;
        m.group.visible = false;
        const cb = m.onHit; m.onHit = null;
        if (cb) cb(m.to);
      }
    }
    // ship shots
    for (const s of shots) {
      if (!s.active) continue;
      s.t += dt;
      const k = Math.min(1, s.t / s.dur);
      if (s.rail) {
        s.mat.opacity = 0.95 * (1 - k);
        if (k >= 1) s.mesh.visible = false;
      } else {
        _mp.lerpVectors(s.from, s.to, k);
        _mp.y += Math.sin(Math.PI * k) * s.arc * 0.5;
        s.mesh.position.copy(_mp);
        if (k >= 0.99) s.mesh.visible = false;
      }
      if (k >= 1) {
        s.active = false;
        explode(s.to, s.radius, s.kind === 'railgun' ? 0x9fe8ff : s.kind === 'raketen' ? 0xff9a40 : 0xffc46a);
        const cb = s.onHit; s.onHit = null;
        if (cb) cb(s.to, s.kind);
      }
    }
  };

  return {
    setBeam, setImpact, spawnSparks, spawnDust, explode, launchMissile, fireShipShot,
    setMiningRing: ringFx.setMiningRing, pulseMiningRing: ringFx.pulseMiningRing,
    miningNormal: ringFx.miningNormal, update,
  };
}
