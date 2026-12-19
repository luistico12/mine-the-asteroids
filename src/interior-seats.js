// Usable seats inside station NA-1: every sofa place and armchair can be sat
// on (E to sit, E/W/A/S/D/Space to stand up). yaw is the look direction while
// seated (forward = (-sin yaw, -cos yaw)); stand is a free spot in front of
// the seat where the player gets back up.
export const SEATS = [
  // Sternen-Lounge: sofa (7.1, -7.18) facing +Z, two places
  { id: 'sitz_sofa_1a', x: 6.44, z: -7.06, yaw: Math.PI, eye: 1.14, stand: { x: 5.95, z: -6.52 }, label: 'Auf dem Sofa Platz nehmen' },
  { id: 'sitz_sofa_1b', x: 7.76, z: -7.06, yaw: Math.PI, eye: 1.14, stand: { x: 7.86, z: -6.62 }, label: 'Auf dem Sofa Platz nehmen' },
  // Sternen-Lounge: armchair (5.22, -5.55) turned toward the table
  { id: 'sitz_sessel_1', x: 5.3, z: -5.5, yaw: 1.72 + Math.PI, eye: 1.12, stand: { x: 5.72, z: -4.5 }, label: 'Im Sessel Platz nehmen' },
  // Crew-Lounge: sofa (-5.95, 10.22) facing -Z, two places
  { id: 'sitz_sofa_2a', x: -6.56, z: 10.1, yaw: 0, eye: 1.14, stand: { x: -7.0, z: 8.42 }, label: 'Auf dem Sofa Platz nehmen' },
  { id: 'sitz_sofa_2b', x: -5.34, z: 10.1, yaw: 0, eye: 1.14, stand: { x: -5.6, z: 8.3 }, label: 'Auf dem Sofa Platz nehmen' },
  // Crew-Lounge: armchair (-4.28, 9.05) turned toward the table
  { id: 'sitz_sessel_2', x: -4.34, z: 9.06, yaw: -1.42 + Math.PI, eye: 1.12, stand: { x: -4.1, z: 8.0 }, label: 'Im Sessel Platz nehmen' },
];

export const SEAT_BY_ID = {};
for (const s of SEATS) SEAT_BY_ID[s.id] = s;

// Interaction spots for every seat (no view-direction requirement).
export const SEAT_SPOTS = SEATS.map((s) => ({
  id: s.id, x: s.x, z: s.z, r: 1.72, label: s.label, short: 'Sitzen',
}));
