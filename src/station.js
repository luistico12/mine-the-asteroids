import * as THREE from 'three';
import { ORBIT_SPEED, ORBIT_START_THETA, stationOrbitPoint, stationOrbitQuaternion } from './orbit.js';
import { makeStationMats, stationHelpers, buildStationHull, STATION_MOUNTS, ROCKET_DOCK } from './station-parts.js';
import { buildStationGuns, buildTradeRocket } from './station-guns.js';

export { STATION_MOUNTS };
export { STATION_ORBIT_RADIUS, STATION_ALTITUDE } from './orbit.js';

// ---------------------------------------------------------------------------
// Station "NA-1": model assembly, orbit around asteroid 2037 XK (satellite
// style polar orbit, see orbit.js), trade rocket flight and animated lights.
// ---------------------------------------------------------------------------
export function buildStation({ scene, T, earthPos, K = null }) {
  const group = new THREE.Group();
  scene.add(group);

  const M = makeStationMats();
  const H = stationHelpers(group);
  const { engineSprites, underLight } = buildStationHull(group, M, H, T, K);
  const { muzzles, gunGroups } = buildStationGuns(group, M, H, K);
  const { rocket, rFlame, rPlume, rCore, plumeMat, coreMat, rocketLight } = buildTradeRocket(T, M, H, K);
  const { beaconMat, navRedMat, navGreenMat, navWhiteMat } = M;

  const rocketState = { flying: false, t: 0, dir: new THREE.Vector3(0, 0, 1), speed: 0, fade: 1 };
  const dockRocket = () => {
    if (rocket.parent !== group) group.add(rocket);
    rocket.position.set(ROCKET_DOCK.x, ROCKET_DOCK.y, ROCKET_DOCK.z);
    rocket.rotation.set(0, Math.PI / 2, 0);
    rocket.scale.setScalar(1);
    rFlame.visible = false; rPlume.visible = false; rCore.visible = false;
    rocketLight.intensity = 0;
    rocket.visible = true;
  };
  dockRocket();

  // Orbit around the asteroid: satellite-style, driven by orbit.js helpers.
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _earth = new THREE.Vector3(), _fwd = new THREE.Vector3(0, 0, 1);
  let theta = ORBIT_START_THETA;
  const state = { theta: 0, position: new THREE.Vector3(), mounted: 0 };
  stationOrbitPoint(theta, group.position);
  stationOrbitQuaternion(theta, group.quaternion);

  const setGuns = (ship) => {
    let total = 0;
    for (const kind of Object.keys(gunGroups)) {
      const lv = (ship[kind] && ship[kind].lv) || 0;
      gunGroups[kind].forEach((g, i) => { g.visible = i < lv; });
      total += lv;
    }
    state.mounted = total;
  };

  const launchTradeRocket = () => {
    // Restart from the dock every time, also when the previous rocket is still
    // flying: put it back under the (moving) station group before resetting
    // the local transform, then detach it into world space.
    if (rocket.parent !== group) group.add(rocket);
    group.updateMatrixWorld(true);
    rocket.position.set(ROCKET_DOCK.x, ROCKET_DOCK.y, ROCKET_DOCK.z);
    rocket.rotation.set(0, Math.PI / 2, 0);
    rocket.scale.setScalar(1);
    rocket.visible = true;
    rocket.updateMatrixWorld(true);
    scene.attach(rocket);
    rocketState.fade = 1;
    _earth.copy(earthPos).sub(rocket.position).normalize();
    rocketState.flying = true;
    rocketState.t = 0;
    rocketState.speed = 8;
    rocketState.fade = 1;
    rocketState.dir.copy(_earth);
    rocket.quaternion.setFromUnitVectors(_fwd, _earth);
    rFlame.visible = true;
    rPlume.visible = true;
    rCore.visible = true;
    rocketLight.intensity = 60;
  };

  const update = (dt, t) => {
    theta += dt * ORBIT_SPEED;
    state.theta = theta;
    stationOrbitPoint(theta, _pos);
    state.position.copy(_pos);
    stationOrbitQuaternion(theta, _quat);
    group.position.copy(_pos);
    group.quaternion.copy(_quat);
    // gentle roll around the vertical body axis for a living silhouette
    group.rotateY(Math.sin(t * 0.35) * 0.12);

    const pulse = 0.5 + 0.5 * Math.sin(t * 3.1);
    beaconMat.emissiveIntensity = 1.0 + pulse * 2.8;
    underLight.intensity = 16 + Math.sin(t * 5.1) * 3;
    const flick = 0.55 + Math.random() * 0.25;
    for (const sp of engineSprites) sp.material.opacity = flick;
    // blinking navigation strobes (white) while port/starboard stay steady
    const strobe = Math.sin(t * 4.2) > 0.55 ? 1 : 0.15;
    navWhiteMat.color.setRGB(strobe, strobe, strobe);
    const navPulse = 0.7 + 0.3 * Math.sin(t * 2.6);
    navRedMat.color.setRGB(navPulse, 0.25 * navPulse, 0.2 * navPulse);
    navGreenMat.color.setRGB(0.28 * navPulse, navPulse, 0.48 * navPulse);

    // trade rocket flight
    if (rocketState.flying) {
      rocketState.t += dt;
      rocketState.speed = Math.min(64, rocketState.speed + dt * 16);
      // Re-aim at Earth's live position every frame: the station keeps moving
      // around the asteroid, so every trade rocket stays on course.
      _earth.copy(earthPos).sub(rocket.position);
      const eLen = _earth.length();
      if (eLen > 1e-3) {
        _earth.multiplyScalar(1 / eLen);
        rocketState.dir.lerp(_earth, 1 - Math.exp(-dt * 3.4)).normalize();
        rocket.quaternion.setFromUnitVectors(_fwd, rocketState.dir);
      }
      rocket.position.addScaledVector(rocketState.dir, rocketState.speed * dt);
      rocketLight.intensity = Math.max(0, rocketLight.intensity - dt * 4);
      const s = 1.7 + Math.random() * 1.0;
      rFlame.scale.set(s, s, 1);
      plumeMat.uniforms.uTime.value = t;
      coreMat.uniforms.uTime.value = t + 0.37;
      const tail = 0.7 + Math.random() * 0.3;
      rPlume.scale.set(tail, tail, 0.72 + rocketState.speed / 72);
      rCore.scale.set(0.8 + Math.random() * 0.25, 0.8 + Math.random() * 0.25, 0.7 + rocketState.speed / 85);
      plumeMat.uniforms.uOpacity.value = 0.78 + Math.random() * 0.2;
      // fade out as it reaches Earth, then dock again
      if (rocketState.t > 12.4) {
        rocketState.fade = Math.max(0, 1 - (rocketState.t - 12.4) / 1.2);
        rocket.scale.setScalar(0.15 + 0.85 * rocketState.fade);
        const show = rocketState.fade > 0.25;
        rPlume.visible = show; rCore.visible = show; rFlame.visible = show;
      }
      if (rocketState.t > 13.8) {
        rocketState.flying = false;
        dockRocket();
      }
    }
    // keep the docked rocket under the belly with the station
    if (!rocketState.flying && rocket.parent === group) {
      rocket.position.set(ROCKET_DOCK.x, ROCKET_DOCK.y, ROCKET_DOCK.z);
    }
  };

  const muzzlePos = new THREE.Vector3();
  const muzzleAt = (kind, index) => {
    const list = muzzles[kind];
    if (!list || !list.length) return null;
    const m = list[index % list.length];
    group.updateMatrixWorld(true);
    return m.getWorldPosition(muzzlePos);
  };

  update(0, 0);

  return {
    group, state, update, setGuns, launchTradeRocket, muzzleAt,
    muzzles, gunGroups, rocket,
    get rocketFlying() { return rocketState.flying; },
    position: state.position,
  };
}
