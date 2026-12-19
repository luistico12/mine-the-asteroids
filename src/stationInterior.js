import { interiorPart1 } from './interior-part1.js';
import { interiorPart2 } from './interior-part2.js';
import { interiorPart3 } from './interior-part3.js';
import { interiorPart4 } from './interior-part4.js';
import { interiorKenney } from './interior-kenney.js';
import { interiorPart5 } from './interior-part5.js';

// Walkable inside of space station NA-1. Own scene, flat floor, artificial
// gravity. The compact hangar has a panorama window with a live view of the
// real asteroid, a holo table for the shipyard, the terminals along the walls,
// a small crew cabin and two lounge corners. Everything sits on one cozy deck:
// no gallery and no staircase.
// Local coordinates: x -10..10, z -8..11, floor at y = 0, window at -z.
export function buildStationInterior({ camera, T, world, hooks, K = null }) {
  const S = { camera, T, world, hooks, K };
  interiorPart1(S);
  interiorPart2(S);
  interiorPart3(S);
  interiorPart4(S);
  interiorKenney(S);
  return interiorPart5(S);
}
