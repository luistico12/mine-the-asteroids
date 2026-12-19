export const SAVE_KEY = 'mine-the-asteroids-save-v2';
export const SETTINGS_KEY = 'mine-the-asteroids-settings-v1';

// The asteroid has 5,000,000 m³. Every dug cubic metre counts a few hundred
// times on the big counter so a session shows real progress.
export const ASTEROID_TOTAL = 5000000;
export const PROGRESS_PER_M3 = 500;
export const IMPACT_DAYS = 90;

export const ROCK_ID = 'gestein';

export const ITEMS = {
  gestein: {
    id: 'gestein', name: 'Gestein', short: 'Gestein', value: 2, weight: 2.0, color: '#b3ada3', icon: 'rock',
    desc: 'Graues Gestein vom Asteroiden. Schwer und billig, aber die Raumstation zahlt 2 Credits pro Stück dafür.',
  },
  eis: {
    id: 'eis', name: 'Raumeis', short: 'Eis', value: 5, weight: 0.9, color: '#bfe6ff', icon: 'ice',
    desc: 'Gefrorenes Wasser aus den hellen Adern der Asteroidenkruste. Leicht, billig und immer gefragt.',
  },
  eisen: {
    id: 'eisen', name: 'Meteoreisen', short: 'Eisen', value: 14, weight: 2.2, color: '#d09a72', icon: 'iron',
    desc: 'Rostbraunes Eisen aus gewöhnlichen Gesteinsadern. Bringt solide Credits, drückt aber auf die Waage.',
  },
  gold: {
    id: 'gold', name: 'Sternengold', short: 'Gold', value: 55, weight: 1.0, color: '#ffc94a', icon: 'gold',
    desc: 'Glühendes Gold aus leuchtenden Adern. Gibt gutes Geld für wenig Gewicht.',
  },
  kryo: {
    id: 'kryo', name: 'Raumkristall', short: 'Kristall', value: 130, weight: 0.5, color: '#c39bff', icon: 'crystal',
    desc: 'Violetter Kristall, der nur in tieferen Gesteinsschichten ab etwa 5 m steckt. Sehr leicht und auf der Erde heiß begehrt.',
  },
  plasmit: {
    id: 'plasmit', name: 'Plasmit', short: 'Plasmit', value: 280, weight: 0.6, color: '#ff9448', icon: 'plasma',
    desc: 'Energiegeladenes Mineral mit orangem Leuchten. Der wertvollste Fund im Asteroiden – und der seltenste. Er steckt nur tief im Fels ab etwa 10 m.',
  },
  kobalt: {
    id: 'kobalt', name: 'Kobaltblau', short: 'Kobalt', value: 38, weight: 1.2, color: '#5fa8ff', icon: 'cobalt',
    desc: 'Tiefblaue Erzklumpen, die überall auf dem Asteroiden verstreut sind. Gutes Geld für mittleres Gewicht.',
  },
  amethyst: {
    id: 'amethyst', name: 'Amethyst', short: 'Amethyst', value: 85, weight: 0.55, color: '#b65cff', icon: 'amethyst',
    desc: 'Satt violetter Kristall aus mittleren Tiefen. Leicht und deutlich mehr wert als Eisen.',
  },
  smaragd: {
    id: 'smaragd', name: 'Sternensmaragd', short: 'Smaragd', value: 170, weight: 0.5, color: '#4fe08a', icon: 'emerald',
    desc: 'Grüner Kristall mit klarem Glanz. Er kommt nur in tieferen Gesteinsschichten ab etwa 7 m vor.',
  },
  rubin: {
    id: 'rubin', name: 'Rubin', short: 'Rubin', value: 240, weight: 0.4, color: '#ff4d6a', icon: 'ruby',
    desc: 'Blutroter Kristall, selten und sehr begehrt. Nur wenige Adern tragen ihn, und nur in Tiefen ab etwa 8 m.',
  },
};

export const ITEM_ORDER = ['gestein', 'eis', 'eisen', 'kobalt', 'gold', 'amethyst', 'kryo', 'smaragd', 'rubin', 'plasmit'];

// Tabs of the space station terminal. Schiffsbau is opened at the holo table
// and locks the tab bar: guns and ship machinery are bought and mounted there.
export const CATEGORIES = [
  { id: 'handel', name: 'Handelsterminal', color: 'teal' },
  { id: 'schiff', name: 'Schiffsbau', color: 'pink' },
  { id: 'werkzeuge', name: 'Werkzeuge', color: 'yellow' },
  { id: 'anzug', name: 'Anzug', color: 'lilac' },
  { id: 'lander', name: 'Lander-Service', color: 'green' },
];

// The space station is the only place to trade and to buy equipment.
export const CATEGORY_TITLES = {
  handel: 'HANDELSTERMINAL',
  schiff: 'SCHIFFSBAU',
  werkzeuge: 'WERKSTATT',
  anzug: 'ANZUG',
  lander: 'LANDER-SERVICE',
};

export const TOOLS = [
  {
    id: 'pickaxe', name: 'Spitzhacke', icon: 'pickaxe', kind: 'melee', range: 3.0, radius: 1.2, swing: 0.34, hitAt: 0.5,
    desc: 'Die Hacke, die du mitgebracht hast. Jeder Hieb gräbt den ganzen Zielkreis sofort aus – nach unten und seitlich in jede Wand.',
  },
  {
    id: 'sledge', name: 'Vorschlaghammer', icon: 'sledge', kind: 'melee', range: 3.4, radius: 1.55, swing: 0.56, hitAt: 0.46,
    desc: 'Schwerer Hammer mit großem Kreis. Jeder Schlag bricht den ganzen Zielkreis auf einmal heraus.',
  },
  {
    id: 'drill', name: 'Bohrer', icon: 'drill', kind: 'drill', range: 3.8, radius: 1.35, round: 0.28,
    desc: 'Motorisierter Bohrhammer. Jede Runde frisst den ganzen Zielkreis heraus; halte die Maustaste gedrückt für die nächste.',
  },
  {
    id: 'laser', name: 'Laser', icon: 'laser', kind: 'beam', range: 12, radius: 1.3, round: 0.45,
    desc: 'Laserstrahl mit großer Reichweite. Jede Runde trägt den ganzen Zielkreis auf einmal ab und erreicht Adern aus der Entfernung.',
  },
  {
    id: 'plasma', name: 'Plasmaschneider', icon: 'plasma', kind: 'beam', range: 14, radius: 1.9, round: 0.65,
    desc: 'Breiter Plasmastrom. Schneidet metertiefe Krater in den Asteroiden – mit dem größten Zielkreis.',
  },
  {
    id: 'swarm', name: 'Raketenschwarm', icon: 'missile', kind: 'swarm', range: 16, radius: 1.95, interval: 0.5,
    desc: 'Zielsuchende Mini-Raketen. Jeder Einschlag sprengt den ganzen Zielkreis heraus.',
  },
];

// Ship guns fire at the asteroid on their own while you dig.
export const SHIP_GUNS = {
  kanone: { intervals: [0, 4.2, 3.4, 2.8], radius: [0, 1.7, 1.95, 2.2], power: [0, 0.4, 0.52, 0.62] },
  raketen: { intervals: [0, 7.5, 6.0], radius: [0, 2.6, 3.0], power: [0, 0.62, 0.82] },
  railgun: { intervals: [0, 10, 8.5], radius: [0, 2.6, 3.0], power: [0, 0.85, 1.05] },
};

const gunNum = (v) => String(v).replace('.', ',');
const gunLine = (kind, l) => `Schaden\u00a0${gunNum(SHIP_GUNS[kind].power[l])} · Radius\u00a0${gunNum(SHIP_GUNS[kind].radius[l])}\u00a0m · alle\u00a0${gunNum(SHIP_GUNS[kind].intervals[l])}\u00a0s`;
const gunNow = (kind, l) => (l === 0 ? 'Gesperrt' : gunLine(kind, l));
const gunNext = (kind, l) => gunLine(kind, l + 1);

export const UPGRADES = [
  // --- Werkzeuge: kaufbare Werkzeuge ---
  { id: 'sledge', cat: 'werkzeuge', name: 'Vorschlaghammer', icon: 'sledge', max: 1, baseCost: 1600, costMul: 1, tool: true,
    desc: TOOLS[1].desc, now: () => 'Nicht im Besitz', next: () => 'Im Besitz' },
  { id: 'drill', cat: 'werkzeuge', name: 'Bohrer', icon: 'drill', max: 1, baseCost: 3400, costMul: 1, tool: true,
    desc: TOOLS[2].desc, now: () => 'Nicht im Besitz', next: () => 'Im Besitz' },
  { id: 'laser', cat: 'werkzeuge', name: 'Laser', icon: 'laser', max: 1, baseCost: 4800, costMul: 1, tool: true,
    desc: TOOLS[3].desc, now: () => 'Nicht im Besitz', next: () => 'Im Besitz' },
  { id: 'plasma', cat: 'werkzeuge', name: 'Plasmaschneider', icon: 'plasma', max: 1, baseCost: 15000, costMul: 1, tool: true,
    desc: TOOLS[4].desc, now: () => 'Nicht im Besitz', next: () => 'Im Besitz' },
  { id: 'swarm', cat: 'werkzeuge', name: 'Raketenschwarm', icon: 'missile', max: 1, baseCost: 38000, costMul: 1, tool: true,
    desc: TOOLS[5].desc, now: () => 'Nicht im Besitz', next: () => 'Im Besitz' },
  // --- Werkzeuge: Upgrades ---
  { id: 'schlagkraft', cat: 'werkzeuge', name: 'Schlagkraft', icon: 'hammer', max: 5, baseCost: 320, costMul: 1.85,
    desc: 'Härtere Schläge und stärkere Strahlen. Jede Stufe bringt 15 % mehr Abbaulleistung – ein größerer Zielkreis.',
    now: (l) => `+${15 * l} % Abbaulleistung`, next: (l) => `+${15 * (l + 1)} % Abbaulleistung` },
  { id: 'tempo', cat: 'werkzeuge', name: 'Tempo', icon: 'bolt', max: 5, baseCost: 300, costMul: 1.85,
    desc: 'Schnellere Schwünge, Bohrer-Runden und Strahlen. Jede Stufe bringt 12 % mehr Abbaurate.',
    now: (l) => `+${12 * l} % Abbaurate`, next: (l) => `+${12 * (l + 1)} % Abbaurate` },
  { id: 'reichweite', cat: 'werkzeuge', name: 'Reichweite', icon: 'range', max: 3, baseCost: 400, costMul: 2.0,
    desc: 'Längere Arme und stärkere Fokussierung. Jede Stufe reicht 2,5 m weiter.',
    now: (l) => `+${(2.5 * l).toFixed(1).replace('.', ',')} m Reichweite`, next: (l) => `+${(2.5 * (l + 1)).toFixed(1).replace('.', ',')} m Reichweite` },
  { id: 'glueck', cat: 'werkzeuge', name: 'Glück', icon: 'sort', max: 3, baseCost: 650, costMul: 2.2,
    desc: 'Du triffst die ergiebigen Stellen. Jede Stufe bringt 10 % mehr Erz pro Abbau.',
    now: (l) => `+${10 * l} % Ausbeute`, next: (l) => `+${10 * (l + 1)} % Ausbeute` },
  // --- Anzug ---
  { id: 'sauerstofftank', cat: 'anzug', name: 'Sauerstofftank', icon: 'tank', max: 3, baseCost: 450, costMul: 2.1,
    desc: 'Ein größerer Tank hält mehr Luft bereit. So bleibst du länger draußen, bevor du zum Lander zurückkehrst.',
    now: (l) => `${100 + 25 * l} O₂`, next: (l) => `${100 + 25 * (l + 1)} O₂` },
  { id: 'sauerstofffilter', cat: 'anzug', name: 'Sauerstofffilter', icon: 'filter', max: 2, baseCost: 650, costMul: 2.2,
    desc: 'Die Rückgewinnung im Helm spart Luft. Jede Stufe senkt den Verbrauch um 20 %.',
    now: (l) => `−${Math.round((1 - Math.pow(0.8, l)) * 100)} % Verbrauch`,
    next: (l) => `−${Math.round((1 - Math.pow(0.8, l + 1)) * 100)} % Verbrauch` },
  { id: 'anzugmotor', cat: 'anzug', name: 'Anzugmotor', icon: 'boot', max: 3, baseCost: 380, costMul: 2.0,
    desc: 'Beinservos in den Stiefeln. Du gehst und läufst schneller über das Gestein.',
    now: (l) => `+${15 * l} % Tempo`, next: (l) => `+${15 * (l + 1)} % Tempo` },
  { id: 'jetpack', cat: 'anzug', name: 'Jetpack-Düsen', icon: 'jetpack', max: 3, baseCost: 520, costMul: 2.0,
    desc: 'Stärkere Düsen und ein größerer Treibstofftank. So kommst du aus tiefen Kratern wieder heraus.',
    now: (l) => `${100 + 25 * l} Treibstoff · +${15 * l} % Schub`,
    next: (l) => `${100 + 25 * (l + 1)} Treibstoff · +${15 * (l + 1)} % Schub` },
  { id: 'magnetstiefel', cat: 'anzug', name: 'Magnetstiefel', icon: 'shield', max: 2, baseCost: 480, costMul: 2.0,
    desc: 'Haftsohlen für loses Gestein. Du springst höher und landest weicher.',
    now: (l) => `+${15 * l} % Sprungkraft`, next: (l) => `+${15 * (l + 1)} % Sprungkraft` },
  // --- Lander-Service: Frachtraum, Verdichter, Sicherungsnetz ---
  { id: 'frachtraum', cat: 'lander', name: 'Frachtraum', icon: 'cargo', max: 3, baseCost: 400, costMul: 2.0,
    desc: 'Zusätzliche Kisten im Frachtraum des Landers. Du kannst mehr Erz tragen, bevor du zum Lander musst.',
    now: (l) => `${(46.4 + 15 * l).toFixed(1).replace('.', ',')} kg`,
    next: (l) => `${(46.4 + 15 * (l + 1)).toFixed(1).replace('.', ',')} kg` },
  { id: 'verdichter', cat: 'lander', name: 'Verdichter', icon: 'sort', max: 3, baseCost: 600, costMul: 2.0,
    desc: 'Presst das Erz in kompakte Ballen. Die Handelsrakete zahlt für jede Ladung einen höheren Preis.',
    now: (l) => `+${8 * l} % Verkaufserlös`, next: (l) => `+${8 * (l + 1)} % Verkaufserlös` },
  { id: 'sicherungsnetz', cat: 'lander', name: 'Sicherungsnetz', icon: 'shield', max: 3, baseCost: 420, costMul: 2.0,
    desc: 'Netze im Frachtraum halten die Ladung fest. Bei Luftmangel verlierst du weniger Fracht.',
    now: (l) => `Frachtverlust ${Math.round((0.5 - 0.05 * l) * 100)} %`, next: (l) => `Frachtverlust ${Math.round((0.5 - 0.05 * (l + 1)) * 100)} %` },
  // --- Geschütze: montierte Waffen der Raumstation ---
  { id: 'kanone', cat: 'geschuetze', name: 'Turret', icon: 'cannon', max: 3, baseCost: 500, costMul: 2.2,
    desc: 'Das erste Geschütz auf der Raumstation. Es feuert von allein auf den Asteroiden, während du gräbst.',
    now: (l) => gunNow('kanone', l), next: (l) => gunNext('kanone', l) },
  { id: 'raketen', cat: 'geschuetze', name: 'Raketenwerfer', icon: 'missile', max: 2, baseCost: 5200, costMul: 2.4,
    desc: 'Schwere Raketen mit großem Sprengradius. Jeder Treffer bricht ein Stück Asteroid heraus.',
    now: (l) => gunNow('raketen', l), next: (l) => gunNext('raketen', l) },
  { id: 'railgun', cat: 'geschuetze', name: 'Railgun', icon: 'rail', max: 2, baseCost: 16000, costMul: 2.5,
    desc: 'Ein Wolframstab aus der Raumstation. Schlägt tiefe Schächte in den Fels und trifft fast immer.',
    now: (l) => gunNow('railgun', l), next: (l) => gunNext('railgun', l) },
  // --- Schiffsausbau: verbessert alle Geschütze ---
  { id: 'feuerkraft', cat: 'schiff', name: 'Feuerkraft', icon: 'hammer', max: 5, baseCost: 600, costMul: 1.85,
    desc: 'Stärkere Munition für alle Geschütze der Raumstation. Jede Stufe bringt 12 % mehr Schaden.',
    now: (l) => `+${12 * l} % Geschützschaden`, next: (l) => `+${12 * (l + 1)} % Geschützschaden` },
  { id: 'kaliber', cat: 'schiff', name: 'Kaliber', icon: 'range', max: 5, baseCost: 700, costMul: 1.85,
    desc: 'Größere Sprengwirkung für alle Geschütze. Jede Stufe bringt 8 % mehr Radius.',
    now: (l) => `+${8 * l} % Wirkungsradius`, next: (l) => `+${8 * (l + 1)} % Wirkungsradius` },
  { id: 'feuerrate', cat: 'schiff', name: 'Feuerrate', icon: 'bolt', max: 5, baseCost: 650, costMul: 1.85,
    desc: 'Schnellere Nachladung für alle Geschütze. Jede Stufe bringt 8 % mehr Schussrate.',
    now: (l) => `+${8 * l} % Schussrate`, next: (l) => `+${8 * (l + 1)} % Schussrate` },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
export const TOTAL_UPGRADE_LEVELS = UPGRADES.reduce((s, u) => s + u.max, 0);

export function upgradeCost(u, level) {
  return Math.round((u.baseCost * Math.pow(u.costMul, level)) / 10) * 10;
}

export function getStats(upgrades) {
  const lv = (id) => upgrades[id] || 0;
  const shipPow = 1 + 0.12 * lv('feuerkraft');
  const shipRad = 1 + 0.08 * lv('kaliber');
  const shipRate = 1 + 0.08 * lv('feuerrate');
  const gun = (kind) => {
    const g = SHIP_GUNS[kind];
    const l = lv(kind);
    if (l <= 0) return { lv: 0, interval: 0, radius: 0, power: 0 };
    return {
      lv: l,
      interval: g.intervals[l] / shipRate,
      radius: g.radius[l] * shipRad,
      power: g.power[l] * shipPow,
    };
  };
  return {
    o2Max: 100 + 25 * lv('sauerstofftank'),
    o2DrainMul: Math.pow(0.8, lv('sauerstofffilter')),
    speedMul: 1 + 0.15 * lv('anzugmotor'),
    powerMul: 1 + 0.15 * lv('schlagkraft'),
    rateMul: 1 + 0.12 * lv('tempo'),
    rangeBonus: 2.5 * lv('reichweite'),
    yieldMul: 1 + 0.1 * lv('glueck'),
    cargoMax: 46.4 + 15 * lv('frachtraum'),
    sellMul: 1 + 0.08 * lv('verdichter'),
    cargoLossFrac: Math.max(0.2, 0.5 - 0.05 * lv('sicherungsnetz')),
    jetFuelMax: 100 + 25 * lv('jetpack'),
    jetThrustMul: 1 + 0.15 * lv('jetpack'),
    jumpMul: 1 + 0.15 * lv('magnetstiefel'),
    tools: { pickaxe: true, sledge: lv('sledge') > 0, drill: lv('drill') > 0, laser: lv('laser') > 0, plasma: lv('plasma') > 0, swarm: lv('swarm') > 0 },
    ship: { kanone: gun('kanone'), raketen: gun('raketen'), railgun: gun('railgun') },
    shipLevels: lv('kanone') + lv('raketen') + lv('railgun'),
    shipMax: 7,
    shipUpgrades: lv('feuerkraft') + lv('kaliber') + lv('feuerrate'),
  };
}

// Total sale value of the hold. UI and payout both use this so the shown
// erlös always matches the credits actually paid.
export function cargoValueOf(cargo, sellMul = 1) {
  let value = 0;
  for (const id of ITEM_ORDER) value += Math.round((cargo[id] || 0) * ITEMS[id].value * sellMul);
  return value;
}

export function toolStats(tool, stats) {
  return {
    range: tool.range + stats.rangeBonus,
    // Schlagkraft: more digging power per hit = a bigger target circle
    // (the dug volume grows with the radius squared).
    radius: tool.radius * Math.sqrt(stats.powerMul),
    rate: stats.rateMul,
  };
}

export function asteroidClock(progress, restDays = 0) {
  const frac = Math.max(0, Math.min(1, progress / ASTEROID_TOTAL));
  // Every night slept in the crew cabin moves the calendar one day closer to impact.
  const away = Math.max(0, Math.floor(restDays || 0));
  const day = 1 + Math.min(IMPACT_DAYS - 1, Math.floor(frac * IMPACT_DAYS) + away);
  return { day, impactIn: Math.max(0, IMPACT_DAYS - day), frac };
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
    stats: { playtime: 0, sold: 0, mined: 0, dug: 0, shipDug: 0, lostCargo: 0, deaths: 0, earned: 0 },
    progress: 0,
    restDays: 0,
    tool: 0,
    terrain: null,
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

export function fmtSpace(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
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

export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtDate(ts) {
  if (!ts) return '–';
  const d = new Date(ts);
  return `${d.toLocaleDateString('de-DE')}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
}
