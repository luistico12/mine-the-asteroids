export const SAVE_KEY = 'mine-the-asteroids-save-v1';
export const SETTINGS_KEY = 'mine-the-asteroids-settings-v1';

export const ITEMS = {
  eisen: {
    id: 'eisen', name: 'Eisenbrocken', short: 'Eisen', value: 12, weight: 2.4, color: '#9aa3ad', icon: 'iron',
    desc: 'Schweres Erz aus gewöhnlichen Gesteinsadern. Bringt solide Credits, drückt aber auf die Waage.',
  },
  titan: {
    id: 'titan', name: 'Titanerz', short: 'Titan', value: 38, weight: 1.8, color: '#7fb7c9', icon: 'titan',
    desc: 'Leichtes, zähes Erz mit bläulichem Schimmer. Ein guter Tausch: wenig Gewicht, ordentlicher Preis.',
  },
  gold: {
    id: 'gold', name: 'Goldklumpen', short: 'Gold', value: 140, weight: 1.2, color: '#f4b41a', icon: 'gold',
    desc: 'Weiches Edelmetall aus goldhaltigen Adern im Boden. Glänzt schon im Visier.',
  },
  kryo: {
    id: 'kryo', name: 'Kryokristall', short: 'Kryo', value: 260, weight: 0.6, color: '#7fe3ff', icon: 'crystal',
    desc: 'Leuchtender Kristall aus Kryoadern. Sehr leicht und an der Handelsrakete heiß begehrt.',
  },
  iridium: {
    id: 'iridium', name: 'Iridiumkern', short: 'Iridium', value: 520, weight: 0.9, color: '#d9c2ff', icon: 'iridium',
    desc: 'Seltener Kern aus tiefen Gesteinsschichten. Der wertvollste Fund im Sektor 7.',
  },
};

export const ITEM_ORDER = ['eisen', 'titan', 'gold', 'kryo', 'iridium'];

export const CATEGORIES = [
  { id: 'anzug', name: 'Anzug', color: 'teal' },
  { id: 'werkzeuge', name: 'Werkzeuge', color: 'pink' },
  { id: 'logistik', name: 'Logistik', color: 'yellow' },
  { id: 'antrieb', name: 'Antrieb', color: 'orange' },
];

export const UPGRADES = [
  {
    id: 'sauerstofftank', cat: 'anzug', name: 'Sauerstofftank', icon: 'tank', max: 3, baseCost: 450, costMul: 2.1,
    desc: 'Ein größerer Tank hält mehr Luft bereit. So bleibst du länger draußen, bevor du zur Station zurückkehren musst.',
    now: (l) => `${100 + 25 * l} O₂`, next: (l) => `${100 + 25 * (l + 1)} O₂`,
  },
  {
    id: 'sauerstofffilter', cat: 'anzug', name: 'Sauerstofffilter', icon: 'filter', max: 2, baseCost: 600, costMul: 2.2,
    desc: 'Die Rückgewinnung im Helm spart Luft. Jede Stufe senkt den Verbrauch um 20 %.',
    now: (l) => `−${Math.round((1 - Math.pow(0.8, l)) * 100)} % Verbrauch`,
    next: (l) => `−${Math.round((1 - Math.pow(0.8, l + 1)) * 100)} % Verbrauch`,
  },
  {
    id: 'anzugmotor', cat: 'anzug', name: 'Anzugmotor', icon: 'boot', max: 3, baseCost: 380, costMul: 2.0,
    desc: 'Beinservos in den Stiefeln. Du gehst und läufst schneller über das Gestein.',
    now: (l) => `+${15 * l} % Tempo`, next: (l) => `+${15 * (l + 1)} % Tempo`,
  },
  {
    id: 'laserleistung', cat: 'werkzeuge', name: 'Laserleistung', icon: 'laser', max: 3, baseCost: 500, costMul: 2.0,
    desc: 'Ein stärkerer Strahl trägt Gestein schneller ab. Jede Stufe bringt 30 % mehr Abbaurate.',
    now: (l) => `+${30 * l} % Abbaurate`, next: (l) => `+${30 * (l + 1)} % Abbaurate`,
  },
  {
    id: 'breitstrahl', cat: 'werkzeuge', name: 'Breitstrahl-Düse', icon: 'beam', max: 2, baseCost: 900, costMul: 2.4,
    desc: 'Eine breitere Düse für dein Werkzeug. Stufe 1 schaltet das Werkzeug „Breitstrahl“ frei (Taste 2). Er hebt eine größere Fläche Gestein aus und holt mehr Erz heraus.',
    now: (l) => (l === 0 ? 'Gesperrt' : `+${10 + 10 * l} % Ausbeute`),
    next: (l) => (l === 0 ? 'Breitstrahl freigeschaltet' : `+${10 + 10 * (l + 1)} % Ausbeute`),
  },
  {
    id: 'reichweite', cat: 'werkzeuge', name: 'Reichweitenlinse', icon: 'range', max: 3, baseCost: 420, costMul: 1.9,
    desc: 'Eine fokussierte Linse verlängert den Strahl. Du erreichst Stellen, die weiter draußen liegen.',
    now: (l) => `${(9 + 2.5 * l).toFixed(1).replace('.', ',')} m Reichweite`,
    next: (l) => `${(9 + 2.5 * (l + 1)).toFixed(1).replace('.', ',')} m Reichweite`,
  },
  {
    id: 'frachtraum', cat: 'logistik', name: 'Frachtraum', icon: 'cargo', max: 3, baseCost: 400, costMul: 2.0,
    desc: 'Zusätzliche Kisten im Rucksack. Du kannst mehr Erz tragen, bevor du zur Handelsrakete musst.',
    now: (l) => `${(46.4 + 15 * l).toFixed(1).replace('.', ',')} kg`,
    next: (l) => `${(46.4 + 15 * (l + 1)).toFixed(1).replace('.', ',')} kg`,
  },
  {
    id: 'sortierarm', cat: 'logistik', name: 'Sortierarm', icon: 'sort', max: 2, baseCost: 750, costMul: 2.2,
    desc: 'Ein kleiner Roboterarm trennt wertvolle Brocken sauber ab. Jede Stufe bringt 10 % mehr Erz pro Abbau.',
    now: (l) => `+${10 * l} % Ausbeute`, next: (l) => `+${10 * (l + 1)} % Ausbeute`,
  },
  {
    id: 'jetpack', cat: 'antrieb', name: 'Jetpack-Düsen', icon: 'jetpack', max: 3, baseCost: 520, costMul: 2.0,
    desc: 'Stärkere Düsen und ein größerer Treibstofftank. So kommst du aus tiefen Gruben wieder heraus.',
    now: (l) => `${100 + 25 * l} Treibstoff · +${15 * l} % Schub`,
    next: (l) => `${100 + 25 * (l + 1)} Treibstoff · +${15 * (l + 1)} % Schub`,
  },
  {
    id: 'magnetstiefel', cat: 'antrieb', name: 'Magnetstiefel', icon: 'shield', max: 2, baseCost: 480, costMul: 2.0,
    desc: 'Haftsohlen für loses Gestein. Du springst höher und landest weicher.',
    now: (l) => `+${15 * l} % Sprungkraft`, next: (l) => `+${15 * (l + 1)} % Sprungkraft`,
  },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
export const TOTAL_UPGRADE_LEVELS = UPGRADES.reduce((s, u) => s + u.max, 0);

export const TOOLS = [
  { id: 'laser', name: 'Pistolenlaser', icon: 'laser', desc: 'Zuverlässiger Laser für Gestein und Erzadern.' },
  { id: 'breitstrahl', name: 'Breitstrahl', icon: 'beam', desc: 'Breiter Strahl. Hebt eine größere Fläche Gestein aus und holt mehr Erz heraus.' },
];

export function upgradeCost(u, level) {
  return Math.round((u.baseCost * Math.pow(u.costMul, level)) / 10) * 10;
}

export function getStats(upgrades) {
  const lv = (id) => upgrades[id] || 0;
  const beam = lv('breitstrahl');
  return {
    o2Max: 100 + 25 * lv('sauerstofftank'),
    o2DrainMul: Math.pow(0.8, lv('sauerstofffilter')),
    speedMul: 1 + 0.15 * lv('anzugmotor'),
    mineMul: 1 + 0.3 * lv('laserleistung'),
    range: 9 + 2.5 * lv('reichweite'),
    beamLevel: beam,
    yieldMul: 1 + 0.1 * lv('sortierarm') + (beam > 0 ? 0.1 + 0.1 * beam : 0),
    cargoMax: 46.4 + 15 * lv('frachtraum'),
    jetFuelMax: 100 + 25 * lv('jetpack'),
    jetThrustMul: 1 + 0.15 * lv('jetpack'),
    jumpMul: 1 + 0.15 * lv('magnetstiefel'),
  };
}

export const DEFAULT_SETTINGS = {
  quality: 2,
  renderScale: 100,
  fov: 85,
  fpsLimit: 0,
  sensitivity: 1.0,
  volume: 70,
  sfx: true,
  shake: true,
  bob: true,
  autosave: true,
};

export const QUALITY_NAMES = ['Niedrig', 'Mittel', 'Hoch', 'Ultra'];
export const FPS_OPTIONS = [0, 30, 60, 120, 144];
export const SCALE_OPTIONS = [50, 75, 100];

export function newSaveState() {
  return {
    credits: 0,
    upgrades: {},
    cargo: {},
    stats: { playtime: 0, sold: 0, mined: 0, dug: 0, lostCargo: 0, deaths: 0, earned: 0 },
    sol: 1,
    clock: 8 * 60,
    savedAt: null,
  };
}

export function cargoWeight(cargo) {
  let w = 0;
  for (const id of ITEM_ORDER) w += (cargo[id] || 0) * ITEMS[id].weight;
  return w;
}

export function fmtInt(n) {
  return Math.round(n).toLocaleString('de-DE');
}

export function fmtKg(n) {
  return n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function fmtDuration(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h} h ${String(m).padStart(2, '0')} min`;
}

export function fmtClock(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
}

export function fmtDate(ts) {
  if (!ts) return '–';
  const d = new Date(ts);
  return `${d.toLocaleDateString('de-DE')}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
}
