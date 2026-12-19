// Shared orbital phase of station NA-1 around asteroid 2037 XK.
// station.js moves the real station with these values; the station interior
// uses the same phase to drift Earth across the sky as NA-1 orbits the rock.
export const ORBIT_SPEED = 0.07;       // radians per second (one orbit ≈ 90 s)
export const ORBIT_START_THETA = 0.9;  // phase at the start of the game

// Apparent shift of Earth on the sky, normalised to -1..1. Zero at the start.
export function earthDrift(theta) {
  const a = (theta - ORBIT_START_THETA) % (Math.PI * 2);
  return { x: Math.cos(a), y: Math.sin(a) };
}
