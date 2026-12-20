import * as THREE from 'three';
import { IMPACT_DAYS } from './data.js';

// Shared orbital geometry of station NA-1 around asteroid 2037 XK.
// The station circles the rock like a satellite on an inclined polar orbit
// (plane normal close to +Z), so it passes over the top, the flanks and under
// the asteroid. station.js moves the real station with these helpers; the
// station interior, the window vista and the HUD radar use the same values.
export const ORBIT_SPEED = 0.07;       // radians per second (one orbit ≈ 90 s)
export const ORBIT_START_THETA = 0.9;  // phase at the start of the game

export const ASTEROID_RADIUS = 58;
export const ASTEROID_CENTER = new THREE.Vector3(0, -58, -13);
export const STATION_ALTITUDE = 30;
export const STATION_ORBIT_RADIUS = ASTEROID_RADIUS + STATION_ALTITUDE;

// Orbit frame: N = plane normal, T = horizontal tangent, W = "up" in the plane.
export const STATION_ORBIT_NORMAL = new THREE.Vector3(0.2, -0.14, 1).normalize();
export const STATION_ORBIT_T = new THREE.Vector3().crossVectors(STATION_ORBIT_NORMAL, new THREE.Vector3(0, 1, 0)).normalize();
export const STATION_ORBIT_W = new THREE.Vector3().crossVectors(STATION_ORBIT_T, STATION_ORBIT_NORMAL).normalize();

// Position on the orbit: theta = 0 is the high point above the rock.
export function stationOrbitPoint(theta, out = new THREE.Vector3()) {
  const c = Math.cos(theta), s = Math.sin(theta);
  return out.set(
    ASTEROID_CENTER.x + STATION_ORBIT_RADIUS * (STATION_ORBIT_W.x * c + STATION_ORBIT_T.x * s),
    ASTEROID_CENTER.y + STATION_ORBIT_RADIUS * (STATION_ORBIT_W.y * c + STATION_ORBIT_T.y * s),
    ASTEROID_CENTER.z + STATION_ORBIT_RADIUS * (STATION_ORBIT_W.z * c + STATION_ORBIT_T.z * s),
  );
}

const _radial = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _side = new THREE.Vector3();
const _m4 = new THREE.Matrix4();

// Orientation on the orbit: +Y points away from the asteroid (nadir toward
// the rock), +Z points along the flight direction, +X completes the frame.
export function stationOrbitQuaternion(theta, out = new THREE.Quaternion()) {
  const c = Math.cos(theta), s = Math.sin(theta);
  _radial.set(
    STATION_ORBIT_W.x * c + STATION_ORBIT_T.x * s,
    STATION_ORBIT_W.y * c + STATION_ORBIT_T.y * s,
    STATION_ORBIT_W.z * c + STATION_ORBIT_T.z * s,
  ).normalize();
  _fwd.set(
    -STATION_ORBIT_W.x * s + STATION_ORBIT_T.x * c,
    -STATION_ORBIT_W.y * s + STATION_ORBIT_T.y * c,
    -STATION_ORBIT_W.z * s + STATION_ORBIT_T.z * c,
  ).normalize();
  _side.crossVectors(_radial, _fwd).normalize();
  _m4.makeBasis(_side, _radial, _fwd);
  return out.setFromRotationMatrix(_m4);
}

// Apparent shift of Earth on the sky: Earth moves on its own orbit around the
// asteroid together with the station's orbit phase. x runs from -1 to 1, y
// from 0 down to -2 (ellipse); every window, the trade backdrop and the orbit
// window use the same values so Earth visibly travels through the sky.
export function earthDrift(theta) {
  const phi = (theta || 0) - ORBIT_START_THETA;
  return { x: Math.sin(phi), y: Math.cos(phi) - 1 };
}

// Earth approaches the asteroid a little every day: f = 0 on day 1, 1 on the
// last day of the countdown (90 days on the first asteroid, 120 on contract
// asteroids). dist shrinks the distance, scale grows the apparent size.
// Later asteroids are far away from Earth: the approach holds at its start.
export function earthDayParams(day, approaching = true, days = IMPACT_DAYS) {
  const span = Math.max(1, (days || IMPACT_DAYS) - 1);
  const f = approaching ? Math.max(0, Math.min(1, ((day || 1) - 1) / span)) : 0;
  return { f, dist: 1 - 0.27 * f, scale: 0.84 + 0.4 * f };
}
