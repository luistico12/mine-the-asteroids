// Every number that shapes a run lives in this file.

export const WORLD = {
  cell: 1, // metres per voxel cell, one cell is one cubic metre
  grid: 128, // cells per axis (128 m cube)
  chunk: 16, // cells per chunk axis
  radius: 50, // nominal asteroid radius in metres
  seed: 7314,
};

export const CONTRACT = {
  targetVolume: 500000, // m³ the contract asks for
  days: 90,
};

export const AIR = {
  daySeconds: 40, // air in the tank at the start of a day
  jetDrain: 1.6, // multiplier while the jetpack burns
  mineDrain: 1.25, // multiplier while a tool is running
};

export const PLAYER = {
  radius: 0.42,
  height: 1.8,
  eye: 1.62,
  speed: 5.4,
  jetSpeed: 8.2,
  jump: 4.8,
  gravity: 2.6,
  airControl: 10,
  pushOff: 6,
  stepHeight: 1.05,
};

export const CAMERA = {
  fov: 74,
  near: 0.1,
  far: 420,
  sway: 0.035,
};

export const VIEW = {
  niedrig: { distance: 44, particles: 90, shadows: false, bloom: false },
  mittel: { distance: 66, particles: 200, shadows: true, bloom: false },
  hoch: { distance: 88, particles: 340, shadows: true, bloom: true },
};

// m³ per second while the tool runs, crater radius in metres.
export const TOOLS = [
  {
    id: 'pick',
    name: 'Spitzhacke',
    price: 0,
    radius: 1.6,
    rate: 12,
    kind: 'strike',
    blurb: 'Ein Schlag, ein Krater. Der Rest ist Geduld.',
  },
  {
    id: 'hammer',
    name: 'Bohrhammer',
    price: 450,
    radius: 2.2,
    rate: 38,
    kind: 'strike',
    blurb: 'Vierfache Leistung. Der Lärm ist gratis.',
  },
  {
    id: 'core',
    name: 'Kernbohrer',
    price: 1900,
    radius: 2.8,
    rate: 95,
    kind: 'strike',
    blurb: 'Zieht Kerne, statt zu kratzen.',
  },
  {
    id: 'charges',
    name: 'Sprengladungen',
    price: 6200,
    radius: 4.6,
    rate: 200,
    kind: 'burst',
    blurb: 'Ein Loch statt einer Kerbe. Bitte Abstand halten.',
  },
  {
    id: 'swarm',
    name: 'Schwarmraketen',
    price: 17000,
    radius: 6.0,
    rate: 400,
    kind: 'stream',
    blurb: 'Sechs kleine Raketen. Sie finden den Fels allein.',
  },
];

// m³ per second while the guns fire on their own.
export const GUNS = [
  { id: 'none', name: 'Keine Bordkanone', price: 0, radius: 0, rate: 0, shots: 0, blurb: 'Ohne Kanone. Jeder Brocken wartet auf deinen Schlag.' },
  { id: 'mk1', name: 'Bordkanone MK I', price: 600, radius: 1.8, rate: 18, shots: 0.9, blurb: 'Feuert selbstständig auf den Fels. Du gräbst weiter.' },
  { id: 'mk2', name: 'Bordkanone MK II', price: 2400, radius: 2.7, rate: 45, shots: 1.2, blurb: 'Mehr Schuss, mehr Krater. Die Automatik nimmt sich den Rest.' },
  { id: 'mk3', name: 'Bordkanone MK III', price: 8000, radius: 3.6, rate: 100, shots: 1.5, blurb: 'Durchgehender Beschuss. Der Fels hat keine Pause.' },
  { id: 'mk4', name: 'Schwere Kanone', price: 26000, radius: 6.2, rate: 220, shots: 0.8, blurb: 'Schwere Geschütze für harten Fels. Laut, grob, wirksam.' },
];

// Air tank tiers. `seconds` is the air at the start of each day.
export const AIR_TANKS = [
  { id: 'std', name: 'Standardtank', price: 0, seconds: 40, blurb: 'Vierzig Sekunden. Mehr sieht die Ausschreibung nicht vor.' },
  { id: 'twin', name: 'Doppelflasche', price: 350, seconds: 54, blurb: 'Zwei Flaschen, ein Anschluss. Fünfzehn Sekunden mehr pro Tag.' },
  { id: 'pressure', name: 'Druckflasche', price: 1200, seconds: 70, blurb: 'Mehr Druck, mehr Zeit. Der Anzug wird schwerer.' },
  { id: 'cascade', name: 'Hochdruckkaskade', price: 4200, seconds: 90, blurb: 'Drei Stufen auf einmal. Fast anderthalbmal so lange draußen.' },
  { id: 'cryo', name: 'Kryo-Tank', price: 13000, seconds: 115, blurb: 'Flüssiger Sauerstoff. Die Erde fragt nicht, woher.' },
];

// Legs and jets. `speed` is walking speed, `jetSpeed` is the jetpack cap.
export const THRUSTERS = [
  { id: 'std', name: 'Seriendüsen', price: 0, speed: 5.4, jetSpeed: 8.2, blurb: 'Was der Anzug eben hergibt.' },
  { id: 'light', name: 'Leichtgewicht', price: 280, speed: 6.1, jetSpeed: 9.2, blurb: 'Dünnere Sohlen, mehr Schritt. Etwas schneller unterwegs.' },
  { id: 'servo', name: 'Servohilfe', price: 1100, speed: 6.9, jetSpeed: 10.5, blurb: 'Die Beine arbeiten mit. Laufen wird fast bequem.' },
  { id: 'twinjet', name: 'Doppelschub', price: 3800, speed: 7.8, jetSpeed: 12.0, blurb: 'Zwei Düsen statt einer. Höher, weiter, schneller.' },
  { id: 'ion', name: 'Ionenantrieb', price: 12000, speed: 8.8, jetSpeed: 13.8, blurb: 'Kaum Treibstoff, kaum Lärm. Der Fels merkt es trotzdem.' },
];

export const ORE = {
  iron: { name: 'Eisen', price: 7, tint: 0x9a9184 },
  crystal: { name: 'Kristall', price: 16, tint: 0xa9c6cc },
  rare: { name: 'Seltenmetall', price: 40, tint: 0xd9a05b },
};

// Chance that a removed rare cell becomes a museum piece.
export const MUSEUM_CHANCE = 0.02;

export const MUSEUM = [
  'Plakette der Ausschreibung',
  'Versteinerter Zahn',
  'Kabelbinder, antik',
  'Kaffeebecher der Behörde',
  'Unbekannte Legierung',
  'Teil einer Sonde',
  'Fossiles Kissen',
  'Schwarzer Splitter',
];

// Public keys only. Never put the service role key in the browser.
export const SUPABASE_URL = 'https://psqcilvcmcogkydwuazn.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_lUDZ2Chx8O2L3A_QdZieFQ_mtWnSKjO';

export const TUNING = {
  maxLeaders: 50,
  minRankedVolume: 50, // runs below this are left out of the leaderboard (old shooter version)

  debris: 28,
  rockets: 12,
  boltLife: 2.4,
  pickupTime: 8,
};

// Escort ship that circles the asteroid and fires on it.
export const SHIP = {
  orbitRadius: 84,
  orbitTilt: 0.34,
  orbitSpeed: 0.085,
  shotInterval: 3.4,
  crater: 1.3,
  tracers: 6,
  boltSpeed: 70,
};
