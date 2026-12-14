// Cargo hold: ore types, capacity, value. Cargo objects stay immutable.

export const ORE_TYPES = {
  iron: { label: 'Eisen', value: 2, color: '#9a948a' },
  crystal: { label: 'Kristall', value: 6, color: '#86b4c6' },
  rare: { label: 'Selten', value: 22, color: '#d9a05b' },
};

export const ORE_TABLE = [
  { value: 'iron', weight: 62 },
  { value: 'crystal', weight: 30 },
  { value: 'rare', weight: 8 },
];

export function emptyCargo() {
  return { iron: 0, crystal: 0, rare: 0 };
}

export function cargoUnits(cargo) {
  if (!cargo) return 0;
  return Object.keys(ORE_TYPES).reduce((sum, key) => sum + (cargo[key] || 0), 0);
}

export function cargoValue(cargo) {
  if (!cargo) return 0;
  return Object.keys(ORE_TYPES).reduce(
    (sum, key) => sum + (cargo[key] || 0) * ORE_TYPES[key].value,
    0,
  );
}

export function cargoSpace(cargo, capacity) {
  return Math.max(0, capacity - cargoUnits(cargo));
}

export function addOre(cargo, type, units, capacity) {
  const base = { ...emptyCargo(), ...(cargo || {}) };
  if (!ORE_TYPES[type] || units <= 0) {
    return { cargo: base, added: 0, rejected: Math.max(0, units || 0), full: cargoUnits(base) >= capacity };
  }
  const space = cargoSpace(base, capacity);
  const added = Math.min(units, space);
  const next = { ...base, [type]: (base[type] || 0) + added };
  return { cargo: next, added, rejected: units - added, full: cargoUnits(next) >= capacity };
}

export function cargoSummary(cargo) {
  return Object.keys(ORE_TYPES)
    .filter((key) => (cargo[key] || 0) > 0)
    .map((key) => ({ type: key, label: ORE_TYPES[key].label, units: cargo[key] }));
}
